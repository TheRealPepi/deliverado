// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { isOperatorEmail } from "./lib/operators";
import { SUPPORT_SESSION_MS } from "./support";
import { HERE, OFFICE_EMAIL, OWNER_EMAIL, RIVAL_DRIVER_EMAIL, setupVisits } from "./test.setup";

// The operators of the platform: preparing a company and handing it over, and
// entering one in use, as themselves, to look and (only if allowed) to change.

const OPERATOR_EMAIL = "soporte@deliverado.example";
const REASON = "Revisar un reporte del cliente";
const READ_ONLY = "solo lectura";
const NEVER = "Soporte no puede";

afterEach(() => {
  vi.useRealTimers();
});

async function setupSupport() {
  vi.useFakeTimers();
  vi.stubEnv("SUPPORT_EMAILS", `otra@deliverado.example, ${OPERATOR_EMAIL.toUpperCase()}`);
  vi.stubEnv("CONVEX_SITE_URL", "https://prueba.convex.site");
  const base = await setupVisits();
  const { t } = base;
  const operatorId = await t.run(
    async (ctx) => await ctx.db.insert("users", { name: "Sofía Soporte", email: OPERATOR_EMAIL }),
  );
  /** The operator on one device: each has its own sign-in. */
  const device = async () => {
    const session = await t.run(
      async (ctx) =>
        await ctx.db.insert("authSessions", { userId: operatorId, expirationTime: Date.now() + 1e10 }),
    );
    return t.withIdentity({ subject: `${operatorId}|${session}` });
  };
  const asOperator = await device();
  const me = async (who = asOperator) => (await who.query(api.users.me, {}))!;
  const enter = (companyId: Id<"companies">) => asOperator.mutation(api.support.enter, { companyId, reason: REASON });
  /** A company being prepared, with the operator inside. */
  const prepare = async () => {
    const id = await asOperator.mutation(api.support.createCompany, {
      name: "Prospecto SA",
      timeZone: "America/Cancun",
      country: "MX",
    });
    await enter(id);
    return id;
  };
  const settle = () => t.finishAllScheduledFunctions(vi.runAllTimers);
  return { ...base, operatorId, device, asOperator, me, enter, prepare, settle };
}

test("the operators are the emails of SUPPORT_EMAILS, and nobody without it", () => {
  const env = { SUPPORT_EMAILS: "Ana@x.com, luis@x.com\neva@x.com" };
  for (const email of ["ana@x.com", " LUIS@x.com ", "eva@x.com"]) expect(isOperatorEmail(email, env)).toBe(true);
  for (const email of ["x.com", "na@x.com", "", undefined]) expect(isOperatorEmail(email, env)).toBe(false);
  expect(isOperatorEmail("ana@x.com", {})).toBe(false);
  expect(isOperatorEmail("", { SUPPORT_EMAILS: "," })).toBe(false);
});

test("only an operator can use any of it", async () => {
  const { asOwner, asOutsider, t, companyId, otherCompanyId } = await setupSupport();
  for (const who of [asOwner, asOutsider, t]) {
    const refused = (call: Promise<unknown>) => expect(call).rejects.toThrow("No tienes acceso");
    await refused(who.query(api.support.companies, {}));
    await refused(
      who.mutation(api.support.createCompany, { name: "Otra", timeZone: "America/Cancun", country: "MX" }),
    );
    await refused(who.mutation(api.support.enter, { companyId: otherCompanyId, reason: REASON }));
    await refused(who.mutation(api.support.handOver, { companyId, email: "x@example.com" }));
    await refused(who.mutation(api.support.allowEditing, { reason: REASON }));
    await refused(who.mutation(api.support.setPhoneApp, { phoneApp: true }));
    await refused(who.mutation(api.support.addSampleClients, {}));
    await refused(who.mutation(api.support.exit, {}));
  }
});

test("an operator sees nothing of a company until they enter it", async () => {
  const { asOperator, me, enter, companyId, asAdmin } = await setupSupport();
  expect(await me()).toMatchObject({ operator: true, company: null, support: null, canCreateCompany: false });
  await expect(asOperator.query(api.clients.listAdmin, {})).rejects.toThrow("No tienes acceso");

  await enter(companyId);
  expect(await me()).toMatchObject({
    company: { _id: companyId },
    memberRole: "admin",
    support: { setup: false, canEdit: false },
  });
  // Not one of the company's people, for anybody.
  const members = await asAdmin.query(api.members.list, {});
  expect(members.map((m) => m.email)).not.toContain(OPERATOR_EMAIL);
  expect((await asOperator.query(api.members.list, {})).some((m) => m.isMe)).toBe(false);
});

