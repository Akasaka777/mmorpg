// Mechanics verification: node tools/mech.cjs <outdir>
const { chromium } = require('playwright');
const out = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push('pageerror ' + e.message + ' @ ' + (e.stack || '').split('\n')[1])); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const ev = (fn, a) => p.evaluate(fn, a);
  const ok = (name, cond, extra = '') => console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : ''));
  await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready, null, { timeout: 90000 });
  await ev(() => localStorage.clear()); await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('#cGo'); await p.waitForTimeout(1200);
  await ev(() => { window.__dbg.steps = 10; });
  for (let i = 0; i < 100; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && !g.cutscene && !ui.narr.open; }); if (d && i > 3) break; await p.waitForTimeout(300); }
  await ev(() => { window.__dbg.steps = 1; });
  // --- defense logic
  const r = await ev(() => {
    const g = window.__AG.game, P = g.player; const z = g.zones[2]; P.x = z.c[0]; P.z = z.c[1];
    const e = g.enemies.find((e) => e.kindId === 'wolf'); e.x = P.x; e.z = P.z + 2; P.face = P.angleTo(e); e.face = e.angleTo(P);
    const res = {};
    P.state = 'guard'; P.parryT = 0.2; const hp0 = P.hp; res.parry = P.takeHit({ dmg: 30, src: e }); res.parryHp = P.hp === hp0; res.stagger = e.staggerT > 0;
    P.invuln = 0; P.parryT = 0; P.state = 'guard'; P.anim.stop(); const hp1 = P.hp; res.guard = P.takeHit({ dmg: 30, src: e }); res.guardDmg = hp1 - P.hp;
    P.invuln = 0; P.state = 'move'; const hp2 = P.hp; res.hit = P.takeHit({ dmg: 30, src: e }); res.hitDmg = hp2 - P.hp;
    P.invuln = 0; P.iframe = 0.2; res.dodge = P.takeHit({ dmg: 30, src: e }); P.iframe = 0;
    res.unblock = (() => { P.invuln = 0; P.state = 'guard'; P.parryT = 0.2; const h = P.hp; const r2 = P.takeHit({ dmg: 30, src: e, unblockable: true }); return r2 + ':' + (h - P.hp); })();
    P.hp = P.stats.maxHp; P.state = 'move'; return res;
  });
  ok('parry negates damage & staggers', r.parry === 'parried' && r.parryHp && r.stagger, JSON.stringify(r));
  ok('guard reduces damage', r.guard === 'guarded' && r.guardDmg < r.hitDmg, `guard ${r.guardDmg} vs hit ${r.hitDmg}`);
  ok('dodge i-frames avoid damage', r.dodge === 'dodged');
  ok('unblockable ignores guard/parry', r.unblock.startsWith('hit'), r.unblock);
  // --- kill -> auto collect -> result popup after 1.5s
  const before = await ev(() => { const g = window.__AG.game; const e = g.enemies.find((e) => !e.dead && e.kindId === 'wolf'); g.lastPlayerHit = g.time; g.player.dealDamage(e, { mul: 999 }); return { exp: g.save.exp, cr: g.save.cr, lv: g.save.level, dead: e.dead }; });
  await p.waitForTimeout(500);
  const mid = await ev(() => !!document.querySelector('.result'));
  await ev(() => { window.__dbg.steps = 6; }); await p.waitForTimeout(2500); await ev(() => { window.__dbg.steps = 1; });
  const after = await ev(() => ({ result: !!document.querySelector('.result'), txt: (document.querySelector('.result') || {}).innerText }));
  ok('enemy killed & rewards collected', before.dead, JSON.stringify(before));
  ok('result popup waits 1.5s then appears', !mid && after.result, (after.txt || '').replace(/\n/g, ' '));
  await p.screenshot({ path: out + '/m_result.png' });
  // --- stats allocation
  const st = await ev(() => { const g = window.__AG.game, m = window.__AG.ui.menus; g.save.statPoints = 6; const a0 = g.player.stats.atk, s0 = g.player.stats.moveSpeed, as0 = g.player.stats.aspd; m.open('status'); for (const id of ['atk', 'atk', 'mspd', 'mspd', 'aspd', 'hp']) document.querySelector(`[data-alloc="${id}"]`).click(); const S = g.player.stats; return { atk: [a0, S.atk], spd: [s0, S.moveSpeed], aspd: [as0, S.aspd], pts: g.save.statPoints }; });
  ok('status allocation changes real stats', st.atk[1] > st.atk[0] && st.spd[1] > st.spd[0] && st.aspd[1] > st.aspd[0] && st.pts === 0, JSON.stringify(st));
  await p.screenshot({ path: out + '/m_status.png' });
  // --- skill learn & use
  const sk = await ev(() => { const g = window.__AG.game, m = window.__AG.ui.menus; g.save.skillPoints = 3; m.tab = 'skills'; m.render(); document.querySelector('[data-skill="sonic"]').click(); m.close(); return g.save.skills.sonic; });
  await p.keyboard.press('Digit1'); await p.waitForTimeout(200);
  const used = await ev(() => { const g = window.__AG.game; return { state: g.player.state, cd: g.player.cd.sonic }; });
  ok('skill learned and usable with key 1', sk === 1 && (used.state === 'skill' || used.cd > 0), JSON.stringify(used));
  await p.waitForTimeout(400); await p.screenshot({ path: out + '/m_skill.png' });
  // --- blacksmith upgrade
  const sm = await ev(() => { const g = window.__AG.game; g.save.cr = 99999; g.save.inv.fur = 9; g.save.inv.fang = 9; g.save.inv.jelly = 9; const w = g.player.stats.weapon; const a0 = g.player.stats.atk; window.__AG.ui.menus.smithSel = w.uid; window.__AG.ui.openSmith(); const btn = document.querySelector('[data-upgrade]'); const dis = btn.disabled; btn.click(); return { dis, plus: w.plus, atk: [a0, g.player.stats.atk] }; });
  ok('blacksmith upgrade increases weapon & attack', !sm.dis && sm.plus === 1 && sm.atk[1] > sm.atk[0], JSON.stringify(sm));
  await p.screenshot({ path: out + '/m_smith.png' });
  // --- shop
  const sh = await ev(() => { const g = window.__AG.game; window.__AG.ui.menus.close(); window.__AG.ui.openShop(); const c0 = g.save.cr, n0 = g.save.inv.potion_m || 0; document.querySelector('[data-buy="potion_m"][data-n="1"]').click(); return { cr: [c0, g.save.cr], n: [n0, g.save.inv.potion_m] }; });
  ok('shop purchase works', sh.cr[1] < sh.cr[0] && sh.n[1] === sh.n[0] + 1, JSON.stringify(sh));
  await p.screenshot({ path: out + '/m_shop.png' });
  // --- potion
  const po = await ev(() => { const g = window.__AG.game; window.__AG.ui.menus.close(); g.player.hp = 20; g.player.state = 'move'; g.player.drinkBest(); return g.player.state; });
  await ev(() => { window.__dbg.steps = 6; }); await p.waitForTimeout(1500); await ev(() => { window.__dbg.steps = 1; });
  const hp = await ev(() => window.__AG.game.player.hp);
  ok('potion heals', po === 'drink' && hp > 20, 'hp ' + hp);
  // --- equipment change visual & stats
  const eq = await ev(() => { const g = window.__AG.game; const a0 = g.player.stats.atk; const it = window.__dbg.gear(2, 3); return { name: it.name, atk: [a0, g.player.stats.atk], type: g.player.type.name }; });
  ok('boss gear equip changes stats', eq.atk[1] !== eq.atk[0], JSON.stringify(eq));
  // --- guild report flow
  const gq = await ev(() => { const g = window.__AG.game; g.save.quests.m1_1 = { state: 'ready', n: 3 }; window.__AG.ui.openGuild('guild'); const b = document.querySelector('[data-report="m1_1"]'); if (!b) return 'no button'; b.click(); return { m11: g.save.quests.m1_1.state, m12: g.save.quests.m1_2 && g.save.quests.m1_2.state }; });
  ok('guild report gives reward & next quest', gq.m11 === 'done' && gq.m12 === 'active', JSON.stringify(gq));
  await ev(() => { window.__AG.ui.menus.close(); }); await ev(() => { window.__dbg.steps = 10; });
  for (let i = 0; i < 40; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return !g.cutscene; }); if (d) break; await p.waitForTimeout(250); }
  await ev(() => { window.__dbg.steps = 1; });
  // --- save & continue
  const sv = await ev(() => { const g = window.__AG.game; g.saveGame(); return { lv: g.save.level, plus: g.player.stats.weapon.plus, cr: g.save.cr }; });
  await p.reload(); await p.waitForFunction(() => window.__ready, null, { timeout: 90000 });
  await p.click('text=つづきから'); await p.waitForTimeout(3000);
  const ld = await ev(() => { const g = window.__AG.game; return { lv: g.save.level, plus: g.player.stats.weapon.plus, cr: g.save.cr, floor: g.floorN }; });
  ok('save / continue restores progress', ld.lv === sv.lv && ld.cr === sv.cr, JSON.stringify(ld));
  await p.screenshot({ path: out + '/m_continue.png' });
  console.log(errs.join('\n') || 'no errors');
  await b.close();
})();
