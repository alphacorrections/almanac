# Almanac

A planner and journal that colors in as you go. It looks like a bullet journal: dotted paper, ink outlines, and
little drawings that fill with color when you do the thing. Each person keeps their own private book.

Live at https://alphacorrections.github.io/almanac/. On the iPhone, open it in Safari and add it to the Home Screen.

## What's in it

- **Today:** the week, a one-line add box that reads the day and time out of what you type, to-dos, the day's
  trackers to color in (swipe over a drawing to do it by hand; Art and creativity asks what you made first), and what's coming up. Finishing a to-do earns a sticker. If you fall behind, pAIge offers
  to shift the rest of the day.
- **Calendar:** a month of squares with to-dos and bills in them, and a week view. Tap the drawings over a month to
  pick others. An event can invite other people on Almanac. When they say yes it's on their calendar too, and changes
  and cancellations follow. They see that event and nothing else.
- **Pages:** add and remove these whenever you like. Removing a page keeps what's in it.
  - Trackers, each drawn its own way: mood cats, a sleep wheel, a vine for habits, the month's doodle, mugs
    that fill, a 1 to 5 scale, a few words. You can make your own, and pick its drawings from six sets (botanical,
    celestial, seasonal, cute, minimalist, everyday) or have one of each. Ten characters can wear your mood.
  - Lists that color in as you finish things: movies as popcorn, books on a shelf, sticky notes.
  - "When did I last…" for the car and the house, with mileage.
  - Bills (due dates only) and savings jars.
  - On my mind, for ideas that don't have a day yet.
- **Journal:** a book. The passphrase (see below) opens the cover onto an index of every entry and a New Entry button,
  and pages turn. A day has a writing page and a free page. Text boxes, photos, stickers, washi tape and drawing go anywhere on
  either one, over the fold too, all placed, sized and turned by hand. Two fingers on the paper zoom in for small writing. A day can
  take more pages, two at a time, and the index still lists it once. Describe a sticker, banner or frame and pAIge draws it. Extra pages can start blank. The cover's color, pattern, title and stickers are yours.
- **pAIge:** a chat with Claude about your plans. She can propose changes (add or move a to-do, add a bill, save
  an idea, fill in a tracker, add to a list). Nothing changes until you tap the change she proposes.
- **Reminders:** a push before a timed to-do, the plan each morning, a nudge to color in the trackers, and a
  heads-up the evening before a bill. Each to-do can have its own lead time, or none.
- Four day themes, and a starry night mode that comes on at sunset.

## How it's put together

- `src/` is plain JavaScript and CSS. `node tools/build.mjs` bundles it into one file, `index.html`, which GitHub
  Pages serves from `main`. Commit the built `index.html` with your change.
- Everything is saved on the phone first (IndexedDB), so it works with no signal. Signed in, it syncs to a Supabase
  project: one table, `items`, where each row belongs to one person and the newest edit wins.
- `supabase/migrations/` holds the database. A push to `main` that changes `supabase/` runs
  `.github/workflows/supabase.yml`, which applies new migrations. It needs three repository secrets:
  `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_ID`, `SUPABASE_DB_PASSWORD`.
- `supabase/functions/` holds six server functions, deployed by the same workflow:
  - `paige` sends the chat to the Claude API. It needs the function secret `ANTHROPIC_API_KEY` (set in the
    Supabase dashboard, under Edge Functions, Secrets). Without it pAIge says she isn't set up yet. Optional:
    `PAIGE_EMAILS` (comma-separated; only these accounts may chat), `PAIGE_MODEL` (default `claude-opus-5-6`),
    `PAIGE_DAILY_CAP` (messages per person per day, default 40) and `PAIGE_DAILY_TOTAL` (for everyone, default 150).
  - `sticker` draws stickers from a description. Claude answers in simple shapes, one per line, and each is passed on as it arrives, so
    the app can show it being drawn. It uses pAIge's key, on/off list and daily limits (a drawing counts as one message). Optional:
    `STICKER_MODEL` (default: pAIge's), `STICKER_EFFORT` (default `low`; higher draws more carefully and more slowly).
  - `push` delivers reminders. The app works out the next week of reminders from the plan and saves them with
    their times; a database job calls the function every minute to send what's due. The push itself is empty.
    The phone then asks the server what to show, so nothing from the planner passes through Apple's or Google's
    push servers. The signing keys are made by the function on first use. There's nothing to set up by hand.
  - `sleep` fills in the Sleep tracker from a watch: Garmin Connect to Apple Health, then an iPhone Shortcut posts
    the night here with a key made in Settings. The key can only add sleep. A night typed by hand is never changed.
  - `share` carries invitations. Someone is invited by the email they use for Almanac. The server keeps the event's name, date,
    time, length, repeat, icon and color, and only for events somebody was invited to. Notes, steps and everything else stay
    out. Only the person who made the event can change it; a guest can say yes or no, tick it off, or drop out. Its tables
    (`shared_events`, `shared_guests`, `people`) can only be read by the function. Open apps ask about once a minute, and a push
    goes to phones with reminders on.
  - `spotify` is described below.
- The Tally link: Tally's Settings makes a code, and Almanac's Settings takes it. Tally's `almanac` function answers
  with the name, date and amount of each bill and card payment due, and nothing else. The dates are kept on the phone,
  not in Almanac's database. Ticking one off here doesn't tell Tally.
- `src/flow.js` lays out a day (blocks as long as the thing takes, free time between, now) and the side-by-side week.
- `src/drag.js` moves a block when it's held and slid. A to-do can also carry `steps` (ticked in `stepOn`, per day for a
  repeat), `afterId` (the to-do it comes right after) or `after` (a cue in words), and a picked `icon` and `color`.
