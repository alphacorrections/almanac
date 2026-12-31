/* Almanac service worker. Two jobs:
   1. Opens the app with no signal, a bad signal, the site down, or a new version that doesn't work. Online, the page is fetched
      fresh, so updates arrive the usual way. The last version that opened is kept until a newer one has opened too.
   2. Shows reminders. A push arrives empty; this asks Almanac's server what to show for this device, then shows it.
   Nothing from the planner is kept here. */
var CACHE = 'almanac-5', WAIT = 4000, AGAIN = 600000;   // how long to wait for the site before opening the kept copy; how long until a version that didn't open is tried again
var SHELL = ['manifest.webmanifest', 'icon-192.png', 'fonts/shantell-sans.woff2', 'fonts/caveat-brush.woff2'];
var BASE = new URL(self.location.href).searchParams.get('u') || '';
var FN = /^https?:\/\//.test(BASE) ? BASE + '/functions/v1/push' : '';
/* The copies kept so far, from this version of the file or an older one. */
function kept(key) { return caches.match(key); }
function after(ms) { return new Promise(function (yes) { setTimeout(yes, ms); }); }
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil((async function () {
    var had = await kept('./'), c = await caches.open(CACHE); if (had) await c.put('./', had.clone());
    await Promise.all((had ? SHELL : ['./'].concat(SHELL)).map(function (u) { return c.add(u).catch(async function () { var old = await kept(u); if (old) await c.put(u, old); }); }));
  })().catch(function () {}));
});
self.addEventListener('activate', function (e) {
  /* Older copies only go once there's a page to open without them. */
  e.waitUntil((async function () { var c = await caches.open(CACHE); if (await c.match('./')) { var keys = await caches.keys(); await Promise.all(keys.filter(function (k) { return k !== CACHE && k.indexOf('almanac-') === 0; }).map(function (k) { return caches.delete(k); })); } await self.clients.claim(); })());
});
async function get(req) { var res = await fetch(req); if (!res.ok) throw new Error('site said ' + res.status); return res; }

/* The page itself. Copies kept: './' is the last version that opened. 'next' is a newer one that arrived too late to be used.
   'trying' is the newest one handed out, until it says it opened. If it's still there next time, it didn't work, so './' is used. */
function copy(html, at) { return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'x-at': String(at || 0) } }); }
/* Hands out a version that hasn't proved itself. It carries a mark, so when a page says it opened, it's certain which one it was. */
async function handOut(c, html) { var at = Date.now(); await c.put('trying', copy(html, at)); return copy(html.replace('<html', '<html data-try="' + at + '"')); }
async function page(e) {
  var c = await caches.open(CACHE), good = await c.match('./'), was = good ? await good.text() : '';
  var fresh = get(e.request).then(function (res) { return res.text(); });
  e.waitUntil(fresh.then(function (html) { return html === was ? c.delete('next') : c.put('next', copy(html)); }).catch(function () {}));
  if (!was) return handOut(c, await fresh);
  var html = await Promise.race([fresh, after(WAIT)]).catch(function () {});
  if (!html) { var next = await c.match('next'); html = next ? await next.text() : was; }
  if (html === was) return copy(was);
  var t = await c.match('trying');
  if (t && Date.now() - Number(t.headers.get('x-at')) < AGAIN && (await t.text()) === html) return copy(was);
  return handOut(c, html);
}
/* Anything else on the site: icons, fonts, the manifest. Fonts never change, so the kept copy is used first. */
async function file(e) {
  var c = await caches.open(CACHE), hit = await c.match(e.request), fresh = get(e.request).then(async function (res) { await c.put(e.request, res.clone()); return res; });
  e.waitUntil(fresh.catch(function () {}));
  if (!hit) return fresh; if (/\/fonts\//.test(e.request.url)) return hit;
  return Promise.race([fresh, after(WAIT).then(function () { return hit; })]).catch(function () { return hit; });
}
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || /version\.json$/.test(url.pathname)) return;
  e.respondWith(e.request.mode === 'navigate' ? page(e) : file(e));
});
/* The app says it opened, and which mark it carries. If that's the one being tried, it becomes the copy that's kept. */
self.addEventListener('message', function (e) {
  if (!e.data) return;
  if (e.data.retry) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.delete('trying'); })); return; }   // Update was tapped: hand it out again
  if (!e.data.opened) return;
  e.waitUntil((async function () {
    var c = await caches.open(CACHE), t = await c.match('trying'); if (!t) return;
    if (t.headers.get('x-at') !== String(e.data.opened)) return;
    await c.put('./', copy(await t.text())); await c.delete('trying'); await c.delete('next');
  })());
});
self.addEventListener('push', function (e) {
  e.waitUntil((async function () {
    var items = [];
    try {
      var sub = await self.registration.pushManager.getSubscription();
      if (sub && FN) {
        /* A phone stops sending pushes to an app that takes one and shows nothing, so this never waits long. */
        var stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, 7000);
        var r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'pull', endpoint: sub.endpoint }), signal: stop.signal });
        items = (await r.json()).items || []; clearTimeout(t);
      }
    } catch (err) { /* offline or slow: fall through to the plain note below */ }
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
