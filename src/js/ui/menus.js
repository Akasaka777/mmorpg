// Menu windows: status allocation, skill tree, equipment, items, quests, settings, system + town services
// (guild, blacksmith, shop, inn, travel gate). Every change applies to real stats immediately.
import { ITEMS, RARITY, WEAPON_TYPES, AFFIXES, gearMain, upgradeCost, MAX_PLUS } from '../data/items.js';
import { SKILLS, BRANCHES, SKILL_BY_ID } from '../data/skills.js';
import { STAT_DEFS, computeStats, expToNext, equippedItem, canLearn } from '../game/stats.js';
import { QUESTS } from '../data/quests.js';
import { getFloor } from '../data/floors.js';
import { itemIcon, gearIcon, skillIcon, statIcon } from '../art/icons.js';
import { fmt } from '../core/util.js';
import { esc } from './ui.js';

const $ = (s, el = document) => el.querySelector(s);
const pct = (v) => Math.round(v * 100) + '%';
const affText = (a) => { const d = AFFIXES.find((x) => x.id === a.id); return d ? `${d.label} ${d.fmt(a.v)}` : ''; };
export function gearLine(it) { const m = gearMain(it); const parts = []; if (m.atk) parts.push(`攻撃 ${m.atk}`); if (m.def) parts.push(`防御 ${m.def}`); if (m.hp) parts.push(`HP +${m.hp}`); return parts.concat(it.affixes.map(affText)).join(' / '); }
const slotName = { weapon: '武器', armor: '防具', acc: '装飾品' };

