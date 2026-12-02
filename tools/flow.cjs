// Full-flow automated test with screenshots: node tools/flow.cjs <outdir> [stage]
const { chromium } = require('playwright');
const out = process.argv[2] || '.'; const stage = process.argv[3] || 'all';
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
  await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready, null, { timeout: 90000 });
  await ev(() => localStorage.clear());
  await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('#cGo'); await p.waitForTimeout(1200);
  await skipScenes(); await p.waitForTimeout(1200);
  await shot('01_town');
  // ---- field combat
  await ev(() => { const g = window.__AG.game; const z = g.zones[0]; g.player.x = z.c[0] + 10; g.player.z = z.c[1] + 10; g.cam.inited = false; });
  await p.waitForTimeout(2500); await shot('02_field');
  // fight: approach nearest slime and attack repeatedly
  for (let k = 0; k < 40; k++) {
    const done = await ev(() => { const g = window.__AG.game; const q = g.save.quests.m1_1; if (q && q.state !== 'active') return true; const e = g.enemies.filter((e) => !e.dead && e.kindId === 'slime').sort((a, b) => a.distTo(g.player) - b.distTo(g.player))[0]; if (!e) return false; if (e.distTo(g.player) > 2.5) { const a = Math.atan2(g.player.x - e.x, g.player.z - e.z); g.player.x = e.x + Math.sin(a) * 1.8; g.player.z = e.z + Math.cos(a) * 1.8; } g.player.face = g.player.angleTo(e); return false; });
    if (done) break;
    await p.mouse.down({ button: 'left' }); await p.waitForTimeout(60); await p.mouse.up({ button: 'left' });
    await p.waitForTimeout(350);
    if (k === 3) await shot('03_attack');
  }
  await p.waitForTimeout(2000); await shot('04_result');
  console.log('quest m1_1', JSON.stringify(await ev(() => window.__AG.game.save.quests.m1_1)), 'lv', await ev(() => window.__AG.game.save.level));
  // ---- guard / parry test near a wolf
  await ev(() => { const g = window.__AG.game; const z = g.zones[2]; g.player.x = z.c[0]; g.player.z = z.c[1]; g.cam.inited = false; });
  await p.waitForTimeout(1500);
  await p.mouse.down({ button: 'right' }); await p.waitForTimeout(1800); await shot('05_guard'); await p.mouse.up({ button: 'right' });
  // ---- report quest + menus
  await ev(() => { const g = window.__AG.game; if (g.save.quests.m1_1 && g.save.quests.m1_1.state === 'ready') g.completeQuest('m1_1'); });
  await skipScenes();
  await ev(() => { window.__dbg.give(6); window.__AG.ui.menus.open('status'); });
  await p.waitForTimeout(500); await shot('06_status');
  await ev(() => { window.__AG.ui.menus.tab = 'skills'; window.__AG.ui.menus.render(); }); await p.waitForTimeout(400); await shot('07_skills');
  await ev(() => { const m = window.__AG.ui.menus; m.s.skills.sonic = 1; m.s.skills.circle = 1; m.s.skills.atk_up = 1; m.tab = 'equip'; m.render(); }); await p.waitForTimeout(400); await shot('08_equip');
  await ev(() => window.__AG.ui.menus.close());
  // ---- dungeon + boss
  await ev(() => window.__AG.game.enterDungeon()); await p.waitForTimeout(2500);
  await shot('09_dungeon');
  await ev(() => { const g = window.__AG.game; window.__dbg.give(9); const s = g.area.sanct; g.player.x = s.x; g.player.z = s.z; g.cam.inited = false; });
  await p.waitForTimeout(800); await skipScenes();
  await ev(() => { const g = window.__AG.game; const b = g.area.boss; g.player.x = b.x; g.player.z = b.z + b.d / 2 - 5; g.cam.inited = false; });
  await p.waitForTimeout(1200); await shot('10_bossintro');
  await skipScenes(); await p.waitForTimeout(2500); await shot('11_bossfight');
  // use arts a few times then finish boss
  for (const k of ['Digit1', 'Digit2']) { await p.keyboard.press(k); await p.waitForTimeout(700); }
  await shot('12_arts');
  await ev(() => { const g = window.__AG.game; g.boss.hp = 5; });
  for (let k = 0; k < 20; k++) { const dead = await ev(() => { const g = window.__AG.game; const b = g.boss; if (b.dead) return true; const a = Math.atan2(g.player.x - b.x, g.player.z - b.z); g.player.x = b.x + Math.sin(a) * (b.radius + 1.2); g.player.z = b.z + Math.cos(a) * (b.radius + 1.2); g.player.face = g.player.angleTo(b); return false; }); if (dead) break; await p.mouse.down(); await p.waitForTimeout(50); await p.mouse.up(); await p.waitForTimeout(300); }
  await p.waitForTimeout(3000); await shot('13_victory');
  await skipScenes();
  console.log('after boss', JSON.stringify(await ev(() => { const g = window.__AG.game; return { cleared: g.save.cleared, unlocked: g.save.unlocked, gear: g.save.gear.length, quests: Object.keys(g.save.quests), stairs: !!g.stairs }; })));
  // ---- next floors
  for (const n of [2, 3]) {
    await ev(() => window.__AG.game.nextFloor()); await p.waitForTimeout(2500); await skipScenes(); await p.waitForTimeout(1500);
    await shot('14_floor' + n);
    await ev(() => { const g = window.__AG.game; const z = g.zones[1]; g.player.x = z.c[0]; g.player.z = z.c[1]; g.cam.inited = false; }); await p.waitForTimeout(2500); await shot('15_floor' + n + '_field');
    await ev(() => window.__AG.game.enterDungeon()); await p.waitForTimeout(2500);
    await ev((n) => { const g = window.__AG.game; window.__dbg.give(n === 2 ? 15 : 22); const s = g.area.sanct; g.player.x = s.x; g.player.z = s.z; }, n); await p.waitForTimeout(800); await skipScenes();
    await ev(() => { const g = window.__AG.game; const b = g.area.boss; g.player.x = b.x; g.player.z = b.z + b.d / 2 - 5; }); await p.waitForTimeout(1000); await skipScenes(); await p.waitForTimeout(2500);
    await shot('16_boss' + n);
    await ev(() => { const g = window.__AG.game; g.boss.hp = 5; });
    for (let k = 0; k < 20; k++) { const dead = await ev(() => { const g = window.__AG.game; const b = g.boss; if (b.dead) return true; const a = Math.atan2(g.player.x - b.x, g.player.z - b.z); g.player.x = b.x + Math.sin(a) * (b.radius + 1.2); g.player.z = b.z + Math.cos(a) * (b.radius + 1.2); g.player.face = g.player.angleTo(b); g.player.hp = g.player.stats.maxHp; return false; }); if (dead) break; await p.mouse.down(); await p.waitForTimeout(50); await p.mouse.up(); await p.waitForTimeout(300); }
    await p.waitForTimeout(3500);
    if (n === 3) {
      await steps(10); await until(() => { const ui = window.__AG.ui; if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return !!document.querySelector('.credits'); }, 150, 300); await steps(1);
      await p.waitForTimeout(2500); await shot('17_credits');
      await ev(() => { document.querySelector('.credits').click(); }); await p.waitForTimeout(1500); await shot('18_end');
      await ev(() => { const b = document.querySelector('#crGo'); if (b) b.click(); });
    }
    await skipScenes();
  }
  console.log('final', JSON.stringify(await ev(() => { const g = window.__AG.game; return { floor: g.floorN, cleared: g.save.cleared, unlocked: g.save.unlocked, flags: g.save.flags, lv: g.save.level }; })));
  // ---- floor 4 (procedural)
  await ev(() => window.__AG.game.nextFloor()); await p.waitForTimeout(3000); await skipScenes(); await shot('19_floor4');
  console.log(errs.slice(0, 25).join('\n') || 'no errors');
  await b.close();
})();
