import type { WithoutSystemFields } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { contactsOf, saveContact } from "./clientContacts";
import { getCompany, getOwned, requireDelivery, requireOffice, requireVisits } from "./lib/access";
import { personRow } from "./lib/contacts";
import { CLIENT_REMINDERS_NOTICE, REMINDERS_AVAILABLE } from "./lib/due";
import { isValidPoint } from "./lib/geo";
import { photoUrl } from "./lib/photos";
import { deliveredAt, deliveryRow, visitRow } from "./lib/rows";
import {
  checkClientFields,
  checkClientName,
  checkImportRow,
  importChanges,
  importError,
  MAX_IMPORT_ROWS,
  notifyError,
  type Check,
} from "./lib/clientFields";
import { byName, cleanName, normalizeKey } from "./lib/text";
import { clientStatus, notifyChannel } from "./schema";

/** How many of a client's latest deliveries and visits its page lists. */
const RECENT = 10;

const companyClients = (ctx: QueryCtx, companyId: Id<"companies">) =>
  ctx.db
    .query("clients")
    .withIndex("by_company_normalized", (q) => q.eq("companyId", companyId))
    .collect();

/** The company's client with this name key (`normalizeKey`), if there is one. */
const clientByKey = (ctx: QueryCtx, companyId: Id<"companies">, key: string) =>
  ctx.db
    .query("clients")
    .withIndex("by_company_normalized", (q) => q.eq("companyId", companyId).eq("normalizedName", key))
    .first();

/** The checked value, or the reason it is refused, to the office. */
function valid<T>(check: Check<T>): T {
  if (!check.ok) throw new ConvexError(check.error);
  return check.value;
}

/** What a client has besides its name and the fields the app keeps. */
type ClientData = Omit<
  WithoutSystemFields<Doc<"clients">>,
  "companyId" | "name" | "normalizedName" | "deliveryCount"
>;

/**
 * Adds a client to the company, without deliveries yet. Its empty fields
 * ("", null or undefined) are left out. `name` and `key` as `checkClientName` gives them.
 */
async function insertClient(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  { name, key }: { name: string; key: string },
  data: { [K in keyof ClientData]?: ClientData[K] | null } = {},
) {
  const values = Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined && value !== null && value !== ""),
  ) as ClientData;
  return await ctx.db.insert("clients", {
    ...values,
    companyId,
    name,
    normalizedName: key,
    deliveryCount: 0,
  });
}

/** The company's client with this id; refused if it was deleted meanwhile (merged into another). */
async function requireClient(ctx: QueryCtx, companyId: Id<"companies">, clientId: Id<"clients">) {
  const client = await getOwned(ctx, companyId, clientId);
  if (!client) throw new ConvexError("El cliente ya no existe.");
  return client;
}

/** The clients a delivery can be for: a salesperson's prospects aren't among them yet. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const { companyId } = await requireDelivery(ctx);
    const clients = await companyClients(ctx, companyId);
    return clients
      .filter((c) => !c.prospect)
      .map((c) => ({
        _id: c._id,
        name: c.name,
        deliveryCount: c.deliveryCount,
        lastDeliveryAt: c.lastDeliveryAt ?? null,
        location: c.location ?? null,
      }))
      .sort(byName);
  },
});

/** A client as the office sees it: with the payment reminder settings and its contact data. */
const adminRow = (c: Doc<"clients">) => ({
  _id: c._id,
  name: c.name,
  deliveryCount: c.deliveryCount,
  lastDeliveryAt: c.lastDeliveryAt ?? null,
  location: c.location ?? null,
  email: c.email ?? null,
  whatsapp: c.whatsapp ?? null,
  creditDays: c.creditDays ?? null,
  notifyBy: c.notifyBy ?? null,
  prospect: c.prospect === true,
  marked: c.marked ?? null,
  contactName: c.contactName ?? null,
  phone: c.phone ?? null,
  address: c.address ?? null,
  notes: c.notes ?? null,
});

/**
 * The office's client list, with the payment reminder settings. Kept apart from
 * `list` because drivers store that one on their phones.
 */
export const listAdmin = query({
  args: {},
  handler: async (ctx) => {
    const { companyId } = await requireOffice(ctx);
    const clients = await companyClients(ctx, companyId);
    return clients.map(adminRow).sort(byName);
  },
});

