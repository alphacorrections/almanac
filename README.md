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
- **Journal:** a page a day with three good things. It's locked with a passphrase (see below).
- Four day themes, and a starry night mode that comes on at sunset.

## How it's put together

- `src/` is plain JavaScript and CSS. `node tools/build.mjs` bundles it into one file, `index.html`, which GitHub
  Pages serves from `main`. Commit the built `index.html` with your change.
- Everything is saved on the phone first (IndexedDB), so it works with no signal. Signed in, it syncs to a Supabase
  project: one table, `items`, where each row belongs to one person and the newest edit wins.
- `supabase/migrations/` holds the database. A push to `main` that changes `supabase/` runs
  `.github/workflows/supabase.yml`, which applies new migrations. It needs three repository secrets:
  `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_ID`, `SUPABASE_DB_PASSWORD`.
- `almanac.config.json` holds the project's address and its publishable key. That key is meant to be public;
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

## Testing

```
npm install
npm test
```

That runs the planner's rules and the journal lock (`tests/*.test.mjs`), the database's privacy rules on a
throwaway Postgres (`tests/db/run.sh`), and the whole app in a browser sized like the iPhone Duo, against a
stand-in server (`tests/e2e.py`, which needs Python with Playwright). `python3 tests/e2e.py shots` also saves
pictures to `tests/shots/`.

The browser test covers the Duo closed, open upright, open sideways, Split View and in a Safari tab. It checks that
nothing tappable sits in the clock pill's corner or in the top band, that nothing is centered on the fold, and that
the page follows a fold or turn.

Not tested yet: a real iPhone Duo, real sign-in emails, and the live database with real accounts.

## Not built yet

Chatting with pAIge, the scrapbook (photos, stickers and drawing on journal pages), reminders, sleep from a watch,
Google Calendar, and the link with Tally.
