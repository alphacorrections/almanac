import { addDays, dayName, fmtDay, midSentence, monday, monthLen, nowMin, shiftMonth, toDate, today } from "../dates.js";
import { colorOf, dayTasks, isDone } from "../plan.js";
import { doodle } from "../draw.js";
import { lay } from "../layout.js";
import { S, empty, esc, quick, round, seg, title } from "../ui.js";
import { dayFlow, spotterDay, tasks } from "./parts.js";
import { backView } from "./back.js";
import { iconOf, weekOf } from "../flow.js";
import { workoutsOn } from "../spotter.js";
import { ic } from "../icons.js";
import { inviteCards } from "./invites.js";
import { prefs } from "../store.js";
import { isStamp, stamp } from "../stamps.js";

export const toggle = () => seg("mode", [["month", "Month"], ["week", "Week"], ["back", "Look back"]], S.mode);

function square(list, d) {
  const mine = dayTasks(list, d), out = d.slice(0, 7) !== S.month, room = lay === "one" ? 0 : 3, bills = mine.filter((t) => t.cat === "bill").length, gym = workoutsOn(d).length;
  // Room for words on the open screens; on a phone each thing is a stroke of marker, and a bill is a dollar sign.
  const inside = room
    ? mine.slice(0, mine.length > room ? room - 1 : room).map((t) => `<span class="ln${isDone(t, d) ? " done" : ""}" style="--c:var(--${colorOf(t)})">${esc(t.title)}</span>`).join("") + (mine.length > room ? `<span class="more">${mine.length - room + 1} more</span>` : "")
    : `<span class="bits">${mine.slice(0, 6).map((t) => `<i class="${isDone(t, d) ? "done" : ""}" style="--c:var(--${colorOf(t)})">${t.cat === "bill" ? "$" : ""}</i>`).join("")}</span>`;
  return `<button type="button" class="sq${out ? " out" : ""}${d === today() ? " today" : ""}" data-key="s${d}" data-act="day" data-day="${d}" aria-pressed="${d === S.day}" aria-label="${fmtDay(d, { month: "long", day: "numeric" })}, ${mine.length ? `${mine.length} planned` : "nothing planned"}${bills ? `, ${bills} ${bills === 1 ? "bill" : "bills"} due` : ""}${gym ? ", worked out" : ""}"><b>${toDate(d).getDate()}${gym ? `<i class="gym">${ic("bolt", 13, 2.6)}</i>` : ""}</b>${inside}</button>`;
}

/** The picked day under the month or the week: a place to add, then its timeline. */
const dayPart = (list) => `<section class="group dayof"><h2>${dayName(S.day)}</h2>${quick("task", `Add something for ${midSentence(S.day)}`, "Add a to-do")}${dayTasks(list, S.day).length ? dayFlow(list, S.day) : empty("Nothing planned.") + dayFlow(list, S.day)}</section>${spotterDay(S.day)}`;
export const weekName = (mon) => { const end = addDays(mon, 6), md = { month: "short", day: "numeric" }; return `${fmtDay(mon, md)} to ${mon.slice(0, 7) === end.slice(0, 7) ? toDate(end).getDate() : fmtDay(end, md)}`; };
/** What's picked for a month: its own pick, then the one for every month, then the month's doodle. */
export const decoOf = (month) => { const d = prefs().deco || {}; return d[month] || d.all || { icon: "" }; };
const garland = (month) => { const d = decoOf(month), mo = +month.slice(5) - 1; return `<button type="button" class="garland" data-act="deco" data-month="${month}" aria-label="Change the decorations for ${fmtDay(month, { month: "long" })}">${[0, 1, 2, 3, 4].map((i) => (isStamp(d.icon) ? stamp(d.icon, 1, { i, tint: d.tint }) : doodle(mo))).join("")}</button>`; };

