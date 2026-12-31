"""Fernanda's list, driven in a browser against the stand-in server: icons for every tracker, the journal as a book, and invitations.
   python3 tests/e2e3.py [icons] [book] [invites] [shots]"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e
from e2e import audit, close, index, ok, see, snap, tab, text, todays, toast, uid_of
from e2e2 import PASS, full_book, make_journal, photo_file, saved, start, tap, unlock
from kit import APP, DAY, NIGHT, ROOT, SIZES, run


def row(store, kind, id_, data):
    return {"id": id_, "kind": kind, "data": data, "deleted": False, "edited_at": store.now(), "synced_at": store.now()}


def trackers(store, email):
    """Every kind of tracker as saved by the version before this one, with two weeks colored in."""
    mine = {}
    base = {"leaf.mood": dict(type="mood", name="Mood"), "leaf.sleep": dict(type="sleep", name="Sleep", unit="hours", step=0.5, goal=8), "leaf.gym": dict(type="yes", look="vine", color="mint", name="Gym and mobility"),
            "leaf.art": dict(type="yes", look="doodle", color="", name="Art and creativity"), "leaf.food": dict(type="note", name="Food"), "leaf.water": dict(type="count", color="sky", name="Water", unit="glasses", step=1, goal=8), "leaf.energy": dict(type="scale", name="Energy")}
    vals = {"leaf.mood": ["happy", "calm", "tired", "excited", "soso", "happy", "sad"], "leaf.sleep": [7.5, 8, 6, 9.5, 4, 7, 8], "leaf.gym": [True, None, True, True, None, True, None], "leaf.art": [None, True, True, None, True, None, True],
            "leaf.food": ["Oatmeal, then soup", None, "Tacos", "Pasta at home", None, "Leftovers", "Sushi"], "leaf.water": [6, 8, 3, 5, 7, 8, 2], "leaf.energy": [4, 3, 2, 5, 1, 4, 3]}
    for n, (k, v) in enumerate(base.items()):
        mine[k] = row(store, "leaf", k, {"what": "tracker", "order": n, "made": n, **v})
        for d in range(1, 29):
            x = vals[k][d % 7]
            if x is not None and not (d % 9 == 0):
                mine[f"log.{k}.2026-12-{d:02d}"] = row(store, "log", f"log.{k}.2026-12-{d:02d}", {"leaf": k, "day": f"2026-12-{d:02d}", "v": x})
    store.rows[uid_of(email)] = mine
    return email


def icons(b, store):
    me = trackers(store, "icons@example.com")
    p = start(b, email=me)
    logs = {k: json.dumps(r["data"], sort_keys=True) for k, r in store.rows[uid_of(me)].items() if r["kind"] == "log"}
    see(p, ".marks", "Water")
    ok(p.locator(".marks .stamp").count() == 0 and p.locator(".marks .mk").count() == 7, "trackers saved before this look the way they did")
    tab(p, "pages")
    for leaf in ("leaf.mood", "leaf.sleep", "leaf.gym", "leaf.art", "leaf.food", "leaf.water", "leaf.energy"):
        p.click(f'.card[data-id="{leaf}"]')
        ok(p.locator("[data-act=leaf-art]").count() == 1, f"{leaf} can change its drawings")
        p.click("[data-act=back]")
        p.wait_for_selector(".cards")

    p.click('.card[data-id="leaf.gym"]')
    p.click("[data-act=leaf-art]")
    ok(p.locator(".sheet .swipe .chip").count() == 6 and p.locator(".stamps .stampv").count() == 26, "six sets to pick from, opening on Botanical", str(p.locator(".stamps .stampv").count()))
    names = [x.strip() for x in p.locator(".sheet .swipe .chip").all_inner_texts()]
    ok(names == ["Botanical", "Celestial", "Seasonal", "Cute", "Minimalist", "Everyday"], "the sets she asked for", str(names))
    audit(p, "drawings sheet, closed Duo")
    snap(p, "100-drawings")
    p.click('.stampv[aria-label="Lavender"]')
    p.click('.sheet .picks [data-v=pink]')
    p.check(".sheet input[name=strung]")
    ok(p.locator(".preview .stamp").count() == 7, "a week of it shows as you pick")
    p.click(".sheet form .btn:not(.line):not(.quiet)")
    ok(toast(p, "New drawings") and p.locator(".grid .stamp").count() == 31 and p.locator(".grid .stamp.on").count() == p.locator(".grid .cl:not([aria-label$=blank])").count(), "the month is drawn with them, colored in on the same days")
    audit(p, "a month of lavender")
    snap(p, "101-lavender")
    p.click("#toast [data-act=undo]")
    ok(p.locator(".grid .stamp").count() == 0, "Undo brings the vine back")
    p.click("[data-act=leaf-art]")
    p.click('.stampv[aria-label="Botanical, one of each"]')
    p.click(".sheet form .btn:not(.line):not(.quiet)")
    kinds = p.evaluate("new Set([...document.querySelectorAll('.grid .stamp .st')].map((e) => e.innerHTML)).size")
    ok(kinds >= 24, "one of each puts a different drawing on each day", str(kinds))
    snap(p, "102-botanical-mix")
    p.click("[data-act=back]")

    def pick(leaf, set_name, label, more=None):
        p.click(f'.card[data-id="{leaf}"]')
        p.click("[data-act=leaf-art]")
        p.click(f'.sheet .swipe .chip:has-text("{set_name}")')
        p.click(f'.stampv[aria-label="{label}"]')
        if more:
            p.check(more)
        p.click(".sheet form .btn:not(.line):not(.quiet)")
        p.wait_for_selector(".sheet", state="detached")

    pick("leaf.water", "Everyday", "Drop")
    part = p.locator('.cl[data-day="2026-12-02"] svg svg')
    ok(part.count() == 1, "a drawing for a number fills up partway")
    snap(p, "103-water-drops")
    p.click("[data-act=back]")
    pick("leaf.energy", "Minimalist", "Little heart")
    ok(p.locator(".moods.five .stamp").count() == 5 and "2" in text(p, ".moods.five"), "1 to 5 uses it for its buttons too, with the numbers written")
    p.click('.moods.five [data-v="4"]')
    ok(p.get_attribute('.moods.five [data-v="4"]', "aria-pressed") == "true", "and still logs")
    audit(p, "energy with hearts")
    snap(p, "104-energy")
    p.click("[data-act=back]")
    pick("leaf.sleep", "Cute", "Happy cloud", ".sheet input[name=grid]")
    ok(p.query_selector(".wheel") is None and p.locator(".grid .stamp").count() == 31, "sleep can swap its wheel for a month of drawings")
    fills = p.evaluate("""['2026-12-01', '2026-12-04'].map((d) => document.querySelector(`.cl[data-day="${d}"] .st.on path`).style.fill)""")
    ok(fills[0] != fills[1], "whose color still shows how long the night was", str(fills))
    snap(p, "105-sleep-clouds")
    p.click("[data-act=back]")
    pick("leaf.food", "Cute", "Strawberry")
    ok(p.locator(".diary .who .stamp").count() > 10, "a tracker of words shows it beside each day")
    p.click("[data-act=back]")
    p.click('.card[data-id="leaf.mood"]')
    p.click("[data-act=leaf-art]")
    ok(p.locator(".folks .stampv").count() == 10, "moods have ten characters to choose from")
    audit(p, "who wears the mood")
    snap(p, "106-moods")
    p.click('.folks [data-v=bunny]')
    p.click(".sheet form .btn:not(.line):not(.quiet)")
    p.wait_for_selector(".sheet", state="detached")
    snap(p, "107-bunnies")
    p.click("[data-act=back]")
    audit(p, "pages with new drawings")
    snap(p, "108-pages")
    tab(p, "today")
    ok(p.locator(".marks .stamp").count() == 5, "today's row uses them too", str(p.locator(".marks .stamp").count()))
    audit(p, "today with new drawings")
    p.locator(".marks").scroll_into_view_if_needed()
    snap(p, "109-today")

    tab(p, "calendar")
    p.click("[data-act=deco]")
    p.click('.sheet .swipe .chip:has-text("Seasonal")')
    p.click('.stampv[aria-label="Seasonal, one of each"]')
    audit(p, "decorate the month")
    snap(p, "110-deco")
    p.click(".sheet form .btn:not(.line):not(.quiet)")
    ok(toast(p, "December is decorated") and p.locator(".garland .stamp").count() == 5, "a month can have its own decorations")
    audit(p, "a decorated month")
    snap(p, "111-month")
    p.click("[data-act=move][data-n='1']")
    ok(p.locator(".garland .stamp").count() == 0, "the next month keeps its own")
    p.click("[data-act=deco]")
    p.click('.sheet .swipe .chip:has-text("Celestial")')
    p.click('.stampv[aria-label="Moon and star"]')
    p.click('.sheet .seg [data-v="1"]')
    p.click(".sheet form .btn:not(.line):not(.quiet)")
    p.click("[data-act=move][data-n='1']")
    ok(p.locator(".garland .stamp").count() == 5, "or every month at once")

    ok(e2e.sync_now(p), "it syncs")
    now = {k: json.dumps(r["data"], sort_keys=True) for k, r in store.rows[uid_of(me)].items() if r["kind"] == "log"}
    changed = [k for k in logs if now.get(k) != logs[k]]
    ok(not changed and len(now) == len(logs) + 1, "every day logged before is untouched", str(changed[:4]))
    q = start(b, "open", email=me)
    ok(q.locator(".marks .stamp").count() == 5, "a second device has the same drawings")
    tab(q, "pages")
    audit(q, "open Duo, pages with drawings")
    snap(q, "112-open-pages", "open")
    q.click('.card[data-id="leaf.gym"]')
    audit(q, "open Duo, a month of drawings")
    snap(q, "113-open-month", "open")
    q.click("[data-act=leaf-art]")
    audit(q, "open Duo, drawings sheet")
    snap(q, "114-open-sheet", "open")
    q.context.close()
    for size, at in (("side", DAY), ("iphone", NIGHT)):
        r = start(b, size, email=me, at=at)
        tab(r, "pages")
        r.click('.card[data-id="leaf.gym"]')
        audit(r, f"{size}, a month of drawings")
        snap(r, f"115-{size}-month", size)
        r.context.close()
    p.context.close()


def minutes(p, n, base="2026-12-29T14:30:00-05:00"):
    """Moves the phone's clock on, which is what lets it ask the server again."""
    from datetime import datetime, timedelta
    p.at = getattr(p, "at", datetime.fromisoformat(base)) + timedelta(minutes=n)
    p.clock.set_fixed_time(p.at.isoformat())


def back(p):
    """As if they put the phone down and picked it up again a minute later."""
    minutes(p, 1)
    p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")


def event(p, title, day, time=None, dur=None, repeat=None):
    tab(p, "today")
    p.click(".nav .add")
    p.fill("#f-title", title)
    p.click('.sheet [data-k=cat][data-v=event]')
    p.fill("#f-date", day)
    if time:
        p.fill("#f-time", time)
    if dur:
        p.click(f'.sheet [data-k=dur][data-v="{dur}"]')
    if repeat:
        p.select_option("#f-rep", repeat)


