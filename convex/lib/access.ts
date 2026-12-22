import { getAuthSessionId, getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { isOperatorEmail } from "./operators";
import { cleanEmail } from "./text";

// Who can do what. A person has access when their Google account's email is a
// member of a company (`members` table), with one role. Every public
// function starts with one of the `require…` guards below, which also say which
// company the caller belongs to; everything it then reads or writes is that
// company's (`getOwned`, and indexes that start with `companyId`).
//
// The one exception to membership is an operator of the platform who entered a
// company to prepare it or to give support (`convex/support.ts`): `getViewer`
// gives them that company, as themselves, for as long as their session lasts.

/** The role stored for each member of a company. */
export type Role = Doc<"members">["role"];

/**
 * What app versions from before companies call the role: they only know the
 * office and the drivers. Still returned by `users.me` for them; null for a
 * role they have no screen for.
 */
export type LegacyRole = "admin" | "driver";

/**
 * - deliver: the phone app for registering deliveries is their home screen.
 * - visit: the phone app for registering sales visits is their home screen.
 * - office: the day-to-day work (deliveries, visits, routes, clients, vehicles, payments).
 * - manageUsers: add and remove members.
 * - manageCompany: change the company's settings.
 */
export type Capability = "deliver" | "visit" | "office" | "manageUsers" | "manageCompany";

const CAPABILITIES: Record<Role, readonly Capability[]> = {
  owner: ["office", "manageUsers", "manageCompany"],
  admin: ["office", "manageUsers", "manageCompany"],
  office: ["office"],
  driver: ["deliver"],
  sales: ["visit"],
  driverSales: ["deliver", "visit"],
};

/** Nothing for someone without a role, or with one this version doesn't know. */
export function capabilitiesFor(role: Role | null | undefined): readonly Capability[] {
  return (role && CAPABILITIES[role]) ?? [];
}

export function legacyRole(role: Role | null | undefined): LegacyRole | null {
  const can = capabilitiesFor(role);
  if (can.includes("office")) return "admin";
  return can.includes("deliver") ? "driver" : null;
}

/** The membership of an email, however it was typed. An email is in at most one company. */
export async function memberByEmail(ctx: QueryCtx, email: string | undefined) {
  if (!email) return null;
  return await ctx.db
    .query("members")
    .withIndex("by_email", (q) => q.eq("email", cleanEmail(email)))
    .first();
}

/** An operator inside a company right now. */
export type Support = { session: Doc<"supportSessions">; company: Doc<"companies"> };

/** Whether an operator inside may change things: always while it's being prepared, else only if they allowed it. */
export const supportCanEdit = ({ session, company }: Support) =>
  company.setup === true || session.editingSince !== undefined;

/** The signed-in user, whoever they are. */
async function signedInUser(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);
  return userId === null ? null : await ctx.db.get(userId); // tenant-ok: the caller's own user
}

/** The company the caller is inside of as an operator, on this sign-in, if any. */
async function currentSupport(ctx: QueryCtx, user: Doc<"users">): Promise<Support | null> {
  // Checked every time: taking an email off the list ends its access at once.
  if (!isOperatorEmail(user.email, process.env)) return null;
  const authSessionId = await getAuthSessionId(ctx);
  if (authSessionId === null) return null;
  const session = await ctx.db
    .query("supportSessions")
    .withIndex("by_auth_session", (q) => q.eq("authSessionId", authSessionId).eq("endedAt", undefined))
    .first();
  if (!session || session.operatorId !== user._id || session.expiresAt <= Date.now()) return null;
  const company = await ctx.db.get(session.companyId); // tenant-ok: the company they entered
  return company && !company.handover ? { session, company } : null;
}

/** An operator of the platform, and the company they are inside of, if any. */
export async function requireOperator(ctx: QueryCtx) {
  const user = await signedInUser(ctx);
  if (user === null || !isOperatorEmail(user.email, process.env)) {
    throw new ConvexError("No tienes acceso a esta página.");
  }
  const authSessionId = await getAuthSessionId(ctx);
  if (authSessionId === null) throw new ConvexError("No tienes acceso a esta página.");
  return { user, authSessionId, support: await currentSupport(ctx, user) };
}

/** Only a mutation's `ctx.db` can write. */
const isMutation = (ctx: QueryCtx) => "insert" in ctx.db;

