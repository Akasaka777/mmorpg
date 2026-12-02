// Game orchestrator: areas, actors, spawning, interactions, quests, boss flow, results, story director, saving.
import * as THREE from 'three';
import { CameraRig } from './camera.js';
import { FX } from '../render/fx.js';
import { Player } from './player.js';
import { Enemy } from './enemy.js';
import { Boss } from './boss.js';
import { NPC } from './npc.js';
import { Actor } from './actor.js';
import { buildField } from '../world/field.js';
import { buildDungeon, flameTex } from '../world/dungeon.js';
import { getFloor, LAST_STORY_FLOOR, MAX_FLOOR } from '../data/floors.js';
import { THEMES } from '../data/themes.js';
import { ENEMIES, eliteOf } from '../data/enemies.js';
import { ITEMS, genEquipment, rollRarity, MAT_BY_TIER, tierOfFloor } from '../data/items.js';
import { QUESTS, genQuests } from '../data/quests.js';
import { SCENES, CREDITS } from './story.js';
import { addExp, computeStats } from './stats.js';
import { getType } from '../data/cast.js';
import { RNG, rand, pick, clamp, lerp, damp, wrapAngle } from '../core/util.js';
import { bus } from '../core/events.js';

const SAVE_KEY = 'ars-gladii-save-v1';
const FIRST_MAIN = { 2: 'm2_1', 3: 'm3_1' };
export function loadSave() { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
export function hasSave() { return !!loadSave(); }
export function deleteSave() { localStorage.removeItem(SAVE_KEY); }

export class Game {
  constructor(R, input, ui, audio, settings) {
    this.R = R; this.input = input; this.ui = ui; this.audio = audio; this.settings = settings;
    this.scene = R.scene; this.world = new THREE.Group(); this.world.name = 'actors'; this.scene.add(this.world);
    this.cam = new CameraRig(R.camera); this.fx = new FX(this.scene);
    this.enemies = []; this.npcs = []; this.projectiles = []; this.hazards = []; this.ghosts = []; this.chests = []; this.beacons = []; this.storyActors = {}; this.allies = [];
    this.hitstopT = 0; this.slowT = 0; this.slowScale = 1; this.time = 0;
    this.pending = null; this.lastPlayerHit = 0; this.stats = {};
    this.area = null; this.running = false; this.cutscene = false; this.sceneGen = null; this.waiter = null;
    this.spawnT = 0; this.autosaveT = 0; this.bossFight = null; this.stairs = null; this.interactTarget = null;
    this.applySettings(settings);
  }
  applySettings(s) { this.settings = s; this.cam.sens = s.sens; this.cam.invertY = s.invertY; this.cam.shakeScale = s.shake === 'off' ? 0 : s.shake === 'low' ? 0.5 : 1; }
  // ======================================================================= lifecycle
  async start(save, isNew) {
    this.save = save; this.running = true;
    this.player = new Player(this, save);
    this.ensureQuests();
    this.loadFloor(save.floor || 1, 'town');
    if (isNew) { await this.runScene('prologue'); await this.runScene('opening'); }
    else this.ui.toast(`おかえりなさい、${save.name}さん`);
    this.saveGame();
  }
  stop() { this.running = false; this.clearArea(); if (this.player) { this.player.dispose(); this.player = null; } this.audio.music(null); }
  saveGame() {
    if (!this.save) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); this.ui.saveIcon(); } catch (e) { console.warn('save failed', e); }
  }
  // ======================================================================= areas
  clearArea() {
    for (const a of [...this.enemies, ...this.npcs, ...this.allies]) a.dispose();
    for (const k in this.storyActors) this.storyActors[k].dispose();
    for (const p of this.projectiles) p.dispose();
    for (const c of this.chests) this.world.remove(c.mesh);
    for (const b of this.beacons) this.world.remove(b.mesh);
    this.enemies = []; this.npcs = []; this.projectiles = []; this.hazards = []; this.chests = []; this.beacons = []; this.storyActors = {}; this.allies = [];
    for (const g of this.ghosts) g.update(99); this.ghosts = [];
    if (this.stairs) { this.world.remove(this.stairs.mesh); this.stairs = null; }
    if (this.area) { this.scene.remove(this.area.group); disposeTree(this.area.group); }
    this.area = null; this.bossFight = null; this.fx.clearAll();
    this.ui.bossBar(null);
  }
  loadFloor(n, where = 'town') {
    this.clearArea();
    this.floorN = n; this.floorDef = getFloor(n); this.save.floor = n;
    this.ensureQuests();
    const f = this.floorDef, theme = THEMES[f.theme];
    const t0 = performance.now();
    this.area = buildField(f, this.settings.quality);
    this.scene.add(this.area.group);
    this.R.applyTheme(theme); this.theme = theme;
    this.fx.setAmbient(theme.particles);
    this.spawnTown(); this.initZones(); this.spawnChests(); this.spawnBeacons();
    const p = this.player;
    if (!this.world.children.includes(p.root)) this.world.add(p.root);
    const at = where === 'entrance' ? [this.area.entrance[0], this.area.entrance[1] + 6] : this.area.spawn;
    p.x = at[0]; p.z = at[1]; p.face = where === 'entrance' ? 0 : this.area.spawnFace; p.vx = p.vz = 0;
    this.cam.yaw = 0; this.cam.pitch = 0.36; this.cam.inited = false; this.cam.focus = null;
    this.ui.setMinimap(this.area.minimap);
    this.ui.floorBanner(f.name, where === 'town' ? f.town : f.title);
    this.audio.music(where === 'town' ? 'town' : 'field');
    this.lastArea = null; this.inTown = where === 'town';
    console.log(`floor ${n} built in ${Math.round(performance.now() - t0)}ms`);
    this.ui.chatLine(`【システム】${f.name}《${f.title}》に到着しました。`);
  }
  enterDungeon() {
    this.ui.fade(1, () => {
      this.clearArea(); this.allyReady = false;
      const f = this.floorDef;
      this.area = buildDungeon(f, this.settings.quality);
      this.scene.add(this.area.group);
      const D = this.area.D;
      this.R.applyTheme({ ...this.theme, skyTop: D.fog, skyHorizon: D.fog, skyBottom: D.fog, fog: D.fog, fogNear: 14, fogFar: 70, hemiSky: D.ambient, hemiGround: '#20202a', hemiInt: 1.5, sunLight: D.light, sunInt: 0.55 });
      this.fx.setAmbient(null);
      if (!this.world.children.includes(this.player.root)) this.world.add(this.player.root);
      const p = this.player; p.x = this.area.spawn[0]; p.z = this.area.spawn[1]; p.face = Math.PI; this.cam.yaw = 0; this.cam.inited = false;
      // dungeon enemies
      const lv = f.dungeon.lv;
      for (const s of this.area.spawns) { const id = pick(f.dungeon.enemies); this.spawnEnemy(ENEMIES[id], rand(lv[0], lv[1]) | 0, s.x, s.z, { id }); }
      // boss (dormant until the player steps into the arena)
      const cleared = this.save.cleared.includes(this.floorN);
      const fb = { ...f.boss }; if (cleared) { fb.name += '（残響）'; fb.echo = true; }
      const b = this.area.boss;
      this.boss = new Boss(this, fb, { x: b.x, z: b.z - 6, arena: b });
      this.boss.face = 0; this.enemies.push(this.boss);
      this.spawnChests();
      this.ui.setMinimap(this.area.minimap);
      this.ui.floorBanner('塔の迷宮', f.name);
      this.audio.music('dungeon'); this.inTown = false;
      this.ui.fade(0);
    });
  }
  exitDungeon() { this.ui.fade(1, () => { this.loadFloor(this.floorN, 'entrance'); this.ui.fade(0); }); }
  goTown(n = this.floorN) { this.ui.fade(1, () => { this.loadFloor(n, 'town'); this.player.hp = this.player.stats.maxHp; this.saveGame(); this.ui.fade(0); }); }
  // ======================================================================= spawning
  spawnTown() {
    const A = this.area, S = A.npcSpots;
    const mk = (o) => { const n = new NPC(this, o); this.npcs.push(n); return n; };
    mk({ id: 'mira', cast: 'mira', name: 'ミラ', role: 'guild', pos: S.mira.pos, face: S.mira.face });
    mk({ id: 'garrd', cast: 'garrd', name: 'ガルド', role: 'smith', pos: S.garrd.pos, face: [S.garrd.pos[0] + (this.floorDef.mirror ? 1 : -1) * -3, S.garrd.pos[1] + 2], work: 'hammer' });
    mk({ id: 'elna', cast: 'elna', name: 'エルナ', role: 'shop', pos: S.elna.pos, face: S.elna.face });
    mk({ id: 'inn', cast: 'folk', seed: 777, name: '宿屋のマーサ', role: 'inn', pos: S.inn.pos, face: S.inn.face });
    mk({ id: 'guardL', cast: 'guard', name: '門番', role: 'guard', pos: S.guardL.pos, face: S.guardL.face });
    mk({ id: 'guardR', cast: 'guard', name: '門番', role: 'guard', pos: S.guardR.pos, face: S.guardR.face });
    const nFolk = this.settings.quality === 'low' ? 6 : 11;
    for (let i = 0; i < nFolk; i++) mk({ id: 'folk' + i, cast: 'folk', seed: this.floorN * 100 + i * 17 + 3, role: 'folk', pos: pick(A.wander), wander: A.wander });
  }
  initZones() {
    const f = this.floorDef; this.zones = [];
    f.zones.forEach((z, i) => {
      const geo = this.area.zones[i]; if (!geo) return;
      const lv0 = Math.round(lerp(f.lv[0], f.lv[1], Math.min(1, i / 3.2)));
      const zone = { def: z, c: geo.c, r: geo.r, lv: [lv0, Math.min(f.lv[1], lv0 + 1)], target: i === 4 ? 4 : (i === 0 ? 6 : 7), alive: [], t: 0, elite: z.elite, eliteT: 0, eliteAlive: null };
      this.zones.push(zone);
      for (let k = 0; k < zone.target; k++) this.spawnInZone(zone);
      if (zone.elite) this.spawnElite(zone);
    });
  }
  spawnInZone(zone) {
    const id = pick(zone.def.enemies); const kind = ENEMIES[id]; if (!kind) return;
    for (let tries = 0; tries < 8; tries++) {
      const a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * zone.r;
      const x = zone.c[0] + Math.cos(a) * r, z = zone.c[1] + Math.sin(a) * r;
      if (this.player && Math.hypot(x - this.player.x, z - this.player.z) < 16 && this.zones.length && zone.alive.length) continue;
      const [rx, rz] = this.area.col.resolve(x, z, 0.8);
      const e = this.spawnEnemy(kind, rand(zone.lv[0], zone.lv[1] + 0.99) | 0, rx, rz, { id, zone });
      zone.alive.push(e); return e;
    }
  }
  spawnElite(zone) {
    const el = zone.elite; const base = ENEMIES[el.type];
    const kind = base && base.elite ? base : eliteOf(el.type in ENEMIES ? el.type : 'boar');
    const [rx, rz] = this.area.col.resolve(zone.c[0], zone.c[1], 1.5);
    const lv = this.floorDef.lv[1] + 1;
    const e = this.spawnEnemy({ ...kind, cast: el.type === 'knight_boss' ? 'knight_boss' : kind.cast, scale: el.scale || 1.5, name: el.name, attacks: el.type === 'knight_boss' ? KNIGHT_ELITE : kind.attacks, radius: el.type === 'knight_boss' ? 0.65 : kind.radius, speed: el.type === 'knight_boss' ? 3.8 : kind.speed, hp: el.type === 'knight_boss' ? 160 : kind.hp, atk: el.type === 'knight_boss' ? 15 : kind.atk, def: el.type === 'knight_boss' ? 8 : kind.def, poise: 7, exp: el.type === 'knight_boss' ? 5 : kind.exp, cr: 5, elite: true, drops: kind.drops || [['gem', 0.6]] }, lv, rx, rz, { id: el.type, zone, elite: true, name: el.name });
    e.isElite = true; zone.eliteAlive = e;
    if (el.type === 'knight_boss') { e.maxHp = e.hp = Math.round(e.maxHp * 4.2); }
  }
  spawnEnemy(kind, lv, x, z, o = {}) {
    const hue = this.floorDef && this.floorDef.generated ? this.floorDef.variantHue : 0;
    const e = new Enemy(this, kind, Math.max(1, lv), { x, z, zone: o.zone, elite: o.elite, name: o.name, hue: hue && !o.elite ? hue : 0, hueKey: 'f' + this.floorN });
    e.kindId = o.id || kind.cast; e.minion = !!o.minion;
    this.enemies.push(e); return e;
  }
  updateSpawner(dt) {
    if (!this.zones || this.area.kind !== 'field') return;
    for (const z of this.zones) {
      z.alive = z.alive.filter((e) => !e.dead);
      z.t += dt;
      const far = Math.hypot(this.player.x - z.c[0], this.player.z - z.c[1]) > z.r + 18;
      if (z.alive.length < z.target && z.t > (far ? 6 : 14)) { z.t = 0; this.spawnInZone(z); }
      if (z.elite && (!z.eliteAlive || z.eliteAlive.dead)) { z.eliteT += dt; if (z.eliteT > 150 && far) { z.eliteT = 0; this.spawnElite(z); } }
    }
  }
  spawnChests() {
    const spots = this.area.chestSpots || [];
    spots.forEach((s, i) => {
      const key = `${this.floorN}:${this.area.kind}:${i}`;
      if (this.save.chests[key]) return;
      const g = new THREE.Group();
      const wood = new THREE.MeshToonMaterial({ color: 0xa0683a }), gold = new THREE.MeshToonMaterial({ color: 0xe0b040 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.75), wood); base.position.y = 0.3; g.add(base);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.8), gold); lid.position.y = 0.72; g.add(lid);
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.05), gold); lock.position.set(0, 0.5, 0.4); g.add(lock);
      for (const m of [base, lid]) { const o = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: 0x2a1f2b, side: THREE.BackSide })); o.scale.setScalar(1.06); m.add(o); }
      const y = this.area.heightAt(s[0], s[1]); g.position.set(s[0], y, s[1]); g.rotation.y = rand(0, 6);
      this.world.add(g);
      this.chests.push({ key, pos: s, mesh: g, lid, opened: false });
    });
  }
  spawnBeacons() {
    if (!(this.floorN === 3)) return;
    const zones = this.area.zones;
    [0, 1, 2].forEach((i) => {
      const zc = zones[i].c; const [x, z] = this.area.col.resolve(zc[0] + 4, zc[1] + 4, 1.5); const key = '3:' + i;
      const g = new THREE.Group(); const stone = new THREE.MeshToonMaterial({ color: 0x8a8a9a });
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 1.2, 8), stone); b.position.y = 0.6; g.add(b);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.6, 0.4, 10), new THREE.MeshToonMaterial({ color: 0x5a4a4a })); bowl.position.y = 1.4; g.add(bowl);
      const fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex(), color: 0xffa040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); fire.position.y = 2.1; fire.scale.setScalar(1.8); fire.visible = !!this.save.beacons[key]; g.add(fire);
      g.position.set(x, this.area.heightAt(x, z), z); this.world.add(g);
      this.area.col.addCircle(x, z, 0.9);
      this.beacons.push({ key, pos: [x, z], mesh: g, fire, lit: !!this.save.beacons[key] });
    });
  }
  addProjectile(p) { this.projectiles.push(p); }
  addHazard(h) { h.t = 0; h.hit = false; if (h.type === 'burst') h.state = 'wait'; this.hazards.push(h); }
  addGhost(g) { this.ghosts.push(g); }
  // ======================================================================= combat hooks
  hitstop(t) { this.hitstopT = Math.max(this.hitstopT, t); }
  slowmo(t, s) { this.slowT = t; this.slowScale = s; }
  shake(a) { this.cam.shake(a); }
  popText(actor, text, kind) { this.ui.overlay.pop(actor.x, actor.y + (actor.height || 1.6) * 0.9 + 0.3, actor.z, text, kind); }
  nearestEnemy(from, maxD) { let best = null, bd = maxD; for (const e of this.enemies) { if (e.dead || e.state === 'dormant') continue; const d = from.distTo(e) - e.radius; if (d < bd) { bd = d; best = e; } } return best; }
  attackBusy(e) { if (e.isBoss) return false; let n = 0; for (const o of this.enemies) if (o !== e && !o.dead && (o.state === 'windup' || o.state === 'active')) n++; return n >= (this.floorN >= 3 ? 3 : 2); }
  onAggro(e) { if (e.elite || e.isElite) this.ui.toast(`強敵《${e.name}》が現れた！`, 'warn'); }
  onPlayerHit(e) { this.lastPlayerHit = this.time; }
  onEnemyKilled(e) {
    const s = this.save;
    const lvGap = this.player.stats.level - e.lv; const expMul = lvGap > 6 ? 0.25 : lvGap > 3 ? 0.6 : 1;
    const exp = Math.max(1, Math.round(e.exp * expMul)), cr = e.cr;
    s.cr += cr; s.kills[e.kindId] = (s.kills[e.kindId] || 0) + 1;
    const lvBefore = s.level; const up = addExp(s, exp);
    const drops = {};
    if (!e.isBoss) {
      for (const [id, rate] of e.kind.drops || []) if (Math.random() < rate * (e.elite ? 1 : 1)) drops[id] = (drops[id] || 0) + 1;
      if (this.floorDef.generated && Math.random() < 0.35) { const mats = MAT_BY_TIER[tierOfFloor(this.floorN)]; const m = pick(mats); drops[m] = (drops[m] || 0) + 1; }
    }
    for (const id in drops) s.inv[id] = (s.inv[id] || 0) + drops[id];
    // pending battle result (shown after 1.5 s without hitting another enemy)
    if (!this.pending) this.pending = { exp: 0, cr: 0, items: {}, kills: 0, gear: [] };
    this.pending.exp += exp; this.pending.cr += cr; this.pending.kills++;
    for (const id in drops) this.pending.items[id] = (this.pending.items[id] || 0) + drops[id];
    this.lastPlayerHit = this.time;
    this.fx.expOrbs(new THREE.Vector3(e.x, e.y, e.z), new THREE.Vector3(this.player.x, this.player.y, this.player.z), e.isBoss ? 30 : e.elite ? 14 : 6);
    this.audio.play('kill', { vol: 0.6, rate: rand(0.95, 1.05) });
    if (up > 0) this.onLevelUp(lvBefore, s.level);
    this.questKill(e);
    if (e.isBoss) this.onBossDefeated(e);
    if (e.isElite) this.ui.toast(`強敵《${e.name}》を撃破！`, 'good');
    bus.emit('kill', e);
  }
  onLevelUp(from, to) {
    const p = this.player; p.recompute(); p.hp = p.stats.maxHp;
    this.fx.levelUp(new THREE.Vector3(p.x, p.y, p.z)); this.audio.play('levelup');
    this.ui.levelUp(to, (to - from) * 3, to - from);
  }
  // ======================================================================= quests
  ensureQuests() {
    const s = this.save; if (!s) return;
    if (!s.quests.m1_1 && !s.flags.introDone) { /* started by opening scene */ }
    if (this.floorN > LAST_STORY_FLOOR || (s.floor > LAST_STORY_FLOOR)) {
      const n = this.floorN || s.floor; const gq = genQuests(n, getFloor(n));
      for (const id in gq) { QUESTS[id] = gq[id]; if (!s.quests[id] && (gq[id].main ? s.cleared.includes(n - 1) || n === 4 : true)) { if (gq[id].main && !s.cleared.includes(n)) s.quests[id] = { state: 'active', n: 0 }; } }
    }
  }
  questDef(id) { if (!QUESTS[id] && /^g(\d+)_/.test(id)) { const n = Number(id.match(/^g(\d+)_/)[1]); Object.assign(QUESTS, genQuests(n, getFloor(n))); } return QUESTS[id]; }
  startQuest(id) { const q = this.questDef(id); if (!q || this.save.quests[id]) return; this.save.quests[id] = { state: 'active', n: 0 }; this.ui.toast(`クエスト受注：${q.title}`, 'quest'); this.audio.play('quest'); if (q.hint) setTimeout(() => this.ui.hint(q.hint), 1200); this.ui.refreshQuest(); this.questCheckCollect(); }
  activeQuests() { return Object.entries(this.save.quests).filter(([, v]) => v.state === 'active' || v.state === 'ready').map(([id, v]) => ({ id, ...v, def: this.questDef(id) })).filter((q) => q.def); }
  questKill(e) {
    for (const q of this.activeQuests()) {
      if (q.state !== 'active') continue; const o = q.def.obj;
      if (o.type === 'kill' && o.targets.includes(e.kindId) && (q.def.floor === this.floorN || this.floorN > 3)) { this.save.quests[q.id].n = Math.min(o.n, (this.save.quests[q.id].n || 0) + 1); if (this.save.quests[q.id].n >= o.n) this.questReady(q.id); }
      if (o.type === 'elite' && e.isElite && q.def.floor === this.floorN) { this.save.quests[q.id].n = 1; this.questReady(q.id); if (q.id === 'm2_2') this.runScene('volkDown'); }
    }
    this.questCheckCollect(); this.ui.refreshQuest();
  }
  questCheckCollect() { for (const q of this.activeQuests()) { const o = q.def.obj; if (o.type === 'collect') { const have = this.save.inv[o.item] || 0; this.save.quests[q.id].n = Math.min(o.n, have); if (have >= o.n && q.state === 'active') this.questReady(q.id); else if (have < o.n && q.state === 'ready') this.save.quests[q.id].state = 'active'; } } }
  questReady(id) { const st = this.save.quests[id]; if (st.state === 'ready') return; st.state = 'ready'; const q = this.questDef(id); this.ui.toast(`目標達成：${q.title}　ギルドに報告しよう`, 'good'); this.audio.play('quest'); }
  completeQuest(id) {
    const q = this.questDef(id), st = this.save.quests[id]; if (!q || !st) return;
    if (q.obj.type === 'collect') { this.save.inv[q.obj.item] -= q.obj.n; if (this.save.inv[q.obj.item] <= 0) delete this.save.inv[q.obj.item]; }
    st.state = 'done';
    const r = q.reward; const s = this.save; const lvBefore = s.level;
    s.cr += r.cr || 0; const up = addExp(s, r.exp || 0);
    for (const k in r.items || {}) s.inv[k] = (s.inv[k] || 0) + r.items[k];
    this.ui.questComplete(q, r); this.audio.play('fanfare');
    if (up) this.onLevelUp(lvBefore, s.level);
    if (q.next) this.startQuest(q.next);
    this.ui.refreshQuest(); this.saveGame();
    const after = { m1_1: 'afterM1_1', m1_2: 'afterM1_2' }[id]; if (after) setTimeout(() => this.runScene(after), 400);
  }
  // ======================================================================= boss flow
  startBossFight() {
    const b = this.boss; if (!b || b.dead || this.bossFight) return;
    this.bossFight = { boss: b, t: 0 };
    const A = this.area; A.doorMesh.material.opacity = 0.55;
    this.doorCollider = A.col.addBox(A.boss.x, A.doorZ + 2.0, 4.2, 0.6, 0, { h: 8, y0: 0, camera: true });
    const p = this.player; if (p.z > A.doorZ - 2.5) p.z = A.doorZ - 2.5;
    this.runScene(null, function* (d) {
      d.focus(new THREE.Vector3(b.x, 0, b.z), { dist: 14, pitch: 0.25, height: 2.5, yaw: d.game.cam.yaw });
      d.music(null); d.sfx('boss_intro');
      yield d.wait(0.6);
      d.game.ui.bossIntro(b.fb.name, b.fb.title, d.game.floorDef.name);
      b.anim.play(b.ai === 'beast' ? 'q_howl' : b.ai === 'slime' ? 'b_slam' : 'e_roar', { windup: 0.4, active: 1.2, recover: 0.4 }); d.sfx('roar'); d.game.shake(0.4);
      yield d.wait(2.4);
      d.release(); b.wake(); d.music('boss'); d.game.ui.bossBar(b);
      for (const a of d.game.allies) a.fighting = true;
    });
  }
  onBossPhase(b) { this.ui.toast(`${b.name}が怒り狂っている！`, 'warn'); this.audio.music('boss2'); }
  onBossDefeated(b) {
    const s = this.save, n = this.floorN, first = !s.cleared.includes(n);
    this.slowmo(1.4, 0.3); this.audio.music(null); this.audio.play('victory');
    this.ui.bossBar(null);
    for (const e of this.enemies) if (e !== b && !e.dead && e.minion) e.die();
    // equipment drops (bosses only)
    const rng = new RNG(Math.floor(Math.random() * 1e9));
    const gear = [];
    const slots = ['weapon', 'armor', 'acc'];
    const count = first ? 2 : (Math.random() < 0.35 ? 2 : 1);
    for (let i = 0; i < count; i++) { let r = rollRarity(n, rng, b.fb.echo ? 0 : 1); if (first && i === 0) r = Math.max(r, n >= 3 ? 3 : 2); const it = genEquipment(n, i === 0 && first ? 'weapon' : pick(slots), r, rng); gear.push(it); s.gear.push(it); }
    s.inv.gem = (s.inv.gem || 0) + (first ? 2 : 1);
    if (first && n <= LAST_STORY_FLOOR) s.inv.memory = (s.inv.memory || 0) + 1;
    const mats = MAT_BY_TIER[tierOfFloor(n)]; const m = pick(mats); s.inv[m] = (s.inv[m] || 0) + 3;
    if (!this.pending) this.pending = { exp: 0, cr: 0, items: {}, kills: 0, gear: [] };
    this.pending.gear = gear; this.pending.items.gem = (this.pending.items.gem || 0) + (first ? 2 : 1); this.pending.items[m] = (this.pending.items[m] || 0) + 3; this.pending.boss = true;
    if (first) { s.cleared.push(n); s.unlocked = Math.max(s.unlocked, Math.min(MAX_FLOOR, n + 1)); s.skillPoints += 2; this.ui.toast('ボス初討伐ボーナス：スキルポイント +2', 'good'); }
    const bossQ = { 1: 'm1_3', 2: 'm2_3', 3: 'm3_3' }[n] || ('g' + n + '_boss');
    for (const id of Object.keys(QUESTS)) { const q = QUESTS[id]; if (q.main && q.floor === n && id !== bossQ && (!this.save.quests[id] || this.save.quests[id].state !== 'done')) { this.save.quests[id] = { state: 'done', n: q.obj.n || 1 }; } }
    if (!this.save.quests[bossQ] || this.save.quests[bossQ].state !== 'done') { this.save.quests[bossQ] = { state: 'active', n: 0 }; this.questDef(bossQ); this.save.quests[bossQ].n = 1; this.completeQuest(bossQ); }
    // open the door and spawn stairs
    const A = this.area; A.doorMesh.material.opacity = 0; if (this.doorCollider) { const c = this.doorCollider; c.hx = 0; c.hz = 0; c.h = 0; }
    this.spawnStairs(A.boss.x, A.boss.z - 8);
    this.saveGame();
    const win = { 1: 'bossWin1', 2: 'bossWin2', 3: 'bossWin3' }[n];
    setTimeout(async () => {
      for (const a of this.allies) { a.fighting = false; a.anim.play('victory'); }
      this.player.anim.play('victory');
      const pp = this.player; this.cam.focus = { pos: new THREE.Vector3(pp.x, pp.y, pp.z), dist: 11.5, pitch: 0.42, height: 1.4 };
      if (first && win) await this.runScene(win);
      this.cam.focus = null;
      if (first && n === MAX_FLOOR) await this.runScene('finalWin');
      if (first && n === LAST_STORY_FLOOR) await this.ending(false);
      else if (first && n === MAX_FLOOR) await this.ending(true);
      this.audio.music('dungeon');
    }, 2600);
  }
  spawnStairs(x, z) {
    const g = new THREE.Group();
    const portal = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), new THREE.MeshBasicMaterial({ map: this.R && this.ui.portalTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe9a0, side: THREE.DoubleSide }));
    portal.rotation.x = -Math.PI / 2; portal.position.y = 0.1; g.add(portal);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 14, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.position.y = 7; g.add(beam);
    g.position.set(x, 0, z); this.world.add(g);
    this.stairs = { pos: [x, z], mesh: g, portal };
  }
  async ending(trueEnd) {
    this.audio.music('ending');
    await this.ui.credits(CREDITS.map(([a, b]) => [a, b.replace('{name}', this.save.name)]), trueEnd);
    this.save.flags[trueEnd ? 'trueEnd' : 'chapter1'] = true; this.saveGame();
    this.audio.music('dungeon');
    this.ui.toast(trueEnd ? '塔は攻略された。それでも剣の道は続く――' : '第4層以降が解放されました！ 塔の攻略は続く――', 'good');
  }
  // ======================================================================= death
  onPlayerDeath() {
    this.slowmo(1.2, 0.35);
    setTimeout(async () => {
      await this.ui.deathScreen();
      const lost = Math.floor(this.save.cr * 0.1); this.save.cr -= lost;
      this.player.revive();
      this.loadFloor(this.floorN, 'town');
      this.ui.toast(`鐘のもとで目覚めた…（${lost} クラウンを失った）`, 'warn');
      this.saveGame();
    }, 2200);
  }
  // ======================================================================= interaction
  findInteract() {
    const p = this.player; if (!p || p.dead || this.cutscene) return null;
    let best = null, bd = 1e9;
    const cand = (obj, pos, r, label, prompt) => { const d = Math.hypot(pos[0] - p.x, pos[1] - p.z); if (d < r && d < bd) { bd = d; best = { obj, label, prompt }; } };
    for (const n of this.npcs) if (n.interactable) cand(n, [n.x, n.z], n.talkR, n.name, '話す');
    for (const it of this.area.interact || []) cand(it, it.pos, it.r, it.label, it.type === 'dungeon' ? '入る' : it.type === 'exit' ? '出る' : it.type === 'crystal' ? '触れる' : '調べる');
    for (const c of this.chests) if (!c.opened) cand(c, c.pos, 2.2, '宝箱', '開ける');
    for (const b of this.beacons) if (!b.lit) cand(b, b.pos, 2.8, '古い篝火', '火を灯す');
    if (this.stairs) cand({ type: 'stairs' }, this.stairs.pos, 3, this.floorN < MAX_FLOOR ? `第${this.floorN + 1}層への階段` : '頂の扉', '進む');
    return best;
  }
  interact(t) {
    const o = t.obj, s = this.save;
    this.audio.play('ui_ok', { vol: 0.5 });
    if (o instanceof NPC) {
      o.say(null, 0);
      switch (o.role) {
        case 'guild': return this.talkMira();
        case 'smith': if (!s.flags.garrdIntro) { s.flags.garrdIntro = true; return this.runScene('garrdIntro').then(() => this.ui.openSmith()); } return this.ui.openSmith();
        case 'shop': if (!s.flags.elnaIntro) { s.flags.elnaIntro = true; return this.runScene('elnaIntro').then(() => this.ui.openShop()); } return this.ui.openShop();
        case 'inn': return this.ui.openInn();
        case 'guard': return o.say(pick(['ここは安全だ。ゆっくり休むといい。', '外の魔物は奥へ行くほど強くなる。気をつけろ。', '塔の入口は北側だ。', '夜でも街の灯りは消えないぞ。']), 3.5);
        default: return o.say(pick(['こんにちは！', 'がんばろうね！', 'あなたも攻略組？', 'パリィのコツ、教えてほしいな', '塔の上、早く見てみたい！']), 3);
      }
    }
    switch (o.type) {
      case 'gate': return this.ui.openGate();
      case 'board': return this.ui.openGuild('board');
      case 'dungeon': return this.enterDungeon();
      case 'exit': return this.exitDungeon();
      case 'crystal': { const p = this.player; p.hp = p.stats.maxHp; this.fx.heal(new THREE.Vector3(p.x, p.y, p.z)); this.audio.play('heal'); this.saveGame(); this.ui.toast('安息の結晶に触れた。HPが全回復し、記録された。', 'good'); return; }
      case 'stairs': return this.nextFloor();
    }
    if (o.lid) return this.openChest(o);
    if (o.fire) return this.lightBeacon(o);
  }
  talkMira() {
    const ready = this.activeQuests().filter((q) => q.state === 'ready' && (q.def.main || q.def.giver !== 'board'));
    this.ui.openGuild('guild');
    void ready;
  }
  openChest(c) {
    c.opened = true; this.save.chests[c.key] = true;
    c.lid.rotation.x = -1.1; c.lid.position.z = -0.3; c.lid.position.y = 0.9;
    const s = this.save; const tier = tierOfFloor(this.floorN); const got = {};
    const add = (id, n) => { got[id] = (got[id] || 0) + n; s.inv[id] = (s.inv[id] || 0) + n; };
    add(pick(['potion_s', 'potion_s', 'potion_m']), 1 + (Math.random() < 0.5 ? 1 : 0)); add(pick(MAT_BY_TIER[tier]), 2); if (Math.random() < 0.3) add('gem', 1); if (Math.random() < 0.3) add(pick(['tonic_atk', 'tonic_spd', 'feather']), 1);
    const cr = Math.round((50 + this.floorN * 40) * rand(0.8, 1.3)); s.cr += cr;
    this.fx.burst(new THREE.Vector3(c.pos[0], c.mesh.position.y + 1, c.pos[1]), { n: 24, color: '#ffe08a', speed: 5, frame: 5, size: 0.25, gravity: 2 });
    this.audio.play('chest');
    this.ui.toast('宝箱：' + Object.entries(got).map(([id, n]) => `${ITEMS[id].name}×${n}`).join('、') + `、${cr} クラウン`, 'good');
    this.questCheckCollect(); this.saveGame();
  }
  lightBeacon(b) {
    b.lit = true; b.fire.visible = true; this.save.beacons[b.key] = true;
    this.fx.burst(new THREE.Vector3(b.pos[0], b.mesh.position.y + 2, b.pos[1]), { n: 30, color: '#ffb040', speed: 5, frame: 0, size: 0.3, gravity: -2 });
    this.audio.play('fire');
    const n = Object.keys(this.save.beacons).filter((k) => k.startsWith('3:')).length;
    const q = this.save.quests.m3_2;
    this.ui.toast(`篝火に火が灯った（${n}/3）`, 'good');
    if (q && q.state === 'active') { q.n = n; if (n >= 3) { this.questReady('m3_2'); this.runScene('beaconsDone'); } }
    this.ui.refreshQuest(); this.saveGame();
  }
  nextFloor() {
    const n = this.floorN;
    if (n >= MAX_FLOOR) { this.ui.toast('ここが塔の頂だ。'); return; }
    this.save.unlocked = Math.max(this.save.unlocked, n + 1);
    this.ui.fade(1, async () => {
      this.loadFloor(n + 1, 'town'); this.player.hp = this.player.stats.maxHp; this.saveGame(); this.ui.fade(0);
      const arrive = { 2: 'floor2Arrive', 3: 'floor3Arrive' }[n + 1];
      if (arrive && !this.save.flags['arrive' + (n + 1)]) { this.save.flags['arrive' + (n + 1)] = true; await this.runScene(arrive); }
      if (FIRST_MAIN[n + 1] && !this.save.quests[FIRST_MAIN[n + 1]]) this.startQuest(FIRST_MAIN[n + 1]);
      if (n + 1 > LAST_STORY_FLOOR) { this.ensureQuests(); this.ui.refreshQuest(); }
    });
  }
  travel(n) { if (n === this.floorN && this.inTown) return; this.goTown(n); }
  // ======================================================================= story director
  runScene(name, gen) {
    const fn = gen || SCENES[name]; if (!fn) return Promise.resolve();
    return new Promise((resolve) => {
      const d = new Director(this);
      const startNow = () => { this.cutscene = true; this.ui.cinematic(true); this.input.enabled = false; this.sceneGen = fn(d); this.sceneDone = () => { this.cutscene = false; this.ui.cinematic(false); this.input.enabled = !this.ui.modalOpen(); this.cam.focus = null; resolve(); }; this.waiter = null; };
      if (this.sceneGen) { const prev = this.sceneQueue || []; prev.push(startNow); this.sceneQueue = prev; } else startNow();
    });
  }
  stepScene(dt) {
    if (!this.sceneGen) return;
    if (this.waiter) { if (this.waiter.t !== undefined) { this.waiter.t -= dt; if (this.waiter.t > 0) return; } else if (this.waiter.until && !this.waiter.until()) return; this.waiter = null; }
    for (let guard = 0; guard < 50; guard++) {
      let r;
      try { r = this.sceneGen.next(); } catch (e) { console.error('scene error', e); r = { done: true }; }
      if (r.done) { this.sceneGen = null; const done = this.sceneDone; this.sceneDone = null; done && done(); if (this.sceneQueue && this.sceneQueue.length) this.sceneQueue.shift()(); return; }
      if (r.value) { this.waiter = r.value; return; }
    }
  }
  // ======================================================================= frame
  update(dt) {
    if (!this.running || !this.area) return;
    const paused = this.ui.modalOpen();
    this.input.enabled = !paused && !this.cutscene && !this.player.dead;
    if (!paused) this.save.playTime += dt;
    this.time += dt;
    let adt = paused ? 0 : dt;
    if (this.slowT > 0) { this.slowT -= dt; adt *= this.slowScale; }
    if (this.hitstopT > 0) { this.hitstopT -= dt; adt *= 0.04; }
    const I = this.input;
    if (!paused && !this.cutscene) this.cam.input(I, dt);
    if (!paused) {
      this.player.update(adt, I);
      for (const e of this.enemies) e.update(adt);
      for (let i = this.enemies.length - 1; i >= 0; i--) if (this.enemies[i].remove) { this.enemies[i].dispose(); this.enemies.splice(i, 1); }
      for (const n of this.npcs) n.update(adt);
      for (const a of this.allies) a.update(adt);
      for (const k in this.storyActors) this.storyActors[k].update(adt);
      this.projectiles = this.projectiles.filter((p) => p.update(adt));
      this.updateHazards(adt);
      this.updateSpawner(dt);
      this.updateTriggers(dt);
    }
    this.ghosts = this.ghosts.filter((g) => g.update(dt));
    this.stepScene(dt);
    // interaction prompt
    const it = (!paused && !this.cutscene) ? this.findInteract() : null; this.interactTarget = it;
    this.ui.prompt(it ? `<b>F</b> ${it.prompt}<span>${it.label}</span>` : null);
    if (it && I.hit('keyf')) this.interact(it);
    // battle result popup after 1.5s without hitting a new enemy
    if (this.pending && this.time - this.lastPlayerHit > 1.5) { this.ui.result(this.pending); this.pending = null; this.questCheckCollect(); this.ui.refreshQuest(); }
    // fx, shadows, camera
    const p = this.player;
    this.fx.update(dt); this.fx.ambientTick(dt, p.pos);
    this.fx.beginShadows();
    this.fx.shadow(p.x, p.y, p.z, 0.55);
    for (const e of this.enemies) if (!e.dead || e.deathT < 0.8) this.fx.shadow(e.x, e.y, e.z, e.shadowR() * (e.kind.fly ? 0.7 : 1));
    for (const n of this.npcs) this.fx.shadow(n.x, n.y, n.z, 0.5);
    for (const a of this.allies) this.fx.shadow(a.x, a.y, a.z, 0.5);
    for (const k in this.storyActors) { const a = this.storyActors[k]; if (!a.giant) this.fx.shadow(a.x, a.y, a.z, 0.5); }
    this.fx.endShadows();
    const follow = new THREE.Vector3(p.x, p.y, p.z);
    this.cam.update(dt, follow, this.area.col, this.area.kind === 'field' ? this.area.heightAt : null);
    const cp = this.R.camera.position;
    for (const a of [...this.npcs, ...this.enemies, ...this.allies, ...Object.values(this.storyActors)]) { if (a.giant) continue; const d = Math.hypot(a.x - cp.x, a.z - cp.z); a.puppet.u.uFade.value = d < 3.2 ? Math.min(0.85, (3.2 - d) / 2.2) : 0; }
    this.R.followShadow(follow);
    this.animateArea(dt);
    // autosave in town
    this.autosaveT += dt; if (this.autosaveT > 45 && this.inTownNow()) { this.autosaveT = 0; this.saveGame(); }
    if (I.hitAny('escape') && !this.cutscene) this.ui.toggleMenu();
    this.ui.updateHud(this);
  }
  // current objective position for minimap guidance
  objective() {
    const qs = this.activeQuests(); if (!qs.length || !this.area) return null;
    const q = qs.find((x) => x.def.main && (x.def.floor === this.floorN || this.floorN > 3)) || qs.find((x) => x.def.floor === this.floorN) || null; if (!q) return null;
    const A = this.area, o = q.def.obj;
    if (q.state === 'ready') { if (A.kind !== 'field') return { x: A.exitPos[0], z: A.exitPos[1], label: '出口' }; const m = this.npcs.find((n) => n.role === (q.def.giver === 'garrd' ? 'smith' : q.def.giver === 'elna' ? 'shop' : 'guild')); return m ? { x: m.x, z: m.z, label: '報告' } : null; }
    if (o.type === 'boss') { if (A.kind === 'field') return { x: A.entrance[0], z: A.entrance[1], label: '塔の迷宮' }; return { x: A.boss.x, z: A.boss.z, label: 'ボス' }; }
    if (A.kind !== 'field') return { x: A.exitPos[0], z: A.exitPos[1], label: '出口' };
    if (o.type === 'beacon') { const b = this.beacons.filter((b) => !b.lit).sort((a, c) => Math.hypot(a.pos[0] - this.player.x, a.pos[1] - this.player.z) - Math.hypot(c.pos[0] - this.player.x, c.pos[1] - this.player.z))[0]; return b ? { x: b.pos[0], z: b.pos[1], label: '篝火' } : null; }
    if (o.type === 'elite') { const z = this.zones && this.zones[4]; return z ? { x: z.c[0], z: z.c[1], label: '強敵' } : null; }
    if (o.type === 'kill') { const zs = (this.zones || []).filter((z) => z.def.enemies.some((e) => o.targets.includes(e))); const z = zs.sort((a, c) => Math.hypot(a.c[0] - this.player.x, a.c[1] - this.player.z) - Math.hypot(c.c[0] - this.player.x, c.c[1] - this.player.z))[0]; return z ? { x: z.c[0], z: z.c[1], label: '討伐' } : null; }
    return null;
  }
  inTownNow() { return this.area.kind === 'field' && this.area.isTown(this.player.x, this.player.z); }
  updateTriggers(dt) {
    const A = this.area, p = this.player;
    if (A.kind === 'field') {
      const town = A.isTown(p.x, p.z);
      if (town !== this.inTown) { this.inTown = town; this.audio.music(town ? 'town' : 'field'); if (town) { this.saveGame(); this.player.hp = Math.min(this.player.stats.maxHp, this.player.hp + this.player.stats.maxHp * 0.3); } }
      if (town && p.hp < p.stats.maxHp) p.heal(p.stats.maxHp * 0.04 * dt);
      const nm = A.areaName(p.x, p.z); if (nm !== this.lastArea) { this.lastArea = nm; this.ui.areaName(nm); }
    } else {
      const nm = A.areaName(p.x, p.z); if (nm !== this.lastArea) { this.lastArea = nm; this.ui.areaName(nm); }
      // pre-boss story at the sanctuary
      const sc = A.sanct; const inSanct = Math.abs(p.x - sc.x) < sc.w / 2 && Math.abs(p.z - sc.z) < sc.d / 2;
      const key = 'door' + this.floorN;
      const sceneName = { 1: 'bossDoor1', 2: 'bossDoor2', 3: 'bossDoor3' }[this.floorN];
      if (inSanct && sceneName && !this.save.cleared.includes(this.floorN) && !this.allyReady) {
        this.allyReady = true;
        if (!this.save.flags[key]) { this.save.flags[key] = true; this.runScene(sceneName); }
        else { const d = new Director(this); d.spawnActor('rio', 'rio', d.playerFront(3, -2)); d.ally('rio'); this.allies[this.allies.length - 1].say('今度こそ勝つぞ！', 3); }
      }
      if (this.boss && !this.boss.dead && !this.bossFight && A.inBossRoom(p.x, p.z) && !this.cutscene) this.startBossFight();
      A.light.position.set(p.x, 4.5, p.z);
    }
  }
  updateHazards(dt) {
    const p = this.player;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i]; h.t += dt;
      if (h.type === 'ring') {
        const u = h.t / h.dur; const r = h.r0 + (h.r1 - h.r0) * u;
        if (!h.mesh) { h.mesh = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64), new THREE.MeshBasicMaterial({ color: h.color, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); h.mesh.rotation.x = -Math.PI / 2; this.scene.add(h.mesh); }
        h.mesh.position.set(h.x, this.area.heightAt(h.x, h.z) + 0.3, h.z); h.mesh.scale.setScalar(r); h.mesh.material.opacity = 0.85 * (1 - u * 0.6);
        if (!h.hit && p && !p.dead) { const d = Math.hypot(p.x - h.x, p.z - h.z); if (Math.abs(d - r) < h.width) { h.hit = true; p.takeHit({ dmg: h.dmg, src: h.src, unblockable: true, knock: 1.8, heavy: true, dir: [p.x - h.x, p.z - h.z] }); } }
        if (Math.random() < 0.6) this.fx.dust(new THREE.Vector3(h.x + Math.cos(h.t * 40) * r, 0, h.z + Math.sin(h.t * 40) * r), 2);
        if (u >= 1) { this.scene.remove(h.mesh); h.mesh.geometry.dispose(); this.hazards.splice(i, 1); }
      } else if (h.type === 'burst') {
        if (h.state === 'wait') { if (h.t >= h.delay) { h.state = 'tele'; h.t = 0; h.x = p.x + p.vx * 0.3; h.z = p.z + p.vz * 0.3; h.tele = this.fx.telegraph({ kind: 'circle', r: h.r, x: h.x, y: this.area.heightAt(h.x, h.z), z: h.z, dur: h.windup, color: 0xff2a6a }); } }
        else if (h.state === 'tele' && h.t >= h.windup) {
          this.fx.removeTelegraph(h.tele); const c = new THREE.Vector3(h.x, this.area.heightAt(h.x, h.z), h.z);
          this.fx.burst(c, { n: 16, color: h.color, speed: 7, size: 0.35, frame: 7, gravity: 12, vy: 6, life: 0.8 }); this.fx.ring(c, { color: h.color, r0: 0.3, r1: h.r, life: 0.3 }); this.fx.dust(c, 8); this.audio.play('slam', { vol: 0.5, rate: 1.2 });
          if (p && !p.dead && Math.hypot(p.x - h.x, p.z - h.z) < h.r + p.radius) p.takeHit({ dmg: h.dmg, src: h.src, unblockable: true, knock: 1.5, heavy: true, dir: [p.x - h.x, p.z - h.z] });
          this.hazards.splice(i, 1);
        }
      }
    }
  }
  animateArea(dt) {
    const t = this.time;
    for (const a of this.area.group.userData.anims || this.areaAnims()) {
      if (a.type === 'portal') a.mesh.rotation.z = t * (a.slow ? 0.25 : 0.8);
      else if (a.type === 'ring') a.mesh.rotation.z = t * a.speed;
      else if (a.type === 'water') a.tex.offset.set(t * 0.03, t * 0.05);
      else if (a.type === 'forge' && Math.random() < dt * 6) { const wp = a.pos.clone(); a.group.localToWorld(wp); this.fx.add.spawn({ x: wp.x + rand(-0.5, 0.5), y: wp.y, z: wp.z + rand(-0.3, 0.3), vy: rand(1, 2.5), life: rand(0.6, 1.2), size: 0.14, size1: 0.02, color: [1, 0.6, 0.2], frame: 0, drag: 0.5 }); }
    }
    if (this.area.sea && this.area.sea.isTexture) { this.area.sea.offset.x = t * 0.004; this.area.sea.offset.y = t * 0.002; }
    if (this.area.flames) for (const f of this.area.flames) f.scale.setScalar(1.1 + Math.sin(t * 13 + f.position.x) * 0.15);
    if (this.area.doorMesh) this.area.doorMesh.rotation.z = 0;
    if (this.stairs) { this.stairs.portal.rotation.z = t * 0.8; }
    for (const b of this.beacons) if (b.lit) b.fire.scale.setScalar(1.7 + Math.sin(t * 11 + b.pos[0]) * 0.2);
  }
  areaAnims() { const a = this.area.anims || []; this.area.group.userData.anims = a; return a; }
}

