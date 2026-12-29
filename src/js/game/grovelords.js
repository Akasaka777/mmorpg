// The three lords of 樹王の森 (floor 3, v0.18), on top of boss.js (their turns) and forest.js (vines, roots, seeds):
// - ハンター・イン・フォレスト keeps his distance: three arrows, one long drawn shot (after it he is winded: close in then), a leap backwards.
//   狩人の罠: traps under the leaves; whoever steps into one is held fast, and he shoots hard at them. A swing of a weapon springs them.
// - ジ・エルダー・トレント and 〈〈樹王〉〉 stand where they have grown. Three vines keep watch around each: while one of them lives, little gets
//   through to the trunk. With all of them cut it slumps for some seconds. They grow again.
// - 樹王: 千年樹の抱擁 draws everybody to the middle and closes the arms over it; from half its health it sheds its leaves to mend (fire
//   stops that: the bowls of the hall set a blade alight), from a fifth roots cover the floor and only the three stumps are safe.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ENEMIES } from '../data/enemies.js';
import { FX, later } from './pasture.js';
import { thrust, cache, seedMesh } from './forest.js';
import { tube, cone } from '../model/shapes.js';
import { clamp, wrapAngle, rand, TAU } from '../core/util.js';
import { toonMat, addOutline } from '../render/toon.js';

const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
const near = (g, b) => [g.player, ...(g.party || []), ...(g.allies || [])].filter((p) => p && !p.dead && p.takeHit && Math.abs(p.y - b.y) < 4); // everybody who stands against it
const tint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(k, i * 3); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a); return g.index ? g.toNonIndexed() : g; };
let _mat = null; const vmat = () => _mat || (_mat = toonMat({ vertexColors: true, side: THREE.DoubleSide }));

// ------------------------------------------------------------------ what they do (as in boss.js: M)
export const LORDS = {
  hunter: {
    volley: { label: '3連射', anim: 'e_volley', special: 'volley', range: 27, minRange: 2.4, windup: 0.8, active: 1.0, recover: 0.75, dmg: 0.72, mute: true, aim: true, w: 3 },
    charge: { label: '溜め撃ち', anim: 'e_charge', special: 'shot', range: 30, minRange: 5, windup: 1.7, active: 0.24, recover: 2.1, open: 1.9, dmg: 1.75, shape: 'line', len: 30, mute: true, heavy: true, speed: 42, w: 3 },
    back: { label: '後ろへ跳びながら撃つ', anim: 'e_knife', range: 4.6, windup: 0.5, active: 0.16, recover: 0.1, dmg: 0.85, shape: 'arc', arc: 120, reach: 1.7, then: ['hop'], cd: 3, w: 6 },
    hop: { anim: 'e_backshot', special: 'hop', windup: 0.16, active: 0.62, recover: 0.75, dmg: 1.0, rise: 1.25, away: 7.5, mute: true, q: true },
    grand: { name: '狩人の罠', big: true, anim: 'e_trap', special: 'traps', range: 60, windup: 0.75, active: 0.5, recover: 0.6, dmg: 0.45, mute: true, q: true },
    snipe: { anim: 'e_charge', special: 'shot', windup: 1.15, active: 0.24, recover: 1.7, open: 1.5, dmg: 2.0, shape: 'line', len: 32, mute: true, heavy: true, speed: 46, q: true },
    enrage: { anim: 'e_roar', windup: 0.4, active: 1.0, recover: 0.3, mute: true },
  },
  elder: {
    slam: { label: 'つるの叩きつけ', anim: 't_slam', fx: 'vine', range: 10, windup: 1.05, active: 0.24, recover: 1.5, open: 1.2, dmg: 1.35, shape: 'line', beam: 11, heavy: true, ground: true, knock: 1.6, w: 3 },
    roots: { label: '地面から突き出す根', anim: 't_roots', fx: 'roots', range: 40, windup: 0.9, active: 0.3, recover: 1.5, reach: 1.6, roots: 4, dmg: 1.0, mute: true, w: 3 },
    seeds: { label: '種を撃ち出す', anim: 't_spit', special: 'spit', range: 40, minRange: 4.5, windup: 0.9, active: 0.24, recover: 1.1, dmg: 0.7, count: 5, mute: true, w: 3 },
    grand: { name: '根縛り', big: true, anim: 't_roots', special: 'bind', range: 60, windup: 1.2, active: 0.4, recover: 0.6, dmg: 0.6, mute: true, then: ['slamQ'], q: true },
    slamQ: { anim: 't_slamL', fx: 'vine', windup: 1.35, active: 0.24, recover: 1.7, open: 1.3, dmg: 1.5, shape: 'line', beam: 13, heavy: true, ground: true, knock: 1.6, q: true },
    enrage: { anim: 't_roar', windup: 0.5, active: 1.3, recover: 0.5, mute: true },
  },
  treeking: {
    roots: { label: '地面から突き出す根', anim: 't_mace', special: 'crack', range: 40, windup: 1.05, active: 0.3, recover: 1.4, open: 1.0, dmg: 1.15, mute: true, w: 3 },
    seeds: { label: '種を撃ち出す', anim: 't_spit', special: 'spit', range: 40, minRange: 5, windup: 0.9, active: 0.24, recover: 1.0, dmg: 0.72, count: 7, mute: true, w: 3 },
    spore: { label: '花粉や胞子の噴出', anim: 't_spore', special: 'spore', range: 12, windup: 1.1, active: 0.4, recover: 1.2, dmg: 0.6, shape: 'circle', reach: 6.2, w: 3, cd: 8 },
    grand: { name: '千年樹の抱擁', big: true, anim: 't_embrace', special: 'embrace', range: 60, windup: 2.7, active: 0.35, recover: 2.0, open: 1.8, dmg: 2.0, shape: 'circle', reach: 4.6, unblockable: true, heavy: true, knock: 3, track: false, q: true },
    leaves: { name: '葉散らし', big: true, anim: 't_roar', special: 'leaves', windup: 0.9, active: 4.2, recover: 0.8, sap: 0.08, mute: true, q: true },
    enrage: { anim: 't_roar', windup: 0.5, active: 1.3, recover: 0.4, mute: true },
  },
};
export const LORD_WAYS = {
  hunter: { big: 'grand', every: [16, 10], chain: [1, 2] },
  elder: { big: 'grand', every: [17, 10], chain: [1, 2] },
  treeking: { big: 'grand', every: [19, 14, 15], chain: [1, 2, 2] },
};
// the ring of vines: how many, how far from the trunk, what share of the lord's health each has, how long he lies when all are cut, and
// how long it takes until they grow again
const RING = { elder: { n: 3, r: 7.4, hp: 0.045, down: 8, back: 15 }, treeking: { n: 3, r: 8.4, hp: 0.042, down: 8, back: 16 } }, WARDED = 0.35, LEAF = 24, WAVE = 9.5;

