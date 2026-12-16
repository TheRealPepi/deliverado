// A tab still running an older build asks for files that a newer deploy has
// replaced: the new service worker has deleted them from its cache, and Netlify
// answers the missing /assets/… with index.html. Opening a page that is loaded
// on demand (the route builder, a client's map) then fails with "Failed to
// fetch dynamically imported module". Reloading picks up the current build.

const KEY = "deliverado:stale-build-reload";

/** Reloads at most once in this long, so a file that is truly missing can't loop. */
export const RELOAD_COOLDOWN_MS = 10_000;

/** Whether to reload, given when the last reload for this reason was (if any). */
export function shouldReload(now: number, lastReload: number | null): boolean {
  return lastReload === null || now - lastReload > RELOAD_COOLDOWN_MS;
}

/** Reloads the page when a file of an older build can't be loaded. */
export function reloadOnStaleBuild(): void {
  window.addEventListener("vite:preloadError", (event) => {
    let last: number | null = null;
    try {
      const stored = sessionStorage.getItem(KEY);
      last = stored ? Number(stored) : null;
      if (!shouldReload(Date.now(), last)) return; // let the error through
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      // No storage (private mode): without the guard, don't risk a loop.
      return;
    }
    event.preventDefault();
    window.location.reload();
  });
}
