// The addresses the app and the public pages are served from. The app is moving
// from the old ones to its own (see "Cambio de dirección" in the README).

/** Where the app lives. */
export const APP_URL = "https://app.deliverado.com";

/** The public pages: home, privacy and terms. */
export const PUBLIC_URL = "https://deliverado.com";

/**
 * Where the app used to live, and phones may still have it installed from.
 * What a phone hasn't uploaded is tied to the address it was saved at, so the
 * app keeps working at these until everyone has moved.
 *
 * Only addresses that are still ours: sign-in codes are sent to them. The app
 * was also at bioclean-app.netlify.app, a name that anyone can take now.
 */
export const LEGACY_ORIGINS = [PUBLIC_URL];

/**
 * Where to go back to after signing in with Google: `redirectTo` if it is one
 * of our addresses, or a path of `siteUrl`. Throws on any other, so a link
 * can't send someone's sign-in code to another site.
 */
export function allowedRedirect(redirectTo: string, siteUrl: string): string {
  if (redirectTo.startsWith("/") || redirectTo.startsWith("?")) {
    return siteUrl.replace(/\/$/, "") + redirectTo;
  }
  const url = new URL(redirectTo); // Throws if it isn't an address at all.
  const origins = [new URL(siteUrl).origin, APP_URL, ...LEGACY_ORIGINS];
  if (!origins.includes(url.origin)) {
    throw new Error(`Dirección de regreso no permitida: ${redirectTo}`);
  }
  return url.href;
}
