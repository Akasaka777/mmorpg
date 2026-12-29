// Keyboard / mouse input with pointer-lock camera control and per-frame edge detection.
// Keys are read by action (act / held) through a rebindable table (settings → キー配置). Mouse buttons and Esc are fixed.
export const ACTIONS = [
  { id: 'up', label: '前へ移動', def: 'keyw', grp: '移動' }, { id: 'down', label: '後ろへ移動', def: 'keys', grp: '移動' },
  { id: 'left', label: '左へ移動', def: 'keya', grp: '移動' }, { id: 'right', label: '右へ移動', def: 'keyd', grp: '移動' },
  { id: 'jump', label: 'ジャンプ', def: 'space', grp: 'アクション' }, { id: 'dodge', label: '回避', def: 'controlleft', grp: 'アクション' },
  { id: 'dash', label: 'ダッシュ（長押し）', def: 'shiftleft', grp: 'アクション' }, { id: 'interact', label: '調べる・話す', def: 'keyf', grp: 'アクション' },
  { id: 'itemUse', label: 'アイテムを使う', def: 'keye', grp: 'アイテム' }, { id: 'itemNext', label: 'アイテム切り替え（次）', def: 'keyq', grp: 'アイテム' },
  { id: 'itemPrev', label: 'アイテム切り替え（前）', def: 'keyr', grp: 'アイテム' },
  { id: 'skill1', label: 'ソードスキル 1', def: 'digit1', grp: 'ソードスキル' }, { id: 'skill2', label: 'ソードスキル 2', def: 'digit2', grp: 'ソードスキル' },
  { id: 'skill3', label: 'ソードスキル 3', def: 'digit3', grp: 'ソードスキル' }, { id: 'skill4', label: 'ソードスキル 4', def: 'digit4', grp: 'ソードスキル' },
  { id: 'skill5', label: '体術 1（習得後）', def: 'digit5', grp: 'ソードスキル' }, { id: 'skill6', label: '体術 2（習得後）', def: 'digit6', grp: 'ソードスキル' }, // 体術's own slots (v0.16)
  { id: 'map', label: 'マップを開く', def: 'keym', grp: 'メニュー' },
];
export const DEFAULT_BINDS = Object.fromEntries(ACTIONS.map((a) => [a.id, a.def]));
// keys that cannot be bound: Esc (menu), F11 / F12 (full screen, dev tools), OS keys
export const RESERVED_KEYS = ['escape', 'f11', 'f12', 'metaleft', 'metaright', 'contextmenu', 'printscreen'];
const PAIR = { shiftleft: 'shiftright', shiftright: 'shiftleft', controlleft: 'controlright', controlright: 'controlleft', altleft: 'altright', altright: 'altleft' };
const NAMES = { space: 'Space', shiftleft: 'Shift', shiftright: 'Shift', controlleft: 'Ctrl', controlright: 'Ctrl', altleft: 'Alt', altright: 'Alt', tab: 'Tab', enter: 'Enter', backspace: 'BackSpace', capslock: 'CapsLock', delete: 'Delete', insert: 'Insert', home: 'Home', end: 'End', pageup: 'PageUp', pagedown: 'PageDown',
  arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', backquote: '半角/全角', minus: '-', equal: '^', bracketleft: '@', bracketright: '[', backslash: ']', semicolon: ';', quote: ':', comma: ',', period: '.', slash: '/',
  intlro: '\\', intlyen: '¥', nonconvert: '無変換', convert: '変換', kanamode: 'かな', numpadenter: 'NumEnter', numpadadd: 'Num+', numpadsubtract: 'Num-', numpadmultiply: 'Num*', numpaddivide: 'Num/', numpaddecimal: 'Num.' };