// ------------------------------------------------------------------ waking, each frame, being struck
export function lordWakes(b) { if (RING[b.ai]) { b.vineT = 0; b.leafT = LEAF * 0.4; } }
export const vinesOf = (b) => (b.vines || []).filter((v) => !v.dead);
function growVines(b) {
  const g = b.game, R = RING[b.ai], a0 = b.arena && b.game.area.lab ? Math.atan2(g.area.lab.bdPos[0] - b.arena.x, g.area.lab.bdPos[1] - b.arena.z) : b.face; b.vines = []; b.growing = 1.1;
  for (let i = 0; i < R.n; i++) {
    const a = a0 + i * TAU / R.n, x = b.x + Math.sin(a) * R.r, z = b.z + Math.cos(a) * R.r, y = g.area.heightAt(x, z, b.y), T = g.fx.telegraph({ kind: 'circle', r: 1.5, x, y, z, dur: 1.1, color: 0x8ac43a }); let t = 0; const off = () => g.fx.removeTelegraph(T);
    g.addHazard({ type: 'step', end: off, step(dt) { t += dt; if (b.dead || b.state === 'dormant') { off(); return false; } if (Math.random() < dt * 14) g.fx.dust(P3(x + rand(-1, 1), y + 0.1, z + rand(-1, 1)), 1); if (t < 1.1) return true; off();
      const v = g.spawnEnemy(ENEMIES.bind_vine, Math.max(1, b.lv - 1), x, z, { id: 'bind_vine', minion: true, y: b.y }); v.maxHp = v.hp = Math.round(b.maxHp * R.hp); v.leader = b; v.atk = b.atk * 0.8; v.home = [x, z]; v.face = a; v.state = 'chase'; v.atkCd = rand(1.4, 3); b.vines.push(v); g.fx.dust(P3(x, y + 0.3, z), 12); g.fx.leaves(P3(x, y + 1, z), 10, 0.6); g.audio.play('creak', { vol: 0.5, rate: 1.1 }); return false; } });
  }
  if (!g.save.flags.vineTold) { g.save.flags.vineTold = true; g.msg('system', `${b.name}は根を張って動かない。まわりのつるが生きているあいだは、幹への攻撃がほとんど通らない。先につるを断ち切ろう。すべて断てば、しばらくぐったりする。`); }
  g.ui.toast('幹を守る「縛りつる」が伸びてきた！ 先につるを断とう', 'warn');
}
export function lordStep(b, dt) {
  const g = b.game, a = b.cur, R = RING[b.ai], quiet = g.cutscene || g.player.dead;
  if (b.wardSay > 0) b.wardSay -= dt; if (b.burnT > 0) burning(b, dt);
  if (R && !quiet) {
    if (b.growing > 0) b.growing -= dt; else if (b.vines && b.vines.length && !vinesOf(b).length) { // the last of them is cut
      b.vines = null; b.vineT = R.down + R.back; b.reel(R.down, 'つるを断ち切った！'); g.ui.toast(`つるを失った${b.name}がぐったりしている。いまのうちに本体を攻撃しよう！`, 'good'); g.slowmo(0.5, 0.35);
    } else if (!b.vines && !(b.staggerT > 0) && !(a && a.big)) { b.vineT -= dt; if (b.vineT <= 0) growVines(b); } else if (!b.vines) b.vineT -= dt;
    // nobody walks through a trunk
    for (const o of [b, ...vinesOf(b)]) for (const p of near(g, b)) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = (o === b ? b.radius * 0.86 : 0.3) + p.radius; if (d < m && d > 1e-3 && p.moveBy) p.moveBy(dx / d * (m - d), dz / d * (m - d)); }
  }
  if (b.ai === 'hunter') {
    if (a && a.aim && b.state === 'active') b.turnTo(b.angleTo(g.player), 5, dt); b.anim.pitch = a && (a.special === 'volley' || a.special === 'shot') ? Math.atan2(b.playerRef().y - b.y, Math.max(3, b.distTo(b.playerRef()))) : 0;
    if (a && a.away && b.state === 'active' && b.wt < a.active) b.moveBy(-b.dirX() * a.away / a.active * dt, -b.dirZ() * a.away / a.active * dt);
    if (a && a.special === 'shot' && b.state === 'windup' && b.wt > a.windup * b.windMul * 0.3 && b.model.b.shaft) { b.model.b.shaft.getWorldPosition(_v); const s = 0.75 * b.scale; g.fx.add.spawn({ x: _v.x + b.dirX() * s + rand(-0.35, 0.35), y: _v.y + rand(-0.3, 0.3), z: _v.z + b.dirZ() * s + rand(-0.35, 0.35), vx: 0, vy: 0, vz: 0, life: 0.22, size: 0.16 + 0.2 * Math.min(1, b.wt / a.windup), size1: 0.02, color: [0.55, 1, 0.42], frame: 0, drag: 1 }); }
    if (b.bounds) { const B = b.bounds, dx = b.x - B.x, dz = b.z - B.z, d = Math.hypot(dx, dz), m = B.r - 2.2; if (d > m) { b.x = B.x + dx / d * m; b.z = B.z + dz / d * m; } }
  }
  if (a && a.special === 'embrace' && b.state === 'windup') draw(b, a, dt);
  if (b.ai === 'treeking' && b.phase >= 2 && !quiet) { b.leafT -= dt; if (b.phase >= 3 && b.arena) rootFloor(b, dt); }
}
const _v = new THREE.Vector3();
// little gets through to the trunk while its vines stand guard; a burning blade sets its leaves alight
export function lordHurt(b, dmg, info) {
  if (!RING[b.ai]) return dmg; const g = b.game;
  if (vinesOf(b).length || b.growing > 0) { if (!(b.wardSay > 0)) { b.wardSay = 1.4; g.popText(b, 'つるに守られている', 'guard', 0.5); } dmg = Math.max(1, Math.round(dmg * WARDED)); }
  if (b.ai === 'treeking' && info && info.src === g.player && g.player.buffs.flame && g.player.buffs.flame.t > 0) setAlight(b);
  return dmg;
}
// the turn of a lord: what comes before his plain blows (null: nothing)
export function lordTurn(b, hpK) {
  const g = b.game; if (b.ai !== 'treeking') return null;
  if (b.phase === 2 && hpK <= 0.2) { b.phase = 3; b.waveT = 3.4; b.windMul = b.recMul = 0.9; g.onBossPhase(b, '根が床を覆いつくしていく…。安全なのは、3つの切り株の上だけだ！'); return { ...b.moves.enrage, _enrage: true }; }
  if (b.phase >= 2 && b.leafT <= 0 && !(b.burnT > 0) && b.hp < b.maxHp * 0.97) { b.leafT = LEAF; return b.moves.leaves; }
  return null;
}
export const PHASE_TEXT = { hunter: 'ハンター・イン・フォレストの目が、緑に燃え上がった。罠と矢が激しくなる！', elder: '老木が目を見開いた！ 根と枝の動きが速くなる！', treeking: '樹王が葉を散らしはじめた。葉の光で体力を取り戻していく…。火皿の炎を刃に移して、燃やして止めよう！' };

