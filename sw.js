/* Almanac service worker. Two jobs:
   1. Lets the app open with no signal. Online, the page is always fetched fresh, so updates arrive the usual way.
   2. Shows reminders. A push arrives empty; this asks Almanac's server what to show for this device, then shows it.
   Nothing from the planner is kept here. */
var CACHE = 'almanac-3';
var SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'fonts/shantell-sans.woff2', 'fonts/caveat-brush.woff2'];
var BASE = new URL(self.location.href).searchParams.get('u') || '';
var FN = /^https?:\/\//.test(BASE) ? BASE + '/functions/v1/push' : '';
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
self.addEventListener('push', function (e) {
  e.waitUntil((async function () {
    var items = [];
    try {
      var sub = await self.registration.pushManager.getSubscription();
      if (sub && FN) {
        var r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'pull', endpoint: sub.endpoint }) });
        items = (await r.json()).items || [];
      }
    } catch (err) { /* offline: fall through to the plain note below */ }
    /* phones require every push to show something */
    if (!items.length) items = [{ title: 'Almanac', body: 'Something is coming up. Open Almanac to see it.', tag: 'almanac', url: 'today' }];
    for (var i = 0; i < items.length; i++) {
      var n = items[i];
      await self.registration.showNotification(n.title, { body: n.body || '', tag: n.tag || undefined, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: n.url || '' } });
    }
  })());
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var go = String((e.notification.data && e.notification.data.url) || '').replace(/[^a-z0-9/-]/g, '');
  e.waitUntil((async function () {
    var all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (var i = 0; i < all.length; i++) { if ('focus' in all[i]) { await all[i].focus(); if (go) all[i].postMessage({ go: go }); return; } }
    if (self.clients.openWindow) await self.clients.openWindow(self.registration.scope + (go ? '#' + go : ''));
  })());
});
