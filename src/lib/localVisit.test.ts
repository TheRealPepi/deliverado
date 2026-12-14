import { expect, test } from "vitest";
import type { Id } from "../../convex/_generated/dataModel";
import { STALE_AFTER_MS } from "../../convex/lib/visits";
import {
  arrival,
  discard,
  emptyReport,
  factsKey,
  factsPending,
  hasDeparted,
  isActive,
  isWaiting,
  leave,
  markMissed,
  needsSync,
  newLocalVisit,
  patchReport,
  reportOf,
  reportPending,
  saveReport,
  syncWork,
  visitFacts,
  visitIsStale,
  visitReportArgs,
  withLeftLocation,
  withoutUploads,
  type CheckIn,
  type LocalVisit,
  type ReportDraft,
} from "./localVisit";

const HERE = { lat: 20.5, lng: -86.95, accuracy: 12 };
const THERE = { lat: 20.6, lng: -86.9 };
const ARRIVED = 1_800_000_000_000;
const MIN = 60_000;
const LEFT = ARRIVED + 25 * MIN;
const storageId = (id: string) => id as Id<"_storage">;
const bytes = (text: string) => ({ bytes: new TextEncoder().encode(text).buffer as ArrayBuffer, type: "image/jpeg" });

const FACHADA = new Blob(["fachada"]);
/** What the check-in settled: a prospect typed on the phone, and the photo of its storefront. */
const CHECK_IN: CheckIn = { clientName: "HOTEL NUEVO", type: "prospecto", storefront: FACHADA };
/** They confirmed the arrival. */
const arrived = (checkIn: Partial<CheckIn> = {}): LocalVisit =>
  newLocalVisit("user1", ARRIVED, { ...CHECK_IN, ...checkIn }, "visit-1");
/** The clock of `arrived()`, as the server is told it. */
const ARRIVAL = {
  clientRequestId: "visit-1",
  arrivedAt: ARRIVED,
  clientName: "HOTEL NUEVO",
  type: "prospecto",
};

const REPORT: ReportDraft = {
  step: "finish",
  photos: { storefront: new Blob(["fachada"]) },
  contact: { name: "Ana López", role: "Compras", whatsapp: "987 123 4567" },
  result: "cotizacion",
  orderAmount: "",
  nextStep: "Enviar cotización",
  followUpOn: "2026-12-10",
};
const UPLOADS = { storefront: { photo: bytes("fachada") } };
/** They tapped "Terminar visita" at the end of the report: the visit ended then. */
const reported = (v: LocalVisit, at = LEFT, report: Partial<ReportDraft> = {}) =>
  saveReport(v, { ...REPORT, ...report }, UPLOADS, at);
/** What the phone does once the server answered: remembers what it sent. */
const sent = (v: LocalVisit): LocalVisit => ({
  ...v,
  sentFacts: factsKey(v),
  ...(reportPending(v) ? { reportSent: true as const, uploads: undefined } : {}),
});

test("confirming the arrival starts a visit with its own id, its client and the storefront photo", () => {
  const visit = newLocalVisit("user1", ARRIVED, CHECK_IN);
  expect(visit).toMatchObject({
    userId: "user1",
    arrivedAt: ARRIVED,
    clientName: "HOTEL NUEVO",
    type: "prospecto",
    // The report starts empty, but for the photo the check-in took.
    step: "location",
    photos: { storefront: FACHADA },
  });
  expect(visit).not.toHaveProperty("clientId");
  // Where they are is the report's first step, not the check-in's.
  expect(visit).not.toHaveProperty("location");
  expect(visit.id).toMatch(/^[0-9a-f-]{36}$/);
  expect(newLocalVisit("user1", ARRIVED, CHECK_IN).id).not.toBe(visit.id);
  expect(isActive(visit)).toBe(true);

  // The server is told all of it at once: who they're with from the first moment.
  expect(visitFacts(arrived())).toEqual(ARRIVAL);
  expect(factsPending(visit)).toBe(true);
  // A visit from before the check-in took the photo confirmed where it was instead.
  expect(visitFacts({ ...arrived(), location: HERE })).toEqual({ ...ARRIVAL, location: HERE });
  // A client chosen from the list goes with its id.
  const client = "client1" as Id<"clients">;
  const chosen = arrived({ clientId: client, clientName: "RESTAURANTE", type: "cliente_actual" });
  expect(visitFacts(chosen)).toEqual({
    ...ARRIVAL,
    clientId: client,
    clientName: "RESTAURANTE",
    type: "cliente_actual",
  });
});

