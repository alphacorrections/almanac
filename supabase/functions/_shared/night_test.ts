import { lastNight, wall } from "./night.ts";
const eq = (a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error("got " + JSON.stringify(a) + ", want " + JSON.stringify(b)); };
const at = Date.UTC(2026, 11, 29, 22, 31), NY = "America/New_York";
Deno.test("dates read the same however the phone writes them", () => {
  for (const s of ["2026-12-29T22:31:00-05:00", "2026-12-30T03:31:00Z", "Dec 29, 2026 at 10:31\u202fPM", "December 29, 2026 at 10:31 PM", "29 Dec 2026 at 22:31", "2026-12-29 22:31"]) eq(wall(s, NY), at);
  eq(wall("Dec 30, 2026 at 12:05 AM", NY), Date.UTC(2026, 11, 30, 0, 5)); eq(wall("yesterday", NY), null);
});
Deno.test("the newest night wins, evenings count toward the next morning, naps stay on their day", () => {
  eq(lastNight({ start: ["2026-12-28T23:00:00-05:00", "2026-12-29T22:00:00-05:00"], end: ["2026-12-29T07:00:00-05:00", "2026-12-30T06:00:00-05:00"] }, NY), { day: "2026-12-30", hours: 8 });
  eq(lastNight({ start: "2026-12-29T14:00:00-05:00", end: "2026-12-29T14:30:00-05:00", value: "Asleep" }, NY), { day: "2026-12-29", hours: 0.5 });
  eq(lastNight({ start: "2026-12-29T23:00:00-05:00\n2026-12-30T05:00:00-05:00", end: "2026-12-30T05:00:00-05:00\n2026-12-30T06:00:00-05:00", value: "Dormindo\nAcordada" }, NY), { day: "2026-12-30", hours: 6 });
});