test("they see that company alone, and only on the device they entered with", async () => {
  const { asOperator, asDriver, asRivalDriver, deliveryArgs, device, me, enter, companyId, otherCompanyId } =
    await setupSupport();
  const mine = await asDriver.mutation(api.deliveries.create, await deliveryArgs());
  const rival = await asRivalDriver.mutation(api.deliveries.create, await deliveryArgs());
  const phone = await device();

  await enter(companyId);
  expect(await asOperator.query(api.deliveries.get, { id: mine })).not.toBeNull();
  expect(await asOperator.query(api.deliveries.get, { id: rival })).toBeNull();
  expect((await me(phone)).company).toBeNull();

  // Entering another one leaves this one.
  await enter(otherCompanyId);
  expect(await asOperator.query(api.deliveries.get, { id: mine })).toBeNull();
  expect(await asOperator.query(api.deliveries.get, { id: rival })).not.toBeNull();
});

test("in a company in use nothing can be changed until they allow it", async () => {
  const { asOperator, enter, companyId, client, photo, row } = await setupSupport();
  const clientId = await client("HOTEL");
  await enter(companyId);
  const refused = (call: Promise<unknown>) => expect(call).rejects.toThrow(READ_ONLY);
  const other = { name: "Otro", timeZone: "America/Cancun", country: "MX" };
  await refused(asOperator.mutation(api.companies.update, { ...other, tagline: "" }));
  await refused(asOperator.mutation(api.companies.generateLogoUploadUrl, {}));
  await refused(asOperator.mutation(api.companies.setLogo, { storageId: await photo(), width: 200, height: 200 }));
  await refused(asOperator.mutation(api.companies.create, other));
  await refused(asOperator.mutation(api.clients.rename, { clientId, name: "Otro" }));
  await refused(asOperator.mutation(api.vehicles.create, { name: "Camioneta" }));
  await refused(asOperator.mutation(api.members.add, { email: "x@example.com", role: "admin" }));
  await refused(asOperator.mutation(api.deliveries.generateUploadUrl, {}));

  await asOperator.mutation(api.support.allowEditing, {});
  await asOperator.mutation(api.clients.rename, { clientId, name: "Hotel Nuevo" });
  expect((await row(clientId)).name).toBe("HOTEL NUEVO");

  // It ends with the session.
  await enter(companyId);
  await refused(asOperator.mutation(api.clients.rename, { clientId, name: "Otro" }));
});

test("support can onboard a driver in a live company only after allowing edits", async () => {
  const { asOperator, operatorId, enter, companyId, row, signIn } = await setupSupport();
  const email = "nuevo@example.com";
  const addDriver = (email: string) => asOperator.mutation(api.members.add, { email, role: "driver" });
  await enter(companyId);
  await expect(addDriver(email)).rejects.toThrow(READ_ONLY);
  await asOperator.mutation(api.support.allowEditing, {});

  const id = await addDriver(email);
  expect(await row(id)).toMatchObject({ companyId, email, role: "driver", addedBy: operatorId });
  await expect(addDriver(email)).rejects.toThrow("ya es usuario");
  await expect(addDriver(RIVAL_DRIVER_EMAIL)).rejects.toThrow("otra empresa");
  await expect(addDriver(OPERATOR_EMAIL.toUpperCase())).rejects.toThrow("cuentas de operadores");
  await expect(
    asOperator.mutation(api.members.add, { email: "otra@example.com", role: "owner" }),
  ).rejects.toThrow("solo tiene un dueño");

  await asOperator.mutation(api.support.exit, {});
  const driver = await signIn("Nuevo Chofer", email);
  expect(await driver.query(api.users.me, {})).toMatchObject({ company: { _id: companyId }, memberRole: "driver" });
});

test("support can add an administrator but cannot make another operator one", async () => {
  const { asOperator, enter, companyId, signIn } = await setupSupport();
  await enter(companyId);
  await asOperator.mutation(api.support.allowEditing, {});
  const addAdmin = (email: string) => asOperator.mutation(api.members.add, { email, role: "admin" });
  await expect(addAdmin("otra@deliverado.example")).rejects.toThrow("cuentas de operadores");
  const email = "admin@example.com";
  await addAdmin(email);
  const admin = await signIn("Nueva Administradora", email);
  expect(await admin.query(api.users.me, {})).toMatchObject({ company: { _id: companyId }, memberRole: "admin" });
});