// ------------------------------------------------------------------ the blows, as they fall
export function lordStrikes(b, a) {
  const g = b.game, p = b.playerRef(), S = a.special; if (!p) return;
  if (S === 'volley') for (let i = 0; i < 3; i++) later(g, 0.04 + i * 0.36, () => { if (!b.dead && b.cur === a && b.state === 'active') shoot(b, { dmg: a.dmg, speed: 23, lead: 0.05 }); });
  if (S === 'shot') { shoot(b, { dmg: a.dmg, speed: a.speed, ang: b.face, heavy: true, knock: 2.2 }); g.shake(0.2); g.fx.ring(P3(b.x + b.dirX(), b.y + 1.5 * b.scale, b.z + b.dirZ()), { color: '#b8ff8a', r0: 0.2, r1: 1.6, life: 0.25 }); b.snipes = Math.max(0, (b.snipes || 0) - 1); }
  if (S === 'hop') { g.fx.leaves(P3(b.x, b.y + 0.5, b.z), 14, 0.7); g.audio.play('dash', { vol: 0.5, rate: 0.9 }); later(g, a.active * 0.55, () => { if (!b.dead && b.cur === a) shoot(b, { dmg: a.dmg, speed: 25, lead: 0.03 }); }); }
  if (S === 'traps') layTraps(b, a, p);
  if (S === 'spit') { g.audio.play('throw', { vol: 0.8, rate: 0.7 }); const n = a.count; b.face = b.angleTo(p); const y = b.y + b.height * 0.5; for (let i = 0; i < n; i++) g.throwFrom(b, { kind: 'seed', at: p, x: b.x + b.dirX() * b.radius, z: b.z + b.dirZ() * b.radius, y, speed: 14, dmg: a.dmg, off: (i - (n - 1) / 2) * 0.17 }); if (b.phase > 1) later(g, 0.45, () => { if (b.dead || p.dead || b.staggerT > 0) return; for (let i = 0; i < n - 1; i++) g.throwFrom(b, { kind: 'seed', at: p, x: b.x + b.dirX() * b.radius, z: b.z + b.dirZ() * b.radius, y, speed: 14, dmg: a.dmg, off: (i - (n - 2) / 2) * 0.17 }); }); }
  if (S === 'bind') bindRoots(b, a, p);
  if (S === 'crack') crack(b, a, p);
  if (S === 'spore') spores(b, a);
  if (S === 'embrace') { g.shake(0.8); g.audio.play('slam', { vol: 1, rate: 0.55 }); g.fx.leaves(P3(b.x, b.y + 3, b.z), 60, 4); for (const q of [...(g.party || []), ...(g.allies || [])]) if (!q.dead && q.takeHit && q.distTo(b) < a.reach + b.radius && !onStump(b, q)) q.takeHit({ dmg: b.atk * 0.5, src: b, knock: 2 }); }
  if (S === 'leaves') shedLeaves(b, a);
}
function shoot(b, o) {
  const g = b.game, p = b.playerRef(); b.model.root.updateMatrixWorld(true); b.model.b.weapon2.getWorldPosition(_v); g.throwFrom(b, { kind: 'arrow', at: p, x: _v.x, z: _v.z, y: _v.y, ...o }); g.audio.play('bow', { vol: 0.7, rate: o.heavy ? 0.8 : 1.05 });
}

