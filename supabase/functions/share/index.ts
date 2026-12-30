// Invitations between Almanac users. Signed in, the app can ask it to:
//   {action:"find", email}                  -> is this someone on Almanac, and what name do they go by?
//   {action:"sync", name, events, cancel}   -> saves what I've shared or called off, and answers with everything I'm part of
//   {action:"answer", owner, id, yes}       -> says yes or no to an invitation
// Only the fields in clean() below are ever kept, so notes, steps, ticks and the rest of a planner can't come along even
// if an app sent them. A guest only ever gets back events they were invited to.
import { cors, db, json, userOf } from "../_shared/util.ts";

const DAY = /^\d{4}-\d\d-\d\d$/, ID = /^[A-Za-z0-9-]{8,36}$/, WORD = /^[a-z]{1,20}$/;
const REPEATS = new Set(["", "daily", "weekdays", "weekly", "biweekly", "monthly", "yearly"]);
const MAX_GUESTS = 12, FINDS = 40, ASKS = 60, MOST = 200;
const str = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const int = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const okDay = (s: unknown) => typeof s === "string" && DAY.test(s) && !isNaN(Date.parse(s + "T12:00:00Z")) && new Date(s + "T12:00:00Z").toISOString().slice(0, 10) === s;

type Data = { title: string; date: string; time: number | null; dur: number | null; repeat: string; skip: string[]; icon: string; color: string };
/* What gets shared, and nothing else. Always the same fields in the same order, so two copies can be compared as text. */
// deno-lint-ignore no-explicit-any
function clean(x: any): Data | null {
  const title = str(x && x.title, 300);
  if (!title || !okDay(x.date)) return null;
  const skip = [...new Set((Array.isArray(x.skip) ? x.skip : []).filter(okDay) as string[])].sort().slice(-60);
  return { title, date: x.date, time: int(x.time, 0, 1439), dur: int(x.dur, 1, 1440), repeat: REPEATS.has(x.repeat) ? x.repeat : "", skip: x.repeat ? skip : [], icon: WORD.test(x.icon || "") ? x.icon : "", color: WORD.test(x.color || "") ? x.color : "" };
}
const same = (a: Data, b: Data) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));
const moved = (a: Data, b: Data) => a.date !== b.date || a.time !== b.time || a.repeat !== b.repeat;

