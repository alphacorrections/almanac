import { addDays, dayName, fmtDay, midSentence, monday, nowMin, toDate, today } from "../dates.js";
import { catOf, comingUp, dayTasks, isDone, lateToday, leftOver } from "../plan.js";
import { all, ui } from "../store.js";
import { moon, night } from "../theme.js";
import { S, btn, bubble, empty, esc, money, quick, title, tools } from "../ui.js";
import { ideaRow, leaves, spotterDay, tasks, todo, trackRow } from "./parts.js";

function catchup(list) {
  const t = today(); if (S.day !== t) return "";
  const hid = ui.hide && ui.hide.day === t ? ui.hide : {}, old = leftOver(list, t), late = lateToday(list, t, nowMin());
  if (old.length && !hid.old) return bubble(old.length === 1 ? `<b>${esc(old[0].title)}</b> is left over from ${midSentence(old[0].date)}. Bring it to today?` : `${old.length} things are left over from earlier. Bring them to today?`, btn("bring", old.length === 1 ? "Bring it" : "Bring them") + btn("hide", "Not now", "line", { k: "old" }), "Catch up");
  if (late.length && !hid.late) return bubble(late.length === 1 ? `<b>${esc(late[0].title)}</b> slipped past. Want me to fit it in from now?` : `${late.length} things slipped past. Want me to fit them in from now?`, btn("shift", "Shift it") + btn("hide", "Not now", "line", { k: "late" }), "Catch up");
  return "";
}

export function week(day) {
  const mon = monday(day);
  return `<nav class="week" aria-label="Week">${Array.from({ length: 7 }, (_, i) => {
    const x = addDays(mon, i);
    return `<button type="button" class="day${x === today() ? " today" : ""}" data-act="day" data-day="${x}" aria-pressed="${x === day}" aria-label="${fmtDay(x, { weekday: "long", month: "long", day: "numeric" })}"><span>${fmtDay(x, { weekday: "narrow" })}</span><b>${toDate(x).getDate()}</b></button>`;
  }).join("")}</nav>`;
}

export function comingUpList(list) {
  const up = comingUp(list, today());
  return up.length ? `<section class="group"><h2>Coming up</h2><ul class="soon">${up.map(({ t, day }) => `<li data-key="u${esc(t.id)}${day}"><button type="button" class="open" data-act="edit" data-id="${esc(t.id)}" data-day="${day}"><span class="when" style="--c:var(--${catOf(t).c})">${day < today() ? "was " : ""}${dayName(day)}</span><span class="txt"><b>${esc(t.title)}</b></span>${t.amount ? `<span class="amt">${money(t.amount)}</span>` : ""}</button></li>`).join("")}</ul></section>` : "";
}

export function todayView() {
  const list = tasks(), d = S.day, t = today(), mine = dayTasks(list, d), done = mine.filter((x) => isDone(x, d)).length;
  const ideas = [...all("idea")].reverse(), fresh = !ui.welcomed && !leaves().length && !list.length;
  const welcome = fresh ? bubble("Hi, I’m pAIge. Add something for today, or pick the pages you want in here: trackers, lists, bills and more.", btn("gallery", "Pick your pages") + btn("welcomed", "Later", "line"), "Welcome") : "";
  return {
    head: `<header class="top">${title(dayName(d), `${fmtDay(d, { weekday: "long", month: "long", day: "numeric" })}${night && d === t ? `<span class="moon">, ${moon().toLowerCase()}</span>` : ""}`)}${tools()}</header>${week(d)}${quick("task", `Add something for ${midSentence(d)}`, "Add a to-do")}`,
    left: `${welcome}${catchup(list)}<section class="group">${mine.length ? `<div class="todos">${mine.map((x) => todo(x, d)).join("")}</div><p class="sub count">${done === mine.length ? "All done." : `${done} of ${mine.length} done.`}</p>` : fresh ? "" : empty("Nothing planned. Try typing “Laundry tomorrow at 4pm”.")}</section>`,
    right: `${trackRow(d)}${spotterDay(d)}${d === t ? comingUpList(list) : ""}${ideas.length ? `<section class="group"><h2>On my mind</h2><div class="todos">${ideas.slice(0, 4).map(ideaRow).join("")}</div>${ideas.length > 4 ? btn("leaf", `See all ${ideas.length}`, "quiet", { id: "ideas" }) : ""}</section>` : ""}`,
  };
}