// ------------------------------------------------------------------ 狩人の罠
function jawGeo(k) { const id = 'jaw' + k; if (cache[id]) return cache[id]; const iron = k ? ['#7a6f5c', '#c9c2ae'] : ['#5c6a30', '#7f8a4a']; const L = [], N = 9, R = 0.5; L.push(tint(tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [Math.cos(a) * R, 0, Math.sin(a) * R]; }), () => (k ? 0.03 : 0.018), 6, { n: 26 }), iron[0])); for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * Math.PI, h = k ? 0.17 : 0.085, t = cone(k ? 0.032 : 0.017, h, 5); t.translate(Math.cos(a) * R, h / 2, Math.sin(a) * R); L.push(tint(t, iron[1])); } return (cache[id] = mergeGeometries(L)); }
function plateGeo() { if (cache.jplate) return cache.jplate; const L = [tint(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 12).translate(0, 0.02, 0), '#56682a'), tint(new THREE.BoxGeometry(1.06, 0.03, 0.06).translate(0, 0.012, 0), '#56682a')]; for (let i = 0; i < 22; i++) { const n = Math.sin(i * 91.7) * 9973, q = n - Math.floor(n), a = i * 2.4, r = 0.62 * Math.sqrt((i + 0.5) / 22), l = 0.09 + 0.05 * q, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, l, l * 0.42, 0.02, 0, -l * 0.42, 0.02, 0, 0, 0, -l, -l * 0.42, 0.02, 0, l * 0.42, 0.02, 0], 3)); g.computeVertexNormals(); g.rotateY(q * 6.3); g.translate(Math.cos(a) * r, 0.045 + 0.02 * q, Math.sin(a) * r); L.push(tint(g, ['#6f8f2c', '#7d9a34', '#66852a', '#8a8a34', '#75922e', '#9a7a34'][i % 6])); } return (cache.jplate = mergeGeometries(L)); }
const TRAP_R = 0.72;
function layTraps(b, a, p) {
  const g = b.game, n = b.phase > 1 ? 6 : 5; b.traps = (b.traps || []).filter((t) => !t.gone); while (b.traps.length + n > 11) b.traps.shift().spring(null);
  g.audio.play('throw', { vol: 0.6, rate: 0.8 }); const h0 = Math.atan2(b.x - p.x, b.z - p.z); // most of them between him and his prey, the rest about it
  for (let i = 0; i < n; i++) { const h = i < 3 ? h0 + (i - 1) * 0.75 + rand(-0.2, 0.2) : h0 + Math.PI + (i - 3 - (n - 4) / 2) * 1.1 + rand(-0.3, 0.3), r = i < 3 ? rand(2, 3.4) : rand(1.7, 3.2), [x, z] = g.area.col.resolve(p.x + Math.sin(h) * r, p.z + Math.cos(h) * r, 0.7, p.y); b.traps.push(setTrap(b, x, z, b.atk * a.dmg, i * 0.05)); }
  if (!g.save.flags.trapTold) { g.save.flags.trapTold = true; g.msg('system', '狩人は落ち葉の下にトラバサミを隠す。ときどき刃がきらりと光る場所を避けよう。武器を振って先に閉じさせることもできる。かかってしまったら、移動や回避のキーを何度も押すと早く抜け出せる。'); }
}
function setTrap(b, x, z, dmg, wait) {
  const g = b.game, y = g.area.heightAt(x, z, b.y), G = new THREE.Group(), J = [0, 1].map((i) => { const q = new THREE.Group(), m = new THREE.Mesh(jawGeo(0), vmat()); q.add(m); q.rotation.y = i * Math.PI; G.add(q); return m; }), pl = new THREE.Mesh(plateGeo(), vmat()); pl.receiveShadow = true; G.add(pl); G.rotation.y = rand(0, TAU); G.visible = false; g.world.add(G);
  let t = -wait, shut = -1, glint = rand(1, 2.6); const x0 = b.x, y0 = b.y + 1.2, z0 = b.z, T = { x, z, y, gone: false };
  T.spring = (p) => { if (shut >= 0 || T.gone) return; shut = 0; for (const m of J) { m.geometry = jawGeo(1); m.castShadow = true; addOutline(m, 0.01, 0x3a3024); } g.audio.play('guard', { vol: 0.6, rate: 1.5 }); g.fx.hitSpark(P3(x, y + 0.3, z), '#e8e0c0'); g.fx.leaves(P3(x, y + 0.2, z), 8, 0.4); if (p) { const r = p.takeHit({ dmg, src: b, knock: 0, parryable: false, unblockable: true, ground: true, ail: { root: 2.6 } }); if (r === 'hit' && p === g.player && !p.dead) caught(b, p); } else if (p === undefined) g.popText({ x, y, z, height: 0.6 }, '罠を閉じさせた', 'dodge'); };
  const end = () => { T.gone = true; g.world.remove(G); };
  g.addHazard({ type: 'step', end, step(dt) {
    t += dt; if (t < 0) return true; G.visible = true; if (b.dead || b.remove) { end(); return false; } const u = Math.min(1, t / 0.55); G.position.set(x0 + (x - x0) * u, y0 + (y - y0) * u + Math.sin(u * Math.PI) * 1.5, z0 + (z - z0) * u); G.rotation.x = u < 1 ? u * 6.28 : 0; if (u < 1) return true; if (!T.set) { T.set = true; g.fx.dust(P3(x, y + 0.1, z), 3); g.audio.play('rustle', { vol: 0.3, rate: 1.5 }); }
    const open = shut < 0 ? clamp((t - 0.55) / 0.2, 0, 1) : 1 - Math.min(1, (shut += dt) / 0.06); for (const m of J) m.rotation.x = -(1 - open) * 1.35 - 0.02; pl.scale.set(1, 1, shut < 0 ? 1 : 0.6); G.position.y = y - (shut < 0 ? 0.035 * open : 0); // (jaws flat on the ground among the leaves; sprung they stand up)
    if (shut >= 0) { if (shut > 1.6) { end(); return false; } return true; } if (t > 34) { end(); return false; }
    glint -= dt; if (glint <= 0) { glint = rand(2.2, 3.8); g.fx.add.spawn({ x: x + rand(-0.3, 0.3), y: y + 0.16, z: z + rand(-0.3, 0.3), vx: 0, vy: 0.15, vz: 0, life: 0.45, size: 0.34, size1: 0.04, color: [0.95, 0.95, 0.75], frame: 5, drag: 1 }); }
    if (t > 0.9) for (const p of near(g, b)) if ((p.lift || 0) < 0.3 && Math.hypot(p.x - x, p.z - z) < TRAP_R && !(p.iframe > 0)) { if (p === g.player) T.spring(p); else { p.takeHit({ dmg: dmg * 0.5, src: b, knock: 0 }); T.spring(null); } break; }
    return true;
  } }); return T;
}
// somebody is in a trap: he turns to them at once and draws the bow as far as it will go
function caught(b, p) {
  const g = b.game; g.popText(p, 'トラバサミ！', 'break', 0.8); if (b.dead || b.staggerT > 0 || b.snipes > 0 || (b.cur && b.cur.special === 'shot' && b.state === 'windup')) return; b.snipes = 1; if (b.tele) { g.fx.removeTelegraph(b.tele); b.tele = null; } b.lift = 0; b.anim.stop(); b.cur = null; b.state = 'chase'; b.queue = ['snipe']; b.atkCd = 0; b.linked = false;
}

