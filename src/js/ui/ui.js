// DOM user interface: HUD, dialog/narration, toasts, result popup, banners, credits, death screen + menu host.
import { Overlay } from './overlay.js';
import { ITEMS, SLOTS, SLOT_LABEL, maxDurOf, gradeOf } from '../data/items.js';
import { SKILLS, SKILL_BY_ID, MARTIAL, ART_SLOTS, martialOn, WT_LABEL } from '../data/skills.js';
import { styleOfBlow, levelOf, dmgMul, evadeP } from '../game/habit.js';
import { expToNext, MAX_LEVEL, equippedItem } from '../game/stats.js';
import { itemIcon, gearIcon, skillIcon } from '../art/icons.js';
import { renderPortrait } from '../art/portrait.js';
import { portraitType, playerPortraitType } from '../data/cast.js';
import { portalTex } from '../render/textures.js';
import { fmt, clamp } from '../core/util.js';
import { rotQ } from '../world/layout.js';
import { Menus } from './menus.js';

const $ = (sel, el = document) => el.querySelector(sel);
const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// v0.5.2: status icons next to the player's name (buffs: green frame, debuffs: red). 24x24 line glyphs.
const ST_GLYPH = {
  atk: '<path d="M6 18L17 7M14.5 4.5l5 5M5 14.5l4.5 4.5M3.5 20.5L6 18"/>',
  aspd: '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h16M3 16h10a3 3 0 1 1-3 3"/>',
  meal: '<path d="M3.5 11.5h17a8.5 7.5 0 0 1-17 0zM9 8.5q1.5-2 0-4.5M13.5 8.5q1.5-2 0-4.5"/>',
  hp: '<path d="M12 20s-7.5-4.6-7.5-10A4 4 0 0 1 12 7.6 4 4 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  sta: '<path d="M13.5 3L6 13.5h5L10 21l8-11h-5z"/>',
  counter: '<path d="M12 3l2.6 6 6.4.5-4.9 4.1 1.5 6.4L12 16.6 6.4 20l1.5-6.4L3 9.5 9.4 9z" fill="currentColor"/>',
  guard: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>',
  over: '<path d="M8.5 8a3.5 3.5 0 1 1 7 0M5 8.5h14l2 11.5H3z"/><path d="M9 15.5h6" />',
  tired: '<path d="M13.5 3L6 13.5h5L10 21l8-11h-5z"/><path d="M4 4l16 16"/>',
  slow: '<path d="M9 3v9l-4.5 3.5a2.6 2.6 0 0 0 1.6 4.7H18a2.5 2.5 0 0 0 0-5l-4-1.7V3z"/><path d="M8 7.5l2.4 1.8L8 11M15 7.5l-2.4 1.8L15 11"/>',
  milk: '<path d="M12 3c3.5 4.6 6 7.6 6 11a6 6 0 0 1-12 0c0-3.400 2.500-6.400 6-11z" fill="currentColor"/><path d="M4 4l16 16"/>',
  feather: '<path d="M19 4C11 4 6 9 6 16l-2 4M6 16c7 1 12-4 13-12M8 13h6M10 9.500h6"/>',
  flame: '<path d="M12 2.5c1 4 6 6.500 6 12a6 6 0 0 1-12 0c0-2.500 1.200-4 2.500-5.500.3 2 1 3 2 3.500C10.500 9 10.500 6 12 2.500z" fill="currentColor"/>',
  root: '<path d="M8 21c0-5-3-6-3-10s3-5 3-8M16 21c0-5 3-6 3-10s-3-5-3-8M4 16c5-3 11 3 16 0M4 9c5 3 11-3 16 0"/>',
  bleed: '<path d="M12 3c3.5 4.6 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 2.5-6.4 6-11z" fill="currentColor"/><path d="M5 20.500l3-1M19 20.500l-3-1"/>',
  worn: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><path d="M12.5 6.5l-2.5 5 3 2-2 5"/>',
};
const ST_COLOR = { atk: '#ff8a5a', aspd: '#6ad0ff', meal: '#ffd9a0', hp: '#ff7a8a', sta: '#d6ff7a', counter: '#ffe08a', guard: '#8fd0ff', over: '#ffb06a', tired: '#ff8a6a', slow: '#ff9a8a', milk: '#fff6e6', feather: '#ffe7b0', root: '#b9d27a', flame: '#ffa04a', bleed: '#ff6a72', worn: '#ffb06a' };
const stTime = (t) => t > 99 ? Math.ceil(t / 60) + 'm' : String(Math.ceil(t));
// one icon: k = glyph, bad = a debuff, tip = its name (tooltip), lab = the small corner label (time left, %)
const stIcon = (k, bad, tip, lab, col) => `<span class="st${bad ? ' bad' : ''}" data-st="${k}" title="${esc(tip)}" style="color:${col || ST_COLOR[k] || '#fff'}"><svg viewBox="0 0 24 24">${ST_GLYPH[k] || ST_GLYPH.counter}</svg>${lab ? `<i>${esc(lab)}</i>` : ''}</span>`;
// a buff's glyph: from its key (atk / aspd ...) or, for a meal, the strongest of its effects
function buffGlyph(k, b) {
  if (k === 'meal' || k === 'flame') return k;
  const key = k.replace(/_item$/, '');
  return key === 'atk' ? 'atk' : key === 'aspd' ? 'aspd' : /hp/i.test(key) ? 'hp' : /sta/i.test(key) ? 'sta' : b && b.fx ? 'meal' : 'counter';
}

