// What came with v0.13 (体術 as it is since v0.16): node tools/martial.cjs [rules|blows] (without: both, one after the other)
// a parry opens only the foe that was parried; the mouse sensitivity in 1 % steps; the developer switch that shows 慣れ;
// 体術 learnt from the master on floor 3; its five plain blows with the weapon put away and with it drawn; its own two skill slots.
const { chromium } = require('playwright'); const part = process.argv[2] || 'all';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(60000);
  const errs = []; p.on('pageerror', (e) => errs.push('pageerror ' + e.message + ' @ ' + (e.stack || '').split('\n')[1])); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  const ev = (fn, a) => p.evaluate(fn, a); let fails = 0;
  const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
  const talk = async () => { for (let i = 0; i < 80; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && !g.cutscene && !ui.narr.open && !ui.dlg.open; }); if (d && i > 3) break; await p.waitForTimeout(120); } };
  await require('./testlock.cjs')(p);
  await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready, null, { timeout: 60000 }); await ev(() => { window.__R.render = () => {}; }); // (the rules need no drawing)
  await ev(() => localStorage.clear()); await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('#cGo'); await p.waitForTimeout(1200);
  await ev(() => { window.__dbg.steps = 10; }); await talk();
  await ev(() => { const g = window.__AG.game, ui = window.__AG.ui, t = ui.toast; window.__toasts = []; ui.toast = function (s, ...a) { window.__toasts.push(s); return t.call(this, s, ...a); }; window.__dbg.steps = 1;
    window.wait = (ms) => new Promise((q) => setTimeout(q, ms)); window.__dbg.give(40); g.save.unlocked = 5; g.save.stats.str = 200; g.settings.dev = true; g.dev = Object.assign(g.dev || {}, { god: true }); g.player.recompute();
    window.clear = () => { for (const e of g.enemies) { e.dead = true; e.remove = true; } g.update(0.02); };
    window.dummy = (id, dx, dz) => { const P = g.player, e = g.spawnEnemy(window.__dbg.f50.ENEMIES[id], 20, P.x + dx, P.z + dz, { id, y: P.y }); e.maxHp = e.hp = 1e7; e.update = function (dt) { this.syncPuppet(dt, { speed: 0 }); }; return e; }; });

  if (part !== 'blows') {
  // --- a parry: critical hits on the parried foe only, for two seconds
  const pa = await ev(async () => {
    const g = window.__AG.game, P = g.player, res = {}; window.clear(); const A = window.dummy('bandit', 1.5, 0), B = window.dummy('bandit', -1.5, 0), rnd = Math.random; g.dev.god = false;
    const crit = (e) => { let c = null; const td = e.takeDamage; e.takeDamage = function (d, o) { c = !!o.crit; return td.call(this, d, o); }; Math.random = () => 0.999; P.dealDamage(e, { mul: 1, noWear: true }); Math.random = rnd; e.takeDamage = td; return c; };
    res.before = [crit(A), crit(B)]; P.state = 'guard'; P.parryT = 0.2; P.invuln = P.iframe = 0; P.face = P.angleTo(A); const hp = P.hp; P.takeHit({ src: A, dmg: 50, dir: [-1, 0] }); res.hp = hp - P.hp;
    res.after = [crit(A), crit(B)]; res.txt = document.querySelector('#hBuffs, .buffs') ? 1 : 0; for (let i = 0; i < 30; i++) g.update(0.05); res.late = [crit(A), crit(B)]; for (let i = 0; i < 24; i++) g.update(0.05); res.over = [crit(A), crit(B)]; g.dev.god = true; window.clear(); return res;
  });
  ok('parry: for 2 seconds every blow is critical on the parried foe, and on nobody else', pa.before.join() === 'false,false' && pa.hp === 0 && pa.after.join() === 'true,false' && pa.late.join() === 'true,false' && pa.over.join() === 'false,false', JSON.stringify(pa));

  // --- the mouse sensitivity
  const se = await ev(async () => {
    const g = window.__AG.game, M = window.__AG.ui.menus, res = {}, q = (s) => document.querySelector(s); g.settings.sens = 1; g.applySettings(g.settings); M.sysTab = 'settings'; M.openPopup('system', true);
    const lab = () => q('[data-vv="sens"]').textContent, r = q('[data-range="sens"]'), click = (by) => { const e = q(`[data-vol="sens"][data-by="${by}"]`); e.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true })); e.dispatchEvent(new PointerEvent('pointerup', { button: 0, bubbles: true })); };
    res.r = [r.min, r.max, r.step].join(); res.a = lab(); click(1); res.b = lab() + g.settings.sens; click(-1); click(-1); res.c = lab() + g.settings.sens; const set = (v) => { const x = q('[data-range="sens"]'); x.value = v; x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); return lab() + g.settings.sens; };
    res.lo = set(0.1); click(-1); res.lo2 = lab(); res.hi = set(3); click(1); res.hi2 = lab(); const turn = (v) => { set(v); const y = g.cam.yaw; g.cam.input({ mouse: { dx: 100, dy: 0, wheel: 0 } }, 0.016); return +(y - g.cam.yaw).toFixed(5); };
    try { res.turn = [turn(0.5), turn(0.51), turn(2)]; } catch (e) { res.turn = String(e); } set(1); res.kept = JSON.parse(localStorage.getItem('ars-gladii-settings')).sens; M.close(); return res;
  });
  ok('sensitivity: 10-300% in steps of 1% with －/＋ and the slider, shown, kept, and it turns the camera that much', se.r === '0.1,3,0.01' && se.a === '100%' && se.b === '101%1.01' && se.c === '99%0.99' && se.lo === '10%0.1' && se.lo2 === '10%' && se.hi === '300%3' && se.hi2 === '300%' && se.kept === 1 && Array.isArray(se.turn) && Math.abs(se.turn[2] / se.turn[0] - 4) < 0.02 && Math.abs(se.turn[1] / se.turn[0] - 1.02) < 0.005, JSON.stringify(se));

  // --- 慣れ on the boss's bar: only with the developer switch
  const hs = await ev(async () => {
    const g = window.__AG.game, ui = window.__AG.ui, M = ui.menus, P = g.player, res = {}, el = () => document.querySelector('#hHabit'); const B = window.dummy('bandit', 2, 0); Object.assign(B, { isBoss: true, canSlip: true, title: 'x', phase: 1 });
    B.habit = { v: { [window.__dbg.v12.habit.styleOfBlow(P.stats)]: 0.5 }, move: '', streak: 0, swing: -1 }; const boss = ui.boss; ui.bossBar(B); const look = () => { ui.updateHud(g); return el().classList.contains('on') ? el().textContent : ''; };
    g.dev.habitShow = false; res.off = look(); M.sysTab = 'dev'; M.openPopup('system', true); document.querySelector('[data-dtg="habitShow"][data-v="1"]').click(); res.flag = g.dev.habitShow; M.close(); res.on = look(); g.settings.dev = false; res.nodev = look(); g.settings.dev = true;
    M.openPopup('system', true); document.querySelector('[data-dtg="habitShow"][data-v="0"]').click(); M.close(); res.off2 = look(); ui.bossBar(null); void boss; window.clear(); return res;
  });
  ok('慣れ: shown under the boss\'s HP with the developer mode\'s switch, not without it and not outside the developer mode', hs.off === '' && hs.flag && /慣れ.*片手直剣.*%.*×.*体術.*0%/.test(hs.on) && hs.nodev === '' && hs.off2 === '', JSON.stringify(hs));

  // --- 体術 is learnt on floor 3 (v0.16)
  const q0 = await ev(() => { const g = window.__AG.game, M = window.__AG.ui.menus, s = g.save, S = window.__AG.SKILL_BY_ID, P = g.player; const r = { m1: !!g.npcs.find((n) => n.role === 'master'), tabs: M.skillTabs().join(), sk: Object.keys(s.skills).filter((k) => /^mart/.test(k)).length, can: P.skillReady(S.mart_head), slots: s.skillSet.length, more: g.npcs.length && !!document.querySelector('.slot.mart') }; g.loadFloor(5, 'town'); r.m5 = !!g.npcs.find((n) => n.role === 'master'); g.loadFloor(3, 'town'); return r; }); await talk();
  const master = () => ev(() => { const g = window.__AG.game, n = g.npcs.find((x) => x.role === 'master'); g.player.x = n.x + 1.4; g.player.z = n.z; g.interact({ obj: n }); });
  const q1 = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui, n = g.npcs.find((x) => x.role === 'master'); const [rx, rz] = g.area.col.resolve(n.x, n.z, 0.5, n.y); return { name: n && n.name, free: Math.hypot(rx - n.x, rz - n.z) < 0.05, town: g.area.isTown(n.x, n.z), mark: ui.npcMarker(n), board: ui.menus.availableQuests().includes('s3_4') }; });
  await master(); await p.waitForTimeout(500); await talk(); await p.waitForTimeout(300); await ev(() => document.querySelector('[data-ch="0"]').click()); await p.waitForTimeout(300);
  const q2 = await ev(async () => {
    const g = window.__AG.game, ui = window.__AG.ui, s = g.save, n = g.npcs.find((x) => x.role === 'master'), r = { st: { ...s.quests.s3_4 }, mark: ui.npcMarker(n) }; for (const id in s.quests) if (id !== 's3_4') delete s.quests[id];
    const zs = g.zones.filter((z) => z.def.enemies.includes('nuts_squirrel')).length; r.zones = zs; r.way = (g.objective() || {}).label;
    const kill = (id) => { const e = window.dummy(id, 3, 0); delete e.update; e.hp = 1; g.player.dealDamage(e, { mul: 5 }); }; kill('slime'); r.slime = s.quests.s3_4.n; for (let i = 0; i < 8; i++) { kill('nuts_squirrel'); if (i === 6) r.seven = [s.quests.s3_4.n, s.quests.s3_4.state]; } r.eight = [s.quests.s3_4.n, s.quests.s3_4.state]; r.mark2 = ui.npcMarker(n); const o = g.objective(); r.to = o && Math.hypot(o.x - n.x, o.z - n.z) < 0.1;
    window.clear(); ui.openGuild('guild'); r.guild = !!document.querySelector('[data-report="s3_4"]'); ui.menus.close(); r.sp = s.skillPoints; r.on = !!s.martial; return r;
  });
  await master(); await p.waitForTimeout(700); await talk(); await p.waitForTimeout(1300);
  const q3 = await ev(() => { const g = window.__AG.game, M = window.__AG.ui.menus, s = g.save, r = { st: s.quests.s3_4.state, lv: s.level, on: !!s.martial, tabs: M.skillTabs().join(), sk: Object.keys(s.skills).filter((k) => /^mart/.test(k)).sort().join(), sp: s.skillPoints, banner: document.querySelector('#hBanner').textContent, toast: window.__toasts.some((t) => /体術を習得/.test(t)) }; const k = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((x) => /save/.test(x)))); r.saved = !!k.martial; M.openPopup('skills', true); M.skillTree = 'martial'; M.skillSel = 'mart_head'; M.render(); r.buy = !!document.querySelector('[data-learn]'); r.nodes = document.querySelectorAll('.sn').length; M.close(); return r; });
  ok('体術 before the quest: no tree in the skill menu, no skill, not usable; the master stands in the town of floor 3 only, ！ over the head, the quest on the board too', !q0.m1 && !q0.m5 && q0.tabs === 'sword' && q0.sk === 0 && !q0.can && q0.slots === 4 && !q0.more && q1.name === '師範ハクエン' && q1.free && q1.town && q1.mark === '！' && q1.board, JSON.stringify([q0, q1]));
  ok('  the quest: 8 squirrels (others do not count), then back to the master (？, the way shown), not to the guild', q2.st.state === 'active' && q2.mark === null && q2.zones >= 1 && q2.way === '討伐' && q2.slime === 0 && q2.seven.join() === '7,active' && q2.eight.join() === '8,ready' && q2.mark2 === '？' && q2.to && !q2.guild && !q2.on, JSON.stringify(q2));
  ok('  done: 体術 learnt, its tree in the skill menu, the five plain blows without any skill point, announced and saved', q3.st === 'done' && q3.on && q3.tabs === 'sword,martial' && q3.sk === 'mart_fist_l,mart_fist_r,mart_foot_l,mart_foot_r,mart_head' && q3.sp >= q2.sp && /体術/.test(q3.banner) && q3.toast && q3.saved && !q3.buy && q3.nodes === 6, JSON.stringify(q3));

  // --- v0.16: two slots of its own come with it; they take nothing but 体術 and have keys of their own
  const sl = await ev(async () => {
    const g = window.__AG.game, ui = window.__AG.ui, M = ui.menus, P = g.player, s = g.save, r = {}, S = window.__AG.SKILL_BY_ID; window.clear(); s.skills.sword_cross = 1; r.n = s.skillSet.length; ui.skillEls = null; g.update(0.02); ui.updateHud(g); r.hud = [document.querySelectorAll('#hSkills .slot:not(.belt)').length, document.querySelectorAll('#hSkills .slot.mart').length, [...document.querySelectorAll('#hSkills .slot.mart .k')].map((e) => e.textContent).join()];
    const put = (id, slot) => { M.skillTree = S[id].tree; M.skillSel = id; M.openPopup('skills', true); const b = [...document.querySelectorAll('[data-setart]')].find((e) => Number(e.dataset.setart) === slot); if (b && !b.disabled) b.click(); return !!b && !b.disabled; };
    r.sword = put('sword_cross', 4); r.head = put('mart_head', 4); r.foot = put('mart_foot_r', 5); r.fist = put('mart_fist_l', 0); r.set = s.skillSet.join(); M.close(); s.skillSet[4] = 'sword_cross'; window.__dbg.lvl.migrateSave(s); r.kept = s.skillSet.join(); s.skillSet[4] = 'mart_head';
    const key = async (c) => { P.state = 'move'; P.anim.stop(); P.cd = {}; P.sta = P.stats.maxSta; P.exhausted = false; P.anim.setArmed(false); g.update(0.02); const o = { code: c, key: c.slice(-1), bubbles: true }; window.dispatchEvent(new KeyboardEvent('keydown', o)); await window.wait(80); window.dispatchEvent(new KeyboardEvent('keyup', o)); const k = P.state === 'skill' && P.skill.id; for (let i = 0; i < 60 && P.state !== 'move'; i++) await window.wait(20); return k; };
    r.k5 = await key('Digit5'); r.k6 = await key('Digit6'); s.skillSet[5] = null; ui.skillEls = null; window.__toasts.length = 0; r.none = await key('Digit6'); r.say = window.__toasts.join('|'); s.skillSet = [null, null, null, null, null, null]; return r;
  });
  ok('  two slots of its own (keys 5 and 6) appear with it: they take 体術 only, which may sit in the first four as well; both keys strike', sl.n === 6 && sl.hud.join() === '6,2,5,6' && !sl.sword && sl.head && sl.foot && sl.fist && sl.set === 'mart_fist_l,,,,mart_head,mart_foot_r' && !/sword/.test(sl.kept) && sl.k5 === 'mart_head' && sl.k6 === 'mart_foot_r' && !sl.none, JSON.stringify(sl));

  }
  if (part !== 'rules') {
  // --- the five blows, by their keys: the weapon put away stays there; a hand that holds a weapon does not punch
  const ARTS = ['mart_head', 'mart_fist_r', 'mart_fist_l', 'mart_foot_r', 'mart_foot_l'], KINDS = ['sword', 'dagger', 'great', 'katana', 'rapier', 'mace', 'spear', 'dual', 'holy'];
  await ev(() => { const g = window.__AG.game, s = g.save; g.learnMartialArts(); /* one unique skill at a time (v0.15.1) */ window.__uq = (id) => { const V = window.__dbg.v6; for (const u of V.uniquesHeld(s)) V.forgetUnique(s, u.id); return g.unlockUnique(id); }; for (const k of ['sword', 'sword', 'dagger', 'great', 'katana', 'rapier', 'mace', 'spear']) { const it = window.__dbg.lvl.genEquipment(3, 'weapon', 50, undefined, k); it.t13 = 1; s.gear.push(it); } const P = g.player, A = g.area; P.x = A.townCenter[0]; P.z = A.townCenter[1] - 9; for (const n of g.npcs) n.interactable = false; });
  const run = (o) => ev(async ({ ARTS, k, drawn }) => {
    const g = window.__AG.game, P = g.player, s = g.save, M = window.__AG.ui.menus, S = window.__AG.SKILL_BY_ID, of = (t) => s.gear.filter((x) => x.wtype === t && (x.t13 || t === 'holy')).map((x) => x.uid), r = { wt: '', use: [], hits: [], armed: [], clip: [], fist: [], end: [] };
    if (k === 'dual' || k === 'holy') window.__uq(k); if (k === 'dual') M.equipWeapons(of('sword')[0], of('sword')[1]); else M.equipWeapons(of(k)[0], null); M.close(); r.wt = P.stats.wtype; P.anim.setArmed(drawn); g.update(0.02);
    for (const id of ARTS) {
      window.clear(); P.state = 'move'; P.anim.stop(); P.cd = {}; P.sta = P.stats.maxSta; P.exhausted = false; P.lift = P.vy = 0; P.anim.setArmed(drawn); P.idleT = 0; s.skillSet = [id, null, null, null]; const e = window.dummy('bandit', Math.sin(P.face) * 1.5, Math.cos(P.face) * 1.5); let n = 0; const td = e.takeDamage; e.takeDamage = function (...a) { n++; return td.apply(this, a); };
      const I = g.input, dn = (t) => window.dispatchEvent(new KeyboardEvent(t, { code: 'Digit1', key: '1', bubbles: true })); void I; window.__toasts.length = 0; dn('keydown'); await window.wait(60); dn('keyup'); const used = P.state === 'skill' && P.skill === S[id]; r.use.push(used ? 1 : 0); let armed = P.anim.armed, clip = '', fist = 0, drew = false; const a = P.anim.act; if (a && a.cur) clip = Object.keys(window.__dbg.clips || {}).find((q) => window.__dbg.clips[q] === a.cur.def || window.__dbg.clips[q].bare === a.cur.def) || (a.cur.def.fist ? 'f' : '');
      const seeing = () => { if (P.anim.armed !== armed || P.state === 'draw') drew = true; const B = P.model.b; fist = Math.max(fist, B.fistL ? B.fistL.scale.x : 1); }; for (let i = 0, t = 0; i < 90 && t < 6; i++) { await window.wait(10); seeing(); t = P.state === 'move' ? t + 1 : 0; } // (hands that hold a weapon are closed anyway)
      r.hits.push(n); r.armed.push(P.anim.armed === drawn && !drew ? 1 : 0); r.clip.push(clip); r.fist.push(+fist.toFixed(1)); r.end.push(P.state === 'move' ? 1 : 0); if (!used) r.why = window.__toasts.join('|');
    }
    return r;
  }, { ARTS, ...o });
  const S1 = {}; for (const k of ['sword', 'great', 'dual', 'holy']) S1[k] = await run({ k, drawn: false });
  ok('  weapon put away: headbutt, right and left fist, right and left kick all work, hit once each, and the weapon stays where it is', Object.entries(S1).every(([k, r]) => r.wt === k && r.use.join('') === '11111' && r.hits.join('') === '11111' && r.armed.join('') === '11111' && r.end.join('') === '11111' && r.fist.every((v) => v === 1)), JSON.stringify(S1));
  const S2 = {}; for (const k of ['sword', 'mace', 'great', 'holy']) S2[k] = await run({ k, drawn: true });
  const want = { sword: '10111', dagger: '10111', rapier: '10111', mace: '10111', great: '10011', katana: '10011', spear: '10011', dual: '10011', holy: '10011' };
  ok('  weapon drawn: the hand (or both hands) holding it does not punch and says why; the free hand, the kicks and the headbutt work and it stays drawn', Object.entries(S2).every(([k, r]) => r.wt === k && r.use.join('') === want[k] && r.hits.join('') === want[k] && r.armed.join('') === '11111' && /構えています/.test(r.why || '')), JSON.stringify(S2));
  const S3 = await ev(async ({ ARTS, KINDS }) => { const g = window.__AG.game, P = g.player, s = g.save, M = window.__AG.ui.menus, S = window.__AG.SKILL_BY_ID, of = (t) => s.gear.filter((x) => x.wtype === t && (x.t13 || t === 'holy')).map((x) => x.uid), r = {}; window.clear(); for (const k of KINDS) { if (k === 'dual' || k === 'holy') window.__uq(k); if (k === 'dual') M.equipWeapons(of('sword')[0], of('sword')[1]); else M.equipWeapons(of(k)[0], null); M.close(); P.cd = {}; const t = (a) => { P.anim.setArmed(a); return ARTS.map((id) => (P.skillReady(S[id]) ? 1 : 0)).join(''); }; r[k] = [t(false), t(true)]; } return r; }, { ARTS, KINDS });
  ok('  the same for all nine kinds of weapon', KINDS.every((k) => S3[k][0] === '11111' && S3[k][1] === want[k]), JSON.stringify(S3));
  // a sword skill still draws the weapon; a plain blow runs into the next one
  const mix = await ev(async () => {
    const g = window.__AG.game, P = g.player, s = g.save, M = window.__AG.ui.menus, S = window.__AG.SKILL_BY_ID, r = {}; M.equipWeapons(s.gear.find((x) => x.wtype === 'sword' && x.t13).uid, null); M.close(); s.skills.sword_cross = 1; s.skillSet = ['mart_fist_r', 'mart_fist_l', 'mart_foot_r', 'sword_cross']; P.recompute(); P.cd = {}; P.sta = P.stats.maxSta; P.anim.setArmed(false); P.state = 'move'; P.anim.stop(); g.update(0.02);
    const key = async (n, ms = 50) => { const o = { code: 'Digit' + n, key: String(n), bubbles: true }; window.dispatchEvent(new KeyboardEvent('keydown', o)); await window.wait(ms); window.dispatchEvent(new KeyboardEvent('keyup', o)); }; const seen = []; const st = P.startSkill; P.startSkill = function (k) { seen.push([k.id, performance.now()]); return st.call(this, k); };
    const until = async (n) => { const t0 = performance.now(); while (seen.length < n && performance.now() - t0 < 2500) { const k = seen.length + 1; await key(k, 30); await window.wait(20); } }; await until(3); r.chain = seen.map((q) => q[0]).join(); r.gap = seen.slice(1).map((q, i) => Math.round(q[1] - seen[i][1])); r.sheathed = !P.anim.armed;
    const t0 = performance.now(); while (P.state !== 'move' && performance.now() - t0 < 2000) await window.wait(20); await key(4); const t1 = performance.now(); while (seen.length < 4 && performance.now() - t1 < 3000) await window.wait(20); r.art = (seen[3] || [])[0]; r.drawn = P.anim.armed; delete P.startSkill; void S; return r;
  });
  ok('  one blow runs into the next (well under a second), the weapon still put away; a sword skill draws it as before', mix.chain === 'mart_fist_r,mart_fist_l,mart_foot_r' && mix.gap.every((v) => v > 170 && v < 520) && mix.sheathed && mix.art === 'sword_cross' && mix.drawn, JSON.stringify(mix));

  }
  if (part !== 'blows') {
  // --- the developer's buttons, and an older save
  const dv = await ev(async () => {
    const g = window.__AG.game, M = window.__AG.ui.menus, s = g.save, r = {}, act = (k) => { M.sysTab = 'dev'; M.openPopup('system', true); const e = document.querySelector(`[data-dact="${k}"]`); if (e) e.click(); return !!e; }; const sp = s.skillPoints; r.a = act('martoff'); r.off = [!!s.martial, Object.keys(s.skills).some((k) => /^mart/.test(k)), s.skillPoints - sp, s.skillSet.join()]; M.close(); r.tabs = M.skillTabs().join(); r.b = act('marton'); r.on = [!!s.martial, s.skills.mart_head, s.skillSet.length]; M.close();
    const L = window.__dbg.lvl, old = L.newSave('t', { weapon: 'sword' }); old.v = 10; delete old.martial; old.skills = { sword_cross: 1, mart_kick: 1, mart_break: 1 }; old.skillSet = ['mart_kick', 'sword_cross', null, null]; old.skillPoints = 2; const c = 2, m = L.migrateSave(old) || old; r.mig = [m.v, m.skillPoints - 2 === c, m.flags.martRefund === c, Object.keys(m.skills).join(), m.skillSet.join()];
    // a v0.15 save: 体術 learnt with its old branches, or the quest of floor 5 half done
    const o2 = L.newSave('t', { weapon: 'sword' }); Object.assign(o2, { v: 12, martial: { at: 1 }, floor: 5, explored: { v3r1: 'x', v3r2: 'x', v3r5: 'x', v53t1_0: 'x' }, skillPoints: 1, quests: { s5_1: { state: 'done', n: 8 } }, skills: { sword_cross: 1, mart_head: 1, mart_fist_r: 1, mart_fist_l: 1, mart_foot_r: 1, mart_foot_l: 1, mart_kick: 1, mart_mast: 3, mart_ult: 1 }, skillSet: ['mart_ult', 'mart_head', 'sword_cross', null] }); delete o2.kingdom.open; const m2 = L.migrateSave(o2) || o2;
    r.v15 = [m2.v, m2.skillPoints, m2.flags.martPlain, Object.keys(m2.skills).filter((k) => /^mart/.test(k)).length, m2.skillSet.join(), m2.quests.s3_4 && m2.quests.s3_4.state, !!m2.quests.s5_1, !!m2.flags.martMoved, m2.kingdom.open.join('/')].join('|');
    const o3 = L.newSave('t', { weapon: 'sword' }); Object.assign(o3, { v: 12, quests: { s5_1: { state: 'active', n: 5 } } }); const m3 = L.migrateSave(o3) || o3; r.half = [m3.quests.s3_4.state, m3.quests.s3_4.n, !!m3.flags.martMoved, m3.skillSet.length].join(); return r;
  });
  ok('a v0.15 save: the points of the blows and passives that are gone come back, the five plain blows stay, two slots more; the quest goes on on floor 3; the kingdoms it has been to are on the map', dv.v15 === '15|8|7|5|,mart_head,sword_cross,,,|done|false|false|1/2/5' && dv.half === 'active,5,true,4', JSON.stringify([dv.v15, dv.half]));
  ok('developer mode: 体術 forgotten (slots emptied, its two gone, no tree) and learnt again; a v0.12 save gets its points back', dv.a && dv.b && !dv.off[0] && !dv.off[1] && dv.off[2] === 0 && !/mart/.test(dv.off[3]) && dv.off[3].split(',').length === 4 && !/martial/.test(dv.tabs) && dv.on[0] && dv.on[1] === 1 && dv.on[2] === 6 && dv.mig[0] === 15 && dv.mig[1] && dv.mig[2] && dv.mig[3] === 'sword_cross' && dv.mig[4] === ',sword_cross,,', JSON.stringify(dv));
  }
  console.log(errs.join('\n') || 'no errors'); if (errs.length) fails++;
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL OK'); process.exitCode = fails ? 1 : 0;
})();
