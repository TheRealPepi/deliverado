// The app used to live at this address, and browsers that opened it keep its
// service worker, which answers with a stored copy of the app instead of this
// site. They look for a new version of it here, at the same path: this one
// deletes those copies, removes itself and opens the page again.
//
// It never touches IndexedDB: a delivery someone didn't upload stays there.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) await caches.delete(name);
      await self.registration.unregister();
      for (const page of await self.clients.matchAll({ type: "window" })) {
        await page.navigate(page.url).catch(() => {});
      }
    })(),
  );
});
