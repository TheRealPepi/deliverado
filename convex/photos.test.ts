// @vitest-environment edge-runtime
import { expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { setupVisits } from "./test.setup";

// Photos are only sent by `/foto` (convex/http.ts), to whoever may open the
// delivery, visit or contact they belong to.

const SITE = "https://prueba.convex.site";

async function setupPhotos() {
  vi.stubEnv("CONVEX_SITE_URL", SITE);
  const base = await setupVisits();
  const { t, asDriver, asSales, asAdmin, deliveryArgs, visitArgs } = base;
  const deliveryId = await asDriver.mutation(api.deliveries.create, await deliveryArgs());
  const { clientId } = await base.row(deliveryId);
  const visitId = await asSales.mutation(
    api.visits.report,
    await visitArgs({ clientId, cardPhotoId: await base.photo() }),
  );
  const client = await asAdmin.query(api.clients.get, { id: clientId });
  /** The address the app was given for a photo, as `/foto` gets it. */
  const path = (url: string | null | undefined) => {
    expect(url?.startsWith(`${SITE}/foto?`)).toBe(true);
    return url!.slice(SITE.length);
  };
  /** What `/foto` answers someone: the status, and the file when it sends one. */
  const open = async (who: { fetch: typeof t.fetch } | typeof t, url: string | null | undefined) => {
    const response = await who.fetch(path(url));
    return { status: response.status, body: response.ok ? await response.text() : null };
  };
  return { ...base, deliveryId, visitId, clientId, client, open, path };
}

test("the office and the driver who made it see a delivery's photos", async () => {
  const { asAdmin, asOffice, asDriver, deliveryId, open } = await setupPhotos();
  const delivery = (await asAdmin.query(api.deliveries.get, { id: deliveryId }))!;
  const urls = [
    delivery.photos.receiver,
    ...delivery.photos.goodsAll,
    ...delivery.invoices.map((i) => i.url),
  ];
  for (const url of urls) {
    expect(await open(asAdmin, url)).toEqual({ status: 200, body: "foto" });
    expect(await open(asOffice, url)).toEqual({ status: 200, body: "foto" });
    expect(await open(asDriver, url)).toEqual({ status: 200, body: "foto" });
  }
});

test("nobody else sees a delivery's photos", async () => {
  const setup = await setupPhotos();
  const { t, asAdmin, asOtherDriver, asSales, asRivalAdmin, asRivalDriver, asOutsider, open } = setup;
  const delivery = (await asAdmin.query(api.deliveries.get, { id: setup.deliveryId }))!;
  const url = delivery.photos.receiver;
  expect((await open(t, url)).status).toBe(401);
  for (const who of [asOtherDriver, asSales, asRivalAdmin, asRivalDriver, asOutsider]) {
    expect(await open(who, url)).toEqual({ status: 404, body: null });
  }
});

test("a visit's photos: the office and the salesperson who made it", async () => {
  const { asAdmin, asSales, asOtherSales, asDriver, asRivalAdmin, visitId, open } = await setupPhotos();
  const visit = (await asAdmin.query(api.visits.get, { id: visitId }))!;
  for (const url of [visit.storefrontPhotoUrl, visit.cardPhotoUrl]) {
    expect((await open(asAdmin, url)).status).toBe(200);
    expect((await open(asSales, url)).status).toBe(200);
    for (const who of [asOtherSales, asDriver, asRivalAdmin]) {
      expect((await open(who, url)).status).toBe(404);
    }
  }
});

test("a contact's card: only the office", async () => {
  const { client, asAdmin, asSales, asDriver, asRivalAdmin, open } = await setupPhotos();
  const url = client!.contacts.find((c) => c.cardPhotoUrl)!.cardPhotoUrl;
  expect((await open(asAdmin, url)).status).toBe(200);
  for (const who of [asSales, asDriver, asRivalAdmin]) {
    expect((await open(who, url)).status).toBe(404);
  }
});

test("an address names a record's photo, never a file", async () => {
  const { t, asAdmin, deliveryId, open, path } = await setupPhotos();
  const delivery = (await asAdmin.query(api.deliveries.get, { id: deliveryId }))!;
  // No storage id in the address, so it can't be put in a record of someone else's.
  const stored = await t.run(async (ctx) => (await ctx.db.get(deliveryId))!.receiverPhotoId);
  expect(delivery.photos.receiver).not.toContain(stored);
  // A place the delivery doesn't have, or that every object has, is no photo.
  for (const slot of ["mercancia-5", "constructor", "__proto__", "toString"]) {
    const url = path(delivery.photos.receiver).replace("foto=recibe", `foto=${slot}`);
    expect((await asAdmin.fetch(url)).status).toBe(404);
  }
  // Nor is a record of another kind with that id, or no id at all.
  const swapped = path(delivery.photos.receiver).replace("en=entrega", "en=visita");
  expect((await asAdmin.fetch(swapped)).status).toBe(404);
  expect((await asAdmin.fetch("/foto?en=entrega&foto=recibe")).status).toBe(404);
  expect((await asAdmin.fetch("/foto?en=otra&id=x&foto=recibe")).status).toBe(404);
  // A photo whose file is gone.
  await t.run(async (ctx) => await ctx.storage.delete(stored));
  expect((await open(asAdmin, delivery.photos.receiver)).status).toBe(404);
});
