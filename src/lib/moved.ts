import { APP_URL, LEGACY_ORIGINS } from "../../convex/lib/origins";
import { isActive, isWaiting, listAllLocalVisits, type LocalVisit } from "./localVisit";
import { listWholeOutbox, type OutboxItem } from "./outbox";

// The app moved to its own address (`APP_URL`). What a phone hasn't uploaded
// can only be read at the address it was saved at, so the old ones keep working
// and tell whoever is there when their phone is ready to change.

/** Whether this is the app's own address. False in development and in previews. */
export const onAppHost = () => window.location.origin === APP_URL;

/** Whether this is an address the app used to live at. False in development and in previews. */
export const onLegacyHost = () => LEGACY_ORIGINS.includes(window.location.origin);

/** What would be lost with the old app: everything on the phone, whoever saved it. */
export type PhoneData = { deliveries: Pick<OutboxItem, "userId">[]; visits: LocalVisit[] };

/** Rejects if the phone's storage can't be read: then nobody knows what is in it. */
export async function readPhone(): Promise<PhoneData> {
  const [deliveries, visits] = await Promise.all([listWholeOutbox(), listAllLocalVisits()]);
  return { deliveries, visits };
}

export type MoveState = {
  /** Theirs, saved and not uploaded yet, counting what the server rejected. */
  waiting: number;
  /** They have a delivery halfway or a visit going on. */
  unfinished: boolean;
  /** Of someone else who used this phone: only uploads when they sign in here. */
  others: number;
  /** Nothing would be lost by deleting the old app. */
  ready: boolean;
};

/** Whether `userId` can leave the old address. `draft`: they have a delivery halfway. */
export function moveState(phone: PhoneData, userId: string, draft: boolean): MoveState {
  const visits = phone.visits.filter((v) => isActive(v) || isWaiting(v));
  const mine = visits.filter((v) => v.userId === userId);
  const waiting =
    phone.deliveries.filter((d) => d.userId === userId).length +
    mine.filter((v) => !isActive(v)).length;
  const unfinished = draft || mine.some(isActive);
  const others =
    phone.deliveries.filter((d) => d.userId !== userId).length + visits.length - mine.length;
  return { waiting, unfinished, others, ready: waiting === 0 && !unfinished && others === 0 };
}
