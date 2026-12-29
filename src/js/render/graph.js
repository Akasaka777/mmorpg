// Working out where every part stands (v0.17.1). A floor has some 12,000 parts, most of them walls and trees that never move and
// most of them out of sight. three.js works out the place of each of them for every picture; here only
//  - what has really been moved since the last picture is worked out anew (and whatever hangs on it);
//  - what is hidden is left alone altogether, and caught up with when it shows again;
//  - what is marked `still` (joined walls, trees, ground) is worked out once, with everything in it, and never looked at again.
import * as THREE from 'three';

const P = THREE.Object3D.prototype;
if (!P.agGraph) {
  P.agGraph = true;
  // (every update of a part's own matrix notes the position, turn and size it was made from)
  P.updateMatrix = function () {
    const p = this.position, q = this.quaternion, s = this.scale, m = this._made || (this._made = [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]);
    this.matrix.compose(p, q, s); this.matrixWorldNeedsUpdate = true;
    m[0] = q._x; m[1] = q._y; m[2] = q._z; m[3] = q._w; m[4] = p.x; m[5] = p.y; m[6] = p.z; m[7] = s.x; m[8] = s.y; m[9] = s.z;
  };
}
// A figure's bones are read by the picture and by its shadow: once for both is enough.
let frame = 0, now = 0;
const bones = THREE.Skeleton.prototype;
if (!bones.agOnce) { const f = bones.update; bones.agOnce = true; bones.update = function () { if (now && this._at === now) return; this._at = now; f.call(this); }; }
export function oneFrame(draw) { now = ++frame; try { draw(); } finally { now = 0; } }

function moved(o) {
  const m = o._made; if (m === undefined) return true; const p = o.position, q = o.quaternion, s = o.scale;
  return m[1] !== q._y || m[0] !== q._x || m[2] !== q._z || m[3] !== q._w || m[4] !== p.x || m[6] !== p.z || m[5] !== p.y || m[7] !== s.x || m[8] !== s.y || m[9] !== s.z;
}
export function updateGraph(o, force = false, all = false) {
  if (o.matrixAutoUpdate && moved(o)) o.updateMatrix();
  if (o._under !== o.parent) { o._under = o.parent; force = true; } // (new here, or hung on something else)
  if (force || o.matrixWorldNeedsUpdate) {
    if (o.matrixWorldAutoUpdate) { if (o.parent === null) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); }
    o.matrixWorldNeedsUpdate = false; force = true;
    if (o.isSkinnedMesh) { if (o.bindMode === THREE.AttachedBindMode) o.bindMatrixInverse.copy(o.matrixWorld).invert(); else if (o.bindMode === THREE.DetachedBindMode) o.bindMatrixInverse.copy(o.bindMatrix).invert(); }
  }
  if (o.still) { if (!force && !all) return; all = true; }
  if (!o.visible && !all) { if (force) o._late = true; return; }
  if (o._late) { o._late = false; force = true; }
  const c = o.children; for (let i = 0, n = c.length; i < n; i++) updateGraph(c[i], force, all);
}
