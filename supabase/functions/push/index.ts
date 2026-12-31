// Reminders: push notifications for Almanac.
//
// How a reminder gets to a phone:
//   1. The app works out the next few days of reminders from the person's own plan and saves them here
//      ({action:"plan"}), each with the moment it should arrive.
//   2. Every minute the database calls this function ({"tick":true}). Anything due is put in push_queue
//      for each of that person's devices, and each device gets an empty Web Push "wake up". A reminder is
//      only marked sent once a device has been reached. If none could be, it's tried again for 15 minutes.
//   3. The app's service worker wakes, asks for its queue ({action:"pull"}), and shows it.
// An empty push needs only a signed token (VAPID), so there is no message encryption to get wrong,
// and nothing from the planner travels through Apple's or Google's push servers.
//
// The signing key pair is made here the first time and kept in push_keys. No secret to set by hand.
import { cors, cut, db, json, oops, tickOk, userOf, within } from "../_shared/util.ts";

const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const enc = (s: string) => new TextEncoder().encode(s);
const CONTACT = Deno.env.get("PUSH_CONTACT") || "https://alphacorrections.github.io/almanac/";
const TEST = Deno.env.get("ALMANAC_TEST") === "1";   // the local tests use plain http addresses
const WAKE_WAIT = +(Deno.env.get("PUSH_WAIT_MS") || 8000);   // how long a phone's push service gets to answer
const okEndpoint = (ep: string) => (TEST ? /^https?:\/\/\S{10,1000}$/ : /^https:\/\/\S{20,1000}$/).test(ep);

let _keys: { pub: string; key: CryptoKey } | null = null;
async function keys() {
  if (_keys) return _keys;
  const sql = db();
  let rows = await sql`select pub, priv from public.push_keys where id = 1`;
  if (!rows.length) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const pub = b64u(await crypto.subtle.exportKey("raw", kp.publicKey)), priv = await crypto.subtle.exportKey("jwk", kp.privateKey);
    await sql`insert into public.push_keys (id, pub, priv) values (1, ${pub}, ${sql.json(priv as never)}) on conflict (id) do nothing`;
    rows = await sql`select pub, priv from public.push_keys where id = 1`;
  }
  const key = await crypto.subtle.importKey("jwk", rows[0].priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  _keys = { pub: rows[0].pub, key };
  return _keys;
}

/* Wake one device. true = handed to the push service; false = it didn't take it (a device that's gone is removed). */
async function wake(endpoint: string): Promise<boolean> {
  const k = await keys(), sql = db();
  if (!okEndpoint(endpoint)) { await sql`delete from public.push_subs where endpoint = ${endpoint}`; return false; }
  const aud = new URL(endpoint).origin;
  const head = b64u(enc(JSON.stringify({ typ: "JWT", alg: "ES256" }))), claims = b64u(enc(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: CONTACT })));
  const sig = b64u(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k.key, enc(head + "." + claims)));
  let status = 0;
  try {
    const r = await fetch(endpoint, { method: "POST", headers: { Authorization: "vapid t=" + head + "." + claims + "." + sig + ", k=" + k.pub, TTL: "3600", Urgency: "high", "Content-Length": "0" }, signal: AbortSignal.timeout(WAKE_WAIT) });
    status = r.status; await r.body?.cancel();
  } catch { status = 0; }
  if (status === 404 || status === 410) { await sql`delete from public.push_subs where endpoint = ${endpoint}`; return false; }
  if (status >= 200 && status < 300) { await sql`update public.push_subs set last_ok = now(), fails = 0 where endpoint = ${endpoint}`; return true; }
  await sql`update public.push_subs set fails = fails + 1 where endpoint = ${endpoint}`;
  await sql`delete from public.push_subs where endpoint = ${endpoint} and fails >= 40`;
  return false;
}

type Note = { title: string; body: string; tag: string; url: string };
/* Queue a note for every device a person has, then wake them all at once. Says how many devices there are and how many were
   reached. The same note still waiting for a device isn't queued twice, so trying again never shows it twice. */
