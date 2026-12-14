import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { getCompany, getOwned, requireOffice, requireUser } from "./lib/access";
import {
  cleanPerson,
  matchContact,
  mergeSighting,
  personProblem,
  personRow,
  type Person,
} from "./lib/contacts";

// The people at each client (`clientContacts` in the schema): who a salesperson
// spoke with and who received a delivery, kept so the next visit or delivery
// picks them from a list instead of typing them again. A visit's report and a
// delivery save them here (`saveContact`); the office tidies the list up.

/** One client's saved people. `clientId` is a client already known to be the caller's company's. */
export const contactsOf = (ctx: QueryCtx, clientId: Id<"clients">) =>
  ctx.db
    .query("clientContacts")
    .withIndex("by_client", (q) => q.eq("clientId", clientId))
    .collect();

/**
 * A person was at a client, in a visit or a delivery: saves them among the
 * client's people, or brings who they already are there up to date.
 *
 * `person` is already clean and `clientId` is a client of `companyId`.
 * `contactId` is who the phone says it picked from its list; an id that isn't
 * one of this client's people (removed since, or of a client merged since) is
 * ignored, and the person is then looked for by WhatsApp or by name. It never
 * refuses anything: this is about something that already happened.
 */
export async function saveContact(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  clientId: Id<"clients">,
  person: Person & {
    contactId?: string;
    cardPhotoId?: Id<"_storage">;
    visitId?: Id<"visits">;
    seenAt: number;
  },
) {
  if (!person.name) return null;
  const saved = await contactsOf(ctx, clientId);
  const picked = person.contactId ? saved.find((row) => row._id === person.contactId) : undefined;
  const row = picked ?? matchContact(saved, person);

  const seen = {
    name: person.name,
    role: person.role,
    whatsapp: person.whatsapp,
    cardPhotoId: person.cardPhotoId,
    // The visit the card is from, or the last one they were seen in.
    lastVisitId: person.visitId,
    lastSeenAt: person.seenAt,
  };
  if (!row) return await ctx.db.insert("clientContacts", { companyId, clientId, ...seen });
  // Someone picked from the list keeps the name they were saved with: the
  // phone doesn't let it be changed, and a number must not rename a person.
  await ctx.db.patch(row._id, mergeSighting(row, seen, { keepName: picked !== undefined }));
  return row._id;
}

/**
 * Every person saved at the company's clients, newest first, for the phones
 * to offer when visiting or delivering without signal. Any member: they are
 * the people the salespeople and the drivers deal with.
 */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const { companyId } = await requireUser(ctx);
    const contacts = await ctx.db
      .query("clientContacts")
      .withIndex("by_company", (q) => q.eq("companyId", companyId))
      .collect();
    return contacts
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
      .map((contact) => ({
        _id: contact._id,
        clientId: contact.clientId,
        ...personRow(contact),
        // Whether their business card is on file, so a visit doesn't ask for it again.
        hasCard: contact.cardPhotoId !== undefined,
        lastSeenAt: contact.lastSeenAt,
      }));
  },
});

/** The company's contact with this id; refused if it was removed meanwhile. */
async function requireContact(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  contactId: Id<"clientContacts">,
) {
  const contact = await getOwned(ctx, companyId, contactId);
  if (!contact) throw new ConvexError("El contacto ya no existe.");
  return contact;
}

/**
 * The office corrects a saved person: a misspelled name, a new number. The
 * visits and deliveries they were in keep what was said then. An empty job or
 * WhatsApp is cleared.
 */
export const update = mutation({
  args: {
    contactId: v.id("clientContacts"),
    name: v.string(),
    role: v.string(),
    whatsapp: v.string(),
  },
  handler: async (ctx, { contactId, ...typed }) => {
    const { companyId } = await requireOffice(ctx);
    await requireContact(ctx, companyId, contactId);
    const { phoneCountryCode } = await getCompany(ctx, companyId);
    const problem = personProblem(typed, phoneCountryCode, "Escribe el nombre del contacto.");
    if (problem) throw new ConvexError(problem);
    const person = cleanPerson(typed, phoneCountryCode)!;
    await ctx.db.patch(contactId, {
      name: person.name,
      role: person.role,
      whatsapp: person.whatsapp,
    });
  },
});

/**
 * The office takes a person off a client's list (someone who left, a test, a
 * mistake). Only the list changes: the visits and deliveries keep them.
 */
export const remove = mutation({
  args: { contactId: v.id("clientContacts") },
  handler: async (ctx, { contactId }) => {
    const { companyId } = await requireOffice(ctx);
    await requireContact(ctx, companyId, contactId);
    await ctx.db.delete(contactId);
  },
});

/** How many visits `backfillFromVisits` goes through at a time. */
const BACKFILL_PAGE = 500;

/**
 * Visits from before contacts were saved: saves who each one spoke with, as
 * `visits.report` now does. Run it once, when this is first deployed:
 * `npx convex run clientContacts:backfillFromVisits` (add `--prod` for
 * production). It goes on by itself until every visit is done. Running it
 * again saves nobody twice, but it does bring back people the office removed.
 */
export const backfillFromVisits = internalMutation({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }): Promise<{ visits: number; done: boolean }> => {
    // tenant-ok: one-off maintenance, the same for every company.
    const page = await ctx.db.query("visits").paginate({ cursor: cursor ?? null, numItems: BACKFILL_PAGE });
    for (const visit of page.page) await saveVisitContact(ctx, visit);
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.clientContacts.backfillFromVisits, {
        cursor: page.continueCursor,
      });
    }
    return { visits: page.page.length, done: page.isDone };
  },
});

/**
 * Who a reported visit spoke with, saved among its client's people, from its
 * report or from `backfillFromVisits`. `contactId` is who the phone picked.
 */
export async function saveVisitContact(ctx: MutationCtx, visit: Doc<"visits">, contactId?: string) {
  if (!visit.contact || !visit.clientId) return;
  if (visit.reportedAt === undefined || visit.discardedAt !== undefined) return;
  // Not one whose client was deleted since.
  const client = await getOwned(ctx, visit.companyId, visit.clientId);
  if (!client) return;
  // Visits from before all three were asked for may lack a job or a WhatsApp:
  // saved as unknown, not as empty text.
  const { phoneCountryCode } = await getCompany(ctx, visit.companyId);
  const person = cleanPerson(visit.contact, phoneCountryCode);
  if (!person) return;
  await saveContact(ctx, visit.companyId, client._id, {
    ...person,
    contactId,
    cardPhotoId: visit.cardPhotoId,
    visitId: visit._id,
    seenAt: visit.arrivedAt,
  });
}
