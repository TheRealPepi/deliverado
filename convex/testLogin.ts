import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import { memberByEmail } from "./lib/access";
import {
  TEST_COMPANY_NAME,
  TEST_EMAIL_DOMAIN,
  TEST_OWNER_EMAIL,
  TEST_USERS,
  testLoginSecret,
  testUserByEmail,
} from "./lib/testLogin";
import { cleanName, normalizeKey } from "./lib/text";
import { companyMembers, userByEmail } from "./members";

// The test company and its people, for the sign-in without Google of a
// development deployment (see `lib/testLogin.ts`). All internal: run by whoever
// operates the installation, and by the test sign-in itself.
//
//   npx convex run testLogin:seed    → creates what is missing.
//   npx convex run testLogin:reset   → deletes the test company; seed it again after.

/** Nothing here runs on a deployment without the test sign-in: never in production. */
function requireTestLogin() {
  if (testLoginSecret(process.env) === null) {
    throw new ConvexError("Este deployment no tiene el inicio de sesión de prueba.");
  }
}

/** A few clients around Cozumel, so the lists and the route builder have something. */
const TEST_CLIENTS = [
  { name: "Hotel Arrecife", location: { lat: 20.5083, lng: -86.9458 }, address: "Av. Rafael E. Melgar 100" },
  { name: "Restaurante La Palapa", location: { lat: 20.5121, lng: -86.9494 }, address: "Calle 2 Norte 45" },
  { name: "Tienda El Faro", location: { lat: 20.4975, lng: -86.9512 }, address: "Av. 30 Sur 210" },
  { name: "Clínica San Miguel", location: undefined, address: undefined },
];

const TEST_VEHICLE = "Camioneta 1";

/**
 * Creates the test company with a member for each role, some clients and a
 * vehicle. Only what is missing: running it again changes nothing that is there.
 */
export const seed = internalMutation({
  args: {},
  handler: async (ctx) => {
    requireTestLogin();

    const owner = await memberByEmail(ctx, TEST_OWNER_EMAIL);
    const companyId =
      owner?.companyId ??
      (await ctx.db.insert("companies", {
        name: TEST_COMPANY_NAME,
        timeZone: "America/Cancun",
        country: "MX",
        phoneCountryCode: "52",
      }));

    const added: string[] = [];
    for (const { email, role } of TEST_USERS) {
      if (role === null || (await memberByEmail(ctx, email))) continue;
      await ctx.db.insert("members", { companyId, email, role });
      added.push(email);
    }

    const anyClient = await ctx.db
      .query("clients")
      .withIndex("by_company_normalized", (q) => q.eq("companyId", companyId))
      .first();
    if (anyClient === null) {
      for (const client of TEST_CLIENTS) {
        const name = cleanName(client.name);
        await ctx.db.insert("clients", {
          companyId,
          name,
          normalizedName: normalizeKey(name),
          deliveryCount: 0,
          location: client.location,
          address: client.address,
        });
      }
    }

    const anyVehicle = await ctx.db
      .query("vehicles")
      .withIndex("by_company_normalized", (q) => q.eq("companyId", companyId))
      .first();
    if (anyVehicle === null) {
      const name = cleanName(TEST_VEHICLE);
      await ctx.db.insert("vehicles", {
        companyId,
        name,
        normalizedName: normalizeKey(name),
        active: true,
      });
    }

    return { companyId, createdCompany: owner === null, addedMembers: added };
  },
});

/**
 * The account of a test user, made the first time they sign in: what Google
 * sign-in does for everyone else. Called by the test sign-in (`auth.ts`).
 */
export const ensureUser = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, args): Promise<Id<"users">> => {
    requireTestLogin();
    const testUser = testUserByEmail(args.email);
    if (testUser === null) throw new ConvexError("Ese correo no es de un usuario de prueba.");

    const existing = await userByEmail(ctx, testUser.email);
    if (existing) return existing._id;
    return await ctx.db.insert("users", { name: testUser.name, email: testUser.email });
  },
});

/**
 * Deletes the test company with everything in it (`privacy.deleteCompany`), to
 * start clean. It goes on by itself until it is done; run `seed` after that.
 */
export const reset = internalMutation({
  args: {},
  handler: async (ctx): Promise<{ status: string }> => {
    requireTestLogin();
    const owner = await memberByEmail(ctx, TEST_OWNER_EMAIL);
    if (owner === null) return { status: "not_found" };

    // Only a company of test users alone: never one somebody real is in.
    const members = await companyMembers(ctx, owner.companyId);
    const outsider = members.find((member) => !member.email.endsWith(`@${TEST_EMAIL_DOMAIN}`));
    if (outsider) {
      throw new ConvexError(
        `La empresa de prueba tiene un usuario que no es de prueba (${outsider.email}). Quítalo antes.`,
      );
    }

    const company = await ctx.db.get(owner.companyId); // tenant-ok: the test company, found by its owner
    if (company === null) return { status: "not_found" };
    const { status } = await ctx.runMutation(internal.privacy.deleteCompany, {
      companyId: company._id,
      confirm: company.name,
    });
    return { status };
  },
});
