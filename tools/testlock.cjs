// Used by the browser tests (flow.cjs, mech.cjs). In a headless Chromium a real pointer lock makes the browser itself invent
// over 100,000 mouse moves a second (it keeps moving a cursor that is not there back to the middle); they pile up behind
// slow frames until the browser runs out of memory. This stands in for it: the game sees the same lock state and events.
module.exports = (page) => page.addInitScript(() => {
  let el = null; const say = () => setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')));
  Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => el });
  Element.prototype.requestPointerLock = function () { el = this; say(); return Promise.resolve(); };
  Document.prototype.exitPointerLock = function () { if (el) { el = null; say(); } };
});
