// Sleep from a watch: Garmin Connect -> Apple Health -> an iPhone Shortcut -> here -> the Sleep tracker.
//   signed in:  {action:"new", tz} -> the key, shown once   {action:"off"}   {action:"status"}
//   Shortcut:   {key, start, end, value} -> { ok, says }
// The key can only fill in the Sleep tracker. It can't read anything.
import { cors, dayIn, db, json, userOf, zone } from "../_shared/util.ts";
import { lastNight } from "../_shared/night.ts";

const ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // no I, L, O or U, so it's hard to misread
const clean = (s: unknown) => String(s ?? "").toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-Z]/g, "");
async function hash(key: string): Promise<string> {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("watch:" + key));
  return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json().catch(() => ({})), sql = db();
    if (b.key != null) {
      const key = clean(b.key), h = key.length === 20 ? await hash(key) : "";
      const who = h ? await sql`select user_id, tz from public.watch_keys where hash = ${h}` : [];
      if (!who.length) return json({ ok: false, says: "That key doesn’t work. Make a new one in Almanac’s Settings." });
      const uid = who[0].user_id, tz = zone(who[0].tz), n = lastNight(b, tz);
      const tell = async (ok: boolean, says: string) => { await sql`update public.watch_keys set used_at = now(), said = ${says} where hash = ${h}`; return json({ ok, says }); };
      if ("error" in n) return await tell(false, n.error);
      if (n.day > dayIn(tz, Date.now() + 864e5) || n.day < dayIn(tz, Date.now() - 7 * 864e5)) return await tell(false, "That night is too far from today to save.");
      const id = "log.leaf.sleep." + n.day, data = sql.json({ leaf: "leaf.sleep", day: n.day, v: n.hours, src: "watch" });
      // A night typed or cleared by hand is left alone. A night from the watch only ever fills in further.
      const r = await sql`insert into public.items (user_id, id, kind, data, edited_at) values (${uid}, ${id}, 'log', ${data}, clock_timestamp())
        on conflict (user_id, id) do update set data = excluded.data, edited_at = excluded.edited_at
        where not public.items.deleted and public.items.data->>'src' = 'watch' and (public.items.data->>'v')::numeric < ${n.hours}
        returning id`;
      return await tell(true, r.length ? n.hours + " hours saved for " + n.day + "." : "Already up to date for " + n.day + ".");
    }
    const user = await userOf(req);
    if (!user) return json({ ok: false, error: "Sign in again." }, 401);
    if (b.action === "new") {
      const key = Array.from(crypto.getRandomValues(new Uint8Array(20)), (x) => ABC[x & 31]).join(""), h = await hash(key);
      await sql`insert into public.watch_keys (user_id, hash, tz) values (${user.id}, ${h}, ${zone(b.tz)})
                on conflict (user_id) do update set hash = excluded.hash, tz = excluded.tz, made_at = now(), used_at = null, said = ''`;
      return json({ ok: true, key: key.replace(/(.{4})(?=.)/g, "$1-") });
    }
    if (b.action === "off") { await sql`delete from public.watch_keys where user_id = ${user.id}`; return json({ ok: true, on: false }); }
    if (b.action === "status") { const r = await sql`select used_at, said from public.watch_keys where user_id = ${user.id}`; return json({ ok: true, on: r.length > 0, used: (r[0] && r[0].used_at) || null, said: (r[0] && r[0].said) || "" }); }
    return json({ ok: false, error: "Unknown request." });
  } catch (e) {
    console.error("sleep", e);
    return json({ ok: false, error: "Something went wrong on the server. Try again.", says: "Something went wrong on the server. Try again." });
  }
});
