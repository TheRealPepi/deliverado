// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { ADMIN_EMAIL, HERE, setup } from "./test.setup";

afterEach(() => {
  vi.useRealTimers();
});

const NEW_COMPANY = {
  name: "  Lavandería   del Sur ",
  timeZone: "America/Mexico_City",
  country: "mx",
};

const SETTINGS = {
  name: "Bioclean Cozumel",
  timeZone: "America/Cancun",
  country: "MX",
  tagline: "Desde 1996",
};

const AREA = {
  center: HERE,
  bounds: { west: -87.06, south: 20.25, east: -86.7, north: 20.62 },
};

const NO_REMINDERS = { startDate: "", fromName: "", fromLocalPart: "", replyTo: "", whatsapp: null };

test("anyone signed in without a company can create one, and it becomes theirs", async () => {
  const { t, asCreator, asOwner, asAdmin, asDriver } = await setup();
  const create = (changes: Partial<typeof NEW_COMPANY> = {}) =>
    asCreator.mutation(api.companies.create, { ...NEW_COMPANY, ...changes });

  await expect(t.mutation(api.companies.create, NEW_COMPANY)).rejects.toThrow("No tienes acceso");
  // Someone already in a company, whatever their role, can't open another one.
  for (const member of [asOwner, asAdmin, asDriver]) {
    expect((await member.query(api.users.me))?.canCreateCompany).toBe(false);
    await expect(member.mutation(api.companies.create, NEW_COMPANY)).rejects.toThrow(
      "ya pertenece a una empresa",
    );
  }

  // Signed in with Google and in no company: nobody had to give them access.
  expect(await asCreator.query(api.users.me)).toMatchObject({
    role: null,
    memberRole: null,
    can: [],
    company: null,
    canCreateCompany: true,
  });
  await expect(create({ name: " " })).rejects.toThrow("Escribe el nombre de la empresa");
  await expect(create({ timeZone: "America/Cozumel" })).rejects.toThrow("zona horaria no es válida");
  await expect(create({ country: "XX" })).rejects.toThrow("Elige el país");
  await expect(create({ country: "" })).rejects.toThrow("Elige el país");

  const companyId = await create();
  expect(await asCreator.query(api.users.me)).toMatchObject({
    role: "admin",
    memberRole: "owner",
    can: ["office", "manageUsers", "manageCompany"],
    company: {
      _id: companyId,
      name: "Lavandería del Sur",
      timeZone: "America/Mexico_City",
      // The phone code comes from the country.
      phoneCountryCode: "52",
      serviceArea: null,
    },
    canCreateCompany: false,
  });
  // The new company starts empty, and its owner can already work in it.
  expect(await asCreator.query(api.clients.list, {})).toEqual([]);
  expect(await asCreator.query(api.members.list, {})).toHaveLength(1);

  // One company per email.
  await expect(create()).rejects.toThrow("ya pertenece a una empresa");
});

test("two people can each create their own company, apart from each other", async () => {
  const { asCreator, asOutsider } = await setup();
  const first = await asCreator.mutation(api.companies.create, NEW_COMPANY);
  const second = await asOutsider.mutation(api.companies.create, {
    ...NEW_COMPANY,
    name: "Otra Empresa",
  });
  expect(second).not.toBe(first);
  expect((await asOutsider.query(api.users.me))?.company).toMatchObject({
    _id: second,
    name: "Otra Empresa",
  });
  expect(await asOutsider.query(api.members.list, {})).toHaveLength(1);
});

