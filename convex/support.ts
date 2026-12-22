import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { companyFields } from "./companies";
import { displayName, memberByEmail, requireAdmin, requireOperator, supportCanEdit } from "./lib/access";
import { cleanEmail, cleanName, cleanText, isEmail, normalizeKey } from "./lib/text";
import { companyMembers } from "./members";
import { deleteSome } from "./privacy";

// For the operators of the platform (`lib/operators.ts`): preparing a company
// before its owner has it, and entering one that is in use to give support.
//
// An operator enters as themselves, never as someone of the company: what they
// may do inside is decided in `lib/access.ts` (`getViewer`), and each time they
// enter is kept, with the reason, where the company's admins can see it (`log`).

/** How long an operator is inside before having to enter again. */
export const SUPPORT_SESSION_MS = 60 * 60_000;

const MIN_REASON = 5;
const MAX_REASON = 300;

function cleanReason(text: string) {
  const reason = cleanText(text);
  if (reason.length < MIN_REASON) throw new ConvexError("Escribe el motivo: la empresa podrá verlo.");
  if (reason.length > MAX_REASON) throw new ConvexError("El motivo es demasiado largo.");
  return reason;
}

/** The company an operator names, refused while it is being handed over. */
async function namedCompany(ctx: QueryCtx, companyId: Id<"companies">) {
  const company = await ctx.db.get(companyId); // tenant-ok: an operator names the company
  if (!company) throw new ConvexError("Esa empresa ya no existe.");
  if (company.handover && !company.handover.error) {
    throw new ConvexError("La empresa se está entregando. Espera a que termine.");
  }
  return company;
}

/** Ends every session this sign-in has open (one, unless something went wrong). */
async function leave(ctx: MutationCtx, authSessionId: Id<"authSessions">) {
  const open = await ctx.db
    .query("supportSessions")
    .withIndex("by_auth_session", (q) => q.eq("authSessionId", authSessionId).eq("endedAt", undefined))
    .collect();
  for (const session of open) await end(ctx, session);
}

/** One that ran out ended then, however late this is noticed. */
const end = (ctx: MutationCtx, session: Doc<"supportSessions">) =>
  ctx.db.patch(session._id, { endedAt: Math.min(Date.now(), session.expiresAt) });

/** Every company, for the operators' page. */
export const companies = query({
  args: {},
  handler: async (ctx) => {
    await requireOperator(ctx);
    const all = await ctx.db.query("companies").collect(); // tenant-ok: operators see the list of companies
    const rows = await Promise.all(
      all.map(async (company) => {
        const members = await companyMembers(ctx, company._id);
        return {
          _id: company._id,
          name: company.name,
          createdAt: company._creationTime,
          setup: company.setup ?? false,
          handover: company.handover ?? null,
          owner: members.find((m) => m.role === "owner")?.email ?? null,
          members: members.length,
        };
      }),
    );
    // The ones being prepared first, then the newest.
    return rows.sort((a, b) => Number(b.setup) - Number(a.setup) || b.createdAt - a.createdAt);
  },
});

/** A company without an owner yet, to be prepared and then handed over (`handOver`). */
export const createCompany = mutation({
  args: { name: v.string(), timeZone: v.string(), country: v.string() },
  handler: async (ctx, args) => {
    await requireOperator(ctx);
    return await ctx.db.insert("companies", { ...companyFields(args), setup: true });
  },
});

/** Enters a company, on this sign-in only: read-only unless it is being prepared. */
export const enter = mutation({
  args: { companyId: v.id("companies"), reason: v.string() },
  handler: async (ctx, args) => {
    const { user, authSessionId } = await requireOperator(ctx);
    const company = await namedCompany(ctx, args.companyId);
    const reason = cleanReason(args.reason);
    await leave(ctx, authSessionId);
    const expiresAt = Date.now() + SUPPORT_SESSION_MS;
    const sessionId = await ctx.db.insert("supportSessions", {
      companyId: company._id,
      operatorId: user._id,
      operatorName: displayName(user),
      operatorEmail: cleanEmail(user.email ?? ""),
      authSessionId,
      reason,
      setup: company.setup ?? false,
      expiresAt,
    });
    // Nothing is allowed after `expiresAt` anyway; this makes open screens notice.
    await ctx.scheduler.runAt(expiresAt, internal.support.expire, { sessionId });
  },
});

