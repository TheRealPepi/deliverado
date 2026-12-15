// @vitest-environment edge-runtime
import { expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id, TableNames } from "./_generated/dataModel";
import { ERASED_NAME, EXPORT_TABLES } from "./lib/privacy";
import { setupVisits } from "./test.setup";

// A company's data, taken out (the export) and erased: one person's, or the
// whole company's when it leaves. Nothing of another company is touched.

async function setupWork() {
  vi.stubEnv("CONVEX_SITE_URL", "https://prueba.convex.site");
  const base = await setupVisits();
  const { asDriver, asSales, asRivalDriver, deliveryArgs, visitArgs, photo } = base;
  const receiver = { name: "Ana López", whatsapp: "987 123 4567" };
  const deliveryId = await asDriver.mutation(api.deliveries.create, await deliveryArgs({ receiver }));
  const { clientId } = await base.row(deliveryId);
  const visitId = await asSales.mutation(
    api.visits.report,
    await visitArgs({ clientId, cardPhotoId: await photo() }),
  );
  // Someone else at the same client, who stays.
  const otherId = await asDriver.mutation(
    api.deliveries.create,
    await deliveryArgs({ clientId, invoice: "F-200", receiver: { name: "Beto Ruiz" } }),
  );
  // The same in the other company.
  const rivalDeliveryId = await asRivalDriver.mutation(api.deliveries.create, await deliveryArgs({ receiver }));
  return { ...base, deliveryId, otherId, visitId, clientId, rivalDeliveryId };
}

/** Every row the admin's export gets, by table, going through every page. */
async function exportAll(who: { query: Awaited<ReturnType<typeof setupWork>>["asAdmin"]["query"] }) {
  const all: Record<string, { row: Record<string, unknown>; photos: { slot: string; url: string }[] }[]> = {};
  for (const table of EXPORT_TABLES) {
    all[table] = [];
    let cursor: string | null = null;
    for (;;) {
      const page: { rows: (typeof all)[string]; cursor: string; done: boolean } = await who.query(
        api.privacy.exportPage,
        { table, cursor },
      );
      all[table].push(...page.rows);
      if (page.done) break;
      cursor = page.cursor;
    }
  }
  return all;
}

test("the export has all of the company's rows and photos, and nothing of another company", async () => {
  const { asAdmin, asOwner, deliveryId, visitId, rivalDeliveryId, companyId } = await setupWork();
  const all = await exportAll(asAdmin);
  expect(all.deliveries.map((d) => d.row._id).sort()).toEqual([deliveryId, expect.any(String)].sort());
  expect(all.deliveries.map((d) => d.row._id)).not.toContain(rivalDeliveryId);
  expect(all.visits.map((v) => v.row._id)).toEqual([visitId]);
  expect(all.members.length).toBeGreaterThan(0);
  expect(all.members.every((m) => "name" in m.row && "email" in m.row)).toBe(true);
  // The files come as photos to fetch, not as ids, and no row says its company.
  const delivery = all.deliveries.find((d) => d.row._id === deliveryId)!;
  expect(delivery.photos.map((p) => p.slot).sort()).toEqual(["factura-0", "mercancia-0", "recibe"]);
  const text = JSON.stringify(all);
  expect(text).not.toMatch(/photoId|companyId/i);
  expect(text).not.toContain(companyId);
  // The owner can too.
  expect((await exportAll(asOwner)).visits).toHaveLength(1);
});

test("only the owner and admins can export", async () => {
  const { asOffice, asDriver, asSales, asOutsider } = await setupWork();
  for (const who of [asOffice, asDriver, asSales, asOutsider]) {
    await expect(who.query(api.privacy.exportPage, { table: "clients", cursor: null })).rejects.toThrow();
  }
});

