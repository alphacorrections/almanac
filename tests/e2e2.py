"""The newer parts, driven in a browser against the stand-in server: pAIge, reminders, scrapbook pages.
   python3 tests/e2e2.py            everything
   python3 tests/e2e2.py shots      also saves pictures to tests/shots/"""
import base64
from collections import Counter
import json, math, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e
from e2e import audit, close, index, ok, quick, todays, save, see, sign_in, snap, synced, tab, text, toast, uid_of
from kit import DAY, NIGHT, ROOT, phone, run

ME = "nanda@example.com"
FAKE_PUSH = """(() => { let sub = null;
  PushManager.prototype.subscribe = async function () { sub = sub || { endpoint: 'https://push.example/dev-' + Math.random().toString(36).slice(2), unsubscribe: async () => { sub = null; return true; } }; return sub; };
  PushManager.prototype.getSubscription = async function () { return sub; };
  Object.defineProperty(Notification, 'permission', { get: () => 'granted' }); })();   // the test browser says "denied" even after allowing"""


def start(b, size="fold", email=ME, push=False, at=DAY):
    p = phone(b, size, at)
    if push:
        p.context.grant_permissions(["notifications"])
        p.context.add_init_script(FAKE_PUSH)
        p.reload()
        p.wait_for_selector(".nav")
    sign_in(p, email)
    ok(synced(p), f"signed in as {email}")
    close(p)
    return p


def ask(p, words):
    p.fill("#q-paige", words)
    p.press("#q-paige", "Enter")


def paige(b, store):
    p = phone(b)
    p.click(".top [data-act=paige]")
    ok(see(p, ".sheet", "Sign in and we can chat") and not p.query_selector("#q-paige"), "signed out, pAIge says to sign in and shows no chat box")
    close(p)
    p.context.close()

    p = start(b)
    quick(p, "task", "Laundry at 4pm")
    quick(p, "task", "Call mom")
    p.click('.todo:has-text("Call mom") .tick')
    tab(p, "pages")
    p.click("[data-act=gallery]")
    p.wait_for_selector(".sheet .gal")
    for lid in ("leaf.sleep", "leaf.mood", "leaf.movies"):
        p.click(f'li[data-key="g{lid}"] [data-act=leaf-add]')
    close(p)
    tab(p, "today")
    p.click(".top [data-act=paige]")
    ok(see(p, ".sheet .bubble", "1 left today") and p.query_selector_all(".tips .chip").__len__() == 4, "pAIge opens with where the day stands and four things to ask", text(p, ".sheet"))
    audit(p, "pAIge, nothing asked yet")
    snap(p, "70-paige-hello")

    store.replies.append("You have **Laundry** at 4:00 PM.\n\n- First, start the wash\n- Then fold\n\nWant it later?")
    p.click('.tips .chip:has-text("Plan my day")')
    ok(see(p, ".said .talk", "start the wash"), "a tapped suggestion is asked and answered")
    sent = store.asked[-1]
    ok(sent["messages"] == [{"role": "user", "content": "Plan my day"}] and sent["tz"] == "America/New_York", "the question goes with the time zone", str(sent["messages"]))
    c = sent["context"]
    ok(c["today"] == "2026-12-29" and c["now"] == "2:30 PM" and [t["title"] for t in c["todos"]] == ["Laundry", "Call mom"] and c["todos"][0]["time"] == "16:00" and c["todos"][1].get("done") is True, "with today's plan as it stands", json.dumps(c["todos"]))
    ok({t["id"] for t in c["trackers"]} == {"leaf.sleep", "leaf.mood"} and c["lists"][0]["id"] == "leaf.movies", "and the trackers and lists")
    ok(p.query_selector(".said .talk b").inner_text() == "Laundry" and len(p.query_selector_all(".said .talk li")) == 2, "her answer shows bold and a list")
    ok(see(p, ".askbar", "38 left today"), "and how many are left today", text(p, ".askbar"))

    # she proposes changes: nothing happens until a tap
    tid = next(t["id"] for t in c["todos"] if t["title"] == "Laundry")
    acts = [{"do": "move", "id": tid, "from": "2026-12-29", "date": "2026-12-29", "time": "17:30"}, {"do": "task", "title": "Fold laundry", "date": "2026-12-29", "time": "18:30", "dur": 15, "cat": "chore"},
            {"do": "log", "tracker": "leaf.sleep", "day": "2026-12-29", "value": 7.5}, {"do": "entry", "list": "leaf.movies", "title": "Arrival"}, {"do": "idea", "title": "<img src=x onerror=alert(1)>"},
            {"do": "move", "id": "not-a-real-id", "date": "2026-12-30"}, {"do": "wipe", "everything": True}]
    store.replies.append("Here’s a plan.\n" + "".join(f"```almanac\n{json.dumps(a)}\n```\n" for a in acts))
    ask(p, "Move laundry to 5:30, add folding, I slept 7.5 hours, and add Arrival to my movies")
    ok(see(p, ".offers", "Do all 5"), "she proposes changes, and the two that don't check out are left off", text(p, ".offers"))
    ok(p.input_value("#q-paige") == "", "the box empties once a message is sent")
    offers = [o.inner_text() for o in p.query_selector_all(".offer span")]
    ok(offers == ["Move “Laundry” to today at 5:30 PM", "Add “Fold laundry” for today at 6:30 PM", "Color in Sleep for today: 7.5 hours", "Add “Arrival” to Movies", "Save “<img src=x onerror=alert(1)>” to On my mind"], "each one reads as a plain sentence", str(offers))
    ok(not p.query_selector(".offers img") and "```" not in text(p, ".chat"), "nothing she writes runs as code, and the raw blocks aren't shown")
    ok(store.asked[-1]["messages"][-2]["role"] == "assistant" and len(store.asked[-1]["messages"]) == 3, "the conversation so far goes with each question")
    ok(p.evaluate("document.querySelectorAll('.page .todo').length") == 2, "nothing has changed yet")
    audit(p, "pAIge with proposals")
    snap(p, "71-paige-offers")
    p.click('.offer:has-text("Fold laundry") .btn')
    ok(toast(p, "Done") and see(p, ".offer.did", "Fold laundry"), "one tap makes one change")
    p.click("#toast [data-act=undo]")
    ok(see(p, ".offers", "Do all 5") and p.evaluate("document.querySelectorAll('.page .todo').length") == 2, "and Undo takes it back")
    p.click(".offers [data-act=pg-all]")
    ok(toast(p, "5 changes made") and len(p.query_selector_all(".offer.did")) == 5, "Do all makes all five")
    close(p)
    rows = [r for r in p.eval_on_selector_all(".todos .blk", "(a) => a.map((e) => e.innerText)") if "PM" in r]
    ok("5:30 PM" in rows[0] and "Laundry" in rows[0] and "Fold laundry" in rows[1] and "6:30 PM" in rows[1], "the plan now shows the move and the new to-do", str(rows))
    ok(see(p, ".mk[data-id='leaf.sleep']", "Sleep") and "7.5" in (p.get_attribute(".mk[data-id='leaf.sleep']", "aria-label") or ""), "sleep is colored in", p.get_attribute(".mk[data-id='leaf.sleep']", "aria-label"))
    ok(see(p, ".page", "<img src=x onerror=alert(1)>"), "the idea is saved as plain words")

    # errors: nothing is lost
    p.click(".top [data-act=paige]")
    ok(len(p.query_selector_all(".offer.did")) == 5, "the chat is still there when she's opened again")
    store.replies.append({"ok": False, "error": "That’s 40 messages today, which is my limit. I’ll be back tomorrow.", "left": 0})
    ask(p, "One more?")
    ok(see(p, ".chat .err", "my limit") and p.input_value("#q-paige") == "One more?" and "0 left today" in text(p, ".askbar"), "at the limit she says so, and what was typed is kept", text(p, ".askbar"))
    store.down = True
    ask(p, "One more?")
    ok(see(p, ".chat .err", "having trouble") and p.input_value("#q-paige") == "One more?", "when the server is down she says so, and what was typed is kept", text(p, ".chat .err"))
    store.down = False
    store.replies.append({"ok": False, "setup": True, "error": "pAIge isn’t set up yet. She needs an API key on the server."})
    ask(p, "One more?")
    ok(see(p, ".chat .err", "isn’t set up yet"), "before the key is added, she says she isn't set up")
    p.reload()
    p.wait_for_selector(".nav")
    p.click(".top [data-act=paige]")
    ok(len(p.query_selector_all(".said.me")) == 2, "the chat survives closing the app")
    p.click("[data-act=pg-new]")
    ok(len(p.query_selector_all(".tips .chip")) == 4, "Start over clears it")
    close(p)
    ok(not any("journal" in json.dumps(a["context"]).lower() or "page" in a["context"] for a in store.asked), "nothing about the journal was ever sent")
    p.context.close()

    for size in ("open", "side"):
        q = start(b, size)
        q.click(".top [data-act=paige]")
        store.replies.append("Here you go.\n```almanac\n" + json.dumps({"do": "idea", "title": "Paint the hallway"}) + "\n```")
        ask(q, "Idea: paint the hallway")
        see(q, ".offer", "Paint the hallway")
        audit(q, f"pAIge, {size}")
        snap(q, f"72-paige-{size}", size)
        q.context.close()