export const expire = internalMutation({
  args: { sessionId: v.id("supportSessions") },
  handler: async (ctx, { sessionId }) => {
    const session = await ctx.db.get(sessionId); // tenant-ok: the session that was scheduled to end
    if (session && session.endedAt === undefined) await end(ctx, session);
  },
});

export const exit = mutation({
  args: {},
  handler: async (ctx) => {
    const { authSessionId } = await requireOperator(ctx);
    await leave(ctx, authSessionId);
  },
});

/** The session the operator is inside with; refused if it ended meanwhile. */
async function requireInside(ctx: QueryCtx) {
  const { support } = await requireOperator(ctx);
  if (!support) throw new ConvexError("Tu sesión de soporte terminó. Vuelve a entrar a la empresa.");
  return support;
}

/** Allows changes in a company already in use until this session ends. The reason goes in the log. */
export const allowEditing = mutation({
  args: { reason: v.string() },
  handler: async (ctx, args) => {
    // guard: `requireInside` only answers an operator inside a company.
    const support = await requireInside(ctx);
    const editingReason = cleanReason(args.reason);
    if (supportCanEdit(support)) return;
    await ctx.db.patch(support.session._id, { editingSince: Date.now(), editingReason });
  },
});

/** The company being prepared that the operator is inside of. */
async function requirePreparing(ctx: QueryCtx) {
  const support = await requireInside(ctx);
  if (!support.company.setup) throw new ConvexError("Esta empresa ya está en uso.");
  return support;
}

/** Between the office and the phone app, to try or show both while preparing a company. */
export const setPhoneApp = mutation({
  args: { phoneApp: v.boolean() },
  handler: async (ctx, { phoneApp }) => {
    // guard: `requirePreparing` only answers an operator inside a company.
    const { session } = await requirePreparing(ctx);
    await ctx.db.patch(session._id, { phoneApp });
  },
});

/** Made-up clients, and how far each is from the centre of the company's area, in degrees. */
const SAMPLE_CLIENTS = [
  { name: "Hotel Arrecife (ejemplo)", lat: 0.008, lng: 0.004 },
  { name: "Restaurante La Palapa (ejemplo)", lat: 0.012, lng: -0.006 },
  { name: "Tienda El Faro (ejemplo)", lat: -0.009, lng: -0.007 },
  { name: "Clínica San Miguel (ejemplo)", lat: -0.004, lng: 0.011 },
  { name: "Cafetería Central (ejemplo)", lat: 0.002, lng: -0.002 },
];

/**
 * Adds the made-up clients that are missing. They get a location (which routes
 * need) only if the company's area is set, and are deleted at the handover.
 */
export const addSampleClients = mutation({
  args: {},
  handler: async (ctx) => {
    // guard: `requirePreparing` only answers an operator inside a company.
    const { company } = await requirePreparing(ctx);
    const center = company.serviceArea?.center;
    let added = 0;
    for (const sample of SAMPLE_CLIENTS) {
      const name = cleanName(sample.name);
      const normalizedName = normalizeKey(name);
      const existing = await ctx.db
        .query("clients")
        .withIndex("by_company_normalized", (q) =>
          q.eq("companyId", company._id).eq("normalizedName", normalizedName),
        )
        .first();
      if (existing) continue;
      await ctx.db.insert("clients", {
        companyId: company._id,
        name,
        normalizedName,
        deliveryCount: 0,
        location: center && { lat: center.lat + sample.lat, lng: center.lng + sample.lng },
        sample: true,
      });
      added++;
    }
    return { added };
  },
});

/**
 * Gives a prepared company to its owner. What was tried out in it goes first
 * (`finishHandover`); the logo, the settings, the vehicles, the users and the
 * real clients stay.
 */
