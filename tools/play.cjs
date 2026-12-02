// Automated play test: node tools/play.cjs <outdir> [scenario]
const { chromium } = require('playwright');
const out = process.argv[2] || '.'; const scenario = process.argv[3] || 'intro';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warning') && !t.includes('GPU stall')) errs.push(m.type() + ': ' + t); });
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await p.goto('http://localhost:8080/');
  await p.waitForFunction(() => window.__ready, null, { timeout: 90000 });
  const shot = async (n) => { await p.screenshot({ path: `${out}/${scenario}_${n}.png` }); };
  const clickDialogs = async (max = 60) => { for (let i = 0; i < max; i++) { const open = await p.evaluate(() => { const ui = window.__AG.ui; return ui.dlg.open || ui.narr.open; }); const cut = await p.evaluate(() => window.__AG.game && window.__AG.game.cutscene); if (!open && !cut) return i; if (open) { await p.evaluate(() => { const ui = window.__AG.ui; if (ui.narr.open) { ui.advanceNarr(); } else { ui.advanceDialog(); ui.advanceDialog(); } }); } await p.waitForTimeout(250); } return -1; };
  await p.evaluate(() => localStorage.clear());
  await p.waitForTimeout(500);
  await p.click('text=はじめから');
  await p.waitForTimeout(800); await shot('01_create');
  await p.click('#cGo');
  await p.waitForTimeout(1500); await shot('02_prologue');
  // run through narration & opening
  for (let k = 0; k < 6; k++) { await p.evaluate(() => window.__AG.ui.advanceNarr()); await p.waitForTimeout(400); }
  await p.waitForTimeout(3500); await shot('03_opening');
  let n = await clickDialogs(80); await p.waitForTimeout(600);
  await shot('04_town');
  console.log('dialogs loop', n);
  const state = await p.evaluate(() => { const g = window.__AG.game; return { floor: g.floorN, quests: g.save.quests, hp: g.player.hp, pos: [g.player.x, g.player.z], enemies: g.enemies.length, npcs: g.npcs.length, cutscene: g.cutscene }; });
  console.log(JSON.stringify(state));
  console.log('ERRS so far:\n' + errs.slice(0, 12).join('\n'));
  if (scenario === 'intro') {
    // walk north a bit using keys
    await p.keyboard.down('KeyW'); await p.waitForTimeout(2500); await p.keyboard.up('KeyW'); await shot('05_walk');
    await p.mouse.click(640, 360); await p.waitForTimeout(300); await shot('06_attack');
    // open menu
    await p.keyboard.press('Escape'); await p.waitForTimeout(500); await shot('07_menu');
    await p.click('text=スキル'); await p.waitForTimeout(400); await shot('08_skills');
    await p.click('text=装備'); await p.waitForTimeout(400); await shot('09_equip');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  }
  console.log(errs.slice(0, 30).join('\n') || 'no errors');
  await b.close();
})();
