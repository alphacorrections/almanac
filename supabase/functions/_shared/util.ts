// Shared helpers for Almanac's server functions.
// Each function checks the caller's sign-in itself (verify_jwt is off in config.toml), and talks to the
// database directly as the server, so the app never holds a secret key.
import postgres from "npm:postgres@3.4.9";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(o: unknown, status = 200): Response {
  return new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

let _sql: ReturnType<typeof postgres> | null = null;
export function db() {
  if (!_sql) _sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20, onnotice: () => {} });
  return _sql;
}

export type User = { id: string; email: string };

/* Ask the auth server who this access token belongs to. The app sends its publishable key as apikey. */
export async function userOf(req: Request): Promise<User | null> {
  const auth = req.headers.get("Authorization") || "";
  if (!/^Bearer\s+\S+/i.test(auth)) return null;
  const apikey = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  const r = await fetch(Deno.env.get("SUPABASE_URL") + "/auth/v1/user", { headers: { apikey, Authorization: auth } });
  if (!r.ok) { await r.body?.cancel(); return null; }
  const u = await r.json().catch(() => null);
  if (!u || !u.id) return null;
  return { id: String(u.id), email: String(u.email || "") };
}

/* A time zone name the server knows, or UTC */
export function zone(tz: unknown): string {
  try { new Intl.DateTimeFormat("en-US", { timeZone: String(tz) }); return String(tz); } catch { return "UTC"; }
}
/* yyyy-mm-dd in a time zone */
export function dayIn(tz: string, d: Date | number = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d));
}

/* The every-minute job sends x-almanac-tick: the key the database keeps in Vault (see the push migration),
   or a TICK_KEY function secret if one is set. Nobody else can make the server send reminders. */
let _tickKey: string | null = null;
export async function tickOk(req: Request): Promise<boolean> {
  const got = req.headers.get("x-almanac-tick") || "";
  if (!got) return false;
  if (!_tickKey) {
    _tickKey = Deno.env.get("TICK_KEY") || "";
    if (!_tickKey) {
      try { const r = await db()`select decrypted_secret as k from vault.decrypted_secrets where name = 'almanac_tick_key'`; _tickKey = (r[0] && r[0].k) || ""; } catch { _tickKey = ""; }
    }
  }
  const want = _tickKey;
  if (!want || got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}