async function notify(uid: string, n: Note): Promise<{ devices: number; reached: number }> {
  const sql = db(), subs = await sql`select endpoint from public.push_subs where user_id = ${uid}`, [title, body, tag, url] = [cut(n.title, 120), cut(n.body, 300), cut(n.tag, 60), cut(n.url, 60)];
  const got = await Promise.all(subs.map(async (s) => {
    await sql`insert into public.push_queue (endpoint, title, body, tag, url) select ${s.endpoint}, ${title}, ${body}, ${tag}, ${url}
      where not exists (select 1 from public.push_queue where endpoint = ${s.endpoint} and title = ${title} and body = ${body} and tag = ${tag} and fetched_at is null and created_at > now() - interval '20 minutes')`;
    return await wake(s.endpoint);
  }));
  return { devices: subs.length, reached: got.filter(Boolean).length };
}

/* Send what's due. Rows are claimed in one step, so two ticks that overlap never send the same reminder twice. A claim runs out
   after two minutes: if this function is stopped partway, the next one picks up what it was holding. */
async function tick() {
  const sql = db();
  const due = await sql`
    update public.nudges set claimed_at = now()
    where (user_id, id) in (
      select user_id, id from public.nudges where sent_at is null and at <= now() and (claimed_at is null or claimed_at < now() - interval '2 minutes')
      order by at limit 60 for update skip locked)
    returning user_id, id, at, at::text as at_is, title, body, tag, url`;
  let sent = 0, again = 0;
  const one = async (n: (typeof due)[number]) => {
    const late = Date.now() - new Date(n.at).getTime(); let finished = true;
    if (late < 3 * 3600_000) {   // hours late is worse than not at all
      try {
        const r = await notify(n.user_id, { title: n.title, body: n.body, tag: n.tag, url: n.url });
        if (r.reached) sent++; else if (r.devices && late < 15 * 60_000) finished = false;
      } catch (e) { finished = late > 15 * 60_000; console.error(JSON.stringify({ level: "error", fn: "push", step: "tick", error: String(e).slice(0, 300) })); }
    }
    // Only if it's still for the same moment: a to-do that was moved meanwhile keeps its new reminder.
    if (finished) await sql`update public.nudges set sent_at = now() where user_id = ${n.user_id} and id = ${n.id} and at::text = ${n.at_is}`;
    else { again++; await sql`update public.nudges set claimed_at = null where user_id = ${n.user_id} and id = ${n.id} and sent_at is null`; }
  };
  for (let i = 0; i < due.length; i += 10) await Promise.allSettled(due.slice(i, i + 10).map(one));   // ten at a time, so one slow phone doesn't hold up the rest
  await sql`delete from public.push_queue where created_at < now() - interval '3 days'`;
  await sql`delete from public.nudges where sent_at < now() - interval '2 days'`;
  await sql`insert into public.pulse (id, ticked_at, due, sent) values (1, now(), ${due.length}, ${sent}) on conflict (id) do update set ticked_at = excluded.ticked_at, due = excluded.due, sent = excluded.sent`;
  if (again) console.warn(JSON.stringify({ level: "warn", fn: "push", step: "tick", due: due.length, sent, again }));
  return { ok: true, due: due.length, sent, again };
}

/* Is it working? Anyone may ask, and all it says is how long ago reminders last ran. It asks the database at most every 20 seconds. */
let _health = { at: 0, ok: false, minutes: -1 };
async function health(): Promise<Response> {
  if (Date.now() - _health.at > 20_000) {
    const r = await db()`select extract(epoch from now() - ticked_at)::int as s from public.pulse where id = 1`, s = r.length ? Number(r[0].s) : -1;
    _health = { at: Date.now(), ok: s >= 0 && s < 300, minutes: s < 0 ? -1 : Math.round(s / 60) };
  }
  return json({ ok: _health.ok, database: true, minutes_since_reminders_ran: _health.minutes }, _health.ok ? 200 : 503);
}

const str = (v: unknown, max: number) => cut(String(v ?? "").replace(/\s+/g, " ").trim(), max);
/* One reminder from the app, checked. Anything odd is dropped rather than fixed. */
// deno-lint-ignore no-explicit-any
function clean(x: any) {
  if (!x || typeof x !== "object") return null;
  const id = String(x.id || ""), at = Date.parse(String(x.at || "")), title = str(x.title, 120), url = String(x.url || "");
  if (!/^[\w.:-]{1,80}$/.test(id) || id.startsWith("inv.") || !title || !isFinite(at)) return null;
  if (at < Date.now() - 60_000 || at > Date.now() + 15 * 864e5) return null;
  if (!/^[a-z0-9/-]{0,60}$/.test(url)) return null;
  return { id, at: new Date(at).toISOString(), title, body: str(x.body, 300), tag: str(x.tag, 60), url };
}

