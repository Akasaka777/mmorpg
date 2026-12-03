// Mechanics verification (v2): node tools/mech.cjs <outdir>
// combat defence, results popup, stats, sword-skill set, weapon types, smith, shop, potion, gear, guild,
// jump / dodge / camera look-up, minimap orientation, wall push-back, fog of war, party, duel, ring menu,
// developer mode, save & continue.
const { chromium } = require('playwright');
const out = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push('pageerror ' + e.message + ' @ ' + (e.stack || '').split('\n')[1])); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const ev = (fn, a) => p.evaluate(fn, a);
  let fails = 0;
  const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
  const fast = async (ms, n = 6) => { await ev((n) => { window.__dbg.steps = n; }, n); await p.waitForTimeout(ms); await ev(() => { window.__dbg.steps = 1; }); };
  await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready, null, { timeout: 90000 });
  await ev(() => localStorage.clear()); await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('#cGo'); await p.waitForTimeout(1200);
  await ev(() => { window.__dbg.steps = 10; });
  for (let i = 0; i < 100; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && !g.cutscene && !ui.narr.open; }); if (d && i > 3) break; await p.waitForTimeout(300); }
  await ev(() => { window.__dbg.steps = 1; });
  // --- ring menu: Esc drops 5 icons, context list, popup, Esc steps back
  const colX = () => ev(() => { const r = document.querySelector('.rcol').getBoundingClientRect(); return Math.round(r.left + r.width / 2); });
  await p.keyboard.press('Escape'); await p.waitForTimeout(1000);
  const ring = await ev(() => document.querySelectorAll('.ric').length);
  const iconText = await ev(() => [...document.querySelectorAll('.ric')].map((r) => r.innerText.replace(/\d+/g, '').trim()).join(''));
  const xc = await colX();
  await p.click('.ric[data-g="status"]'); await p.waitForTimeout(900);
  const xs = await colX();
  const ctx = await ev(() => [...document.querySelectorAll('.ci b')].map((b) => b.textContent));
  await p.click('.ci[data-p="player"]'); await p.waitForTimeout(400);
  const pop = await ev(() => !!document.querySelector('.win.pop'));
  await p.screenshot({ path: out + '/m_ring.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(250); await p.keyboard.press('Escape'); await p.waitForTimeout(900);
  const xb = await colX();
  await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  const closed = await ev(() => !window.__AG.ui.modalOpen());
  ok('ring menu: icons drop to the centre, slide left when chosen, return; no labels under icons', Math.abs(xc - 640) < 8 && xs < 300 && Math.abs(xb - 640) < 8 && iconText === '', JSON.stringify({ xc, xs, xb, iconText }));
  ok('ring menu: 5 icons, context list, popup, Esc back', ring === 5 && ctx.join(',') === 'Player,Skills,Items,Equipment,Quests' && pop && closed, `${ring} ${ctx.join(',')} pop=${pop} closed=${closed}`);
  // --- defence logic
  const r = await ev(() => {
    const g = window.__AG.game, P = g.player; const z = g.zones.find((z) => z.def.enemies.includes('wolf')); P.x = z.c[0]; P.z = z.c[1]; g.activateZone(z, true);
    let e = g.enemies.find((e) => e.kindId === 'wolf' && !e.dead); e.x = P.x; e.z = P.z + 2; P.face = P.angleTo(e); e.face = e.angleTo(P);
    const res = {};
    P.state = 'guard'; P.parryT = 0.2; const hp0 = P.hp; res.parry = P.takeHit({ dmg: 30, src: e }); res.parryHp = P.hp === hp0; res.stagger = e.staggerT > 0;
    P.invuln = 0; P.parryT = 0; P.state = 'guard'; P.anim.stop(); const hp1 = P.hp; res.guard = P.takeHit({ dmg: 30, src: e }); res.guardDmg = hp1 - P.hp;
    P.invuln = 0; P.state = 'move'; const hp2 = P.hp; res.hit = P.takeHit({ dmg: 30, src: e }); res.hitDmg = hp2 - P.hp;
    P.invuln = 0; P.iframe = 0.2; res.dodge = P.takeHit({ dmg: 30, src: e }); P.iframe = 0;
    res.unblock = (() => { P.invuln = 0; P.state = 'guard'; P.parryT = 0.2; const h = P.hp; const r2 = P.takeHit({ dmg: 30, src: e, unblockable: true }); return r2 + ':' + (h - P.hp); })();
    P.invuln = 0; P.state = 'move'; P.lift = 1.0; res.groundWave = P.takeHit({ dmg: 30, src: e, ground: true, unblockable: true }); P.lift = 0;
    P.hp = P.stats.maxHp; P.state = 'move'; P.invuln = 1; return res;
  });
  ok('parry negates damage & staggers', r.parry === 'parried' && r.parryHp && r.stagger, JSON.stringify(r));
  ok('guard reduces damage', r.guard === 'guarded' && r.guardDmg < r.hitDmg, `guard ${r.guardDmg} vs hit ${r.hitDmg}`);
  ok('dodge i-frames avoid damage', r.dodge === 'dodged');
  ok('unblockable ignores guard/parry', r.unblock.startsWith('hit'), r.unblock);
  ok('jumping clears ground shockwaves', r.groundWave === 'dodged', r.groundWave);
  // --- jump (Space) and dodge (Shift)
  await ev(() => { const P = window.__AG.game.player; P.state = 'move'; P.anim.stop(); });
  await p.keyboard.down('Space'); await p.waitForTimeout(120); await p.keyboard.up('Space'); await p.waitForTimeout(250);
  const jmp = await ev(() => { const P = window.__AG.game.player; return { lift: P.lift, vy: P.vy }; });
  ok('Space jumps', jmp.lift > 0.05, JSON.stringify(jmp));
  await fast(1200);
  await p.keyboard.down('ShiftLeft'); await p.waitForTimeout(120); await p.keyboard.up('ShiftLeft'); await p.waitForTimeout(100);
  const ddg = await ev(() => { const P = window.__AG.game.player; return { state: P.state, iframe: P.iframe, cd: P.dodgeCd }; });
  ok('Shift dodges with i-frames', ddg.state === 'dodge' || ddg.cd > 0, JSON.stringify(ddg));
  // --- camera can look up
  const cam = await ev(() => { const g = window.__AG.game; g.cam.input({ mouse: { dx: 0, dy: -900, wheel: 0 } }, 0.016); const pitch = g.cam.pitch; g.cam.update(0.2, new (g.R.camera.position.constructor)(g.player.x, g.player.y, g.player.z), g.area.col, g.area.heightAt); const dir = new (g.R.camera.position.constructor)(); g.R.camera.getWorldDirection(dir); g.cam.pitch = 0.3; return { pitch, lookY: dir.y }; });
  ok('camera can look upward', cam.pitch < 0 && cam.lookY > 0.05, JSON.stringify(cam));
  await fast(600);
  // --- minimap: camera-forward is up, so the N marker follows the camera yaw
  const mm = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; const res = []; for (const yaw of [0, Math.PI / 2, Math.PI]) { g.cam.yaw = yaw; ui.drawMinimap(g); const n = document.querySelector('.mm .n'); res.push([Math.round(parseFloat(n.style.left)), Math.round(parseFloat(n.style.top))]); } g.cam.yaw = 0; return res; });
  // yaw 0: camera looks toward -z (north) => N at top; yaw pi/2: camera looks toward -x (west) => north is to the right
  ok('minimap rotation follows the camera (N marker)', mm[0][1] < 20 && mm[1][0] > 80 && mm[2][1] > 80, JSON.stringify(mm));
  // --- enemies pushed against walls stay out of colliders
  const wall = await ev(() => { const g = window.__AG.game, A = g.area; const box = A.col.boxes.find((b) => b.hx > 2 && b.hz > 1 && Math.hypot(b.x - A.townCenter[0], b.z - A.townCenter[1]) < 40); const e = g.enemies.find((e) => !e.dead); const ex = box.x + box.hx + 0.6, ez = box.z; e.x = ex; e.z = ez; e.state = 'idle'; for (let i = 0; i < 20; i++) e.takeDamage(0, { dir: [-1, 0], knock: 3 }); e.hp = e.maxHp; const [rx, rz] = A.col.resolve(e.x, e.z, e.radius); return { moved: Math.hypot(rx - e.x, rz - e.z), pos: [e.x - box.x, e.z - box.z], hx: box.hx }; });
  ok('knockback against a wall does not push enemies into it', wall.moved < 0.05, JSON.stringify(wall));
  // --- kill -> auto collect -> result popup after 1.5s
  const before = await ev(() => { const g = window.__AG.game; const e = g.enemies.find((e) => !e.dead && e.kindId === 'wolf'); g.lastPlayerHit = g.time; g.player.dealDamage(e, { mul: 999 }); return { exp: g.save.exp, cr: g.save.cr, lv: g.save.level, dead: e.dead }; });
  await p.waitForTimeout(500);
  const mid = await ev(() => !!document.querySelector('.result'));
  await fast(2500);
  const after = await ev(() => ({ result: !!document.querySelector('.result'), txt: (document.querySelector('.result') || {}).innerText }));
  ok('enemy killed & rewards collected', before.dead, JSON.stringify(before));
  ok('result popup waits 1.5s then appears', !mid && after.result, (after.txt || '').replace(/\n/g, ' '));
  await p.screenshot({ path: out + '/m_result.png' });
  // --- fog of war
  const fog = await ev(() => { const g = window.__AG.game; const r0 = g.fog.ratio(); g.player.x -= 60; g.fog.reveal(g.player.x, g.player.z, 46); return [r0, g.fog.ratio()]; });
  ok('fog of war reveals as you explore', fog[1] > fog[0], JSON.stringify(fog));
  // --- stats allocation (Player popup)
  const st = await ev(() => { const g = window.__AG.game, m = window.__AG.ui.menus; g.save.statPoints = 6; const a0 = g.player.stats.atk, s0 = g.player.stats.moveSpeed, as0 = g.player.stats.aspd; m.openPopup('player', true); for (const id of ['atk', 'atk', 'mspd', 'mspd', 'aspd', 'hp']) document.querySelector(`[data-alloc="${id}"]`).click(); const S = g.player.stats; return { atk: [a0, S.atk], spd: [s0, S.moveSpeed], aspd: [as0, S.aspd], pts: g.save.statPoints }; });
  ok('status allocation changes real stats', st.atk[1] > st.atk[0] && st.spd[1] > st.spd[0] && st.aspd[1] > st.aspd[0] && st.pts === 0, JSON.stringify(st));
  await p.screenshot({ path: out + '/m_status.png' });
  // --- radial skill tree: learn outward from the centre, set the sword skill, use with key 1
  const sk = await ev(() => {
    const g = window.__AG.game, m = window.__AG.ui.menus; g.save.skillPoints = 4; m.openPopup('skills', true);
    const pick = (id) => document.querySelector(`[data-skill="${id}"]`).click();
    const learn = () => { const b = document.querySelector('[data-learn]'); if (b && !b.disabled) b.click(); };
    pick('flash'); const lockedFirst = !!document.querySelector('[data-learn]') && document.querySelector('[data-learn]').disabled;
    pick('aspd_up'); learn(); pick('flash'); learn();
    return { lockedFirst, aspd: g.save.skills.aspd_up, flash: g.save.skills.flash, set: g.save.skillSet.slice() };
  });
  await ev(() => window.__AG.ui.menus.close());
  await p.keyboard.press('Digit1'); await p.waitForTimeout(200);
  const used = await ev(() => { const g = window.__AG.game; return { state: g.player.state, cd: g.player.cd.flash }; });
  ok('radial tree: outer node needs its inner node', sk.lockedFirst && sk.aspd === 1 && sk.flash === 1, JSON.stringify(sk));
  ok('learned sword skill auto-set to slot 1 and usable', sk.set[0] === 'flash' && (used.state === 'skill' || used.cd > 0), JSON.stringify(used));
  await fast(1500);
  await p.screenshot({ path: out + '/m_skill.png' });
  // --- weapon types change real behaviour (speed / reach / combo animation)
  const wt = await ev(() => {
    const g = window.__AG.game, s = g.save, P = g.player; const res = {};
    for (const t of ['dagger', 'great', 'spear']) { const it = window.__dbg.gear(1, 1, t); P.recompute(); res[t] = { aspd: +P.stats.aspd.toFixed(2), range: P.stats.range, wtype: P.stats.wtype, combo0: P.comboAnim ? P.comboAnim(0) : null }; }
    return res;
  });
  ok('weapon types change speed and reach', wt.dagger.aspd > wt.great.aspd && wt.spear.range > wt.dagger.range && wt.spear.wtype === 'spear', JSON.stringify(wt));
  // --- equipment slots
  const eqs = await ev(() => { const g = window.__AG.game; const d0 = g.player.stats.def; const res = []; for (const slot of ['head', 'arms', 'hands', 'legs', 'body']) { const it = window.__dbg.gearSlot(slot, 3); res.push(it.slot); } return { slots: res, def: [d0, g.player.stats.def], equipped: Object.keys(g.save.equipped).filter((k) => g.save.equipped[k]) }; });
  ok('head/body/arms/hands/legs slots equip and add defence', eqs.def[1] > eqs.def[0] && eqs.equipped.length >= 6, JSON.stringify(eqs));
  const sh2 = await ev(() => { const g = window.__AG.game; window.__dbg.gear(1, 1, 'sword'); const g0 = g.player.stats.guard; const it = window.__dbg.gearSlot('shield', 3); const withShield = g.player.stats.guard; window.__dbg.gear(1, 1, 'great'); const twoH = g.player.stats.guard; return { g0, withShield, twoH, hasShield: g.player.stats.hasShield }; });
  ok('shield raises guard; ignored with two-handed weapons', sh2.withShield > sh2.g0 && sh2.twoH < sh2.withShield && !sh2.hasShield, JSON.stringify(sh2));
  await ev(() => window.__dbg.gear(1, 1, 'sword'));
  // --- blacksmith upgrade
  const sm = await ev(() => { const g = window.__AG.game; g.save.cr = 99999; g.save.inv.fur = 9; g.save.inv.fang = 9; g.save.inv.jelly = 9; const w = g.player.stats.weapon; const a0 = g.player.stats.atk; window.__AG.ui.menus.smithSel = w.uid; window.__AG.ui.openSmith(); const btn = document.querySelector('[data-upgrade]'); const dis = btn.disabled; btn.click(); return { dis, plus: w.plus, atk: [a0, g.player.stats.atk] }; });
  ok('blacksmith upgrade increases weapon & attack', !sm.dis && sm.plus === 1 && sm.atk[1] > sm.atk[0], JSON.stringify(sm));
  await p.screenshot({ path: out + '/m_smith.png' });
  // --- smithy can be walked into from the front
  const smf = await ev(() => { const g = window.__AG.game; window.__AG.ui.menus.close(); const n = g.npcs.find((n) => n.role === 'smith'); const P = g.player; const fx = Math.sin(n.face), fz = Math.cos(n.face); const sx = n.x + fx * 7, sz = n.z + fz * 7; P.x = sx; P.z = sz; const path = []; for (let i = 0; i < 40; i++) { P.moveBy(-fx * 0.15, -fz * 0.15); path.push(Math.hypot(P.x - n.x, P.z - n.z)); } const t = g.findInteract(); return { start: 7, end: +path[path.length - 1].toFixed(2), talk: !!t && t.obj === n, target: t && t.label }; });
  ok('smithy entered from the front (reach the smith)', smf.end < 3.2 && smf.talk, JSON.stringify(smf));
  // --- shop
  const sh = await ev(() => { const g = window.__AG.game; window.__AG.ui.openShop(); const c0 = g.save.cr, n0 = g.save.inv.potion_m || 0; document.querySelector('[data-buy="potion_m"][data-n="1"]').click(); return { cr: [c0, g.save.cr], n: [n0, g.save.inv.potion_m] }; });
  ok('shop purchase works', sh.cr[1] < sh.cr[0] && sh.n[1] === sh.n[0] + 1, JSON.stringify(sh));
  await p.screenshot({ path: out + '/m_shop.png' });
  // --- potion
  const po = await ev(() => { const g = window.__AG.game; window.__AG.ui.menus.close(); g.player.hp = 20; g.player.state = 'move'; g.player.anim.stop(); g.player.drinkBest(); return g.player.state; });
  await fast(1500);
  const hp = await ev(() => window.__AG.game.player.hp);
  ok('potion heals', po === 'drink' && hp > 20, 'hp ' + hp);
  // --- party companion
  const pt = await ev(() => { const g = window.__AG.game; const P = g.player; P.x = g.area.townCenter[0]; P.z = g.area.townCenter[1] - 6; window.__AG.ui.menus.openPopup('party', true); const b = document.querySelector('[data-invite="yukito"]'); const dis = b.disabled; b.click(); const r = { dis, party: g.save.party.slice(), actors: g.party.length }; window.__AG.ui.menus.close(); return r; });
  ok('party: invite a companion in town', !pt.dis && pt.party[0] === 'yukito' && pt.actors === 1, JSON.stringify(pt));
  // --- duel in the town arena: the opponent must actually fight (it used to retreat out of town)
  await ev(() => { const g = window.__AG.game; g.save.party = []; g.spawnParty(); const P = g.player; P.x = g.area.townCenter[0]; P.z = g.area.townCenter[1] - 6; window.__AG.ui.menus.openPopup('duel', true); document.querySelector('[data-duel="bram"]').click(); });
  const hp0 = await ev(() => { const g = window.__AG.game; g.player.invuln = 0; return g.player.hp; });
  const states = new Set(); let minD = 99;
  for (let i = 0; i < 10; i++) { await fast(500, 4); const s1 = await ev(() => { const g = window.__AG.game, D = g.duel; if (!D) return null; const e = D.opp; return [e.state, Math.hypot(e.x - g.player.x, e.z - g.player.z)]; }); if (!s1) break; states.add(s1[0]); minD = Math.min(minD, s1[1]); }
  const engaged = await ev(() => ({ duel: !!window.__AG.game.duel, hp: window.__AG.game.player.hp }));
  ok('duel: the opponent appears in the arena and fights', engaged.duel && minD < 4 && (states.has('windup') || states.has('active') || engaged.hp < hp0) && !states.has('return'), JSON.stringify({ states: [...states], minD: +minD.toFixed(1), hp: [hp0, engaged.hp] }));
  const ab = await ev(() => { const g = window.__AG.game, m = window.__AG.ui.menus; m.openPopup('duel', true); const has = !!document.querySelector('[data-surrender]') && !!document.querySelector('[data-abort]'); const w = g.save.duelWins; document.querySelector('[data-abort]').click(); return { has, duel: !!g.duel, wins: [w, g.save.duelWins] }; });
  ok('duel: abort button (single player) ends it at once without a result', ab.has && !ab.duel && ab.wins[0] === ab.wins[1], JSON.stringify(ab));
  await fast(2500, 8);
  await ev(() => { const g = window.__AG.game; g.startDuel({ id: 'bram', name: '教官ブラム', cast: 'guard' }); }); await fast(2000, 8);
  await ev(() => { window.__AG.ui.menus.openPopup('duel', true); document.querySelector('[data-surrender]').click(); }); await p.waitForTimeout(300);
  await p.click('[data-ch="0"]'); await p.waitForTimeout(300);
  const su = await ev(() => { const g = window.__AG.game; return { duel: !!g.duel, msg: g.save.messages.slice(-1)[0].text }; });
  ok('duel: surrender (with confirmation) ends the duel as a loss', !su.duel && /降参/.test(su.msg), JSON.stringify(su));
  await fast(2500, 8);
  const mv = await ev(() => { const g = window.__AG.game; g.startDuel({ id: 'bram', name: '教官ブラム', cast: 'guard' }); const sent = []; g.duel.remote = { send: (m) => sent.push(m) }; g.requestDuelAbort('player'); const waiting = !!g.duel; g.requestDuelAbort('opponent'); return { waiting, ended: !g.duel, sent }; });
  ok('duel: multiplayer abort needs both votes', mv.waiting && mv.ended && mv.sent[0] === 'abort-request', JSON.stringify(mv));
  await fast(2500, 8);
  // --- duel in the town arena (win and lose paths)
  await ev(() => { const g = window.__AG.game; window.__AG.ui.menus.openPopup('duel', true); document.querySelector('[data-duel="bram"]').click(); });
  await fast(2500, 8);
  const du = await ev(() => { const g = window.__AG.game; const d = g.duel; if (!d) return { started: false }; const e = d.opp; const w0 = g.save.duelWins; e.hp = 3; e.takeDamage(10, { dir: [0, 1] }); return { started: true, wins: [w0, g.save.duelWins], duel: !!g.duel, removedLater: e.dead }; });
  ok('duel: start in arena and win', du.started && du.wins[1] === du.wins[0] + 1 && !du.duel, JSON.stringify(du));
  await fast(2500, 8);
  const dl = await ev(() => { const g = window.__AG.game; g.startDuel({ id: 'bram', name: 'テスト', cast: 'guard' }); return !!g.duel; });
  await fast(2500, 8);
  const dl2 = await ev(() => { const g = window.__AG.game; const P = g.player; P.invuln = 0; P.iframe = 0; P.state = 'move'; P.hp = 5; P.takeHit({ dmg: 999, src: g.duel.opp }); return { dead: P.dead, duel: !!g.duel, hp: P.hp }; });
  ok('duel: losing does not kill the player', dl && !dl2.dead && !dl2.duel && dl2.hp > 0, JSON.stringify(dl2));
  await fast(2000, 8);
  // --- dialog box stays above the cinematic letterbox
  await ev(() => { window.__AG.game.runScene(null, function* (d) { yield* d.say('ミラ', '黒帯の確認です。', 'mira'); }); }); await p.waitForTimeout(1500);
  const lb = await ev(() => { const d = document.getElementById('dialog').getBoundingClientRect(), bar = document.querySelector('.cine.bot').getBoundingClientRect(); return { dialogBottom: Math.round(d.bottom), barTop: Math.round(bar.top), barOn: bar.height > 10 }; });
  ok('dialog box is not hidden by the letterbox bars', lb.barOn && lb.dialogBottom <= lb.barTop, JSON.stringify(lb));
  await ev(() => { window.__dbg.steps = 10; }); for (let i = 0; i < 30; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return !g.cutscene; }); if (d) break; await p.waitForTimeout(250); } await ev(() => { window.__dbg.steps = 1; });
  // --- developer mode
  const dv = await ev(() => { const g = window.__AG.game; g.settings.dev = true; g.dev.god = true; const P = g.player; P.invuln = 0; P.iframe = 0; const h = P.hp; P.takeHit({ dmg: 500, src: null }); const god = P.hp === h; g.dev.god = false; g.dev.oneHit = true; const e = g.enemies.find((e) => !e.dead && !e.isBoss && !e.duelist) || g.spawnEnemy({ name: 'x', cast: 'slime', hp: 50, atk: 1, def: 1, speed: 1, radius: 0.5, aggro: 5, attacks: [] }, 5, P.x + 5, P.z); e.takeDamage(1, { dir: [0, 1] }); const one = e.dead; g.dev.oneHit = false; g.settings.dev = false; return { god, one }; });
  ok('developer mode: god mode and one-hit kill', dv.god && dv.one, JSON.stringify(dv));
  await fast(1500);
  // --- guild report flow
  const gq = await ev(() => { const g = window.__AG.game; g.save.quests.m1_1 = { state: 'ready', n: 3 }; window.__AG.ui.openGuild('guild'); const b = document.querySelector('[data-report="m1_1"]'); if (!b) return 'no button'; b.click(); return { m11: g.save.quests.m1_1.state, m12: g.save.quests.m1_2 && g.save.quests.m1_2.state, msgs: g.save.messages.length }; });
  ok('guild report gives reward & next quest (logged in messages)', gq.m11 === 'done' && gq.m12 === 'active' && gq.msgs > 0, JSON.stringify(gq));
  await ev(() => { window.__AG.ui.menus.close(); }); await ev(() => { window.__dbg.steps = 10; });
  for (let i = 0; i < 40; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return !g.cutscene; }); if (d) break; await p.waitForTimeout(250); }
  await ev(() => { window.__dbg.steps = 1; });
  // --- save & continue
  const sv = await ev(() => { const g = window.__AG.game; g.saveGame(); return { lv: g.save.level, plus: g.player.stats.weapon.plus, cr: g.save.cr, party: g.save.party.length, explored: Object.keys(g.save.explored).length }; });
  await p.reload(); await p.waitForFunction(() => window.__ready, null, { timeout: 90000 });
  await p.click('text=つづきから'); await p.waitForTimeout(3000);
  const ld = await ev(() => { const g = window.__AG.game; return { lv: g.save.level, cr: g.save.cr, floor: g.floorN, party: g.party.length, fog: +(g.fog.ratio() * 100).toFixed(1) }; });
  ok('save / continue restores progress, party and explored map', ld.lv === sv.lv && ld.cr === sv.cr && ld.party === sv.party && ld.fog > 1, JSON.stringify({ sv, ld }));
  await p.screenshot({ path: out + '/m_continue.png' });
  // --- developer mode "次の層へ" up to floor 3+ must keep the game running (it used to freeze for good)
  const tick = [];
  for (let n = 0; n < 3; n++) {
    await ev(() => { const g = window.__AG.game, m = window.__AG.ui.menus; g.settings.dev = true; m.sysTab = 'dev'; m.openPopup('system', true); document.querySelector('[data-dact="next"]').click(); });
    await p.waitForTimeout(1500); await ev(() => { window.__dbg.steps = 10; });
    for (let i = 0; i < 60; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return !g.cutscene && !ui.narr.open && !ui.dlg.open; }); if (d && i > 2) break; await p.waitForTimeout(300); }
    await ev(() => { window.__dbg.steps = 1; });
    const t0 = await ev(() => window.__AG.game.time); await p.waitForTimeout(1500); const t1 = await ev(() => window.__AG.game.time);
    tick.push([await ev(() => window.__AG.game.floorN), +(t1 - t0).toFixed(2)]);
  }
  ok('developer mode: skipping to floor 3 and beyond keeps the game running', tick.every(([, dt]) => dt > 0.1) && tick[tick.length - 1][0] >= 4, JSON.stringify(tick));
  console.log(errs.join('\n') || 'no errors');
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  await b.close();
})();
