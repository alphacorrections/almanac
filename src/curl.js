// How a page bends when it's turned, worked out ahead of time and handed over as keyframes. No screen in here, only numbers.
//
// The page is cut into upright strips. The outer edge is lifted first and leads, and the paper near the spine follows, so the
// page arches over instead of swinging like a door. Each strip is flat and placed on its own, with nothing nested in 3D,
// because Safari drops nested 3D inside anything that clips.
export const FAR = 2300;             // how far away the reader's eye is, in pixels
const LAG = 0.62;                    // how far the spine trails behind the outer edge
const soft = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : (1 - Math.cos(Math.PI * x)) / 2);
const r = (n, d = 2) => Number(n.toFixed(d));

/** The page t of the way over (0 flat on the right, 1 flat on the left): where each strip starts, how high, and its angle. Widths are parts of a page. */
export function bend(t, n) {
  const out = []; let x = 0, z = 0;
  for (let i = 0; i < n; i++) { const a = Math.PI * soft(t * (1 + LAG) - LAG * (1 - (i + 0.5) / n)); out.push({ x, z, a }); x += Math.cos(a) / n; z += Math.sin(a) / n; }
  out.edge = { x, z }; return out;
}
/** Where something x across and z up is seen, both in pixels from the spine. */
const seen = (x, z) => (x * FAR) / (FAR - z);
/** How far the outer edge has gone across, 0 to 1, as it looks on a book w wide. one: there's only the right-hand page, so it's gone once it reaches the spine. */
export function across(t, n, w, one) { const e = bend(t, n).edge, x = seen(e.x * w, e.z * w); return Math.max(0, Math.min(1, one ? (w - x) / w : (w - x) / (2 * w))); }
/** How bright paper at this angle is, lit from above and to the left. White paper can only get darker, so dark paper gets a lamp nearer the side to catch. */
function light(a, front, dark) { const s = front ? 1 : -1, [lx, lz, low] = dark ? [0.62, 0.785, 0.52] : [0.3, 0.954, 0.66], b = (s * (Math.sin(a) * lx + Math.cos(a) * lz)) / lz; return r(low + (1 - low) * Math.max(0, b), 3); }

const EASE = (u) => 0.72 * u + 0.28 * (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));   // the bend already sets off and lands gently, so this only softens it a little
/** With only the right-hand page showing, a page is out of sight before it has finished turning. This is when: there's no point waiting for the rest. */
export const GONE = (() => { let t = 0.5; while (t < 1 && bend(t, 12).concat(bend(t, 12).edge).some((q) => q.x > 0.012)) t += 0.01; return Math.min(1, t); })();
/** How far over a page is, u of the way through its own turn. */
export const over = (u, dir, one) => { const t = Math.max(0, Math.min(1, EASE(u))) * (one ? GONE : 1); return dir > 0 ? t : (one ? GONE : 1) - t; };

/**
 * The keyframes for one sheet: { front: [strip], back: [strip], casts: { right, left } }, each a list for el.animate().
 * n strips, a page w pixels wide, dir 1 or -1. from and to are the part of the whole animation this sheet moves in.
 */
export function sheet({ n, w, dir, one = false, dark = false, from = 0, to = 1, steps = 26 }) {
  const front = Array.from({ length: n }, () => []), back = Array.from({ length: n }, () => []), right = [], left = [], seenOf = [];
  const at = Array.from({ length: steps + 1 }, (_, j) => j / steps), add = (u, offset) => {
    const t = over(u, dir, one), b = bend(t, n), ends = [...b.slice(1), b.edge], face = [];
    b.forEach((s, i) => {
      const move = `perspective(${FAR}px) translate3d(${r(s.x * w)}px,0px,${r(s.z * w)}px)`, d = (s.a * 180) / Math.PI; face.push(seen(ends[i].x * w, ends[i].z * w) >= seen(s.x * w, s.z * w));
      front[i].push({ offset, transform: `${move} rotateY(${r(-d)}deg)`, filter: `brightness(${light(s.a, true, dark)})` }); back[i].push({ offset, transform: `${move} rotateY(${r(180 - d)}deg)`, filter: `brightness(${light(s.a, false, dark)})` });
    });
    const e = b.edge, up = Math.sin(Math.PI * t), x = seen(e.x * w, e.z * w) / w;
    right.push({ offset, opacity: r(Math.min(1, up * 0.95), 3), transform: `scaleX(${r(Math.max(0.12, Math.min(1, 0.3 + Math.max(0, x))), 3)})` });
    left.push({ offset, opacity: r(Math.max(0, -x) * (0.35 + 0.65 * (1 - Math.min(1, e.z * 1.4))) * (t > 0.995 ? 0 : 1), 3), transform: `scaleX(${r(Math.max(0.01, Math.min(1, -x + 0.1)), 3)})` });
    seenOf.push([offset, face]);
  };
  for (const u of at) add(u, r(from + (to - from) * u, 5));
  const hold = (f) => { if (from > 0) f.unshift({ ...f[0], offset: 0 }); if (to < 1) f.push({ ...f[f.length - 1], offset: 1 }); return f; };
  /** A strip shows its front until it tips past the reader, and its back from there. */
  const shows = (i, isFront) => {
    const f = []; let was = seenOf[0][1][i]; const o = (v) => (v === isFront ? 1 : 0); f.push({ offset: 0, opacity: o(was) });
    seenOf.forEach(([offset, face], j) => { if (face[i] !== was) { const mid = r((seenOf[j - 1][0] + offset) / 2, 5); f.push({ offset: mid, opacity: o(was) }, { offset: mid, opacity: o(face[i]) }); was = face[i]; } });
    f.push({ offset: 1, opacity: o(was) }); return f;
  };
  return { front: front.map((f, i) => [hold(f), shows(i, true)]), back: back.map((f, i) => [hold(f), shows(i, false)]), right: hold(right), left: hold(left) };
}
/** When, from 0 to 1, a page led by a finger looks p of the way across. Found by halving, since it only ever goes one way. */
export function when(p, { n, w, dir, one }) {
  let a = 0, b = 1; for (let i = 0; i < 16; i++) { const m = (a + b) / 2, q = across(over(m, dir, one), n, w, one); if ((dir > 0 ? q : 1 - q) < p) a = m; else b = m; }
  return (a + b) / 2;
}
