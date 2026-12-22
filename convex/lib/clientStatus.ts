// Shared by the backend and the frontend: the office's lists show a client's
// status, and a visit keeps the one its client had when it started.

import { DAY_MS } from "./dates";

/** Days without a delivery before a client is taken as inactive, unless the company chose others. */
export const DEFAULT_INACTIVE_AFTER_DAYS = 90;
export const MAX_INACTIVE_AFTER_DAYS = 999;

/** The company's own limit, or the default. */
export const inactiveAfterDaysOf = (company: { inactiveAfterDays?: number }) =>
  company.inactiveAfterDays ?? DEFAULT_INACTIVE_AFTER_DAYS;

export const isInactiveAfterDays = (days: number) =>
  Number.isInteger(days) && days >= 1 && days <= MAX_INACTIVE_AFTER_DAYS;

export const CLIENT_STATUSES = ["activo", "inactivo", "prospecto"] as const;
export type ClientStatus = (typeof CLIENT_STATUSES)[number];

/** What the office can say of a client that isn't a prospect. */
export const MARKED_STATUSES = ["activo", "inactivo"] as const;

/** The office said it by hand, and when. */
export type ClientMark = { status: (typeof MARKED_STATUSES)[number]; at: number };

/** What of a client says where it stands; a missing fact can be undefined or null. */
export type ClientStanding = {
  prospect?: boolean | null;
  lastDeliveryAt?: number | null;
  marked?: ClientMark | null;
};

/**
 * What the office said of a client, while it still counts: until a delivery
 * made after it. One made before, but uploaded later, changes nothing.
 */
export function markInEffect({ prospect, lastDeliveryAt, marked }: ClientStanding): ClientMark | null {
  if (prospect || !marked) return null;
  return lastDeliveryAt != null && lastDeliveryAt > marked.at ? null : marked;
}

/**
 * Where a client stands. A prospect is one until its first order or delivery,
 * and a client is active unless its last delivery was more than
 * `inactiveAfterDays` ago. One that was never delivered to (it just ordered)
 * is active. The office can say otherwise: marked inactive, it is until its
 * next delivery; marked active, its days without deliveries start over.
 */
export function clientStatus(
  client: ClientStanding,
  now: number,
  inactiveAfterDays: number,
): ClientStatus {
  if (client.prospect) return "prospecto";
  const mark = markInEffect(client);
  if (mark?.status === "inactivo") return "inactivo";
  if (client.lastDeliveryAt == null) return "activo";
  const since = mark?.at ?? client.lastDeliveryAt;
  return now - since > inactiveAfterDays * DAY_MS ? "inactivo" : "activo";
}
