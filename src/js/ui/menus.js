// Menu system.
// Esc: five round icons drop from the top of the screen (Status / Social / Message / Map / Settings).
// Clicking an icon opens a context list beside it; each entry opens its own popup window.
// Also hosts the town services (guild, blacksmith, shop, inn, travel gate) and small choice dialogs.
// Every change applies to the real player stats immediately.
import { ITEMS, WEAPON_TYPES, WTYPE_IDS, weaponTypeLabel, weaponTypeDef, OFF_ATK, AFFIXES, SLOTS, SLOT_LABEL, gearMain, upgradeCost, MAX_PLUS, genEquipment, MAT_BY_TIER, gearWeight, maxDurOf, UP_DEFS, applyUpgrade, repairCost, gradeOf, upIdsOf, upDesc, addProf, profNext, PROF_MAX, PROF_EFFECT_LV, MAX_EFFECTS, BELT_TYPES, BELT_MAX, armorKind, KIND_LABEL } from '../data/items.js';
import { ACTIONS, DEFAULT_BINDS, RESERVED_KEYS, keyLabel } from '../core/input.js';
import { MARTIAL, martialOn, ART_SLOTS, slotCount, slotTakes, handBlock, ARTS, BRANCHES, BRANCH_BY_ID, TREE_BY_ID, WT_LABEL, SKILL_BY_ID, UNIQUES, UNIQUE_BY_ID, uniqueOn, uniquesHeld, skillsOfTree, treeLayout, rootOf, rankOf, baseSkills, reqMet, artUsable, artBlockReason } from '../data/skills.js';
import { STAT_DEFS, STAT_CAP, computeStats, expToNext, MAX_LEVEL, equippedItem, canLearn, SHEATH_POS, sheathKey, sheathPosOf, forgetMartial, forgetUnique } from '../game/stats.js';
import { QUESTS } from '../data/quests.js';
import { getFloor, MAX_FLOOR } from '../data/floors.js';
import { COMPANIONS, COMPANION_BY_ID, MAX_PARTY, DUELISTS, guildRank, GUILD_RANKS, GUILD_FOUND_COST, GUILD_FOUND_RANK, EMBLEM_COLORS, NPC_GUILDS, NPC_GUILD_BY_ID, GUILD_RECRUIT, GUILD_MIN_LV, GUILD_MAX_MEMBERS, defaultGuildSettings, guildCondList, guildBonus } from '../data/party.js';
import { itemIcon, gearIcon, skillIcon, statIcon, mealIcon } from '../art/icons.js';
import { RENOWN_RANKS, MEALS, MEAL_TIME, CODEX_KINDS, CODEX_STEPS } from '../data/kingdom.js';
import { ENEMIES } from '../data/enemies.js';
import { renderPortrait } from '../art/portrait.js';
import { playerType, gearKey, getType } from '../data/cast.js';
import { RNG, fmt, clamp } from '../core/util.js';
import { esc } from './ui.js';
import { morph } from './morph.js';
import { exportSaveText, importSaveText, deleteSave } from '../game/game.js';

const $ = (s, el = document) => el.querySelector(s);
const pct = (v) => Math.round(v * 100) + '%';
const U = (v) => `calc(var(--u) * ${Math.round(v * 10) / 10})`;
const affText = (a) => { const d = AFFIXES.find((x) => x.id === a.id); return d ? `${d.label} ${d.fmt(a.v)}` : ''; };
export function gearLine(it, eff = true) { const m = gearMain(it); const parts = []; const kd = armorKind(it); if (kd) parts.push(KIND_LABEL[kd]); if (m.atk) parts.push(`攻撃 ${m.atk}`); if (m.def) parts.push(`防御 ${m.def}`); if (m.hp) parts.push(`HP +${m.hp}`); if (it.wtype === 'holy') parts.push('ガード中のダメージ無効'); else if (it.guard) parts.push(`ガード +${Math.round(it.guard * 100)}%`); parts.push(`重さ ${gearWeight(it)}`); if (it.dur != null) parts.push(`耐久 ${it.dur}/${maxDurOf(it)}`); const ef = it.affixes || []; return (eff ? parts.concat(ef.map(affText)) : ef.length ? parts.concat([`効果${ef.length}`]) : parts).join(' / '); }
export function upLine(it) { const u = it.up || {}; const w = it.slot === 'weapon'; const r = upIdsOf(it).filter((k) => u[k] > 0).map((k) => `${UP_DEFS[k].label} ${u[k]}pt（${UP_DEFS[k].fmt(u[k], w)}）`); return r.join(' / '); }
export const gc = (it) => 'rar' + gradeOf(it); // name colour: the floor grade / named set (v5: no rarity any more)
const f1 = (v) => (Math.round(v * 10) / 10).toString();
// v5: weapon proficiency (Lv, points to the next, what it has added, its effects and when the next one comes)
export function profHtml(it) {
  if (!it || it.slot !== 'weapon') return '';
  const P = it.prof || { lv: 1, xp: 0, atk: 0, wt: 0, dur: 0 }; const ef = it.affixes || []; const max = P.lv >= PROF_MAX;
  const next = ef.length < MAX_EFFECTS ? PROF_EFFECT_LV.find((l) => l > P.lv) : null; const bar = max ? 100 : Math.round((P.xp / profNext(P.lv)) * 100);
  return `<div class="prof"><div class="kv"><span>熟練度</span><b>Lv ${P.lv}${max ? '（最大）' : `　<small>${fmt(P.xp)} / ${fmt(profNext(P.lv))}</small>`}</b></div><div class="pbar"><i style="width:${bar}%"></i></div>
    <div class="psub">熟練の伸び：攻撃 +${f1(P.atk * 100)}% / 重さ -${f1(P.wt * 100)}% / 耐久力 +${f1(P.dur * 100)}%</div>
    <div class="effs">${ef.length ? ef.map((e) => `<span>${affText(e)}</span>`).join('') : '<small>まだ効果はない</small>'}</div>
    <div class="psub">効果 ${ef.length}/${MAX_EFFECTS}${next ? `　次の効果：熟練度 Lv${next}` : ''}（戦闘で敵に当てる・倒すと上がる）</div></div>`;
}
const slotName = SLOT_LABEL;
const lairsOf = (n) => getFloor(n).zones.filter((z) => z.areaBoss).map((z) => z.areaBoss.name); // the area bosses of a floor
const SENS_MIN = 0.1, SENS_MAX = 3; // mouse sensitivity (v0.13: in steps of 1 %)
const pctOf = (v) => Math.round((v || 0) * 100) + '%';
const TWO_HANDED = (wt) => wt !== 'holy' && (!WEAPON_TYPES[wt] || !WEAPON_TYPES[wt].shield); // (神聖剣: its own shield)

// ------------------------------------------------------------------ ring menu definition
const GROUPS = [
  { id: 'status', label: 'STATUS', items: [['player', 'Player', 'ステータス'], ['skills', 'Skills', 'スキル'], ['items', 'Items', 'アイテム'], ['equip', 'Equipment', '装備']] },
  { id: 'social', label: 'SOCIAL', items: [['party', 'Party', 'パーティ'], ['duel', 'Duel', '決闘'], ['guild', 'Guild', 'ギルド']] }, // (Guild last: its sub-menus open below it and push nothing aside)
  { id: 'message', label: 'MESSAGE', items: [['message', 'Message', 'メッセージ']] },
  { id: 'map', label: 'MAP', items: [['map', 'Map', 'マップ'], ['quests', 'Quests', 'クエスト']] }, // v0.6: Quests moved here from STATUS
  { id: 'config', label: 'SETTINGS', items: [['system', 'System', 'システム'], ['logout', 'Logout', 'ログアウト']] },
];
const RING_TOP = 112, RING_GAP = 104; // icon column layout (UI units)
const SV_W = 470, SV_H = 534; // skill tree viewport (UI units)
// original emblem glyphs (64x64, stroke style)
const S = (d) => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const EMBLEM = {
  status: S('<circle cx="27" cy="21" r="9"/><path d="M10 52c2-12 9-18 17-18s15 6 17 18"/><path d="M50 14v26M45 34h10M50 40v6" stroke-width="4"/>'),
  social: S('<circle cx="22" cy="22" r="7.5"/><circle cx="42" cy="22" r="7.5"/><path d="M8 50c1-10 7-15 14-15s13 5 14 15M28 50c1-10 7-15 14-15s13 5 14 15"/>'),
  message: S('<rect x="9" y="16" width="46" height="32" rx="5"/><path d="M10 18l22 17 22-17"/><circle cx="32" cy="42" r="4" fill="currentColor" stroke="none"/>'),
  map: S('<circle cx="32" cy="32" r="21"/><path d="M32 13l5 19-5 19-5-19z" fill="currentColor" stroke-width="2.5"/><path d="M13 32h6M45 32h6"/>'),
  config: S('<circle cx="32" cy="32" r="8"/><path d="M32 8v8M32 48v8M8 32h8M48 32h8M15 15l6 6M43 43l6 6M15 49l6-6M43 21l6-6"/><circle cx="32" cy="32" r="17"/>'),
};
// Every popup has the same size (UI units, v0.14). The ring column slides with the depth of what is open (v0.14.0.1), and every
// step back brings it one step to the right again: the icons alone stand in the middle; with a list beside them the two are
// centred as one block; with a popup (the last layer) everything stands at the far left, in the same place for every tab
const POP_W = 880, RING_X = { icons: 592, list: 488, pop: 14 }; // left edge of the column (96 wide; the list ends 304 from it, the popup 1202)
const CTX_ICON = { player: '◆', skills: '✦', items: '◇', equip: '⚔', quests: '❖', party: '◎', guild: '⚑', guild_info: '▹', guild_join: '▹', guild_found: '▹', duel: '✕', message: '✉', map: '◈', system: '⚙', logout: '⏻' };

