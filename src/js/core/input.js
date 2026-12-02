// Keyboard / mouse input with pointer-lock camera control and per-frame edge detection.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();   // pressed this frame
    this.released = new Set();
    this.mouse = { x: 0, y: 0, dx: 0, dy: 0, wheel: 0, left: false, right: false, leftPressed: false, rightPressed: false, leftReleased: false, rightReleased: false };
    this.enabled = true;        // gameplay input (false while menus open)
    this.locked = false;
    this.wantLock = false;
    const kd = (e) => {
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
  _block(e) { const k = this._norm(e); return ['space', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k) && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName)); }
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
    if (this.keys.has('keyw') || this.keys.has('arrowup')) y += 1;
    if (this.keys.has('keys') || this.keys.has('arrowdown')) y -= 1;
    if (this.keys.has('keyd') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('keya') || this.keys.has('arrowleft')) x -= 1;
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
