// Full-flow automated test with screenshots (v2): node tools/flow.cjs <outdir>
// new game -> field quest -> ring menu popups -> find the tower -> climb every tower level by its stairs -> boss
// -> floors 2 and 3 the same way -> ending credits -> floor 4 (procedural)
const { chromium } = require('playwright');
const out = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  const ev = (fn, a) => p.evaluate(fn, a);
  const shot = (n) => p.screenshot({ path: `${out}/f_${n}.png` });
  const steps = (n) => ev((n) => { window.__dbg.steps = n; }, n);
  const until = async (fn, max = 120, wait = 300) => { for (let i = 0; i < max; i++) { const r = await ev(fn); if (r) return true; await p.waitForTimeout(wait); } return false; };
  const skipScenes = async () => { await steps(10); await until(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && !g.cutscene && !ui.narr.open && !ui.dlg.open && !document.querySelector('.credits'); }, 200, 300); await steps(1); };
  const state = () => ev(() => { const g = window.__AG.game, A = g.area; return { floor: g.floorN, kind: A.kind, level: A.level, top: A.top, tower: g.save.towers[g.floorN], ob: g.objective() && g.objective().label }; });
  // find the tower: walk the player toward the objective's search circle until the tower is discovered
  const findTower = async () => {
    await until(() => { const g = window.__AG.game; if (g.towerFound()) return true; const o = g.objective(); const T = o && o.area ? [o.x, o.z] : g.area.tower; const p = g.player; const dx = T[0] - p.x, dz = T[1] - p.z, d = Math.hypot(dx, dz); const st = Math.min(d, 40); p.x += dx / d * st; p.z += dz / d * st; [p.x, p.z] = g.area.col.resolve(p.x, p.z, 0.5); g.cam.inited = false; return false; }, 40, 400);
  };
  // v2.2: the tower is sealed until the floor's main quests lead to the guardian quest -> finish them first
  const unseal = async () => {
    const r = await ev(() => { const g = window.__AG.game, s = g.save, n = g.floorN; const before = g.towerLocked(); g.questDef(g.bossQuestId()); const ids = Object.keys(window.__AG.QUESTS).filter((id) => window.__AG.QUESTS[id].main && window.__AG.QUESTS[id].floor === n);
      for (const [id, q] of Object.entries(window.__AG.QUESTS || {})) if (q.main && q.floor === n && id !== g.bossQuestId()) s.quests[id] = { state: 'done', n: q.obj.n || 1 };
      g.startQuest(g.bossQuestId()); return { before, after: g.towerLocked(), ids: ids.length }; });
    console.log('  seal', JSON.stringify(r));
  };
  // climb: enter the tower and use each level's up-stairs (real interaction) until the top level
  const climb = async (tag) => {
    await skipScenes();
    await ev(() => { const g = window.__AG.game; const E = g.area.entrance; g.player.x = E[0]; g.player.z = E[1]; }); await p.waitForTimeout(600);
    await ev(() => { const g = window.__AG.game; const t = g.findInteract(); if (t && t.obj.type === 'dungeon') g.interact(t); else g.enterDungeon(0); }); await p.waitForTimeout(2500);
    for (let i = 0; i < 8; i++) {
      const top = await ev(() => window.__AG.game.area.top); if (top) break;
      if (i === 0) await shot(tag + '_dungeon');
      await ev(() => { const g = window.__AG.game; const it = g.area.interact.find((x) => x.type === 'up'); g.player.x = it.pos[0]; g.player.z = it.pos[1] + 1.2; g.player.face = Math.PI; });
      await p.waitForTimeout(500);
      const lbl = await ev(() => { const g = window.__AG.game; const t = g.findInteract(); if (t && t.obj.type === 'up') { g.interact(t); return t.label; } const P = g.player, it = g.area.interact.find((x) => x.type === 'up'); return 'null ' + JSON.stringify({ t: t && t.label, dead: P.dead, hp: Math.round(P.hp), cut: !!g.cutscene, p: [P.x.toFixed(1), P.z.toFixed(1)], up: it && it.pos, steps: window.__dbg.steps }); });
      console.log('  stairs:', lbl); await p.waitForTimeout(2500);
    }
    console.log('  climbed', JSON.stringify(await state()));
  };
  const killBoss = async (n) => {
    await ev((n) => { const g = window.__AG.game; window.__dbg.give(n === 1 ? 9 : n === 2 ? 15 : 22); const s = g.area.sanct; g.player.x = s.x; g.player.z = s.z; g.cam.inited = false; }, n);
    await p.waitForTimeout(800); await skipScenes();
    await ev(() => { const g = window.__AG.game; const b = g.area.boss; g.player.x = b.x; g.player.z = b.z + b.d / 2 - 5; g.cam.inited = false; });
    await p.waitForTimeout(1200); if (n === 1) await shot('10_bossintro');
    await skipScenes(); await p.waitForTimeout(2500); await shot('11_boss' + n);
    if (n === 1) { for (const k of ['Digit1', 'Digit2']) { await p.keyboard.press(k); await p.waitForTimeout(700); } await shot('12_arts'); }
    await ev(() => { const g = window.__AG.game; g.boss.hp = 5; });
    for (let k = 0; k < 24; k++) { const dead = await ev(() => { const g = window.__AG.game; const b = g.boss; if (b.dead) return true; const a = Math.atan2(g.player.x - b.x, g.player.z - b.z); g.player.x = b.x + Math.sin(a) * (b.radius + 1.2); g.player.z = b.z + Math.cos(a) * (b.radius + 1.2); g.player.face = g.player.angleTo(b); g.player.hp = g.player.stats.maxHp; return false; }); if (dead) break; await p.mouse.down(); await p.waitForTimeout(50); await p.mouse.up(); await p.waitForTimeout(300); }
    await p.waitForTimeout(3500);
  };
  await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready, null, { timeout: 90000 });
  await ev(() => localStorage.clear());
  await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('text=刀剣'); await p.waitForTimeout(300); await p.click('#cGo'); await p.waitForTimeout(1200);
  await skipScenes(); await p.waitForTimeout(1200);
  await shot('01_town');
  // ---- field combat (first quest: slimes)
  await ev(() => { const g = window.__AG.game; const z = g.zones.find((z) => z.def.enemies.includes('slime')); g.player.x = z.c[0] + 8; g.player.z = z.c[1] + 8; g.cam.inited = false; });
  await p.waitForTimeout(2500); await shot('02_field');
  for (let k = 0; k < 50; k++) {
    const done = await ev(() => { const g = window.__AG.game; const q = g.save.quests.m1_1; if (q && q.state !== 'active') return true; const e = g.enemies.filter((e) => !e.dead && e.kindId === 'slime').sort((a, b) => a.distTo(g.player) - b.distTo(g.player))[0]; if (!e) return false; if (e.distTo(g.player) > 2.5) { const a = Math.atan2(g.player.x - e.x, g.player.z - e.z); g.player.x = e.x + Math.sin(a) * 1.8; g.player.z = e.z + Math.cos(a) * 1.8; } g.player.face = g.player.angleTo(e); return false; });
    if (done) break;
    await p.mouse.down({ button: 'left' }); await p.waitForTimeout(60); await p.mouse.up({ button: 'left' });
    await p.waitForTimeout(350);
    if (k === 3) await shot('03_attack');
  }
  await p.waitForTimeout(2000); await shot('04_result');
  console.log('quest m1_1', JSON.stringify(await ev(() => window.__AG.game.save.quests.m1_1)), 'lv', await ev(() => window.__AG.game.save.level));
  await p.keyboard.down('Space'); await p.waitForTimeout(150); await p.keyboard.up('Space'); await p.waitForTimeout(200); await shot('05_jump');
  // ---- report + ring menu popups
  await ev(() => { const g = window.__AG.game; if (g.save.quests.m1_1 && g.save.quests.m1_1.state === 'ready') g.completeQuest('m1_1'); });
  await p.waitForTimeout(900); await skipScenes();
  await ev(() => { window.__dbg.give(6); const m = window.__AG.ui.menus; m.openRing(); m.showCtx('status'); m.openPopup('player'); });
  await p.waitForTimeout(600); await shot('06_player');
  await ev(() => { const m = window.__AG.ui.menus; m.s.skills.katana_iai = 1; m.s.skills.katana_swallow = 1; m.s.skillSet = ['katana_iai', 'katana_swallow', null, null]; window.__AG.ui.skillEls = null; m.openPopup('skills'); }); await p.waitForTimeout(500); await shot('07_skills');
  await ev(() => window.__AG.ui.menus.openPopup('equip')); await p.waitForTimeout(500); await shot('08_equip');
  await ev(() => window.__AG.ui.menus.close());
  // ---- explore: find the hidden tower, climb it, beat the guardian
  await findTower(); console.log('tower found', JSON.stringify(await state()));
  await unseal(); await climb('09'); await killBoss(1);
  await shot('13_victory'); await skipScenes();
  console.log('after boss', JSON.stringify(await ev(() => { const g = window.__AG.game; return { cleared: g.save.cleared, unlocked: g.save.unlocked, gear: g.save.gear.map((x) => x.slot + (x.wtype ? ':' + x.wtype : '')), stairs: !!g.stairs }; })));
  for (const n of [2, 3]) {
    await ev(() => window.__AG.game.nextFloor()); await p.waitForTimeout(2500); await skipScenes(); await p.waitForTimeout(1500);
    await shot('14_floor' + n);
    await ev(() => { const g = window.__AG.game; const z = g.zones[1]; g.player.x = z.c[0]; g.player.z = z.c[1]; g.cam.inited = false; }); await p.waitForTimeout(2500); await shot('15_floor' + n + '_field');
    await findTower(); await unseal(); await climb('16_f' + n); await killBoss(n);
    if (n === 3) {
      await steps(10); await until(() => { const ui = window.__AG.ui; if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return !!document.querySelector('.credits'); }, 150, 300); await steps(1);
      await p.waitForTimeout(2500); await shot('17_credits');
      await ev(() => { document.querySelector('.credits').click(); }); await p.waitForTimeout(1500); await shot('18_end');
      await ev(() => { const b = document.querySelector('#crGo'); if (b) b.click(); });
    }
    await skipScenes();
  }
  console.log('final', JSON.stringify(await ev(() => { const g = window.__AG.game; return { floor: g.floorN, cleared: g.save.cleared, unlocked: g.save.unlocked, flags: g.save.flags, lv: g.save.level, msgs: g.save.messages.length }; })));
  await ev(() => window.__AG.game.nextFloor()); await p.waitForTimeout(3000); await skipScenes(); await shot('19_floor4');
  console.log('floor4 quests', JSON.stringify(await ev(() => { const g = window.__AG.game; return { scout: g.save.quests.g4_scout, boss: g.save.quests.g4_boss, locked: g.towerLocked(), country: g.area.countryName }; })));
  console.log(errs.slice(0, 25).join('\n') || 'no errors');
  await b.close();
})();
