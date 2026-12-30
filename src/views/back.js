// Look back: a week or a month of what got done. Only what happened is shown, never a count of what didn't.
import { addDays, daysBetween, fmtDay, monday, monthDays, shiftMonth, toDate, today } from "../dates.js";
import { lookBack } from "../lookback.js";
import { iconOf } from "../flow.js";
import { colorOf } from "../plan.js";
import { ic, sticker } from "../icons.js";
import { lay } from "../layout.js";
import { logsOf } from "../store.js";
import { isSet, mark } from "../trackers.js";
import { workoutsOn } from "../spotter.js";
import { songsIn } from "../song.js";
import { S, btn, chip, empty, esc, round, title } from "../ui.js";
import { leaves } from "./parts.js";
import { toggle, weekName } from "./calendar.js";

export function backView(list) {
  const t = today(), wk = S.span !== "month", mon = monday(S.day), days = wk ? Array.from({ length: 7 }, (_, i) => addDays(mon, i)) : monthDays(S.month);
  const before = wk ? days.map((d) => addDays(d, -7)) : monthDays(shiftMonth(S.month, -1)), b = lookBack(list, days, before, wk ? "week" : "month"), span = wk ? "week" : "month";
  const off = wk ? daysBetween(mon, monday(t)) / 7 : null, name = wk ? (off === 0 ? "This week" : off === 1 ? "Last week" : weekName(mon)) : fmtDay(days[0], { month: "long" }), sub = wk ? (off === 0 || off === 1 ? weekName(mon) : mon.slice(0, 4)) : S.month.slice(0, 4);
  const stick = ({ t: x, day }, n) => sticker(x.id + day, n, false), most = lay === "one" ? 60 : 90;
  const pile = wk
    ? `<div class="pile" role="img" aria-label="${days.map((d, i) => (b.byDay[i].length ? `${fmtDay(d, { weekday: "long" })} ${b.byDay[i].length}` : "")).filter(Boolean).join(", ")}">${days.map((d, i) => `<div><span>${b.byDay[i].length > 7 ? `<small>+${b.byDay[i].length - 6}</small>` : ""}${b.byDay[i].slice(0, b.byDay[i].length > 7 ? 6 : 7).map((x) => stick(x, 30)).join("")}</span><small class="${d === t ? "today" : ""}">${fmtDay(d, { weekday: "short" })}</small></div>`).join("")}</div>`
    : `<div class="heap" role="img" aria-label="${b.total} stickers">${b.done.slice(0, most).map((x) => stick(x, 28)).join("")}${b.total > most ? `<small>and ${b.total - most} more</small>` : ""}</div>`;
  const track = leaves("tracker").map((L) => { const logs = logsOf(L.id), on = days.filter((d) => isSet(logs[d])); return { L, on, logs }; }).filter((x) => x.on.length), gym = days.reduce((n, d) => n + workoutsOn(d).length, 0);
  const songs = songsIn(logsOf("leaf.song"), days), n = (k) => `${k} ${k === 1 ? "day" : "days"}`, any = b.total || track.length || gym;
  return {
    head: `<header class="top">${title(name, sub)}<div class="row tools">${round("move", "prev", `Previous ${span}`, { n: -1 })}${round("move", "next", `Next ${span}`, { n: 1 })}</div></header>${toggle()}<div class="chips">${chip("span", "By week", wk, { v: "week" }, "plain")}${chip("span", "By month", !wk, { v: "month" }, "plain")}</div>`,
    left: any ? `<section class="box tape won">${b.total ? `<h2>${b.head}</h2>${pile}` : ""}${b.lines.concat(gym ? [`You worked out ${gym} ${gym === 1 ? "time" : "times"}.`] : []).map((x) => `<p>${esc(x)}</p>`).join("")}</section>`
      : empty(days[0] > t ? "This one hasn’t happened yet." : "Nothing here yet. It fills in as you finish things."),
    right: `${b.kept.length ? `<section class="group"><h2>What you kept up</h2><ul class="soon kept">${b.kept.slice(0, 8).map((k) => `<li data-key="k${esc(k.t.id)}"><span class="when" style="--c:var(--${colorOf(k.t)})">${ic(iconOf(k.t), 17)}</span><span class="txt"><b>${esc(k.t.title)}</b></span><span class="amt">${n(k.days)}</span></li>`).join("")}</ul></section>` : ""}
      ${track.length ? `<section class="group"><h2>What you colored in</h2><ul class="soon kept">${track.map(({ L, on, logs }) => `<li data-key="c${esc(L.id)}"><span class="txt"><b>${esc(L.name)}</b>${wk ? `<span class="strip" aria-hidden="true">${on.map((d) => mark({ ...L, strung: false }, logs[d], d)).join("")}</span>` : ""}</span><span class="amt">${n(on.length)}</span></li>`).join("")}</ul></section>` : ""}
      ${songs.all.length ? `<section class="group"><h2>What you listened to</h2><ul class="soon kept">${songs.all.slice(0, 7).map((s) => `<li data-key="g${s.day}"><span class="when" style="--c:var(--pink)">${ic("music", 17)}</span><span class="txt"><b>${esc(s.title)}</b></span><span class="amt">${fmtDay(s.day, wk ? { weekday: "short" } : { month: "short", day: "numeric" })}</span></li>`).join("")}</ul>${songs.all.length > 7 ? `<p class="sub">And ${songs.all.length - 7} more.</p>` : ""}${songs.ids.length ? `<div class="btns">${btn("mix", "Make a playlist", "line", { from: days[0], to: days[days.length - 1] })}</div>` : ""}</section>` : ""}
      ${any ? `<section class="box won"><h2>Think it over</h2><ul class="asks"><li>What are you glad you did?</li><li>What made the good days easier?</li><li>What’s one small thing to keep doing?</li></ul><div class="btns">${btn("reflect", "Write about it")}${btn("hard", "Write a line for a hard day", "line")}</div><p class="sub">It goes in your journal, where only you can read it.</p></section>` : ""}`,
  };
}
