// What the tests of the beasts share (tools/beasts.cjs: floor 1, tools/beasts2.cjs: floor 2): a new game on a given floor with a
// player nothing can hurt, and in the page `study`: it follows a beast and notes its blows, its states and its openings.
const { chromium } = require('playwright');
module.exports = async (floor = 1) => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(90000);
  const errs = []; p.on('pageerror', (e) => errs.push('pageerror ' + e.message + ' @ ' + (e.stack || '').split('\n')[1])); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const ev = (fn, a) => p.evaluate(fn, a); let fails = 0;
  const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
  const J = JSON.stringify;
  await require('./testlock.cjs')(p);
  await p.goto(`http://localhost:${process.env.PORT || 8080}/`); await p.waitForFunction(() => window.__ready, null, { timeout: 90000 }); await ev(() => { window.__R.render = () => {}; });
  await ev(() => localStorage.clear()); await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('#cGo'); await p.waitForTimeout(1200); await ev(() => { window.__dbg.steps = 10; });
  const talk = async () => { for (let i = 0; i < 80; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && !g.cutscene && !ui.narr.open && !ui.dlg.open; }); if (d && i > 2) break; await p.waitForTimeout(200); } }; await talk();
  if (floor !== 1) { await ev((n) => { const g = window.__AG.game; g.save.unlocked = n; g.loadFloor(n, 'town'); }, floor); await talk(); }
  await ev(() => {
    const g = window.__AG.game, ui = window.__AG.ui, P = g.player, t = ui.toast; window.__toasts = []; ui.toast = function (s, ...a) { window.__toasts.push(s); return t.call(this, s, ...a); }; window.__dbg.give(10); g.settings.dev = true; g.dev = Object.assign(g.dev || {}, { god: true }); g.updateSpawner = () => {}; g.bossSkip = true;
    window.E = window.__dbg.f50.ENEMIES; window.wait = (ms) => new Promise((q) => setTimeout(q, ms)); window.frame = () => new Promise((q) => requestAnimationFrame(q)); window.fast = (n) => { window.__dbg.steps = n; };
    window.put = (x, z, y) => { P.x = x; P.z = z; P.y = y === undefined ? g.area.heightAt(x, z) : y; P.vx = P.vz = 0; };
    window.until = async (f, sec) => { const t0 = g.time, w0 = performance.now(); while (g.time - t0 < sec && performance.now() - w0 < 90000) { const v = f(); if (v) return v; await frame(); } return null; }; // (seconds of the game)
    window.tough = () => { if (P.isTough) return; P.isTough = true; const t = P.takeHit; P.takeHit = function (q) { return t.call(this, { ...q, dmg: Math.min(q.dmg, 5) }); }; }; // (a row of heavy blows within one picture must not end the study: whoever falls wakes up in the town)
    window.clearMobs = () => { for (const e of g.enemies) { e.dead = true; e.remove = true; } };
    window.said = []; const pop = g.popText; g.popText = function (e, s, k, ...a) { if (['art', 'bigart', 'break'].includes(k)) window.said.push([e, s]); return pop.call(this, e, s, k, ...a); };
    // follow one beast (or a few of a kind) until done() or sec seconds have passed: its blows, states, openings
    window.study = async (es, sec, each, done) => {
      const R = { blows: {}, st: {}, dist: [], turn: 0, open: 0, lift: 0, name: es[0].name, said: {} }, n0 = window.said.length; let la = null; const t0 = g.time, w0 = performance.now();
      while (g.time - t0 < sec && performance.now() - w0 < 90000 && !(done && done(R))) {
        await frame(); if (each) each(es[0], R); const e = es[0];
        for (const q of es) { R.st[q.state] = (R.st[q.state] || 0) + 1; if (q.openT > 0) R.open++; R.lift = Math.max(R.lift, q.lift); if (q.cur && q.state === 'windup' && q._seen !== q.cur) { q._seen = q.cur; const k = q.cur.name || q.cur.label || q.cur.anim; R.blows[k] = (R.blows[k] || 0) + 1; } if (q.state !== 'windup') q._seen = null; }
        if (e.state === 'chase') { const a = Math.atan2(e.x - P.x, e.z - P.z); if (la !== null) R.turn += Math.abs(Math.atan2(Math.sin(a - la), Math.cos(a - la))); la = a; R.dist.push(e.distTo(P)); } else la = null;
      }
      for (const [e, s] of window.said.slice(n0)) if (es.includes(e)) R.said[s] = (R.said[s] || 0) + 1;
      R.dist.sort((a, b) => a - b); R.mid = +(R.dist[R.dist.length >> 1] || 0).toFixed(1); delete R.dist; R.turn = +R.turn.toFixed(1); R.lift = +R.lift.toFixed(1); R.blows_ = Object.keys(R.blows).sort().join('・'); R.states = Object.keys(R.st).join(); delete R.st; return R;
    };
    // the blows the data promises
    window.promised = (id) => E[id].attacks.map((a) => a.name || a.label).sort().join('・');
  });
  const end = async () => { ok('no page errors', !errs.length, errs.slice(0, 3).join(' | ')); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0); };
  return { p, ev, ok, J, errs, end };
};