// ------------------------------------------------------------------ 根縛り, the crack behind the mace
function bindRoots(b, a, p) {
  const g = b.game, y = b.y, go = (x, z, r, delay) => { const [px, pz] = [x, z]; void y; thrust(b, { x: px, z: pz, r, delay, dmg: b.atk * a.dmg, ail: { root: 2.4 } }); }; g.audio.play('creak', { vol: 0.8, rate: 0.7 }); g.shake(0.25);
  go(p.x, p.z, 2.6, 1.05); const h = rand(0, TAU), n = 5; for (let i = 0; i < n; i++) go(p.x + Math.sin(h + i * TAU / n) * 5, p.z + Math.cos(h + i * TAU / n) * 5, 1.5, 1.25 + i * 0.05); // (between them there is a way out)
  if (b.phase > 1) later(g, 1.5, () => { if (!b.dead && !p.dead && !(b.staggerT > 0)) go(p.x + (p.vx || 0) * 0.4, p.z + (p.vz || 0) * 0.4, 1.9, 0.9); });
}
function crack(b, a, p) {
  const g = b.game, n = 9, rows = b.phase > 1 ? [-0.42, 0, 0.42] : [0]; g.shake(0.5); g.audio.play('slam', { vol: 0.9, rate: 0.7 }); g.fx.dust(P3(b.x + b.dirX() * (b.radius + 1.6), b.y + 0.3, b.z + b.dirZ() * (b.radius + 1.6)), 22); const f = b.angleTo(p);
  for (const q of rows) for (let i = 0; i < n; i++) { const d = b.radius + 1.4 + i * 2.1, x = b.x + Math.sin(f + q) * d, z = b.z + Math.cos(f + q) * d; if (b.arena && Math.hypot(x - b.arena.x, z - b.arena.z) > b.arena.r - 1) break; thrust(b, { x, z, r: 1.35, delay: 0.55 + i * 0.09, dmg: b.atk * a.dmg, quiet: i % 3 > 0 }); }
  later(g, 1.2, () => { if (!b.dead && !p.dead && !(b.staggerT > 0)) thrust(b, { x: p.x + (p.vx || 0) * 0.3, z: p.z + (p.vz || 0) * 0.3, r: 1.6, delay: 0.8, dmg: b.atk * a.dmg }); });
}

