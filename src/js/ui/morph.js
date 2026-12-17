// Re-render a menu by patching the live DOM to match new markup instead of replacing it (innerHTML): the nodes that
// stay are reused, so pictures keep their decoded pixels, CSS entrance animations do not play again, and scroll
// positions, focus and the open state of controls survive. This removes the flicker when a menu button re-renders.
const HANDLERS = ['onclick', 'oninput', 'onchange', 'onmousedown', 'onmouseup', 'oncontextmenu', 'onwheel', 'onkeydown', 'ondblclick', 'onmouseenter', 'onmouseleave', 'onpointerdown', 'onpointermove', 'onpointerup', 'onpointercancel'];
// nodes are matched by position; an element is reused only when its tag, id and first class name are the same
const sig = (n) => (n.nodeType === 1 ? `${n.tagName}#${n.id || ''}.${n.classList[0] || ''}` : n.nodeType);

export function morph(host, html) {
  const t = document.createElement('template'); t.innerHTML = html;
  patchChildren(host, t.content);
}
function patchChildren(a, b) {
  const next = [...b.childNodes], live = a.childNodes;
  for (let i = 0; i < next.length; i++) {
    const nb = next[i], na = live[i];
    if (!na) { a.appendChild(nb); continue; }
    if (sig(na) !== sig(nb)) { a.replaceChild(nb, na); continue; }
    if (na.nodeType === 1) patchEl(na, nb);
    else if (na.nodeValue !== nb.nodeValue) na.nodeValue = nb.nodeValue;
  }
  while (live.length > next.length) a.removeChild(a.lastChild);
}
function patchEl(a, b) {
  for (const at of [...a.attributes]) if (!b.hasAttribute(at.name)) { a.removeAttribute(at.name); if (at.name === 'checked') a.checked = false; if (at.name === 'selected') a.selected = false; }
  for (const at of b.attributes) {
    if (a.getAttribute(at.name) === at.value) continue;
    a.setAttribute(at.name, at.value);
    if (at.name === 'value' && 'value' in a) a.value = at.value;
    if (at.name === 'checked') a.checked = true;
    if (at.name === 'selected') a.selected = true;
  }
  // the menus bind their handlers again after every render: none of the old ones may stay on a reused node
  for (const h of HANDLERS) if (a[h]) a[h] = null;
  patchChildren(a, b);
}
