/* This page is a preview and is not installable.
   This worker exists only to remove itself and any cache an older version left
   on a phone, so no cached preview survives there. */
self.addEventListener("install", function () { self.skipWaiting(); });

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) { return Promise.all(keys.map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.registration.unregister(); })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function () { /* nothing is cached */ });