// ------------------------------------------------------------------ 花粉や胞子の噴出: a cloud that stays about the trunk for a while
function spores(b, a) {
  const g = b.game, R = a.reach + b.radius, sec = 6; let t = 0, k = 0; g.audio.play('roar', { vol: 0.3, rate: 1.6 }); g.audio.play('rustle', { vol: 0.8, rate: 0.7 });
  for (let i = 0; i < 46; i++) { const h = rand(0, TAU), s = rand(5, 11); g.fx.alpha.spawn({ x: b.x + Math.sin(h) * b.radius, y: b.y + rand(1.5, 4.5), z: b.z + Math.cos(h) * b.radius, vx: Math.sin(h) * s, vy: rand(-0.5, 1.5), vz: Math.cos(h) * s, life: 1.2, size: 0.7, size1: 1.6, color: [0.95, 0.84, 0.36], alpha: 0.5, frame: 6, drag: 2.6 }); }
  g.addHazard({ type: 'step', step(dt) {
    t += dt; k -= dt; if (b.dead || t > sec) return false; for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) { const h = rand(0, TAU), r = R * Math.sqrt(Math.random()); g.fx.alpha.spawn({ x: b.x + Math.sin(h) * r, y: b.y + rand(0.3, 2.4), z: b.z + Math.cos(h) * r, vx: rand(-0.4, 0.4), vy: rand(0.1, 0.5), vz: rand(-0.4, 0.4), life: 1.6, size: 0.55, size1: 1.1, color: [0.95, 0.86, 0.4], alpha: 0.42, frame: 6, drag: 1 }); }
    const p = g.player; if (!p.dead && Math.abs(p.y - b.y) < 3 && p.distTo(b) < R) { p.applySlow(0.62, 0.4, '胞子にまかれて動きが鈍る'); if (k <= 0) { k = 0.9; if (t > 0.6) p.takeHit({ dmg: b.atk * 0.16, src: b, knock: 0, parryable: false, unblockable: true }); } } return true;
  } });
}

// ------------------------------------------------------------------ 千年樹の抱擁: everybody is drawn to the middle; a foot on a stump holds against it
export const onStump = (b, p) => { const S = b.game.area.lab && b.game.area.lab.stumps; return !!S && S.some((s) => Math.hypot(p.x - s.x, p.z - s.z) < s.r + 0.1); };
function draw(b, a, dt) {
  const g = b.game, T = a.windup * b.windMul, u = clamp((b.wt - 0.45) / (T - 0.45), 0, 1); if (b.wt < 0.45) return; if (!a.on) { b.cur = a = { ...a, on: true }; g.audio.play('roar', { vol: 0.7, rate: 0.55 }); }
  for (const p of near(g, b)) { const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || 1, held = onStump(b, p), s = (held ? 0.5 : 3.4 + 2.6 * u) * (p === g.player ? 1 : 0.6); if (p.iframe > 0 || !p.moveBy) continue; if (d > b.radius + p.radius + 0.4) p.moveBy(dx / d * s * dt, dz / d * s * dt); }
  const R = b.arena ? b.arena.r - 2 : 18; for (let i = 0; i < 3; i++) if (Math.random() < dt * 60) { const h = rand(0, TAU), r = rand(7, R), s = rand(8, 13); g.fx.alpha.spawn({ x: b.x + Math.sin(h) * r, y: b.y + rand(0.2, 2.8), z: b.z + Math.cos(h) * r, vx: -Math.sin(h) * s, vy: rand(-0.2, 0.6), vz: -Math.cos(h) * s, life: r / s * 0.8, size: 0.24, size1: 0.12, color: Math.random() < 0.5 ? [0.55, 0.8, 0.32] : [0.92, 0.8, 0.36], frame: 3, drag: 0 }); }
  if (Math.random() < dt * 9) g.shake(0.06);
}