const clock = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "AM" : "PM"}`;
const says = (d: Data) => new Date(d.date + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }) + (d.time == null ? "" : ` at ${clock(d.time)}`);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const user = await userOf(req);
    if (!user) return json({ ok: false, error: "Sign in again." }, 401);
    const b = await req.json().catch(() => ({})), sql = db(), me = user.id;
    const nameOf = (p: { name?: string | null; email?: string | null }) => p.name || String(p.email || "Someone").split("@")[0];

    /* Counts today's lookups or invitations, so nobody can use this to test a long list of addresses. */
    const count = async (what: "finds" | "asks", most: number) => {
      const add = what === "finds" ? [1, 0] : [0, 1];
      const r = await sql`insert into public.people (user_id, day, finds, asks) values (${me}, current_date, ${add[0]}, ${add[1]})
        on conflict (user_id) do update set finds = (case when public.people.day = current_date then public.people.finds else 0 end) + ${add[0]}, asks = (case when public.people.day = current_date then public.people.asks else 0 end) + ${add[1]}, day = current_date
        returning finds, asks`;
      return r[0][what] <= most;
    };
    /* A push, handed to the reminders job. It goes out within a minute, to the devices where they've turned reminders on. */
    const tell = (uid: string, title: string, body: string, tag: string) =>
      sql`insert into public.nudges (user_id, id, at, title, body, tag, url) values (${uid}, ${"inv." + crypto.randomUUID()}, now(), ${title.slice(0, 120)}, ${body.slice(0, 300)}, ${tag.slice(0, 60)}, 'today')`;

    /* Everything I'm part of: what I've shared with who's coming, and what I've been invited to. */
    const mine = async () => {
      const since = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
      const sent = await sql`
        select e.id, e.data, e.cancelled, coalesce(json_agg(json_build_object('email', lower(u.email), 'name', coalesce(p.name, ''), 'status', g.status) order by g.changed_at, u.email) filter (where g.guest is not null and g.status <> 'off'), '[]') as guests
        from public.shared_events e
        left join public.shared_guests g on g.owner = e.owner and g.event_id = e.id
        left join auth.users u on u.id = g.guest left join public.people p on p.user_id = g.guest
        where e.owner = ${me} and (e.data->>'repeat' <> '' or e.data->>'date' >= ${since})
        group by e.id, e.data, e.cancelled, e.changed_at order by e.changed_at desc limit 500`;
      const got = await sql`
        select e.owner, e.id, e.data, (e.cancelled or g.status = 'off') as cancelled, g.status, lower(u.email) as email, coalesce(p.name, '') as name
        from public.shared_guests g
        join public.shared_events e on e.owner = g.owner and e.id = g.event_id
        join auth.users u on u.id = e.owner left join public.people p on p.user_id = e.owner
        where g.guest = ${me} and (e.data->>'repeat' <> '' or e.data->>'date' >= ${since})
        order by e.changed_at desc limit 500`;
      return { ok: true, sent: sent.map((r) => ({ id: r.id, data: clean(r.data), cancelled: r.cancelled, guests: r.guests })), got: got.map((r) => ({ owner: r.owner, id: r.id, data: clean(r.data), cancelled: r.cancelled, status: r.status, email: r.email, name: r.name })) };
    };

    if (b.action === "find") {
      const email = str(b.email, 200).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: "That doesn’t look like an email address." });
      if (email === user.email.toLowerCase()) return json({ ok: false, error: "That’s you. You’re already going." });
      if (!(await count("finds", FINDS))) return json({ ok: false, error: "That’s a lot of looking people up for one day. Try again tomorrow." });
      const r = await sql`select coalesce(p.name, '') as name from auth.users u left join public.people p on p.user_id = u.id where lower(u.email) = ${email} limit 1`;
      return r.length ? json({ ok: true, email, name: r[0].name }) : json({ ok: false, error: "Nobody on Almanac uses that email. Check which one they sign in with." });
    }

    if (b.action === "sync") {
      if (typeof b.name === "string") await sql`insert into public.people (user_id, name) values (${me}, ${str(b.name, 40)}) on conflict (user_id) do update set name = excluded.name where public.people.name <> excluded.name`;
      const from = nameOf({ name: (await sql`select name from public.people where user_id = ${me}`)[0]?.name, email: user.email }), unknown = new Set<string>();
      let full = false;
      for (const x of (Array.isArray(b.events) ? b.events : []).slice(0, MOST)) {
        const id = String((x && x.id) || ""), d = clean(x);
        if (!ID.test(id) || !d) continue;
        const emails = [...new Set((Array.isArray(x.guests) ? x.guests : []).map((e: unknown) => str(e, 200).toLowerCase()))].slice(0, MAX_GUESTS) as string[];
        const who = emails.length ? await sql`select id, lower(email) as email from auth.users where lower(email) in ${sql(emails)} and id <> ${me}` : [];
        for (const e of emails) if (!who.some((w) => w.email === e)) unknown.add(e);
        const old = (await sql`select data, cancelled from public.shared_events where owner = ${me} and id = ${id}`)[0];
        if (!old && !who.length) continue;
        const was = old ? clean(old.data) : null, shifted = !!was && !old.cancelled && moved(was, d), renamed = !!was && !old.cancelled && !shifted && was.title !== d.title;
        await sql`insert into public.shared_events (owner, id, data) values (${me}, ${id}, ${sql.json(d as never)})
          on conflict (owner, id) do update set data = excluded.data, cancelled = false, changed_at = now()`;
        const now = await sql`select guest, status from public.shared_guests where owner = ${me} and event_id = ${id}`;
        // One day moved out of a repeat is its own event. Whoever is coming to the repeat is coming to that too.
        const origin = ID.test(String(x.origin || "")) && x.origin !== id ? await sql`select guest from public.shared_guests where owner = ${me} and event_id = ${String(x.origin)} and status = 'yes'` : [];
        for (const w of who) {
          const g = now.find((n) => n.guest === w.id), yes = origin.some((o) => o.guest === w.id);
          if (g && g.status !== "off") {
            if (g.status === "no" && shifted) { await sql`update public.shared_guests set status = 'asked', changed_at = now() where owner = ${me} and event_id = ${id} and guest = ${w.id}`; await tell(w.id, `${from} moved ${d.title}`, `Now ${says(d)}. Can you make it?`, "inv." + id); }
            else if (old && old.cancelled && g.status !== "no") await tell(w.id, `${d.title} is back on`, says(d), "inv." + id);
            else if (g.status === "yes" && (shifted || renamed)) await tell(w.id, shifted ? `${from} moved ${was!.title}` : `${was!.title} is now ${d.title}`, shifted ? `Now ${says(d)}` : says(d), "inv." + id);
            continue;
          }
          if (!yes && !(await count("asks", ASKS))) { full = true; continue; }
          await sql`insert into public.shared_guests (owner, event_id, guest, status) values (${me}, ${id}, ${w.id}, ${yes ? "yes" : "asked"}) on conflict (owner, event_id, guest) do update set status = excluded.status, changed_at = now()`;
          await tell(w.id, yes ? `${from} moved ${d.title}` : `${from} invited you to ${d.title}`, yes ? `Just this once: ${says(d)}` : says(d), "inv." + id);
        }
        for (const g of now) if (g.status !== "off" && !who.some((w) => w.id === g.guest)) {
          await sql`update public.shared_guests set status = 'off', changed_at = now() where owner = ${me} and event_id = ${id} and guest = ${g.guest}`;
          if (g.status === "yes") await tell(g.guest, `${d.title} is off your calendar`, `${from} changed who’s invited.`, "inv." + id);
        }
      }
      for (const id of (Array.isArray(b.cancel) ? b.cancel : []).map(String).filter((x: string) => ID.test(x)).slice(0, MOST)) {
        const e = (await sql`update public.shared_events set cancelled = true, changed_at = now() where owner = ${me} and id = ${id} and not cancelled returning data`)[0];
        if (!e) continue;
        const d = clean(e.data)!;
        for (const g of await sql`select guest from public.shared_guests where owner = ${me} and event_id = ${id} and status = 'yes'`) await tell(g.guest, `${from} called off ${d.title}`, `It was ${says(d)}.`, "inv." + id);
      }
      return json({ ...(await mine()), unknown: [...unknown], ...(full ? { error: "That’s a lot of invitations for one day. The rest can go out tomorrow." } : {}) });
    }

    if (b.action === "answer") {
      const owner = String(b.owner || ""), id = String(b.id || ""), yes = b.yes === true;
      if (!/^[0-9a-f-]{36}$/.test(owner) || !ID.test(id)) return json({ ok: false, error: "That invitation isn’t there anymore." });
      if (typeof b.name === "string") await sql`insert into public.people (user_id, name) values (${me}, ${str(b.name, 40)}) on conflict (user_id) do update set name = excluded.name`;
      const r = await sql`update public.shared_guests g set status = ${yes ? "yes" : "no"}, changed_at = now() from public.shared_events e
        where g.owner = ${owner} and g.event_id = ${id} and g.guest = ${me} and g.status in ('asked', 'yes', 'no') and e.owner = g.owner and e.id = g.event_id and not e.cancelled returning e.data`;
      if (!r.length) return json({ ...(await mine()), ok: false, error: "That invitation isn’t there anymore." });
      const d = clean(r[0].data)!, from = nameOf({ name: (await sql`select name from public.people where user_id = ${me}`)[0]?.name, email: user.email });
      await tell(owner, yes ? `${from} is coming to ${d.title}` : `${from} can’t make it to ${d.title}`, says(d), "ans." + id);
      return json(await mine());
    }
    return json({ ok: false, error: "Unknown request." });
  } catch (e) {
    console.error("share", e);
    return json({ ok: false, error: "Something went wrong on the server. Try again." });
  }
});
