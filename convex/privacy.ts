import type { PaginationOptions, PaginationResult } from "convex/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { contactsOf } from "./clientContacts";
import { refuseLiveSupport, requireAdmin } from "./lib/access";
import { matchContact, type Person } from "./lib/contacts";
import {
  contactPhotos,
  deliveryPhotos,
  photoUrl,
  visitPhotos,
  type PhotoOwner,
  type Photos,
} from "./lib/photos";
import { ERASED_NAME, EXPORT_TABLES } from "./lib/privacy";
import { userByEmail } from "./members";

// What a company can take with it and what can be erased: the whole export of
// its data (`exportPage`) and, run by whoever operates the installation when
// the company asks, one person's data (`erasePerson`, for an ARCO
// cancellation request) or the whole company when it leaves (`deleteCompany`).

type ExportTable = (typeof EXPORT_TABLES)[number];

/** Rows per page of the export: few enough that a page of deliveries stays well under a query's limits. */
const EXPORT_PAGE = 200;

type AnyRow = Doc<ExportTable>;

/** One page of a company's rows of `table`, through an index that starts with the company. */
async function companyPage(
  ctx: QueryCtx,
  table: ExportTable,
  companyId: Id<"companies">,
  page: PaginationOptions,
): Promise<PaginationResult<AnyRow>> {
  switch (table) {
    case "clients":
      return await ctx.db
        .query("clients")
        .withIndex("by_company_normalized", (q) => q.eq("companyId", companyId))
        .paginate(page);
    case "clientContacts":
      return await ctx.db
        .query("clientContacts")
        .withIndex("by_company", (q) => q.eq("companyId", companyId))
        .paginate(page);
    case "deliveries":
      return await ctx.db
        .query("deliveries")
        .withIndex("by_company_delivered", (q) => q.eq("companyId", companyId))
        .paginate(page);
    case "invoiceNumbers":
      return await ctx.db
        .query("invoiceNumbers")
        .withIndex("by_company_number", (q) => q.eq("companyId", companyId))
        .paginate(page);
    case "visits":
      return await ctx.db
        .query("visits")
        .withIndex("by_company_arrived", (q) => q.eq("companyId", companyId))
        .paginate(page);
    case "routes":
      return await ctx.db
        .query("routes")
        .withIndex("by_company", (q) => q.eq("companyId", companyId))
        .paginate(page);
    case "vehicles":
      return await ctx.db
        .query("vehicles")
        .withIndex("by_company_normalized", (q) => q.eq("companyId", companyId))
        .paginate(page);
    case "reminders":
      return await ctx.db
        .query("reminders")
        .withIndex("by_company", (q) => q.eq("companyId", companyId))
        .paginate(page);
    case "members":
      return await ctx.db
        .query("members")
        .withIndex("by_company", (q) => q.eq("companyId", companyId))
        .paginate(page);
  }
}

/** The photos of a row, by their place in it; none for the tables without photos. */
function rowPhotos(table: ExportTable, row: AnyRow): { owner: PhotoOwner; photos: Photos } | null {
  if (table === "deliveries") return { owner: "entrega", photos: deliveryPhotos(row as Doc<"deliveries">) };
  if (table === "visits") return { owner: "visita", photos: visitPhotos(row as Doc<"visits">) };
  if (table === "clientContacts") {
    return { owner: "contacto", photos: contactPhotos(row as Doc<"clientContacts">) };
  }
  return null;
}

/** A row without the ids of its files (the export has the photos themselves) nor its company. */
function withoutFileIds(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutFileIds);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !/photoIds?$/i.test(key) && key !== "companyId")
      .map(([key, field]) => [key, withoutFileIds(field)]),
  );
}

/**
 * One page of everything the company has in `table`, for the admin's full
 * export (Configuración → Empresa). Each row comes as it is stored, minus file
 * ids, with the addresses of its photos (opened through `/foto`); members come
 * with the name of the Google account they signed in with.
 */
