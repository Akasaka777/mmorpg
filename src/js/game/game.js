// Game orchestrator: areas, actors, spawning, interactions, quests, boss flow, results, story director, saving.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CameraRig } from './camera.js';
import { FX } from '../render/fx.js';
import { Player } from './player.js';
import { Enemy, Projectile } from './enemy.js';
import { Boss } from './boss.js';
import { layLow, roomFor, denAt, holesAt } from './beasts.js';
import { penUp } from './pasture.js';
import { NPC } from './npc.js';
import { Actor } from './actor.js';
import { buildField } from '../world/field.js';
import { flameTex, towerLevels, LAB_R } from '../world/labyrinth.js';
import { wardenLamp } from '../world/grove.js';
import { Fog } from '../world/fog.js';
import { dirName } from '../world/layout.js';
import { getFloor, LAST_STORY_FLOOR, MAX_FLOOR } from '../data/floors.js';
import { THEMES } from '../data/themes.js';
import { ENEMIES, eliteOf } from '../data/enemies.js';
import { ITEMS, genEquipment, genBossDrop, DROP_RATE, rollIV, MAT_BY_TIER, tierOfFloor, WEAPON_TYPES, genHoly, syncHoly } from '../data/items.js';
import { QUESTS, genQuests } from '../data/quests.js';
import { royalBounties, renownRank, RENOWN_RANKS, COACH_FARE } from '../data/kingdom.js';
import { SCENES, CREDITS } from './story.js';
import { addExp, computeStats, migrateSave, equippedItem, uniquesMet, learnMartial } from './stats.js';
import { UNIQUE_BY_ID, uniquesHeld, martialOn } from '../data/skills.js';
import { MAX_LEVEL, defK, mitigate } from '../data/levels.js';
import { chroniclePages } from '../data/lore.js';
import { styleOf } from '../world/styles.js';
import { windU } from '../world/flora.js';
import { getType } from '../data/cast.js';
import { RNG, rand, pick, clamp, lerp, damp, wrapAngle, mixHex } from '../core/util.js';
import { bus } from '../core/events.js';
import { Companion } from './companion.js';
import { allyBlow } from './habit.js';
import { Showers, RAIN_SKY } from './weather.js';
import { Herd, Stampede } from './herd.js';
import { COMPANION_BY_ID, NPC_GUILD_BY_ID, APPLICANT_NAMES, APPLICANT_LINES, GUILD_MAX_MEMBERS, defaultGuildSettings, guildBonus } from '../data/party.js';

const SAVE_KEY = 'ars-gladii-save-v1';
const FIRST_MAIN = { 2: 'm2_1', 3: 'm3_1' };
export function loadSave() { try { const s = localStorage.getItem(SAVE_KEY); return s ? migrateSave(JSON.parse(s)) : null; } catch (e) { return null; } }
// magic seal drawn over the sealed tower entrance (original pattern)
let _sealTex = null;
function sealTex() {
  if (_sealTex) return _sealTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128);
  g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 118, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 100, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 46, 0, 7); g.stroke();
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.save(); g.rotate(a); g.fillStyle = '#ffffff'; g.fillRect(-2, -114, 4, i % 2 ? 8 : 12); g.restore(); }
  for (const off of [0, Math.PI / 5]) { g.beginPath(); for (let i = 0; i <= 5; i++) { const a = off - Math.PI / 2 + i * (Math.PI * 4 / 5); const x = Math.cos(a) * 98, y = Math.sin(a) * 98; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.lineWidth = 3; g.stroke(); }
  g.lineWidth = 8; g.beginPath(); g.moveTo(-30, -30); g.lineTo(30, 30); g.moveTo(30, -30); g.lineTo(-30, 30); g.stroke();
  _sealTex = new THREE.CanvasTexture(c); _sealTex.colorSpace = THREE.SRGBColorSpace; return _sealTex;
}
// blend two renderer themes (colours and numbers) for the walk into the labyrinth tower
const _ca = new THREE.Color(), _cb = new THREE.Color();
function blendTheme(a, b, k) {
  const o = { ...a };
  for (const key in b) {
    const va = a[key], vb = b[key]; if (va === undefined || Array.isArray(vb)) { o[key] = vb; continue; }
    if (/^(fogNear|fogFar|hemiInt|sunInt)$/.test(key)) o[key] = va + (vb - va) * k;
    else if (/^(sky|fog|hemiSky|hemiGround|sunLight|sunColor)/.test(key)) o[key] = '#' + _ca.set(va).lerp(_cb.set(vb), k).getHexString();
  }
  return o;
}
export function hasSave() { return !!loadSave(); }
export function deleteSave() { localStorage.removeItem(SAVE_KEY); }
// save export / import (System -> データ): carry progress between separately extracted versions
export function exportSaveText(save) { return JSON.stringify(save); }
export function importSaveText(text) {
  const s = JSON.parse(text);
  if (!s || typeof s !== 'object' || typeof s.name !== 'string' || typeof s.level !== 'number' || !Array.isArray(s.gear) || !s.stats) throw new Error('Ars Gladii のセーブデータではありません');
  const m = migrateSave(s); localStorage.setItem(SAVE_KEY, JSON.stringify(m)); return m;
}

