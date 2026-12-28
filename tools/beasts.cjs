// How the beasts of floor 1 fight (v0.14): node tools/beasts.cjs <outdir> [field,labyrinth,boar,wolf,fang]
// every monster: its named blows and its special, going round the prey, the opening after a miss; the guard before the doors;
// the three lords: their blows, the big move, what changes at 50 % and 20 %, and that a wall makes them reel.
const { chromium } = require('playwright');
const only = (process.argv[3] || '').split(',').filter(Boolean), want = (k) => !only.length || only.includes(k);
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(90000);
  const errs = []; p.on('pageerror', (e) => errs.push('pageerror ' + e.message + ' @ ' + (e.stack || '').split('\n')[1])); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const ev = (fn, a) => p.evaluate(fn, a); let fails = 0;
  const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
  const J = JSON.stringify;
  await require('./testlock.cjs')(p);
  await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready, null, { timeout: 90000 }); await ev(() => { window.__R.render = () => {}; });
  await ev(() => localStorage.clear()); await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('#cGo'); await p.waitForTimeout(1200); await ev(() => { window.__dbg.steps = 10; });
  for (let i = 0; i < 80; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && !g.cutscene && !ui.narr.open && !ui.dlg.open; }); if (d && i > 2) break; await p.waitForTimeout(200); }
  await ev(() => {
    const g = window.__AG.game, ui = window.__AG.ui, P = g.player, t = ui.toast; window.__toasts = []; ui.toast = function (s, ...a) { window.__toasts.push(s); return t.call(this, s, ...a); }; window.__dbg.give(10); g.settings.dev = true; g.dev = Object.assign(g.dev || {}, { god: true }); g.updateSpawner = () => {}; g.bossSkip = true;
    window.E = window.__dbg.f50.ENEMIES; window.wait = (ms) => new Promise((q) => setTimeout(q, ms)); window.frame = () => new Promise((q) => requestAnimationFrame(q)); window.fast = (n) => { window.__dbg.steps = n; };
    window.put = (x, z, y) => { P.x = x; P.z = z; P.y = y === undefined ? g.area.heightAt(x, z) : y; P.vx = P.vz = 0; };
    window.until = async (f, sec) => { const t0 = g.time, w0 = performance.now(); while (g.time - t0 < sec && performance.now() - w0 < 40000) { const v = f(); if (v) return v; await frame(); } return null; }; // (seconds of the game)
    window.clearMobs = () => { for (const e of g.enemies) { e.dead = true; e.remove = true; } };
    window.said = []; const pop = g.popText; g.popText = function (e, s, k, ...a) { if (['art', 'bigart', 'break'].includes(k)) window.said.push([e, s]); return pop.call(this, e, s, k, ...a); };
    // follow one beast (or a few of a kind) until done() or sec seconds have passed: its blows, states, openings
    window.study = async (es, sec, each, done) => {
      const R = { blows: {}, st: {}, dist: [], turn: 0, open: 0, lift: 0, name: es[0].name, said: {} }, n0 = window.said.length; let la = null; const t0 = g.time, w0 = performance.now();
      while (g.time - t0 < sec && performance.now() - w0 < 40000 && !(done && done(R))) {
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

  // ---------------------------------------------------------------- the data
  const dt = await ev(() => { const W = { grass_rabbit: '前歯と後ろ足/短い体当たり,向きを変えての一撃/草隠れ跳び', horn_rat: '額の小さな角/向きを変えての一撃,小さく跳んで襲う/角突き走り', slalim: '粘る体/体当たり,体を伸ばす打撃/ぷるぷる弾み', leaf_wasp: '葉の形の羽と針/急降下の一撃,すれ違いざまの体当たり/葉隠れ針', bite_wolf: '牙/小さく跳んで襲う,短い体当たり/食らいつき', dart_mole: '泥の付いた爪/短い体当たり,向きを変えての一撃/天井掘り', ritter_pup: '小さな牙/向きを変えての一撃,小さく跳んで襲う/兄弟噛み', den_wolf: '泥まみれの牙/小さく跳んで襲う,短い体当たり/寝床守り', barrow_rat: '前歯/短い体当たり,向きを変えての一撃/横穴抜け', fang_guard: '二本の長い牙/向きを変えての一撃,小さく跳んで襲う,短い体当たり/王の露払い' }; const bad = []; for (const k in W) { const e = E[k], s = e && [e.info[0], e.attacks.filter((a) => a.label).map((a) => a.label).join(), e.info[1]].join('/'); if (s !== W[k]) bad.push(k + ':' + s); }
    const f = window.__dbg.lvl.getFloor(1); const s = window.__AG.game.save; for (const k in W) s.kills[k] = 1; window.__AG.ui.menus.openRoyal('codex'); const T = document.querySelector('#modal').textContent; window.__AG.ui.menus.close(); return { bad, dun: f.dungeon.enemies.map((k) => E[k].name).join(), guard: E[f.dungeon.guard].name, codex: ['ぷるぷる弾み', '高く跳ねてのしかかる', '着地して体がつぶれた時', '二本の長い牙', '第1層'].every((q) => T.includes(q)) && !T.includes('子狼') }; });
  ok('ten monsters with the weapons, blows and specials asked for; five of them in the labyrinth; the 図鑑 tells about them', !dt.bad.length && dt.dun === 'ダート・モール,リッター・パップ,デン・ウルフ,バロウ・ラット' && dt.guard === 'ファング・ガード' && dt.codex, J(dt));

  // ---------------------------------------------------------------- the plains
  if (want('field')) {
    const f = await ev(async () => {
      const g = window.__AG.game, P = g.player, z = g.zones.find((q) => q.tier === 0), out = {}, O = [z.c[0], z.c[1]]; put(...O); clearMobs(); await wait(200); fast(5);
      const mk = (id, n = 1, d = 8) => { clearMobs(); put(...O); const es = []; for (let i = 0; i < n; i++) { const e = g.spawnEnemy(E[id], 3, O[0] + d + (i % 2) * 5, O[1] + (i - (n - 1) / 2) * 4, { id }); e.maxHp = e.hp = 1e6; e.home = [...O]; es.push(e); } es.forEach((e) => e.aggro()); return es; };
      const all = (id) => (R) => Object.keys(R.blows).length >= E[id].attacks.length && R.open > 0 && R.turn > 3;
      // now and then the prey steps aside, so that a blow meets nobody
      const dodge = () => { let n = 0, m = null; return (e) => { if (e.state === 'active' && e.cur !== m) { m = e.cur; if (n++ % 2) { P.x += Math.cos(e.face) * 2.6; P.z -= Math.sin(e.face) * 2.6; } } else if (e.state === 'chase') { m = null; if (Math.hypot(P.x - O[0], P.z - O[1]) > 7) put(...O); } }; };
      for (const id of ['grass_rabbit', 'horn_rat', 'bite_wolf']) { const [e] = mk(id); out[id] = await study([e], 70, dodge(), all(id)); }
      { const es = mk('slalim', 3, 9), gap = () => { let s = 0; for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) s += es[i].distTo(es[j]); return s / 3; }, g0 = gap(); const t0 = g.time, d0 = es[1].distTo(P); await until(() => es[1].distTo(P) < 4.2, 20); const R = out.slalim = { gap: [+g0.toFixed(1), +gap().toFixed(1)], pace: +((d0 - es[1].distTo(P)) / (g.time - t0)).toFixed(2) }; Object.assign(R, await study(es, 60, (e) => { if (es.some((q) => q.flatT > 0)) R.flat = 1; }, all('slalim'))); }
      { const [e] = mk('leaf_wasp'); let high = 0, low = 0; const a = await study([e], 80, (q) => { if (q.state === 'chase' && q.lift > 2 && !P.inReach(q)) high++; if (q.openT > 0 && q.lift < 1 && P.inReach(q)) low++; }, (R) => Object.keys(R.blows).length >= 2 && low > 2 && high > 5); out.leaf_wasp = Object.assign(a, { high, low }); }
      { clearMobs(); const e = g.spawnEnemy(E.leaf_wasp, 3, O[0] + 9, O[1], { id: 'leaf_wasp', leaf: true }); put(...O); await wait(300); const R = out.leaf = { lurk: e.state === 'lurk', leaf: !!(e.leaf && e.leaf.visible), body: !!e.hidden, near: g.nearestEnemy(P, 30) === e }; put(e.x + 2, e.z); await until(() => e.cur, 4); R.sting = e.cur && e.cur.anim; R.gone = !e.leaf.visible && !e.hidden; }
      // in the grass: the rabbit slips into it and kicks out of it
      { const T = g.area.tall, q = T.patches.filter((p) => p.n > 60 && !g.area.isTown(p.c[0], p.c[1]) && p.zone >= 0).sort((a, b) => b.r - a.r)[0]; clearMobs(); put(q.c[0] + q.r + 1.5, q.c[1]); const e = g.spawnEnemy(E.grass_rabbit, 3, q.c[0] + q.r + 4, q.c[1] + 2, { id: 'grass_rabbit' }); e.maxHp = e.hp = 1e6; e.home = [...q.c]; e.aggro(); const R = out.hide = {}; await until(() => { if (e.cds[2] === undefined || e.cds[2] < 7) e.cds[2] = 0; if (e.state === 'lurk' && e.hide && e.hide.kind === 'grass') { R.in = +T.at(e.x, e.z).toFixed(2); R.near = g.nearestEnemy(P, 30) === e; } return R.in !== undefined && e.cur && e.cur.anim === 'q_kick'; }, 60); R.kick = !!(e.cur && e.cur.anim === 'q_kick'); }
      // the bite that hangs on
      { const [e] = mk('bite_wolf'); g.dev.god = false; P.stats.maxHp && (P.hp = P.stats.maxHp); const R = out.latch = {}; await until(() => { P.hp = P.stats.maxHp; for (const i of [0, 1]) e.cds[i] = 9; if (e.state === 'latch') { R.on = 1; R.slow = P.slowK; } return R.on && P.slowT > 0.1; }, 50); e.takeDamage(1, { dir: [0, 1], src: P }); R.off = e.state !== 'latch'; await until(() => !(P.slowT > 0), 6); R.over = !(P.slowT > 0); g.dev.god = true; }
      out.want = Object.fromEntries(['grass_rabbit', 'horn_rat', 'bite_wolf', 'slalim'].map((k) => [k, promised(k)])); clearMobs(); fast(1); return out; });
    for (const k of ['grass_rabbit', 'horn_rat', 'bite_wolf']) ok(`${f[k].name}: its three blows; it goes round its prey; after a miss it has to turn about (the opening)`, f[k].blows_ === f.want[k] && f[k].turn >= 3 && f[k].mid > 1.8 && f[k].mid < 6 && f[k].open > 0 && f[k].states.includes('reface'), J(f[k]));
    ok('スラリム: slow hops, drawing together on the way; tackle, stretched blow, high bounce; flat on landing (the opening)', f.slalim.blows_ === f.want.slalim && f.slalim.gap[1] < f.slalim.gap[0] - 1 && f.slalim.pace < 3 && f.slalim.flat && f.slalim.lift > 2.5, J(f.slalim));
    ok('リーフ・ワスプ: circles overhead out of reach, comes down with a dive or a passing ram, and can be struck right after', f.leaf_wasp.blows_.includes('すれ違いざまの体当たり') && f.leaf_wasp.blows_.includes('急降下の一撃') && f.leaf_wasp.high > 5 && f.leaf_wasp.low > 2, J(f.leaf_wasp));
    ok('葉隠れ針: a leaf until somebody comes near, then it stings', f.leaf.lurk && f.leaf.leaf && f.leaf.body && !f.leaf.near && f.leaf.sting === 'f_sting' && f.leaf.gone, J(f.leaf));
    ok('草隠れ跳び: the rabbit slips into the tall grass and leaps out with a kick', f.hide.in > 0.5 && !f.hide.near && f.hide.kick, J(f.hide));
    ok('食らいつき: the wolf hangs on to a leg and slows its prey; a blow gets it off', f.latch.on && f.latch.slow === 0.5 && f.latch.off && f.latch.over, J(f.latch));
  }

  // ---------------------------------------------------------------- the labyrinth
  if (want('labyrinth')) {
    const l = await ev(async () => {
      const g = window.__AG.game, P = g.player, lab = g.area.lab, C = g.area.col, out = {}, all = g.towerPosts(lab, g.floorDef), stand = { id: 'fang_guard', sp: { k: 99 }, e: null, deadAt: -1e9, wait: 900 }; clearMobs(); g.towerMobs = [stand];
      const open = (s, r) => { for (let i = 0; i < 30; i++) { const a = i * 0.9, q = r + (i % 3) * 0.7, x = s.x + Math.sin(a) * q, z = s.z + Math.cos(a) * q, [rx, rz] = C.resolve(x, z, 0.5, s.y); if (Math.hypot(rx - x, rz - z) < 0.05 && !C.walled(x, s.y + 1, z, s.x, s.y + 1, s.z)) return [x, z]; } return [s.x, s.z]; };
      out.kinds = [...new Set(all.map((s) => s.id))].sort().join(); out.room = Math.min(...all.map((s) => Math.min(99, ...lab.chests.filter((c) => Math.abs(c[2] - s.sp.y) < 1).map((c) => Math.hypot(c[0] - s.sp.x, c[1] - s.sp.z) - (s.id === 'den_wolf' ? 0.8 : 0)))));
      const go = async (id) => { const s = all.find((q) => q.id === id), q = open(s.sp, 4.5); clearMobs(); g.towerMobs = [stand]; put(q[0], q[1], s.sp.y); await wait(250); s.e = null; s.deadAt = -1e9; g.towerMobs = id === 'fang_guard' ? [s] : [s, stand]; await until(() => s.e, 6); fast(5); for (const e of s.kin) { e.maxHp = e.hp = 1e6; } return [s, s.kin, () => put(P.x + (q[0] - P.x) * 0.3, P.z + (q[1] - P.z) * 0.3, s.sp.y)]; };
      { const [, es, stay] = await go('dart_mole'); es[0].aggro(); let clods = 0, gone = 0, top = 0; out.mole = await study(es, 60, (e) => { stay(); clods = Math.max(clods, g.hazards.filter((h) => h.fall && h.src === e).length); if (e.gone) gone = 1; if (e.state === 'drop') top = Math.max(top, e.lift); }, (R) => Object.keys(R.blows).length >= 2 && top > 0); Object.assign(out.mole, { clods, gone, top: +top.toFixed(1) }); }
      { const [, es, stay] = await go('ritter_pup'); es[0].aggro(); let three = 0; out.pups = await study(es, 50, () => { stay(); three = Math.max(three, es.filter((e) => (e.state === 'windup' || e.state === 'active' || e.state === 'latch') && e.cur && e.cur.anim === 'q_snatch').length); }, (R) => Object.keys(R.blows).length >= 3 && three === 3); Object.assign(out.pups, { n: es.length, three }); }
      { const [s, es, stay] = await go('den_wolf'); es[0].aggro(); out.den = await study(es, 40, stay, (R) => Object.keys(R.blows).length >= 2); const e = es[0]; out.den.near = e.windMul; out.den.mesh = Object.keys(lab.dens || {}).length > 0; e.home = [s.sp.x + 60, s.sp.z]; await until(() => e.windMul === 1, 2); out.den.far = e.windMul; }
      { const [, es, stay] = await go('barrow_rat'); es[0].aggro(); let way = 0; const was = {}; out.rat = await study(es, 70, (e) => { stay(); if (e.state === 'lurk' && e.hide && e.hide.kind === 'hole') { was.a = was.a || [e.x, e.z]; if (e.hide.warn) way = Math.max(way, Math.hypot(e.x - was.a[0], e.z - was.a[1])); was.eyes = was.eyes || e.hide.out.glow.visible; } else was.a = null; }, (R) => Object.keys(R.blows).length >= 3 && way > 1); Object.assign(out.rat, { way: +way.toFixed(1), eyes: was.eyes, holes: (lab.holes || []).length }); }
      { const [s, es, stay] = await go('fang_guard'); const e = es[0]; g.allyReady = true; const R = out.guard = { at: +Math.hypot(e.x - lab.bdPos[0], e.z - lab.bdPos[1]).toFixed(1) }; window.__toasts.length = 0; g.openBossDoor(); R.shut = !lab.bossDoor.want && window.__toasts.some((q) => q.includes('ファング・ガード'));
        { const at = [e.x, e.z], a = lab.arena, u = [lab.bdPos[0] - a.x, lab.bdPos[1] - a.z], l = Math.hypot(...u); e.x += u[0] / l * 30; e.z += u[1] / l * 30; g.openBossDoor(); R.lured = !lab.bossDoor.want; [e.x, e.z] = at; }
        { const a = lab.arena, u = [lab.bdPos[0] - a.x, lab.bdPos[1] - a.z], was = [P.x, P.z, P.y]; put(a.x + u[0] * 0.7, a.z + u[1] * 0.7, a.y); g.openBossDoor(); R.out = !!lab.bossDoor.want && !!g.doorGuard(); lab.setDoor(lab.bossDoor, false); put(...was); }
        // (it may have seen its prey and howled while the doors were tried: the fight begins anew here)
        R.early = e.calls || 0; for (const o of g.enemies) if (o.leader === e) { o.dead = o.remove = true; } e.calls = 0; for (const k in e.cds) e.cds[k] = 0; e.aggro(); let pack = 0; const st = await study(es, 80, () => { stay(); pack = Math.max(pack, g.enemies.filter((o) => o.leader === e && !o.dead).length); }, (q) => Object.keys(q.blows).length >= 5); Object.assign(R, st, { pack });
        for (const o of g.enemies) if (o !== e) { o.dead = o.remove = true; } e.hp = 1; e.takeDamage(5, { dir: [0, 1], src: P }); await until(() => !g.guardStands(), 3); R.beaten = !g.guardStands(); g.openBossDoor(); R.opens = lab.bossDoor.want; lab.setDoor(lab.bossDoor, false); await wait(200); R.wait = s.wait; }
      out.want = Object.fromEntries(['ritter_pup', 'barrow_rat', 'dart_mole', 'den_wolf'].map((k) => [k, E[k].attacks.filter((a) => a.label).map((a) => a.label)])); clearMobs(); g.towerMobs = [stand]; fast(1); return out; });
    const has = (r, L) => L.every((q) => r.blows_.includes(q));
    ok('the labyrinth is home to the five new monsters; none of them sits in a chest', l.kinds === 'barrow_rat,dart_mole,den_wolf,fang_guard,ritter_pup' && l.room > 1.4, J([l.kinds, +l.room.toFixed(1)]));
    ok('ダート・モール: its two blows; 天井掘り: digs itself in, three clods fall, it drops from the ceiling', has(l.mole, l.want.dart_mole) && l.mole.said['天井掘り'] >= 1 && l.mole.clods === 3 && l.mole.gone && l.mole.top > 3, J(l.mole));
    ok('リッター・パップ: three together; 兄弟噛み: all three bite at the same time', has(l.pups, l.want.ritter_pup) && l.pups.n === 3 && l.pups.three === 3 && l.pups.said['兄弟噛み'] >= 1, J(l.pups));
    ok('デン・ウルフ: its two blows; 寝床守り: quicker near its den, not away from it', has(l.den, l.want.den_wolf) && l.den.near < 0.7 && l.den.far === 1 && l.den.mesh, J(l.den));
    ok('バロウ・ラット: its two blows; 横穴抜け: in by one hole, out by another', has(l.rat, l.want.barrow_rat) && l.rat.said['横穴抜け'] >= 1 && l.rat.way > 1 && l.rat.eyes, J(l.rat));
    ok('ファング・ガード: before the doors, which stay shut while it lives wherever it was lured to (but let out whoever is inside); three blows; 王の露払い: howls, two wolves come, it leaps first', l.guard.at < 3 && l.guard.shut && l.guard.lured && l.guard.out && l.guard.pack === 2 && has(l.guard, ['向きを変えての一撃', '小さく跳んで襲う', '短い体当たり', '王の露払い', '先頭の跳びかかり']) && l.guard.beaten && l.guard.opens, J(l.guard));
  }

  // ---------------------------------------------------------------- the three lords
  const LORDS = { boar: ['green_boar', ['低く構えて突進', '前足の2連ひっかき', '跳びかかり'], '草原突進'], wolf: ['meadow_wolf', ['前足の2連ひっかき', '跳びかかり', '後ろ足の蹴り上げ'], '群狼の遠吠え'], fang: ['galvorg', ['跳びかかり', '後ろ足の蹴り上げ', 'その場で体を回す体当たり'], '牙嵐'] };
  for (const k in LORDS) { if (!want(k)) continue; const [id, blows, big] = LORDS[k];
    const r = await ev(async ([id, blows, big]) => {
      const g = window.__AG.game, P = g.player, A = g.area, out = {}; let B, home, R; clearMobs(); g.towerMobs = [];
      if (id === 'galvorg') { const a = A.lab.arena; g.inTower = true; g.bossSkip = false; g.save.flags.door1 = true; g.spawnBoss(); B = g.boss; put(a.x + 6, a.z, a.y); g.startBossFight(); fast(5); await until(() => !g.cutscene && B.state !== 'dormant', 12); home = [a.x, a.z, a.y]; R = 24; out.beds = A.lab.tall ? A.lab.tall.patches.length : 0; }
      else { const L = A.lairs.find((l) => l.def === (id === 'green_boar' ? 4 : 5)), z = g.zones.find((q) => q.ground === L); put(L.c[0] + Math.sin(L.ga) * (L.r + 9), L.c[1] + Math.cos(L.ga) * (L.r + 9)); if (!g.areaBossOf(z)) g.spawnAreaBoss(z); const AB = g.areaBossOf(z); B = AB.boss; put(AB.home[0] + 10, AB.home[1]); fast(5); await until(() => AB.fight && B.state !== 'dormant', 12); home = [...AB.home]; R = 40; }
      out.name = B.name; const y = home[2], M = B.moves, st = (ang, r) => put(home[0] + Math.sin(ang) * r, home[1] + Math.cos(ang) * r, y); let a0 = 0;
      const count = () => { const c = { t: [], big: [], run: 1, runs: [] }; let last = null; return [c, (e) => { if (e.state === 'windup' && e.cur && e.cur !== last) { last = e.cur; if (last.big && last.name === big) c.big.push(g.time); } if (e.state !== 'windup' && e.state !== 'active') last = null; }]; };
      const roam = () => { // (the prey keeps after it, some 5 to 8 m off, and stays on the open floor)
        a0 += 0.02; const q = 6.5 + 1.5 * Math.sin(a0 * 3); let x = B.x + Math.sin(a0) * q - home[0], z = B.z + Math.cos(a0) * q - home[1]; const d = Math.hypot(x, z), m = R - 6; if (d > m) { x *= m / d; z *= m / d; } put(P.x + (home[0] + x - P.x) * 0.2, P.z + (home[1] + z - P.z) * 0.2, y); };
      const kill = () => { for (const o of g.enemies) if (o.leader === B && !o.dead) { o.dead = o.remove = true; } };
      // phase 1: the three blows and the big move
      { const [c, see] = count(); let cubs = 0, prey = 0; out.p1 = await study([B], 80, (e) => { roam(); see(e); cubs = Math.max(cubs, g.enemies.filter((o) => o.leader === B && !o.dead).length); if (B.prey) prey = 1; }, (q) => blows.every((k) => q.blows[k]) && c.big.length); out.p1.bigs = c.big.length; out.p1.cubs = cubs; out.p1.prey = prey; out.every1 = 0; }
      out.phase = [B.phase]; out.way = [B.windMul];
      // half its HP
      kill(); B.hp = B.maxHp * 0.45; let gone = 0, back = 0; { const [c, see] = count(); let run = 0, runs = [], prev = null, tEnd = 0; out.p2 = await study([B], 60, (e) => { roam(); see(e); if (id === 'meadow_wolf') kill(); if (e.gone) { gone = 1; prev = 'gone'; } if (prev === 'gone' && !e.gone && e.cur) { const d = Math.abs(Math.atan2(Math.sin(P.angleTo(e) - P.face), Math.cos(P.angleTo(e) - P.face))); back = Math.max(back, d); prev = null; } if (e.linked) runs.push(1); }, () => c.big.length >= 2 && (id !== 'galvorg' || gone)); out.p2.gap = c.big.length > 1 ? +(c.big[1] - c.big[0]).toFixed(1) : null; out.p2.more = runs.length; void run; void tEnd; }
      Object.assign(out.p2, { gone, back: +back.toFixed(1) }); out.phase.push(B.phase); out.way.push(B.windMul);
      // a fifth of its HP
      B.hp = B.maxHp * 0.15; let chain = 0, best = 0; const ends = (e) => { if (e.cur && /^q_(bite|snatch)$/.test(e.cur.anim) && e.state === 'windup' && e.wt < 0.12) { if (!e._w) { chain++; best = Math.max(best, chain); e._w = 1; } } else e._w = 0; if (e.cur && !/^q_(bite|snatch)$/.test(e.cur.anim) || e.state === 'slip') chain = 0; };
      if (id === 'galvorg') { fast(1); await until(() => B.phase === 3, 20); const n = B.queue; void n; fast(2); let q0 = 0; out.p3 = await study([B], 45, (e) => { roam(); ends(e); if (e.queue.length > q0 && e.cur && e.cur.bites) q0 = e.queue.length; }, () => q0 > 0); out.p3.bites = q0 + 1; fast(5); } out.phase.push(B.phase); out.way.push(B.windMul);
      // with its prey's back to the wall, and the prey stepping aside
      B.hp = B.maxHp * 0.9; B.phase = 1; B.windMul = B.recMul = 1; B.queue = []; B.turns = 1; let side = 0; out.reel = 0; out.felled = 0;
      const again = await until(() => { if (B.staggerT > 0 && B.felled) { out.reel = Math.max(out.reel, B.staggerT); return true; } const dod = B.state === 'active' && B.cur && (B.cur.charge || B.leapTo); if (B.state === 'windup' && B.wt < 0.1) side = 0; if (dod) side = 1; st(1.2 + (side ? 6 / R : 0), R - 1.7); if (id !== 'green_boar') B.bigT = 9; else if (B.state === 'chase') B.bigT = 0; return false; }, 60); out.wall = !!again; out.reel = +out.reel.toFixed(1);
      // 牙嵐 with others at the player's side: all three in turn, the shockwave at the end
      if (id === 'galvorg') { B.staggerT = 0; B.state = 'chase'; B.felled = false; const was = g.save.party; g.save.party = ['yukito', 'mina']; g.spawnParty(); const pl = [...g.party]; out.party = pl.length; const hits = [0, 0]; pl.forEach((c, i) => { const t = c.takeHit; c.takeHit = function (q) { hits[i]++; return t.call(this, q); }; }); st(0, 8); B.bigT = 0; B.turns = 1; B.linked = false; B.more = 0; const seen = []; let ring = 0; await until(() => { st(0, 8); if (B.prey && seen[seen.length - 1] !== B.prey) seen.push(B.prey); if (g.hazards.some((h) => h.type === 'ring' && h.src === B)) ring = 1; return ring; }, 40); out.storm = { marks: seen.length, all: new Set(seen).size, ring, hits }; g.save.party = was; }
      out.alive = !B.dead; clearMobs(); fast(1); return out; }, [id, blows, big]);
    ok(`${r.name}: its three blows and ${big}`, blows.every((q) => r.p1.blows[q]) && r.p1.bigs >= 1 && (k !== 'wolf' || (r.p1.cubs === 3 && r.p1.prey)), J(r.p1));
    if (k === 'fang') { ok(`${r.name} at 50 %: into the grass and out of it behind its prey`, r.beds >= 6 && r.phase[1] === 2 && r.p2.gone && r.p2.back > 1.2, J({ beds: r.beds, phase: r.phase, ...r.p2 })); ok(`${r.name} at 20 %: its howl quickens its blows, five bites in a row`, r.phase[2] === 3 && r.way[2] < 0.7 && r.way[1] === 1 && r.p3.bites === 5, J({ way: r.way, ...r.p3 })); ok('牙嵐: the player and two others in turn, a shockwave at the last landing', r.party === 2 && r.storm.all === 3 && r.storm.ring && r.storm.hits.some((n) => n > 0), J(r.storm)); }
    else ok(`${r.name} at 50 %: ${big} comes round sooner, one blow more in every turn`, r.phase[0] === 1 && r.phase[1] === 2 && r.phase[2] === 2 && r.p2.gap !== null && r.p2.gap < (k === 'boar' ? 15.5 : 22) && r.p2.more > 0, J({ phase: r.phase, ...r.p2 }));
    ok(`${r.name}: made to run into a wall it reels for some seconds`, r.wall && r.reel > 1.5, J({ wall: r.wall, reel: r.reel }));
  }
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | ')); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
