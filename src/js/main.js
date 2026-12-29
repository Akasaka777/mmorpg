// Ars Gladii — entry point: boot, title, character creation, game loop.
import * as THREE from 'three';
import { Renderer } from './render/renderer.js';
import { Input } from './core/input.js';
import { Audio } from './audio/audio.js';
import { UI } from './ui/ui.js';
import { Game, loadSave, hasSave } from './game/game.js';
import { newSave } from './game/stats.js';
import { TitleScene, showTitle, showCreation } from './ui/title.js';
import { getType, CAST_IDS, playerType, playerSpec } from './data/cast.js';
import { Model3D } from './model/builder.js';
import { makeAnimator3D } from './model/anim3d.js';
import { buildField } from './world/field.js';
import * as LAYOUT from './world/layout.js';
import { getFloor } from './data/floors.js';
import { styleOf } from './world/styles.js';
import { SKILL_BY_ID, UNIQUES, uniquesHeld, artUsable } from './data/skills.js';
import { QUESTS } from './data/quests.js';
import { THEMES } from './data/themes.js';
import { ITEMS, SLOT_LABEL, genEquipment, genNamed, NAMED, NAMED_KEYS, upgradeCost, addProf, profNext, profStage, PROF_EFFECT_LV, PROF_MAX, AFFIXES, MAX_EFFECTS, applyUpgrade, rollIV, ivMul, initGearV5, gradeOf, upOf, upIdsOf, gearMain, gearWeight, DUAL_TYPE, OFF_ATK, HOLY_TYPE, genHoly, syncHoly, holyStats } from './data/items.js';
import { ENEMIES } from './data/enemies.js';
import * as habit from './game/habit.js';
import { Projectile } from './game/enemy.js';
import { addExp, MAX_LEVEL, expToNext, migrateSave, computeStats, uniquesMet, forgetUnique, dualOff, SHEATH_POS, sheathPosOf, sheathKey } from './game/stats.js';
import { maxDurOf, armorKind, ivWeight, ivWeightOld, starterGear, WEAPON_TYPES } from './data/items.js';
import { namedKeys, MAT_BY_TIER, DROP_RATE, genBossDrop } from './data/items.js';
import { royalBounties } from './data/kingdom.js';
import { GUILD_FOUND_COST, GUILD_FOUND_RANK } from './data/party.js';

const params = new URLSearchParams(location.search);
const DEFAULT_SETTINGS = { bgm: 0.55, sfx: 0.8, sens: 1, invertY: false, shake: 'normal', quality: 'high', fullscreen: false };
function loadSettings() { try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('ars-gladii-settings') || '{}') }; } catch (e) { return { ...DEFAULT_SETTINGS }; } }
const bootBar = (p, msg) => { const b = document.getElementById('bootbar'); if (b) b.style.width = Math.round(p * 100) + '%'; const m = document.getElementById('bootmsg'); if (m && msg) m.textContent = msg; };
const frameWait = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

async function boot() {
  bootBar(0.1, 'フォントを読み込み中…');
  await Promise.all([document.fonts.load('500 20px AGRound'), document.fonts.load('800 20px AGRound'), document.fonts.load('900 20px AGTitle')]).catch(() => {});
  const R = new Renderer(document.getElementById('stage'));
  window.__R = R;
  if (params.has('gallery')) { gallery(R); hideBoot(); return; }
  if (params.has('field')) { fieldTest(R); hideBoot(); return; }
  const settings = loadSettings();
  R.setQuality(settings.quality);
  bootBar(0.25, 'サウンドを準備中…');
  const audio = new Audio(); await audio.init(); audio.setVolumes(settings.bgm, settings.sfx);
  const input = new Input(R.canvas); input.setBinds(settings.keys);
  const ui = new UI(audio);
  bootBar(0.45, 'キャラクターを描画中…'); await frameWait();
  for (const id of ['mira', 'garrd', 'elna', 'rio', 'guard', 'slime', 'rabbit', 'wolf']) { getType(id); }
  bootBar(0.7, '浮遊城の層を生成中…'); await frameWait();
  const title = new TitleScene(R); title.build(settings.quality);
  bootBar(1, '準備完了'); await frameWait();
  const app = { R, input, ui, audio, settings, title, game: null, mode: 'title', SKILL_BY_ID, QUESTS };
  window.__AG = app;
  // main loop
  let last = performance.now();
  // a failing frame is reported once and skipped: one bad frame must never freeze the game for good
  const seen = new Set();
  const guard = (fn) => { try { fn(); } catch (e) { const k = String(e && e.message); if (!seen.has(k)) { seen.add(k); console.error('frame error', e); } } };
  const loop = (now) => {
    requestAnimationFrame(loop);
    const now0 = performance.now(), dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (app.mode === 'title' && app.title) guard(() => app.title.update(dt));
    else if (app.game) { const n = (window.__dbg && window.__dbg.steps) || 1; for (let i = 0; i < n; i++) { guard(() => app.game.update(n > 1 ? 0.05 : dt)); if (i < n - 1) input.endFrame(); } }
    guard(() => ui.frame(dt, app.mode === 'game' ? app.game : null));
    guard(() => R.render());
    input.endFrame(); const w = performance.now() - now0; R.workMs = R.workMs === undefined ? w : R.workMs + (w - R.workMs) * 0.05; // (what the processor needs for a picture: developer mode's display)
  };
  requestAnimationFrame(loop);
  hideBoot();
  window.addEventListener('ag-title', () => toTitle(app));
  window.addEventListener('pagehide', () => { const g = app.game; if (app.mode === 'game' && g && g.running && g.entered) g.saveGame(); }); // v0.16: the window closed without logging out
  window.addEventListener('ag-locklost', () => { const g = app.game; if (app.mode === 'game' && g && !g.cutscene && !ui.modalOpen()) ui.menus.open('status'); });
  toTitle(app, true);
  window.__ready = true;
}
function hideBoot() { const b = document.getElementById('boot'); if (b) { b.classList.add('hide'); setTimeout(() => b.remove(), 600); } }