def reminders(b, store):
    p = phone(b)
    p.click(".top [data-act=settings]")
    ok(see(p, ".sheet", "Sign in first, then you can turn on reminders"), "signed out, reminders ask for a sign-in first")
    close(p)
    p.context.close()

    p = start(b, email="rem@example.com", push=True)
    me = uid_of("rem@example.com")
    quick(p, "task", "Laundry at 4pm")
    quick(p, "task", "Rent bill tomorrow")
    p.click(".top [data-act=settings]")
    ok(see(p, ".sheet", "A nudge before timed to-dos") and not p.query_selector("#r-lead"), "reminders start off, with no settings showing")
    n = len(store.pushes)
    p.click("[data-act=remind-on]")
    ok(toast(p, "Reminders are on") and see(p, ".sheet", "On for this phone"), "one tap turns them on", text(p, ".sheet .err"))
    calls = [c[1]["action"] for c in store.pushes[n:]]
    ok(calls == ["key", "sub", "plan", "test"], "the phone signs up, sends its plan, and asks for a test", str(calls))
    ok(next(iter(store.subs[me])).startswith("https://push.example/dev-"), "the server has this phone's address")
    worker = p.evaluate("navigator.serviceWorker.getRegistration().then((r) => (r.active || r.waiting || r.installing).scriptURL)")
    ok(worker.endswith("sw.js?u=http%3A%2F%2F127.0.0.1%3A54777"), "the service worker knows where the server is", worker)
    plan = {x["id"].split(".")[0] + ":" + x["title"]: x for x in store.plans[me]}
    lau = plan.get("t:Laundry")
    ok(lau and lau["body"] == "In 10 minutes, at 4:00 PM" and lau["at"] == "2026-12-29T20:50:00.000Z" and lau["url"] == "today", "Laundry at 4:00 gets a reminder at 3:50, in real time", json.dumps(store.plans[me])[:400])
    ok("pm:Color in today" not in plan and "bill:Rent bill is due tomorrow" in plan and plan["bill:Rent bill is due tomorrow"]["at"] == "2026-12-29T23:00:00.000Z", "the bill is flagged the evening before, and no tracker nudge without trackers", str(list(plan)))
    ok(p.query_selector("#r-lead") is not None and p.input_value("#r-lead") == "10" and p.input_value("#r-morning") == "480", "the settings appear: 10 minutes before, mornings at 8:00")
    audit(p, "settings with reminders on")
    snap(p, "75-reminders-on")
    p.select_option("#r-lead", "30")
    p.wait_for_function("(n) => true", arg=0)
    ok(wait_plan(p, store, me, lambda pl: any(x["body"] == "In 30 minutes, at 4:00 PM" for x in pl)), "changing the lead time sends a new plan")
    p.select_option("#r-morning", "")
    p.select_option("#r-bills", "")
    ok(wait_plan(p, store, me, lambda pl: not any(x["id"].startswith(("am.", "bill.")) for x in pl)), "turning the morning plan and bill nudges off takes them out")
    close(p)

    # a to-do can have its own reminder, or none
    p.click('.todo:has-text("Laundry") .open')
    ok(p.query_selector("#f-remind") is not None and "The usual (30 minutes before)" in text(p, "#f-remind"), "a timed to-do offers its own reminder", text(p, ".sheet"))
    p.select_option("#f-remind", "off")
    save(p)
    ok(wait_plan(p, store, me, lambda pl: not any(x["title"] == "Laundry" for x in pl)), "set to none, its reminder is dropped")
    p.click('.todo:has-text("Laundry") .open')
    p.select_option("#f-remind", "0")
    p.fill("#f-time", "17:15")
    save(p)
    ok(wait_plan(p, store, me, lambda pl: any(x["title"] == "Laundry" and x["body"] == "It’s 5:15 PM" and x["at"] == "2026-12-29T22:15:00.000Z" for x in pl)), "moved to 5:15 with a reminder at the time, the plan follows")
    p.click('.todo:has-text("Laundry") .tick')
    ok(wait_plan(p, store, me, lambda pl: not any(x["title"] == "Laundry" for x in pl)), "ticked off, it stops reminding")
    p.click('.todo:has-text("Rent bill") .open') if p.query_selector('.todo:has-text("Rent bill")') else None
    if p.query_selector(".sheet"):
        ok(not p.query_selector("#f-remind"), "a bill has no time, so no reminder picker")
        close(p)

    # the test button, a tapped reminder, and turning off
    p.click(".top [data-act=settings]")
    p.click("[data-act=remind-test]")
    ok(toast(p, "Sent. It should arrive in a moment."), "Send a test asks the server for one")
    close(p)
    tab(p, "calendar")
    p.evaluate("navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { go: 'today' } }))")
    ok(see(p, ".ttl h1", "Today"), "tapping a reminder brings the app to Today")
    p.click(".top [data-act=settings]")
    p.click("[data-act=remind-off]")
    ok(toast(p, "Reminders are off on this phone") and see(p, ".sheet", "A nudge before timed to-dos"), "and they turn off again")
    ok(store.subs[me] == set() and store.plans[me] == [], "the server forgets this phone and its plan", str(store.plans[me]))
    close(p)
    p.context.close()

    q = phone(b, "fold-safari")
    q.add_init_script("delete window.PushManager")
    q.reload()
    q.wait_for_selector(".nav")
    sign_in(q, "safari@example.com")
    synced(q)
    ok(see(q, ".sheet", "This browser can’t show reminders"), "where reminders can't work, it says so plainly", text(q, ".sheet"))
    q.context.close()


PASS = "plum cake at midnight"
BOX = "(e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; }"
PIECE = "(e) => ({ left: parseFloat(e.style.left), top: parseFloat(e.style.top), width: parseFloat(e.style.width), size: parseFloat(e.style.fontSize), turn: +(/rotate\\((-?[\\d.]+)deg/.exec(e.style.transform) || [0, 0])[1] })"


def make_journal(p):
    tab(p, "journal")
    p.fill("#p1", PASS)
    p.fill("#p2", PASS)
    p.click("form[data-form=lock-new] .btn")
    p.wait_for_selector(".code", timeout=15000)
    p.click("[data-act=code-done]")


def unlock(p):
    tab(p, "journal")
    p.fill("#pw", PASS)
    p.click("form[data-form=unlock] .btn")
    index(p)


def photo_file(w=2400, h=1800):
    from PIL import Image, ImageDraw
    import tempfile
    im = Image.new("RGB", (w, h), (120, 190, 230))
    d = ImageDraw.Draw(im)
    d.rectangle([0, h * 0.62, w, h], fill=(240, 215, 160))
    d.ellipse([w * 0.7, h * 0.1, w * 0.86, h * 0.1 + w * 0.16], fill=(255, 225, 110))
    path = os.path.join(tempfile.mkdtemp(prefix="almanac-pic-"), "beach.jpg")
    im.save(path, "JPEG", quality=93)
    return path


def tap(p, sel):
    """A tap on something on the free page."""
    x, y, _, _ = p.eval_on_selector(sel, BOX)
    p.mouse.click(x, y)


def write(p, words, x=0.3, y=0.3, page="#spage"):
    """Taps Text, then a spot on a page, and types there."""
    p.click("[data-act=scrap-tool][data-v=text]")
    r = p.eval_on_selector(page, "(e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width]; }")
    p.mouse.click(r[0] + r[2] * x, r[1] + r[2] * y)
    p.keyboard.type(words)


def saved(p):
    return see(p, "#jr-state", "Saved", 8000)


def piece(p, sel):
    return p.eval_on_selector(sel, PIECE)


def scrap(b, store):
    you = "scrap@example.com"
    p = start(b, email=you)
    me = uid_of(you)
    make_journal(p)
    todays(p)
    p.fill("textarea.write", "Beach day with Kev")
    ok(not p.query_selector("#spage") and p.query_selector("[data-act=jr-over]") is not None, "a page starts with writing, and turns over to a free page")
    p.click("[data-act=jr-over]")
    ok(see(p, ".spage .hint", "This page is all yours"), "which starts empty")
    audit(p, "closed Duo, empty scrapbook page")

    p.click("[data-act=scrap-tool][data-v=sticker]")
    ok(len(p.query_selector_all(".stickers button")) == 12 and p.locator("[data-act=stick-set]").count() == 17, "the sticker library opens on the favorites")
    audit(p, "closed Duo, sticker sheet")
    snap(p, "80-stickers")
    p.click(".stickers [data-s=heart]")
    ok(p.query_selector('.el.k-sticker.sel[aria-label="Heart sticker"]') is not None and not p.query_selector(".sheet"), "a tapped sticker lands on the page, already picked")
    a = piece(p, ".el.k-sticker")
    p.click('[data-act=el-size][data-n="1"]')
    p.click('[data-act=el-turn][data-n="15"]')
    b2 = piece(p, ".el.k-sticker")
    ok(b2["width"] > a["width"] * 1.15 and abs(b2["turn"] - a["turn"] - 15) < 0.01, "Bigger and Turn right change it", f"{a} -> {b2}")
    cx, cy, _, _ = p.eval_on_selector(".el.k-sticker", BOX)
    p.mouse.move(cx, cy)
    p.mouse.down()
    p.mouse.move(cx + 60, cy + 90, steps=6)
    p.mouse.up()
    c = piece(p, ".el.k-sticker")
    wide = p.eval_on_selector("#spage", "(e) => e.getBoundingClientRect().width")
    ok(abs((c["left"] - b2["left"]) / 100 * wide - 60) < 3 and abs((c["top"] - b2["top"]) / 100 * wide - 90) < 3, "dragging a picked thing moves it with the finger", f"{b2} -> {c}")

    # two fingers either side of it size it and turn it
    p.evaluate("""() => { const el = document.querySelector('#spage'), q = document.querySelector('.el.k-sticker').getBoundingClientRect(), r = { x: q.x + q.width / 2 - 150, y: q.y + q.height / 2 - 300 }, at = (id, type, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, bubbles: true, cancelable: true, clientX: r.x + x, clientY: r.y + y }));
      at(11, 'pointerdown', 100, 300); at(12, 'pointerdown', 200, 300); at(12, 'pointermove', 300, 400); at(12, 'pointerup', 300, 400); at(11, 'pointerup', 100, 300); }""")
    e = piece(p, ".el.k-sticker")
    ok(abs(e["width"] / c["width"] - 2.236) < 0.05 and abs(e["turn"] - c["turn"] - 27) < 1.5, "two fingers stretch and turn it", f"{c} -> {e}")

    p.click("[data-act=scrap-tool][data-v=tape]")
    p.click("[data-act=el-color][data-v=mint]")
    ok(p.query_selector(".el.k-tape.sel") is not None and "--mint" in p.get_attribute(".el.k-tape i", "style"), "tape goes on, and takes a color")
    write(p, "best day <3")
    p.click("[data-act=el-words]")
    ok(text(p, ".el.k-box") == "best day <3" and p.query_selector(".el.k-box.sel") is not None, "words go on as typed", text(p, ".el.k-box"))
    tap(p, ".el.k-box")
    p.keyboard.type(" ever")
    p.click("[data-act=el-words]")
    ok(text(p, ".el.k-box") == "best day <3 ever", "and can be added to", text(p, ".el.k-box"))
    sx, sy, sw, sh = p.eval_on_selector("#spage", BOX)
    p.mouse.click(sx - sw / 2 + 12, sy - sh / 2 + 12)
    ok(p.query_selector("#spage") is not None and not p.query_selector(".el.sel") and not p.query_selector(".selbar"), "tapping the empty page lets go of it")
    tap(p, ".el.k-box")
    ok(p.query_selector(".el.k-box.sel") is not None, "tapping a thing picks it")
    p.click("[data-act=el-del]")
    ok(toast(p, "Taken off the page") and not p.query_selector(".el.k-box"), "it can be taken off the page")
    p.click("#toast [data-act=undo]")
    ok(text(p, ".el.k-box") == "best day <3 ever", "and Undo puts it back")
    p.focus(".el.k-tape")
    p.keyboard.press("Enter")
    t0 = piece(p, ".el.k-tape")
    p.keyboard.press("ArrowRight")
    p.keyboard.press("ArrowDown")
    t1 = piece(p, ".el.k-tape")
    ok(abs(t1["left"] - t0["left"] - 2) < 0.01 and abs(t1["top"] - t0["top"] - 2) < 0.02, "from a keyboard, Enter picks a thing and the arrows move it", f"{t0} -> {t1}")

    p.click("[data-act=scrap-tool][data-v=draw]")
    p.click("[data-act=ink-color][data-v=pink]")
    p.click('[data-act=ink-size][data-v="18"]')
    sx, sy, sw, sh = p.eval_on_selector("#spage", BOX)
    sy -= 60   # clear of the pens
    for dy in (0, 40):
        p.mouse.move(sx - 120, sy + 80 + dy)
        p.mouse.down()
        p.mouse.move(sx, sy + 40 + dy, steps=8)
        p.mouse.move(sx + 120, sy + 80 + dy, steps=8)
        p.mouse.up()
    ok(len(p.query_selector_all("#spage .inks g[data-key]")) == 2 and p.get_attribute("#spage .inks g[data-key] path", "stroke-width") == "18", "drawing leaves strokes on the page")
    p.click("[data-act=ink-undo]")
    ok(len(p.query_selector_all("#spage .inks g[data-key]")) == 1, "Undo takes the last stroke off")
    audit(p, "closed Duo, drawing")
    p.click('[data-act=scrap-tool][data-v=""]')

    p.set_input_files("#scrap-file", photo_file())
    ok(toast(p, "Photo added"), "a photo from the library goes on the page", text(p, "#toast"))
    p.wait_for_function("() => { const i = document.querySelector('.k-photo img'); return i && i.complete && i.naturalWidth > 0; }")
    nat = p.eval_on_selector(".k-photo img", "(i) => [i.naturalWidth, i.naturalHeight]")
    ok(nat == [1280, 960], "made smaller first: 1280 across at most", str(nat))
    ok(saved(p), "the page saves itself")
    audit(p, "closed Duo, scrapbook page")
    snap(p, "81-scrapbook")

    # what the server holds
    tab(p, "today")
    ok(e2e.sync_now(p), "it all syncs")
    rows = list(store.rows[me].values())
    blobs = [r for r in rows if r["kind"] == "blob"]
    raw = json.dumps([{**r, "edited_at": "", "synced_at": ""} for r in rows])
    ok(len(blobs) >= 1 and blobs[0]["data"]["of"] == len(blobs) and all(len(json.dumps(r["data"])) < 150000 for r in blobs), "the photo is kept in pieces small enough for the database", str([(r["id"][-3:], len(r["data"]["c"])) for r in blobs]))
    # Four letters in a row can turn up by chance in a hundred thousand scrambled ones. So short words are looked for outside
    # the scrambled text, and the scrambled text itself is opened up to check it isn't a picture or plain writing.
    locked = [r for r in rows if r["kind"] in ("page", "blob")]
    bare = json.dumps([{**r, "edited_at": "", "synced_at": "", "data": {k: v for k, v in r["data"].items() if k != "c"}} for r in rows])
    inside = [base64.b64decode(r["data"]["c"] + "===") for r in locked if r["data"].get("c")]
    hits = [w for w in ("Beach day", "best day", "heart") if w in raw] + [w for w in ("mint", "/9j/", "JFIF") if w in bare]
    even = [max(Counter(x[:4000]).values()) / min(len(x), 4000) for x in inside]   # scrambled bytes are spread evenly; words and pictures aren't
    ok(inside and not hits and not any(x[:3] == b"\xff\xd8\xff" or b"JFIF" in x[:64] for x in inside) and all(e < 0.05 for e in even), "nothing readable reaches the server: no words, no sticker names, no picture", str((hits, [round(e, 3) for e in even], [w for w in ("mint", "/9j/", "JFIF") if w in raw])))
    ok(all(set(r["data"]) <= {"l", "iv", "c", "n", "of", "p", "page", "i"} for r in locked), "and what's stored beside the scrambled text says nothing about it", str({k for r in locked for k in r["data"]}))

    # a second device: the page, its photo and everything on it
    q = start(b, "open", email=you)
    unlock(q)
    q.click(".index [data-act=jr-open]")
    q.wait_for_function("() => { const i = document.querySelector('.k-photo img'); return i && i.complete && i.naturalWidth === 1280; }", timeout=15000)
    there = q.evaluate("() => ['.k-sticker[aria-label=\"Heart sticker\"]', '.k-tape', '.k-box', '.inks g[data-key] path', '.k-photo img'].map((s) => !!document.querySelector(s))")
    ok(all(there) and text(q, ".el.k-box") == "best day <3 ever", "the other device shows the same page, photo and all", str(there))
    same = q.eval_on_selector(".el.k-sticker", PIECE)
    ok(abs(same["width"] - e["width"]) < 0.01 and abs(same["left"] - e["left"]) < 0.01, "everything sits where it was put")
    ok(not q.query_selector(".selbar") and q.query_selector("[data-act=scrap-tool][data-v=sticker]") is not None, "nothing is picked until it's tapped")
    audit(q, "open Duo, scrapbook page")
    snap(q, "82-scrapbook-open", "open")
    q.click(".bbar [data-act=jr-lock]")
    ok(see(q, ".box", "Your journal is locked") and q.evaluate("document.querySelectorAll('img').length") == 0, "locking puts the photos away")
    q.context.close()

    # taking the photo off: Undo for a while, then it's gone from the server too
    tab(p, "journal")
    index(p)
    p.click(".index [data-act=jr-open]")
    p.click("[data-act=jr-over]")
    tap(p, ".k-photo img")
    p.click("[data-act=el-del]")
    ok(not p.query_selector(".k-photo") and saved(p), "the photo comes off the page")
    tab(p, "today")
    e2e.sync_now(p)
    ok(all(not r["deleted"] for r in store.rows[me].values() if r["kind"] == "blob"), "its pieces stay on the server at first, in case of Undo")
    p.clock.set_fixed_time("2026-12-29T14:45:00-05:00")
    e2e.sync_now(p)
    gone = [r for r in store.rows[me].values() if r["kind"] == "blob"]
    ok(all(r["deleted"] and r["data"] == {} for r in gone), "a little later they're blanked on the server", str([(r["deleted"], list(r["data"])) for r in gone]))
    left = p.evaluate("() => new Promise((yes) => { const r = indexedDB.open('almanac'); r.onsuccess = () => { const t = r.result.transaction(['blobs', 'pics']), a = t.objectStore('blobs').count(), b = t.objectStore('pics').count(); t.oncomplete = () => yes([a.result, b.result]); }; })")
    ok(left == [0, 0], "and gone from this phone", str(left))
    p.context.close()

    for size in ("side", "fold-safari", "iphone"):
        r = start(b, size, email=you)
        unlock(r)
        r.click(".index [data-act=jr-open]")
        if r.query_selector("[data-act=jr-over]"):
            r.click("[data-act=jr-over]")
        r.wait_for_selector(".spage .k-sticker")
        tap(r, ".el.k-sticker")
        audit(r, f"scrapbook with a thing picked, {size}")
        snap(r, f"83-scrapbook-{size}", size)
        r.context.close()


