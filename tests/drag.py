"""Times dragging, drawing and rubbing out on a very full journal page in Safari's engine, to see whether they're smooth.
Needs what film.py needs. The numbers are for a computer drawing without a graphics chip, so compare them with each other, not with a phone.
Run: python3 tests/drag.py     Before this was rebuilt: dragging 41 to 60 ms a frame, drawing 70."""
import json, os, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from e2e import uid_of
from e2e2 import PASS, full_book
from selenium import webdriver
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service

YOU, W, H = "drag@example.com", 951, 669
DRIVE = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "drag.js")).read()


def main():
    store, stop = kit.serve()
    full_book(store, YOU)
    screen = subprocess.Popen(["Xvfb", ":78", "-screen", "0", "1000x1060x24"], stderr=subprocess.DEVNULL)
    time.sleep(1)
    os.environ.update(DISPLAY=":78", LIBGL_ALWAYS_SOFTWARE="1", NO_AT_BRIDGE="1", WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS="1")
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

    def drive(name, sel, **how):
        r = d.execute_async_script("const cb = arguments[arguments.length - 1]; drive(arguments[0], arguments[1]).then(cb, (e) => cb({ error: String(e) }))", sel, how)
        print(f"{name:18s} {r['mid']:5.0f} ms a frame, slowest {r['slowest']:4.0f}; after letting go, slowest {r['after']:4.0f}" if "mid" in r else f"{name} {json.dumps(r)}", flush=True)

    try:
        d.set_script_timeout(120)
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
        click("form[data-form=unlock] .btn")
        click('.index [data-id="full-1"]')
        time.sleep(4)
        js(DRIVE)
        for name, el in (("a sticker", "free"), ("a photo", "php1"), ("a text box", "box1")):
            drive(name, f'[data-el="{el}"]')
        drive("its size", '[data-grip="size"]')
        drive("its turn", '[data-grip="spin"]')
        click("[data-act=el-drop]")
        click("[data-act=scrap-tool][data-v=draw]")
        for brush in ("pen", "crayon", "stars"):
            click(f"[data-act=ink-brush][data-v={brush}]")
            time.sleep(.6)
            drive("draw, " + brush, "#spage", n=150, a=150)
        click("[data-act=scrap-tool][data-v=erase]")
        time.sleep(.6)
        drive("rub out", "#spage", a=200)
    finally:
        d.quit()
        screen.terminate()
        stop()


if __name__ == "__main__":
    main()