export const exportPage = query({
  args: {
    table: v.union(...EXPORT_TABLES.map((table) => v.literal(table))),
    cursor: v.union(v.string(), v.null()),
  },
  handler: async (ctx, { table, cursor }) => {
    const viewer = await requireAdmin(ctx, "manageCompany");
    refuseLiveSupport(viewer);
    const { companyId } = viewer;
    const page = await companyPage(ctx, table, companyId, { cursor, numItems: EXPORT_PAGE });
    const rows = await Promise.all(
      page.page.map(async (row) => {
        const files = rowPhotos(table, row);
        const photos = files
          ? Object.keys(files.photos).map((slot) => ({ slot, url: photoUrl(files.owner, row._id, slot) }))
          : [];
        const name =
          table === "members"
            ? ((await userByEmail(ctx, (row as Doc<"members">).email))?.name ?? null)
            : undefined;
        return {
          row: { ...(withoutFileIds(row) as Record<string, unknown>), ...(name !== undefined ? { name } : {}) },
          photos,
        };
      }),
    );
    return { rows, cursor: page.continueCursor, done: page.isDone };
  },
});

/** Deletes a stored file if it is still there. */
async function deleteFile(ctx: MutationCtx, id: Id<"_storage"> | undefined) {
  if (id && (await ctx.db.system.get(id)) !== null) await ctx.storage.delete(id);
}

/**
 * Erases one of a client's people, for an ARCO cancellation request: their
 * name, job, WhatsApp and photos (who received, business card) go from every
 * delivery and visit of that client where they are the same person as this
 * contact (by WhatsApp or, when one has no number, by name, as the contacts
 * list matches them), and the contact itself is deleted. What the company needs
 * as proof stays: the delivery with its facturas, status and signature, and the
 * visit with its times and result. It can't be undone.
 *
 * Run by whoever operates the installation, when the company asks (the office
 * only has "Quitar", which takes the person off the list and nothing else).
 * The contact's id is in the Convex dashboard (`clientContacts`, by name):
 *
 *   npx convex run privacy:erasePerson '{"contactId": "<id>"}'
 */
export const erasePerson = internalMutation({
  args: { contactId: v.id("clientContacts") },
  handler: async (ctx, { contactId }) => {
    const contact = await ctx.db.get(contactId); // tenant-ok: the operator names the contact
    if (!contact) throw new ConvexError("Este contacto ya no existe.");
    const isThem = (person: Person | undefined) =>
      person !== undefined && matchContact([contact], person) !== undefined;

    let deliveries = 0;
    const ofClient = await ctx.db
      .query("deliveries")
      .withIndex("by_client", (q) => q.eq("clientId", contact.clientId))
      .collect();
    for (const delivery of ofClient) {
      if (!isThem(delivery.receiver)) continue;
      await deleteFile(ctx, delivery.receiverPhotoId);
      // The photo's id stays (the schema requires one): `/foto` finds no file there.
      await ctx.db.patch(delivery._id, { receiver: { name: ERASED_NAME } });
      deliveries++;
    }

    let visits = 0;
    const visitsOfClient = await ctx.db
      .query("visits")
      .withIndex("by_client", (q) => q.eq("clientId", contact.clientId))
      .collect();
    for (const visit of visitsOfClient) {
      if (!isThem(visit.contact)) continue;
      await deleteFile(ctx, visit.cardPhotoId);
      // The one change ever made to a saved report: what it said about this person.
      await ctx.db.patch(visit._id, { contact: { name: ERASED_NAME, role: "" }, cardPhotoId: undefined });
      visits++;
    }

    // Anyone else on the list who is the same person (saved twice before the
    // list matched them) goes too.
    for (const row of await contactsOf(ctx, contact.clientId)) {
      if (row._id !== contactId && !isThem(row)) continue;
      await deleteFile(ctx, row.cardPhotoId);
      await ctx.db.delete(row._id);
    }
    return { deliveries, visits };
  },
});

/** Rows deleted per table in each step of `deleteCompany`. */
const DELETE_BATCH = 100;

/** The company's tables `deleteCompany` empties, in this order, before its members and the company itself. */
const DELETE_TABLES = [
  "deliveries",
  "visits",
  "clientContacts",
  "invoiceNumbers",
  "reminders",
  "routes",
  "vehicles",
  "clients",
] as const satisfies readonly ExportTable[];

/**
 * Deletes some rows, with their files, of the first of `tables` where the
 * company has any, and says which one it was; null when there is nothing left.
 * Each call is part of one transaction: do the next one in a new one.
 */