test("the operator can create a company for someone who hasn't signed in yet", async () => {
  const { t } = await setup();
  const email = "nuevo.cliente@gmail.com";
  const createFor = (changes: Partial<typeof NEW_COMPANY & { email: string }> = {}) =>
    t.mutation(internal.companies.createFor, { ...NEW_COMPANY, email, ...changes });
  const before = await t.query(internal.companies.list, {});

  // The same checks as the app's form, and one company per email.
  await expect(createFor({ email: "nuevo.cliente" })).rejects.toThrow("correo no es válido");
  await expect(createFor({ name: " " })).rejects.toThrow("Escribe el nombre de la empresa");
  await expect(createFor({ timeZone: "America/Cozumel" })).rejects.toThrow("zona horaria no es válida");
  await expect(createFor({ country: "XX" })).rejects.toThrow("Elige el país");
  await expect(createFor({ email: ADMIN_EMAIL })).rejects.toThrow("ya pertenece a una empresa");
  expect(await t.query(internal.companies.list, {})).toEqual(before);

  const created = await createFor({ email: " Nuevo.Cliente@Gmail.com " });
  expect(created).toMatchObject({ name: "Lavandería del Sur", owner: email });
  await expect(createFor()).rejects.toThrow("ya pertenece a una empresa");

  // Their first sign-in takes them straight into it, as its owner.
  const userId = await t.run((ctx) => ctx.db.insert("users", { email }));
  const asClient = t.withIdentity({ subject: `${userId}|session` });
  expect(await asClient.query(api.users.me)).toMatchObject({
    memberRole: "owner",
    company: { _id: created.companyId, name: "Lavandería del Sur", phoneCountryCode: "52" },
    canCreateCompany: false,
  });
});

test("each role gets its own part of the app", async () => {
  const { asOwner, asAdmin, asOffice, asDriver } = await setup();
  const me = async (who: typeof asOwner) => {
    const { role, memberRole, can } = (await who.query(api.users.me))!;
    return { role, memberRole, can };
  };

  const everything = ["office", "manageUsers", "manageCompany"];
  expect(await me(asOwner)).toEqual({ role: "admin", memberRole: "owner", can: everything });
  expect(await me(asAdmin)).toEqual({ role: "admin", memberRole: "admin", can: everything });
  // The office does the day-to-day work but doesn't touch users or settings.
  expect(await me(asOffice)).toEqual({ role: "admin", memberRole: "office", can: ["office"] });
  expect(await me(asDriver)).toEqual({ role: "driver", memberRole: "driver", can: ["deliver"] });

  await asOffice.mutation(api.vehicles.create, { name: "Camioneta 1" });
  await asOffice.mutation(api.settings.setBase, { base: HERE });
  for (const who of [asOffice, asDriver]) {
    await expect(who.query(api.companies.get, {})).rejects.toThrow("Solo el administrador");
    await expect(who.mutation(api.companies.update, SETTINGS)).rejects.toThrow(
      "Solo el administrador",
    );
    await expect(who.mutation(api.companies.updateReminders, NO_REMINDERS)).rejects.toThrow(
      "Solo el administrador",
    );
    await expect(who.mutation(api.companies.setWhatsAppToken, { token: "" })).rejects.toThrow(
      "Solo el administrador",
    );
    await expect(who.action(api.reminders.testSender, {})).rejects.toThrow("Solo el administrador");
  }
  await expect(asDriver.query(api.settings.get, {})).rejects.toThrow("Solo el administrador");
});

test("a company's settings reach everyone in it, and nobody else", async () => {
  const { asAdmin, asDriver, asRivalAdmin } = await setup();
  const update = (changes: Partial<Parameters<typeof asAdmin.mutation<typeof api.companies.update>>[1]>) =>
    asAdmin.mutation(api.companies.update, { ...SETTINGS, ...changes });

  await expect(update({ name: "" })).rejects.toThrow("Escribe el nombre");
  await expect(update({ timeZone: "Hora de Cozumel" })).rejects.toThrow("zona horaria");
  await expect(
    update({ serviceArea: { ...AREA, bounds: { ...AREA.bounds, west: -86, east: -87 } } }),
  ).rejects.toThrow("zona de servicio no es válida");

  await expect(update({ country: "Narnia" })).rejects.toThrow("Elige el país");

  // Written however: the zone is saved as the time zone database names it.
  await update({ timeZone: " america/new_york ", country: "CO", serviceArea: AREA });
  const company = {
    name: "Bioclean Cozumel",
    timeZone: "America/New_York",
    phoneCountryCode: "57",
    serviceArea: AREA,
  };
  expect((await asDriver.query(api.users.me))?.company).toMatchObject(company);
  expect(await asAdmin.query(api.companies.get, {})).toMatchObject({
    ...company,
    country: "CO",
    tagline: "Desde 1996",
  });
  expect(await asAdmin.query(api.settings.get, {})).toEqual({ base: null, serviceArea: AREA });

  // Saving without the service area leaves it as it was; null removes it.
  await update({});
  expect((await asAdmin.query(api.companies.get, {})).serviceArea).toEqual(AREA);
  await update({ serviceArea: null });
  expect((await asAdmin.query(api.companies.get, {})).serviceArea).toBeNull();

  expect(await asRivalAdmin.query(api.companies.get, {})).toMatchObject({
    name: "Limpieza Rival",
    timeZone: "America/Tijuana",
  });
});

