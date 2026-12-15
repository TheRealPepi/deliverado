import type { Doc, Id } from "../_generated/dataModel";

// The photos of a delivery, a visit or a client's contact, and the address the
// app opens each one at. A photo is never handed out as a storage URL, which
// anyone holding it could open: it is served by `/foto` (`convex/http.ts`) to a
// signed-in member who may see the record it belongs to. The address names the
// record and the photo's place in it ("firma", "factura-0"), never the file, so
// knowing it doesn't let anyone attach that file to a record of their own.

/** What a photo belongs to: a table, as the address names it. */
export const PHOTO_OWNERS = ["entrega", "visita", "contacto"] as const;
export type PhotoOwner = (typeof PHOTO_OWNERS)[number];

export const isPhotoOwner = (value: string | null): value is PhotoOwner =>
  (PHOTO_OWNERS as readonly (string | null)[]).includes(value);

/** A record's photos by their place in it, in the order they are shown. */
export type Photos = Record<string, Id<"_storage">>;

/** A delivery's facturas, including the single one of deliveries from before there could be several. */
export function deliveryInvoices(delivery: Doc<"deliveries">): NonNullable<Doc<"deliveries">["invoices"]> {
  return (
    delivery.invoices ??
    (delivery.invoicePhotoId ? [{ number: delivery.invoiceNumber, photoId: delivery.invoicePhotoId }] : [])
  );
}

/** A delivery's photos of the goods, including the single one of deliveries from before there could be several. */
export function deliveryGoods(delivery: Doc<"deliveries">): Id<"_storage">[] {
  return delivery.goodsPhotoIds ?? (delivery.goodsPhotoId ? [delivery.goodsPhotoId] : []);
}

export function deliveryPhotos(delivery: Doc<"deliveries">): Photos {
  const photos: Photos = {};
  deliveryGoods(delivery).forEach((id, i) => (photos[`mercancia-${i}`] = id));
  if (delivery.receiverPhotoId) photos.recibe = delivery.receiverPhotoId;
  deliveryInvoices(delivery).forEach((invoice, i) => (photos[`factura-${i}`] = invoice.photoId));
  if (delivery.signature) photos.firma = delivery.signature.photoId;
  return photos;
}

export function visitPhotos(visit: Doc<"visits">): Photos {
  const photos: Photos = {};
  if (visit.storefrontPhotoId) photos.fachada = visit.storefrontPhotoId;
  if (visit.cardPhotoId) photos.tarjeta = visit.cardPhotoId;
  if (visit.resultPhotoId) photos.resultado = visit.resultPhotoId;
  return photos;
}

export function contactPhotos(contact: Doc<"clientContacts">): Photos {
  return contact.cardPhotoId ? { tarjeta: contact.cardPhotoId } : {};
}

/**
 * Where the app opens a photo: `/foto` on this deployment's HTTP address,
 * which checks the caller's token before sending the file.
 */
export function photoUrl(owner: PhotoOwner, ownerId: string, slot: string): string {
  const params = new URLSearchParams({ en: owner, id: ownerId, foto: slot });
  return `${process.env.CONVEX_SITE_URL}/foto?${params.toString()}`;
}
