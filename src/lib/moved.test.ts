import { afterEach, describe, expect, it, vi } from "vitest";
import { factsKey, newLocalVisit, saveReport, emptyReport, type LocalVisit } from "./localVisit";
import { moveState, onAppHost, onLegacyHost } from "./moved";

const ME = "user1";
const NOW = 1_800_000_000_000;
const active = (userId = ME): LocalVisit =>
  newLocalVisit(userId, NOW, { clientName: "HOTEL", storefront: new Blob(["fachada"]) }, "visit-1");
const finished = (userId = ME): LocalVisit =>
  saveReport(
    active(userId),
    { ...emptyReport(), result: "cotizacion" },
    { storefront: { photo: new Blob(["fachada"]) } },
    NOW + 60_000,
  );
const uploaded = (v: LocalVisit): LocalVisit => ({ ...v, sentFacts: factsKey(v), reportSent: true });

describe("whether a phone can leave the old address", () => {
  it("can with nothing on it", () => {
    expect(moveState({ deliveries: [], visits: [] }, ME, false)).toEqual({
      waiting: 0,
      unfinished: false,
      others: 0,
      ready: true,
    });
  });

  it("can't with deliveries or visits to upload", () => {
    const phone = { deliveries: [{ userId: ME }, { userId: ME }], visits: [finished()] };
    expect(moveState(phone, ME, false)).toMatchObject({ waiting: 3, ready: false });
  });

  it("can't with something the server rejected, which is only on the phone", () => {
    const delivery = { userId: ME, error: "No se pudo" };
    expect(moveState({ deliveries: [delivery], visits: [] }, ME, false).ready).toBe(false);
    const visit = { ...finished(), error: "No se pudo" };
    expect(moveState({ deliveries: [], visits: [visit] }, ME, false).ready).toBe(false);
  });

  it("can't with a delivery halfway or a visit going on", () => {
    expect(moveState({ deliveries: [], visits: [] }, ME, true)).toMatchObject({
      unfinished: true,
      ready: false,
    });
    // Also once the server knows of the arrival: the report is still here.
    const visit = { ...active(), sentFacts: factsKey(active()) };
    expect(moveState({ deliveries: [], visits: [visit] }, ME, false)).toMatchObject({
      waiting: 0,
      unfinished: true,
      ready: false,
    });
  });

  it("can't with what someone else left on this phone", () => {
    const phone = { deliveries: [{ userId: "user2" }], visits: [active("user2")] };
    expect(moveState(phone, ME, false)).toEqual({
      waiting: 0,
      unfinished: false,
      others: 2,
      ready: false,
    });
  });

  it("can once the server has all of a visit", () => {
    expect(moveState({ deliveries: [], visits: [uploaded(finished())] }, ME, false).ready).toBe(true);
  });
});

describe("which address this is", () => {
  afterEach(() => vi.unstubAllGlobals());
  const at = (origin: string) => {
    vi.stubGlobal("window", { location: { origin } });
    return { app: onAppHost(), legacy: onLegacyHost() };
  };

  it("tells the new one from the old ones", () => {
    expect(at("https://app.deliverado.com")).toEqual({ app: true, legacy: false });
    // The public site: the app isn't there any more.
    expect(at("https://deliverado.com")).toEqual({ app: false, legacy: false });
    expect(at("https://bioclean-app.netlify.app")).toEqual({ app: false, legacy: true });
  });

  it("leaves development and previews as they were", () => {
    for (const origin of [
      "http://localhost:5173",
      "https://deploy-preview-3--bioclean-app.netlify.app",
    ]) {
      expect(at(origin)).toEqual({ app: false, legacy: false });
    }
  });
});
