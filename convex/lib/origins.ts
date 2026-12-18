// The addresses the app and the public site are served from.

/** Where the app lives. */
export const APP_URL = "https://app.deliverado.com";

/** The public site: home, privacy and terms. The app lived here before too. */
export const PUBLIC_URL = "https://deliverado.com";

/**
 * The production Convex deployment: `netlify.toml` sends the app's sign-in to
 * it (`<this>.convex.site/api/auth`). A test checks the two stay the same.
 */
export const PROD_CONVEX_DEPLOYMENT = "hidden-perch-393";