test("support can change roles in a live company only after allowing edits", async () => {
  const { asOperator, asAdmin, enter, companyId, otherCompanyId, memberId, row, t } = await setupSupport();
  const member = await memberId(OFFICE_EMAIL);
  const rival = await t.run(
    async (ctx) => (await ctx.db.query("members").collect()).find((m) => m.email === RIVAL_DRIVER_EMAIL)!._id,
  );
  const setRole = (memberId: Id<"members">, role: "admin" | "driver" | "owner") =>
    asOperator.mutation(api.members.setRole, { memberId, role });
  await enter(companyId);
  await expect(setRole(member, "driver")).rejects.toThrow(READ_ONLY);
  await asOperator.mutation(api.support.allowEditing, {});

  await setRole(member, "admin");
  expect((await row(member)).role).toBe("admin");
  await setRole(member, "driver");
  expect((await row(member)).role).toBe("driver");

  await expect(setRole(member, "owner")).rejects.toThrow("solo tiene un dueño");
  await expect(setRole(await memberId(OWNER_EMAIL), "driver")).rejects.toThrow("El dueño");
  await expect(setRole(rival, "admin")).rejects.toThrow("ya no existe");

  // Nor an operator the company itself added: that would outlast the session.
  const operator = await t.run(
    async (ctx) => await ctx.db.insert("members", { companyId, email: "otra@deliverado.example", role: "driver" }),
  );
  await expect(setRole(operator, "admin")).rejects.toThrow("cuentas de operadores");
  await asAdmin.mutation(api.members.setRole, { memberId: operator, role: "office" });

  // Being allowed in one company allows nothing in the next.
  await enter(otherCompanyId);
  await expect(setRole(rival, "admin")).rejects.toThrow(READ_ONLY);
});

test("some things support never does in a company in use, even with editing allowed", async () => {
  const { asOperator, enter, companyId, client, deliveryArgs, visitArgs, memberId } = await setupSupport();
  const clientId = await client("HOTEL");
  const member = await memberId(OFFICE_EMAIL);
  await enter(companyId);
  const never = async () => {
    const refused = (call: Promise<unknown>) => expect(call).rejects.toThrow(NEVER);
    await refused(asOperator.query(api.privacy.exportPage, { table: "clients", cursor: null }));
    await refused(asOperator.action(api.reminders.testSender, {}));
  };
  await never();
  await asOperator.mutation(api.support.allowEditing, { reason: REASON });
  await never();
  const refused = (call: Promise<unknown>) => expect(call).rejects.toThrow(NEVER);
  await refused(asOperator.mutation(api.deliveries.create, await deliveryArgs()));
  await refused(asOperator.mutation(api.members.remove, { memberId: member }));
  await refused(asOperator.mutation(api.companies.setWhatsAppToken, { token: "" }));
  await refused(asOperator.mutation(api.reminders.sendTest, { clientId }));
  await expect(asOperator.mutation(api.visits.report, await visitArgs())).rejects.toThrow("visitas");
  // Nor what is only for a company being prepared.
  await expect(asOperator.mutation(api.support.addSampleClients, {})).rejects.toThrow("en uso");
  await expect(asOperator.mutation(api.support.setPhoneApp, { phoneApp: true })).rejects.toThrow("en uso");
  await expect(
    asOperator.mutation(api.support.handOver, { companyId, email: "x@example.com" }),
  ).rejects.toThrow("ya tiene dueño");
});

test("a session ends on leaving, when its time is up, and when the email is off the list", async () => {
  const { asOperator, me, enter, companyId, t, asOwner, settle } = await setupSupport();
  await enter(companyId);
  await asOperator.mutation(api.support.exit, {});
  expect((await me()).company).toBeNull();

  // Even if the scheduled job is late.
  await enter(companyId);
  vi.setSystemTime(Date.now() + SUPPORT_SESSION_MS + 1000);
  expect((await me()).company).toBeNull();
  await expect(asOperator.mutation(api.support.allowEditing, { reason: REASON })).rejects.toThrow("terminó");
  await settle();
  const sessions = await t.run(async (ctx) => await ctx.db.query("supportSessions").collect());
  expect(sessions.every((s) => s.endedAt !== undefined && s.endedAt <= s.expiresAt)).toBe(true);
  expect(await asOwner.query(api.support.log, {})).toHaveLength(2);

  await enter(companyId);
  vi.stubEnv("SUPPORT_EMAILS", "otra@deliverado.example");
  expect(await me()).toMatchObject({ operator: false, company: null });
});

