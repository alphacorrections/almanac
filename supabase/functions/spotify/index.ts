// Spotify, for the song of the day. Signed in, the app can ask it to:
//   {action:"song", url}             -> what a pasted link is: its name and cover, from Spotify's public oEmbed page
//   {action:"status"}                -> is this set up, and is this person connected?
//   {action:"start"}                 -> the Spotify page where they say yes
//   {action:"playlist", name, ids}   -> makes a private playlist from their songs
//   {action:"off"}                   -> forgets their key
// Spotify sends people back here with ?code&state, and they're passed on to the app.
// It can only add playlists. It never reads what someone listens to. Spotify's terms don't allow its content to go
// to an AI model, so nothing from here is ever part of what pAIge is sent.
import { cors, db, json, userOf } from "../_shared/util.ts";

const env = (k: string, d = "") => Deno.env.get(k) || d;
const ID = () => env("SPOTIFY_CLIENT_ID"), SECRET = () => env("SPOTIFY_CLIENT_SECRET");
const APP = env("ALMANAC_URL", "https://alphacorrections.github.io/almanac/"), SELF = env("SPOTIFY_REDIRECT", env("SUPABASE_URL") + "/functions/v1/spotify");
const ACCOUNTS = env("SPOTIFY_ACCOUNTS", "https://accounts.spotify.com"), API = env("SPOTIFY_API", "https://api.spotify.com/v1"), OPEN = env("SPOTIFY_OPEN", "https://open.spotify.com");
const KIND = /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode)\/([A-Za-z0-9]{10,40})/, URI = /spotify:(track|album|playlist|episode):([A-Za-z0-9]{10,40})/;
const SHORT = new Set(["spotify.link", "spotify.app.link"]);

