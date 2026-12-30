// Line icons on a 24 grid, the sticker shapes, and pAIge.
const P = {
 "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4\"/>",
 "sparkle": "<path d=\"M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z\"/>",
 "shirt": "<path d=\"M8 4l4 2 4-2 4 3-2 3-2-1v10H8V9l-2 1-2-3z\"/>",
 "cal": "<rect x=\"4\" y=\"5\" width=\"16\" height=\"15\" rx=\"2\"/><path d=\"M4 10h16M8 3v4M16 3v4\"/>",
 "bulb": "<path d=\"M9 18h6M10 21h4\"/><path d=\"M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z\"/>",
 "book": "<path d=\"M4 5a2 2 0 0 1 2-2h6v16H6a2 2 0 0 0-2 2zM20 5a2 2 0 0 0-2-2h-6v16h6a2 2 0 0 1 2 2z\"/>",
 "plus": "<path d=\"M12 5v14M5 12h14\"/>",
 "minus": "<path d=\"M5 12h14\"/>",
 "prev": "<path d=\"M15 6l-6 6 6 6\"/>",
 "next": "<path d=\"M9 6l6 6-6 6\"/>",
 "lock": "<rect x=\"5\" y=\"11\" width=\"14\" height=\"9\" rx=\"2\"/><path d=\"M8 11V8a4 4 0 0 1 8 0v3\"/>",
 "check": "<path d=\"M5 12.5l4.5 4.5L19 7.5\"/>",
 "star": "<path d=\"M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z\"/>",
 "moon": "<path d=\"M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z\"/>",
 "cog": "<path d=\"M4 7h9M18.500 7H20M4 12h2.500M11.500 12H20M4 17h10M19.500 17H20\"/><circle cx=\"15.700\" cy=\"7\" r=\"2.300\"/><circle cx=\"9\" cy=\"12\" r=\"2.300\"/><circle cx=\"16.700\" cy=\"17\" r=\"2.300\"/>",
 "x": "<path d=\"M6 6l12 12M18 6L6 18\"/>",
 "repeat": "<path d=\"M5 11a6 6 0 0 1 6-5h7M15 3l3 3-3 3M19 13a6 6 0 0 1-6 5H6M9 21l-3-3 3-3\"/>",
 "bag": "<rect x=\"4\" y=\"8\" width=\"16\" height=\"11\" rx=\"2\"/><path d=\"M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M4 13h16\"/>",
 "coin": "<circle cx=\"12\" cy=\"12\" r=\"8.500\"/><path d=\"M14.800 9.200c-.6-1-1.600-1.400-2.800-1.400-1.600 0-2.800.8-2.800 2.100 0 2.900 5.700 1.400 5.700 4.300 0 1.300-1.200 2.100-2.900 2.100-1.300 0-2.400-.5-2.900-1.500M12 6.300v11.400\"/>",
 "pages": "<path d=\"M6 3.500h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6z\"/><path d=\"M6 3.500v17M18 7.500h2.500v3H18M18 13h2.500v3H18M9.500 8h5M9.500 11.500h5\"/>",
 "pen": "<path d=\"M4.500 19.500l1-4.500L16 4.500l3.500 3.500L9 18.500z\"/><path d=\"M13.800 6.700l3.500 3.500\"/>",
 "trash": "<path d=\"M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7\"/>",
 "copy": "<rect x=\"8.500\" y=\"8.500\" width=\"11\" height=\"11\" rx=\"2\"/><path d=\"M15.500 8.500v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2\"/>",
 "heart": "<path d=\"M12 19.500s-7-4.400-7-9.300A3.900 3.900 0 0 1 12 7.900a3.900 3.900 0 0 1 7 2.300c0 4.900-7 9.300-7 9.300z\"/>",
 "send": "<path d=\"M20.500 3.500L3.500 10.300l6.700 2.800 2.800 6.700z\"/><path d=\"M10.200 13.100l4.300-4.300\"/>",
 "bell": "<path d=\"M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15z\"/><path d=\"M10 20.500a2 2 0 0 0 4 0\"/>",
 "image": "<rect x=\"3.500\" y=\"5\" width=\"17\" height=\"14\" rx=\"2\"/><circle cx=\"9\" cy=\"10\" r=\"1.600\"/><path d=\"M4.500 17.500l5-5 4 4 2.500-2.500 3.500 3.500\"/>",
 "smile": "<circle cx=\"12\" cy=\"12\" r=\"8.500\"/><path d=\"M8.500 14c1.800 2.200 5.200 2.200 7 0M9 9.800v.4M15 9.800v.4\"/>",
 "tape": "<path d=\"M4 9.500l14-4 2 7-14 4z\"/><path d=\"M8.600 8.200l2 7M13.300 6.800l2 7\"/>",
 "type": "<path d=\"M5 7V5h14v2M12 5v14M9.500 19h5\"/>",
 "turn": "<path d=\"M19 12a7 7 0 1 1-2.300-5.200\"/><path d=\"M19 3.500v4.500h-4.500\"/>",
 "bolt": "<path d=\"M13 3L5.500 13.500H11L10 21l8-11h-5.500z\"/>",
 "alarm": "<circle cx=\"12\" cy=\"13\" r=\"6.5\"/><path d=\"M12 9.5V13l2.5 1.500M4 6.500L6.800 4M20 6.500L17.200 4\"/>",
 "cup": "<path d=\"M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z\"/><path d=\"M16 10.500h1.500a2.300 2.300 0 0 1 0 4.600H16M8.500 3.500v2.500M12.500 3.500v2.500\"/>",
 "fork": "<path d=\"M7.500 3.500v5a2.500 2.500 0 0 0 5 0v-5M10 11v9.500M10 3.500V8M17 20.500v-17c-2.300 1.500-3 4-3 7.500h3\"/>",
 "weights": "<path d=\"M8 12h8M8 7v10M16 7v10M5 9v6M19 9v6\"/>",
 "shoe": "<path d=\"M3.500 17.500v-8l3 1.500 3-3.500c1.500 3.500 4 5 7.500 5.500 2.500.4 3.500 1.800 3.500 4.500z\"/><path d=\"M12 9.500l-1.500 1.500\"/>",
 "steth": "<path d=\"M6 4v5a4 4 0 0 0 8 0V4M10 13v2.500a4.500 4.500 0 0 0 9 0V14\"/><circle cx=\"19\" cy=\"12\" r=\"1.800\"/>",
 "phone": "<path d=\"M6 4h3l1.500 4-2 1.500a10 10 0 0 0 5 5l1.500-2 4 1.500v3a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z\"/>",
 "video": "<rect x=\"3.500\" y=\"7\" width=\"11.500\" height=\"10\" rx=\"2\"/><path d=\"M15 11l5.500-3v8L15 13z\"/>",
 "cart": "<path d=\"M3.500 5H6l2 10h9.500l2-7H7\"/><circle cx=\"9.500\" cy=\"18.700\" r=\"1.300\"/><circle cx=\"16\" cy=\"18.700\" r=\"1.300\"/>",
 "drop": "<path d=\"M12 3.500c4 5 6 7.500 6 10.500a6 6 0 0 1-12 0c0-3 2-5.500 6-10.500z\"/>",
 "cake": "<path d=\"M4.500 20v-6a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v6zM4.500 16c1.900 1.500 3.100 1.500 5 0 1.900 1.500 3.100 1.500 5 0 1.900 1.500 3.100 1.500 5 0M12 12V8M12 5.500v-1\"/>",
 "car": "<path d=\"M4 16v-4l2-5.500h12L20 12v4zM4 12h16M6.500 16v2.500M17.500 16v2.500\"/>",
 "plane": "<path d=\"M10.500 13.500L3.500 11l1.500-1.500 7 .5 4.500-4.500c1-1 2.500-1.300 3-.8s.2 2-.8 3L14 12.300l.5 7L13 20.500z\"/>",
 "film": "<rect x=\"4\" y=\"5\" width=\"16\" height=\"14\" rx=\"2\"/><path d=\"M10 9.500v5l4.500-2.500z\"/>",
 "paw": "<path d=\"M12 12.500c-2.500 0-4.500 2.300-4.500 4.500 0 1.500 1.200 2.300 2.500 2.300.8 0 1.300-.3 2-.3s1.200.3 2 .3c1.300 0 2.500-.8 2.500-2.300 0-2.200-2-4.500-4.500-4.500z\"/><path d=\"M5.500 11v.5M9.300 7v.8M14.700 7v.8M18.500 11v.5\" stroke-width=\"3.200\"/>",
 "turnl": "<path d=\"M5 12a7 7 0 1 0 2.300-5.200\"/><path d=\"M5 3.500v4.500h4.500\"/>",
 "up": "<path d=\"M12 19V6M6.500 11.500L12 6l5.500 5.500\"/>"
};
export const ic = (n, size = 20, sw = 2.2) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
const SHAPES = [
  ["star", "#FFD45E", "M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"],
  ["heart", "#FF8FB8", "M12 20s-7-4.4-7-9.5A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.5C19 15.6 12 20 12 20z"],
  ["moon", "#B9A5F5", "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"],
  ["leaf", "#7FDCB5", "M5 19C4 9 10 4 20 4c0 10-5 16-15 15z"],
  ["cloud", "#9AD0FF", "M7 18a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 9.200a4.400 4.400 0 0 1 0 8.800z"],
  ["drop", "#FFAE8A", "M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"],
];
/** A finished thing always earns the same sticker, so unchecking and rechecking changes nothing. */
export function sticker(seed, size = 40, label = true) {
  let h = 7; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [name, fill, d] = SHAPES[h % SHAPES.length], turn = (h >> 4) % 25 - 12;
  return `<svg class="stk" width="${size}" height="${size}" viewBox="0 0 24 24" ${label ? `role="img" aria-label="${name} sticker"` : 'aria-hidden="true"'} style="transform:rotate(${turn}deg)"><path d="${d}" fill="${fill}" stroke="var(--ink)" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
}
export const paige = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 36 36" aria-hidden="true"><path d="M8 4h14l8 8v18a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="var(--sheet)" stroke="var(--mink)" stroke-width="2" stroke-linejoin="round"/><path d="M22 4v8h8z" fill="var(--flap)" stroke="var(--mink)" stroke-width="2" stroke-linejoin="round"/><circle cx="14" cy="19" r="1.7" fill="var(--mink)"/><circle cx="22" cy="19" r="1.7" fill="var(--mink)"/><path d="M14.5 24c1.2 1.4 5.8 1.4 7 0" fill="none" stroke="var(--mink)" stroke-width="2" stroke-linecap="round"/><circle cx="10.8" cy="22.6" r="1.5" fill="var(--blush)"/><circle cx="25.2" cy="22.6" r="1.5" fill="var(--blush)"/></svg>`;
