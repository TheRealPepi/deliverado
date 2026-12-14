// @vitest-environment edge-runtime
import { expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { setupVisits } from "./test.setup";

const HOUR = 60 * 60_000;

/** `setupVisits()` plus a client and what its page and the phones show of its people. */
async function setupContacts() {
  const base = await setupVisits();
  const { t, asAdmin, asSales, client, visitArgs } = base;
  const clientId = await client("HOTEL COZUMEL");
  const now = Date.now();

  /** A visit to the client that started `hoursAgo`. */
  const visit = async (hoursAgo: number, overrides: Parameters<typeof visitArgs>[0] = {}) =>
    asSales.mutation(
      api.visits.report,
      await visitArgs({
        clientId,
        arrivedAt: now - hoursAgo * HOUR,
        leftAt: now - hoursAgo * HOUR + 60_000,
        ...overrides,
      }),
    );
  /** The client's people as the phones store them: name, job and WhatsApp. */
  const people = async (as = asSales) =>
    (await as.query(api.clientContacts.list, {}))
      .filter((c) => c.clientId === clientId)
      .map((c) => [c.name, c.role, c.whatsapp]);
  const stored = () => t.run(async (ctx) => await ctx.db.query("clientContacts").collect());
  const page = async () => (await asAdmin.query(api.clients.get, { id: clientId }))!;

  return { ...base, clientId, now, visit, people, stored, page };
}

test("who a salesperson spoke with is saved at the client, once, for the next visit to pick", async () => {
  const { asSales, visitArgs, clientId, now, visit, people, stored, photo } = await setupContacts();

  const cardPhotoId = await photo();
  const args = await visitArgs({
    clientId,
    cardPhotoId,
    clientRequestId: "phone-1",
    arrivedAt: now - 2 * HOUR,
    leftAt: now - 2 * HOUR + 60_000,
  });
  const visitId = await asSales.mutation(api.visits.report, args);
  expect(await people()).toEqual([["Ana López", "Compras", "529871234567"]]);
  expect(await stored()).toMatchObject([{ clientId, cardPhotoId, lastVisitId: visitId, lastSeenAt: args.arrivedAt }]);

  // The upload is retried: nobody is saved twice.
  await asSales.mutation(api.visits.report, args);
  expect(await stored()).toHaveLength(1);

  // The next visit picks her from the list and corrects her number: still one
  // person, and the visits keep what was said in each.
  const [ana] = await stored();
  const second = await visit(1, {
    contactId: ana._id,
    contact: { name: "Ana López", role: "Gerente", whatsapp: "987 000 1111" },
  });
  expect(await people()).toEqual([["Ana López", "Gerente", "529870001111"]]);
  expect(await stored()).toMatchObject([{ cardPhotoId, lastVisitId: second }]);
  expect((await asSales.query(api.visits.get, { id: visitId }))!.contact).toMatchObject({
    role: "Compras",
    whatsapp: "529871234567",
  });

  // A phone with the app from before the list just says who it was: the same
  // person by her WhatsApp, however her name was typed.
  await visit(0.5, { contact: { name: "ana lopez", role: "Gerente", whatsapp: "+52 987 000 1111" } });
  expect(await people()).toEqual([["ana lopez", "Gerente", "529870001111"]]);

  // Someone else there is another person, listed first: seen last.
  await visit(0.2, { contact: { name: "Luis Pech", role: "Dueño", whatsapp: "987 765 4321" } });
  expect((await people()).map(([name]) => name)).toEqual(["Luis Pech", "ana lopez"]);
});

test("a visit that uploads late doesn't undo what a later one said", async () => {
  const { visit, people } = await setupContacts();

  await visit(1, { contact: { name: "Ana López", role: "Gerente", whatsapp: "987 123 4567" } });
  // From the day before, still waiting on a phone until now.
  await visit(30, { contact: { name: "Ana", role: "Compras", whatsapp: "987 123 4567" } });
  expect(await people()).toEqual([["Ana López", "Gerente", "529871234567"]]);
});

test("a driver says who received, with as little as a name, and a visit later completes that person", async () => {
  const { t, asDriver, deliveryArgs, clientId, visit, people, stored } = await setupContacts();

  const deliveryId = await asDriver.mutation(
    api.deliveries.create,
    await deliveryArgs({ clientId, receiver: { name: "  pedro   canul ", role: "", whatsapp: "" } }),
  );
  expect((await t.run(async (ctx) => await ctx.db.get(deliveryId)))!.receiver).toEqual({ name: "pedro canul" });
  expect((await asDriver.query(api.deliveries.get, { id: deliveryId }))!.receiver).toEqual({
    name: "pedro canul",
    role: null,
    whatsapp: null,
  });
  // Drivers get the list too.
  expect(await people(asDriver)).toEqual([["pedro canul", null, null]]);

  // A salesperson picks him and has to fill in the rest: the same person, now whole.
  const [pedro] = await stored();
  await visit(0.5, {
    contactId: pedro._id,
    contact: { name: "pedro canul", role: "Almacén", whatsapp: "987 765 4321" },
  });
  expect(await people()).toEqual([["pedro canul", "Almacén", "529877654321"]]);

  // Or types him again instead of picking him: found by his name.
  const other = await asDriver.mutation(
    api.deliveries.create,
    await deliveryArgs({ invoice: "F-2", clientId, receiver: { name: "Pedro Canul" } }),
  );
  expect(await stored()).toHaveLength(1);
  expect((await t.run(async (ctx) => await ctx.db.get(other)))!.receiver).toEqual({ name: "Pedro Canul" });

  // Two people with the same name and different numbers stay two.
  await asDriver.mutation(
    api.deliveries.create,
    await deliveryArgs({ invoice: "F-3", clientId, receiver: { name: "Pedro Canul", whatsapp: "987 111 2222" } }),
  );
  expect(await stored()).toHaveLength(2);
});

test("a delivery is never refused over who received it", async () => {
  const { t, asDriver, asSales, deliveryArgs, clientId, people, stored } = await setupContacts();
  const delivery = async (id: Id<"deliveries">) => (await t.run(async (ctx) => await ctx.db.get(id)))!;

  // A phone with the app from before it was asked.
  const old = await asDriver.mutation(api.deliveries.create, await deliveryArgs({ clientId }));
  expect((await delivery(old)).receiver).toBeUndefined();
  expect((await asDriver.query(api.deliveries.get, { id: old }))!.receiver).toBeNull();
  expect(await stored()).toEqual([]);

  // A number that isn't one is left out; an empty name saves nobody.
  const wrongNumber = await asDriver.mutation(
    api.deliveries.create,
    await deliveryArgs({ invoice: "F-2", clientId, receiver: { name: "Pedro", role: "Almacén", whatsapp: "12345" } }),
  );
  expect((await delivery(wrongNumber)).receiver).toEqual({ name: "Pedro", role: "Almacén" });
  const noName = await asDriver.mutation(
    api.deliveries.create,
    await deliveryArgs({ invoice: "F-3", clientId, receiver: { name: " ", whatsapp: "987 123 4567" } }),
  );
  expect((await delivery(noName)).receiver).toBeUndefined();
  expect(await people(asSales)).toEqual([["Pedro", "Almacén", null]]);

  // Someone picked who the office has removed since, or anything that isn't an
  // id at all: saved again as who the driver said.
  const [pedro] = await stored();
  await t.run(async (ctx) => await ctx.db.delete(pedro._id));
  for (const [invoice, contactId] of [
    ["F-4", pedro._id],
    ["F-5", "no es un id"],
  ]) {
    await asDriver.mutation(
      api.deliveries.create,
      await deliveryArgs({ invoice, clientId, receiver: { contactId, name: "Pedro" } }),
    );
  }
  expect(await people(asSales)).toEqual([["Pedro", null, null]]);
});

test("the office sees a client's people on its page, corrects them and removes them; nobody else can", async () => {
  const { asAdmin, asOffice, asDriver, asSales, visit, people, page, photo, stored } = await setupContacts();

  const visitId = await visit(2, { cardPhotoId: await photo() });
  const [ana] = (await page()).contacts;
  expect(ana).toMatchObject({ name: "Ana López", role: "Compras", whatsapp: "529871234567", visitId });
  expect(ana.cardPhotoUrl).toEqual(expect.any(String));
  // The phones get neither the card nor its file, only that there is one.
  const [listed] = await asSales.query(api.clientContacts.list, {});
  expect(Object.keys(listed).sort()).toEqual(
    ["_id", "clientId", "hasCard", "lastSeenAt", "name", "role", "whatsapp"],
  );
  expect(listed.hasCard).toBe(true);

  const edit = { contactId: ana._id, name: " Ana  María López ", role: "", whatsapp: "+52 987 000 1111" };
  for (const field of [asDriver, asSales]) {
    await expect(field.mutation(api.clientContacts.update, edit)).rejects.toThrow("Solo el administrador");
    await expect(field.mutation(api.clientContacts.remove, { contactId: ana._id })).rejects.toThrow(
      "Solo el administrador",
    );
  }
  await expect(asAdmin.mutation(api.clientContacts.update, { ...edit, name: " " })).rejects.toThrow(
    "nombre del contacto",
  );
  await expect(asAdmin.mutation(api.clientContacts.update, { ...edit, whatsapp: "12345" })).rejects.toThrow(
    "WhatsApp no es válido",
  );

  // An empty job is cleared; the card and the visit stay.
  await asOffice.mutation(api.clientContacts.update, edit);
  expect(await people()).toEqual([["Ana María López", null, "529870001111"]]);
  expect(await stored()).toMatchObject([{ lastVisitId: visitId, cardPhotoId: expect.any(String) }]);

  await asAdmin.mutation(api.clientContacts.remove, { contactId: ana._id });
  expect(await people()).toEqual([]);
  expect((await page()).contacts).toEqual([]);
  // The visit still says who it was with.
  expect((await asAdmin.query(api.visits.get, { id: visitId }))!.contact).toMatchObject({ name: "Ana López" });
  await expect(asAdmin.mutation(api.clientContacts.remove, { contactId: ana._id })).rejects.toThrow(
    "El contacto ya no existe",
  );
});

test("merging two clients puts their people together, and someone both had is one person", async () => {
  const { asAdmin, asDriver, asSales, client, visitArgs, deliveryArgs, clientId, visit, people, stored } =
    await setupContacts();

  // The one that stays knows Ana by name only; the duplicate has her number, and Luis.
  await asDriver.mutation(api.deliveries.create, await deliveryArgs({ clientId, receiver: { name: "Ana López" } }));
  const fromId = await client("HOTEL COZUMEL SA");
  const now = Date.now();
  const report = async (hoursAgo: number, contact: { name: string; role: string; whatsapp: string }) =>
    asSales.mutation(
      api.visits.report,
      await visitArgs({ clientId: fromId, arrivedAt: now - hoursAgo * HOUR, leftAt: now - hoursAgo * HOUR + 60_000, contact }),
    );
  await report(3, { name: "Ana López", role: "Compras", whatsapp: "987 123 4567" });
  await report(2, { name: "Luis Pech", role: "Dueño", whatsapp: "987 765 4321" });
  expect(await stored()).toHaveLength(3);

  await asAdmin.mutation(api.clients.merge, { fromId, intoId: clientId });
  expect((await stored()).every((c) => c.clientId === clientId)).toBe(true);
  // Ana was last seen at the delivery, just now; what the visit knew of her is kept.
  expect(await people()).toEqual([
    ["Ana López", "Compras", "529871234567"],
    ["Luis Pech", "Dueño", "529877654321"],
  ]);

  // And a later visit to the surviving client still finds them.
  await visit(0.1, { contact: { name: "Luis Pech", role: "Dueño", whatsapp: "987 765 4321" } });
  expect(await stored()).toHaveLength(2);
});

test("the people of visits from before the list are saved from those visits, once", async () => {
  const { t, visit, people, stored, clientId, asSales, arrivalArgs } = await setupContacts();

  const oldest = await visit(40);
  await visit(30);
  await visit(20, { contact: { name: "Ana Lopez", role: "Gerente", whatsapp: "+52 987 123 4567" } });
  const last = await visit(10, { contact: { name: "Luis Pech", role: "Dueño", whatsapp: "987 765 4321" } });
  // Neither a visit still open nor a discarded one has anyone to save.
  await asSales.mutation(api.visits.record, arrivalArgs({ clientId }));
  // As it was before the list existed: nobody saved, and the oldest visit from
  // before a job and a WhatsApp were asked for.
  await t.run(async (ctx) => {
    for (const contact of await ctx.db.query("clientContacts").collect()) await ctx.db.delete(contact._id);
    await ctx.db.patch(oldest, { contact: { name: "Rosa May", role: "" } });
  });

  expect(await t.mutation(internal.clientContacts.backfillFromVisits, {})).toEqual({ visits: 5, done: true });
  expect(await people()).toEqual([
    ["Luis Pech", "Dueño", "529877654321"],
    ["Ana Lopez", "Gerente", "529871234567"],
    // What wasn't said is unknown, not empty.
    ["Rosa May", null, null],
  ]);
  expect((await stored()).find((c) => c.name === "Luis Pech")).toMatchObject({ lastVisitId: last });

  await t.mutation(internal.clientContacts.backfillFromVisits, {});
  expect(await stored()).toHaveLength(3);
});
