import { createStore, promisifyRequest, set, values, type UseStore } from "idb-keyval";
import type { FunctionArgs } from "convex/server";
import type { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { resultFields, STALE_AFTER_MS } from "../../convex/lib/visits";
import type { LatLng } from "./draft";
import type { OutboxPhoto } from "./outbox";
import { parseAmount, type VisitRejection, type VisitResult, type VisitType } from "./visit";
import type { VisitStepKey } from "./visitSteps";

/**
 * A visit as the phone holds it, from the arrival until the server has all of
 * it. It is one flow with two taps that count: "Empezar visita" at the end of
 * the check-in (who they're visiting and the photo of the storefront), which
 * is when they arrived and which opens the report, and "Terminar visita" at
 * the end of the report (where they are, who they saw and how it went), which
 * is when they left. In between the visit is going on, and is theirs to go
 * back to from the home screen.
 *
 * It is the only place the phone keeps a visit: every tap is one write to this
 * record, and what still has to go to the server is worked out from it
 * (`syncWork`), so closing the app at any moment loses nothing and sends
 * nothing twice.
 */
export type LocalVisit = ReportDraft & {
  version: 1;
  /** Made on arriving and sent as `clientRequestId`: which visit the server is told about. */
  id: string;
  userId: string;

  /** When they confirmed the arrival. Never changes, like the rest of the check-in. */
  arrivedAt: number;
  /** Where the phone was then. Only in a visit from before the check-in took the storefront photo instead. */
  location?: LatLng;
  /** Who they're visiting. A name without `clientId` is a new prospect, or one still to upload. */
  clientId?: Id<"clients">;
  clientName: string;
  /** Missing when the phone didn't know the client on arriving: the server sets it then. */
  type?: VisitType;
  /** When they tapped "Terminar visita", which saves the report too. */
  leftAt?: number;
  /**
   * Where the phone was during the visit: the first thing the report asks
   * for, and theirs to take again until the visit ends. Named from when it
   * was taken after leaving.
   */
  leftLocation?: LatLng;
  /** The visit was open for too long to say when they left. Never with `leftAt`. */
  departureMissed?: true;
  discardedAt?: number;

  /** When the report was saved, with "Terminar visita". From then on it can't be edited. */
  reportSavedAt?: number;
  /** The report's photos as they'll be uploaded, from `reportSavedAt` until they're up. */
  uploads?: { storefront: OutboxPhoto; card?: OutboxPhoto; result?: OutboxPhoto };

  /** The clock (`factsKey`) as the server last confirmed it. */
  sentFacts?: string;
  reportSent?: true;
  /** Set when the server rejected the report; it then waits for the salesperson to retry. */
  error?: string;
  updatedAt: number;
};

/** The report while it is being filled in: what the wizard edits. */
export type ReportDraft = {
  step: VisitStepKey;
  /**
   * Kept only until the report is saved (see `uploads`). The storefront is the
   * check-in's: the visit starts with it. `result` is of what they asked a
   * quote for, or of the sample left (`needsResultPhoto`).
   */
  photos: { storefront?: Blob; card?: Blob; result?: Blob };
  contact: { name: string; role: string; whatsapp: string };
  /**
   * Which of the client's saved people `contact` is, when they picked one from
   * the list (`clientContacts.list`). Apart from `contact`, which the server
   * takes exactly as it was before the list existed.
   */
  contactId?: string;
  result?: VisitResult;
  /** As typed. */
  orderAmount: string;
  rejectionReason?: VisitRejection;
  /** The reason in their words, when it is "otro". Missing in drafts from before it was asked. */
  rejectionNote?: string;
  nextStep: string;
  /** "YYYY-MM-DD", or empty. */
  followUpOn: string;
};

export const emptyReport = (): ReportDraft => ({
  step: "location",
  photos: {},
  contact: { name: "", role: "", whatsapp: "" },
  orderAmount: "",
  nextStep: "",
  followUpOn: "",
});

// ───── What the salesperson's taps do to a visit ─────
//
// Each returns the visit as it should be saved, or the same one when the tap
// no longer applies (a second "Terminar visita", a discard after it…).

/**
 * What the check-in settles before the visit exists: who they're visiting and
 * the photo of the storefront, as proof they're there.
 */
export type CheckIn = Pick<LocalVisit, "clientId" | "clientName" | "type"> & { storefront: Blob };

/** "Empezar visita": the visit starts, with its own id. */
export const newLocalVisit = (
  userId: string,
  now: number,
  checkIn: CheckIn,
  id: string = crypto.randomUUID(),
): LocalVisit => ({
  version: 1,
  id,
  userId,
  arrivedAt: now,
  ...(checkIn.clientId ? { clientId: checkIn.clientId } : {}),
  clientName: checkIn.clientName,
  ...(checkIn.type ? { type: checkIn.type } : {}),
  ...emptyReport(),
  photos: { storefront: checkIn.storefront },
  updatedAt: now,
});

export const hasDeparted = (v: LocalVisit) => v.leftAt !== undefined || v.departureMissed === true;

/** They left: the visit has its time of departure. */
export function leave(v: LocalVisit, now: number): LocalVisit {
  if (hasDeparted(v) || v.discardedAt !== undefined) return v;
  return { ...v, leftAt: Math.max(now, v.arrivedAt), updatedAt: now };
}

/**
 * Where they are during the visit, as the report's first step takes it. Only
 * until the report is saved, and not of a visit nobody knows when they left:
 * by then they are somewhere else.
 */
export function withLeftLocation(v: LocalVisit, location: LatLng): LocalVisit {
  if (v.departureMissed || v.reportSavedAt !== undefined || v.discardedAt !== undefined) return v;
  return { ...v, leftLocation: location };
}

/** They left, and nobody knows when. */
export function markMissed(v: LocalVisit, now: number): LocalVisit {
  if (hasDeparted(v) || v.discardedAt !== undefined) return v;
  return { ...v, departureMissed: true, updatedAt: now };
}

/** Only before the report is saved: after that the visit happened and was told. */
export function discard(v: LocalVisit, now: number): LocalVisit {
  if (v.discardedAt !== undefined || v.reportSavedAt !== undefined) return v;
  return { ...v, discardedAt: Math.max(now, v.arrivedAt), photos: {}, updatedAt: now };
}

export function patchReport(v: LocalVisit, changes: Partial<ReportDraft>, now: number): LocalVisit {
  return v.reportSavedAt !== undefined ? v : { ...v, ...changes, updatedAt: now };
}

/**
 * "Terminar visita", for a report the wizard already checked
 * (`visitStepProblem("finish", …)`): the visit ends at this tap and its report
 * is saved with it. `uploads` are the report's photos as bytes: on iPhone a
 * Blob read back from storage can fail to upload.
 */
export function saveReport(
  v: LocalVisit,
  report: ReportDraft,
  uploads: NonNullable<LocalVisit["uploads"]>,
  now: number,
): LocalVisit {
  if (v.reportSavedAt !== undefined || v.discardedAt !== undefined) return v;
  // Open for so long that this tap no longer says when they left. (And a visit
  // that had already ended, with a version of the app in which leaving was a
  // tap of its own, keeps the time of that tap.)
  const ended = visitIsStale(v, now) ? markMissed(v, now) : leave(v, now);
  return {
    ...ended,
    ...report,
    photos: {},
    uploads,
    reportSavedAt: Math.max(now, v.arrivedAt),
    updatedAt: now,
  };
}

/**
 * The report as it stands in a visit: everything that isn't the visit's own,
 * so a field added to `ReportDraft` is never left behind.
 */
export function reportOf(visit: LocalVisit): ReportDraft {
  const {
    version,
    id,
    userId,
    arrivedAt,
    location,
    clientId,
    clientName,
    type,
    leftAt,
    leftLocation,
    departureMissed,
    discardedAt,
    reportSavedAt,
    uploads,
    sentFacts,
    reportSent,
    error,
    updatedAt,
    ...report
  } = visit;
  return report;
}

// ───── Where a visit stands ─────

/**
 * The visit the salesperson still has something to do with: fill in its report
 * and tap "Terminar visita". There is at most one.
 */
export const isActive = (v: LocalVisit) =>
  v.discardedAt === undefined && v.reportSavedAt === undefined;

/**
 * "Empezar visita", given the visits on the phone: the visit that starts, or
 * null if there is one to finish first (nothing is done then).
 */
export function arrival(
  visits: LocalVisit[],
  userId: string,
  now: number,
  checkIn: CheckIn,
  id?: string,
): LocalVisit | null {
  return visits.some(isActive) ? null : newLocalVisit(userId, now, checkIn, id);
}

/** Open for so long that "Terminar visita" no longer says when they left. */
export const visitIsStale = (v: LocalVisit, now: number) =>
  !hasDeparted(v) && v.discardedAt === undefined && now - v.arrivedAt > STALE_AFTER_MS;

// ───── What still has to go to the server ─────

type RecordArgs = FunctionArgs<typeof api.visits.record>;
type ReportArgs = FunctionArgs<typeof api.visits.report>;

/** The visit's clock and who it is with, as `visits.record` gets them: all of it, every time. */
export function visitFacts(v: LocalVisit): RecordArgs {
  return {
    clientRequestId: v.id,
    arrivedAt: v.arrivedAt,
    // Only in a visit from before the check-in took the storefront photo instead.
    ...(v.location ? { location: v.location } : {}),
    // Only missing in a visit from before the check-in asked who it was with.
    ...(v.clientName ? { clientName: v.clientName } : {}),
    ...(v.clientName && v.type ? { type: v.type } : {}),
    ...(v.clientId ? { clientId: v.clientId } : {}),
    ...(v.leftAt !== undefined ? { leftAt: v.leftAt } : {}),
    // With the report: until then they can take it again, and the server keeps the first one it is told.
    ...(v.leftLocation && v.reportSavedAt !== undefined ? { leftLocation: v.leftLocation } : {}),
    ...(v.departureMissed ? { departureMissed: true } : {}),
    ...(v.discardedAt !== undefined ? { discardedAt: v.discardedAt } : {}),
  };
}

/** All of that in one string, to tell whether the server already has it as it is now. */
export const factsKey = (v: LocalVisit) => JSON.stringify(visitFacts(v));

export const factsPending = (v: LocalVisit) => factsKey(v) !== v.sentFacts;

export const reportPending = (v: LocalVisit) =>
  v.reportSavedAt !== undefined && !v.reportSent && v.discardedAt === undefined;

/** What `visits.report` gets for a visit whose photos are all uploaded. */
export function visitReportArgs(v: LocalVisit): ReportArgs {
  return {
    ...visitFacts(v),
    reportedAt: v.reportSavedAt!,
    clientName: v.clientName,
    storefrontPhotoId: v.uploads!.storefront.photoId!,
    ...(v.uploads!.card ? { cardPhotoId: v.uploads!.card.photoId! } : {}),
    ...(v.uploads!.result ? { resultPhotoId: v.uploads!.result.photoId! } : {}),
    contact: { ...v.contact },
    ...(v.contactId ? { contactId: v.contactId } : {}),
    result: v.result!,
    // Answers left from a result the salesperson then changed aren't sent.
    ...resultFields({ ...v, result: v.result!, orderAmount: parseAmount(v.orderAmount) }),
  };
}

/** The photos to upload again, e.g. after the server rejected the report. */
export function withoutUploads(uploads: LocalVisit["uploads"]): LocalVisit["uploads"] {
  return (
    uploads && {
      storefront: { photo: uploads.storefront.photo },
      ...(uploads.card ? { card: { photo: uploads.card.photo } } : {}),
      ...(uploads.result ? { result: { photo: uploads.result.photo } } : {}),
    }
  );
}

/**
 * What the upload has to do with a visit right now:
 * - facts: tell the server the clock, which changed since it last heard.
 * - report: upload the report. One the server rejected waits for a retry,
 *   without holding back the clock.
 * - remove: the server has everything and nothing more can happen to the
 *   visit, so the phone lets go of it.
 */
export function syncWork(v: LocalVisit) {
  const facts = factsPending(v);
  const report = reportPending(v);
  return {
    facts,
    report: report && !v.error,
    remove: !isActive(v) && !facts && !report,
  };
}

/** Something of the visit is still to be sent: it shows as waiting to upload. */
export const isWaiting = (v: LocalVisit) => factsPending(v) || reportPending(v);

/** The upload has to come back to this visit by itself (what failed waits for a retry instead). */
export function needsSync(v: LocalVisit): boolean {
  return factsPending(v) || (reportPending(v) ? !v.error : !isActive(v));
}

// ───── On the phone ─────
//
// Storage errors here are not ignored: a tap that couldn't be saved must be
// told to the salesperson.

let store: UseStore | undefined;
const visitStore = () => (store ??= createStore("bioclean-visit-records", "visits"));

/** Every visit still on this phone, whoever made it. */
export function listAllLocalVisits(): Promise<LocalVisit[]> {
  return values<LocalVisit>(visitStore());
}

/** The user's visits still on the phone, oldest first (the order they're uploaded in). */
export async function listLocalVisits(userId: string): Promise<LocalVisit[]> {
  const all = await listAllLocalVisits();
  return all.filter((v) => v.userId === userId).sort((a, b) => a.arrivedAt - b.arrivedAt);
}

/** Saves a visit that isn't on the phone yet. */
export async function putLocalVisit(visit: LocalVisit): Promise<void> {
  await set(visit.id, visit, visitStore());
}

/**
 * Changes one visit, reading it and saving it in the same transaction, so the
 * upload and the salesperson's taps never undo each other. Returns it as
 * saved, or undefined if it is gone (uploaded meanwhile, e.g. from another tab).
 */
export function updateLocalVisit(
  id: string,
  change: (visit: LocalVisit) => LocalVisit,
): Promise<LocalVisit | undefined> {
  return visitStore()("readwrite", (objects) => {
    return new Promise<LocalVisit | undefined>((resolve, reject) => {
      const done = promisifyRequest(objects.transaction);
      const read = objects.get(id);
      read.onerror = () => reject(read.error);
      read.onsuccess = () => {
        try {
          const current = read.result as LocalVisit | undefined;
          const next = current && change(current);
          if (next && next !== current) objects.put(next, id);
          done.then(() => resolve(next), reject);
        } catch (e) {
          reject(e);
        }
      };
    });
  });
}

/** Lets go of a visit, unless something happened to it since it was last looked at. */
export function removeLocalVisitIf(id: string, test: (visit: LocalVisit) => boolean): Promise<void> {
  return visitStore()("readwrite", (objects) => {
    return new Promise<void>((resolve, reject) => {
      const done = promisifyRequest(objects.transaction);
      const read = objects.get(id);
      read.onerror = () => reject(read.error);
      read.onsuccess = () => {
        try {
          const current = read.result as LocalVisit | undefined;
          if (current && test(current)) objects.delete(id);
          done.then(() => resolve(), reject);
        } catch (e) {
          reject(e);
        }
      };
    });
  });
}