def links(b, store):
    me = "links@example.com"
    p = start(b, email=me)
    store.due = [{"id": "2026-12-27.gym", "d": "2026-12-27", "name": "Gym", "a": 30, "kind": "bill"}, {"id": "2026-12-29.phone", "d": "2026-12-29", "name": "Phone", "a": 45.5, "kind": "bill"},
                 {"id": "2026-12-30.chase-payment", "d": "2026-12-30", "name": "Chase payment", "a": None, "kind": "card"}, {"id": "2026-12-31.rent", "d": "2026-12-31", "name": "<b>Rent</b>", "a": 1200, "kind": "bill", "paid": True}]
    p.click(".top [data-act=settings]")
    p.fill("#tcode", "WRONG")
    p.click("form[data-form=tally] .btn")
    ok(see(p, ".sheet .err", "doesn’t work") and p.query_selector("#tcode") is not None, "a wrong Tally code is refused")
    p.fill("#tcode", "GOOD-CODE")
    p.click("form[data-form=tally] .btn")
    ok(toast(p, "Linked") and see(p, ".sheet", "show on their due dates"), "the right one links", text(p, ".sheet .err"))
    audit(p, "settings, Tally linked")
    close(p)
    row = p.locator('.todo', has_text="Phone").inner_text()
    ok("From Tally" in row and "$45.50" in row, "today's bill is on today's page", row)
    soon = text(p, ".soon")
    ok("Chase payment" in soon and "Gym" not in soon and "Rent" not in soon, "tomorrow's card payment is coming up; past and paid ones aren't nagged about", soon)
    p.locator('.todo', has_text="Phone").locator(".tick").click()
    ok(p.locator('.todo.done', has_text="Phone").count() == 1, "it can be ticked off here")
    p.locator('.todo', has_text="Phone").locator(".open").click()
    ok(see(p, ".sheet", "change it there") and not p.query_selector(".sheet form"), "opening it says it belongs to Tally, with nothing to edit")
    audit(p, "a Tally due date")
    close(p)
    tab(p, "calendar")
    ok("1 bill due" in p.get_attribute('.sq[data-day="2026-12-31"]', "aria-label"), "the month shows it")
    p.click('.sq[data-day="2026-12-31"]')
    ok(see(p, ".dayof", "<b>Rent</b>"), "names from Tally are shown as plain words")
    audit(p, "calendar with Tally dates")
    snap(p, "95-calendar-tally")
    ok(e2e.sync_now(p) and not any("Phone" in json.dumps(r["data"]) for r in store.rows[uid_of(me)].values()), "what Tally sends isn't copied into Almanac's database")
    q = start(b, "open", email=me)
    ok(q.locator('.todo.done', has_text="Phone").count() == 1 or see(q, ".todo.done", "Phone", 15000), "a second device picks up the link and the tick")
    audit(q, "open Duo with Tally dates")
    q.context.close()

    p.click(".top [data-act=settings]") if p.query_selector(".top [data-act=settings]") else None
    p.click("[data-act=watch]")
    ok(see(p, ".sheet", "Your Garmin already knows"), "the watch set-up starts with what it does")
    p.click("[data-act=watch-new]")
    ok(see(p, ".sheet", "ABCD-EFGH-JKMN-PQRS-TVWX") and see(p, ".sheet", "/functions/v1/sleep") and see(p, ".sheet", "Find Health Samples"), "then shows the address, the key and the steps")
    audit(p, "watch steps")
    snap(p, "96-watch")
    store.watch[uid_of(me)] = {"on": True, "used": "2026-12-29T14:00:00Z", "said": "7.5 hours saved for 2026-12-29."}
    p.click("[data-act=watch-look]")
    ok(see(p, ".sheet", "7.5 hours saved"), "Check again shows what last arrived")
    p.click("[data-act=watch-off]")
    ok(see(p, ".sheet", "Your Garmin already knows"), "and it can be disconnected")
    close(p)
    tab(p, "pages")
    ok(p.query_selector('.card[data-id="leaf.sleep"]') is not None, "the Sleep page was added along the way")
    p.context.close()


def spotter(b, store):
    me = "spotter@example.com"
    p = start(b, email=me)
    store.workouts = [
        {"id": "w1", "day": "2026-12-29", "at": "2026-12-29T12:00:00Z", "kind": "strength", "title": "Upper <b>A</b>", "minutes": 52, "sets": 18, "meters": None,
         "best": [{"name": "Bench Press", "weight": 185, "unit": "lb", "reps": 8}, {"name": "Pull-Up", "weight": None, "unit": None, "reps": 10}]},
        {"id": "w2", "day": "2026-12-27", "at": "2026-12-27T12:00:00Z", "kind": "cardio", "title": "Easy run", "minutes": 31, "sets": None, "meters": 5000, "best": []}]
    store.nights = [{"day": "2026-12-29", "minutes": 443, "score": 81, "readiness": 83, "hr": 51, "hrv": 47, "steps": 6123}, {"day": "2026-12-28", "minutes": 397, "score": 70, "readiness": 64, "hr": 55, "hrv": 39, "steps": 9000}]
    p.click(".top [data-act=settings]")
    p.fill("#scode", "WRONG")
    p.click("form[data-form=spotter] .btn")
    ok(see(p, ".sheet .err", "Spotter’s Settings") and p.query_selector("#scode") is not None, "a wrong Spotter code is refused")
    p.fill("#scode", "GOOD-SPOT")
    p.click("form[data-form=spotter] .btn")
    ok(toast(p, "Linked") and see(p, ".sheet", "pAIge sees your workouts, not your sleep"), "the right one links", text(p, ".sheet .err"))
    audit(p, "settings, Spotter linked")
    close(p)
    page = p.locator(".group", has_text="From Spotter").inner_text()
    ok("Slept 7 hr 23 min" in page and "Upper <b>A</b>" in page and "18 sets" in page, "last night and today's workout are on today's page", page)
    audit(p, "today with Spotter")
    p.locator(".group", has_text="From Spotter").scroll_into_view_if_needed()
    snap(p, "97-today-spotter")
    p.click("[data-act=workout]")
    ok(see(p, ".sheet", "185 lb × 8") and see(p, ".sheet", "Body weight × 10"), "a workout opens to its best sets")
    audit(p, "a workout")
    close(p)
    p.click("[data-act=ring]")
    ok(see(p, ".sheet", "Readiness") and see(p, ".sheet", "47 ms"), "last night opens to its numbers")
    audit(p, "last night")
    close(p)
    tab(p, "calendar")
    ok("worked out" in p.get_attribute('.sq[data-day="2026-12-27"]', "aria-label") and "worked out" not in p.get_attribute('.sq[data-day="2026-12-28"]', "aria-label"), "the month marks the days with a workout")
    p.click('.sq[data-day="2026-12-27"]')
    ok(see(p, ".group", "3.1 mi") or see(p, ".sheet", "3.1 mi"), "and the day shows the run")
    audit(p, "calendar with workouts")
    snap(p, "98-calendar-spotter")
    # pAIge: workouts yes, anything from the ring no
    store.replies.append("Nice bench day.")
    tab(p, "today")
    p.click(".top [data-act=paige]")
    ask(p, "How was my week?")
    see(p, ".said", "Nice bench day")
    sent = json.dumps(store.asked[-1])
    ok("Bench Press" in sent and "Easy run" in sent, "pAIge is told about the workouts")
    ok(not any(x in sent for x in ("7.4", "6.6", "443", "readiness", "6123", "hrv", '"hr"')), "and nothing from the Oura ring", sent[:400])
    close(p)
    ok(e2e.sync_now(p) and not any(x in json.dumps(r["data"]) for r in store.rows[uid_of(me)].values() for x in ("Bench", "Easy run", "readiness")), "what Spotter sends isn't copied into Almanac's database")
    q = start(b, "open", email=me)
    ok(see(q, ".group", "Slept 7 hr 23 min", 15000), "a second device picks up the link")
    audit(q, "open Duo with Spotter")
    snap(q, "99-open-spotter", "open")
    q.context.close()
    p.click(".top [data-act=settings]")
    p.click("[data-act=spot-off]")
    ok(toast(p, "unlinked") and p.query_selector("#scode") is not None, "it can be unlinked")
    close(p)
    ok(p.locator("[data-act=ring]").count() == 0, "and what it showed goes away")
    p.context.close()