/**
 * The signed-in user and what they are in: their membership or, for an
 * operator inside a company, that company (`support`, and no `member`). Looked
 * up on every call, so removing a member (or changing their role) takes effect
 * right away.
 *
 * Every public function goes through here, so this is also where an operator
 * who is only looking is kept from changing anything.
 */
export async function getViewer(ctx: QueryCtx): Promise<{
  user: Doc<"users">;
  member: Doc<"members"> | null;
  support: Support | null;
  /** The company and what they are in it; null for someone in none. */
  access: { companyId: Id<"companies">; role: Role } | null;
} | null> {
  const user = await signedInUser(ctx);
  if (user === null) return null;

  const support = await currentSupport(ctx, user);
  if (support) {
    if (isMutation(ctx) && !supportCanEdit(support)) {
      throw new ConvexError("Entraste como soporte en modo solo lectura. Permite editar para hacer cambios.");
    }
    const role = support.company.setup && support.session.phoneApp ? "driverSales" : "admin";
    return { user, member: null, support, access: { companyId: support.company._id, role } };
  }

  const member = await memberByEmail(ctx, user.email);
  return { user, member, support: null, access: member && { companyId: member.companyId, role: member.role } };
}

/** Any member of a company, or an operator inside it. */
export async function requireUser(ctx: QueryCtx) {
  const viewer = await getViewer(ctx);
  if (viewer === null || viewer.access === null) {
    throw new ConvexError("No tienes acceso a esta aplicación.");
  }
  const { user, member, support, access } = viewer;
  return { user, member, support, ...access };
}

/**
 * For what an operator never does in a company already in use, not even with
 * editing allowed: act as its people, or take its data out.
 */
export function refuseLiveSupport({ support }: { support: Support | null }) {
  if (support && !support.company.setup) {
    throw new ConvexError("Soporte no puede hacer esto en una empresa en uso. Pídeselo a su administrador.");
  }
}

/** A member who can do any of `anyOf`; the others are told `refusal`. */
async function requireAny(ctx: QueryCtx, anyOf: readonly Capability[], refusal: string) {
  const viewer = await requireUser(ctx);
  const can = capabilitiesFor(viewer.role);
  if (!anyOf.some((capability) => can.includes(capability))) throw new ConvexError(refusal);
  return viewer;
}

const OFFICE_ONLY = "Solo el administrador puede hacer esto.";

/** The day-to-day work of the office: owner, admin and office. */
export const requireOffice = (ctx: QueryCtx) => requireAny(ctx, ["office"], OFFICE_ONLY);

/** Users and company settings: owner and admin. */
export const requireAdmin = (ctx: QueryCtx, capability: "manageUsers" | "manageCompany") =>
  requireAny(ctx, [capability], OFFICE_ONLY);

/**
 * Registering deliveries and what that needs (clients, vehicles): the drivers,
 * and the office, who sometimes deliver too.
 */
export const requireDelivery = (ctx: QueryCtx) =>
  requireAny(ctx, ["deliver", "office"], "Tu usuario no registra entregas.");

/**
 * The sales visits, for a caller with any of `anyOf`: the salespeople register
 * them, the office reviews them.
 */
export const requireVisits = (ctx: QueryCtx, ...anyOf: ("visit" | "office")[]) =>
  requireAny(ctx, anyOf, "Tu usuario no tiene acceso a las visitas.");

/** The caller's company. It exists for as long as it has members. */
export async function getCompany(ctx: QueryCtx, companyId: Id<"companies">) {
  const company = await ctx.db.get(companyId); // tenant-ok: the caller's own company
  if (company === null) throw new ConvexError("No tienes acceso a esta aplicación.");
  return company;
}

type TenantTable =
  | "clients"
  | "vehicles"
  | "deliveries"
  | "routes"
  | "reminders"
  | "invoiceNumbers"
  | "members"
  | "visits"
  | "clientContacts";

/**
 * The row with that id, or null when it doesn't exist or belongs to another
 * company: an id from somewhere else behaves exactly like a deleted one.
 */
export async function getOwned<Table extends TenantTable>(
  ctx: QueryCtx,
  companyId: Id<"companies">,
  id: Id<Table> | null | undefined,
): Promise<Doc<Table> | null> {
  if (!id) return null;
  const row = await ctx.db.get(id as Id<TenantTable>); // tenant-ok: checked right below
  return row !== null && row.companyId === companyId ? (row as unknown as Doc<Table>) : null;
}

export function displayName(user: Doc<"users">): string {
  return user.name?.trim() || user.email || "Sin nombre";
}