test("where they are is theirs to take again until the visit ends, and goes up with the report", () => {
  const visit = arrived();
  const located = withLeftLocation(visit, THERE);
  expect(located.leftLocation).toEqual(THERE);
  expect(withLeftLocation(located, HERE).leftLocation).toEqual(HERE);
  // The server isn't told before the report: it keeps the first one it hears.
  expect(visitFacts(located)).toEqual(ARRIVAL);

  const saved = reported(located);
  expect(visitFacts(saved)).toEqual({ ...ARRIVAL, leftAt: LEFT, leftLocation: THERE });
  expect(withLeftLocation(saved, HERE)).toBe(saved);
  const discarded = discard(visit, LEFT);
  expect(withLeftLocation(discarded, THERE)).toBe(discarded);
  // Nobody knows when they left: by now they are somewhere else.
  const missed = markMissed(visit, LEFT);
  expect(withLeftLocation(missed, THERE)).toBe(missed);
});

test("a visit ends once, and never before it started", () => {
  const left = leave(arrived(), LEFT);
  expect(left.leftAt).toBe(LEFT);
  expect(hasDeparted(left)).toBe(true);
  // Ending it again, or saying nobody knows when it did, changes nothing.
  expect(leave(left, LEFT + MIN)).toBe(left);
  expect(markMissed(left, LEFT + MIN)).toBe(left);
  // The phone's clock went back during the visit.
  expect(leave(arrived(), ARRIVED - MIN).leftAt).toBe(ARRIVED);

  const missed = markMissed(arrived(), LEFT);
  expect(missed.departureMissed).toBe(true);
  expect(missed.leftAt).toBeUndefined();
  expect(hasDeparted(missed)).toBe(true);
  expect(leave(missed, LEFT)).toBe(missed);
  expect(visitFacts(missed)).toMatchObject({ departureMissed: true });
  expect(visitFacts(missed)).not.toHaveProperty("leftAt");
});

test("«Terminar visita» ends the visit and saves its report at once, with its photos as bytes", () => {
  const visit = arrived();
  const contact = { name: "Ana", role: "", whatsapp: "" };
  const typing = patchReport(visit, { contact, step: "contact" }, ARRIVED + MIN);
  expect(typing).toMatchObject({ contact, step: "contact", arrivedAt: ARRIVED });
  // Typing isn't something to tell the server, nor does it end the visit.
  expect(factsKey(typing)).toBe(factsKey(visit));
  expect(isWaiting(sent(typing))).toBe(false);
  expect(hasDeparted(typing)).toBe(false);

  const saved = reported(typing);
  expect(saved).toMatchObject({
    contact: REPORT.contact,
    // The client is the check-in's: the report doesn't touch it.
    clientName: "HOTEL NUEVO",
    arrivedAt: ARRIVED,
    // They left at that tap.
    leftAt: LEFT,
    reportSavedAt: LEFT,
  });
  // Bytes, not Blobs: on iPhone a Blob read back from storage can fail to upload.
  expect(saved.photos).toEqual({});
  expect(saved.uploads).toEqual(UPLOADS);
  expect(reportPending(saved)).toBe(true);

  // From then on it can't be edited, saved again or discarded.
  expect(patchReport(saved, { nextStep: "Otro" }, LEFT + MIN)).toBe(saved);
  expect(reported(saved, LEFT + MIN, { nextStep: "Otro" })).toBe(saved);
  expect(discard(saved, LEFT + MIN)).toBe(saved);

  // A visit they had already left, with a version of the app in which leaving
  // was a tap of its own, keeps the time of that tap.
  expect(reported(leave(visit, LEFT), LEFT + 30 * MIN)).toMatchObject({
    leftAt: LEFT,
    reportSavedAt: LEFT + 30 * MIN,
  });
  // Open for so long that the tap no longer says when they left: it has no time.
  const late = reported(visit, ARRIVED + STALE_AFTER_MS + MIN);
  expect(late).toMatchObject({ departureMissed: true, reportSavedAt: ARRIVED + STALE_AFTER_MS + MIN });
  expect(late.leftAt).toBeUndefined();
});

test("discarding keeps the visit to tell the server, without its photos", () => {
  const visit = arrived();
  expect(visit.photos.storefront).toBe(FACHADA);
  const discarded = discard(visit, ARRIVED + MIN);
  expect(discarded.discardedAt).toBe(ARRIVED + MIN);
  expect(discarded.photos).toEqual({});
  expect(isActive(discarded)).toBe(false);
  expect(visitFacts(discarded)).toMatchObject({ discardedAt: ARRIVED + MIN });
  expect(discard(discarded, LEFT)).toBe(discarded);
  // Nothing more happens to it.
  expect(leave(discarded, LEFT)).toBe(discarded);
  expect(markMissed(discarded, LEFT)).toBe(discarded);
  expect(reported(discarded)).toBe(discarded);
  // The server still has to hear of it.
  expect(factsPending(discarded)).toBe(true);
});

