/* English Hub: offline support (same approach as the Science Hub).
   The first visit saves every page and data file on the device. Afterwards the hub works without internet.
   When online, pages are fetched from the website first (3 second limit), so updates arrive automatically.
   The hub never requests anything from another website. */

var CACHE = "cis-english-2026-11-27a";   // change on each publish: tools/update-sw.mjs does this

// Every file of the site. Regenerate with: node tools/update-sw.mjs
var FILES = [
  /* FILES:START */
  "./",
  "config.js",
  "data/activities.json",
  "data/irregular-verbs/feedback.json",
  "data/irregular-verbs/gap-items.json",
  "data/irregular-verbs/passages.json",
  "data/irregular-verbs/verbs.json",
  "data/objectives.json",
  "engine/common.js",
  "engine/engine.css",
  "engine/leitner.js",
  "engine/marking.js",
  "engine/types.js",
  "hub/fonts/fredoka-latin-ext-wght.woff2",
  "hub/fonts/fredoka-latin-wght.woff2",
  "hub/hub.css",
  "hub/logo-horizontal-white.png",
  "hub/mascot-white.svg",
  "hub/mascot.svg",
  "index.html",
  "irregular-verbs/index.html",
  "irregular-verbs/reference.html",
  /* FILES:END */
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES).then(function () { return c.put("__ready", new Response("ok")); });
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("cis-english-") === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(new Promise(function (resolve) {
    var settled = false;
    var fromCache = function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || caches.match("./index.html"); });
    };
    var timer = setTimeout(function () { fromCache().then(function (r) { if (r && !settled) { settled = true; resolve(r); } }); }, 3000);
    fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      clearTimeout(timer);
      if (!settled) { settled = true; resolve(res); }
    }).catch(function () {
      clearTimeout(timer);
      fromCache().then(function (r) { if (!settled) { settled = true; resolve(r || Response.error()); } });
    });
  }));
});