// ------------------------------------------------------------------ 葉散らし: it sheds its leaves, and their light mends it; fire puts an end to that
function shedLeaves(b, a) {
  const g = b.game; let k = 0; g.audio.play('rustle', { vol: 1, rate: 0.6 }); g.addHazard({ type: 'step', step(dt) {
    if (b.dead || b.cur !== a || b.state !== 'active') return false; const n = a.sap / a.active * dt; b.hp = Math.min(b.maxHp, b.hp + b.maxHp * n); b.mended = (b.mended || 0) + n; k -= dt;
    if (k <= 0) { k = 0.5; g.popText(b, '+' + Math.max(1, Math.round(b.maxHp * a.sap / a.active * 0.5)), 'heal', 0.2); g.audio.play('heal', { vol: 0.35, rate: 0.8 }); }
    for (let i = 0; i < 3; i++) if (Math.random() < dt * 70) { const h = rand(0, TAU), r = rand(1, 7); g.fx.alpha.spawn({ x: b.x + Math.sin(h) * r, y: b.y + rand(5, 9), z: b.z + Math.cos(h) * r, vx: rand(-1, 1), vy: rand(-2.6, -1.2), vz: rand(-1, 1), life: 2.4, size: 0.3, size1: 0.22, color: [[0.5, 0.75, 0.3], [0.68, 0.86, 0.4], [0.9, 0.78, 0.3]][i], frame: 3, drag: 0.3 }); }
    if (Math.random() < dt * 24) { const h = rand(0, TAU), r = rand(2, 6); g.fx.add.spawn({ x: b.x + Math.sin(h) * r, y: b.y + rand(0.3, 3), z: b.z + Math.cos(h) * r, vx: -Math.sin(h) * 2.4, vy: 1.6, vz: -Math.cos(h) * 2.4, life: 1.1, size: 0.3, size1: 0.05, color: [0.6, 1, 0.5], frame: 0, drag: 0.4 }); } return true;
  } });
}
export function setAlight(b) {
  const g = b.game, a = b.cur, on = b.burnT > 0; b.burnT = 9; if (!on) { g.audio.play('fire', { vol: 0.8 }); g.popText(b, '樹王の葉に火がついた！', 'break', 0.8); }
  if (a && a.special === 'leaves' && ['windup', 'active'].includes(b.state)) { b.leafT = LEAF; b.reel(2.4, '回復を止めた！'); g.ui.toast('炎が葉を焼き、樹王の回復を止めた！', 'good'); }
}
function burning(b, dt) { const g = b.game; b.burnT -= dt; b.leafT = Math.max(b.leafT || 0, 3); for (let i = 0; i < 2; i++) if (Math.random() < dt * 34) { const h = rand(0, TAU), r = rand(0.6, 3.2); g.fx.add.spawn({ x: b.x + Math.sin(h) * r, y: b.y + b.height * rand(0.55, 0.95), z: b.z + Math.cos(h) * r, vx: rand(-0.3, 0.3), vy: rand(1.6, 3.4), vz: rand(-0.3, 0.3), life: 0.7, size: 0.85, size1: 0.1, color: [1, rand(0.45, 0.7), 0.16], frame: 0, drag: 0.6 }); } }
// the bowls of fire in the hall: a swing that passes through one sets the blade alight for a while; hunters' traps snap at a swing
export function swingAt(g, p, range, arc) {
  const lab = g.area.lab, inArc = (x, z) => arc >= Math.PI || Math.abs(wrapAngle(Math.atan2(x - p.x, z - p.z) - p.face)) <= arc + 0.15;
  if (g.inTower && lab && lab.bowls) for (const b of lab.bowls) { const d = Math.hypot(b.x - p.x, b.z - p.z) - b.r; if (d > range || Math.abs(p.y - b.y) > 3 || (d > 0.4 && !inArc(b.x, b.z))) continue; const had = p.buffs.flame && p.buffs.flame.t > 0; p.buffs.flame = { fx: {}, t: 24, name: '炎の刃（火に弱い相手の葉を燃やす）' }; p.recompute(); if (!had) { g.audio.play('fire', { vol: 0.8 }); g.popText(p, '刃に炎が移った！', 'art'); g.fx.burst(P3(b.x, b.y + 1.6, b.z), { n: 16, color: '#ff9a3a', speed: 4, size: 0.4, life: 0.5 }); } break; }
  for (const e of g.enemies) if (e.traps && !e.dead) for (const t of e.traps) if (!t.gone && t.set && Math.abs(t.y - p.y) < 2 && Math.hypot(t.x - p.x, t.z - p.z) < range + 0.5 && inArc(t.x, t.z)) t.spring();
}
export function flameOn(g, p, dt) { const w = p.model && p.model.b.weapon; if (!w || !(p.buffs.flame && p.buffs.flame.t > 0) || p.anim.armed === false) return; for (let i = 0; i < 3; i++) if (Math.random() < dt * 46) { _v.set(0, rand(0.15, 1) * (p.anim.meta.weaponLen || 0.8), 0); w.localToWorld(_v); g.fx.add.spawn({ x: _v.x, y: _v.y, z: _v.z, vx: rand(-0.2, 0.2), vy: rand(0.6, 1.6), vz: rand(-0.2, 0.2), life: 0.35, size: 0.3, size1: 0.04, color: [1, rand(0.45, 0.72), 0.18], frame: 0, drag: 0.5 }); } }