test("a visit is theirs to deal with until its report is saved, and there is one at a time", () => {
  const visit = arrived();
  expect(isActive(visit)).toBe(true);
  expect(isActive(patchReport(visit, { step: "result" }, ARRIVED + MIN))).toBe(true);
  // Left with a version of the app in which leaving was a tap of its own: the report is still owed.
  expect(isActive(leave(visit, LEFT))).toBe(true);
  expect(isActive(reported(visit))).toBe(false);
  expect(isActive(discard(visit, LEFT))).toBe(false);

  const ELSEWHERE: CheckIn = { ...CHECK_IN, clientName: "OTRO HOTEL" };
  const next = (visits: LocalVisit[]) => arrival(visits, "user1", LEFT + MIN, ELSEWHERE, "visit-2");
  // Nothing on the phone: the visit starts.
  expect(arrival([], "user1", ARRIVED, CHECK_IN, "visit-1")).toEqual(arrived());
  // A visit that hasn't ended comes first: nothing is done.
  expect(next([visit])).toBeNull();
  expect(next([leave(visit, LEFT)])).toBeNull();
  // One that is over, or discarded, is no longer in the way.
  const second = newLocalVisit("user1", LEFT + MIN, ELSEWHERE, "visit-2");
  expect(next([reported(visit)])).toEqual(second);
  expect(next([discard(visit, ARRIVED + MIN)])).toEqual(second);
});

test("a visit open for too long can no longer say when they left", () => {
  const visit = arrived();
  expect(visitIsStale(visit, ARRIVED + 2 * 60 * MIN)).toBe(false);
  expect(visitIsStale(visit, ARRIVED + STALE_AFTER_MS + MIN)).toBe(true);
  // Not once it ended, however long ago.
  const later = ARRIVED + 3 * STALE_AFTER_MS;
  expect(visitIsStale(leave(visit, LEFT), later)).toBe(false);
  expect(visitIsStale(markMissed(visit, later), later)).toBe(false);
  expect(visitIsStale(discard(visit, LEFT), later)).toBe(false);
});

test("the server is told the clock whenever it moved since it last heard", () => {
  const visit = arrived();
  expect(syncWork(visit)).toEqual({ facts: true, report: false, remove: false });
  const told = sent(visit);
  expect(syncWork(told)).toEqual({ facts: false, report: false, remove: false });
  expect(needsSync(told)).toBe(false);

  // Where they are is the report's to tell.
  const located = withLeftLocation(told, THERE);
  expect(factsPending(located)).toBe(false);
  // "Terminar visita" while the arrival was still going up: what was sent is
  // the visit as it was then, so the departure is still to send.
  const saved = reported({ ...withLeftLocation(visit, THERE), sentFacts: factsKey(visit) });
  expect(factsPending(saved)).toBe(true);
  expect(isWaiting(saved)).toBe(true);
  expect(factsPending(sent(saved))).toBe(false);
});

test("the phone lets go of a visit only once the server has all of it", () => {
  const done = reported(withLeftLocation(arrived(), THERE));
  expect(syncWork(done)).toEqual({ facts: true, report: true, remove: false });
  expect(needsSync(done)).toBe(true);
  expect(syncWork(sent(done))).toEqual({ facts: false, report: false, remove: true });

  // Still on it: the arrival is up, and the rest is yet to come.
  expect(syncWork(sent(arrived())).remove).toBe(false);
  // Discarded and told: there is nothing more to wait for.
  expect(syncWork(sent(discard(arrived(), LEFT))).remove).toBe(true);
});

test("a report the server rejected waits for a retry without holding back the clock", () => {
  // The arrival went up; then the report was saved, and refused.
  const rejected: LocalVisit = { ...reported(sent(arrived())), error: "El monto no es válido." };
  expect(syncWork(rejected)).toEqual({ facts: true, report: false, remove: false });
  expect(needsSync(rejected)).toBe(true);
  // Told the departure, it is kept until the report goes up too.
  const told = { ...rejected, sentFacts: factsKey(rejected) };
  expect(syncWork(told)).toEqual({ facts: false, report: false, remove: false });
  expect(needsSync(told)).toBe(false);
  expect(isWaiting(told)).toBe(true);
  // "Reintentar" clears the error.
  expect(syncWork({ ...told, error: undefined }).report).toBe(true);
});

