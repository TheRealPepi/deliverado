import { useAuthToken } from "@convex-dev/auth/react";
import { useEffect, useState } from "react";

// The photos of deliveries, visits and contacts are only sent to a signed-in
// member who may see them (`/foto`, convex/http.ts): an <img> can't send the
// sign-in token, so the app fetches each photo with it and shows the file from
// memory. Photos opened in this tab stay in memory until sign-out, so a photo
// shown in a list and then over the whole screen is fetched once.

/** Whether an address is one of the protected photos (and not, say, a company logo). */
export const isProtectedPhoto = (url: string) => url.includes("/foto?");

/** A photo's file, fetched with the sign-in token when it is a protected one. */
export async function fetchPhoto(url: string, token: string | null): Promise<Blob> {
  if (isProtectedPhoto(url) && !token) throw new Error("Sin sesión");
  const response = await fetch(
    url,
    isProtectedPhoto(url) ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.blob();
}

/** The most photos kept in memory; the oldest goes first. */
const MAX_KEPT = 150;

/** Object URLs of the photos fetched in this tab, by address. */
const kept = new Map<string, Promise<string>>();

function objectUrlOf(url: string, token: string | null): Promise<string> {
  const known = kept.get(url);
  if (known) return known;
  const next = fetchPhoto(url, token).then((blob) => URL.createObjectURL(blob));
  // A failure is not kept: the next try (a new token, the signal back) fetches it again.
  next.catch(() => kept.delete(url));
  kept.set(url, next);
  if (kept.size > MAX_KEPT) {
    const [oldest, objectUrl] = kept.entries().next().value!;
    kept.delete(oldest);
    objectUrl.then(URL.revokeObjectURL, () => {});
  }
  return next;
}

/** On sign-out: the next person on this browser fetches what they may see, again. */
export function clearPhotos(): void {
  for (const objectUrl of kept.values()) objectUrl.then(URL.revokeObjectURL, () => {});
  kept.clear();
}

/**
 * What to put in an <img> for a photo's address: null while it loads or with
 * no address, and `failed` when it couldn't be fetched (no file, no access).
 */
export function usePhoto(url: string | null | undefined): { src: string | null; failed: boolean } {
  const token = useAuthToken();
  const [state, setState] = useState<{ url: string; src: string | null; failed: boolean } | null>(null);
  useEffect(() => {
    if (!url) return;
    if (!isProtectedPhoto(url)) {
      setState({ url, src: url, failed: false });
      return;
    }
    // Signed in, but the token isn't there yet.
    if (!token) return;
    let current = true;
    objectUrlOf(url, token).then(
      (src) => current && setState({ url, src, failed: false }),
      () => current && setState({ url, src: null, failed: true }),
    );
    return () => {
      current = false;
    };
  }, [url, token]);
  return state && state.url === url ? state : { src: null, failed: false };
}