def submit(p):
    p.click(".sheet form[data-form=task] > .btns .btn:not(.line):not(.quiet)")
    p.wait_for_selector(".sheet", state="detached")


def day_of(p, day):
    tab(p, "calendar")
    p.click('[data-act=mode][data-v=month]')
    if not p.query_selector(f'.sq[data-day="{day}"]:not(.out)'):
        p.click("[data-act=move][data-n='1']")
    p.click(f'.sq[data-day="{day}"]')


def invites(b, store):
    her, him = "fern@example.com", "kev@example.com"
    k = start(b, email=him)
    e2e.quick(k, "task", "Dentist on Jan 2 at 6:30pm for 45 min")
    e2e.quick(k, "task", "Buy her a present")
    ok(e2e.sync_now(k), "his planner is synced")
    f = start(b, email=her)
    e2e.quick(f, "task", "Therapy on Jan 2 at 9am")
    event(f, "Date night", "2027-01-02", "19:00", 120)
    ok(see(f, ".sheet", "Invite someone") and see(f, ".sheet", "once they say yes"), "an event can invite someone")
    audit(f, "new event, closed Duo")
    f.click('.sheet [data-k=cat][data-v=chore]')
    ok("Invite someone" not in text(f, ".sheet"), "chores and to-dos don't")
    f.click('.sheet [data-k=cat][data-v=event]')
    f.click("[data-act=guest-add]")
    f.fill("#f-guest", "nobody@example.com")
    f.press("#f-guest", "Enter")
    ok(see(f, ".sheet .err", "Nobody on Almanac") and f.query_selector(".sheet") is not None, "an email that isn't on Almanac is caught right away")
    f.fill("#f-guest", " Kev@example.com ")
    f.click("[data-act=guest-find]")
    ok(see(f, ".sheet .chip[data-act=guest]", "kev@example.com") and f.get_attribute(".chip[data-act=guest]", "aria-pressed") == "true", "his is added")
    ok(see(f, ".sheet", "Not your notes or steps"), "it says what he'll see")
    f.fill("#f-me", "Fernanda")
    f.fill("#f-notes", "the ring is in the drawer")
    f.locator(".chip[data-act=guest]").scroll_into_view_if_needed()
    audit(f, "an event with a guest")
    snap(f, "120-invite")
    submit(f)
    ok(toast(f, "will get the invitation"), "saving says it's on its way", text(f, "#toast"))
    f.wait_for_function("() => true")
    e2e.sync_now(f)
    f.wait_for_timeout(300)
    sent = json.dumps([x for u, x in store.share_asks if u == uid_of(her) and x.get("events")])
    ok("Date night" in sent and "ring is in" not in sent and "Therapy" not in sent, "only the event goes out: no notes, nothing else from her calendar", sent[:300])

    back(k)
    ok(see(k, ".invite", "Fernanda invited you", 8000) and see(k, ".invite", "Saturday, January 2 at 7:00 PM, for 2 hr"), "he's asked, by name", text(k, ".page")[:200])
    ok("Dentist at 6:30 PM" in text(k, ".invite"), "and told what else he has then")
    ok("Therapy" not in text(k, ".page") and "drawer" not in json.dumps(k.evaluate("JSON.parse(localStorage.getItem('almanac.ui')).shared")), "he sees nothing else of hers")
    audit(k, "an invitation")
    snap(k, "121-asked")
    day_of(k, "2027-01-02")
    ok("Date night" not in text(k, ".dayof") and k.query_selector(".invite") is not None, "it isn't on his calendar until he says yes")
    tab(k, "today")
    k.click('.invite [data-act=rsvp][data-v="1"]')
    ok(toast(k, "Date night is on your calendar") and not k.query_selector(".invite"), "one tap says yes")
    day_of(k, "2027-01-02")
    ok("With Fernanda" in k.locator(".dayof .blk", has_text="Date night").inner_text(), "and it's on his calendar")
    audit(k, "his day with her event")
    snap(k, "122-on-his-calendar")
    ok(e2e.sync_now(k) and "Date night" not in json.dumps([r["data"] for r in store.rows[uid_of(him)].values()]), "without being copied into his planner")
    day_of(k, "2027-01-02")
    k.locator(".dayof .blk", has_text="Date night").locator(".open").click()
    ok(see(k, ".sheet", "Fernanda invited you") and not k.query_selector(".sheet form"), "opening it shows whose it is, with nothing to edit")
    audit(k, "her event, opened")
    close(k)
    ok(k.locator(".dayof .blk[data-drag]", has_text="Date night").count() == 0, "he can't drag it")

    back(f)
    day_of(f, "2027-01-02")
    ok(see(f, ".dayof", "With ", 8000), "she sees he's coming", text(f, ".dayof"))
    ok(not any(w in text(f, ".page") + json.dumps(f.evaluate("JSON.parse(localStorage.getItem('almanac.ui')).shared")) for w in ("present", "Dentist")), "and nothing of his")
    f.locator(".dayof .blk", has_text="Date night").locator(".open").click()
    ok("coming" in text(f, ".chip[data-act=guest]"), "the event says so too")
    f.fill("#f-time", "20:00")
    submit(f)
    e2e.sync_now(f)
    f.wait_for_timeout(300)
    back(k)
    ok(see(k, ".bubble", "Fernanda moved Date night", 8000) and see(k, ".bubble", "8:00 PM"), "a new time reaches him, and he's told", text(k, ".page")[:300])
    ok("8:00" in k.locator(".dayof .blk", has_text="Date night").inner_text(), "his calendar has the new time")
    audit(k, "news of a move")
    snap(k, "123-moved")
    k.click("[data-act=news]")
    ok(k.locator(".bubble", has_text="moved").count() == 0, "Got it puts it away")

    # deleting: Undo wins, then it's called off
    day_of(f, "2027-01-02")
    f.locator(".dayof .blk", has_text="Date night").locator(".open").click()
    n = len(store.share_asks)
    f.click(".sheet [data-act=del]")
    f.click("#toast [data-act=undo]")
    e2e.sync_now(f)
    f.wait_for_timeout(300)
    ok(not any(x.get("cancel") for _, x in store.share_asks[n:]), "deleting and undoing doesn't call anything off")
    day_of(f, "2027-01-02")
    f.locator(".dayof .blk", has_text="Date night").locator(".open").click()
    f.click(".sheet [data-act=del]")
    e2e.sync_now(f)
    back(f)
    f.wait_for_timeout(1500)
    back(k)
    ok(see(k, ".bubble", "called off Date night", 8000) and "Date night" not in text(k, ".dayof"), "deleting it takes it off his calendar and tells him", text(k, ".page")[:300])
    snap(k, "124-called-off")
    k.click("[data-act=news]")

    # someone known is one tap; a weekly thing; saying no, and changing his mind
    event(f, "Sunday walk", "2027-01-03", "10:00", repeat="weekly")
    f.click('.chip[data-act=guest]')
    ok(not f.query_selector("#f-me"), "her name is only asked once")
    submit(f)
    e2e.sync_now(f)
    f.wait_for_timeout(300)
    back(k)
    tab(k, "today")
    ok(see(k, ".invite", "Every week, from Sunday, January 3", 8000), "a repeat says how often", text(k, ".invite"))
    k.click('.invite [data-act=rsvp][data-v=""]')
    ok(toast(k, "Fernanda will know you can’t make it") and not k.query_selector(".invite"), "he can say no")
    back(f)
    day_of(f, "2027-01-03")
    ok(see(f, ".dayof", "can’t make it", 8000), "she sees that", text(f, ".dayof"))
    tab(k, "today")
    k.click(".top [data-act=settings]")
    ok(see(k, ".sheet", "You said no to"), "a no can be changed in Settings")
    audit(k, "settings with invitations")
    k.click('.sheet .hist [data-act=rsvp]')
    ok(toast(k, "is on your calendar"), "and is")
    close(k)
    day_of(k, "2027-01-10")
    k.locator(".dayof .blk", has_text="Sunday walk").locator(".tick").click()
    ok(k.locator(".dayof .blk.done", has_text="Sunday walk").count() == 1, "he can tick off his own")
    back(f)
    day_of(f, "2027-01-10")
    ok(f.locator(".dayof .blk.done").count() == 0, "which doesn't tick hers")
    k.locator(".dayof .blk", has_text="Sunday walk").locator(".open").click()
    k.click("[data-act=with-skip]")
    ok("Sunday walk" not in text(k, ".dayof"), "he can skip one week without leaving")
    day_of(k, "2027-01-03")
    ok("Sunday walk" in text(k, ".dayof"), "the other weeks stay")

    # pAIge can read it but not move it; a second phone; signing out
    store.replies.append("Noted.\n```almanac\n" + json.dumps({"do": "move", "id": next(x for x in k.evaluate("JSON.parse(localStorage.getItem('almanac.ui')).shared.got.map((g) => 'with.' + g.owner + '.' + g.id)")[-1:]), "from": "2027-01-03", "date": "2027-01-04", "time": "10:00"}) + "\n```")
    tab(k, "today")
    k.click(".top [data-act=paige]")
    k.fill("#q-paige", "move the walk")
    k.press("#q-paige", "Enter")
    ok(see(k, ".said", "Noted") and k.locator(".offer").count() == 0, "pAIge can't move someone else's event")
    close(k)
    k2 = start(b, "open", email=him)
    ok(see(k2, ".page", "Today") and k2.evaluate("JSON.parse(localStorage.getItem('almanac.ui')).shared.got.length") >= 1, "his other phone gets them too")
    day_of(k2, "2027-01-03")
    ok(see(k2, ".dayof", "With Fernanda", 8000), "on the calendar there")
    audit(k2, "open Duo, his calendar")
    snap(k2, "125-open", "open")
    k2.context.close()
    k.click(".top [data-act=settings]")
    k.click("[data-act=signout]")
    k.wait_for_selector("#f-email")
    ok(k.evaluate("!(JSON.parse(localStorage.getItem('almanac.ui')).shared)"), "signing out clears what others shared from the phone")
    k.context.close()
    f.context.close()


# Where a thing sits on the page, in page units: center, width, height and turn, worked out from what's on screen.
SPOT = """(e) => { const p = document.querySelector('#spage'), k = 1000 / p.clientWidth, t = new DOMMatrix(getComputedStyle(e).transform);
  return { x: e.offsetLeft * k, y: e.offsetTop * k, w: e.offsetWidth * k, h: e.offsetHeight * k, r: Math.round(Math.atan2(t.b, t.a) * 180 / Math.PI) }; }"""
spot = lambda p, sel: p.eval_on_selector(sel, SPOT)
near = lambda a, b, by=4: all(abs(a[k] - b[k]) <= by for k in a)


def drag(p, sel, dx, dy, grip=None):
    """Press, slide, let go. grip is one of the two handles."""
    box = p.locator(grip or sel).first.bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    p.mouse.move(x, y)
    p.mouse.down()
    p.mouse.move(x + dx, y + dy, steps=8)
    p.mouse.up()