/**
 * A client's visits, newest first, without the ones the salesperson discarded.
 * `clientId` is a client already known to be the caller's company's.
 */
const visitsOf = (ctx: QueryCtx, clientId: Id<"clients">) =>
  ctx.db
    .query("visits")
    .withIndex("by_client", (q) => q.eq("clientId", clientId))
    .order("desc")
    .filter((q) => q.eq(q.field("discardedAt"), undefined));

/**
 * When each client was last visited, for the office's list; a client that was
 * never visited isn't in it. Apart from `listAdmin`, which the route builder
 * and the filters read too: this one reads the latest visit of every client,
 * and runs again whenever a visit changes.
 */
export const lastVisits = query({
  args: {},
  handler: async (ctx) => {
    const { companyId } = await requireOffice(ctx);
    const clients = await companyClients(ctx, companyId);
    const last = await Promise.all(
      clients.map(async (client) => {
        const visit = await visitsOf(ctx, client._id).first();
        return visit ? { clientId: client._id, lastVisitAt: visit.arrivedAt } : null;
      }),
    );
    return last.filter((row) => row !== null);
  },
});

/**
 * One client for its page: its data, its latest deliveries and visits, who the
 * salespeople spoke with there and what they left pending. Null for an id that
 * isn't a client of the company (it comes from a URL).
 */
export const get = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const { companyId } = await requireOffice(ctx);
    const client = await getOwned(ctx, companyId, ctx.db.normalizeId("clients", args.id));
    if (!client) return null;

    const deliveries = await ctx.db
      .query("deliveries")
      .withIndex("by_client", (q) => q.eq("clientId", client._id))
      .order("desc")
      .take(RECENT);
    const firstDelivery = await ctx.db
      .query("deliveries")
      .withIndex("by_client", (q) => q.eq("clientId", client._id))
      .first();

    const visits = await visitsOf(ctx, client._id).collect();
    const reported = visits.filter((visit) => visit.reportedAt !== undefined);

    // The people there, as of the last visit or delivery each was at: the
    // list the phones offer (`clientContacts.list`), newest first.
    const saved = await contactsOf(ctx, client._id);
    const contacts = await Promise.all(
      saved
        .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
        .map(async (contact) => ({
          _id: contact._id,
          ...personRow(contact),
          lastSeenAt: contact.lastSeenAt,
          // The last visit they were in, if a salesperson ever saw them.
          visitId: contact.lastVisitId ?? null,
          // Opened through `/foto`, which lets only the office see it (`lib/photos.ts`).
          cardPhotoUrl: contact.cardPhotoId ? photoUrl("contacto", contact._id, "tarjeta") : null,
        })),
    );

    // What the latest report left pending; a later one replaces it, or ends it.
    const latest = reported[0];
    return {
      client: adminRow(client),
      firstDeliveryAt: firstDelivery ? deliveredAt(firstDelivery) : null,
      deliveries: deliveries.map(deliveryRow),
      visitCount: visits.length,
      lastVisitAt: visits[0]?.arrivedAt ?? null,
      firstVisitAt: visits.at(-1)?.arrivedAt ?? null,
      visits: visits.slice(0, RECENT).map(visitRow),
      contacts,
      nextFollowUp: latest?.followUpOn
        ? {
            visitId: latest._id,
            followUpOn: latest.followUpOn,
            nextStep: latest.nextStep ?? null,
            salespersonName: latest.salespersonName,
          }
        : null,
    };
  },
});

/**
 * Who a salesperson can visit: clients and prospects alike. Salespeople store
 * it on their phones, so it has nothing about payments.
 */
export const listForVisits = query({
  args: {},
  handler: async (ctx) => {
    const { companyId } = await requireVisits(ctx, "visit");
    const clients = await companyClients(ctx, companyId);
    return clients
      .map((c) => ({
        _id: c._id,
        name: c.name,
        prospect: c.prospect === true,
        lastDeliveryAt: c.lastDeliveryAt ?? null,
        marked: c.marked ?? null,
      }))
      .sort(byName);
  },
});

/**
 * Returns the company's client matching `name` (ignoring accents/punctuation),
 * creating it if needed: as a prospect when a salesperson is the one adding it.
 */