test("erasing a person takes their name, number and photos out of every delivery and visit", async () => {
  const setup = await setupWork();
  const { t, asAdmin, clientId, deliveryId, otherId, visitId, rivalDeliveryId } = setup;
  const client = (await asAdmin.query(api.clients.get, { id: clientId }))!;
  const ana = client.contacts.find((c) => c.name === "Ana López")!;
  const before = await setup.row(deliveryId);
  const visitBefore = await setup.row(visitId);

  const erased = await t.mutation(internal.privacy.erasePerson, { contactId: ana._id });
  expect(erased).toEqual({ deliveries: 1, visits: 1 });

  const delivery = await setup.row(deliveryId);
  expect(delivery.receiver).toEqual({ name: ERASED_NAME });
  const exists = (id: Id<"_storage"> | undefined) => t.run(async (ctx) => (await ctx.db.system.get(id!)) !== null);
  expect(await exists(before.receiverPhotoId)).toBe(false);
  // The proof stays: facturas, status, goods.
  expect(delivery.invoiceNumber).toBe(before.invoiceNumber);
  expect(await exists(before.goodsPhotoIds![0])).toBe(true);

  const visit = await setup.row(visitId);
  expect(visit.contact).toEqual({ name: ERASED_NAME, role: "" });
  expect(visit.cardPhotoId).toBeUndefined();
  expect(await exists(visitBefore.cardPhotoId)).toBe(false);
  expect(visit.result).toBe(visitBefore.result);

  // Off the list; the other person and the other company are untouched.
  const after = (await asAdmin.query(api.clients.get, { id: clientId }))!;
  expect(after.contacts.map((c) => c.name)).toEqual(["Beto Ruiz"]);
  expect((await setup.row(otherId)).receiver?.name).toBe("Beto Ruiz");
  expect((await setup.row(rivalDeliveryId)).receiver?.name).toBe("Ana López");
});

test("deleting a company deletes all its data, files and users, and nothing else", async () => {
  vi.useFakeTimers();
  const setup = await setupWork();
  const { t, companyId, otherCompanyId, rivalDeliveryId, driverId, adminId } = setup;
  const files = await t.run(async (ctx) => (await ctx.db.system.query("_storage").collect()).length);

  // Without the name it only counts.
  const dry = await t.mutation(internal.privacy.deleteCompany, { companyId });
  expect(dry).toMatchObject({ status: "dry_run", counts: { deliveries: "2", visits: "1" } });
  expect(await t.run(async (ctx) => await ctx.db.get(companyId))).not.toBeNull();

  const wrong = await t.mutation(internal.privacy.deleteCompany, { companyId, confirm: "otra" });
  expect(wrong.status).toBe("dry_run");

  const { name } = (await t.run(async (ctx) => await ctx.db.get(companyId)))!;
  await t.mutation(internal.privacy.deleteCompany, { companyId, confirm: name });
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  const left = async (table: TableNames) =>
    (await t.run(async (ctx) => await ctx.db.query(table).collect())) as { companyId?: Id<"companies"> }[];
  for (const table of [...EXPORT_TABLES, "companySecrets"] as const) {
    expect((await left(table)).filter((row) => row.companyId === companyId)).toEqual([]);
  }
  expect(await t.run(async (ctx) => await ctx.db.get(companyId))).toBeNull();
  expect(await t.run(async (ctx) => await ctx.db.get(driverId))).toBeNull();
  expect(await t.run(async (ctx) => await ctx.db.get(adminId))).toBeNull();
  // Only the other company's files are left: one delivery's three photos.
  const remaining = await t.run(async (ctx) => (await ctx.db.system.query("_storage").collect()).length);
  expect(remaining).toBeLessThan(files);
  expect(await t.run(async (ctx) => await ctx.db.get(otherCompanyId))).not.toBeNull();
  const rival = await setup.row(rivalDeliveryId);
  expect(await t.run(async (ctx) => (await ctx.db.system.get(rival.receiverPhotoId)) !== null)).toBe(true);
});