export function keyLabel(c) {
  if (!c) return '未設定';
  if (NAMES[c]) return NAMES[c];
  if (c.startsWith('key')) return c.slice(3).toUpperCase();
  if (c.startsWith('digit')) return c.slice(5);
  if (c.startsWith('numpad')) return 'Num' + c.slice(6);
  if (/^f\d+$/.test(c)) return c.toUpperCase();
  return c;
}
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();   // pressed this frame
    this.released = new Set();
    this.mouse = { x: 0, y: 0, dx: 0, dy: 0, wheel: 0, left: false, right: false, leftPressed: false, rightPressed: false, leftReleased: false, rightReleased: false };
    this.enabled = true;        // gameplay input (false while menus open)
    this.binds = { ...DEFAULT_BINDS }; this.onCapture = null; // key config: the next key press goes to onCapture
    this.locked = false;
    this.wantLock = false;
    const kd = (e) => {
      if (this.onCapture) { const f = this.onCapture; if (e.repeat) return; e.preventDefault(); e.stopImmediatePropagation(); this.onCapture = null; f(this._norm(e)); return; }
      if (e.repeat) { if (this._block(e)) e.preventDefault(); return; }
      const k = this._norm(e);
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
      if (this._block(e)) e.preventDefault();
    };
    const ku = (e) => { const k = this._norm(e); this.keys.delete(k); this.released.add(k); };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.left = this.mouse.right = false; });
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      // movementX is available even without pointer lock: used as a fallback for camera control
      // ignore the movement spike some browsers report right after pointer lock is (re)acquired
      const mx = e.movementX || 0, my = e.movementY || 0;
      if (this.lockSkip > 0) { this.lockSkip--; return; }
      if (Math.abs(mx) > 260 || Math.abs(my) > 260) return;
      if (this.locked || this.freeLook) { this.mouse.dx += mx; this.mouse.dy += my; }
    });
    canvas.addEventListener('mousedown', (e) => {
      if (this.enabled && this.wantLock && !this.locked && !this.freeLook) { this.requestLock(); return; }
      if (e.button === 0) { this.mouse.left = true; this.mouse.leftPressed = true; }
      if (e.button === 2) { this.mouse.right = true; this.mouse.rightPressed = true; }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) { this.mouse.left = false; this.mouse.leftReleased = true; }
      if (e.button === 2) { this.mouse.right = false; this.mouse.rightReleased = true; }
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { this.mouse.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerlockchange', () => { this.lockSkip = 2;
      const was = this.locked; this.locked = document.pointerLockElement === canvas;
      if (was && !this.locked && !this._selfUnlock) window.dispatchEvent(new CustomEvent('ag-locklost'));
      this._selfUnlock = false;
    });
    document.addEventListener('pointerlockerror', () => { this.lockFailed = true; this.freeLook = true; });
    this.freeLook = false;
  }
  _norm(e) { return (e.code || e.key || '').toLowerCase(); }
  // keep the page from reacting to game keys (scrolling, focus moves, Alt menus, Ctrl shortcuts such as Ctrl+S / Ctrl+F
  // while Ctrl is the dodge key); text fields keep their keys
  _block(e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return false;
    const k = this._norm(e);
    if (['space', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'altleft', 'altright'].includes(k)) return true;
    if (!this.enabled) return false;
    return (e.ctrlKey || e.altKey) && !['f11', 'f12', 'escape'].includes(k) || this._bound(k);
  }
  _bound(k) { for (const a in this.binds) { const b = this.binds[a]; if (b === k || PAIR[b] === k) return true; } return false; }
  setBinds(b) { this.binds = { ...DEFAULT_BINDS }; for (const a in b || {}) if (a in DEFAULT_BINDS && typeof b[a] === 'string') this.binds[a] = b[a];
    for (const a of ['skill5', 'skill6']) if (!(b && a in b) && Object.keys(this.binds).some((o) => o !== a && this.binds[o] === this.binds[a])) this.binds[a] = ''; } // (new in v0.16: a key the player had given to something else stays there)
  codes(a) { const k = this.binds[a]; if (!k) return []; return PAIR[k] ? [k, PAIR[k]] : [k]; }
  label(a) { return keyLabel(this.binds[a]); }
  act(a) { return this.hit(...this.codes(a)); }     // action pressed this frame
  held(a) { return this.down(...this.codes(a)); }   // action key held
  actAny(a) { return this.hitAny(...this.codes(a)); }
  requestLock() {
    if (this.lockFailed) { this.freeLook = true; return; }
    try {
      const p = this.canvas.requestPointerLock && this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => { this.lockFailed = true; this.freeLook = true; });
    } catch (e) { this.lockFailed = true; this.freeLook = true; }
  }
  exitLock() { if (document.pointerLockElement) { this._selfUnlock = true; document.exitPointerLock(); } }
  down(...ks) { if (!this.enabled) return false; return ks.some((k) => this.keys.has(k)); }
  hit(...ks) { if (!this.enabled) return false; return ks.some((k) => this.pressed.has(k)); }
  hitAny(...ks) { return ks.some((k) => this.pressed.has(k)); }  // ignores enabled (menus)
  moveVector() {
    if (!this.enabled) return [0, 0];
    let x = 0, y = 0;
    const on = (a, arrow) => this.keys.has(arrow) || this.codes(a).some((k) => this.keys.has(k));
    if (on('up', 'arrowup')) y += 1;
    if (on('down', 'arrowdown')) y -= 1;
    if (on('right', 'arrowright')) x += 1;
    if (on('left', 'arrowleft')) x -= 1;
    const l = Math.hypot(x, y);
    // normalised so diagonal movement is not faster
    return l > 0 ? [x / l, y / l] : [0, 0];
  }
  endFrame() {
    this.pressed.clear(); this.released.clear();
    this.mouse.dx = 0; this.mouse.dy = 0; this.mouse.wheel = 0;
    this.mouse.leftPressed = this.mouse.rightPressed = false;
    this.mouse.leftReleased = this.mouse.rightReleased = false;
  }
}