test("each time support enters is kept, with or without a reason, for that company's owner and admins alone", async () => {
  const { asOperator, enter, companyId, asOwner, asAdmin, asOffice, asRivalAdmin } = await setupSupport();
  await enter(companyId);
  await asOperator.mutation(api.support.allowEditing, { reason: "Corregir un cliente" });
  for (const who of [asOwner, asAdmin]) {
    expect(await who.query(api.support.log, {})).toMatchObject([
      {
        operator: "Sofía Soporte",
        email: OPERATOR_EMAIL,
        reason: REASON,
        endedAt: null,
        setup: false,
        editingReason: "Corregir un cliente",
      },
    ]);
  }
  await expect(asOffice.query(api.support.log, {})).rejects.toThrow();
  expect(await asRivalAdmin.query(api.support.log, {})).toEqual([]);

  await asOperator.mutation(api.support.enter, { companyId });
  expect((await asOwner.query(api.support.log, {}))[0]).toMatchObject({ reason: null, editingSince: null });
});

test("a company being prepared can be set up and tried, and sends no reminders", async () => {
  const { asOperator, me, prepare, deliveryArgs, visitArgs, t, row } = await setupSupport();
  const companyId = await prepare();
  expect(await me()).toMatchObject({ support: { setup: true, canEdit: true }, memberRole: "admin" });
  const area = {
    center: HERE,
    bounds: { west: HERE.lng - 1, south: HERE.lat - 1, east: HERE.lng + 1, north: HERE.lat + 1 },
  };
  await asOperator.mutation(api.companies.update, {
    name: "Prospecto SA",
    timeZone: "America/Cancun",
    country: "MX",
    tagline: "",
    serviceArea: area,
  });
  expect(await asOperator.mutation(api.support.addSampleClients, {})).toEqual({ added: 5 });
  expect(await asOperator.mutation(api.support.addSampleClients, {})).toEqual({ added: 0 });

  await asOperator.mutation(api.support.setPhoneApp, { phoneApp: true });
  expect((await me()).memberRole).toBe("driverSales");
  const [sample] = await asOperator.query(api.clients.list, {});
  const deliveryId = await asOperator.mutation(
    api.deliveries.create,
    await deliveryArgs({ clientId: sample._id, payment: "credito" }),
  );
  expect(await row(deliveryId)).toMatchObject({ companyId, driverName: "Sofía Soporte" });
  await asOperator.mutation(api.visits.report, await visitArgs());
  await asOperator.mutation(api.support.setPhoneApp, { phoneApp: false });

  const clientId = sample._id;
  await expect(asOperator.mutation(api.reminders.sendTest, { clientId })).rejects.toThrow(NEVER);
  await t.run(async (ctx) => {
    await ctx.db.patch(companyId, { reminders: { startDate: "2020-01-01" } });
    await ctx.db.patch(clientId, { email: "x@example.com", notifyBy: "email", creditDays: 1 });
  });
  expect(await t.mutation(internal.reminders.tick, { now: Date.UTC(2030, 0, 1, 20) })).toEqual({ started: [] });
  expect(await t.query(internal.reminders.testBatches, { companyId, clientId })).toEqual([]);
});