// states of a beast in the middle of a fight: it is not taken off the field then (v0.14)
const AT_IT = new Set(['chase', 'windup', 'active', 'recover', 'reface', 'slip', 'gather', 'latch', 'dig', 'drop', 'heel', 'stagger']);
export class Game {
  constructor(R, input, ui, audio, settings) {
    this.R = R; this.input = input; this.ui = ui; this.audio = audio; this.settings = settings;
    this.scene = R.scene; this.world = new THREE.Group(); this.world.name = 'actors'; this.scene.add(this.world);
    this.cam = new CameraRig(R.camera); this.fx = new FX(this.scene); this.fx.ground = (x, z, y) => (this.area && this.area.heightAt && !this.inTower ? this.area.heightAt(x, z, y) : NaN); // (the floors of the labyrinth are level)
    this.enemies = []; this.npcs = []; this.projectiles = []; this.hazards = []; this.ghosts = []; this.chests = []; this.beacons = []; this.storyActors = {}; this.allies = []; this.party = []; this.dev = {};
    this.stampedes = []; this.showers = null; this.herd = null; this.wetK = 0; // v0.15
    this.hitstopT = 0; this.slowT = 0; this.slowScale = 1; this.time = 0;
    this.pending = null; this.lastPlayerHit = 0; this.stats = {};
    this.area = null; this.running = false; this.cutscene = false; this.sceneGen = null; this.waiter = null;
    this.spawnT = 0; this.autosaveT = 0; this.bossFight = null; this.stairs = null; this.interactTarget = null;
    this.inTower = false; this.towerK = -1; this.towerFogs = {}; this.towerMobs = null; this.towerMix = 0; this.boss = null;
    this.applySettings(settings);
  }
  get godMode() { return this.devFlag('god'); }
  applySettings(s) { this.settings = s; this.input.setBinds(s.keys); this.cam.sens = s.sens; this.cam.invertY = s.invertY; this.cam.shakeScale = s.shake === 'off' ? 0 : s.shake === 'low' ? 0.5 : 1; }
  // ======================================================================= lifecycle
  async start(save, isNew) {
    this.save = save; this.running = true;
    this.player = new Player(this, save);
    this.ensureQuests();
    this.loadFloor(save.floor || 1, isNew ? 'town' : 'resume');
    if (!save.flags.kingdomNews) { save.flags.kingdomNews = true; this.msg('system', '王国の各地に新しい施設ができた。王城の書記官（王国の手配書・魔物図鑑）、中央市場の屋台（料理）、国内を結ぶ乗合馬車。また、回避・ジャンプ・ダッシュ・ガードにはスタミナを使うようになった。'); }
    if (isNew) { await this.runScene('prologue'); await this.runScene('opening'); }
    else this.ui.toast(`おかえりなさい、${save.name}さん${this.resumed ? `（${this.resumed}から再開）` : ''}`);
    if (save.flags.statRefund) {
      const n = save.flags.statRefund; delete save.flags.statRefund;
      this.msg('system', `能力値が「筋力・敏捷・器用さ・生命力・運」の5種類に変わったため、振っていたステータスポイント${n}を返還した。装備には重さと耐久力が加わった。装備の重さの合計が筋力を超えていると、移動・攻撃が遅くなりスタミナが減り続けるので、まずは筋力（STR）にポイントを振ろう。`);
      setTimeout(() => this.ui.toast(`能力値が新しくなりました。ステータスポイント${n}を返還しました（Esc → STATUS）`, 'good'), 2600);
    }
    if (save.flags.strRefund) {
      const n = save.flags.strRefund; delete save.flags.strRefund;
      this.msg('system', `筋力（STR）1ptで上がる筋力が+10から+2に変わったため、筋力に振っていたステータスポイント${n}を返還した。Esc → STATUS → Player で振り直せる。`);
      setTimeout(() => this.ui.toast(`筋力の上がり方が変わりました（STR 1pt＝筋力+2）。ステータスポイント${n}を返還しました（Esc → STATUS → Player）`, 'good'), 2600);
    }
    if (save.flags.commonRefund) {
      const n = save.flags.commonRefund; delete save.flags.commonRefund;
      this.msg('system', `スキルツリーの「共通」がなくなったため、共通スキルに使っていたスキルポイント${n}を返還した。スキルメニューには、装備している武器のツリーだけが表示される。`);
      setTimeout(() => this.ui.toast(`「共通」スキルツリーがなくなりました。スキルポイント${n}を返還しました（Esc → STATUS → Skills）`, 'good'), 2200);
    }
    if (save.flags.martRefund) { // 体術 is taught by a master now (v0.13)
      const n = save.flags.martRefund; delete save.flags.martRefund;
      this.msg('system', `体術は、第3層の街にいる師範ハクエンのクエスト「奪われた型の書」を達成すると習得できるようになった。体術に使っていたスキルポイント${n}を返還した。`);
      setTimeout(() => this.ui.toast(`体術は第3層のクエストで習得するようになりました。スキルポイント${n}を返還しました`, 'good'), 2400);
    }
    if (save.flags.martPlain) { // 体術 is the five plain blows now (v0.16)
      const n = save.flags.martPlain; delete save.flags.martPlain;
      this.msg('system', `体術は、頭突き・左右のパンチ・左右の蹴りの5つの基本技だけになった。なくなった技とパッシブスキルに使っていたスキルポイント${n}を返還した。体術専用のスキルスロットが2つ増えている。`);
      setTimeout(() => this.ui.toast(`体術が基本技だけになりました。スキルポイント${n}を返還しました（Esc → STATUS → Skills）`, 'good'), 2400);
    }
    if (save.flags.newLands) { // v0.17
      delete save.flags.newLands; this.msg('system', '全100層の王国が、層ごとに違う場所・向き・大きさ（大規模・中規模・小規模）で建つようになった。よろず屋・鍛冶屋・宿屋・冒険者ギルド・聖堂も街のあちこちに移っている（マップの印で場所が分かる）。土地が変わったため、探索済みの地図は最初から記録し直しになる。発見した迷宮楼や進み具合はそのまま残っている。');
      setTimeout(() => this.ui.toast('王国の場所と大きさが層ごとに変わりました。お店の場所はマップで確かめられます', 'good'), 2400);
    }
    if (save.flags.martMoved) { delete save.flags.martMoved; this.msg('system', '師範ハクエンは第3層の街に移った。クエスト「奪われた型の書」の進み具合はそのまま引き継がれている。書は、第3層の森にいるナッツ・スクワレルが持ち去っている。報告も第3層の師範へ。'); }
    setTimeout(() => this.checkUniques(), 3200); // a unique skill whose condition is already met (an older save)
    if (save.flags.uniqueOne) { // one unique skill a player, the one unlocked first (v0.15.1): a save that held more
      const U = save.flags.uniqueOne, nm = (l) => l.map((id) => `《${UNIQUE_BY_ID[id].name}》`).join('と'); delete save.flags.uniqueOne;
      this.msg('system', `ユニークスキルは、最初に解放した1つだけを持てるようになった。先に解放した${nm([U.keep])}が残り、${nm(U.gone)}は失われた。${U.gone.includes('holy') ? '〈〈神聖剣〉〉セイクリッド・オースも手元を離れた。' : ''}${U.n ? `使っていたスキルポイント${U.n}は返還した。` : ''}`);
      setTimeout(() => this.ui.toast(`ユニークスキルは最初に解放した1つだけになりました。${nm([U.keep])}が残り、${nm(U.gone)}は失われました${U.n ? `（スキルポイント${U.n}を返還）` : ''}`, 'good'), 2600);
    }
    if (save.flags.skillRefund) {
      const n = save.flags.skillRefund; delete save.flags.skillRefund;
      this.msg('system', `スキルツリーが「共通」と武器ごとのツリーに分かれたため、習得済みのスキルをリセットし、スキルポイント${n}を返還した。`);
      setTimeout(() => this.ui.toast(`スキルツリーが武器別になりました。スキルポイント${n}を返還しました（Esc → STATUS → Skills）`, 'good'), 1800);
    }
    this.entered = true; this.saveGame();
  }
  stop() { this.running = false; this.clearArea(); if (this.player) { this.player.dispose(); this.player = null; } this.audio.music(null); }
  saveGame() {
    if (!this.save) return;
    this.storeFog(); this.storePlace();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); this.ui.saveIcon(); } catch (e) { console.warn('save failed', e); }
  }
  // v0.16: the game goes on where the player logged out. Every save notes the spot (floor, place, level, facing, HP and
  // stamina); out of a fight that cannot be taken up in the middle, the player is put before its door instead
  storePlace() {
    const A = this.area, p = this.player, s = this.save; if (!this.entered || !A || A.kind !== 'field' || !p) return;
    if (p.dead) { s.place = null; return; } // (whoever has fallen wakes in the town)
    const L = { f: this.floorN, m: A.fogKey, x: p.x, z: p.z, y: p.y, face: p.face, hp: p.hp / p.stats.maxHp, sta: p.sta / p.stats.maxSta }, lab = A.lab;
    const at = (x, z, tx, tz, y) => { L.x = x; L.z = z; L.y = y === undefined ? A.heightAt(x, z) : y; L.face = Math.atan2(tx - x, tz - z); };
    if (this.inTower && lab && lab.arenaAt(p.x, p.z, p.y)) { // the guardian's hall: once it is beaten one may stay, else back to the room before the doors
      if (!this.bossFight && (this.bossSkip || (this.boss && this.boss.dead))) L.skip = true; else at(lab.sanct.x, lab.sanct.z, lab.bdPos[0], lab.bdPos[1], lab.sanct.y);
    }
    if (this.duel) { const n = this.npcs.find((q) => q.role === (this.duel.venue === 'colo' ? 'colo' : 'trainer')); if (n) at(n.x + Math.sin(n.face) * 2.6, n.z + Math.cos(n.face) * 2.6, n.x, n.z); L.hp = L.sta = 1; }
    if (!this.inTower) for (const AB of this.areaBosses) { // an area boss: before the gate of its ground
      if (!AB.boss || AB.boss.dead) continue; const G = AB.zone.ground;
      if (G ? Math.hypot(p.x - G.c[0], p.z - G.c[1]) < G.r + 12 : AB.fight) { const [x, z] = G ? this.gateSpot(G) : A.col.resolve(AB.home[0], AB.home[1] + 40, 1); at(x, z, AB.home[0], AB.home[1]); break; }
    }
    for (const k of ['x', 'z', 'y', 'face', 'hp', 'sta']) L[k] = Math.round(L[k] * 1000) / 1000;
    s.place = L;
  }
  // the way in to an area boss's ground, a few steps outside the gate
  gateSpot(G) { const d = G.r + 14, [x, z] = [G.c[0] + Math.sin(G.ga) * d, G.c[1] + Math.cos(G.ga) * d]; return this.area.col.resolve(x, z, 0.6); }
  // before the i-th area boss of this floor (developer mode): outside its gate, facing in
  lairDoor(i) {
    const id = (this.floorDef.zones.filter((z) => z.areaBoss)[i] || {}).areaBoss, z = id && this.zones.find((q) => q.areaBoss && q.areaBoss.id === id.id); if (!z) return null;
    const at = z.ground ? this.gateSpot(z.ground) : this.area.col.resolve(z.c[0], z.c[1] + z.r + 30, 0.6); return { at, face: Math.atan2(z.c[0] - at[0], z.c[1] - at[1]) };
  }
  warpLair(i) { const q = this.lairDoor(i); if (q) this.teleportTo(q.at[0], q.at[1], undefined, q.face); }
  // is the noted spot still good? (the same map, open ground)
  placeOf(n) {
    const L = this.save.place, A = this.area; if (!L || L.f !== n || L.m !== A.fogKey || ![L.x, L.z, L.y].every(Number.isFinite) || !A.onIsland(L.x, L.z)) return null;
    const [x, z] = A.col.resolve(L.x, L.z, 0.45, L.y); return Math.hypot(x - L.x, z - L.z) < 2 ? { ...L, x, z } : null;
  }
  // v0.16: the kingdom and the villages stay off the map, and without a name, until the player has reached them
  kingdomOpen(n = this.floorN) { return ((this.save.kingdom || {}).open || []).includes(n) || (n === this.floorN && this.devFlag('reveal')); }
  discoverKingdom(quiet) {
    const A = this.area, K = this.save.kingdom, n = this.floorN; K.open = K.open || []; if (K.open.includes(n)) return;
    K.open.push(n); this.fog.shut = null; A.revealCountry(this.fog);
    if (quiet) return;
    this.ui.toast(`${A.countryName}に到着した！ マップに記録されました`, 'good'); this.audio.play('quest'); this.msg('system', `${this.floorDef.name}の${A.countryName}／${this.floorDef.town}に到着した。`); this.saveGame();
  }
  storeFog() {
    if (this.fog && this.area && this.fog.dirty) { this.save.explored[this.area.fogKey] = this.fog.serialize(); this.fog.dirty = false; }
    const lab = this.area && this.area.lab; if (lab) for (const k in this.towerFogs) { const f = this.towerFogs[k]; if (f.dirty) { this.save.explored[lab.fogKey(k)] = f.serialize(); f.dirty = false; } }
  }
  // the labyrinth tower (v3.0) keeps a map and an explored mask per level
  towerFog(k) { const lab = this.area.lab; if (!this.towerFogs[k]) { const f = new Fog(104, 64, this.save.explored[lab.fogKey(k)] || null, lab.x, lab.z); if (this.devFlag('reveal')) f.revealAll(); this.towerFogs[k] = f; } return this.towerFogs[k]; }
  towerMap(k) { const m = this.area.lab.maps[k]; m.fog = this.towerFog(k); return m; }
  mapData() { return this.inTower && this.area.lab ? this.towerMap(this.towerK) : this.area.minimap; }
  setupFog() {
    const A = this.area; const field = A.kind === 'field';
    this.fog = new Fog(A.fogWorld, A.fogN || (field ? 128 : 72), this.save.explored[A.fogKey] || null, ...(A.fogOrigin || [0, 0]));
    if (field && A.revealCountry) { if (((this.save.kingdom || {}).open || []).includes(this.floorN)) A.revealCountry(this.fog); else this.fog.shut = (x, z) => A.countryEdge(x, z) < 12; } // (v0.16)
    if (field && this.towerFound()) this.fog.reveal(A.tower[0], A.tower[1], LAB_R + 14);
    if (field && A.exitAt) this.fog.reveal(A.exitAt[0], A.exitAt[1], 40);
    if (this.devFlag('reveal')) this.fog.revealAll();
    A.minimap.fog = this.fog; this.fogT = 0;
  }
  devFlag(k) { return !!(this.settings.dev && this.dev && this.dev[k]); }
  dungeonLevels() { return towerLevels(this.floorDef); }
  towerFound(n = this.floorN) { const t = this.save.towers[n]; return !!(t && t.found) || this.save.cleared.includes(n); }
  bossQuestId(n = this.floorN) { return { 1: 'm1_3', 2: 'm2_3', 3: 'm3_3' }[n] || ('g' + n + '_boss'); }
  // v2.2: the tower stays sealed until this floor's main quests lead to the guardian quest
  towerLocked(n = this.floorN) { const s = this.save; return !s.cleared.includes(n) && !s.quests[this.bossQuestId(n)]; }
  towerLockQuest(n = this.floorN) {
    const s = this.save; const ids = Object.keys(QUESTS).filter((id) => QUESTS[id].main && QUESTS[id].floor === n && id !== this.bossQuestId(n));
    const id = ids.find((k) => s.quests[k] && s.quests[k].state !== 'done') || ids.find((k) => !s.quests[k]); return id ? QUESTS[id] : null;
  }
  updateTowerSeal() {
    const A = this.area; if (!A || !A.lab) return; const lab = A.lab;
    const locked = this.towerLocked();
    if (locked && !A.seal) {
      const holder = new THREE.Group(); holder.position.set(lab.sealPos[0], lab.sealY, lab.sealPos[1]); holder.rotation.y = lab.sealRot;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 9.6), new THREE.MeshBasicMaterial({ map: sealTex(), color: 0xff6a9a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      holder.add(m); A.towerGroup.add(holder); A.seal = holder; A.sealMesh = m;
    }
    if (A.seal) A.seal.visible = locked;
    if (locked && lab.gate.want) lab.setDoor(lab.gate, false);
    const it = (A.interact || []).find((i) => i.id === 'entrance'); if (it) it.label = locked ? '迷宮楼の大扉（封印中）' : '迷宮楼の大扉';
  }
  towerInfo(n = this.floorN) { if (!this.save.towers[n]) this.save.towers[n] = { found: this.save.cleared.includes(n), max: 0 }; return this.save.towers[n]; }
  discoverTower() {
    const t = this.towerInfo(); if (t.found) return; t.found = true;
    this.fog.reveal(this.area.tower[0], this.area.tower[1], LAB_R + 14);
    this.ui.toast('迷宮楼を発見した！ マップに記録されました', 'good'); this.audio.play('quest');
    this.msg('system', `${this.floorDef.name}の迷宮楼を発見した。`);
    this.saveGame();
  }
  // party companions (Party menu)
  spawnParty() {
    for (const c of this.party) c.dispose(); this.party = [];
    const p = this.player; (this.save.party || []).forEach((id, i) => { const def = COMPANION_BY_ID[id]; if (!def) return; const a = p.face + Math.PI + (i ? 0.75 : -0.75); const [x, z] = this.area.col.resolve(p.x + Math.sin(a) * 2.6, p.z + Math.cos(a) * 2.6, 0.45, p.y); const c = new Companion(this, def, i, x, z); c.y = p.y; c.face = p.face; this.party.push(c); });
  }
  // guild applications in both directions progress with play time (checked every couple of seconds)
  guildTick() {
    const s = this.save; const t = s.playTime;
    if (s.guildApp && s.guild) s.guildApp = null;
    if (s.guildApp && t - s.guildApp.t > 40) {
      const G = NPC_GUILD_BY_ID[s.guildApp.id]; s.guildApp = null;
      if (G) { s.guild = { kind: 'member', id: G.id, name: G.name, color: G.color, master: G.master, floor: this.floorN, at: Date.now() }; this.msg('guild', `ギルド《${G.name}》への加入が承認された。`); this.ui.toast(`ギルド《${G.name}》への加入が承認されました！`, 'good'); this.audio.play('quest'); this.saveGame(); }
    }
    const g = s.guild; if (!g || g.kind !== 'own') return;
    const st = g.settings || (g.settings = defaultGuildSettings()); g.members = g.members || []; g.applicants = g.applicants || [];
    if (g.lastApp === undefined) g.lastApp = t;
    if (st.recruit === 'closed' || g.members.length >= GUILD_MAX_MEMBERS || t - g.lastApp < 120) return;
    g.lastApp = t;
    if (g.applicants.length >= 4) return;
    const used = new Set([...g.members, ...g.applicants].map((m) => m.name)); const names = APPLICANT_NAMES.filter((n) => !used.has(n)); if (!names.length) return;
    const wts = Object.keys(WEAPON_TYPES);
    const a = { name: pick(names), lv: Math.max(1, Math.min(MAX_LEVEL, s.level + Math.round(rand(-6, 4)))), wtype: st.weapon !== 'any' && Math.random() < 0.6 ? st.weapon : pick(wts), line: pick(APPLICANT_LINES) };
    // adventurers who do not meet the master's conditions do not apply
    if (a.lv < (st.minLv || 1) || (st.weapon !== 'any' && a.wtype !== st.weapon)) return;
    if (st.recruit === 'open') { g.members.push({ ...a, at: Date.now() }); this.msg('guild', `${a.name}（Lv${a.lv}・${WEAPON_TYPES[a.wtype].label}）がギルド《${g.name}》に加入した。`); this.ui.toast(`${a.name}がギルド《${g.name}》に加入しました`, 'good'); }
    else { g.applicants.push(a); this.msg('guild', `${a.name}（Lv${a.lv}・${WEAPON_TYPES[a.wtype].label}）からギルドへの加入申請が届いた。`); this.ui.toast('ギルドに加入申請が届きました（Esc → SOCIAL → Guild → 加入申請）'); }
    this.saveGame();
  }
  // message log (Message menu)
  msg(from, text) { const m = this.save.messages; m.push({ t: Date.now(), from, text, floor: this.floorN }); if (m.length > 120) m.splice(0, m.length - 120); this.ui.unread = (this.ui.unread || 0) + 1; }
  // ======================================================================= areas
  clearArea() {
    for (const a of [...this.enemies, ...this.npcs, ...this.allies, ...this.party]) a.dispose(); this.party = [];
    for (const k in this.storyActors) this.storyActors[k].dispose();
    for (const p of this.projectiles) p.dispose();
    for (const c of this.chests) this.world.remove(c.mesh);
    for (const b of this.beacons) this.world.remove(b.mesh);
    for (const h of this.hazards) if (h.end) h.end(); this.wards = []; this.ledges = [];
    this.enemies = []; this.npcs = []; this.projectiles = []; this.hazards = []; this.chests = []; this.beacons = []; this.storyActors = {}; this.allies = [];
    for (const g of this.ghosts) g.update(99); this.ghosts = [];
    for (const S of this.stampedes || []) S.end(); this.stampedes = []; if (this.showers) this.showers.dispose(); this.showers = null; this.herd = null;
    if (this.stairs) { this.world.remove(this.stairs.mesh); this.stairs = null; }
    if (this.duel) this.endDuel(null, true);
    this.storeFog(); this.fog = null; this.zones = [];
    if (this.area) { this.scene.remove(this.area.group); disposeTree(this.area.group); }
    this.area = null; this.bossFight = null; this.boss = null; this.areaBosses = []; this.fx.clearAll();
    this.inTower = false; this.towerK = -1; this.towerFogs = {}; this.towerMobs = null; this.towerMix = 0; this.bossSkip = false; this.allyReady = false;
    this.ui.bossBar(null);
  }
  loadFloor(n, where = 'town') {
    this.clearArea();
    this.floorN = n; this.floorDef = getFloor(n); this.save.floor = n;
    this.ensureQuests(); this.syncHoly();
    const f = this.floorDef, theme = THEMES[f.theme];
    const t0 = performance.now();
    const R0 = this.readyArea; this.readyArea = null; const same = R0 && R0.floor === n && R0.quality === this.settings.quality; // (the floor behind the title screen)
    if (R0 && !same) { this.scene.remove(R0.area.group); disposeTree(R0.area.group); }
    this.area = same ? R0.area : buildField(f, this.settings.quality);
    this.scene.add(this.area.group);
    this.R.applyTheme(theme); this.theme = theme; this.wetK = 0; this.showers = f.showers ? new Showers(this) : null; this.herd = f.herd ? new Herd(this) : null; // v0.15: floor 2
    this.fx.setAmbient(this.floorDef.particles || theme.particles);
    this.spawnTown(); this.initZones(); this.spawnChests(); this.spawnBeacons();
    const p = this.player;
    if (!this.world.children.includes(p.root)) this.world.add(p.root);
    const A = this.area;
    // where the player arrives: the town, the tower gate, the exit of the tower of the floor below (after a guardian falls,
    // v3.0), or the top of this floor's tower (coming back down from the floor above)
    let at = A.spawn, face = A.spawnFace, y; const back = where === 'resume' ? this.placeOf(n) : null; if (where === 'resume' && !back) where = 'town';
    if (back) { at = [back.x, back.z]; y = back.y + 0.3; face = back.face; this.bossSkip = !!back.skip; }
    else if (where === 'entrance') { const dx = A.entrance[0] - A.tower[0], dz = A.entrance[1] - A.tower[1], l = Math.hypot(dx, dz); at = [A.entrance[0] + dx / l * 3, A.entrance[1] + dz / l * 3]; face = Math.atan2(dx, dz); }
    else if (where === 'exit' && A.exit) { at = A.exit.spawn; face = A.exit.spawnFace; y = A.exit.y; }
    else if (where.startsWith('lair')) { const q = this.lairDoor(Number(where.slice(4)) || 0); if (q) { at = q.at; face = q.face; } else where = 'town'; } // (developer mode, v0.16)
    else if (where === 'towerTop' && A.lab) { const a = A.lab.arena, ang = Math.atan2(A.lab.bdPos[0] - a.x, A.lab.bdPos[1] - a.z); at = [a.x + Math.sin(ang) * 6, a.z + Math.cos(ang) * 6]; face = ang; y = a.y; this.bossSkip = true; }
    p.x = at[0]; p.z = at[1]; p.y = A.heightAt(at[0], at[1], y); p.face = face; p.vx = p.vz = 0; p.lift = 0; p.vy = 0;
    this.cam.yaw = face + Math.PI; this.cam.pitch = 0.36; this.cam.inited = false; this.cam.focus = null;
    if (back) { p.hp = Math.max(1, Math.round(p.stats.maxHp * (back.hp ?? 1))); p.sta = p.stats.maxSta * (back.sta ?? 1); p.invuln = 3; }
    const town = A.isTown(p.x, p.z), home = A.countryEdge(p.x, p.z) < 1;
    this.setupFog(); if (home) this.discoverKingdom(true);
    this.spawnParty(); this.updateTowerSeal();
    this.ui.setMinimap(this.area.minimap);
    this.resumed = back ? A.areaName(p.x, p.z, p.y) : null;
    this.ui.floorBanner(f.name, home && !back ? `${A.countryName || f.town}　${f.town}` : f.title);
    if (this.save.cleared.includes(n)) { this.towerInfo().found = true; if (A.lab) { const a = A.lab.arena; this.spawnStairs(a.x, a.z, a.y); } }
    this.audio.music(town ? 'town' : where === 'towerTop' || (back && A.lab && A.lab.areaName(p.x, p.z, p.y)) ? 'dungeon' : 'field');
    this.lastArea = null; this.inTown = town;
    console.log(`floor ${n} built in ${Math.round(performance.now() - t0)}ms`);
    this.ui.chatLine(back ? `【システム】${f.name}《${f.title}》　${this.resumed}から再開しました。` : `【システム】${f.name}《${f.title}》に到着しました。`);
    if (this.lastMsgFloor !== n) { this.lastMsgFloor = n; if (!back) this.msg('system', home ? `${f.name}《${f.title}》／${f.town}に到着した。` : `${f.name}《${f.title}》に到着した。`); }
  }
  // ---------------------------------------------------------------- the labyrinth tower (v3.0)
  // it stands in the field: its gate opens with F and the levels inside are walked into without any loading
  async openTowerGate() {
    const lab = this.area.lab; if (!lab) return;
    if (this.towerLocked()) {
      const q = this.towerLockQuest(); this.audio.play('deny');
      await this.ui.choice('迷宮楼の封印', `大扉は光の封印で固く閉ざされている。この層のメインクエストを進めると封印が解けるようだ。${q ? `（次のメインクエスト：「${q.title}」）` : ''}`, ['わかった']);
      return;
    }
    if (lab.gate.want) return;
    lab.setDoor(lab.gate, true); this.towerInfo().found = true;
    this.audio.play('slam', { vol: 0.55, rate: 0.45 }); setTimeout(() => this.audio.play('step', { vol: 0.5, rate: 0.5 }), 500); this.shake(0.12);
    this.ui.toast('迷宮楼の大扉が開いた');
  }
  // the beast that keeps the way to the guardian (v0.14, floor 1): as long as it lives the doors stay shut, however far it was lured off
  guardPost() { const id = this.floorDef.dungeon.guard; return (id && (this.towerMobs || []).find((q) => q.id === id)) || null; }
  doorGuard() { const s = this.guardPost(); return s && s.e && !s.e.dead ? s.e : null; }
  // is there still one to beat before the doors (it may not have come out yet)?
  guardStands() { const s = this.guardPost(); return !!this.floorDef.dungeon.guard && (!s || (s.e ? !s.e.dead : this.time - s.deadAt > s.wait)); }
  openBossDoor() {
    const lab = this.area.lab; if (!lab || lab.bossDoor.want || this.bossFight) return;
    const p = this.player, a = lab.arena, inside = Math.abs(p.y - a.y) < 4 && Math.hypot(p.x - a.x, p.z - a.z) < Math.hypot(lab.bdPos[0] - a.x, lab.bdPos[1] - a.z); // (whoever comes down from the floor above is in the hall already: they can always get out)
    if (!inside && this.guardStands()) { this.ui.toast(`《${ENEMIES[this.floorDef.dungeon.guard].name}》が扉を守っている。倒さなければ通れない`, 'warn'); this.audio.play('deny', { vol: 0.5 }); return; }
    lab.setDoor(lab.bossDoor, true); this.audio.play('slam', { vol: 0.5, rate: 0.5 }); this.shake(0.1);
  }
  // transfer crystals: jump between the levels already reached, or out to the gate
  async towerWarp() {
    const lab = this.area.lab, ti = this.towerInfo(), L = lab.levels;
    const opts = [], ks = [];
    for (let k = 0; k <= Math.min(ti.max || 0, L - 1); k++) { opts.push(k === 0 ? '1階（入口の間）' : k === L - 1 ? `${k + 1}階（守護者の階）` : `${k + 1}階`); ks.push(k); }
    opts.push('迷宮楼の外（大扉の前）'); opts.push('やめる');
    const i = await this.ui.choice('転移結晶', '結晶は到達した階を記憶している。どこへ転移する？', opts);
    if (i < 0 || i >= opts.length - 1) return;
    if (i < ks.length) { const a = lab.arrivals[ks[i]]; this.teleportTo(a[0], a[1], a[2]); }
    else { const dx = lab.gatePos[0] - lab.x, dz = lab.gatePos[1] - lab.z, l = Math.hypot(dx, dz); this.teleportTo(lab.gatePos[0] + dx / l * 2, lab.gatePos[1] + dz / l * 2, undefined, Math.atan2(dx, dz)); }
  }
  teleportTo(x, z, y, face) {
    this.audio.play('warp');
    this.ui.fade(1, () => {
      const p = this.player, A = this.area; p.x = x; p.z = z; p.y = A.heightAt(x, z, y); p.vx = p.vz = 0; p.lift = 0; p.vy = 0; p.state = 'move'; p.sprinting = false; if (face !== undefined) p.face = face;
      for (const m of this.party) { const a = p.face + Math.PI + (m.slot ? 0.75 : -0.75); m.y = p.y; [m.x, m.z] = A.col.resolve(p.x + Math.sin(a) * 2.2, p.z + Math.cos(a) * 2.2, m.radius, p.y); m.target = null; }
      this.cam.yaw = p.face + Math.PI; this.cam.inited = false;
      setTimeout(() => this.ui.fade(0), 300);
    });
  }
  // the exit platform up here leads back down to the top of the tower of the floor below
  async descendFloor() {
    const n = this.floorN; if (n <= 1) return;
    const k = await this.ui.choice('迷宮楼の出口', `第${n - 1}層の迷宮楼の頂へ戻りますか？`, ['戻る', 'やめる']); if (k !== 0) return;
    this.ui.fade(1, () => { this.loadFloor(n - 1, 'towerTop'); this.saveGame(); this.ui.fade(0); });
  }
  onTowerEnter(on) {
    this.inTower = on; this.towerK = -1;
    if (on) { this.towerInfo().found = true; if (!this.bossFight && !this.duel) this.audio.music('dungeon'); this.fx.setAmbient(null); }
    else {
      this.ui.setMinimap(this.area.minimap); this.fx.setAmbient(this.floorDef.particles || this.theme.particles); this.bossSkip = false;
      if (!this.bossFight && !this.duel) this.audio.music(this.inTown ? 'town' : 'field');
      if (this.boss && (this.boss.dead || !this.bossFight)) { if (!this.boss.dead) { this.boss.dead = true; this.boss.remove = true; } this.boss = null; }
    }
  }
  onTowerLevel(k) {
    this.towerK = k; this.ui.setMinimap(this.towerMap(k));
    const ti = this.towerInfo(); if (k > (ti.max || 0)) { ti.max = k; this.saveGame(); }
  }
  // monsters live on the levels around the player's own (they come back a while after being cut down); the guardian
  // waits in its arena while the player is on the top two levels
  updateTowerMobs(dt) {
    const lab = this.area.lab; if (!lab) return;
    this.towerMobT = (this.towerMobT || 0) - dt; if (this.towerMobT > 0) return; this.towerMobT = 0.5;
    const f = this.floorDef, dl = f.dungeon.lv, k = this.inTower ? this.towerK : -9;
    const T = this.towerMobs || (this.towerMobs = this.towerPosts(lab, f));
    for (const s of T) {
      if (s.e && s.e.dead) s.e = s.face === undefined && (s.kin || []).find((o) => !o.dead) || null; /* (before the doors only the warden itself counts, not its company) */ if (s.up && !s.e) { s.up = false; s.deadAt = this.time; }
      const near = this.inTower && Math.abs(s.sp.k - k) <= 1;
      if (near && !s.e && this.time - s.deadAt > (s.wait || 150)) {
        const lo = Math.min(dl[1], dl[0] - 1 + s.sp.k), hi = Math.min(dl[1] + 1, lo + 1), id = s.id || pick(f.dungeon.enemies), K = ENEMIES[id], n = K.brood || 1; for (const e of s.kin || []) if (!e.dead) { e.dead = true; e.remove = true; } s.kin = []; s.up = true;
        for (let i = 0; i < n; i++) { // (a litter keeps together)
          const a = i / n * Math.PI * 2 + s.sp.x, [x, z] = n > 1 ? this.area.col.resolve(s.sp.x + Math.sin(a) * 1.1, s.sp.z + Math.cos(a) * 1.1, K.radius, s.sp.y) : [s.sp.x, s.sp.z];
          const e = this.spawnEnemy(K, K.guard ? hi : rand(lo, hi + 0.99) | 0, x, z, { id, y: s.sp.y }); s.kin.push(e); e.brood = s.kin; if (s.face !== undefined) e.face = e.post = s.face; if (K.wait && Math.random() < K.waitP) layLow(e);
        }
        for (const [i, q] of (K.with || []).entries()) { const W = ENEMIES[q], a = s.face + (i % 2 ? -1 : 1) * 1.15, [x, z] = this.area.col.resolve(s.sp.x + Math.sin(a) * 2.4, s.sp.z + Math.cos(a) * 2.4, W.radius, s.sp.y), e = this.spawnEnemy(W, lo, x, z, { id: q, y: s.sp.y }); e.face = e.post = s.face; s.kin.push(e); } // (v0.18: the warden does not stand alone)
        s.e = s.kin[0]; if (K.cage) penUp(s.e); if (K.den) denAt(this, s.sp.x, s.sp.z, s.sp.y); if (K.burrow) holesAt(this, s.sp.x, s.sp.z, s.sp.y);
      } else if (!near && (s.e || (s.kin && s.kin.some((e) => !e.dead))) && !s.kin.some((e) => !e.dead && AT_IT.has(e.state))) { for (const e of s.kin) if (!e.dead) { e.dead = true; e.remove = true; } s.e = null; s.up = false; s.kin = []; }
    }
    if (this.inTower && k >= lab.top - 1 && !this.bossSkip && !this.boss) this.spawnBoss();
  }
  // where the monsters of the labyrinth live. Floor 1 (v0.14): each place has its own kind, and one beast stands before the guardian's doors
  towerPosts(lab, f) {
    const D = f.dungeon, T = lab.spawns.map((sp, i) => { const id = D.guard ? D.enemies[i % D.enemies.length] : null; return { sp: id ? roomFor(this, sp, ENEMIES[id].cage ? 2.1 : ENEMIES[id].den ? 1.5 : ENEMIES[id].brood ? 1.3 : 0.7) : sp, e: null, deadAt: -1e9, id }; });
    // (v0.15) whoever drives cattle mad lives next door to some: it takes the place nearest to a caged bull
    for (const t of T) if (t.id && (ENEMIES[t.id].attacks || []).some((a) => a.when === 'cattle')) { const near = (u) => Math.min(...T.filter((q) => ENEMIES[q.id].cattle && q.sp.k === u.sp.k).map((q) => Math.hypot(q.sp.x - u.sp.x, q.sp.z - u.sp.z)), 99), b = T.filter((u) => u.sp.k === t.sp.k && u !== t && !u.set && !ENEMIES[u.id].cattle && !ENEMIES[u.id].guard).sort((u, v) => near(u) - near(v))[0]; t.set = true; if (b && near(b) < near(t)) { const s = b.sp; b.sp = t.sp; t.sp = s; } }
    if (D.guard) { const a = lab.arena, b = lab.bdPos, d = Math.hypot(b[0] - a.x, b[1] - a.z), k = (d + 1.0) / d; T.push({ sp: { x: a.x + (b[0] - a.x) * k, z: a.z + (b[1] - a.z) * k, y: a.y, k: lab.top }, e: null, deadAt: -1e9, id: D.guard, wait: 900, face: Math.atan2(b[0] - a.x, b[1] - a.z) }); }
    return T;
  }
  spawnBoss() {
    const lab = this.area.lab, f = this.floorDef, cleared = this.save.cleared.includes(this.floorN);
    const fb = { ...f.boss }; if (cleared) { fb.name += '（残響）'; fb.echo = true; }
    const a = lab.arena, ang = Math.atan2(lab.bdPos[0] - a.x, lab.bdPos[1] - a.z);
    const k = fb.stumps ? 0 : a.r * 0.3, b = new Boss(this, fb, { x: a.x - Math.sin(ang) * k, z: a.z - Math.cos(ang) * k, arena: a }); // across the middle from the doors (v0.18: the tree king has grown in the middle)
    b.y = a.y; b.face = ang; this.boss = b; this.enemies.push(b);
    if (!this.bossFight) lab.bossDoor.barrier.material.opacity = 0;
  }
  goTown(n = this.floorN) { this.ui.fade(1, () => { this.loadFloor(n, 'town'); this.player.hp = this.player.stats.maxHp; this.saveGame(); this.ui.fade(0); }); }
  // ======================================================================= spawning
  spawnTown() {
    const A = this.area, S = A.npcSpots;
    const mk = (o) => { const n = new NPC(this, o); this.npcs.push(n); return n; };
    mk({ id: 'mira', cast: 'mira', name: 'ミラ', role: 'guild', pos: S.mira.pos, face: S.mira.face });
    mk({ id: 'garrd', cast: 'garrd', name: 'ガルド', role: 'smith', pos: S.garrd.pos, face: S.garrd.face, work: 'hammer', talkR: 3.4 });
    mk({ id: 'elna', cast: 'elna', name: 'エルナ', role: 'shop', pos: S.elna.pos, face: S.elna.face });
    mk({ id: 'inn', cast: 'folk', seed: 777, staff: true, name: '宿屋のマーサ', role: 'inn', pos: S.inn.pos, face: S.inn.face });
    mk({ id: 'priest', cast: 'folk', seed: 4242, staff: true, name: '修道士セオ', role: 'priest', pos: S.priest.pos, face: S.priest.face });
    mk({ id: 'trainer', cast: 'guard', name: '教官ブラム', role: 'trainer', pos: S.trainer.pos, face: S.trainer.face });
    if (this.floorN === 3 && S.master) mk({ id: 'haku', cast: 'haku', name: '師範ハクエン', role: 'master', pos: S.master.pos, face: S.master.face, talkR: 2.8 }); // teaches 体術 (v0.13; floor 3 since v0.16)
    for (const k of ['guardN', 'guardN2', 'guardE', 'guardW']) mk({ id: k, cast: 'guard', name: '門番', role: 'guard', pos: S[k].pos, face: S[k].face });
    for (const k of ['castleL', 'castleR']) if (S[k]) mk({ id: k, cast: 'guard', name: '王城の衛兵', role: 'castle', pos: S[k].pos, face: S[k].face });
    // kingdom services (v2.9): the royal clerk, two food stalls in the market, a driver at every coach station
    if (S.clerk) mk({ id: 'clerk', cast: 'folk', seed: 9091, staff: true, civ: 'clerk', name: '王国書記官 ユリウス', role: 'royal', pos: S.clerk.pos, face: S.clerk.face });
    if (S.cook) mk({ id: 'cook', cast: 'folk', seed: 5150, staff: true, civ: 'cook', name: '屋台の料理人 ロッコ', role: 'food', vendor: 'cook', pos: S.cook.pos, face: S.cook.face, talkR: 3.8 });
    if (S.baker) mk({ id: 'baker', cast: 'folk', seed: 6262, staff: true, civ: 'baker', name: 'パン屋のフィナ', role: 'food', vendor: 'baker', pos: S.baker.pos, face: S.baker.face, talkR: 3.8 });
    (A.stations || []).forEach((st, i) => mk({ id: 'driver' + i, cast: 'folk', seed: 7300 + i * 31, staff: true, civ: 'driver', name: '御者', role: 'coach', station: i, pos: st.pos, face: st.face, talkR: 3 }));
    const nFolk = this.settings.quality === 'low' ? 9 : 16; const sets = A.wanderSets || [A.wander];
    for (let i = 0; i < nFolk; i++) { const w = sets[i % sets.length]; mk({ id: 'folk' + i, cast: 'folk', seed: this.floorN * 100 + i * 17 + 3, role: 'folk', pos: pick(w), wander: w }); }
    // the villages out in the wild (v3.0): a merchant, an elder and a few villagers each
    (A.villages || []).forEach((v, vi) => {
      const sd = this.floorN * 211 + vi * 47;
      mk({ id: 'vmerch' + vi, cast: 'folk', seed: sd + 1, staff: true, name: `${v.name}の行商人`, role: 'vshop', pos: v.merchant.pos, face: v.merchant.face, talkR: 3.4 });
      mk({ id: 'velder' + vi, cast: 'folk', seed: sd + 2, staff: true, name: `${v.name}の村長`, role: 'elder', village: v.name, pos: v.elder.pos, face: v.elder.face });
      const nV = this.settings.quality === 'low' ? 2 : 4; for (let i = 0; i < nV; i++) mk({ id: 'vfolk' + vi + '_' + i, cast: 'folk', seed: sd + 5 + i * 13, staff: true, name: '村人', role: 'villager', village: v.name, pos: pick(v.wander), wander: v.wander });
    });
    // the colosseum (v3.0): the receptionist at the main gate, a crowd on the tiers (they cheer while a duel is on)
    if (S.colo) mk({ id: 'colo', cast: 'folk', seed: 8128, staff: true, civ: 'clerk', name: 'コロシアム受付 セレナ', role: 'colo', pos: S.colo.pos, face: S.colo.face, talkR: 3.2 });
    if (A.colo) { const nC = this.settings.quality === 'low' ? 6 : this.settings.quality === 'mid' ? 10 : 16; A.colo.seats.slice(0, nC).forEach((st, i) => { const n = mk({ id: 'crowd' + i, cast: 'folk', seed: this.floorN * 97 + i * 23 + 11, staff: true, name: '観客', role: 'spectator', interactable: false, pos: [st.x, st.z], face: st.face }); n.y = st.y; }); }
    (A.patrons || []).forEach((pt, i) => { const n = mk({ id: 'patron' + i, cast: 'folk', seed: this.floorN * 131 + i * 29 + 7, role: 'folk', pos: pt.pos, face: pt.face }); if (pt.y) n.y = pt.y; }); // adventurers inside the guild, the store and the inn (some upstairs)
  }
  initZones() {
    const f = this.floorDef, G = this.area.lairs || []; this.zones = [];
    this.area.zones.forEach((geo, i) => {
      const def = f.zones[Math.min(geo.def, f.zones.length - 1)];
      const lv0 = Math.round(lerp(f.lv[0], f.lv[1], Math.min(1, geo.def / 3.2)));
      const ab = geo.def >= 4 && !G.some((q) => q.def === geo.def) ? def.areaBoss || null : null; // v4.2: an area boss's lair instead of a field elite (v0.5.3: unless it has ground of its own)
      const zone = { i, def, tier: geo.def, c: geo.c, r: geo.r, lv: [lv0, Math.min(f.lv[1], lv0 + 1)], target: ab ? 2 : geo.def >= 4 ? 4 : geo.def === 0 ? 5 : 6, alive: [], t: 0, elite: geo.def >= 4 && !ab ? def.elite || null : null, eliteT: 0, eliteAlive: null, areaBoss: ab, active: false };
      this.zones.push(zone);
    });
    // v0.5.3: an area boss's own ground (lair.js) is a zone of its own: the boss and no other monster (v0.11: a floor may have two)
    for (const q of G) { const d = f.zones[q.def]; this.zones.push({ i: this.zones.length, def: { ...d, name: q.name, enemies: [] }, tier: 5, c: q.c, r: q.r, lv: [f.lv[1], f.lv[1]], target: 0, alive: [], t: 0, elite: null, eliteT: 0, eliteAlive: null, areaBoss: d.areaBoss, active: false, lair: q.c, ground: q }); }
  }
  // zones populate when the player approaches and are cleared again when far away (keeps the big island light)
  activateZone(z, on) {
    if (on === z.active) return; z.active = on;
    if (on) { for (let k = z.alive.length; k < z.target; k++) { const n = z.alive.length; this.spawnInZone(z); if (z.alive.length > n + 1) k++; } if (z.elite && (!z.eliteAlive || z.eliteAlive.dead)) this.spawnElite(z); if (z.areaBoss) this.maybeSpawnAreaBoss(z, true); }
    else { for (const e of [...z.alive, z.eliteAlive]) if (e && !e.dead && !AT_IT.has(e.state)) { e.dead = true; e.remove = true; } z.alive = z.alive.filter((e) => !e.dead); if (z.eliteAlive && z.eliteAlive.dead) z.eliteAlive = null; const AB = this.areaBossOf(z); if (AB && !AB.fight && AB.boss && !AB.boss.dead) { AB.boss.dead = true; AB.boss.remove = true; this.dropAreaBoss(AB); } }
  }
  spawnInZone(zone) {
    const id = pick(zone.def.enemies); const kind = ENEMIES[id]; if (!kind) return;
    if (kind.ambush && this.area.tall && Math.random() < (kind.ambushP || 1)) { // v0.11: it lies hidden in the zone's tall grass (never right beside the player)
      const p = this.player, s = this.area.tall.spot(zone.c, zone.r + 6);
      if (s && !(p && Math.hypot(s[0] - p.x, s[1] - p.z) < 16)) { const e = this.spawnEnemy(kind, rand(zone.lv[0], zone.lv[1] + 0.99) | 0, s[0], s[1], { id, zone, lurk: true }); zone.alive.push(e); return e; }
    }
    const cover = this.area.ranch || this.area.grove, W = kind.sneak && cover ? cover.around(zone.c[0], zone.c[1], zone.r + 8) : [];
    for (let tries = 0; tries < 8; tries++) {
      const a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * zone.r, w = W.length ? pick(W) : null, sd = (Math.random() < 0.5 ? 1 : -1) * (w && w[4] ? w[4] + 0.9 : 1.5); // (v0.15: in the cover of a wall)
      const x = w ? w[0] + w[2] * sd : zone.c[0] + Math.cos(a) * r, z = w ? w[1] + w[3] * sd : zone.c[1] + Math.sin(a) * r;
      if (this.player && Math.hypot(x - this.player.x, z - this.player.z) < 16 && this.zones.length && zone.alive.length) continue;
      const [rx, rz] = this.area.col.resolve(x, z, 0.8);
      if (kind.brood) return this.spawnBrood(zone, id, kind, rx, rz);
      const e = this.spawnEnemy(kind, rand(zone.lv[0], zone.lv[1] + 0.99) | 0, rx, rz, { id, zone, leaf: Math.random() < (kind.disguise || kind.waitP || 0) });
      zone.alive.push(e); return e;
    }
  }
  // a litter out in the field (v0.15): it counts as two of the zone's monsters
  spawnBrood(zone, id, kind, x, z) {
    const kin = [], lv = rand(zone.lv[0], zone.lv[1] + 0.99) | 0; for (let i = 0; i < kind.brood; i++) { const a = i / kind.brood * Math.PI * 2, [rx, rz] = this.area.col.resolve(x + Math.sin(a) * 1.0, z + Math.cos(a) * 1.0, kind.radius); const e = this.spawnEnemy(kind, lv, rx, rz, { id, zone }); e.brood = kin; kin.push(e); if (kind.wait && kind.waitP > 0 && (i ? kin[0].hide : Math.random() < kind.waitP)) layLow(e); }
    zone.alive.push(...kin); return kin[0];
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
    const e = new Enemy(this, kind, Math.max(1, Math.min(MAX_LEVEL, lv)), { x, z, zone: o.zone, elite: o.elite, name: o.name, hue: hue && !o.elite ? hue : 0, hueKey: 'f' + this.floorN, lurk: o.lurk }); e.lair = !!o.lurk;
    e.kindId = o.id || kind.cast; e.minion = !!o.minion; if (o.y !== undefined) e.y = o.y; // inside the tower: on its own level
    this.enemies.push(e); if (o.leaf) { e.lair = true; layLow(e); } return e; // (a wasp may wait as a leaf)
  }
  updateSpawner(dt) {
    if (!this.zones || this.area.kind !== 'field') return;
    for (const z of this.zones) {
      const dist = Math.hypot(this.player.x - z.c[0], this.player.z - z.c[1]);
      if (!z.active) { if (dist < z.r + 110) this.activateZone(z, true); continue; }
      if (dist > z.r + 170) { this.activateZone(z, false); continue; }
      z.alive = z.alive.filter((e) => !e.dead);
      z.t += dt;
      const far = dist > z.r + 18;
      if (z.alive.length - z.alive.filter((e) => e.brood).length * 0.4 < z.target && z.t > (far ? 6 : 14)) { z.t = 0; this.spawnInZone(z); }
      if (z.elite && (!z.eliteAlive || z.eliteAlive.dead)) { z.eliteT += dt; if (z.eliteT > 150 && far) { z.eliteT = 0; this.spawnElite(z); } }
      if (z.areaBoss) this.maybeSpawnAreaBoss(z, false);
    }
  }
  // ======================================================================= area boss (v4.2)
  // a great monster that lives in the deepest zone of the field: it waits in its lair, fights when the player comes close,
  // goes back to its lair if the player runs far away (or falls), and comes back respawn seconds of play time after it is cut down
  areaBossReady(fb) { const t = (this.save.flags.areaBoss || {})[fb.id]; return t == null || this.save.playTime - t >= (fb.respawn || 1800); }
  areaBossLeft(fb) { const t = (this.save.flags.areaBoss || {})[fb.id]; return t == null ? 0 : Math.max(0, (fb.respawn || 1800) - (this.save.playTime - t)); }
  // the live area bosses, one record each { boss, zone, home, fight, wakeT }; `areaBoss` = the one that matters here (fighting, else nearest)
  get areaBoss() { const l = this.areaBosses || [], p = this.player; if (l.length < 2) return l[0] || null; const d = (q) => (q.fight ? -1 : p ? Math.hypot(p.x - q.home[0], p.z - q.home[1]) : 0); return l.reduce((a, b) => (d(b) < d(a) ? b : a)); }
  areaBossOf(z) { return (this.areaBosses || []).find((q) => q.zone === z) || null; }
  dropAreaBoss(AB) { this.areaBosses = this.areaBosses.filter((q) => q !== AB); }
  maybeSpawnAreaBoss(z, quiet) {
    const AB = this.areaBossOf(z); if (AB && AB.boss && !AB.boss.dead) return;
    if (!this.areaBossReady(z.areaBoss)) return;
    const back = !quiet && (this.save.flags.areaBoss || {})[z.areaBoss.id] != null;
    this.spawnAreaBoss(z);
    if (back && this.player && Math.hypot(this.player.x - z.c[0], this.player.z - z.c[1]) < 220) { this.ui.toast(`《${z.areaBoss.name}》が巣に戻ってきた…`, 'warn'); this.msg('system', `${z.def.name}に《${z.areaBoss.name}》が再び現れた。`); }
  }
  // the lair: the flattest open ground in the zone, with room for a dragon to turn (the zone may hold boulders or ruins)
  lairSpot(z) {
    if (z.lair) return z.lair;
    const A = this.area, col = A.col; let best = null, bs = -1e9;
    for (let i = 0; i < 90; i++) {
      const a = i * 2.39996, r = Math.sqrt(i / 90) * (z.r + 10), x = z.c[0] + Math.cos(a) * r, zz = z.c[1] + Math.sin(a) * r;
      let free = true; for (const [dx, dz] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]]) { const [rx, rz] = col.resolve(x + dx, zz + dz, 4); if (Math.hypot(rx - x - dx, rz - zz - dz) > 0.01) { free = false; break; } }
      if (!free) continue;
      const h = (dx, dz) => A.heightAt(x + dx, zz + dz), slope = Math.abs(h(6, 0) - h(-6, 0)) + Math.abs(h(0, 6) - h(0, -6));
      const sc = -slope - r * 0.03; if (sc > bs) { bs = sc; best = [x, zz]; }
    }
    z.lair = best || col.resolve(z.c[0], z.c[1], 3);
    return z.lair;
  }
  spawnAreaBoss(z) {
    const fb = { ...z.areaBoss }; const [rx, rz] = this.lairSpot(z);
    const b = new Boss(this, fb, { x: rx, z: rz }); if (z.ground && z.ground.walls) { b.walls = z.ground.walls; b.walls.mend(); } if (z.ground) b.bounds = { x: z.ground.c[0], z: z.ground.c[1], r: z.ground.r }; // (it pulls up at the gate of its ground)
    b.isAreaBoss = true; b.face = rand(0, Math.PI * 2); b.home = [rx, rz];
    this.enemies.push(b); this.areaBosses = [...this.areaBosses.filter((q) => q.zone !== z), { boss: b, zone: z, home: [rx, rz], fight: false, wakeT: 0 }];
    return b;
  }
  updateAreaBoss(dt) {
    if (!this.area || this.area.kind !== 'field') return; for (const AB of [...this.areaBosses]) if (AB.boss && !AB.boss.dead) this.updateAreaBossOf(AB, dt);
  }
  updateAreaBossOf(AB, dt) {
    const b = AB.boss, p = this.player, d = Math.hypot(p.x - AB.home[0], p.z - AB.home[1]);
    // on its own ground (v0.5.3) it wakes as soon as someone comes in through the gate, and gives up once they are well out
    const G = AB.zone.ground, wakeD = G ? G.r - 2 : 26, gone = G ? G.r + 14 : 80;
    if (!AB.fight) { if (!p.dead && !this.cutscene && !this.duel && !this.inTower && d < wakeD && Math.abs(p.y - b.y) < 12) this.startAreaBossFight(AB); return; }
    if (AB.wakeT > 0) { AB.wakeT -= dt; if (AB.wakeT <= 0 && b.state === 'dormant') b.wake(); }
    if (p.dead || d > gone || this.inTower) this.resetAreaBoss(AB);
  }
  startAreaBossFight(AB = this.areaBoss) {
    const b = AB.boss, fb = b.fb; AB.fight = true; AB.wakeT = 1.6;
    b.face = b.angleTo(this.player);
    b.anim.play(b.roarAnim(), { windup: 0.35, active: 1.0, recover: 0.3 }); this.audio.play('roar'); this.shake(0.4);
    this.ui.bossIntro(fb.name, fb.title, this.floorDef.fieldName || this.floorDef.title); this.audio.music('boss'); this.ui.bossBar(b);
    this.msg('system', `《${fb.name}》が目を覚ました！`);
  }
  // the player ran away (or fell): the boss goes back to its lair whole again
  resetAreaBoss(AB = this.areaBoss) {
    if (!AB) return; const b = AB.boss, z = AB.zone;
    AB.fight = false; this.ui.bossBar(null);
    for (const e of this.enemies) if (!e.dead && e.minion) { e.dead = true; e.remove = true; }
    if (b && !b.dead) { if (b.tele) { this.fx.removeTelegraph(b.tele); b.tele = null; } this.fx.deathMotes(new THREE.Vector3(b.x, b.y + 1, b.z), '#bfeaff', 40, 1.5); b.dead = true; b.remove = true; }
    this.dropAreaBoss(AB);
    if (!this.player.dead) { this.ui.toast(`《${z.areaBoss.name}》は巣へ戻っていった`); this.audio.music('field'); }
    this.spawnAreaBoss(z);
  }
  onAreaBossDefeated(b) {
    const s = this.save, fb = b.fb, AB = this.areaBosses.find((q) => q.boss === b);
    if (AB) { AB.fight = false; AB.boss = null; this.dropAreaBoss(AB); }
    s.flags.areaBoss = s.flags.areaBoss || {}; s.flags.areaBoss[fb.id] = s.playTime;
    s.flags.areaBossKills = s.flags.areaBossKills || {}; s.flags.areaBossKills[fb.id] = (s.flags.areaBossKills[fb.id] || 0) + 1;
    this.slowmo(1.2, 0.3); this.audio.music(null); this.audio.play('victory'); this.ui.bossBar(null);
    for (const e of this.enemies) if (e !== b && !e.dead && e.minion) e.die();
    // one named piece the first time (a rare find after that, v0.12), a gem and the floor's materials
    const gear = this.bossGear(s.flags.areaBossKills[fb.id] === 1, fb.drops, new RNG(Math.floor(Math.random() * 1e9)));
    if (!this.pending) this.pending = { exp: 0, cr: 0, items: {}, kills: 0, gear: [] };
    const add = (id, n) => { s.inv[id] = (s.inv[id] || 0) + n; this.pending.items[id] = (this.pending.items[id] || 0) + n; };
    add('gem', 1); for (let i = 0; i < 2; i++) add(pick(MAT_BY_TIER[tierOfFloor(this.floorN)]), 2);
    this.pending.gear = [...(this.pending.gear || []), ...gear]; this.pending.boss = true;
    this.ui.toast(`《${fb.name}》を討伐！（約${Math.round((fb.respawn || 1800) / 60)}分後に再び現れる）`, 'good');
    this.msg('system', `${fb.name}を討伐。${gear.length ? `${gear.map((g) => g.name).join('、')} を入手。` : '装備は落とさなかった。'}`);
    this.saveGame();
    setTimeout(() => { if (this.area && this.area.kind === 'field' && !this.bossFight) this.audio.music(this.inTower ? 'dungeon' : 'field'); }, 2600);
  }
  spawnChests() {
    const spots = this.area.chestSpots || [];
    spots.forEach((s, i) => {
      const key = `${this.floorN}:${this.area.chestNS || this.area.kind}:${i}`;
      if (this.save.chests[key]) return;
      const g = new THREE.Group(), K = chestParts(), base = new THREE.Mesh(K.base, K.mat), lid = new THREE.Mesh(K.lid, K.mat); lid.position.y = 0.72; base.add(new THREE.Mesh(K.baseHull, K.ink)); lid.add(new THREE.Mesh(K.lidHull, K.ink)); g.add(base, lid);
      const y = this.area.heightAt(s[0], s[1], s[2]); g.position.set(s[0], y, s[1]); g.rotation.y = rand(0, 6);
      this.world.add(g);
      this.chests.push({ key, pos: [s[0], s[1]], y, mesh: g, lid, opened: false, lab: s[2] !== undefined }); // (the labyrinth's spots carry their storey's height)
    });
  }
  spawnBeacons() {
    const spots = this.area.beaconSpots; if (this.floorN !== 3 || !spots) return;
    [0, 1, 2].forEach((i) => {
      const [x, z] = spots[i]; const key = '3:' + i;
      const g = wardenLamp(i); // (v0.18: a lamp of the forest wardens)
      const fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex(), color: 0xffa040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); fire.position.y = 1.98; fire.scale.setScalar(0.95); fire.visible = !!this.save.beacons[key]; g.add(fire); if (fire.visible) g.userData.lit(true);
      g.position.set(x, this.area.heightAt(x, z), z); this.world.add(g);
      this.area.col.addCircle(x, z, 0.9);
      this.beacons.push({ key, pos: [x, z], mesh: g, fire, lit: !!this.save.beacons[key] });
    });
  }
  addProjectile(p) { this.projectiles.push(p); }
  // something thrown from a height at whoever is meant (v0.18): o = { kind, at, y, speed, dmg, lead (seconds), ail, heavy }
  throwFrom(e, o) { const p = o.at, x = p.x + (p.vx || 0) * (o.lead || 0) * 4, z = p.z + (p.vz || 0) * (o.lead || 0) * 4, x0 = o.x ?? e.x, z0 = o.z ?? e.z, d = Math.max(0.6, Math.hypot(x - x0, z - z0)), ang = (o.ang ?? Math.atan2(x - x0, z - z0)) + (o.off || 0), q = new Projectile(this, { kind: o.kind, x: x0, y: o.y, z: z0, ang, speed: o.speed, vy: (p.y + 0.95 - o.y) / (d / o.speed), dmg: e.atk * o.dmg, owner: e, ail: o.ail, heavy: o.heavy, knock: o.knock }); this.addProjectile(q); return q; }
  addStampede(o) { const S = new Stampede(this, o); this.stampedes.push(S); return S; } // (v0.15: a run of bulls, herd.js)
  addHazard(h) { h.t = 0; h.hit = false; if (h.type === 'burst') h.state = 'wait'; this.hazards.push(h); }
  addGhost(g) { this.ghosts.push(g); }
  // ======================================================================= combat hooks
  hitstop(t) { this.hitstopT = Math.max(this.hitstopT, t); }
  slowmo(t, s) { this.slowT = t; this.slowScale = s; }
  shake(a) { this.cam.shake(a); }
  popText(actor, text, kind, lift = 0) { this.ui.overlay.pop(actor.x, actor.y + (actor.height || 1.6) * 0.9 + 0.3 + lift, actor.z, text, kind); }
  nearestEnemy(from, maxD) { let best = null, bd = maxD; for (const e of this.enemies) { if (e.dead || e.state === 'dormant' || e.state === 'lurk' || Math.abs(e.y - from.y) > 3) continue; const d = from.distTo(e) - e.radius; if (d < bd && this.clearLine(from, e)) { bd = d; best = e; } } return best; }
  attackBusy(e) { if (e.isBoss) return false; let n = 0; for (const o of this.enemies) if (o !== e && !o.dead && (o.state === 'windup' || o.state === 'active')) n++; return n >= (this.floorN >= 3 ? 3 : 2); }
  // v0.11: the tall grass: which patches are drawn, who parts it, and its rustle around the player
  updateTall(dt) {
    const p = this.player, hall = this.inTower && this.area.lab && this.area.lab.tall; if (this.area.tall) this.area.tall.group.visible = !this.inTower; // (v0.14: some grows in the guardian's hall as well)
    const T = this.inTower ? hall : this.area.tall; if (!T || (hall && Math.abs(p.y - this.area.lab.arena.y) > 6)) return;
    const near = []; for (const e of this.enemies) if (!e.dead && !e.gone && Math.hypot(e.x - p.x, e.z - p.z) < 26 && T.at(e.x, e.z) > 0) near.push(e); near.sort((a, b) => a.distTo(p) - b.distTo(p));
    T.update(p.x, p.z, [p, ...near]);
    if (p.speed > 1 && T.at(p.x, p.z) > 0.3) { this.grassT = (this.grassT || 0) - dt * Math.min(1.6, p.speed / 4); if (this.grassT <= 0) { this.grassT = 0.42; this.audio.play('rustle', { vol: 0.22, rate: rand(0.95, 1.25) }); if (Math.random() < 0.5) this.fx.leaves(new THREE.Vector3(p.x, p.y + 0.9, p.z), 2, 0.4); } }
  }
  // v0.18: the forest of the tree king: the trees that are awake, the shafts of light, the lamps of the wardens that calm the trees
  updateGrove(dt) {
    const A = this.area, W = A && A.walkers, p = this.player; if (!W) return; W.group.visible = !this.inTower; if (this.inTower) for (const w of W.list) W.halt(w, this); else W.update(dt, this, this.beacons.filter((b) => b.lit).map((b) => b.pos));
    if (A.shafts) A.shafts.update(dt, p.x, p.z, this.inTower ? 0 : 1);
  }
  onTreeWakes() { if (this.save.flags.treeWoke) return; this.save.flags.treeWoke = true; this.ui.toast('道のわきの大木が、根を引き抜いて動き出した！', 'warn'); this.msg('system', '森の奥の木は、近づく者に気づくと道へ歩み出て枝を振るう。地面の印の外へ出るか、振り終わるのを待って通り抜けよう。幹はとても硬く、どんな攻撃も1しか通らない。樹守の灯籠に火がともれば、そのまわりの木は静かになる。'); }
  // a wolf leaps out of it
  onAmbush(e) {
    const W = { thorn_viper: ['落ち葉の下からソーン・バイパーが飛び出した！', 'viperSeen', '落ち葉のかたまりが動いたら、下にヘビがいる。離れて待つか、先に近づく前に身構えよう。'], bark_spider: ['樹の幹からバーク・スパイダーが落ちてきた！', 'spiderSeen', '幹に樹皮そっくりのクモが張り付いていることがある。真下を通らず回り込むか、跳び上がって先に打ち落とそう。'], root_snake: ['床の根がルート・スネークに変わった！', 'rootSeen', '床の根にまぎれたヘビは、足元に来た者を縛る。根のそばを通るときは気をつけよう。動けなくなったら、移動や回避のキーを何度も押すと早くほどける。'] }[e && e.kindId];
    if (W) { this.ui.toast(W[0], 'warn'); if (!this.save.flags[W[1]]) { this.save.flags[W[1]] = true; this.msg('system', W[2]); } return; }
    const hop = e && e.kindId === 'grass_rabbit'; this.ui.toast(hop ? '草むらからグラス・ラビットが跳び出してきた！' : '草むらから狼が飛びかかってきた！', 'warn'); if (hop) return; if (!this.save.flags.ambushed) { this.save.flags.ambushed = true; this.msg('system', '背の高い草むらには狼が潜んでいる。草が不自然に揺れたら、身構えよう。'); } }
  onAggro(e) { if (e.elite || e.isElite) this.ui.toast(`強敵《${e.name}》が現れた！`, 'warn'); }
  onPlayerHit(e) { this.lastPlayerHit = this.time; }
  onEnemyKilled(e) {
    const s = this.save;
    const lvGap = this.player.stats.level - e.lv; const expMul = lvGap > 6 ? 0.25 : lvGap > 3 ? 0.6 : 1;
    const gb = 1 + guildBonus(s); const exp = Math.max(1, Math.round(e.exp * expMul * gb)), cr = Math.round(e.cr * gb);
    s.cr += cr; s.kills[e.kindId] = (s.kills[e.kindId] || 0) + 1;
    const lvBefore = s.level; const up = addExp(s, exp);
    const drops = {};
    if (!e.isBoss) {
      const luck = 1 + (this.player.stats.drop || 0); // LUK raises the drop rate
      for (const [id, rate] of e.kind.drops || []) if (Math.random() < rate * luck) drops[id] = (drops[id] || 0) + 1;
      if (this.floorDef.generated && Math.random() < 0.35 * luck) { const mats = MAT_BY_TIER[tierOfFloor(this.floorN)]; const m = pick(mats); drops[m] = (drops[m] || 0) + 1; }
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
    if (e.isAreaBoss) this.onAreaBossDefeated(e);
    else if (e.isBoss) this.onBossDefeated(e);
    if (e.isElite) this.ui.toast(`強敵《${e.name}》を撃破！`, 'good');
    bus.emit('kill', e);
  }
  onLevelUp(from, to) {
    const p = this.player; p.recompute(); p.hp = p.stats.maxHp;
    this.fx.levelUp(new THREE.Vector3(p.x, p.y, p.z)); this.audio.play('levelup');
    this.ui.levelUp(to, (to - from) * 3, to - from); this.msg('system', `レベル${to}に上がった。ステータスポイント+${(to - from) * 3}、スキルポイント+${to - from}`);
    setTimeout(() => this.checkUniques(), 1800);
  }
  // ---- unique skills (v0.6): unlocked once their hidden condition is met; announced once, then shown in the skill menu.
  // One a player (v0.15.1): the first whose condition is met; after that no other unlocks
  checkUniques() {
    if (!this.running || !this.player || !this.save) return;
    const u = uniquesMet(this.save)[0]; if (u) this.unlockUnique(u.id);
  }
  // 神聖剣 (v0.6.1): the set's strength follows the highest floor reached; it is handed over when the skill unlocks
  holyFloor() { return Math.max(this.save.unlocked || 1, this.floorN || 1); }
  syncHoly() { const s = this.save; if (!s) return; let up = false; for (const g of s.gear) if (g.wtype === 'holy' && syncHoly(g, this.holyFloor())) up = true; if (up && this.player) { this.player.recompute(); this.player.lookDirty = true; } }
  unlockUnique(id) {
    const s = this.save, u = UNIQUE_BY_ID[id]; if (!u || uniquesHeld(s).length) return false; // (one a player)
    s.uniques = s.uniques || {}; s.uniques[id] = { at: Date.now(), floor: this.floorN };
    if (id === 'holy' && !s.gear.some((g) => g.wtype === 'holy')) s.gear.push(genHoly(this.holyFloor()));
    const p = this.player; p.recompute(); this.ui.skillEls = null;
    this.audio.play('quest'); this.audio.play('levelup', { vol: 0.6, rate: 0.8 }); this.ui.flash('#fff2c8', 0.5);
    if (p) this.fx.levelUp(new THREE.Vector3(p.x, p.y, p.z));
    this.ui.uniqueBanner(u.name);
    this.msg('system', `ユニークスキル《${u.name}》が解放された。${u.desc}${id === 'dual' ? '（装備画面で片手直剣を2本選ぶと、選んだ順に右手・左手に持つ。二刀流のスキルツリーはスキルメニューに表示される）' : id === 'holy' ? '（〈〈神聖剣〉〉セイクリッド・オースを手に入れた。装備画面の武器から装備できる。剣と盾が一対のため、盾の枠は使わない。強さは到達した最も高い層に合わせて上がる）' : ''}ユニークスキルは1人に1つだけで、ほかのユニークスキルはもう解放されない。`);
    setTimeout(() => this.ui.toast(`ユニークスキル《${u.name}》を習得！ スキルメニューに${u.name}のツリーが追加されました`, 'good'), 900);
    this.saveGame(); return true;
  }
  // 体術 (v0.13): taught by the master on floor 3 once the quest is done; its tree then stands in the skill menu, and two skill
  // slots of its own beside the four (v0.16)
  learnMartialArts() {
    const s = this.save, p = this.player; if (!learnMartial(s, this.floorN)) return false;
    p.recompute(); this.ui.skillEls = null; this.audio.play('quest'); this.audio.play('levelup', { vol: 0.6, rate: 0.85 }); this.ui.flash('#d8fff0', 0.45);
    this.fx.levelUp(new THREE.Vector3(p.x, p.y, p.z)); this.ui.uniqueBanner('体術', 'NEW SKILL', '― 新しいスキルを習得 ―');
    this.msg('system', '体術を習得した。頭突き、左右の拳、左右の蹴りの5つの基本技が使える。体術専用のスキルスロットが2つ増えたので、Esc → STATUS → Skills の「体術」で技をセットして使おう（初期設定では5・6キー）。武器を納めたままでも使えるが、武器を構えている手では殴れない。');
    setTimeout(() => this.ui.toast('体術を習得！ 体術のツリーと、専用のスキルスロット2つが追加されました', 'good'), 900);
    this.saveGame(); return true;
  }
  async talkMaster(o) {
    const s = this.save, q = s.quests.s3_4;
    if (q && q.state === 'ready') return this.completeQuest('s3_4');
    if (q && q.state === 'done') { if (!martialOn(s)) { await this.runScene('hakuTeach'); this.learnMartialArts(); return; } return o.say(pick(['型は身体で覚えるものよ。武器を納めて、一から打ってみい。', '得物を握った手では殴れぬ。空いた手と足、それに額を使え。', '大物ほど、同じ武器の太刀筋に慣れてくるもの。そこへ拳や蹴りを混ぜてやるのよ。']), 4.5); }
    if (!s.flags.hakuIntro) { s.flags.hakuIntro = true; await this.runScene('hakuIntro'); }
    if (q) return o.say(`リスどもは「木漏れ日の小径」のあたりにおる。書はまだ見つからぬか。（${q.n || 0}/${this.questDef('s3_4').obj.n}）`, 4.5);
    const k = await this.ui.choice('師範ハクエンの頼み', '「ナッツ・スクワレルを8匹こらしめ、さらわれた《型の書》を取り返してくれぬか。礼に、わしの体術を教えよう」　― 達成すると体術を習得できる', ['引き受ける', 'やめておく']);
    if (k === 0) { this.startQuest('s3_4'); o.say('頼んだぞ。無理はするでない。', 3.5); }
  }
  // ======================================================================= quests
  ensureQuests() {
    const s = this.save; if (!s) return;
    if (!s.quests.m1_1 && !s.flags.introDone) { /* started by opening scene */ }
    if (this.floorN > LAST_STORY_FLOOR || (s.floor > LAST_STORY_FLOOR)) {
      const n = this.floorN || s.floor; const gq = genQuests(n, getFloor(n));
      for (const id in gq) QUESTS[id] = gq[id];
      // the floor's main chain starts with the scouting quest (older saves that already hold the guardian quest keep it)
      const sid = 'g' + n + '_scout', bid = 'g' + n + '_boss';
      if (!s.cleared.includes(n) && (s.cleared.includes(n - 1) || n === 4) && !s.quests[sid] && !s.quests[bid]) s.quests[sid] = { state: 'active', n: 0 };
    }
  }
  questDef(id) {
    if (!QUESTS[id] && /^g(\d+)_/.test(id)) { const n = Number(id.match(/^g(\d+)_/)[1]); Object.assign(QUESTS, genQuests(n, getFloor(n))); }
    if (!QUESTS[id] && /^k(\d+)_/.test(id)) { const n = Number(id.match(/^k(\d+)_/)[1]); Object.assign(QUESTS, royalBounties(n, getFloor(n))); }
    return QUESTS[id];
  }
  royalBountyIds(n = this.floorN) { const ids = ['a', 'b', 'c'].map((k) => 'k' + n + '_' + k); return ids.filter((id) => this.questDef(id)); }
  startQuest(id) { const q = this.questDef(id); if (!q || this.save.quests[id]) return; this.save.quests[id] = { state: 'active', n: 0 }; this.ui.toast(`クエスト受注：${q.title}`, 'quest'); if (q.obj.type === 'boss' && q.floor === this.floorN && this.area && this.area.kind === 'field') { this.updateTowerSeal(); setTimeout(() => { this.ui.toast('迷宮楼の封印が解けた！', 'good'); this.msg('system', `${this.floorDef.name}の迷宮楼の封印が解けた。`); }, 1600); } this.msg('quest', `クエスト「${q.title}」を受注した。`); this.audio.play('quest'); if (q.hint) setTimeout(() => this.ui.hint(q.hint), 1200); this.ui.refreshQuest(); this.questCheckCollect(); }
  activeQuests() { return Object.entries(this.save.quests).filter(([, v]) => v.state === 'active' || v.state === 'ready').map(([id, v]) => ({ id, ...v, def: this.questDef(id) })).filter((q) => q.def); }
  questKill(e) {
    for (const q of this.activeQuests()) {
      if (q.state !== 'active') continue; const o = q.def.obj;
      if (o.type === 'kill' && o.targets.includes(e.kindId) && (q.def.floor === this.floorN || (this.floorN > 3 && !q.def.main && !q.def.royal))) { this.save.quests[q.id].n = Math.min(o.n, (this.save.quests[q.id].n || 0) + 1); if (this.save.quests[q.id].n >= o.n) this.questReady(q.id); }
      if (o.type === 'elite' && (e.isElite || e.isAreaBoss) && q.def.floor === this.floorN && (!o.boss || (e.fb && e.fb.id === o.boss))) { this.save.quests[q.id].n = 1; this.questReady(q.id); }
    }
    this.questCheckCollect(); this.ui.refreshQuest();
  }
  questCheckCollect() { for (const q of this.activeQuests()) { const o = q.def.obj; if (o.type === 'collect') { const have = this.save.inv[o.item] || 0; this.save.quests[q.id].n = Math.min(o.n, have); if (have >= o.n && q.state === 'active') this.questReady(q.id); else if (have < o.n && q.state === 'ready') this.save.quests[q.id].state = 'active'; } } }
  questReady(id) { const st = this.save.quests[id]; if (st.state === 'ready') return; st.state = 'ready'; const q = this.questDef(id); const who = { royal: '王城の書記官', garrd: '鍛冶屋のガルド', elna: 'よろず屋のエルナ', haku: '街の師範ハクエン' }[q.def ? q.def.giver : q.giver] || 'ギルド'; this.ui.toast(`目標達成：${q.title}　${who}に報告しよう`, 'good'); this.audio.play('quest'); }
  completeQuest(id) {
    const q = this.questDef(id), st = this.save.quests[id]; if (!q || !st) return;
    if (q.obj.type === 'collect') { this.save.inv[q.obj.item] -= q.obj.n; if (this.save.inv[q.obj.item] <= 0) delete this.save.inv[q.obj.item]; }
    st.state = 'done';
    const r = q.reward; const s = this.save; const lvBefore = s.level;
    s.cr += r.cr || 0; const up = addExp(s, r.exp || 0);
    for (const k in r.items || {}) s.inv[k] = (s.inv[k] || 0) + r.items[k];
    if (r.renown) this.addRenown(r.renown);
    this.ui.questComplete(q, r); this.audio.play('fanfare'); this.msg('quest', `クエスト「${q.title}」を達成した。（EXP+${r.exp || 0} / ${r.cr || 0}クラウン）`);
    if (up) this.onLevelUp(lvBefore, s.level);
    if (q.next) this.startQuest(q.next);
    this.ui.refreshQuest(); this.saveGame();
    const after = { m1_1: 'afterM1_1', m1_2: 'afterM1_2', m2_1: 'afterM2_1', m2_2: 'afterM2_2' }[id]; if (after) setTimeout(() => this.runScene(after), 400);
    if (id === 's3_4') { s.flags.hakuIntro = true; return this.runScene('hakuTeach').then(() => this.learnMartialArts()); }
  }
  // ======================================================================= boss flow
  startBossFight() {
    const b = this.boss; if (!b || b.dead || this.bossFight) return;
    this.bossFight = { boss: b, t: 0, alone: true, sword: true, shield: true }; // (how it is fought: soloWatch)
    // the doors of the arena swing shut behind the challengers (party members and allies are brought in first)
    const lab = this.area.lab, a = lab.arena, p = this.player; lab.setDoor(lab.bossDoor, false); lab.bossDoor.barrier.material.opacity = 0.55;
    this.audio.play('slam', { vol: 0.6, rate: 0.42 });
    const inside = (m, i) => { if (lab.arenaAt(m.x, m.z, m.y, 1.2)) return; const ang = Math.atan2(p.x - a.x, p.z - a.z) + (i % 2 ? 0.35 : -0.35) * (1 + (i >> 1)); m.x = a.x + Math.sin(ang) * (a.r - 3); m.z = a.z + Math.cos(ang) * (a.r - 3); m.y = a.y; m.target = null; };
    this.party.forEach(inside); this.allies.forEach((m, i) => inside(m, i + 2));
    this.runScene(null, function* (d) {
      const tall = b.height > 7; d.focus(new THREE.Vector3(b.x, b.y, b.z), { dist: tall ? 19 : 14, pitch: tall ? 0.12 : 0.25, height: tall ? 4.2 : 2.5, yaw: d.game.cam.yaw });
      d.music(null); d.sfx('boss_intro');
      yield d.wait(0.6);
      d.game.ui.bossIntro(b.fb.name, b.fb.title, d.game.floorDef.name);
      b.anim.play(b.roarAnim(), { windup: 0.4, active: 1.2, recover: 0.4 }); d.sfx('roar'); d.game.shake(0.4);
      yield d.wait(2.4);
      d.release(); b.wake(); d.music('boss'); d.game.ui.bossBar(b);
      for (const a of d.game.allies) a.fighting = true;
    });
  }
  // the unique skills ask for guardians beaten alone (v0.16.1): nobody beside the player and a shield on at every moment of the
  // fight (its opening scene aside), and for 二刀流 no blow but those of a 片手直剣 (another weapon or 体術 spoils it)
  soloWatch() {
    const F = this.bossFight, S = this.player.stats; if (!F || this.cutscene) return;
    if (this.party.length || this.allies.length) F.alone = false;
    if (!S.hasShield || S.holy) F.shield = false;
  }
  soloBlow(art) { const S = this.player.stats; if (this.bossFight && (art || !S.weapon || S.wtype !== 'sword')) this.bossFight.sword = false; }
  soloWon(F) {
    if (!F || !F.alone) return; const n = this.floorN;
    for (const by of ['sword', 'shield']) if (F[by] && !this.save.solo[by].includes(n)) this.save.solo[by].push(n);
    setTimeout(() => this.checkUniques(), 4200); // (after the victory pose)
  }
  onBossPhase(b, text) { this.ui.toast(text || `${b.name}が怒り狂っている！`, 'warn'); this.audio.music('boss2'); }
  bossGear(first, set, rng, luck = 0) {
    const L = this.player.stats.drop || 0; if (!first && Math.random() >= DROP_RATE.again * (1 + L)) return [];
    let iv = rollIV(rng, L + luck); if (first) iv = Math.max(iv, rollIV(rng, 0, 50)); // v5: hidden individual value (LUK helps); the first one is never a poor one
    const it = genBossDrop(this.floorN, set, iv, rng); this.save.gear.push(it); return [it];
  }
  onBossDefeated(b) {
    const s = this.save, n = this.floorN, first = !s.cleared.includes(n);
    this.soloWatch(); this.soloWon(this.bossFight);
    this.bossFight = null; // the fight is over: the light pillar can be used, the objective points to it
    this.slowmo(1.4, 0.3); this.audio.music(null); this.audio.play('victory');
    this.ui.bossBar(null); for (const S of this.stampedes || []) S.end();
    for (const e of this.enemies) if (e !== b && !e.dead && e.minion) e.die();
    // equipment drops (bosses only)
    const rng = new RNG(Math.floor(Math.random() * 1e9));
    // v0.12: one piece for sure the first time, a rare find after that
    const gear = this.bossGear(first, b.fb.drops, rng, b.fb.echo ? 0 : 0.15);
    this.msg('system', `${b.fb.name}を討伐。${gear.length ? `装備 ${gear.map((g) => g.name).join('、')} を入手。` : '装備は落とさなかった。'}`);
    s.inv.gem = (s.inv.gem || 0) + (first ? 2 : 1);
    if (first && n <= LAST_STORY_FLOOR) s.inv.memory = (s.inv.memory || 0) + 1;
    const mats = MAT_BY_TIER[tierOfFloor(n)]; const m = pick(mats); s.inv[m] = (s.inv[m] || 0) + 3;
    if (!this.pending) this.pending = { exp: 0, cr: 0, items: {}, kills: 0, gear: [] };
    this.pending.gear = gear; this.pending.items.gem = (this.pending.items.gem || 0) + (first ? 2 : 1); this.pending.items[m] = (this.pending.items[m] || 0) + 3; this.pending.boss = true;
    if (first) { s.cleared.push(n); s.unlocked = Math.max(s.unlocked, Math.min(MAX_FLOOR, n + 1)); this.syncHoly(); s.skillPoints += 2; this.ui.toast('ボス初討伐ボーナス：スキルポイント +2', 'good'); }
    const bossQ = { 1: 'm1_3', 2: 'm2_3', 3: 'm3_3' }[n] || ('g' + n + '_boss');
    for (const id of Object.keys(QUESTS)) { const q = QUESTS[id]; if (q.main && q.floor === n && id !== bossQ && (!this.save.quests[id] || this.save.quests[id].state !== 'done')) { this.save.quests[id] = { state: 'done', n: q.obj.n || 1 }; } }
    if (!this.save.quests[bossQ] || this.save.quests[bossQ].state !== 'done') { this.save.quests[bossQ] = { state: 'active', n: 0 }; this.questDef(bossQ); this.save.quests[bossQ].n = 1; this.completeQuest(bossQ); }
    // the doors open again and a pillar of light rises in the middle of the arena: the way up to the next floor
    const lab = this.area.lab; if (lab) { lab.setDoor(lab.bossDoor, true); lab.bossDoor.barrier.material.opacity = 0; if (!this.stairs) { const a = lab.arena; this.spawnStairs(a.x, a.z, a.y); } }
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
  spawnStairs(x, z, y = 0) {
    const g = new THREE.Group(), A = this.area, hb = A.ceilY ? Math.max(30, A.ceilY - y) : 60;
    const portal = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), new THREE.MeshBasicMaterial({ map: this.R && this.ui.portalTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe9a0, side: THREE.DoubleSide }));
    portal.rotation.x = -Math.PI / 2; portal.position.y = 0.1; g.add(portal);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, hb, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.position.y = hb / 2; g.add(beam);
    g.position.set(x, y, z); this.world.add(g);
    this.stairs = { pos: [x, z], y, mesh: g, portal, beam };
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
    if (this.duel) this.endDuel(null, true);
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
  // indoors: can the player see a point at standing height (y = its floor)? Walls, floors and tall furniture block; outdoors always true
  canSee(x, y, z) {
    const p = this.player, A = this.area; if (!p || !A || !A.col || !A.roomAt || !A.roomAt(p.x, p.z)) return true;
    const ey = p.y + 1.4, dx = x - p.x, dy = y - p.y, dz = z - p.z, L = Math.hypot(dx, dy, dz);
    return L < 0.6 || A.col.raycast(p.x, ey, p.z, dx / L, dy / L, dz / L, L) >= L - 0.4;
  }
  // v0.12: can a blow (or a look) get from one actor to another? No, with a wall between them: the line between their
  // chests and one on either side of it are all blocked (so standing at the edge of a corner does not hide anyone)
  clearLine(a, b) {
    const col = this.area && this.area.col; if (!col || !col.walled) return true;
    const h = (q) => q.y + Math.min(1.3, (q.height || 1.6) * 0.6), ya = h(a), yb = h(b), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); if (l < 0.3) return true;
    const sx = -dz / l * 0.3, sz = dx / l * 0.3;
    for (const k of [0, 1, -1]) if (!col.walled(a.x + sx * k, ya, a.z + sz * k, b.x + sx * k, yb, b.z + sz * k)) return true;
    return false;
  }
  // who fights beside the player (慣れ, v0.12): the companions and a story fight's allies. (Other players, once the game is
  // played online, are to be counted here as well)
  matesNear(b) { let n = 0; for (const l of [this.party, this.allies]) for (const a of l) if (!a.dead && Math.hypot(a.x - b.x, a.z - b.z) < 45) n++; return n; }
  // is a monster behind a wall as the camera sees it? (its name and HP are not drawn then) Asked again every 0.12 s
  hiddenFromCam(e) {
    if (e._hidT > this.time) return e._hid;
    const col = this.area && this.area.col, c = this.R.camera.position; e._hidT = this.time + 0.12;
    return (e._hid = !!(col && col.walled) && [0.85, 0.4].every((k) => col.walled(c.x, c.y, c.z, e.x, e.y + e.height * k, e.z)));
  }
  findInteract() {
    const p = this.player; if (!p || p.dead || this.cutscene) return null;
    let best = null, bd = 1e9;
    const cand = (obj, pos, r, label, prompt, bias = 0, y) => { if (y !== undefined && Math.abs(y - p.y) > 2.4) return; const d = Math.hypot(pos[0] - p.x, pos[1] - p.z); if (d < r && d + bias < bd) { bd = d + bias; best = { obj, label, prompt }; } }; // y: not through a floor
    // service NPCs (guild, smith, shop...) win over wandering adventurers standing nearby
    for (const n of this.npcs) if (n.interactable && this.canSee(n.x, n.y, n.z)) cand(n, [n.x, n.z], n.talkR, n.name, '話す', n.role === 'folk' ? 2 : 0, n.y);
    const verb = { crystal: '触れる', warp: '転移する', labgate: '開ける', bossdoor: '開ける', descend: '下の層へ戻る', arena: '決闘する', bed: '休む', books: '読む', warmap: '見る' };
    const lab = this.area.lab;
    for (const it of this.area.interact || []) {
      if (it.type === 'arena' && this.duel) continue;
      if (it.type === 'labgate' && lab && lab.gate.want) continue; // already open
      if (it.type === 'bossdoor' && lab && (lab.bossDoor.want || this.bossFight)) continue;
      if (it.type === 'descend' && this.floorN <= 1) continue;
      cand(it, it.pos, it.r, it.label, verb[it.type] || '調べる', 0, it.y);
    }
    for (const c of this.chests) if (!c.opened) cand(c, c.pos, 2.2, '宝箱', '開ける', 0, c.y);
    for (const b of this.beacons) if (!b.lit) cand(b, b.pos, 2.8, '樹守の灯籠', '火を灯す');
    if (this.stairs && !this.bossFight) cand({ type: 'stairs' }, this.stairs.pos, 3, this.floorN < MAX_FLOOR ? `第${this.floorN + 1}層へ続く光` : '頂の光', '昇る', 0, this.stairs.y);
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
        case 'guard': { const A = this.area; const dir = dirName(A.lay, A.tower[0] - A.townCenter[0], A.tower[1] - A.townCenter[1]); return o.say(this.towerFound() && this.towerLocked() ? '迷宮楼は封印されているそうだ。ギルドのメインクエストを進めれば、封印は解けるだろう。' : this.towerFound() ? pick(['ここは安全だ。ゆっくり休むといい。', '街から離れるほど魔物は強くなる。気をつけろ。', '迷宮楼の中は入り組んだ迷路で、階段で上へ登っていく造りだそうだ。', '迷宮楼には屋根がない。てっぺんは上の層の大地まで届いているらしい。']) : `迷宮楼は街の${dir}の方角にあるという噂だ。近づかないと姿が見えないらしい。`, 3.8); }
        case 'castle': return o.say(pick([`ここは${this.area.countryName || '王国'}の王城だ。許可なき者は通せない。`, '正門の外は魔物の領域だ。国の中にいる限りは安全だぞ。', '陛下は塔を登る冒険者たちに期待しておられる。']), 3.8);
        case 'priest': return this.bless(o);
        case 'trainer': this.duelVenue = 'train'; return this.ui.openDuel();
        case 'master': return this.talkMaster(o);
        case 'colo': this.duelVenue = 'colo'; if (!s.flags.coloIntro) { s.flags.coloIntro = true; o.say('ようこそ、コロシアムへ！ 砂場での決闘なら、満員の観客が見届けてくれますよ。', 3.5); return new Promise((r) => setTimeout(r, 900)).then(() => this.ui.openDuel()); } return this.ui.openDuel();
        case 'royal': if (!s.flags.royalIntro) { s.flags.royalIntro = true; return this.runScene('royalIntro').then(() => this.ui.menus.openRoyal()); } return this.ui.menus.openRoyal();
        case 'food': return this.ui.menus.openFood(o.vendor);
        case 'coach': return this.ui.menus.openCoach(o.station);
        case 'vshop': return this.ui.openShop();
        case 'elder': return o.say(pick([`ようこそ、${o.village}へ。旅の剣士殿、ゆっくりしていきなされ。`, '村の柵の内側には魔物も寄りつかん。疲れたら休んでいくとよい。', '迷宮楼は近くまで行かんと姿を現さんそうじゃ。', `この層の空のずっと上には、また別の大地が浮かんでおるという。`]), 4);
        case 'villager': return o.say(pick(['こんにちは！ 旅の人？', '畑の向こうは魔物が出るから気をつけてね', `${o.village}は小さいけど、いいところだよ`, '行商人さんの品物、けっこう掘り出し物があるんだって']), 3);
        default: return o.say(pick(['こんにちは！', 'がんばろうね！', 'あなたも攻略組？', 'パリィのコツ、教えてほしいな', '塔の上、早く見てみたい！']), 3);
      }
    }
    switch (o.type) {
      case 'gate': return this.ui.openGate();
      case 'board': return this.ui.openGuild('board');
      case 'books': return this.readChronicle();
      case 'warmap': this.ui.toast('ギルドの攻略地図を広げた。', ''); return this.ui.menus.openPopup('map', true);
      case 'bed': return this.ui.choice('宿屋の客室', 'ふかふかのベッドだ。ひと眠りしていこうか？', ['休む（HP全回復・セーブ）', 'やめる']).then((k) => { if (k === 0) this.ui.menus.rest(); });
      case 'labgate': return this.openTowerGate();
      case 'bossdoor': return this.openBossDoor();
      case 'warp': return this.towerWarp();
      case 'descend': return this.descendFloor();
      case 'arena': this.duelVenue = 'train'; return this.ui.openDuel();
      case 'royal': return this.ui.menus.openRoyal();
      case 'coach': return this.ui.menus.openCoach(o.station);
      case 'crystal': { const p = this.player; p.hp = p.stats.maxHp; this.fx.heal(new THREE.Vector3(p.x, p.y, p.z)); this.audio.play('heal'); this.saveGame(); this.ui.toast('安息の結晶に触れた。HPが全回復し、記録された。', 'good'); return; }
      case 'stairs': return this.nextFloor();
    }
    if (o.lid) return this.openChest(o);
    if (o.fire) return this.lightBeacon(o);
  }
  // the guild's chronicle (v2.11): page through it at the lectern in the archive upstairs
  async readChronicle() {
    const pages = chroniclePages(this.floorDef, styleOf(this.floorDef));
    for (let i = 0; i < pages.length;) {
      const last = i === pages.length - 1, k = await this.ui.choice(`ギルドの記録　${pages[i][0]}`, pages[i][1], last ? ['最初から読む', '閉じる'] : ['次のページ', '閉じる']);
      if (k !== 0) return; i = last ? 0 : i + 1;
    }
  }
  // ---------------------------------------------------------------- the kingdom (v2.9): renown, coach line
  renownRank() { return renownRank(this.save.kingdom.renown); }
  addRenown(n) {
    const k = this.save.kingdom; const before = renownRank(k.renown); k.renown += n; const after = renownRank(k.renown);
    this.ui.toast(`王国の名声 +${n}（${k.renown}）`, 'good');
    for (let r = before + 1; r <= after; r++) {
      const R = RENOWN_RANKS[r], rw = R.reward || {};
      this.save.cr += rw.cr || 0; for (const id in rw.items || {}) this.save.inv[id] = (this.save.inv[id] || 0) + rw.items[id];
      setTimeout(() => { this.ui.toast(`名声の称号「${R.name}」を授かった！　${R.perk}`, 'quest'); this.audio.play('fanfare'); }, 900);
      this.msg('system', `王国より称号「${R.name}」を授かった。${R.perk}${rw.cr ? `（褒賞 ${rw.cr}クラウン）` : ''}`);
    }
  }
  shopDiscount() { return [0, 0, 0.05, 0.1, 0.15, 0.2][this.renownRank()] || 0; }
  priceOf(base) { return Math.max(1, Math.round(base * (1 - this.shopDiscount()))); }
  coachFare() { return this.renownRank() >= 1 ? 0 : COACH_FARE; }
  coachTo(i) {
    const st = (this.area.stations || [])[i]; if (!st) return;
    const fare = this.coachFare(); if (this.save.cr < fare) { this.ui.toast('クラウンが足りません', 'warn'); return; }
    this.save.cr -= fare;
    this.ui.fade(1, () => {
      const p = this.player; const [x, z] = this.area.col.resolve(st.drop[0], st.drop[1], p.radius);
      p.x = x; p.z = z; p.vx = p.vz = 0; p.face = Math.atan2(st.face[0] - st.pos[0], st.face[1] - st.pos[1]); p.state = 'move'; p.sprinting = false;
      for (const m of this.party) { const a = p.face + Math.PI + (m.slot ? 0.75 : -0.75); const [mx, mz] = this.area.col.resolve(x + Math.sin(a) * 2.4, z + Math.cos(a) * 2.4, m.radius); m.x = mx; m.z = mz; m.target = null; }
      this.cam.yaw = p.face + Math.PI; this.cam.inited = false; this.audio.play('step', { vol: 0.5, rate: 0.7 });
      setTimeout(() => { this.ui.fade(0); this.ui.toast(`乗合馬車で「${st.name}」に着いた${fare ? `（運賃 ${fare}クラウン）` : ''}`); }, 350);
    });
  }
  bless(o) {
    const p = this.player; p.hp = p.stats.maxHp;
    const cur = p.buffs.atk; if (!cur || cur.amount <= 0.1) p.buffs.atk = { amount: 0.1, t: 300, name: '祝福' };
    p.recompute(); this.fx.heal(new THREE.Vector3(p.x, p.y, p.z)); this.audio.play('heal');
    o.say('剣の道に光あれ。（HP全回復・攻撃+10% 5分）', 3.5);
  }
  // ---------------------------------------------------------------- duel (town arena)
  arenaPos() { const a = this.area && this.area.interact && this.area.interact.find((i) => i.type === 'arena'); return a ? a.pos : null; }
  // v3.0: two venues: the training ground of the old town, and the colosseum (asked at its gate, or when the player is near it)
  duelVenueNow() { const K = this.area && this.area.colo, p = this.player; if (!K) return 'train'; if (this.duelVenue) return this.duelVenue; return p && Math.hypot(p.x - K.x, p.z - K.z) < 80 ? 'colo' : 'train'; }
  startDuel(o) {
    const A = this.area, K = A && A.colo, colo = !!K && this.duelVenueNow() === 'colo'; this.duelVenue = null;
    const c = colo ? K.c : this.arenaPos(); if (!c || this.duel || A.kind !== 'field') { this.ui.toast('決闘は国の訓練場かコロシアムで行えます'); return; }
    const p = this.player, S = p.stats;
    const ps = colo ? K.duelStart[1] : [c[0], c[1] + 4.5], es = colo ? K.duelStart[0] : [c[0], c[1] - 4.5];
    p.x = ps[0]; p.z = ps[1]; p.y = A.heightAt(p.x, p.z); p.face = Math.atan2(es[0] - ps[0], es[1] - ps[1]); p.hp = S.maxHp; p.vx = p.vz = 0;
    const kind = { name: o.name, cast: o.cast, hp: 100, atk: 10, def: 5, speed: o.speed || 4.6, radius: 0.5, aggro: 30, poise: 4, exp: 0, cr: 0, drops: [], attacks: o.attacks || DUEL_ATTACKS, scale: o.scale || 1 };
    const lv = Math.max(1, Math.min(MAX_LEVEL, this.save.level + (o.lvOff || 0)));
    const e = this.spawnEnemy(kind, lv, es[0], es[1], { id: 'duel', y: A.heightAt(es[0], es[1]) });
    e.duelist = true; e.face = p.face + Math.PI; e.home = [c[0], c[1]];
    e.maxHp = e.hp = Math.round(S.maxHp * (o.hpMul || 2.0) + S.atk * 6); e.def = Math.round(S.atk * 0.12);
    e.atk = Math.max(4, S.maxHp * (o.atkMul || 0.085) * (defK(lv) + S.def) / defK(lv));
    this.duel = { opp: e, def: o, t: 0, c, venue: colo ? 'colo' : 'train', watch: colo ? K.watch : null };
    // party members are not part of the duel: they step outside the arena and watch
    for (const m of this.party) { const [wx, wz] = colo ? K.watch[m.slot ? 1 : 0] : Companion.watchSpot(c, m.slot); [m.x, m.z] = this.area.col.resolve(wx, wz, m.radius); m.y = A.heightAt(m.x, m.z); m.target = null; m.face = Math.atan2(c[0] - m.x, c[1] - m.z); }
    // the trainer steps out of sight while a duel is on (he may be the opponent himself)
    const tr = colo ? null : this.npcs.find((n) => n.role === 'trainer'); if (tr) { tr.hidden = true; tr.interactable = false; this.duel.trainer = tr; }
    const yaw = p.face + Math.PI, cy = colo ? K.y : 0;
    this.cam.yaw = yaw; this.cam.inited = false;
    this.audio.music('boss'); this.ui.bossBar(e);
    if (colo) this.audio.play('fanfare', { vol: 0.6 });
    this.runScene(null, function* (d) {
      d.focus(new THREE.Vector3(c[0], cy, c[1]), { dist: colo ? 19 : 13, pitch: colo ? 0.36 : 0.3, height: 1.6, yaw });
      d.game.ui.bossIntro(o.name, o.title || '決闘', 'DUEL');
      e.anim.play('e_roar', { windup: 0.3, active: 0.8, recover: 0.3 });
      yield d.wait(1.8); d.release(); e.aggro(); d.sfx('fanfare');
      d.game.ui.toast('決闘開始！（降参・中断は Esc → SOCIAL → Duel）');
    });
  }
  // result: 'win' | 'lose' | 'surrender' | 'abort' (true / false accepted for win / lose). silent: tear down without any feedback
  endDuel(result, silent) {
    const D = this.duel; if (!D) return; this.duel = null;
    const r = result === true ? 'win' : result === false ? 'lose' : result;
    if (D.trainer) { D.trainer.hidden = false; D.trainer.interactable = true; }
    const e = D.opp; if (!e.dead) { e.dead = true; e.remove = !!silent; }
    if (silent) { e.remove = true; this.ui.bossBar(null); return; }
    setTimeout(() => { e.remove = true; }, 1800);
    if (e.tele) { this.fx.removeTelegraph(e.tele); e.tele = null; }
    e.anim.stop(); if (r === 'win') e.anim.hurt(1); else if (r !== 'abort') e.anim.play('victory');
    this.ui.bossBar(null);
    const p = this.player, s = this.save;
    if (r === 'win') {
      s.duelWins++; s.duelRecord = s.duelRecord || {}; s.duelRecord[D.def.id] = (s.duelRecord[D.def.id] || 0) + 1; const cr = 40 + s.level * 12; s.cr += cr; const lvBefore = s.level; const up = addExp(s, 10 + s.level * 3);
      this.ui.toast(`決闘に勝利！ ${cr} クラウン獲得（通算${s.duelWins}勝）`, 'good'); this.audio.play('victory'); if (up) this.onLevelUp(lvBefore, s.level);
      this.msg('duel', `${D.def.name}との決闘に勝利した。`); p.anim.play('victory');
    } else if (r === 'surrender') { this.ui.toast(`${D.def.name}に降参した`, 'warn'); this.msg('duel', `${D.def.name}との決闘で降参した。`); }
    else if (r === 'abort') { this.ui.toast('双方の合意により、決闘は中断された'); this.msg('duel', `${D.def.name}との決闘を中断した（勝敗なし）。`); }
    else { this.ui.toast('決闘に敗北…　もう一度挑もう', 'warn'); this.msg('duel', `${D.def.name}との決闘に敗れた。`); this.slowmo(0.8, 0.4); }
    p.hp = p.stats.maxHp; p.invuln = 1.2;
    this.audio.music('town'); this.saveGame();
  }
  surrenderDuel() { if (this.duel) this.endDuel('surrender'); }
  // Abort is a vote: it ends the duel only when both duelists have agreed.
  // Single player (NPC opponent): the player alone decides and the duel stops at once.
  // Multiplayer (remote opponent): the request is sent to the other side, which is asked "中断しますか？".
  requestDuelAbort(by = 'player') {
    const D = this.duel; if (!D) return;
    D.votes = D.votes || { player: false, opponent: false };
    D.votes[by] = true;
    if (!D.remote) D.votes.opponent = true;
    else if (by === 'player' && !D.votes.opponent) { if (D.remote.send) D.remote.send('abort-request'); this.ui.toast('相手に決闘の中断を申請しました。承認を待っています…'); }
    if (D.votes.player && D.votes.opponent) this.endDuel('abort');
  }
  // multiplayer hook: the remote duelist asked to abort -> confirm on this side
  onDuelAbortRequested() {
    const D = this.duel; if (!D) return;
    D.votes = D.votes || { player: false, opponent: false }; D.votes.opponent = true;
    if (D.votes.player) return this.endDuel('abort');
    this.ui.choice('決闘中断', `${D.def.name}が決闘の中断を求めています。中断しますか？`, ['中断する', '続ける']).then((k) => {
      if (!this.duel || this.duel !== D) return;
      if (k === 0) { if (D.remote && D.remote.send) D.remote.send('abort-accept'); this.requestDuelAbort('player'); }
      else { D.votes.opponent = false; if (D.remote && D.remote.send) D.remote.send('abort-decline'); this.ui.toast('決闘を続行します'); }
    });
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
    // v0.12: once in a great while a chest of the labyrinth tower holds a weapon (any kind, the same chance each)
    let found = null;
    if (c.lab && Math.random() < DROP_RATE.chest * (1 + (this.player.stats.drop || 0))) { const rng = new RNG(Math.floor(Math.random() * 1e9)); found = genEquipment(this.floorN, 'weapon', rollIV(rng, this.player.stats.drop || 0), rng); s.gear.push(found); }
    this.fx.burst(new THREE.Vector3(c.pos[0], c.mesh.position.y + 1, c.pos[1]), { n: 24, color: '#ffe08a', speed: 5, frame: 5, size: 0.25, gravity: 2 });
    this.audio.play('chest');
    this.ui.toast('宝箱：' + Object.entries(got).map(([id, n]) => `${ITEMS[id].name}×${n}`).join('、') + `、${cr} クラウン`, 'good');
    if (found) { this.audio.play('fanfare', { vol: 0.7 }); this.ui.flash('#ffe9a0', 0.35); this.ui.toast(`宝箱の底に武器が眠っていた！　${found.name}`, 'quest'); this.msg('system', `迷宮楼の宝箱から武器「${found.name}」を見つけた。`); }
    this.questCheckCollect(); this.saveGame();
  }
  lightBeacon(b) {
    b.lit = true; b.fire.visible = true; b.mesh.userData.lit(true); this.save.beacons[b.key] = true;
    this.fx.burst(new THREE.Vector3(b.pos[0], b.mesh.position.y + 2, b.pos[1]), { n: 30, color: '#ffb040', speed: 5, frame: 0, size: 0.3, gravity: -2 });
    this.audio.play('fire');
    const n = Object.keys(this.save.beacons).filter((k) => k.startsWith('3:')).length;
    const q = this.save.quests.m3_2;
    this.ui.toast(`樹守の灯籠に火が灯った（${n}/3）　あたりの木々が静まっていく`, 'good');
    if (q && q.state === 'active') { q.n = n; if (n >= 3) { this.questReady('m3_2'); this.runScene('beaconsDone'); } }
    this.ui.refreshQuest(); this.saveGame();
  }
  nextFloor() {
    const n = this.floorN;
    if (n >= MAX_FLOOR) { this.ui.toast('ここが塔の頂だ。'); return; }
    this.save.unlocked = Math.max(this.save.unlocked, n + 1);
    this.audio.play('warp');
    this.ui.fade(1, async () => {
      this.loadFloor(n + 1, 'exit'); this.player.hp = this.player.stats.maxHp; this.saveGame(); this.ui.fade(0);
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
    if (!paused) { this.save.playTime += dt; this.guildT = (this.guildT || 0) + dt; if (this.guildT > 2) { this.guildT = 0; this.guildTick(); } }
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
      for (const c of this.party) c.update(adt);
      for (const k in this.storyActors) this.storyActors[k].update(adt);
      this.projectiles = this.projectiles.filter((p) => p.update(adt));
      this.updateHazards(adt); this.stampedes = this.stampedes.filter((S) => S.update(adt)); if (this.herd) this.herd.update(adt); if (this.showers) this.showers.update(dt); this.updateGrove(adt);
      this.updateSpawner(dt);
      this.updateAreaBoss(adt);
      this.updateTriggers(dt);
    }
    this.ghosts = this.ghosts.filter((g) => g.update(dt));
    this.stepScene(dt);
    // interaction prompt
    const it = (!paused && !this.cutscene) ? this.findInteract() : null; this.interactTarget = it;
    this.ui.prompt(it ? `<b>${I.label('interact')}</b> ${it.prompt}<span>${it.label}</span>` : null);
    if (it && I.act('interact')) this.interact(it);
    // battle result popup after 1.5s without hitting a new enemy
    if (this.pending && this.time - this.lastPlayerHit > 1.5) { this.ui.result(this.pending); this.pending = null; this.questCheckCollect(); this.ui.refreshQuest(); }
    // fx, shadows, camera
    const p = this.player;
    this.fx.update(dt); this.fx.ambientTick(dt, p.pos);
    this.fx.beginShadows();
    this.fx.shadow(p.x, p.y + p.pave, p.z, 0.55);
    for (const e of this.enemies) if ((!e.dead || e.deathT < 0.8) && !e.hidden) this.fx.shadow(e.x, e.y + e.pave, e.z, e.shadowR() * (e.kind.fly ? 0.7 : 1));
    for (const n of this.npcs) if (n.root.visible) this.fx.shadow(n.x, n.y + n.pave, n.z, 0.5);
    for (const a of this.allies) this.fx.shadow(a.x, a.y + a.pave, a.z, 0.5);
    for (const c of this.party) this.fx.shadow(c.x, c.y + c.pave, c.z, 0.5);
    for (const k in this.storyActors) { const a = this.storyActors[k]; if (!a.giant) this.fx.shadow(a.x, a.y + a.pave, a.z, 0.5); }
    this.fx.endShadows();
    const follow = new THREE.Vector3(p.x, p.y, p.z);
    this.cam.update(dt, follow, this.area.col, this.inTower ? null : this.area.heightAt);
    const cp = this.R.camera.position, me = this.R.camera.matrixWorld.elements;
    for (const a of [...this.npcs, ...this.enemies, ...this.allies, ...this.party, ...Object.values(this.storyActors)]) {
      if (a.giant) continue; const d = Math.hypot(a.x - cp.x, a.z - cp.z); a.camD = d; a.behind = -(a.x - cp.x) * me[8] - (a.y + 1 - cp.y) * me[9] - (a.z - cp.z) * me[10] < -4; a.puppet.u.uFade.value = d < 3.2 ? Math.min(0.85, (3.2 - d) / 2.2) : 0;
      // distance LOD: drop the outline hull far away (and right before the camera, where the body turns to dots: its far side would show through), hide actors beyond the readable range
      const big = a.isBoss || a.scale > 1.6; if (a.model.setDetail) { const q = this.settings.quality, k = (q === 'low' ? 0.5 : q === 'mid' ? 0.75 : 1) * (big ? 2 : 1), l = a.model.detail, at = (r, n) => d < r * k * (l >= n ? 1.1 : 1); a.model.setDetail(at(10, 2) ? 2 : at(24, 1) ? 1 : 0); } // (a step needs a little more distance to go back: no flicker)
      if (a.model.outline) a.model.outline.visible = d > 2.9 && d < (big ? 90 : 42); a.root.visible = !a.hidden && d < (big ? 400 : a.role === 'spectator' ? 85 : 130); // the crowd is only drawn near the colosseum
    }
    this.R.followShadow(follow);
    this.animateArea(dt);
    this.soloWatch();
    // autosave: everywhere (v0.16; it used to be the towns only), but not in the middle of a fight or a scene
    this.autosaveT += dt; if (this.autosaveT > 45 && this.entered && !p.dead && !this.cutscene && !this.bossFight && !this.duel && p.combatT > 4 && !this.areaBosses.some((q) => q.fight)) { this.autosaveT = 0; this.saveGame(); }
    if (I.hitAny('escape') && !this.cutscene) this.ui.toggleMenu();
    else if (I.actAny('map') && !this.cutscene) { const M = this.ui.menus; if (M.pop === 'map' && this.ui.modal.classList.contains('on')) M.close(); else if (!this.ui.modalOpen()) M.openPopup('map', true); }
    this.ui.updateHud(this);
    if (this.devFlag('info')) { this._fpsN = (this._fpsN || 0) + 1; this._fpsT = (this._fpsT || 0) + dt; if (this._fpsT > 0.5) { this._fps = Math.round(this._fpsN / this._fpsT); this._fpsN = 0; this._fpsT = 0; } const ri = this.R.renderer.info.render, card = this.R.timeCard(true), cv = this.R.canvas; if (this._fpsT === 0 || !this._devMs) this._devMs = `計算 ${(this.R.workMs || 0).toFixed(1)}ms　GPU ${card === null ? '-' : card.toFixed(1) + 'ms'}　${cv.width}×${cv.height}\n${this.R.cardName()}`; this.ui.devInfo(`FPS ${this._fps || '-'}　${this._devMs}\ndraw ${ri.calls}　tri ${Math.round(ri.triangles / 1000)}k\nx ${p.x.toFixed(1)}　z ${p.z.toFixed(1)}　y ${p.y.toFixed(1)}${this.inTower ? '　迷宮楼 ' + (this.towerK + 1) + '階' : ''}\n敵 ${this.enemies.filter((e) => !e.dead).length}　ゾーン稼働 ${(this.zones || []).filter((z) => z.active).length}/${(this.zones || []).length}`); } else { if (this.R.clock) this.R.timeCard(false); this.ui.devInfo(null); }
  }
  // current objective position for minimap guidance ({ area } = a search circle instead of a precise point)
  objective() {
    if (!this.area) return null;
    const A = this.area, lab = A.lab, D = this.inTower && !!lab, p = this.player;
    if (D && this.stairs && this.towerK === lab.top && (!this.boss || this.boss.dead) && !this.bossFight) return { x: this.stairs.pos[0], z: this.stairs.pos[1], label: '次の層へ' };
    const qs = this.activeQuests(); if (!qs.length) return null;
    const q = qs.find((x) => x.def.main && (x.def.floor === this.floorN || this.floorN > 3)) || qs.find((x) => x.def.floor === this.floorN) || null; if (!q) return null;
    const o = q.def.obj;
    const leave = () => { const d = lab.downAt(this.towerK); return d ? { x: d[0], z: d[1], label: '下り階段' } : { x: lab.gatePos[0], z: lab.gatePos[1], label: '出口' }; };
    if (q.state === 'ready') { if (D) return leave(); const m = this.npcs.find((n) => n.role === (q.def.giver === 'garrd' ? 'smith' : q.def.giver === 'elna' ? 'shop' : q.def.giver === 'royal' ? 'royal' : q.def.giver === 'haku' ? 'master' : 'guild')); return m ? { x: m.x, z: m.z, label: '報告' } : null; }
    if (o.type === 'boss') {
      if (!D) { if (this.towerFound()) return { x: A.entrance[0], z: A.entrance[1], label: '迷宮楼' }; const c = this.towerSearch(); return { x: c[0], z: c[1], label: `迷宮楼を探す（${dirName(A.lay, A.tower[0] - A.townCenter[0], A.tower[1] - A.townCenter[1])}）`, area: 80 }; }
      const k = this.towerK; if (k < lab.top) { const u = lab.upAt(k); return { x: u[0], z: u[1], label: `上り階段（${k + 2}階へ）` }; }
      return { x: lab.arena.x, z: lab.arena.z, label: '守護者の間' };
    }
    if (D) return leave();
    if (o.type === 'beacon') { const b = this.beacons.filter((b) => !b.lit).sort((a, c) => Math.hypot(a.pos[0] - p.x, a.pos[1] - p.z) - Math.hypot(c.pos[0] - p.x, c.pos[1] - p.z))[0]; return b ? { x: b.pos[0], z: b.pos[1], label: '樹守の灯籠' } : null; }
    if (o.type === 'elite') { const Z = this.zones || [], z = (o.boss && (Z.find((z) => z.ground && z.areaBoss.id === o.boss) || Z.find((z) => z.areaBoss && z.areaBoss.id === o.boss))) || Z.find((z) => z.ground) || Z.find((z) => z.tier === 4); return z ? { x: z.c[0], z: z.c[1], label: z.ground ? z.ground.label : '強敵' } : null; }
    if (o.type === 'kill') { const zs = (this.zones || []).filter((z) => z.def.enemies.some((e) => o.targets.includes(e))); const z = zs.sort((a, c) => Math.hypot(a.c[0] - p.x, a.c[1] - p.z) - Math.hypot(c.c[0] - p.x, c.c[1] - p.z))[0]; return z ? { x: z.c[0], z: z.c[1], label: '討伐' } : null; }
    if (o.type === 'collect') { const z = (this.zones || []).sort((a, c) => Math.hypot(a.c[0] - p.x, a.c[1] - p.z) - Math.hypot(c.c[0] - p.x, c.c[1] - p.z)).find((z) => z.tier <= 2); return z ? { x: z.c[0], z: z.c[1], label: '採集' } : null; }
    return null;
  }
  towerSearch() {
    if (!this._ts || this._ts.n !== this.floorN) { const r = new RNG(this.floorDef.seed + 31); const a = r.range(0, Math.PI * 2), d = r.range(25, 55); const T = this.area.tower; this._ts = { n: this.floorN, c: [T[0] + Math.cos(a) * d, T[1] + Math.sin(a) * d] }; }
    return this._ts.c;
  }
  inTownNow() { return this.area.kind === 'field' && this.area.isTown(this.player.x, this.player.z); }
  updateTriggers(dt) {
    const A = this.area, p = this.player;
    this.fogT = (this.fogT || 0) - dt;
    if (this.fog && this.fogT <= 0) { this.fogT = 0.25; if (this.inTower && A.lab && this.towerK >= 0) this.towerFog(this.towerK).reveal(p.x, p.z, 11); else this.fog.reveal(p.x, p.z, 46); }
    if (A.kind === 'field') {
      const town = A.isTown(p.x, p.z);
      if (town !== this.inTown) { this.inTown = town; if (!this.duel) this.audio.music(town ? 'town' : 'field'); if (town) { this.saveGame(); this.player.hp = Math.min(this.player.stats.maxHp, this.player.hp + this.player.stats.maxHp * 0.3); } }
      if (!this.inTower && this.fog && this.fog.shut && A.countryEdge(p.x, p.z) < 0.5) this.discoverKingdom();
      if (town && p.hp < p.stats.maxHp && !this.duel) p.heal(p.stats.maxHp * 0.04 * dt);
      const td = Math.hypot(p.x - A.tower[0], p.z - A.tower[1]) - LAB_R; // from the tower's wall
      if (A.towerGroup) A.towerGroup.visible = this.devFlag('reveal') || (A.towerGroup.visible ? td < 175 : td < 155); // the tower only shows up close
      if (!this.towerFound() && td < 140) this.discoverTower();
      if (A.lab) this.updateTower(dt);
      if (A.rooms) this.updateRooms(dt);
      const e = this.R.camera.position, S = this.lodSeen || (this.lodSeen = {}), up0 = this.inTower ? this.towerK : -1; // (which parts are near enough to be drawn: worked out anew once the player or the eye has moved half a metre, v0.17.1)
      if (A.lod && (S.A !== A || S.up !== up0 || S.q !== this.settings.quality || Math.abs(S.x - p.x) + Math.abs(S.z - p.z) > 0.5 || Math.abs(S.ex - e.x) + Math.abs(S.ez - e.z) > 0.5)) {
        S.A = A; S.up = up0; S.q = this.settings.quality; S.x = p.x; S.z = p.z; S.ex = e.x; S.ez = e.z;
        for (const c of this.chests) c.mesh.visible = c.lab ? Math.abs(c.y - p.y) < 12 && Math.hypot(c.pos[0] - p.x, c.pos[1] - p.z) < 100 : up0 < 1 && Math.hypot(c.pos[0] - p.x, c.pos[1] - p.z) < 150;
        const q = this.settings.quality, vis = q === 'low' ? 210 : q === 'mid' ? 270 : 340, kd = q === 'low' ? 0.55 : q === 'mid' ? 0.8 : 1, up = this.inTower && this.towerK >= 1; // (from the upper levels of the tower nothing of the land can be seen)
        for (const c of A.lod) {
          let dx = Math.max(c.x0 - p.x, 0, p.x - c.x1), dz = Math.max(c.z0 - p.z, 0, p.z - c.z1), d = Math.hypot(dx, dz);
          if (c.detail && d) { dx = Math.max(c.x0 - e.x, 0, e.x - c.x1); dz = Math.max(c.z0 - e.z, 0, e.z - c.z1); d = Math.min(d, Math.hypot(dx, dz)); } // (small parts also show where a cutscene looks)
          c.g.visible = d < (c.detail ? c.d * kd : up ? 50 : c.d || vis * (c.k || (c.far ? 1.8 : 1)));
        }
      }
      if (this.duel) { const D = this.duel; D.t += dt; const out = D.venue === 'colo' ? !A.colo.inArena(p.x, p.z, -1.2) : Math.hypot(p.x - D.c[0], p.z - D.c[1]) > 15; if (out && !this.cutscene) { this.ui.toast(D.venue === 'colo' ? '砂場の外に出たため、決闘は棄権となった' : '訓練場の外に出たため、決闘は棄権となった', 'warn'); this.endDuel(false); } }
      const nm = A.areaName(p.x, p.z, p.y); if (nm !== this.lastArea) { this.lastArea = nm; this.ui.areaName(nm); }
    }
  }
  // the labyrinth tower (v3.0): which levels are drawn, the walk from daylight into the tower's gloom, its map and fog,
  // its monsters, the story at the sanctuary and the guardian's arena
  updateTower(dt) {
    const A = this.area, lab = A.lab, p = this.player;
    const inT = lab.update(p.x, p.z, p.y);
    if (inT !== this.inTower) this.onTowerEnter(inT);
    const want = inT ? 1 : 0, prev = this.towerMix; this.towerMix = Math.abs(prev - want) < 0.01 ? want : damp(prev, want, 2.5, dt);
    const wet = this.showers ? this.showers.k : 0; if (this.towerMix !== prev || wet !== this.wetK) { this.wetK = wet; const D = this.theme.dungeon, air = mixHex(D.fog, D.ambient, 0.42), day = wet > 0 ? blendTheme(this.theme, RAIN_SKY, wet) : this.theme; this.R.applyTheme(this.towerMix > 0 ? blendTheme(day, { skyTop: air, skyHorizon: air, skyBottom: air, fog: air, fogNear: 18, fogFar: 105, hemiSky: mixHex(D.ambient, '#dfe6ff', 0.5), hemiGround: mixHex(D.ambient, '#4a4470', 0.5), hemiInt: 1.75, sunLight: mixHex(D.light, '#ffffff', 0.3), sunInt: 1.2 }, this.towerMix) : day); }
    lab.light.intensity = damp(lab.light.intensity, inT ? 7 : 0, 3, dt);
    this.inArena = false;
    if (inT) {
      const k = lab.levelOf(p.y); if (k !== this.towerK) this.onTowerLevel(k);
      lab.light.position.set(p.x, p.y + 4.5, p.z);
      this.inArena = lab.arenaAt(p.x, p.z, p.y);
      if (!A.rooms) { this.cam.maxD = damp(this.cam.maxD, this.inArena ? 12 : 6.5, 3, dt); this.cam.minD = 1.2; }
      // pre-boss story at the sanctuary
      const sceneName = { 1: 'bossDoor1', 2: 'bossDoor2', 3: 'bossDoor3' }[this.floorN], key = 'door' + this.floorN;
      if (sceneName && !this.allyReady && !this.save.cleared.includes(this.floorN) && lab.sanctAt(p.x, p.z, p.y) && !this.guardStands()) { // (v0.14: once the beast before the doors is beaten)
        this.allyReady = true;
        if (!this.save.flags[key]) { this.save.flags[key] = true; this.runScene(sceneName); }
        else { const d = new Director(this); d.spawnActor('rio', 'rio', d.playerFront(3, -2)); d.ally('rio'); this.allies[this.allies.length - 1].say('今度こそ勝つぞ！', 3); }
      }
      if (this.boss && !this.boss.dead && !this.bossFight && !this.cutscene && lab.arenaAt(p.x, p.z, p.y, 1.5)) this.startBossFight();
    }
    this.updateTowerMobs(dt);
  }
  // walk-in buildings (v2.10): hide a shell while the camera is inside it, bring the camera closer indoors, and keep the
  // warm room light in the nearest building
  updateRooms(dt) {
    const A = this.area, p = this.player, C = this.cam, cp = C.camera.position, pr = A.roomAt(p.x, p.z, 0.2);
    for (const r of A.rooms) { if (!r.shell) continue; const dx = cp.x - r.x, dz = cp.z - r.z, lx = dx * r.c - dz * r.s, lz = dx * r.s + dz * r.c; r.shell.visible = !(Math.abs(lx) < r.w / 2 + 0.25 && Math.abs(lz) < r.d / 2 + 0.25 && cp.y < r.top); }
    C.maxD = damp(C.maxD, pr ? 5.4 : this.inTower ? (this.inArena ? 12 : 6.5) : 14, 3, dt); C.minD = pr ? 0.8 : this.inTower ? 1.2 : 1.6;
    const L = A.inLight; if (!L) return;
    let best = null, bd = 1e9; for (const r of A.rooms) { const d = Math.hypot(p.x - r.x, p.z - r.z); if (d < bd) { bd = d; best = r; } }
    if (best !== this.litRoom) { this.litRoom = best; L.intensity = 0; L.color.set(best.lightC); }
    const lp = best.light2 && p.y > best.ceil - 1.2 ? best.light2 : best.light; L.position.set(lp[0], lp[2], lp[1]); // upstairs: the lamp of the upper storey
    L.intensity = damp(L.intensity, bd < 45 ? 9 : 0, 2.5, dt);
  }
  updateHazards(dt) {
    const p = this.player;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i]; h.t += dt; if (h.type === 'step') { if (!h.step(dt)) { const j = this.hazards.indexOf(h); if (j >= 0) this.hazards.splice(j, 1); } continue; } // (v0.15: something with a course of its own)
      if (h.type === 'ring') {
        const u = h.t / h.dur; const r = h.r0 + (h.r1 - h.r0) * u;
        if (!h.mesh) { h.mesh = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64), new THREE.MeshBasicMaterial({ color: h.color, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); h.mesh.rotation.x = -Math.PI / 2; this.scene.add(h.mesh); }
        h.mesh.position.set(h.x, this.area.heightAt(h.x, h.z, h.y !== undefined ? h.y : p.y) + 0.3, h.z); h.mesh.scale.setScalar(r); h.mesh.material.opacity = 0.85 * (1 - u * 0.6);
        if (!h.hit && p && !p.dead && (h.y === undefined || Math.abs(p.y - h.y) < 2.5)) { const d = Math.hypot(p.x - h.x, p.z - h.z); if (Math.abs(d - r) < h.width) { h.hit = true; p.takeHit({ dmg: h.dmg, src: h.src, unblockable: true, knock: 1.8, heavy: true, ground: true, dir: [p.x - h.x, p.z - h.z], ail: h.ail }); } }
        if (Math.random() < 0.6) this.fx.dust(new THREE.Vector3(h.x + Math.cos(h.t * 40) * r, 0, h.z + Math.sin(h.t * 40) * r), 2);
        if (u >= 1) { this.scene.remove(h.mesh); h.mesh.geometry.dispose(); this.hazards.splice(i, 1); }
      } else if (h.type === 'burst') {
        if (h.state === 'wait') { if (h.t >= h.delay) { h.state = 'tele'; h.t = 0; h.x = p.x + p.vx * 0.3; h.z = p.z + p.vz * 0.3; h.y = this.area.heightAt(h.x, h.z, p.y); h.tele = this.fx.telegraph({ kind: 'circle', r: h.r, x: h.x, y: h.y, z: h.z, dur: h.windup, color: h.soft ? 0xff3b3b : 0xff2a6a }); } }
        else if (h.state === 'tele' && h.t < h.windup) { // v0.14: a clod of earth comes down on the mark
          if (h.fall && !h.mesh) { h.mesh = new THREE.Group(); const m = new THREE.MeshToonMaterial({ color: h.color }); for (let q = 0; q < 6; q++) { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(q ? 0.22 + 0.06 * (q % 3) : 0.52, 0), m); if (q) c.position.set(Math.sin(q * 1.3) * 0.5, Math.cos(q * 2.1) * 0.35, Math.cos(q * 1.3) * 0.5); c.castShadow = true; h.mesh.add(c); } this.world.add(h.mesh); }
          if (h.mesh) { const u = clamp((h.t / h.windup - 0.45) / 0.55, 0, 1); h.mesh.position.set(h.x, h.y + h.fall * (1 - u * u) + 0.3, h.z); h.mesh.rotation.set(h.t * 4, h.t * 3, 0); if (Math.random() < dt * 30) this.fx.alpha.spawn({ x: h.x + rand(-0.8, 0.8), y: h.y + h.fall - 0.4, z: h.z + rand(-0.8, 0.8), vy: -2, life: 0.9, size: 0.14, size1: 0.1, color: [0.54, 0.42, 0.28], frame: 6, gravity: 12, drag: 0 }); }
        } else if (h.state === 'tele') {
          if (h.mesh) this.world.remove(h.mesh);
          this.fx.removeTelegraph(h.tele); const c = new THREE.Vector3(h.x, h.y, h.z);
          this.fx.burst(c, { n: 16, color: h.color, speed: 7, size: 0.35, frame: 7, gravity: 12, vy: 6, life: 0.8 }); this.fx.ring(c, { color: h.color, r0: 0.3, r1: h.r, life: 0.3 }); this.fx.dust(c, 8); this.audio.play('slam', { vol: 0.5, rate: 1.2 });
          if (p && !p.dead && Math.abs(p.y - h.y) < 2.5 && Math.hypot(p.x - h.x, p.z - h.z) < h.r + p.radius) p.takeHit({ dmg: h.dmg, src: h.src, unblockable: !h.soft, parryable: false, knock: h.soft ? 0.6 : 1.5, heavy: !h.soft, dir: [p.x - h.x, p.z - h.z] });
          this.hazards.splice(i, 1);
        }
      }
    }
  }
  animateArea(dt) {
    const t = this.time; windU.value = t;
    if (this.area.cover) { const p = this.player, C = this.area.cover; C.group.visible = !this.inTower; if (!this.inTower) { C.update(p.x, p.z); if (this.area.nearTrees) this.area.nearTrees.update(p.x, p.z); } }
    if (this.area.tall || (this.area.lab && this.area.lab.tall)) this.updateTall(dt);
    for (const a of this.area.group.userData.anims || this.areaAnims()) {
      if (a.type === 'portal') a.mesh.rotation.z = t * (a.slow ? 0.25 : 0.8);
      else if (a.type === 'ring') a.mesh.rotation.z = t * a.speed;
      else if (a.type === 'water') a.tex.offset.set(t * 0.03, t * 0.05);
      else if (a.type === 'spin') { a.mesh.rotation.y = t * 1.1; a.mesh.position.y = a.y + Math.sin(t * 2 + a.y) * 0.15; }
      else if (a.type === 'forge' && Math.random() < dt * 6) { const wp = a.pos.clone(); a.group.localToWorld(wp); this.fx.add.spawn({ x: wp.x + rand(-0.5, 0.5), y: wp.y, z: wp.z + rand(-0.3, 0.3), vy: rand(1, 2.5), life: rand(0.6, 1.2), size: 0.14, size1: 0.02, color: [1, 0.6, 0.2], frame: 0, drag: 0.5 }); }
    }
    if (this.area.sea && this.area.sea.isTexture) { this.area.sea.offset.x = t * 0.004; this.area.sea.offset.y = t * 0.002; }
    if (this.area.flames) for (const f of this.area.flames) f.scale.setScalar(1.1 + Math.sin(t * 13 + f.position.x) * 0.15);
    const lab = this.area.lab;
    if (lab) { lab.animDoor(lab.gate, dt); lab.animDoor(lab.bossDoor, dt); const bm = lab.bossDoor.barrier.material; if (bm.opacity > 0) bm.opacity = 0.45 + Math.sin(t * 3) * 0.12; }
    if (this.area.exit && this.area.exit.beam) this.area.exit.beam.material.opacity = 0.13 + Math.sin(t * 1.4) * 0.04;
    if (this.area.sealMesh && this.area.seal.visible) {
      // the camera between the circle and the gate (backing away from it) looked out through the additive circle and the
      // whole view turned pink: fade the circle out as the camera gets behind it (v0.5.1)
      const S = this.area.sealMesh, sp = lab.sealPos, T = this.area.tower, cp = this.cam.camera.position;
      const behind = Math.hypot(cp.x - sp[0], cp.z - sp[1]) < 7 ? clamp(Math.hypot(sp[0] - T[0], sp[1] - T[1]) + 1 - Math.hypot(cp.x - T[0], cp.z - T[1]), 0, 1) : 0;
      S.rotation.z = t * 0.35; S.material.opacity = (0.75 + Math.sin(t * 2.2) * 0.2) * (1 - behind);
    }
    if (this.stairs) { this.stairs.portal.rotation.z = t * 0.8; this.stairs.beam.material.opacity = 0.22 + Math.sin(t * 2.2) * 0.06; }
    for (const b of this.beacons) if (b.lit) b.fire.scale.setScalar(0.95 + Math.sin(t * 11 + b.pos[0]) * 0.1);
  }
  areaAnims() { const a = this.area.anims || []; this.area.group.userData.anims = a; return a; }
}