export class UI {
  constructor(audio) {
    this.audio = audio; this.root = document.getElementById('ui');
    this.overlay = new Overlay(document.getElementById('overlay'));
    this.root.innerHTML = `
      <div id="hud" class="hide">
        <div class="pl panel"><div class="row"><span class="lv">Lv<b id="hLv">1</b></span><span class="nm" id="hName"></span><span class="sts" id="hIcons"></span></div>
          <div class="bar" id="hHpBar"><i class="trail" id="hHpT"></i><i class="fill" id="hHp"></i><span id="hHpTx"></span></div>
          <div class="bar sta" id="hStaBar"><i class="fill" id="hSta"></i><span id="hOver">重量超過</span></div>
          <div class="bar exp"><i class="fill" id="hExp"></i></div></div>
        <div class="crwn" id="hCr"></div>
        <div class="mm"><div class="ring"><canvas id="mmc" width="392" height="392"></canvas><div class="n">N</div></div><div class="fl" id="hFloor"></div><div class="ar" id="hArea"></div></div>
        <div class="qt panel" id="hQuest"></div>
        <div class="chat" id="hChat"></div>
        <div class="skills" id="hSkills"></div>
        <div class="keys" id="hKeys"></div>
        <pre class="devinfo" id="hDev"></pre>
        <div class="bossbar" id="hBoss"><div class="bn" id="hBossN"></div><div class="bar"><i class="trail" id="hBossT"></i><i class="fill" id="hBossF"></i></div><div class="habit" id="hHabit"></div></div>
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
  // a unique skill unlocked (v0.6): a gold banner in the middle of the screen
  uniqueBanner(name, over = 'UNIQUE SKILL', under = '― ユニークスキル解放 ―') { const el = $('#hBanner'); el.innerHTML = `<div class="t1">${over}</div><div class="ln"></div><div class="t2 uq">${esc(name)}</div><div class="t1" style="font-family:AGRound;letter-spacing:4px">${under}</div>`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  areaName(n) { const el = $('#hAreaN'); el.textContent = n; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); const ar = $('#hArea'); ar.textContent = n; ar.classList.toggle('long', (n || '').length > 17); }
  saveIcon() { const el = $('#hSave'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  // milk in the eyes (v0.15): white blots over the view that run down and fade
  splash(sec) {
    let m = document.getElementById('milk'); if (!m) { m = document.createElement('div'); m.id = 'milk'; document.body.appendChild(m); } clearTimeout(this._mk); const R = (a, b) => a + Math.random() * (b - a);
    m.innerHTML = [...Array(17)].map((_, i) => { const big = i < 7, s = big ? R(20, 34) : R(5, 14), a = i / 17 * 6.283 + R(-0.3, 0.3), r = big ? R(12, 34) : R(20, 46); return `<i style="left:${50 + Math.cos(a) * r * 1.05}%;top:${46 + Math.sin(a) * r}%;width:${s}vmin;height:${s * R(0.8, 1.1)}vmin;border-radius:${R(38, 62)}% ${R(38, 62)}% ${R(38, 62)}% ${R(38, 62)}% / ${R(38, 62)}% ${R(38, 62)}% ${R(38, 62)}% ${R(38, 62)}%;--d:${R(3, 12)}vmin;animation-duration:${sec}s"></i>`; }).join(''); m.style.display = 'block'; this._mk = setTimeout(() => { m.style.display = 'none'; m.innerHTML = ''; }, sec * 1000);
  }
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
    for (const g of r.gear || []) rows.push(`<div class="r"><span><img src="${gearIcon(g)}"><b class="rar${gradeOf(g)}">${esc(g.name)}</b></span><span class="g">${SLOT_LABEL[g.slot]}</span></div>`);
    const el = h(`<div class="result panel"><h4>${r.boss ? 'BOSS REWARD' : 'BATTLE RESULT'}${r.kills > 1 ? `　${r.kills}体撃破` : ''}</h4>${rows.join('')}</div>`);
    this.hud.appendChild(el); this.audio.play('result', { vol: 0.5 });
    setTimeout(() => { el.style.transition = 'opacity 0.4s, transform 0.4s'; el.style.opacity = 0; el.style.transform = 'translateX(30px)'; setTimeout(() => el.remove(), 400); }, r.boss ? 7000 : 3600);
  }
  levelUp(lv, pts, n) { const el = $('#hLvUp'); el.innerHTML = `<div class="a">LEVEL UP!</div><div class="b">Lv ${lv}　ステータスポイント +${pts}　スキルポイント +${n}</div><div class="b" style="font-size:calc(var(--u)*13);color:var(--sub)">Escメニューの《ステータス》《スキル》で強化しよう</div>`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  questComplete(q, r) { this.toast(`クエスト完了：${q.title}　EXP+${fmt(r.exp || 0)}　${fmt(r.cr || 0)}クラウン${r.renown ? `　名声+${r.renown}` : ''}`, 'quest'); }
  bossBar(b) { this.boss = b; const el = $('#hBoss'); el.classList.toggle('on', !!b); if (b) { $('#hBossN').innerHTML = `<small>Lv${b.lv}</small>${esc(b.name)}`; this.bossShown = 1; } }
  // the hidden 慣れ of the boss under its life: only in developer mode, with its switch on (v0.13)
  habitGauge(b, p) {
    const el = $('#hHabit'), on = this.game.devFlag('habitShow'); let html = '';
    if (on) {
      const one = (label, st) => { const f = levelOf(b, st), v = Math.round(f * 100), e = Math.round(evadeP(f) * 100); return `<span class="${v >= 70 ? 'hi' : v >= 30 ? 'mid' : ''}">${label}<i><b style="width:${v}%"></b></i>${v}%<small>×${dmgMul(f).toFixed(2)}${b.canSlip && e ? `　回避${e}%` : ''}</small></span>`; };
      html = `<em>慣れ</em>${one(WT_LABEL[p.stats.wtype] || '武器', styleOfBlow(p.stats))}${one(WT_LABEL[MARTIAL], styleOfBlow(p.stats, MARTIAL))}`;
    }
    if (html !== this._hab) { this._hab = html; el.innerHTML = html; el.classList.toggle('on', on); }
  }
  npcMarker(n) {
    const g = this.game; if (!g || !g.save) return null;
    const qs = g.activeQuests();
    if (n.role === 'guild' && qs.some((q) => q.state === 'ready' && q.def.giver !== 'garrd' && q.def.giver !== 'elna' && q.def.giver !== 'royal' && q.def.giver !== 'haku')) return '？';
    if (n.role === 'master') { const q = g.save.quests.s3_4; return !q ? '！' : q.state === 'ready' ? '？' : null; }
    if (n.role === 'royal') { if (qs.some((q) => q.state === 'ready' && q.def.giver === 'royal')) return '？'; if (g.royalBountyIds().some((id) => !g.save.quests[id])) return '！'; }
    if (n.role === 'smith' && qs.some((q) => q.state === 'ready' && q.def.giver === 'garrd')) return '？';
    if (n.role === 'shop' && qs.some((q) => q.state === 'ready' && q.def.giver === 'elna')) return '？';
    if (n.role === 'guild' && this.menus.availableQuests().length) return '！';
    return null;
  }
  // ------------------------------------------------------------- minimap
  setMinimap(m) { this.mm.data = m; }
  // rotating minimap: camera forward is always "up"; the N marker orbits the ring
  drawMinimap(game) {
    const { g, c, data } = this.mm; if (!data) return;
    const p = game.player, A = game.area; const W = c.width, R = data.world > 400 ? 72 : 34; // metres visible radius
    const yaw = game.cam.yaw;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W); g.fillStyle = '#1a2238'; g.fillRect(0, 0, W, W);
    const ox = data.ox || 0, oz = data.oz || 0;
    const k = W / (R * 2);
    g.save(); g.translate(W / 2, W / 2); g.rotate(yaw); g.scale(k, k); g.translate(-p.x, -p.z);
    g.imageSmoothingEnabled = true;
    g.drawImage(data.canvas, -data.world / 2 + ox, -data.world / 2 + oz, data.world, data.world);
    if (data.fog) g.drawImage(data.fog.canvas, -data.world / 2 + ox, -data.world / 2 + oz, data.world, data.world);
    const icon = (x, z, fn) => { g.save(); g.translate(x, z); g.rotate(-yaw); g.scale(1 / k, 1 / k); fn(); g.restore(); };
    const dot = (x, z, col, r = 1.6) => { g.fillStyle = col; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
    const seen = (x, z) => !data.fog || data.fog.explored(x, z);
    const lab = A.lab, inT = game.inTower && lab, tk = game.towerK, same = (y) => !inT || Math.abs(y - p.y) < 3.5; // inside the tower: only this level
    for (const e of game.enemies) if (!e.dead && e.state !== 'dormant' && e.state !== 'lurk' && same(e.y) && Math.hypot(e.x - p.x, e.z - p.z) < R * 1.2) dot(e.x, e.z, e.isBoss ? '#ff3030' : e.elite || e.duelist ? '#ff9a3a' : '#ff5a6a', (e.isBoss ? 3.5 : e.elite ? 2.4 : 1.4) * R / 60);
    const kin = game.kingdomOpen(); // (v0.16: nothing of the kingdom shows before it is reached)
    if (!inT) for (const n of game.npcs) if (n.role !== 'spectator' && (kin || A.countryEdge(n.x, n.z) > 0)) dot(n.x, n.z, n.isPlayer ? '#8fd8ff' : '#ffe08a', 1.3 * R / 60);
    if (!inT && kin) for (const l of A.mapLabels || []) if (l.k && Math.hypot(l.x - p.x, l.z - p.z) < R * 1.1) icon(l.x, l.z, () => this.shopGlyph(g, l.k, 1.15)); // the shops, wherever they are in this kingdom (v0.17)
    for (const m of game.party || []) if (same(m.y)) dot(m.x, m.z, '#8fffc0', 1.6 * R / 60);
    for (const b of game.beacons) if (!b.lit) icon(b.pos[0], b.pos[1], () => { g.fillStyle = '#ffb040'; g.rotate(Math.PI / 4); g.fillRect(-7, -7, 14, 14); });
    for (const ch of game.chests) if (!ch.opened && same(ch.y) && seen(ch.pos[0], ch.pos[1])) dot(ch.pos[0], ch.pos[1], '#ffd36b', 1.8 * R / 60);
    if (!inT && game.towerFound()) icon(A.tower[0], A.tower[1], () => this.towerGlyph(g, 1));
    if (!inT && A.exitAt) icon(A.exitAt[0], A.exitAt[1], () => { g.fillStyle = '#e8ecf4'; g.strokeStyle = '#1b1424'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); g.stroke(); });
    if (inT) {
      const u = lab.upAt(tk), dn = lab.downAt(tk);
      if (u) icon(u[0], u[1], () => this.stairGlyph(g, true));
      if (dn) icon(dn[0], dn[1], () => this.stairGlyph(g, false));
    }
    if (game.stairs && same(game.stairs.y)) dot(game.stairs.pos[0], game.stairs.pos[1], '#fff2a0', 3 * R / 60);
    const ob = game.objective(); this._obj = ob;
    if (ob) {
      let dx = ob.x - p.x, dz = ob.z - p.z; const d = Math.hypot(dx, dz);
      if (ob.area) { g.setLineDash([3 * R / 60, 2.5 * R / 60]); g.strokeStyle = 'rgba(255,216,74,0.9)'; g.lineWidth = 1.6 * R / 60; g.beginPath(); g.arc(ob.x, ob.z, ob.area, 0, 7); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(255,216,74,0.10)'; g.fill(); }
      const lim = R * 0.86; if (!(ob.area && d < ob.area)) { if (d > lim) { dx *= lim / d; dz *= lim / d; } icon(p.x + dx, p.z + dz, () => { const pulse = 1 + Math.sin(game.time * 5) * 0.15; g.rotate(Math.PI / 4); g.fillStyle = '#ffd84a'; g.strokeStyle = '#1b1424'; g.lineWidth = 3; const r = 9 * pulse; g.fillRect(-r, -r, r * 2, r * 2); g.strokeRect(-r, -r, r * 2, r * 2); }); }
    }
    g.restore();
    // player arrow (camera-relative)
    g.save(); g.translate(W / 2, W / 2); g.rotate(Math.PI - p.face + yaw);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#1b1424'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -14); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
    const n = this.mmN || (this.mmN = document.querySelector('.mm .n'));
    if (n) { const a = yaw - (A.lay ? A.lay.turn * Math.PI / 2 : 0); n.style.left = (50 + Math.sin(a) * 42) + '%'; n.style.top = (50 - Math.cos(a) * 42) + '%'; } // (the map's north: a kingdom looks out on any of the four sides, v0.17)
  }
  shopGlyph(g, t, s = 1) { g.scale(s, s); g.fillStyle = '#8a4a2c'; g.strokeStyle = '#1b1424'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.stroke(); g.fill(); g.strokeStyle = '#ffe08a'; g.lineWidth = 1.6; g.stroke(); g.fillStyle = '#fff6dc'; g.font = '800 12px AGRound, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0.8); g.textBaseline = 'alphabetic'; }
  towerGlyph(g, s) { g.scale(s, s); g.fillStyle = '#9fd8ff'; g.strokeStyle = '#1b1424'; g.lineWidth = 3; g.beginPath(); g.moveTo(-6, 10); g.lineTo(-4, -8); g.lineTo(0, -15); g.lineTo(4, -8); g.lineTo(6, 10); g.closePath(); g.stroke(); g.fill(); }
  stairGlyph(g, up) { g.fillStyle = up ? '#9fd8ff' : '#c8b0ff'; g.strokeStyle = '#1b1424'; g.lineWidth = 3; g.beginPath(); if (up) { g.moveTo(0, -11); g.lineTo(10, 7); g.lineTo(-10, 7); } else { g.moveTo(0, 11); g.lineTo(10, -7); g.lineTo(-10, -7); } g.closePath(); g.stroke(); g.fill(); }
  // full map (Map popup): north-up, whole floor / tower level, with fog of war
  // the full map; view = { z: zoom (1 = whole map), cx, cz: the point at the centre, in metres east and south of the middle of the map } (mouse-wheel zoom, v0.5.1).
  // The world is kept in the kingdom's own directions; on the map it is turned so that north is up (area.lay.turn quarter turns, v0.17).
  // Ground, fog and areas scale with the zoom; marks and names keep their size and sit at the same pixel offsets.
  mapClamp(view, data) {
    const W = data.world, h = W / 2 - W / (2 * view.z);
    view.cx = clamp(view.cx ?? 0, -h, h); view.cz = clamp(view.cz ?? 0, -h, h); return view;
  }
  drawBigMap(cv, game, view = { z: 1 }) {
    if (!cv) return;
    const A = game.area, data = game.mapData(), g = cv.getContext('2d'), N = cv.width, p = game.player, fog = data.fog, lab = A.lab, inT = game.inTower && lab, k = game.towerK;
    const W = data.world, ox = data.ox || 0, oz = data.oz || 0, s0 = N / W, Z = view.z || 1, s = s0 * Z;
    this.mapClamp(view, data); const cx = view.cx, cz = view.cz;
    const turn = A.lay ? A.lay.turn : 0, at = (x, z) => { const [u, v] = rotQ(turn, x - ox, z - oz); return [N / 2 + (u - cx) * s, N / 2 + (v - cz) * s]; }; // a point of the world on the canvas
    const seen = (x, z) => !fog || fog.explored(x, z);
    g.fillStyle = '#141a2e'; g.fillRect(0, 0, N, N); g.imageSmoothingEnabled = true;
    g.save(); g.translate(N / 2 - cx * s, N / 2 - cz * s); g.rotate(turn * Math.PI / 2); g.scale(Z, Z); g.translate(-N / 2, -N / 2);
    g.drawImage(data.canvas, 0, 0, N, N);
    if (fog) g.drawImage(fog.canvas, 0, 0, N, N);
    g.restore();
    if (!inT) { g.strokeStyle = 'rgba(232,196,106,0.35)'; g.lineWidth = 3; g.setLineDash([6, 8]); g.beginPath(); g.arc(N / 2 - cx * s, N / 2 - cz * s, (A.islandR - 2) * s, 0, 7); g.stroke(); g.setLineDash([]); }
    // grid every tenth of the map (in world space, so it moves with the zoom)
    g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 1; for (let i = 1; i < 10; i++) { const q = i * W / 10 - W / 2, X = N / 2 + (q - cx) * s, Y = N / 2 + (q - cz) * s; g.beginPath(); g.moveTo(X, 0); g.lineTo(X, N); g.moveTo(0, Y); g.lineTo(N, Y); g.stroke(); }
    // dy: a pixel offset (at the unzoomed scale) so names keep their place beside their marks at any zoom; dz: metres further down the map
    const label = (x, z, t, col = '#fff6dc', size = 22, dy = 0, dz = 0) => { const q = at(x, z), X = q[0], Y = q[1] + dy * s0 + dz * s; g.font = `800 ${size}px AGRound, sans-serif`; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(20,14,26,0.9)'; g.strokeText(t, X, Y); g.fillStyle = col; g.fillText(t, X, Y); };
    const glyph = (x, z, fn, sc = 1.4) => { g.save(); g.translate(...at(x, z)); g.scale(sc, sc); fn(); g.restore(); };
    if (!inT) {
      const kin = game.kingdomOpen(); // v0.16: the kingdom's names stay off the map until it is reached, a village's until its ground is explored
      const taken = [], room = (x, z, t, size, dy = 0, dz = 0) => { // is there room for this name among those already written?
        const [X, Y0] = at(x, z), Y = Y0 + dy * s0 + dz * s, w = [...t].reduce((q, c) => q + (c.charCodeAt(0) > 255 ? 1 : 0.6), 0) * size / 2 + 3, b = [X - w, X + w, Y - size * 0.95, Y + size * 0.3];
        if (taken.some((q) => b[0] < q[1] && b[1] > q[0] && b[2] < q[3] && b[3] > q[2])) return false; taken.push(b); return true;
      };
      const whole = kin && A.lay && A.lay.R * s <= 260 ? (A.mapLabels || []).find((l) => l.c) : null; if (whole) room(whole.x, whole.z, whole.t, whole.size, 4); // from afar the kingdom's own name comes first, close by last
      if (kin) for (const l of A.mapLabels || []) if (l.k) { glyph(l.x, l.z, () => this.shopGlyph(g, l.k), Z < 1.5 ? 0.85 : 1.1); const [X, Y] = at(l.x, l.z), r = Z < 1.5 ? 9 : 12; taken.push([X - r, X + r, Y - r, Y + r]); }
      if (whole) label(whole.x, whole.z, whole.t, whole.col, whole.size, 4);
      for (const l of [...(A.mapLabels || [])].sort((a, b) => (a.c ? 1 : 0) - (b.c ? 1 : 0))) { if (l === whole) continue; if (l.v ? !seen(l.v[0], l.v[1]) : !kin) continue; let dy = l.k ? 30 / s0 : l.dz ? 0 : 4, put = l.v || room(l.x, l.z, l.t, l.size, dy, l.dz); if (!put && l.k) { dy = -18 / s0; put = room(l.x, l.z, l.t, l.size, dy); } /* (a shop's name: below its sign, or else above it) */ if (put) label(l.x, l.z, l.t, l.col, l.size, dy, l.dz); }
      for (const lm of A.landmarks || []) if (seen(lm.pos[0], lm.pos[1]) && (!lm.city || room(lm.pos[0], lm.pos[1], lm.name, 19))) label(lm.pos[0], lm.pos[1], lm.name, '#e8f0ff', 19);
      for (const z of game.zones || []) if (z.tier === 4 && (z.elite || z.areaBoss) && seen(z.c[0], z.c[1])) { g.strokeStyle = 'rgba(255,154,58,0.85)'; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.arc(...at(z.c[0], z.c[1]), z.r * s, 0, 7); g.stroke(); g.setLineDash([]); }
      for (const z of game.zones || []) if (z.ground && seen(z.c[0], z.c[1])) { g.strokeStyle = 'rgba(255,90,90,0.9)'; g.lineWidth = 3; g.setLineDash([10, 6]); g.beginPath(); g.arc(...at(z.c[0], z.c[1]), (z.r + 6) * s, 0, 7); g.stroke(); g.setLineDash([]); label(z.c[0], z.c[1], z.ground.label, '#ffb3a6', 20, 4); } // v0.5.3: an area boss's own ground
      if (game.towerFound()) { glyph(A.tower[0], A.tower[1], () => this.towerGlyph(g, 1.3)); label(A.tower[0], A.tower[1], '迷宮楼', '#9fd8ff', 22, 26); }
      // (its name goes above the mark where the ground of an area boss lies right below it)
      if (A.exitAt) { const [ex, ez] = A.exitAt, [X, Y] = at(ex, ez), below = (game.zones || []).some((z) => { if (!z.ground) return false; const q = at(z.c[0], z.c[1]); return Math.abs(q[0] - X) < 210 && Math.abs(q[1] - Y - 20 * s0) < 26; }); label(ex, ez, '迷宮楼の出口（下の層へ）', '#e8ecf4', 18, below ? 4 - 26 / s0 : 24); }
      for (const b of game.beacons) glyph(b.pos[0], b.pos[1], () => { g.fillStyle = b.lit ? '#ffb040' : '#4a4252'; g.rotate(Math.PI / 4); g.fillRect(-6, -6, 12, 12); g.strokeStyle = b.lit ? '#fff2c8' : '#ffb040'; g.lineWidth = 2; g.strokeRect(-6, -6, 12, 12); });
    } else {
      const u = lab.upAt(k), dn = lab.downAt(k);
      if (u && seen(u[0], u[1])) { glyph(u[0], u[1], () => this.stairGlyph(g, true)); label(u[0], u[1], '上り階段', '#9fd8ff', 20, -3); }
      if (dn) glyph(dn[0], dn[1], () => this.stairGlyph(g, false));
      if (k === 0) label(lab.gatePos[0], lab.gatePos[1], '大扉', '#9fd8ff', 20);
      if (k === lab.top) { if (seen(lab.arena.x, lab.arena.z)) label(lab.arena.x, lab.arena.z, '守護者の間', '#ff9a8a', 22); if (seen(lab.sanct.x, lab.sanct.z)) label(lab.sanct.x, lab.sanct.z, '安息の間', '#2a8a5a', 20); }
      label(lab.x, lab.z, `迷宮楼 ${k + 1}階 / 全${lab.levels}階`, '#e8c46a', 22, 0, -50); // (above the walls: scales with the zoom)
    }
    for (const ch of game.chests) if (!ch.opened && (!inT || Math.abs(ch.y - p.y) < 3.5) && seen(ch.pos[0], ch.pos[1])) { const [X, Y] = at(ch.pos[0], ch.pos[1]); g.fillStyle = '#ffd36b'; g.strokeStyle = '#1b1424'; g.lineWidth = 3; g.fillRect(X - 6, Y - 5, 12, 10); g.strokeRect(X - 6, Y - 5, 12, 10); }
    const ob = game.objective();
    if (ob) {
      if (ob.area) { g.setLineDash([10, 7]); g.strokeStyle = '#ffd84a'; g.lineWidth = 3; g.beginPath(); g.arc(...at(ob.x, ob.z), ob.area * s, 0, 7); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(255,216,74,0.12)'; g.fill(); }
      else glyph(ob.x, ob.z, () => { g.rotate(Math.PI / 4); g.fillStyle = '#ffd84a'; g.strokeStyle = '#1b1424'; g.lineWidth = 3; g.fillRect(-7, -7, 14, 14); g.strokeRect(-7, -7, 14, 14); });
      label(ob.x, ob.z, ob.label, '#ffd84a', 20, -(ob.area ? 4 : 10), -(ob.area || 0));
    }
    glyph(p.x, p.z, () => { g.rotate(Math.PI - p.face + turn * Math.PI / 2); g.fillStyle = '#ffffff'; g.strokeStyle = '#1b1424'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.stroke(); g.fill(); }, 1.5);
    g.font = '900 30px AGTitle, serif'; g.textAlign = 'center'; g.fillStyle = '#e8c46a'; g.strokeStyle = '#1b1424'; g.lineWidth = 6; g.strokeText('N', N / 2, 40); g.fillText('N', N / 2, 40);
  }
  devInfo(t) { const el = this.devEl || (this.devEl = document.getElementById('hDev')); if (!el) return; if (t === this._dev) return; this._dev = t; el.textContent = t || ''; el.style.display = t ? 'block' : 'none'; }
  // ------------------------------------------------------------- HUD update
  buildSkills(game) {
    const el = $('#hSkills'); el.innerHTML = '';
    const set = game.save.skillSet || [null, null, null, null];
    // (体術's own two slots stand a little apart, v0.16)
    this.skillEls = set.map((id, i) => { const sk = id && SKILL_BY_ID[id]; const d = h(`<div class="slot ${sk ? '' : 'empty'} ${i >= ART_SLOTS ? 'mart' : ''} ${i === ART_SLOTS ? 'm1' : ''}">${sk ? `<img src="${skillIcon(id)}">` : ''}<div class="cd"></div><div class="k">${i + 1}</div><div class="t"></div></div>`); if (sk) d.title = sk.name; el.appendChild(d); return { s: sk, d, cd: d.querySelector('.cd'), t: d.querySelector('.t') }; });
    const I = game.input;
    this.skillEls.forEach((e, i) => { e.d.querySelector('.k').textContent = I.label('skill' + (i + 1)); });
    // the item belt: the item in hand (use key), switched with next / prev
    const pot = h(`<div class="slot big belt" style="margin-left:calc(var(--u)*10)"><img alt=""><div class="k"></div><div class="c">0</div><div class="sw"><i></i><i></i></div><div class="bn"></div><div class="dots"></div></div>`); el.appendChild(pot);
    this.beltEl = { d: pot, img: pot.querySelector('img'), k: pot.querySelector('.k'), c: pot.querySelector('.c'), sw: pot.querySelectorAll('.sw i'), bn: pot.querySelector('.bn'), dots: pot.querySelector('.dots') };
    this._beltKey = null;
  }
  // name of the item just switched to, shown above the belt slot for a moment
  beltSwitched(id, dir) {
    const b = this.beltEl; if (!b || !id) return; b.bn.textContent = ITEMS[id].name; b.bn.classList.remove('on'); void b.bn.offsetWidth; b.bn.classList.add('on');
    b.d.classList.remove('l', 'r'); void b.d.offsetWidth; b.d.classList.add(dir > 0 ? 'r' : 'l');
  }
  updateBelt(game) {
    const b = this.beltEl, p = game.player, s = game.save, I = game.input; if (!b) return;
    const id = p.beltItem(), belt = s.belt || [], n = id ? s.inv[id] || 0 : 0;
    const key = `${id}|${belt.join(',')}|${s.beltI}|${I.label('itemUse')}|${I.label('itemPrev')}|${I.label('itemNext')}`;
    if (key !== this._beltKey) {
      this._beltKey = key;
      if (id) { b.img.src = itemIcon(id, ITEMS[id]); b.img.style.visibility = 'visible'; b.d.title = ITEMS[id].name; } else { b.img.removeAttribute('src'); b.img.style.visibility = 'hidden'; b.d.title = 'アイテムベルト（メニュー → Items でセット）'; }
      b.k.textContent = I.label('itemUse'); b.sw[0].textContent = I.label('itemPrev'); b.sw[1].textContent = I.label('itemNext');
      b.dots.innerHTML = belt.length > 1 ? belt.map((x, i) => `<i class="${i === s.beltI ? 'on' : ''}"></i>`).join('') : '';
      b.d.classList.toggle('empty', !id);
    }
    if (b._n !== n || b._id !== id) { b._n = n; b._id = id; b.c.textContent = id ? n : ''; b.d.classList.toggle('none', !!id && n <= 0); }
  }
  // the key hints under the skills follow the key config
  updateKeys(I) {
    const L = (a) => I.label(a); const mv = [L('up'), L('left'), L('down'), L('right')];
    const mart = this.game && martialOn(this.game.save) ? ` 体術<b>${L('skill5')} ${L('skill6')}</b>` : '';
    const sk = [1, 2, 3, 4].map((i) => L('skill' + i)), mvs = mv.join('') === 'WASD' ? 'WASD' : mv.join(' '), sks = sk.join('') === '1234' ? '1〜4' : sk.join(' ');
    const html = `<div>移動<b>${mvs}</b> 攻撃<b>左クリック</b> 突き<b>長押し</b> ガード<b>右長押し</b> スキル<b>${sks}</b>${mart}</div><div>ジャンプ<b>${L('jump')}</b> 回避<b>${L('dodge')}</b> ダッシュ<b>${L('dash')}長押し</b> 調べる<b>${L('interact')}</b></div><div>アイテム<b>${L('itemUse')}</b> 切替<b>${L('itemNext')}/${L('itemPrev')}</b> マップ<b>${L('map')}</b> メニュー<b>Esc</b></div>`;
    if (html !== this._keysHtml) { this._keysHtml = html; $('#hKeys').innerHTML = html; if (this.skillEls) this.skillEls.forEach((e, i) => { e.d.querySelector('.k').textContent = L('skill' + (i + 1)); }); }
  }
  updateHud(game) {
    const p = game.player, s = game.save; if (!p) return;
    if (!this.skillEls) this.buildSkills(game);
    // (v0.17.1: only what has changed is written: any writing, even of the same words, has the browser lay the page out anew)
    const H = this.hudWas || (this.hudWas = new Map()), text = (q, t) => { t = String(t); if (H.get(q) !== t) { H.set(q, t); $(q).textContent = t; } }, wide = (q, k) => { const w = (k * 100).toFixed(1) + '%', n = q + ' w'; if (H.get(n) !== w) { H.set(n, w); $(q).style.width = w; } };
    text('#hLv', s.level); text('#hName', s.name);
    const r = clamp(p.hp / p.stats.maxHp, 0, 1);
    wide('#hHp', r); this.hpShown = Math.max(r, this.hpShown - 0.004); if (r > this.hpShown) this.hpShown = r; wide('#hHpT', this.hpShown);
    text('#hHpTx', `${Math.ceil(p.hp)} / ${p.stats.maxHp}`); $('#hHpBar').classList.toggle('low', r < 0.3);
    document.getElementById('vignette').classList.toggle('low', r < 0.25 && !p.dead);
    const sr = clamp(p.sta / p.stats.maxSta, 0, 1); const sb = $('#hStaBar'); wide('#hSta', sr);
    sb.classList.toggle('over', p.stats.over > 0); sb.classList.toggle('ex', p.exhausted); sb.classList.toggle('deny', p.staFlash > 0); sb.classList.toggle('run', p.sprinting);
    wide('#hExp', s.level >= MAX_LEVEL ? 1 : Math.min(1, s.exp / expToNext(s.level)));
    { const pts = !!(s.statPoints || s.skillPoints); if (s.cr !== this._cr || pts !== this._pts) { this._cr = s.cr; this._pts = pts; text('#hCr', `✦ ${fmt(s.cr)} クラウン${pts ? `　<未振りポイントあり>` : ''}`); } }
    // v0.5.2: buffs and debuffs as icons next to the name (time left in the corner; the name as a tooltip)
    let bf = Object.entries(p.buffs).filter(([, b]) => b.t > 0).map(([k, b]) => { const gk = buffGlyph(k, b); return stIcon(gk, false, `${b.name}（残り${b.t > 99 ? Math.ceil(b.t / 60) + '分' : Math.ceil(b.t) + '秒'}）`, stTime(b.t), k === 'meal' ? ST_COLOR.meal : undefined); }).join('');
    if (p.counterT > 0) bf += stIcon('counter', false, '反撃チャンス（攻撃が必ずクリティカル）', '');
    else if (p.openFoes.size) bf += stIcon('counter', false, `反撃チャンス（パリィした${[...p.openFoes.keys()].map((e) => e.name).filter(Boolean).slice(0, 2).join('・') || '敵'}への攻撃が必ずクリティカル）`, '');
    if (p.fortressT > 0) bf += stIcon('guard', false, '不動の構え', '');
    if (p.stats.over > 0) bf += stIcon('over', true, `重量超過（${Math.round(p.stats.over * 100)}%）：移動・回避が重く、スタミナが回復しない`, Math.round(p.stats.over * 100) + '%');
    if (p.exhausted) bf += stIcon('tired', true, 'スタミナ切れ：移動・攻撃が大幅に遅く、回避・ダッシュ・ソードスキル不可', '');
    if (p.slowT > 0) bf += stIcon('slow', true, `${p.slowWhy || '足に噛みつかれた'}：移動が遅い（${Math.round((1 - p.slowK) * 100)}%低下）`, stTime(p.slowT));
    if (p.milkT > 0) bf += stIcon('milk', true, '乳しぶき：視界が悪い', stTime(p.milkT));
    if (p.rootT > 0) bf += stIcon('root', true, '根に縛られた：その場から動けない（移動・回避のキーを何度も押すと早くほどける）', stTime(p.rootT));
    if (p.bleedT > 0) bf += stIcon('bleed', true, '出血：HPが少しずつ減る（回復薬で止まる）', stTime(p.bleedT));
    if (p.featherT > 0) bf += stIcon('feather', true, '羽毛：狙いが定まらず、攻撃が敵の方を向かない', stTime(p.featherT));
    for (const k of SLOTS) { const it = equippedItem(s, k); if (!it || it.dur == null) continue; const r = it.dur / maxDurOf(it); if (r <= 0.25) bf += stIcon('worn', true, `${SLOT_LABEL[k]}の耐久低下（${Math.max(1, Math.round(r * 100))}%）`, Math.max(1, Math.round(r * 100)) + '%', r <= 0.1 ? '#ff6a5a' : '#ffb06a'); }
    if (bf !== this._bf) { this._bf = bf; $('#hIcons').innerHTML = bf; }
    for (const e of this.skillEls) {
      if (!e.s) continue;
      const ok = p.artOk(e.s); e.d.classList.toggle('lock', !ok);
      const cd = p.cd[e.s.id] || 0; const cdMax = p.cdOf(e.s); const cp = (ok ? Math.min(1, cd / cdMax) * 100 : 0).toFixed(1) + '%', ct = ok && cd > 0 ? String(Math.ceil(cd)) : ''; if (cp !== e.wasP) { e.wasP = cp; e.cd.style.setProperty('--p', cp); } if (ct !== e.wasT) { e.wasT = ct; e.t.textContent = ct; }
    }
    this.updateBelt(game); this.updateKeys(game.input);
    text('#hFloor', `${game.floorDef.name}　${game.inTower ? `迷宮楼 ${game.towerK + 1}F` : game.floorDef.title}`);
    if (this.boss) { const b = this.boss; const br = clamp(b.hp / b.maxHp, 0, 1); wide('#hBossF', br); this.bossShown = Math.max(br, this.bossShown - 0.003); wide('#hBossT', this.bossShown); $('#hBoss').classList.toggle('rage', b.phase === 2); this.habitGauge(b, p); if (b.dead) this.bossBar(null); }
    if (!this._qtT || game.time - this._qtT > 0.5) { this._qtT = game.time; this.refreshQuest(); }
    this.drawMinimap(game);
  }
  refreshQuest() {
    const g = this.game; if (!g || !g.save) return;
    const qs = g.activeQuests().sort((a, b) => (b.def.main ? 1 : 0) - (a.def.main ? 1 : 0)).slice(0, 3);
    const ob = g.objective ? g.objective() : null; const dist = ob ? Math.round(Math.hypot(ob.x - g.player.x, ob.z - g.player.z)) : 0;
    const html = '<h4>QUEST' + (ob && dist > 8 ? `<span style="float:right;color:#fff">◆ ${esc(ob.label)} ${dist}m</span>` : '') + '</h4>' + (qs.length ? qs.map((q) => { const o = q.def.obj; const prog = o.type === 'kill' || o.type === 'collect' ? ` (${q.n || 0}/${o.n})` : o.type === 'beacon' ? ` (${q.n || 0}/3)` : ''; return `<div class="q ${q.def.main ? 'main' : ''} ${q.state === 'ready' ? 'ready' : ''}"><b>${esc(q.def.title)}${prog}</b><small>${q.state === 'ready' ? `✔ ${{ royal: '王城の書記官', garrd: '鍛冶屋のガルド', elna: 'よろず屋のエルナ' }[q.def.giver] || 'ギルド'}に報告しよう` : esc(q.def.desc)}</small></div>`; }).join('') : '<div class="q"><small>ギルドで依頼を受けよう</small></div>');
    if (html !== this._qhtml) { this._qhtml = html; $('#hQuest').innerHTML = html; }
  }
  // ------------------------------------------------------------- menus
  modalOpen() { return this.modal.classList.contains('on') || this.dlg.open || this.narr.open || this.screen.classList.contains('on'); }
  toggleMenu() { if (this.modal.classList.contains('on')) this.menus.back(); else if (!this.dlg.open && !this.narr.open && !this.screen.classList.contains('on')) this.menus.openRing(); }
  openDuel() { this.menus.openDuel(); }
  choice(title, text, opts) { return this.menus.choice(title, text, opts); }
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