function toTitle(app, first) {
  const { ui, R, audio } = app;
  if (app.game) { app.game.stop(); app.game = null; }
  ui.showHud(false); ui.cinematic(false); ui.menus.el.classList.remove('on', 'ring'); ui.setGame(null);
  app.input.wantLock = false; app.input.exitLock();
  if (!app.title) { app.title = new TitleScene(R); app.title.build(app.settings.quality); }
  app.mode = 'title';
  audio.music('title');
  const start = (save, isNew) => {
    ui.screen.classList.remove('on'); ui.screen.innerHTML = '';
    ui.fade(1, async () => {
      const ready = app.title.take(); app.title = null;
      const game = new Game(R, app.input, ui, audio, app.settings); app.game = game; game.readyArea = ready; ui.setGame(game);
      app.mode = 'game'; app.input.wantLock = true;
      ui.showHud(true);
      const pr = game.start(save, isNew);
      ui.fade(0);
      await pr;
      if (isNew) ui.hint('クリックで視点をロック。マウスで見回し、WASDで移動。Escでメニュー。');
    });
  };
  showTitle(ui, {
    hasSave: hasSave(),
    onContinue: () => { const s = loadSave(); if (s) start(migrate(s), false); },
    onNew: () => {
      const go = () => showCreation(ui, (name, look) => start(newSave(name, look), true), () => toTitle(app));
      if (hasSave()) askConfirm(ui, 'セーブデータを上書きして、はじめから始めますか？', go); else go();
    },
    onSettings: () => titleSettings(app),
    onQuit: window.agNative ? () => window.agNative.quit() : null,
  });
  void first;
}
function askConfirm(ui, text, onYes) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(5,8,20,0.6)';
  box.innerHTML = `<div class="panel" style="padding:calc(var(--u)*24) calc(var(--u)*30);text-align:center;font-size:calc(var(--u)*17);font-weight:800;max-width:calc(var(--u)*560)"><p style="margin:0 0 calc(var(--u)*18)">${text}</p><button class="btn red" data-y>上書きして始める</button> <button class="btn sub" data-n>やめる</button></div>`;
  document.body.appendChild(box);
  box.querySelector('[data-y]').onclick = () => { ui.audio.play('ui_ok'); box.remove(); onYes(); };
  box.querySelector('[data-n]').onclick = () => { ui.audio.play('ui_close'); box.remove(); };
}
function migrate(s) { s.chests = s.chests || {}; s.beacons = s.beacons || {}; s.flags = s.flags || {}; s.kills = s.kills || {}; return s; }

// settings from the title: the title's own buttons step aside (hidden) and the settings window takes the screen
// until it is closed (button or Esc)
function titleSettings(app) {
  const { ui, input } = app; const st = app.settings, M = ui.menus;
  M.game = { settings: st, applySettings: (s) => input.setBinds(s.keys), R: app.R, audio: app.audio, input, save: null };
  ui.screen.classList.add('away');
  const esc = (e) => { if (e.code === 'Escape' && M.mode === 'title_set') { e.preventDefault(); M.closeTitleSettings(); } };
  window.addEventListener('keydown', esc);
  M.openTitleSettings(() => { window.removeEventListener('keydown', esc); ui.screen.classList.remove('away'); M.game = null; });
}

