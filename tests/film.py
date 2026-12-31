"""Films the journal's page turns in Safari's engine and counts the frames, to see whether they're smooth.
Needs WebKitGTK, a virtual screen and ffmpeg: apt-get install webkit2gtk-driver xvfb ffmpeg; pip install selenium
Run: python3 tests/film.py [width height]   The films go to tests/shots/."""
import json, os, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from e2e import uid_of
from e2e2 import PASS, photo_file
from e2e3 import row
from selenium import webdriver
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service

YOU, SHOTS = "film@example.com", os.path.join(kit.ROOT, "tests/shots")
W, H = [int(a) for a in sys.argv[1:3]] or (951, 669)


def main():
    store, stop = kit.serve()
    old = json.loads(subprocess.run(["node", os.path.join(kit.ROOT, "tests/oldbook.mjs"), PASS, photo_file(800, 600)], check=True, capture_output=True, text=True).stdout)
    store.rows[uid_of(YOU)] = {r["id"]: row(store, r["kind"], r["id"], r["data"]) for r in old}
    screen = subprocess.Popen(["Xvfb", ":77", "-screen", "0", "1000x1060x24"], stderr=subprocess.DEVNULL)
    time.sleep(1)
    os.environ.update(DISPLAY=":77", LIBGL_ALWAYS_SOFTWARE="1", NO_AT_BRIDGE="1", WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS="1")
    opts = Options()
    opts.binary_location = "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser"
    opts.add_argument("--automation")
    d = webdriver.WebKitGTK(options=opts, service=Service("/usr/bin/WebKitWebDriver"))
    js = d.execute_script

    def click(s, tries=300):
        while not js("return !!document.querySelector(arguments[0])", s):
            tries -= 1
            assert tries, "never saw " + s
            time.sleep(.05)
        js("document.querySelector(arguments[0]).click()", s)

    def fill(s, v):
        js("const e = document.querySelector(arguments[0]); e.focus(); e.value = arguments[1]; e.dispatchEvent(new Event('input', { bubbles: true }))", s, v)

    def film(name, act, secs=3):
        js("window.log = []")
        f = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "x11grab", "-framerate", "60", "-video_size", f"{W}x{H + 38}", "-i", ":77.0", "-t", str(secs), "-c:v", "libx264", "-preset", "ultrafast", os.path.join(SHOTS, f"film-{name}.mp4")])
        time.sleep(.8)
        click(act)
        f.wait()
        log = js("return log")
        wait, gaps = sum(g for g, up, on in log if up and not on), [g for g, up, on in log if on][1:]
        print(f"{name:8s} starts after {wait:3d} ms, then {len(gaps):2d} frames, usually {sorted(gaps)[len(gaps) // 2]} ms apart, slowest {max(gaps)}")

    try:
        os.makedirs(SHOTS, exist_ok=True)
        d.get(kit.APP)
        d.set_window_rect(0, 0, W, H)
        time.sleep(.5)
        iw, ih = js("return [innerWidth, innerHeight]")
        d.set_window_rect(0, 0, W + W - iw, H + H - ih)
        js("for (const k of ['width', 'height']) Object.defineProperty(screen, k, { get: () => ({ width: 466, height: 678 })[k] }); Object.defineProperty(navigator, 'standalone', { get: () => true }); dispatchEvent(new Event('resize'))")
        time.sleep(1.5)
        click(".top [data-act=settings]")
        fill("#f-email", YOU)
        click(".sheet form[data-form=email] .btn")
        time.sleep(1)
        fill("#f-code", "123456")
        click(".sheet form[data-form=code] .btn")
        time.sleep(3)
        click(".sheet [data-act=close]")
        click("[data-act=tab][data-tab=journal]")
        time.sleep(.5)
        fill("#pw", PASS)
        js("window.log = []; let last = performance.now(); const f = () => { const n = performance.now(); log.push([Math.round(n - last), !!document.querySelector('.turning'), !!document.querySelector('.turning[data-moving]')]); last = n; requestAnimationFrame(f); }; requestAnimationFrame(f)")
        film("cover", "form[data-form=unlock] .btn", 4)
        film("forward", '.index [data-id="old-2"]')
        film("back", "[data-act=jr-index]")
        film("shut", "[data-act=jr-shut]")
    finally:
        d.quit()
        screen.terminate()
        stop()


if __name__ == "__main__":
    main()