export class Menus {
  constructor(ui) { this.ui = ui; this.el = ui.modal; this.mode = null; this.pop = null; this.group = null; this.sel = null; this.msgFilter = 'all'; this.sysTab = 'settings'; }
  get s() { return this.game.save; }
  get p() { return this.game.player; }
  layout() { const rm = $('.ringmenu', this.el); if (!rm || rm.classList.contains('solo')) return; rm.style.setProperty('--rl', RING_X[this.pop ? 'pop' : this.group ? 'list' : 'icons']); rm.classList.toggle('deep', !!this.pop); }
  close() {
    if (this._tvOff) this._tvOff();
    this.cancelKeyWait(); this._frameT = null;
    this.el.classList.remove('on', 'ring', 'top'); this.el.innerHTML = ''; this.ui.audio.play('ui_close', { vol: 0.4 });
    if (this.game) this.game.input.enabled = true;
    this.mode = null; this.pop = null; this.group = null;
    if (this._choiceRes) { const r = this._choiceRes; this._choiceRes = null; r(-1); }
  }
  // Esc: step back one level (popup -> context list -> ring -> game)
  back() {
    if (this.mode === 'shop' && this.sellCfm) { this.sellCfm = false; return this.openShop('sell'); } // v0.5.2: Esc cancels the sale's confirmation
    if (this.mode === 'ring') { if (this.pop) return this.closePopup(); if (this.group) return this.hideCtx(); return this.close(); }
    return this.close();
  }
  // a window with tabs; re-rendering the same window patches it in place (no flicker, scroll positions kept)
  frame(title, tabs, cur, body, onTab, cls = '', over = '') {
    const html = `<div class="win panel ${cls}"><div class="head"><h2>${esc(title)}</h2>${tabs.map(([k, l]) => `<div class="tab ${k === cur ? 'on' : ''}" data-tab="${k}">${l}</div>`).join('')}<button class="btn small sub x" data-close>閉じる (Esc)</button></div><div class="body">${body}</div>${over}</div>`;
    const same = this.el.classList.contains('on') && !this.el.classList.contains('ring') && this._frameT === title && $('.win', this.el);
    this.el.classList.remove('ring'); this._frameT = title;
    if (same) morph(this.el, html); else this.el.innerHTML = html;
    this.el.classList.add('on');
    this.el.querySelectorAll('[data-tab]').forEach((t) => t.onclick = () => { this.ui.audio.play('ui_ok', { vol: 0.3 }); const was = t.dataset.tab !== cur; onTab(t.dataset.tab); const b = $('.win > .body', this.el); if (was && b) b.scrollTop = 0; });
    this.el.querySelector('[data-close]').onclick = () => this.close();
    this.game.input.exitLock();
  }
  bind(sel, fn) { this.el.querySelectorAll(sel).forEach((b) => b.onclick = (e) => { e.stopPropagation(); fn(b.dataset, b); }); }
  // ================================================================ ring menu
  open() { this.openRing(); }
  openRing() {
    this.mode = 'ring'; this.pop = null; this.group = null; this.sel = null;
    const unread = this.ui.unread || 0;
    this.el.innerHTML = `<div class="ringmenu" style="--rl:${RING_X.icons};--pw:${POP_W}"><div class="rcol">${GROUPS.map((g, i) => `<div class="ric" data-g="${g.id}" aria-label="${g.label}" style="--i:${i};top:${U(RING_TOP + i * RING_GAP)}"><div class="disc">${EMBLEM[g.id]}${g.id === 'message' && unread ? `<em class="badge">${Math.min(99, unread)}</em>` : ''}</div></div>`).join('')}</div>
      <div class="rctx" id="rCtx"></div><div class="rpop" id="rPop"></div>
      <div class="rfoot"><b>${esc(this.s.name)}</b>　Lv${this.s.level}　${esc(this.game.floorDef.name)}　<span>クリック：選択　Esc：戻る</span></div></div>`;
    this.el.classList.add('on', 'ring');
    this.el.querySelectorAll('.ric').forEach((b) => b.onclick = (e) => { e.stopPropagation(); if (this.group === b.dataset.g) this.hideCtx(); else this.showCtx(b.dataset.g); });
    $('.ringmenu', this.el).onclick = (e) => { if (e.target.classList.contains('ringmenu') || e.target.classList.contains('rpop')) this.back(); };
    this.ui.audio.play('ui_open', { vol: 0.4 }); this.game.input.exitLock();
  }
  showCtx(gid) {
    this.group = gid; const g = GROUPS.find((x) => x.id === gid); const idx = GROUPS.indexOf(g);
    // icons wait in the centre; choosing one slides the column to the left to make room for the list and popups
    const rm = $('.ringmenu', this.el); const moved = !rm.classList.contains('side'); rm.classList.add('side');
    this.el.querySelectorAll('.ric').forEach((b) => b.classList.toggle('on', b.dataset.g === gid));
    const ctx = $('#rCtx', this.el); ctx.style.top = U(RING_TOP + idx * RING_GAP - (g.items.length > 3 ? 40 : 0));
    this.renderCtx();
    ctx.classList.toggle('late', moved); ctx.classList.remove('show'); this.layout(); void ctx.offsetWidth; ctx.classList.add('show');
    this.ui.audio.play('ui_ok', { vol: 0.3 });
  }
  // context list entries; Guild expands into its own sub-menus (info / applications / founding or settings)
  ctxItems(g) {
    const out = [];
    for (const it of g.items) {
      out.push({ id: it[0], en: it[1], jp: it[2] });
      if (it[0] === 'guild' && this.ctxSub === 'guild') for (const sub of this.guildSubs()) out.push(sub);
    }
    return out;
  }
  guildSubs() {
    const G = this.s.guild; const own = G && G.kind === 'own'; const napp = own ? (G.applicants || []).length : 0;
    return [
      { id: 'guild_info', en: 'Info', jp: 'ギルド情報', sub: true },
      { id: 'guild_join', en: own ? 'Applicants' : 'Join', jp: own ? '加入申請（承認）' : '加入申請', sub: true, badge: napp },
      { id: 'guild_found', en: own ? 'Settings' : 'Found', jp: own ? 'ギルド設定' : '設立', sub: true },
    ];
  }
  // still=true: re-render in place (only newly revealed sub-entries animate)
  renderCtx(still = false) {
    const g = GROUPS.find((x) => x.id === this.group); const ctx = $('#rCtx', this.el); if (!g || !ctx) return;
    const had = new Set([...ctx.querySelectorAll('.ci')].map((c) => c.dataset.p)); ctx.classList.toggle('still', still); if (still) ctx.classList.remove('late');
    const unread = (id) => id === 'message' && this.ui.unread ? this.ui.unread : 0;
    ctx.innerHTML = `<div class="ch">${g.label}</div>` + this.ctxItems(g).map((c, i) => {
      const on = this.pop === c.id || (c.id === 'guild' && this.ctxSub === 'guild');
      const n = c.badge || unread(c.id);
      return `<div class="ci ${c.sub ? 'sub' : ''} ${on ? 'on' : ''} ${still && !had.has(c.id) ? 'fresh' : ''}" data-p="${c.id}" style="--k:${i}"><i>${c.id === 'guild' ? (this.ctxSub === 'guild' ? '▾' : '▸') : CTX_ICON[c.id]}</i><b>${c.en}</b><small>${c.jp}</small>${n ? `<em>${n}</em>` : ''}</div>`;
    }).join('');
    ctx.querySelectorAll('.ci').forEach((c) => c.onclick = (e) => {
      e.stopPropagation(); const id = c.dataset.p;
      if (id === 'guild') {
        const opening = this.ctxSub !== 'guild'; this.ctxSub = opening ? 'guild' : null;
        if (opening) return this.openPopup('guild_info');
        if (this.pop && this.pop.startsWith('guild')) return this.closePopup();
        this.renderCtx(true); this.ui.audio.play('ui_ok', { vol: 0.3 }); return;
      }
      if (!id.startsWith('guild_')) this.ctxSub = null;
      this.openPopup(id);
    });
  }
  hideCtx() { this.group = null; this.ctxSub = null; const ctx = $('#rCtx', this.el); if (ctx) { ctx.classList.remove('show'); ctx.innerHTML = ''; } this.el.querySelectorAll('.ric').forEach((b) => b.classList.remove('on')); const rm = $('.ringmenu', this.el); if (rm) rm.classList.remove('side'); this.pop = null; const host = $('#rPop', this.el); if (host) host.innerHTML = ''; this.layout(); }
  // popup: standalone=true opens it without the ring (e.g. from an NPC)
  openPopup(id, standalone = false) {
    if (standalone || this.mode !== 'ring') {
      this.mode = 'pop'; this.group = null;
      this.el.innerHTML = `<div class="ringmenu solo" style="--pw:${POP_W}"><div class="rpop" id="rPop"></div></div>`; this.el.classList.add('on', 'ring');
      $('.ringmenu', this.el).onclick = (e) => { if (e.target.classList.contains('ringmenu') || e.target.classList.contains('rpop')) this.close(); };
      this.game.input.exitLock();
    }
    const swap = !standalone && this.mode === 'ring' && !!this.pop; // one popup takes the place of another: it only fades in
    this.pop = id; this.sel = null; this.ui.audio.play('ui_open', { vol: 0.35 });
    if (this.group === 'social') { this.ctxSub = id.startsWith('guild') ? 'guild' : null; this.renderCtx(true); }
    else this.el.querySelectorAll('.ci').forEach((c) => c.classList.toggle('on', c.dataset.p === id));
    if (id === 'message') { this.ui.unread = 0; this.el.querySelectorAll('.badge, .rctx .ci em').forEach((b) => b.remove()); }
    this.layout(); this.renderPopup(true, swap);
  }
  render() { if (this.mode === 'title_set') return this.openTitleSettings(this._titleClose); this.renderPopup(false); }
  renderPopup(anim, swap = false) {
    const id = this.pop; const host = $('#rPop', this.el); if (!host || !id) return;
    const P = this['pop_' + id]();
    // a fresh popup pops in; re-rendering the same one patches it in place (keeps its classes, so no animation replays)
    const live = host.querySelector('.win'), same = !anim && live && live.dataset.pop === id;
    const html = `<div class="win panel pop ${same ? ['anim', 'swap'].filter((c) => live.classList.contains(c)).join(' ') : anim ? (swap ? 'swap' : 'anim') : ''} ${P.cls || ''}" data-pop="${id}"><div class="head"><h2>${P.title}</h2>${(P.tabs || []).map(([k, l, c]) => `<div class="tab ${c || ''} ${k === P.cur ? 'on' : ''}" data-ptab="${k}">${l}</div>`).join('')}<button class="btn small sub x" data-close>✕</button></div><div class="body">${P.body}</div></div>`;
    if (same) morph(host, html); else host.innerHTML = html;
    host.querySelectorAll('[data-ptab]').forEach((t) => t.onclick = (e) => { e.stopPropagation(); this.ui.audio.play('ui_ok', { vol: 0.3 }); P.onTab(t.dataset.ptab); this.renderPopup(false); });
    host.querySelector('[data-close]').onclick = (e) => { e.stopPropagation(); this.closePopup(); };
    host.querySelector('.win').onclick = (e) => e.stopPropagation();
    if (this['bind_' + id]) this['bind_' + id]();
    if (P.after) P.after(host);
  }
  closePopup() {
    if (this._tvOff) this._tvOff(); this.cancelKeyWait();
    if (this.mode !== 'ring') return this.close();
    this.pop = null; const host = $('#rPop', this.el); if (host) host.innerHTML = ''; this.layout();
    if (this.ctxSub) { this.ctxSub = null; this.renderCtx(true); }
    this.el.querySelectorAll('.ci').forEach((c) => c.classList.remove('on')); this.ui.audio.play('ui_close', { vol: 0.3 });
  }
  // ================================================================ dialogs
  choice(title, text, opts) {
    return new Promise((res) => {
      if (this._choiceRes) { const r = this._choiceRes; this._choiceRes = null; r(-1); }
      this.mode = 'choice'; this.el.classList.remove('ring');
      this.el.innerHTML = `<div class="win panel choice"><div class="head"><h2>${esc(title)}</h2></div><div class="body"><p>${esc(text)}</p><div class="list">${opts.map((o, i) => `<div class="li" data-ch="${i}"><div class="d"><b>${esc(o)}</b></div></div>`).join('')}</div></div></div>`;
      this.el.classList.add('on'); this.game.input.exitLock(); this.ui.audio.play('ui_open', { vol: 0.35 });
      this._choiceRes = res;
      this.bind('[data-ch]', (d) => { const r = this._choiceRes; this._choiceRes = null; this.close(); r(Number(d.ch)); });
    });
  }
  // ================================================================ STATUS group
  playerFull(size = 420) { const s = this.s; const gear = this.p.constructor.gearOf(s); return renderPortrait(playerType(s.app, gear), 'pf' + JSON.stringify(s.app) + gearKey(gear), size, { full: true, aspect: 0.62, yaw: 0.45 }); }
  pop_player() { return { title: 'Player　ステータス', body: this.tab_status() }; }
  bind_player() { this.bind_status(); }
  pop_items() { return { title: 'Items　アイテム', body: this.tab_items() }; }
  pop_quests() { return { title: 'Quests　クエスト', body: this.tab_quests() }; }
  // ---------------------------------------------------------------- skills: the equipped weapon type's tree + unique trees
  // v0.6: only the tree of the weapon type in hand is shown (it follows the equipment), and apart from it the trees of
  // 体術 once it is learnt (v0.13), and the unique skills unlocked so far (二刀流...), whatever the weapon. The common tree is gone.
  // The tree sits in a viewport that can be zoomed (mouse wheel) and panned (right drag / left drag on empty space).
  skillTabs() { const S = this.p.stats, s = this.s; return [...new Set([S.itemType || 'sword', ...(martialOn(s) ? [MARTIAL] : []), ...UNIQUES.filter((u) => uniqueOn(s, u.id)).map((u) => u.tree)])]; } // (神聖剣 in hand: its tree comes first, once)
  skillTreeOf() {
    const tabs = this.skillTabs(), S = this.p.stats;
    if (this._skillWt !== S.wtype) { this._skillWt = S.wtype; this.skillTree = null; } // the equipment changed: open on what is in hand now
    if (!this.skillTree || !tabs.includes(this.skillTree)) this.skillTree = tabs.includes(S.wtype) ? S.wtype : tabs[0];
    return this.skillTree;
  }
  skillPos(k) {
    const L = treeLayout(k.tree), C = L.size / 2;
    if (!k.branch) return [C, C];
    const br = BRANCH_BY_ID[k.branch]; const a = (br.angle + (k.off || 0)) * Math.PI / 180;
    return [C + Math.sin(a) * L.rad[k.ring], C - Math.cos(a) * L.rad[k.ring]];
  }
  treeView(tree) {
    this.views = this.views || {};
    if (!this.views[tree]) { const L = treeLayout(tree); const z = Math.min(SV_W, SV_H) / L.size; this.views[tree] = { z, fit: z, x: (SV_W - L.size * z) / 2, y: (SV_H - L.size * z) / 2 }; }
    return this.views[tree];
  }
  pop_skills() {
    const s = this.s, S = this.p.stats; const tree = this.skillTreeOf(); const L = treeLayout(tree), C = L.size / 2;
    const list = skillsOfTree(tree);
    if (!this.skillSel || !SKILL_BY_ID[this.skillSel] || SKILL_BY_ID[this.skillSel].tree !== tree) this.skillSel = rootOf(tree);
    const sel = SKILL_BY_ID[this.skillSel];
    const rings = L.rad.slice(1).map((r) => `<circle cx="${C}" cy="${C}" r="${r}" class="rg"/>`).join('');
    const links = [];
    for (const k of list) for (const q of k.req || []) { const a = this.skillPos(SKILL_BY_ID[q]), b = this.skillPos(k); const on = rankOf(s, q) > 0 && rankOf(s, k.id) > 0; links.push(`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="${on ? 'on' : rankOf(s, q) > 0 ? 'half' : ''}"/>`); }
    const brs = BRANCHES.filter((b) => b.tree === tree && !b.plain);
    const brLabels = brs.map((b) => { const a = (b.angle + b.lab) * Math.PI / 180, n = L.rad.length - 3; const r = (L.rad[n] + L.rad[n + 1]) / 2; const x = C + Math.sin(a) * r, y = C - Math.cos(a) * r; return `<div class="brl" style="left:${U(x - 17)};top:${U(y - 17)};color:${b.color}">${b.name}</div>`; }).join('');
    const nodes = list.map((k) => {
      const [x, y] = this.skillPos(k); const r = rankOf(s, k.id); const can = canLearn(s, k); const reqOk = reqMet(s, k);
      const br = BRANCH_BY_ID[k.branch]; const big = k.type === 'root' ? 76 : k.type === 'art' ? 62 : 54;
      const icon = k.type === 'root' && k.wt && k.wt !== MARTIAL ? gearIcon({ slot: 'weapon', wtype: k.wt, grade: 3 }) : skillIcon(k.id);
      return `<div class="sn ${k.type} ${r > 0 ? 'has' : ''} ${can ? 'can' : ''} ${!reqOk && r === 0 ? 'lock' : ''} ${sel.id === k.id ? 'sel' : ''}" data-skill="${k.id}" title="${esc(k.name)}" style="left:${U(x - big / 2)};top:${U(y - big / 2)};width:${U(big)};height:${U(big)};--c:${br ? br.color : '#ffe7a6'}"><img src="${icon}">${k.max > 1 && r > 0 ? `<i>${r}</i>` : ''}${k.type !== 'root' ? `<u>${esc(k.name.replace(/《.*》/, '').replace(/^奥義・/, '奥義・'))}</u>` : ''}</div>`;
    }).join('');
    const v = this.treeView(tree);
    // detail
    const r = rankOf(s, sel.id); const br = BRANCH_BY_ID[sel.branch];
    const reqTxt = sel.req ? sel.req.map((q) => SKILL_BY_ID[q].name.replace(/《.*》/, '')).join(sel.any ? ' または ' : ' と ') : '';
    const block = sel.type === 'art' ? artBlockReason(sel, S.wtype, S.hasShield) : '', hands = sel.type === 'art' ? handBlock(sel, S.wtype, true) : '';
    const lvNg = sel.lv && s.level < sel.lv;
    const learnBtn = r >= sel.max ? '<span class="tagok">習得済み</span>' : `<button class="btn small" data-learn="${sel.id}" ${canLearn(s, sel) ? '' : 'disabled'}>習得（${sel.cost}pt）</button>${lvNg ? `<small class="note">Lv${sel.lv}で習得できます</small>` : ''}`;
    const slots = Array.from({ length: slotCount(s) }, (_, i) => i), keyOf = (i) => esc(this.game.input.label('skill' + (i + 1))); // (体術 has two of its own once it is learnt, v0.16)
    const setBtns = sel.type === 'art' && r > 0 ? `<div class="setbtns">セット先：${slots.filter((i) => slotTakes(i, sel.id)).map((i) => `<button class="btn small ${s.skillSet[i] === sel.id ? '' : 'sub'}" data-setart="${i}">${keyOf(i)}</button>`).join('')}</div>` : '';
    const where = br ? `【${TREE_BY_ID[tree].label}・${br.name}】` : `【${TREE_BY_ID[tree].label}・中心】`;
    const kindTxt = sel.type === 'art' ? (tree === MARTIAL ? '基本技' : 'ソードスキル') : sel.type === 'root' ? '起点' : 'パッシブ';
    const detail = `<div class="card sdet"><div class="sh"><img src="${sel.type === 'root' && sel.wt && sel.wt !== MARTIAL ? gearIcon({ slot: 'weapon', wtype: sel.wt, grade: 3 }) : skillIcon(sel.id)}"><div><b>${esc(sel.name)}</b><small style="color:${br ? br.color : 'var(--gold)'}">${where}${kindTxt}　Lv ${r}/${sel.max}</small></div></div>
      <p>${esc(sel.desc)}</p>${sel.type === 'art' ? `<div class="kv"><span>対応武器</span><b>${sel.wt === MARTIAL ? 'どの武器でも' : WT_LABEL[sel.wt]}${sel.needShield ? '（盾が必要）' : ''}</b></div><div class="kv"><span>再使用</span><b>${sel.cd}秒</b></div>${sel.mul ? `<div class="kv"><span>威力</span><b>×${sel.mul}</b></div>` : ''}${block ? `<div class="warn">${esc(block)}。セットはできますが、発動できません。</div>` : hands ? `<div class="warn">今の装備（${WT_LABEL[S.wtype]}）では、武器を構えている間は使えません。武器を納めている間は使えます。</div>` : ''}` : ''}
      ${sel.type === 'passive' && sel.wt && sel.wt !== S.wtype && sel.wt !== MARTIAL ? `<div class="warn">${WT_LABEL[sel.wt]}を装備している時だけ効果があります</div>` : ''}
      ${reqTxt && sel.type !== 'root' ? `<div class="kv"><span>前提</span><b>${esc(reqTxt)}</b></div>` : ''}${sel.lv ? `<div class="kv"><span>必要レベル</span><b class="${lvNg ? 'dn' : ''}">Lv${sel.lv}</b></div>` : ''}${sel.type !== 'root' ? `<div class="acts">${learnBtn}</div>` : ''}${setBtns}</div>`;
    const slotHtml = (i) => { const id = s.skillSet[i]; const k = id && SKILL_BY_ID[id]; const ok = k && artUsable(k, S.wtype, S.hasShield); return `<div class="aslot ${k ? '' : 'empty'} ${k && !ok ? 'ng' : ''}" data-slotart="${i}"><em>${keyOf(i)}</em>${k ? `<img src="${skillIcon(id)}"><b>${esc(k.name.replace(/《.*》/, ''))}<small>${WT_LABEL[k.wt] || ''}</small></b><span data-clear="${i}">×</span>` : '<b>空き</b>'}</div>`; };
    const set = slots.filter((i) => i < ART_SLOTS).map(slotHtml).join(''), mset = slots.filter((i) => i >= ART_SLOTS).map(slotHtml).join('');
    const arts = ARTS.filter((k) => rankOf(s, k.id) > 0);
    return {
      title: 'Skills', cls: 'skillpop',
      tabs: this.skillTabs().map((id, i) => { const t = TREE_BY_ID[id]; return [id, `${id === S.wtype ? '⚔' : t.unique ? '✦' : ''}${t.label}`, t.unique ? 'uq' + (i > 0 && !TREE_BY_ID[this.skillTabs()[i - 1]].unique ? ' uq1' : '') : '']; }), cur: tree,
      onTab: (t) => { this.skillTree = t; this.skillSel = rootOf(t); },
      body: `<div class="skillwrap"><div class="sview" data-tree="${tree}"><div class="stree" style="width:${U(L.size)};height:${U(L.size)};transform:translate(${U(v.x)},${U(v.y)}) scale(${v.z})"><svg viewBox="0 0 ${L.size} ${L.size}">${rings}${links.join('')}</svg>${brLabels}${nodes}</div>
          <div class="svctl"><button class="btn small sub" data-zin title="拡大">＋</button><button class="btn small sub" data-zout title="縮小">－</button><button class="btn small sub" data-zfit title="全体表示">⟲</button></div>
          <div class="svhint">右ドラッグ：移動　ホイール：拡大・縮小</div>${tree !== S.wtype && tree !== MARTIAL ? `<div class="svwarn">${tree === 'dual' ? '二刀流のソードスキルは、片手直剣を2本（右手・左手）装備している時だけ発動します' : S.wtype === 'dual' ? '二刀流の間は、片手直剣のソードスキルは発動しません' : `装備中の武器は${WT_LABEL[S.wtype]}です。このツリーのソードスキルは${WT_LABEL[tree]}装備時のみ発動します`}</div>` : ''}</div>
        <div class="sside"><div class="pts">スキルポイント <b>${s.skillPoints}</b></div>${detail}
        <div class="card"><h3>ソードスキル・セット（${[0, 1, 2, 3].map(keyOf).join('') === '1234' ? '1〜4' : [0, 1, 2, 3].map(keyOf).join(' ')}キー）</h3><div class="aset">${set}</div>${mset ? `<h3 style="margin-top:10px">体術スロット（${keyOf(4)}・${keyOf(5)}キー）</h3><div class="aset mart">${mset}</div>` : ''}<small class="note">どの武器のスキルもセットできますが、発動できるのは装備中の武器（${WT_LABEL[S.wtype]}）のスキル${martialOn(s) ? 'と体術' : ''}だけです。発動できないスキルは赤く表示されます。${mset ? '体術スロットには体術だけをセットできます。' : ''}${uniqueOn(s, 'dual') ? '二刀流の間は片手直剣のスキルは使えず、片手直剣1本の時は二刀流のスキルは使えません。' : ''}</small>
        ${arts.length ? `<div class="artlist">${arts.map((k) => `<img src="${skillIcon(k.id)}" title="${esc(k.name)}（${WT_LABEL[k.wt]}）" data-quick="${k.id}" class="${s.skillSet.includes(k.id) ? 'in' : ''} ${artUsable(k, S.wtype, S.hasShield) ? '' : 'ng'}">`).join('')}</div>` : ''}</div>
        <div style="text-align:right"><button class="btn small sub" data-sreset>すべて振り直す（${fmt(this.skillResetCost())} クラウン）</button></div></div></div>`,
      after: (host) => this.bindTreeView(host, tree),
    };
  }
  bindTreeView(host, tree) {
    if (this._tvOff) this._tvOff();
    const view = host.querySelector('.sview'), el = host.querySelector('.stree'); if (!view || !el) return;
    const L = treeLayout(tree); const v = this.treeView(tree);
    const apply = () => { el.style.transform = `translate(${U(v.x)},${U(v.y)}) scale(${v.z})`; };
    const unit = () => view.getBoundingClientRect().width / SV_W; // screen pixels per UI unit
    const keep = () => { const S = L.size * v.z; v.x = clamp(v.x, SV_W / 2 - S, SV_W / 2); v.y = clamp(v.y, SV_H / 2 - S, SV_H / 2); };
    const zoomAt = (f, cx, cy) => { const nz = clamp(v.z * f, v.fit * 0.8, 2.4); v.x = cx - (cx - v.x) * nz / v.z; v.y = cy - (cy - v.y) * nz / v.z; v.z = nz; keep(); apply(); };
    view.onwheel = (e) => { e.preventDefault(); e.stopPropagation(); const r = view.getBoundingClientRect(), k = unit(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, (e.clientX - r.left) / k, (e.clientY - r.top) / k); };
    view.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); };
    let drag = null;
    view.onmousedown = (e) => {
      const onNode = e.target.closest('.sn, .svctl');
      if (e.button === 2 || e.button === 1 || (e.button === 0 && !onNode)) { drag = { x: e.clientX, y: e.clientY, k: unit() }; view.classList.add('drag'); e.preventDefault(); }
    };
    const move = (e) => { if (!drag) return; v.x += (e.clientX - drag.x) / drag.k; v.y += (e.clientY - drag.y) / drag.k; drag.x = e.clientX; drag.y = e.clientY; keep(); apply(); };
    const up = () => { if (drag) { drag = null; view.classList.remove('drag'); } };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    this._tvOff = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); this._tvOff = null; };
    const btn = (sel, fn) => { const b = view.querySelector(sel); if (b) b.onclick = (e) => { e.stopPropagation(); fn(); this.ui.audio.play('ui_ok', { vol: 0.2 }); }; };
    btn('[data-zin]', () => zoomAt(1.25, SV_W / 2, SV_H / 2)); btn('[data-zout]', () => zoomAt(1 / 1.25, SV_W / 2, SV_H / 2));
    btn('[data-zfit]', () => { v.z = v.fit; v.x = (SV_W - L.size * v.z) / 2; v.y = (SV_H - L.size * v.z) / 2; apply(); });
  }
  skillResetCost() { return 80 * this.s.level; }
  bind_skills() {
    const s = this.s;
    this.bind('[data-skill]', (d) => { this.skillSel = d.skill; this.render(); this.ui.audio.play('ui_ok', { vol: 0.25 }); });
    this.bind('[data-learn]', (d) => { const k = SKILL_BY_ID[d.learn]; if (!canLearn(s, k)) { this.ui.audio.play('deny', { vol: 0.4 }); return; } s.skills[k.id] = (s.skills[k.id] || 0) + 1; s.skillPoints -= k.cost; this.p.recompute(); this.ui.audio.play('skill'); if (k.type === 'art') { const i = s.skillSet.findIndex((x, q) => !x && slotTakes(q, k.id)); if (i >= 0 && !s.skillSet.includes(k.id)) s.skillSet[i] = k.id; this.ui.toast(`ソードスキル《${k.name}》を習得！`, 'good'); } this.ui.skillEls = null; this.game.saveGame(); this.render(); });
    const put = (i, id) => { const j = s.skillSet.indexOf(id); if (j >= 0) s.skillSet[j] = null; s.skillSet[i] = id; this.ui.skillEls = null; this.ui.audio.play('equip', { vol: 0.5 }); this.render(); };
    this.bind('[data-setart]', (d) => put(Number(d.setart), this.skillSel));
    this.bind('[data-quick]', (d) => { const free = s.skillSet.map((x, q) => (!x && slotTakes(q, d.quick) ? q : -1)).filter((q) => q >= 0), i = SKILL_BY_ID[d.quick].wt === MARTIAL && free.length ? free[free.length - 1] >= ART_SLOTS ? free.find((q) => q >= ART_SLOTS) : free[0] : free.length ? free[0] : -1; if (s.skillSet.includes(d.quick)) { this.skillSel = d.quick; this.skillTree = SKILL_BY_ID[d.quick].tree; return this.render(); } if (i < 0) return this.ui.toast('空きスロットがありません（×で外せます）'); put(i, d.quick); });
    this.bind('[data-slotart]', (d) => { const id = s.skillSet[Number(d.slotart)]; if (id) { this.skillSel = id; this.skillTree = SKILL_BY_ID[id].tree; this.render(); } else { const k = SKILL_BY_ID[this.skillSel]; if (k && k.type === 'art' && rankOf(s, k.id)) { if (!slotTakes(Number(d.slotart), k.id)) return this.ui.toast('体術スロットには、体術だけをセットできます', 'warn'); put(Number(d.slotart), k.id); } } });
    this.bind('[data-clear]', (d) => { s.skillSet[Number(d.clear)] = null; this.ui.skillEls = null; this.render(); });
    this.bind('[data-sreset]', async () => {
      const c = this.skillResetCost(); const spent = Object.entries(s.skills).reduce((a, [id, r]) => a + (rankOf(s, id) && SKILL_BY_ID[id] && SKILL_BY_ID[id].type !== 'root' ? r * SKILL_BY_ID[id].cost : 0), 0);
      if (!spent) return this.ui.toast('振り直すスキルがありません'); if (s.cr < c) return this.ui.toast('クラウンが足りません', 'warn');
      s.cr -= c; s.skillPoints += spent; s.skills = baseSkills(s); s.skillSet = s.skillSet.map((id) => (id && rankOf(s, id) > 0 ? id : null)); this.p.recompute(); this.ui.skillEls = null; this.ui.toast(`スキルを振り直した（${spent}pt 返還）`, 'good'); this.game.saveGame(); this.render();
    });
  }
  // ---------------------------------------------------------------- equipment: 7 slots around a full-body view
  pop_equip() {
    const s = this.s; const S = this.p.stats; const wt = S.wtype; const dualOn = uniqueOn(s, 'dual');
    const slot = this.slotSel || 'weapon';
    const w2 = S.dual ? S.weapon2 : null;
    // 二刀流を習得済みなら、武器は2本まで選べる（選んだ順に 右手・左手）
    const multi = dualOn && slot === 'weapon';
    if (multi && !this.wsel) this.wsel = [s.equipped.weapon, w2 && w2.uid].filter(Boolean);
    const wsel = multi ? this.wsel : null;
    const slotBtn = (k) => {
      if (k === 'shield' && wt === 'holy') return `<div class="eslot left ${slot === 'shield' ? 'sel' : ''}" data-slot="shield"><img src="${gearIcon({ slot: 'shield', look: 'kite', grade: 4 })}"><small>盾（一対）</small></div>`; // 神聖剣: the set's shield, not changeable
      if (k === 'shield' && w2) return `<div class="eslot left ${slot === 'weapon' ? 'sel' : ''}" data-slot="weapon"><img src="${gearIcon(w2)}"><small>左手</small><b class="${gc(w2)}">${w2.plus ? '+' + w2.plus : ''}</b></div>`;
      const it = equippedItem(s, k); const off = k === 'shield' && TWO_HANDED(wt);
      return `<div class="eslot ${k === slot ? 'sel' : ''} ${off ? 'off' : ''}" data-slot="${k}">${it ? `<img src="${gearIcon(it)}">` : '<div class="ph"></div>'}<small>${k === 'weapon' && w2 ? '右手' : slotName[k]}</small>${it ? `<b class="${gc(it)}">${it.plus ? '+' + it.plus : ''}</b>` : ''}</div>`;
    };
    const mv = (g) => { const m = gearMain(g); return m.atk || m.def + m.hp / 10; }; const list = s.gear.filter((g) => g.slot === slot).sort((a, b) => b.floor - a.floor || mv(b) - mv(a));
    const sel = list.find((g) => g.uid === this.sel) || equippedItem(s, slot) || list[0];
    const eqUid = s.equipped[slot];
    const eqMark = (g) => (g.uid === eqUid ? `<span class="eq">E${w2 ? '右' : ''}</span>` : w2 && g.uid === w2.uid ? '<span class="eq">E左</span>' : '');
    const handMark = (g) => { const i = wsel ? wsel.indexOf(g.uid) : -1; return i < 0 ? '' : `<span class="hand h${i}">${wsel.length > 1 ? (i ? '左手' : '右手') : '選択'}</span>`; };
    const isSel = (g) => (wsel ? wsel.includes(g.uid) : sel && g.uid === sel.uid);
    const items = list.map((g) => `<div class="li ${isSel(g) ? 'sel' : ''}" data-gear="${g.uid}"><img src="${gearIcon(g)}"><div class="d"><b class="${gc(g)}">${esc(g.name)}${g.plus ? ` +${g.plus}` : ''}</b><small>${g.wtype ? weaponTypeLabel(g.wtype) + ' / ' : ''}${g.prof ? `熟練Lv${g.prof.lv} / ` : ''}${gearLine(g, false)}</small></div>${handMark(g)}${eqMark(g)}</div>`).join('') || `<div class="empty">${slotName[slot]}の装備品を持っていない。<br>装備はボスを倒すと手に入る。</div>`;
    let detail = '<div class="card"><h3>装備の入手</h3><p style="color:var(--sub)">装備品は各層の迷宮楼の守護者（ボス）だけが落とす。上の層ほど強い品が手に入る。同じ装備でも一つひとつ性能が違う。</p></div>';
    const show = wsel ? list.find((g) => g.uid === this.sel) || list.find((g) => g.uid === wsel[wsel.length - 1]) || sel : sel;
    if (show) {
      const eq2 = wsel ? { ...s.equipped, weapon: wsel[0] || s.equipped.weapon, weapon2: wsel[1] || null } : { ...s.equipped, [slot]: show.uid };
      const tmp = { ...s, equipped: eq2 }; const after = computeStats(tmp, this.p.buffValues());
      const cmp = (label, a, b, f = (v) => v, lessIsBetter = false) => `<div class="kv"><span>${label}</span><b>${f(a)}${a !== b ? ` → <span class="${(b > a) !== lessIsBetter ? 'up' : 'dn'}">${f(b)}</span>` : ''}</b></div>`;
      const w = show.wtype && weaponTypeDef(show.wtype);
      const same = wsel && wsel[0] === s.equipped.weapon && (wsel[1] || null) === (w2 ? w2.uid : null);
      const nm = (uid) => { const g = s.gear.find((x) => x.uid === uid); return g ? esc(g.name) + (g.plus ? ` +${g.plus}` : '') : ''; };
      let btn;
      if (wsel) btn = !wsel.length ? '<span style="color:var(--sub)">武器を選んでください</span>' : same ? '<span style="color:var(--sub)">装備中</span>' : `<button class="btn small" data-equipsel>${wsel.length > 1 ? '二刀流で装備する' : '装備する'}</button>`;
      else btn = eqUid === show.uid ? (slot === 'weapon' ? '<span style="color:var(--sub)">装備中</span>' : '<button class="btn sub small" data-unequip>外す</button>') : `<button class="btn small" data-equip="${show.uid}">装備する</button>`;
      const dualNote = wsel ? `<div class="dualsel"><b>✦ 二刀流</b>：片手直剣を2本選ぶと、選んだ順に <b>右手・左手</b> に持つ。1本だけなら片手直剣として持つ。<br>${wsel.length > 1 ? `右手：${nm(wsel[0])}<br>左手：${nm(wsel[1])}<br><span style="color:var(--sub)">左手の剣は攻撃力・効果の${Math.round(OFF_ATK * 100)}%が上乗せされる。</span>` : wsel.length ? (() => { const g0 = s.gear.find((x) => x.uid === wsel[0]) || {}; return g0.wtype === 'sword' ? `右手：${nm(wsel[0])}（1本だけなので片手直剣として持つ）` : `${nm(wsel[0])}（${weaponTypeLabel(g0.wtype)}）を持つ。二刀流にできるのは片手直剣だけ。`; })() : ''}${wsel.length ? '<br><button class="btn sub small" data-wclear>選択をやり直す</button>' : ''}</div>` : '';
      detail = `<div class="card"><h3 class="${gc(show)}">${esc(show.name)}${show.plus ? ` +${show.plus}` : ''}</h3><div style="color:var(--sub);margin-bottom:6px">${slotName[show.slot]}${w ? ' / ' + w.label : ''}　第${show.floor}層${this.showIV() ? `　<span class="tagok">個体値 ${show.iv}</span>` : ''}</div>
        <div style="margin-bottom:8px">${gearLine(show, show.slot !== 'weapon')}</div>${profHtml(show)}${w ? `<div class="wt">速度×${w.speed}　射程${w.range}m　威力×${w.mul}${w.shield ? '' : '　<b>両手武器（盾不可）</b>'}</div>` : ''}
        ${upLine(show) ? `<div class="wt">強化：${upLine(show)}</div>` : ''}${dualNote}${show.wtype === 'holy' ? `<div class="dualsel"><b>✦ 神聖剣</b>：剣と盾が一対の武器（盾の枠は使わない。防御・HPは盾の分）。<br>体の大きさほどの盾で受け止めた攻撃のダメージは<b>完全に無効</b>になる（ガード不能の攻撃は防げない。スタミナは減る）。<br>耐久力が0になっても<b>壊れない</b>。敵を斬るとその命を吸い、耐久力が戻る。<br>強さは到達した最も高い層（現在 第${show.floor}層）に合わせて上がる。売却はできない。</div>` : ''}
        <h3 style="margin-top:10px">装備した場合${after.dual ? '（二刀流）' : ''}</h3>${cmp('攻撃力', S.atk, after.atk)}${cmp('防御力', S.def, after.def)}${cmp('最大HP', S.maxHp, after.maxHp)}${cmp('攻撃速度', Math.round(S.aspd * 100), Math.round(after.aspd * 100), (v) => v + '%')}${cmp('ガード軽減', Math.round(S.guard * 100), Math.round(after.guard * 100), (v) => v + '%')}${cmp('移動速度', Math.round(S.moveSpeed * 10) / 10, Math.round(after.moveSpeed * 10) / 10, (v) => v + ' m/s')}${cmp('装備重量', S.load, after.load, undefined, true)}${after.over > 0 ? `<div class="warn">重量超過（${after.load} / 筋力 ${after.strength}）：移動・攻撃が遅くなり、スタミナが減り続けます。</div>` : ''}
        <div style="margin-top:10px">${btn}</div></div>`;
      if (slot === 'shield' && wt === 'holy') detail += '<div class="warn">神聖剣は剣と盾が一対の武器です。装備中は神聖剣の盾を使うため、ほかの盾は効果がありません。</div>';
      if (slot === 'shield' && TWO_HANDED(wt)) detail += `<div class="warn">${S.dual ? '二刀流の間は、盾は使えません。' : '両手武器を装備中のため、盾の効果は無効です。'}</div>`;
    }
    return {
      title: 'Equipment　装備', cls: 'wide',
      body: `<div class="equip3"><div class="doll"><div class="scol">${['head', 'body', 'lower'].map(slotBtn).join('')}</div><img class="fig" src="${this.playerFull()}"><div class="scol">${['weapon', 'shield', 'hands', 'feet'].map(slotBtn).join('')}</div>
        <div class="dstat">攻撃 <b>${S.atk}</b>　防御 <b>${S.def}</b>　HP <b>${S.maxHp}</b><br>${weaponTypeLabel(wt)}${S.hasShield ? '＋盾' : ''}${this.sheathRow()}</div></div>
        <div class="elist"><h3>${slotName[slot]}${multi ? '<small class="uqtag">✦ 二刀流：2本まで選べる</small>' : ''}</h3><div class="list">${items}</div></div><div class="edet">${detail}</div></div>`,
    };
  }
  // where the put-away weapon is carried (v0.6.1): one-handed sword, dagger and 二刀流 have a choice
  sheathRow() {
    const s = this.s, k = sheathKey(s), l = SHEATH_POS[k]; if (!l) return '';
    const cur = sheathPosOf(s, k);
    return `<div class="sheathsel"><span>鞘の位置</span>${l.map(([v, lb]) => `<button class="sp ${v === cur ? 'on' : ''}" data-sheath="${v}">${lb}</button>`).join('')}</div>`;
  }
  // apply a new weapon set (right hand, optional left hand), with the weapon-type toast
  equipWeapons(r, l) {
    const s = this.s; const before = this.p.stats.wtype;
    s.equipped.weapon = r; s.equipped.weapon2 = l || null;
    this.p.recompute(); this.p.refreshLook(); this.ui.audio.play('equip');
    const S = this.p.stats; const it = s.gear.find((g) => g.uid === r);
    this.ui.toast(S.dual ? `二刀流：右手に ${S.weapon.name}、左手に ${S.weapon2.name}` : `${it.name} を装備した`);
    if (S.wtype !== before) { const lb = weaponTypeLabel(S.wtype); this.ui.toast(`武器種が「${lb}」に変わった。攻撃モーションと、発動できるソードスキル（${lb}のツリー）が変わる`, 'good'); this.ui.skillEls = null; this.skillTree = S.wtype; }
    this.wsel = null; this.game.saveGame(); this.render();
  }
  bind_equip() {
    this.bind('[data-slot]', (d) => { this.slotSel = d.slot; this.sel = null; this.wsel = null; this.render(); });
    this.bind('[data-gear]', (d) => {
      this.sel = d.gear;
      if (this.wsel && (this.slotSel || 'weapon') === 'weapon') { // dual-capable: toggle, in click order (1st = right, 2nd = left)
        const g = this.s.gear.find((x) => x.uid === d.gear); const ws = this.wsel; const sword = (uid) => (this.s.gear.find((x) => x.uid === uid) || {}).wtype === 'sword';
        if (ws.includes(d.gear)) this.wsel = ws.filter((u) => u !== d.gear);
        else if (g.wtype !== 'sword' || ws.length >= 2 || !ws.every(sword)) this.wsel = [d.gear];
        else this.wsel = [...ws, d.gear];
      }
      this.render();
    });
    this.bind('[data-wclear]', () => { this.wsel = []; this.render(); });
    this.bind('[data-sheath]', (d) => {
      const s = this.s, k = sheathKey(s); if (!SHEATH_POS[k] || sheathPosOf(s, k) === d.sheath) return;
      s.sheathPos = { ...(s.sheathPos || {}), [k]: d.sheath }; this.p.refreshLook(); this.ui.audio.play('equip', { vol: 0.5 });
      this.ui.toast(`鞘の位置を「${SHEATH_POS[k].find((e) => e[0] === d.sheath)[1]}」にした`); this.game.saveGame(); this.render();
    });
    this.bind('[data-equipsel]', () => { const [r, l] = this.wsel || []; if (r) this.equipWeapons(r, l); });
    this.bind('[data-equip]', (d) => {
      const it = this.s.gear.find((g) => g.uid === d.equip);
      if (it.slot === 'weapon') return this.equipWeapons(it.uid, null);
      this.s.equipped[it.slot] = it.uid; this.p.recompute(); this.p.refreshLook(); this.ui.audio.play('equip'); this.ui.toast(`${it.name} を装備した`);
      this.game.saveGame(); this.render();
    });
    this.bind('[data-unequip]', () => { const sl = this.slotSel || 'weapon'; if (sl === 'weapon') return; this.s.equipped[sl] = null; this.p.recompute(); this.p.refreshLook(); this.render(); });
  }
  // ================================================================ SOCIAL group
  pop_party() {
    const s = this.s, g = this.game; const inTown = g.area.kind === 'field' && g.inTownNow();
    const mem = (s.party || []).map((id) => COMPANION_BY_ID[id]).filter(Boolean);
    const card = (c, inP) => `<div class="pm"><img src="${renderPortrait(g.party.find((x) => x.def.id === c.id) ? g.party.find((x) => x.def.id === c.id).type : this.companionType(c), 'cp' + c.id, 160)}"><div class="d"><b>${esc(c.name)}</b><small>${c.role}／${WEAPON_TYPES[c.wtype].label}</small><p>${esc(c.desc)}</p></div>${inP ? `<button class="btn small sub" data-kick="${c.id}">外す</button>` : `<button class="btn small" data-invite="${c.id}" ${inTown && mem.length < MAX_PARTY ? '' : 'disabled'}>誘う</button>`}</div>`;
    const cands = COMPANIONS.filter((c) => !s.party.includes(c.id) && c.need(s));
    const locked = COMPANIONS.filter((c) => !c.need(s)).length;
    return {
      title: 'Party　パーティ',
      body: `<div class="card"><h3>パーティメンバー（${mem.length + 1}/${MAX_PARTY + 1}）</h3><div class="pm me"><img src="${this.ui.portrait('player')}"><div class="d"><b>${esc(s.name)}　<span class="tagok">リーダー</span></b><small>Lv${s.level}／${weaponTypeLabel(this.p.stats.wtype)}</small></div></div>${mem.map((c) => card(c, true)).join('') || '<div class="empty">仲間はいない。街の冒険者を誘ってみよう。</div>'}</div>
        <div class="card"><h3>声をかけられる冒険者</h3>${inTown ? '' : '<div class="warn">仲間を誘えるのは街の中にいる時だけです。</div>'}${cands.map((c) => card(c, false)).join('') || '<div class="empty">今は誘える冒険者がいない。</div>'}${locked ? `<small class="note">攻略を進めると、新たな冒険者と知り合える（あと${locked}人）。</small>` : ''}</div>
        <small class="note">仲間はあなたについて来て、近くの敵と戦う。与ダメージはあなたの攻撃力に比例する。</small>`,
    };
  }
  companionType(c) { const gear = { weapon: { uid: 'cw_' + c.id, wtype: c.wtype, grade: 1 }, shield: c.shield ? { uid: 'cs_' + c.id, slot: 'shield', look: 'round', grade: 1 } : null }; return playerType(c.app, gear); }
  bind_party() {
    const s = this.s;
    this.bind('[data-invite]', (d) => { if (s.party.length >= MAX_PARTY) return; const c = COMPANION_BY_ID[d.invite]; s.party.push(c.id); this.game.spawnParty(); this.ui.toast(`${c.name}がパーティに加わった`, 'good'); this.game.msg('party', `${c.name}「${c.line}」`); this.game.party.find((x) => x.def.id === c.id)?.say(c.line, 3.5); this.ui.audio.play('quest'); this.game.saveGame(); this.render(); });
    this.bind('[data-kick]', (d) => { const c = COMPANION_BY_ID[d.kick]; s.party = s.party.filter((x) => x !== c.id); this.game.spawnParty(); this.ui.toast(`${c.name}がパーティを離れた`); this.game.msg('party', `${c.name}とパーティを解散した。`); this.game.saveGame(); this.render(); });
  }
  // ---- Guild: 情報 / 加入申請 / 設立（マスターは設定）
  gEmb(col, name) { return `<div class="gemb" style="--c:${col}"><span>${esc((name || '?').slice(0, 1))}</span></div>`; }
  guildRankCard() {
    const s = this.s; const R = guildRank(s); const ri = GUILD_RANKS.findIndex((x) => x.r === R.rank);
    const prog = R.next ? Math.min(1, (R.pts - GUILD_RANKS[ri].pts) / (R.next.pts - GUILD_RANKS[ri].pts)) : 1;
    return `<div class="card"><h3>冒険者ランク</h3><div class="grank"><div class="rk">${R.rank}</div><div class="d"><div class="bar"><i class="fill" style="width:${prog * 100}%;background:linear-gradient(90deg,#e8b94e,#ffe7a6)"></i></div><small>貢献度 ${R.pts}${R.next ? `　次のランク ${R.next.r} まで ${R.next.pts - R.pts}` : '　最高ランク'}</small><small>クエスト達成・層の攻略・決闘の勝利・レベルで上がる</small></div></div></div>`;
  }
  guildCondText(st) {
    const rec = GUILD_RECRUIT.find((x) => x[0] === st.recruit); const wl = st.weapon === 'any' ? '指定なし' : WEAPON_TYPES[st.weapon].label;
    return `${rec ? rec[1] : ''}　／　Lv${st.minLv}以上　／　武器種：${wl}`;
  }
  pop_guild() { return this.pop_guild_info(); }
  bind_guild() { this.bind_guild_info(); }
  pop_guild_info() {
    const s = this.s; const G = s.guild; const bonus = Math.round(guildBonus(s) * 100);
    let mine;
    if (!G) mine = `<div class="card"><h3>所属ギルド</h3><div class="empty">どのギルドにも所属していない。</div><small class="note">「加入申請」から既存のギルドに入るか、「設立」で自分のギルドを作れる。</small><div class="gbtns"><button class="btn small" data-gopen="guild_join">加入申請へ</button><button class="btn small sub" data-gopen="guild_found">設立へ</button></div>${s.guildApp ? `<div class="warn">《${esc((NPC_GUILD_BY_ID[s.guildApp.id] || {}).name || '')}》に加入申請中…（返事を待っている）</div>` : ''}</div>`;
    else if (G.kind === 'member') {
      const N = NPC_GUILD_BY_ID[G.id] || {};
      mine = `<div class="card"><h3>所属ギルド</h3><div class="gcard">${this.gEmb(G.color, G.name)}<div class="d"><b>${esc(G.name)}</b><small>ギルドマスター：${esc(N.master || G.master || '?')}　メンバー：${(N.members || 0) + 1}人</small><p>${esc(N.desc || '')}</p><div class="tagok">ギルドボーナス：獲得EXP・クラウン +${bonus}%</div></div></div><div class="gbtns"><button class="btn small sub" data-gquit>ギルドを脱退する</button></div></div>`;
    } else {
      const st = G.settings || defaultGuildSettings(); const mem = G.members || [];
      mine = `<div class="card"><h3>所属ギルド（あなたがマスター）</h3><div class="gcard">${this.gEmb(G.color, G.name)}<div class="d"><b>${esc(G.name)}</b><small>ギルドマスター：${esc(s.name)}　設立：第${G.floor}層　メンバー：${mem.length + 1}/${GUILD_MAX_MEMBERS + 1}人</small><small>募集条件：${this.guildCondText(st)}</small>${st.note ? `<p>「${esc(st.note)}」</p>` : ''}<div class="tagok">ギルドボーナス：獲得EXP・クラウン +${bonus}%（メンバー1人につき +1%、最大 +10%）</div></div></div>
        <h3 style="margin-top:10px">メンバー</h3><div class="gml"><div class="gm"><b>${esc(s.name)}</b><span class="tagok">マスター</span><small>Lv${s.level}・${weaponTypeLabel(this.p.stats.wtype)}</small></div>${mem.map((m, i) => `<div class="gm"><b>${esc(m.name)}</b><small>Lv${m.lv}・${WEAPON_TYPES[m.wtype] ? WEAPON_TYPES[m.wtype].label : '?'}</small><button class="btn small sub" data-gkick="${i}">除名</button></div>`).join('')}</div>
        ${mem.length ? '' : '<small class="note">まだメンバーはいない。条件を設定して募集すると、冒険者から加入申請が届く（パーティの仲間が自動で入ることはない）。</small>'}
        <div class="gbtns"><button class="btn small" data-gopen="guild_found">ギルド設定</button><button class="btn small" data-gopen="guild_join">加入申請${(G.applicants || []).length ? `（${G.applicants.length}件）` : ''}</button><button class="btn small sub" data-gleave>ギルドを解散する</button></div></div>`;
    }
    const act = this.game.activeQuests();
    return {
      title: 'Guild　ギルド情報',
      body: `${this.guildRankCard()}${mine}<div class="card"><h3>冒険者ギルド（受付：ミラ）</h3><div class="kv"><span>進行中の依頼</span><b>${act.length}件</b></div><div class="kv"><span>報告できる依頼</span><b>${act.filter((q) => q.state === 'ready').length}件</b></div><small class="note">依頼の受注・報告は街のギルド受付で行えます。</small></div>`,
    };
  }
  bind_guild_info() {
    const s = this.s;
    this.bind('[data-gopen]', (d) => this.openPopup(d.gopen));
    this.bind('[data-gkick]', async (d) => { const G = s.guild; const m = G.members[+d.gkick]; if (!m) return; const k = await this.choice('除名', `${m.name}をギルドから除名しますか？`, ['除名する', 'やめる']); if (k === 0) { G.members.splice(+d.gkick, 1); this.game.msg('guild', `${m.name}をギルド《${G.name}》から除名した。`); this.game.saveGame(); } this.reopenGuild('guild_info'); });
    this.bind('[data-gquit]', async () => { const G = s.guild; const k = await this.choice('ギルド脱退', `ギルド《${G.name}》を脱退しますか？`, ['脱退する', 'やめる']); if (k === 0) { s.guild = null; this.game.msg('guild', `ギルド《${G.name}》を脱退した。`); this.game.saveGame(); } this.reopenGuild('guild_info'); });
    this.bind('[data-gleave]', async () => { const G = s.guild; const k = await this.choice('ギルド解散', `ギルド《${G.name}》を解散しますか？（設立費用は戻らず、メンバーも離れます）`, ['解散する', 'やめる']); if (k === 0) { s.guild = null; this.game.msg('guild', `ギルド《${G.name}》を解散した。`); this.game.saveGame(); } this.reopenGuild('guild_info'); });
  }
  // choice() replaces the menu contents, so come back to the same guild page afterwards
  reopenGuild(id) { this.openRing(); this.showCtx('social'); this.openPopup(id); }
  pop_guild_join() {
    const s = this.s; const G = s.guild;
    if (G && G.kind === 'own') {
      const st = G.settings || defaultGuildSettings(); const ap = G.applicants || []; const full = (G.members || []).length >= GUILD_MAX_MEMBERS;
      return {
        title: 'Guild　加入申請',
        body: `<div class="card"><h3>《${esc(G.name)}》への加入申請（${ap.length}件）</h3><small class="note">募集条件：${this.guildCondText(st)}　— 条件を満たす冒険者だけが申請してくる。</small>
          ${st.recruit === 'closed' ? '<div class="warn">現在「募集停止」中のため、新しい申請は届かない。（ギルド設定で変更）</div>' : ''}${full ? '<div class="warn">メンバーが上限に達している。</div>' : ''}
          ${ap.map((a, i) => `<div class="gapp"><div class="d"><b>${esc(a.name)}</b><small>Lv${a.lv}・${WEAPON_TYPES[a.wtype] ? WEAPON_TYPES[a.wtype].label : '?'}</small><p>「${esc(a.line)}」</p></div><button class="btn small" data-gok="${i}" ${full ? 'disabled' : ''}>承認</button><button class="btn small sub" data-gng="${i}">拒否</button></div>`).join('') || '<div class="empty">申請はまだない。しばらく冒険していると届く。</div>'}</div>`,
      };
    }
    const app = s.guildApp;
    const card = (N) => {
      const conds = guildCondList(N, s); const ok = conds.every((c) => c[1]); const pending = app && app.id === N.id;
      const btn = G ? `<button class="btn small" disabled>${G.id === N.id ? '所属中' : '加入申請'}</button>`
        : pending ? `<button class="btn small sub" data-gcancel>申請を取り消す</button>`
        : `<button class="btn small" data-gjoin="${N.id}" ${ok && !app ? '' : 'disabled'}>${N.mode === 'open' ? '加入する' : '申請する'}</button>`;
      return `<div class="gapp">${this.gEmb(N.color, N.name)}<div class="d"><b>${esc(N.name)}　<small>${N.mode === 'open' ? '自由加入' : '承認制'}</small></b><small>マスター：${esc(N.master)}　メンバー：${N.members}人</small><p>${esc(N.desc)}</p><div class="gconds">${conds.map(([l, k]) => `<span class="${k ? 'ok' : 'ng'}">${k ? '✓' : '✗'} ${l}</span>`).join('')}</div>${pending ? '<small class="note">申請中…ギルドマスターの返事を待っている。</small>' : ''}</div>${btn}</div>`;
    };
    return {
      title: 'Guild　加入申請',
      body: `${G ? `<div class="warn">すでにギルド《${esc(G.name)}》に所属しています。別のギルドに入るには、ギルド情報から脱退してください。</div>` : ''}<div class="card"><h3>メンバー募集中のギルド</h3><small class="note">条件を満たしたギルドに加入できる。自由加入はすぐに、承認制はしばらくすると返事が来る。所属ギルドのメンバーになると獲得EXP・クラウン +3%。</small>${NPC_GUILDS.map(card).join('')}</div>`,
    };
  }
  bind_guild_join() {
    const s = this.s;
    this.bind('[data-gjoin]', (d) => {
      const N = NPC_GUILD_BY_ID[d.gjoin]; if (!N || s.guild || s.guildApp) return;
      if (!guildCondList(N, s).every((c) => c[1])) return this.ui.toast('加入条件を満たしていません', 'warn');
      if (N.mode === 'open') { s.guild = { kind: 'member', id: N.id, name: N.name, color: N.color, master: N.master, floor: this.game.floorN, at: Date.now() }; this.ui.toast(`ギルド《${N.name}》に加入した！`, 'good'); this.ui.audio.play('quest'); this.game.msg('guild', `ギルド《${N.name}》に加入した。`); }
      else { s.guildApp = { id: N.id, t: s.playTime }; this.ui.toast(`《${N.name}》に加入申請を送った。返事を待とう`); this.game.msg('guild', `ギルド《${N.name}》に加入申請を送った。`); }
      this.game.saveGame(); this.renderCtx(true); this.render();
    });
    this.bind('[data-gcancel]', () => { s.guildApp = null; this.ui.toast('加入申請を取り消した'); this.game.saveGame(); this.render(); });
    this.bind('[data-gok]', (d) => {
      const G = s.guild; const a = G.applicants[+d.gok]; if (!a || (G.members || []).length >= GUILD_MAX_MEMBERS) return;
      G.applicants.splice(+d.gok, 1); G.members.push({ name: a.name, lv: a.lv, wtype: a.wtype, at: Date.now() });
      this.ui.toast(`${a.name}がギルドに加入した`, 'good'); this.ui.audio.play('quest'); this.game.msg('guild', `${a.name}の加入を承認した。`); this.game.saveGame(); this.renderCtx(true); this.render();
    });
    this.bind('[data-gng]', (d) => { const G = s.guild; const a = G.applicants[+d.gng]; if (!a) return; G.applicants.splice(+d.gng, 1); this.game.msg('guild', `${a.name}の加入申請を断った。`); this.game.saveGame(); this.renderCtx(true); this.render(); });
  }
  // founding form, or the master's settings once the guild exists
  guildForm(st, isNew) {
    const col = this.gCol || EMBLEM_COLORS[0];
    return `<div class="set"><label>ギルド名</label><input type="text" id="gName" maxlength="12" placeholder="例：暁の剣" value="${esc(this.gName || '')}"></div>
      <div class="set"><label>紋章の色</label><div class="sw">${EMBLEM_COLORS.map((c) => `<span data-gcol="${c}" class="${col === c ? 'on' : ''}" style="background:${c}"></span>`).join('')}</div></div>
      <div class="set"><label>募集</label><div class="sw">${GUILD_RECRUIT.map(([k, l]) => `<span data-grec="${k}" class="${st.recruit === k ? 'on' : ''}">${l}</span>`).join('')}</div></div>
      <div class="set"><label>加入条件：レベル</label><select id="gMinLv">${GUILD_MIN_LV.map((v) => `<option value="${v}" ${st.minLv === v ? 'selected' : ''}>Lv${v}以上</option>`).join('')}</select></div>
      <div class="set"><label>加入条件：武器種</label><select id="gWeapon"><option value="any" ${st.weapon === 'any' ? 'selected' : ''}>指定なし</option>${Object.entries(WEAPON_TYPES).map(([k, w]) => `<option value="${k}" ${st.weapon === k ? 'selected' : ''}>${w.label}</option>`).join('')}</select></div>
      <div class="set"><label>募集メッセージ</label><input type="text" id="gNote" maxlength="24" placeholder="例：初心者歓迎！" value="${esc(st.note || '')}" style="flex:1"></div>
      ${isNew ? '' : ''}`;
  }
  pop_guild_found() {
    const s = this.s; const G = s.guild;
    if (G && G.kind === 'member') return { title: 'Guild　設立', body: `<div class="warn">ギルド《${esc(G.name)}》に所属しているため設立できません。ギルド情報から脱退すると設立できます。</div>` };
    if (G && G.kind === 'own') {
      if (this.gFormFor !== G.at) { this.gFormFor = G.at; this.gName = G.name; this.gCol = G.color; this.gSet = { ...defaultGuildSettings(), ...(G.settings || {}) }; }
      return { title: 'Guild　ギルド設定', body: `<div class="card"><h3>《${esc(G.name)}》の設定（ギルドマスター）</h3><small class="note">加入条件を満たす冒険者だけが申請してくる。「自由加入」は申請なしでそのまま加入、「承認制」は加入申請メニューで承認する。</small>${this.guildForm(this.gSet, false)}<div class="gbtns"><button class="btn" data-gsave>設定を保存</button></div></div>` };
    }
    if (!this.gSet || this.gFormFor) { this.gSet = defaultGuildSettings(); this.gFormFor = null; }
    const R = guildRank(s); const ri = GUILD_RANKS.findIndex((x) => x.r === R.rank); const canFound = GUILD_RANKS.findIndex((x) => x.r === GUILD_FOUND_RANK) <= ri;
    return {
      title: 'Guild　設立',
      body: `<div class="card"><h3>ギルドを設立する</h3><p style="color:var(--sub)">自分のギルドを作ると、獲得EXP・クラウンが常に +5%（メンバー1人につき +1%、最大 +10%）。条件：${GUILD_FOUND_RANK === 'F' ? 'Lv1から設立できる' : `ランク${GUILD_FOUND_RANK}以上`}・${fmt(GUILD_FOUND_COST)} クラウン</p>
        ${this.guildForm(this.gSet, true)}
        <small class="note">設立時のメンバーはあなた一人。パーティの仲間が自動で加入することはなく、メンバーは加入申請を承認して迎え入れる。</small>
        <div class="gbtns"><button class="btn" data-gfound ${canFound && s.cr >= GUILD_FOUND_COST ? '' : 'disabled'}>設立する</button>${!canFound ? `<small class="note">　ランク${GUILD_FOUND_RANK}で設立できます（現在 ${R.rank}）。</small>` : s.cr < GUILD_FOUND_COST ? '<small class="note">　クラウンが足りません。</small>' : ''}</div></div>`,
    };
  }
  bind_guild_found() {
    const s = this.s; const st = this.gSet;
    const inp = (id, fn) => { const e = $(id, this.el); if (!e) return; e.oninput = e.onchange = () => fn(e.value); e.onkeydown = (ev) => ev.stopPropagation(); };
    inp('#gName', (v) => { this.gName = v; });
    inp('#gNote', (v) => { if (st) st.note = v; });
    inp('#gMinLv', (v) => { if (st) st.minLv = +v; });
    inp('#gWeapon', (v) => { if (st) st.weapon = v; });
    this.bind('[data-gcol]', (d) => { this.gCol = d.gcol; this.render(); });
    this.bind('[data-grec]', (d) => { if (st) st.recruit = d.grec; this.render(); });
    this.bind('[data-gfound]', () => {
      const name = (this.gName || '').trim(); if (!name) return this.ui.toast('ギルド名を入力してください', 'warn');
      if (s.cr < GUILD_FOUND_COST || s.guild) return; s.cr -= GUILD_FOUND_COST; s.guildApp = null;
      // the founder starts alone: party companions are NOT added as members
      s.guild = { kind: 'own', name, color: this.gCol || EMBLEM_COLORS[0], floor: this.game.floorN, at: Date.now(), members: [], applicants: [], settings: { ...st }, lastApp: s.playTime };
      this.ui.toast(`ギルド《${name}》を設立した！`, 'good'); this.ui.audio.play('fanfare'); this.game.msg('guild', `ギルド《${name}》を設立した。`); this.game.saveGame(); this.openPopup('guild_info');
    });
    this.bind('[data-gsave]', () => {
      const G = s.guild; if (!G || G.kind !== 'own') return; const name = (this.gName || '').trim(); if (!name) return this.ui.toast('ギルド名を入力してください', 'warn');
      G.name = name; G.color = this.gCol || G.color; G.settings = { ...st };
      // pending applicants who no longer meet the conditions are turned away
      const before = (G.applicants || []).length; G.applicants = (G.applicants || []).filter((a) => a.lv >= st.minLv && (st.weapon === 'any' || a.wtype === st.weapon));
      this.ui.toast(`ギルド設定を保存した${before > G.applicants.length ? `（条件を満たさない申請 ${before - G.applicants.length}件を取り下げ）` : ''}`, 'good'); this.game.msg('guild', `ギルド《${name}》の設定を変更した（${this.guildCondText(st)}）。`); this.game.saveGame(); this.renderCtx(true); this.render();
    });
  }
  pop_duel() {
    const s = this.s, g = this.game; const inTown = g.area.kind === 'field' && g.inTownNow();
    const rec = s.duelRecord || {};
    const rows = DUELISTS.map((d) => { const ok = !d.need || d.need(s); return `<div class="pm ${ok ? '' : 'lock'}"><img src="${renderPortrait(this.duelType(d), 'du' + d.id, 160)}"><div class="d"><b>${esc(d.name)}　<small>${esc(d.title)}</small></b><small>推奨：Lv${Math.max(1, s.level + (d.lvOff || 0))}相当　勝利 ${rec[d.id] || 0}回</small><p>${esc(d.desc)}</p></div><button class="btn small" data-duel="${d.id}" ${ok && inTown && !g.duel ? '' : 'disabled'}>${ok ? '挑む' : esc(d.needText || '未解放')}</button></div>`; }).join('');
    let live = '';
    if (g.duel) {
      const D = g.duel, e = D.opp, P = this.p; const v = D.votes || {};
      const bar = (cur, max, col) => `<div class="bar"><i class="fill" style="width:${Math.max(0, Math.min(1, cur / max)) * 100}%;background:${col}"></i><span>${Math.ceil(Math.max(0, cur))} / ${max}</span></div>`;
      live = `<div class="card duelnow"><h3>決闘中：${esc(s.name)} vs ${esc(D.def.name)}</h3>
        <div class="dvs"><div><b>${esc(s.name)}</b>${bar(P.hp, P.stats.maxHp, 'linear-gradient(90deg,#3fd06a,#9ff08a)')}</div><div><b>${esc(D.def.name)}</b>${bar(e.hp, e.maxHp, 'linear-gradient(90deg,#e8505a,#ff9a8a)')}</div></div>
        <div class="acts"><button class="btn red" data-surrender>降参する</button><button class="btn sub" data-abort ${v.player && D.remote ? 'disabled' : ''}>${v.player && D.remote ? '相手の承認待ち…' : '決闘を中断する'}</button></div>
        <small class="note">降参：その場で敗北になります。<br>中断：決闘の両者が承認すると、勝敗なしで終了します（シングルプレイでは、あなたの操作だけですぐに中断されます）。${D.remote ? `<br>中断の投票：あなた ${v.player ? '✔' : '―'}　／　相手 ${v.opponent ? '✔' : '―'}` : ''}</small></div>`;
    }
    return {
      title: 'Duel　決闘',
      body: `${live}<div class="card"><h3>${g.duelVenueNow() === 'colo' ? 'コロシアムの決闘' : '訓練場の決闘'}</h3><p style="color:var(--sub)">相手のHPを0にすれば勝利。あなたのHPが尽きても倒れることはなく、敗北になるだけ。勝利するとクラウンと経験値を得られる。<br>通算 <b style="color:var(--gold)">${s.duelWins || 0}勝</b></p>${inTown ? '' : '<div class="warn">決闘は国の中（中央広場の訓練場か、コロシアム）でのみ行えます。</div>'}</div><div class="card">${rows}</div>`,
    };
  }
  duelType(d) { return getType(d.cast); }
  bind_duel() {
    const g = this.game;
    this.bind('[data-duel]', (d) => { const def = DUELISTS.find((x) => x.id === d.duel); this.close(); g.startDuel(def); });
    this.bind('[data-surrender]', async () => { const k = await this.choice('降参', '降参して決闘を終えますか？（敗北になります）', ['降参する', 'やめる']); this.close(); if (k === 0) g.surrenderDuel(); });
    this.bind('[data-abort]', () => { if (!g.duel) return; const remote = !!g.duel.remote; g.requestDuelAbort('player'); if (!remote || !g.duel) this.close(); else this.render(); });
  }
  // ================================================================ MESSAGE
  pop_message() {
    const s = this.s; const f = this.msgFilter;
    const tag = { system: ['システム', '#9fd8ff'], quest: ['クエスト', '#ffd36b'], duel: ['決闘', '#ff9a8a'], party: ['パーティ', '#8fffc0'], guild: ['ギルド', '#c58bff'], story: ['物語', '#f0e0b0'] };
    const list = s.messages.filter((m) => f === 'all' || m.from === f).slice().reverse();
    const fmtT = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    return {
      title: 'Message　メッセージ', tabs: [['all', 'すべて'], ['system', 'システム'], ['quest', 'クエスト'], ['party', 'パーティ'], ['duel', '決闘']], cur: f, onTab: (t) => { this.msgFilter = t; },
      body: `<div class="msgs">${list.map((m) => { const [l, c] = tag[m.from] || ['その他', '#ccc']; return `<div class="msg"><span class="mt" style="background:${c}">${l}</span><div class="d">${esc(m.text)}<small>${fmtT(m.t)}　第${m.floor}層</small></div></div>`; }).join('') || '<div class="empty">メッセージはまだありません。</div>'}</div>`,
    };
  }
  // ================================================================ MAP
  pop_map() {
    const g = this.game, A = g.area, inT = g.inTower && A.lab; const fog = inT ? g.towerFog(g.towerK) : g.fog;
    const pctE = fog ? Math.round(fog.ratio(inT ? (x, z) => Math.hypot(x - A.lab.x, z - A.lab.z) < A.lab.rin : A.onIsland || null) * 100) : 0;
    const info = !inT
      ? `<div class="kv"><span>層</span><b>${esc(this.game.floorDef.name)}《${esc(this.game.floorDef.title)}》</b></div><div class="kv"><span>探索率</span><b>${pctE}%</b></div><div class="kv"><span>王国</span><b>${g.kingdomOpen() ? `${esc(A.countryName)}（${A.lay.sizeLabel}）` : '未発見'}</b></div><div class="kv"><span>村</span><b>発見 ${(A.villages || []).filter((v) => fog && fog.explored(v.c[0], v.c[1])).length}か所</b></div><div class="kv"><span>迷宮楼</span><b>${this.game.towerFound() ? `発見済み（到達 ${(this.game.towerInfo().max || 0) + 1}階）` : '未発見'}</b></div>`
      : `<div class="kv"><span>現在地</span><b>迷宮楼 ${g.towerK + 1}階 / 全${A.lab.levels}階</b></div><div class="kv"><span>この階の探索率</span><b>${pctE}%</b></div>`;
    const shops = !inT && g.kingdomOpen() ? `<div class="card shops"><h3>街の施設</h3>${A.shops.map((s) => `<div><span>${s.name}</span><b>${s.where}</b></div>`).join('')}</div>` : ''; // (v0.17: each kingdom has its own streets)
    return {
      title: 'Map　マップ', cls: 'wide',
      body: `<div class="mapwrap"><div class="mview"><canvas id="bigMap" width="1040" height="1040"></canvas><div class="mhint">ホイール：拡大・縮小　ドラッグ：移動</div><div class="mzoom"><span>×1.0</span><button class="btn small sub" data-mzfit title="全体表示">⟲</button></div></div><div class="mside"><div class="card">${info}</div>${shops}<div class="card legend"><h3>凡例</h3><div><i style="background:#fff"></i>現在地</div><div><i style="background:#ffd84a"></i>目的地</div><div><i style="background:#9fd8ff"></i>迷宮楼／階段</div><div><i style="background:#ffd36b;border-radius:2px"></i>宝箱</div><div><i style="background:#ff9a3a"></i>強敵の縄張り</div>${A && A.lair && !inT ? '<div><i style="background:#ff5a5a"></i>エリアボスの領域</div>' : ''}${shops ? '<div><i style="background:#8a4a2c;border-color:#ffe08a"></i>街の施設</div>' : ''}<div><i style="background:#1b2036"></i>未踏の地</div>${A && A.tall && !inT ? '<div class="w"><i style="background:#4f8a32"></i>背の高い草むら（狼が潜む）</div>' : ''}${A && A.ranch && !inT ? '<div class="w"><i style="background:linear-gradient(90deg,#7a522c 50%,#68626a 50%)"></i>柵・石垣（ジャンプで越えられる）</div>' : ''}${A && A.grove && !inT ? '<div class="w"><i style="background:linear-gradient(90deg,#5c3e2c 50%,#96704a 50%)"></i>大樹の根（明るい所は飛び越えられる）</div><div class="w"><i style="background:#d69634"></i>動き出す木（枝で打ってくる）</div><div><i style="background:#ffb040;border-radius:2px;transform:rotate(45deg) scale(0.8)"></i>樹守の灯籠</div>' : ''}</div><small class="note">霧に覆われた場所は、近づくと地図に記録されます。</small></div></div>`,
      after: (host) => this.bindMap(host),
    };
  }
  // map zoom (v0.5.1): mouse wheel zooms at the cursor (x1-x6), dragging moves the zoomed map; kept per floor / tower level
  mapView() { const g = this.game, key = `${g.floorN}:${g.inTower ? 't' + g.towerK : 'f'}`; if (!this._mv || this._mv.key !== key) this._mv = { key, z: 1, cx: null, cz: null }; return this._mv; }
  bindMap(host) {
    const cv = $('#bigMap', host); if (!cv) return; const v = this.mapView(), g = this.game, view = cv.parentElement;
    const draw = () => { this.ui.drawBigMap(cv, g, v); const t = $('.mzoom span', host); if (t) t.textContent = `×${v.z.toFixed(1)}`; };
    const px = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height, cv.width / r.width]; };
    const zoomAt = (f, x, y) => {
      const d = g.mapData(), s = cv.width / d.world; this.ui.mapClamp(v, d);
      const wx = v.cx + (x - cv.width / 2) / (s * v.z), wz = v.cz + (y - cv.height / 2) / (s * v.z);
      v.z = clamp(v.z * f, 1, 6); v.cx = wx - (x - cv.width / 2) / (s * v.z); v.cz = wz - (y - cv.height / 2) / (s * v.z); draw();
    };
    cv.onwheel = (e) => { e.preventDefault(); e.stopPropagation(); const [x, y] = px(e); zoomAt(e.deltaY < 0 ? 1.25 : 1 / 1.25, x, y); };
    let drag = null;
    cv.onpointerdown = (e) => { if (e.button !== 0 && e.button !== 2) return; drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); view.classList.add('drag'); };
    cv.onpointermove = (e) => {
      if (!drag) return; const k = px(e)[2], s = cv.width / g.mapData().world * v.z;
      v.cx -= (e.clientX - drag.x) * k / s; v.cz -= (e.clientY - drag.y) * k / s; drag.x = e.clientX; drag.y = e.clientY; draw();
    };
    cv.onpointerup = cv.onpointercancel = () => { drag = null; view.classList.remove('drag'); };
    cv.oncontextmenu = (e) => e.preventDefault();
    this.bind('[data-mzfit]', () => { v.z = 1; v.cx = v.cz = null; draw(); this.ui.audio.play('ui_ok', { vol: 0.2 }); });
    draw();
  }
  // ================================================================ SETTINGS group
  pop_system() {
    const t = this.sysTab; const st = this.game.settings;
    let body;
    if (t === 'settings') body = this.tab_settings();
    else if (t === 'keys') body = this.tab_keys();
    else if (t === 'controls') { const L = (a) => esc(this.game.input.label(a)); body = `<div class="card"><h3>操作 <small style="color:var(--sub);font-weight:500">（キーは「キー配置」タブで変更できます）</small></h3><div class="ctl">${[['移動', `${L('up')} ${L('left')} ${L('down')} ${L('right')} / 方向キー（斜めでも速度一定）`], ['視点', 'マウス（画面クリックで視点ロック）　ホイール：ズーム　上下で見上げる・見下ろす'], ['攻撃', '左クリック短押し（斬撃の4段コンボ。4段目の後は1段目に戻って続く。武器種ごとにモーションが変化）'], ['突き', '左クリック長押し（単発の突き。ダメージ1.6倍・リーチが長い。細剣・槍はさらに強い）'], ['ガード', '右クリック長押し'], ['パリィ', 'ガード中、敵の攻撃が当たる瞬間に左クリック（成功すると、パリィした敵への攻撃だけが2秒間 必ずクリティカルになる）'], ['ジャンプ', `${L('jump')}（地面を走る衝撃波はジャンプでかわせる。スタミナ10）`], ['回避', `${L('dodge')}（無敵時間あり。スタミナ25）`], ['ダッシュ', `${L('dash')} 長押し（移動中に押し続ける。スタミナを使い続ける）`], ['スタミナ', 'HPの下の黄緑のゲージ。尽きると30%回復するまで移動・攻撃が大きく鈍り、回避・ジャンプ・ダッシュ・ソードスキルが使えない。重量超過中は回復しない'], ['ソードスキル', `${L('skill1')} ${L('skill2')} ${L('skill3')} ${L('skill4')}（Skillsでセットしたもの）`], ['体術', `${L('skill5')} ${L('skill6')}（第3層のクエストで習得すると使える専用スロット。Skillsの「体術」でセット）`], ['アイテム', `${L('itemUse')}：手に持つアイテムを使う　${L('itemPrev')}／${L('itemNext')}：前／次に切り替え（Itemsでベルトにセット）`], ['マップ', L('map')], ['話す・調べる', L('interact')], ['メニュー', 'Esc（もう一度押すと一段階戻る）']].map(([a, b]) => `<div class="kv"><span>${a}</span><b>${b}</b></div>`).join('')}</div></div><div class="card"><h3>ヒント</h3><p style="color:var(--sub);line-height:1.8">敵の攻撃範囲は地面に赤く表示され、満ちる瞬間がパリィのタイミング。ピンク色はガード不能。<br>迷宮楼は島のどこかに隠れている。霧の晴れていない場所を探そう。<br>守護者とエリアボスは、同じ武器で攻撃し続けると慣れてしまい、ダメージが通りにくくなり、攻撃を避けるようになる。別の武器種に持ち替えるか、どの武器でも使える「体術」のスキルを交ぜよう。仲間がいると慣れにくい。</p></div>`; }
    else if (t === 'dev') body = this.tab_dev();
    else body = `<div class="card"><h3>セーブ</h3><p style="color:var(--sub)">街に入る・クエスト報告・ボス撃破・宿屋・安息の結晶・階の移動で自動セーブされます。</p><button class="btn" data-save>今すぐセーブ</button></div>
      <div class="card"><h3>書き出し・読み込み</h3><p style="color:var(--sub)">新しいバージョンを別のフォルダに展開したときなど、進行状況を引き継ぐためにセーブデータをファイルに書き出せます。</p><div class="acts"><button class="btn sub" data-export>ファイルに書き出す</button> <button class="btn sub" data-import>ファイルから読み込む</button></div><input type="file" id="svFile" accept=".json,application/json" style="display:none"></div>
      <div class="card"><h3>セーブデータの削除</h3><p style="color:var(--sub)">セーブデータを削除してタイトルに戻ります。元に戻せません。</p><button class="btn red" data-delsave>セーブデータを削除する</button></div>
      <div class="card"><h3>保存場所</h3><p style="color:var(--sub)">${window.agNative ? 'デスクトップ版では、ゲームを展開したフォルダ内の <b>userdata</b> フォルダに保存されます。フォルダごと削除するとセーブデータも消えます。' : 'ブラウザ版では、このブラウザのサイトデータ（localStorage）に保存されます。'}</p><p>Ars Gladii v${window.AG_VERSION || '0.15.0.0'}</p></div>`;
    void st;
    return { title: 'System　システム', tabs: [['settings', '設定'], ['keys', 'キー配置'], ['controls', '操作'], ['dev', '開発者モード'], ['data', 'データ']], cur: t, onTab: (k) => { this.cancelKeyWait(); this.sysTab = k; }, body };
  }
  bind_system() {
    const t = this.sysTab;
    if (t === 'settings') this.bind_settings();
    if (t === 'keys') this.bind_keys();
    if (t === 'dev') this.bind_dev();
    this.bind('[data-save]', () => { this.game.saveGame(); this.ui.toast('セーブしました', 'good'); });
    if (t === 'data') this.bind_data();
  }
  bind_data() {
    const g = this.game;
    this.bind('[data-export]', () => {
      g.saveGame(); const d = new Date(); const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportSaveText(g.save)], { type: 'application/json' })); a.download = `ArsGladii-save-${stamp}.json`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); this.ui.toast('セーブデータを書き出しました', 'good');
    });
    const file = $('#svFile', this.el);
    this.bind('[data-import]', () => file && file.click());
    if (file) file.onchange = async () => {
      const f = file.files && file.files[0]; if (!f) return;
      let text = ''; try { text = await f.text(); JSON.parse(text); } catch (e) { return this.ui.toast('ファイルを読み込めませんでした', 'warn'); }
      const k = await this.choice('セーブデータの読み込み', '現在のセーブデータを、選んだファイルの内容で置き換えますか？（タイトルに戻ります）', ['読み込む', 'やめる']);
      if (k !== 0) return;
      try { importSaveText(text); } catch (e) { return this.ui.toast(e.message || '読み込みに失敗しました', 'warn'); }
      this.ui.toast('セーブデータを読み込みました。「つづきから」で再開できます', 'good'); this.close(); window.dispatchEvent(new CustomEvent('ag-title'));
    };
    this.bind('[data-delsave]', async () => {
      const k = await this.choice('セーブデータの削除', 'セーブデータを削除して、タイトルに戻りますか？　この操作は元に戻せません。', ['削除する', 'やめる']);
      if (k !== 0) return;
      this.close(); deleteSave(); window.dispatchEvent(new CustomEvent('ag-title')); deleteSave();
    });
  }
  tab_dev() {
    const g0 = this.game, st = g0.settings, dv = g0.dev;
    if (!st.dev) return `<div class="card"><h3>開発者モード</h3><p style="color:var(--sub);line-height:1.8">動作確認・デバッグ用の機能（無敵、一撃撃破、マップ全開放、ワープ、装備生成など）を使えるようにします。<br>通常のプレイでは無効のままにしてください。</p><button class="btn" data-devon>開発者モードを有効にする</button></div>`;
    const tg = (k, l) => `<div class="set"><label>${l}</label><div class="seg"><span class="${dv[k] ? '' : 'on'}" data-dtg="${k}" data-v="0">オフ</span><span class="${dv[k] ? 'on' : ''}" data-dtg="${k}" data-v="1">オン</span></div></div>`;
    const b = (k, l, cls = 'sub', off = false) => `<button class="btn small ${cls}" data-dact="${k}" ${off ? 'disabled' : ''}>${l}</button>`;
    return `<div class="card"><h3>開発者モード <span class="tagok">有効</span></h3>${tg('god', '無敵')}${tg('oneHit', '一撃撃破')}${tg('reveal', 'マップ全開放')}${tg('info', 'FPS・座標表示')}${tg('fast', '移動速度 ×2')}${tg('ivShow', '個体値を表示')}${tg('habitShow', '慣れを表示')}<small class="note">「慣れを表示」をオンにすると、エリアボス・守護者との戦闘中、HPバーの下に今の武器と体術への慣れ（0〜100%）と、そのとき与えるダメージの倍率・かわされる確率が出ます。<br>個体値は武器・防具ごとの隠しステータス（1〜100）です。「個体値を表示」をオンにすると、装備画面・鍛冶屋・装備生成で数値を確認できます。</small></div>
      <div class="card"><h3>キャラクター</h3><div class="dbtns">${b('lv1', 'レベル +1')}${b('lv10', 'レベル +10')}${b('cr', '10000 クラウン')}${b('sp', 'スキルpt +5')}${b('mats', '素材・回復薬セット')}${b('allItems', '全素材・回復・バフ ×99')}${b('heal', '全回復')}</div></div>
      <div class="card"><h3>ユニークスキル</h3><div class="dbtns">${UNIQUES.map((u) => (uniqueOn(this.s, u.id) ? b('uqoff_' + u.id, `《${u.name}》を未習得に戻す`) : b('uq_' + u.id, `《${u.name}》を解放`, '', uniquesHeld(this.s).length > 0))).join('')}${b('swords', '片手直剣を2本生成')}</div><small class="note">通常は条件（${UNIQUES.map((u) => `${u.name}：${u.condText}`).join(' / ')}）を満たすと解放される。解放できるのは1人に1つまで。ほかのスキルを試すときは、先に今のスキルを未習得に戻す（使ったスキルポイントは返還される）。</small></div>
      <div class="card"><h3>体術</h3><div class="dbtns">${martialOn(this.s) ? b('martoff', '体術を未習得に戻す') : b('marton', '体術を習得', '')}</div><small class="note">通常は第3層のクエスト「奪われた型の書」（師範ハクエン）を達成すると習得し、体術専用のスキルスロットが2つ増える。</small></div>
      <div class="card"><h3>装備生成</h3><div class="set"><label>部位</label><select id="dvSlot">${SLOTS.map((k) => `<option value="${k}">${slotName[k]}</option>`).join('')}</select><label style="width:auto">武器種</label><select id="dvWt">${WTYPE_IDS.map((k) => `<option value="${k}">${WEAPON_TYPES[k].label}</option>`).join('')}</select>${dv.ivShow ? `<label style="width:auto">個体値</label><select id="dvIv">${['r', 1, 25, 50, 75, 100].map((v) => `<option value="${v}">${v === 'r' ? 'ランダム' : v}</option>`).join('')}</select>` : ''}${b('gear', '生成する', '')}</div><div class="dbtns" style="margin-top:8px">${b('prof10', '武器の熟練度 +10')}${b('prof100', '武器の熟練度を最大に')}</div></div>
      <div class="card"><h3>層を選んで移動</h3><div class="set"><label>層</label><select id="dvFloor">${Array.from({ length: MAX_FLOOR }, (_, i) => i + 1).map((n) => `<option value="${n}" ${n === (this._dvFloorN || g0.floorN) ? 'selected' : ''}>第${n}層${n === g0.floorN ? '（現在）' : ''}</option>`).join('')}</select><label style="width:auto;white-space:nowrap">行き先</label><select id="dvWhere" style="min-width:0;flex:0 1 auto">${[['town', '街'], ['entrance', '迷宮楼の前'], ['towerTop', '塔の最上階（ボス）'], ...lairsOf(this._dvFloorN || g0.floorN).map((nm, i) => ['lair' + i, `エリアボス前：${nm}`])].map(([k, l]) => `<option value="${k}" ${k === (this._dvWhere || 'town') ? 'selected' : ''}>${l}</option>`).join('')}</select>${b('floor', '移動する', '')}</div><small class="note">1〜${MAX_FLOOR}層のどこへでも移動できます（その層までを解放済みにします）。</small></div>
      <div class="card"><h3>ワープ・進行</h3><div class="dbtns">${b('town', '街へ')}${lairsOf(g0.floorN).map((nm, i) => b('lair' + i, `エリアボス前へ：${esc(nm)}`)).join('')}${b('tower', '迷宮楼の前へ')}${b('top', '塔の最上階へ')}${b('next', '次の層へ')}${b('unlock', '全層を解放')}${b('kill', '周囲の敵を全滅')}${b('boss1', 'ボスHPを1に')}</div></div>
      <div class="card"><button class="btn small red" data-devoff>開発者モードを無効にする</button></div>`;
  }
  // individual values are hidden; developer mode can show them (switch 「個体値を表示」)
  showIV() { const g = this.game; return !!(g && g.settings && g.settings.dev && g.dev && g.dev.ivShow); }
  bind_dev() {
    const g = this.game, s = this.s, st = g.settings, p = this.p;
    this.bind('[data-devon]', () => { st.dev = true; this.applySettings(); this.ui.toast('開発者モードを有効にしました', 'good'); this.render(); });
    this.bind('[data-devoff]', () => { st.dev = false; g.dev = {}; this.applySettings(); this.ui.devInfo(null); p.recompute(); this.render(); });
    this.bind('[data-dtg]', (d) => { g.dev[d.dtg] = d.v === '1'; if (d.dtg === 'reveal' && g.fog) { if (g.dev.reveal) g.fog.revealAll(); } if (d.dtg === 'fast') p.recompute(); this.render(); });
    for (const id of ['dvSlot', 'dvWt', 'dvIv', 'dvWhere']) { const el = $('#' + id, this.el); if (el) { if (this['_' + id]) el.value = this['_' + id]; el.onchange = () => { this['_' + id] = el.value; }; } }
    { const el = $('#dvFloor', this.el); if (el) el.onchange = () => { this._dvFloorN = Number(el.value); if ((this._dvWhere || '').startsWith('lair')) this._dvWhere = lairsOf(this._dvFloorN).length ? 'lair0' : 'town'; this.render(); }; } // (the area bosses differ from floor to floor)
    this.bind('[data-dact]', (d) => {
      // the save / player as they are now (a load swaps the save object)
      const k = d.dact, s = this.s, p = this.p; const lvUp = (n) => { const b = s.level; for (let i = 0; i < n && s.level < MAX_LEVEL; i++) { s.exp = 0; s.level++; s.statPoints += 3; s.skillPoints++; } g.onLevelUp(b, s.level); };
      switch (k) {
        case 'lv1': lvUp(1); break; case 'lv10': lvUp(10); break;
        case 'cr': s.cr += 10000; break; case 'sp': s.skillPoints += 5; break; case 'heal': p.hp = p.stats.maxHp; break;
        case 'mats': { for (const t of [1, 2, 3, 4]) for (const m of MAT_BY_TIER[t]) s.inv[m] = (s.inv[m] || 0) + 10; s.inv.gem = (s.inv.gem || 0) + 10; s.inv.potion_s = (s.inv.potion_s || 0) + 20; s.inv.potion_m = (s.inv.potion_m || 0) + 10; break; }
        // v0.5.2: every material, recovery and buff item x99
        case 'allItems': { let n = 0; for (const id in ITEMS) { const t = ITEMS[id].type; if (t === 'mat' || t === 'potion' || t === 'buff') { s.inv[id] = Math.max(s.inv[id] || 0, 99); n++; } } this.ui.toast(`素材・回復・バフアイテム ${n}種を 99個ずつ入手`, 'good'); break; }
        // v0.5.2: travel to any floor 1-100 (town / the labyrinth tower's door / its top)
        case 'floor': { const n = Math.max(1, Math.min(MAX_FLOOR, this._dvFloorN || g.floorN)), where = this._dvWhere || 'town'; s.unlocked = Math.max(s.unlocked, n); if (where === 'entrance' || where === 'towerTop') g.towerInfo(n).found = true; this.close(); g.ui.fade(1, () => { g.loadFloor(n, where); if (where === 'towerTop') g.bossSkip = false; p.hp = p.stats.maxHp; g.saveGame(); g.ui.fade(0); }); return; }
        case 'gear': { const slot = this._dvSlot || 'weapon', wt = this._dvWt || 'sword', iv = !g.dev.ivShow || !this._dvIv || this._dvIv === 'r' ? null : Number(this._dvIv); const it = genEquipment(Math.max(1, g.floorN), slot, iv, new RNG(Math.random() * 1e9), slot === 'weapon' ? wt : undefined); s.gear.push(it); this.ui.toast(`生成：${it.name}${this.showIV() ? `（個体値 ${it.iv}）` : ''}`, 'good'); break; }
        case 'prof10': case 'prof100': { const w = equippedItem(s, 'weapon'); if (!w) break; const P = w.prof || (w.prof = { lv: 1, xp: 0, atk: 0, wt: 0, dur: 0 }); const to = k === 'prof10' ? Math.min(PROF_MAX, P.lv + 10) : PROF_MAX; while (P.lv < to) addProf(w, profNext(P.lv) - P.xp); p.recompute(); p.lookDirty = true; if (p.refreshTrail) p.refreshTrail(); this.ui.toast(`${w.name}：熟練度 Lv${P.lv}（効果 ${w.affixes.length}）`, 'good'); g.checkUniques(); break; }
        case 'swords': for (let i = 0; i < 2; i++) { const it = genEquipment(Math.max(1, g.floorN), 'weapon', null, new RNG(Math.random() * 1e9), 'sword'); s.gear.push(it); } this.ui.toast('片手直剣を2本生成した', 'good'); break;
        case 'town': this.close(); g.goTown(); return;
        case 'tower': this.close(); g.towerInfo().found = true; g.ui.fade(1, () => { g.loadFloor(g.floorN, 'entrance'); g.ui.fade(0); }); return;
        case 'top': this.close(); g.towerInfo().found = true; g.ui.fade(1, () => { g.loadFloor(g.floorN, 'towerTop'); g.bossSkip = false; g.ui.fade(0); }); return;
        case 'next': this.close(); g.nextFloor(); return;
        case 'unlock': s.unlocked = MAX_FLOOR; this.ui.toast(`全${MAX_FLOOR}層を解放しました（天輪門から移動）`, 'good'); break;
        case 'kill': for (const e of g.enemies) if (!e.dead && !e.isBoss && !e.duelist && Math.hypot(e.x - p.x, e.z - p.z) < 60) e.takeDamage(e.hp, { dir: [0, 0] }); break;
        default:
          if (k.startsWith('lair')) { this.close(); g.warpLair(Number(k.slice(4))); return; }
          if (k === 'marton') { this.close(); g.learnMartialArts(); return; }
          if (k === 'martoff') { forgetMartial(s); p.recompute(); this.ui.skillEls = null; this.ui.toast('体術を未習得に戻した', 'good'); break; }
          if (k.startsWith('uq_')) { this.close(); g.unlockUnique(k.slice(3)); return; }
          if (k.startsWith('uqoff_')) { const id = k.slice(6), n = forgetUnique(s, id); p.recompute(); p.refreshLook(); this.ui.skillEls = null; this.ui.toast(`《${UNIQUE_BY_ID[id].name}》を未習得に戻した（スキルポイント +${n}）`); }
          break;
        case 'boss1': if (g.boss && !g.boss.dead) g.boss.hp = 1; else this.ui.toast('ボスがいません'); break;
      }
      this.ui.audio.play('ui_ok', { vol: 0.4 }); g.saveGame(); this.render();
    });
  }
  pop_logout() {
    return {
      title: 'Logout　ログアウト',
      body: `<div class="card logout"><p class="lg">《ログアウトの権能は、塔の頂に預けられている》</p><p style="color:var(--sub)">――それでも、現実のあなたは休むことができる。冒険の記録はセーブされ、次はこの場所から再開できます。<br><small>（守護者・エリアボスとの戦闘中や決闘中は、その手前から再開します）</small></p>
        <div class="acts"><button class="btn" data-ltitle>セーブしてタイトルへ戻る</button>${window.agNative ? '<button class="btn red" data-lquit>セーブしてゲームを終了</button>' : ''}<button class="btn sub" data-lcancel>キャンセル</button></div></div>`,
    };
  }
  bind_logout() {
    this.bind('[data-ltitle]', () => { this.game.saveGame(); this.close(); window.dispatchEvent(new CustomEvent('ag-title')); });
    this.bind('[data-lquit]', () => { this.game.saveGame(); window.agNative.quit(); });
    this.bind('[data-lcancel]', () => this.closePopup());
  }
  // ================================================================ standalone entry points (NPCs, arena)
  openDuel() { this.openPopup('duel', true); }
  // ================================================================ shared tab contents
  tab_status() {
    const s = this.s, S = this.p.stats;
    const sp = (v, b) => (v !== b ? `${v}<small style="color:var(--sub);font-weight:400">（基本 ${b} ${v > b ? '＋' : '−'} 装備等 ${Math.abs(v - b)}）</small>` : v);
    const derived = [['最大HP', S.maxHp, sp(S.maxHp, S.own.hp)], ['攻撃力', S.atk, sp(S.atk, S.own.atk)], ['筋力', S.strength], ['防御力', S.def, sp(S.def, S.own.def)], ['攻撃速度', pct(S.aspd)], ['移動速度', `${S.moveSpeed.toFixed(1)} m/s`], ['最大スタミナ', S.maxSta], ['スタミナ回復時間', `${S.staFull.toFixed(1)} 秒`], ['クリティカル率', pct(S.crit)], ['クリティカル倍率', `×${S.critMul.toFixed(2)}`], ['クリティカル威力', `×${S.critPow.toFixed(2)}`], ['弱点ダメージ', `×${S.weak.toFixed(2)}`], ['ドロップ率', `+${Math.round(S.drop * 100)}%`], ['パリィ受付', `${Math.round(S.parryWin * 1000)} ms`], ['ガード軽減', pct(S.guard)], ['通常攻撃', `${S.combo}段コンボ`], ['装備重量', `${S.load} / 筋力 ${S.strength}${S.over > 0 ? '（重量超過）' : ''}`]];
    const prev = this.preview;
    const alloc = STAT_DEFS.map((d) => { const v = s.stats[d.id]; const capped = d.cap && v >= d.cap; return `<div class="alloc" title="${esc(d.desc)}"><img src="${statIcon(d.id)}"><div class="d"><b>${d.label}</b><small>${d.desc} / 1pt${d.cap ? `（上限${d.cap}）` : ''}</small></div><div class="v">${v}</div><button class="btn small" data-alloc="${d.id}" ${s.statPoints > 0 && !capped ? '' : 'disabled'}>＋</button></div>`; }).join('');
    return `<div class="cols"><div class="col" style="flex:0.9"><div class="card" style="display:flex;gap:14px;align-items:center"><img src="${this.ui.portrait('player')}" style="width:calc(var(--u)*120);height:calc(var(--u)*120)"><div><div style="font-size:calc(var(--u)*22);font-weight:900">${esc(s.name)}</div><div style="color:var(--gold);font-weight:800">Lv ${s.level}${s.level >= MAX_LEVEL ? ' (MAX)' : ''}</div><div style="color:var(--sub)">${s.level >= MAX_LEVEL ? 'EXP ―（最大レベル）' : `EXP ${fmt(s.exp)} / ${fmt(expToNext(s.level))}`}</div><div style="color:var(--sub)">プレイ時間 ${Math.floor(s.playTime / 3600)}時間${Math.floor(s.playTime / 60) % 60}分</div><div style="color:var(--gold)">✦ ${fmt(s.cr)} クラウン</div></div></div>
      <div class="card"><h3>能力値</h3>${derived.map(([k, v, disp]) => `<div class="kv"><span>${k}</span><b>${disp ?? v}${prev && prev[k] !== undefined && prev[k] !== v ? ` <span class="up">(${prev[k]}→)</span>` : ''}</b></div>`).join('')}</div></div>
      <div class="col"><div class="card"><h3>キャラクター強化</h3><div class="pts">ステータスポイント <b>${s.statPoints}</b></div>${alloc}
      <div style="margin-top:12px;color:var(--sub);font-size:calc(var(--u)*12.5)">レベルアップごとに3ポイント獲得（各能力の上限は${STAT_CAP}pt）。装備の重さの合計が筋力を超えると、移動・攻撃が遅くなり、スタミナが減り続けます。武器の重さより「筋力＋敏捷×10」が大きいほど速く動けます。${S.over > 0 ? `<br><b style="color:#ff8a6a">現在 重量超過（${S.load} / ${S.strength}）</b>` : ''}</div>
      <div style="margin-top:10px"><button class="btn small sub" data-reset>振り直す（${fmt(this.resetCost())} クラウン）</button></div></div></div></div>`;
  }
  resetCost() { return 50 * this.s.level; }
  bind_status() {
    this.bind('[data-alloc]', (d) => { const s = this.s; if (s.statPoints <= 0) return; const before = this.snapshot(); s.stats[d.alloc]++; s.statPoints--; this.p.recompute(); if (d.alloc === 'vit') { this.p.hp = Math.min(this.p.stats.maxHp, this.p.hp + Math.max(0, this.p.stats.maxHp - before['最大HP'])); this.p.sta = Math.min(this.p.stats.maxSta, this.p.sta + Math.max(0, this.p.stats.maxSta - before['最大スタミナ'])); } this.preview = before; this.ui.audio.play('upgrade', { vol: 0.5, rate: 1.3 }); this.render(); });
    this.bind('[data-reset]', () => { const s = this.s, c = this.resetCost(); const spent = Object.values(s.stats).reduce((a, b) => a + b, 0); if (!spent) return this.ui.toast('振り直すポイントがありません'); if (s.cr < c) return this.ui.toast('クラウンが足りません', 'warn'); s.cr -= c; s.statPoints += spent; for (const k in s.stats) s.stats[k] = 0; this.p.recompute(); this.preview = null; this.render(); });
  }
  snapshot() { const S = this.p.stats; return { '最大HP': S.maxHp, '攻撃力': S.atk, '筋力': S.strength, '防御力': S.def, '攻撃速度': pct(S.aspd), '移動速度': `${S.moveSpeed.toFixed(1)} m/s`, '最大スタミナ': S.maxSta, 'スタミナ回復時間': `${S.staFull.toFixed(1)} 秒`, 'クリティカル率': pct(S.crit), 'クリティカル倍率': `×${S.critMul.toFixed(2)}`, 'クリティカル威力': `×${S.critPow.toFixed(2)}`, '弱点ダメージ': `×${S.weak.toFixed(2)}`, 'ドロップ率': `+${Math.round(S.drop * 100)}%` }; }
  tab_items() {
    const inv = this.s.inv;
    const ids = Object.keys(inv).filter((k) => inv[k] > 0 && ITEMS[k]).sort((a, b) => ['potion', 'buff', 'warp', 'mat', 'key'].indexOf(ITEMS[a].type) - ['potion', 'buff', 'warp', 'mat', 'key'].indexOf(ITEMS[b].type));
    const usable = (t) => t === 'potion' || t === 'buff' || t === 'warp';
    const I = this.game.input, belt = this.p.belt(), cur = this.s.beltI;
    // the item belt: up to BELT_MAX recovery / buff items; the highlighted one is used with the use key in battle
    const slots = Array.from({ length: BELT_MAX }, (_, i) => {
      const id = belt[i]; if (!id) return `<div class="bslot empty"><span>${i + 1}</span></div>`;
      const it = ITEMS[id], n = inv[id] || 0;
      return `<div class="bslot ${i === cur ? 'cur' : ''} ${n ? '' : 'none'}" data-bsel="${i}" title="${esc(it.name)}${i === cur ? '（使用中）' : ''}"><img src="${itemIcon(id, it)}"><em>${n}</em><div class="bact"><i data-bmove="${i}" data-dir="-1" class="${i > 0 ? '' : 'off'}">◀</i><i data-bdel="${id}">✕</i><i data-bmove="${i}" data-dir="1" class="${i < belt.length - 1 ? '' : 'off'}">▶</i></div></div>`;
    }).join('');
    const curId = belt[cur];
    return `<div class="card beltcard"><h3>アイテムベルト<small>使う <b>${esc(I.label('itemUse'))}</b>　切り替え <b>${esc(I.label('itemNext'))}</b>（次）<b>${esc(I.label('itemPrev'))}</b>（前）</small></h3>
      <div class="beltrow">${slots}<div class="bcur">${curId ? `<small>手に持っているアイテム</small><b>${esc(ITEMS[curId].name)}</b><small>所持 ${inv[curId] || 0}</small>` : '<small>ベルトが空です</small>'}</div></div>
      <small class="note">回復アイテム・バフアイテムを最大${BELT_MAX}個までセットできます。クリックで手に持つアイテムを選び、◀▶で並べ替え、✕で外します。</small></div>
      <div class="grid">${ids.map((id) => { const it = ITEMS[id]; const inB = belt.includes(id); return `<div class="li ${inB ? 'inbelt' : ''}" ${usable(it.type) ? `data-use="${id}"` : ''} title="${esc(it.desc)}"><img src="${itemIcon(id, it)}"><div class="d"><b>${esc(it.name)}</b><small>${esc(it.desc)}</small></div><div class="n">×${inv[id]}</div>${BELT_TYPES.includes(it.type) ? `<button class="btn small ${inB ? 'sub' : ''}" data-belt="${id}">${inB ? '外す' : 'セット'}</button>` : ''}</div>`; }).join('') || '<div>何も持っていない。</div>'}</div><div style="margin-top:12px;color:var(--sub)">アイテムはクリックで使用。回復・バフアイテムは「セット」でベルトに入れると、戦闘中に${esc(I.label('itemNext'))}（次）／${esc(I.label('itemPrev'))}（前）で切り替え、${esc(I.label('itemUse'))}で使えます。素材は鍛冶屋で武器・防具の強化に使います。</div>`;
  }
  bind_items() {
    const s = this.s, belt = () => this.p.belt();
    this.bind('[data-bsel]', (d) => { s.beltI = Number(d.bsel); this.ui.audio.play('ui_ok', { vol: 0.3 }); this.render(); });
    this.bind('[data-bmove]', (d, b) => {
      if (b.classList.contains('off')) return; const B = belt(), i = Number(d.bmove), j = i + Number(d.dir); if (j < 0 || j >= B.length) return;
      const curId = B[s.beltI]; [B[i], B[j]] = [B[j], B[i]]; s.beltI = Math.max(0, B.indexOf(curId)); this.ui.audio.play('ui_ok', { vol: 0.25 }); this.render();
    });
    const drop = (id) => { const B = belt(), curId = B[s.beltI], i = B.indexOf(id); if (i < 0) return; B.splice(i, 1); s.beltI = Math.max(0, B.indexOf(curId === id ? B[Math.min(i, B.length - 1)] : curId)); };
    this.bind('[data-bdel]', (d) => { drop(d.bdel); this.ui.audio.play('ui_close', { vol: 0.3 }); this.render(); });
    this.bind('[data-belt]', (d) => {
      const B = belt();
      if (B.includes(d.belt)) { drop(d.belt); this.ui.audio.play('ui_close', { vol: 0.3 }); }
      else { if (B.length >= BELT_MAX) return this.ui.toast(`ベルトがいっぱいです（最大${BELT_MAX}個）`, 'warn'); B.push(d.belt); this.ui.audio.play('ui_ok', { vol: 0.35 }); this.ui.toast(`${ITEMS[d.belt].name}をベルトにセットした`); }
      this.render();
    });
    this.bind('[data-use]', (d) => {
      const it = ITEMS[d.use];
      if (it.type === 'potion') { if (this.p.hp >= this.p.stats.maxHp) return this.ui.toast('HPは満タンです'); this.close(); this.p.drink(d.use); }
      else if (it.type === 'buff') { this.p.useBuff(d.use); this.ui.toast(`${it.name}を使った`); this.render(); }
      else if (it.type === 'warp') { if (this.game.inTownNow()) return this.ui.toast('すでに街にいます'); this.s.inv[d.use]--; if (!this.s.inv[d.use]) delete this.s.inv[d.use]; this.close(); this.game.goTown(); }
    });
  }
  tab_quests() {
    const g = this.game; const act = g.activeQuests(); const done = Object.entries(this.s.quests).filter(([, v]) => v.state === 'done').map(([id]) => g.questDef(id)).filter(Boolean);
    const line = (q) => { const o = q.def.obj; const prog = o.type === 'kill' || o.type === 'collect' ? `${q.n || 0} / ${o.n}` : o.type === 'beacon' ? `${q.n || 0} / 3` : ''; return `<div class="qline ${q.def.main ? 'main' : ''}"><div class="d"><b>${q.def.main ? '<span class="tag">メイン</span>' : '<span class="tag" style="background:#5a4a8a">サブ</span>'}${q.state === 'ready' ? '<span class="tag r">報告可</span>' : ''}${esc(q.def.title)}</b><small>${esc(q.def.desc)}</small><div class="rw">報酬：EXP ${fmt(q.def.reward.exp || 0)} / ${fmt(q.def.reward.cr || 0)} クラウン${Object.keys(q.def.reward.items || {}).map((k) => ` / ${ITEMS[k].name}×${q.def.reward.items[k]}`).join('')}</div></div><div style="font-weight:900;color:var(--gold)">${prog}</div></div>`; };
    return `<div class="card"><h3>進行中</h3>${act.map(line).join('') || '<div style="color:var(--sub)">進行中のクエストはありません。</div>'}</div><div class="card"><h3>達成済み（${done.length}）</h3><div style="color:var(--sub)">${done.map((q) => esc(q.title)).join('　/　') || '―'}</div></div>`;
  }
  tab_settings() {
    const st = this.game.settings;
    // v0.12: volumes in steps of 1 %, by the slider or the buttons beside it, with the value shown
    const vol = (k, label, lo = 0, hi = 1) => `<div class="set vol"><label>${label}</label><button class="btn small sub" data-vol="${k}" data-by="-1" title="1%下げる">－</button><input type="range" min="${lo}" max="${hi}" step="0.01" value="${st[k]}" data-range="${k}"><button class="btn small sub" data-vol="${k}" data-by="1" title="1%上げる">＋</button><b class="vv" data-vv="${k}">${pctOf(st[k])}</b></div>`;
    const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<span class="${st[k] === v ? 'on' : ''}" data-set="${k}" data-v="${v}">${l}</span>`).join('')}</div>`;
    return `<div class="card"><h3>サウンド</h3>${vol('bgm', 'BGM 音量')}${vol('sfx', '効果音 音量')}<small class="note">－／＋ で1%ずつ変えられます（押し続けると続けて変わります）。</small></div>
      <div class="card"><h3>操作・カメラ</h3>${vol('sens', 'マウス感度', SENS_MIN, SENS_MAX)}<small class="note">100%が標準です。${Math.round(SENS_MIN * 100)}〜${Math.round(SENS_MAX * 100)}%の間を1%ずつ変えられます（－／＋ を押し続けると続けて変わります）。</small><div class="set"><label>上下反転</label>${seg('invertY', [[false, 'オフ'], [true, 'オン']])}</div><div class="set"><label>画面の揺れ</label>${seg('shake', [['off', 'なし'], ['low', '弱'], ['normal', '標準']])}</div></div>
      <div class="card"><h3>グラフィック</h3><div class="set"><label>描画品質</label>${seg('quality', [['low', '低'], ['mid', '中'], ['high', '高']])}</div>${window.agNative ? `<div class="set"><label>フルスクリーン</label>${seg('fullscreen', [[false, 'オフ'], [true, 'オン']])}</div>` : ''}<div style="color:var(--sub);font-size:calc(var(--u)*12)">品質「低」で影と草の密度を抑えます。変更は次のエリア読み込みから一部反映されます。</div></div>`;
  }
  bind_settings() {
    const st = this.game.settings;
    this.el.querySelectorAll('[data-range]').forEach((r) => {
      const k = r.dataset.range, show = () => { const v = this.el.querySelector(`[data-vv="${k}"]`); if (v) v.textContent = pctOf(st[k]); };
      const put = () => { if (k === 'bgm' || k === 'sfx') { this.game.audio.setVolumes(st.bgm, st.sfx); this.storeSettings(); } else this.applySettings(); show(); };
      r.oninput = () => { st[k] = Number(r.value); put(); };
      if (k === 'sfx') r.onchange = () => this.ui.audio.play('ui_ok'); // (heard at the new volume)
      this.el.querySelectorAll(`[data-vol="${k}"]`).forEach((b) => {
        const step = () => { st[k] = Math.round(clamp(st[k] + Number(b.dataset.by) / 100, Number(r.min), Number(r.max)) * 100) / 100; r.value = st[k]; put(); };
        let t = 0; const stop = () => { clearTimeout(t); t = 0; if (k === 'sfx') this.ui.audio.play('ui_ok'); };
        b.onpointerdown = (e) => { if (e.button) return; step(); const rep = () => { if (!b.isConnected) return; step(); t = setTimeout(rep, 45); }; t = setTimeout(rep, 380); };
        b.onpointerup = b.onpointerleave = b.onpointercancel = () => { if (t) stop(); };
        b.onclick = (e) => { if (!e.detail) step(); }; // (from the keyboard)
      });
    });
    this.bind('[data-set]', (d) => { let v = d.v; if (v === 'true') v = true; if (v === 'false') v = false; st[d.set] = v; this.applySettings(); this.render(); });
  }
  // ---- key config: click an action, then press the key for it (Esc cancels); a key already in use swaps the two
  tab_keys() {
    const I = this.game.input, wait = this._keyWait;
    const grps = [...new Set(ACTIONS.map((a) => a.grp))];
    const row = (a) => `<div class="kb ${wait === a.id ? 'wait' : ''} ${I.binds[a.id] !== DEFAULT_BINDS[a.id] ? 'chg' : ''}" data-kb="${a.id}"><span>${a.label}</span><b>${wait === a.id ? 'キーを押してください…（Escで取り消し）' : esc(keyLabel(I.binds[a.id]))}</b></div>`;
    return `<div class="card keycfg"><h3>キー配置</h3><p class="note">変更したい操作をクリックして、割り当てるキーを押してください。すでに使われているキーを選ぶと、その操作とキーが入れ替わります。</p>
      <div class="kgrid">${grps.map((g) => `<div class="kgrp"><h4>${g}</h4>${ACTIONS.filter((a) => a.grp === g).map(row).join('')}</div>`).join('')}</div>
      <div class="kfix"><b>固定の操作</b>　攻撃：左クリック（長押しで突き）　ガード：右クリック長押し　視点：マウス　メニュー：Esc　（方向キーでも移動できます）</div>
      <div style="margin-top:10px"><button class="btn small sub" data-kreset>すべて初期設定に戻す</button></div></div>`;
  }
  bind_keys() {
    const I = this.game.input, st = this.game.settings;
    const save = (binds) => { I.setBinds(binds); st.keys = Object.fromEntries(Object.entries(I.binds).filter(([a, k]) => DEFAULT_BINDS[a] !== k)); this.applySettings(); };
    this.bind('[data-kb]', (d) => {
      const id = d.kb; this._keyWait = id; this.render(); this.ui.audio.play('ui_ok', { vol: 0.3 });
      I.onCapture = (k) => {
        this._keyWait = null;
        if (k === 'escape') { this.ui.audio.play('ui_close', { vol: 0.3 }); return this.render(); }
        if (RESERVED_KEYS.includes(k)) { this.ui.toast(`${keyLabel(k)} は割り当てられません`, 'warn'); this.ui.audio.play('deny'); return this.render(); }
        const b = { ...I.binds }, old = b[id], pair = (x) => x.replace(/right$/, 'left');
        const other = Object.keys(b).find((a) => a !== id && b[a] && pair(b[a]) === pair(k));
        if (other) { b[other] = old; this.ui.toast(`「${ACTIONS.find((a) => a.id === other).label}」と入れ替えました（${keyLabel(old)}）`); }
        b[id] = k; save(b); this.ui.audio.play('ui_ok', { vol: 0.4 }); this.render();
      };
    });
    this.bind('[data-kreset]', () => { this.cancelKeyWait(); save({}); this.ui.toast('キー配置を初期設定に戻しました', 'good'); this.render(); });
  }
  cancelKeyWait() { this._keyWait = null; const I = this.game && this.game.input; if (I) I.onCapture = null; }
  // settings from the title screen: its own window (above the title, which steps aside), tabs 設定 / キー配置
  openTitleSettings(onClose) {
    this.mode = 'title_set'; this._titleClose = onClose; const t = this.tsTab === 'keys' ? 'keys' : 'settings';
    this.frame('設定', [['settings', '設定'], ['keys', 'キー配置']], t, t === 'keys' ? this.tab_keys() : this.tab_settings(), (k) => { this.cancelKeyWait(); this.tsTab = k; this.openTitleSettings(onClose); }, 'tset');
    this.el.classList.add('top');
    if (t === 'keys') this.bind_keys(); else this.bind_settings();
    this.el.querySelector('[data-close]').onclick = () => this.closeTitleSettings();
  }
  closeTitleSettings() { const f = this._titleClose; this._titleClose = null; this.close(); this.mode = null; if (f) f(); }
  applySettings() { const st = this.game.settings; this.game.audio.setVolumes(st.bgm, st.sfx); this.game.applySettings(st); this.game.R.setQuality(st.quality); if (window.agNative) window.agNative.setFullscreen(!!st.fullscreen); this.storeSettings(); }
  storeSettings() { try { localStorage.setItem('ars-gladii-settings', JSON.stringify(this.game.settings)); } catch (e) {} }
  // ================================================================ guild
  availableQuests() {
    const g = this.game; if (!g || !g.save) return [];
    const f = g.floorN; const ids = Object.keys(QUESTS).filter((id) => { const q = QUESTS[id]; return !q.main && q.floor === f && !g.save.quests[id]; });
    if (f > 3) for (const sfx of ['_hunt', '_elite']) { const id = 'g' + f + sfx; g.questDef(id); if (!g.save.quests[id]) ids.push(id); }
    return [...new Set(ids)];
  }
  openGuild(tab = 'guild') {
    this.mode = 'guild'; const g = this.game;
    const ready = g.activeQuests().filter((q) => q.state === 'ready' && (!q.def.giver || q.def.giver === 'board' || tab === 'guild') && q.def.giver !== 'garrd' && q.def.giver !== 'elna' && q.def.giver !== 'royal' && q.def.giver !== 'haku');
    const avail = this.availableQuests();
    const act = g.activeQuests().filter((q) => q.state === 'active');
    const say = ready.length ? 'お疲れさまでした！ 報告を受け付けますね。' : avail.length ? '新しい依頼が届いています。腕試しにいかがですか？' : act.length ? '依頼の達成、お待ちしていますね。どうかお気をつけて。' : '今日も塔の攻略、がんばってください！';
    const line = (id, st, btn) => { const q = g.questDef(id); return `<div class="qline ${q.main ? 'main' : ''}"><div class="d"><b>${q.main ? '<span class="tag">メイン</span>' : ''}${esc(q.title)}</b><small>${esc(q.desc)}</small><div class="rw">報酬：EXP ${fmt(q.reward.exp || 0)} / ${fmt(q.reward.cr || 0)} クラウン${Object.keys(q.reward.items || {}).map((k) => ` / ${ITEMS[k].name}×${q.reward.items[k]}`).join('')}${q.teach ? ` / <b class="tch">「${q.teach}」を習得</b>` : ''}</div></div>${btn}</div>`; };
    const body = `<div class="npchead"><img src="${this.ui.portrait('mira')}"><div class="say">${tab === 'board' ? '掲示板には冒険者向けの依頼が貼られている。' : say}</div></div>
      ${ready.length ? `<div class="card"><h3>報告できる依頼</h3>${ready.map((q) => line(q.id, q, `<button class="btn" data-report="${q.id}">報告する</button>`)).join('')}</div>` : ''}
      <div class="card"><h3>受けられる依頼</h3>${avail.map((id) => line(id, null, `<button class="btn sub" data-accept="${id}">受注</button>`)).join('') || '<div style="color:var(--sub)">今は新しい依頼はありません。</div>'}</div>
      <div class="card"><h3>進行中</h3>${act.map((q) => line(q.id, q, `<span style="color:var(--gold);font-weight:900">${q.def.obj.n ? `${q.n || 0}/${q.def.obj.n}` : ''}</span>`)).join('') || '<div style="color:var(--sub)">なし</div>'}</div>`;
    this.frame(tab === 'board' ? '掲示板' : '冒険者ギルド', [], '', body, () => {});
    this.bind('[data-report]', (d) => { g.completeQuest(d.report); this.openGuild(tab); });
    this.bind('[data-accept]', (d) => { g.startQuest(d.accept); this.openGuild(tab); });
    this.ui.audio.play('ui_open', { vol: 0.4 });
  }
  // ================================================================ blacksmith
  // v5: three tabs (upgrade / repair / quests); the gear list and the panel beside it scroll on their own
  openSmith(tab) {
    this.mode = 'smith'; const s = this.s, g = this.game;
    const garrdReady = g.activeQuests().filter((q) => q.state === 'ready' && q.def.giver === 'garrd');
    const garrdAct = g.activeQuests().filter((q) => q.state === 'active' && q.def.giver === 'garrd');
    const offers = this.npcQuests('garrd');
    tab = tab || (garrdReady.length ? 'quest' : this.smithTab || 'up'); if (!['up', 'repair', 'quest'].includes(tab)) tab = 'up'; this.smithTab = tab; // (a fresh visit opens the quests when something can be handed in)
    const isEq = (x) => Object.values(s.equipped).includes(x.uid);
    const durR = (x) => { const m = maxDurOf(x); return (x.dur ?? m) / m; };
    const list = s.gear.slice().sort((a, b) => (isEq(b) ? 1 : 0) - (isEq(a) ? 1 : 0) || (tab === 'repair' ? durR(a) - durR(b) : b.floor - a.floor || (b.plus || 0) - (a.plus || 0)));
    const sel = list.find((x) => x.uid === this.smithSel) || list[0];
    const rows = list.map((x) => { const m = maxDurOf(x), d = x.dur ?? m;
      const sub = tab === 'repair' ? `<span class="${d / m < 0.3 ? 'ng' : ''}">耐久 ${d} / ${m}</span>${d < m ? `　修理 ✦${fmt(repairCost(x))}` : ''}` : gearLine(x, false);
      return `<div class="li ${sel && x.uid === sel.uid ? 'sel' : ''}" data-sg="${x.uid}"><img src="${gearIcon(x)}"><div class="d"><b class="${gc(x)}">${esc(x.name)}${x.plus ? ` +${x.plus}` : ''}</b><small>${sub}</small></div>${isEq(x) ? '<span class="eq">装備中</span>' : ''}</div>`; }).join('') || '<div class="empty">装備品を持っていない。</div>';
    let detail = '', say;
    if (tab === 'up') {
      say = sel ? 'どれを鍛える？ 一回打つたびに、どれか一つの性能が1〜10ポイント伸びる。何がどれだけ伸びるかは、打ってみてのお楽しみだ。' : 'まずは装備を持ってきな。';
      if (sel) {
        const w = sel.slot === 'weapon', u = sel.up || {};
        const L = this.lastUp && this.lastUp.uid === sel.uid ? this.lastUp : null;
        const params = upIdsOf(sel).map((k) => `<div class="kv upk ${L && L.id === k ? 'hit' : ''}"><span>${UP_DEFS[k].label}<small>${upDesc(k, w)}</small></span><b>${u[k] || 0}pt${L && L.id === k ? ` <em>+${L.n}</em>` : ''}${u[k] ? `<small>${UP_DEFS[k].fmt(u[k], w)}</small>` : ''}</b></div>`).join('');
        // the last result sits beside the button, so the button never moves away from under the cursor
        const res = `<div class="upres ${L ? 'on' : ''}">${L ? `<small>強化結果（+${sel.plus}）</small><b>${UP_DEFS[L.id].label} +${L.n}pt</b>` : '<small>強化結果</small><b>―</b>'}</div>`;
        const head = `<h3 class="${gc(sel)}">${esc(sel.name)} +${sel.plus || 0}${sel.plus >= MAX_PLUS ? '' : ` → +${(sel.plus || 0) + 1}`}</h3>`;
        if (sel.plus >= MAX_PLUS) detail = `<div class="card">${head}<div class="uprow"><span class="psub">これ以上は鍛えられない。最高の仕上がりだ。</span>${res}</div>${params}</div>`;
        else {
          const c = upgradeCost(sel); const okCr = s.cr >= c.cr; const okM = c.mats.every((m) => (s.inv[m.id] || 0) >= m.n);
          detail = `<div class="card">${head}<div class="cost"><span class="${okCr ? '' : 'ng'}">✦ ${fmt(c.cr)} クラウン（所持 ${fmt(s.cr)}）</span>${c.mats.map((m) => `<span class="${(s.inv[m.id] || 0) >= m.n ? '' : 'ng'}">${ITEMS[m.id].name} ${s.inv[m.id] || 0}/${m.n}</span>`).join('')}</div>
            <div class="uprow"><button class="btn" data-upgrade="${sel.uid}" ${okCr && okM ? '' : 'disabled'}>強化する</button>${res}</div>
            <div class="psub" style="margin:6px 0">1回の強化で、下の${w ? '5' : '3'}項目のうち<b>どれか1つ</b>が<b>1〜10ポイント</b>伸びる${w ? '' : '（防具は防御・HPも +10%）'}。</div>${params}</div>`;
        }
      }
    } else if (tab === 'repair') {
      const worn = list.filter((x) => isEq(x) && (x.dur ?? maxDurOf(x)) < maxDurOf(x)); const all = worn.reduce((a, x) => a + repairCost(x), 0);
      say = worn.length ? '傷んでるな。直しておくか？' : '修理ならまかせな。手入れを怠ると、いざって時に壊れちまうぞ。';
      if (sel) {
        const mx = maxDurOf(sel), d = sel.dur ?? mx, rc = repairCost(sel);
        detail = `<div class="card"><h3 class="${gc(sel)}">${esc(sel.name)}${sel.plus ? ` +${sel.plus}` : ''}</h3><div class="kv"><span>耐久力</span><b>${d} / ${mx}</b></div><div class="pbar dur ${d / mx < 0.3 ? 'low' : ''}"><i style="width:${Math.round((d / mx) * 100)}%"></i></div>
          ${rc > 0 ? `<button class="btn" data-repair="${sel.uid}" ${s.cr >= rc ? '' : 'disabled'}>修理する（✦ ${fmt(rc)} クラウン）</button>` : '<span style="color:var(--sub)">傷みはない。</span>'}
          <div class="psub" style="margin-top:8px">耐久力が0になった装備は壊れて失われる。丈夫さを強化すると最大耐久力が上がる。</div></div>`;
      }
      detail += `<div class="card"><h3>まとめて修理</h3>${worn.length ? `<div class="psub">装備中で傷んでいるもの ${worn.length}点</div><button class="btn sub" data-repairall ${s.cr >= all ? '' : 'disabled'}>装備中をまとめて修理（✦ ${fmt(all)} クラウン）</button>` : '<span style="color:var(--sub)">装備中の品はどれも傷んでいない。</span>'}</div>`;
    } else {
      say = garrdReady.length ? 'おお、頼んでた素材だな！ 助かるぜ。' : offers ? 'ちょうどいい、頼みたいことがあるんだ。' : garrdAct.length ? '頼んだ件、よろしくな。' : '今は頼みたいことはねえな。';
    }
    const qline = (q, btn) => `<div class="qline"><div class="d"><b>${esc(q.def.title)}</b><small>${esc(q.def.desc)}</small></div>${btn}</div>`;
    const questBody = `<div class="smq">${garrdReady.length ? `<div class="card"><h3>渡せる依頼</h3>${garrdReady.map((q) => qline(q, `<button class="btn" data-report="${q.id}">渡す</button>`)).join('')}</div>` : ''}
      <div class="card"><h3>受けられる依頼</h3>${offers || '<div style="color:var(--sub)">今はない。</div>'}</div>
      <div class="card"><h3>進行中</h3>${garrdAct.map((q) => qline(q, `<span style="color:var(--gold);font-weight:900">${q.def.obj && q.def.obj.n ? `${q.n || 0}/${q.def.obj.n}` : ''}</span>`)).join('') || '<div style="color:var(--sub)">なし</div>'}</div></div>`;
    const body = `<div class="smith"><div class="npchead"><img src="${this.ui.portrait('garrd')}"><div class="say">${say}</div></div>
      ${tab === 'quest' ? questBody : `<div class="smcols"><div class="smlist"><div class="list">${rows}</div></div><div class="smdet">${detail}</div></div>`}</div>`;
    const qn = garrdReady.length + (offers ? 1 : 0);
    this.frame('鍛冶屋', [['up', '強化'], ['repair', '修理'], ['quest', `クエスト${qn ? '<i class="bd"></i>' : ''}`]], tab, body, (t) => { this.openSmith(t); }, 'big');
    // keep both scroll positions while the menu re-renders
    const L = $('.smlist', this.el), D = $('.smdet', this.el);
    if (L && this._smScroll) { L.scrollTop = this._smScroll[0]; if (D) D.scrollTop = this._smScroll[1]; }
    const keep = () => { this._smScroll = [L ? L.scrollTop : 0, D ? D.scrollTop : 0]; };
    this.bind('[data-sg]', (d) => { keep(); this.smithSel = d.sg; this.openSmith(tab); });
    this.bind('[data-report]', (d) => { g.completeQuest(d.report); this.openSmith('quest'); });
    this.bind('[data-acceptq]', (d) => { g.startQuest(d.acceptq); this.openSmith('quest'); });
    this.bind('[data-upgrade]', (d) => {
      const it = s.gear.find((x) => x.uid === d.upgrade); const c = upgradeCost(it);
      if (s.cr < c.cr || !c.mats.every((m) => (s.inv[m.id] || 0) >= m.n)) return;
      s.cr -= c.cr; for (const m of c.mats) { s.inv[m.id] -= m.n; if (s.inv[m.id] <= 0) delete s.inv[m.id]; }
      const r = applyUpgrade(it); this.lastUp = { uid: it.uid, ...r }; this.p.recompute(); this.ui.audio.play('anvil'); setTimeout(() => this.ui.audio.play('upgrade'), 180);
      this.ui.toast(`${it.name} を +${it.plus} に強化！ ${UP_DEFS[r.id].label} +${r.n}pt`, 'good'); g.questCheckCollect(); g.saveGame(); keep(); this.openSmith('up');
    });
    const mend = (it) => { const c = repairCost(it); if (c <= 0 || s.cr < c) return false; s.cr -= c; it.dur = maxDurOf(it); it.warned = 0; return true; };
    this.bind('[data-repair]', (d) => {
      const it = s.gear.find((x) => x.uid === d.repair); if (!it || !mend(it)) return;
      this.p.recompute(); this.ui.audio.play('anvil'); this.ui.toast(`${it.name} を修理した`, 'good'); g.saveGame(); keep(); this.openSmith('repair');
    });
    this.bind('[data-repairall]', () => {
      let n = 0; for (const it of s.gear) if (isEq(it) && mend(it)) n++;
      if (!n) return; this.p.recompute(); this.ui.audio.play('anvil'); this.ui.toast(`装備 ${n}点を修理した`, 'good'); g.saveGame(); keep(); this.openSmith('repair');
    });
  }
  npcQuests(giver) { const g = this.game; const ids = Object.keys(QUESTS).filter((id) => QUESTS[id].giver === giver && QUESTS[id].floor === g.floorN && !g.save.quests[id]); return ids.map((id) => `<div class="qline"><div class="d"><b>${esc(QUESTS[id].title)}</b><small>${esc(QUESTS[id].desc)}</small></div><button class="btn sub" data-acceptq="${id}">引き受ける</button></div>`).join(''); }
  // ================================================================ shop
  // v0.5.2: buying takes a quantity (− / ＋ / 最大, 1-99); selling is done in bulk: pick materials (− / ＋ / 全) and
  // gear (選択), then 「まとめて売却」 asks for confirmation with the list and the total.
  openShop(tab = 'buy') {
    const s = this.s, g = this.game;
    if (this.mode !== 'shop') { this.buyQty = {}; this.sellSel = { mats: {}, gear: {} }; this.sellCfm = false; }
    this.mode = 'shop'; if (tab !== 'sell') this.sellCfm = false;
    const stock = ['potion_s', 'potion_m', 'potion_l', 'tonic_atk', 'tonic_spd', 'feather'].filter((id) => id !== 'potion_l' || g.floorN >= 2 || s.unlocked >= 2);
    const elnaReady = g.activeQuests().filter((q) => q.state === 'ready' && q.def.giver === 'elna');
    let body, over = '';
    const price = (id) => g.priceOf(ITEMS[id].price); const disc = g.shopDiscount();
    const gearPrice = (x) => Math.round(x.value * (1 + x.plus * 0.3));
    // the sale: what is picked (kept to what is still owned)
    const SEL = this.sellSel, mats = Object.keys(s.inv).filter((k) => ITEMS[k] && ITEMS[k].type === 'mat' && s.inv[k] > 0);
    const gear = s.gear.filter((x) => !Object.values(s.equipped).includes(x.uid) && !x.bound); // (神聖剣 cannot be sold)
    for (const id in SEL.mats) { SEL.mats[id] = Math.min(SEL.mats[id], s.inv[id] || 0); if (!(SEL.mats[id] > 0)) delete SEL.mats[id]; }
    for (const uid in SEL.gear) if (!gear.some((x) => x.uid === uid)) delete SEL.gear[uid];
    const selMats = Object.entries(SEL.mats), selGear = gear.filter((x) => SEL.gear[x.uid]);
    const total = selMats.reduce((a, [id, n]) => a + ITEMS[id].price * n, 0) + selGear.reduce((a, x) => a + gearPrice(x), 0);
    const count = selMats.reduce((a, [, n]) => a + n, 0) + selGear.length;
    if (!count) this.sellCfm = false;
    const step = (attr, id, n, min, max, all) => `<div class="qty"><button class="btn small sub" ${attr}="${id}" data-d="-1" ${n <= min ? 'disabled' : ''}>−</button><b>${n}</b><button class="btn small sub" ${attr}="${id}" data-d="1" ${n >= max ? 'disabled' : ''}>＋</button><button class="btn small sub" ${attr}="${id}" data-d="${all}">${all === 'max' ? '最大' : '全'}</button></div>`;
    if (tab === 'buy') {
      body = `${disc ? `<div style="color:var(--gold);margin-bottom:8px">王国の名声により ${Math.round(disc * 100)}%引き</div>` : ''}<div class="grid shopbuy">${stock.map((id) => {
        const it = ITEMS[id], q = this.buyQty[id] || 1, c = price(id) * q;
        return `<div class="li"><img src="${itemIcon(id, it)}"><div class="d"><b>${esc(it.name)}</b><small>${esc(it.desc)}<br>所持 ${s.inv[id] || 0}　1個 <span style="color:var(--gold);font-weight:900">${fmt(price(id))}</span></small></div><div class="buyc">${step('data-bq', id, q, 1, 99, 'max')}<button class="btn small" data-buy="${id}" ${s.cr >= c ? '' : 'disabled'}>購入 ${fmt(c)}</button></div></div>`;
      }).join('')}</div>`;
    } else {
      const bar = `<div class="sellbar"><button class="btn small sub" data-sall="mats" ${mats.length ? '' : 'disabled'}>素材をすべて選択</button><button class="btn small sub" data-sall="gear" ${gear.length ? '' : 'disabled'}>装備をすべて選択</button><button class="btn small sub" data-sall="none" ${count ? '' : 'disabled'}>選択を解除</button><span class="sum">選択 <b>${count}</b> 点　合計 <b class="g">${fmt(total)}</b> クラウン</span><button class="btn" data-sellgo ${count ? '' : 'disabled'}>まとめて売却</button></div>`;
      body = `${bar}<div class="card"><h3>素材</h3><div class="grid shopsell">${mats.map((id) => { const n = SEL.mats[id] || 0; return `<div class="li${n ? ' sel' : ''}"><img src="${itemIcon(id, ITEMS[id])}"><div class="d"><b>${esc(ITEMS[id].name)} ×${s.inv[id]}</b><small>1個 ${fmt(ITEMS[id].price)}${n ? `　<span style="color:var(--gold)">${n}個 → ${fmt(ITEMS[id].price * n)}</span>` : ''}</small></div>${step('data-sq', id, n, 0, s.inv[id], 'all')}</div>`; }).join('') || '<div style="color:var(--sub)">売れる素材はない。</div>'}</div></div>
        <div class="card"><h3>装備（装備中は売れません）</h3><div class="list">${gear.map((x) => { const on = !!SEL.gear[x.uid]; return `<div class="li${on ? ' sel' : ''}"><img src="${gearIcon(x)}"><div class="d"><b class="${gc(x)}">${esc(x.name)}${x.plus ? ` +${x.plus}` : ''}</b><small>${gearLine(x, false)}</small></div><span style="color:var(--gold);font-weight:900">${fmt(gearPrice(x))}</span><button class="btn small ${on ? '' : 'sub'}" data-sg="${x.uid}">${on ? '✓ 選択中' : '選択'}</button></div>`; }).join('') || '<div style="color:var(--sub)">売れる装備はない。</div>'}</div></div>`;
      if (this.sellCfm) over = `<div class="cfm"><div class="box panel"><h3>売却の確認</h3><p>次の ${count} 点を売却します。よろしいですか？</p><div class="lines">${selMats.map(([id, n]) => `<div><span>${esc(ITEMS[id].name)} ×${n}</span><b>${fmt(ITEMS[id].price * n)}</b></div>`).join('')}${selGear.map((x) => `<div><span class="${gc(x)}">${esc(x.name)}${x.plus ? ` +${x.plus}` : ''}</span><b>${fmt(gearPrice(x))}</b></div>`).join('')}</div><div class="tot">合計 <b>${fmt(total)}</b> クラウン</div><small class="note">売却したものは元に戻せません。</small><div class="acts"><button class="btn" data-sellok>売却する</button><button class="btn sub" data-sellno>やめる</button></div></div></div>`;
    }
    const head = `<div class="npchead"><img src="${this.ui.portrait('elna')}"><div class="say">${elnaReady.length ? 'わあ、頼んでた品だね！ ありがとう！' : tab === 'buy' ? '回復薬は多めに持っていくのがコツだよ！' : 'いらない素材は高く買い取るよ〜。'}　<b style="color:#8a5a00">所持：${fmt(s.cr)} クラウン</b></div></div>${elnaReady.map((q) => `<div class="qline"><div class="d"><b>${esc(q.def.title)}</b></div><button class="btn" data-report="${q.id}">渡す</button></div>`).join('')}${this.npcQuests('elna')}`;
    this.frame('よろず屋', [['buy', '購入'], ['sell', '売却']], tab, head + body, (t) => this.openShop(t), '', over);
    const tick = () => this.ui.audio.play('ui_ok', { vol: 0.25, rate: 1.3 });
    this.bind('[data-bq]', (d) => { const id = d.bq, q = this.buyQty[id] || 1; this.buyQty[id] = d.d === 'max' ? Math.max(1, Math.min(99, Math.floor(s.cr / price(id)))) : Math.max(1, Math.min(99, q + Number(d.d))); tick(); this.openShop('buy'); });
    this.bind('[data-buy]', (d) => { const n = this.buyQty[d.buy] || 1, c = price(d.buy) * n; if (s.cr < c) return; s.cr -= c; s.inv[d.buy] = (s.inv[d.buy] || 0) + n; this.buyQty[d.buy] = 1; this.ui.audio.play('coin'); this.ui.toast(`${ITEMS[d.buy].name} ×${n} を購入した（${fmt(c)} クラウン）`, 'good'); g.saveGame(); this.openShop('buy'); });
    this.bind('[data-sq]', (d) => { const id = d.sq, have = s.inv[id] || 0, n = SEL.mats[id] || 0; SEL.mats[id] = d.d === 'all' ? (n >= have ? 0 : have) : Math.max(0, Math.min(have, n + Number(d.d))); tick(); this.openShop('sell'); });
    this.bind('[data-sg]', (d) => { if (SEL.gear[d.sg]) delete SEL.gear[d.sg]; else SEL.gear[d.sg] = true; tick(); this.openShop('sell'); });
    this.bind('[data-sall]', (d) => { if (d.sall === 'none') { SEL.mats = {}; SEL.gear = {}; } else if (d.sall === 'mats') for (const id of mats) SEL.mats[id] = s.inv[id]; else for (const x of gear) SEL.gear[x.uid] = true; tick(); this.openShop('sell'); });
    this.bind('[data-sellgo]', () => { if (!count) return; this.sellCfm = true; this.ui.audio.play('ui_open', { vol: 0.35 }); this.openShop('sell'); });
    this.bind('[data-sellno]', () => { this.sellCfm = false; this.ui.audio.play('ui_close', { vol: 0.3 }); this.openShop('sell'); });
    this.bind('[data-sellok]', () => {
      let got = 0, n = 0;
      for (const [id, k] of selMats) { const m = Math.min(k, s.inv[id] || 0); if (!m) continue; got += ITEMS[id].price * m; n += m; s.inv[id] -= m; if (s.inv[id] <= 0) delete s.inv[id]; }
      for (const x of selGear) { const i = s.gear.indexOf(x); if (i < 0) continue; got += gearPrice(x); n++; s.gear.splice(i, 1); }
      s.cr += got; this.sellSel = { mats: {}, gear: {} }; this.sellCfm = false;
      this.ui.audio.play('coin'); this.ui.toast(`${n} 点を売却した（+${fmt(got)} クラウン）`, 'good'); g.questCheckCollect(); g.saveGame(); this.openShop('sell');
    });
    this.bind('[data-report]', (d) => { g.completeQuest(d.report); this.openShop(tab); });
    this.bind('[data-acceptq]', (d) => { g.startQuest(d.acceptq); this.openShop(tab); });
  }
  // ================================================================ the kingdom (v2.9): royal clerk, food stalls, coach line
  questLine(id, btn) {
    const g = this.game, q = g.questDef(id); const r = q.reward;
    return `<div class="qline"><div class="d"><b>${esc(q.title)}</b><small>${esc(q.desc)}</small><div class="rw">報酬：EXP ${fmt(r.exp || 0)} / ${fmt(r.cr || 0)} クラウン${Object.keys(r.items || {}).map((k) => ` / ${ITEMS[k].name}×${r.items[k]}`).join('')}${r.renown ? ` / 名声 +${r.renown}` : ''}</div></div>${btn}</div>`;
  }
  openRoyal(tab = 'bounty') {
    this.mode = 'royal'; const g = this.game, s = this.s, K = s.kingdom;
    const rank = g.renownRank(), R = RENOWN_RANKS[rank], next = RENOWN_RANKS[rank + 1];
    const ids = g.royalBountyIds(); const st = (id) => s.quests[id] ? s.quests[id].state : null;
    const ready = ids.filter((id) => st(id) === 'ready');
    const say = ready.length ? '依頼の達成、確かに確認いたしました。王国を代表して御礼申し上げます。' : ids.some((id) => !st(id)) ? `${this.game.area.countryName || '王国'}より、剣の徒どのへの依頼がございます。` : '本日の手配書はすべて片付いております。お見事です。';
    const bar = `<div class="card"><h3>王国の名声</h3><div class="kv"><span>称号</span><b style="color:var(--gold)">${esc(R.name)}</b></div><div class="kv"><span>名声</span><b>${fmt(K.renown)}${next ? ` / ${fmt(next.at)}（次の称号「${esc(next.name)}」）` : '（最高位）'}</b></div><div class="bar exp" style="margin:6px 0 2px"><i class="fill" style="width:${next ? Math.min(100, (K.renown - R.at) / (next.at - R.at) * 100) : 100}%"></i></div></div>`;
    let body = '';
    if (tab === 'bounty') {
      const rows = ids.map((id) => {
        const q = g.questDef(id), v = st(id), o = q.obj;
        const prog = v === 'active' && o.n ? `<span style="color:var(--gold);font-weight:900">${s.quests[id].n || 0}/${o.n}</span>` : '';
        const btn = v === 'ready' ? `<button class="btn" data-rreport="${id}">報告する</button>` : v === 'active' ? prog || '<span style="color:var(--sub)">進行中</span>' : v === 'done' ? '<span style="color:#8fdc8f;font-weight:900">達成済み</span>' : `<button class="btn sub" data-raccept="${id}">受注</button>`;
        return this.questLine(id, btn);
      });
      body = `<div class="card"><h3>王国の手配書　<small style="color:var(--sub)">${esc(g.floorDef.name)}</small></h3>${rows.join('')}</div>`;
    } else if (tab === 'codex') {
      const seenOn = (k) => { const out = []; for (let n = 1; n <= Math.min(s.unlocked, 100) && out.length < 3; n++) { const f = getFloor(n); if (f.zones.some((z) => z.enemies.includes(k)) || (f.dungeon && (f.dungeon.enemies.includes(k) || f.dungeon.guard === k))) out.push(n); } return out; };
      const known = CODEX_KINDS.filter((k) => (s.kills[k] || 0) > 0);
      const rows = [...known, ...CODEX_KINDS.filter((k) => !known.includes(k))].map((k) => {
        const n = s.kills[k] || 0, E = ENEMIES[k];
        if (!n) return `<div class="li" style="opacity:0.5"><div class="d"><b>？？？</b><small>まだ記録がない</small></div></div>`;
        const got = K.codex[k] || 0; const step = CODEX_STEPS[got];
        const btn = step ? (n >= step.n ? `<button class="btn small" data-codex="${k}">謝礼を受け取る</button>` : `<span style="color:var(--sub);font-size:12px">次の謝礼 ${n}/${step.n}</span>`) : '<span style="color:#8fdc8f;font-weight:900">記録完了</span>';
        const fl = seenOn(k), I = E.info, rowOf = (h, t) => `<br><span style="color:var(--gold)">${h}</span>　${esc(t)}`;
        const ways = I ? rowOf('使用武器', I[0]) + rowOf('通常攻撃', E.attacks.filter((a) => a.label).map((a) => a.label).join('・') || '—') + rowOf('特技', `「${I[1]}」${I[2]}`) + rowOf('行動', I[3]) + rowOf('攻めどき', I[4]) : ''; // (v0.14)
        return `<div class="li"><div class="d"><b>${esc(E.name)}　<span style="color:var(--gold)">討伐 ${fmt(n)}</span></b><small>落とす物：${(E.drops || []).map(([id]) => ITEMS[id] ? ITEMS[id].name : id).join('・') || 'なし'}${fl.length ? `　出現：${fl.map((x) => '第' + x + '層').join('・')}` : ''}${ways}</small></div>${btn}</div>`;
      });
      body = `<div class="card"><h3>魔物図鑑　<small style="color:var(--sub)">記録 ${known.length} / ${CODEX_KINDS.length}種</small></h3><div style="color:var(--sub);margin-bottom:8px">討伐数が ${CODEX_STEPS.map((x) => x.n + '体').join('・')} に達するごとに、王立書庫から謝礼（名声とクラウン）が出ます。</div><div class="list">${rows.join('')}</div></div>`;
    } else {
      body = `<div class="card"><h3>称号と特典</h3>${RENOWN_RANKS.map((r, i) => `<div class="qline" style="${i === rank ? 'border-left:calc(var(--u)*4) solid var(--gold)' : i > rank ? 'opacity:0.6' : ''}"><div class="d"><b>${esc(r.name)}　<small style="display:inline;color:var(--sub)">名声 ${fmt(r.at)}〜</small></b><small>${esc(r.perk)}${r.reward ? `　（授与時の褒賞：${fmt(r.reward.cr)}クラウン${Object.keys(r.reward.items).map((k) => '・' + ITEMS[k].name + '×' + r.reward.items[k]).join('')}）` : ''}</small></div>${i <= rank ? '<span style="color:#8fdc8f;font-weight:900">授与済み</span>' : ''}</div>`).join('')}</div>`;
    }
    const head = `<div class="npchead"><img src="${this.ui.portrait('player')}" style="visibility:hidden;width:0;border:0"><div class="say">${say}</div></div>`;
    this.frame('王城 書記官', [['bounty', '手配書'], ['codex', '魔物図鑑'], ['renown', '称号と特典']], tab, head + bar + body, (t) => this.openRoyal(t));
    this.bind('[data-raccept]', (d) => { g.startQuest(d.raccept); this.openRoyal('bounty'); });
    this.bind('[data-rreport]', (d) => { g.completeQuest(d.rreport); this.openRoyal('bounty'); });
    this.bind('[data-codex]', (d) => { const k = d.codex; const got = K.codex[k] || 0; const step = CODEX_STEPS[got]; if (!step || (s.kills[k] || 0) < step.n) return; K.codex[k] = got + 1; s.cr += step.cr; this.ui.audio.play('coin'); this.ui.toast(`王立書庫から謝礼：${step.cr}クラウン`, 'good'); g.addRenown(step.renown); g.saveGame(); this.openRoyal('codex'); });
    this.ui.audio.play('ui_open', { vol: 0.4 });
  }
  openFood(vendor = 'cook') {
    this.mode = 'food'; const g = this.game, s = this.s, p = this.p; const rank = g.renownRank();
    const list = Object.keys(MEALS).filter((id) => MEALS[id].vendor === vendor);
    const cur = p.buffs.meal && p.buffs.meal.t > 0 ? p.buffs.meal : null;
    const dur = MEAL_TIME * (rank >= 3 ? 1.5 : 1);
    const say = vendor === 'cook' ? 'へいらっしゃい！ 腹が減っては塔は登れねえ。焼きたてを食っていきな！' : 'いらっしゃいませ！ 走り回る冒険者さんには、ふわふわの蜂蜜パンがおすすめですよ。';
    const rows = list.map((id) => {
      const m = MEALS[id], price = g.priceOf(m.price), locked = m.rank && rank < m.rank;
      return `<div class="li"><img src="${mealIcon(id, m.color)}"><div class="d"><b>${esc(m.name)}</b><small>${esc(m.desc)}（${Math.round(dur / 60)}分）${locked ? `<br><span style="color:#ff9a8a">称号「${esc(RENOWN_RANKS[m.rank].name)}」から注文できる</span>` : ''}</small></div><div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end"><span style="color:var(--gold);font-weight:900">${fmt(price)}</span><button class="btn small" data-eat="${id}" ${!locked && s.cr >= price ? '' : 'disabled'}>注文する</button></div></div>`;
    });
    const body = `<div class="npchead"><img src="${this.ui.portrait('player')}" style="visibility:hidden;width:0;border:0"><div class="say">${say}</div></div>
      <div class="card"><h3>いま食べている料理</h3>${cur ? `<div class="kv"><span>${esc(cur.name)}</span><b>残り ${Math.ceil(cur.t / 60)}分</b></div>` : '<div style="color:var(--sub)">なし（料理の効果は一度にひとつ。新しく食べると入れ替わる）</div>'}</div>
      <div class="card"><h3>メニュー</h3><div class="list">${rows.join('')}</div></div>`;
    this.frame(vendor === 'cook' ? '市場の屋台' : 'パン屋の屋台', [], '', body, () => {});
    this.bind('[data-eat]', (d) => { const m = MEALS[d.eat], price = g.priceOf(m.price); if (s.cr < price || (m.rank && rank < m.rank)) return; s.cr -= price; p.eat(d.eat, m, dur); this.ui.audio.play('coin'); this.ui.toast(`${m.name}を食べた！（${m.desc}・${Math.round(dur / 60)}分）`, 'good'); g.saveGame(); this.openFood(vendor); });
    this.ui.audio.play('ui_open', { vol: 0.4 });
  }
  openCoach(from = 0) {
    this.mode = 'coach'; const g = this.game, s = this.s; const A = g.area; const sts = A.stations || [];
    const fare = g.coachFare();
    const rows = sts.map((st, i) => {
      if (i === from) return `<div class="li sel"><div class="d"><b>${esc(st.name)}</b><small>現在地</small></div></div>`;
      const d = Math.round(Math.hypot(st.cart[0] - sts[from].cart[0], st.cart[1] - sts[from].cart[1]));
      return `<div class="li"><div class="d"><b>${esc(st.name)}</b><small>約${d}m</small></div><button class="btn small" data-coach="${i}" ${s.cr >= fare ? '' : 'disabled'}>乗る（${fare ? fare + 'クラウン' : '無料'}）</button></div>`;
    });
    const say = fare ? `どちらまで？ 国内のどの停留所へも${fare}クラウンでお運びしますよ。` : '名声高き剣士さまからお代はいただけません。どちらまでお送りしましょう？';
    const body = `<div class="npchead"><img src="${this.ui.portrait('player')}" style="visibility:hidden;width:0;border:0"><div class="say">${say}</div></div><div class="card"><h3>停留所</h3><div class="list">${rows.join('')}</div></div>`;
    this.frame('乗合馬車', [], '', body, () => {});
    this.bind('[data-coach]', (d) => { this.close(); g.coachTo(Number(d.coach)); });
    this.ui.audio.play('ui_open', { vol: 0.4 });
  }
  // ================================================================ inn & gate
  openInn() {
    this.mode = 'inn';
    this.frame('宿屋', [], '', `<div class="npchead"><img src="${this.ui.portrait('player')}" style="visibility:hidden;width:0;border:0"><div class="say">いらっしゃい。剣士さんはお代はいらないよ。ここで休んでもいいし、2階の空き部屋のベッドを使ってもいい。ゆっくりしていきな。</div></div><div style="text-align:center"><button class="btn" data-rest>休む（HP全回復・セーブ）</button></div>`, () => {});
    this.bind('[data-rest]', () => { this.close(); this.rest(); });
  }
  // a night's sleep: full HP and stamina, skills ready, saved (the innkeeper or the bed upstairs)
  rest() { this.ui.fade(1, () => { const p = this.p; p.hp = p.stats.maxHp; p.sta = p.stats.maxSta; for (const k in p.cd) p.cd[k] = 0; this.game.saveGame(); this.ui.audio.play('heal'); setTimeout(() => { this.ui.fade(0); this.ui.toast('ぐっすり眠った。HPが全回復した。', 'good'); }, 500); }); }
  openGate() {
    this.mode = 'gate'; const s = this.s, g = this.game;
    const n = s.unlocked; const rows = [];
    for (let i = n; i >= 1; i--) { const f = getFloor(i); rows.push(`<div class="li ${i === g.floorN ? 'sel' : ''}" data-floor="${i}"><div class="d"><b>${f.name}　${esc(f.title)}</b><small>${g.kingdomOpen(i) ? esc(f.town) : '？？？（未到達の街）'}　推奨Lv ${f.lv[0]}〜${f.boss.lv}${s.cleared.includes(i) ? '　✔ 攻略済み' : ''}</small></div>${i === g.floorN ? '<span class="eq">現在地</span>' : '<button class="btn small">転移</button>'}</div>`); }
    this.frame('天輪門', [], '', `<div style="color:var(--sub);margin-bottom:10px">到達した層の街へ一瞬で移動できる。（到達：第${n}層）</div><div class="list">${rows.join('')}</div>`, () => {});
    this.bind('[data-floor]', (d) => { const i = Number(d.floor); if (i === g.floorN) return; this.close(); this.ui.audio.play('warp'); g.travel(i); });
  }
}
export { STAT_DEFS, GROUPS };
