"""Drives the real app in a browser sized like the Duo, against a stand-in server.
   python3 tests/e2e.py            everything
   python3 tests/e2e.py shots      also saves pictures to tests/shots/"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import DAY, NIGHT, SIZES, phone, pill, run, shot

SHOTS = "shots" in sys.argv
passed, failed = 0, []


def ok(cond, label, detail=""):
    global passed
    if cond:
        passed += 1
    else:
        failed.append(label)
    print(("ok - " if cond else "NOT OK - ") + label + (f" :: {detail}" if detail and not cond else ""), flush=True)


def snap(p, name, size="fold"):
    if SHOTS:
        shot(p, name, size)


def text(p, sel):
    el = p.query_selector(sel)
    return el.evaluate("(e) => (e.innerText ?? e.textContent).trim()") if el else ""


def see(p, sel, want, ms=5000):
    """Waits until the element's text contains want."""
    try:
        p.wait_for_function("([s, w]) => [...document.querySelectorAll(s)].some((e) => e.innerText.includes(w))", arg=[sel, want], timeout=ms)
        return True
    except Exception:
        return False


def toast(p, want):
    return see(p, "#toast", want, 3000)


def quick(p, kind, words):
    p.fill(f"#q-{kind}", words)
    p.press(f"#q-{kind}", "Enter")


def tab(p, name):
    if p.query_selector(".book"):   # the open journal has the whole screen: close it first
        p.click("[data-act=jr-shut]" if p.query_selector("[data-act=jr-shut]") else "[data-act=book-open]")
        if p.query_selector("[data-act=jr-shut]"):
            p.click("[data-act=jr-shut]")
        p.wait_for_selector(".nav")
    p.click(f".t-{name}")


def index(p, ms=15000):
    """The journal, open on its index."""
    if p.query_selector("[data-act=jr-index]"):
        p.click("[data-act=jr-index]")
    p.wait_for_selector('.book[data-at=index]', timeout=ms)
    return True


def todays(p):
    """Today's page with the questions, made if it isn't there."""
    index(p)
    p.click("[data-act=jr-new]")
    p.click('.ptile[data-v=""]')
    p.wait_for_selector(".leafpage")


def leaf(p, lid):
    tab(p, "pages")
    p.click(f'.card[data-id="{lid}"]')


def close(p):
    p.click(".sheet [data-act=close]")
    p.wait_for_selector(".sheet", state="detached")


def save(p):
    p.click(".sheet form .btn:not(.line):not(.quiet)")
    p.wait_for_selector(".sheet", state="detached")


AUDIT = """() => {
  const E = document.documentElement, w = innerWidth, out = [], lay = E.dataset.lay, fold = E.hasAttribute('data-fold');
  const band = E.hasAttribute('data-duo') && lay !== 'one' ? parseFloat(getComputedStyle(E).getPropertyValue('--top')) || 0 : 0;
  const px = (n) => parseFloat(getComputedStyle(E).getPropertyValue(n)) || 0, sl = px('--safe-l'), sr = px('--safe-r'), mid = w / 2 + (sl - sr) / 2;   // on its side, one end is the clock's
  const short = E.hasAttribute('data-short');   // closed and on its side: two panes, but no fold between them
  if (E.scrollWidth > w + 1) out.push('scrolls sideways: ' + E.scrollWidth + ' > ' + w);
  for (const el of document.querySelectorAll('button, input, select, textarea, a[href], label.filechip')) {
    if (el.matches('.filechip input, #box-edit')) continue;   // the label, or the text box, around it is what gets tapped
    const r = el.getBoundingClientRect(), st = getComputedStyle(el), row = el.closest('.swipe');
    if (row) { const q = row.getBoundingClientRect(); if (r.right > q.right + 1 || r.left < q.left - 1) continue; }   // swiped out of sight
    if (!r.width || !r.height || st.visibility === 'hidden') continue;
    const lf = el.closest('.lf'); if (lf) { const q = lf.getBoundingClientRect(); if (r.top > q.bottom - 2 || r.bottom < q.top + 2) continue; }   // further down that page
    const fixed = !!el.closest('.nav, .sheet, #toast'), top = fixed ? r.top : r.top + scrollY - (parseFloat(document.body.style.top) || 0), box = el.closest('.sheet');
    if (box && (r.bottom < box.getBoundingClientRect().top + 2 || r.top > innerHeight - 2)) continue;   // scrolled out of the sheet
    const name = (el.getAttribute('aria-label') || el.innerText || el.id || el.className).trim().replace(/\\s+/g, ' ').slice(0, 28);
    if ((r.right > w + 1 || r.left < -1) && !el.closest('.swipe')) out.push('off the side: ' + name);
    if (fold && !fixed && r.right > w - 84 + 2 && top < 245) out.push('in the clock pill corner: ' + name + ' at ' + Math.round(r.right) + ',' + Math.round(top));
    if (fold && box && Math.max(r.top, box.getBoundingClientRect().top) < 245 && r.right > w - 84) out.push('sheet control beside the pill: ' + name);
    if ((sr && r.right > w - sr + 2 || sl && r.left < sl - 2) && !row) out.push('in the clock strip: ' + name);
    if (band && (box ? Math.max(r.top, box.getBoundingClientRect().top) : top) < band - 1) out.push('in the top band, where taps do nothing: ' + name + ' at y ' + Math.round(top));
    if (E.hasAttribute('data-duoside') && fixed && r.right > w - 70 && r.top < 112) out.push('under the sideways clock pill: ' + name);
    if (lay === 'two' && !short && r.left < mid - 6 && r.right > mid + 6 && !el.closest('.squares')) out.push('across the fold: ' + name);
    const week = (sl || sr) && el.matches('.mdays button, .day') && r.width > 29.5;   // seven days across half a page on its side
    const small = Math.min(r.width, r.height) < 43.5 && !week && !(el.type === 'checkbox' && el.closest('.check'));
    if (small) out.push('small tap target: ' + name + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  }
  if (lay === 'two' && !short) for (const el of document.querySelectorAll('.ttl, .bubble, .todo, .card, .box, .leafpage, .quick, .jarcard, .job')) {
    const r = el.getBoundingClientRect(); if (r.width && r.left < mid - 6 && r.right > mid + 6) out.push('block across the fold: ' + el.className);
  }
  return out;
}"""