- Lines for hard days are `line` items. They're saved like to-dos, not locked, and never put in what pAIge is sent.
- `src/prompts.js` holds the journal's questions. They change daily, and everyone gets the same one on the same day.
- `src/stamps.js` holds the 150 drawings for trackers and months. `mix:<set>` in a tracker's icon means one of each.
- `src/views/book.js` is the journal's cover, index and pages, `src/views/scrap.js` what's placed on its pages and the tools, and `src/flip.js` turns
  the page (with reduced motion on, it just changes). A page bends as it goes over: `src/curl.js` works out the shape, and `flip.js` cuts the
  page into upright strips and moves each one. Pages are drawn first and only then start to move, as flat layers, and a sideways
  drag carries the page under the finger. A jump of several entries takes a few blank pages with it. The book runs to the edges of the screen, and everything to tap in it is in one bar, with the tools above it. Fields an entry doesn't know are kept when it's saved.
  More pages for a day are entries of their own, with `of` (the first one) and `n` (their place after it).
- `src/surface.js` is where things are. An entry keeps its placed things in `art`, in units of 1/1000 of a page's width, so they land in the
  same spot on every screen. One on the writing page (`pg: "w"`) is measured from the part it was put next to (`at`), down to the line of
  writing (`ch`), so it stays by those words when they wrap differently. Whatever crosses the fold is drawn on both pages. Zoomed in, the
  book sits in a box that scrolls both ways, and a line drawn there keeps how far in it was (`z`).
- `src/flair.js` is the flourishes (things landing, stars, pop-ups rising, rows making room) and `src/crayon.js` is coloring in, by a tap or by
  hand. Both only add layers that are thrown away after, and with reduced motion on they stand still.
- `src/hands.js` is every touch on the pages. Whatever is held is a copy above the book, and only that moves, once a frame. Nothing is
  redrawn or saved until it's let go. The line being drawn is above the book too, so both can cross the fold. Parts of a page that haven't
  changed are skipped in a redraw (`data-sig` in `src/morph.js`).
- `src/mine.js` checks each shape of a drawing that was made to order and rebuilds it from plain numbers and colors. Nothing from the
  server is put on the page as it came. A drawing is kept whole on the page it's on, and in a locked `mine` item for next time.
- `src/views/inks.js` draws the brushes and `src/views/stickers.js` holds the sticker sheets. A page keeps only points and names.
- Spotify: the `spotify` function names pasted songs, and makes private playlists. It needs the function secrets `SPOTIFY_CLIENT_ID`
  and `SPOTIFY_CLIENT_SECRET` from an app at developer.spotify.com (the owner needs Premium, and at most five people can be
  added to it), with `https://carftlszmgdytcpmyguh.supabase.co/functions/v1/spotify` as its redirect URI. Songs with a Spotify
  link are never put in what pAIge is sent, because Spotify's terms don't allow it.
- `src/lookback.js` is the look back and the words said when something gets finished. What it's built on:
  - True, specific feedback helps motivation; prizes for finishing can hurt it (Deci, Koestner and Ryan 1999). So: no points, no badges.
  - Seeing progress written down helps people reach goals (Harkin et al. 2016). So: a sticker per finished thing, and a week and month to look at.
  - A broken streak makes people quit (Silverman and Barasch 2023). So: it counts days done, never days missed, and notices coming back.
  - "I'm wonderful" lines can make people with low self-esteem feel worse (Wood et al. 2009). So: it only says what happened.
  Any new wording should keep to those.