test("the company chooses after how many days without deliveries a client is inactive", async () => {
  const { asAdmin, asOffice, asDriver, asRivalAdmin } = await setup();
  const seenBy = async (who: typeof asAdmin) =>
    (await who.query(api.users.me))!.company!.inactiveAfterDays;
  const set = (who: typeof asAdmin, days: number) =>
    who.mutation(api.companies.setInactiveAfterDays, { days });

  expect(await seenBy(asDriver)).toBe(90);
  for (const who of [asOffice, asDriver]) {
    await expect(set(who, 30)).rejects.toThrow("Solo el administrador");
  }
  for (const days of [0, -5, 1.5, 1000, NaN]) {
    await expect(set(asAdmin, days)).rejects.toThrow("número de días entre 1 y 999");
  }

  await set(asAdmin, 30);
  expect(await seenBy(asDriver)).toBe(30);
  expect((await asAdmin.query(api.companies.get, {})).inactiveAfterDays).toBe(30);
  expect(await seenBy(asRivalAdmin)).toBe(90);
  // Saving the rest of the settings leaves it as it is.
  await asAdmin.mutation(api.companies.update, SETTINGS);
  expect(await seenBy(asAdmin)).toBe(30);
});

test("a company saved with only a phone code shows the country it belongs to", async () => {
  const { t, asAdmin, companyId } = await setup();
  const { country: _, ...settings } = SETTINGS;
  const saved = async (phoneCountryCode: string) => {
    await t.run(async (ctx) => {
      await ctx.db.patch(companyId, { country: undefined, phoneCountryCode });
    });
    return await asAdmin.query(api.companies.get, {});
  };

  expect(await saved("52")).toMatchObject({ country: "MX", phoneCountryCode: "52" });
  expect(await saved("57")).toMatchObject({ country: "CO", phoneCountryCode: "57" });
  // Shared by several countries: taken as the United States.
  expect(await saved("1")).toMatchObject({ country: "US", phoneCountryCode: "1" });
  // Not one of the list: Mexico, the default.
  expect(await saved("44")).toMatchObject({ country: "MX", phoneCountryCode: "44" });

  // An app version from before the country was asked still saves with the phone code.
  await asAdmin.mutation(api.companies.update, { ...settings, phoneCountryCode: "+54" });
  expect(await asAdmin.query(api.companies.get, {})).toMatchObject({
    country: "AR",
    phoneCountryCode: "54",
  });
  await expect(
    asAdmin.mutation(api.companies.update, { ...settings, phoneCountryCode: "052" }),
  ).rejects.toThrow("clave de país");
});

test("reminders can't be turned on while in development, only changed or turned off", async () => {
  const { t, companyId, asAdmin } = await setup();
  const save = (startDate: string) =>
    asAdmin.mutation(api.companies.updateReminders, { ...NO_REMINDERS, startDate });
  const startDate = async () =>
    (await asAdmin.query(api.companies.get, {})).reminders.startDate;

  await expect(save("2026-01-01")).rejects.toThrow("en desarrollo");
  expect(await startDate()).toBe("");
  // The rest of the settings can still be saved.
  await save("");

  // A company that had them on keeps them until it turns them off.
  await t.run(async (ctx) => {
    await ctx.db.patch(companyId, { reminders: { startDate: "2026-01-01" } });
  });
  await save("2026-02-01");
  expect(await startDate()).toBe("2026-02-01");
  await save("");
  await expect(save("2026-02-01")).rejects.toThrow("en desarrollo");
});