def swipe(p, dx):
    box = p.locator(".book .lf").last.bounding_box()
    x, y = box["x"] + box["width"] / 2 - dx / 2, box["y"] + box["height"] * 0.12
    p.evaluate("""([x, y, dx]) => { const at = document.elementFromPoint(x, y), go = (t, x) => at.dispatchEvent(new PointerEvent(t, { pointerId: 5, isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y }));
      go('pointerdown', x); for (let i = 1; i < 6; i++) go('pointermove', x + dx * i / 5); go('pointerup', x + dx); }""", [x, y, dx])


def book(b, store):
    you = "book@example.com"
    # ---- a journal made before the book, with one of everything in it
    pic = photo_file(800, 600)
    old = json.loads(subprocess.run(["node", os.path.join(ROOT, "tests/oldbook.mjs"), PASS, pic], check=True, capture_output=True, text=True).stdout)
    store.rows[uid_of(you)] = {r["id"]: row(store, r["kind"], r["id"], r["data"]) for r in old}
    before = {r["id"]: json.dumps(r["data"], sort_keys=True) for r in old}
    p = start(b, email=you)
    tab(p, "journal")
    ok(p.query_selector(".shutbook .jcover") is not None and see(p, ".box", "Your journal is locked"), "locked, it's a closed book")
    audit(p, "closed book")
    snap(p, "130-locked")
    p.fill("#pw", PASS)
    p.click("form[data-form=unlock] .btn")
    p.wait_for_selector(".book[data-at=cover]", timeout=15000)
    ok(p.query_selector(".nav") is None and p.evaluate("(() => { const r = document.querySelector('.book').getBoundingClientRect(); return r.width === innerWidth && r.height === innerHeight; })()"), "the right passphrase brings up the cover, full screen")
    snap(p, "131-cover")
    index(p)
    ok([x.strip() for x in p.locator(".index b").all_inner_texts()] == ["Beach day", "First page ever."] and p.locator(".index em").all_inner_texts() == ["4", "2"], "it opens to an index of the entries from before, with page numbers", text(p, ".index"))
    ok(p.query_selector("[data-act=jr-new]") is not None and "New Entry" in text(p, ".dock"), "and a New Entry button")
    p.click('.index [data-id="old-1"]')
    ok(p.input_value(".write") == "First page ever.\nIt rained." and p.input_value('input[data-i="2"]') == "Socks", "the oldest page has every word")
    p.click("[data-act=jr-index]")
    p.click('.index [data-id="old-2"]')
    ok(text(p, ".asked p") == "What are you looking forward to?" and p.input_value("[data-jr=said]") == "Lemon cake", "so does the next, question and all")
    p.click("[data-act=jr-over]")
    p.wait_for_function("() => { const i = document.querySelector('.k-photo img'); return i && i.complete && i.naturalWidth === 800; }", timeout=15000)
    want = {".k-tape": (430, 300, 380, 6), '[aria-label="Heart sticker"]': (800, 900, 210, 12), ".k-photo": (420, 500, 520, -4)}
    ok(all(near({k: spot(p, s)[k] for k in "xywr"}, dict(zip("xywr", w))) for s, w in want.items()) and text(p, ".k-text") == "best day ever" and p.locator("#spage .inks g[data-key]").count() == 2, "photo, tape, sticker, words and drawings are all where they were put", str({s: spot(p, s) for s in want}))
    snap(p, "132-old-page")
    audit(p, "a page from before")
    tap(p, ".k-text")
    p.click("[data-act=el-words]")
    p.fill("#f-t", "best day of all")
    p.click(".sheet form .btn")
    ok(text(p, ".k-text") == "best day of all", "the old kind of words can still be changed")
    p.click("[data-act=ink-undo]")
    ok(text(p, ".k-text") == "best day ever", "and Undo puts them back")
    ok(e2e.sync_now(p), "it syncs")
    now = {k: json.dumps(r["data"], sort_keys=True) for k, r in store.rows[uid_of(you)].items()}
    ok(all(now[k] == v for k, v in before.items() if k != "old-2") and not any(r["deleted"] for r in store.rows[uid_of(you)].values()), "looking at old pages changes none of them, and no photo is dropped")

    # ---- a free page: text boxes anywhere
    tab(p, "journal")
    index(p)
    p.click("[data-act=jr-new]")
    ok(p.locator(".ptile").count() == 2, "a new entry is a free page or the day's questions")
    audit(p, "new entry")
    snap(p, "133-new")
    p.click('.ptile[data-v=free]')
    ok(see(p, ".hint", "This page is all yours") and "7" in text(p, ".bbar"), "a free page opens, on the next page of the book", text(p, ".bbar"))
    p.click("[data-act=scrap-tool][data-v=text]")
    ok(see(p, ".aiming", "Tap where you want to write"), "Text asks where")
    audit(p, "choosing where to write")
    s0 = p.locator("#spage").bounding_box()
    p.mouse.click(s0["x"] + 70, s0["y"] + 120)
    r = p.locator("#box-edit").bounding_box()
    ok(p.evaluate("document.activeElement.id") == "box-edit" and abs(r["x"] - s0["x"] - 70) < 6 and abs(r["y"] + r["height"] / 2 - s0["y"] - 120) < 9, "and the writing starts right there, ready to type", f"{r} {s0}")
    ok(p.evaluate("parseFloat(getComputedStyle(document.querySelector('#box-edit')).fontSize)") >= 16, "in letters big enough that an iPhone won't zoom in")
    p.keyboard.type("Plumwhisper: the water was freezing.")
    p.keyboard.press("Enter")
    p.keyboard.type("We went in anyway.")
    a = spot(p, ".k-box")
    ok(a["h"] > 120 and "\n" in p.input_value("#box-edit"), "it grows as it fills", str(a))
    audit(p, "writing in a text box")
    snap(p, "134-writing")
    p.click(".panes [data-act=el-drop]")
    ok(not p.query_selector(".sel") and "freezing.\nWe went" in text(p, ".k-box"), "Done puts it down")
    unit = p.evaluate("document.querySelector('#spage').clientWidth / 1000")
    a = spot(p, ".k-box")
    drag(p, ".k-box", 60, 110)
    c = spot(p, ".k-box")
    ok(near(c, {**a, "x": a["x"] + 60 / unit, "y": a["y"] + 110 / unit}, 6), "it can be dragged straight away, without picking it first", f"{a} -> {c}")
    ok(p.query_selector(".frame .grip.size") is not None and p.evaluate("(() => { const f = document.querySelector('.frame .edge').getBoundingClientRect(), e = document.querySelector('.el.sel').getBoundingClientRect(); return Math.abs(f.left - e.left) < 1.5 && Math.abs(f.bottom - e.bottom) < 1.5; })()"), "with its handles around it")
    snap(p, "135-picked")
    tl = (c["x"] - c["w"] / 2, c["y"] - c["h"] / 2)
    drag(p, None, 40, 70, ".grip.size")
    d = spot(p, ".k-box")
    ok(abs(d["w"] - c["w"] - 40 / unit) < 6 and abs(d["h"] - c["h"] - 70 / unit) < 6 and abs(d["x"] - d["w"] / 2 - tl[0]) < 5 and abs(d["y"] - d["h"] / 2 - tl[1]) < 5, "the corner handle makes it wider and taller, and the other corner stays put", f"{c} -> {d}")
    drag(p, None, -400, 0, ".grip.size")
    f = spot(p, ".k-box")
    fits = p.evaluate("(() => { const t = document.querySelector('.k-box .tx'); return t.scrollHeight <= t.clientHeight + 2 && t.scrollWidth <= t.clientWidth + 2; })()")
    ok(f["w"] < d["w"] and fits, "made narrow, the words wrap and none are hidden", str(f))
    p.click("[data-act=ink-undo]")
    ok(near(spot(p, ".k-box"), d, 5), "Undo takes back the last change", str(spot(p, ".k-box")))
    drag(p, None, 90, 60, ".grip.spin")
    g = spot(p, ".k-box")
    ok(20 < g["r"] < 90, "the top handle turns it", str(g))
    p.click("[data-act=ink-undo]")
    for pane, act, val in (("font", "box-font", "type"), ("ink", "box-ink", "ocean"), ("back", "box-back", "butter")):
        p.click(f"[data-act=box-pane][data-v={pane}]")
        p.click(f"[data-act={act}][data-v={val}]")
    p.click("[data-act=box-pane][data-v=font]")
    p.click('[data-act=box-align][data-v=c]')
    cls = p.get_attribute(".k-box .tx", "class")
    ok("f-type" in cls and "b-note" in cls and "al-c" in cls and "--ocean" in p.get_attribute(".k-box .tx", "style"), "letters, color, what's behind and where they line up can all change", cls)
    audit(p, "a text box, picked")
    snap(p, "136-styled")
    p.click("[data-act=el-drop]")
    p.click("[data-act=scrap-tool][data-v=text]")
    p.mouse.click(s0["x"] + 60, s0["y"] + 60)
    p.click("[data-act=el-drop]")
    ok(p.locator(".k-box").count() == 1, "a box left empty isn't kept")

    # stickers, tape, a photo and a drawing alongside
    p.click("[data-act=scrap-tool][data-v=sticker]")
    ok(see(p, ".sheet h2", "Sticker library") and p.locator("[data-act=stick-set]").count() == 17, "the sticker library has 17 sheets")
    p.fill("#f-emo", "moon")
    names = p.eval_on_selector_all(".stickers button", "(a) => a.map((e) => e.getAttribute('aria-label'))")
    ok(len(names) >= 5 and all("moon" in n.lower() for n in names), "which can be searched", str(names))
    audit(p, "sticker library, searching")
    snap(p, "137-library")
    p.click('.stickers [data-s=crescent]')
    drag(p, ".k-sticker", -70, -40)
    p.click("[data-act=scrap-tool][data-v=sticker]")
    ok(p.locator(".recents button").count() == 1, "and keeps the ones just used at hand")
    close(p)
    p.click("[data-act=scrap-tool][data-v=tape]")
    drag(p, ".k-tape", 30, 150)
    p.set_input_files("#scrap-file", pic)
    p.wait_for_selector(".k-photo img")
    drag(p, ".k-photo", 0, 90)
    p.click("[data-act=scrap-tool][data-v=draw]")
    s0 = p.locator("#spage").bounding_box()
    low = p.locator(".panel").bounding_box()["y"]
    p.mouse.move(s0["x"] + 40, low - 40)
    p.mouse.down()
    p.mouse.move(s0["x"] + 160, low - 60, steps=10)
    p.mouse.up()
    audit(p, "drawing in the book")
    snap(p, "138-draw")
    p.click('[data-act=scrap-tool][data-v=""]')
    p.click("[data-act=jr-page]")
    p.fill("#f-title", "The cold beach")
    p.click(".sheet [data-k=paper][data-v=grid]")
    audit(p, "page settings")
    p.click(".sheet form .btn:not(.quiet)")
    ok(text(p, ".book h1.sr") == "The cold beach" and p.query_selector(".spage.pp-grid") is not None, "a page can have a title and other paper")
    ok(saved(p), "it all saves itself")
    snap(p, "139-page")
    kinds = [".k-box", ".k-sticker", ".k-tape", ".k-photo"]
    here = {k: spot(p, k) for k in kinds}
    line = p.get_attribute("#spage .inks g[data-key] path", "d")

    # ---- closed and opened again, and on another device
    p.reload()
    p.wait_for_selector(".nav")
    unlock(p)
    ok(see(p, ".index", "The cold beach"), "after closing the app, the index has it")
    p.click('.index li:has-text("The cold beach") button')
    p.wait_for_selector(".k-photo img", timeout=15000)
    ok(all(near(spot(p, k), here[k], 3) for k in kinds) and p.get_attribute("#spage .inks g[data-key] path", "d") == line and "f-type" in p.get_attribute(".k-box .tx", "class"), "every piece is exactly where it was", str({k: spot(p, k) for k in kinds}) + str(here))
    ok(e2e.sync_now(p), "it syncs")
    raw = json.dumps([{**r, "edited_at": "", "synced_at": ""} for r in store.rows[uid_of(you)].values()])
    ok(not any(w in raw for w in ("Plumwhisper", "cold beach", "crescent", "grid", "butter")), "the server holds none of it in words: not the text, the title, the stickers or the paper")
    q = start(b, "open", email=you)
    unlock(q)
    ok(see(q, ".front", "This book belongs to") and q.locator(".mdays .on").count() == 3, "open like a book, the index faces a month with the days marked", str(q.locator(".mdays .on").count()))
    audit(q, "open Duo, index")
    snap(q, "140-open-index", "open")
    q.click('.index li:has-text("The cold beach") button')
    q.wait_for_selector(".k-photo img", timeout=15000)
    ok(q.locator(".book .lf").count() == 2 and all(near({k: v for k, v in spot(q, s).items() if k != "h"}, {k: v for k, v in here[s].items() if k != "h"}, 5) for s in kinds), "the other device has both sides, with everything in its place", str({k: spot(q, k) for k in kinds}))
    audit(q, "open Duo, a spread")
    snap(q, "141-open-spread", "open")
    w0 = q.evaluate("document.querySelector('#spage').clientWidth")
    q.click("[data-act=jr-big]")
    ok(q.evaluate("document.querySelector('#spage').clientWidth") > w0 * 1.5, "the free page can have the whole screen")
    snap(q, "142-open-big", "open")
    q.click("[data-act=jr-big]")
    q.click("[data-act=scrap-tool][data-v=sticker]")
    audit(q, "open Duo, sticker library")
    close(q)
    # folding in the middle of it
    q.fill(".ptitle", "The cold, cold beach")
    q.evaluate("document.activeElement.blur()")
    q.set_viewport_size({"width": 466, "height": 678})
    q.wait_for_function("() => document.documentElement.hasAttribute('data-fold')", timeout=6000)
    ok(q.locator(".book .lf").count() == 1 and see(q, ".book h1.sr", "The cold, cold beach"), "folding it keeps the place", text(q, ".book h1.sr"))
    audit(q, "folded in the middle of a page")
    ok(saved(q), "and saves")
    q.context.close()

    # ---- turning pages
    index(p) if p.query_selector(".book") else unlock(p) if see(p, ".box", "locked", 500) else (tab(p, "journal"), index(p))
    p.click('.index [data-id="old-2"]')
    p.wait_for_selector(".write")
    at = lambda: text(p, ".bbar .no")
    seen = [at()]
    for _ in range(2):
        p.click('[data-act=jr-turn][data-n="1"]')
        seen.append(at())
    p.click('[data-act=jr-turn][data-n="-1"]')
    seen.append(at())
    ok(seen == ["4", "5", "6", "5"], "the arrows turn one page at a time", str(seen))
    swipe(p, -160)
    seen = [at()]
    swipe(p, 160)
    seen.append(at())
    ok(seen == ["6", "5"], "so does a swipe", str(seen))
    ok(not p.query_selector(".frame"), "which moves nothing on the page")
    p.click("[data-act=jr-index]")

    # ---- more than one a day, another day, and deleting
    todays(p)
    ok(p.query_selector(".asked") is not None and p.locator("[data-act=jr-over]").count() == 1, "the day's questions are still there")
    p.fill(".write", "Second one today")
    p.click("[data-act=jr-index]")
    ok(p.locator('.index li:has-text("Today")').count() == 2, "a day can have more than one entry", text(p, ".index"))
    todays(p)
    ok(p.input_value(".write") == "Second one today", "asking for today's questions again opens the page that's there")
    p.click("[data-act=jr-index]")
    p.click("[data-act=jr-new]")
    p.fill("#f-day", "2026-12-20")
    p.click('.ptile[data-v=free]')
    p.click("[data-act=jr-index]")
    ok(p.locator(".index li").count() == 4, "a page nobody wrote on isn't kept", str(p.locator(".index li").count()))
    p.click('.index li:has-text("Second one today") button')
    p.click("[data-act=jr-page]")
    p.click(".sheet [data-act=leaf-sure]")
    p.click(".sheet [data-act=jr-delete]")
    ok(toast(p, "Page deleted") and p.locator(".index li").count() == 3, "an entry can be deleted")
    p.click("#toast [data-act=undo]")
    ok(p.wait_for_selector('.index li:has-text("Second one today")') is not None, "and brought back")
    p.click('.index li:has-text("Second one today") button')
    ok(p.input_value(".write") == "Second one today", "whole")

    # ---- the cover
    p.click("[data-act=jr-index]")
    p.click(".dock [data-act=jr-cover]")
    p.fill("#f-t", "Nanda’s book")
    p.click(".sheet [data-k=c][data-v=mint]")
    p.click(".sheet [data-k=p][data-v=dots]")
    p.click('.sheet .stickers [data-s=bow]')
    audit(p, "changing the cover")
    snap(p, "143-cover-sheet")
    p.click(".sheet form > .btns .btn")
    p.click("[data-act=jr-lock]")
    ok(see(p, ".shutbook .plate", "Nanda’s book") and "pt-dots" in p.get_attribute(".shutbook .jcover", "class") and p.locator(".shutbook .onit span").count() == 4, "the cover can be made your own")
    p.context.close()

    # ---- the page turn itself, with motion on
    ctx = b.new_context(viewport={"width": 669, "height": 951}, device_scale_factor=2, has_touch=True, reduced_motion="no-preference", timezone_id="America/New_York", locale="en-US")
    ctx.add_init_script("for (const k of ['width','height']) Object.defineProperty(screen, k, { get: () => ({ width: 466, height: 678 })[k] }); Object.defineProperty(navigator, 'standalone', { get: () => true });")
    m = ctx.new_page()
    m.errors = []
    m.on("pageerror", lambda e: m.errors.append(str(e)))
    m.clock.set_fixed_time(DAY)
    m.goto(APP)
    m.wait_for_selector(".nav")
    e2e.sign_in(m, you)
    e2e.synced(m)
    close(m)
    tab(m, "journal")
    m.fill("#pw", PASS)
    m.click("form[data-form=unlock] .btn")
    m.wait_for_function("document.querySelector('.leafing') && document.getAnimations().length > 1", timeout=15000)
    m.evaluate("document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 330; })")
    turned = m.evaluate("[...document.querySelectorAll('.leafing')].map((e) => getComputedStyle(e).transform)")
    ok(all(t.startswith("matrix3d") for t in turned), "the cover swings open", str(turned))
    snap(m, "144-opening", "open")
    ok(m.locator("#app .index").count() == 1 and m.evaluate("document.querySelectorAll('.turning [id]:not(pattern), .turning [data-act]').length") == 0, "the picture of the page that turns can't be tapped")
    m.evaluate("document.getAnimations().forEach((a) => a.play())")
    m.wait_for_selector(".turning", state="detached", timeout=5000)
    m.click('.index [data-id="old-2"]')
    m.wait_for_function("document.querySelector('.strip') && document.getAnimations().length > 1")
    m.evaluate("document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 250; })")
    snap(m, "145-turning", "open")
    m.evaluate("document.getAnimations().forEach((a) => a.play())")
    for _ in range(6):   # faster than the pages can turn
        m.evaluate("document.querySelector('[data-act=jr-turn][data-n=\"1\"], .bbar [data-act=jr-new]').click()")
        if m.query_selector(".sheet"):
            close(m)
    m.wait_for_selector(".turning", state="detached", timeout=5000)
    ok(m.locator(".turning").count() == 0 and not m.errors, "turning quickly leaves nothing behind", str(m.errors))
    m.click("[data-act=jr-shut]")
    m.wait_for_selector(".nav", timeout=6000)
    ok(m.query_selector(".book") is None and m.query_selector(".t-today[aria-current]") is not None, "closing it swings the cover shut and goes back to Today")
    ctx.close()

    # ---- a finger carries the page, with real touches: the page under the finger is swapped for its picture partway
    for size, dx in (("open", 300), ("fold", 300), ("side", 380)):
        ctx = b.new_context(viewport=dict(zip(("width", "height"), SIZES[size])), device_scale_factor=2, has_touch=True, reduced_motion="no-preference", timezone_id="America/New_York", locale="en-US")
        ctx.add_init_script("for (const k of ['width','height']) Object.defineProperty(screen, k, { get: () => ({ width: 466, height: 678 })[k] }); Object.defineProperty(navigator, 'standalone', { get: () => true });")
        m = ctx.new_page()
        m.errors = []
        m.on("pageerror", lambda e: m.errors.append(str(e)))
        m.clock.set_fixed_time(DAY)
        m.goto(APP)
        m.wait_for_selector(".nav")
        e2e.sign_in(m, you)
        e2e.synced(m)
        close(m)
        tab(m, "journal")
        m.evaluate("() => { window.seen = []; new MutationObserver(() => { const b = document.querySelector('.book'), a = b && b.dataset.at; if (a && seen[seen.length - 1] !== a) seen.push(a); }).observe(document.querySelector('#app'), { childList: true, subtree: true, attributes: true }); }")
        m.fill("#pw", PASS)
        m.click("form[data-form=unlock] .btn")
        m.wait_for_selector(".book[data-at=index]", timeout=15000)
        ok(m.evaluate("seen") == ["cover", "index"], f"{size}: the cover comes first, with no blank page before it", str(m.evaluate("seen")))
        m.wait_for_selector(".turning", state="detached", timeout=5000)
        touch = ctx.new_cdp_session(m)
        w, h = SIZES[size]
        y, x = h * 0.72, w * 0.78 if size != "side" else w * 0.7

        def finger(kind, at_x):
            touch.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if kind == "touchEnd" else [{"x": at_x, "y": y, "id": 1}]})
            m.wait_for_timeout(28)

        def carry(start, by, slow=True):
            finger("touchStart", start)
            for i in range(1, 11 if slow else 5):
                finger("touchMove", start + by * i / (10 if slow else 4))
            if slow:   # held still before letting go, so it isn't a flick
                for _ in range(9):
                    finger("touchMove", start + by)
        spot_of = lambda: m.evaluate("(() => { const a = document.getAnimations().filter((x) => x.effect.target.classList.contains('strip')); return a.length ? [a[0].playState, Math.round(a[0].currentTime)] : null; })()")
        carry(x, -dx * 0.3)
        a = spot_of()
        ok(a and a[0] == "paused" and a[1] > 20, f"{size}: a page follows the finger", str(a))
        snap(m, f"146-{size}-held", size)
        carried = m.evaluate("document.querySelector('.book').dataset.at")
        finger("touchEnd", 0)
        m.wait_for_selector(".turning", state="detached", timeout=4000)
        ok(carried == "page" and m.query_selector(".book[data-at=index]") is not None, f"{size}: let go early, it falls back", str(carried))
        carry(x, -dx * 0.85)
        b2 = spot_of()
        ok(b2 and b2[1] > a[1], f"{size}: further across, it's further over", f"{a} {b2}")
        finger("touchEnd", 0)
        m.wait_for_selector(".turning", state="detached", timeout=4000)
        ok(m.query_selector(".book[data-at=page]") is not None, f"{size}: carried far enough, it turns")
        carry(w * 0.2, dx * 0.4, slow=False)   # a quick flick back
        finger("touchEnd", 0)
        m.wait_for_selector(".turning", state="detached", timeout=4000)
        ok(m.query_selector(".book[data-at=index]") is not None, f"{size}: a flick is enough too")
        m.click("[data-act=jr-new]")
        m.click('.ptile[data-v=free]')
        m.wait_for_selector(".turning", state="detached", timeout=5000)
        name = m.evaluate("document.querySelector('.fpage').dataset.key")
        y = h * 0.9 if size == "side" else h * 0.8
        carry(w * 0.55 if size != "side" else w * 0.2, dx * 0.12)
        finger("touchEnd", 0)
        m.wait_for_selector(".turning", state="detached", timeout=4000)
        ok(m.evaluate("(document.querySelector('.fpage') || { dataset: {} }).dataset.key") == name, f"{size}: a new blank page isn't lost by starting to turn it and changing your mind")
        ok(not m.errors, f"{size}: no errors from any of that", str(m.errors))
        ctx.close()

    # ---- every screen
    for size in SIZES:
        r = start(b, size, email=you, at=NIGHT if size == "split" else DAY)
        unlock(r)
        audit(r, f"{size}, index")
        snap(r, f"150-{size}-index", size)
        r.click('.index [data-id="old-2"]')
        audit(r, f"{size}, writing page")
        if r.query_selector("[data-act=jr-over]"):
            r.click("[data-act=jr-over]")
        r.wait_for_selector("#spage")
        audit(r, f"{size}, free page")
        fit = r.evaluate("(() => { const a = document.querySelector('#spage').getBoundingClientRect(), l = document.querySelector('.fpage').getBoundingClientRect(); return a.width > 150 && a.right <= l.right + 1 && a.top <= l.top + 1 && a.bottom >= l.bottom - 1 && a.width >= l.width - 74; })()")
        ok(fit, f"{size}: the free page is paper right to its edges")
        r.click("[data-act=scrap-tool][data-v=text]")
        s0 = r.locator("#spage").bounding_box()
        r.mouse.click(s0["x"] + 60, s0["y"] + 130)
        r.keyboard.type("Hello from " + size)
        audit(r, f"{size}, writing in a box")
        r.click(".panes [data-act=box-pane][data-v=back]")
        audit(r, f"{size}, a box picked")
        snap(r, f"151-{size}-box", size)
        r.click("[data-act=el-del]")
        r.click("[data-act=scrap-tool][data-v=draw]")
        audit(r, f"{size}, drawing")
        r.click('[data-act=scrap-tool][data-v=""]')
        r.click("[data-act=jr-page]")
        audit(r, f"{size}, page settings")
        close(r)
        r.context.close()


