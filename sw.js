/* Almanac service worker: lets the app open with no signal. Online, the page is always fetched fresh,
   so updates arrive the usual way. Nothing from the database goes through here. */
var CACHE = 'almanac-2';
var SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'fonts/shantell-sans.woff2', 'fonts/caveat-brush.woff2'];
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).catch(function () {})); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || /version\.json$/.test(url.pathname)) return;
  var key = req.mode === 'navigate' ? './' : req;
  var fresh = function () { return fetch(req).then(function (res) { if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(key, copy); }); } return res; }); };
  /* fonts never change, so the saved copy is used first */
  if (/\/fonts\//.test(url.pathname)) { e.respondWith(caches.match(req).then(function (hit) { return hit || fresh(); })); return; }
  e.respondWith(fresh().catch(function () { return caches.match(key); }));
});