export async function findOrCreateClient(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  name: string,
  { prospect = false }: { prospect?: boolean } = {},
) {
  const clean = cleanName(name);
  const key = normalizeKey(clean);
  if (!key) throw new ConvexError("Escribe el nombre del cliente.");
  const existing = await clientByKey(ctx, companyId, key);
  if (existing) return existing;
  // While the company is being prepared, whoever a delivery or a visit makes up is made up too.
  const { setup } = await getCompany(ctx, companyId);
  const id = await insertClient(
    ctx,
    companyId,
    { name: clean, key },
    { prospect: prospect || undefined, sample: setup || undefined },
  );
  return (await getOwned(ctx, companyId, id))!;
}

/**
 * Points every delivery and visit of `fromId` at `toId`, under `toName`.
 * `fromId` is a client already known to be the caller's company's.
 */
async function setClientOfRecords(
  ctx: MutationCtx,
  fromId: Id<"clients">,
  toId: Id<"clients">,
  toName: string,
) {
  const deliveries = await ctx.db
    .query("deliveries")
    .withIndex("by_client", (q) => q.eq("clientId", fromId))
    .collect();
  for (const d of deliveries) {
    await ctx.db.patch(d._id, { clientId: toId, clientName: toName });
  }
  const visits = await ctx.db
    .query("visits")
    .withIndex("by_client", (q) => q.eq("clientId", fromId))
    .collect();
  for (const visit of visits) {
    await ctx.db.patch(visit._id, { clientId: toId, clientName: toName });
  }
}

export const rename = mutation({
  args: { clientId: v.id("clients"), name: v.string() },
  handler: async (ctx, { clientId, name }) => {
    const { companyId } = await requireOffice(ctx);
    await requireClient(ctx, companyId, clientId);

    const clean = cleanName(name);
    const key = normalizeKey(clean);
    if (!key) throw new ConvexError("El nombre no puede estar vacío.");

    const clash = await clientByKey(ctx, companyId, key);
    if (clash && clash._id !== clientId) {
      throw new ConvexError(
        `Ya existe el cliente "${clash.name}". Usa "Fusionar" para unirlos.`,
      );
    }

    await ctx.db.patch(clientId, { name: clean, normalizedName: key });
    await setClientOfRecords(ctx, clientId, clientId, clean);
  },
});

/**
 * The office adds a client by hand, with what it knows of it: drivers find it
 * to deliver to it, unless it is a prospect. Returns its id.
 */
export const create = mutation({
  args: {
    name: v.string(),
    prospect: v.boolean(),
    contactName: v.string(),
    phone: v.string(),
    address: v.string(),
    notes: v.string(),
    email: v.string(),
    whatsapp: v.string(),
    creditDays: v.union(v.number(), v.null()),
    notifyBy: v.union(notifyChannel, v.null()),
  },
  handler: async (ctx, args) => {
    const { companyId } = await requireOffice(ctx);
    const { phoneCountryCode } = await getCompany(ctx, companyId);

    const named = valid(checkClientName(args.name));
    const clash = await clientByKey(ctx, companyId, named.key);
    if (clash) throw new ConvexError(`Ya existe el cliente "${clash.name}".`);

    if (!REMINDERS_AVAILABLE && (args.notifyBy || args.creditDays !== null)) {
      throw new ConvexError(CLIENT_REMINDERS_NOTICE);
    }
    const fields = valid(checkClientFields(args, phoneCountryCode));
    const unreachable = notifyError({ ...fields, notifyBy: args.notifyBy });
    if (unreachable) throw new ConvexError(unreachable);

    return await insertClient(ctx, companyId, named, {
      ...fields,
      prospect: args.prospect || undefined,
      notifyBy: args.notifyBy,
    });
  },
});

/**
 * Clients from a file (`src/lib/clientImport.ts`). A name that isn't a client
 * yet is added; one that is, only if the office approved it in the preview
 * (`approved`), gets what the file says of it and keeps what the file leaves
 * empty. All or nothing: a row that can't be saved refuses the whole file.
 */
