import { addDays, dayName, fmtDay, midSentence, monday, monthLen, shiftMonth, toDate, today } from "../dates.js";
import { catOf, dayTasks, isDone } from "../plan.js";
import { doodle } from "../draw.js";
import { lay } from "../layout.js";
import { S, empty, esc, quick, round, seg, title } from "../ui.js";
import { spotterDay, tasks, todo } from "./parts.js";
import { workoutsOn } from "../spotter.js";
import { ic } from "../icons.js";

const toggle = () => seg("mode", [["month", "Month"], ["week", "Week"]], S.mode);

function square(list, d) {
  const mine = dayTasks(list, d), out = d.slice(0, 7) !== S.month, room = lay === "one" ? 0 : 3, bills = mine.filter((t) => t.cat === "bill").length, gym = workoutsOn(d).length;
  // Room for words on the open screens; on a phone each thing is a stroke of marker, and a bill is a dollar sign.
  const inside = room
    ? mine.slice(0, mine.length > room ? room - 1 : room).map((t) => `<span class="ln${isDone(t, d) ? " done" : ""}" style="--c:var(--${catOf(t).c})">${esc(t.title)}</span>`).join("") + (mine.length > room ? `<span class="more">${mine.length - room + 1} more</span>` : "")
    : `<span class="bits">${mine.slice(0, 6).map((t) => `<i class="${isDone(t, d) ? "done" : ""}" style="--c:var(--${catOf(t).c})">${t.cat === "bill" ? "$" : ""}</i>`).join("")}</span>`;
  return `<button type="button" class="sq${out ? " out" : ""}${d === today() ? " today" : ""}" data-key="s${d}" data-act="day" data-day="${d}" aria-pressed="${d === S.day}" aria-label="${fmtDay(d, { month: "long", day: "numeric" })}, ${mine.length ? `${mine.length} planned` : "nothing planned"}${bills ? `, ${bills} ${bills === 1 ? "bill" : "bills"} due` : ""}${gym ? ", worked out" : ""}"><b>${toDate(d).getDate()}${gym ? `<i class="gym">${ic("bolt", 13, 2.6)}</i>` : ""}</b>${inside}</button>`;
}

export function calendarView() {
  const list = tasks();
  if (S.mode === "week") {
    const mon = monday(S.day), days = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), end = days[6];
    const name = mon.slice(0, 7) === end.slice(0, 7) ? `${fmtDay(mon, { month: "short", day: "numeric" })} to ${toDate(end).getDate()}` : `${fmtDay(mon, { month: "short", day: "numeric" })} to ${fmtDay(end, { month: "short", day: "numeric" })}`;
    const box = (d) => {
      const mine = dayTasks(list, d);
      return `<section class="wkday${d === today() ? " today" : ""}" data-key="w${d}"><div class="between"><h2>${fmtDay(d, { weekday: "long" })} <span>${toDate(d).getDate()}</span></h2>${round("new-on", "plus", `Add to ${fmtDay(d, { weekday: "long" })}`, { day: d })}</div>${mine.length ? `<div class="todos">${mine.map((t) => todo(t, d, { small: true })).join("")}</div>` : ""}${workoutsOn(d).map((w) => `<button type="button" class="open wkout" data-key="w${esc(w.id)}" data-act="workout" data-id="${esc(w.id)}" data-day="${d}">${ic("bolt", 16)}<span>${esc(w.title)}</span></button>`).join("")}</section>`;
    };
    return {
      head: `<header class="top">${title(name)}<div class="row tools">${round("move", "prev", "Previous week", { n: -1 })}${round("move", "next", "Next week", { n: 1 })}</div></header>${toggle()}`,
      left: days.slice(0, lay === "wide" ? 4 : 3).map(box).join(""), right: days.slice(lay === "wide" ? 4 : 3).map(box).join(""), cls: "weekview",
    };
  }
  const m = S.month, first = `${m}-01`, start = monday(first), lead = (toDate(first).getDay() + 6) % 7, n = Math.ceil((lead + monthLen(m)) / 7) * 7, mine = dayTasks(list, S.day), mo = +m.slice(5) - 1;
  return {
    head: `<header class="top">${title(fmtDay(first, { month: "long" }), m.slice(0, 4))}<div class="row tools">${round("move", "prev", `Go to ${fmtDay(shiftMonth(m, -1), { month: "long" })}`, { n: -1 })}${round("move", "next", `Go to ${fmtDay(shiftMonth(m, 1), { month: "long" })}`, { n: 1 })}</div></header>
      <div class="garland" aria-hidden="true">${[0, 1, 2, 3, 4].map(() => doodle(mo)).join("")}</div>${toggle()}`,
    full: `<div class="squares"><div class="dows" aria-hidden="true">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => `<span>${lay === "one" ? x[0] : x}</span>`).join("")}</div><div class="sqs">${Array.from({ length: n }, (_, i) => square(list, addDays(start, i))).join("")}</div></div>
      <section class="group dayof"><h2>${dayName(S.day)}</h2>${quick("task", `Add something for ${midSentence(S.day)}`, "Add a to-do")}${mine.length ? `<div class="todos">${mine.map((t) => todo(t, S.day)).join("")}</div>` : empty("Nothing planned.")}</section>${spotterDay(S.day)}`,
  };
}
