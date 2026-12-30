# Almanac

A planner and journal that colors in as you go. It looks like a bullet journal: dotted paper, ink outlines, and
little drawings that fill with color when you do the thing. Each person keeps their own private book.

Live at https://alphacorrections.github.io/almanac/. On the iPhone, open it in Safari and add it to the Home Screen.

## What's in it

- **Today:** the week, a one-line add box that reads the day and time out of what you type, to-dos, the day's
  trackers to color in, and what's coming up. Finishing a to-do earns a sticker. If you fall behind, pAIge offers
  to shift the rest of the day.
- **Calendar:** a month of squares with to-dos and bills in them, and a week view.
- **Pages:** add and remove these whenever you like. Removing a page keeps what's in it.
  - Trackers, each drawn its own way: mood cats, a sleep wheel, a vine for habits, the month's doodle, mugs
    that fill, a 1 to 5 scale, a few words. You can make your own.
  - Lists that color in as you finish things: movies as popcorn, books on a shelf, sticky notes.
  - "When did I last…" for the car and the house, with mileage.
  - Bills (due dates only) and savings jars.
  - On my mind, for ideas that don't have a day yet.
- **Journal:** a page a day with three good things. It's locked with a passphrase (see below). Any page can
  become a scrapbook page: photos, stickers, washi tape, words and doodles, placed by hand.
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
- `supabase/functions/` holds three server functions, deployed by the same workflow:
  - `paige` sends the chat to the Claude API. It needs the function secret `ANTHROPIC_API_KEY` (set in the
    Supabase dashboard, under Edge Functions, Secrets). Without it pAIge says she isn't set up yet. Optional:
    `PAIGE_EMAILS` (comma-separated; only these accounts may chat), `PAIGE_MODEL` (default `claude-opus-5-6`),
    `PAIGE_DAILY_CAP` (messages per person per day, default 40) and `PAIGE_DAILY_TOTAL` (for everyone, default 150).
  - `push` delivers reminders. The app works out the next week of reminders from the plan and saves them with
    their times; a database job calls the function every minute to send what's due. The push itself is empty.
    The phone then asks the server what to show, so nothing from the planner passes through Apple's or Google's
    push servers. The signing keys are made by the function on first use. There's nothing to set up by hand.
  - `sleep` fills in the Sleep tracker from a watch: Garmin Connect to Apple Health, then an iPhone Shortcut posts
    the night here with a key made in Settings. The key can only add sleep. A night typed by hand is never changed.
- The Tally link: Tally's Settings makes a code, and Almanac's Settings takes it. Tally's `almanac` function answers
  with the name, date and amount of each bill and card payment due, and nothing else. The dates are kept on the phone,
  not in Almanac's database. Ticking one off here doesn't tell Tally.
- `src/flow.js` lays out a day (blocks as long as the thing takes, free time between, now) and the side-by-side week.
- `src/drag.js` moves a block when it's held and slid. A to-do can also carry `steps` (ticked in `stepOn`, per day for a
  repeat), `afterId` (the to-do it comes right after) or `after` (a cue in words), and a picked `icon` and `color`.
- Lines for hard days are `line` items. They're saved like to-dos, not locked, and never put in what pAIge is sent.
- `src/prompts.js` holds the journal's questions. They change daily, and everyone gets the same one on the same day.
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
- Fonts are Shantell Sans and Caveat Brush, both under the SIL Open Font License (`fonts/LICENSE.txt`).
  Sunset and moon phase come from SunCalc, worked out on the phone.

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
pages, and couldn't read them if she were.

## Testing

```
npm install
npm test
```

That runs:

- the planner's rules, the journal lock, what pAIge may change, and the reminder planner (`tests/*.test.mjs`)
- the database's privacy rules on a throwaway Postgres (`tests/db/run.sh`)
- the two server functions for real, in Deno, against that Postgres, with stand-ins for sign-in, Claude and the
  phones' push service (`tests/fn/run.sh`)
- the whole app in a browser sized like the iPhone Duo, against a stand-in server (`tests/e2e.py` and
  `tests/e2e2.py`, which need Python with Playwright). Add `shots` to save pictures to `tests/shots/`.

The browser test covers the Duo closed, open upright, open sideways, Split View and in a Safari tab. It checks that
nothing tappable sits in the clock pill's corner or in the top band, that nothing is centered on the fold, and that
the page follows a fold or turn.

Not tested yet: a real iPhone Duo, a real push arriving on a phone, and the sleep Shortcut on a real
iPhone.

## Not built yet

Google Calendar, and sending costs or goals to Tally.