def busy(store, email):
    """A lived-in planner: a full Tuesday, a week around it, and two weeks of ticks behind it."""
    import uuid
    from datetime import date, timedelta
    uid, mine = str(uuid.uuid5(uuid.NAMESPACE_DNS, email)), {}
    d = lambda n: (date(2026, 12, 29) + timedelta(days=n)).isoformat()
    on = lambda *n: {d(k): True for k in n}
    rows = [
        dict(title="Wake up", date=d(-20), time=450, dur=None, cat="care", repeat="daily", doneOn=on(0, -1, -2, -3, -5, -6, -8, -9)),
        dict(title="Coffee and journal", date=d(-20), time=465, dur=30, cat="care", repeat="daily", doneOn=on(0, -1, -2, -4, -5, -9)),
        dict(title="Upper A at the gym", date=d(0), time=510, dur=75, cat="care", done=True),
        dict(title="Work shift", date=d(0), time=600, dur=180, cat="work", done=True),
        dict(title="Call with the landlord", date=d(0), time=750, dur=15, cat="event", done=True),
        dict(title="Prepare presentation", date=d(0), time=840, dur=60, cat="work"),
        dict(title="Groceries", date=d(0), time=990, dur=45, cat="chore"),
        dict(title="Dinner with Sam", date=d(0), time=1110, dur=90, cat="event"),
        dict(title="Phone bill", date=d(0), time=None, cat="bill", amount=45),
        dict(title="Order cat food", date=d(0), time=None, cat="chore"),
        dict(title="Stretch", date=d(-20), time=1290, dur=15, cat="care", repeat="daily", doneOn=on(-1, -2, -8)),
        dict(title="Laundry", date=d(-1), time=960, dur=60, cat="chore", done=True), dict(title="Dentist", date=d(1), time=570, dur=60, cat="event"),
        dict(title="Legs at the gym", date=d(1), time=1020, dur=75, cat="care"), dict(title="Rent", date=d(2), time=None, cat="bill", amount=1200),
        dict(title="Movie night", date=d(2), time=1200, dur=120, cat="event"), dict(title="Clean the kitchen", date=d(3), time=600, dur=60, cat="chore"),
        dict(title="Vet for Miso", date=d(4), time=660, dur=45, cat="event"), dict(title="Flight home", date=d(5), time=780, dur=180, cat="event"),
        dict(title="Meal prep", date=d(-2), time=1020, dur=90, cat="chore", done=True), dict(title="Read a chapter", date=d(-3), time=1260, dur=30, cat="goal", done=True),
        dict(title="Write the cover letter", date=d(-5), time=600, dur=60, cat="work", done=True), dict(title="Vacuum", date=d(-6), time=None, cat="chore", done=True),
        dict(title="Work shift", date=d(-4), time=540, dur=300, cat="work", done=True), dict(title="Call mom", date=d(-4), time=1080, dur=20, cat="care", done=True)]
    for i, r in enumerate(rows):
        mine[f"seed{i}"] = {"id": f"seed{i}", "kind": "task", "data": {"notes": "", "made": 1798500000000 + i, **r}, "deleted": False, "edited_at": store.now(), "synced_at": store.now()}
    for t, k, log in (("leaf.mood", 0, {-1: "happy", -2: "calm", -5: "happy"}), ("leaf.water", 1, {-1: 6, -2: 8, -4: 5, -6: 7})):
        base = {"leaf.mood": dict(type="mood", name="Mood"), "leaf.water": dict(type="count", color="sky", name="Water", unit="glasses", step=1, goal=8)}[t]
        mine[t] = {"id": t, "kind": "leaf", "data": {"what": "tracker", "order": k, "made": k, **base}, "deleted": False, "edited_at": store.now(), "synced_at": store.now()}
        for n, v in log.items():
            mine[f"log.{t}.{d(n)}"] = {"id": f"log.{t}.{d(n)}", "kind": "log", "data": {"leaf": t, "day": d(n), "v": v}, "deleted": False, "edited_at": store.now(), "synced_at": store.now()}
    store.rows[uid] = mine
    return email


def flow(b, store):
    me = busy(store, "flow@example.com")
    p = start(b, email=me)
    see(p, ".flow", "Prepare presentation")
    names = p.eval_on_selector_all(".flow .blk .txt b", "(a) => a.map((e) => e.textContent)")
    ok(names[:2] == ["Phone bill", "Order cat food"] and names[2:] == ["Wake up", "Coffee and journal", "Upper A at the gym", "Work shift", "Call with the landlord", "Prepare presentation", "Groceries", "Dinner with Sam", "Stretch"], "the day runs top to bottom, untimed things first", str(names))
    h = p.eval_on_selector_all(".flow .shape", "(a) => a.map((e) => Math.round(e.getBoundingClientRect().height))")
    ok(h[2] == 48 and h[5] > h[4] > h[3] > h[2], "longer things are taller", str(h))
    ok("30 min left" in text(p, ".blk.now") and p.locator(".blk.now").count() == 1, "the one happening now says how long is left", text(p, ".blk.now"))
    ok("Overlaps Work shift" in p.locator(".blk", has_text="landlord").inner_text(), "an overlap is pointed out")
    ok(p.locator(".free").count() == 3, "free time still ahead is shown", str(p.locator(".free").count()))
    audit(p, "a full day")
    snap(p, "60-flow-today")
    p.locator(".flow").scroll_into_view_if_needed()
    p.evaluate("scrollTo(0, 330)")
    snap(p, "61-flow-today-down")
    p.locator(".free").first.click()
    ok(p.input_value("#f-time") == "15:00", "tapping free time starts a to-do at that time", p.input_value("#f-time"))
    close(p)
    p.locator(".blk", has_text="Order cat food").locator(".tick").click()
    ok(see(p, "#toast", "things done today"), "finishing something says what's true so far", text(p, "#toast"))
    snap(p, "62-cheer")
    p.locator(".blk", has_text="Stretch").locator(".tick").click()
    ok(see(p, "#toast", "Stretch, 3 times in the last 7 days"), "a repeat says how often lately", text(p, "#toast"))
    p.locator(".blk", has_text="Stretch").locator(".tick").click()
    p.wait_for_function("!document.querySelector('#toast').textContent", timeout=9000)
    tab(p, "calendar")
    p.click("[data-act=mode][data-v=week]")
    ok(p.locator(".wkcol").count() == 7 and p.locator(".wknow").count() == 1, "the week sits side by side, with now marked")
    audit(p, "a full week")
    snap(p, "63-flow-week")
    p.click('.wkcol[data-day="2026-12-30"]')
    ok(see(p, ".dayof", "Dentist") and see(p, ".dayof", "Legs at the gym"), "tapping a day opens it underneath")
    p.evaluate("scrollTo(0, 560)")
    snap(p, "64-flow-week-day")
    p.click("[data-act=mode][data-v=back]")
    p.click("[data-act=move][data-n='-1']")
    ok(see(p, ".won", "You finished") and text(p, "h1") == "Last week", "look back opens on what was done", text(p, ".won"))
    page = text(p, ".page")
    ok("Coffee and journal" in page and "days" in page and "missed" not in page.lower() and " of 7" not in page, "it shows what was kept up, never what was missed")
    audit(p, "look back, a week")
    snap(p, "65-back-week")
    p.click("[data-act=span][data-v=month]")
    ok(see(p, "h1", "December") and p.locator(".heap .stk").count() > 20, "a month is a pile of stickers", str(p.locator(".heap .stk").count()))
    audit(p, "look back, a month")
    snap(p, "66-back-month")
    p.click("[data-act=reflect]")
    ok(see(p, "h1", "Journal"), "writing about it goes to the journal")
    make_journal(p)
    ok(p.wait_for_selector(".leafpage") is not None, "and opens today's page once the journal is ready")
    p.fill(".write", "A full day, and I got through it.")
    p.wait_for_function("document.querySelector('#jr-state').textContent === 'Saved'")
    tab(p, "today")
    ok(see(p, ".stop.written", "Your page for today"), "the day's timeline ends with its journal page")
    p.locator(".stop").scroll_into_view_if_needed()
    p.evaluate("scrollBy(0, 120)")
    p.wait_for_timeout(200)
    snap(p, "70-day-end")
    audit(p, "a day with its page")
    p.click('.day[data-day="2026-12-30"]')
    ok(p.query_selector(".stop") is None, "a day that hasn't happened doesn't ask how it was")
    p.click('.day[data-day="2026-12-28"]')
    p.click(".stop .open")
    ok(see(p, ".leafpage header", "Monday, December 28"), "yesterday's stop opens yesterday's page")
    p.context.close()
    for size in ("open", "side", "fold-safari", "iphone"):
        q = start(b, size, email=me)
        see(q, ".flow", "Groceries")
        audit(q, f"{size}, a full day")
        snap(q, f"67-{size}-day", size)
        tab(q, "calendar")
        q.click("[data-act=mode][data-v=week]")
        audit(q, f"{size}, a full week")
        snap(q, f"67-{size}-week", size)
        q.click("[data-act=mode][data-v=back]")
        q.click("[data-act=move][data-n='-1']")
        audit(q, f"{size}, look back")
        snap(q, f"67-{size}-back", size)
        q.context.close()
    q = start(b, email=me, at="2026-12-28T09:00:00-05:00")
    ok(see(q, ".bubble", "last week. Want to look back"), "Monday offers a look back at the week", text(q, ".bubble"))
    q.click("[data-act=back-to]")
    ok(see(q, "h1", "Last week"), "and opens it")
    q.context.close()
    q = start(b, email=me, at=NIGHT)
    low = q.evaluate(CONTRAST, [".at b", ".at small", ".blk .txt b", ".blk small", ".free .sub"])
    ok(not low, "night: the timeline is readable", str(low))
    snap(q, "68-night-day")
    tab(q, "calendar")
    q.click("[data-act=mode][data-v=week]")
    low = q.evaluate(CONTRAST, [".wb", ".wkany i", ".wkhead small"])
    ok(not low, "night: the week is readable", str(low))
    snap(q, "69-night-week")
    q.context.close()


