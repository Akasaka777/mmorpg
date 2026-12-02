// Dialogue portraits composed from the same puppet parts (rest pose) at double texture density.
import { Puppet } from '../puppet/puppet.js';
const cache = new Map();
export function renderPortrait(type, key, size = 256) {
  if (cache.has(key)) return cache.get(key);
  const p = new Puppet(type); p.resetPose();
  const ix = type.index;
  if (ix.upperArmF !== undefined) { p.pose.rot[ix.upperArmF] = -0.12; p.pose.rot[ix.foreArmF] = 0.25; }
  if (ix.weapon !== undefined) p.pose.hide[ix.weapon] = 1;
  if (ix.thighF !== undefined) { type.parts[ix.thighF].ikThigh.target = [0.08, 0]; type.parts[ix.thighB].ikThigh.target = [-0.08, 0]; }
  p.update();
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const m = type.meta; const ppu = type.def.ppu || 200;
  let cx = 0, top, span;
  if (m.rig === 'biped') { const hy = m.hipY + m.torso * 1.1; top = hy + 0.42 * (m.spec.body.head || 1); span = 0.78; cx = 0.02; }
  else { top = m.height + 0.1; span = m.height + 0.2; }
  const S = size / span; const ox = size / 2 - cx * S, oy = top * S;
  const order = type.order.front;
  for (const pass of ['sil', 'fill']) for (const i of order) {
    const part = type.parts[i]; if (part.hiddenAlways || p.pose.hide[i]) continue; const v = part.views.front; const o = i * 6, W = p.world;
    const T = new DOMMatrix([S, 0, 0, -S, ox, oy]).multiply(new DOMMatrix([W[o], W[o + 1], W[o + 2], W[o + 3], W[o + 4], W[o + 5]])).multiply(new DOMMatrix([1 / ppu, 0, 0, -1 / ppu, v.x0, v.y1]));
    g.setTransform(T); g.drawImage(pass === 'sil' ? v.sil : v.fill, 0, 0);
  }
  p.dispose();
  const url = c.toDataURL(); cache.set(key, url); return url;
}
