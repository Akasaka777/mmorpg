// Unique skills: node tools/unique.cjs [picture dir | cond]
// cond (v0.16.1): what they ask for, in real fights with guardians: beaten alone, by the blows of a 片手直剣 only / with a shield on
// all through; which parries count. Without it: one unique skill a player (v0.15.1), through the title screen:
// a save that holds two (from before v0.15.1) is loaded: the one unlocked first stays, the player is told so once; a save with one
// stays as it is, and meeting the other one's condition unlocks nothing. (The rule itself: tools/mech.cjs.)
const { chromium } = require('playwright');
const cond = process.argv[2] === 'cond', out = cond ? null : process.argv[2];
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
  if (cond) {
    await ev(() => { const g = window.__AG.game, s = g.save, L = window.__dbg.lvl; window.wait = (n) => new Promise((q) => setTimeout(q, n)); s.stats.str = 300; s.flags.introDone = true;
      for (const [k, t] of [['a', 'sword'], ['b', 'sword'], ['kat', 'katana']]) { const w = L.genEquipment(3, 'weapon', 50, undefined, t); w.prof = { lv: 60, xp: 0, atk: 0, wt: 0, dur: 0 }; w.tag = k; s.gear.push(w); } const sh = L.genEquipment(3, 'shield', 50); sh.tag = 'sh'; s.gear.push(sh);
      // one fight with the guardian of a floor, begun as in play: through its opening scene, then the given steps, then the last blow
      window.__fight = async (floor, o = {}) => {
        const P = g.player, M = window.__AG.ui.menus, of = (t) => s.gear.find((x) => x.tag === t).uid, out = {}, wear = (w, shield) => { M.equipWeapons(of(w), null); s.equipped.shield = shield ? of('sh') : null; P.recompute(); P.refreshLook(); M.close(); };
        s.party = o.party || []; if (g.floorN !== floor || g.boss) { s.unlocked = Math.max(s.unlocked, floor); g.loadFloor(floor, 'town'); } else g.spawnParty(); for (let i = 0; i < 40 && g.cutscene; i++) await window.wait(50); wear(o.w || 'a', o.shield !== false);
        const lab = g.area.lab, a = lab.arena, put = () => { P.x = a.x + 4; P.z = a.z; P.y = a.y; P.invuln = 9; }; g.inTower = true; g.boss = null; g.spawnBoss(); const B = g.boss; put(); g.startBossFight(); window.__dbg.steps = 8; for (let i = 0; i < 80 && g.cutscene; i++) { await window.wait(50); put(); } window.__dbg.steps = 1; out.scene = !g.cutscene; B.update = () => {}; B.invulnT = 0; B.state = 'chase'; B.canSlip = () => false;
        const hit = (q = {}) => P.dealDamage(B, { mul: 0.01, ...q }), tick = () => window.wait(60); hit(); await tick(); if (o.mid) { await o.mid({ g, P, B, s, hit, tick, wear, M }); await tick(); put(); }
        B.hp = 1; hit(); out.dead = B.dead; out.over = !g.bossFight; await tick(); g.pending = null; out.sword = [...s.solo.sword]; out.shield = [...s.solo.shield]; return out;
      }; });
    const fight = (floor, o, mid) => p.evaluate(`window.__fight(${floor}, { ...${JSON.stringify(o || {})}, mid: ${mid ? mid.toString() : 'null'} })`), J = (r) => [r.sword.join(), r.shield.join()].join('/'), good = (r) => r.scene && r.dead && r.over;
    let r = await fight(15); ok('floor 15, alone, a 片手直剣 and a shield: counts for both', good(r) && J(r) === '15/15', JSON.stringify(r));
    r = await fight(15); ok('  the same guardian once more: counts once', good(r) && J(r) === '15/15', JSON.stringify(r));
    r = await fight(16, { party: ['yukito'] }); ok('floor 16 with a companion: counts for neither', good(r) && J(r) === '15/15', JSON.stringify(r));
    r = await fight(16, { party: ['yukito'] }, async ({ g, s, tick }) => { await tick(); s.party = []; g.spawnParty(); await tick(); }); ok('  nor with the companion sent away in the middle of it', good(r) && J(r) === '15/15', JSON.stringify(r));
    r = await fight(16, {}, async ({ hit }) => { hit({ art: 'martial' }); }); ok('  alone, a blow of 体術 among those of the sword: counts for the shield only', good(r) && J(r) === '15/15,16', JSON.stringify(r));
    r = await fight(16, { w: 'kat', shield: false }, async ({ wear }) => { wear('a', true); }); ok('  begun with a 刀剣, ended with sword and shield: counts for neither', good(r) && J(r) === '15/15,16', JSON.stringify(r));
    r = await fight(16, { shield: false }); ok('  a 片手直剣 without a shield: counts for the sword', good(r) && J(r) === '15,16/15,16', JSON.stringify(r));
    r = await fight(17, {}, async ({ wear, tick }) => { wear('a', false); await tick(); wear('a', true); }); ok('floor 17, the shield laid down for a moment: counts for the sword only', good(r) && J(r) === '15,16,17/15,16', JSON.stringify(r));
    // parries: with a shield; those of guardians and area bosses apart; none in a duel
    const pr = await ev(async () => { const g = window.__AG.game, P = g.player, s = g.save, n = () => [s.shieldParries, s.bossParries].join(':'), res = [n()]; const mob = { isBoss: false }, boss = { isBoss: true }, lord = { isAreaBoss: true }; P.parrySuccess({ src: mob }); res.push(n()); P.parrySuccess({ src: boss }); res.push(n()); P.parrySuccess({ src: lord, projectile: { reflect() {} } }); res.push(n());
      const d = g.duel; g.duel = { x: 1 }; P.parrySuccess({ src: mob }); g.duel = d; res.push(n()); const sh = s.equipped.shield; s.equipped.shield = null; P.recompute(); P.parrySuccess({ src: boss }); res.push(n()); s.equipped.shield = sh; P.recompute(); return res.join(' '); });
    ok('parries with a shield: a monster\'s, a guardian\'s, an area boss\'s missile; none in a duel, none without the shield', pr === '0:0 1:0 2:1 3:2 3:2 3:2', pr);
    // the last step to each of them: 二刀流 with the second sword's proficiency or the third guardian, 神聖剣 with the 1000th parry
    const st = await ev(async () => { const g = window.__AG.game, P = g.player, s = g.save, V = window.__dbg.v6, res = {}, ids = () => V.uniquesHeld(s).map((u) => u.id).join() || '-', [a, b] = ['a', 'b'].map((t) => s.gear.find((x) => x.tag === t)); s.level = 60; s.solo.shield = [15, 16, 17];
      s.shieldParries = 999; s.bossParries = 199; const boss = { isBoss: true }; g.checkUniques(); res.holy = [ids()]; P.parrySuccess({ src: { isBoss: false } }); res.holy.push(ids()); P.parrySuccess({ src: boss }); res.holy.push(ids(), s.gear.some((x) => x.wtype === 'holy')); V.forgetUnique(s, 'holy'); s.shieldParries = s.bossParries = 0;
      a.prof.lv = 70; b.prof.lv = 69; b.prof.xp = 1e5; g.checkUniques(); res.dual = [ids()]; window.__AG.ui.menus.equipWeapons(b.uid, null); window.__AG.ui.menus.close(); P.gainProf({}); res.dual.push(b.prof.lv >= 70, ids()); V.forgetUnique(s, 'dual'); s.solo.sword = [15, 16]; return res; });
    ok('神聖剣: with the 1000th parry when 200 of them were a boss\'s, not before; the set is handed over', st.holy.join() === '-,-,holy,true', JSON.stringify(st.holy)); ok('二刀流: with the second sword at proficiency Lv70, not before', st.dual.join() === '-,true,dual', JSON.stringify(st.dual));
    r = await fight(18); const w0 = await ev(() => window.__dbg.v6.uniquesHeld(window.__AG.game.save).length); await p.waitForFunction(() => window.__dbg.v6.uniquesHeld(window.__AG.game.save).length, null, { timeout: 12000 }).catch(() => {}); const w1 = await ev(() => [window.__dbg.v6.uniquesHeld(window.__AG.game.save).map((u) => u.id).join(), JSON.parse(localStorage.getItem('ars-gladii-save-v1')).solo.sword.join()]); ok('  and with the third guardian beaten: a little after the victory, kept in the save', good(r) && !w0 && w1.join('/') === 'dual/15,16,18', JSON.stringify([r, w0, w1]));
    ok('a save from before v0.16.1: nothing counted yet but its parries; a unique skill it holds stays', await ev(() => { const L = window.__dbg.lvl, V = window.__dbg.v6, o = L.newSave('t', { weapon: 'sword' }); delete o.solo; delete o.bossParries; o.shieldParries = 140; o.level = 45; o.uniques = { holy: { at: 1 } }; const m = L.migrateSave(JSON.parse(JSON.stringify(o))); return [m.solo.sword.length, m.solo.shield.length, m.bossParries, m.shieldParries, V.uniquesHeld(m).map((u) => u.id).join()].join() === '0,0,0,140,holy'; }));
    ok('no page errors', !errs.length, errs.join(' | ').slice(0, 400)); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
  }
  const make = (ids) => ev((ids) => { const g = window.__AG.game, s = g.save, L = window.__dbg.lvl; s.gear = s.gear.filter((x) => x.wtype !== 'holy'); if (!s.gear.some((x) => x.t151)) for (let i = 0; i < 2; i++) { const w = L.genEquipment(3, 'weapon', 50, undefined, 'sword'); w.t151 = 1; s.gear.push(w); }
    const [a, c] = s.gear.filter((x) => x.t151); a.prof = { lv: 80, xp: 0, atk: 0, wt: 0, dur: 0 }; c.prof = { ...a.prof }; s.level = 60; s.shieldParries = 3000; s.bossParries = 300; s.solo = { sword: [15, 16, 17], shield: [15, 16, 17] }; s.uniques = Object.fromEntries(ids.map((k, i) => [k, { at: i + 1, floor: 1 }])); if (ids.includes('holy')) s.gear.push(window.__dbg.v61.genHoly(3)); s.equipped.weapon = a.uid; s.equipped.weapon2 = ids.includes('dual') ? c.uid : null; s.skills = { dual_cross: 1, holy_ram: 1 }; s.skillSet = ['dual_cross', 'holy_ram', null, null]; s.skillPoints = 0; g.saveGame(); }, ids);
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