export class Menus {
  constructor(ui) { this.ui = ui; this.el = ui.modal; this.tab = 'status'; this.sel = null; }
  get s() { return this.game.save; }
  get p() { return this.game.player; }
  close() { this.el.classList.remove('on'); this.el.innerHTML = ''; this.ui.audio.play('ui_close', { vol: 0.4 }); if (this.game) { this.game.input.enabled = true; } this.mode = null; }
  frame(title, tabs, cur, body, onTab) {
    this.el.innerHTML = `<div class="win panel"><div class="head"><h2>${esc(title)}</h2>${tabs.map(([k, l]) => `<div class="tab ${k === cur ? 'on' : ''}" data-tab="${k}">${l}</div>`).join('')}<button class="btn small sub x" data-close>閉じる (Esc)</button></div><div class="body">${body}</div></div>`;
    this.el.classList.add('on');
    this.el.querySelectorAll('[data-tab]').forEach((t) => t.onclick = () => { this.ui.audio.play('ui_ok', { vol: 0.3 }); onTab(t.dataset.tab); });
    this.el.querySelector('[data-close]').onclick = () => this.close();
    this.game.input.exitLock();
  }
  bind(sel, fn) { this.el.querySelectorAll(sel).forEach((b) => b.onclick = (e) => { e.stopPropagation(); fn(b.dataset, b); }); }
  // ================================================================ main menu
  open(tab) { this.mode = 'main'; this.tab = tab || this.tab; this.ui.audio.play('ui_open', { vol: 0.4 }); this.render(); }
  render() {
    const tabs = [['status', 'ステータス'], ['skills', 'スキル'], ['equip', '装備'], ['items', '所持品'], ['quests', 'クエスト'], ['settings', '設定'], ['system', 'システム']];
    const body = this['tab_' + this.tab]();
    this.frame('メニュー', tabs, this.tab, body, (t) => { this.tab = t; this.sel = null; this.render(); });
    if (this['bind_' + this.tab]) this['bind_' + this.tab]();
  }
  tab_status() {
    const s = this.s, S = this.p.stats;
    const derived = [['最大HP', S.maxHp], ['攻撃力', S.atk], ['防御力', S.def], ['攻撃速度', pct(S.aspd)], ['移動速度', `${S.moveSpeed.toFixed(1)} m/s`], ['クリティカル率', pct(S.crit)], ['クリティカル威力', pct(S.critDmg)], ['パリィ受付', `${Math.round(S.parryWin * 1000)} ms`], ['ガード軽減', pct(S.guard)], ['通常攻撃', `${S.combo}段コンボ`]];
    const prev = this.preview;
    const alloc = STAT_DEFS.map((d) => { const v = s.stats[d.id]; const capped = d.cap && v >= d.cap; return `<div class="alloc"><img src="${statIcon(d.id)}"><div class="d"><b>${d.label}</b><small>${d.desc} / 1pt${d.cap ? `（上限${d.cap}）` : ''}</small></div><div class="v">${v}</div><button class="btn small" data-alloc="${d.id}" ${s.statPoints > 0 && !capped ? '' : 'disabled'}>＋</button></div>`; }).join('');
    return `<div class="cols"><div class="col" style="flex:0.9"><div class="card" style="display:flex;gap:14px;align-items:center"><img src="${this.ui.portrait('player')}" style="width:calc(var(--u)*120);height:calc(var(--u)*120)"><div><div style="font-size:calc(var(--u)*22);font-weight:900">${esc(s.name)}</div><div style="color:var(--gold);font-weight:800">Lv ${s.level}</div><div style="color:var(--sub)">EXP ${fmt(s.exp)} / ${fmt(expToNext(s.level))}</div><div style="color:var(--sub)">プレイ時間 ${Math.floor(s.playTime / 3600)}時間${Math.floor(s.playTime / 60) % 60}分</div><div style="color:var(--gold)">✦ ${fmt(s.cr)} クラウン</div></div></div>
      <div class="card"><h3>能力値</h3>${derived.map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}${prev && prev[k] !== undefined && prev[k] !== v ? ` <span class="up">(${prev[k]}→)</span>` : ''}</b></div>`).join('')}</div></div>
      <div class="col"><div class="card"><h3>キャラクター強化</h3><div class="pts">ステータスポイント <b>${s.statPoints}</b></div>${alloc}
      <div style="margin-top:12px;color:var(--sub);font-size:calc(var(--u)*12.5)">レベルアップごとに3ポイント獲得。振った数値はすぐに戦闘へ反映されます。</div>
      <div style="margin-top:10px"><button class="btn small sub" data-reset>振り直す（${fmt(this.resetCost())} クラウン）</button></div></div></div></div>`;
  }
  resetCost() { return 50 * this.s.level; }
  bind_status() {
    this.bind('[data-alloc]', (d) => { const s = this.s; if (s.statPoints <= 0) return; const before = this.snapshot(); s.stats[d.alloc]++; s.statPoints--; this.p.recompute(); if (d.alloc === 'hp') this.p.hp = Math.min(this.p.stats.maxHp, this.p.hp + 16); this.preview = before; this.ui.audio.play('upgrade', { vol: 0.5, rate: 1.3 }); this.render(); });
    this.bind('[data-reset]', () => { const s = this.s, c = this.resetCost(); const spent = Object.values(s.stats).reduce((a, b) => a + b, 0); if (!spent) return this.ui.toast('振り直すポイントがありません'); if (s.cr < c) return this.ui.toast('クラウンが足りません', 'warn'); s.cr -= c; s.statPoints += spent; for (const k in s.stats) s.stats[k] = 0; this.p.recompute(); this.preview = null; this.render(); });
  }
  snapshot() { const S = this.p.stats; return { '最大HP': S.maxHp, '攻撃力': S.atk, '防御力': S.def, '攻撃速度': pct(S.aspd), '移動速度': `${S.moveSpeed.toFixed(1)} m/s` }; }
  tab_skills() {
    const s = this.s;
    const cols = BRANCHES.map((bn, bi) => `<div class="branch"><h3>${bn}</h3>${SKILLS.filter((k) => k.branch === bi).sort((a, b) => a.row - b.row).map((k, i) => {
      const r = s.skills[k.id] || 0; const can = canLearn(s, k); const reqOk = !k.req || k.req.every((q) => s.skills[q] > 0);
      return `<div class="node ${i === 0 ? 'first' : ''} ${r > 0 ? 'has' : ''} ${can ? 'can' : ''} ${!reqOk ? 'lock' : ''}" data-skill="${k.id}" title="${esc(k.desc)}">${k.type === 'art' ? `<span class="art">アーツ [${k.key}]</span>` : ''}<img src="${skillIcon(k.id)}"><div class="d"><b>${esc(k.name)}</b><small>${esc(k.desc)}${k.cd ? `（CT ${k.cd}秒）` : ''}</small></div><div class="r">${r}/${k.max}<br><span style="color:var(--gold)">${k.cost}pt</span></div></div>`;
    }).join('')}</div>`).join('');
    return `<div class="pts" style="text-align:center">スキルポイント <b>${s.skillPoints}</b>　<span style="color:var(--sub);font-size:calc(var(--u)*12.5)">緑に光るスキルが習得可能。アーツは数字キー1〜4で発動。</span></div><div class="tree">${cols}</div>`;
  }
  bind_skills() { this.bind('[data-skill]', (d) => { const k = SKILL_BY_ID[d.skill]; const s = this.s; if (!canLearn(s, k)) { this.ui.audio.play('deny', { vol: 0.4 }); return; } s.skills[k.id] = (s.skills[k.id] || 0) + 1; s.skillPoints -= k.cost; this.p.recompute(); this.ui.audio.play('upgrade', { vol: 0.6 }); this.ui.toast(`《${k.name}》を習得した！`, 'good'); this.game.saveGame(); this.render(); }); }
  tab_equip() {
    const s = this.s; const slot = this.slotSel || 'weapon';
    const cur = ['weapon', 'armor', 'acc'].map((k) => { const it = equippedItem(s, k); return `<div class="li ${k === slot ? 'sel' : ''}" data-slot="${k}">${it ? `<img src="${gearIcon(it)}">` : '<img>'}<div class="d"><small>${slotName[k]}</small><b class="${it ? 'rar' + it.rarity : ''}">${it ? esc(it.name) + (it.plus ? ` +${it.plus}` : '') : '（なし）'}</b></div></div>`; }).join('');
    const list = s.gear.filter((g) => g.slot === slot).sort((a, b) => b.rarity - a.rarity || b.floor - a.floor);
    const sel = list.find((g) => g.uid === this.sel) || equippedItem(s, slot) || list[0];
    const items = list.map((g) => `<div class="li ${sel && g.uid === sel.uid ? 'sel' : ''}" data-gear="${g.uid}"><img src="${gearIcon(g)}"><div class="d"><b class="rar${g.rarity}">${esc(g.name)}${g.plus ? ` +${g.plus}` : ''}</b><small>${gearLine(g)}</small></div>${s.equipped[slot] === g.uid ? '<span class="eq">装備中</span>' : ''}</div>`).join('') || '<div style="color:var(--sub)">この部位の装備を持っていません。武器・防具はボスだけが落とします。</div>';
    let detail = '';
    if (sel) {
      const now = this.p.stats; const tmp = { ...s, equipped: { ...s.equipped, [slot]: sel.uid } }; const after = computeStats(tmp, this.p.buffValues());
      const cmp = (label, a, b, f = (v) => v) => `<div class="kv"><span>${label}</span><b>${f(a)}${a !== b ? ` → <span class="${b > a ? 'up' : 'dn'}">${f(b)}</span>` : ''}</b></div>`;
      detail = `<div class="card"><h3 class="rar${sel.rarity}">${esc(sel.name)}${sel.plus ? ` +${sel.plus}` : ''}</h3><div style="color:var(--sub);margin-bottom:6px">${RARITY[sel.rarity].name} / ${slotName[sel.slot]}${sel.wtype ? ' / ' + WEAPON_TYPES[sel.wtype].label : ''} / 第${sel.floor}層産</div>
        <div style="margin-bottom:8px">${gearLine(sel)}</div>${sel.wtype ? `<div style="color:var(--sub);font-size:calc(var(--u)*12)">攻撃速度×${WEAPON_TYPES[sel.wtype].speed} / 射程 ${WEAPON_TYPES[sel.wtype].range}m / 威力×${WEAPON_TYPES[sel.wtype].mul}</div>` : ''}
        <h3 style="margin-top:12px">装備した場合</h3>${cmp('攻撃力', now.atk, after.atk)}${cmp('防御力', now.def, after.def)}${cmp('最大HP', now.maxHp, after.maxHp)}${cmp('攻撃速度', Math.round(now.aspd * 100), Math.round(after.aspd * 100), (v) => v + '%')}${cmp('移動速度', Math.round(now.mspd * 100), Math.round(after.mspd * 100), (v) => v + '%')}${cmp('クリティカル率', Math.round(now.crit * 100), Math.round(after.crit * 100), (v) => v + '%')}
        <div style="margin-top:12px">${s.equipped[slot] === sel.uid ? (slot === 'acc' ? '<button class="btn sub" data-unequip>外す</button>' : '<span style="color:var(--sub)">装備中</span>') : `<button class="btn" data-equip="${sel.uid}">装備する</button>`}</div></div>`;
    }
    return `<div class="slots3">${cur}</div><div class="cols" style="height:auto"><div class="col"><div class="list">${items}</div></div><div class="col" style="flex:0.9">${detail}</div></div>`;
  }
  bind_equip() {
    this.bind('[data-slot]', (d) => { this.slotSel = d.slot; this.sel = null; this.render(); });
    this.bind('[data-gear]', (d) => { this.sel = d.gear; this.render(); });
    this.bind('[data-equip]', (d) => { const it = this.s.gear.find((g) => g.uid === d.equip); this.s.equipped[it.slot] = it.uid; this.p.recompute(); this.p.refreshLook(); this.ui.audio.play('equip'); this.ui.toast(`${it.name} を装備した`); this.game.saveGame(); this.render(); });
    this.bind('[data-unequip]', () => { this.s.equipped.acc = null; this.p.recompute(); this.render(); });
  }
  tab_items() {
    const inv = this.s.inv;
    const ids = Object.keys(inv).filter((k) => inv[k] > 0 && ITEMS[k]).sort((a, b) => ['potion', 'buff', 'warp', 'mat', 'key'].indexOf(ITEMS[a].type) - ['potion', 'buff', 'warp', 'mat', 'key'].indexOf(ITEMS[b].type));
    const usable = (t) => t === 'potion' || t === 'buff' || t === 'warp';
    return `<div class="grid">${ids.map((id) => { const it = ITEMS[id]; return `<div class="li" ${usable(it.type) ? `data-use="${id}"` : ''} title="${esc(it.desc)}"><img src="${itemIcon(id, it)}"><div class="d"><b>${esc(it.name)}</b><small>${esc(it.desc)}</small></div><div class="n">×${inv[id]}</div></div>`; }).join('') || '<div>何も持っていない。</div>'}</div><div style="margin-top:12px;color:var(--sub)">回復薬はクリックで使用（戦闘中はQキーで最適な回復薬を自動使用）。素材は鍛冶屋で武器・防具の強化に使います。</div>`;
  }
  bind_items() {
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
    const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<span class="${st[k] === v ? 'on' : ''}" data-set="${k}" data-v="${v}">${l}</span>`).join('')}</div>`;
    return `<div class="card"><h3>サウンド</h3><div class="set"><label>BGM 音量</label><input type="range" min="0" max="1" step="0.05" value="${st.bgm}" data-range="bgm"></div><div class="set"><label>効果音 音量</label><input type="range" min="0" max="1" step="0.05" value="${st.sfx}" data-range="sfx"></div></div>
      <div class="card"><h3>操作・カメラ</h3><div class="set"><label>マウス感度</label><input type="range" min="0.3" max="2.5" step="0.05" value="${st.sens}" data-range="sens"></div><div class="set"><label>上下反転</label>${seg('invertY', [[false, 'オフ'], [true, 'オン']])}</div><div class="set"><label>画面の揺れ</label>${seg('shake', [['off', 'なし'], ['low', '弱'], ['normal', '標準']])}</div></div>
      <div class="card"><h3>グラフィック</h3><div class="set"><label>描画品質</label>${seg('quality', [['low', '低'], ['mid', '中'], ['high', '高']])}</div>${window.agNative ? `<div class="set"><label>フルスクリーン</label>${seg('fullscreen', [[false, 'オフ'], [true, 'オン']])}</div>` : ''}<div style="color:var(--sub);font-size:calc(var(--u)*12)">品質「低」で影と草の密度を抑えます。変更は次のエリア読み込みから一部反映されます。</div></div>`;
  }
  bind_settings() {
    const st = this.game.settings;
    this.el.querySelectorAll('[data-range]').forEach((r) => r.oninput = () => { st[r.dataset.range] = Number(r.value); this.applySettings(); });
    this.bind('[data-set]', (d) => { let v = d.v; if (v === 'true') v = true; if (v === 'false') v = false; st[d.set] = v; this.applySettings(); this.render(); });
  }
  applySettings() { const st = this.game.settings; this.game.audio.setVolumes(st.bgm, st.sfx); this.game.applySettings(st); this.game.R.setQuality(st.quality); if (window.agNative) window.agNative.setFullscreen(!!st.fullscreen); try { localStorage.setItem('ars-gladii-settings', JSON.stringify(st)); } catch (e) {} }
  tab_system() {
    return `<div class="card"><h3>セーブ</h3><p style="color:var(--sub)">街に入る・クエスト報告・ボス撃破・宿屋で自動セーブされます。</p><button class="btn" data-save>今すぐセーブ</button></div>
      <div class="card"><h3>操作説明</h3><div style="line-height:1.9">WASD / 方向キー：移動（斜めでも速度は同じ）　マウス：視点　ホイール：ズーム<br>左クリック：攻撃（連打でコンボ）　右クリック長押し：ガード　ガード中に敵の攻撃に合わせて左クリック：パリィ<br>Space：回避ステップ（無敵時間あり）　1〜4：アーツ　Q：回復薬　F：話す・調べる　Esc：メニュー${window.agNative ? '　F11：フルスクリーン' : ''}</div></div>
      <div class="card"><h3>タイトル</h3><button class="btn sub" data-title>セーブしてタイトルへ戻る</button>${window.agNative ? ' <button class="btn red" data-quit>セーブしてゲーム終了</button>' : ''}</div>`;
  }
  bind_system() {
    this.bind('[data-save]', () => { this.game.saveGame(); this.ui.toast('セーブしました', 'good'); });
    this.bind('[data-title]', () => { this.game.saveGame(); this.close(); window.dispatchEvent(new CustomEvent('ag-title')); });
    this.bind('[data-quit]', () => { this.game.saveGame(); window.agNative.quit(); });
  }
  // ================================================================ guild
  availableQuests() {
    const g = this.game; if (!g || !g.save) return [];
    const f = g.floorN; const ids = Object.keys(QUESTS).filter((id) => { const q = QUESTS[id]; return !q.main && q.floor === f && !g.save.quests[id]; });
    if (f > 3) for (const sfx of ['_hunt', '_elite']) { const id = 'g' + f + sfx; g.questDef(id); if (!g.save.quests[id]) ids.push(id); }
    return [...new Set(ids)];
  }
  openGuild(tab = 'guild') {
    this.mode = 'guild'; const g = this.game;
    const ready = g.activeQuests().filter((q) => q.state === 'ready' && (!q.def.giver || q.def.giver === 'board' || tab === 'guild') && q.def.giver !== 'garrd' && q.def.giver !== 'elna');
    const avail = this.availableQuests();
    const act = g.activeQuests().filter((q) => q.state === 'active');
    const say = ready.length ? 'お疲れさまでした！ 報告を受け付けますね。' : avail.length ? '新しい依頼が届いています。腕試しにいかがですか？' : act.length ? '依頼の達成、お待ちしていますね。どうかお気をつけて。' : '今日も塔の攻略、がんばってください！';
    const line = (id, st, btn) => { const q = g.questDef(id); return `<div class="qline ${q.main ? 'main' : ''}"><div class="d"><b>${q.main ? '<span class="tag">メイン</span>' : ''}${esc(q.title)}</b><small>${esc(q.desc)}</small><div class="rw">報酬：EXP ${fmt(q.reward.exp || 0)} / ${fmt(q.reward.cr || 0)} クラウン${Object.keys(q.reward.items || {}).map((k) => ` / ${ITEMS[k].name}×${q.reward.items[k]}`).join('')}</div></div>${btn}</div>`; };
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
  openSmith() {
    this.mode = 'smith'; const s = this.s, g = this.game;
    const garrdReady = g.activeQuests().filter((q) => q.state === 'ready' && q.def.giver === 'garrd');
    const list = s.gear.slice().sort((a, b) => (Object.values(s.equipped).includes(b.uid) ? 1 : 0) - (Object.values(s.equipped).includes(a.uid) ? 1 : 0) || b.rarity - a.rarity);
    const sel = list.find((x) => x.uid === this.smithSel) || list[0];
    let detail = '';
    if (sel) {
      if (sel.plus >= MAX_PLUS) detail = `<div class="card"><h3 class="rar${sel.rarity}">${esc(sel.name)} +${sel.plus}</h3><p>これ以上は鍛えられない。最高の仕上がりだ。</p></div>`;
      else {
        const c = upgradeCost(sel); const m0 = gearMain(sel); const m1 = gearMain({ ...sel, plus: sel.plus + 1 });
        const okCr = s.cr >= c.cr; const okM = c.mats.every((m) => (s.inv[m.id] || 0) >= m.n);
        const row = (l, a, b) => (a || b ? `<div class="kv"><span>${l}</span><b>${a} → <span class="up">${b}</span></b></div>` : '');
        detail = `<div class="card"><h3 class="rar${sel.rarity}">${esc(sel.name)} +${sel.plus} → +${sel.plus + 1}</h3>${row('攻撃', m0.atk, m1.atk)}${row('防御', m0.def, m1.def)}${row('HP', m0.hp, m1.hp)}${sel.slot === 'acc' ? '<div class="kv"><span>効果</span><b>装飾品は強化で効果が変わらない</b></div>' : ''}
          <h3 style="margin-top:12px">必要なもの</h3><div class="cost"><span class="${okCr ? '' : 'ng'}">✦ ${fmt(c.cr)} クラウン（所持 ${fmt(s.cr)}）</span>${c.mats.map((m) => `<span class="${(s.inv[m.id] || 0) >= m.n ? '' : 'ng'}">${ITEMS[m.id].name} ${s.inv[m.id] || 0}/${m.n}</span>`).join('')}</div>
          <button class="btn" data-upgrade="${sel.uid}" ${okCr && okM && sel.slot !== 'acc' ? '' : 'disabled'}>強化する</button></div>`;
      }
    }
    const say = garrdReady.length ? 'おお、頼んでた素材だな！ 助かるぜ。' : sel ? 'どれを鍛える？ 素材とクラウンがありゃ、確実に仕上げてやる。' : 'まずは装備を持ってきな。';
    const body = `<div class="npchead"><img src="${this.ui.portrait('garrd')}"><div class="say">${say}</div></div>
      ${garrdReady.map((q) => `<div class="qline"><div class="d"><b>${esc(q.def.title)}</b><small>${esc(q.def.desc)}</small></div><button class="btn" data-report="${q.id}">渡す</button></div>`).join('')}
      ${this.npcQuests('garrd')}
      <div class="cols" style="height:auto"><div class="col"><div class="list">${list.map((x) => `<div class="li ${sel && x.uid === sel.uid ? 'sel' : ''}" data-sg="${x.uid}"><img src="${gearIcon(x)}"><div class="d"><b class="rar${x.rarity}">${esc(x.name)}${x.plus ? ` +${x.plus}` : ''}</b><small>${gearLine(x)}</small></div>${Object.values(s.equipped).includes(x.uid) ? '<span class="eq">装備中</span>' : ''}</div>`).join('')}</div></div><div class="col" style="flex:0.9">${detail}</div></div>`;
    this.frame('鍛冶屋', [], '', body, () => {});
    this.bind('[data-sg]', (d) => { this.smithSel = d.sg; this.openSmith(); });
    this.bind('[data-report]', (d) => { g.completeQuest(d.report); this.openSmith(); });
    this.bind('[data-acceptq]', (d) => { g.startQuest(d.acceptq); this.openSmith(); });
    this.bind('[data-upgrade]', (d) => {
      const it = s.gear.find((x) => x.uid === d.upgrade); const c = upgradeCost(it);
      if (s.cr < c.cr || !c.mats.every((m) => (s.inv[m.id] || 0) >= m.n)) return;
      s.cr -= c.cr; for (const m of c.mats) { s.inv[m.id] -= m.n; if (s.inv[m.id] <= 0) delete s.inv[m.id]; }
      it.plus++; this.p.recompute(); this.ui.audio.play('anvil'); setTimeout(() => this.ui.audio.play('upgrade'), 180);
      this.ui.toast(`${it.name} を +${it.plus} に強化した！`, 'good'); g.questCheckCollect(); g.saveGame(); this.openSmith();
    });
  }
  npcQuests(giver) { const g = this.game; const ids = Object.keys(QUESTS).filter((id) => QUESTS[id].giver === giver && QUESTS[id].floor === g.floorN && !g.save.quests[id]); return ids.map((id) => `<div class="qline"><div class="d"><b>${esc(QUESTS[id].title)}</b><small>${esc(QUESTS[id].desc)}</small></div><button class="btn sub" data-acceptq="${id}">引き受ける</button></div>`).join(''); }
  // ================================================================ shop
  openShop(tab = 'buy') {
    this.mode = 'shop'; const s = this.s, g = this.game;
    const stock = ['potion_s', 'potion_m', 'potion_l', 'tonic_atk', 'tonic_spd', 'feather'].filter((id) => id !== 'potion_l' || g.floorN >= 2 || s.unlocked >= 2);
    const elnaReady = g.activeQuests().filter((q) => q.state === 'ready' && q.def.giver === 'elna');
    let body;
    if (tab === 'buy') body = `<div class="grid">${stock.map((id) => { const it = ITEMS[id]; return `<div class="li"><img src="${itemIcon(id, it)}"><div class="d"><b>${esc(it.name)}</b><small>${esc(it.desc)}<br>所持 ${s.inv[id] || 0}</small></div><div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end"><span style="color:var(--gold);font-weight:900">${fmt(it.price)}</span><span><button class="btn small" data-buy="${id}" data-n="1" ${s.cr >= it.price ? '' : 'disabled'}>×1</button> <button class="btn small" data-buy="${id}" data-n="5" ${s.cr >= it.price * 5 ? '' : 'disabled'}>×5</button></span></div></div>`; }).join('')}</div>`;
    else {
      const mats = Object.keys(s.inv).filter((k) => ITEMS[k] && ITEMS[k].type === 'mat' && s.inv[k] > 0);
      const gear = s.gear.filter((x) => !Object.values(s.equipped).includes(x.uid));
      body = `<div class="card"><h3>素材</h3><div class="grid">${mats.map((id) => `<div class="li"><img src="${itemIcon(id, ITEMS[id])}"><div class="d"><b>${esc(ITEMS[id].name)} ×${s.inv[id]}</b><small>1個 ${fmt(ITEMS[id].price)}</small></div><button class="btn small" data-sell="${id}">売る</button></div>`).join('') || '<div style="color:var(--sub)">売れる素材はない。</div>'}</div></div>
        <div class="card"><h3>装備（装備中は売れません）</h3><div class="list">${gear.map((x) => `<div class="li"><img src="${gearIcon(x)}"><div class="d"><b class="rar${x.rarity}">${esc(x.name)}${x.plus ? ` +${x.plus}` : ''}</b><small>${gearLine(x)}</small></div><span style="color:var(--gold);font-weight:900">${fmt(x.value * (1 + x.plus * 0.3))}</span><button class="btn small" data-sellg="${x.uid}">売る</button></div>`).join('') || '<div style="color:var(--sub)">売れる装備はない。</div>'}</div></div>`;
    }
    const head = `<div class="npchead"><img src="${this.ui.portrait('elna')}"><div class="say">${elnaReady.length ? 'わあ、頼んでた品だね！ ありがとう！' : tab === 'buy' ? '回復薬は多めに持っていくのがコツだよ！' : 'いらない素材は高く買い取るよ〜。'}　<b style="color:#8a5a00">所持：${fmt(s.cr)} クラウン</b></div></div>${elnaReady.map((q) => `<div class="qline"><div class="d"><b>${esc(q.def.title)}</b></div><button class="btn" data-report="${q.id}">渡す</button></div>`).join('')}${this.npcQuests('elna')}`;
    this.frame('よろず屋', [['buy', '購入'], ['sell', '売却']], tab, head + body, (t) => this.openShop(t));
    this.bind('[data-buy]', (d) => { const it = ITEMS[d.buy], n = Number(d.n); if (s.cr < it.price * n) return; s.cr -= it.price * n; s.inv[d.buy] = (s.inv[d.buy] || 0) + n; this.ui.audio.play('coin'); g.saveGame(); this.openShop('buy'); });
    this.bind('[data-sell]', (d) => { const n = s.inv[d.sell]; s.cr += ITEMS[d.sell].price * n; delete s.inv[d.sell]; this.ui.audio.play('coin'); g.questCheckCollect(); this.openShop('sell'); });
    this.bind('[data-sellg]', (d) => { const i = s.gear.findIndex((x) => x.uid === d.sellg); const x = s.gear[i]; s.cr += Math.round(x.value * (1 + x.plus * 0.3)); s.gear.splice(i, 1); this.ui.audio.play('coin'); g.saveGame(); this.openShop('sell'); });
    this.bind('[data-report]', (d) => { g.completeQuest(d.report); this.openShop(tab); });
    this.bind('[data-acceptq]', (d) => { g.startQuest(d.acceptq); this.openShop(tab); });
  }
  // ================================================================ inn & gate
  openInn() {
    this.mode = 'inn';
    this.frame('宿屋', [], '', `<div class="npchead"><img src="${this.ui.portrait('player')}" style="visibility:hidden;width:0;border:0"><div class="say">いらっしゃい。剣士さんはお代はいらないよ。ゆっくり休んでいきな。</div></div><div style="text-align:center"><button class="btn" data-rest>休む（HP全回復・セーブ）</button></div>`, () => {});
    this.bind('[data-rest]', () => { this.close(); this.ui.fade(1, () => { const p = this.p; p.hp = p.stats.maxHp; for (const k in p.cd) p.cd[k] = 0; this.game.saveGame(); this.ui.audio.play('heal'); setTimeout(() => { this.ui.fade(0); this.ui.toast('ぐっすり眠った。HPが全回復した。', 'good'); }, 500); }); });
  }
  openGate() {
    this.mode = 'gate'; const s = this.s, g = this.game;
    const n = s.unlocked; const rows = [];
    for (let i = n; i >= 1; i--) { const f = getFloor(i); rows.push(`<div class="li ${i === g.floorN ? 'sel' : ''}" data-floor="${i}"><div class="d"><b>${f.name}　${esc(f.title)}</b><small>${esc(f.town)}　推奨Lv ${f.lv[0]}〜${f.boss.lv}${s.cleared.includes(i) ? '　✔ 攻略済み' : ''}</small></div>${i === g.floorN ? '<span class="eq">現在地</span>' : '<button class="btn small">転移</button>'}</div>`); }
    this.frame('天輪門', [], '', `<div style="color:var(--sub);margin-bottom:10px">到達した層の街へ一瞬で移動できる。（到達：第${n}層）</div><div class="list">${rows.join('')}</div>`, () => {});
    this.bind('[data-floor]', (d) => { const i = Number(d.floor); if (i === g.floorN) return; this.close(); this.ui.audio.play('warp'); g.travel(i); });
  }
}
export { STAT_DEFS };