def audit(p, label):
    p.evaluate("() => { scrollTo(0, 0); document.querySelectorAll('.lf').forEach((e) => { e.scrollTop = 0; }); }")
    bad = p.evaluate(AUDIT)
    ok(not bad and not p.errors, f"layout: {label}", "; ".join(bad[:6] + p.errors[:3]))
    del p.errors[:]


def sign_in(p, email, code="123456"):
    tab(p, "today")
    p.click(".top [data-act=settings]")
    p.fill("#f-email", email)
    p.click(".sheet form[data-form=email] .btn")
    p.wait_for_selector("#f-code")
    p.fill("#f-code", code)
    p.click(".sheet form[data-form=code] .btn")


def raw_items(p):
    return p.evaluate("""() => new Promise((yes) => { const r = indexedDB.open('almanac'); r.onsuccess = () => { const q = r.result.transaction('items').objectStore('items').getAll(); q.onsuccess = () => yes(q.result); }; })""")


def local(b, store):
    p = phone(b, "fold")
    ok(not p.errors, "opens with no errors", str(p.errors))
    ok(p.query_selector("section[aria-label=Welcome]") is not None, "a new book starts with a welcome from pAIge")
    audit(p, "closed Duo, empty Today")
    snap(p, "01-welcome")

    # ---- to-dos
    quick(p, "task", "Laundry tomorrow at 4pm for 30 min")
    ok(toast(p, "Added for tomorrow at 4:00 PM"), "typing a to-do understands the day and time", text(p, "#toast"))
    quick(p, "task", "Call mom")
    ok(toast(p, "Added for today"), "a plain to-do lands on today")
    ok(len(p.query_selector_all(".todo")) == 1, "today shows only today's to-do")
    p.click(".todo .tick")
    ok(p.get_attribute(".todo .tick", "aria-checked") == "true" and p.query_selector(".todo .got .stk") is not None, "ticking a to-do earns a sticker")
    ok(text(p, ".count") == "All done.", "the count reads All done", text(p, ".count"))
    p.click('.day[data-day="2026-12-30"]')
    ok(text(p, "h1") == "Tomorrow" and "Laundry" in text(p, ".todo") and "4:00 PM" in text(p, ".todo .at"), "tomorrow shows the laundry at 4:00 PM", text(p, ".todo"))
    tab(p, "today")
    quick(p, "task", "Phone bill $45 on the 5th every month")
    ok(toast(p, "Added for Tue, Jan 5"), "a bill is understood: amount, day, every month", text(p, "#toast"))
    ok(see(p, ".soon", "Phone bill") and "$45" in text(p, ".soon"), "the bill shows under Coming up with its amount", text(p, ".soon"))
    quick(p, "task", "Stretch every day at 7am")
    ok(see(p, "section[aria-label='Catch up']", "Stretch"), "a missed morning to-do gets an offer to catch up")
    p.click("[data-act=shift]")
    ok(toast(p, "Shifted") and "2:30 PM" in text(p, ".todos"), "one tap moves it to now", text(p, ".todos"))
    p.click("#toast [data-act=undo]")
    ok(see(p, ".todos", "7:00 AM"), "Undo puts it back at 7:00 AM", text(p, ".todos"))
    p.click("[data-act=hide][data-k=late]")
    # a to-do left on an earlier day
    p.click(".add")
    p.fill("#f-title", "Return library books")
    p.fill("#f-date", "2026-12-28")
    save(p)
    ok(see(p, "section[aria-label='Catch up']", "left over from yesterday"), "yesterday's unfinished to-do is offered again", text(p, "section[aria-label='Catch up']"))
    p.click("[data-act=bring]")
    ok(see(p, ".todos", "Return library books"), "Bring it moves it to today")
    # editing
    p.click('.todo:has-text("Call mom") .open')
    p.fill("#f-title", "Call mom back")
    p.click('.sheet .chip[data-v=care]')
    save(p)
    ok(see(p, ".todos", "Call mom back") and see(p, ".todos", "Self care"), "editing a to-do saves the new name and kind", text(p, ".todos"))
    audit(p, "closed Duo, Today with to-dos")
    snap(p, "02-today")
    p.click(".add")
    audit(p, "closed Duo, to-do sheet")
    snap(p, "03-todo-sheet")
    close(p)

    # ---- pages
    tab(p, "pages")
    p.click("[data-act=gallery]")
    for lid in "mood sleep gym art food water energy movies anime books car home bills jars".split():
        p.click(f'li[data-key="gleaf.{lid}"] [data-act=leaf-add]')
    ok(len(p.query_selector_all(".gal [data-act=leaf-away]")) == 14, "fourteen pages added from the picker")
    audit(p, "closed Duo, page picker")
    snap(p, "04-picker")
    p.fill("#f-name", "Piano")
    p.click('.sheet form[data-form=own] .chip[data-v=count]')
    p.fill("#f-unit", "minutes")
    p.fill("#f-goal", "30")
    p.click(".sheet form[data-form=own] .btn")
    ok(toast(p, "Added Piano") and see(p, ".sheet", "Yours"), "a made-up tracker is added")
    close(p)
    ok(len(p.query_selector_all(".card")) == 16, "Pages lists every page plus On my mind", str(len(p.query_selector_all(".card"))))
    audit(p, "closed Duo, Pages")
    snap(p, "05-pages")

    # ---- coloring in from Today
    tab(p, "today")
    p.click('.mk[data-id="leaf.mood"]')
    p.click(".pickv[data-v=happy]")
    close(p)
    ok(p.query_selector('.mk[data-id="leaf.mood"] svg.on') is not None, "picking a mood colors in today's cat")
    p.click('.mk[data-id="leaf.gym"]')
    ok(p.get_attribute('.mk[data-id="leaf.gym"]', "aria-checked") == "true", "a yes-or-no tracker colors in with one tap")
    p.click('.mk[data-id="leaf.water"]')
    for _ in range(3):
        p.click(".sheet [data-act=bump][aria-label=More]")
    ok(see(p, ".sheet .step", "3 glasses"), "counting up reads 3 glasses", text(p, ".sheet .step"))
    close(p)
    p.click('.mk[data-id="leaf.food"]')
    p.fill(".sheet textarea.words", "Oatmeal, then soup")
    close(p)
    ok(see(p, '.mk[data-id="leaf.food"]', "Food") and p.wait_for_selector('.mk[data-id="leaf.food"] svg.on', timeout=3000) is not None, "writing a few words colors in the note")
    p.click('.mk[data-id="leaf.energy"]')
    p.click('.pickv[data-v="4"]')
    close(p)
    audit(p, "closed Duo, Today with trackers")
    snap(p, "06-today-trackers")

    # ---- a tracker's own page
    leaf(p, "leaf.mood")
    ok(text(p, "h1") == "Mood" and len(p.query_selector_all(".grid .cl")) == 31, "the mood page has a cat for each day of December")
    ok("Happy" in (p.get_attribute('.cl[data-day="2026-12-29"]', "aria-label") or ""), "today's cat is happy")
    p.click("[data-act=pick-move][aria-label='Day before']")
    p.click(".pickv[data-v=sad]")
    ok("Sad" in (p.get_attribute('.cl[data-day="2026-12-28"]', "aria-label") or "") and "2 days colored in" in text(p, ".pane:last-child"), "yesterday can be filled in, and the month is summed up", text(p, ".pane:last-child"))
    ok(p.query_selector('.cl[data-day="2026-12-30"][disabled]') is not None, "days that haven't happened can't be colored")
    audit(p, "closed Duo, mood page")
    snap(p, "07-mood")
    p.click("[data-act=back]")
    ok(text(p, "h1") == "Pages", "Back returns to Pages")
    leaf(p, "leaf.sleep")
    p.click("[data-act=bump][aria-label=More]")
    ok(see(p, ".step", "8 hours"), "the first tap on sleep starts at 8 hours", text(p, ".step"))
    p.click("[data-act=bump][aria-label=Less]")
    ok(see(p, ".step", "7.5 hours") and len(p.query_selector_all(".wd.on")) == 1 and "7.5" in text(p, ".wheel"), "the sleep wheel colors in and shows the average", text(p, ".wheel"))
    audit(p, "closed Duo, sleep page")
    snap(p, "08-sleep")
    p.go_back()
    ok(see(p, "h1", "Pages"), "the phone's own back gesture returns to Pages")
    for lid, name in (("leaf.gym", "09-vine"), ("leaf.water", "10-cups"), ("leaf.art", "11-doodle"), ("leaf.energy", "12-scale"), ("leaf.food", "13-words")):
        leaf(p, lid)
        audit(p, f"closed Duo, {lid}")
        snap(p, name)

    # ---- lists
    leaf(p, "leaf.movies")
    for t in ("Spirited Away", "Paddington 2", "Dune"):
        quick(p, "entry", t)
    p.click('.pf:has-text("Spirited Away")')
    p.click('.sheet [data-act=f-status][data-v="2"]')
    p.click('.heartrow [data-v="5"]')
    save(p)
    p.click('.pf:has-text("Dune")')
    p.click('.sheet [data-act=f-status][data-v="1"]')
    p.fill("#f-at", "Halfway")
    save(p)
    ok(len(p.query_selector_all(".pf.s2")) == 1 and len(p.query_selector_all(".pf.s1")) == 1 and "1 watched" in text(p, ".tub"), "finishing a movie pops its popcorn", text(p, ".tub"))
    p.click('.chip[data-act=show][data-v="2"]')
    ok(len(p.query_selector_all(".pf")) == 1, "the list can show only what's watched")
    p.click('.chip[data-act=show][data-v=all]')
    audit(p, "closed Duo, movies")
    snap(p, "14-movies")
    leaf(p, "leaf.books")
    for t in ("Piranesi", "The Hobbit", "Circe", "Dune Messiah", "Emma"):
        quick(p, "entry", t)
    for t, s in (("Piranesi", "2"), ("Circe", "2"), ("The Hobbit", "1")):
        p.click(f'.spine:has-text("{t}")')
        p.click(f'.sheet [data-act=f-status][data-v="{s}"]')
        save(p)
    ok(len(p.query_selector_all(".spine.s2")) == 2, "read books are colored in on the shelf")
    audit(p, "closed Duo, books")
    snap(p, "15-books")
    leaf(p, "leaf.anime")
    for t in ("Frieren", "Haikyu!!", "Mob Psycho 100"):
        quick(p, "entry", t)
    p.click('.sticky:has-text("Frieren")')
    p.click('.sheet [data-act=f-status][data-v="1"]')
    p.fill("#f-at", "Episode 4")
    save(p)
    ok(see(p, ".sticky.s1", "Episode 4"), "a show in progress remembers where you are")
    audit(p, "closed Duo, anime")
    snap(p, "16-anime")

    # ---- when did I last
    leaf(p, "leaf.car")
    p.click("[data-act=miles]")
    p.fill("#f-dm", "30250")
    save(p)
    ok(see(p, ".miles", "30,250 miles"), "mileage is saved", text(p, ".miles"))
    p.click('.job:has-text("Oil change") .open')
    p.fill("#f-months", "6")
    p.fill("#f-jm", "5000")
    save(p)
    p.click('.job:has-text("Oil change") [data-act=did]')
    ok(p.input_value("#f-dm") == "30250", "Did it offers the last mileage")
    save(p)
    row = text(p, '.job:has-text("Oil change")')
    ok("Today" in row and "35,250 miles" in row and "Jun 29" in row, "an oil change knows when the next one is due", row)
    p.click('.job:has-text("Car wash") [data-act=did]')
    save(p)
    ok(len(p.query_selector_all(".hist li")) == 3, "history lists the mileage, the oil change and the wash")
    audit(p, "closed Duo, car")
    snap(p, "17-car")
    leaf(p, "leaf.home")
    p.click('.job:has-text("Wash the bedding") [data-act=did]')
    ok(toast(p, "Wash the bedding: done today"), "around the house, Did it logs in one tap")
    audit(p, "closed Duo, around the house")

    # ---- bills and jars
    leaf(p, "leaf.bills")
    ok(see(p, ".pane:last-child", "Phone bill") and "Jan 5" in text(p, ".pane:last-child"), "the bills page shows next month's phone bill", text(p, ".pane:last-child"))
    p.click("[data-act=bill-new]")
    p.fill("#f-title", "Rent")
    p.fill("#f-amt", "1200")
    p.fill("#f-date", "2026-12-31")
    save(p)
    ok(see(p, ".pane", "Rent") and "$1,200" in text(p, ".pane"), "a bill added here lands in December", text(p, ".pane"))
    audit(p, "closed Duo, bills")
    snap(p, "18-bills")
    leaf(p, "leaf.jars")
    p.click("[data-act=jar-new]")
    p.fill("#f-name", "Japan trip")
    p.fill("#f-goal", "3000")
    p.fill("#f-by", "2027-10-01")
    save(p)
    p.click("[data-act=coin]")
    p.fill("#f-amt", "450")
    save(p)
    jar = text(p, ".jarcard")
    ok("$450 of $3,000" in jar and "a month gets you there" in jar and p.query_selector(".jarcard svg.on") is not None, "a savings jar fills and says what to put away", jar)
    audit(p, "closed Duo, savings jars")
    snap(p, "19-jars")

    # ---- ideas
    tab(p, "pages")
    quick(p, "idea", "Paint the hallway on Saturday")
    ok(toast(p, "Caught it") and see(p, '.card[data-id=ideas]', "1 thing"), "an idea is caught from Pages")
    p.click('.card[data-id=ideas]')
    audit(p, "closed Duo, On my mind")
    snap(p, "20-mind")
    p.click(".thought")
    p.click(".sheet [data-act=place]")
    ok(p.input_value("#f-date") == "2027-01-02" and p.input_value("#f-title") == "Paint the hallway", "giving an idea a day reads the day out of it", p.input_value("#f-date"))
    save(p)
    ok(p.query_selector(".thought") is None, "the idea leaves On my mind once it has a day")

    # ---- calendar
    tab(p, "calendar")
    ok(len(p.query_selector_all(".sq")) == 35 and text(p, "h1") == "December", "the calendar shows December in squares")
    ok("bill" in (p.get_attribute('.sq[data-day="2026-12-31"]', "aria-label") or ""), "the rent shows on the 31st", p.get_attribute('.sq[data-day="2026-12-31"]', "aria-label"))
    p.click('.sq[data-day="2026-12-30"]')
    ok(see(p, ".dayof", "Laundry"), "tapping a square lists that day")
    audit(p, "closed Duo, month")
    snap(p, "21-month")
    p.click("[data-act=move][data-n='1']")
    ok(text(p, "h1") == "January" and "bill" in (p.get_attribute('.sq[data-day="2027-01-05"]', "aria-label") or ""), "January shows the phone bill on the 5th")
    p.click("[data-act=move][data-n='-1']")
    p.click("[data-act=mode][data-v=week]")
    ok(len(p.query_selector_all(".wkcol")) == 7, "the week view shows seven days")
    p.click('.wkcol[data-day="2026-12-31"]')
    quick(p, "task", "Dentist at 9:30am")
    ok(see(p, ".flow", "Dentist") and p.query_selector('.wkcol[data-day="2026-12-31"] .wb') is not None, "a to-do can be added straight onto a day of the week")
    audit(p, "closed Duo, week")
    snap(p, "22-week")
    p.click("[data-act=mode][data-v=month]")

    # ---- settings and themes
    tab(p, "today")
    p.click(".top [data-act=settings]")
    audit(p, "closed Duo, settings")
    snap(p, "23-settings")
    p.click(".swatch[data-v=mint]")
    ok(p.evaluate("document.documentElement.dataset.theme") == "mint", "picking Mint changes the paper")
    p.click("[data-act=night][data-v=always]")
    ok(p.evaluate("document.documentElement.dataset.theme") == "night", "night mode Always turns the page starry")
    snap(p, "24-settings-night")
    p.click("[data-act=night][data-v=sunset]")
    ok(p.evaluate("document.documentElement.dataset.theme") == "mint", "At sunset stays in the day theme in the afternoon")
    p.click(".swatch[data-v=lilac]")
    close(p)
    p.click(".top [data-act=paige]")
    ok(see(p, ".sheet", "left today"), "pAIge sums up what's left today", text(p, ".sheet"))
    close(p)
    return p