// ------------------------------------------------------------------ the last fifth: roots all over the floor
function bedGeo() { // roots that lie low over the whole hall, the stumps left free
  const L = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, pts = []; for (let k = 0; k <= 9; k++) { const t = k / 9, r = 0.12 + t * 0.86, h = a + Math.sin(t * 5 + i * 1.7) * 0.22 + t * 0.35; pts.push([Math.sin(h) * r, 0.006 + 0.008 * Math.abs(Math.sin(t * 9 + i)), Math.cos(h) * r]); } L.push(tint(tube(pts, (t) => 0.021 * (1 - t * 0.6), 6, { n: 44 }), ['#6f5038', '#7d5b3e', '#5f4630'][i % 3])); for (let j = 0; j < 7; j++) { const p = pts[2 + j], s = cone(0.0075, 0.045, 5); s.rotateZ(0.5 * Math.sin(j * 3 + i)); s.translate(p[0], 0.036, p[2]); L.push(tint(s, '#c9a878')); } } return mergeGeometries(L);
}
function spikeGeo() { const L = []; for (let i = 0; i < 4; i++) { const a = i * 2.1, u = Math.cos(a) * 0.3 * (i ? 1 : 0), v = Math.sin(a) * 0.3 * (i ? 1 : 0), h = i ? 1.15 : 1.9; L.push(tint(tube([[u, -0.3, v], [u * 1.5, h * 0.4, v * 1.5], [u * 1.7, h * 0.8, v * 1.7], [u * 1.4, h, v * 1.4]], (t) => (i ? 0.12 : 0.19) * Math.pow(1 - t, 0.7) + 0.004, 6, { n: 9 }), ['#8a6546', '#6f5038', '#9a7552', '#7d5b3e'][i])); } return mergeGeometries(L); }
function rootFloor(b, dt) {
  const g = b.game, A = b.arena, S = g.area.lab.stumps || []; let F = b.floorR;
  if (!F) {
    F = b.floorR = { grow: 0, n: 0, wave: 0 }; const G = F.group = new THREE.Group(); G.position.set(A.x, A.y + 0.04, A.z); const m = new THREE.Mesh(cache.bed || (cache.bed = bedGeo()), vmat()); m.receiveShadow = true; F.bed = m; G.add(m); const pts = []; for (let i = 0; i < 150; i++) { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / 150) * (A.r - 1), x = A.x + Math.sin(a) * r, z = A.z + Math.cos(a) * r; if (r < b.radius + 0.6 || S.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 0.7)) continue; pts.push([x - A.x, z - A.z]); }
    const I = F.spikes = new THREE.InstancedMesh(cache.fspike || (cache.fspike = spikeGeo()), vmat(), pts.length), M = new THREE.Matrix4(); pts.forEach(([x, z], i) => { M.makeRotationY(i * 1.7).setPosition(x, 0, z); const s = 1 + 0.35 * Math.sin(i * 5.1); M.scale(P3(s, s, s)); I.setMatrixAt(i, M); }); I.frustumCulled = false; I.castShadow = true; I.position.y = -3; I.visible = false; G.add(I);
    F.safe = S.map((s) => { const r = new THREE.Mesh(new THREE.RingGeometry(s.r - 0.32, s.r + 0.02, 48), new THREE.MeshBasicMaterial({ color: 0x9dff8a, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); r.rotation.x = -Math.PI / 2; r.position.set(s.x - A.x, s.h + 0.02, s.z - A.z); G.add(r); return r; }); g.world.add(G); g.shake(0.6); g.audio.play('creak', { vol: 1, rate: 0.55 });
  }
  F.grow = Math.min(1, F.grow + dt / 2.2); F.bed.scale.set(A.r * F.grow, 12, A.r * F.grow); F.safe.forEach((r) => { r.material.opacity = F.warn ? 0.6 + 0.35 * Math.sin(g.time * 12) : 0.4; });
  const down = b.staggerT > 0, busy = b.cur && (b.cur.big || b.cur._enrage); if (!F.warn && !(F.up > 0)) { if (!down && !busy) b.waveT -= dt; if (b.waveT <= 0) { F.warn = 2.3; F.tele = g.fx.telegraph({ kind: 'circle', r: A.r - 0.6, x: A.x, y: A.y, z: A.z, dur: 2.3, color: 0xff3b3b }); g.audio.play('boss_windup', { vol: 0.8, rate: 0.7 }); g.ui.toast('床一面の根が突き上がる！ 切り株の上へ！', 'warn'); } }
  if (F.warn) { F.warn -= dt; if (Math.random() < dt * 26) { const h = rand(0, TAU), r = rand(3, A.r - 1); g.fx.dust(P3(A.x + Math.sin(h) * r, A.y + 0.1, A.z + Math.cos(h) * r), 1); } if (F.warn <= 0) { F.warn = 0; g.fx.removeTelegraph(F.tele); F.tele = null; F.up = 0.95; F.hit = new Set(); F.spikes.visible = true; g.shake(0.9); g.audio.play('slam', { vol: 1, rate: 0.65 }); F.wave++; b.waveT = WAVE; b.atkCd = Math.max(b.atkCd, 0.5); } }
  if (F.up > 0) { F.up -= dt; const u = 0.95 - F.up, h = u < 0.1 ? u / 0.1 : u < 0.62 ? 1 : Math.max(0, 1 - (u - 0.62) / 0.33); F.spikes.position.y = -2.4 * (1 - h); if (F.up <= 0) F.spikes.visible = false;
    if (u < 0.6) for (const p of near(g, b)) if (!F.hit.has(p) && !onStump(b, p) && Math.hypot(p.x - A.x, p.z - A.z) < A.r) { if (p === g.player && p.iframe > 0) continue; F.hit.add(p); p.takeHit({ dmg: b.atk * (p === g.player ? 1.35 : 0.3), src: b, knock: 0.4, heavy: true, parryable: false, unblockable: true, dir: [0, 0], ail: p === g.player ? { root: 0.8 } : undefined }); } }
}
// whatever it has brought into the hall goes with it
export function lordGone(b) { const F = b.floorR, g = b.game; if (F) { g.world.remove(F.group); if (F.tele) g.fx.removeTelegraph(F.tele); F.spikes.dispose(); b.floorR = null; } for (const t of b.traps || []) if (!t.gone) t.spring(null); }
void seedMesh; void FX;