test("a company sets up its own reminders, and its WhatsApp token can't be read back", async () => {
  const { t, companyId, otherCompanyId, asAdmin, asRivalAdmin } = await setup();
  const whatsapp = { phoneNumberId: "1234567890", templateVencimiento: "", templateProximo: "", lang: "" };
  const save = (changes: Partial<Parameters<typeof asAdmin.mutation<typeof api.companies.updateReminders>>[1]>) =>
    asAdmin.mutation(api.companies.updateReminders, { ...NO_REMINDERS, ...changes });

  await expect(save({ startDate: "01/01/2026" })).rejects.toThrow("fecha de inicio no es válida");
  await expect(save({ replyTo: "oficina@bioclean" })).rejects.toThrow("correo de respuesta");
  await expect(save({ fromLocalPart: "cobranza@otra.com" })).rejects.toThrow("dirección del remitente");
  await expect(save({ whatsapp: { ...whatsapp, phoneNumberId: "+52 987 123 4567" } })).rejects.toThrow(
    "identificador del número",
  );
  await expect(save({ whatsapp: { ...whatsapp, templateProximo: "Mi Plantilla" } })).rejects.toThrow(
    "plantilla",
  );

  // On from before: they can't be turned on while in development.
  await t.run(async (ctx) => {
    await ctx.db.patch(companyId, { reminders: { startDate: "2025-12-01" } });
  });
  await save({
    startDate: "2026-01-01",
    fromName: ' Cobranza "Bioclean" <x> ',
    fromLocalPart: " Cobranza ",
    replyTo: " Oficina@Bioclean.example ",
    whatsapp,
  });
  await expect(
    asAdmin.mutation(api.companies.setWhatsAppToken, { token: "corto" }),
  ).rejects.toThrow("no parece válido");
  const token = "EAAG-un-token-largo-de-meta-0123456789";
  await asAdmin.mutation(api.companies.setWhatsAppToken, { token: ` ${token} ` });

  const settings = await asAdmin.query(api.companies.get, {});
  expect(settings).toMatchObject({
    reminders: {
      startDate: "2026-01-01",
      fromName: "Cobranza Bioclean x",
      fromLocalPart: "cobranza",
      replyTo: "oficina@bioclean.example",
      whatsapp,
    },
    hasWhatsAppToken: true,
  });
  expect(JSON.stringify(settings)).not.toContain(token);
  expect(JSON.stringify(await asAdmin.query(api.users.me))).not.toContain(token);

  // Only the job that sends the messages gets it, with the default template names.
  expect(await t.query(internal.companies.reminderConfig, { companyId })).toMatchObject({
    companyName: "Bioclean Green Cozumel",
    timeZone: "America/Cancun",
    startDate: "2026-01-01",
    whatsapp: {
      token,
      phoneNumberId: "1234567890",
      templateVencimiento: "recordatorio_pago_vencimiento",
      templateProximo: "recordatorio_pago_proximo",
      lang: "es_MX",
    },
  });
  // The other company has none of it.
  expect(await asRivalAdmin.query(api.companies.get, {})).toMatchObject({
    reminders: NO_REMINDERS,
    hasWhatsAppToken: false,
  });
  expect(
    await t.query(internal.companies.reminderConfig, { companyId: otherCompanyId }),
  ).toMatchObject({ startDate: null, whatsapp: null });

  // Removing the token turns WhatsApp off.
  await asAdmin.mutation(api.companies.setWhatsAppToken, { token: "" });
  expect((await asAdmin.query(api.companies.get, {})).hasWhatsAppToken).toBe(false);
  expect(
    (await t.query(internal.companies.reminderConfig, { companyId }))!.whatsapp,
  ).toBeNull();
});

