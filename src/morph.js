// Updates the page in place instead of replacing it, so typing, scrolling and focus are never interrupted,
// and a drawing that changes from outline to color can fade in.
const keyOf = (n) => (n.nodeType === 1 ? n.id || n.getAttribute("data-key") : null);
const same = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && keyOf(a) === keyOf(b);
export function morph(el, html) { const t = document.createElement("template"); t.innerHTML = html; kids(el, t.content); }

function kids(from, to) {
  const want = [...to.childNodes], keyed = new Map();
  for (const n of from.childNodes) { const k = keyOf(n); if (k) keyed.set(k, n); }
  let cur = from.firstChild;
  for (const n of want) {
    const k = keyOf(n), hit = k ? keyed.get(k) : cur && !keyOf(cur) ? cur : null;
    if (hit && same(hit, n)) { if (hit === cur) cur = cur.nextSibling; else from.insertBefore(hit, cur); node(hit, n); }
    else from.insertBefore(n, cur);
  }
  while (cur) { const next = cur.nextSibling; cur.remove(); cur = next; }
}
function node(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  const field = a.nodeName === "TEXTAREA" || a.nodeName === "INPUT", busy = a === document.activeElement;
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value && !(field && name === "value")) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(field && name === "style")) a.removeAttribute(name);
  if (field) { const given = a.nodeName === "TEXTAREA" || b.hasAttribute("value"), v = a.nodeName === "INPUT" ? b.getAttribute("value") || "" : b.textContent; if (given && !busy && a.value !== v) a.value = v; return; }
  kids(a, b);
  if (a.nodeName === "SELECT" && !busy) { const o = [...a.options].find((x) => x.hasAttribute("selected")); if (o && a.value !== o.value) a.value = o.value; }
}