/** Seven days side by side, each thing where it falls in the day. Tapping a day opens its timeline underneath. */
function weekView(list) {
  const mon = monday(S.day), days = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), t = today(), hh = lay === "one" ? 30 : 38, small = lay === "one";
  const { from, to, cols } = weekOf(list, days, small ? 45 : 40), y = (m) => Math.round((m / 60 - from) * hh), most = Math.max(0, ...cols.map((c) => c.any.length)), room = Math.min(3, most);
  const col = ({ day: d, blocks, any }) => {
    const n = blocks.length + any.length, more = any.length > room ? any.length - room + 1 : 0, gym = workoutsOn(d).length;
    return `<button type="button" class="wkcol${d === t ? " today" : ""}" data-key="w${d}" data-act="day" data-day="${d}" aria-pressed="${d === S.day}" aria-label="${fmtDay(d, { weekday: "long", month: "long", day: "numeric" })}, ${n ? `${n} planned` : "nothing planned"}${gym ? ", worked out" : ""}">
      <span class="wkhead"><small>${fmtDay(d, { weekday: small ? "narrow" : "short" })}</small><b>${toDate(d).getDate()}${gym ? `<i class="gym">${ic("bolt", 13, 2.6)}</i>` : ""}</b></span>
      ${most ? `<span class="wkany">${any.slice(0, more ? room - 1 : room).map((x) => `<i class="${isDone(x, d) ? "done" : ""}" style="--c:var(--${colorOf(x)})">${ic(iconOf(x), 14)}${small ? "" : `<em>${esc(x.title)}</em>`}</i>`).join("")}${more ? `<small>${more} more</small>` : ""}</span>` : ""}
      <span class="wkbody">${blocks.map((b) => `<i class="wb${isDone(b.t, d) ? " done" : ""}" style="--c:var(--${colorOf(b.t)});top:${y(b.at)}px;height:${Math.max(small ? 22 : 24, y(Math.min(1440, b.end)) - y(b.at) - 2)}px;left:${b.lane / b.lanes * 100}%;width:${100 / b.lanes}%">${ic(iconOf(b.t), 14)}${small || b.lanes > 1 ? "" : `<em style="-webkit-line-clamp:${Math.max(1, Math.floor((y(Math.min(1440, b.end)) - y(b.at) - 6) / 14.4))}">${esc(b.t.title)}</em>`}</i>`).join("")}${d === t && nowMin() >= from * 60 && nowMin() <= to * 60 ? `<i class="wknow" style="top:${y(nowMin())}px"></i>` : ""}</span></button>`;
  };
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  return {
    head: `<header class="top">${title(weekName(mon), mon.slice(0, 4))}<div class="row tools">${round("move", "prev", "Previous week", { n: -1 })}${round("move", "next", "Next week", { n: 1 })}</div></header>${garland(mon.slice(0, 7))}${toggle()}`,
    full: `${inviteCards()}<div class="squares wkgrid" style="--hh:${hh}px;--rows:${to - from};--any:${room}"><div class="wkaxis" aria-hidden="true"><span class="wkhead"></span>${most ? '<span class="wkany"></span>' : ""}<span class="wkbody">${hours.map((x) => (x % 2 && small ? "" : `<small style="top:${(x - from) * hh}px">${x % 12 || 12}${x < 12 ? "a" : "p"}</small>`)).join("")}</span></div>${cols.map(col).join("")}</div>${dayPart(list)}`,
  };
}

export function calendarView() {
  const list = tasks();
  if (S.mode === "back") return backView(list);
  if (S.mode === "week") return weekView(list);
  const m = S.month, first = `${m}-01`, start = monday(first), lead = (toDate(first).getDay() + 6) % 7, n = Math.ceil((lead + monthLen(m)) / 7) * 7;
  return {
    head: `<header class="top">${title(fmtDay(first, { month: "long" }), m.slice(0, 4))}<div class="row tools">${round("move", "prev", `Go to ${fmtDay(shiftMonth(m, -1), { month: "long" })}`, { n: -1 })}${round("move", "next", `Go to ${fmtDay(shiftMonth(m, 1), { month: "long" })}`, { n: 1 })}</div></header>${garland(m)}${toggle()}`,
    full: `${inviteCards()}<div class="squares"><div class="dows" aria-hidden="true">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => `<span>${lay === "one" ? x[0] : x}</span>`).join("")}</div><div class="sqs">${Array.from({ length: n }, (_, i) => square(list, addDays(start, i))).join("")}</div></div>
      ${dayPart(list)}`,
  };
}
