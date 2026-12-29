// What the guardians, the area bosses and the chests give (v0.11.0.1, v0.12): node tools/drops.cjs
// with 神聖剣 (a kind no guardian drops: it once broke off the rewards), 二刀流 and an ordinary weapon the fight on floor 2 is won
// for the first time (one piece for sure) and again (hardly ever one): the clear and the way up are there, and every kind of
// weapon and armour is as likely as any other, whatever is in hand. Chests: weapons in the labyrinth's only, once in a great while.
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
  await ev(() => { const g = window.__AG.game, s = g.save; window.__dbg.give(50); g.settings.dev = true; g.dev = Object.assign(g.dev || {}, { god: true }); s.stats.str = 90; s.unlocked = 5; /* one unique skill at a time (v0.15.1) */ window.__uq = (id) => { const V = window.__dbg.v6; for (const u of V.uniquesHeld(s)) V.forgetUnique(s, u.id); return g.unlockUnique(id); }; for (let i = 0; i < 2; i++) s.gear.push(window.__dbg.lvl.genEquipment(3, 'weapon', 50, undefined, 'sword')); s.gear.push(window.__dbg.lvl.genEquipment(3, 'weapon', 50, undefined, 'spear')); });
  const KINDS = ['sword', 'dagger', 'great', 'katana', 'rapier', 'mace', 'spear', 'head', 'body', 'lower', 'hands', 'feet', 'shield'];
  for (const [hand, first, roll] of [['holy', true, 0.5], ['holy', false, 0.01], ['dual', true, 0.01], ['spear', true, 0.5], ['spear', false, 0.5]]) {
    const n0 = errs.length;
    await ev((first) => { const g = window.__AG.game, s = g.save; s.cleared = first ? [1] : [1, 2]; delete s.quests.m2_3; if (first) s.quests.m2_3 = { state: 'active', n: 0 }; g.loadFloor(2, 'town'); }, first); await talk();
    const r = await ev(async ([hand, first, roll]) => {
      const g = window.__AG.game, P = g.player, s = g.save, M = window.__AG.ui.menus, res = {}, of = (t) => s.gear.filter((x) => x.wtype === t && !x.fromTest).map((x) => x.uid);
      if (hand === 'dual' || hand === 'holy') window.__uq(hand); if (hand === 'dual') M.equipWeapons(of('sword')[0], of('sword')[1]); else M.equipWeapons(of(hand)[0], null); M.close(); res.hand = P.stats.wtype;
      const lab = g.area.lab, a = lab.arena, put = () => { P.x = a.x + 4; P.z = a.z; P.y = a.y; }; g.inTower = true; g.spawnBoss(); const B = g.boss; put(); g.startBossFight(); lab.setDoor(lab.bossDoor, false); window.__dbg.steps = 6; for (let i = 0; i < 60 && g.cutscene; i++) { await window.wait(100); put(); } window.__dbg.steps = 1;
      // (roll: what the dice say. 0.01 = a lucky one, 0.5 = an ordinary one)
      const old = g.onBossDefeated, rnd = Math.random; g.onBossDefeated = function (q) { Math.random = () => roll; try { return old.call(this, q); } finally { Math.random = rnd; delete g.onBossDefeated; } };
      const n = s.gear.length, gem = s.inv.gem || 0; try { B.takeDamage(B.hp + 10, { dir: [0, 0] }); } catch (e) { res.threw = e.message; } for (let i = 0; i < 20 && !g.stairs; i++) await window.wait(100);
      res.got = s.gear.slice(n).map((x) => x.wtype || x.slot); s.gear.slice(n).forEach((x) => { x.fromTest = true; }); res.gem = (s.inv.gem || 0) - gem; res.cleared = s.cleared.includes(2); res.stairs = !!g.stairs; res.door = !!lab.bossDoor.want; res.quest = (s.quests.m2_3 || {}).state;
      // the same reward 5000 times over: what comes out, and how often on a later win?
      const n1 = s.gear.length, count = (first, N) => { const c = {}; let tot = 0; for (let i = 0; i < N; i++) for (const x of g.bossGear(first, null, undefined)) { const k = x.wtype || x.slot; c[k] = (c[k] || 0) + 1; tot++; } s.gear.length = n1; return [c, tot]; };
      if (first) { const [c, tot] = count(true, 5000); res.n = tot; res.share = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, +(100 * v / tot).toFixed(1)])); }
      else { const D = window.__dbg.v12.DROP_RATE.again; res.want = +(100 * D * (1 + (P.stats.drop || 0))).toFixed(2); res.rate = +(100 * count(false, 20000)[1] / 20000).toFixed(2); }
      return res;
    }, [hand, first, roll]);
    r.errs = errs.slice(n0); await talk();
    ok(`${{ holy: '神聖剣', dual: '二刀流', spear: '槍' }[hand]}, ${first ? 'first win: one piece for sure' : `won again: ${roll < 0.02 ? 'a lucky roll gives one' : 'nothing to wear'}`}; the gems, the door and the way up open; no error`, r.hand === hand && r.got.length === (first || roll < 0.02 ? 1 : 0) && r.got.every((k) => KINDS.includes(k)) && r.gem === (first ? 2 : 1) && r.cleared && r.stairs && r.door && !r.threw && !r.errs.length, JSON.stringify(r));
    if (first) ok(`  ${hand} in hand: always one piece, all 13 kinds (7 weapons, 6 of armour) equally likely (7.7% each)`, r.n === 5000 && r.share && KINDS.every((k) => r.share[k] > 5.9 && r.share[k] < 9.6) && Object.keys(r.share).length === 13, JSON.stringify([r.n, r.share]));
    else ok(`  later wins: a piece about once in ${Math.round(100 / r.want)} (${r.want}% with this LUK)`, r.want >= 2 && r.want < 4 && Math.abs(r.rate - r.want) < 0.6, JSON.stringify([r.rate, r.want]));
  }
  // the area bosses of floor 1: one piece of their set the first time, then hardly ever; the gem stays
  await ev(() => { const g = window.__AG.game; g.loadFloor(1, 'town'); }); await talk();
  const ab = await ev(async () => {
    const g = window.__AG.game, s = g.save, res = {}, rnd = Math.random; s.flags.areaBossKills = {}; g.saveGame = () => {};
    const kill = (id, set, roll) => { const n = s.gear.length, gem = s.inv.gem || 0; Math.random = () => roll; try { g.onAreaBossDefeated({ fb: { id, name: id, drops: set, respawn: 1800 }, dead: true }); } finally { Math.random = rnd; } return s.gear.slice(n).map((x) => x.named).join() + '/' + ((s.inv.gem || 0) - gem); };
    res.r = [kill('green_boar', 'satyros', 0.5), kill('green_boar', 'satyros', 0.5), kill('green_boar', 'satyros', 0.01), kill('meadow_wolf', 'ratatosk', 0.5), kill('meadow_wolf', 'ratatosk', 0.5)];
    const n = s.gear.length, iv = []; for (let i = 0; i < 300; i++) iv.push(g.bossGear(true, null)[0].iv); s.gear.length = n; res.iv = Math.min(...iv); delete g.saveGame; return res;
  });
  ok('area bosses: one piece of the set at the first win, nothing on an ordinary later one, one with luck; a gem every time; a first piece is never a poor one (IV 50+)', ab.r.join() === 'satyros/1,/1,satyros/1,ratatosk/1,/1' && ab.iv >= 50, JSON.stringify(ab));
  // chests
  const ch = await ev(() => {
    const g = window.__AG.game, s = g.save, res = {}, ui = window.__AG.ui, stub = [[g.fx, 'burst'], [g.audio, 'play'], [ui, 'toast'], [ui, 'flash'], [g, 'msg'], [g, 'saveGame'], [g, 'questCheckCollect']].map(([o, k]) => { o[k] = () => {}; return [o, k]; });
    const lab = g.chests.filter((c) => c.lab), field = g.chests.filter((c) => !c.lab); res.n = [lab.length, field.length]; res.y = lab.filter((c) => Math.hypot(c.pos[0] - g.area.lab.x, c.pos[1] - g.area.lab.z) < 60).length;
    const open = (c, N) => { const n = s.gear.length, kinds = {}; for (let i = 0; i < N; i++) g.openChest(c); const got = s.gear.splice(n); for (const x of got) kinds[x.wtype || x.slot] = 1; return [+(100 * got.length / N).toFixed(2), Object.keys(kinds).sort().join()]; };
    res.lab = open(lab[0], 20000); res.field = open(field[0], 4000); res.want = +(100 * window.__dbg.v12.DROP_RATE.chest * (1 + (g.player.stats.drop || 0))).toFixed(2); for (const [o, k] of stub) delete o[k]; return res;
  });
  ok(`chests: a weapon of any kind in about one of ${Math.round(100 / ch.want)} of the labyrinth's, never in the field's`, ch.n[0] >= 3 && ch.n[1] >= 3 && ch.y === ch.n[0] && Math.abs(ch.lab[0] - ch.want) < 0.35 && ch.lab[1] === 'dagger,great,katana,mace,rapier,spear,sword' && ch.field[0] === 0, JSON.stringify(ch));
  console.log(errs.join('\n') || 'no errors'); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close();
})();