const DUEL_ATTACKS = [
  { anim: 'e_slash', range: 2.7, windup: 0.6, active: 0.15, recover: 0.55, dmg: 1.0, lunge: 1.3, shape: 'arc', arc: 100, reach: 2.6 },
  { anim: 'e_stab', range: 3.2, windup: 0.55, active: 0.15, recover: 0.6, dmg: 1.1, lunge: 2.2, shape: 'arc', arc: 50, reach: 3.0 },
  { anim: 'e_sweep', range: 3.0, windup: 0.85, active: 0.2, recover: 0.75, dmg: 1.3, shape: 'circle', reach: 3.0, cd: 4.5, unblockable: true },
  { anim: 'e_stab', range: 9, minRange: 4.5, windup: 0.75, active: 0.45, recover: 0.7, dmg: 1.1, shape: 'line', charge: 15, cd: 5 },
];
const KNIGHT_ELITE = [
  { anim: 'e_slash', range: 2.8, windup: 0.75, active: 0.15, recover: 0.7, dmg: 1.2, lunge: 1.2, shape: 'arc', arc: 100, reach: 2.6 },
  { anim: 'e_sweep', range: 3.0, windup: 0.9, active: 0.2, recover: 0.8, dmg: 1.3, shape: 'circle', reach: 3.0, cd: 4 },
  { anim: 'e_stab', range: 9, minRange: 4, windup: 0.8, active: 0.45, recover: 0.8, dmg: 1.2, shape: 'line', charge: 16, cd: 5 },
];

