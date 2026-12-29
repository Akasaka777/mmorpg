// One unique skill a player (v0.15.1), through the title screen: node tools/unique.cjs [picture dir]
// a save that holds two (from before v0.15.1) is loaded: the one unlocked first stays, the player is told so once; a save with one
// stays as it is, and meeting the other one's condition unlocks nothing. (The rule itself: tools/mech.cjs.)
const { chromium } = require('playwright');
const out = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(90000);
  const errs = []; p.on('pageerror', (e) => errs.push('pageerror ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  const ev = (fn, a) => p.evaluate(fn, a); let fails = 0;
  const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
  await require('./testlock.cjs')(p);
  // (the world is drawn for a picture only)
  const still = () => ev(() => { const R = window.__R; window.__rd = R.render; R.render = () => {}; }), shot = async (n) => { if (!out) return; await ev(() => { window.__R.render = window.__rd; }); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/${n}.png` }); await ev(() => { window.__R.render = () => {}; }); };
  // a new game, then its save made into one that holds the given skills
  await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready); await still(); await ev(() => localStorage.clear()); await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('#cGo'); await p.waitForTimeout(1200);
  await ev(() => { window.__dbg.steps = 10; }); for (let i = 0; i < 80; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && !g.cutscene && !ui.narr.open && !ui.dlg.open; }); if (d && i > 2) break; await p.waitForTimeout(120); }
  const make = (ids) => ev((ids) => { const g = window.__AG.game, s = g.save, L = window.__dbg.lvl; s.gear = s.gear.filter((x) => x.wtype !== 'holy'); if (!s.gear.some((x) => x.t151)) for (let i = 0; i < 2; i++) { const w = L.genEquipment(3, 'weapon', 50, undefined, 'sword'); w.t151 = 1; s.gear.push(w); }
    const [a, c] = s.gear.filter((x) => x.t151); a.prof = { lv: 40, xp: 0, atk: 0, wt: 0, dur: 0 }; s.level = 60; s.shieldParries = 300; s.uniques = Object.fromEntries(ids.map((k, i) => [k, { at: i + 1, floor: 1 }])); if (ids.includes('holy')) s.gear.push(window.__dbg.v61.genHoly(3)); s.equipped.weapon = a.uid; s.equipped.weapon2 = ids.includes('dual') ? c.uid : null; s.skills = { dual_cross: 1, holy_ram: 1 }; s.skillSet = ['dual_cross', 'holy_ram', null, null]; s.skillPoints = 0; g.saveGame(); }, ids);
  const load = async () => { await ev(() => { window.__old = window.__AG.game; window.dispatchEvent(new CustomEvent('ag-title')); }); await p.waitForSelector('text=つづきから'); await p.waitForTimeout(300); await p.click('text=つづきから'); await p.waitForFunction(() => window.__AG.game && window.__AG.game !== window.__old && window.__AG.game.player, null, { timeout: 90000 }); await p.waitForTimeout(4500); }; // (conditions are looked at after 3.2 s)
  const now = () => ev(() => { const g = window.__AG.game, s = g.save, V = window.__dbg.v6; return { ids: V.uniquesHeld(s).map((u) => u.id).join(), told: s.messages.filter((m) => /最初に解放した1つ/.test(JSON.stringify(m))).length, flag: !!s.flags.uniqueOne, holy: s.gear.filter((x) => x.wtype === 'holy').length, wt: g.player.stats.wtype, pts: s.skillPoints, set: s.skillSet.join(), open: window.__AG.ui.menus.el.classList.contains('on') }; });
  await make(['holy', 'dual']); await load(); const a = await now(); await shot('unique_two');
  ok('a save that holds both, 神聖剣 unlocked first: loaded, it keeps that one; 二刀流 goes (one sword in hand, its skill off the set, its point back); the player is told', a.ids === 'holy' && a.told === 1 && !a.flag && a.holy === 1 && a.wt === 'sword' && a.pts > 0 && a.set === ',holy_ram,,' && !a.open, JSON.stringify(a));
  await load(); const d = await now(); ok('  loaded again: nothing more happens, told once', d.ids === 'holy' && d.told === 1 && d.holy === 1 && d.pts === a.pts, JSON.stringify(d));
  await make(['dual']); await load(); const e = await now(); ok('a save with 二刀流 alone, the condition of 神聖剣 met: it stays as it is, nothing is unlocked', e.ids === 'dual' && e.told === 1 && !e.holy && e.wt === 'dual', JSON.stringify(e));
  // the developer menu
  await ev(() => { const g = window.__AG.game, M = window.__AG.ui.menus; g.settings.dev = true; M.sysTab = 'dev'; M.openPopup('system', true); }); await p.waitForTimeout(500);
  const dv = await ev(() => { const bs = [...document.querySelectorAll('[data-dact^=uq]')]; const c = bs.find((x) => x.disabled); if (c) { c.scrollIntoView({ block: 'center' }); c.click(); } return bs.map((x) => x.textContent + (x.disabled ? '!' : '')).join(); }); await shot('unique_dev'); const f = await now();
  ok('the developer menu: 二刀流 can be given up, 神聖剣 not pressed beside it', dv === '《二刀流》を未習得に戻す,《神聖剣》を解放!' && f.ids === 'dual', JSON.stringify({ dv, ids: f.ids }));
  ok('no page errors', !errs.length, errs.join(' | ').slice(0, 400));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