def moving(b, email, size="fold", at=DAY):
    """A signed-in phone with animation on, unlike the others."""
    ctx = b.new_context(viewport=dict(zip(("width", "height"), SIZES[size])), device_scale_factor=2, has_touch=True, reduced_motion="no-preference", timezone_id="America/New_York", locale="en-US")
    ctx.add_init_script("for (const k of ['width','height']) Object.defineProperty(screen, k, { get: () => ({ width: 466, height: 678 })[k] }); Object.defineProperty(navigator, 'standalone', { get: () => true });")
    m = ctx.new_page()
    m.errors = []
    m.on("pageerror", lambda e: m.errors.append(str(e)))
    m.clock.set_fixed_time(at)
    m.goto(APP)
    m.wait_for_selector(".nav")
    e2e.sign_in(m, email)
    e2e.synced(m)
    close(m)
    m.wait_for_selector(".leaving", state="detached")
    return m


def lively(b, store):
    """The flourishes, and coloring in with a finger."""
    me = trackers(store, "lively@example.com")
    mine = store.rows[uid_of(me)]
    for i, (t, at, done) in enumerate((("Stretch", 540, True), ("Groceries", 660, True), ("Call Mom", 900, False))):
        mine[f"k{i}"] = row(store, "task", f"k{i}", {"title": t, "date": "2026-12-29", "time": at, "dur": 30, "cat": "care", "repeat": "", "made": i, "done": done})
    m = moving(b, me)
    touch = m.context.new_cdp_session(m)
    box = lambda sel: m.eval_on_selector(sel, "(e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }")
    label = lambda leaf: m.get_attribute(f'.mk[data-id="{leaf}"]', "aria-label")
    done = lambda leaf: m.get_attribute(f'.mk[data-id="{leaf}"]', "aria-checked") == "true" or ": Done" in label(leaf)
    clear = lambda: (m.wait_for_selector("#coloring", state="detached", timeout=6000), m.wait_for_function("!document.querySelector('#flair > i, .overdraw, .crayon')", timeout=6000))

    def finger(kind, x=0, y=0):
        touch.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if kind in ("touchEnd", "touchCancel") else [{"x": x, "y": y, "id": 1}]})
        m.wait_for_timeout(14)

    def pick_up(leaf):   # a swipe that starts on the little drawing
        m.eval_on_selector(f'.mk[data-id="{leaf}"]', "(e) => e.scrollIntoView({ block: 'center' })")
        m.wait_for_timeout(120)
        x, y, w, h = box(f'.mk[data-id="{leaf}"] .art')
        finger("touchStart", x + w / 2 - 8, y + h / 2)
        for i in range(1, 5):
            finger("touchMove", x + w / 2 - 8 + i * 6, y + h / 2)
        m.wait_for_selector(".colorbox")
        m.wait_for_timeout(240)
        return box(".pic svg")

    def scribble(c, strokes, top=0.08, gap=0.09):
        for k in range(strokes):
            for i in range(1, 7):
                if not m.query_selector(".pic .overdraw") or m.query_selector("#flair i"):
                    return k
                f = i / 6 if k % 2 == 0 else 1 - i / 6
                finger("touchMove", c[0] + c[2] * (0.04 + 0.92 * f), c[1] + c[3] * (top + (k + f * (1 if k % 2 == 0 else 0)) * gap))
        return strokes

    ok("Swipe across" in text(m, ".tryit"), "it says you can swipe to color")
    c = pick_up("leaf.art")
    ok(c[2] > 120 and not done("leaf.art"), "a swipe over a drawing picks it up, bigger", str(c))
    inside = m.evaluate("(() => { const r = document.querySelector('.colorbox').getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })()")
    ok(inside, "all of it on the screen")
    scribble(c, 3)
    ok(m.evaluate("document.querySelector('.overdraw .line').getAttribute('d').length") > 60 and not done("leaf.art"), "color comes through under the finger, and a few strokes aren't enough")
    snap(m, "160-coloring")
    used = scribble(c, 12, top=0.3)
    ok(used < 12 and m.locator("#flair i").count() > 5, "covering it finishes it, with a few stars", str(used))
    finger("touchEnd")
    clear()
    ok(done("leaf.art") and m.locator(".tryit").count() == 0, "it's filled in for the day, and the tip goes away")
    m.wait_for_selector(".sheet .bigmk")
    ok("What did you make?" in text(m, ".sheet") and "Save" in text(m, ".sheet .btns"), "and it asks what you made")
    m.click(".sheet [data-act=close]")
    m.wait_for_selector(".sheet", state="detached")
    m.eval_on_selector('.mk[data-id="leaf.gym"]', "(e) => e.click()")
    ok(done("leaf.gym"), "the next tap still counts")
    m.wait_for_selector('.mk[data-id="leaf.gym"] .overdraw', timeout=2000)
    ok(m.locator('.mk[data-id="leaf.gym"] .overdraw').count() == 1 and m.locator('.mk[data-id="leaf.gym"] .crayon').count() == 1, "a tap colors itself in")
    snap(m, "161-tapped")
    clear()
    m.eval_on_selector('.mk[data-id="leaf.gym"]', "(e) => e.click()")
    ok(not done("leaf.gym") and m.locator(".overdraw").count() == 0, "and another takes it back")

    c = pick_up("leaf.water")
    scribble(c, 1)
    finger("touchEnd")
    m.wait_for_timeout(500)
    ok(m.query_selector(".colorbox") is not None, "lifting the finger leaves it there for the next stroke")
    m.mouse.click(12, 12 if c[1] > 60 else 660)
    m.wait_for_selector("#coloring", state="detached", timeout=4000)
    ok(label("leaf.water") == "Water", "a tap beside it puts it back uncolored")
    x, y, w, h = box('.mk[data-id="leaf.gym"] .art')
    finger("touchStart", x + w / 2, y + h / 2)
    for i in range(1, 6):
        finger("touchMove", x + w / 2 + i, y + h / 2 - i * 12)
    ok(m.query_selector("#coloring") is None, "going up or down is still scrolling")
    finger("touchEnd")

    c = pick_up("leaf.energy")
    for k in range(14):
        if text(m, ".colorbox p").startswith("3"):
            break
        for i in range(1, 7):
            f = i / 6 if k % 2 == 0 else 1 - i / 6
            finger("touchMove", c[0] + c[2] * (0.04 + 0.92 * f), c[1] + c[3] * (0.08 + (k + (f if k % 2 == 0 else 1 - f)) * 0.085))
            if text(m, ".colorbox p").startswith("3"):
                break
    ok(text(m, ".colorbox p") == "3 of 5", "a 1 to 5 goes up as more of it is covered", text(m, ".colorbox p"))
    snap(m, "162-energy")
    finger("touchEnd")
    clear()
    ok(label("leaf.energy") == "Energy: 3 of 5", "and stays where you stop", label("leaf.energy"))
    c = pick_up("leaf.water")
    scribble(c, 14)
    finger("touchEnd")
    clear()
    ok(label("leaf.water") == "Water: 1 glass", "coloring the mug adds a glass", label("leaf.water"))
    ok(not m.errors, "no errors from coloring", str(m.errors))

    # ---- things landing
    m.evaluate("scrollTo(0, 0)")
    m.click("[data-act=new]")
    m.fill("#f-title", "Movie night")
    m.evaluate("[...document.querySelectorAll('.sheet .chip')].find((c) => /event/i.test(c.textContent)).click(); const e = document.querySelector('.sheet [name=time]'); e.value = '12:30'; e.dispatchEvent(new Event('input', { bubbles: true }))")
    m.evaluate("document.querySelector('.sheet form').requestSubmit()")
    m.wait_for_function("document.querySelectorAll('#flair .ring').length === 1 && document.querySelectorAll('#flair > i').length > 10", timeout=3000)
    ok(True, "an event lands with a ring and stars")
    snap(m, "163-event")
    clear()
    m.fill("#q-task", "Buy stamps")
    m.keyboard.press("Enter")
    m.wait_for_function("document.querySelectorAll('#flair > i').length > 3", timeout=3000)
    ok(m.locator("#flair .ring").count() == 0, "a to-do gets a smaller one")
    clear()
    m.evaluate("[...document.querySelectorAll('.blk .tick[aria-checked=false]')].slice(1).forEach((t) => t.click())")
    m.wait_for_timeout(300)
    clear()
    m.evaluate("document.querySelector('.blk .tick[aria-checked=false]').scrollIntoView({ block: 'center' })")
    m.click(".blk .tick[aria-checked=false]")
    m.wait_for_timeout(300)
    ok(m.locator("#flair > i").count() >= 24, "finishing the last thing brings down a whole skyful", str(m.locator("#flair > i").count()))
    snap(m, "164-all-done")
    clear()

    # ---- pop-ups: only they move
    for size in ("fold", "open", "side"):
        q = m if size == "fold" else moving(b, me, size)
        q.evaluate("scrollTo(0, 260)")
        q.wait_for_timeout(100)
        was = q.evaluate("[Math.round(document.querySelector('.page').getBoundingClientRect().top), Math.round(document.querySelector('.nav').getBoundingClientRect().top)]")
        q.evaluate("() => { window.tops = new Set(); window.on = true; const f = () => { tops.add([Math.round(document.querySelector('.page').getBoundingClientRect().top), Math.round(document.querySelector('.nav').getBoundingClientRect().top)].join()); if (on) requestAnimationFrame(f); }; f(); document.querySelector('[data-act=paige]').click(); }")
        q.wait_for_timeout(450)
        q.evaluate("document.querySelector('.sheet [data-act=close]').click()")
        q.wait_for_selector(".leaving", state="detached")
        q.wait_for_timeout(60)
        tops = q.evaluate("(on = false, [...tops])")
        ok(tops == [",".join(map(str, was))], f"{size}: opening and closing a pop-up never moves the page behind it", f"{was} {tops}")
        ok(q.locator(".leaving").count() == 0 and not q.errors, f"{size}: and nothing is left over", str(q.errors))
        if q is not m:
            q.context.close()
    for t in ("calendar", "pages", "today"):
        tab(m, t)
        m.wait_for_function("document.getAnimations().every((a) => a.playState !== 'running' || !a.effect.target || !a.effect.target.closest('.page'))")
        audit(m, f"closed Duo, {t} after it slides in")
    ok(not m.errors, "no errors along the way", str(m.errors))
    m.context.close()

    # ---- with reduced motion on, it all still works, standing still
    r = start(b, email=me)
    r.eval_on_selector('.mk[data-id="leaf.skin"], .mk[data-id="leaf.gym"]', "(e) => { e.scrollIntoView({ block: 'center' }); }")
    x, y, w, h = r.eval_on_selector('.mk[data-id="leaf.gym"] .art', "(e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }")
    r.mouse.move(x + 5, y + 20)
    r.mouse.down()
    r.mouse.move(x + 40, y + 20, steps=4)
    c = r.eval_on_selector(".pic svg", "(e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }")
    for k in range(12):
        if not r.query_selector(".pic .overdraw"):
            break
        r.mouse.move(c[0] + c[2] * (0.95 if k % 2 == 0 else 0.05), c[1] + c[3] * (0.06 + k * 0.085), steps=8)
    r.mouse.up()
    r.wait_for_selector("#coloring", state="detached", timeout=4000)
    ok(r.get_attribute('.mk[data-id="leaf.gym"]', "aria-checked") == "true" and r.locator("#flair > i").count() == 0, "with reduced motion, coloring works and nothing flies about")
    r.context.close()