def finger(p, sel, dy=0, to=None, hold=450, shot=None):
    """A real touch: hold, slide by dy (or onto another element), let go. Returns what the tag said last."""
    e = p.locator(sel).first
    box = e.bounding_box()
    x, y = box["x"] + 24, box["y"] + min(24, box["height"] / 2)
    c = p.context.new_cdp_session(p)
    touch = lambda kind, *pts: c.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": a, "y": b} for a, b in pts]})
    touch("touchStart", (x, y))
    p.wait_for_timeout(hold)
    if to:
        t = p.locator(to).first.bounding_box()
        x2, y2 = t["x"] + t["width"] / 2, t["y"] + t["height"] / 2
    else:
        x2, y2 = x, y + dy
    for i in range(1, 9):
        touch("touchMove", (x + (x2 - x) * i / 8, y + (y2 - y) * i / 8))
        p.wait_for_timeout(16)
    said = p.evaluate("(document.querySelector('#dragtag') || {}).textContent || ''")
    if shot:
        snap(p, shot)
    touch("touchEnd")
    p.wait_for_timeout(420)
    return said


def more(b, store):
    """Steps, habits that follow something, dragging, icons and colors, hard days."""
    me = busy(store, "more@example.com")
    p = start(b, email=me)
    see(p, ".flow", "Groceries")
    blk = lambda name: p.locator(".blk", has=p.locator(".txt b", has_text=name))

    # steps
    blk("Groceries").locator(".open").click()
    for i, w in enumerate(("Make a list", "Drive over", "Put it all away")):
        p.click("[data-act=step-add]") if i == 0 else p.keyboard.press("Enter")
        p.keyboard.type(w)
    p.click("[data-act=step-add]")   # an empty one is dropped
    ok(p.locator(".steprow").count() == 4, "steps can be typed one after another", str(p.locator(".steprow").count()))
    p.click("[data-act=look]")
    p.click('.picks [data-v=gift]')
    p.click('.picks [data-v=red]')
    audit(p, "a to-do with steps and a look")
    snap(p, "71-steps-sheet")
    p.locator(".lookpart").scroll_into_view_if_needed()
    snap(p, "72-look-sheet")
    save(p)
    ok("0 of 3 steps" in blk("Groceries").inner_text(), "the block shows its steps", blk("Groceries").inner_text())
    ok("--c:var(--red)" in blk("Groceries").get_attribute("style").replace(" ", ""), "and the color picked for it", blk("Groceries").get_attribute("style"))
    blk("Groceries").locator(".stepbar").click()
    blk("Groceries").locator(".stp", has_text="Make a list").click()
    ok("1 of 3 steps" in blk("Groceries").inner_text() and blk("Groceries").locator(".tick").get_attribute("aria-checked") == "false", "ticking a step counts it")
    audit(p, "steps open on the timeline")
    blk("Groceries").scroll_into_view_if_needed()
    p.evaluate("scrollBy(0, 150)")
    snap(p, "73-steps-open")
    blk("Groceries").locator(".stp", has_text="Drive over").click()
    blk("Groceries").locator(".stp", has_text="Put it all away").click()
    ok(blk("Groceries").locator(".tick").get_attribute("aria-checked") == "true" and see(p, "#toast", "done today"), "the last step finishes the whole thing")

    # habits that follow something
    p.evaluate("scrollTo(0, 0)")
    quick(p, "task", "Vitamins every day after coffee")
    names = p.eval_on_selector_all(".flow .blk .txt b", "(a) => a.map((e) => e.textContent)")
    ok(names[names.index("Coffee and journal") + 1] == "Vitamins" and "After Coffee and journal" in blk("Vitamins").inner_text(), "typing 'after coffee' ties it to the coffee", str(names))
    blk("Coffee and journal").locator(".tick").click()
    blk("Coffee and journal").locator(".tick").click()
    ok(see(p, "#toast", "Next: Vitamins."), "finishing the coffee says what comes next", text(p, "#toast"))
    p.click(".add")
    p.fill("#f-title", "Floss")
    p.select_option("#f-after", "~")
    p.fill("#f-cue", "brush my teeth")
    audit(p, "a habit with its own cue")
    snap(p, "74-after-sheet")
    save(p)
    ok("After I brush my teeth" in blk("Floss").inner_text(), "or to a cue in their own words", blk("Floss").inner_text())
    audit(p, "habits on the timeline")

    # dragging
    p.wait_for_function("!document.querySelector('#toast').textContent", timeout=9000)
    blk("Dinner with Sam").scroll_into_view_if_needed()
    p.evaluate("scrollBy(0, 120)")
    said = finger(p, '.blk:has-text("Dinner with Sam") .shape', dy=60, shot="75-drag")
    now = blk("Dinner with Sam").locator(".at b").inner_text()
    ok(said and said == now and now != "6:30 PM", "holding a block and sliding it changes the time", f"{said} / {now}")
    ok(see(p, "#toast", "Dinner with Sam: " + now), "and says where it went")
    p.click("#toast [data-act=undo]")
    ok(blk("Dinner with Sam").locator(".at b").inner_text() == "6:30 PM", "Undo puts it back")
    finger(p, '.blk:has-text("Dinner with Sam") .shape', dy=60, hold=60)
    ok(blk("Dinner with Sam").locator(".at b").inner_text() == "6:30 PM" and not p.query_selector(".sheet"), "a quick swipe only scrolls")
    p.evaluate("scrollTo(0, 0)")
    p.wait_for_timeout(200)
    finger(p, '.blk:has-text("Order cat food") .shape', to='.day[data-day="2026-12-31"]', shot="76-drag-day")
    ok(blk("Order cat food").count() == 0 and see(p, "#toast", "Thu, Dec 31"), "a block can be dropped on a day of the week", text(p, "#toast"))
    p.click('.day[data-day="2026-12-31"]')
    ok(see(p, ".flow", "Order cat food"), "and it's there")
    finger(p, '.blk:has-text("Wake up") .shape', dy=70)
    ok(see(p, "#toast", "just this once"), "moving a repeat only moves that day", text(p, "#toast"))
    ok(p.query_selector(".sheet") is None, "letting go never opens the card")
    p.click('.day[data-day="2027-01-01"]')
    ok(blk("Wake up").locator(".at b").inner_text() == "7:30 AM", "the other days stay put")

    # hard days
    tab(p, "today")
    p.click("[data-act=hard]")
    ok(see(p, ".sheet", "write yourself something you know is true"), "with nothing written yet, it says when to write one")
    p.fill("#f-line", "You have gotten through every hard day so far.")
    p.click("form[data-form=line] .btn")
    ok(see(p, ".fromme blockquote", "gotten through every hard day"), "a line is kept and shown")
    audit(p, "a hard day")
    snap(p, "77-hard")
    waits = p.locator(".waits li").all_inner_texts()
    ok("Prepare presentation" in waits and "Dinner with Sam" not in waits and "Phone bill" not in waits, "events and bills stay put", str(waits))
    p.locator(".waits li", has_text="Prepare presentation").locator("input").uncheck()
    p.click("[data-act=lighten]")
    left = p.eval_on_selector_all(".flow .blk:not(.done) .txt b", "(a) => a.map((e) => e.textContent)")
    ok(sorted(left) == ["Dinner with Sam", "Phone bill", "Prepare presentation"], "the rest comes off today", str(left))
    p.click("#toast [data-act=undo]")
    ok(blk("Stretch").count() == 1 and blk("Floss").count() == 1, "and Undo brings it all back")
    p.locator(".mk", has_text="Mood").click()
    p.click('.pickv[data-v=sad]')
    close(p)
    ok(see(p, ".fromme blockquote", "gotten through every hard day") and see(p, ".fromme", "Make today lighter"), "a sad cat brings the line back on its own")
    p.evaluate("scrollTo(0, 0)")
    p.wait_for_function("!document.querySelector('#toast').textContent", timeout=9000)
    snap(p, "78-hard-today")
    audit(p, "today on a hard day")
    p.click(".top [data-act=paige]")
    store.replies.append("Here.\n```almanac\n" + json.dumps({"do": "steps", "id": "seed5", "steps": ["Open the slides", "Write three headlines"]}) + "\n```")
    ask(p, "Break it down")
    see(p, ".offer", "Open the slides")
    ok("gotten through" not in json.dumps(store.asked[-1]), "pAIge is never sent those lines")
    p.click(".offer .btn")
    close(p)
    ok("0 of 2 steps" in blk("Prepare presentation").inner_text(), "pAIge can add steps to something", blk("Prepare presentation").inner_text())
    ok(e2e.sync_now(p), "all of it syncs")
    p.context.close()
    for size in ("open", "side", "iphone"):
        q = start(b, size, email=me)
        see(q, ".flow", "Floss")
        audit(q, f"{size}, steps and habits")
        snap(q, f"79-{size}-more", size)
        q.locator(".blk", has_text="Groceries").locator(".open").click()
        q.click("[data-act=look]")
        audit(q, f"{size}, the to-do card")
        close(q)
        q.context.close()
    q = start(b, email=me, at=NIGHT)
    q.locator(".blk", has_text="Prepare presentation").locator(".stepbar").click()
    low = q.evaluate(CONTRAST, [".stepbar", ".stp span", ".fromme blockquote", ".fromme .sub", ".then .at"])
    ok(not low, "night: steps and lines are readable", str(low))
    q.context.close()


