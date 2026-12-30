"""Fernanda's list, driven in a browser against the stand-in server: icons for every tracker, the journal as a book, and invitations.
   python3 tests/e2e3.py [icons] [book] [invites] [shots]"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e
from e2e import audit, close, ok, see, snap, tab, text, toast, uid_of
from e2e2 import start
from kit import DAY, NIGHT, run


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


def main(b, store):
    which = [a for a in sys.argv[1:] if a != "shots"]
    for name, fn in SECTIONS:
        if not which or name in which:
            fn(b, store)
    print(f"\npassed {e2e.passed}, failed {len(e2e.failed)}")
    if e2e.failed:
        print("FAILED:\n  " + "\n  ".join(e2e.failed))
        sys.exit(1)


SECTIONS = [("icons", icons), ("invites", invites)]
if __name__ == "__main__":
    run(main)
