"""Breaks what Almanac leans on, one thing at a time, and checks what the person sees: the site, the connection, a bad release,
and rows the server won't take. (The server functions have their own outages in tests/fn.)"""
import os, sys, threading, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, standin
MODE = {"m": "ok", "html": None, "api": "ok"}

def start(api_port, app_port, app_dir):
    """The usual stand-ins, with a switch for how the site behaves."""
    store = standin.Store(); Api = standin.make(store)
    class Sulky(Api):
        def go(self, how):
            if MODE["api"] == "hang": time.sleep(70); return
            if MODE["api"] == "gateway" and "/auth/" in self.path: self.send_response(403); self.end_headers(); self.wfile.write(b"<html>Blocked by the hotel wifi</html>"); return
            how()
        def do_GET(self): self.go(super().do_GET)
        def do_POST(self): self.go(super().do_POST)
    class Site(SimpleHTTPRequestHandler):
        def __init__(self, *a, **k): super().__init__(*a, directory=app_dir, **k)
        def log_message(self, *a): pass
        def do_GET(self):
            page = self.path.split("?")[0] in ("/", "/index.html")
            if MODE["m"] in ("503", "404"): self.send_response(int(MODE["m"])); self.end_headers(); self.wfile.write(b"<h1>Not here</h1>"); return
            if MODE["m"] == "slow": time.sleep(7)
            if page and MODE["html"]: b = MODE["html"].encode(); self.send_response(200); self.send_header("Content-Type", "text/html"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b); return
            super().do_GET()
    class Quiet(ThreadingHTTPServer):
        def handle_error(self, *a): pass
    both = Quiet(("127.0.0.1", api_port), Sulky), Quiet(("127.0.0.1", app_port), Site)
    for x in both: threading.Thread(target=x.serve_forever, daemon=True).start()
    store.dir = app_dir; return store, lambda: [x.shutdown() for x in both]
standin.start = start
import e2e
from e2e import close, ok, quick
from e2e2 import start as phone_in

def opens(p, secs=9):
    """Opens the app again. How long until it's usable, or None."""
    t = time.time()
    try: p.reload(wait_until="commit", timeout=secs * 1000)
    except Exception: pass
    while time.time() - t < secs:
        try:
            if p.query_selector(".nav"): return round(time.time() - t, 1)
        except Exception: pass
        time.sleep(.1)
def mark(p): return p.evaluate("document.documentElement.dataset.build || ''")
def put_row(p, id, kind, data):
    p.evaluate("""([id, kind, data]) => new Promise((yes) => { const r = indexedDB.open('almanac', 2); r.onsuccess = () => { const t = r.result.transaction('items', 'readwrite'); t.objectStore('items').put({ id, kind, data, deleted: false, at: Date.now(), dirty: true }); t.oncomplete = yes; }; })""", [id, kind, data])