def journal(p):
    tab(p, "journal")
    p.evaluate("document.querySelector('#toast').innerHTML = ''")   # the last thing it said would cover the button
    ok(see(p, ".box", "A journal only you can open"), "the journal starts by asking for a passphrase")
    p.fill("#p1", "short")
    p.fill("#p2", "short")
    p.click("form[data-form=lock-new] .btn")
    ok(see(p, ".err", "at least 8"), "a short passphrase is refused")
    p.fill("#p1", "plum cake at midnight")
    p.fill("#p2", "plum cake at midnite")
    p.click("form[data-form=lock-new] .btn")
    ok(see(p, ".err", "don’t match"), "two different passphrases are refused, and what was typed is kept", text(p, ".err"))
    ok(p.input_value("#p1") == "plum cake at midnight", "the first box still holds what was typed")
    audit(p, "closed Duo, journal setup")
    snap(p, "25-journal-setup")
    p.fill("#p2", "plum cake at midnight")
    p.click("form[data-form=lock-new] .btn")
    p.wait_for_selector(".code", timeout=15000)
    code = text(p, ".code")
    ok(len(code) == 24 and code.count("-") == 4, "a recovery code is shown once the lock is made", code)
    audit(p, "closed Duo, recovery code")
    snap(p, "26-journal-code")
    p.click("[data-act=code-done]")
    ok(p.wait_for_selector(".jcover .plate") is not None, "then the journal's cover shows")
    todays(p)
    p.fill('input[data-i="0"]', "Sun on the kitchen floor")
    p.fill("textarea.write", "Quiet day. Secretplumword stays between me and this page.")
    ok(see(p, "#jr-state", "Saved"), "the page saves itself", text(p, "#jr-state"))
    p.click("[data-act=jr-facts]")
    ok("Done: " in p.input_value("textarea.write") and "Mood: happy." in p.input_value("textarea.write"), "Bring in my day adds what was done and tracked", p.input_value("textarea.write"))
    ok(see(p, "#jr-state", "Saved"), "and saves again")
    audit(p, "closed Duo, journal page")
    snap(p, "27-journal-page")
    rows = raw_items(p)
    pages = [r for r in rows if r["kind"] == "page"]
    blob = json.dumps(rows)
    ok(len(pages) == 1 and set(pages[0]["data"]) == {"l", "i", "c"} and "Secretplumword" not in blob and "kitchen floor" not in blob and "plum cake" not in blob, "what's stored on the phone is scrambled: no words from the page, no passphrase")
    index(p)
    ok(see(p, ".index", "Quiet day") and see(p, ".index", "Today"), "the index lists it by its first words and its day", text(p, ".index"))
    audit(p, "closed Duo, journal index")
    p.click("[data-act=jr-lock]")
    ok(see(p, ".box", "Your journal is locked") and "Secretplumword" not in p.content(), "locking takes the words off the screen")
    snap(p, "28-journal-locked")
    p.fill("#pw", "plum cake at noon")
    p.click("form[data-form=unlock] .btn")
    ok(see(p, ".err", "doesn’t open it", 15000), "the wrong passphrase doesn't open it")
    p.fill("#pw", "plum cake at midnight")
    p.click("form[data-form=unlock] .btn")
    index(p)
    p.click(".index button")
    ok("Secretplumword" in p.input_value("textarea.write") and p.input_value('input[data-i="0"]') == "Sun on the kitchen floor", "the right passphrase brings the page back")
    p.click("[data-act=jr-lock]")
    p.fill("#pw", code.lower().replace("-", " "))
    p.click("form[data-form=unlock] .btn")
    ok(index(p), "the recovery code opens it too, however it's typed")
    p.reload()
    p.wait_for_selector(".nav")
    tab(p, "journal")
    ok(see(p, ".box", "Your journal is locked"), "closing the app locks the journal")
    p.fill("#pw", "plum cake at midnight")
    p.check("input[name=stay]")
    p.click("form[data-form=unlock] .btn")
    index(p)
    p.reload()
    p.wait_for_selector(".nav")
    tab(p, "journal")
    ok(index(p, 8000), "with Keep it open, it stays open on this phone")
    p.click(".bbar [data-act=settings]")
    p.click("[data-act=repass]")
    p.fill("#o1", "plum cake at midnight")
    p.fill("#n1", "seven small green frogs")
    p.click("form[data-form=repass] .btn")
    ok(toast(p, "Passphrase changed"), "the passphrase can be changed")
    close(p)
    p.click("[data-act=jr-lock]")
    p.fill("#pw", "plum cake at midnight")
    p.click("form[data-form=unlock] .btn")
    ok(see(p, ".err", "doesn’t open it", 15000), "the old passphrase stops working")
    p.fill("#pw", "seven small green frogs")
    p.click("form[data-form=unlock] .btn")
    ok(index(p), "the new one opens it")
    return code