test("a company never chooses the domain its emails come from", async () => {
  const { t, companyId, otherCompanyId, asAdmin } = await setup();
  const sender = async () => (await asAdmin.query(api.companies.get, {})).sender;
  const save = (changes: Partial<typeof NO_REMINDERS>) =>
    asAdmin.mutation(api.companies.updateReminders, { ...NO_REMINDERS, ...changes });

  // No domain of its own and no shared address configured: email isn't available.
  expect(await sender()).toEqual({ from: null, error: expect.stringContaining("no están activados") });

  // On the shared address, clients have to be able to answer the company.
  vi.stubEnv("REMINDER_DEFAULT_FROM_EMAIL", "Deliverado <avisos@deliverado.example>");
  expect(await sender()).toEqual({ from: null, error: expect.stringContaining("correo de respuesta") });
  await save({ replyTo: "oficina@bioclean.example", fromLocalPart: "cobranza" });
  expect(await sender()).toEqual({
    from: '"Bioclean Green Cozumel" <avisos@deliverado.example>',
    error: null,
  });
  expect(await asAdmin.query(api.companies.get, {})).toMatchObject({
    senderDomain: null,
    sharedAddress: "avisos@deliverado.example",
  });

  // Once the operator verifies the company's domain, it sends from there.
  await expect(
    t.mutation(internal.companies.setSenderDomain, { companyId, senderDomain: "no es un dominio" }),
  ).rejects.toThrow("no es un dominio");
  await t.mutation(internal.companies.setSenderDomain, { companyId, senderDomain: "Bioclean.example" });
  await save({ fromName: "Cobranza Bioclean", fromLocalPart: "cobranza" });
  expect(await sender()).toEqual({ from: '"Cobranza Bioclean" <cobranza@bioclean.example>', error: null });
  await save({});
  expect(await sender()).toEqual({
    from: '"Bioclean Green Cozumel" <avisos@bioclean.example>',
    error: null,
  });

  // A domain is one company's only.
  await expect(
    t.mutation(internal.companies.setSenderDomain, {
      companyId: otherCompanyId,
      senderDomain: "bioclean.example",
    }),
  ).rejects.toThrow("ya es el dominio");
  expect(await t.query(internal.companies.list, {})).toMatchObject([
    { name: "Bioclean Green Cozumel", owner: "duena@example.com", members: 5, senderDomain: "bioclean.example" },
    { name: "Limpieza Rival", owner: "oficina@rival.example", members: 2, senderDomain: null },
  ]);
});

test("an admin can send themselves a sample email to check the sender", async () => {
  const { t, companyId, asAdmin } = await setup();
  vi.stubEnv("RESEND_API_KEY", "re_test");
  const send = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
  vi.stubGlobal("fetch", send);

  await expect(asAdmin.action(api.reminders.testSender, {})).rejects.toThrow("no están activados");
  expect(send).not.toHaveBeenCalled();

  await t.mutation(internal.companies.setSenderDomain, { companyId, senderDomain: "bioclean.example" });
  await asAdmin.mutation(api.companies.update, SETTINGS);
  expect(await asAdmin.action(api.reminders.testSender, {})).toEqual({ to: ADMIN_EMAIL });

  expect(send).toHaveBeenCalledOnce();
  const [url, init] = send.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  const body = JSON.parse(init.body as string);
  expect(body).toMatchObject({
    from: '"Bioclean Cozumel" <avisos@bioclean.example>',
    to: [ADMIN_EMAIL],
    subject: expect.stringContaining("[Prueba]"),
  });
  expect(body.html).toContain("Bioclean Cozumel");
  expect(body.html).toContain("Desde 1996");
  // A sample isn't a reminder to a client: nothing is logged.
  expect(await t.run(async (ctx) => await ctx.db.query("reminders").collect())).toEqual([]);

  // What Resend answers is shown to the admin.
  send.mockResolvedValueOnce(new Response('{"message":"domain is not verified"}', { status: 403 }));
  await expect(asAdmin.action(api.reminders.testSender, {})).rejects.toThrow(
    "Resend respondió 403",
  );
});

