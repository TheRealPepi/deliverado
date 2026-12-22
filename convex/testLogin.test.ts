// @vitest-environment edge-runtime
import { expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { APP_URL } from "./lib/origins";
import { TEST_COMPANY_NAME, TEST_OWNER_EMAIL, TEST_USERS } from "./lib/testLogin";
import { setup } from "./test.setup";

const enable = () => vi.stubEnv("TEST_LOGIN_SECRET", "un-secreto-de-prueba-largo");

/** The companies with that name, and the members of the first one. */
async function testCompany(t: Awaited<ReturnType<typeof setup>>["t"]) {
  return await t.run(async (ctx) => {
    const companies = (await ctx.db.query("companies").collect()).filter(
      (company) => company.name === TEST_COMPANY_NAME,
    );
    const of = <Row extends { companyId: unknown }>(rows: Row[]) =>
      rows.filter((row) => row.companyId === companies[0]?._id);
    return {
      companies,
      members: of(await ctx.db.query("members").collect()),
      clients: of(await ctx.db.query("clients").collect()),
      vehicles: of(await ctx.db.query("vehicles").collect()),
    };
  });
}

test("a deployment without the test sign-in runs none of it", async () => {
  const { t } = await setup();
  const refused = "no tiene el inicio de sesión de prueba";

  await expect(t.mutation(internal.testLogin.seed, {})).rejects.toThrow(refused);
  await expect(t.mutation(internal.testLogin.ensureUser, { email: TEST_OWNER_EMAIL })).rejects.toThrow(refused);
  await expect(t.mutation(internal.testLogin.reset, {})).rejects.toThrow(refused);

  // Nor the one the real app signs in with, whatever its env vars say.
  enable();
  vi.stubEnv("SITE_URL", APP_URL);
  await expect(t.mutation(internal.testLogin.seed, {})).rejects.toThrow(refused);
  expect((await testCompany(t)).companies).toEqual([]);
});

test("seeding creates the test company once, with a member for each role", async () => {
  const { t } = await setup();
  enable();

  const first = await t.mutation(internal.testLogin.seed, {});
  expect(first.createdCompany).toBe(true);
  const again = await t.mutation(internal.testLogin.seed, {});
  expect(again).toMatchObject({ companyId: first.companyId, createdCompany: false, addedMembers: [] });

  const { companies, members, clients, vehicles } = await testCompany(t);
  expect(companies).toHaveLength(1);
  expect(members.map((m) => [m.email, m.role]).sort()).toEqual(
    TEST_USERS.filter((u) => u.role !== null)
      .map((u) => [u.email, u.role])
      .sort(),
  );
  expect(clients.map((c) => c.name)).toContain("HOTEL ARRECIFE");
  expect(clients).toHaveLength(4);
  expect(vehicles.map((v) => v.name)).toEqual(["CAMIONETA 1"]);
});

test("a test user signs in with their role, in the test company alone", async () => {
  const { t, as, client } = await setup();
  enable();
  await client("Hotel Cozumel");
  await t.mutation(internal.testLogin.seed, {});

  for (const testUser of TEST_USERS) {
    const userId = await t.mutation(internal.testLogin.ensureUser, { email: testUser.email });
    // The same account the next time.
    expect(await t.mutation(internal.testLogin.ensureUser, { email: testUser.email })).toBe(userId);

    const me = await as(userId).query(api.users.me, {});
    expect(me).toMatchObject({
      email: testUser.email,
      name: testUser.name,
      memberRole: testUser.role,
      canCreateCompany: testUser.role === null,
    });
    expect(me?.company?.name ?? null).toBe(testUser.role === null ? null : TEST_COMPANY_NAME);
  }

  // What they see is the test company's, not what the first company has.
  const driver = TEST_USERS.find((u) => u.role === "driver")!;
  const driverId = await t.mutation(internal.testLogin.ensureUser, { email: driver.email });
  const names = (await as(driverId).query(api.clients.list, {})).map((c) => c.name);
  expect(names).toContain("HOTEL ARRECIFE");
  expect(names).not.toContain("Hotel Cozumel");

  const outsider = TEST_USERS.find((u) => u.role === null)!;
  const outsiderId = await t.mutation(internal.testLogin.ensureUser, { email: outsider.email });
  await expect(as(outsiderId).query(api.clients.list, {})).rejects.toThrow("No tienes acceso");
});

test("only the test users get an account this way", async () => {
  const { t } = await setup();
  enable();
  await expect(
    t.mutation(internal.testLogin.ensureUser, { email: "duena@example.com" }),
  ).rejects.toThrow("no es de un usuario de prueba");
});

test("resetting deletes the test company and nothing else", async () => {
  vi.useFakeTimers();
  const { t, companyId, otherCompanyId } = await setup();
  enable();
  expect(await t.mutation(internal.testLogin.reset, {})).toEqual({ status: "not_found" });

  await t.mutation(internal.testLogin.seed, {});
  const ownerId = await t.mutation(internal.testLogin.ensureUser, { email: TEST_OWNER_EMAIL });

  await t.mutation(internal.testLogin.reset, {});
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  expect((await testCompany(t)).companies).toEqual([]);
  expect(await t.run(async (ctx) => await ctx.db.get(ownerId))).toBeNull();
  expect(await t.run(async (ctx) => await ctx.db.get(companyId))).not.toBeNull();
  expect(await t.run(async (ctx) => await ctx.db.get(otherCompanyId))).not.toBeNull();

  // And it can be seeded again.
  expect((await t.mutation(internal.testLogin.seed, {})).createdCompany).toBe(true);
});

test("a test company that somebody real was added to isn't deleted", async () => {
  const { t, as } = await setup();
  enable();
  await t.mutation(internal.testLogin.seed, {});
  const ownerId = await t.mutation(internal.testLogin.ensureUser, { email: TEST_OWNER_EMAIL });
  await as(ownerId).mutation(api.members.add, { email: "alguien@gmail.com", role: "driver" });

  await expect(t.mutation(internal.testLogin.reset, {})).rejects.toThrow("alguien@gmail.com");
  expect((await testCompany(t)).companies).toHaveLength(1);
});