def uid_of(email):
    import uuid
    return str(uuid.uuid5(uuid.NAMESPACE_DNS, email))


def synced(p, ms=20000):
    return see(p, ".sheet", "Everything is synced", ms)


def sync_now(p):
    tab(p, "today")
    p.click(".top [data-act=settings]")
    p.click(".sheet [data-act=sync]")
    good = synced(p)
    close(p)
    return good


def syncing(b, store, p):
    me = "kev@example.com"
    sign_in(p, me, "000000")
    ok(see(p, ".sheet .err", "invalid"), "a wrong sign-in code is refused", text(p, ".sheet .err"))
    p.fill("#f-code", "123456")
    p.click(".sheet form[data-form=code] .btn")
    ok(synced(p), "signing in copies the whole book to the server")
    close(p)
    rows = store.rows[uid_of(me)]
    kinds = {r["kind"] for r in rows.values()}
    ok({"task", "leaf", "log", "entry", "job", "did", "jar", "coin", "lock", "page", "setting"} <= kinds, "every kind of thing reached the server", str(sorted(kinds)))
    blob = json.dumps([r["data"] for r in rows.values()])
    ok("Secretplumword" not in blob and "kitchen floor" not in blob and "green frogs" not in blob and "Call mom back" in blob, "the server holds the journal only as scrambled text")

    # ---- a second device
    q = phone(b, "open")
    sign_in(q, me)
    ok(synced(q), "a second device signs in")
    close(q)
    ok(see(q, ".todos", "Call mom back") and p.evaluate("document.documentElement.dataset.theme") == q.evaluate("document.documentElement.dataset.theme"), "it shows the same to-dos and the same theme")
    tab(q, "pages")
    ok(len(q.query_selector_all(".card")) == 16, "and the same pages", str(len(q.query_selector_all(".card"))))
    tab(q, "journal")
    ok(see(q, ".box", "Your journal is locked"), "the journal arrives locked")
    q.fill("#pw", "seven small green frogs")
    q.click("form[data-form=unlock] .btn")
    index(q)
    q.click(".index button")
    ok("Secretplumword" in q.input_value("textarea.write"), "the same passphrase opens it on the second device")
    audit(q, "open Duo, journal page")
    snap(q, "40-open-journal", "open")
    q.fill("textarea.write", q.input_value("textarea.write") + "\nAdded from the other device.")
    ok(see(q, "#jr-state", "Saved"), "a page edited there saves")
    tab(q, "today")
    q.click('.todo:has-text("Call mom back") .open')
    q.fill("#f-title", "Call mom tonight")
    save(q)
    q.wait_for_function("() => !document.querySelector('.sheet')")
    q.wait_for_timeout(2200)
    ok(any(r["data"].get("title") == "Call mom tonight" for r in rows.values()), "an edit on one device reaches the server by itself")
    ok(sync_now(p) and see(p, ".todos", "Call mom tonight"), "and shows up on the other device", text(p, ".todos"))
    tab(p, "journal")
    index(p)
    p.click(".index button")
    ok("Added from the other device." in p.input_value("textarea.write"), "the journal page follows too")

    # ---- no signal
    store.down = True
    tab(p, "today")
    p.click('.todo:has-text("Return library books") .tick')
    p.click('.todo:has-text("Stretch") .open')
    p.fill("#f-title", "Stretch (phone one)")
    save(p)
    q.click('.todo:has-text("Stretch") .open')
    q.fill("#f-title", "Stretch a little")
    save(q)
    q.click('.todo:has-text("Stretch a little") .open')
    q.fill("#f-title", "Stretch (phone two, later)")
    save(q)
    p.wait_for_timeout(1800)
    p.click(".top [data-act=settings]")
    ok(see(p, ".sheet", "Can’t reach the server") and see(p, ".sheet", "waiting"), "with no signal, changes wait on the phone", text(p, ".sheet"))
    close(p)
    p.reload()
    p.wait_for_selector(".nav")
    ok(see(p, ".todos", "Stretch (phone one)") and p.get_attribute('.todo:has-text("Return library books") .tick', "aria-checked") == "true", "and they survive closing the app")
    store.down = False
    ok(sync_now(q) and sync_now(p), "when the signal is back, both devices sync")
    ok(see(p, ".todos", "Stretch (phone two, later)"), "when both changed the same to-do, the later change wins on both", text(p, ".todos"))
    ok(sync_now(q) and q.get_attribute('.todo:has-text("Return library books") .tick', "aria-checked") == "true", "and the tick made offline arrives")

    # ---- someone else, and signing out
    tab(q, "today")
    q.click(".top [data-act=settings]")
    q.click(".sheet [data-act=signout]")
    ok(toast(q, "Signed out") and q.query_selector("section[aria-label=Welcome]") is not None and len(raw_items(q)) == 0, "signing out clears that device")
    close(q)
    sign_in(q, "fern@example.com")
    ok(synced(q), "someone else signs in on it")
    close(q)
    tab(q, "pages")
    ok(len(q.query_selector_all(".card")) == 1 and "Call mom" not in json.dumps([r["data"] for r in store.rows.get(uid_of("fern@example.com"), {}).values()]), "and sees none of the first person's book")
    quick(q, "idea", "Fern's own idea")
    q.wait_for_timeout(2200)
    ok(sync_now(p) and "Fern" not in text(p, "#app") and len(store.rows[uid_of("fern@example.com")]) >= 1, "and nothing of theirs reaches the first person")
    q.context.close()