def studio(b, store):
    """The brushes, the eraser, the sticker sheets, and the question that changes."""
    p = start(b, email="studio@example.com")
    make_journal(p)
    todays(p)
    q1, top = text(p, ".asked p"), text(p, ".good legend")
    ok(len(q1) > 10 and top.startswith("Three "), "a new page asks something of its own", f"{top} / {q1}")
    p.click("[data-act=jr-ask]")
    q2 = text(p, ".asked p")
    ok(q2 != q1, "and will ask something else if you'd rather", q2)
    p.fill("[data-jr=said]", "Lemon cake, warm.")
    p.wait_for_function("document.querySelector('#jr-state').textContent === 'Saved'")
    audit(p, "a page with its question")
    snap(p, "82-question")
    raw = json.dumps([r["data"] for r in store.rows.get(uid_of("studio@example.com"), {}).values()]) if e2e.sync_now(p) else "no sync"
    ok("Lemon" not in raw and q2[:14] not in raw and raw != "no sync", "the question and the answer are locked with the page")
    tab(p, "journal")
    index(p)
    p.click(".index button")
    p.click("[data-act=jr-over]")
    p.click("[data-act=scrap-tool][data-v=draw]")
    names = p.eval_on_selector_all("[data-act=ink-brush]", "(a) => a.map((e) => e.dataset.v)")
    ok(len(names) == 18 and p.locator("[data-act=ink-color]").count() == 18 and p.locator("[data-act=ink-size]").count() == 4, "18 brushes, 18 colors, 4 sizes", f"{len(names)}")
    audit(p, "the pens")
    colors = ["ink", "berry", "sky", "butter", "ocean", "tomato", "pink", "ink", "grape", "coral", "forest", "sunny", "red", "lilac", "mint", "cocoa", "teal", "sky"]
    for i, (n, c) in enumerate(zip(names, colors)):
        p.evaluate("([n, c]) => { if (!document.querySelector('[data-act=ink-brush]')) document.querySelector('[data-act=pens]').click(); document.querySelector(`[data-act=ink-brush][data-v=${n}]`).click(); document.querySelector(`[data-act=ink-color][data-v=${c}]`).click(); document.querySelector('[data-act=ink-size][data-v=\"9\"]').click(); }", [n, c])
        box = p.locator("#spage").bounding_box()
        box["height"] = min(box["height"], p.locator(".panel").bounding_box()["y"] - box["y"])
        x, y, w = box["x"] + 14 + (i % 2) * box["width"] / 2, box["y"] + 20 + (i // 2) * box["height"] / 9.6, box["width"] / 2 - 34
        p.mouse.move(x, y)
        p.mouse.down()
        for k in range(1, 25):
            p.mouse.move(x + w * k / 24, y + 13 * __import__("math").sin(k / 3.2))
        p.mouse.up()
    lines = p.locator("#spage .inks g[data-key]")
    ok(lines.count() == 18, "every brush leaves a line", str(lines.count()))
    shapes = p.eval_on_selector_all("#spage .inks g[data-key]", "(a) => a.map((g) => g.childElementCount && g.getBBox().width > 20)")
    ok(all(shapes), "and each one can be seen", str(shapes))
    snap(p, "83-brushes")
    p.evaluate("document.querySelector('[data-act=scrap-tool][data-v=erase]').click()")
    box = p.locator("#spage").bounding_box()
    p.mouse.move(box["x"] + 60, box["y"] + 2)
    p.mouse.down()
    p.mouse.move(box["x"] + 60, box["y"] + 70, steps=14)
    p.mouse.up()
    ok(lines.count() < 18, "the eraser takes lines away", str(lines.count()))
    p.evaluate("document.querySelector('[data-act=ink-undo]').click()")
    ok(lines.count() == 18, "and Undo brings them back", str(lines.count()))
    p.evaluate("document.querySelector('[data-act=scrap-tool][data-v=\"\"]').click()")

    def sheet_to(n):
        p.evaluate("document.querySelector('[data-act=scrap-tool][data-v=sticker]').click()")
        p.wait_for_selector(".stickers")
        p.evaluate("(n) => document.querySelector(`[data-act=stick-set][data-v='${n}']`).click()", n)
    sheet_to(3)
    ok(p.locator(".stickers button").count() >= 20, "a sheet of animals", str(p.locator(".stickers button").count()))
    audit(p, "sticker sheet, animals")
    snap(p, "84-animals")
    p.click(".stickers [data-s=fox]")
    p.evaluate("document.querySelector('[data-act=el-color][data-v=sky]').click()")
    ok("#A8D8F9" in p.inner_html(".el.k-sticker.sel"), "a sticker can change color")
    p.evaluate("document.querySelector('[data-act=el-copy]').click()")
    ok(p.locator(".el.k-sticker").count() == 2 and p.locator(".el.k-sticker").last.inner_html().count("#A8D8F9") > 0, "and be copied, color and all")
    sheet_to(16)
    audit(p, "sticker sheet, words")
    snap(p, "85-words")
    p.click(".stickers [data-s=wproud]")
    ok(p.query_selector('.el[aria-label="so proud sticker"] svg.word') is not None, "words are stickers too")
    sheet_to(0)
    p.fill("#f-emo", "hi 🦄 there")
    p.press("#f-emo", "Enter")
    ok("🦄" in p.inner_text(".el.k-sticker.sel") or "🦄" in p.inner_html(".el.k-sticker.sel"), "any emoji works as a sticker")
    p.wait_for_function("document.querySelector('#jr-state').textContent === 'Saved'")
    p.wait_for_timeout(300)
    snap(p, "86-studio-page")
    ok(e2e.sync_now(p) and not p.errors, "it all saves", "; ".join(p.errors))
    q = start(b, "open", email="studio@example.com")
    unlock(q)
    q.click(".index [data-act=jr-open]")
    q.wait_for_selector(".spage .k-sticker")
    ok(q.locator("#spage .inks g[data-key]").count() == 18 and text(q, ".asked p") == q2, "the other device shows the same page", str(q.locator("#spage .inks g[data-key]").count()))
    audit(q, "open Duo, studio page")
    snap(q, "87-open-studio", "open")
    q.context.close()
    p.context.close()


def songs(b, store):
    me = "songs@example.com"
    p = start(b, email=me)
    fake = lambda c: (c.route("https://open.spotify.com/**", lambda r: r.fulfill(body="<p>player</p>", content_type="text/html")), c.route("https://i.scdn.co/**", lambda r: r.fulfill(body='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#7D56CC"/></svg>', content_type="image/svg+xml")))
    fake(p.context)
    tab(p, "pages")
    p.click("[data-act=gallery]")
    p.click('[data-act=leaf-add][data-id="leaf.song"]')
    close(p)
    tab(p, "today")
    p.locator(".mk", has_text="Song of the day").click()
    p.fill(".sheet textarea.words", "https://open.spotify.com/track/aaaaaaaaaaaaaaaaaaaaa1?si=xyz")
    ok(see(p, ".sheet .song", "Song 1"), "pasting a link finds the song", text(p, ".sheet"))
    audit(p, "a song, in its sheet")
    close(p)
    ok(see(p, ".song", "Song of the day") and p.query_selector(".song img") is not None, "today's page shows it, with its cover")
    ok(p.get_attribute(".song a.btn", "href") == "https://open.spotify.com/track/aaaaaaaaaaaaaaaaaaaaa1", "and a button opens it in Spotify")
    ok(p.query_selector("iframe") is None, "nothing loads from Spotify's player until it's asked for")
    p.click("[data-act=song-play]")
    ok("embed/track/aaaaaaaaaaaaaaaaaaaaa1" in p.get_attribute(".song iframe", "src"), "Play opens the little player")
    audit(p, "today with a song playing")
    p.locator(".song").first.scroll_into_view_if_needed()
    snap(p, "88-song-today")
    p.click("[data-act=song-play]")
    uid = uid_of(me)
    ok(e2e.sync_now(p), "it syncs")
    for i, v in enumerate(("Dreams, Fleetwood Mac", "Song 2 https://open.spotify.com/track/aaaaaaaaaaaaaaaaaaaaa2", "Road trip mix https://open.spotify.com/album/aaaaaaaaaaaaaaaaaaaaa3", "Song 4 https://open.spotify.com/track/aaaaaaaaaaaaaaaaaaaaa4")):
        k = f"log.leaf.song.2026-12-2{i + 4}"
        store.rows[uid][k] = {"id": k, "kind": "log", "data": {"leaf": "leaf.song", "day": f"2026-12-2{i + 4}", "v": v}, "deleted": False, "edited_at": store.now(), "synced_at": store.now()}
    ok(e2e.sync_now(p), "more songs arrive from another device")
    p.click(".top [data-act=paige]")
    store.replies.append("Nice.")
    ask(p, "What have I been listening to?")
    see(p, ".said", "Nice")
    sent = json.dumps(store.asked[-1])
    ok("Song 1" not in sent and "spotify" not in sent.lower() and "Dreams, Fleetwood Mac" in sent, "pAIge gets songs that were typed, and nothing that came from Spotify")
    close(p)
    tab(p, "pages")
    p.click('.card[data-id="leaf.song"]')
    ok(p.locator(".songs li").count() == 5 and see(p, ".songs", "Road trip mix"), "the month's songs are in one list", str(p.locator(".songs li").count()))
    p.wait_for_function("document.querySelectorAll('.songs img').length === 4", timeout=8000)
    audit(p, "the songs page")
    p.wait_for_function("!document.querySelector('#toast').textContent", timeout=9000)
    snap(p, "89-songs")
    p.click(".songs ~ *, [data-act=mix]") if False else p.click("[data-act=mix]")
    ok(see(p, ".sheet", "one more step from whoever looks after Almanac") and see(p, ".sheet", "3 songs from those days. 2 aren’t a Spotify song"), "before it's set up, it says so", text(p, ".sheet"))
    close(p)
    store.spot = "off"
    p.click("[data-act=mix]")
    ok(see(p, ".sheet", "can’t see what you listen to"), "then it asks to connect, and says what for")
    audit(p, "playlist, not connected")
    store.spot = "on"
    p.click("[data-act=mix-on]")
    ok(toast(p, "Spotify is connected"), "coming back from Spotify says it worked", text(p, "#toast"))
    tab(p, "pages")
    p.click('.card[data-id="leaf.song"]')
    p.click("[data-act=mix]")
    see(p, ".sheet", "Connected as Kev")
    p.fill("#f-from", "2026-12-25")
    p.fill("#f-to", "2026-12-28")
    ok(see(p, ".sheet", "2 songs from those days") and p.get_attribute("#f-name", "placeholder") == "Dec 25 to Dec 28", "any dates work, for a trip", text(p, ".sheet"))
    p.fill("#f-name", "Cape Cod")
    audit(p, "playlist, ready")
    snap(p, "90-mix")
    p.click("form[data-form=mix] button.btn:not([type=button])")
    ok(see(p, ".won", "Cape Cod, with 2 songs") and store.mixes[-1] == {"action": "playlist", "name": "Cape Cod", "ids": ["track:aaaaaaaaaaaaaaaaaaaaa2", "track:aaaaaaaaaaaaaaaaaaaaa4"]}, "and the playlist is made", str(store.mixes[-1:]))
    audit(p, "playlist made")
    close(p)
    tab(p, "calendar")
    p.click("[data-act=mode][data-v=back]")
    p.click("[data-act=move][data-n='-1']")
    ok(see(p, ".page", "What you listened to") and see(p, ".page", "Song 4"), "the look back has the week's songs")
    audit(p, "look back with songs")
    p.context.close()
    q = start(b, "open", email=me)
    fake(q.context)
    tab(q, "pages")
    q.click('.card[data-id="leaf.song"]')
    audit(q, "open Duo, songs")
    snap(q, "91-open-songs", "open")
    q.context.close()


def night(b, store):
    """After sunset the app turns navy. The new screens have to stay readable there too."""
    p = start(b, email="scrap@example.com", at=NIGHT)
    ok(p.evaluate("document.documentElement.dataset.theme") == "night", "after sunset the night look is on")
    p.click(".top [data-act=paige]")
    store.replies.append("Rest up. Tomorrow’s light.\n```almanac\n" + json.dumps({"do": "idea", "title": "Sleep in"}) + "\n```\n```almanac\n" + json.dumps({"do": "idea", "title": "Slow breakfast"}) + "\n```")
    ask(p, "What should I do tomorrow?")
    see(p, ".offer", "Sleep in")
    p.click(".offer .btn")
    see(p, ".offer.did", "Sleep in")
    low = p.evaluate(CONTRAST, [".said.me > p", ".said .talk p", ".offer span", ".offer.did span", ".offer.did em", ".askbar .sub"])
    ok(not low, "night: the chat's words stand out from what's behind them", str(low))
    audit(p, "night, pAIge")
    snap(p, "90-night-paige")
    close(p)
    unlock(p)
    low = p.evaluate(CONTRAST, [".index b", ".index em", ".index small", ".lf h1"])
    ok(not low, "night: the index is readable", str(low))
    p.click(".index [data-act=jr-open]")
    if p.query_selector("[data-act=jr-over]"):
        p.click("[data-act=jr-over]")
    p.wait_for_selector(".spage .k-sticker")
    tap(p, ".el.k-box")
    low = p.evaluate(CONTRAST, [".k-box .tx", ".panel .chip", ".dock .tool"])
    ok(not low, "night: the scrapbook's words stand out too", str(low))
    audit(p, "night, scrapbook page")
    snap(p, "91-night-scrapbook")
    p.context.close()


# Text against the nearest solid color behind it, by the usual contrast formula. Returns what falls under 4.5 to 1.
CONTRAST = """(sels) => {
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = (s) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const behind = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3] > 0.9) return c; } return rgb(getComputedStyle(document.body).backgroundColor); };
  const out = [];
  for (const s of sels) for (const el of document.querySelectorAll(s)) {
    const a = lum(rgb(getComputedStyle(el).color)), b = lum(behind(el)), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (k < 4.5) out.push(s + ' ' + k.toFixed(2));
  }
  return [...new Set(out)];
}"""


def wait_plan(p, store, uid, good, ms=12000):
    import time
    end = time.time() + ms / 1000
    while time.time() < end:
        if good(store.plans.get(uid, [])):
            return True
        p.wait_for_timeout(250)
    return False


def full_book(store, email):
    """A journal with one very full page and one nearly empty one."""
    rows = json.loads(subprocess.run(["node", os.path.join(ROOT, "tests/fullbook.mjs"), PASS, photo_file(1280, 960)], check=True, capture_output=True, text=True).stdout)
    store.rows[uid_of(email)] = {r["id"]: {"id": r["id"], "kind": r["kind"], "data": r["data"], "deleted": False, "edited_at": store.now(), "synced_at": store.now()} for r in rows}


FINGER = """([steps]) => { const host = document.querySelector('#spage'); for (const [id, type, x, y] of steps) { const on = type === 'pointerdown' ? document.elementFromPoint(x, y) || host : host; on.dispatchEvent(new PointerEvent(type, { pointerId: id, isPrimary: id === 1, pointerType: 'touch', bubbles: true, cancelable: true, clientX: x, clientY: y })); } }"""


def hands(b, store):
    """Dragging on the free page: it follows the finger exactly, nothing else happens meanwhile, and nothing is lost."""
    you = "hands@example.com"
    full_book(store, you)
    p = start(b, "side", email=you)
    unlock(p)
    p.click('.index [data-id="bare-1"]')
    p.wait_for_selector("#spage .el")
    at = lambda sel: p.eval_on_selector(sel, "(e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; }")
    star, near = '[data-el="free"]', lambda a, x, y, by=2: abs(a[0] - x) <= by and abs(a[1] - y) <= by
    touch = lambda *steps: p.evaluate(FINGER, [list(steps)])

    def loose():   # a tap on empty paper puts down whatever was picked
        p.mouse.click(*p.eval_on_selector("#spage", "(e) => { const r = e.getBoundingClientRect(); return [r.x + 8, r.bottom - 8]; }"))
        assert p.locator('.el[aria-pressed="true"]').count() == 0

    lost = []
    for k in range(3):   # a quick move, and a second one that's still going when the first is saved
        s = -1 if k % 2 else 1
        for far, slow in ((14, 0), (60, 90)):
            x, y, _, _ = at(star)
            p.mouse.move(x, y)
            p.mouse.down()
            for i in range(1, 13):
                p.mouse.move(x + s * far * i / 12, y - s * far * i / 14)
                p.wait_for_timeout(slow)
            p.mouse.up()
            if not near(at(star), x + s * far, y - s * far * 12 / 14):
                lost.append((k, far, at(star), x + s * far))
    ok(not lost, "a sticker stays where it's dropped, even if the page is saved while it's held", str(lost))
    ok(saved(p), "and then it's saved")
    end = piece(p, star)

    p.evaluate("() => { window.seen = 0; window.watch = new MutationObserver((l) => { seen += l.filter((m) => m.type === 'childList').length; }); watch.observe(document.querySelector('#app'), { childList: true, subtree: true }); }")
    x, y, w, _ = at(star)
    p.mouse.move(x, y)
    p.mouse.down()
    p.mouse.move(x + 20, y + 20, steps=4)
    p.evaluate("dispatchEvent(new Event('online'))")   # a sync, right in the middle
    p.wait_for_timeout(900)
    held = at(".hand .el")
    ok(p.evaluate("seen") == 0 and p.locator(".el.held").count() == 1, "nothing on the page is redrawn while it's held", str(p.evaluate("seen")))
    ok(near(held, x + 20, y + 20), "it's right under the finger", f"{held} {x} {y} {w}")
    p.mouse.up()
    ok(p.locator(".el.held").count() == 0 and near(at(star), x + 20, y + 20), "and set down there")
    ok(p.evaluate("getComputedStyle(document.querySelector('#frame')).visibility") == "visible" and near(at("#frame .edge"), x + 20, y + 20, 3), "with its handles back around it")

    x, y, w, _ = at(star)   # two fingers: it goes where they go
    touch([1, "pointerdown", x - 20, y], [2, "pointerdown", x + 20, y], [1, "pointermove", x - 60, y - 60], [2, "pointermove", x + 20, y - 60], [2, "pointerup", x + 20, y - 60])
    a = at(".hand .el")
    ok(near(a, x - 20, y - 60, 3) and abs(a[2] / w - 2) < 0.12, "two fingers move it as well as sizing it", f"{a} from {x} {y} {w}")
    touch([1, "pointermove", x - 90, y - 90], [1, "pointerup", x - 90, y - 90])
    ok(near(at(star), x - 50, y - 90, 3), "and the finger that's left carries on", str(at(star)))
    p.click("[data-act=ink-undo]")
    ok(near(at(star), x, y, 3), "one Undo takes the whole gesture back", f"{at(star)} {x} {y}")
    touch([1, "pointerdown", x, y], [1, "pointermove", x + 30, y], [1, "pointercancel", x + 30, y])
    ok(p.locator(".el.held").count() == 0, "a touch the phone takes back lets go")
    x, y, _, _ = at(star)
    touch([1, "pointerdown", x, y], [1, "pointermove", x - 30, y])   # and one it forgets about
    p.wait_for_timeout(60)
    p.mouse.click(*at('[data-el="box1"]')[:2])
    ok(p.locator(".el.held").count() == 0 and p.get_attribute('[data-el="box1"]', "aria-pressed") == "true", "a touch that's never finished doesn't jam the page")
    loose()

    # what's under the finger: the drawing, not the empty corner of the box around it
    p.click("[data-act=scrap-tool][data-v=sticker]")
    p.click(".stickers [data-s=heart]")
    for _ in range(4):
        p.click("[data-act=el-size][data-n='-1']")
    box = p.eval_on_selector("#spage", "(e) => { const r = e.getBoundingClientRect(); return [r.x, r.bottom]; }")
    p.mouse.move(*at('.el[aria-pressed="true"]')[:2])
    p.mouse.down()
    p.mouse.move(box[0] + 40, box[1] - 60, steps=5)
    p.mouse.up()
    p.click("[data-act=scrap-tool][data-v=sticker]")
    p.click(".stickers [data-s=star]")
    for _ in range(4):
        p.click("[data-act=el-size][data-n='1']")
    big = p.evaluate("[...document.querySelectorAll('.k-sticker')].pop().dataset.el")
    heart = p.evaluate("[...document.querySelectorAll('.k-sticker')].slice(-2)[0].dataset.el")
    loose()
    bx, by, bw, bh = at(f'[data-el="{big}"]')
    hx, hy, _, _ = at(f'[data-el="{heart}"]')
    cx, cy = bx - bw * 0.38, by - bh * 0.38   # the star's box covers this spot, but the star doesn't
    p.mouse.move(hx, hy)
    p.mouse.down()
    p.mouse.move(cx, cy, steps=5)
    p.mouse.up()
    loose()
    p.mouse.move(cx, cy)
    p.mouse.down()
    p.mouse.move(cx - 24, cy - 10, steps=5)
    p.mouse.up()
    ok(near(at(f'[data-el="{heart}"]'), cx - 24, cy - 10, 3) and near(at(f'[data-el="{big}"]'), bx, by, 1), "a finger in a big sticker's empty corner takes the small one that's really there", str((cx, cy, at(f'[data-el="{heart}"]'))))
    hx, hy, hw, hh = at(f'[data-el="{heart}"]')
    loose()
    p.mouse.click(hx, hy + hh / 2 + 9)
    ok(p.get_attribute(f'[data-el="{heart}"]', "aria-pressed") == "true", "and a small one can be caught from just beside it", f"{hw} {hh}")
    loose()

    p.click("[data-act=scrap-tool][data-v=draw]")
    r = p.eval_on_selector("#spage", "(e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }")
    line = [[1, "pointermove", r[0] + r[2] / 2 + math.cos(i / 9) * (20 + i / 8), r[1] + r[3] / 2 + math.sin(i / 9) * (20 + i / 8)] for i in range(760)]
    was = p.locator("#spage .inks > g").count()
    touch([1, "pointerdown", *line[0][2:]], *line)
    p.wait_for_timeout(80)
    ok(p.locator("#ink-live path").count() >= 2, "a very long line keeps going")
    touch([1, "pointerup", *line[-1][2:]])
    n = p.locator("#spage .inks > g").count()
    pts = p.evaluate("[...document.querySelectorAll('#spage .inks > g')].slice(%d).reduce((a, g) => a + (g.innerHTML.match(/Q/g) || []).length, 0)" % was)
    ok(n >= was + 2 and pts > 420, "and all of it stays", f"{n} {was} {pts}")
    p.click("[data-act=ink-undo]")
    ok(p.locator("#spage .inks > g").count() == was, "as one thing to undo")
    p.click("[data-act=scrap-tool][data-v='']")
    ok(saved(p), "saved again")

    where = piece(p, star)
    p.reload()
    p.wait_for_selector(".nav")
    unlock(p)
    p.click('.index [data-id="bare-1"]')
    p.wait_for_selector("#spage .el")
    got = piece(p, star)
    ok(all(abs(where[k] - got[k]) < 0.11 for k in ("left", "top", "width", "turn")), "and it's all there after opening the app again", f"{where} {got}")
    ok(not p.errors, "no errors along the way", str(p.errors[:3]))

    p.click("[data-act=jr-index]")   # the very full page: only what changed is touched
    p.click('.index [data-id="full-1"]')
    p.wait_for_selector('#spage [data-el="free"]')
    p.wait_for_function("document.querySelectorAll('#spage .k-photo img').length === 2")
    p.evaluate("() => { window.seen = new Set(); new MutationObserver((l) => l.forEach((m) => { const e = m.target.closest && m.target.closest('[data-key^=el], [data-key^=i]'); if (e && e.closest('#spage')) seen.add(e.dataset.key); })).observe(document.querySelector('#spage'), { childList: true, subtree: true, attributes: true }); }")
    x, y, _, _ = at(star)
    p.mouse.move(x, y)
    p.mouse.down()
    p.mouse.move(x + 30, y - 30, steps=5)
    p.mouse.up()
    p.wait_for_timeout(200)
    ok(p.evaluate("[...seen]") == ["elfree"], "on a full page, only the thing that moved is drawn again", str(p.evaluate("[...seen]"))[:200])
    snap(p, "85-full-page", "side")
    p.context.close()


def order(b, store):
    """Stickers pAIge draws from a description."""
    you, words = "order@example.com", "A corgi with a coffee, in a yellow raincoat"
    p = start(b, email=you)
    make_journal(p)
    todays(p)
    p.fill("textarea.write", "Rained all day. Secret thoughts here.")
    p.click("[data-act=jr-over]")
    p.click("[data-act=scrap-tool][data-v=sticker]")
    ok("Describe your own" in text(p, ".order") and p.locator('[data-act=stick-set][data-v="my"]').count() == 0, "the library offers to have one drawn")
    audit(p, "closed Duo, sticker library")
    p.click(".order")
    ok(p.locator(".tips .chip").count() == 4 and p.locator("#f-want").count() == 1, "it asks what it should be, with a few ideas")
    audit(p, "closed Duo, describe a sticker")
    snap(p, "86-describe")
    p.click(".sheet form[data-form=make] .btn")
    ok(not store.wants, "an empty wish isn't sent")
    store.pace = 0.12
    p.fill("#f-want", words)
    p.keyboard.press("Enter")
    ok(see(p, ".sheet [role=status]", "Drawing"), "Enter sends it, and it shows being drawn")
    n = p.locator(".proof .made > g:last-child > *").count()
    p.wait_for_timeout(400)
    ok(0 < n < p.locator(".proof .made > g:last-child > *").count() < 23, "a shape at a time")
    snap(p, "87-drawing")
    audit(p, "closed Duo, being drawn")
    p.wait_for_selector("[data-act=make-use]", timeout=15000)
    store.pace = 0.004
    ok("Rainy day corgi" in text(p, ".sheet") and p.locator(".proof .made > g:last-child > *").count() == 23, "there it is, by name")
    ok(len(store.wants) == 1 and set(store.wants[0]) == {"want", "tz"} and store.wants[0]["want"] == words, "only the description was sent", str(store.wants))
    ok("39 left today" in text(p, ".sheet"), "with how many are left today")
    audit(p, "closed Duo, a drawn sticker")
    snap(p, "88-drawn")

    p.fill("#f-fix", "Give him a red hat")
    p.click(".sheet form[data-form=make] .btn")
    p.wait_for_selector("[data-act=make-use]")
    ok(store.wants[1]["want"] == "Give him a red hat" and store.wants[1]["was"][0]["name"] == "Rainy day corgi" and len(store.wants[1]["was"]) == 24, "a change sends the drawing along with it")
    ok(p.input_value("#f-fix") == "", "and the box is ready for another")
    p.click("[data-act=make-again]")
    p.wait_for_selector("[data-act=make-use]")
    ok(store.wants[2] == store.wants[1], "Try again asks for the same thing")
    p.click("[data-act=make-use]")
    p.wait_for_selector(".sheet", state="detached")
    ok(p.locator(".el.k-sticker .made").count() == 1 and p.get_attribute(".el.k-sticker", "aria-label") == "Rainy day corgi sticker" and p.get_attribute(".el.k-sticker", "aria-pressed") == "true", "it lands on the page, picked")
    ok(p.locator("[data-act=el-color]").count() == 0 and p.locator("[data-act=el-redraw]").count() == 1, "it can be redrawn instead of recolored")
    audit(p, "closed Duo, my sticker picked")
    snap(p, "89-on-the-page")
    a = piece(p, ".el.k-sticker")
    tap_at = p.eval_on_selector(".el.k-sticker", BOX)
    p.mouse.move(tap_at[0], tap_at[1])
    p.mouse.down()
    p.mouse.move(tap_at[0] + 40, tap_at[1] + 50, steps=5)
    p.mouse.up()
    ok(piece(p, ".el.k-sticker")["left"] > a["left"] + 5, "and dragged like any other")
    p.click("[data-act=el-size][data-n='1']")
    ok(saved(p), "saved")
    mine = store.rows[uid_of(you)]
    for _ in range(60):
        if {"mine", "page"} <= {r["kind"] for r in mine.values()}:
            break
        p.wait_for_timeout(200)
    blob = json.dumps([[r["id"], r["kind"], r["data"]] for r in mine.values()])
    ok(sum(r["kind"] == "mine" for r in mine.values()) == 1 and not re.search(r"corgi|raincoat|coffee|Secret|F2A65A", blob, re.I), "it's kept for next time, and nothing readable about it reaches the database")
    p.reload()
    p.wait_for_selector(".nav")
    unlock(p)
    p.click(".index [data-act=jr-open]")
    p.click("[data-act=jr-over]")
    p.wait_for_selector(".el.k-sticker .made")
    ok(True, "it's still there after opening the app again")

    p.click("[data-act=scrap-tool][data-v=sticker]")
    p.click('[data-act=stick-set][data-v="my"]')
    ok(p.locator(".stickers button").count() == 1 and p.get_attribute(".stickers button", "aria-label") == "Rainy day corgi", "the library keeps it under Yours")
    audit(p, "closed Duo, your stickers")
    snap(p, "90-yours")
    p.click(".stickers button")
    ok(p.locator(".el.k-sticker .made").count() == 2, "to use as often as you like")

    before_ = p.locator(".el.k-sticker .made > g:last-child > *").nth(1).evaluate("(e) => e.closest('.made').outerHTML")
    store.sketches.append("cocoa")
    p.click("[data-act=el-redraw]")
    ok(p.locator("[data-act=make-use]").count() == 0 and p.locator(".proof .made").count() == 1, "one on the page can be changed later")
    audit(p, "closed Duo, change a drawing")
    p.fill("#f-fix", "Just the coffee")
    p.click(".sheet form[data-form=make] .btn")
    p.click("[data-act=make-use]")
    names = p.eval_on_selector_all(".el.k-sticker", "(l) => l.map((e) => e.getAttribute('aria-label'))")
    ok(names == ["Rainy day corgi sticker", "Cocoa mug sticker"], "right where it is, leaving the other one alone", str(names))
    p.click("[data-act=ink-undo]")
    ok(p.locator(".el.k-sticker .made").count() == 2 and "Cocoa" not in str(p.eval_on_selector_all(".el.k-sticker", "(l) => l.map((e) => e.getAttribute('aria-label'))")), "Undo brings the old drawing back")

    p.click("[data-act=scrap-tool][data-v=sticker]")
    p.fill("#f-emo", "capybara")
    ok("Draw “capybara”" in text(p, ".order") and p.locator(".stickers button").count() == 0, "a search that finds nothing offers to draw it")
    p.fill("#f-emo", "corgi")
    ok(p.locator(".stickers button").count() == 1, "and finds the ones that are yours", text(p, ".sheet")[:200])
    p.fill("#f-emo", "capybara")
    store.sketches.append([{"no": "x"}, {"end": True, "left": 30, "error": "I can’t draw that one, but I can draw you something soft."}])
    p.click(".order")
    ok(see(p, ".sheet .err", "something soft") and store.wants[-1]["want"] == "capybara" and p.input_value("#f-want") == "capybara", "a no is said kindly, and the words are still there to change")
    audit(p, "closed Duo, a sticker that wasn't drawn")
    store.sketches.append({"ok": False, "error": "That’s 40 messages and stickers today, which is my limit. I’ll be back tomorrow.", "left": 0})
    p.click(".sheet form[data-form=make] .btn")
    ok(see(p, ".sheet .err", "my limit"), "the daily limit is explained")
    store.sketches.append([{"size": [100, 100], "name": "<img src=x onerror=boom()>", "edge": True}, {"c": [50, 50, 30], "f": "pink"}, {"p": 'M0 0"/><script>boom()</script>', "f": "pink"}, {"t": "<b>hi</b>", "at": [50, 50], "s": 12}])
    p.click(".sheet form[data-form=make] .btn")
    p.wait_for_selector("[data-act=make-use]")
    ok(p.locator(".proof .made > g:last-child > *").count() == 2 and p.locator(".sheet img, .sheet script, .proof b").count() == 0, "anything that isn't a drawing is thrown away")
    store.pace, asks = 0.3, len(store.wants)
    p.click("[data-act=make-again]")
    p.wait_for_selector("[data-act=make-stop]")
    p.wait_for_timeout(700)
    p.click("[data-act=make-stop]")
    p.wait_for_selector("[data-act=make-use]")
    ok(p.locator(".sheet .err").count() == 0 and p.locator(".proof .made > g:last-child > *").count() == 2, "Stop goes back to the one before")
    store.hungup = False
    p.click("[data-act=make-again]")
    p.wait_for_timeout(700)
    p.click(".sheet [data-act=close]")
    p.wait_for_timeout(1500)
    ok(p.query_selector(".sheet") is None and store.hungup, "closing it stops the drawing too")
    store.pace = 0.004

    p.click("[data-act=scrap-tool][data-v=sticker]")
    p.click('[data-act=stick-set][data-v="my"]')
    n = p.locator(".stickers button").count()
    p.click("[data-act=mine-tidy]")
    audit(p, "closed Duo, deleting your stickers")
    p.locator("[data-act=mine-del]").first.click()
    ok(p.locator(".stickers button").count() == n - 1, "old ones can be deleted")
    p.click("#toast [data-act=undo]")
    ok(p.locator(".stickers button").count() == n, "and brought back")
    close(p)
    p.click("[data-act=jr-lock]")
    p.wait_for_selector("#pw")
    ok("corgi" not in p.evaluate("document.querySelector('#app').innerHTML + document.querySelector('#sheet').innerHTML").lower(), "locking the journal puts them away too")
    ok(not p.errors, "no errors along the way", str(p.errors[:3]))
    p.context.close()

    out = phone(b, "open")   # not signed in: the journal works, and drawing says what it needs
    make_journal(out)
    todays(out)
    out.click("[data-act=scrap-tool][data-v=sticker]")
    out.click(".order")
    ok("Sign in" in text(out, ".sheet") and out.locator("#f-want").count() == 0, "signed out, it says to sign in")
    out.context.close()

    for size in ("open", "side", "turned", "fold-side", "split", "iphone", "iphone-side"):
        q = start(b, size, email=you)
        unlock(q)
        q.click(".index [data-act=jr-open]")
        if q.locator("[data-act=jr-over]").count():
            q.click("[data-act=jr-over]")
        q.wait_for_selector(".el.k-sticker .made")
        for k in ("lights", "frame", "beach", "books"):
            store.sketches.append(k)
            q.click("[data-act=scrap-tool][data-v=sticker]")
            if k == "lights":
                audit(q, f"{size}, sticker library")
            q.click(".order")
            if k == "lights":
                audit(q, f"{size}, describe a sticker")
            q.fill("#f-want", k)
            q.click(".sheet form[data-form=make] .btn")
            q.wait_for_selector("[data-act=make-use]")
            if k in ("lights", "frame"):
                audit(q, f"{size}, {k} drawn")
                snap(q, f"91-{k}-{size}", size)
            q.click("[data-act=make-use]")
            q.wait_for_selector(".sheet", state="detached")
            if k == "frame":
                fx, fy, fw, fh = q.eval_on_selector('.el[aria-label^="Wildflower"]', "(e) => [e.getBoundingClientRect()].map((r) => [r.x, r.y, r.width, r.height])[0]")
                low = q.evaluate("(() => { const p = document.querySelector('.panel.over-whole'); return p ? p.getBoundingClientRect().top : document.querySelector('.desk').getBoundingClientRect().bottom; })()") - 14
                others = q.eval_on_selector_all(".el.k-sticker:not([aria-label^=Wild])", "(l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })")
                q.mouse.click(*max(((fx + fw * a / 100, min(fy + fh * b / 100, low)) for a in range(25, 80, 10) for b in range(20, 85, 5)), key=lambda c: min(math.dist(c, o) for o in others)))
                gone = q.locator('.el[aria-pressed="true"]').count() == 0
                fx, fy, fw, fh = q.eval_on_selector('.el[aria-label^="Wildflower"]', "(e) => [e.getBoundingClientRect()].map((r) => [r.x, r.y, r.width, r.height])[0]")   # the page may have grown with the tools gone
                others = q.eval_on_selector_all(".el.k-sticker:not([aria-label^=Wild])", "(l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })")
                q.mouse.click(*max(((fx + fw * a, fy + fh * b / 100) for a in (0.0824, 0.9176) for b in range(20, 85, 5)), key=lambda c: min(math.dist(c, o) for o in others)))
                ok(gone and q.get_attribute('.el[aria-label^="Wildflower"]', "aria-pressed") == "true", f"{size}, the middle of a frame is still paper, and its edge picks it up")
        spots = q.eval_on_selector_all(".el.k-sticker:not([aria-label^=Wild])", "(l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })")
        ok(len({(round(a), round(b)) for a, b in spots}) == len(spots) and min(math.dist(a, b) for i, a in enumerate(spots) for b in spots[:i]) > 30, f"{size}, new ones land where there's room", str(spots))
        audit(q, f"{size}, stickers on the page")
        snap(q, f"92-page-{size}", size)
        for _ in range(4):
            q.click("[data-act=ink-undo]")
        saved(q)
        q.context.close()


def main(b, store):
    which = [a for a in sys.argv[1:] if a != "shots"]
    for name, fn in (("paige", paige), ("reminders", reminders), ("scrap", scrap), ("night", night), ("links", links), ("spotter", spotter), ("flow", flow), ("more", more), ("studio", studio), ("songs", songs), ("hands", hands), ("order", order)):
        if not which or name in which:
            fn(b, store)
    print(f"\npassed {e2e.passed}, failed {len(e2e.failed)}")
    if e2e.failed:
        print("FAILED:\n  " + "\n  ".join(e2e.failed))
        sys.exit(1)


if __name__ == "__main__":
    run(main)
