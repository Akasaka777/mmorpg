// DOM user interface: HUD, dialog/narration, toasts, result popup, banners, credits, death screen + menu host.
import { Overlay } from './overlay.js';
import { ITEMS, RARITY } from '../data/items.js';
import { SKILLS, SKILL_BY_ID } from '../data/skills.js';
import { expToNext } from '../game/stats.js';
import { itemIcon, gearIcon, skillIcon } from '../art/icons.js';
import { renderPortrait } from '../art/portrait.js';
import { portraitType, playerPortraitType } from '../data/cast.js';
import { portalTex } from '../render/textures.js';
import { fmt, clamp } from '../core/util.js';
import { Menus } from './menus.js';

const $ = (sel, el = document) => el.querySelector(sel);
const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class UI {
  constructor(audio) {
    this.audio = audio; this.root = document.getElementById('ui');
    this.overlay = new Overlay(document.getElementById('overlay'));
    this.root.innerHTML = `
      <div id="hud" class="hide">
        <div class="pl panel"><div class="row"><span class="lv">Lv<b id="hLv">1</b></span><span class="nm" id="hName"></span></div>
          <div class="bar" id="hHpBar"><i class="trail" id="hHpT"></i><i class="fill" id="hHp"></i><span id="hHpTx"></span></div>
          <div class="bar exp"><i class="fill" id="hExp"></i></div><div class="buffs" id="hBuffs"></div></div>
        <div class="crwn" id="hCr"></div>
        <div class="mm"><div class="ring"><canvas id="mmc" width="392" height="392"></canvas><div class="n">N</div></div><div class="fl" id="hFloor"></div><div class="ar" id="hArea"></div></div>
        <div class="qt panel" id="hQuest"></div>
        <div class="chat" id="hChat"></div>
        <div class="skills" id="hSkills"></div>
        <div class="keys" id="hKeys"><div>移動<b>WASD</b> 攻撃<b>左クリック</b> ガード<b>右長押し</b></div><div>回避<b>Space</b> 回復<b>Q</b> 調べる<b>F</b> メニュー<b>Esc</b></div></div>
        <div class="bossbar" id="hBoss"><div class="bn" id="hBossN"></div><div class="bar"><i class="trail" id="hBossT"></i><i class="fill" id="hBossF"></i></div></div>
        <div class="prompt panel" id="hPrompt"></div>
        <div class="toasts" id="hToasts"></div>
        <div class="banner" id="hBanner"></div>
        <div class="areaname" id="hAreaN"></div>
        <div class="artname" id="hArt"></div>
        <div class="lvup" id="hLvUp"></div>
        <div class="saveicon" id="hSave">✦ セーブしました</div>
        <div class="hint panel" id="hHint"></div>
      </div>
      <div id="dialog" class="panel"><div class="pt"><img id="dPt" alt=""></div><div class="nm" id="dNm"></div><div class="tx" id="dTx"></div><div class="nx">▼</div></div>
      <div id="narr"><p id="nTx"></p><small>クリックで進む</small></div>
      <div id="modal"></div>
      <div id="screen"></div>`;
    document.body.insertAdjacentHTML('beforeend', '<div id="vignette"></div><div id="flash"></div><div class="cine top"></div><div class="cine bot"></div>');
    this.hud = $('#hud'); this.modal = $('#modal'); this.screen = $('#screen');
    this.dlg = { el: $('#dialog'), nm: $('#dNm'), tx: $('#dTx'), pt: $('#dPt'), open: false, full: '', shown: 0 };
    this.narr = { el: $('#narr'), tx: $('#nTx'), lines: [], i: 0, open: false };
    this.mm = { c: $('#mmc'), g: $('#mmc').getContext('2d'), data: null };
    this.menus = new Menus(this);
    this.dlg.el.addEventListener('click', () => this.advanceDialog());
    this.narr.el.addEventListener('click', () => this.advanceNarr());
    window.addEventListener('keydown', (e) => {
      const k = e.code;
      if (this.dlg.open && (k === 'Space' || k === 'Enter' || k === 'KeyF')) { e.preventDefault(); this.advanceDialog(); }
      else if (this.narr.open && (k === 'Space' || k === 'Enter')) { e.preventDefault(); this.advanceNarr(); }
    });
    this.toasts = $('#hToasts'); this.chat = $('#hChat'); this.skillEls = null; this.hpShown = 1;
  }
  setGame(game) { this.game = game; this.menus.game = game; this.skillEls = null; }
  showHud(on) { this.hud.classList.toggle('hide', !on); }
  portalTex() { return portalTex(); }
  // ------------------------------------------------------------- portraits
  portrait(id) {
    if (!id || id === 'none') return '';
    try {
      if (id === 'player') { const s = this.game.save; return renderPortrait(playerPortraitType(s.app, this.game.player ? this.game.player.constructor.gearOf(s) : {}), 'pp' + JSON.stringify(s.app)); }
      return renderPortrait(portraitType(id), 'p:' + id);
    } catch (e) { console.warn(e); return ''; }
  }
  // ------------------------------------------------------------- dialog
  dialog(name, text, portrait) {
    const d = this.dlg; d.open = true; d.full = text.replace(/\{name\}/g, this.game ? this.game.save.name : ''); d.shown = 0; d.t = 0;
    d.nm.textContent = name; d.tx.textContent = '';
    const src = this.portrait(portrait); d.pt.src = src || ''; d.pt.style.visibility = src ? 'visible' : 'hidden';
    d.el.style.paddingLeft = src ? '' : 'calc(var(--u) * 30)'; d.nm.style.left = src ? '' : 'calc(var(--u) * 24)';
    d.el.classList.add('on'); this.audio.play('ui_open', { vol: 0.25, rate: 1.4 });
  }
  dialogOpen() { return this.dlg.open; }
  advanceDialog() { const d = this.dlg; if (!d.open) return; if (d.shown < d.full.length) { d.shown = d.full.length; d.tx.textContent = d.full; return; } d.open = false; d.el.classList.remove('on'); this.audio.play('ui_ok', { vol: 0.3 }); }
  tickDialog(dt) { const d = this.dlg; if (!d.open || d.shown >= d.full.length) return; d.t += dt; const n = Math.min(d.full.length, Math.floor(d.t * 42)); if (n !== d.shown) { d.shown = n; d.tx.textContent = d.full.slice(0, n); if (n % 3 === 0) this.audio.play('blip', { vol: 0.12, rate: 1 + Math.random() * 0.2 }); } }
  narration(lines) { const n = this.narr; n.lines = lines; n.i = 0; n.open = true; n.el.classList.add('on'); this.showNarrLine(); }
  showNarrLine() { const n = this.narr; n.tx.classList.remove('on'); setTimeout(() => { n.tx.textContent = n.lines[n.i]; n.tx.classList.add('on'); }, 250); }
  narrationOpen() { return this.narr.open; }
  advanceNarr() { const n = this.narr; if (!n.open) return; n.i++; if (n.i >= n.lines.length) { n.open = false; n.el.classList.remove('on'); return; } this.showNarrLine(); this.audio.play('ui_ok', { vol: 0.2 }); }
  // ------------------------------------------------------------- feedback
  toast(msg, kind = '') { const t = h(`<div class="toast panel ${kind}">${esc(msg)}</div>`); this.toasts.appendChild(t); while (this.toasts.children.length > 4) this.toasts.firstChild.remove(); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3200); }
  hint(text) { const el = $('#hHint'); el.textContent = text; el.classList.add('on'); clearTimeout(this._hint); this._hint = setTimeout(() => el.classList.remove('on'), 7000); }
  artName(n) { const el = $('#hArt'); el.textContent = '《' + n + '》'; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  floorBanner(a, b) { const el = $('#hBanner'); el.innerHTML = `<div class="t1">${esc(a)}</div><div class="ln"></div><div class="t2">${esc(b)}</div><div class="ln"></div>`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  bossIntro(name, title, floor) { const el = $('#hBanner'); el.innerHTML = `<div class="t1">${esc(floor)} BOSS</div><div class="ln"></div><div class="t2">${esc(name)}</div><div class="t1" style="font-family:AGRound;letter-spacing:4px">― ${esc(title)} ―</div>`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  areaName(n) { const el = $('#hAreaN'); el.textContent = n; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); $('#hArea').textContent = n; }
  saveIcon() { const el = $('#hSave'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  hurtFlash() { const v = document.getElementById('vignette'); v.classList.add('hurt'); clearTimeout(this._hv); this._hv = setTimeout(() => v.classList.remove('hurt'), 120); }
  flash(color, t = 0.4) { const f = document.getElementById('flash'); f.style.transition = 'none'; f.style.background = color; f.style.opacity = 0.8; requestAnimationFrame(() => { f.style.transition = `opacity ${t}s`; f.style.opacity = 0; }); }
  fade(v, cb) { const f = document.getElementById('fade'); f.style.opacity = v; if (cb) setTimeout(cb, 380); }
  cinematic(on) { document.querySelectorAll('.cine').forEach((c) => c.classList.toggle('on', on)); this.hud.style.opacity = on ? 0 : ''; }
  prompt(html) { const el = $('#hPrompt'); if (html === this._prompt) return; this._prompt = html; if (html) { el.innerHTML = html; el.classList.add('on'); } else el.classList.remove('on'); }
  chatLine(text) { const sys = text.startsWith('【システム】'); const d = h(`<div class="${sys ? 'sys' : ''}">${esc(text)}</div>`); this.chat.appendChild(d); while (this.chat.children.length > 6) this.chat.firstChild.remove(); setTimeout(() => { d.style.transition = 'opacity 1s'; d.style.opacity = 0; setTimeout(() => d.remove(), 1000); }, 14000); }
  result(r) {
    const old = document.querySelector('.result'); if (old) old.remove();
    const rows = [`<div class="r"><span>EXP</span><span class="g up">+${fmt(r.exp)}</span></div>`, `<div class="r"><span>クラウン</span><span class="g" style="color:var(--gold)">+${fmt(r.cr)}</span></div>`];
    for (const id in r.items) rows.push(`<div class="r"><span><img src="${itemIcon(id, ITEMS[id])}">${esc(ITEMS[id].name)}</span><span class="g">×${r.items[id]}</span></div>`);
    for (const g of r.gear || []) rows.push(`<div class="r"><span><img src="${gearIcon(g)}"><b class="rar${g.rarity}">${esc(g.name)}</b></span><span class="g rar${g.rarity}">${RARITY[g.rarity].name}</span></div>`);
    const el = h(`<div class="result panel"><h4>${r.boss ? 'BOSS REWARD' : 'BATTLE RESULT'}${r.kills > 1 ? `　${r.kills}体撃破` : ''}</h4>${rows.join('')}</div>`);
    this.hud.appendChild(el); this.audio.play('result', { vol: 0.5 });
    setTimeout(() => { el.style.transition = 'opacity 0.4s, transform 0.4s'; el.style.opacity = 0; el.style.transform = 'translateX(30px)'; setTimeout(() => el.remove(), 400); }, r.boss ? 7000 : 3600);
  }
  levelUp(lv, pts, n) { const el = $('#hLvUp'); el.innerHTML = `<div class="a">LEVEL UP!</div><div class="b">Lv ${lv}　ステータスポイント +${pts}　スキルポイント +${n}</div><div class="b" style="font-size:calc(var(--u)*13);color:var(--sub)">Escメニューの《ステータス》《スキル》で強化しよう</div>`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  questComplete(q, r) { this.toast(`クエスト完了：${q.title}　EXP+${fmt(r.exp || 0)}　${fmt(r.cr || 0)}クラウン`, 'quest'); }
  bossBar(b) { this.boss = b; const el = $('#hBoss'); el.classList.toggle('on', !!b); if (b) { $('#hBossN').innerHTML = `<small>Lv${b.lv}</small>${esc(b.name)}`; this.bossShown = 1; } }
  npcMarker(n) {
    const g = this.game; if (!g || !g.save) return null;
    const qs = g.activeQuests();
    if (n.role === 'guild' && qs.some((q) => q.state === 'ready' && q.def.giver !== 'garrd' && q.def.giver !== 'elna')) return '？';
    if (n.role === 'smith' && qs.some((q) => q.state === 'ready' && q.def.giver === 'garrd')) return '？';
    if (n.role === 'shop' && qs.some((q) => q.state === 'ready' && q.def.giver === 'elna')) return '？';
    if (n.role === 'guild' && this.menus.availableQuests().length) return '！';
    return null;
  }
  // ------------------------------------------------------------- minimap
  setMinimap(m) { this.mm.data = m; }
  drawMinimap(game) {
    const { g, c, data } = this.mm; if (!data) return;
    const p = game.player; const W = c.width, R = 60; // metres visible radius
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W); g.fillStyle = '#1a2238'; g.fillRect(0, 0, W, W);
    const N = data.canvas.width, ox = data.ox || 0, oz = data.oz || 0, scale = N / data.world;
    g.save(); g.translate(W / 2, W / 2); g.rotate(-(game.cam.yaw - Math.PI) + Math.PI); g.rotate(Math.PI);
    const k = W / (R * 2);
    g.scale(k, k); g.translate(-p.x, -p.z);
    g.drawImage(data.canvas, -data.world / 2 + ox, -data.world / 2 + oz, data.world, data.world);
    void scale;
    const dot = (x, z, col, r = 1.6) => { g.fillStyle = col; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
    for (const e of game.enemies) if (!e.dead && e.state !== 'dormant') dot(e.x, e.z, e.isBoss ? '#ff3030' : e.elite ? '#ff9a3a' : '#ff5a6a', e.isBoss ? 3.5 : e.elite ? 2.4 : 1.4);
    for (const n of game.npcs) dot(n.x, n.z, n.isPlayer ? '#8fd8ff' : '#ffe08a', 1.3);
    for (const b of game.beacons) if (!b.lit) { g.fillStyle = '#ffb040'; g.save(); g.translate(b.pos[0], b.pos[1]); g.rotate(Math.PI / 4); g.fillRect(-2.2, -2.2, 4.4, 4.4); g.restore(); }
    for (const ch of game.chests) if (!ch.opened) dot(ch.pos[0], ch.pos[1], '#ffd36b', 1.8);
    if (data.entrance) { const [x, z] = data.entrance; g.strokeStyle = '#9fd8ff'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, z, 4, 0, 7); g.stroke(); }
    if (game.stairs) dot(game.stairs.pos[0], game.stairs.pos[1], '#fff2a0', 3);
    const ob = game.objective(); this._obj = ob;
    if (ob) { let dx = ob.x - p.x, dz = ob.z - p.z; const d = Math.hypot(dx, dz); const lim = R * 0.88; if (d > lim) { dx *= lim / d; dz *= lim / d; } const pulse = 1 + Math.sin(game.time * 5) * 0.15; g.save(); g.translate(p.x + dx, p.z + dz); g.rotate(Math.PI / 4); g.fillStyle = '#ffd84a'; g.strokeStyle = '#1b1424'; g.lineWidth = 1; const r = 3.2 * pulse; g.fillRect(-r, -r, r * 2, r * 2); g.strokeRect(-r, -r, r * 2, r * 2); g.restore(); }
    g.restore();
    // player arrow (always up)
    g.save(); g.translate(W / 2, W / 2); g.rotate(-(p.face - game.cam.yaw) + Math.PI);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#1b1424'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -14); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
  }
  // ------------------------------------------------------------- HUD update
  buildSkills(game) {
    const el = $('#hSkills'); el.innerHTML = '';
    const arts = SKILLS.filter((s) => s.type === 'art').sort((a, b) => a.key - b.key);
    this.skillEls = arts.map((s) => { const d = h(`<div class="slot"><img src="${skillIcon(s.id)}"><div class="cd"></div><div class="k">${s.key}</div><div class="t"></div></div>`); el.appendChild(d); return { s, d, cd: d.querySelector('.cd'), t: d.querySelector('.t') }; });
    const pot = h(`<div class="slot big" style="margin-left:calc(var(--u)*10)"><img src="${itemIcon('potion_s', ITEMS.potion_s)}"><div class="k">Q</div><div class="c" id="hPot">0</div></div>`); el.appendChild(pot);
    this.potEl = pot.querySelector('#hPot');
  }
  updateHud(game) {
    const p = game.player, s = game.save; if (!p) return;
    if (!this.skillEls) this.buildSkills(game);
    $('#hLv').textContent = s.level; $('#hName').textContent = s.name;
    const r = clamp(p.hp / p.stats.maxHp, 0, 1);
    $('#hHp').style.width = r * 100 + '%'; this.hpShown = Math.max(r, this.hpShown - 0.004); if (r > this.hpShown) this.hpShown = r; $('#hHpT').style.width = this.hpShown * 100 + '%';
    $('#hHpTx').textContent = `${Math.ceil(p.hp)} / ${p.stats.maxHp}`; $('#hHpBar').classList.toggle('low', r < 0.3);
    document.getElementById('vignette').classList.toggle('low', r < 0.25 && !p.dead);
    $('#hExp').style.width = (s.exp / expToNext(s.level) * 100) + '%';
    $('#hCr').textContent = `✦ ${fmt(s.cr)} クラウン${s.statPoints || s.skillPoints ? `　<未振りポイントあり>` : ''}`;
    const bf = Object.entries(p.buffs).filter(([, b]) => b.t > 0).map(([, b]) => `<em>${esc(b.name)} ${Math.ceil(b.t)}s</em>`).join('') + (p.counterT > 0 ? '<em style="color:#ffe08a">反撃チャンス</em>' : '');
    if (bf !== this._bf) { this._bf = bf; $('#hBuffs').innerHTML = bf; }
    for (const e of this.skillEls) {
      const learned = s.skills[e.s.id] > 0; e.d.classList.toggle('lock', !learned);
      const cd = p.cd[e.s.id] || 0; e.cd.style.setProperty('--p', (learned ? cd / e.s.cd * 100 : 0) + '%'); e.t.textContent = learned && cd > 0 ? Math.ceil(cd) : '';
    }
    this.potEl.textContent = (s.inv.potion_s || 0) + (s.inv.potion_m || 0) + (s.inv.potion_l || 0);
    $('#hFloor').textContent = `${game.floorDef.name}　${game.area.kind === 'dungeon' ? '塔の迷宮' : game.floorDef.title}`;
    if (this.boss) { const b = this.boss; const br = clamp(b.hp / b.maxHp, 0, 1); $('#hBossF').style.width = br * 100 + '%'; this.bossShown = Math.max(br, this.bossShown - 0.003); $('#hBossT').style.width = this.bossShown * 100 + '%'; $('#hBoss').classList.toggle('rage', b.phase === 2); if (b.dead) this.bossBar(null); }
    if (!this._qtT || game.time - this._qtT > 0.5) { this._qtT = game.time; this.refreshQuest(); }
    this.drawMinimap(game);
  }
  refreshQuest() {
    const g = this.game; if (!g || !g.save) return;
    const qs = g.activeQuests().sort((a, b) => (b.def.main ? 1 : 0) - (a.def.main ? 1 : 0)).slice(0, 3);
    const ob = g.objective ? g.objective() : null; const dist = ob ? Math.round(Math.hypot(ob.x - g.player.x, ob.z - g.player.z)) : 0;
    const html = '<h4>QUEST' + (ob && dist > 8 ? `<span style="float:right;color:#fff">◆ ${esc(ob.label)} ${dist}m</span>` : '') + '</h4>' + (qs.length ? qs.map((q) => { const o = q.def.obj; const prog = o.type === 'kill' || o.type === 'collect' ? ` (${q.n || 0}/${o.n})` : o.type === 'beacon' ? ` (${q.n || 0}/3)` : ''; return `<div class="q ${q.def.main ? 'main' : ''} ${q.state === 'ready' ? 'ready' : ''}"><b>${esc(q.def.title)}${prog}</b><small>${q.state === 'ready' ? '✔ ギルドに報告しよう' : esc(q.def.desc)}</small></div>`; }).join('') : '<div class="q"><small>ギルドで依頼を受けよう</small></div>');
    if (html !== this._qhtml) { this._qhtml = html; $('#hQuest').innerHTML = html; }
  }
  // ------------------------------------------------------------- menus
  modalOpen() { return this.modal.classList.contains('on') || this.dlg.open || this.narr.open || this.screen.classList.contains('on'); }
  toggleMenu() { if (this.modal.classList.contains('on')) this.menus.close(); else if (!this.dlg.open && !this.narr.open) this.menus.open('status'); }
  openSmith() { this.menus.openSmith(); } openShop() { this.menus.openShop(); } openInn() { this.menus.openInn(); } openGate() { this.menus.openGate(); } openGuild(t) { this.menus.openGuild(t); }
  // ------------------------------------------------------------- screens
  deathScreen() {
    return new Promise((res) => {
      this.screen.innerHTML = `<div class="death"><h1>HPが尽きた…</h1><p>意識が遠のいていく。けれど、鐘の音が聞こえる――</p><button class="btn" id="dsGo">鐘のもとで目覚める</button></div>`;
      this.screen.classList.add('on'); this.audio.music(null);
      $('#dsGo').onclick = () => { this.audio.play('ui_ok'); this.screen.classList.remove('on'); this.screen.innerHTML = ''; res(); };
    });
  }
  credits(lines, trueEnd) {
    return new Promise((res) => {
      const g = this.game;
      const ps = ['player', 'mira', 'rio', 'garrd', 'elna'].map((id) => `<img src="${this.portrait(id)}">`).join('');
      this.screen.innerHTML = `<div class="credits"><div class="mask"><div class="roll" id="crRoll">${lines.map(([a, b], i) => `<div>${i === 0 ? `<p class="big">${esc(a)}</p>` : `<h3>${esc(a)}</h3><p>${esc(b)}</p>`}</div>`).join('')}</div></div><div class="portraits">${ps}</div>
        <div class="end" id="crEnd"><h1>${trueEnd ? 'THE END' : '第一章　完'}</h1><p>${trueEnd ? '頂への道は、ここで終わる。――だが剣の研鑽に終わりはない。' : '塔の攻略は続く――第4層から第100層が解放されました。'}</p><button class="btn" id="crGo">冒険を続ける</button></div></div>`;
      this.screen.classList.add('on'); this.hud.classList.add('hide');
      const roll = $('#crRoll'); const H = roll.scrollHeight; let y = 0; const t0 = performance.now();
      const dur = 26000; let skip = false;
      const step = () => { const u = Math.min(1, (performance.now() - t0) / dur); const mh = roll.parentElement.clientHeight; y = -(mh + H) * u; roll.style.transform = `translateY(${y}px)`; if (u < 1 && !skip) requestAnimationFrame(step); else { $('#crEnd').classList.add('on'); roll.style.display = 'none'; } };
      requestAnimationFrame(step);
      this.screen.querySelector('.credits').addEventListener('click', (e) => { if (e.target.id !== 'crGo') skip = true; });
      $('#crGo').onclick = () => { this.audio.play('ui_ok'); this.screen.classList.remove('on'); this.screen.innerHTML = ''; this.hud.classList.remove('hide'); res(); };
      void g;
    });
  }
  frame(dt, game) { this.tickDialog(dt); this.overlay.draw(game, dt); }
}
export { SKILL_BY_ID };