class Fingers:
    """Real touches, the way the phone sends them: the browser may scroll with them or take them back, as it would there."""
    def __init__(self, p):
        self.p, self.c = p, p.context.new_cdp_session(p)

    def send(self, kind, *at):
        self.c.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(at)]})
        self.p.wait_for_timeout(12)

    def drag(self, a, b, n=12, hold=0):
        self.send("touchStart", a)
        for k in range(1, n + 1):
            self.send("touchMove", (a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n))
        self.p.wait_for_timeout(hold)
        self.send("touchEnd")
        self.p.wait_for_timeout(60)

    def pinch(self, at, wide, to, end=None, n=12):
        """Two fingers, level with each other, going from wide apart to to."""
        end = end or at
        spot = lambda k: [(at[0] + (end[0] - at[0]) * k / n + s * (wide + (to - wide) * k / n) / 2, at[1] + (end[1] - at[1]) * k / n) for s in (-1, 1)]
        self.send("touchStart", spot(0)[0])
        self.send("touchStart", *spot(0))
        for k in range(1, n + 1):
            self.send("touchMove", *spot(k))
        self.send("touchEnd")
        self.p.wait_for_timeout(120)


MID = "(e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }"
# How far a thing is from the line of writing that starts with some words, in parts of the page's width.
BESIDE = """([sel, words]) => { const t = document.querySelector('textarea.write'), i = t.value.indexOf(words), g = document.createElement('div'), st = getComputedStyle(t); for (const k of ['font', 'lineHeight', 'letterSpacing', 'padding', 'border', 'boxSizing']) g.style[k] = st[k];
  Object.assign(g.style, { position: 'fixed', left: 0, top: 0, visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', width: t.offsetWidth + 'px' }); g.innerHTML = '<span></span><b></b>'; g.firstChild.textContent = t.value.slice(0, i); g.lastChild.textContent = '|'; document.body.append(g);
  const y = g.lastChild.getBoundingClientRect().top + t.getBoundingClientRect().top; g.remove(); const r = document.querySelector(sel).getBoundingClientRect(), w = document.querySelector('.spage').clientWidth; return (r.y + r.height / 2 - y) / w; }"""


