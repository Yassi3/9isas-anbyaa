"use strict";

// Service worker dyal 9isas l'Anbyaa (PWA).
// Kaycache ghir milfat site l3amma bach l9isas yt9raw bla connexion.
// Ma kaycachech law7at admin, wla jawabat Supabase/API.
var CACHE_VERSION = "qisas-v18-admin-tarjama-2026-12-19";
var STATIC_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./config.js",
  "./common.js",
  "./i18n.js",
  "./app.js",
  "./logo.svg",
  "./logo.png",
  "./mascot.webp",
  "./mascot.png",
  "./favicon.svg",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./images/story-01.webp",
  "./images/story-02.webp",
  "./images/story-03.webp",
  "./images/story-04.webp",
  "./images/story-05.webp",
  "./images/story-06.webp",
  "./images/story-07.webp",
  "./images/story-08.webp",
  "./images/story-09.webp",
  "./images/story-10.webp",
  "./sounds/key-click.mp3",
  "./sounds/vault-open.mp3",
  "./sounds/vault-error.mp3"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(function (cache) { return cache.addAll(STATIC_ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.map(function (name) {
        return name === CACHE_VERSION ? null : caches.delete(name);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isAdminPath(pathname) {
  return /(^|\/)admin(\.html|\.js)?$/.test(pathname);
}

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url = new URL(request.url);
  // Ghir nafs domaine: Supabase w ay API kharja ma katcachech.
  if (url.origin !== self.location.origin) return;
  if (isAdminPath(url.pathname)) return;

  // Saf7at: réseau lawel, w ila ma kaynach connexion rja3 l cache.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          var copy = response.clone();
          caches.open(CACHE_VERSION).then(function (cache) {
            cache.put("./index.html", copy);
          });
          return response;
        })
        .catch(function () {
          return caches.match("./index.html", { ignoreSearch: true });
        })
    );
    return;
  }

  // JS/CSS: réseau lawel bach tarjama w code jdid ywslo direct,
  // w cache ghir ila ma kaynach connexion.
  if (/\.(js|css)$/.test(url.pathname)) {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_VERSION).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      }).catch(function () {
        return caches.match(request, { ignoreSearch: true });
      })
    );
    return;
  }

  // Milfat tabta okhra (tsawer, sounds): cache lawel, w t7addet f lkhalfiya.
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_VERSION).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});