export const handOver = mutation({
  args: { companyId: v.id("companies"), email: v.string() },
  handler: async (ctx, args) => {
    await requireOperator(ctx);
    const company = await namedCompany(ctx, args.companyId);
    if (!company.setup) throw new ConvexError("Esta empresa ya tiene dueño.");
    const email = cleanEmail(args.email);
    if (!isEmail(email)) throw new ConvexError("El correo no es válido.");
    const member = await memberByEmail(ctx, email);
    if (member && member.companyId !== company._id) {
      throw new ConvexError(`${email} ya pertenece a otra empresa.`);
    }

    // From here on nobody is inside, nor can enter until it is done.
    const sessions = await ctx.db
      .query("supportSessions")
      .withIndex("by_company", (q) => q.eq("companyId", company._id))
      .collect();
    for (const session of sessions) if (session.endedAt === undefined) await end(ctx, session);
    await ctx.db.patch(company._id, { handover: { email } });
    await ctx.scheduler.runAfter(0, internal.support.finishHandover, { companyId: company._id });
  },
});

/** Everything in these is from trying the app out: nobody was using it for real yet. */
const TRIED_OUT = ["deliveries", "visits", "clientContacts", "invoiceNumbers", "reminders", "routes"] as const;

/** One step of a handover: it goes on by itself until the company has its owner. */
export const finishHandover = internalMutation({
  args: { companyId: v.id("companies") },
  handler: async (ctx, { companyId }) => {
    const company = await ctx.db.get(companyId); // tenant-ok: internal, for the company it is told
    if (!company?.setup || !company.handover || company.handover.error) return;
    const { email } = company.handover;

    // The clients first, while the deliveries can still say which locations
    // came from them. Done again in each step, it finds nothing left to do.
    const clients = await ctx.db
      .query("clients")
      .withIndex("by_company_normalized", (q) => q.eq("companyId", companyId))
      .collect();
    for (const client of clients) {
      if (client.sample) {
        await ctx.db.delete(client._id);
      } else if (client.deliveryCount > 0) {
        const located = await ctx.db
          .query("deliveries")
          .withIndex("by_client", (q) => q.eq("clientId", client._id))
          .filter((q) => q.eq(q.field("locationSource"), "nueva"))
          .first();
        const tried =
          located?.location.lat === client.location?.lat && located?.location.lng === client.location?.lng;
        await ctx.db.patch(client._id, {
          deliveryCount: 0,
          lastDeliveryAt: undefined,
          ...(tried ? { location: undefined } : {}),
        });
      }
    }

    if ((await deleteSome(ctx, companyId, TRIED_OUT)) !== null) {
      await ctx.scheduler.runAfter(0, internal.support.finishHandover, { companyId });
      return;
    }

    // They may have joined or created another company meanwhile.
    const member = await memberByEmail(ctx, email);
    if (member && member.companyId !== companyId) {
      await ctx.db.patch(companyId, {
        handover: { email, error: `${email} ya pertenece a otra empresa.` },
      });
      return;
    }
    if (member) await ctx.db.patch(member._id, { role: "owner" });
    else await ctx.db.insert("members", { companyId, email, role: "owner" });
    await ctx.db.patch(companyId, { setup: undefined, handover: undefined });
  },
});

/** How many of the latest times support entered the settings page lists. */
const LOG_LENGTH = 50;

/** Who from the platform entered the caller's company, when and why, newest first. */
export const log = query({
  args: {},
  handler: async (ctx) => {
    const { companyId } = await requireAdmin(ctx, "manageCompany");
    const sessions = await ctx.db
      .query("supportSessions")
      .withIndex("by_company", (q) => q.eq("companyId", companyId))
      .order("desc")
      .take(LOG_LENGTH);
    return sessions.map((session) => ({
      _id: session._id,
      operator: session.operatorName,
      email: session.operatorEmail,
      enteredAt: session._creationTime,
      // Null while they are still inside.
      endedAt: session.endedAt ?? null,
      reason: session.reason,
      setup: session.setup,
      editingSince: session.editingSince ?? null,
      editingReason: session.editingReason ?? null,
    }));
  },
});