VIEWS = [("today", None), ("calendar", None), ("pages", None), ("pages", "leaf.mood"), ("pages", "leaf.sleep"), ("pages", "leaf.gym"), ("pages", "leaf.movies"), ("pages", "leaf.books"),
         ("pages", "leaf.anime"), ("pages", "leaf.car"), ("pages", "leaf.bills"), ("pages", "leaf.jars"), ("journal", None)]


def sizes(b, store):
    for size in SIZES:
        ph = phone(b, size)
        sign_in(ph, "kev@example.com")
        if not synced(ph):
            ok(False, f"{size}: signs in")
            continue
        close(ph)
        for name, lid in VIEWS:
            leaf(ph, lid) if lid else tab(ph, name)
            audit(ph, f"{size}, {lid or name}")
            if lid in (None, "leaf.mood", "leaf.movies", "leaf.sleep"):
                snap(ph, f"50-{size}-{(lid or name).replace('leaf.', '')}", size)
        tab(ph, "calendar")
        ph.click("[data-act=mode][data-v=week]")
        audit(ph, f"{size}, week")
        snap(ph, f"50-{size}-week", size)
        tab(ph, "journal")
        ph.fill("#pw", "seven small green frogs")
        ph.click("form[data-form=unlock] .btn")
        index(ph)
        audit(ph, f"{size}, journal index")
        ph.click(".index button")
        audit(ph, f"{size}, journal page")
        snap(ph, f"50-{size}-journal", size)
        tab(ph, "today")
        for sheet in ("settings", "paige"):
            ph.click(f".top [data-act={sheet}]")
            audit(ph, f"{size}, {sheet} sheet")
            close(ph)
        ph.click(".add")
        audit(ph, f"{size}, to-do sheet")
        snap(ph, f"50-{size}-sheet", size)
        close(ph)
        tab(ph, "pages")
        ph.click("[data-act=gallery]")
        audit(ph, f"{size}, page picker")
        close(ph)
        ph.context.close()


