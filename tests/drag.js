// Moves a finger over something for a while, two reports a frame, and times the frames. See drag.py.
window.drive = (sel, { n = 90, a = 60 } = {}) => new Promise((done) => {
  const el = document.querySelector(sel), r = el.getBoundingClientRect(), x0 = r.x + r.width / 2, y0 = r.y + r.height / 2, host = document.querySelector("#spage"), gaps = [], after = [];
  const fire = (type, x, y, on) => on.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 5, isPrimary: true, pointerType: "touch", clientX: x, clientY: y }));
  const at = (k) => [x0 + Math.sin(k / 14) * a, y0 + (1 - Math.cos(k / 14)) * -a]; let i = 0, last = performance.now(); fire("pointerdown", x0, y0, el);
  const tail = () => { const t = performance.now(); after.push(t - last); last = t; if (after.length < 90) return requestAnimationFrame(tail); const s = [...gaps].sort((x, y) => x - y); done({ mid: s[s.length >> 1], slowest: s[s.length - 1], after: Math.max(...after) }); };
  const step = () => { const t = performance.now(); if (i > 1) gaps.push(t - last); last = t; if (i < n) { for (const h of [0.5, 1]) fire("pointermove", ...at(i + h), host); i++; return requestAnimationFrame(step); } fire("pointerup", ...at(n), host); last = performance.now(); requestAnimationFrame(tail); };
  requestAnimationFrame(step);
});