export const importBatch = mutation({
  args: {
    rows: v.array(
      v.object({
        line: v.number(),
        name: v.string(),
        prospect: v.optional(v.boolean()),
        contactName: v.optional(v.string()),
        phone: v.optional(v.string()),
        address: v.optional(v.string()),
        notes: v.optional(v.string()),
        email: v.optional(v.string()),
        whatsapp: v.optional(v.string()),
        creditDays: v.optional(v.number()),
        notifyBy: v.optional(v.union(notifyChannel, v.literal("none"))),
      }),
    ),
    approved: v.array(v.id("clients")),
  },
  handler: async (ctx, args) => {
    const { companyId } = await requireOffice(ctx);
    const { phoneCountryCode } = await getCompany(ctx, companyId);
    if (args.rows.length > MAX_IMPORT_ROWS) {
      throw new ConvexError(`Importa como máximo ${MAX_IMPORT_ROWS} clientes a la vez.`);
    }

    // Only ids of the company's clients are ever compared with these.
    const approved = new Set<string>(args.approved);
    const seen = new Set<string>();
    let created = 0;
    let updated = 0;
    let skipped = 0;
    for (const input of args.rows) {
      const rowError = (message: string) => new ConvexError(`Fila ${input.line}: ${message}`);
      const checked = checkImportRow(input, phoneCountryCode);
      if (!checked.ok) throw rowError(checked.error);
      const row = checked.value;
      if (seen.has(row.key)) throw rowError("el cliente está repetido en el archivo.");
      seen.add(row.key);

      const existing = await clientByKey(ctx, companyId, row.key);
      if (existing && !approved.has(existing._id)) {
        skipped++;
        continue;
      }
      const changes = importChanges(existing, row);
      const unreachable = importError(existing, changes);
      if (unreachable) throw rowError(unreachable);

      if (existing) {
        if (Object.keys(changes).length > 0) await ctx.db.patch(existing._id, changes);
        updated++;
      } else {
        await insertClient(ctx, companyId, row, changes);
        created++;
      }
    }
    return { created, updated, skipped };
  },
});

/** Contact data, credit days and channel for the payment reminders. */
export const updateBilling = mutation({
  args: {
    clientId: v.id("clients"),
    email: v.string(),
    whatsapp: v.string(),
    creditDays: v.union(v.number(), v.null()),
    notifyBy: v.union(notifyChannel, v.null()),
  },
  handler: async (ctx, args) => {
    const { companyId } = await requireOffice(ctx);
    await requireClient(ctx, companyId, args.clientId);
    if (!REMINDERS_AVAILABLE) throw new ConvexError(CLIENT_REMINDERS_NOTICE);
    const { phoneCountryCode } = await getCompany(ctx, companyId);

    const { email, whatsapp, creditDays } = valid(
      checkClientFields(
        { email: args.email, whatsapp: args.whatsapp, creditDays: args.creditDays },
        phoneCountryCode,
      ),
    );
    const { notifyBy } = args;
    const unreachable = notifyError({ email, whatsapp, creditDays, notifyBy });
    if (unreachable) throw new ConvexError(unreachable);

    await ctx.db.patch(args.clientId, {
      email: email || undefined,
      whatsapp: whatsapp || undefined,
      creditDays: creditDays ?? undefined,
      notifyBy: notifyBy ?? undefined,
    });
  },
});

/**
 * Who to ask for at the client and how to reach them, its address as written
 * and the office's notes. An empty field is cleared.
 */
export const updateDetails = mutation({
  args: {
    clientId: v.id("clients"),
    contactName: v.string(),
    phone: v.string(),
    address: v.string(),
    notes: v.string(),
  },
  handler: async (ctx, args) => {
    const { companyId } = await requireOffice(ctx);
    await requireClient(ctx, companyId, args.clientId);
    const { phoneCountryCode } = await getCompany(ctx, companyId);

    const { contactName, phone, address, notes } = valid(
      checkClientFields(
        { contactName: args.contactName, phone: args.phone, address: args.address, notes: args.notes },
        phoneCountryCode,
      ),
    );

    await ctx.db.patch(args.clientId, {
      contactName: contactName || undefined,
      phone: phone || undefined,
      address: address || undefined,
      notes: notes || undefined,
    });
  },
});

/**
 * The office says where a client stands. As a prospect, drivers don't find it;
 * as a client, active or inactive, they do. It isn't for good: orders and
 * deliveries keep making clients of prospects, a delivery makes an inactive
 * one active, and an active one still becomes inactive without deliveries
 * (`clientStatus`).
 */