def scrolled(b, store):
    """A pop-up opened from the bottom of a scrolled page. iOS slides everything fixed off the screen if the page behind is locked with overflow."""
    for size in ("side", "fold", "open"):
        ph = phone(b, size)
        for t in ("One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"):
            ph.fill("#q-task", t)
            ph.keyboard.press("Enter")
        ph.evaluate("scrollTo(0, document.body.scrollHeight)")
        y, nav = ph.evaluate("scrollY"), ph.evaluate("document.querySelector('.nav').getBoundingClientRect().top")
        spot = ph.evaluate("document.querySelector('[data-act=hard]').getBoundingClientRect().top")
        ph.evaluate("document.querySelector('[data-act=hard]').click()")   # a tap that doesn't scroll anything out of the way first
        got = ph.evaluate("""(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), a = r('.shade'), s = r('.sheet'), b = getComputedStyle(document.body);
          return { shade: [a.top, a.bottom], sheet: s.top >= 0 && s.bottom <= innerHeight + 1, nav: r('.nav').top, link: document.querySelector('.page [data-act=hard]').getBoundingClientRect().top, hides: b.overflow + getComputedStyle(document.documentElement).overflow, scroll: scrollY, h: innerHeight }; })()""")
        ok(y > 40 and got["shade"] == [0, got["h"]] and got["sheet"] and abs(got["nav"] - nav) < 1, f"{size}: Hard day opens where you can see it, from the bottom of a long day", str(got))
        ok("hidden" not in got["hides"] and got["scroll"] == 0 and abs(got["link"] - spot) < 1, f"{size}: the page behind is pinned in place, with nothing left to scroll", str((got, spot)))
        snap(ph, f"52-{size}-hard", size)
        close(ph)
        ok(ph.evaluate("scrollY") == y, f"{size}: closing it leaves you where you were", str(ph.evaluate("scrollY")))
        ph.context.close()


