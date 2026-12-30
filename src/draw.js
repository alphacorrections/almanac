// The drawings. Everything starts as an ink outline; class "m" is the part that gets colored in.
// Colors come from the page: --c is the marker for this drawing, .on means it has been colored.
const svg = (w, h, inner, cls = "", more = "") => `<svg class="dr ${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true"${more}>${inner}</svg>`;
export const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const m = (d) => `<path class="m" d="${d}"/>`, l = (d) => `<path class="l" d="${d}"/>`, f = (d) => `<path class="l f" d="${d}"/>`, dot = (x, y, r = 1.8) => `<circle class="ink" cx="${x}" cy="${y}" r="${r}"/>`;

/* ---------- cats, one for each mood ---------- */
export const MOODS = {
  happy: ["Happy", "butter"], excited: ["Excited", "coral"], calm: ["Calm", "mint"], soso: ["So-so", "sand"],
  tired: ["Tired", "lilac"], anxious: ["Anxious", "teal"], sad: ["Sad", "sky"], angry: ["Angry", "red"],
};
const CAT = "M7 53C5 44 5 35 8 27C7 21 8 14 9.500 9C10 7 12 7 13.300 8.500L19.500 15.200C22.500 14.300 25.500 14.300 28.500 15.200L34.700 8.500C36 7 38 7 38.500 9C40 14 41 21 40 27C43 35 43 44 41 53";
/** Who wears the mood: [name, outline, and anything drawn over it]. The faces are the same on all of them. */
export const FOLKS = {
  cat: ["Cats", CAT, l("M6 30.600l-3.500-.6M6 34l-3.500 .8M42 30.600l3.500-.6M42 34l3.500 .8") + f("M20 53c0-3.500 1-5 2.700-5M28 53c0-3.500-1-5-2.700-5")],
  bunny: ["Bunnies", "M9 53C6 45 6 36 10 28.500C7 17 8 3 14.500 3C20 3 21 11 21 16.500C23 16.100 25 16.100 27 16.500C27 11 28 3 33.500 3C40 3 41 17 38 28.500C42 36 42 45 39 53", f("M13.800 21C12.800 15 13 9 14.800 9.500C16.500 10 17 14 17 17M34.200 21C35.200 15 35 9 33.200 9.500C31.500 10 31 14 31 17M20 53c0-3.500 1-5 2.700-5M28 53c0-3.500-1-5-2.700-5")],
  bear: ["Bears", "M7 53C5 44 5 35 9 27.500C4 24 5 14 12 13C16 12.500 18.500 14.500 19.500 16.500C22.500 15.500 25.500 15.500 28.500 16.500C29.500 14.500 32 12.500 36 13C43 14 44 24 39 27.500C43 35 43 44 41 53", f("M10 21.500c-.5-2.500 1-4 3.500-4M38 21.500c.5-2.500-1-4-3.500-4M20 53c0-3.500 1-5 2.700-5M28 53c0-3.500-1-5-2.700-5")],
  frog: ["Frogs", "M6 53C4 44 5 36 8 30C4 22 9 13 16.500 15C19.500 16 21 17.800 21.500 19C23 18.700 25 18.700 26.500 19C27 17.800 28.500 16 31.500 15C39 13 44 22 40 30C43 36 44 44 42 53", f("M20 53c0-3.500 1-5 2.700-5M28 53c0-3.500-1-5-2.700-5")],
  ghost: ["Ghosts", "M7 52C8 42 7 34 8 25C10 5 38 5 40 25C41 34 40 42 41 52L34.500 47L29.500 52L24 47L18.500 52L13.500 47z", ""],
  cloud: ["Clouds", "M13 44C3 45 0 34 8 30C5 20 15 14 21 19C25 9 40 11 40 23C49 25 48 41 38 43C33 49 19 49 13 44z", ""],
  star: ["Stars", "M24 3L31 17L46.500 19.500L36 31L38.500 47L24 40L9.500 47L12 31L1.500 19.500L17 17z", ""],
  heart: ["Hearts", "M24 50C9 40 1.500 31 3 21C4 11 18 8 24 17.500C30 8 44 11 45 21C46.500 31 39 40 24 50z", ""],
  bloom: ["Flowers", Array.from({ length: 8 }, (_, i) => { const at = (k, r) => { const t = ((i + k) / 8) * Math.PI * 2; return `${(24 + Math.sin(t) * r).toFixed(1)} ${(30 - Math.cos(t) * r).toFixed(1)}`; }; return `${i ? "" : `M${at(0, 18)}`}C${at(0.05, 26)} ${at(0.95, 26)} ${at(1, 18)}`; }).join("") + "z", ""],
  plain: ["Simple faces", "M24 11.500a18.500 18.500 0 1 1-.1 0z", ""],
};
const FACE = {
  happy: f("M14 27.500q3-4 6 0M28 27.500q3-4 6 0M20.500 32q1.750 3 3.500 0q1.750 3 3.500 0"),
  excited: `<circle class="ink" cx="17" cy="26.500" r="3"/><circle class="ink" cx="31" cy="26.500" r="3"/><circle class="gl" cx="18" cy="25.500" r="1"/><circle class="gl" cx="32" cy="25.500" r="1"/><path class="ink" d="M20 31.500h8c0 4-1.800 6-4 6s-4-2-4-6z"/>`,
  calm: f("M14 26q3 3 6 0M28 26q3 3 6 0M21 32.500q3 2 6 0"),
  soso: dot(17, 26.500) + dot(31, 26.500) + f("M20.500 33h7"),
  tired: f("M14 27h6M28 27h6") + `<ellipse class="l f" cx="24" cy="33.500" rx="1.800" ry="2.200"/>` + l("M36 3h4l-4 4.500h4"),
  anxious: dot(17, 27, 1.5) + dot(31, 27, 2.3) + f("M14 22.500l5-1.500M34 22.500l-5-1.500M18.500 34q1.400-2.200 2.750 0t2.750 0t2.750 0t2.750 0"),
  sad: dot(17, 27) + dot(31, 27) + f("M13.500 23.500l5-2M34.500 23.500l-5-2M20.500 34.500q3.500-3.500 7 0") + `<path class="tear" d="M33.500 30.500c1.700 2.300 2 3.200 2 4.100a2 2 0 0 1-4 0c0-.9.3-1.800 2-4.100z"/>`,
  angry: dot(17, 28) + dot(31, 28) + f("M13.500 21.500l6 3M34.500 21.500l-6 3M20 34.500q4-3.500 8 0"),
};
export function cat(mood, who = "cat") {
  const on = MOODS[mood], w = Object.hasOwn(FOLKS, who) ? who : "cat", [, body, over] = FOLKS[w], paws = /M20 53.*$/.exec(over);
  // Whiskers only show once there's a face; paws and ears are always there.
  const extra = w === "cat" ? (on ? over : f(paws[0].replace(/"\/>.*$/, ""))) : over;
  return svg(48, 54, m(body) + (on ? FACE[mood] : "") + extra, on ? "on" : "", on ? ` style="--c:var(--${on[1]})"` : "");
}

/* ---------- a vine for a habit: each day is one leaf on the stem ---------- */
export function leaf(on, i) {
  const up = i % 2 === 0;
  return svg(48, 60, l("M0 30C12 23 36 37 48 30") + (up
    ? m("M23 29C14 25 10 15 15 4C25 8 30 18 25 29") + f("M23.500 27C22 20 19 13 16.500 9")
    : m("M23 31C14 35 10 45 15 56C25 52 30 42 25 31") + f("M23.500 33C22 40 19 47 16.500 51")), on ? "on" : "");
}

/* ---------- each month has its own doodle ---------- */
const DOODLE = [
  ["butter", m("M16 3.500l3.700 8 8.700 1-6.400 6 1.700 8.700L16 22.900l-7.700 4.300L10 18.500l-6.400-6 8.700-1z")],
  ["pink", m("M16 27.500C9 22.500 4 18 4 12.300A6.300 6.300 0 0 1 16 9.400A6.300 6.300 0 0 1 28 12.300C28 18 23 22.500 16 27.500z")],
  ["lilac", m("M16 11C13.500 3 22 2.500 20 10.500C27 6.500 30 14 22.500 16C30 18.500 26 26 20 21C21.500 29.500 12.500 29.500 13.500 21C7 26 2.500 18.500 9.500 16C2 13.500 6 6 12.500 10.500") + `<circle class="mid" cx="16" cy="16" r="3.600"/>`],
  ["sky", m("M16 3.500C21 11 25 15.500 25 20A9 9 0 0 1 7 20C7 15.500 11 11 16 3.500z") + f("M11.500 20.500a4.600 4.600 0 0 0 3 4")],
  ["butter", `<path class="wing" d="M14 12C8 3 3 8 6 12C8 14.500 12 14 14 13.500M18 12C19 2 26 4 24 9C23 12 20 13.500 18 13.500"/>` + m("M6 20C6 15 10.500 12.500 16 12.500S27 15.500 27.500 20C27.500 24.500 22 27 16.500 27S6 25 6 20z") + f("M13 13v13.700M18.500 12.700v14.200M23.500 14v11.500") + dot(9.300, 18.800, 1.3)],
  ["butter", m("M5 24C4 14 11 7 21 8L25 5.500L25.500 9.500C28 18 21 26 11.500 25.500L7.500 28.500z") + f("M13 21a7 7 0 0 1 6-8")],
  ["pink", m("M7.500 14A8.500 8.500 0 0 1 24.500 14C26.500 14.500 26 17.500 23.700 17.500H8.300C6 17.500 5.500 14.500 7.500 14z") + `<path class="mid" d="M9.500 17.500h13L16 30z"/>` + l("M12.500 17.700l5.500 8.500M19.500 17.700L14.500 26")],
  ["butter", m("M16 7L18 2.500L20.500 7L25 5L25 10L29.500 11L27 15L30 18.500L25.500 20.500L26 25.500L21 24.500L18.500 29L15.500 25L11 27.500L10 22.500L5 22L7.500 17.500L3 14.500L7.500 12L6 7L11 8.500L13 4z") + `<circle class="mid" cx="16.500" cy="15.800" r="5"/>`],
  ["coral", m("M8.500 14C8.500 21 12 26.500 16 29C20 26.500 23.500 21 23.500 14z") + `<path class="mid" d="M6 13.500C6 8 10 6 16 6S26 8 26 13.500C26 15 6 15 6 13.500z"/>` + l("M16 6c0-1.500.5-2.500 1.700-3.300")],
  ["coral", m("M16 9C12 6.500 4 8.500 4 18C4 26 11 28.500 16 26.500C21 28.500 28 26 28 18C28 8.500 20 6.500 16 9z") + f("M16 9C12.500 13 12.500 22 16 26.500M16 9c3.500 4 3.500 13 0 17.500M16 9c0-3 1-4.500 3-5")],
  ["red", m("M4.500 16C4.500 9 9.500 4.500 16 4.500S27.500 9 27.500 16C27.500 18 4.500 18 4.500 16z") + `<path class="wing" d="M12.500 17.500C13 22 12 25 11.500 27.500C14 29 18 29 20.500 27.500C20 25 19 22 19.500 17.500"/><circle class="gl" cx="11" cy="11.500" r="1.800"/><circle class="gl" cx="17.500" cy="8.800" r="1.700"/><circle class="gl" cx="21.700" cy="13.300" r="1.600"/>`],
  ["sand", m("M16 3A5 5 0 0 1 19.500 11.700C22 12 25.500 10.500 27 12.700C28.500 15 25.500 16.700 21 17C21.500 20 24.500 23.500 25 26C25.300 28.800 21.500 29.700 20 27.500L16 21L12 27.500C10.500 29.700 6.700 28.800 7 26C7.500 23.500 10.500 20 11 17C6.500 16.700 3.500 15 5 12.700C6.500 10.500 10 12 12.500 11.700A5 5 0 0 1 16 3z") + dot(14.300, 7.300, 0.9) + dot(17.700, 7.300, 0.9) + f("M14.300 9.300q1.700 1.200 3.400 0") + dot(16, 14.300, 1) + dot(16, 17.800, 1)],
];
export const doodle = (month, on = true) => { const [c, d] = DOODLE[month]; return svg(32, 32, d, on ? "on" : "", ` style="--c:var(--${c})"`); };

/* ---------- a cup that fills up ---------- */
export function cup(level, over) {
  const L = Math.max(0, Math.min(1, level || 0)), y = 43 - L * 31, x = (yy) => 8 + (yy - 9) * (3 / 36);
  const fill = L ? `<path class="m" style="stroke:none" d="M${x(y)} ${y}q6-2.500 11.500 0t${36 - x(y) * 2 + 4 - 11.5} 0L${40 - x(45)} 42q-.5 3-4 3H${x(45) + 4}q-3.500 0-4-3z"/>` : "";
  return svg(48, 50, fill + l("M8 9L11 42q.500 3 4 3h10q3.500 0 4-3L32 9") + `<ellipse class="l" cx="20" cy="9" rx="12" ry="2.600"/>` + l("M31 16c10-2 11 15-1.500 15") + (over ? l("M14 4l-1-3M20 3.500V0M26 4l1-3") : ""), L ? "on" : "");
}

/* ---------- the sleep wheel ---------- */
export const BANDS = [[0, "Under 5", "pink"], [5, "5 to 7", "lilac"], [7, "7 to 9", "mint"], [9, "9 or more", "butter"]];
export const band = (h) => [...BANDS].reverse().find((b) => h >= b[0]);
const P = (r, a) => [160 + r * Math.sin(a), 160 - r * Math.cos(a)].map((n) => n.toFixed(1)).join(" ");
export function wheel(days, value, picked, middle) {
  const n = days.length, step = (Math.PI * 2) / n, parts = days.map((d, i) => {
    const a = i * step, b = a + step, v = value(d), c = v != null ? band(v)[2] : "";
    const mid = a + step / 2, [tx, ty] = P(128, mid).split(" ");
    return [d === picked, `<g class="wd${v != null ? " on" : ""}${d === picked ? " pick" : ""}" data-act="pick-day" data-day="${d}"${c ? ` style="--c:var(--${c})"` : ""}><path class="m" d="M${P(104, a)}L${P(152, a)}A152 152 0 0 1 ${P(152, b)}L${P(104, b)}A104 104 0 0 0 ${P(104, a)}z"/><text x="${tx}" y="${ty}">${i + 1}</text></g>`];
  });
  return `<svg class="dr wheel" viewBox="0 0 320 320" role="img" aria-label="Sleep wheel. Use the arrows by the date to change days.">${parts.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join("")}<text class="big" x="160" y="158">${middle[0]}</text><text class="small" x="160" y="184">${middle[1]}</text></svg>`;
}
export const moonMark = (v) => svg(32, 32, m("M27 19.500A11.500 11.500 0 1 1 13.500 4.500A9.200 9.200 0 0 0 27 19.500z") + l("M24 5v5M21.500 7.500h5"), v != null ? "on" : "", v != null ? ` style="--c:var(--${band(v)[2]})"` : "");

/* ---------- squares for a 1 to 5 scale, a scrap of paper for words ---------- */
export const SCALE = ["#D9E8F7", "#B9D9F5", "#9FD3E8", "#8FDCC0", "#FFDD75"];
export const square = (v) => svg(32, 32, m("M5 6.500C11 5 21 5.500 27 5C28 12 27.300 20 27.500 27C20 27.500 12 26.800 5 27.500C4.300 20 5.500 13 5 6.500z") + (v ? `<text x="16" y="17">${v}</text>` : ""), v ? "on" : "", v ? ` style="--c:${SCALE[v - 1]}"` : "");
export const scrap = (on) => svg(32, 32, m("M7 4.500C13 4 19 4.500 25 4C25.500 11 25 20 25.500 28C19 27.500 13 28.500 6.500 28C7 20 6.500 12 7 4.500z") + f("M11 11h10M11 16h10M11 21h6"), on ? "on" : "");

/* ---------- lists: popcorn, books, clouds; savings jars ---------- */
const PUFF = ["M14 58C3 58 1 45 9 39C2 28 11 17 22 20C25 7 43 3 51 12C61 2 80 6 82 19C94 17 101 29 94 39C102 48 95 60 84 57C78 68 61 69 54 61C46 70 28 69 24 58z", "M18 60C5 61 0 48 8 40C0 29 9 15 24 18C30 5 47 5 53 13C64 4 81 9 81 21C95 21 102 34 93 43C99 55 87 65 76 59C68 69 53 68 47 60C39 68 25 68 18 60z", "M12 55C1 52 2 37 11 34C6 20 20 11 31 16C38 4 56 4 61 14C74 6 90 14 87 27C99 31 100 47 89 51C88 64 71 68 63 60C54 69 38 68 34 59C27 66 13 64 12 55z"];
export const puff = (seed, on, cls = "") => `<svg class="dr puff ${cls}${on ? " on" : ""}" viewBox="0 0 102 70" preserveAspectRatio="none" aria-hidden="true"><path class="m" d="${PUFF[hash(seed) % 3]}"/></svg>`;
export const bucket = () => svg(220, 74, `<path class="wing" d="M10 6C40 14 180 14 210 6L192 74H28z"/>` + ["M10 6C20 9 30 10.500 40 11.500L52 74H28z", "M76 13C88 13.500 98 13.500 110 13.500V74H84z", "M144 13C156 12.500 168 12 180 11L168 74H136z"].map((d) => `<path class="stripe" d="${d}"/>`).join("") + l("M10 6C40 14 180 14 210 6L192 74H28z"), "bucket");
export function jar(level) {
  const L = Math.max(0, Math.min(1, level || 0)), y = 100 - L * 74;
  return svg(90, 108, (L ? `<path class="m" style="stroke:none" d="M9 ${y}q9-4 18 0t18 0t18 0t18 0V92q0 10-10 10H19q-10 0-10-10z"/>` : "") + l("M22 14V20C12 23 8 29 8 38V92q0 11 11 11h52q11 0 11-11V38C82 29 78 23 68 20V14") + `<path class="wing" d="M19 5.500C35 4 55 4 71 5.500C73 8 73 12 71 14.500C55 16 35 16 19 14.500C17 12 17 8 19 5.500z"/>` + l("M16 40c0-5 2-8 5-10"), L ? "on" : "");
}