def anywhere(b, store):
    """Both pages are free: things go on either, over the fold, and stay by the words they were put next to. And one day can take more pages."""
    you = "anywhere@example.com"
    p = start(b, email=you)
    make_journal(p)
    todays(p)
    lines = ["First we drove up north and it took all morning because of the snow on the road.", "Then lunch at the place with the red door, and the soup was so good I had two.", "Zebra crossing was the funniest part of the day."]
    p.fill("textarea.write", "\n".join(lines))
    f = Fingers(p)
    mid = lambda q, sel: q.eval_on_selector(sel, MID)

    # ---- the writing side, on a closed phone
    ok(p.query_selector("#spage") is None and p.locator(".dock [data-act=scrap-tool]").count() == 4, "the tools are there on the writing page too")
    p.click("[data-act=scrap-tool][data-v=sticker]")
    p.click(".stickers [data-s=heart]")
    ok(p.query_selector("#wpage .k-sticker.sel") is not None, "a sticker goes on the writing page")
    audit(p, "closed, a sticker picked on the writing page")
    a = mid(p, ".k-sticker")
    y = p.evaluate("(() => { const r = document.querySelector('textarea.write').getBoundingClientRect(); return r.y; })()")
    f.drag(a, (330, a[1] - 60))
    c = mid(p, ".k-sticker")
    ok(abs(c[0] - 330) < 3 and abs(c[1] - a[1] + 60) < 3, "and drags with a real finger", f"{a} {c}")
    # put it beside the line about the zebra
    f.drag(mid(p, ".k-sticker"), (300, 430))
    p.evaluate("document.querySelector('.lf.flow').scrollTop = 190")
    p.wait_for_timeout(80)
    x, y = mid(p, ".k-sticker")
    f.drag((x, y), (300, y - p.evaluate(BESIDE, [".k-sticker", "Zebra"]) * 450 + 12))
    near = p.evaluate(BESIDE, [".k-sticker", "Zebra"])
    ok(abs(near) < 0.08, "it goes beside a line of the writing", str(near))
    p.mouse.click(60, 300)   # the words under everything can still be reached
    p.evaluate("(() => { const t = document.querySelector('textarea.write'); t.focus(); t.setSelectionRange(0, 0); })()")
    ok(p.evaluate("document.activeElement.classList.contains('write')"), "the writing under it still works")
    p.keyboard.type("Woke up early.\n\n\n")
    ok(abs(p.evaluate(BESIDE, [".k-sticker", "Zebra"]) - near) < 0.012, "writing more above it moves it down with its line", f"{near} {p.evaluate(BESIDE, ['.k-sticker', 'Zebra'])}")
    p.evaluate("(() => { const t = document.querySelector('textarea.write'); t.setSelectionRange(0, 17); })()")
    p.keyboard.press("Delete")
    ok(abs(p.evaluate(BESIDE, [".k-sticker", "Zebra"]) - near) < 0.012, "and taking it out moves it back")
    p.click("[data-act=scrap-tool][data-v=text]")
    p.evaluate("document.querySelector('.lf.flow').scrollTop = 0")
    r = p.locator("textarea.write").bounding_box()
    p.touchscreen.tap(120, r["y"] + 30)
    ok(p.evaluate("document.activeElement.id") == "box-edit" and p.query_selector("#wpage .k-box") is not None, "words can go right on top of the writing")
    p.keyboard.type("oh yes")
    snap(p, "160-on-the-words")
    p.click("[data-act=el-drop]")
    p.click("[data-act=scrap-tool][data-v=draw]")
    f.drag((60, 110), (300, 130))
    ok(p.locator("#wpage .inks g[data-key] path").count() == 1 and not p.query_selector(".panel"), "a line can be drawn there, and the pens get out of the way")
    p.click("[data-act=pens]")
    ok(p.query_selector(".panel .pens") is not None, "until they're asked for")
    p.click('[data-act=scrap-tool][data-v=""]')
    ok(saved(p) and e2e.sync_now(p), "it saves and syncs")

    # ---- the same page, open
    q = start(b, "open", email=you)
    unlock(q)
    q.click(".index [data-act=jr-open]")
    q.wait_for_selector("#wpage .k-sticker")
    ok(abs(q.evaluate(BESIDE, [".k-sticker", "Zebra"]) - near) < 0.012, "on a screen where the words wrap differently, it's still beside the same line", f"{near} {q.evaluate(BESIDE, ['.k-sticker', 'Zebra'])}")
    audit(q, "open, both pages in use")
    snap(q, "161-open-words", "open")
    g = Fingers(q)
    heart = q.get_attribute(".k-sticker", "data-el")
    H = f'[data-el="{heart}"]'
    g.drag(mid(q, H), (500, 600))
    ok(q.query_selector(f"#spage {H}") is not None and abs(mid(q, H)[0] - 500) < 2, "it can be carried across the fold", str(mid(q, H)))
    g.drag(mid(q, H), (330, 640))
    tw = f'[data-twin="{heart}"]'
    a, c = mid(q, H), mid(q, tw)
    ok(abs(a[0] - c[0]) < 1.5 and abs(a[1] - c[1]) < 1.5 and abs(a[0] - 330) < 2, "and left lying over it, on both pages", f"{a} {c}")
    snap(q, "162-over-the-fold", "open")
    q.mouse.click(560, 300)
    a = mid(q, H)
    q.evaluate("document.querySelector('#wpage').style.height = '1400px'; document.querySelector('.lf.flow').scrollTop = 90")
    q.wait_for_timeout(80)
    a, c = mid(q, H), mid(q, tw)
    ok(abs(a[1] - c[1]) < 1.5, "the halves stay together when one page is scrolled", f"{a} {c}")
    q.evaluate("document.querySelector('.lf.flow').scrollTop = 0")
    q.click("[data-act=scrap-tool][data-v=draw]")
    n = q.locator("#wpage .inks > g").count(), q.locator("#spage .inks > g").count()
    g.drag((150, 760), (540, 700))
    ok((q.locator("#wpage .inks > g").count(), q.locator("#spage .inks > g").count()) == (n[0] + 1, n[1] + 1), "a line can be drawn across the fold")
    snap(q, "163-drawn-across", "open")
    q.click("[data-act=scrap-tool][data-v=erase]")
    q.wait_for_timeout(50)
    g.drag((520, 640), (520, 760))
    ok((q.locator("#wpage .inks > g").count(), q.locator("#spage .inks > g").count()) == n, "and rubbed out from either side")
    q.click("[data-act=ink-undo]")
    q.click('[data-act=scrap-tool][data-v=""]')
    ok(saved(q) and e2e.sync_now(q), "saved again")
    tab(q, "journal")
    index(q)
    q.click(".index [data-act=jr-open]")
    q.wait_for_selector("#wpage .el")

    # ---- back on the closed one
    ok(e2e.sync_now(p), "the closed phone catches up")
    tab(p, "journal")
    index(p)
    p.click(".index [data-act=jr-open]")
    p.wait_for_selector("#wpage .el", timeout=8000)
    snap(p, "164-half-of-it")
    p.click("[data-act=jr-over]")
    p.wait_for_selector("#spage")
    E = f"#spage {H}, #spage {tw}"
    ok(p.query_selector(E) is not None and p.locator("#spage .inks > g").count() == 1, "the other halves are on the next page")
    # a page that's longer than the screen
    p.evaluate("document.querySelector('.sheetbox').scrollTop = 150")
    p.wait_for_timeout(60)
    top = p.evaluate("(() => { const s = document.querySelector('.sheetbox'); return [s.scrollTop, s.scrollHeight]; })()")
    x, y0 = mid(p, E)
    x += 12   # the part of it that shows
    f.send("touchStart", (x, y0))
    for k in range(1, 9):
        f.send("touchMove", (x + (150 - x) * k / 8, y0 + (596 - y0) * k / 8))
    for k in range(110):
        f.send("touchMove", (150, 596 + k % 2))
    f.send("touchEnd")
    p.wait_for_timeout(150)
    s = p.evaluate("(() => { const s = document.querySelector('.sheetbox'); return [s.scrollTop, s.scrollHeight, s.clientHeight]; })()")
    ok(s[1] > top[1] + 20 and s[0] > top[0], "held at the bottom, the page scrolls and gets longer", f"{top} {s}")
    ok(p.query_selector(".frame") is not None and p.evaluate("(() => { const a = document.querySelector('.grip.size').getBoundingClientRect(), b = document.querySelector('.desk').getBoundingClientRect(); return a.bottom <= b.bottom + 1 && a.right <= b.right + 1; })()"), "with its handles still in reach")
    p.mouse.click(60, 200)
    was = p.evaluate("document.querySelector('.sheetbox').scrollTop")
    f.drag((60, 200), (60, 330))
    ok(p.evaluate("document.querySelector('.sheetbox').scrollTop") < was - 60, "and a finger on the paper scrolls it", f"{was} {p.evaluate('document.querySelector(`.sheetbox`).scrollTop')}")
    ok(not p.errors and not q.errors, "no errors along the way", str(p.errors[:3] + q.errors[:3]))

    # ---- more pages for the same day
    pages = lambda z: text(z, ".bbar .nos") if z.query_selector(".bbar .nos") else text(z, ".bbar")
    q.click("[data-act=jr-more]")
    ok("continued" in text(q, ".dayline") and q.get_attribute("textarea.write", "placeholder") == "Keep going" and not q.query_selector(".good"), "More pages adds two more to the same day", text(q, ".dayline"))
    audit(q, "open, more pages")
    q.fill("textarea.write", "The second part of the day.")
    snap(q, "165-more-pages", "open")
    q.click("[data-act=jr-more]")
    q.fill("textarea.write", "And a third part.")
    ok(all(n in text(q, ".bbar") for n in ("6", "7")), "as many times as it takes", text(q, ".bbar"))
    ok(saved(q), "saved")
    q.click("[data-act=jr-index]")
    ok(q.locator(".index li").count() == 1 and "6 pages" in text(q, ".index li") and "First we drove" in text(q, ".index li"), "the index has one line for the day", text(q, ".index"))
    snap(q, "166-one-line", "open")
    q.click(".index [data-act=jr-open]")
    q.click('[data-act=jr-turn][data-n="1"]')
    ok(q.input_value("textarea.write") == "The second part of the day.", "they come one after the other")
    q.click('[data-act=jr-turn][data-n="1"]')
    ok(q.input_value("textarea.write") == "And a third part.", "in the order they were added")
    q.click('[data-act=jr-turn][data-n="-1"]')
    q.click("[data-act=jr-more]")
    q.fill("textarea.write", "Squeezed in between.")
    q.click('[data-act=jr-turn][data-n="1"]')
    ok(q.input_value("textarea.write") == "And a third part.", "new ones go right behind the ones that are open", q.input_value("textarea.write"))
    for _ in range(3):
        q.click('[data-act=jr-turn][data-n="-1"]')
    q.click("[data-act=jr-page]")
    audit(q, "open, page settings for a longer entry")
    q.click("[data-act=leaf-sure]")
    ok("other 6 pages" in text(q, ".sheet .err"), "deleting says what stays", text(q, ".sheet .err"))
    q.click("[data-act=jr-delete]")
    ok(q.locator(".index li").count() == 1 and "6 pages" in text(q, ".index li") and "second part" in text(q, ".index li"), "and the rest stay together", text(q, ".index"))
    q.click("#toast [data-act=undo]")
    ok(see(q, ".index li", "8 pages"), "Undo brings the first two back")
    ok(e2e.sync_now(q) and e2e.sync_now(p), "it syncs")
    tab(p, "journal")
    index(p)
    ok(see(p, ".index li", "8 pages") and p.locator(".index li").count() == 1, "and the other phone has them all", text(p, ".index"))
    ok(not q.errors and not p.errors, "no errors along the way", str(p.errors[:3] + q.errors[:3]))
    q.context.close()
    p.context.close()


