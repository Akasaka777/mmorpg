// Full-flow automated test with screenshots (v3): node tools/flow.cjs <outdir>
// new game -> field quest -> ring menu popups -> find the tower -> open its great gate (F) and walk in -> climb every level
// by its flights of stairs -> the guardian's door (F) -> the boss fight starts on entering the arena -> the light pillar
// -> floors 2 and 3 (arriving at the exit of the tower below) the same way -> ending credits -> floor 4 (procedural)
const { chromium } = require('playwright');
const out = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(90000); // (the world is drawn without a graphics card here: loading may take half a minute)
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  const ev = (fn, a) => p.evaluate(fn, a);
  const shot = (n) => p.screenshot({ path: `${out}/f_${n}.png` });
  const steps = (n) => ev((n) => { window.__dbg.steps = n; }, n);
  const until = async (fn, max = 120, wait = 300) => { for (let i = 0; i < max; i++) { const r = await ev(fn); if (r) return true; await p.waitForTimeout(wait); } return false; };
  const skipScenes = async () => { await steps(10); await until(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && !g.cutscene && !ui.narr.open && !ui.dlg.open && !document.querySelector('.credits'); }, 200, 300); await steps(1); };
  const state = () => ev(() => { const g = window.__AG.game, A = g.area, P = g.player; return { floor: g.floorN, kind: A.kind, inTower: g.inTower, k: g.towerK, y: +P.y.toFixed(2), area: g.lastArea, tower: g.save.towers[g.floorN], ob: g.objective() && g.objective().label }; });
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
  // climb (v3.0): F opens the great gate, walk in (no loading), then walk up every flight of stairs to the top level
  const climb = async (tag) => {
    await skipScenes();
    await ev(() => { const g = window.__AG.game, L = g.area.lab, P = g.player; const dx = L.gatePos[0] - L.x, dz = L.gatePos[1] - L.z, l = Math.hypot(dx, dz); P.x = L.gatePos[0] + dx / l * 2; P.z = L.gatePos[1] + dz / l * 2; P.y = g.area.heightAt(P.x, P.z); P.face = Math.atan2(-dx, -dz); g.cam.yaw = P.face + Math.PI; g.cam.inited = false; });
    await p.waitForTimeout(600);
    const gate = await ev(async () => { const g = window.__AG.game; const t = g.findInteract(); const lbl = t && [t.label, t.prompt, t.obj.type]; if (t && t.obj.type === 'labgate') await g.interact(t); return { lbl, open: g.area.lab.gate.want, area: g.area.kind }; });
    console.log('  gate', JSON.stringify(gate));
    await p.waitForTimeout(1500);
    await ev(() => { const g = window.__AG.game, P = g.player; for (let i = 0; i < 70; i++) { P.moveBy(Math.sin(P.face) * 0.25, Math.cos(P.face) * 0.25); P.y = P.groundY(); } P.hp = P.stats.maxHp; g.cam.yaw = P.face + Math.PI; g.cam.inited = false; });
    await p.waitForTimeout(1200);
    console.log('  walked in', JSON.stringify(await state()));
    await shot(tag + '_dungeon');
    const L0 = await ev(() => window.__AG.game.area.lab.levels);
    for (let k = 0; k < L0 - 1; k++) {
      const r = await ev((k) => {
        const g = window.__AG.game, L = g.area.lab, P = g.player; const a = L.upAt(k), b = L.downAt(k + 1);
        P.x = a[0]; P.z = a[1]; P.y = L.base(k); P.hp = P.stats.maxHp; const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 0.2), ys = [];
        for (let i = 0; i < n; i++) { P.moveBy((b[0] - a[0]) / n, (b[1] - a[1]) / n); P.y = P.groundY(); if (i % 20 === 0) ys.push(+P.y.toFixed(1)); }
        P.face = Math.atan2(b[0] - a[0], b[1] - a[1]); g.cam.yaw = P.face + Math.PI; g.cam.inited = false;
        return { k, from: +L.base(k).toFixed(1), to: +P.y.toFixed(2), want: +L.base(k + 1).toFixed(2), off: +Math.hypot(P.x - b[0], P.z - b[1]).toFixed(2), ys };
      }, k);
      await p.waitForTimeout(900);
      console.log('  stairs:', JSON.stringify(r), JSON.stringify(await ev(() => [window.__AG.game.towerK, window.__AG.game.lastArea])));
    }
    console.log('  climbed', JSON.stringify(await state()));
  };
  // the guardian (v3.0): the double doors of the boss arena open with F; stepping onto the arena floor starts the fight
  const killBoss = async (n) => {
    await ev((n) => { const g = window.__AG.game; window.__dbg.give(n === 1 ? 9 : n === 2 ? 15 : 22); const s = g.area.lab.sanct, P = g.player; P.x = s.x; P.z = s.z; P.y = s.y; g.cam.inited = false; }, n);
    await p.waitForTimeout(1500); // v0.14: on floor 1 a beast stands before the doors: it has to be beaten first
    console.log('  guard', JSON.stringify(await ev(async () => { const g = window.__AG.game, id = g.floorDef.dungeon.guard, G = g.doorGuard(); if (!id) return 'none'; g.openBossDoor(); const shut = !g.area.lab.bossDoor.want; if (G) G.takeDamage(G.hp + 5, { dir: [0, 1], src: g.player }); await new Promise((q) => setTimeout(q, 1500)); return { name: G && G.name, shut, stands: g.guardStands() }; }).then((r) => { if (r !== 'none' && (!r.name || !r.shut || r.stands)) errs.push('the beast before the doors: ' + JSON.stringify(r)); return r; })));
    await p.waitForTimeout(800); await skipScenes();
    await ev(() => { const g = window.__AG.game, L = g.area.lab, P = g.player, a = L.arena; P.x = L.bdPos[0]; P.z = L.bdPos[1]; P.y = a.y; P.face = Math.atan2(a.x - P.x, a.z - P.z); g.cam.yaw = P.face + Math.PI; g.cam.inited = false; P.hp = P.stats.maxHp; });
    await p.waitForTimeout(800); await skipScenes();
    const door = await ev(async () => { const g = window.__AG.game; const t = g.findInteract(); const lbl = t && [t.label, t.prompt]; if (t && t.obj.type === 'bossdoor') await g.interact(t); return { lbl, open: g.area.lab.bossDoor.want, fight: !!g.bossFight }; });
    console.log('  boss door', JSON.stringify(door));
    await p.waitForTimeout(1500);
    await ev(() => { const g = window.__AG.game, L = g.area.lab, P = g.player, a = L.arena; const ang = Math.atan2(L.bdPos[0] - a.x, L.bdPos[1] - a.z); P.x = a.x + Math.sin(ang) * (a.r - 4); P.z = a.z + Math.cos(ang) * (a.r - 4); P.face = ang + Math.PI; g.cam.inited = false; });
    await p.waitForTimeout(1200); if (n === 1) await shot('10_bossintro');
    console.log('  fight', JSON.stringify(await ev(() => { const g = window.__AG.game; return { fight: !!g.bossFight, boss: g.boss && g.boss.name, door: g.area.lab.bossDoor.want }; })));
    await skipScenes(); await p.waitForTimeout(2500); await shot('11_boss' + n);
    if (n === 1) { for (const k of ['Digit1', 'Digit2']) { await p.keyboard.press(k); await p.waitForTimeout(700); } await shot('12_arts'); }
    await ev(() => { const g = window.__AG.game; g.boss.hp = 5; });
    for (let k = 0; k < 24; k++) { const dead = await ev(() => { const g = window.__AG.game; const b = g.boss; if (b.dead) return true; const a = Math.atan2(g.player.x - b.x, g.player.z - b.z); g.player.x = b.x + Math.sin(a) * (b.radius + 1.2); g.player.z = b.z + Math.cos(a) * (b.radius + 1.2); g.player.y = b.y; g.player.face = g.player.angleTo(b); g.player.hp = g.player.stats.maxHp; return false; }); if (dead) break; await p.mouse.down({ button: 'left' }); await p.waitForTimeout(60); await p.mouse.up({ button: 'left' }); await p.waitForTimeout(400); }
    await p.waitForTimeout(3500);
  };
  await require('./testlock.cjs')(p);
  await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready, null, { timeout: 90000 });
  await ev(() => localStorage.clear());
  await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('text=刀剣'); await p.waitForTimeout(300); await p.click('#cGo'); await p.waitForTimeout(1200);
  await skipScenes(); await p.waitForTimeout(1200);
  await shot('01_town');
  // ---- field combat (first quest: スラリム)
  await ev(() => { const g = window.__AG.game; const z = g.zones.find((z) => z.def.enemies.includes('slalim')); g.player.x = z.c[0] + 8; g.player.z = z.c[1] + 8; g.cam.inited = false; });
  await p.waitForTimeout(2500); await shot('02_field');
  for (let k = 0; k < 50; k++) {
    const done = await ev(() => { const g = window.__AG.game; const q = g.save.quests.m1_1; if (q && q.state !== 'active') return true; const e = g.enemies.filter((e) => !e.dead && e.kindId === 'slalim').sort((a, b) => a.distTo(g.player) - b.distTo(g.player))[0]; if (!e) return false; if (e.distTo(g.player) > 2.5) { const a = Math.atan2(g.player.x - e.x, g.player.z - e.z); g.player.x = e.x + Math.sin(a) * 1.8; g.player.z = e.z + Math.cos(a) * 1.8; } g.player.face = g.player.angleTo(e); return false; });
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
  console.log('after boss', JSON.stringify(await ev(() => { const g = window.__AG.game; return { cleared: g.save.cleared, unlocked: g.save.unlocked, gear: g.save.gear.map((x) => x.slot + (x.wtype ? ':' + x.wtype : '')), stairs: !!g.stairs, door: g.area.lab.bossDoor.want, ob: g.objective() && g.objective().label }; })));
  for (const n of [2, 3]) {
    // the light pillar over the guardian's arena: F climbs to the next floor, which starts at the exit of the tower below
    const lp = await ev(() => { const g = window.__AG.game, P = g.player; if (g.stairs) { P.x = g.stairs.pos[0]; P.z = g.stairs.pos[1]; P.y = g.stairs.y; } const t = g.findInteract(); return t && [t.label, t.prompt]; });
    await ev(() => { const g = window.__AG.game; const t = g.findInteract(); if (t && t.obj.type === 'stairs') g.interact(t); else g.nextFloor(); }); await p.waitForTimeout(2500); await skipScenes(); await p.waitForTimeout(1500);
    console.log('floor', n, JSON.stringify({ pillar: lp, ...(await state()), exit: await ev(() => { const g = window.__AG.game, E = g.area.exit, P = g.player; return E && { d: +Math.hypot(P.x - E.x, P.z - E.z).toFixed(1), y: +E.y.toFixed(2) }; }) }));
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
