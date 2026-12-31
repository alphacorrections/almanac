"""Shared by the browser tests: builds the app against the stand-in, and opens it as a phone would."""
import os, shutil, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import standin
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API, APP = "http://127.0.0.1:54777", "http://127.0.0.1:4777/"
DAY, NIGHT = "2026-12-29T14:30:00-05:00", "2026-12-29T21:30:00-05:00"
# The Duo as measured: closed, closed in Safari, open upright (app and Safari), open sideways (app and Safari), Split View, closed sideways.
SIZES = {"fold": (466, 678), "fold-safari": (382, 580), "open": (669, 951), "open-safari": (669, 867), "side": (951, 669), "side-safari": (951, 585), "split": (469, 669), "fold-side": (594, 466), "turned": (678, 466), "turned-left": (678, 466), "iphone": (390, 844), "iphone-side": (844, 390), "iphone-side-r": (844, 390)}
# What iOS keeps clear for the clock, the camera and the home bar: top, right, bottom, left.
INSETS = {"fold": (0, 84, 34, 0), "open": (82, 0, 34, 0), "side": (82, 0, 21, 0), "split": (0, 0, 34, 0), "iphone": (59, 0, 34, 0), "iphone-side": (0, 59, 21, 59), "iphone-side-r": (0, 59, 21, 59)}
# Closed and sideways, iOS keeps the clock's strip off the page (594 wide) or lets the page run under it at one end or the other (678 wide).
STRIP = {"turned": "--safe-r", "turned-left": "--safe-l"}
PILL = {"fold-side": "", "turned": "top:8px;right:6px;width:72px;height:227px;border-radius:36px", "turned-left": "bottom:8px;left:6px;width:72px;height:227px;border-radius:36px", "fold": "top:8px;right:6px;width:72px;height:227px;border-radius:36px", "open": "top:12px;right:12px;width:114px;height:60px;border-radius:30px", "side": "top:10px;right:10px;width:52px;height:100px;border-radius:26px"}


def serve():
    out = tempfile.mkdtemp(prefix="almanac-app-")
    subprocess.run(["node", os.path.join(ROOT, "tools/build.mjs"), "--url", API, "--key", "test-key", "--tally", API, "--spotter", API + "/spotter", "--out", os.path.join(out, "index.html")], check=True, capture_output=True)
    for f in ("version.json", "manifest.webmanifest", "sw.js"):
        shutil.copy(os.path.join(ROOT, f), out)
    shutil.copytree(os.path.join(ROOT, "fonts"), os.path.join(out, "fonts"))
    store, stop = standin.start(54777, 4777, out)
    return store, lambda: (stop(), shutil.rmtree(out, ignore_errors=True))


def real_edges(ctx, page, size):
    """The margins iOS reports, and its habit of making a Home Screen app one clock strip shorter while the page is shorter than the screen."""
    t, r, b, l = INSETS[size]
    ctx.new_cdp_session(page).send("Emulation.setSafeAreaInsetsOverride", {"insets": {"top": t, "topMax": t, "right": r, "rightMax": r, "bottom": b, "bottomMax": b, "left": l, "leftMax": l}})
    if t:
        page.add_init_script("""{ const real = Object.getOwnPropertyDescriptor(window, 'innerHeight').get;
          Object.defineProperty(window, 'innerHeight', { configurable: true, get() { const h = real.call(window), E = document.documentElement; return E && E.getBoundingClientRect().height < h - 1 ? h - CUT : h; } }); }""".replace("CUT", str(t)))


def phone(browser, size="fold", at=DAY, app=True):
    """A fresh phone with its own storage. size is a name from SIZES. app=False is a Safari tab, not the Home Screen icon."""
    w, h = SIZES[size]
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, reduced_motion="reduce", timezone_id="America/New_York", locale="en-US")
    ctx.add_init_script("for (const k of ['width','height']) Object.defineProperty(screen, k, { get: () => ({ width: 466, height: 678 })[k] });" if not size.startswith("iphone") else "Object.defineProperty(screen, 'width', { get: () => 390 }); Object.defineProperty(screen, 'height', { get: () => 844 });")
    turn = {"iphone-side": 90, "iphone-side-r": -90}.get(size)
    if turn:
        ctx.add_init_script(f"Object.defineProperty(window, 'orientation', {{ get: () => {turn} }})")
    if app and "safari" not in size:
        ctx.add_init_script("Object.defineProperty(navigator, 'standalone', { get: () => true });")
    page = ctx.new_page()
    if app and size in INSETS:
        real_edges(ctx, page, size)
    page.clock.set_fixed_time(at)
    page.errors = []
    page.on("pageerror", lambda e: page.errors.append("page error: " + str(e)))
    page.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and page.errors.append("console: " + m.text))
    if size in STRIP:
        page.add_init_script(f"document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('{STRIP[size]}', '84px'))")
    page.goto(APP)
    page.wait_for_selector(".nav")
    page.evaluate("document.fonts.ready")
    return page


def pill(page, size):
    """Draws the clock pill where iOS puts it, so pictures show what the phone shows."""
    css = PILL.get(size, PILL.get(size.split("-")[0])) if "safari" not in size else None
    if css:
        page.evaluate("(css) => { const d = document.createElement('div'); d.id = 'pill'; d.style.cssText = 'position:fixed;z-index:99;background:#000;pointer-events:none;' + css; document.body.appendChild(d); }", css)


def shot(page, name, size="fold"):
    os.makedirs(os.path.join(ROOT, "tests/shots"), exist_ok=True)
    if not page.query_selector("#pill"):
        pill(page, size)
    path = os.path.join(ROOT, "tests/shots", name + ".png")
    page.screenshot(path=path)
    return path


def run(fn):
    store, stop = serve()
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            try:
                fn(b, store)
            finally:
                b.close()
    finally:
        stop()
