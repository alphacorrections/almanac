// Turns the sleep samples a Shortcut sends into hours asleep for one night. No network, no database.
// The Shortcut sends three lists that line up: when each stretch started, when it ended, and what it was.

/* A time as the phone's own clock read it, as a number of milliseconds. Offsets are dropped on purpose:
   what matters is how long each stretch was and which morning it belongs to. */
export function wall(s: string, tz: string): number | null {
  const t = String(s).replace(/[\u202f\u00a0]/g, " ").trim();
  let m = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d))?(?:\.\d+)?\s*(Z|[+-]\d\d:?\d\d)?$/.exec(t);
  if (m) {
    const at = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
    if (m[7] !== "Z") return at;
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(new Date(at)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  }
  // "Dec 29, 2026 at 10:31 PM" or "29 Dec 2026 at 22:31", the way iPhones write a date when no format is picked
  m = /^(?:([A-Za-z]{3,9})\.? (\d{1,2})|(\d{1,2}) ([A-Za-z]{3,9})\.?),? (\d{4}),?(?: at)? (\d{1,2}):(\d\d)(?::(\d\d))? ?([AaPp])?\.?[Mm]?\.?$/.exec(t);
  if (!m) return null;
  const mo = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf((m[1] || m[4]).slice(0, 3).toLowerCase());
  if (mo < 0) return null;
  const h = m[9] ? (+m[6] % 12) + (/p/i.test(m[9]) ? 12 : 0) : +m[6];
  return Date.UTC(+m[5], mo, +(m[2] || m[3]), h, +m[7], +(m[8] || 0));
}
const lines = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : String(v ?? "").split(/\r?\n/)).map((x) => x.trim()).filter(Boolean).slice(0, 2000);
const AWAKE = /bed|awake|cama|acordad|despert/i;   // in bed, or up in the night (English and Portuguese iPhones)

export type Night = { day: string; hours: number } | { error: string };
/* The newest night in the lists. Stretches that overlap (a watch and a phone both recording) count once. */
export function lastNight(b: { start?: unknown; end?: unknown; value?: unknown }, tz: string): Night {
  const st = lines(b.start), en = lines(b.end), va = lines(b.value);
  if (!st.length && !en.length) return { error: "No sleep arrived. Open Garmin Connect so it syncs, then try again." };
  if (st.length !== en.length || (va.length && va.length !== st.length)) return { error: "The lists don’t line up. Check that start, end and value are each set to Start Date, End Date and Value." };
  const nights: Record<string, [number, number][]> = {}; let bad = 0;
  st.forEach((s, i) => {
    if (va.length && AWAKE.test(va[i])) return;
    const a = wall(s, tz), z = wall(en[i], tz);
    if (a == null || z == null) { bad++; return; }
    if (z <= a || z - a > 24 * 3600e3) return;
    const day = new Date(a + 6 * 3600e3).toISOString().slice(0, 10);   // from 6 PM on, it counts toward the next morning
    (nights[day] = nights[day] || []).push([a, z]);
  });
  const day = Object.keys(nights).sort().pop();
  if (!day) return { error: bad ? "The dates couldn’t be read. Set Date Format to ISO 8601 with Include Time on for start and end." : "No time asleep in what arrived. Open Garmin Connect so it syncs, then try again." };
  let ms = 0, upTo = -Infinity;
  for (const [a, z] of nights[day].sort((p, q) => p[0] - q[0])) { if (z > upTo) { ms += z - Math.max(a, upTo); upTo = z; } }
  return { day, hours: Math.min(24, Math.round(ms / 360000) / 10) };
}