test("the report goes up with the clock, the photos' ids and only its result's answers", () => {
  // The salesperson chose "pedido", typed an amount, then changed their mind.
  const leftovers = { orderAmount: "1,800.50", rejectionReason: "precio" as const };
  const visit = reported(arrived({ clientId: "client1" as Id<"clients"> }), LEFT, leftovers);
  const uploaded: LocalVisit = {
    ...visit,
    error: "x",
    uploads: {
      storefront: { photo: bytes("f"), photoId: storageId("s1") },
      card: { photo: bytes("t"), photoId: storageId("s2") },
    },
  };
  expect(visitReportArgs(uploaded)).toEqual({
    clientRequestId: "visit-1",
    arrivedAt: ARRIVED,
    leftAt: LEFT,
    reportedAt: LEFT,
    clientId: "client1",
    clientName: "HOTEL NUEVO",
    type: "prospecto",
    storefrontPhotoId: "s1",
    cardPhotoId: "s2",
    contact: { name: "Ana López", role: "Compras", whatsapp: "987 123 4567" },
    result: "cotizacion",
    orderAmount: undefined,
    rejectionReason: undefined,
    nextStep: "Enviar cotización",
    followUpOn: "2026-12-10",
  });
  const noCard = { ...uploaded, uploads: { storefront: uploaded.uploads!.storefront } };
  expect(visitReportArgs(noCard)).not.toHaveProperty("cardPhotoId");
  expect(visitReportArgs(uploaded)).not.toHaveProperty("resultPhotoId");
  const quote = { photo: bytes("c"), photoId: storageId("s3") };
  const withQuote = { ...uploaded, uploads: { ...uploaded.uploads!, result: quote } };
  expect(visitReportArgs(withQuote)).toMatchObject({ resultPhotoId: "s3" });
  expect(withoutUploads(withQuote.uploads)?.result).toEqual({ photo: quote.photo });
  // Someone picked from the client's saved people goes with who they are
  // there; someone typed goes as before the list existed.
  expect(visitReportArgs(uploaded)).not.toHaveProperty("contactId");
  expect(visitReportArgs({ ...uploaded, contactId: "contact1" })).toMatchObject({
    contactId: "contact1",
    contact: { name: "Ana López", role: "Compras", whatsapp: "987 123 4567" },
  });

  expect(visitReportArgs({ ...uploaded, result: "pedido" })).toMatchObject({ orderAmount: 1800.5 });
  const no = visitReportArgs({ ...uploaded, result: "no_interesado" });
  expect(no).toMatchObject({ rejectionReason: "precio" });
  expect(no.rejectionNote).toBeUndefined();
  const other = { ...uploaded, result: "no_interesado", rejectionReason: "otro", rejectionNote: " Cierra " } as const;
  expect(visitReportArgs(other)).toMatchObject({ rejectionReason: "otro", rejectionNote: "Cierra" });
  expect(no.orderAmount).toBeUndefined();
  expect(no.nextStep).toBeUndefined();
  expect(no.followUpOn).toBeUndefined();

  // After a rejection the photos go up again, in case they were the problem.
  expect(withoutUploads(uploaded.uploads)).toEqual({
    storefront: { photo: uploaded.uploads!.storefront.photo },
    card: { photo: uploaded.uploads!.card!.photo },
  });
  expect(withoutUploads(noCard.uploads)).toEqual({ storefront: { photo: noCard.uploads.storefront.photo } });
  expect(withoutUploads(undefined)).toBeUndefined();
});

test("the report of a visit is all of it that isn't the visit's own", () => {
  const draft: ReportDraft = { ...REPORT, result: "no_interesado", rejectionReason: "precio" };
  // As the wizard has it: the report filled in and not saved yet.
  const filled = withLeftLocation(patchReport(arrived(), draft, ARRIVED + MIN), THERE);
  expect(reportOf(filled)).toEqual(draft);

  // Nothing of the clock, the client or the upload gets into it.
  const client = "client1" as Id<"clients">;
  const everything: LocalVisit = {
    ...reported(withLeftLocation(arrived({ clientId: client }), THERE)),
    location: HERE,
    sentFacts: "x",
    reportSent: true,
    error: "x",
  };
  expect(Object.keys(reportOf(everything)).sort()).toEqual(Object.keys(REPORT).sort());
  expect(Object.keys(reportOf(markMissed(discard(arrived(), LEFT), LEFT))).sort()).toEqual(
    Object.keys(emptyReport()).sort(),
  );
});