Deno.serve(within("push", 55000, async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json().catch(() => ({})), sql = db();
    if (b.tick) { if (!(await tickOk(req))) return json({ ok: false }, 401); return json(await tick()); }

    if (b.action === "health") return await health();

    /* A device asking what to show. The address is long and unguessable, and only that device has it. */
    if (b.action === "pull") {
      const ep = String(b.endpoint || "");
      if (!okEndpoint(ep)) return json({ ok: false, items: [] });
      const rows = await sql`update public.push_queue set fetched_at = now() where endpoint = ${ep} and fetched_at is null and created_at > now() - interval '6 hours' returning id, title, body, tag, url`;
      rows.sort((x, y) => Number(x.id) - Number(y.id));
      return json({ ok: true, items: rows.map((r) => ({ title: r.title, body: r.body, tag: r.tag, url: r.url })) });
    }

    const user = await userOf(req);
    if (!user) return json({ ok: false, error: "Sign in again." }, 401);
    if (b.action === "key") return json({ ok: true, key: (await keys()).pub });
    if (b.action === "sub") {
      const ep = String(b.endpoint || "");
      if (!okEndpoint(ep)) return json({ ok: false, error: "That doesn’t look like a notification address." });
      await sql`insert into public.push_subs (endpoint, user_id, ua) values (${ep}, ${user.id}, ${String(b.ua || "").slice(0, 200)})
                on conflict (endpoint) do update set user_id = excluded.user_id, ua = excluded.ua, fails = 0`;
      return json({ ok: true });
    }
    if (b.action === "unsub") { await sql`delete from public.push_subs where endpoint = ${String(b.endpoint || "")} and user_id = ${user.id}`; return json({ ok: true }); }
    if (b.action === "status") {
      const n = await sql`select count(*)::int as n from public.push_subs where user_id = ${user.id}`;
      const mine = b.endpoint ? await sql`select 1 from public.push_subs where endpoint = ${String(b.endpoint)} and user_id = ${user.id}` : [];
      return json({ ok: true, devices: n[0].n, here: mine.length > 0 });
    }
    if (b.action === "test") {
      const n = (await notify(user.id, { title: "Almanac reminders are on", body: "This is what a reminder looks like.", tag: "test", url: "" })).reached;
      return json(n ? { ok: true, devices: n } : { ok: false, error: "No device could be reached. Turn reminders off and on again on this phone." });
    }
    /* The app's list of what to send and when. It replaces whatever hasn't been sent yet. */
    if (b.action === "plan") {
      const seen = new Set<string>(), list = [];
      for (const x of (Array.isArray(b.items) ? b.items : []).slice(0, 120)) { const n = clean(x); if (n && !seen.has(n.id) && list.length < 80) { seen.add(n.id); list.push(n); } }
      const doc = sql.json(list as never);   // one value the database reads as a list
      await sql.begin(async (t) => {
        // Invitations (inv.…) come from the share function, not from this phone's plan, so they're left to go out.
        await t`delete from public.nudges where user_id = ${user.id} and sent_at is null and id not like 'inv.%' and id not in (select x->>'id' from jsonb_array_elements(${doc}) x)`;
        await t`insert into public.nudges (user_id, id, at, title, body, tag, url)
                select ${user.id}::uuid, x->>'id', (x->>'at')::timestamptz, x->>'title', x->>'body', x->>'tag', x->>'url' from jsonb_array_elements(${doc}) x
                on conflict (user_id, id) do update set at = excluded.at, title = excluded.title, body = excluded.body, tag = excluded.tag, url = excluded.url,
                  claimed_at = case when public.nudges.at = excluded.at then public.nudges.claimed_at end
                where public.nudges.sent_at is null`;
      });
      const n = await sql`select count(*)::int as n from public.push_subs where user_id = ${user.id}`;
      return json({ ok: true, saved: list.length, devices: n[0].n });
    }
    return json({ ok: false, error: "Unknown request." });
  } catch (e) { return oops("push", e); }
}));