HERE = "([x, y]) => { const r = document.querySelector('.leaves').getBoundingClientRect(), z = parseFloat(document.querySelector('.desk').style.getPropertyValue('--z')) || 1; return [(x - r.x) / z, (y - r.y) / z, z]; }"


BARE = """(() => { const d = document.querySelector('.desk').getBoundingClientRect(), g = document.querySelector('#spage').getBoundingClientRect(), all = [...document.querySelectorAll('#spage .el')].map((e) => e.getBoundingClientRect());
  const clear = (x, y) => all.every((r) => x < r.left - 30 || x > r.right + 30 || y < r.top - 30 || y > r.bottom + 30) && !!document.elementFromPoint(x, y).closest('.lf');
  for (let y = Math.max(d.top, g.top, 84) + 50; y < d.bottom - 40; y += 12) for (let x = Math.min(d.right, g.right) - 90; x > Math.max(d.left, g.left) + 80; x -= 12) if (clear(x, y) && clear(x + 60, y + 30) && clear(x + 60, y)) return [x, y]; return null; })()"""


def zoomed(b, store):
    """Two fingers on the paper: closer in for small writing, and back out to the whole page."""
    you = "zoom@example.com"
    full_book(store, you)
    for size in ("fold", "open", "side", "iphone", "iphone-side"):
        p = start(b, size, email=you)
        unlock(p)
        p.click('.index [data-id="bare-1"]')
        if p.query_selector("[data-act=jr-over]"):
            p.click("[data-act=jr-over]")
        p.wait_for_selector("#spage .el")
        f = Fingers(p)
        s = p.locator("#spage .things").bounding_box()
        at = (s["x"] + s["width"] * 0.55, s["y"] + s["width"] * 0.27)   # bare paper
        was = p.evaluate(HERE, at)
        whole = p.locator("#spage").bounding_box()
        f.pinch(at, 60, 180)
        now = p.evaluate(HERE, at)
        ok(2.7 < now[2] < 3.3 and abs(now[0] - was[0]) < 1.5 and abs(now[1] - was[1]) < 1.5, f"{size}: two fingers zoom in, and what's under them stays there", f"{was} {now}")
        ok(p.query_selector("[data-act=jr-fit]") is not None, f"{size}: with a way back")
        audit(p, f"{size}, zoomed in") if size in ("fold", "iphone") else None
        x0 = p.evaluate("[document.querySelector('.desk').scrollLeft, document.querySelector('.desk').scrollTop]")
        bare = p.evaluate(BARE)   # earlier sizes left words and lines on this page, and a finger near one of those takes hold of it
        f.drag(bare, (bare[0] - 70, bare[1]))
        f.drag((bare[0], bare[1] + 30), (bare[0], bare[1] - 40))
        x1 = p.evaluate("[document.querySelector('.desk').scrollLeft, document.querySelector('.desk').scrollTop]")
        ok(x1[0] > x0[0] + 20 and x1[1] > x0[1] + 15 and p.locator(".turning").count() == 0, f"{size}: one finger moves around the page instead of turning it", f"{x0} {x1}")
        p.click("[data-act=scrap-tool][data-v=text]")
        v = p.evaluate("(() => { const d = document.querySelector('.desk').getBoundingClientRect(), s = document.querySelector('#spage').getBoundingClientRect(); return [Math.max(d.left, s.left), Math.max(d.top, 84), Math.min(d.right, s.right), d.bottom]; })()")
        spot = (v[0] + 40, v[1] + 50)
        p.touchscreen.tap(*spot)
        p.keyboard.type("tiny")
        r = p.locator("#box-edit").bounding_box()
        size_on = p.evaluate("(() => { const t = document.querySelector('.editing .tx'); return parseFloat(getComputedStyle(t).fontSize); })()")
        ok(abs(r["x"] - spot[0]) < 12 and abs(r["y"] + r["height"] / 2 - spot[1]) < 14 and size_on < 8, f"{size}: words start where the finger was, and are small on the page", f"{spot} {r} {size_on}")
        snap(p, f"170-{size}-tiny", size)
        p.click("[data-act=el-drop]")
        p.click("[data-act=scrap-tool][data-v=draw]")
        p.click("[data-act=pens]")
        n = p.locator("#spage .inks > g").count()
        a, c = (spot[0] + 10, spot[1] + 50), (spot[0] + 110, spot[1] + 70)
        f.drag(a, c)
        g = p.evaluate("(() => { const l = [...document.querySelectorAll('#spage .inks > g')].pop(), r = l.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom, l.style.transform]; })()")
        ok(p.locator("#spage .inks > g").count() == n + 1 and abs(g[0] - a[0]) < 6 and abs(g[2] - c[0]) < 6 and abs(g[1] - a[1]) < 6 and "scale" in g[4], f"{size}: a line lands under the finger, drawn finer", f"{g} {a} {c}")
        z0 = p.evaluate(HERE, a)
        f.pinch((spot[0] + 60, spot[1] + 40), 90, 91, (spot[0] + 90, spot[1] + 70))
        z1 = p.evaluate(HERE, (a[0] + 30, a[1] + 30))
        ok(p.locator("#spage .inks > g").count() == n + 1 and abs(z1[2] - z0[2]) < 0.01, f"{size}: while drawing, two fingers move the page and leave no mark", f"{z0} {z1}")
        p.click('[data-act=scrap-tool][data-v=""]')
        p.wait_for_timeout(50)
        f.pinch((spot[0] + 110, spot[1] + 130), 200, 40)
        end = p.locator("#spage").bounding_box()
        ok(not p.query_selector("[data-zoom]") and all(abs(end[k] - whole[k]) < 1 for k in ("x", "width")), f"{size}: pinching out fits the page to the screen again", f"{whole} {end}")
        w = p.evaluate("(() => { const b = [...document.querySelectorAll('.k-box')].pop(); return b.getBoundingClientRect().height; })()")
        ok(w < 16, f"{size}: and the words are tiny on it", str(w))
        snap(p, f"171-{size}-whole", size)
        p.evaluate("document.querySelector('.sheetbox').scrollTop = 0")
        f.pinch(at, 60, 150)
        p.click("[data-act=jr-fit]")
        ok(not p.query_selector("[data-zoom]"), f"{size}: so does Fit page")
        p.evaluate("document.querySelector('.sheetbox').scrollTop = 0")
        f.pinch(at, 60, 150)
        p.click('[data-act=jr-turn][data-n="1"]')
        p.wait_for_function("document.querySelector('.leaves').textContent.includes('Beach')")
        ok(not p.query_selector("[data-zoom]") and not p.errors, f"{size}: turning the page goes back to the whole page", str(p.errors[:3]))
        p.context.close()


