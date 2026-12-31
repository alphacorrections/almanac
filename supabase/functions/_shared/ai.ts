// What pAIge's two jobs share, answering and drawing: the call to Claude, the daily limits, and what to say when it doesn't work.
// The API key lives only on the server, as the function secret ANTHROPIC_API_KEY.
import { dayIn, db, type User } from "./util.ts";

const API = (Deno.env.get("ANTHROPIC_BASE_URL") || "https://api.anthropic.com") + "/v1/messages";
export const CAP = +(Deno.env.get("PAIGE_DAILY_CAP") || 40);
const TOTAL = +(Deno.env.get("PAIGE_DAILY_TOTAL") || 150);
// Optional: only these emails may use pAIge (comma separated). Empty means anyone signed in.
const ONLY = (Deno.env.get("PAIGE_EMAILS") || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

/* Why this person can't use pAIge at all, or nothing. */
export function shutOut(user: User): { ok: false; error: string; setup?: true } | null {
  if (ONLY.length && !ONLY.includes(user.email.toLowerCase())) return { ok: false, error: "pAIge isn’t turned on for this account." };
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return { ok: false, setup: true, error: "pAIge isn’t set up yet. She needs an API key on the server." };
  return null;
}

/* Asks Claude. signal is how long to wait, and it's always given. Busy or briefly broken is tried twice more, after about half a
   second and then about a second and a half. The odd lengths keep people from all coming back at the same moment. */
// deno-lint-ignore no-explicit-any
export async function claude(body: any, effort: string, signal: AbortSignal): Promise<Response> {
  for (let i = 0; ; i++) {
    const r = await fetch(API, {
      method: "POST", signal,
      headers: { "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!, "anthropic-version": "2026-10-21", "content-type": "application/json" },
      body: JSON.stringify(effort ? { ...body, output_config: { effort } } : body),
    });
    if (i >= 2 || ![500, 502, 503, 529].includes(r.status)) return r;
    await r.body?.cancel(); await new Promise((yes) => setTimeout(yes, (i ? 2000 : 700) * (0.5 + Math.random() / 2)));
  }
}
/* What to say when Claude couldn't be reached or took too long. */
export const noAnswer = (late: boolean) => late ? "That took too long, so I stopped. Try again, or ask for a bit less at once." : "I can’t reach Claude right now. Try again in a minute.";

/* Counts one use against the person's day and the whole app's. A drawing and a message each count as one. */
export async function count(user: User, tz: string): Promise<{ left: number; error?: string; undo: () => Promise<void> }> {
  const sql = db(), day = dayIn(tz), utc = dayIn("UTC");
  const all = await sql`insert into public.ai_total (day, n) values (${utc}, 1) on conflict (day) do update set n = public.ai_total.n + 1 returning n`;
  const used = await sql`insert into public.ai_usage (user_id, day, n) values (${user.id}, ${day}, 1)
                         on conflict (user_id, day) do update set n = public.ai_usage.n + 1 returning n`;
  const undo = async () => {
    await sql`update public.ai_usage set n = greatest(0, n - 1) where user_id = ${user.id} and day = ${day}`;
    await sql`update public.ai_total set n = greatest(0, n - 1) where day = ${utc}`;
  };
  if (used[0].n > CAP) { await undo(); return { left: 0, undo, error: "That’s " + CAP + " messages and stickers today, which is my limit. I’ll be back tomorrow." }; }
  if (all[0].n > TOTAL) { await undo(); return { left: 0, undo, error: "I’ve hit my limit for today. I’ll be back tomorrow." }; }
  return { left: Math.max(0, CAP - used[0].n), undo };
}

/* What went wrong at Claude's end, in plain words. */
// deno-lint-ignore no-explicit-any
export function whyNot(status: number, j: any): string {
  const m = String(j?.error?.message || ""), t = String(j?.error?.type || "");
  return status === 401 ? "My API key isn’t working. It may have expired or been deleted."
    : /credit|billing|balance/i.test(m) ? "The AI credits have run out. They need a top-up before I can answer."
    : status === 429 || t === "rate_limit_error" ? "I’m getting a lot of questions right now. Try again in a minute."
    : status === 529 || t === "overloaded_error" ? "Claude is overloaded right now. Try again in a minute."
    : "I couldn’t answer that (" + status + (m ? ": " + m.slice(0, 160) : "") + ").";
}
