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

/* Something we lean on (sign-in, the database, Claude) didn't answer. Said as "try again in a minute", never as "sign in again". */
export class Down extends Error {}
/* The end of a request that went wrong: one line in the log that can be searched by its ref, and plain words for the person. */
export function oops(fn: string, e: unknown): Response {
  const ref = crypto.randomUUID().slice(0, 8), code = String((e as { code?: string })?.code || ""), down = e instanceof Down || /^(CONNECT|CONNECTION|ECONN|ETIMEDOUT|57014|57P0|55P03|53)/.test(code);
  console.error(JSON.stringify({ level: "error", fn, ref, down, code, error: String((e as Error)?.message || e).slice(0, 500) }));
  const error = down ? "The server is having trouble. Try again in a minute." : "Something went wrong on the server. Try again.";
  return json({ ok: false, error, says: error, ref }, down ? 503 : 200);
}
/* Puts a limit on a whole request, so whatever is stuck behind it, the phone always gets an answer. */
export function within(fn: string, ms: number, go: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    let t = 0;
    try { return await Promise.race([go(req), new Promise<Response>((_, no) => { t = setTimeout(() => no(new Down("no answer in " + ms + " ms")), ms); })]); }
    catch (e) { return oops(fn, e); } finally { clearTimeout(t); }
  };
}
/* Cuts text to length without leaving half an emoji at the end, which neither the database nor Claude will take. */
export const cut = (v: unknown, max: number): string => String(v ?? "").slice(0, max).replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]|\u0000/g, "");

let _sql: ReturnType<typeof postgres> | null = null;
export function db() {
  if (!_sql) {
    const url = Deno.env.get("SUPABASE_DB_URL")!;
    // A direct connection takes these limits as it opens: 8 seconds for a query, 4 waiting for a lock. A pooler may not, so it isn't asked to.
    const direct = /@(db\.[a-z0-9]+\.supabase\.co|127\.0\.0\.1|localhost)[:/]/.test(url);
    _sql = postgres(url, { prepare: false, max: 2, idle_timeout: 20, connect_timeout: 8, onnotice: () => {},
      ...(direct ? { connection: { statement_timeout: 8000, lock_timeout: 4000, idle_in_transaction_session_timeout: 10000 } as Record<string, number> } : {}) });
  }
  return _sql;
}

export type User = { id: string; email: string };

/* Ask the auth server who this access token belongs to. The app sends its publishable key as apikey.
   null means it said no. If it can't be asked, that's Down: the person hasn't done anything wrong. */
const AUTH_WAIT = +(Deno.env.get("AUTH_WAIT_MS") || 8000);
export async function userOf(req: Request): Promise<User | null> {
  const auth = req.headers.get("Authorization") || "";
  if (!/^Bearer\s+\S+/i.test(auth)) return null;
  const apikey = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  let r: Response, u;
  try {
    r = await fetch(Deno.env.get("SUPABASE_URL") + "/auth/v1/user", { headers: { apikey, Authorization: auth }, signal: AbortSignal.timeout(AUTH_WAIT) });
    if (r.status >= 500 || r.status === 429) { await r.body?.cancel(); throw new Error("sign-in said " + r.status); }
    if (!r.ok) { await r.body?.cancel(); return null; }
    u = await r.json();
  } catch (e) { throw new Down("sign-in: " + (e as Error).message); }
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