def short_screen(b, store):
    """Dec 30, on Kevin's phone: opening pAIge slid the whole page up under the clock and left a gap at the bottom, and the journal had the
    same gap. A pinned page doesn't count as tall, so iOS cut the app's height (kit.real_edges does the same)."""
    where = "(() => { const r = (s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top) : null; }; return { h1: r('.page h1'), add: r('.quick'), nav: r('.nav'), top: getComputedStyle(document.documentElement).getPropertyValue('--top') }; })()"
    tall = "[Math.round(document.documentElement.getBoundingClientRect().height), document.documentElement.scrollHeight, innerHeight]"
    for size, clock in (("side", 82), ("open", 82), ("fold", 0), ("iphone", 59), ("iphone-side", 0), ("iphone-side-r", 0)):
        ph = phone(b, size)
        full = SIZES[size][1]
        ph.wait_for_timeout(1300)
        now = ph.evaluate(where)
        ok(ph.evaluate(tall)[2] == full and now["h1"] >= clock, f"{size}: a page with little on it still gets the whole screen, below the clock", str((now, ph.evaluate(tall))))
        for act in (".top [data-act=paige]", ".top [data-act=settings]", ".add"):
            ph.click(act)
            at_once = ph.evaluate(where)
            ph.wait_for_timeout(1300)   # the layout is read again every second
            later, a = ph.evaluate(where), ph.evaluate("document.querySelector('.shade').getBoundingClientRect().bottom")
            ok(at_once == now and later == now, f"{size}: nothing behind moves when {act.split('=')[-1].strip('.]')} opens", f"{now} {at_once} {later}")
            ok(ph.evaluate(tall) == [full, full, full] and a == full, f"{size}: and it's covered to the bottom", str((ph.evaluate(tall), a)))
            close(ph)
        tab(ph, "journal")
        ph.fill("#p1", "seven small green frogs")
        ph.fill("#p2", "seven small green frogs")
        ph.click("form[data-form=lock-new] .btn")
        ph.wait_for_selector(".code", timeout=15000)
        ph.click("[data-act=code-done]")
        index(ph)
        ph.wait_for_timeout(1300)
        got = ph.evaluate("(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), all = [...document.querySelectorAll('.book button')].map((e) => e.getBoundingClientRect()); return { book: r('.leaves').bottom, bar: r('.bbar').bottom, first: Math.min(...all.map((q) => q.top)), left: Math.min(r('.leaves').left, r('.bbar').left), right: Math.max(...all.map((q) => q.right), r('.leaves').right) }; })()")
        ok(ph.evaluate(tall) == [full, full, full] and full - max(got["book"], got["bar"]) <= 16, f"{size}: the journal reaches the bottom of the screen", str((got, ph.evaluate(tall))))
        ok(got["first"] >= clock, f"{size}: with nothing to tap under the clock", str(got))
        clear = {"iphone-side": 59}.get(size, 0), {"iphone-side-r": 59}.get(size, 0)   # only the end with the camera is kept clear
        ok(got["left"] - clear[0] <= 14 and SIZES[size][0] - got["right"] - clear[1] <= 18, f"{size}: and it runs from side to side", str(got))
        ph.evaluate("scrollTo(0, 60)")
        ok(ph.evaluate("scrollY") == 0, f"{size}: the book can't be pushed up", str(ph.evaluate("scrollY")))
        snap(ph, f"53-{size}-short", size)
        ph.context.close()