test("the handover deletes what was tried out, keeps the rest and makes the owner", async () => {
  const s = await setupSupport();
  const { asOperator, me, prepare, deliveryArgs, visitArgs, photo, t, signIn, settle } = s;
  const companyId = await prepare();
  await asOperator.mutation(api.vehicles.create, { name: "Camioneta" });
  await asOperator.mutation(api.members.add, { email: "chofer@prospecto.example", role: "driver" });
  await asOperator.mutation(api.support.addSampleClients, {});
  const realId = await asOperator.mutation(api.clients.create, {
    name: "Cliente Real",
    prospect: false,
    contactName: "",
    phone: "",
    address: "",
    notes: "",
    email: "",
    whatsapp: "",
    creditDays: null,
    notifyBy: null,
  });
  const logo = await photo();
  await t.run(async (ctx) => await ctx.db.patch(companyId, { logo: { storageId: logo, width: 200, height: 200 } }));
  await asOperator.mutation(api.support.setPhoneApp, { phoneApp: true });
  await asOperator.mutation(api.deliveries.create, await deliveryArgs({ clientId: realId, clientName: "Cliente Real" }));
  // Someone new, made up by a delivery and by a visit.
  await asOperator.mutation(api.deliveries.create, await deliveryArgs({ clientName: "Inventado", invoice: "F-2" }));
  await asOperator.mutation(api.visits.report, await visitArgs({ clientName: "Prospecto inventado" }));

  const email = "Duena@Prospecto.example";
  await expect(asOperator.mutation(api.support.handOver, { companyId, email: "nada" })).rejects.toThrow("correo");
  await expect(asOperator.mutation(api.support.handOver, { companyId, email: OWNER_EMAIL })).rejects.toThrow(
    "ya pertenece a otra empresa",
  );

  await asOperator.mutation(api.support.handOver, { companyId, email });
  expect((await me()).company).toBeNull();
  await expect(s.enter(companyId)).rejects.toThrow("se está entregando");
  await settle();

  const asNewOwner = await signIn("Dueña Nueva", "duena@prospecto.example");
  expect(await asNewOwner.query(api.users.me, {})).toMatchObject({
    memberRole: "owner",
    company: { _id: companyId, name: "Prospecto SA", logo: { width: 200 } },
    support: null,
    operator: false,
  });
  const of = async (table: "clients" | "deliveries" | "visits" | "clientContacts" | "invoiceNumbers" | "vehicles") =>
    (await t.run(async (ctx) => await ctx.db.query(table).collect())).filter((r) => r.companyId === companyId);
  for (const table of ["deliveries", "visits", "clientContacts", "invoiceNumbers"] as const) {
    expect(await of(table)).toEqual([]);
  }
  expect(await of("vehicles")).toHaveLength(1);
  const clients = await of("clients");
  expect(clients).toMatchObject([{ _id: realId, deliveryCount: 0 }]);
  expect(clients[0]).not.toHaveProperty("location");
  // Only the logo's file is left.
  expect(await t.run(async (ctx) => (await ctx.db.system.query("_storage").collect()).map((f) => f._id))).toEqual([
    logo,
  ]);
  expect((await asNewOwner.query(api.members.list, {})).map((m) => m.role)).toEqual(["owner", "driver"]);

  // From now on it is like any other: read-only for support.
  await s.enter(companyId);
  expect((await me()).support).toMatchObject({ setup: false, canEdit: false });
  await expect(asOperator.mutation(api.vehicles.create, { name: "Otra" })).rejects.toThrow(READ_ONLY);
});

test("the handover touches no other company", async () => {
  const { asOperator, asDriver, deliveryArgs, prepare, settle, row } = await setupSupport();
  const deliveryId = await asDriver.mutation(api.deliveries.create, await deliveryArgs());
  const before = await row(deliveryId);
  const client = await row(before.clientId);
  const companyId = await prepare();
  await asOperator.mutation(api.support.handOver, { companyId, email: "nueva@example.com" });
  await settle();
  expect(await row(deliveryId)).toEqual(before);
  expect(await row(before.clientId)).toEqual(client);
});

test("a handover to someone who joined another company meanwhile stops, and can be tried again", async () => {
  const { asOperator, asCreator, prepare, settle, signIn } = await setupSupport();
  const companyId = await prepare();
  await asOperator.mutation(api.support.handOver, { companyId, email: "nueva-empresa@example.com" });
  await asCreator.mutation(api.companies.create, { name: "La Mía", timeZone: "America/Cancun", country: "MX" });
  await settle();
  const listed = async () =>
    (await asOperator.query(api.support.companies, {})).find((c) => c._id === companyId)!;
  expect(await listed()).toMatchObject({ setup: true, owner: null, handover: { error: expect.any(String) } });

  await asOperator.mutation(api.support.handOver, { companyId, email: "otra@prospecto.example" });
  await settle();
  expect(await listed()).toMatchObject({ setup: false, owner: "otra@prospecto.example", handover: null });
  expect(await (await signIn("Otra", "otra@prospecto.example")).query(api.users.me, {})).toMatchObject({
    memberRole: "owner",
  });
});

test("deleting a company deletes its support log", async () => {
  const { t, enter, companyId, otherCompanyId, settle, row } = await setupSupport();
  await enter(companyId);
  await enter(otherCompanyId);
  await t.mutation(internal.privacy.deleteCompany, { companyId, confirm: (await row(companyId)).name });
  await settle();
  const left = await t.run(async (ctx) => await ctx.db.query("supportSessions").collect());
  expect(left.map((s) => s.companyId)).toEqual([otherCompanyId]);
});
