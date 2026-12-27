// What the guardians drop, whatever weapon is in hand (v0.11.0.1): node tools/drops.cjs
// with 神聖剣 (a kind no guardian drops: it once broke off the rewards), 二刀流 and an ordinary weapon the fight on floor 2 is won
// for the first time and again: the drops, the clear and the way up are there, and every kind of weapon is as likely as any other.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.setDefaultTimeout(90000);
  const errs = []; p.on('pageerror', (e) => errs.push('pageerror ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  const ev = (fn, a) => p.evaluate(fn, a); let fails = 0;
  const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
  await require('./testlock.cjs')(p);
  await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready); await ev(() => { window.__R.render = () => {}; localStorage.clear(); }); // (nothing here needs drawing)
  await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('#cGo'); await p.waitForTimeout(1200);
  await ev(() => { window.__dbg.steps = 10; window.wait = (ms) => new Promise((q) => setTimeout(q, ms)); });
  const talk = async () => { for (let i = 0; i < 80; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && !g.cutscene && !ui.narr.open && !ui.dlg.open; }); if (d && i > 2) break; await p.waitForTimeout(120); } };
  await talk();
  await ev(() => { const g = window.__AG.game, s = g.save; window.__dbg.give(50); g.settings.dev = true; g.dev = Object.assign(g.dev || {}, { god: true }); s.stats.str = 90; s.unlocked = 5; g.unlockUnique('holy'); g.unlockUnique('dual'); for (let i = 0; i < 2; i++) s.gear.push(window.__dbg.lvl.genEquipment(3, 'weapon', 50, undefined, 'sword')); s.gear.push(window.__dbg.lvl.genEquipment(3, 'weapon', 50, undefined, 'spear')); });
  const KINDS = ['sword', 'dagger', 'great', 'katana', 'rapier', 'mace', 'spear'];
  for (const [hand, first] of [['holy', true], ['holy', false], ['dual', true], ['spear', true]]) {
    const n0 = errs.length;
    await ev((first) => { const g = window.__AG.game, s = g.save; s.cleared = first ? [1] : [1, 2]; delete s.quests.m2_3; if (first) s.quests.m2_3 = { state: 'active', n: 0 }; g.loadFloor(2, 'town'); }, first); await talk();
    const r = await ev(async ([hand, first]) => {
      const g = window.__AG.game, P = g.player, s = g.save, M = window.__AG.ui.menus, res = {}, of = (t) => s.gear.filter((x) => x.wtype === t && !x.fromTest).map((x) => x.uid);
      if (hand === 'dual') M.equipWeapons(of('sword')[0], of('sword')[1]); else M.equipWeapons(of(hand)[0], null); M.close(); res.hand = P.stats.wtype;
      const lab = g.area.lab, a = lab.arena, put = () => { P.x = a.x + 4; P.z = a.z; P.y = a.y; }; g.inTower = true; g.spawnBoss(); const B = g.boss; put(); g.startBossFight(); lab.setDoor(lab.bossDoor, false); window.__dbg.steps = 6; for (let i = 0; i < 60 && g.cutscene; i++) { await window.wait(100); put(); } window.__dbg.steps = 1;
      // the roll that says "a weapon" every time (and once "of the kind in hand")
      const old = g.onBossDefeated, rnd = Math.random; g.onBossDefeated = function (q) { Math.random = () => 0.01; try { return old.call(this, q); } finally { Math.random = rnd; delete g.onBossDefeated; } };
      const n = s.gear.length, gem = s.inv.gem || 0; try { B.takeDamage(B.hp + 10, { dir: [0, 0] }); } catch (e) { res.threw = e.message; } for (let i = 0; i < 20 && !g.stairs; i++) await window.wait(100);
      res.got = s.gear.slice(n).map((x) => x.wtype || x.slot); s.gear.slice(n).forEach((x) => { x.fromTest = true; }); res.gem = (s.inv.gem || 0) - gem; res.cleared = s.cleared.includes(2); res.stairs = !!g.stairs; res.door = !!lab.bossDoor.want; res.quest = (s.quests.m2_3 || {}).state;
      // the same reward 700 times over (each first win holds a weapon): what kinds come out?
      if (first) {
        const keep = {}, T = window.setTimeout, n1 = s.gear.length, c = {}; let tot = 0; for (const k of ['slowmo', 'saveGame', 'runScene', 'completeQuest', 'msg', 'syncHoly']) { keep[k] = 1; g[k] = () => {}; } const ts = window.__AG.ui.toast; window.__AG.ui.toast = () => {}; window.setTimeout = () => 0;
        try { for (let i = 0; i < 700; i++) { s.cleared = [1]; g.onBossDefeated(B); for (const x of s.gear.splice(n1)) if (x.wtype) { c[x.wtype] = (c[x.wtype] || 0) + 1; tot++; } } } finally { window.setTimeout = T; window.__AG.ui.toast = ts; for (const k in keep) delete g[k]; g.pending = null; }
        res.share = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, +(100 * v / tot).toFixed(1)])); res.n = tot;
      }
      return res;
    }, [hand, first]);
    r.errs = errs.slice(n0); await talk();
    ok(`${{ holy: '神聖剣', dual: '二刀流', spear: '槍' }[hand]}, ${first ? 'first win' : 'won again'}: the drops, the gems, the door and the way up open; no error`, r.hand === hand && r.got.length === (first ? 3 : 2) && KINDS.includes(r.got[0]) && !r.got.includes('holy') && r.gem === (first ? 2 : 1) && r.cleared && r.stairs && r.door && !r.threw && !r.errs.length, JSON.stringify(r));
    if (first) ok(`  ${hand} in hand: all seven kinds of weapon are equally likely (14.3% each)`, r.share && KINDS.every((k) => r.share[k] > 9 && r.share[k] < 19.6) && Object.keys(r.share).length === 7, JSON.stringify([r.n, r.share]));
  }
  console.log(errs.join('\n') || 'no errors'); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close();
})();