export const setStatus = mutation({
  args: { clientId: v.id("clients"), status: clientStatus },
  handler: async (ctx, { clientId, status }) => {
    const { companyId } = await requireOffice(ctx);
    await requireClient(ctx, companyId, clientId);
    await ctx.db.patch(
      clientId,
      status === "prospecto"
        ? { prospect: true, marked: undefined }
        : { prospect: undefined, marked: { status, at: Date.now() } },
    );
  },
});

/** Moves every delivery and visit of `fromId` to `intoId` and deletes `fromId`. */
export const merge = mutation({
  args: { fromId: v.id("clients"), intoId: v.id("clients") },
  handler: async (ctx, { fromId, intoId }) => {
    const { companyId } = await requireOffice(ctx);
    if (fromId === intoId) throw new ConvexError("Elige un cliente distinto.");
    const from = await requireClient(ctx, companyId, fromId);
    const into = await requireClient(ctx, companyId, intoId);

    await setClientOfRecords(ctx, fromId, intoId, into.name);
    await ctx.db.patch(intoId, {
      deliveryCount: into.deliveryCount + from.deliveryCount,
      lastDeliveryAt: Math.max(into.lastDeliveryAt ?? 0, from.lastDeliveryAt ?? 0) || undefined,
      location: into.location ?? from.location,
      email: into.email ?? from.email,
      whatsapp: into.whatsapp ?? from.whatsapp,
      creditDays: into.creditDays ?? from.creditDays,
      notifyBy: into.notifyBy ?? from.notifyBy,
      contactName: into.contactName ?? from.contactName,
      phone: into.phone ?? from.phone,
      address: into.address ?? from.address,
      notes: into.notes ?? from.notes,
      // A client as soon as one of the two is.
      prospect: into.prospect && from.prospect ? true : undefined,
      // What was said of the one that stays, unless it was only a prospect.
      marked: into.prospect ? from.marked : into.marked,
      // Made up only if both were: a real one is never deleted at the handover.
      sample: into.sample && from.sample ? true : undefined,
    });
    const reminders = await ctx.db
      .query("reminders")
      .withIndex("by_client", (q) => q.eq("clientId", fromId))
      .collect();
    for (const reminder of reminders) {
      await ctx.db.patch(reminder._id, { clientId: intoId });
    }
    // Its people become the surviving client's: someone both had is one person.
    for (const contact of await contactsOf(ctx, fromId)) {
      await saveContact(ctx, companyId, intoId, {
        name: contact.name,
        role: contact.role,
        whatsapp: contact.whatsapp,
        cardPhotoId: contact.cardPhotoId,
        visitId: contact.lastVisitId,
        seenAt: contact.lastSeenAt,
      });
      await ctx.db.delete(contact._id);
    }
    // Routes keep the stop where it was, now for the surviving client (or drop
    // it if that client was already a stop).
    const routes = await ctx.db
      .query("routes")
      .withIndex("by_company", (q) => q.eq("companyId", companyId))
      .collect();
    for (const route of routes) {
      if (!route.stops.some((s) => s.clientId === fromId)) continue;
      const hasInto = route.stops.some((s) => s.clientId === intoId);
      await ctx.db.patch(route._id, {
        stops: hasInto
          ? route.stops.filter((s) => s.clientId !== fromId)
          : route.stops.map((s) =>
              s.clientId === fromId ? { ...s, clientId: intoId, clientName: into.name } : s,
            ),
      });
    }
    await ctx.db.delete(fromId);
  },
});

/** For a client who moved: the next delivery records a new saved location. */
export const clearLocation = mutation({
  args: { clientId: v.id("clients") },
  handler: async (ctx, { clientId }) => {
    const { companyId } = await requireOffice(ctx);
    await requireClient(ctx, companyId, clientId);
    await ctx.db.patch(clientId, { location: undefined });
  },
});

/** The office sets the client's saved location (from the route builder). */
export const setLocation = mutation({
  args: {
    clientId: v.id("clients"),
    location: v.object({ lat: v.number(), lng: v.number() }),
  },
  handler: async (ctx, { clientId, location }) => {
    const { companyId } = await requireOffice(ctx);
    await requireClient(ctx, companyId, clientId);
    if (!isValidPoint(location)) throw new ConvexError("La ubicación no es válida.");
    await ctx.db.patch(clientId, { location });
  },
});