test("a company's logo is set by who manages it and reaches everyone in it", async () => {
  const { t, companyId, row, photo, asOwner, asAdmin, asOffice, asDriver, asRivalAdmin } = await setup();
  /** A file as the settings page uploads it. */
  const upload = (type = "image/png", bytes = 2000) =>
    t.run(async (ctx) => await ctx.storage.store(new Blob([new Uint8Array(bytes)], { type })));
  const exists = (storageId: Id<"_storage">) =>
    t.run(async (ctx) => (await ctx.db.system.get(storageId)) !== null);
  const urlOf = (storageId: Id<"_storage">) => t.run(async (ctx) => await ctx.storage.getUrl(storageId));
  const headerLogo = async (as: typeof asAdmin) => (await as.query(api.users.me))?.company?.logo;
  const SIZE = { width: 600, height: 200 };

  expect(await headerLogo(asDriver)).toBeNull();
  expect((await asAdmin.query(api.companies.get, {})).logo).toBeNull();

  // Only the owner and the admins.
  for (const as of [asOffice, asDriver]) {
    await expect(as.mutation(api.companies.generateLogoUploadUrl, {})).rejects.toThrow("Solo el administrador");
    await expect(
      as.mutation(api.companies.setLogo, { storageId: await upload(), ...SIZE }),
    ).rejects.toThrow("Solo el administrador");
    await expect(as.mutation(api.companies.removeLogo, {})).rejects.toThrow("Solo el administrador");
  }

  // The same rules the settings page applied before uploading.
  const set = async (size: { width: number; height: number }, type?: string, bytes?: number) =>
    asAdmin.mutation(api.companies.setLogo, { storageId: await upload(type, bytes), ...size });
  await expect(set({ width: 100, height: 100 })).rejects.toThrow("muy pequeño");
  await expect(set({ width: 1000, height: 200 })).rejects.toThrow("demasiado alargado");
  await expect(set({ width: 150, height: 240 })).rejects.toThrow("demasiado alto");
  await expect(set({ width: 2000, height: 1000 })).rejects.toThrow("tamaño del logo no es válido");
  await expect(set({ width: 600.5, height: 200 })).rejects.toThrow("tamaño del logo no es válido");
  await expect(set(SIZE, "image/svg+xml")).rejects.toThrow("PNG o JPG");
  await expect(set(SIZE, "image/png", 1024 * 1024 + 1)).rejects.toThrow("demasiado pesado");
  expect((await row(companyId)).logo).toBeUndefined();

  const first = await upload();
  await asAdmin.mutation(api.companies.setLogo, { storageId: first, ...SIZE });
  const logo = { url: await urlOf(first), ...SIZE };
  expect(await headerLogo(asDriver)).toEqual(logo);
  expect(await headerLogo(asOffice)).toEqual(logo);
  expect((await asAdmin.query(api.companies.get, {})).logo).toEqual(logo);
  // Saving the rest of the settings leaves it there.
  await asAdmin.mutation(api.companies.update, SETTINGS);
  expect(await headerLogo(asDriver)).toEqual(logo);
  // Each company has its own.
  expect(await headerLogo(asRivalAdmin)).toBeNull();

  // A new one replaces it, and the old file is deleted.
  const second = await upload("image/jpeg", 3000);
  await asOwner.mutation(api.companies.setLogo, { storageId: second, width: 240, height: 240 });
  expect(await urlOf(second)).not.toBe(logo.url);
  expect(await headerLogo(asDriver)).toEqual({ url: await urlOf(second), width: 240, height: 240 });
  expect(await exists(first)).toBe(false);

  await asAdmin.mutation(api.companies.removeLogo, {});
  expect(await headerLogo(asDriver)).toBeNull();
  expect((await row(companyId)).logo).toBeUndefined();
  expect(await exists(second)).toBe(false);
  // Removing it twice is fine.
  await asAdmin.mutation(api.companies.removeLogo, {});

  // A file that wasn't uploaded just now (the photo of a delivery, say) can't
  // become the logo: changing the logo would then delete it.
  vi.useFakeTimers({ toFake: ["Date"] });
  const proof = await photo();
  vi.setSystemTime(Date.now() + 11 * 60_000);
  await expect(
    asAdmin.mutation(api.companies.setLogo, { storageId: proof, ...SIZE }),
  ).rejects.toThrow("No se pudo subir el logo");
  expect(await exists(proof)).toBe(true);
});