// -------------------------------------------------------------- developer views (used for visual QA)
function gallery(R) {
  const scene = R.scene;
  R.applyTheme(THEMES.meadow);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshToonMaterial({ color: 0x9fbf86 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  if (params.has('grid')) { const gh = new THREE.GridHelper(40, 80, 0x5d7a4c, 0x7f9c6b); gh.position.y = 0.003; scene.add(gh); } // (checking feet for sliding)
  const ids = (params.get('gallery') || CAST_IDS.join(',')).split(',').filter(Boolean);
  const list = []; const anim = params.get('anim') || 'idle';
  const cols = Math.min(ids.length, 8);
  ids.forEach((id, i) => {
    const sc = Number(params.get('scale') || 1);
    const wts = (params.get('wt') || '').split(','), wt = wts[i] || wts[0];
    const type = id === 'player' ? playerType({ hair: params.get('hair') || 'spiky', female: params.has('female'), eyes: params.get('eyes') ? '#' + params.get('eyes') : undefined }, wt ? { weapon: { wtype: wt, uid: 'gal_' + wt, grade: Number(params.get('rar') || 0) }, shield: params.has('shield') ? { grade: 1 } : undefined } : {}) : getType(id);
    const m = new Model3D(type, { scale: sc }); const an = makeAnimator3D(m);
    if (params.has('sheathed') && an.setArmed) an.setArmed(false);
    m.root.position.set((i % cols - (cols - 1) / 2) * 1.6 * sc, 0, -Math.floor(i / cols) * 2.4);
    m.root.rotation.y = Number(params.get('yaw') || 0.6);
    scene.add(m.root); list.push({ m, an, id });
  });
  window.__galList = list;
  window.__gal = list.map((o) => ({ id: o.id, tris: o.m.mesh.geometry.index.count / 3, hull: o.m.outline ? o.m.outline.geometry.index.count / 3 : 0 }));
  const cam = R.camera; const rows = Math.ceil(ids.length / cols); const zoom = Number(params.get('zoom') || 1);
  const ly = Number(params.get('ly') || 0.85); cam.position.set(0, (1.4 + rows * 0.5) / zoom + ly - 0.35, (6 + rows * 1.5 + cols * 0.4) / zoom); cam.lookAt(0, ly, -(rows - 1) * 1.2);
  if (params.has('top')) { cam.position.set(0, 4.2 / zoom + ly, 0.01); cam.lookAt(0, ly, 0); }
  R.followShadow(new THREE.Vector3(0, 0, 0));
  const speed = Number(params.get('speed') || 0);
  const step = (dt) => { for (const o of list) { if (anim === 'sheathe') { if (!o.an.acting && o.an.armed && !o.an.wb) o.an.sheathe(); } else if (anim === 'draw') { if (!o.an.acting && !o.an.armed) o.an.draw(); } else if (anim !== 'idle' && !o.an.acting) o.an.play(anim, { windup: 0.6, active: 0.2, recover: 0.6 }); o.an.update(dt, { speed, guard: params.has('guard') && !window.__galNoGuard, air: params.has('air') }); o.m.root.rotation.y = Number(params.get('yaw') || 0.6) + (o.an.yaw || 0); } };
  window.__step = (secs) => { const n = Math.round(secs * 60); for (let i = 0; i < n; i++) step(1 / 60); R.render(); };
  window.__step(Number(params.get('t') || 1)); window.__ready = true;
}
function fieldTest(R) {
  const f = getFloor(Number(params.get('field') || 1));
  const area = buildField(f, 'high'); R.applyTheme(THEMES[f.theme]); R.scene.add(area.group);
  window.__area = area; if (params.has('noshell')) for (const r of area.rooms || []) if (r.shell) r.shell.visible = false; // dev: see into the walk-in buildings from above
  const cam = R.camera; const view = params.get('view') || 'town'; const tc = area.townCenter;
  if (view === 'town') { cam.position.set(tc[0] + 18, 14, tc[1] + 30); cam.lookAt(tc[0], 2, tc[1]); }
  else if (view === 'spire') { const T = area.tower; cam.position.set(T[0] + 40, 20, T[1] + 90); cam.lookAt(T[0], 30, T[1]); }
  else if (view === 'city') { const k = area.lay.R / 400; cam.position.set(150 * k, 70, -40); cam.lookAt(0, 0, 90 * k); }
  else if (view === 'castle') { const z = area.lay.castle[1]; cam.position.set(50, 28, z - 97); cam.lookAt(0, 18, z); }
  else if (view === 'wall') { cam.position.set(35, 16, area.wallZ - 55); cam.lookAt(0, 5, area.wallZ); }
  else if (view === 'street') { const h = area.shops[0], x = Math.sin(h.ry), z = Math.cos(h.ry); cam.position.set(h.door[0] + x * 6 + z * 7, 2.2, h.door[1] + z * 6 - x * 7); cam.lookAt(h.door[0], 3, h.door[1]); }
  else if (view === 'top') { cam.position.set(0, 380, 60); cam.lookAt(0, 0, 0); }
  else if (view === 'field') { const p = area.path[2]; cam.position.set(p[0] + 20, area.heightAt(p[0], p[1]) + 9, p[1] + 25); cam.lookAt(p[0], area.heightAt(p[0], p[1]) + 1, p[1]); }
  else if (view === 'gate') { cam.position.set(tc[0], 8, tc[1] - 60); cam.lookAt(tc[0], 3, tc[1] - 20); }
  R.followShadow(new THREE.Vector3(cam.position.x, 0, cam.position.z - 20)); R.render(); window.__ready = true;
}
window.AG_VERSION = '0.17.1.0'; // vW.X.Y.Z (W: 0 until the official release, then 1)
// debug helpers exposed for automated testing
window.__dbg = {
  steps: 1,
  info() { const r = window.__R.renderer.info; return { calls: r.render.calls, tris: r.render.triangles, geos: r.memory.geometries, tex: r.memory.textures }; },
  give(lv = 10) { const g = window.__AG.game; const s = g.save; lv = Math.min(MAX_LEVEL, lv); while (s.level < lv) { s.exp = 0; s.level++; s.statPoints += 3; s.skillPoints += 1; } g.player.recompute(); g.player.hp = g.player.stats.maxHp; },
  gear(floor = 3, iv = 90, wtype) { const g = window.__AG.game; const it = genEquipment(floor, 'weapon', iv, undefined, wtype); g.save.gear.push(it); g.save.equipped.weapon = it.uid; g.player.recompute(); g.player.refreshLook(); return it; },
  gearSlot(slot, iv = 70, floor = 3) { const g = window.__AG.game; const it = genEquipment(floor, slot, iv); g.save.gear.push(it); g.save.equipped[slot] = it.uid; g.player.recompute(); g.player.refreshLook(); return it; },
  items() { const g = window.__AG.game; for (const k in ITEMS) g.save.inv[k] = (g.save.inv[k] || 0) + 5; },
  lvl: { MAX_LEVEL, expToNext, addExp, migrateSave, getFloor, newSave, computeStats, genEquipment, maxDurOf },
  styleOf: (n) => styleOf(getFloor(n)), // v2.11: the building style of floor n
  // v4.2: floor 50's named gear and monsters
  named(set = 'valgrim', key) { const g = window.__AG.game; const it = genNamed(set, key); g.save.gear.push(it); g.save.equipped[it.slot] = it.uid; g.player.recompute(); g.player.refreshLook(); return it; },
  f50: { genNamed, NAMED, NAMED_KEYS, namedKeys, ENEMIES, upgradeCost }, // (v0.11: floor 1's too)
  royalBounties, ITEMS, MAT_BY_TIER,
  v52: { armorKind, ivWeight, ivWeightOld, starterGear, WEAPON_TYPES, playerSpec, SLOT_LABEL, GUILD_FOUND_COST, GUILD_FOUND_RANK }, // v0.5.2: gear kinds / weight, attack input, guild
  v6: { uniquesMet, uniquesHeld, forgetUnique, dualOff, UNIQUES, artUsable, DUAL_TYPE, OFF_ATK }, // v0.6: unique skills (二刀流)
  v61: { HOLY_TYPE, genHoly, syncHoly, holyStats, SHEATH_POS, sheathPosOf, sheathKey }, // v0.6.1: 神聖剣, carry spots
  v12: { habit, DROP_RATE, genBossDrop, Projectile }, // v0.12: 慣れ, the drops
  v17: { ...LAYOUT, buildField }, // v0.17: where every floor's kingdom, shops, roads and towers stand
  v5: { addProf, profNext, profStage, PROF_EFFECT_LV, PROF_MAX, AFFIXES, MAX_EFFECTS, applyUpgrade, rollIV, ivMul, initGearV5, gradeOf, upOf, upIdsOf, gearMain, gearWeight }, // v5: individual values, proficiency, upgrade points
};

boot().catch((e) => { console.error(e); const m = document.getElementById('bootmsg'); if (m) m.textContent = '起動に失敗しました: ' + e.message; });
