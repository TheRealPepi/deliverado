import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalQuery, type QueryCtx } from "./_generated/server";
import {
  capabilitiesFor,
  getOwned,
  requireDelivery,
  requireOffice,
  requireVisits,
} from "./lib/access";
import { contactPhotos, deliveryPhotos, PHOTO_OWNERS, visitPhotos, type Photos } from "./lib/photos";

// Who may see a photo: whoever may open the record it belongs to, with the same
// rules as the record's own page. A delivery's photos: the office, and the
// driver who made it (`deliveries.get`). A visit's: the office, and the
// salesperson who made it (`visits.get`). A contact's card: the office
// (`clients.get`).

/** Null when the caller isn't allowed, instead of the guards' error: `/foto` answers 404 either way. */
async function allowed<T>(guard: Promise<T>): Promise<T | null> {
  try {
    return await guard;
  } catch (error) {
    if (error instanceof ConvexError) return null;
    throw error;
  }
}

/** A record's photo at `slot`, if it has one there. */
const pick = (photos: Photos, slot: string) => (Object.prototype.hasOwnProperty.call(photos, slot) ? photos[slot] : null);

async function findPhoto(
  ctx: QueryCtx,
  owner: (typeof PHOTO_OWNERS)[number],
  ownerId: string,
  slot: string,
): Promise<Id<"_storage"> | null> {
  if (owner === "entrega") {
    const viewer = await allowed(requireDelivery(ctx));
    if (!viewer) return null;
    const delivery = await getOwned(ctx, viewer.companyId, ctx.db.normalizeId("deliveries", ownerId));
    if (!delivery) return null;
    const isOffice = capabilitiesFor(viewer.role).includes("office");
    if (!isOffice && delivery.driverId !== viewer.user._id) return null;
    return pick(deliveryPhotos(delivery), slot);
  }
  if (owner === "visita") {
    const viewer = await allowed(requireVisits(ctx, "visit", "office"));
    if (!viewer) return null;
    const visit = await getOwned(ctx, viewer.companyId, ctx.db.normalizeId("visits", ownerId));
    if (!visit) return null;
    const isOffice = capabilitiesFor(viewer.role).includes("office");
    if (!isOffice && visit.salespersonId !== viewer.user._id) return null;
    return pick(visitPhotos(visit), slot);
  }
  const viewer = await allowed(requireOffice(ctx));
  if (!viewer) return null;
  const contact = await getOwned(ctx, viewer.companyId, ctx.db.normalizeId("clientContacts", ownerId));
  return contact ? pick(contactPhotos(contact), slot) : null;
}

/**
 * The file of one photo, for `/foto`: null when it doesn't exist or the caller
 * may not see it (signed out, another company, another driver's delivery…).
 */
export const find = internalQuery({
  args: {
    owner: v.union(...PHOTO_OWNERS.map((owner) => v.literal(owner))),
    ownerId: v.string(),
    slot: v.string(),
  },
  handler: async (ctx, { owner, ownerId, slot }) => {
    return await findPhoto(ctx, owner, ownerId, slot);
  },
});