export async function deleteSome(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  tables: readonly ExportTable[],
): Promise<ExportTable | null> {
  for (const table of tables) {
    const { page } = await companyPage(ctx, table, companyId, { cursor: null, numItems: DELETE_BATCH });
    if (page.length === 0) continue;
    for (const row of page) {
      for (const file of Object.values(rowPhotos(table, row)?.photos ?? {})) await deleteFile(ctx, file);
      await ctx.db.delete(row._id);
    }
    return table;
  }
  return null;
}

/** Deletes a user and everything Convex Auth keeps about their sign-ins. */
async function deleteUser(ctx: MutationCtx, userId: Id<"users">) {
  const sessions = await ctx.db
    .query("authSessions")
    .withIndex("userId", (q) => q.eq("userId", userId))
    .collect();
  for (const session of sessions) {
    const tokens = await ctx.db
      .query("authRefreshTokens")
      .withIndex("sessionId", (q) => q.eq("sessionId", session._id))
      .collect();
    for (const token of tokens) await ctx.db.delete(token._id);
    await ctx.db.delete(session._id);
  }
  const accounts = await ctx.db
    .query("authAccounts")
    .withIndex("userIdAndProvider", (q) => q.eq("userId", userId))
    .collect();
  for (const account of accounts) {
    const codes = await ctx.db
      .query("authVerificationCodes")
      .withIndex("accountId", (q) => q.eq("accountId", account._id))
      .collect();
    for (const code of codes) await ctx.db.delete(code._id);
    await ctx.db.delete(account._id);
  }
  await ctx.db.delete(userId);
}

/**
 * Deletes a company that stops using the app, with all its data and files:
 * clients, contacts, deliveries, visits, routes, vehicles, reminders, its
 * users (and their Google sign-ins) and its settings. Other companies are
 * untouched. Run by whoever operates the installation, after giving the
 * company its export:
 *
 *   npx convex run privacy:deleteCompany '{"companyId": "<id>"}'
 *     → only says what would be deleted (`companies:list` gives the ids).
 *   npx convex run privacy:deleteCompany '{"companyId": "<id>", "confirm": "<its exact name>"}'
 *     → deletes it. It goes on by itself, a batch at a time, until it is done.
 *
 * Backups are not touched: they expire on their own.
 */
export const deleteCompany = internalMutation({
  args: { companyId: v.id("companies"), confirm: v.optional(v.string()) },
  handler: async (ctx, { companyId, confirm }) => {
    const company = await ctx.db.get(companyId); // tenant-ok: the operator names the company
    if (company === null) return { status: "not_found" as const };

    if (confirm !== company.name) {
      // What would go, counted up to a few thousand rows per table.
      const counts: Record<string, string> = {};
      for (const table of EXPORT_TABLES) {
        const { page, isDone } = await companyPage(ctx, table, companyId, { cursor: null, numItems: 2000 });
        counts[table] = isDone ? String(page.length) : `${page.length}+`;
      }
      return {
        status: "dry_run" as const,
        company: company.name,
        counts,
        howToDelete: `Repite con "confirm": ${JSON.stringify(company.name)} para borrarla.`,
      };
    }

    const table = await deleteSome(ctx, companyId, DELETE_TABLES);
    if (table !== null) {
      await ctx.scheduler.runAfter(0, internal.privacy.deleteCompany, { companyId, confirm });
      return { status: "deleting" as const, table };
    }

    // The data is gone: then the people, the settings and the company.
    const members = await ctx.db
      .query("members")
      .withIndex("by_company", (q) => q.eq("companyId", companyId))
      .collect();
    for (const member of members) {
      const user = await userByEmail(ctx, member.email);
      if (user) await deleteUser(ctx, user._id);
      await ctx.db.delete(member._id);
    }
    const secrets = await ctx.db
      .query("companySecrets")
      .withIndex("by_company", (q) => q.eq("companyId", companyId))
      .collect();
    for (const secret of secrets) await ctx.db.delete(secret._id);
    const supportSessions = await ctx.db
      .query("supportSessions")
      .withIndex("by_company", (q) => q.eq("companyId", companyId))
      .collect();
    for (const session of supportSessions) await ctx.db.delete(session._id);
    await deleteFile(ctx, company.logo?.storageId);
    await ctx.db.delete(companyId);
    return { status: "done" as const };
  },
});