def main(b, store):
    which = [a for a in sys.argv[1:] if a != "shots"]
    for name, fn in SECTIONS:
        if not which or name in which:
            fn(b, store)
    print(f"\npassed {e2e.passed}, failed {len(e2e.failed)}")
    if e2e.failed:
        print("FAILED:\n  " + "\n  ".join(e2e.failed))
        sys.exit(1)


def settles(p, check, ms=8000):
    """Waits for something to have reached the server."""
    for _ in range(ms // 100):
        if check():
            return True
        p.wait_for_timeout(100)
    return False


def made(b, store):
    """Art and creativity: a pop-up with room for a note, and the drawing to color in right there."""
    me = trackers(store, "made@example.com")
    mine = store.rows[uid_of(me)]
    kept = lambda leaf="leaf.art", day="2026-12-29": (mine.get(f"log.{leaf}.{day}") or {"data": {}})
    icon = '.mk[data-id="leaf.art"]'
    for size in ("fold", "open", "side", "iphone", "turned"):
        p = start(b, size, email=me)
        p.click(icon)
        p.wait_for_selector(".sheet .bigmk[data-paint]")
        ok("What did you make?" in text(p, ".sheet") and p.get_attribute(icon, "aria-label") == "Art and creativity", f"{size}: a tap opens the pop-up, and nothing is colored in yet")
        r = p.evaluate("(() => { const s = document.querySelector('.sheet').getBoundingClientRect(), q = document.querySelector('.bigmk').getBoundingClientRect(), n = document.querySelector('#f-note').getBoundingClientRect(); return [q.left - s.left, s.right - q.right, q.width, q.top - s.top, n.left - s.left, s.right - n.right]; })()")
        ok(min(r) >= 0 and abs(r[0] - r[1]) < 24, f"{size}: the drawing is in the middle and everything fits across", str(r))
        cut = p.evaluate("(() => { const s = document.querySelector('.sheet').getBoundingClientRect(), g = document.querySelector('.sheet form .btns').getBoundingClientRect(); return [g.bottom, Math.min(s.bottom, innerHeight)]; })()")
        ok(cut[0] <= cut[1], f"{size}: the button is there without scrolling", str(cut))
        audit(p, f"{size}, the pop-up")
        snap(p, f"180-{size}-ask", size)
        p.click(".sheet [data-act=close]")
        ok(not p.errors, f"{size}: no errors", str(p.errors[:3]))
        if size != "fold":
            p.context.close()
            continue
        # write, then the button
        p.click(icon)
        p.fill("#f-note", "  Painted a mug <3  ")
        p.click(".sheet .shade, .shade", position={"x": 5, "y": 5})
        ok(p.query_selector(".sheet") is not None and p.input_value("#f-note").strip() == "Painted a mug <3", "a tap outside doesn't throw the note away")
        p.click(".sheet form .btn >> text=Color it in")
        p.wait_for_selector(".sheet", state="detached")
        ok(p.get_attribute(icon, "aria-label") == "Art and creativity: Done. Painted a mug <3" and p.query_selector(icon + " svg.on") is not None, "the button colors it in and keeps the note", p.get_attribute(icon, "aria-label"))
        ok(settles(p, lambda: kept()["data"].get("note") == "Painted a mug <3" and kept()["data"]["v"] is True), "and it's saved", str(kept()))
        # open it again: change, blank out, undo
        p.click(icon)
        ok(p.input_value("#f-note") == "Painted a mug <3" and p.query_selector(".bigmk[data-paint]") is None and "Blank it out" in text(p, ".sheet"), "tapping it again shows the note, and doesn't undo it")
        snap(p, "181-again")
        p.fill("#f-note", "Painted two mugs")
        p.click(".sheet form .btn >> text=Save")
        ok(p.get_attribute(icon, "aria-label").endswith("Painted two mugs"), "the note can be changed")
        p.click(icon)
        p.click("[data-act=unfill]")
        ok(p.get_attribute(icon, "aria-label") == "Art and creativity", "Blank it out takes the color back")
        p.click("#toast [data-act=undo]")
        ok(p.get_attribute(icon, "aria-label").endswith("Painted two mugs"), "and Undo brings back both")
        # its own page
        p.click(icon)
        p.fill("#f-note", "Painted three mugs")
        p.click("[data-act=fill-month]")
        p.wait_for_selector(".diary")
        ok("What you made" in text(p, ".page") and "Painted three mugs" in text(p, ".diary") and "Painted three mugs" in text(p, ".didnote"), "the page lists the month's notes, with what was just typed", text(p, ".page")[-200:])
        audit(p, "the Art and creativity page")
        snap(p, "182-page")
        p.click("[data-act=pick-move][aria-label='Day before']")
        p.click(".page [data-act=fill]")
        p.fill("#f-note", "Sketched the cat")
        p.click(".sheet form .btn")
        p.wait_for_selector(".sheet", state="detached")
        ok(p.locator(".diary li").count() == 2 and "Sketched the cat" in text(p, ".diary"), "an earlier day can have one too", text(p, ".diary"))
        # the drawing in the pop-up is tapped with no note: it stays to ask
        p.click("[data-act=pick-move][aria-label='Day before']")
        while "Did it" not in text(p, ".page [data-act=fill]"):
            p.click("[data-act=pick-move][aria-label='Day before']")
        p.click(".page [data-act=fill]")
        p.click(".bigmk")
        p.wait_for_selector(".sheet .bigmk:not([data-paint])")
        ok("Save" in text(p, ".sheet .btns"), "tapping the drawing colors it in and leaves room for the note")
        p.click(".sheet [data-act=close]")
        # it can be turned off, and turned on for another
        p.click("[data-act=leaf-set]")
        ok(p.is_checked("input[name=ask]"), "Page settings has it on for Art and creativity")
        p.uncheck("input[name=ask]")
        p.click(".sheet form .btn >> text=Save")
        tab(p, "today")
        before_ = p.get_attribute(icon, "aria-checked")
        p.click(icon)
        ok(before_ == "true" and p.get_attribute(icon, "aria-checked") == "false" and p.query_selector(".sheet") is None, "turned off, a tap fills it in or takes it back, as before")
        p.click('.mk[data-id="leaf.gym"]')
        ok(p.query_selector(".sheet") is None, "the other trackers still fill in with one tap")
        ok(settles(p, lambda: mine["leaf.art"]["data"].get("ask") is False), "the setting is saved")
        mine["leaf.art"]["data"].pop("ask")
        mine["log.leaf.art.2026-12-29"]["deleted"] = True
        ok(not p.errors, "no errors", str(p.errors[:3]))
        p.context.close()

    # by hand, with the note written first
    m = moving(b, me)
    touch = m.context.new_cdp_session(m)
    m.eval_on_selector(icon, "(e) => e.scrollIntoView({ block: 'center' })")
    m.click(icon)
    m.wait_for_timeout(500)
    m.fill("#f-note", "Finger painting")
    x, y, w, h = m.eval_on_selector(".bigmk", "(e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }")
    def finger(kind, fx=0, fy=0):
        touch.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if kind == "touchEnd" else [{"x": x + w * fx, "y": y + h * fy, "id": 1}]})
        m.wait_for_timeout(14)
    finger("touchStart", 0.5, 0.2)
    for i in range(1, 5):
        finger("touchMove", 0.5, 0.2 + i * 0.05)
    m.wait_for_selector(".colorbox")
    ok(True, "a swipe down over the big drawing starts coloring too")
    m.wait_for_timeout(260)
    c = m.eval_on_selector(".pic svg", "(e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }")
    x, y, w, h = c
    for k in range(14):
        if not m.query_selector(".pic .overdraw") or m.query_selector("#flair i"):
            break
        for i in range(1, 7):
            finger("touchMove", 0.04 + 0.92 * (i / 6 if k % 2 == 0 else 1 - i / 6), 0.06 + k * 0.08)
        if k == 5:
            snap(m, "183-by-hand")
    finger("touchEnd")
    m.wait_for_selector("#coloring", state="detached", timeout=6000)
    m.wait_for_selector(".sheet", state="detached", timeout=4000)
    ok(m.get_attribute(icon, "aria-label") == "Art and creativity: Done. Finger painting", "colored by hand with the note written, it's all kept and the pop-up closes", m.get_attribute(icon, "aria-label"))
    ok(not m.errors, "no errors by hand", str(m.errors[:3]))
    m.context.close()


SECTIONS = [("icons", icons), ("made", made), ("invites", invites), ("book", book), ("lively", lively), ("anywhere", anywhere), ("zoomed", zoomed)]
if __name__ == "__main__":
    run(main)