const KNIGHT_ELITE = [
  { anim: 'e_slash', range: 2.8, windup: 0.75, active: 0.15, recover: 0.7, dmg: 1.2, lunge: 1.2, shape: 'arc', arc: 100, reach: 2.6 },
  { anim: 'e_sweep', range: 3.0, windup: 0.9, active: 0.2, recover: 0.8, dmg: 1.3, shape: 'circle', reach: 3.0, cd: 4 },
  { anim: 'e_stab', range: 9, minRange: 4, windup: 0.8, active: 0.45, recover: 0.8, dmg: 1.2, shape: 'line', charge: 16, cd: 5 },
];

function disposeTree(o) { o.traverse((c) => { if (c.geometry) c.geometry.dispose(); }); }

// --------------------------------------------------------------------------- Director (story API)
class Director {
  constructor(game) { this.game = game; }
  wait(t) { return { t }; }
  until(fn) { return { until: fn }; }
  *say(name, text, portrait) { const ui = this.game.ui; ui.dialog(name, text, portrait); yield this.until(() => !ui.dialogOpen()); }
  *narrate(lines) { const ui = this.game.ui; ui.narration(lines); yield this.until(() => !ui.narrationOpen()); }
  fadeIn() { this.game.ui.fade(0); return { t: 0.4 }; }
  fadeOut() { this.game.ui.fade(1); return { t: 0.4 }; }
  focus(pos, o = {}) { this.game.cam.focus = { pos: pos.isVector3 ? pos : new THREE.Vector3(pos[0], this.game.area.heightAt(pos[0], pos[1]), pos[1]), ...o }; }
  release() { this.game.cam.focus = null; }
  townPos(dx, dz) { const tc = this.game.area.townCenter; return new THREE.Vector3(tc[0] + dx, 0, tc[1] + dz); }
  spirePos() { return new THREE.Vector3(0, 0, 18); }
  playerPos() { const p = this.game.player; return new THREE.Vector3(p.x, p.y, p.z); }
  playerFront(d, side = 0) { const p = this.game.player; const fx = p.dirX(), fz = p.dirZ(); return [p.x + fx * d + fz * side, p.z + fz * d - fx * side]; }
  chat(...lines) { lines.forEach((l, i) => setTimeout(() => this.game.ui.chatLine(l), i * 700)); }
  sfx(n) { this.game.audio.play(n); }
  music(n) { this.game.audio.music(n); }
  darken(on) {
    const g = this.game; const base = g.theme;
    if (on) g.R.applyTheme({ ...base, skyTop: '#1a1030', skyHorizon: '#6a4a8a', skyBottom: '#3a2a50', fog: '#5a4a7a', fogNear: 60, fogFar: 380, hemiSky: '#9a8ac8', hemiGround: '#3a3050', hemiInt: 0.9, sunLight: '#c8a0ff', sunInt: 0.9 });
    else g.R.applyTheme(base);
  }
  ordo(on) {
    const g = this.game;
    if (on) {
      const a = new Actor(g, getType('ordo', null, 2.4), { x: 0, z: 34, scale: 15, trail: false });
      a.giant = true; a.face = Math.PI; a.lift = 26; a.puppet.mat.transparent = true; a.puppet.mat.opacity = 0.82; a.puppet.mat.depthWrite = false; a.puppet.mesh.renderOrder = 9;
      a.update = function (dt) { this.syncPuppet(dt, { speed: 0, noBack: true }); this.lift = 26 + Math.sin(g.time * 0.8) * 0.8; if (Math.random() < 0.5) g.fx.add.spawn({ x: this.x + rand(-8, 8), y: this.lift + rand(0, 26), z: this.z + rand(-2, 2), vy: rand(1, 3), life: 2, size: 0.8, size1: 0.1, color: [1, 0.9, 0.6], frame: 0, drag: 0.3 }); };
      g.storyActors.ordo = a; g.audio.play('ordo_appear');
    } else if (g.storyActors.ordo) { const a = g.storyActors.ordo; g.fx.deathMotes(new THREE.Vector3(a.x, a.lift + 10, a.z), '#ffe9a0', 80, 6); a.dispose(); delete g.storyActors.ordo; }
  }
  ordoVoice() { this.game.audio.play('ordo_appear', { vol: 0.6 }); this.game.ui.flash('#fff6d8', 0.5); }
  npc(id) { return this.game.npcs.find((n) => n.id === id); }
  npcTo(id, pos) { const n = this.npc(id); if (n) { n.wander = [pos]; n.target = pos; n.waitT = 999; n.talking = false; } }
  npcHome(id) { const n = this.npc(id); if (n) { n.x = n.home[0]; n.z = n.home[1]; n.wander = null; n.target = null; } }
  spawnActor(key, cast, pos) { const g = this.game; if (g.storyActors[key]) return g.storyActors[key]; const n = new NPC(g, { id: key, cast, pos, interactable: false }); const p = g.player; n.face = Math.atan2(p.x - pos[0], p.z - pos[1]); n.baseFace = n.face; g.storyActors[key] = n; g.fx.deathMotes(new THREE.Vector3(pos[0], n.y, pos[1]), '#bfefff', 10); return n; }
  actorTo(key, pos) { const a = this.game.storyActors[key]; if (a) { a.wander = [pos]; a.target = pos; a.waitT = 999; } }
  removeActor(key) { const a = this.game.storyActors[key]; if (a) { a.dispose(); delete this.game.storyActors[key]; } }
  startQuest(id) { this.game.startQuest(id); this.game.save.flags.introDone = true; }
  ally(key) {
    const g = this.game; const a = g.storyActors[key]; if (!a) return; delete g.storyActors[key];
    a.fighting = false; a.atkT = 1.5; a.lineT = 4;
    a.update = function (dt) {
      const b = g.boss; let speed = 0;
      if (this.fighting && b && !b.dead && b.state !== 'dormant') {
        const ang = Math.atan2(g.player.x - b.x, g.player.z - b.z) + 2.1; const want = [b.x + Math.sin(ang) * (b.radius + 2.6), b.z + Math.cos(ang) * (b.radius + 2.6)];
        const danger = b.state === 'windup' || b.state === 'active';
        const tx = danger ? b.x + Math.sin(ang) * (b.radius + 7) : want[0], tz = danger ? b.z + Math.cos(ang) * (b.radius + 7) : want[1];
        const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
        if (d > 0.6 && !this.anim.acting) { this.turnTo(Math.atan2(dx, dz), 8, dt); speed = Math.min(6, d * 3); this.moveBy(this.dirX() * speed * dt, this.dirZ() * speed * dt); }
        else this.turnTo(this.angleTo(b), 8, dt);
        this.atkT -= dt;
        if (this.atkT <= 0 && !danger && this.distTo(b) < b.radius + 3.6) { this.atkT = rand(1.4, 2.2); this.face = this.angleTo(b); this.anim.play('slash3', { speed: 1.1, onEvent: (ev) => { if (ev === 'hit' && !b.dead && b.state !== 'dormant') { const dmg = Math.max(1, Math.round(g.player.stats.atk * 0.45 * 60 / (60 + b.def))); b.hp -= dmg; if (b.hp <= 0) { b.hp = 1; } b.flash(0.08); g.popText(b, String(dmg), 'ally'); g.fx.hitSpark(new THREE.Vector3(b.x, b.y + 1.5, b.z), '#ffb0a0'); g.audio.play('hit', { vol: 0.35, rate: 1.2 }); } } }); }
        this.lineT -= dt; if (this.lineT <= 0) { this.lineT = rand(7, 12); this.say(pick(['そこだ！', '畳みかけるぞ！', '油断するな！', 'まだまだぁ！', '援護する！']), 2); }
      }
      this.speed = speed; this.syncPuppet(dt, { speed });
    };
    g.allies.push(a);
  }
}
void clamp; void damp; void wrapAngle; void computeStats;
