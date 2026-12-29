// What came with v0.12: node tools/habit.cjs [outdir]
// the finer volumes, the walls (no names, no blows, no arrows through them, for either side), 体術 (the martial arts: any
// weapon, no wear) and 慣れ (bosses get used to the weapon they are fought with: alone quickly, in company hardly).
const { chromium } = require('playwright');
const out = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(90000);
  const errs = []; p.on('pageerror', (e) => errs.push('pageerror ' + e.message + ' @ ' + (e.stack || '').split('\n')[1])); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  const ev = (fn, a) => p.evaluate(fn, a); let fails = 0;
  const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
  const talk = async () => { for (let i = 0; i < 80; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && !g.cutscene && !ui.narr.open && !ui.dlg.open; }); if (d && i > 2) break; await p.waitForTimeout(120); } };
  await require('./testlock.cjs')(p);
  const draw = (on) => ev((on) => { const R = window.__R; if (!R.__r) { R.__r = R.render; } R.render = on ? R.__r : () => {}; }, on); // (the rules need no drawing)
  await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready, null, { timeout: 90000 }); await draw(false);
  await ev(() => localStorage.clear()); await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('#cGo'); await p.waitForTimeout(1200);
  await ev(() => { window.__dbg.steps = 10; }); await talk();
  await ev(() => { const g = window.__AG.game, ui = window.__AG.ui, t = ui.toast; window.__toasts = []; ui.toast = function (s, ...a) { window.__toasts.push(s); return t.call(this, s, ...a); };
    window.wait = (ms) => new Promise((q) => setTimeout(q, ms)); window.until = async (f, ms) => { const t0 = performance.now(); while (performance.now() - t0 < ms) { const v = f(); if (v) return v; await window.wait(40); } return null; };
    window.__dbg.give(40); g.save.unlocked = 5; g.settings.dev = true; g.dev = Object.assign(g.dev || {}, { god: true }); });

  // --- volumes: 1 % steps, by the buttons and the slider, shown and kept
  const vol = await ev(async () => {
    const g = window.__AG.game, M = window.__AG.ui.menus, res = {}, q = (s) => document.querySelector(s), au = g.audio, set = au.setVolumes, seen = []; au.setVolumes = function (a, c) { seen.push([a, c]); return set.call(this, a, c); };
    g.settings.bgm = 0.5; g.settings.sfx = 0.98; M.sysTab = 'settings'; M.openPopup('system', true); const lab = (k) => q(`[data-vv="${k}"]`).textContent, click = (k, by) => { const e = q(`[data-vol="${k}"][data-by="${by}"]`); e.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true })); e.dispatchEvent(new PointerEvent('pointerup', { button: 0, bubbles: true })); };
    res.step = [...document.querySelectorAll('[data-range="bgm"], [data-range="sfx"]')].map((e) => e.step).join(); res.a = lab('bgm'); click('bgm', 1); res.b = lab('bgm') + g.settings.bgm; click('bgm', -1); click('bgm', -1); res.c = lab('bgm') + g.settings.bgm;
    for (let i = 0; i < 4; i++) click('sfx', 1); res.top = lab('sfx') + g.settings.sfx; const r = q('[data-range="bgm"]'); r.value = 0.37; r.dispatchEvent(new Event('input', { bubbles: true })); res.s = lab('bgm') + g.settings.bgm; res.audio = seen[seen.length - 1].join(); res.saved = JSON.parse(localStorage.getItem('ars-gladii-settings')).bgm;
    const e = q('[data-vol="bgm"][data-by="-1"]'); e.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true })); await window.wait(900); e.dispatchEvent(new PointerEvent('pointerup', { button: 0, bubbles: true })); const v = g.settings.bgm; await window.wait(200); res.held = v < 0.33 && g.settings.bgm === v; M.close(); return res;
  });
  ok('volumes: 1% steps for BGM and SE with －/＋ (held down: on and on) and the slider; the value is shown, heard at once and kept', vol.step === '0.01,0.01' && vol.a === '50%' && vol.b === '51%0.51' && vol.c === '49%0.49' && vol.top === '100%1' && vol.s === '37%0.37' && vol.audio === '0.37,1' && vol.saved === 0.37 && vol.held, JSON.stringify(vol));

  // --- walls: the labyrinth of floor 2, a wall with room on both sides
  await ev(() => { window.__AG.game.loadFloor(2, 'town'); }); await talk();
  const wl = await ev(async () => {
    const g = window.__AG.game, P = g.player, A = g.area, col = A.col, lab = A.lab, res = {}; window.__dbg.steps = 1; const E = window.__dbg.f50.ENEMIES; g.dev.god = false; g.updateTowerMobs = () => {}; g.towerMobs = [];
    const free = (x, z, y) => { const [rx, rz] = col.resolve(x, z, 0.5, y); return Math.hypot(rx - x, rz - z) < 0.01 && Math.abs(A.heightAt(x, z, y) - y) < 0.05; }, W = [];
    for (const o of col.camBoxes) { if (Math.abs(o.h - 9.4) > 0.01 || Math.hypot(o.x - lab.x, o.z - lab.z) > 42) continue; const long = Math.max(o.hx, o.hz); if (long < 2.4 || Math.min(o.hx, o.hz) > 0.6) continue; const n = o.hx < o.hz ? [o.c, o.s] : [-o.s, o.c], y = o.y0; if (free(o.x + n[0] * 1.5, o.z + n[1] * 1.5, y) && free(o.x - n[0] * 1.5, o.z - n[1] * 1.5, y)) W.push({ o, n, y }); }
    res.walls = W.length; const w = W[0], at = (k) => [w.o.x + w.n[0] * k, w.o.z + w.n[1] * k]; g.inTower = true;
    const place = (e, k) => { [e.x, e.z] = at(k); e.y = w.y; e.vx = e.vz = 0; }, clear = () => { for (const e of g.enemies) { e.dead = true; e.remove = true; } g.projectiles.forEach((q) => q.dispose()); g.projectiles = []; };
    const spawn = (id, k) => { const [x, z] = at(k), e = g.spawnEnemy(E[id], 5, x, z, { id, y: w.y }); place(e, k); return e; };
    const tick = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(); g.update(0.05); } };
    clear(); tick(2); g.towerMobs = []; place(P, 1.4); P.face = Math.atan2(-w.n[0], -w.n[1]);
    // the sight itself
    let bad = 0; for (const q of W) { const a = { x: q.o.x + q.n[0] * 1.5, z: q.o.z + q.n[1] * 1.5, y: q.y, height: 1.7 }, c = { x: q.o.x - q.n[0] * 1.5, z: q.o.z - q.n[1] * 1.5, y: q.y, height: 1.4 }, d = { x: a.x + q.n[1] * 1.2, z: a.z - q.n[0] * 1.2, y: q.y, height: 1.4 }; if (g.clearLine(a, c)) bad++; if (!g.clearLine(a, d)) bad += 100; } res.sight = bad;
    // a monster on the far side: it does not notice, strike or get struck; its tag is not drawn
    const melee = ['wolf', 'boar', 'bandit', 'skeleton', 'goblin', 'sentinel', 'slime'].find((k) => E[k] && !E[k].keep) || Object.keys(E).find((k) => !E[k].keep && E[k].attacks); res.id = melee;
    let e = spawn(melee, -1.4); P.hp = P.stats.maxHp; tick(40, () => { place(P, 1.4); if (e.state === 'idle') place(e, -1.4); }); res.idle = e.state === 'idle' || e.state === 'wander'; e.aggro(); const hp0 = P.hp; let struck = 0; tick(50, () => { place(P, 1.4); place(e, -1.4); e.atkCd = 0; if (e.state !== 'chase') struck++; }); res.noAttack = struck; res.hurt = hp0 - P.hp;
    const eh = e.hp; P.face = P.angleTo(e); P.hitSet.clear(); const n1 = P.meleeHit({ mul: 1, arc: 360, range: 5 }); res.myHit = [n1, eh - e.hp]; res.aim = !!P.autoAim(6); res.near = !!g.nearestEnemy(P, 8);
    const cam = g.R.camera.position.clone(); g.R.camera.position.set(P.x + w.n[0] * 0.5, w.y + 2.5, P.z + w.n[1] * 0.5); const tag = (q) => { q._hidT = 0; return !g.hiddenFromCam(q); }; res.tagFar = tag(e); place(e, 1.4 + 2); res.tagNear = tag(e); g.R.camera.position.copy(cam);
    // it comes round the wall instead of waiting behind it
    res.round = []; const R = W.filter((q) => { const m = (k) => [q.o.x + q.n[0] * k, q.o.z + q.n[1] * k], a1 = m(1.4), b1 = m(-1.4); return A.mazeRoute(b1[0], b1[1], a1[0], a1[1], q.y, q.y); }), len = R.length;
    for (let t = 1; t <= 5; t++) {
      const q = R[Math.floor(len * t / 6)], pin = () => { P.x = q.o.x + q.n[0] * 1.4; P.z = q.o.z + q.n[1] * 1.4; P.y = q.y; P.vx = P.vz = 0; P.hp = P.stats.maxHp; }; clear(); tick(2); e = g.spawnEnemy(E[melee], 5, q.o.x - q.n[0] * 1.4, q.o.z - q.n[1] * 1.4, { id: melee, y: q.y }); e.y = q.y; e.aggro();
      let came = -1, hit = -1; for (let i = 0; i < 800 && hit < 0; i++) { pin(); e.lastHitT = 0; tick(1); if (came < 0 && g.clearLine(e, P)) came = i; if (e.state === 'windup' || e.state === 'active') hit = i; } res.round.push([came, hit, came >= 0 && hit >= came]);
    }
    // blows that were on their way, arrows and waves of light stop at the wall
    clear(); tick(2); e = spawn(melee, -1.4); e.aggro(); const a = E[melee].attacks[0]; e.cur = a; e.face = e.angleTo(P); e.hitDone = false; P.hp = P.stats.maxHp; P.invuln = 0; P.iframe = 0; place(P, 1.4); e.checkHit({ ...a, reach: 8, range: 8, arc: 360, shape: 'arc' }); res.blow = P.stats.maxHp - P.hp; place(e, 1.4 + 1.6); e.face = e.angleTo(P); e.hitDone = false; e.checkHit({ ...a, reach: 8, range: 8, arc: 360, shape: 'arc' }); res.blowOpen = P.stats.maxHp - P.hp > 0;
    const { Projectile } = window.__dbg.v12, shot = (kind, hostile, from) => { clear(); tick(1); const f = spawn(melee, -from); place(P, from > 0 ? from : 1.4); if (from <= 0) place(f, 3.2); f.hp = f.maxHp; P.hp = P.stats.maxHp; P.invuln = P.iframe = 0; P.state = 'move'; const s = hostile ? f : P, t = hostile ? P : f; const q = new Projectile(g, { kind, x: s.x, y: w.y + 1.1, z: s.z, ang: s.angleTo(t), speed: 14, dmg: 60, owner: s, life: 1.2 }); if (!hostile) { q.hostile = false; q.pierce = true; } g.addProjectile(q); f.update = () => {}; tick(12, () => { place(P, from > 0 ? from : 1.4); }); return hostile ? P.hp < P.stats.maxHp : f.hp < f.maxHp; };
    res.shots = ['knife', 'orb', 'wave'].map((k) => shot(k, true, 1.4)).concat(shot('pwave', false, 1.4)).join(); res.open = ['knife', 'orb', 'wave'].map((k) => shot(k, true, 0)).concat(shot('pwave', false, 0)).join();
    // what it costs
    const t0 = performance.now(); for (let i = 0; i < 3000; i++) g.clearLine({ x: P.x + (i % 30), z: P.z, y: w.y, height: 1.7 }, P); res.us = +((performance.now() - t0) / 3).toFixed(1); clear(); g.dev.god = true; delete g.updateTowerMobs; return res;
  });
  ok('labyrinth walls: nothing sees through them (every wall of the tower tried), along them everything does', wl.walls > 20 && wl.sight === 0, JSON.stringify([wl.walls, wl.sight, wl.us + ' us each']));
  ok('a monster behind a wall: does not notice the player, does not start an attack, no name or HP shown; out in the open they are', wl.idle && wl.noAttack === 0 && wl.hurt === 0 && !wl.tagFar && wl.tagNear, JSON.stringify(wl));
  ok('  nor can the player strike, aim at or be hit through it: blows, knives, orbs, waves of either side stop there (in the open they land)', wl.myHit.join() === '0,0' && !wl.aim && !wl.near && wl.blow === 0 && wl.blowOpen && wl.shots === 'false,false,false,false' && wl.open === 'true,true,true,true', JSON.stringify([wl.myHit, wl.blow, wl.shots, wl.open]));
  ok('  it comes round the wall (5 walls tried) and attacks only then', wl.round.filter((q) => q[2]).length >= 4 && !wl.round.some((q) => q[1] >= 0 && !q[2]), JSON.stringify([wl.id, wl.round]));

  // --- 体術 (learnt on floor 5, see martial.cjs): with every kind of weapon, no wear, no proficiency; the menu
  await ev(() => { window.__AG.game.loadFloor(1, 'town'); }); await talk();
  const KINDS = ['sword', 'dagger', 'great', 'katana', 'rapier', 'mace', 'spear', 'dual', 'holy'];
  await ev(() => { const g = window.__AG.game, s = g.save; /* one unique skill at a time (v0.15.1) */ window.__uq = (id) => { const V = window.__dbg.v6; for (const u of V.uniquesHeld(s)) V.forgetUnique(s, u.id); return g.unlockUnique(id); }; window.__uq('dual'); g.learnMartialArts(); s.stats.str = 200; for (const k of ['sword', 'sword', 'dagger', 'great', 'katana', 'rapier', 'mace', 'spear']) { const it = window.__dbg.lvl.genEquipment(3, 'weapon', 50, undefined, k); it.t12 = 1; s.gear.push(it); } s.skillPoints = 40; });
  const ma = await ev(async (KINDS) => {
    const g = window.__AG.game, P = g.player, s = g.save, M = window.__AG.ui.menus, SK = window.__AG.SKILL_BY_ID, E = window.__dbg.f50.ENEMIES, res = { by: {} }, of = (t) => s.gear.filter((x) => x.wtype === t && (x.t12 || t === 'holy')).map((x) => x.uid); const arts = ['mart_kick', 'mart_break', 'mart_sweep', 'mart_rise', 'mart_ult'], tick = (n, f) => { for (let i = 0; i < n; i++) { g.update(0.03); if (f) f(); } };
    M.equipWeapons(of('sword')[0], null); M.skillTree = null; M.openPopup('skills', true); res.tabs = M.skillTabs().join(); M.skillTree = 'martial'; M.openPopup('skills', true); res.warn = !!document.querySelector('.svwarn'); res.nodes = document.querySelectorAll('.sn').length;
    // learnt node by node in the menu
    const lp = s.skillPoints; for (const id of ['mart_kick', 'mart_break', 'mart_rise', 'mart_mast', 'mart_sweep', 'mart_flow', 'mart_breath', 'mart_feint', 'mart_ult']) { M.skillSel = id; M.skillTree = 'martial'; M.openPopup('skills', true); const bt = document.querySelector('[data-learn]'); if (bt) bt.click(); } res.learnt = arts.filter((k) => s.skills[k] > 0).length; res.cost = lp - s.skillPoints; M.close();
    res.st = [P.stats.mart, P.stats.martCd, P.stats.calm, P.stats.shake].map((v) => +v.toFixed(2)).join(); s.skillSet = ['mart_kick', 'mart_break', 'mart_sweep', 'mart_ult'];
    for (const k of KINDS) {
      if (k === 'holy') window.__uq(k); if (k === 'dual') M.equipWeapons(of('sword')[0], of('sword')[1]); else M.equipWeapons(of(k)[0], null); M.close(); const w = P.stats.weapon, r = (res.by[k] = { wt: P.stats.wtype, hits: [] });
      for (const id of arts) {
        for (const e of g.enemies) { e.dead = true; e.remove = true; } g.update(0.03); P.state = 'move'; P.anim.stop(); P.cd = {}; P.sta = P.stats.maxSta; P.exhausted = false; P.lift = 0; P.vy = 0;
        const e = g.spawnEnemy(E.grass_rabbit || Object.values(E)[0], 20, P.x + Math.sin(P.face) * 1.7, P.z + Math.cos(P.face) * 1.7, { id: 'grass_rabbit' }); e.maxHp = e.hp = 1e7; e.update = function (dt) { this.syncPuppet(dt, { speed: 0 }); }; let n = 0; const td = e.takeDamage; e.takeDamage = function (...a) { n++; return td.apply(this, a); };
        const dur = w.dur, xp = JSON.stringify(w.prof), sta = P.sta; r.ready = (r.ready ?? true) && P.skillReady(SK[id]); g.dev.god = false; P.startSkill(SK[id]); r.sta = Math.round(sta - P.sta); const cd = P.cd[id]; g.dev.god = true; tick(150); r.hits.push(n); r.cd = +(cd / SK[id].cd).toFixed(2); r.idle = P.state === 'move'; r.wear = (r.wear || 0) + (dur - w.dur) + (xp === JSON.stringify(w.prof) ? 0 : 1); e.dead = true; e.remove = true;
      }
    }
    return res;
  }, KINDS);
  ok('体術: once learnt a tab of its own beside the weapon\'s, 15 nodes, learnt with skill points; its passives count', ma.tabs === 'sword,martial,dual' && !ma.warn && ma.nodes === 15 && ma.learnt === 5 && ma.st === '1.1,0.1,0.15,0.4', JSON.stringify({ ...ma, by: 0 }));
  ok('  its five skills work with every weapon (二刀流 and 神聖剣 too): 1, 1, 1, 2 and 5 blows, the same stamina, no wear and no proficiency for the weapon', KINDS.every((k) => { const r = ma.by[k]; return r && r.wt === k && r.ready && r.hits.join() === '1,1,1,2,5' && r.idle && r.wear === 0 && r.sta === 20 && r.cd === 0.9; }), JSON.stringify(ma.by));

  // --- 慣れ: the guardian of floor 1, with everything standing still but the blows
  const hb = await ev(async () => {
    const g = window.__AG.game, P = g.player, s = g.save, M = window.__AG.ui.menus, H = window.__dbg.v12.habit, res = {}, of = (t) => s.gear.filter((x) => x.wtype === t && x.t12).map((x) => x.uid), lab = g.area.lab, a = lab.arena; s.skills = {}; P.recompute();
    g.inTower = true; g.bossSkip = false; if (!g.boss) g.spawnBoss(); let B = g.boss; const put = () => { P.x = a.x + 4; P.z = a.z; P.y = a.y; }; put(); g.startBossFight(); window.__dbg.steps = 6; await window.until(() => { put(); return !g.cutscene; }, 9000); window.__dbg.steps = 1; await window.wait(200); B = g.boss;
    B.update = () => {}; const fresh = () => { B.habit = null; B.hp = B.maxHp = 1e6; B.state = 'windup'; B.invulnT = 0; B.staggerT = 0; B.defBreakT = 0; B.hurtT = 0; }, st = (art) => H.styleOfBlow(P.stats, art), lv = (art) => +H.levelOf(B, st(art)).toFixed(3); let sw = 0;
    // strike(share of its life, times): what got through
    const strike = (share, n, art, move = 'x') => { let sum = 0; for (let i = 0; i < n; i++) { P.swingId = ++sw + 1e6; const d = P.pastHabit(B, B.maxHp * share, art, move + (i % 3)); if (d !== null) { sum += d / (B.maxHp * share); B.hp = B.maxHp; } } return +(sum / n).toFixed(3); };
    M.equipWeapons(of('sword')[0], null); M.close(); fresh(); g.party = []; g.allies = [];
    res.first = strike(0.01, 1); strike(0.01, 41); res.solo = lv(); res.dmgAt1 = strike(0.0001, 20); 
    // another weapon of its kind: half; another kind: nothing; and the first one is forgotten meanwhile
    M.equipWeapons(of('sword')[1], null); M.close(); res.sameKind = lv(); M.equipWeapons(of('mace')[0], null); M.close(); res.other = lv(); strike(0.01, 20); res.otherAfter = lv(); M.equipWeapons(of('sword')[0], null); M.close(); res.back = lv();
    // 体術 brings it down much faster and does not count as the weapon
    fresh(); strike(0.01, 30); const b0 = lv(); strike(0.01, 5, 'martial', 'k'); res.kick = [b0, lv(), lv('martial')];
    // the same move over and over teaches it faster
    fresh(); for (let i = 0; i < 25; i++) { P.swingId = ++sw + 1e6; P.pastHabit(B, B.maxHp * 0.01, null, 'slash'); } res.mono = lv(); fresh(); strike(0.01, 25); res.mixed = lv();
    // in company
    const mate = { dead: false, x: B.x + 3, z: B.z }; res.mates = [0, 1, 2, 3].map((n) => { g.party = Array.from({ length: n }, () => ({ ...mate })); fresh(); strike(0.01, 25); return lv(); }); g.party = []; fresh(); strike(0.01, 25); const c0 = lv(); H.allyBlow(B, B.maxHp * 0.02); res.ally = [c0, lv()];
    // slipping blows: never at first or while it strikes or reels, about a quarter once it knows them
    const slips = (state, stag) => { let n = 0; const rem = B.slip; B.slip = () => { n++; }; for (let i = 0; i < 1500; i++) { const keep = JSON.stringify(B.habit); B.state = state; B.staggerT = stag; P.pastHabit(B, 10, null); B.habit = JSON.parse(keep); } B.slip = rem; return +(n / 1500).toFixed(3); };
    fresh(); B.habit = { v: {}, move: '', streak: 0, swing: -1 }; res.slip0 = slips('chase', 0); strike(0.01, 60); res.slips = [slips('chase', 0), slips('windup', 0), slips('active', 0), slips('chase', 1)];
    // a slipped blow does nothing: no damage, a word instead
    const rnd = Math.random; B.state = 'chase'; B.staggerT = 0; B.slipT = 0; const h0 = B.hp; Math.random = () => 0.1; const pops = window.__AG.ui.overlay.pops; pops.length = 0; P.dealDamage(B, { mul: 1 }); Math.random = rnd; res.slipped = [h0 - B.hp, pops.map((q) => q.text).join()];
    // hidden (v0.12.0.1): the boss knows sword and kicks, and nothing on the screen says so
    g.ui.bossBar(B); g.update(0.02); strike(0.01, 3, 'martial'); g.update(0.02); const bar = document.querySelector('#hBoss'); res.hud = [bar.classList.contains('on'), bar.textContent, lv() > 0.5 && lv('martial') > 0]; res.said = window.__toasts.filter((t) => /慣れ|見切っている/.test(t)).length + (/慣れ/.test(document.querySelector('#hud, .hud')?.textContent || '') ? 1 : 0);
    // ordinary monsters do not learn
    const e = g.spawnEnemy(Object.values(window.__dbg.f50.ENEMIES)[0], 5, P.x + 2, P.z, { y: P.y }); P.pastHabit(e, 10, null); res.mob = !!e.habit; e.dead = true; e.remove = true; delete B.update; return res;
  });
  ok('慣れ, alone with one weapon: 42% of its life teaches a boss everything; then only 45% of the damage gets through', hb.first === 1 && hb.solo >= 0.99 && Math.abs(hb.dmgAt1 - 0.45) < 0.02, JSON.stringify(hb));
  ok('  another weapon of the same kind: half of it; another kind starts at nothing, and the first is forgotten meanwhile; 体術 makes it forget faster still', Math.abs(hb.sameKind - 0.5) < 0.02 && hb.other === 0 && hb.otherAfter > 0.4 && hb.back < 0.6 && hb.back > 0.4 && hb.kick[1] < hb.kick[0] - 0.25 && hb.kick[2] < 0.2, JSON.stringify([hb.sameKind, hb.other, hb.otherAfter, hb.back, hb.kick]));
  ok('  the same move again and again: learnt faster', hb.mono > hb.mixed * 1.2, JSON.stringify([hb.mono, hb.mixed]));
  ok('  in company: much slower (alone > 1 > 2 > 3 beside the player), and the others\' blows make it forget', hb.mates[0] > hb.mates[1] * 1.6 && hb.mates[1] > hb.mates[2] * 1.3 && hb.mates[2] > hb.mates[3] * 1.15 && hb.ally[1] < hb.ally[0], JSON.stringify([hb.mates, hb.ally]));
  ok('  it slips about a quarter of the blows it knows, none at first, none while it strikes or reels; a slipped blow does nothing', hb.slip0 === 0 && hb.slips[0] > 0.22 && hb.slips[0] < 0.34 && hb.slips.slice(1).every((v) => v === 0) && hb.slipped[0] === 0 && /見切り|受け流し/.test(hb.slipped[1]), JSON.stringify([hb.slip0, hb.slips, hb.slipped]));
  ok('  hidden: the boss\'s bar holds its name and HP only, no message tells of it; ordinary monsters do not learn', hb.hud[0] && hb.hud[2] && !/慣れ|体術|%/.test(hb.hud[1]) && hb.said === 0 && !hb.mob, JSON.stringify([hb.hud, hb.said, hb.mob]));
  if (out) { await draw(true); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/habit_hud.png' }); }
  console.log(errs.join('\n') || 'no errors'); if (errs.length) fails++;
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close();
})();