def folding(b, store):
    ph = phone(b, "fold")
    ph.fill("#q-task", "half typed")
    ph.set_viewport_size({"width": 669, "height": 951})
    ph.wait_for_timeout(1400)
    ok(ph.evaluate("document.documentElement.dataset.lay") == "one", "unfolding while typing leaves the page alone")
    ph.evaluate("document.activeElement.blur()")
    ph.wait_for_function("() => document.documentElement.dataset.lay === 'two'", timeout=5000)
    ok(ph.input_value("#q-task") == "half typed" and ph.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--top').trim()") == "82px", "once typing stops it becomes two pages, keeps what was typed, and stays below the top band")
    audit(ph, "unfolded, Today")
    ph.set_viewport_size({"width": 951, "height": 669})
    ph.wait_for_function("() => document.documentElement.dataset.lay === 'wide' && document.documentElement.hasAttribute('data-duoside')", timeout=5000)
    audit(ph, "turned sideways, Today")
    # iOS sometimes changes the size without telling the page
    ph.evaluate("addEventListener('resize', (e) => e.stopImmediatePropagation(), true)")
    ph.set_viewport_size({"width": 466, "height": 678})
    ph.wait_for_function("() => document.documentElement.hasAttribute('data-fold')", timeout=5000)
    ok(True, "a size change with no warning is still noticed")
    audit(ph, "folded again, Today")
    ph.context.close()


def night(b, store):
    ph = phone(b, "fold", at=NIGHT)
    sign_in(ph, "kev@example.com")
    ok(synced(ph), "at night: signs in")
    close(ph)
    ok(ph.evaluate("document.documentElement.dataset.theme") == "night" and any(m in text(ph, ".ttl .sub") for m in ("moon", "crescent", "quarter", "gibbous")), "after sunset the page turns starry and names the moon", text(ph, ".ttl .sub"))
    snap(ph, "60-night-today")
    for lid, name in (("leaf.mood", "60-night-mood"), ("leaf.movies", "60-night-movies"), ("leaf.books", "60-night-books"), ("leaf.sleep", "60-night-sleep")):
        leaf(ph, lid)
        audit(ph, f"night, {lid}")
        snap(ph, name)
    tab(ph, "pages")
    snap(ph, "60-night-pages")
    tab(ph, "calendar")
    snap(ph, "60-night-month")
    ph.context.close()
    op = phone(b, "open", at=NIGHT)
    sign_in(op, "kev@example.com")
    synced(op)
    close(op)
    snap(op, "61-night-open-today", "open")
    op.context.close()


def main(b, store):
    p = local(b, store)
    journal(p)
    syncing(b, store, p)
    sizes(b, store)
    folding(b, store)
    scrolled(b, store)
    short_screen(b, store)
    night(b, store)
    print(f"\npassed {passed}, failed {len(failed)}")
    if failed:
        print("FAILED:\n  " + "\n  ".join(failed))
        sys.exit(1)


if __name__ == "__main__":
    run(main)