/* Short share links only say what they are once they're followed. Only Spotify's own addresses are ever opened. */
async function find(text: string): Promise<[string, string] | null> {
  let s = text;
  for (let i = 0; i < 4; i++) {
    const m = KIND.exec(s) || URI.exec(s);
    if (m) return [m[1], m[2]];
    const u = /https:\/\/[^\s"'<>]+/.exec(s);
    if (!u) return null;
    let at: URL; try { at = new URL(u[0]); } catch { return null; }
    if (!SHORT.has(at.hostname) || at.port) return null;
    const r = await fetch(at, { redirect: "manual", signal: AbortSignal.timeout(6000) });
    const to = r.headers.get("location");
    if (to) { await r.body?.cancel(); s = to; } else { const page = (await r.text()).slice(0, 200000), k = KIND.exec(page); return k ? [k[1], k[2]] : null; }
  }
  return null;
}
async function token(body: Record<string, string>) {
  const r = await fetch(ACCOUNTS + "/api/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: "Basic " + btoa(ID() + ":" + SECRET()) }, body: new URLSearchParams(body), signal: AbortSignal.timeout(10000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { const e = new Error(j.error || "token " + r.status) as Error & { gone?: boolean }; e.gone = r.status === 400 && j.error === "invalid_grant"; throw e; }
  return j;
}
async function api(key: string, method: string, path: string, body?: unknown) {
  const r = await fetch(API + path, { method, headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error("spotify " + r.status + " " + JSON.stringify(j).slice(0, 200)) as Error & { status?: number }; e.status = r.status; throw e; }
  return j;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    if (req.method === "GET") {
      const back = (how: string) => new Response(null, { status: 302, headers: { Location: APP + "#spotify=" + how } });
      const q = new URL(req.url).searchParams, state = q.get("state") || "", code = q.get("code");
      if (!state) return back("no");
      const sql = db(), who = await sql`update public.spotify_links set state = null where state = ${state} and state_at > now() - interval '15 minutes' returning user_id`;
      if (!who.length || !code) return back("no");
      try {
        const t = await token({ grant_type: "authorization_code", code, redirect_uri: SELF });
        if (!t.refresh_token) return back("no");
        const me = await api(t.access_token, "GET", "/me").catch((e) => { if (e.status === 403) throw e; return {}; });
        await sql`update public.spotify_links set refresh = ${t.refresh_token}, name = ${String(me.display_name || "").slice(0, 80)}, made_at = now() where user_id = ${who[0].user_id}`;
        return back("ok");
      } catch (e) { console.error("spotify callback", e); return back((e as { status?: number }).status === 403 ? "guest" : "no"); }
    }
    const user = await userOf(req);
    if (!user) return json({ ok: false, error: "Sign in again." }, 401);
    const b = await req.json().catch(() => ({})), sql = db(), ready = !!(ID() && SECRET());
    if (b.action === "song") {
      const it = await find(String(b.url || "").slice(0, 600)).catch(() => null);
      if (!it) return json({ ok: false, error: "That doesn’t look like a Spotify link." });
      const page = "https://open.spotify.com/" + it[0] + "/" + it[1], r = await fetch(OPEN + "/oembed?url=" + encodeURIComponent(page), { signal: AbortSignal.timeout(8000) }).catch(() => null), o = r && r.ok ? await r.json().catch(() => ({})) : {};
      const pic = String(o.thumbnail_url || "");
      return json({ ok: true, kind: it[0], id: it[1], title: String(o.title || "").slice(0, 200), image: /^https:\/\/[a-z0-9.-]+\.(spotifycdn\.com|scdn\.co)\//.test(pic) ? pic : "" });
    }
    const mine = (await sql`select refresh, name from public.spotify_links where user_id = ${user.id}`)[0], on = !!(mine && mine.refresh);
    if (b.action === "status") return json({ ok: true, ready, on, name: on ? mine.name : "" });
    if (b.action === "off") { await sql`delete from public.spotify_links where user_id = ${user.id}`; return json({ ok: true, ready, on: false }); }
    if (!ready) return json({ ok: false, setup: true, error: "Spotify playlists aren’t set up for Almanac yet." });
    if (b.action === "start") {
      const state = crypto.randomUUID() + crypto.randomUUID();
      await sql`insert into public.spotify_links (user_id, state, state_at) values (${user.id}, ${state}, now()) on conflict (user_id) do update set state = excluded.state, state_at = now()`;
      return json({ ok: true, url: ACCOUNTS + "/authorize?" + new URLSearchParams({ response_type: "code", client_id: ID(), scope: "playlist-modify-private", redirect_uri: SELF, state }) });
    }
    if (b.action === "playlist") {
      const ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(String))].filter((x) => /^(track|episode):[A-Za-z0-9]{10,40}$/.test(x)).slice(0, 400), name = String(b.name || "").trim().slice(0, 100) || "Songs of the day";
      if (!ids.length) return json({ ok: false, error: "There are no Spotify songs in those days." });
      if (!on) return json({ ok: false, off: true, error: "Connect Spotify first." });
      try {
        const t = await token({ grant_type: "refresh_token", refresh_token: mine.refresh });
        if (t.refresh_token && t.refresh_token !== mine.refresh) await sql`update public.spotify_links set refresh = ${t.refresh_token} where user_id = ${user.id}`;
        const p = await api(t.access_token, "POST", "/me/playlists", { name, public: false, description: "Songs of the day, from Almanac" });
        for (let i = 0; i < ids.length; i += 100) await api(t.access_token, "POST", "/playlists/" + p.id + "/items", { uris: ids.slice(i, i + 100).map((x) => "spotify:" + x) });
        return json({ ok: true, n: ids.length, url: "https://open.spotify.com/playlist/" + p.id });
      } catch (e) {
        console.error("spotify playlist", e);
        const x = e as { gone?: boolean; status?: number };
        if (x.gone || x.status === 401) { await sql`update public.spotify_links set refresh = null where user_id = ${user.id}`; return json({ ok: false, off: true, error: "Spotify asks everyone to say yes again every six months. Connect it again and you’re set." }); }
        if (x.status === 403) return json({ ok: false, error: "Spotify said no. This account may need to be added to Almanac’s list in the Spotify developer page." });
        return json({ ok: false, error: x.status === 429 ? "Spotify is busy. Try again in a few minutes." : "Spotify couldn’t make the playlist. Try again." });
      }
    }
    return json({ ok: false, error: "Unknown request." });
  } catch (e) {
    console.error("spotify", e);
    return json({ ok: false, error: "Something went wrong on the server. Try again." });
  }
});
