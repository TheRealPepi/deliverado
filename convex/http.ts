import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { auth } from "./auth";
import { isPhotoOwner } from "./lib/photos";

const http = httpRouter();

auth.addHttpRoutes(http);

// The app sends its sign-in token in the Authorization header, not in a cookie,
// so letting any origin ask is safe: a page elsewhere has no token to send.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET",
  "Access-Control-Allow-Headers": "Authorization",
  "Access-Control-Max-Age": "86400",
};

/**
 * One photo of a delivery, a visit or a contact, to a signed-in member who may
 * see that record: `/foto?en=entrega&id=<delivery>&foto=firma`. The addresses
 * come from `photoUrl` (`lib/photos.ts`); who may see what, from `photos.find`.
 * A photo that doesn't exist and one the caller may not see get the same 404.
 */
http.route({
  path: "/foto",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    if ((await ctx.auth.getUserIdentity()) === null) {
      return new Response("Inicia sesión para ver esta foto.", { status: 401, headers: CORS });
    }
    const params = new URL(request.url).searchParams;
    const owner = params.get("en");
    const ownerId = params.get("id");
    const slot = params.get("foto");
    const storageId =
      isPhotoOwner(owner) && ownerId && slot
        ? await ctx.runQuery(internal.photos.find, { owner, ownerId, slot })
        : null;
    const blob = storageId && (await ctx.storage.get(storageId));
    if (!blob) return new Response("Foto no disponible.", { status: 404, headers: CORS });
    return new Response(blob, {
      headers: {
        ...CORS,
        // The type the phone uploaded it with: only an image is sent as one.
        "Content-Type": blob.type.startsWith("image/") ? blob.type : "application/octet-stream",
        // Not even this browser's cache keeps it: that cache doesn't look at who
        // asked, and would hand it to the next person signed in here. The app
        // keeps the photos it opened in memory instead (`src/lib/photos.ts`).
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }),
});

http.route({
  path: "/foto",
  method: "OPTIONS",
  handler: httpAction(async () => new Response(null, { status: 204, headers: CORS })),
});

export default http;
