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


def main(b, store):
    which = [a for a in sys.argv[1:] if a != "shots"]
    for name, fn in SECTIONS:
        if not which or name in which:
            fn(b, store)
    print(f"\npassed {e2e.passed}, failed {len(e2e.failed)}")
    if e2e.failed:
        print("FAILED:\n  " + "\n  ".join(e2e.failed))
        sys.exit(1)


SECTIONS = [("icons", icons)]
if __name__ == "__main__":
    run(main)