def main(b, store):
    p = phone_in(b, "fold", email="steady@example.com"); p.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.controller"); p.reload(); p.wait_for_selector(".nav"); time.sleep(1)
    good = open(store.dir + "/index.html").read(); build = lambda n, bad="": good.replace("<html", f'<html data-build="{n}"', 1)[::-1].replace("<script>\n"[::-1], f"<script>\n{bad}\n"[::-1], 1)[::-1]   # the last script is the app
    p.context.set_offline(True); t = opens(p); ok(t is not None and t < 3, f"no signal: opens ({t} s)"); p.context.set_offline(False)
    for m in ("503", "404"): MODE["m"] = m; t = opens(p); ok(t is not None and t < 3, f"the site answers {m}: opens ({t} s)")
    MODE["m"] = "slow"; t = opens(p); ok(t is not None and t < 6, f"barely any signal: opens ({t} s)"); time.sleep(4)
    MODE["html"] = build("two"); t = opens(p); ok(t is not None and mark(p) == "", "slow, and there's a new version: this time it's the old one"); time.sleep(5)
    t = opens(p); ok(t is not None and mark(p) == "two", "and the next time it's the new one, still slow"); time.sleep(5); MODE["m"] = "ok"
    MODE["html"] = build("bad", "throw new Error('a bad release');"); t = opens(p); ok(t is not None and mark(p) == "two", f"a release that doesn't start: the last good one opens by itself ({t} s)")
    t = opens(p); ok(t is not None and t < 2 and mark(p) == "two", f"and from then on straight away ({t} s)")
    MODE["m"] = "503"; ok(opens(p) is not None and mark(p) == "two", "even with the site down as well"); MODE["m"] = "ok"
    MODE["html"] = build("stuck", "document.addEventListener('x', () => {}); window.addEventListener('DOMContentLoaded', () => {}); throw 'odd';"); ok(opens(p) is not None and mark(p) == "two", "a different bad one is handled the same way")
    MODE["html"] = build("three"); t = opens(p); time.sleep(.6); ok(t is not None and mark(p) == "three", "a fixed release is used at once"); MODE["m"] = "503"; opens(p); ok(mark(p) == "three", "and is the one that's kept"); MODE["m"] = "ok"; MODE["html"] = None; opens(p); time.sleep(.6)
    # a phone that's never had the app, on a release that doesn't start
    q = b.new_context(service_workers="block").new_page(); MODE["html"] = build("bad", "throw new Error('a bad release');"); q.goto(kit.APP if hasattr(kit, "APP") else "http://127.0.0.1:4777/"); q.wait_for_selector("#again", timeout=5000); ok("still on this phone" in q.inner_text("#app"), "with nothing to fall back on, it says so in plain words"); MODE["html"] = None; q.click("#again"); q.wait_for_selector(".welcome, .nav, main, #app button:not(#again)"); ok(q.query_selector("#again") is None, "and Try again works"); q.context.close()

    # one row the server won't take, and everything around it
    uid = [u for u, m in store.users.items() if m == "steady@example.com"][0]; there = lambda: {r["data"].get("title") for r in store.rows[uid].values() if r["kind"] == "task"}
    put_row(p, "big.1", "page", {"l": "x", "i": "x", "c": "x" * 520000}); opens(p)
    for i in range(3): quick(p, "task", f"Milk {i}")
    time.sleep(5); ok({"Milk 0", "Milk 1", "Milk 2"} <= there(), "one page is too big: everything else still reaches the server"); ok("big.1" not in store.rows[uid], "and the page doesn't")
    ok("too big to copy" in p.inner_text("#app") and "safe on this phone" in p.inner_text("#app"), "the person is told which thing, and that it's safe")
    p.click(".top [data-act=settings]"); p.wait_for_selector(".sheet"); ok("too big to sync" in p.inner_text(".sheet") and "Can’t reach" not in p.inner_text(".sheet"), "Settings doesn't blame the connection"); close(p)
    put_row(p, "big.1", "page", {"l": "x", "i": "x", "c": "x" * 300000}); opens(p); time.sleep(3); ok("big.1" in store.rows[uid] and "too big to copy" not in p.inner_text("#app"), "made smaller, it goes, and the note goes too")
    quick(p, "task", "Party"); time.sleep(1.5); p.evaluate("() => { const r = indexedDB.open('almanac', 2); r.onsuccess = () => { r.result.transaction('items', 'readwrite').objectStore('items').put({ id: 'odd.1', kind: 'task', data: { title: 'Cake ' + String.fromCharCode(0xd83c) + String.fromCharCode(0) + '!', date: '2030-01-01', cat: 'todo', repeat: '' }, deleted: false, at: Date.now(), dirty: true }); }; }"); time.sleep(.5); opens(p); time.sleep(3); ok("Cake !" in there(), "half an emoji is left out, and the rest is saved")

    # the server doesn't answer, and a network that answers for it
    MODE["api"] = "hang"; quick(p, "task", "While it hangs"); time.sleep(1); ok(p.query_selector(".nav") is not None and "While it hangs" in p.inner_text("#app"), "the server hangs: the app carries on")
    MODE["api"] = "gateway"; p.evaluate("() => { const s = JSON.parse(localStorage.getItem('almanac.cloud')); s.exp = Date.now(); localStorage.setItem('almanac.cloud', JSON.stringify(s)); }"); opens(p); time.sleep(3)
    ok(p.evaluate("!!JSON.parse(localStorage.getItem('almanac.cloud')).rt") and "signed out" not in p.inner_text("#app"), "a network that blocks sign-in doesn't sign anyone out"); MODE["api"] = "ok"
    opens(p); time.sleep(4); ok("While it hangs" in there(), "and everything arrives once it's back")
    print(f"\npassed {e2e.passed}, failed {len(e2e.failed)}")
    if e2e.failed: print("FAILED:\n  " + "\n  ".join(e2e.failed)); sys.exit(1)

if __name__ == "__main__": kit.run(main)
