// Title screen (live 3D backdrop of floor 1), character creation with live portrait preview, and boot loading.
import * as THREE from 'three';
import { buildField } from '../world/field.js';
import { getFloor } from '../data/floors.js';
import { THEMES } from '../data/themes.js';
import { HAIR_COLORS, COAT_COLORS, EYE_COLORS, playerType } from '../data/cast.js';
import { WEAPON_TYPES } from '../data/items.js';
import { renderPortrait } from '../art/portrait.js';
import { esc } from './ui.js';
import { morph } from './morph.js';

export function drawLogo(canvas) {
  const g = canvas.getContext('2d'); const W = canvas.width, H = canvas.height; g.clearRect(0, 0, W, H);
  g.save(); g.translate(W / 2, H * 0.45);
  // emblem: ring + crossed blade
  g.lineWidth = 14; g.strokeStyle = '#1b1424'; g.beginPath(); g.arc(0, 0, H * 0.36, 0, 7); g.stroke();
  const rg = g.createLinearGradient(0, -H * 0.4, 0, H * 0.4); rg.addColorStop(0, '#fff2c0'); rg.addColorStop(1, '#c8963a');
  g.lineWidth = 7; g.strokeStyle = rg; g.beginPath(); g.arc(0, 0, H * 0.36, 0, 7); g.stroke();
  g.save(); g.rotate(-0.0); const L = H * 0.46;
  g.beginPath(); g.moveTo(-9, L * 0.25); g.lineTo(-9, -L * 0.85); g.lineTo(0, -L); g.lineTo(9, -L * 0.85); g.lineTo(9, L * 0.25); g.closePath();
  const bg = g.createLinearGradient(-10, 0, 10, 0); bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#a9c4e6'); g.fillStyle = bg; g.lineWidth = 6; g.strokeStyle = '#1b1424'; g.stroke(); g.fill();
  g.beginPath(); g.roundRect(-46, L * 0.22, 92, 14, 6); g.fillStyle = '#e8c46a'; g.stroke(); g.fill();
  g.beginPath(); g.roundRect(-7, L * 0.34, 14, 40, 4); g.fillStyle = '#5a3a2a'; g.stroke(); g.fill();
  g.beginPath(); g.arc(0, L * 0.34 + 46, 9, 0, 7); g.fillStyle = '#e8c46a'; g.stroke(); g.fill();
  g.restore();
  // wordmark
  g.font = `900 ${Math.round(H * 0.3)}px AGTitle, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = 18; g.strokeStyle = '#1b1424'; g.strokeText('Ars Gladii', 0, H * 0.05);
  const tg = g.createLinearGradient(0, -H * 0.1, 0, H * 0.2); tg.addColorStop(0, '#fffbe8'); tg.addColorStop(0.55, '#f3d27a'); tg.addColorStop(1, '#b9822a');
  g.fillStyle = tg; g.fillText('Ars Gladii', 0, H * 0.05);
  g.restore();
}

export class TitleScene {
  constructor(R) { this.R = R; this.t = 0; }
  build(quality = 'mid') {
    const f = getFloor(1); this.quality = quality; this.area = buildField(f, quality); this.R.scene.add(this.area.group); if (this.area.lab) this.area.lab.update(1e9, 1e9, 0); this.R.applyTheme(THEMES[f.theme]);
  }
  update(dt) {
    this.t += dt; const cam = this.R.camera; const a = 2.2 + this.t * 0.03; const T = this.area ? this.area.tower : [0, 0];
    cam.position.set(T[0] + Math.cos(a) * 130, 40 + Math.sin(this.t * 0.1) * 4, T[1] + Math.sin(a) * 130);
    cam.lookAt(T[0], 46, T[1]);
    this.R.followShadow(new THREE.Vector3(cam.position.x * 0.5, 0, cam.position.z * 0.5));
    if (this.area) for (const an of this.area.anims) { if (an.type === 'ring') an.mesh.rotation.z = this.t * an.speed; if (an.type === 'portal') an.mesh.rotation.z = this.t * 0.3; if (an.type === 'spin') an.mesh.rotation.y = this.t * 1.1; }
  }
  // hands the finished floor to a game that starts on it, so it is not built a second time
  take() { const area = this.area; this.area = null; return area && { area, floor: 1, quality: this.quality }; }
  dispose() { if (this.area) { this.R.scene.remove(this.area.group); this.area.group.traverse((o) => o.geometry && o.geometry.dispose()); this.area = null; } }
}

export function showTitle(ui, { hasSave, onNew, onContinue, onSettings, onQuit }) {
  const sc = ui.screen;
  sc.innerHTML = `<div class="title"><div class="logo"><canvas id="logoC" width="1280" height="500"></canvas><div class="sub">― 白亜の塔、百層の頂へ ―</div></div>
    <div class="menu">${hasSave ? '<button class="btn" data-a="cont">つづきから</button>' : ''}<button class="btn ${hasSave ? 'sub' : ''}" data-a="new">はじめから</button><button class="btn sub" data-a="set">設定</button>${onQuit ? '<button class="btn sub" data-a="quit">ゲーム終了</button>' : ''}</div>
    <div class="copy">Ars Gladii v${window.AG_VERSION || '0.12.0.0'}　© Ars Gladii Project ／ 本作はオリジナル作品です。</div></div>`;
  sc.classList.add('on');
  drawLogo(sc.querySelector('#logoC'));
  sc.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => { ui.audio.unlock(); ui.audio.play('ui_ok'); ({ cont: onContinue, new: onNew, set: onSettings, quit: onQuit })[b.dataset.a](); });
}

const WDESC = { sword: '攻守のバランスに優れる。盾を装備できる。', dagger: '攻撃は軽いが手数が多く、クリティカルが出やすい。盾可。', great: '一撃が重く範囲も広い両手武器。動作は遅め。盾不可。', katana: '素早い斬撃と高いクリティカル威力。盾不可。', rapier: '長い間合いの鋭い突き。クリティカル率が高い。盾可。', mace: '敵の体勢を崩す力に優れる打撃武器。盾可。', spear: '最長のリーチを持つ両手武器。突きと薙ぎ払い。盾不可。' };
const STYLES = [['spiky', 'ツンツン'], ['swept', '流し髪'], ['bob', 'ボブ'], ['pony', 'ポニーテール'], ['long', 'ロング']];
export function showCreation(ui, onDone, onBack) {
  const app = { female: false, hair: 'spiky', hairColor: HAIR_COLORS[0].c, coat: COAT_COLORS[0].c, eyes: EYE_COLORS[0], weapon: 'sword' };
  let name = 'カイ';
  const sc = ui.screen;
  const render = () => {
    const look = { ...app }; delete look.weapon;
    const img = renderPortrait(playerType(look, { weapon: { uid: 'pv_' + app.weapon, wtype: app.weapon, grade: 0 } }), 'create' + JSON.stringify(app), 520, { full: true, aspect: 0.7, yaw: 0.5 });
    const html = `<div class="create"><div class="pv"><img src="${img}"></div><div class="opts panel"><h2>剣士の登録</h2>
      <div class="o"><b>名前（8文字まで）</b><input type="text" id="cName" maxlength="8" value="${esc(name)}"></div>
      <div class="o"><b>武器（あとから装備で変更できます）</b><div class="sw">${Object.entries(WEAPON_TYPES).map(([k, w]) => `<span class="${app.weapon === k ? 'on' : ''}" data-k="weapon" data-v="${k}">${w.label}</span>`).join('')}</div><small class="wdesc">${WDESC[app.weapon]}</small></div>
      <div class="o"><b>体型</b><div class="sw">${[[false, '少年'], [true, '少女']].map(([v, l]) => `<span class="${app.female === v ? 'on' : ''}" data-k="female" data-v="${v}">${l}</span>`).join('')}</div></div>
      <div class="o"><b>髪型</b><div class="sw">${STYLES.map(([v, l]) => `<span class="${app.hair === v ? 'on' : ''}" data-k="hair" data-v="${v}">${l}</span>`).join('')}</div></div>
      <div class="o"><b>髪色</b><div class="sw">${HAIR_COLORS.map((c) => `<span class="${app.hairColor === c.c ? 'on' : ''}" data-k="hairColor" data-v="${c.c}" style="background:${c.c};color:#000;min-width:calc(var(--u)*56)">${c.name}</span>`).join('')}</div></div>
      <div class="o"><b>瞳の色</b><div class="sw">${EYE_COLORS.map((c) => `<span class="${app.eyes === c ? 'on' : ''}" data-k="eyes" data-v="${c}" style="background:${c}"></span>`).join('')}</div></div>
      <div class="o"><b>コートの色</b><div class="sw">${COAT_COLORS.map((c) => `<span class="${app.coat === c.c ? 'on' : ''}" data-k="coat" data-v="${c.c}" style="background:${c.c};color:${c.c === '#e8ecf2' ? '#000' : '#fff'};min-width:calc(var(--u)*56)">${c.name}</span>`).join('')}</div></div>
      <div style="display:flex;gap:12px;justify-content:flex-end;margin-top:18px"><button class="btn sub" id="cBack">戻る</button><button class="btn" id="cGo">この姿で塔へ</button></div></div></div>`;
    if (sc.querySelector('.create')) morph(sc, html); else sc.innerHTML = html; // (re-render in place: no flicker)
    sc.querySelectorAll('[data-k]').forEach((s) => s.onclick = () => { let v = s.dataset.v; if (v === 'true') v = true; if (v === 'false') v = false; app[s.dataset.k] = v; name = sc.querySelector('#cName').value || name; ui.audio.play('ui_ok', { vol: 0.4 }); render(); });
    sc.querySelector('#cName').oninput = (e) => { name = e.target.value; };
    sc.querySelector('#cBack').onclick = () => { ui.audio.play('ui_close'); onBack(); };
    sc.querySelector('#cGo').onclick = () => { const n = (sc.querySelector('#cName').value || '').trim() || 'カイ'; ui.audio.play('ui_ok'); const look = { ...app }; onDone(n.slice(0, 8), look); };
  };
  sc.classList.add('on'); render();
}