- The Spotter link works the same way (Spotter's Settings, Almanac). `src/spotter.js` shows finished workouts and Oura
  nights, and colors in Gym and Sleep. A day logged by hand wins. Oura's API terms don't allow its data to go to an AI
  model, so nothing from the ring is ever put in what pAIge is sent; the browser tests check that.
- `almanac.config.json` holds the project's address and its publishable key, and Tally's and Spotter's addresses. That key is meant to be public;
  the database's row rules are what keep each book private.
- Sign-in is a code by email, with no password. The emails go out through the SMTP settings in Supabase Auth.
- `version.json` is how an open app learns there's an update. Change it with every release.
- The page behind a pop-up is pinned (`freeze` in `src/main.js`), not locked with `overflow: hidden`. In a Home Screen app iOS slides everything
  fixed off the screen when that's done to a scrolled page (WebKit bug 259568).
- The page is always at least a screen tall in the Home Screen app (`[data-app]` in `src/style.css`, `--full` from `src/layout.js`). When it isn't, iOS cuts
  the app's height by the clock strip and leaves a gap at the bottom (WebKit bug 301108), and a pinned body doesn't count as tall. For the same reason
  the band under the clock on the open Duo is a fixed 82 points, not worked out from the height. The test phones do all of this too (`real_edges` in `tests/kit.py`).
- On other iPhones held sideways, `data-eye` says which end the camera is at, and the other end is used.
- The icon is `tools/icon.svg`. After changing it, run `python3 tools/icons.py`, raise the `?v=` on the icon links, and raise `CACHE` in `sw.js`.
- Fonts are Shantell Sans and Caveat Brush, both under the SIL Open Font License (`fonts/LICENSE.txt`).
  Sunset and moon phase come from SunCalc, worked out on the phone.

## When something around it breaks

- **The site.** `sw.js` keeps the last version that opened. It waits 4 seconds for a newer one, then opens the kept one. A new release only replaces it once the app has said it started (`up()` in `src/main.js`), so a release that crashes is swapped for the last good one by itself. The small script above the app in `src/index.template.html` does the swap, and says what's wrong in plain words if there's nothing to go back to.
- **The connection.** Every request has a limit (`limit()` in `src/cloud.js`). After a miss, syncing tries again in 2 to 4 seconds, then waits longer each time, up to about a minute. Only the sign-in server saying no signs a phone out.
- **One bad row.** The server takes a batch or none of it, so `send()` in `src/sync.js` halves a refused batch until only the bad row is left out. It stays on the phone, and the app says which thing it is.
- **The functions.** `within()` ends a stuck request, and `oops()` writes one line to the log with a `ref`. If sign-in can't be asked, that's a 503, never "Sign in again". Claude gets 110 seconds and two more tries when it's busy. No answer isn't counted against the day.
- **Reminders.** A reminder is claimed, sent, and only then marked sent. If no phone could be reached it's tried again for 15 minutes. If the function is stopped partway, the next run picks it up after 2 minutes.
- **Database changes.** Start with `set lock_timeout = '5s'`. Add columns and tables first, and take old ones away in a later release. Add rules as `not valid`, and validate them in the next file.
- **Watching.** `.github/workflows/watch.yml` opens the site and asks the push function for `{"action":"health"}` every half hour. GitHub emails when it fails.

## The journal's lock

Journal pages are encrypted on the phone before they're saved or synced (AES-GCM, with a key stretched from the
passphrase by PBKDF2). The server only ever holds scrambled text. A recovery code is shown once when the journal
is made, and it's the only other way in. If the passphrase and the code are both lost, the pages can't be read by
anyone. Changing the passphrase doesn't change the code. To-dos, trackers and lists are not encrypted this way;
they're private through the database's row rules.

Everything on a scrapbook page is locked the same way, photos included. A photo is made smaller on the phone
(1280 pixels across at most), encrypted, and synced in pieces as `blob` rows. A photo taken off a page is blanked
on the server about ten minutes later, which leaves time for Undo.

pAIge is sent the plan, trackers, lists, ideas and savings jars with each message. She is never sent journal
pages, and couldn't read them if she were. When she draws a sticker, she's sent the description typed for it, and the sticker itself when it's
being changed. Nothing else on the page goes with it, and the server doesn't keep either one.

## Testing

```
npm install
npm test
```

That runs:

- the planner's rules, the journal lock, what pAIge may change, and the reminder planner (`tests/*.test.mjs`)
- the database's privacy rules on a throwaway Postgres (`tests/db/run.sh`)
- the server functions for real, in Deno, against that Postgres, with stand-ins for sign-in, Claude and the
  phones' push service (`tests/fn/run.sh`)
- the whole app in a browser sized like the iPhone Duo, against a stand-in server (`tests/e2e.py`,
  `tests/e2e2.py` and `tests/e2e3.py`, which need Python with Playwright). Add `shots` to save pictures to `tests/shots/`.
- outages: the site down, a weak signal, a release that doesn't start, rows the server refuses (`tests/steady.py`)

The browser test covers the Duo closed, closed and sideways, open upright, open sideways, Split View and in a Safari tab. It checks that
nothing tappable sits in the clock pill's corner or in the top band, that nothing is centered on the fold, and that
the page follows a fold or turn.

`tests/oldbook.mjs` makes a journal as 2026.12.30.3 saved it, so the tests can check that old pages still open unchanged.

`python3 tests/drag.py` times dragging and drawing on a very full page in the same engine as `film.py`. `python3 tests/film.py` films page turns in WebKitGTK, which is Safari's engine, and counts the frames. It isn't part of `npm test`; what it needs is
listed at the top of the file.

Not tested on a real iPhone yet: the bending page turn, coloring in by hand, the flourishes, dragging as it is now, stickers drawn by Claude itself (the tests use drawings in
the same form, `tests/sketches.json`), invitation pushes, and the sleep Shortcut.

## Not built yet

Google Calendar, and sending costs or goals to Tally.