// the parts all chests share (v0.17.1: they were made anew for each)
let chestKit = null;
function chestParts() {
  if (chestKit) return chestKit; const paint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, A = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(A, i * 3); g.setAttribute('color', new THREE.BufferAttribute(A, 3)); return g; };
  const base = () => new THREE.BoxGeometry(1.1, 0.6, 0.75), lid = () => new THREE.BoxGeometry(1.15, 0.28, 0.8);
  return (chestKit = { base: mergeGeometries([paint(base().translate(0, 0.3, 0), 0xa0683a), paint(new THREE.BoxGeometry(0.2, 0.22, 0.05).translate(0, 0.5, 0.4), 0xe0b040)]), lid: paint(lid(), 0xe0b040), baseHull: paint(base().scale(1.06, 1.06, 1.06).translate(0, 0.3, 0), 0x54281e), lidHull: paint(lid().scale(1.06, 1.06, 1.06), 0x8a5a1c), mat: new THREE.MeshToonMaterial({ vertexColors: true }), ink: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }) });
}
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
  focus(pos, o = {}) { const g = this.game; g.cam.focus = { pos: pos.isVector3 ? pos : new THREE.Vector3(pos[0], g.area.heightAt(pos[0], pos[1], g.player ? g.player.y : undefined), pos[1]), ...o }; }
  release() { this.game.cam.focus = null; }
  townPos(dx, dz) { const tc = this.game.area.townCenter; return new THREE.Vector3(tc[0] + dx, 0, tc[1] + dz); }
  spirePos() { const tc = this.game.area.townCenter || [0, 0]; return new THREE.Vector3(tc[0], 0, tc[1] - 60); }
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
      const tc = g.area.townCenter || [0, 0]; const a = new Actor(g, getType('ordo', null, 2.4), { x: tc[0], z: tc[1] - 78, scale: 15, trail: false });
      a.giant = true; a.face = Math.PI; a.lift = 26; a.puppet.mat.transparent = true; a.puppet.mat.opacity = 0.82; a.puppet.mat.depthWrite = false; a.puppet.mesh.renderOrder = 9;
      a.update = function (dt) { this.syncPuppet(dt, { speed: 0, noBack: true }); this.lift = 26 + Math.sin(g.time * 0.8) * 0.8; if (Math.random() < 0.5) g.fx.add.spawn({ x: this.x + rand(-8, 8), y: this.lift + rand(0, 26), z: this.z + rand(-2, 2), vy: rand(1, 3), life: 2, size: 0.8, size1: 0.1, color: [1, 0.9, 0.6], frame: 0, drag: 0.3 }); };
      g.storyActors.ordo = a; g.audio.play('ordo_appear');
    } else if (g.storyActors.ordo) { const a = g.storyActors.ordo; g.fx.deathMotes(new THREE.Vector3(a.x, a.lift + 10, a.z), '#ffe9a0', 80, 6); a.dispose(); delete g.storyActors.ordo; }
  }
  ordoVoice() { this.game.audio.play('ordo_appear', { vol: 0.6 }); this.game.ui.flash('#fff6d8', 0.5); }
  npc(id) { return this.game.npcs.find((n) => n.id === id); }
  npcTo(id, pos) { const n = this.npc(id); if (n) { const p = this.game.player; if (Math.hypot(n.x - pos[0], n.z - pos[1]) > 12) { const a = Math.atan2(pos[0] - p.x, pos[1] - p.z) + 0.7; [n.x, n.z] = this.game.area.col.resolve(pos[0] + Math.sin(a) * 6, pos[1] + Math.cos(a) * 6, n.radius); } /* (their shop may be at the other end of the city, v0.17) */ n.wander = [pos]; n.target = pos; n.waitT = 999; n.talking = false; } }
  npcHome(id) { const n = this.npc(id); if (n) { n.x = n.home[0]; n.z = n.home[1]; n.wander = null; n.target = null; } }
  spawnActor(key, cast, pos) { const g = this.game; if (g.storyActors[key]) return g.storyActors[key]; const n = new NPC(g, { id: key, cast, pos, interactable: false }); const p = g.player; n.y = g.area.heightAt(pos[0], pos[1], p.y); n.face = Math.atan2(p.x - pos[0], p.z - pos[1]); n.baseFace = n.face; g.storyActors[key] = n; g.fx.deathMotes(new THREE.Vector3(pos[0], n.y, pos[1]), '#bfefff', 10); return n; }
  actorTo(key, pos) { const a = this.game.storyActors[key]; if (a) { a.wander = [pos]; a.target = pos; a.waitT = 999; } }
  removeActor(key) { const a = this.game.storyActors[key]; if (a) { a.dispose(); delete this.game.storyActors[key]; } }
  startQuest(id) { this.game.startQuest(id); this.game.save.flags.introDone = true; }
  ally(key) {
    const g = this.game; const a = g.storyActors[key]; if (!a) return; delete g.storyActors[key];
    a.fighting = false; a.atkT = 1.5; a.lineT = 4; a.bubbleT = a.bubbleT || 0; a.takeHit = Companion.prototype.takeHit; // (v0.14: 牙嵐 goes for them too)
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
        if (this.atkT <= 0 && !danger && this.distTo(b) < b.radius + 3.6) { this.atkT = rand(1.4, 2.2); this.face = this.angleTo(b); this.anim.play('slash3', { speed: 1.1, onEvent: (ev) => { if (ev === 'hit' && !b.dead && b.state !== 'dormant') { const dmg = Math.max(1, Math.round(mitigate(g.player.stats.atk * 0.45, b.def, g.player.stats.level))); allyBlow(b, dmg); b.hp -= dmg; if (b.hp <= 0) { b.hp = 1; } b.flash(0.08); g.popText(b, String(dmg), 'ally'); g.fx.hitSpark(new THREE.Vector3(b.x, b.y + 1.5, b.z), '#ffb0a0'); g.audio.play('hit', { vol: 0.35, rate: 1.2 }); } } }); }
        this.lineT -= dt; if (this.lineT <= 0) { this.lineT = rand(7, 12); this.say(pick(['そこだ！', '畳みかけるぞ！', '油断するな！', 'まだまだぁ！', '援護する！']), 2); }
      }
      this.speed = speed; this.syncPuppet(dt, { speed });
    };
    g.allies.push(a);
  }
}
void clamp; void damp; void wrapAngle; void computeStats;
