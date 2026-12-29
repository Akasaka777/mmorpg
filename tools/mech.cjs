// Mechanics verification (v2): node tools/mech.cjs <outdir> [a|b|c]
// combat defence, results popup, stats, sword-skill set, weapon types, smith, shop, potion, gear, guild,
// jump / dodge / camera look-up, minimap orientation, wall push-back, fog of war, party, duel, ring menu,
// developer mode, save & continue, level cap / EXP table (v2.7), field relief and the terraced country (v2.8),
// stamina and the kingdom's services (v2.9), guard / parry motions per weapon and black eyes (v2.9.1),
// dodge kinds and the walk-in buildings (v2.10), the inn's upper storey (v2.10.1), the guild's upper storey and the building
// styles of each floor (v2.11), the one-handed grip (v2.11.1), the floating castle: the tower's great gate, the larger island,
// the villages and the colosseum (v3.0), floor 50: its monsters, the area boss in its lair, the dragon guardian and named drops (v4.2),
// v5: exhaustion, overloaded swings, individual values, weapon proficiency, upgrade points, armour weight, the smith's tabs, v5 saves.
// v0.6: the skill menu (equipped weapon tab only, no common tree), Quests under MAP, the unique skill 二刀流 (unlock, two swords, skills).
// v0.6.1: one STR point = +2 strength (points given back), where a put-away weapon is carried, the 二刀流 fixes, the unique skill 神聖剣.
const { chromium } = require('playwright');
const out = process.argv[2] || '.', runs = (k) => !process.argv[3] || process.argv[3] === k; // (parts a, b, c can run at the same time: node tools/mech.cjs <outdir> [a|b|c])
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(90000); // (the world is drawn without a graphics card here: loading may take half a minute)
  const errs = []; p.on('pageerror', (e) => errs.push('pageerror ' + e.message + ' @ ' + (e.stack || '').split('\n')[1])); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const ev = (fn, a) => p.evaluate(fn, a);
  let fails = 0;
  const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
  // the game's own clock: with a slow picture (no graphics card) few frames fit into a second, so waits also ask for enough game time
  const clock = () => ev(() => (window.__AG.game ? window.__AG.game.time : 0));
  const fast = async (ms, n = 6) => { await ev((n) => { window.__dbg.steps = n; }, n); const c0 = await clock(), t0 = Date.now(); await p.waitForTimeout(ms); while ((await clock()) - c0 < ms * 0.0007 && Date.now() - t0 < ms * 4) await p.waitForTimeout(50); await ev(() => { window.__dbg.steps = 1; }); };
  await require('./testlock.cjs')(p);
  await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready, null, { timeout: 90000 });
  await ev(() => localStorage.clear()); await p.click('text=はじめから'); await p.waitForTimeout(400);
  const eyeSw = await ev(() => [...document.querySelectorAll('[data-k="eyes"]')].map((e) => e.dataset.v)); await p.click('[data-k="eyes"][data-v="#26222b"]').catch(() => {}); await p.waitForTimeout(300);
  await p.click('#cGo'); await p.waitForTimeout(1200);
  await ev(() => { window.__dbg.steps = 10; });
  for (let i = 0; i < 100; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && !g.cutscene && !ui.narr.open; }); if (d && i > 3) break; await p.waitForTimeout(300); }
  await ev(() => { window.__dbg.steps = 1; });
  if (runs('a')) {
  // --- ring menu: Esc drops 5 icons, context list, popup, Esc steps back
  const colX = () => ev(() => { const r = document.querySelector('.rcol').getBoundingClientRect(); return Math.round(r.left + r.width / 2); });
  await p.keyboard.press('Escape'); await p.waitForTimeout(1000);
  const ring = await ev(() => document.querySelectorAll('.ric').length);
  const iconText = await ev(() => [...document.querySelectorAll('.ric')].map((r) => r.innerText.replace(/\d+/g, '').trim()).join(''));
  const xc = await colX();
  await p.click('.ric[data-g="status"]'); await p.waitForTimeout(900);
  const xs = await colX();
  const ctx = await ev(() => [...document.querySelectorAll('.ci b')].map((b) => b.textContent));
  // v0.6: Quests left STATUS for MAP (under Map)
  const ctxMap = await ev(() => { const m = window.__AG.ui.menus; m.showCtx('map'); const r = [...document.querySelectorAll('.ci b')].map((b) => b.textContent); m.showCtx('status'); return r; });
  await p.waitForTimeout(500);
  await p.click('.ci[data-p="player"]'); await p.waitForTimeout(900);
  const pop = await ev(() => !!document.querySelector('.win.pop')); const xp = await colX();
  const rlPlayer = await ev(() => +getComputedStyle(document.querySelector('.ringmenu')).getPropertyValue('--rl'));
  await p.click('.ci[data-p="skills"]'); await p.waitForTimeout(500);
  const rlSkills = await ev(() => +getComputedStyle(document.querySelector('.ringmenu')).getPropertyValue('--rl'));
  // v0.14: the column of icons, the first tab and the popup, for every tab of three groups
  const spots = []; for (const pg of ['skills', 'items', 'equip', 'player']) { const c = await p.$(`.ci[data-p="${pg}"]`); if (!c) { spots.push('no ' + pg); continue; } await c.click(); await p.waitForTimeout(500); spots.push(await ev(() => ['.rcol', '.ci', '.win.pop'].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.width, q === '.win.pop' ? r.height : 0].map(Math.round).join(); }).join(' / '))); }
  await p.screenshot({ path: out + '/m_ring.png' });
  // (each Esc is read on the next game frame, which can take ~0.7 s under software rendering: wait for one to be handled before the next)
  await p.keyboard.press('Escape'); await p.waitForFunction(() => !window.__AG.ui.menus.pop, null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(900);
  const xl = await colX();
  await p.keyboard.press('Escape'); await p.waitForFunction(() => !window.__AG.ui.menus.group, null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(900);
  const xb = await colX();
  await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  const closed = await ev(() => !window.__AG.ui.modalOpen());
  ok('ring menu: icons drop to the centre, slide left with the list and to the far left with a popup, and step back to the right with every Esc (v0.14.0.1); no labels under icons', Math.abs(xc - 640) < 8 && xs < xc - 40 && xp < xs - 200 && xp < 80 && Math.abs(xl - xs) < 2 && Math.abs(xb - 640) < 8 && iconText === '', JSON.stringify({ xc, xs, xp, xl, xb, iconText }));
  ok('ring menu: neither the round icons nor the tabs move, whichever tab is opened; every popup has the same size (v0.14)', rlSkills === rlPlayer && rlSkills > 0 && new Set(spots).size === 1, JSON.stringify({ rlPlayer, rlSkills, spots: [...new Set(spots)] }));
  ok('ring menu: 5 icons, context list, popup, Esc back; Quests under MAP (v0.6)', ring === 5 && ctx.join(',') === 'Player,Skills,Items,Equipment' && ctxMap.join(',') === 'Map,Quests' && pop && closed, `${ring} ${ctx.join(',')} map=${ctxMap.join(',')} pop=${pop} closed=${closed}`);
  // --- defence logic
  const r = await ev(() => {
    const g = window.__AG.game, P = g.player; const z = g.zones.find((z) => z.def.enemies.includes('bite_wolf')); P.x = z.c[0]; P.z = z.c[1]; P.y = g.area.heightAt(P.x, P.z); g.activateZone(z, true);
    let e = g.enemies.find((e) => e.kindId === 'bite_wolf' && !e.dead) || g.spawnEnemy(window.__dbg.f50.ENEMIES.bite_wolf, 1, P.x, P.z + 2, { id: 'bite_wolf' }); if (e.state === 'lurk') e.state = 'idle'; e.x = P.x; e.z = P.z + 2; P.face = P.angleTo(e); e.face = e.angleTo(P); // (the zone's spawns are random; v0.11: its wolves lie hidden in the tall grass at first)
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
  // --- jump (Space) and dodge (Ctrl; v0.5.1)
  await ev(() => { const P = window.__AG.game.player; P.state = 'move'; P.anim.stop(); });
  await p.keyboard.down('Space'); await p.waitForTimeout(120); await p.keyboard.up('Space'); await p.waitForTimeout(250);
  const jmp = await ev(() => { const P = window.__AG.game.player; return { lift: P.lift, vy: P.vy }; });
  ok('Space jumps', jmp.lift > 0.05, JSON.stringify(jmp));
  await fast(1200);
  await p.keyboard.down('ControlLeft'); await p.waitForTimeout(120); await p.keyboard.up('ControlLeft'); await p.waitForTimeout(100);
  const ddg = await ev(() => { const P = window.__AG.game.player; return { state: P.state, iframe: P.iframe, cd: P.dodgeCd }; });
  ok('Ctrl dodges with i-frames', ddg.state === 'dodge' || ddg.cd > 0, JSON.stringify(ddg));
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
  const before = await ev(() => { const g = window.__AG.game; const e = g.enemies.find((e) => !e.dead && e.kindId === 'bite_wolf'); g.lastPlayerHit = g.time; g.player.dealDamage(e, { mul: 999 }); return { exp: g.save.exp, cr: g.save.cr, lv: g.save.level, dead: e.dead }; });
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
  const st = await ev(() => { const g = window.__AG.game, m = window.__AG.ui.menus; g.save.statPoints = 6; const a0 = g.player.stats.atk, s0 = g.player.stats.moveSpeed, as0 = g.player.stats.aspd; m.openPopup('player', true); for (const id of ['str', 'str', 'agi', 'agi', 'vit', 'dex']) document.querySelector(`[data-alloc="${id}"]`).click(); const S = g.player.stats; return { atk: [a0, S.atk], spd: [s0, S.moveSpeed], aspd: [as0, S.aspd], pts: g.save.statPoints }; });
  ok('status allocation changes real stats', st.atk[1] > st.atk[0] && st.spd[1] > st.spd[0] && st.aspd[1] > st.aspd[0] && st.pts === 0, JSON.stringify(st));
  await p.screenshot({ path: out + '/m_status.png' });
  // --- weapon skill tree (v2.2): opens on the equipped weapon's tree, learn outward, set, use with key 1
  const sk = await ev(() => {
    const g = window.__AG.game, m = window.__AG.ui.menus; g.save.skillPoints = 4; g.save.level = Math.max(g.save.level, 5); m.skillTree = null; m.openPopup('skills', true);
    const tree = document.querySelector('.skillpop .head .tab.on') ? document.querySelector('.skillpop .head .tab.on').dataset.ptab : null;
    const pick = (id) => document.querySelector(`[data-skill="${id}"]`).click();
    const learn = () => { const b = document.querySelector('[data-learn]'); if (b && !b.disabled) b.click(); };
    pick('sword_flash'); const lockedFirst = !!document.querySelector('[data-learn]') && document.querySelector('[data-learn]').disabled;
    pick('sword_cross'); learn(); pick('sword_flash'); learn();
    // wheel zoom + right-drag pan on the tree view
    const st = document.querySelector('.stree'); const t0 = st.style.transform; const sv = document.querySelector('.sview'); const r = sv.getBoundingClientRect();
    sv.dispatchEvent(new WheelEvent('wheel', { deltaY: -240, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true }));
    const t1 = document.querySelector('.stree').style.transform;
    sv.dispatchEvent(new MouseEvent('mousedown', { button: 2, clientX: r.left + 100, clientY: r.top + 100, bubbles: true }));
    window.dispatchEvent(new MouseEvent('mousemove', { button: 2, buttons: 2, clientX: r.left + 160, clientY: r.top + 140, bubbles: true }));
    window.dispatchEvent(new MouseEvent('mouseup', { button: 2, clientX: r.left + 160, clientY: r.top + 140, bubbles: true }));
    const t2 = document.querySelector('.stree').style.transform;
    return { tree, lockedFirst, cross: g.save.skills.sword_cross, flash: g.save.skills.sword_flash, set: g.save.skillSet.slice(), zoom: t0 !== t1, pan: t1 !== t2, t: [t0, t1, t2] };
  });
  await ev(() => window.__AG.ui.menus.close());
  await p.keyboard.press('Digit1'); await p.waitForTimeout(200);
  // a sheathed weapon is drawn first, then the skill runs
  let used = null; for (let i = 0; i < 40; i++) { used = await ev(() => { const g = window.__AG.game; return { state: g.player.state, cd: g.player.cd.sword_cross }; }); if (used.state !== 'draw') break; await p.waitForTimeout(150); }
  ok('skill tree opens on the equipped weapon tree; outer node needs its inner node', sk.tree === 'sword' && sk.lockedFirst && sk.cross === 1 && sk.flash === 1, JSON.stringify(sk));
  ok('skill tree: wheel zoom and right-drag pan', sk.zoom && sk.pan, JSON.stringify(sk.t));
  ok('learned sword skill auto-set to slot 1 and usable', sk.set[0] === 'sword_cross' && (used.state === 'skill' || used.cd > 0), JSON.stringify(used));
  await fast(1500);
  // a sword skill of another weapon type can be set but does not fire
  const wrong = await ev(() => {
    const g = window.__AG.game, s = g.save, P = g.player; s.skills.dagger_root = 1; s.skills.dagger_a1 = 0;
    const art = Object.keys(window.__AG.SKILL_BY_ID || {}).find((k) => window.__AG.SKILL_BY_ID[k].wt === 'dagger' && window.__AG.SKILL_BY_ID[k].type === 'art');
    if (!art) return { art: null };
    s.skills[art] = 1; s.skillSet[1] = art; P.recompute(); P.state = 'move'; P.anim.stop(); P.cd = {}; window.__AG.ui.skillEls = null;
    return { art };
  });
  if (wrong.art) { await p.keyboard.press('Digit2'); await p.waitForTimeout(200); }
  const wrong2 = await ev((a) => { const g = window.__AG.game; return { state: g.player.state, cd: a ? g.player.cd[a] || 0 : -1 }; }, wrong.art);
  ok('a sword skill of another weapon type does not fire', !!wrong.art && wrong2.state !== 'skill' && !wrong2.cd, JSON.stringify({ wrong, wrong2 }));
  await ev(() => { const s = window.__AG.game.save; s.skillSet[1] = null; });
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
  const eqs = await ev(() => { const g = window.__AG.game; const d0 = g.player.stats.def; const res = []; for (const slot of ['head', 'lower', 'hands', 'feet', 'body']) { const it = window.__dbg.gearSlot(slot, 3); res.push(it.slot); } return { slots: res, def: [d0, g.player.stats.def], equipped: Object.keys(g.save.equipped).filter((k) => g.save.equipped[k]) }; });
  ok('hat / upper / lower / hands / feet slots equip and add defence', eqs.def[1] > eqs.def[0] && eqs.equipped.length >= 6, JSON.stringify(eqs));
  const sh2 = await ev(() => { const g = window.__AG.game; window.__dbg.gear(1, 1, 'sword'); const g0 = g.player.stats.guard; const it = window.__dbg.gearSlot('shield', 3); const withShield = g.player.stats.guard; window.__dbg.gear(1, 1, 'great'); const twoH = g.player.stats.guard; return { g0, withShield, twoH, hasShield: g.player.stats.hasShield }; });
  ok('shield raises guard; ignored with two-handed weapons', sh2.withShield > sh2.g0 && sh2.twoH < sh2.withShield && !sh2.hasShield, JSON.stringify(sh2));
  await ev(() => { window.__dbg.gear(1, 1, 'sword'); const g = window.__AG.game; g.save.stats.str = 80; g.player.recompute(); }); // v4: strong enough to carry the full test kit (190; v0.6.1: 2 strength a point -> 210)
  // --- blacksmith upgrade
  const sm = await ev(() => { const g = window.__AG.game; g.save.cr = 99999; g.save.inv.fur = 9; g.save.inv.fang = 9; g.save.inv.jelly = 9; const w = g.player.stats.weapon; const a0 = g.player.stats.atk; window.__AG.ui.menus.smithSel = w.uid; window.__AG.ui.openSmith(); const btn = document.querySelector('[data-upgrade]'); const dis = btn.disabled; const rnd = Math.random; let k = 0; Math.random = () => (k++ ? 0 : 0.95); btn.click(); Math.random = rnd; return { dis, plus: w.plus, sharp: (w.up || {}).sharp, atk: [a0, g.player.stats.atk] }; }); // (v5: 10 points, all to sharpness)
  ok('blacksmith upgrade: +1 and 1-10 points into one random parameter (10 to sharpness here) raise attack', !sm.dis && sm.plus === 1 && sm.sharp === 10 && sm.atk[1] > sm.atk[0], JSON.stringify(sm));
  await p.screenshot({ path: out + '/m_smith.png' });
  // --- smithy can be walked into from the front
  const smf = await ev(() => { const g = window.__AG.game; window.__AG.ui.menus.close(); const n = g.npcs.find((n) => n.role === 'smith'); const P = g.player; const fx = Math.sin(n.face), fz = Math.cos(n.face); const sx = n.x + fx * 7, sz = n.z + fz * 7; P.x = sx; P.z = sz; P.y = g.area.heightAt(sx, sz); const path = []; for (let i = 0; i < 40; i++) { P.moveBy(-fx * 0.15, -fz * 0.15); path.push(Math.hypot(P.x - n.x, P.z - n.z)); } const t = g.findInteract(); return { start: 7, end: +path[path.length - 1].toFixed(2), talk: !!t && t.obj === n, target: t && t.label }; });
  ok('smithy entered from the front (reach the smith)', smf.end < 3.2 && smf.talk, JSON.stringify(smf));
  // --- shop
  const sh = await ev(() => { const g = window.__AG.game; window.__AG.ui.openShop(); const c0 = g.save.cr, n0 = g.save.inv.potion_m || 0; document.querySelector('[data-buy="potion_m"]').click(); return { cr: [c0, g.save.cr], n: [n0, g.save.inv.potion_m] }; });
  ok('shop purchase works', sh.cr[1] < sh.cr[0] && sh.n[1] === sh.n[0] + 1, JSON.stringify(sh));
  await p.screenshot({ path: out + '/m_shop.png' });
  // --- potion
  await ev(() => { const g = window.__AG.game; window.__AG.ui.menus.close(); g.save.belt = ['potion_s']; g.save.beltI = 0; g.save.inv.potion_s = 5; g.player.hp = 20; g.player.state = 'move'; g.player.anim.stop(); });
  await p.keyboard.press('KeyE'); await p.waitForTimeout(150);
  const po = await ev(() => window.__AG.game.player.state);
  await fast(1500);
  const hp = await ev(() => window.__AG.game.player.hp);
  ok('potion from the item belt (E) heals', po === 'drink' && hp > 20, po + ' hp ' + hp);
  // --- party companion
  const pt = await ev(() => { const g = window.__AG.game; const P = g.player; P.x = g.area.townCenter[0]; P.z = g.area.townCenter[1] - 6; window.__AG.ui.menus.openPopup('party', true); const b = document.querySelector('[data-invite="yukito"]'); const dis = b.disabled; b.click(); const r = { dis, party: g.save.party.slice(), actors: g.party.length }; window.__AG.ui.menus.close(); return r; });
  ok('party: invite a companion in town', !pt.dis && pt.party[0] === 'yukito' && pt.actors === 1, JSON.stringify(pt));
  // --- duel in the town arena: the opponent must actually fight (it used to retreat out of town)
  await ev(() => { const g = window.__AG.game; g.save.party = []; g.spawnParty(); const P = g.player; P.x = g.area.townCenter[0]; P.z = g.area.townCenter[1] - 6; window.__AG.ui.menus.openPopup('duel', true); document.querySelector('[data-duel="bram"]').click(); });
  const hp0 = await ev(() => { const g = window.__AG.game; g.player.invuln = 0; return g.player.hp; });
  const states = new Set(); let minD = 99;
  // sample by game time (about 12 s), not by a fixed number of real-time waits: under software rendering the game can
  // advance only ~3 s in 10 waits, before the opponent has closed in
  const t0d = await ev(() => window.__AG.game.time);
  for (let i = 0; i < 60; i++) { await fast(500, 4); const s1 = await ev(() => { const g = window.__AG.game, D = g.duel; if (!D) return null; const e = D.opp; return [e.state, Math.hypot(e.x - g.player.x, e.z - g.player.z), g.time]; }); if (!s1) break; states.add(s1[0]); minD = Math.min(minD, s1[1]); if (s1[2] - t0d > 12 || (minD < 4 && (states.has('windup') || states.has('active')))) break; }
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
  await ev(() => { window.__AG.game.runScene(null, function* (d) { yield* d.say('ミラ', '黒帯の確認です。', 'mira'); }); }); await p.waitForTimeout(1500); await p.waitForFunction(() => document.querySelector('.cine.bot').getBoundingClientRect().height > 10, null, { timeout: 10000 }).catch(() => {}); await p.waitForTimeout(800); // (the bars slide in)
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
  // --- v2.2 guild: Social → Guild expands into 情報 / 加入申請 / 設立; founding never adds party members; master settings
  const gd = await ev(() => {
    const g = window.__AG.game, m = window.__AG.ui.menus, s = g.save; s.guild = null; s.guildApp = null;
    s.party = ['yukito']; g.spawnParty(); s.cr = 999999; s._dw = s.duelWins; s.duelWins = 200; s.level = Math.max(s.level, 20); g.player.recompute();
    m.openRing(); m.showCtx('social'); document.querySelector('.ci[data-p="guild"]').click();
    const subs = [...document.querySelectorAll('.ci.sub')].map((c) => c.dataset.p);
    document.querySelector('.ci[data-p="guild_found"]').click();
    const inp = document.getElementById('gName'); inp.value = 'テスト団'; inp.dispatchEvent(new Event('input'));
    document.querySelector('[data-grec="open"]').click();
    const sel = document.getElementById('gMinLv'); sel.value = '5'; sel.dispatchEvent(new Event('change'));
    const btn = document.querySelector('[data-gfound]'); const dis = btn.disabled; btn.click();
    const G = s.guild; return { subs, dis, kind: G && G.kind, members: G && G.members.length, recruit: G && G.settings.recruit, minLv: G && G.settings.minLv, pop: m.pop };
  });
  ok('guild: Social → Guild opens 情報 / 加入申請 / 設立 sub-menus', gd.subs.join() === 'guild_info,guild_join,guild_found', JSON.stringify(gd.subs));
  ok('guild: founding with a party does not add the party as members; master settings saved', gd.kind === 'own' && gd.members === 0 && gd.recruit === 'open' && gd.minLv === 5 && !gd.dis, JSON.stringify(gd));
  const ga = await ev(() => {
    const g = window.__AG.game, s = g.save, G = s.guild; for (let i = 0; i < 40 && G.members.length < 2; i++) { G.lastApp = s.playTime - 999; g.guildTick(); }
    const m = window.__AG.ui.menus; G.settings.recruit = 'approval'; for (let i = 0; i < 40 && G.applicants.length < 1; i++) { G.lastApp = s.playTime - 999; g.guildTick(); }
    m.openPopup('guild_join', true); const n0 = G.members.length; const b = document.querySelector('[data-gok]'); if (b) b.click();
    return { joined: n0, after: G.members.length, apps: G.applicants.length, lvOk: G.members.every((a) => a.lv >= 5) };
  });
  ok('guild: applicants meet the conditions; open = join, approval = accept in 加入申請', ga.joined >= 2 && ga.after === ga.joined + 1 && ga.lvOk, JSON.stringify(ga));
  const gj = await ev(() => {
    const g = window.__AG.game, m = window.__AG.ui.menus, s = g.save; s.guild = null;
    m.openPopup('guild_join', true); document.querySelector('[data-gjoin="bluewall"]').click(); const open = s.guild && s.guild.kind === 'member' && s.guild.id === 'bluewall';
    s.guild = null; m.render(); document.querySelector('[data-gjoin="stargaze"]').click(); const pending = !!s.guildApp && !s.guild;
    s.playTime += 60; g.guildTick(); const accepted = s.guild && s.guild.id === 'stargaze';
    s.guild = null; s.party = []; g.spawnParty(); s.duelWins = s._dw; delete s._dw; m.close();
    return { open, pending, accepted };
  });
  ok('guild: join an open guild at once, an approval guild after review', gj.open && gj.pending && gj.accepted, JSON.stringify(gj));
  // --- v3.0 labyrinth tower: sealed until the floor's main quests reach the guardian quest, hidden until near; F opens its great gate (no loading)
  const tw = await ev(async () => {
    const g = window.__AG.game, s = g.save, A = g.area, P = g.player, lab = A.lab, ti = g.towerInfo(), f0 = ti.found; const had = s.quests.m1_3; delete s.quests.m1_3; g.updateTowerSeal();
    P.x = A.townCenter[0]; P.z = A.townCenter[1]; P.y = A.heightAt(P.x, P.z); g.updateTriggers(0.016); const locked0 = g.towerLocked(), vis0 = A.towerGroup.visible;
    P.x = A.entrance[0]; P.z = A.entrance[1]; P.y = A.heightAt(P.x, P.z); g.updateTriggers(0.016); const vis1 = A.towerGroup.visible, seal = !!(A.seal && A.seal.visible);
    g.openTowerGate(); await new Promise((r) => setTimeout(r, 400)); const dialog = !!document.querySelector('.win.choice'); window.__AG.ui.menus.close(); await new Promise((r) => setTimeout(r, 100));
    const shut = !lab.gate.want;
    s.quests.m1_3 = had || { state: 'active', n: 0 }; g.updateTowerSeal();
    const t = g.findInteract(), prompt = t && [t.label, t.prompt];
    await g.openTowerGate(); const open = !!lab.gate.want, kind = g.area.kind, same = g.area === A;
    const res = { locked0, vis0, vis1, seal, dialog, shut, open, kind, same, prompt, locked1: g.towerLocked(), seal1: !!(A.seal && A.seal.visible), label: A.interact.find((i) => i.id === 'entrance').label };
    lab.setDoor(lab.gate, false); ti.found = f0; if (!had) delete s.quests.m1_3; g.updateTowerSeal(); P.x = A.townCenter[0]; P.z = A.townCenter[1] - 6; P.y = A.heightAt(P.x, P.z); g.updateTriggers(0.016); return res;
  });
  ok('v3.0 tower: sealed until the guardian quest is given (the great gate refuses, seal shown); then F opens the gate in the same field (seamless)', tw.locked0 && tw.seal && tw.dialog && tw.shut && !tw.locked1 && !tw.seal1 && tw.open && tw.same && tw.kind === 'field' && tw.prompt && tw.prompt[0] === '迷宮楼の大扉' && tw.prompt[1] === '開ける', JSON.stringify(tw));
  ok('tower: hidden from afar, shown up close', !tw.vis0 && tw.vis1, JSON.stringify(tw));
  // --- v2.2 country (unchanged size) inside the v3.0 round island (diameter ~2.4 km) with a wide wild around it
  const ct = await ev(() => {
    const g = window.__AG.game, A = g.area; let land = 0, town = 0; const st = 5, [cx, cz] = A.islandCenter;
    for (let x = cx - 1250; x <= cx + 1250; x += st) for (let z = cz - 1250; z <= cz + 1250; z += st) if (A.onIsland(x, z)) { land++; if (A.isTown(x, z) && !A.villageAt(x, z, 4)) town++; }
    const m2 = st * st;
    const out = (x, z) => A.col.resolve(x, z, 0.5).map(Math.round);
    const wall = out(398, 0), wallS = out(0, 398);
    return {
      country: Math.round(town * m2 / 1000), island: Math.round(land * m2 / 1000), wild: Math.round((land - town) * m2 / 1000),
      clamp: A.townClamp(0, 0), clampE: A.townClamp(380, 0), clampOut: A.townClamp(600, -300),
      fog: g.fog.explored(150, 200) && g.fog.explored(-200, 60) && !g.fog.explored(-600, -800), name: A.countryName, area: A.areaName(200, 100), areaOut: A.areaName(600, 0),
      tower: A.onIsland(A.tower[0], A.tower[1]) && A.countryEdge(A.tower[0], A.tower[1]) > 250, zones: A.zones.every((z) => A.countryEdge(z.c[0], z.c[1]) > z.r && A.onIsland(z.c[0], z.c[1])) && A.zones.length >= 30, nz: A.zones.length,
      coast: [[0, -1300], [1300, 0], [0, 1300], [-1300, 0]].map(([a, b]) => { const q = A.col.resolve(cx + a, cz + b, 0.5); return Math.round(Math.hypot(q[0] - cx, q[1] - cz)); }), wall, wallS, ratio: +g.fog.ratio(A.onIsland).toFixed(2),
    };
  });
  ok('v3.0 round island: ~2.4 km across (~4.5M m²), country size unchanged (~377k m²), a wider wild; bounds follow the coast', ct.country > 360 && ct.country < 395 && ct.island > 4300 && ct.island < 4750 && ct.wild > 3800 && ct.coast.every((d) => d > 1180 && d < 1200) && ct.ratio > 0.04 && ct.ratio < 0.3, JSON.stringify(ct));
  ok('country walled all round (curved wall blocks), revealed on the map, monsters kept out; tower and zones in the wild', ct.clamp && ct.clamp[1] < -160 && ct.clampE && Math.hypot(ct.clampE[0], ct.clampE[1]) > 398 && ct.clampOut === null && Math.abs(Math.hypot(ct.wall[0], ct.wall[1]) - 398) > 1.2 && Math.abs(ct.wallS[1] - 398) > 1.2 && ct.fog && ct.tower && ct.zones && ct.areaOut !== ct.area, JSON.stringify(ct));
  // --- v2.5 natural walk / run cycle on the player's own rig: planted feet move with the ground (no sliding),
  // footfalls at a natural cadence, a flight phase when running; toe and lower coat-tail joints exist
  const gait = await ev(() => {
    const g = window.__AG.game, P = g.player, an = P.anim, m = P.model, M = an.meta, s = an.s; const V = m.root.position.constructor;
    const pt = (bone, x, y, z) => { const v = new V(x, y, z); m.b[bone].localToWorld(v); return m.root.worldToLocal(v); };
    const res = { bones: !!(m.b.toeR && m.b.toeL && m.b.tail2) };
    for (const sp of [1.4, 6]) {
      const errs = []; let prev = null, steps = 0, air = 0;
      for (let i = 0; i < 360; i++) {
        an.update(1 / 60, { speed: sp }); m.root.updateMatrixWorld(true);
        const f = ['R', 'L'].flatMap((k) => [pt('toe' + k, 0, -0.016, 0), pt('foot' + k, 0, -M.footH, -0.05 * s)]);
        if (i >= 120) {
          if (prev) for (let j = 0; j < 4; j++) if (f[j].y < 0.004 && prev[j].y < 0.004) errs.push(Math.abs((f[j].z - prev[j].z) * 60 + sp));
          if (Math.min(f[0].y, f[1].y) > 0.01 && Math.min(f[2].y, f[3].y) > 0.01) air++; if (an.stepped) steps++;
        }
        prev = f;
      }
      errs.sort((a, b) => a - b);
      res[sp < 3 ? 'walk' : 'run'] = { slide: +(errs[errs.length >> 1] / sp).toFixed(3), stepsPerSec: +(steps / 4).toFixed(2), air: +(air / 240).toFixed(2) };
    }
    for (let i = 0; i < 30; i++) an.update(1 / 60, { speed: 0 });
    return res;
  });
  ok('v2.5 run cycle: planted feet keep pace with the ground (no sliding), natural cadence, flight phase when running', gait.bones && gait.walk.slide < 0.06 && gait.run.slide < 0.06 && gait.walk.stepsPerSec > 2 && gait.walk.stepsPerSec < 3.4 && gait.run.stepsPerSec > 3.2 && gait.run.stepsPerSec < 4.4 && gait.walk.air === 0 && gait.run.air > 0.3, JSON.stringify(gait));
  // --- v2.6 weapon put away after 5 s without attacking (per-type motion), drawn again by an attack; natural swings:
  // the wrist follows the swing's path, the blade's edge leads the cut, and nothing goes NaN
  const sw = await ev(() => {
    const g = window.__AG.game, P = g.player, an = P.anim, m = P.model, B = m.b; const V = m.root.position.constructor;
    const res = { can: an.canSheathe, set: an.motionSet };
    an.stop(); an.setArmed(true); for (let i = 0; i < 10; i++) an.update(1 / 60, {});
    res.sheathe = !!an.sheathe(); for (let i = 0; i < 300 && (an.acting || an.wb); i++) an.update(1 / 60, {});
    res.stowed = B.weapon.parent === B.sheath && !an.armed;
    res.draw = !!an.draw(); for (let i = 0; i < 300 && (an.acting || an.wb); i++) an.update(1 / 60, {});
    res.inHand = B.weapon.parent === B.handR && an.armed;
    let err = 0, nan = false, lead = null, prevTip = null;
    an.play('slash1', {});
    for (let i = 0; i < 400 && an.acting; i++) {
      an.update(1 / 240, {}); m.root.updateMatrixWorld(true); const c = an.act.cur; if (!c) break;
      if (an.swW > 0.99) { const h = new V(); B.handR.getWorldPosition(h); an.toPath(B.root.worldToLocal(h)); err = Math.max(err, h.distanceTo(an.swH)); }
      const tip = new V(0, 0.7, 0); B.weapon.localToWorld(tip);
      if (prevTip && lead === null && c.u >= 0.45) { const v = tip.clone().sub(prevTip).normalize(); const e = new V(1, 0, 0).transformDirection(B.weapon.matrixWorld); lead = Math.abs(v.dot(e)); }
      prevTip = tip;
      m.root.traverse((o) => { if (o.isBone && (Number.isNaN(o.position.x) || Number.isNaN(o.quaternion.x))) nan = true; });
    }
    res.wristErr = +err.toFixed(3); res.edgeLead = lead === null ? null : +lead.toFixed(2); res.nan = nan;
    return res;
  });
  ok("v2.6 sheathe / draw: each weapon type's own motion puts the weapon on its scabbard and takes it back into the hand", sw.can && sw.sheathe && sw.stowed && sw.draw && sw.inHand, JSON.stringify(sw));
  ok('v2.6 natural swing: the wrist follows the swing path, the edge leads the cut, no NaN', sw.wristErr < 0.03 && sw.edgeLead > 0.8 && !sw.nan, JSON.stringify(sw));
  const calm = await ev(() => { const P = window.__AG.game.player; P.anim.stop(); P.anim.setArmed(true); P.state = 'move'; P.calmT = 6; return true; });
  await fast(700, 4);
  const calm2 = await ev(() => { const P = window.__AG.game.player, an = P.anim; return { sheathing: an.sheathing || !an.armed, act: an.act.cur && an.act.cur.name }; });
  await fast(2500, 6);
  const calm3 = await ev(() => { const P = window.__AG.game.player, an = P.anim; const r = { armed: an.armed, parent: P.model.b.weapon.parent.name }; P.startDraw({ kind: 'attack' }); r.state = P.state; return r; });
  let calm4 = null; for (let i = 0; i < 30; i++) { calm4 = await ev(() => { const P = window.__AG.game.player; return { state: P.state, armed: P.anim.armed, act: P.anim.act.cur && P.anim.act.cur.name }; }); if (calm4.state === 'attack') break; await p.waitForTimeout(100); }
  ok('v2.6 idle for 5 s puts the weapon away; attacking draws it first, then attacks', calm && calm2.sheathing && !calm3.armed && calm3.parent === 'sheath' && calm3.state === 'draw' && calm4.state === 'attack' && calm4.armed, JSON.stringify({ calm2, calm3, calm4 }));
  // --- v2.6.1 spear: both hands stay on the shaft in every attack, and the butt (0.6 m behind the rear hand) never
  // passes through the body (the spear has its own swings along the right side)
  const sp = await ev(() => {
    const g = window.__AG.game, s = g.save, P = g.player, prev = s.equipped.weapon;
    window.__dbg.gear(3, 3, 'spear'); const an = P.anim, m = P.model, B = m.b; const V = m.root.position.constructor;
    const segD = (pt, a, c) => { const ab = c.clone().sub(a); const t = Math.max(0, Math.min(1, pt.clone().sub(a).dot(ab) / ab.lengthSq())); return pt.distanceTo(a.clone().addScaledVector(ab, t)); };
    const res = { set: an.altSet, gap: 0, clear: 1, frames: 0 };
    an.stop(); an.setArmed(true); for (let i = 0; i < 30; i++) an.update(1 / 60, {});
    const run = (names) => { let k = 0; an.play(names[0], {}); for (let i = 0; i < 900 && an.acting; i++) {
      const c = an.act.cur; if (c && c.u > 0.6 && k < names.length - 1 && c.name === names[k]) an.play(names[++k], {});
      an.update(1 / 120, {}); m.root.updateMatrixWorld(true); res.frames++;
      const gp = new V(0, an.twoGrip, 0); B.weapon.localToWorld(gp); const l = new V(); B.handL.getWorldPosition(l); res.gap = Math.max(res.gap, l.distanceTo(gp));
      const h = new V(), n = new V(), hd = new V(); B.hips.getWorldPosition(h); B.neck.getWorldPosition(n); B.head.getWorldPosition(hd); hd.y += 0.08;
      for (let q = 1; q <= 8; q++) { const z = new V(0, -0.6 * q / 8, 0); B.weapon.localToWorld(z); res.clear = Math.min(res.clear, segD(z, h, n) - 0.12, z.distanceTo(hd) - 0.13); }
    } for (let i = 0; i < 40; i++) an.update(1 / 60, {}); };
    run(['slash3', 'slash3', 'slash2', 'slash4']); for (const a of ['arts_thrust', 'arts_spin', 'arts_meteor', 'arts_flurry', 'slash1']) run([a]);
    res.gap = +res.gap.toFixed(3); res.clear = +res.clear.toFixed(3);
    s.equipped.weapon = prev; P.recompute(); P.refreshLook();
    return res;
  });
  ok('v2.6.1 spear: both hands stay on the shaft and the butt never passes through the body', sp.set === 'spear' && sp.frames > 200 && sp.gap < 0.06 && sp.clear > 0, JSON.stringify(sp));
  // --- v2.7 level cap 99: EXP table (Lv1->2 150, Lv98->99 2,000,000), floors / bosses stay within Lv99, EXP stops at the cap,
  // old saves above Lv99 are set to Lv99, and the HUD bar / status screen show the cap
  const lvc = await ev(() => {
    const g = window.__AG.game, s = g.save, A = window.__dbg.lvl; const r = {};
    r.max = A.MAX_LEVEL; r.e1 = A.expToNext(1); r.e98 = A.expToNext(98); r.e10 = A.expToNext(10);
    let mono = true; for (let i = 2; i <= 98; i++) if (A.expToNext(i) <= A.expToNext(i - 1)) mono = false; r.mono = mono;
    let top = 0; for (let n = 1; n <= 100; n++) { const f = A.getFloor(n); top = Math.max(top, f.lv[1], f.dungeon.lv[1], f.boss.lv); } r.top = top; r.last = A.getFloor(100).boss.lv;
    const keep = { level: s.level, exp: s.exp, sp: s.statPoints, kp: s.skillPoints };
    s.level = 98; s.exp = 0; A.addExp(s, 5000000); r.after = [s.level, s.exp];
    const m = { ...s, level: 150, exp: 1234, skills: { ...s.skills } }; A.migrateSave(m); r.mig = [m.level, m.exp];
    g.player.recompute();
    const m2 = window.__AG.ui.menus; m2.openRing(); m2.showCtx('status'); m2.openPopup('player'); r.maxTxt = /MAX/.test(document.querySelector('.win.pop') ? document.querySelector('.win.pop').innerText : ''); m2.close();
    Object.assign(s, { level: keep.level, exp: keep.exp, statPoints: keep.sp, skillPoints: keep.kp }); g.player.recompute();
    return r;
  });
  ok('v2.7 level cap 99 and EXP table 150 -> 2,000,000', lvc.max === 99 && lvc.e1 === 150 && lvc.e98 === 2000000 && lvc.mono && lvc.top <= 99 && lvc.last === 99 && lvc.after[0] === 99 && lvc.after[1] === 0 && lvc.mig[0] === 99 && lvc.mig[1] === 0 && lvc.maxTxt, JSON.stringify(lvc));
  // --- v2.2 duel: party members only watch from outside the arena; victory pose ends; the arena can be left
  const dw = await ev(() => { const g = window.__AG.game, s = g.save; s.party = ['yukito']; g.spawnParty(); g.startDuel({ id: 'bram', name: 'テスト', cast: 'guard' }); return !!g.duel; });
  await fast(2500, 4);
  const dw2 = await ev(() => {
    const g = window.__AG.game, D = g.duel; const c = g.party[0]; const ar = g.area.interact.find((i) => i.id === 'arena').pos;
    const out = { duel: !!D, dist: c ? +Math.hypot(c.x - ar[0], c.z - ar[1]).toFixed(1) : -1, target: c ? (c.target === (D && D.opp)) : null };
    if (D) g.endDuel(null, true); g.save.party = []; g.spawnParty();
    // walk out of the arena through its gate
    let x = ar[0], z = ar[1]; for (let i = 0; i < 80; i++) [x, z] = g.area.col.resolve(x, z + 0.3, 0.5); out.exitZ = +(z - ar[1]).toFixed(1);
    const P = g.player; P.state = 'move'; P.anim.play('victory'); out.pose = P.anim.act.cur && P.anim.act.cur.name; out.t0 = g.time; return out;
  });
  for (let i = 0; i < 30; i++) { await fast(800, 6); if (await ev((t0) => window.__AG.game.time - t0 > 4, dw2.t0)) break; }
  const pose = await ev(() => { const a = window.__AG.game.player.anim.act.cur; return a ? a.name : null; });
  ok('duel: party members watch from outside the arena and do not fight', dw && dw2.duel && dw2.dist > 8 && !dw2.target, JSON.stringify(dw2));
  ok('duel: the arena can be left through its gate', dw2.exitZ > 8, JSON.stringify(dw2));
  ok('victory pose ends by itself', dw2.pose === 'victory' && pose !== 'victory', JSON.stringify({ pose }));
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
    const t0 = await ev(() => window.__AG.game.time); await p.waitForTimeout(3000); const t1 = await ev(() => window.__AG.game.time); // (software rendering: a few frames)
    tick.push([await ev(() => window.__AG.game.floorN), +(t1 - t0).toFixed(2)]);
  }
  ok('developer mode: skipping to floor 3 and beyond keeps the game running', tick.every(([, dt]) => dt > 0.1) && tick[tick.length - 1][0] >= 4, JSON.stringify(tick));
  }
  if (runs('b')) {
  // --- v2.8 relief: meadow (草原) floors keep a level country (the lake aside) and no hills; the other floors get random hills and valleys,
  // and on some of them the country stands on terraces: retaining walls (that stop you), sloping streets and stairs (that you climb)
  const settle = async () => { for (let i = 0; i < 40; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return !g.cutscene && !ui.narr.open && !ui.dlg.open; }); if (d && i > 2) break; await p.waitForTimeout(250); } };
  const reliefOf = (n) => ev((n) => {
    const g = window.__AG.game; g.loadFloor(n); const A = g.area; const hs = [];
    const L = A.lay, [cx, cz] = A.islandCenter; for (let x = cx - 1000; x <= cx + 1000; x += 25) for (let z = cz - 1000; z <= cz + 1000; z += 25) if (Math.hypot(x - cx, z - cz) < 1000 && A.countryEdge(x, z) > 40) hs.push(A.heightAt(x, z));
    hs.sort((a, b) => a - b); let cmax = 0, cmin = 0;
    for (let x = 20 - L.R; x <= L.R - 20; x += 9) for (let z = L.wallZ + 4; z <= L.R - 5; z += 9) if (Math.hypot(x, z) < L.R - 5 && !A.areaName(x, z).includes('鏡の湖') && !A.areaName(x, z).includes('コロシアム')) { const h = A.heightAt(x, z); cmax = Math.max(cmax, h); cmin = Math.min(cmin, h); }
    const gate = [A.heightAt(0, A.wallZ - 1.5), A.heightAt(0, A.wallZ + 1.5)];
    return { theme: A.floor.theme, relief: A.relief, ter: A.terraces && { walls: A.terraces.walls, stairs: A.terraces.stairs, notches: A.terraces.notches }, spread: +(hs[Math.floor(hs.length * 0.95)] - hs[Math.floor(hs.length * 0.05)]).toFixed(1), city: [+cmin.toFixed(2), +cmax.toFixed(2)], gate: gate.map((v) => +v.toFixed(2)), towerY: +A.towerY.toFixed(2), seal: A.seal ? +A.seal.position.y.toFixed(2) : null };
  }, n);
  const r1 = await reliefOf(1); await settle();
  ok('v0.11 floor 1 (牙鳴りの草原): gentle hills outside, the country stays level', r1.theme === 'meadow' && r1.relief === true && !r1.ter && r1.city[0] === 0 && r1.city[1] === 0 && r1.gate.every((h) => Math.abs(h) < 0.05) && r1.spread > 9 && r1.spread < 30, JSON.stringify(r1));
  const rm = await reliefOf(await ev(() => { for (let n = 4; n <= 100; n++) if (window.__dbg.lvl.getFloor(n).theme === 'meadow') return n; return 1; })); await settle();
  ok('v2.8 the other meadow floors: no relief, the country stays level', rm.theme === 'meadow' && rm.relief === false && !rm.ter && rm.city[0] === 0 && rm.city[1] === 0 && rm.spread < 12, JSON.stringify(rm));
  const r3 = await reliefOf(3); await settle();
  ok('v2.8 the tower stands on its hill (seal and door follow it)', r3.relief === true && r3.spread > 10 && r3.seal !== null && Math.abs(r3.seal - (r3.towerY + 5.05)) < 0.02, JSON.stringify(r3));
  // (v0.15: floor 2 has become a ranch; about a quarter of the floors have a level country, so the first canyon floor with a terraced one)
  let r2 = null; for (const n of (await ev(() => { const o = []; for (let n = 4; n <= 100; n++) if (window.__dbg.lvl.getFloor(n).theme === 'canyon') o.push(n); return o; })).slice(0, 5)) { r2 = await reliefOf(n); await settle(); if (r2.ter) break; }
  ok('v2.8 canyon floor: random hills and valleys, a terraced country, level at the main gate', r2.relief === true && r2.spread > 15 && r2.ter && r2.ter.walls > 20 && r2.ter.stairs + r2.ter.notches > 4 && r2.city[1] - r2.city[0] >= 3.4 && Math.abs(r2.gate[0] - r2.gate[1]) < 0.4, JSON.stringify(r2));
  // the camera stops in front of a house standing on a raised block (its collider is measured from the block, not from 0)
  const hs8 = await ev(() => { const A = window.__AG.game.area, col = A.col;
    for (const o of col.camBoxes) { if (!(o.hx > 3 && o.hz > 3 && A.heightAt(o.x, o.z) >= 3.4 && Math.hypot(o.x, o.z) < 330)) continue;
      for (const [ax, az, ext] of [[o.c, o.s, o.hx], [-o.c, -o.s, o.hx], [-o.s, o.c, o.hz], [o.s, -o.c, o.hz]]) {
        const px = o.x + ax * (ext + 3), pz = o.z + az * (ext + 3); if (Math.abs(A.heightAt(px, pz) - A.heightAt(o.x, o.z)) > 0.05) continue;
        const r = col.resolve(px, pz, 0.6); if (Math.hypot(r[0] - px, r[1] - pz) > 0.01) continue;
        if (!(col.raycast(px, A.heightAt(px, pz) + 1.5, pz, -ax, 0, -az, 10) < 4)) continue;
        const g = window.__AG.game; g.player.x = px; g.player.z = pz; g.player.face = Math.atan2(ax, az); g.cam.yaw = g.player.face + Math.PI; g.cam.pitch = 0.3; g.cam.distTarget = 7.8; g.cam.inited = false;
        return { at: [+px.toFixed(1), +pz.toFixed(1), A.heightAt(px, pz)] };
      } } return null; });
  await p.waitForTimeout(1500);
  const hc8 = await ev(() => { const g = window.__AG.game; g.cam.distTarget = 7.8; return +g.cam.curDist.toFixed(2); });
  ok('v2.8 the camera stops in front of a house on a raised block', hs8 && hc8 < 4, JSON.stringify({ hs8, camDist: hc8 }));
  // walk (W held, camera behind) and record the path
  const walk = async (x, z, face, ms) => {
    await ev(([x, z, face]) => { const g = window.__AG.game; for (const e of g.enemies) e.x += 5000; const P = g.player; P.x = x; P.z = z; P.vx = P.vz = 0; P.face = face; g.cam.yaw = face + Math.PI; g.cam.focus = null; g.cam.inited = false; }, [x, z, face]);
    await p.waitForTimeout(250); await ev(() => { window.__dbg.steps = 6; }); await p.keyboard.down('KeyW');
    const tr = []; const t0 = Date.now(), c0 = await clock(); while (Date.now() - t0 < ms || ((await clock()) - c0 < ms * 0.0007 && Date.now() - t0 < ms * 4)) { tr.push(await ev(() => { const P = window.__AG.game.player; return [+P.x.toFixed(2), +P.z.toFixed(2), +P.y.toFixed(2)]; })); await p.waitForTimeout(60); }
    await p.keyboard.up('KeyW'); await ev(() => { window.__dbg.steps = 1; }); return tr;
  };
  const tp = await ev(() => { const T = window.__AG.game.area.terraces.plan; return { st: T.stairs.map((s) => ({ v: s.v, c: s.c, a: s.a, b: s.b, k0: s.k0, k1: s.k1 })), no: T.notches.map((n) => ({ vert: n.vert, e: n.e, m: n.m, sgn: n.sgn, b: n.b, top: n.top })) }; });
  const s8 = tp.st.find((q) => Math.abs(q.b - q.a) >= 3.4); const up8 = s8.b > s8.a, u8 = up8 ? s8.k0 - 5 : s8.k1 + 5;
  const ws = await walk(s8.v ? s8.c : u8, s8.v ? u8 : s8.c, s8.v ? (up8 ? 0 : Math.PI) : (up8 ? Math.PI / 2 : -Math.PI / 2), 6000);
  await p.screenshot({ path: out + '/m_v28_stairs.png' });
  const lo8 = Math.min(s8.a, s8.b), hi8 = Math.max(s8.a, s8.b);
  ok('v2.8 street stairs: climbed from the lower street to the upper one', Math.abs(ws[0][2] - lo8) < 0.1 && Math.abs(ws[ws.length - 1][2] - hi8) < 0.1, JSON.stringify({ s8, y0: ws[0][2], y1: ws[ws.length - 1][2] }));
  const n8 = tp.no.find((q) => q.top - q.b >= 3.4) || tp.no[0]; const nf = n8.vert ? (n8.sgn > 0 ? Math.PI / 2 : -Math.PI / 2) : (n8.sgn > 0 ? 0 : Math.PI);
  const wn = await walk(n8.vert ? n8.e - n8.sgn * 5 : n8.m, n8.vert ? n8.m : n8.e - n8.sgn * 5, nf, 6000);
  const ww = await walk(n8.vert ? n8.e - n8.sgn * 5 : n8.m + 12, n8.vert ? n8.m + 12 : n8.e - n8.sgn * 5, nf, 2500);
  const wl = ww[ww.length - 1], pen = (n8.vert ? wl[0] - n8.e : wl[1] - n8.e) * n8.sgn;
  await p.screenshot({ path: out + '/m_v28_wall.png' });
  ok('v2.8 park stairs lead up onto a raised park; its retaining wall beside them stops you', Math.abs(wn[wn.length - 1][2] - n8.top) < 0.1 && pen < 0.3 && Math.abs(wl[2] - n8.b) < 0.1, JSON.stringify({ n8, park: wn[wn.length - 1], wall: wl, pen: +pen.toFixed(2) }));
  // --- v2.9 stamina: dodge / jump / sprint / blocking use it; it comes back after a pause; not enough -> no dodge, guard break
  await ev(() => { const g = window.__AG.game; g.loadFloor(1, 'town'); });
  await settle();
  const st0 = await ev(() => { const g = window.__AG.game, P = g.player, A = g.area; for (const e of g.enemies) e.x += 5000; const d = A.stations[0].drop; P.x = d[0]; P.z = d[1] - 4; P.face = Math.PI; g.cam.yaw = 0; g.cam.inited = false; P.sta = P.stats.maxSta; P.state = 'move'; P.anim.stop(); return { max: P.stats.maxSta, bar: !!document.querySelector('#hStaBar'), keys: document.querySelector('#hKeys').textContent.includes('ダッシュ') }; });
  await p.keyboard.down('KeyS'); await p.waitForTimeout(150); await p.keyboard.down('ControlLeft'); await p.waitForTimeout(120); await p.keyboard.up('ControlLeft');
  const stD = await ev(() => { const P = window.__AG.game.player; return { state: P.state, sta: +P.sta.toFixed(1) }; });
  await p.keyboard.down('ShiftLeft'); await fast(2500, 6);
  const stS = await ev(() => { const P = window.__AG.game.player; return { state: P.state, spr: P.sprinting, sta: +P.sta.toFixed(1), v: +Math.hypot(P.vx, P.vz).toFixed(2), ms: P.stats.moveSpeed, run: document.querySelector('#hStaBar').classList.contains('run') }; });
  await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyS'); await p.waitForTimeout(150);
  await fast(2500, 6);
  const stR = await ev(() => { const P = window.__AG.game.player; return { spr: P.sprinting, sta: +P.sta.toFixed(1) }; });
  ok('v2.9 stamina: Ctrl dodges for 25, holding Shift dashes (faster, drains), it comes back afterwards', st0.max >= 100 && st0.bar && st0.keys && stD.state === 'dodge' && stD.sta <= st0.max - 24.5 && stS.spr && stS.v > stS.ms * 1.3 && stS.sta < stD.sta && stS.run && !stR.spr && stR.sta > stS.sta, JSON.stringify({ st0, stD, stS, stR }));
  await ev(() => { const P = window.__AG.game.player; P.sta = 10; P.staDelay = 5; P.state = 'move'; P.dodgeCd = 0; });
  await p.keyboard.down('ControlLeft'); await p.waitForTimeout(120); await p.keyboard.up('ControlLeft'); await p.waitForTimeout(60);
  const stN = await ev(() => { const P = window.__AG.game.player; return { state: P.state, sta: +P.sta.toFixed(1), flash: P.staFlash > 0, deny: document.querySelector('#hStaBar').classList.contains('deny') }; });
  await ev(() => { const P = window.__AG.game.player; P.sta = 5; });
  await p.keyboard.down('Space'); await p.waitForTimeout(120); await p.keyboard.up('Space'); await p.waitForTimeout(60);
  const stJ = await ev(() => { const P = window.__AG.game.player; const r = { lift: P.lift, sta: +P.sta.toFixed(1) }; P.sta = P.stats.maxSta; return r; });
  await p.keyboard.down('Space'); await p.waitForTimeout(120); await p.keyboard.up('Space'); await p.waitForTimeout(60);
  const stJ2 = await ev(() => { const P = window.__AG.game.player; return { lift: +P.lift.toFixed(2), sta: +P.sta.toFixed(1), max: P.stats.maxSta }; });
  ok('v2.9 stamina: too little stamina -> no dodge, no jump (the bar flashes); a jump costs 10', stN.state !== 'dodge' && stN.sta === 10 && stN.flash && stN.deny && stJ.lift === 0 && stJ2.lift > 0 && stJ2.sta <= stJ2.max - 9.5, JSON.stringify({ stN, stJ, stJ2 }));
  await fast(800);
  const gb = await ev(() => { const g = window.__AG.game, P = g.player; const z = g.zones.find((z) => z.def.enemies.includes('bite_wolf')); g.activateZone(z, true); let e = g.enemies.find((e) => e.kindId === 'bite_wolf' && !e.dead); for (let i = 0; i < 30 && !e; i++) { g.spawnInZone(z); e = g.enemies.find((e) => e.kindId === 'bite_wolf' && !e.dead); } if (e.state === 'lurk') e.state = 'idle'; e.x = P.x; e.z = P.z + 2; P.face = P.angleTo(e);
    const res = {}; P.invuln = 0; P.parryT = 0; P.iframe = 0; P.state = 'guard'; P.anim.stop(); P.sta = 100; P.exhausted = false; const h0 = P.hp; res.g = P.takeHit({ dmg: 30, src: e }); res.gd = h0 - P.hp; res.cost = +(100 - P.sta).toFixed(1); res.need = +P.guardCost({ dmg: 30 }, e.lv).toFixed(1);
    P.invuln = 0; P.state = 'guard'; P.anim.stop(); P.sta = 4; const h1 = P.hp; res.b = P.takeHit({ dmg: 30, src: e }); res.bd = h1 - P.hp; res.bs = P.state; res.ex = P.exhausted;
    P.invuln = 0; P.state = 'move'; P.anim.stop(); const h2 = P.hp; P.takeHit({ dmg: 30, src: e }); res.hd = h2 - P.hp;
    P.hp = P.stats.maxHp; P.sta = P.stats.maxSta; P.exhausted = false; P.state = 'move'; P.invuln = 1; e.x += 5000; return res; });
  ok('v2.9 blocking costs stamina; without enough the guard breaks (more damage, staggered)', gb.g === 'guarded' && gb.cost > 5 && Math.abs(gb.cost - gb.need) < 0.2 && gb.b === 'guardbreak' && gb.bs === 'hurt' && gb.ex && gb.bd > gb.gd && gb.bd < gb.hd, JSON.stringify(gb));
  const sa = await ev(() => { const g = window.__AG.game, P = g.player, s = g.save; const m0 = P.stats.strength; s.statPoints++; window.__AG.ui.menus.openPopup('player', true); document.querySelector('[data-alloc="str"]').click(); const m1 = P.stats.strength; const ids = [...document.querySelectorAll('[data-alloc]')].map((b) => b.dataset.alloc); window.__AG.ui.menus.close();
    const mig = window.__dbg.lvl.migrateSave({ v: 3, level: 5, exp: 0, statPoints: 2, stats: { atk: 4, aspd: 2, mspd: 0, hp: 3, sta: 1 }, skills: { core: 1 }, gear: [{ uid: 'x', slot: 'weapon', wtype: 'great', floor: 2, rarity: 1, plus: 3, atk: 30, affixes: [] }], equipped: { weapon: 'x' }, inv: {}, flags: {} });
    const G = mig.gear[0]; return { m0, m1, ids, pts: mig.statPoints, st: mig.stats, refund: mig.flags.statRefund, v: mig.v, gear: { w: G.weight, dur: G.dur, sharp: G.up.sharp }, renown: mig.kingdom && mig.kingdom.renown }; });
  ok('v4 five attributes (v0.6.1: STR raises strength by 2); v3 saves get every point back and gear gets weight / durability / sharpness', sa.m1 === sa.m0 + 2 && sa.ids.join() === 'str,agi,dex,vit,luk' && sa.pts === 12 && sa.refund === 10 && sa.v === 15 && Object.values(sa.st).every((v) => v === 0) && sa.gear.w > 50 && sa.gear.dur > 100 && sa.gear.sharp === 15 && sa.renown === 0, JSON.stringify(sa));
  // --- v4 base values, crit (multiplier + power on top), weak points, attack stamina, weight / overload, durability, heavy
  const v4 = await ev(() => {
    const L = window.__dbg.lvl, g = window.__AG.game, P = g.player, res = {};
    const ns = L.newSave('t', { weapon: 'sword' }); const B = L.computeStats(ns);
    res.base = { hp: B.maxHp, str: B.strength, sta: B.maxSta, crit: B.crit, cm: B.critMul, cp: B.critPow, parry: Math.round(B.parryWin * 1000), guard: B.guard, combo: B.combo, aspd: B.aspd, load: B.load };
    // growth accelerates: Lv50->99 adds more than Lv1->50
    const at = (lv) => { const x = L.newSave('t', { weapon: 'sword' }); x.level = lv; return L.computeStats(x); };
    res.grow = [at(1).maxHp, at(50).maxHp, at(99).maxHp, at(1).atk, at(50).atk, at(99).atk];
    // overload: a heavy kit on a weak character
    const h = L.newSave('t', { weapon: 'great' }); const big = L.genEquipment(20, 'weapon', 0, undefined, 'great'); h.gear.push(big); h.equipped.weapon = big.uid; for (const sl of ['head', 'body', 'lower', 'hands', 'feet']) { const a = L.genEquipment(20, sl, 0); h.gear.push(a); h.equipped[sl] = a.uid; }
    const O = L.computeStats(h); h.stats.str = 100; h.level = 99; const F = L.computeStats(h); // (v0.6.1: 100 STR points alone give 250 now -> a strong character is Lv99 too)
    res.over = { over: O.over, ms: [O.moveSpeed, F.moveSpeed], as: [O.aspd, F.aspd], drain: [O.staDrain, F.staDrain], cost: [O.atkSta, F.atkSta], wm: [O.wMove, F.wMove] };
    // (strength + AGI) equal to the weapon's weight -> no change; heavier strength -> faster
    const e = L.newSave('t', { weapon: 'sword' }); e.gear[0].weight = 150; const ww = 150; e.stats.str = Math.max(0, (ww - L.computeStats(e).strength) / 2); res.even = L.computeStats(e).wMove;
    // v4.1: strength 50 at Lv1 (+1.5 a level; v0.6.1: +2 per STR point); one AGI point counts 10 against the weapon
    const a = L.newSave('t', { weapon: 'sword' }); a.gear[0].weight = 150; a.stats.agi = 10; res.agiEven = L.computeStats(a).wMove; a.stats.agi = 20; res.agiUp = L.computeStats(a).wMove;
    const top = L.newSave('t', { weapon: 'sword' }); top.level = 99; res.s99 = L.computeStats(top).strength; top.stats.str = 100; res.s99s = L.computeStats(top).strength;
    res.wt = [L.genEquipment(1, 'weapon', 50, undefined, 'sword').weight, L.genEquipment(1, 'weapon', 50, undefined, 'great').weight, L.genEquipment(1, 'body', 50).weight]; // (v5: an average individual value)
    const old = L.migrateSave({ v: 4, level: 1, exp: 0, statPoints: 0, stats: { str: 0, agi: 0, dex: 0, vit: 0, luk: 0 }, skills: { core: 1 }, gear: [{ uid: 'q', slot: 'weapon', wtype: 'sword', floor: 1, rarity: 0, plus: 0, atk: 9, affixes: [], weight: 5, durBase: 980, dur: 980, up: {} }], equipped: { weapon: 'q' }, inv: {}, flags: {} });
    res.mig = [old.v, old.gear[0].weight, L.migrateSave(old).gear[0].weight];
    // attacks cost stamina
    g.godMode = false; P.sta = P.stats.maxSta; const s0 = P.sta; P.state = 'move'; P.startAttack(0); res.atkCost = +(s0 - P.sta).toFixed(2); res.atkSta = +P.stats.atkSta.toFixed(2);
    P.anim.stop(); P.state = 'move'; P.sta = P.stats.maxSta;
    return res;
  });
  ok('v4 base values: HP 250 / strength 50 (v4.1) / stamina 100 / crit 5% x1.5 +1.5 / parry 220ms / guard 70% / 4-hit combo', v4.base.hp >= 250 && v4.base.str === 50 && v4.base.sta === 100 && Math.abs(v4.base.crit - 0.05) < 1e-6 && v4.base.cm === 1.5 && v4.base.cp === 1.5 && v4.base.parry === 220 && Math.abs(v4.base.guard - 0.7) < 1e-6 && v4.base.combo === 4 && v4.base.load <= 50, JSON.stringify(v4.base));
  ok('v4 growth speeds up at higher levels', v4.grow[2] - v4.grow[1] > v4.grow[1] - v4.grow[0] && v4.grow[5] - v4.grow[4] > v4.grow[4] - v4.grow[3], JSON.stringify(v4.grow));
  ok('v4 overload (gear heavier than strength): slower moves and attacks, stamina drains, attacks cost 1.5x+', v4.over.over > 0 && v4.over.ms[0] < v4.over.ms[1] && v4.over.as[0] < v4.over.as[1] && v4.over.drain[0] > 0 && v4.over.drain[1] === 0 && v4.over.cost[0] >= v4.over.cost[1] * 1.5 && v4.over.wm[1] > v4.over.wm[0], JSON.stringify(v4.over));
  ok('v4 weapon weight = strength + AGI -> movement +-0', Math.abs(v4.even) < 1e-9, String(v4.even));
  ok('v4.1 strength x10: 50 at Lv1, 197 at Lv99, +2 per STR point (v0.6.1), AGI counts 10; weights x10, older saves x10 once', Math.abs(v4.agiEven) < 1e-9 && v4.agiUp > 0 && v4.s99 === 197 && v4.s99s === 397 && v4.wt[0] === 50 && v4.wt[1] === 130 && v4.wt[2] === 50 && v4.mig.join() === '15,50,50', JSON.stringify({ agi: [v4.agiEven, v4.agiUp], s99: [v4.s99, v4.s99s], wt: v4.wt, mig: v4.mig }));
  ok('v4 attacks use a little stamina', v4.atkCost > 0 && v4.atkCost < 10 && Math.abs(v4.atkCost - v4.atkSta) < 0.01, JSON.stringify(v4));
  const v4b = await ev(() => {
    const g = window.__AG.game, P = g.player, res = {}; g.godMode = false;
    const e = g.enemies.find((x) => !x.dead && !x.isBoss && !x.friendly) || null; if (!e) return { none: true };
    const keep = { x: e.x, z: e.z, hp: e.hp, st: e.state }; e.state = 'chase'; e.staggerT = 0; e.defBreakT = 0;
    const S = P.stats; const rnd = Math.random;
    // crit = normal x critMul + (critPow - 1) x attack; weak point (behind) x weak
    const hit = (front, crit) => { e.x = P.x + Math.sin(P.face) * 2; e.z = P.z + Math.cos(P.face) * 2; e.face = front ? Math.atan2(P.x - e.x, P.z - e.z) : Math.atan2(e.x - P.x, e.z - P.z); e.hp = 1e9; e.maxHp = 1e9; Math.random = () => 0.5; S.interrupt = 0; S.defBreak = 0; P.counterT = 0; P.dealDamage(e, { mul: 1, crit, noWear: true }); Math.random = rnd; return 1e9 - e.hp; };
    res.front = hit(true, false); res.back = hit(false, false); res.crit = hit(true, true);
    res.weak = S.weak; res.expect = S.critMul + (S.critPow - 1);
    // heavy: interrupt an attack wind-up and crack the defence
    e.state = 'windup'; e.cur = { windup: 1 }; S.interrupt = 1; S.defBreak = 1; Math.random = () => 0.1; P.dealDamage(e, { mul: 1, noWear: true }); Math.random = rnd; res.inter = e.state; res.brk = e.defBreakT; e.staggerT = 0; e.state = 'chase'; e.defBreakT = 0; P.recompute();
    // ...but never through invulnerability, and never a guardian's leap / teleport / enrage or its swing once it has started
    e.state = 'windup'; e.cur = { windup: 1 }; e.poiseAcc = -1e3; e.invulnT = 5; S.interrupt = 1; S.defBreak = 1; Math.random = () => 0.1; P.dealDamage(e, { mul: 1, noWear: true }); Math.random = rnd; res.invul = [e.state, e.defBreakT > 0]; e.invulnT = 0; e.poiseAcc = 0; e.state = 'chase'; e.defBreakT = 0; P.recompute();
    res.can = [P.canInterrupt({ state: 'windup', isBoss: true, cur: { special: 'leap' } }), P.canInterrupt({ state: 'windup', isBoss: true, tp: true, cur: {} }), P.canInterrupt({ state: 'windup', isBoss: true, cur: { _enrage: true } }), P.canInterrupt({ state: 'active', isBoss: true, cur: {} }), P.canInterrupt({ state: 'windup', isBoss: true, cur: {} }), P.canInterrupt({ state: 'active', cur: {} })];
    // durability: a swing wears the weapon; at 0 the item breaks and is lost; the smith repairs
    const w = P.stats.weapon; const d0 = w.dur; P.swingId = (P.swingId || 0) + 1; P.wearSwing(); P.wearSwing(); res.wear = d0 - w.dur;
    const it = window.__dbg.gearSlot('hands', 1); it.dur = 1; const n0 = g.save.gear.length; P.wear(it, 1); res.broke = { gone: !g.save.gear.includes(it), eq: g.save.equipped.hands, n: n0 - g.save.gear.length };
    w.dur = 5; g.save.cr = 999999; window.__AG.ui.menus.smithSel = w.uid; window.__AG.ui.menus.openSmith('repair'); const rb = document.querySelector('[data-repair]'); res.rep0 = !!rb; if (rb) rb.click(); res.rep = [w.dur, window.__dbg.lvl.maxDurOf(w)]; window.__AG.ui.menus.close();
    e.x = keep.x; e.z = keep.z; e.hp = e.maxHp = Math.max(1, keep.hp); e.state = keep.st; P.recompute();
    return res;
  });
  ok('v4 crit = x1.5 + (1.5-1) x attack (about x2.0); hits from behind deal the weak-point bonus', !v4b.none && Math.abs(v4b.crit / v4b.front - v4b.expect) < 0.06 && Math.abs(v4b.back / v4b.front - v4b.weak) < 0.06, JSON.stringify(v4b));
  ok('v4 heavy: interrupts a wind-up and breaks defence', v4b.inter === 'stagger' && v4b.brk > 0, JSON.stringify(v4b));
  ok('v4.0.1 heavy never goes through invulnerability or a guardian leap / teleport / enrage', v4b.invul[0] === 'windup' && !v4b.invul[1] && v4b.can.join() === 'false,false,false,false,true,true', JSON.stringify({ invul: v4b.invul, can: v4b.can }));
  const v41 = await ev(() => {
    const L = window.__dbg.lvl, g = window.__AG.game, P = g.player, res = {};
    // sword skills follow the attack speed again (weapon type, passives, tonics), as before v4
    const sp = (wt, buff) => { const x = L.newSave('t', { weapon: wt }); return L.computeStats(x, buff ? { aspd: 0.2 } : {}).skillSpd; };
    res.sp = [sp('dagger'), sp('great'), sp('sword'), sp('sword', true)];
    // durability lasts: a floor-1 weapon takes 900+ landed swings; v4.0.0 items keep their wear ratio on the new maximum
    res.dur = L.genEquipment(1, 'weapon', 50, undefined, 'sword').durBase;
    const old = { uid: 'o', slot: 'weapon', wtype: 'sword', floor: 3, rarity: 1, plus: 2, atk: 20, affixes: [], weight: 5, durBase: 340, dur: 170, up: { sharp: 2 } };
    const m = L.migrateSave({ v: 4, level: 5, exp: 0, statPoints: 0, stats: { str: 0, agi: 0, dex: 0, vit: 0, luk: 0 }, skills: { core: 1 }, gear: [old], equipped: { weapon: 'o' }, inv: {}, flags: {} });
    const G = m.gear[0]; res.mig = [G.durBase, G.dur, L.maxDurOf(G)];
    // worn gear shows on the HUD
    const w = P.stats.weapon; const d0 = w.dur; w.dur = Math.floor(L.maxDurOf(w) * 0.08); return new Promise((r) => setTimeout(() => { res.hud = [...document.querySelectorAll('#hIcons .st.bad')].map((e) => e.title).join(); w.dur = d0; w.warned = 0; r(res); }, 400));
  });
  ok('v4.0.1 skill speed follows weapon type and attack-speed buffs; durability raised (old items keep their ratio); worn gear on the HUD', v41.sp[0] > v41.sp[2] && v41.sp[1] < v41.sp[2] && v41.sp[3] > v41.sp[2] && v41.dur >= 900 && v41.mig[0] > 340 && Math.abs(v41.mig[1] / v41.mig[2] - 0.5) < 0.01 && /武器の耐久低下（\d+%）/.test(v41.hud), JSON.stringify(v41));
  ok('v4 durability: swings wear the weapon (once per swing), 0 = broken and lost, the smith repairs', v4b.wear === 1 && v4b.broke.gone && !v4b.broke.eq && v4b.broke.n === 1 && v4b.rep0 && v4b.rep[0] === v4b.rep[1], JSON.stringify(v4b));
  // --- v2.9 kingdom roles: the royal clerk (bounties, renown, monster records), food stalls, the coach line
  const kn = await ev(() => { const g = window.__AG.game, A = g.area, H = A.heightAt; const spread = (x, z, r) => { let lo = 1e9, hi = -1e9; for (let k = 0; k < 9; k++) { const a = k * Math.PI / 4, rr = k === 8 ? 0 : r; const y = H(x + Math.cos(a) * rr, z + Math.sin(a) * rr); lo = Math.min(lo, y); hi = Math.max(hi, y); } return hi - lo; };
    const roles = {}; for (const n of g.npcs) roles[n.role] = (roles[n.role] || 0) + 1;
    const stuck = g.npcs.filter((n) => ['royal', 'food', 'coach'].includes(n.role)).filter((n) => { const [rx, rz] = A.col.resolve(n.home[0], n.home[1], 0.45); return Math.hypot(rx - n.home[0], rz - n.home[1]) > 0.05; }).length;
    return { st: A.stations.map((s) => s.name), flat: A.stations.every((s) => spread(s.cart[0], s.cart[1], 3.2) < 0.3), royal: roles.royal, food: roles.food, coach: roles.coach, stuck, board: !!A.interact.find((i) => i.type === 'royal') }; });
  ok('v2.9 the country has a royal clerk + notice board, two food stalls and four coach stations', kn.st.length === 4 && kn.flat && kn.royal === 1 && kn.food === 2 && kn.coach === 4 && kn.stuck === 0 && kn.board, JSON.stringify(kn));
  await ev(() => { const g = window.__AG.game; const n = g.npcs.find((n) => n.role === 'royal'); g.player.x = n.x; g.player.z = n.z - 1.8; g.save.flags.royalIntro = false; g.interact({ obj: n }); });
  await settle(); await p.waitForTimeout(500);
  const ry = await ev(() => ({ title: (document.querySelector('.win h2') || {}).textContent, acc: [...document.querySelectorAll('[data-raccept]')].map((b) => b.dataset.raccept) }));
  for (const id of ry.acc) { await p.click(`[data-raccept="${id}"]`); await p.waitForTimeout(250); }
  const rb = await ev(() => { const g = window.__AG.game, s = g.save; const ids = g.royalBountyIds(); const kill = ids.find((id) => g.questDef(id).obj.type === 'kill'), col = ids.find((id) => g.questDef(id).obj.type === 'collect');
    const k = g.questDef(kill).obj; for (let i = 0; i < k.n; i++) g.questKill({ kindId: k.targets[0], isElite: false }); const c = g.questDef(col).obj; s.inv[c.item] = (s.inv[c.item] || 0) + c.n; g.questCheckCollect();
    window.__AG.ui.menus.openGuild('guild'); const inGuild = !!document.querySelector(`[data-report="${kill}"]`); window.__AG.ui.menus.openRoyal('bounty');
    return { ids, kill, col, st: [s.quests[kill].state, s.quests[col].state], inGuild, ren0: s.kingdom.renown, cr0: s.cr }; });
  await p.click(`[data-rreport="${rb.kill}"]`); await p.waitForTimeout(250); await p.click(`[data-rreport="${rb.col}"]`); await p.waitForTimeout(250);
  await p.screenshot({ path: out + '/m_v29_royal.png' });
  const rb2 = await ev(([kill, col]) => { const g = window.__AG.game, s = g.save; return { st: [s.quests[kill].state, s.quests[col].state], ren: s.kingdom.renown, cr: s.cr, rank: g.renownRank() }; }, [rb.kill, rb.col]);
  ok('v2.9 royal bounties: taken from the clerk, reported to him (not to the guild) for crowns and renown', ry.title === '王城 書記官' && ry.acc.length === 3 && rb.st.join() === 'ready,ready' && !rb.inGuild && rb2.st.join() === 'done,done' && rb2.ren === rb.ren0 + 45 && rb2.cr > rb.cr0 && rb2.rank === 0, JSON.stringify({ ry, rb, rb2 }));
  const cx = await ev(() => { const g = window.__AG.game, s = g.save; s.kills.slime = Math.max(10, s.kills.slime || 0); window.__AG.ui.menus.openRoyal('codex'); const r0 = s.kingdom.renown; document.querySelector('[data-codex="slime"]').click(); return { r0, r1: s.kingdom.renown, lvl: s.kingdom.codex.slime, again: !!document.querySelector('[data-codex="slime"]') && s.kills.slime < 50 }; });
  ok('v2.9 monster records: 10 kills of a kind pay renown once', cx.r1 === cx.r0 + 5 && cx.lvl === 1 && !cx.again, JSON.stringify(cx));
  const fd = await ev(() => { const g = window.__AG.game, s = g.save, P = g.player, m = window.__AG.ui.menus; s.cr += 2000; const before = P.stats.maxSta; m.openFood('baker'); const cr0 = s.cr; document.querySelector('[data-eat="soup"]').click(); const soup = P.stats.maxSta; const paid = cr0 - s.cr;
    m.openFood('cook'); const stewLocked = document.querySelector('[data-eat="stew"]').disabled; const hp0 = P.stats.maxHp; document.querySelector('[data-eat="skewer"]').click(); m.close(); return { before, soup, paid, stewLocked, hp0, hp1: P.stats.maxHp, staAfter: P.stats.maxSta, meal: P.buffs.meal.name }; });
  await p.waitForTimeout(600); fd.hud = await ev(() => [...document.querySelectorAll('#hIcons .st')].some((e) => e.title.includes('串焼き')));
  ok('v2.9 food stalls: a meal gives a timed buff (soup: +30 max stamina); one meal at a time; the knights\' stew needs renown', fd.soup === fd.before + 30 && fd.paid === 60 && fd.stewLocked && fd.hp1 > fd.hp0 && fd.staAfter === fd.before && fd.meal === '炭火の串焼き' && fd.hud, JSON.stringify(fd));
  await ev(() => { const g = window.__AG.game, P = g.player, d = g.area.stations[0].drop; P.x = d[0]; P.z = d[1]; window.__AG.ui.menus.openCoach(0); });
  const cr2 = await ev(() => window.__AG.game.save.cr); await p.click('[data-coach="2"]'); await ev(() => { window.__dbg.steps = 10; }); await p.waitForTimeout(2500); await ev(() => { window.__dbg.steps = 1; });
  const co = await ev(() => { const g = window.__AG.game, P = g.player, st = g.area.stations[2]; const r = { d: +Math.hypot(P.x - st.drop[0], P.z - st.drop[1]).toFixed(2), area: g.area.areaName(P.x, P.z), cr: g.save.cr }; g.addRenown(200); r.rank = g.renownRank(); r.fare = g.coachFare(); r.price = g.priceOf(100); window.__AG.ui.menus.openShop('buy'); r.shopNote = document.querySelector('.win').textContent.includes('5%引き'); window.__AG.ui.menus.close(); return r; });
  await p.screenshot({ path: out + '/m_v29_coach.png' });
  ok('v2.9 coach: rides to another station for 15 crowns; renown ranks make it free and give shop discounts', co.d < 1 && co.area.includes('王城') && cr2 - co.cr === 15 && co.rank === 2 && co.fare === 0 && co.price === 95 && co.shopNote, JSON.stringify({ cr2, co }));
  // --- v2.9.1 guard: each weapon held its own way by IK (wrist and blade where the guard says), the off hand on the blade /
  // the grip / the shield (raised and facing the front); parry, its follow-through, the block recoil and the guard break
  const gp = await ev(() => {
    const g = window.__AG.game, P = g.player, V = P.root.position.constructor; const out = {};
    const frame = (A) => { A.m.root.updateMatrixWorld(true); const b = A.b, hp = b.hips.getWorldPosition(new V()), rq = A.m.root.getWorldQuaternion(new A.swQ.constructor()).invert();
      const rel = (v) => { v.sub(hp).applyQuaternion(rq).y -= A.handY; v.divideScalar(A.reach); return [-v.x, v.z, v.y]; }; const dir = (v) => { v.applyQuaternion(rq); return [-v.x, v.z, v.y]; };
      const w = b.weapon, o = w.localToWorld(new V(0, 0, 0)); return { hand: rel(b.handR.getWorldPosition(new V())), handL: rel(b.handL.getWorldPosition(new V())), blade: dir(w.localToWorld(new V(0, 1, 0)).sub(o)), grip: rel(o.clone()), b, rq }; };
    const dist = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
    const hold = (n) => { for (let i = 0; i < n; i++) P.anim.update(1 / 60, { guard: true }); };
    g.input.mouse.right = true; g.save.equipped.shield = null; // (earlier checks may have left a shield on)
    for (const wt of ['sword', 'great', 'spear']) {
      window.__dbg.gear(1, 1, wt); P.anim.setArmed(true); P.state = 'guard'; hold(50); const A = P.anim, f = frame(A), G = A.guard;
      const dl = Math.hypot(...G.d), bd = Math.acos(Math.min(1, (f.blade[0] * G.d[0] + f.blade[1] * G.d[1] + f.blade[2] * G.d[2]) / dl));
      const twoAt = A.twoGrip !== undefined ? f.grip.map((x, i) => x + f.blade[i] * A.twoGrip / A.reach) : null;
      out[wt] = { gw: +A.guardW.toFixed(2), hand: +dist(f.hand, G.h).toFixed(3), blade: +bd.toFixed(2), off: +(twoAt ? dist(f.handL, twoAt) : dist(f.handL, f.grip.map((x, i) => x + f.blade[i] * G.palm * A.meta.weaponLen / A.reach))).toFixed(2) };
    }
    window.__dbg.gear(1, 1, 'sword'); window.__dbg.gearSlot('shield', 1); P.anim.setArmed(true); P.state = 'guard'; hold(50);
    { const A = P.anim, f = frame(A), n = new V(1, 0, 0).applyQuaternion(A.b.shield.getWorldQuaternion(new A.swQ.constructor())).applyQuaternion(f.rq); out.shield = { set: A.guard === A.constructor.GUARD.shield, face: +n.z.toFixed(2), handL: +dist(f.handL, A.guard.off).toFixed(2) }; }
    // the parry beats the blade out to the right (shield: the shield goes out); caught blows follow through, blocks recoil
    P.state = 'guard'; P.anim.stop(); hold(20); const sh0 = frame(P.anim).handL; P.anim.play('parry'); for (let i = 0; i < 9; i++) P.anim.update(1 / 60, { guard: true });
    out.shieldBeat = +(frame(P.anim).handL[1] - sh0[1]).toFixed(2);
    window.__dbg.gear(1, 1, 'sword'); g.save.equipped.shield = null; P.recompute(); P.refreshLook(); P.anim.setArmed(true); P.state = 'guard'; hold(50);
    const b0 = frame(P.anim).blade[0]; P.anim.play('parry'); for (let i = 0; i < 9; i++) P.anim.update(1 / 60, { guard: true }); out.beat = [+b0.toFixed(2), +frame(P.anim).blade[0].toFixed(2)];
    const r = {}; const reset = () => { P.invuln = 0; P.iframe = 0; P.hp = P.stats.maxHp; P.sta = 100; P.exhausted = false; P.state = 'guard'; };
    reset(); P.anim.stop(); r.block = P.takeHit({ dmg: 20 }); r.blockT = +P.anim.blockT.toFixed(2);
    reset(); P.anim.stop(); P.parryT = 0.2; r.parry = P.takeHit({ dmg: 20 }); r.ok = P.anim.act.cur && P.anim.act.cur.name;
    reset(); P.anim.play('parry'); P.parryT = 0; r.open = P.takeHit({ dmg: 20 });
    reset(); P.anim.stop(); P.sta = 2; r.brk = P.takeHit({ dmg: 20 }); r.brkAct = P.anim.act.cur && P.anim.act.cur.name;
    g.input.mouse.right = false; reset(); P.state = 'move'; P.anim.stop(); out.r = r; return out;
  });
  ok('v2.9.1 guard: each weapon holds its own guard (wrist and blade by IK, the off hand on the blade / the grip)', ['sword', 'great', 'spear'].every((k) => gp[k].gw > 0.95 && gp[k].hand < 0.06 && gp[k].blade < 0.12 && gp[k].off < 0.12), JSON.stringify({ sword: gp.sword, great: gp.great, spear: gp.spear }));
  ok('v2.9.1 guard with a shield: the shield is raised in front and faces the foe; its parry pushes it out', gp.shield.set && gp.shield.face > 0.85 && gp.shield.handL < 0.08 && gp.shieldBeat > 0.03, JSON.stringify({ shield: gp.shield, beat: gp.shieldBeat }));
  ok('v2.9.1 parry beats the blade from left to right; a caught blow follows through, a block recoils, a failed parry leaves an opening, no stamina breaks the guard', gp.beat[0] < -0.5 && gp.beat[1] > 0.1 && gp.r.block === 'guarded' && gp.r.blockT > 0.9 && gp.r.parry === 'parried' && gp.r.ok === 'parry_ok' && gp.r.open === 'hit' && gp.r.brk === 'guardbreak' && gp.r.brkAct === 'guard_break', JSON.stringify({ beat: gp.beat, r: gp.r }));
  const eyes = await ev(() => window.__AG.game.save.app.eyes);
  ok('v2.9.1 character creation: black eyes can be chosen', eyeSw.length === 6 && eyeSw[5] === '#26222b' && eyes === '#26222b', JSON.stringify({ eyeSw, eyes }));
  // --- v2.10 dodge: running free = a dash where the stick points; from the guard = a step forward / back / to either side
  const dg = await ev(() => {
    const g = window.__AG.game, P = g.player, TC = g.area.townCenter; window.__AG.ui.menus.close(); g.input.mouse.right = false;
    const run = (state, mv) => {
      P.x = TC[0]; P.z = TC[1] - 36; P.face = 0; P.state = state; P.dodgeCd = 0; P.sta = 100; P.exhausted = false; P.lift = 0; P.vy = 0; P.anim.stop(); P.moveDir = mv;
      const x0 = P.x, z0 = P.z, started = P.startDodge(), kind = P.dodgeKind, anim = P.anim.act.cur && P.anim.act.cur.name;
      let t = 0; while (P.state === 'dodge' && t < 2) { P.update(1 / 60, null); t += 1 / 60; }
      const dx = P.x - x0, dz = P.z - z0, d = Math.hypot(dx, dz);
      for (let i = 0; i < 6; i++) P.update(1 / 60, null);
      return { started, kind, anim, t: +t.toFixed(2), dist: +d.toFixed(2), along: +((dx * mv[0] + dz * mv[1]) / (d || 1)).toFixed(2), face: +P.face.toFixed(2), rec: (P.anim.act.cur && P.anim.act.cur.name) || null, state: P.state };
    };
    const o = { dash: run('move', [1, 0]), back: run('guard', [0, -1]), left: run('guard', [1, 0]), right: run('guard', [-1, 0]), fwd: run('guard', [0, 1]) };
    P.state = 'move'; P.anim.stop(); return o;
  });
  ok('v2.10 dodge: a free dash turns to the stick and travels ~3.6 m; from the guard it steps back / left / right / forward keeping the facing', dg.dash.started && dg.dash.kind === 'f' && dg.dash.anim === 'dodge' && dg.dash.dist > 3.1 && dg.dash.dist < 4.2 && dg.dash.along > 0.98 && Math.abs(dg.dash.face - Math.PI / 2) < 0.15
    && dg.back.kind === 'b' && dg.back.anim === 'dodge_b' && dg.back.dist > 2.5 && dg.back.dist < 3.5 && dg.back.along > 0.98 && Math.abs(dg.back.face) < 0.05
    && dg.left.kind === 'l' && dg.left.anim === 'dodge_l' && dg.left.dist > 2.7 && dg.left.along > 0.98 && Math.abs(dg.left.face) < 0.05 && dg.right.kind === 'r' && dg.right.anim === 'dodge_r' && dg.right.dist > 2.7 && dg.right.along > 0.98
    && dg.fwd.kind === 'f' && dg.fwd.anim === 'dodge', JSON.stringify(dg));
  ok('v2.10 dodge: the landing and recovery keep playing after the dash when standing still', ['dash', 'back', 'left'].every((k) => dg[k].state === 'move' && dg[k].rec && dg[k].rec.startsWith('dodge')), JSON.stringify(Object.fromEntries(Object.entries(dg).map(([k, v]) => [k, v.rec]))));
  // --- v2.10 walk-in buildings: through the doorway into the room, up to the person at the counter; walls hold, the camera stays under the ceiling
  const wi = await ev(() => {
    const g = window.__AG.game, A = g.area, P = g.player, out = {};
    const who = { '冒険者ギルド': 'guild', '鍛冶屋': 'smith', 'よろず屋': 'shop', '宿屋': 'inn' };
    for (const r of A.rooms) {
      const ux = r.doorIn[0] - r.doorOut[0], uz = r.doorIn[1] - r.doorOut[1], l = Math.hypot(ux, uz);
      P.x = r.doorOut[0] - ux / l * 4; P.z = r.doorOut[1] - uz / l * 4; const outside = !A.roomAt(P.x, P.z);
      const npc = g.npcs.find((n) => n.role === who[r.name]);
      let inside = false; for (let i = 0; i < 120; i++) { const dx = npc.x - P.x, dz = npc.z - P.z, d = Math.hypot(dx, dz); if (d < 1.2) break; const tx = inside ? npc.x : r.doorIn[0], tz = inside ? npc.z : r.doorIn[1], ex = tx - P.x, ez = tz - P.z, e = Math.hypot(ex, ez) || 1; P.moveBy(ex / e * 0.15, ez / e * 0.15); if (A.roomAt(P.x, P.z)) inside = true; }
      const t = g.findInteract();
      // the side wall from outside: walking into it does not get through
      const sx = r.x + r.c * (r.w / 2 + 2), sz = r.z - r.s * (r.w / 2 + 2); P.x = sx; P.z = sz; for (let i = 0; i < 60; i++) P.moveBy(-r.c * 0.15, r.s * 0.15);
      const blocked = !A.roomAt(P.x, P.z);
      // camera: from the middle of the room, a ray straight up stops under the ceiling; out through a wall it stops at the wall
      const up = A.col.raycast(r.x, 1.5, r.z, 0, 1, 0, 30), side = A.col.raycast(r.x, 1.5, r.z, r.c, 0, -r.s, 30);
      out[r.name] = { outside, inside, npc: npc && npc.name, inRoom: !!npc && A.roomAt(npc.x, npc.z) === r, talk: !!t && t.obj === npc, dist: +Math.hypot(npc.x - P.x, npc.z - P.z).toFixed(2), blocked, up: +up.toFixed(2), ceil: r.ceil, side: +side.toFixed(2), hw: +r.hw.toFixed(2) };
      P.x = r.doorIn[0]; P.z = r.doorIn[1];
    }
    const b = A.interact.find((i) => i.type === 'board'); out.board = !!b && (A.roomAt(b.pos[0], b.pos[1]) || {}).name;
    out.patrons = g.npcs.filter((n) => n.id.startsWith('patron')).map((n) => (A.roomAt(n.x, n.z) || {}).name || 'out');
    return out;
  });
  const rn = ['冒険者ギルド', '鍛冶屋', 'よろず屋', '宿屋'];
  ok('v2.10 the guild, the smithy, the store and the inn are walked into through the door; the clerk inside can be talked to', rn.every((k) => wi[k] && wi[k].outside && wi[k].inside && wi[k].inRoom && wi[k].talk), JSON.stringify(rn.map((k) => [k, wi[k] && wi[k].inside, wi[k] && wi[k].talk, wi[k] && wi[k].dist])));
  ok('v2.10 walls hold from outside; the camera stops under the ceiling and at the walls', rn.every((k) => wi[k].blocked && wi[k].up < wi[k].ceil - 1.5 + 0.2 && wi[k].up > 1 && wi[k].side < wi[k].hw + 0.3), JSON.stringify(rn.map((k) => [k, wi[k].blocked, wi[k].up, wi[k].side])));
  ok('v2.10 the request board hangs in the guild; adventurers stand inside the guild, the store and the inn', wi.board === '冒険者ギルド' && wi.patrons.length >= 5 && wi.patrons.every((n) => n !== 'out'), JSON.stringify({ board: wi.board, patrons: wi.patrons }));
  const wv = await ev(() => {
    const g = window.__AG.game, A = g.area, P = g.player, r = A.rooms[0], C = g.cam;
    P.x = r.x; P.z = r.z; P.state = 'move'; C.snap(P.pos); for (let i = 0; i < 40; i++) { g.updateRooms(1 / 30); C.update(1 / 30, P.pos, A.col, A.heightAt); }
    const cp = C.camera.position, inShell = !r.shell.visible, camIn = !!A.roomAt(cp.x, cp.z, 0.3), camY = +cp.y.toFixed(2), light = +A.inLight.intensity.toFixed(2), name = A.areaName(P.x, P.z);
    // a companion left outside comes in through the door
    g.save.party = ['yukito']; g.spawnParty(); const c = g.party[0]; const ux = r.doorIn[0] - r.doorOut[0], uz = r.doorIn[1] - r.doorOut[1], l = Math.hypot(ux, uz);
    c.x = r.doorOut[0] - ux / l * 3 + uz / l * 3; c.z = r.doorOut[1] - uz / l * 3 - ux / l * 3; c.farT = 0; let tIn = null;
    for (let i = 0; i < 300; i++) { c.update(1 / 30); if (A.roomAt(c.x, c.z) === r) { tIn = +(i / 30).toFixed(1); break; } }
    P.x = r.doorOut[0] + 3 * -ux / l; P.z = r.doorOut[1] + 3 * -uz / l; C.yaw = Math.atan2(-ux, -uz); /* (looking back at the door: the other way round the camera stands in the open doorway) */ for (let i = 0; i < 60; i++) { g.updateRooms(1 / 30); C.update(1 / 30, P.pos, A.col, A.heightAt); }
    const out = { shell: r.shell.visible, maxD: +C.maxD.toFixed(1), name2: A.areaName(P.x, P.z) };
    g.save.party = []; g.spawnParty();
    return { inShell, camIn, camY, ceil: r.ceil, light, name, tIn, out };
  });
  ok('v2.10 inside: the shell is hidden, the camera stays in the room under the ceiling, the room is lit and named; outside again the shell is back', wv.inShell && wv.camIn && wv.camY < wv.ceil && wv.light > 3 && wv.name.includes('冒険者ギルド') && wv.out.shell && wv.out.maxD > 9 && !wv.out.name2.includes('ギルド'), JSON.stringify(wv));
  ok('v2.10 a party member left outside follows the player in through the door', wv.tIn !== null && wv.tIn < 8, JSON.stringify({ tIn: wv.tIn }));
  // --- v2.10.1 the inn's upper storey: up the stairs into a guest room; inner walls and the railing hold; the storeys keep apart
  const us = await ev(() => {
    const g = window.__AG.game, A = g.area, P = g.player, C = g.cam, r = A.rooms.find((q) => q.name === '宿屋'), L = r.levels, out = {};
    const W = (lx, lz) => [r.x + lx * r.c + lz * r.s, r.z - lx * r.s + lz * r.c], toL = (x, z) => { const dx = x - r.x, dz = z - r.z; return [+(dx * r.c - dz * r.s).toFixed(2), +(dx * r.s + dz * r.c).toFixed(2)]; };
    const go = (lx, lz, n = 200, sp = 0.12) => { const [tx, tz] = W(lx, lz); for (let i = 0; i < n; i++) { const ex = tx - P.x, ez = tz - P.z, e = Math.hypot(ex, ez); if (e < 0.15) break; P.moveBy(ex / e * Math.min(sp, e), ez / e * Math.min(sp, e)); P.y = P.groundY(); } return { at: toL(P.x, P.z), y: +P.y.toFixed(2) }; };
    [P.x, P.z] = W(0, 3.6); P.y = 0; P.state = 'move';
    go(...L.foot); go(...L.colBot); const mid = go(...L.colTop), land = go(...L.landing); out.climb = { mid: mid.y, land: land.y, up: L.up };
    go(0.5, -0.7); go(-0.6, -0.4); go(-0.6, 1.2); go(-0.55, 3.2);
    const it = g.findInteract(); out.bed = it && it.obj && it.obj.type; out.name = A.areaName(P.x, P.z, P.y);
    go(-0.6, 1.0); go(-0.6, -0.6); go(3.0, -0.7); out.wallD = go(3.0, 2.0, 60);
    go(-4.4, -0.7); go(-4.4, 1.0); out.rail = go(-6.2, 1.0, 60);
    go(-4.4, -0.7); go(-3.0, -0.7); go(-3.0, -2.6); out.overCounter = go(-3.8, -2.3);
    const t2 = g.findInteract(); out.talkDown = !!t2 && !!t2.obj && t2.obj.role === 'inn';
    const [cx, cz] = W(0.5, -0.7); out.rayUp = +A.col.raycast(cx, L.up + 1.5, cz, 0, 1, 0, 30).toFixed(2); out.rayDn = +A.col.raycast(cx, L.up + 1.5, cz, 0, -1, 0, 30).toFixed(2);
    C.snap(P.pos); for (let i = 0; i < 30; i++) { g.updateRooms(1 / 30); C.update(1 / 30, P.pos, A.col, A.heightAt); }
    out.shell = r.shell.visible; out.lightY = +A.inLight.position.y.toFixed(2);
    // a party member left on the ground floor follows up the stairs into room C, and back down again
    go(-3.0, -2.6); go(-3.0, -0.7); go(-0.6, -0.5); go(-0.6, 1.0); go(-1.6, 2.6);
    g.save.party = ['yukito']; g.spawnParty(); const c = g.party[0]; [c.x, c.z] = W(1.5, 2.8); c.y = 0; c.farT = 0; out.tUp = null; out.tDown = null;
    for (let i = 0; i < 450; i++) { c.update(1 / 30); const [lx, lz] = toL(c.x, c.z); if (c.y > L.up - 0.05 && lx > -3 && lx < 2.3 && lz > 0.2) { out.tUp = +(i / 30).toFixed(1); break; } }
    go(-0.6, 1.0); go(-0.6, -0.5); go(-4.0, -0.9); go(...L.landing); go(...L.colTop); go(...L.colBot); out.down = go(...L.foot).y; go(2.0, 1.0);
    for (let i = 0; i < 450; i++) { c.update(1 / 30); if (c.y < 0.05) { out.tDown = +(i / 30).toFixed(1); break; } }
    g.save.party = []; g.spawnParty();
    [P.x, P.z] = W(-3.5, 1.5); P.y = 0; out.side = go(-6.0, 1.5, 60);
    out.guestsUp = g.npcs.filter((n) => n.id.startsWith('patron') && n.y > 4).length;
    // one long step into a wall (a dodge at a low frame rate) stays indoors, upstairs and down
    [P.x, P.z] = W(-6.05, -1.03); P.y = L.up; { const [bx, bz] = W(-7.05, -1.03), [ax, az] = W(-6.05, -1.03); P.moveBy(bx - ax, bz - az); P.moveBy((bx - ax) * 0.9, (bz - az) * 0.9); } out.dodgeUp = { at: toL(P.x, P.z), y: +P.y.toFixed(2) };
    [P.x, P.z] = W(5.0, 3.8); P.y = 0; { const [bx, bz] = W(5.0, 5.0), [ax, az] = W(5.0, 3.8); P.moveBy(bx - ax, bz - az); } out.dodgeDn = { at: toL(P.x, P.z), y: +P.y.toFixed(2) };
    return out;
  });
  ok('v2.10.1 the inn\'s stairs climb to the upper storey; the bed in the guest room can be slept in; the place is named 2階', us.climb.mid > 3 && us.climb.land > us.climb.up - 0.02 && us.bed === 'bed' && us.name.includes('2階'), JSON.stringify({ climb: us.climb, bed: us.bed, name: us.name }));
  ok('v2.10.1 upstairs: the inner walls and the stairwell railing hold; the counter below stops no one and its clerk is not reached through the floor', us.wallD.at[1] < 0.2 && us.rail.at[0] > -5.25 && us.rail.y > 4.5 && Math.hypot(us.overCounter.at[0] + 3.8, us.overCounter.at[1] + 2.3) < 0.3 && !us.talkDown, JSON.stringify({ wallD: us.wallD, rail: us.rail, over: us.overCounter, talkDown: us.talkDown }));
  ok('v2.10.1 upstairs: the camera stays between the floor and the upper ceiling; the shell is hidden and the upper lamp is lit', us.rayUp > 1 && us.rayUp < 2 && us.rayDn < 1.6 && !us.shell && us.lightY > us.climb.up, JSON.stringify({ rayUp: us.rayUp, rayDn: us.rayDn, shell: us.shell, lightY: us.lightY }));
  ok('v2.10.1 a party member follows up the stairs into the guest room and back down to the ground floor', us.tUp !== null && us.tUp < 12 && us.down < 0.1 && us.tDown !== null && us.tDown < 12, JSON.stringify({ tUp: us.tUp, down: us.down, tDown: us.tDown }));
  ok('v2.10.1 downstairs the side of the flight holds; guests stand on the upper floor', us.side.at[0] > -5.3 && us.side.y < 0.1 && us.guestsUp >= 2, JSON.stringify({ side: us.side, guestsUp: us.guestsUp }));
  ok('v2.10.1 a long dodge step into a wall (low frame rate) stays inside the inn, upstairs and on the ground floor', us.dodgeUp.at[0] > -6.64 && us.dodgeUp.y > us.climb.up - 0.05 && us.dodgeDn.at[1] < 4.64, JSON.stringify({ up: us.dodgeUp, dn: us.dodgeDn }));
  // --- v2.11 the guild's upper storey: stairs along the right wall to a lounge, the archive (the guild's chronicle) and the office (the campaign map)
  const gu = await ev(() => {
    const g = window.__AG.game, A = g.area, P = g.player, C = g.cam, r = A.rooms.find((q) => q.name === '冒険者ギルド'), L = r.levels, out = {};
    const W = (lx, lz) => [r.x + lx * r.c + lz * r.s, r.z - lx * r.s + lz * r.c], toL = (x, z) => { const dx = x - r.x, dz = z - r.z; return [+(dx * r.c - dz * r.s).toFixed(2), +(dx * r.s + dz * r.c).toFixed(2)]; };
    const go = (lx, lz, n = 200, sp = 0.12) => { const [tx, tz] = W(lx, lz); for (let i = 0; i < n; i++) { const ex = tx - P.x, ez = tz - P.z, e = Math.hypot(ex, ez); if (e < 0.15) break; P.moveBy(ex / e * Math.min(sp, e), ez / e * Math.min(sp, e)); P.y = P.groundY(); } return { at: toL(P.x, P.z), y: +P.y.toFixed(2) }; };
    const it = () => { const q = g.findInteract(); return q && q.obj ? q.obj.type || q.obj.role : null; };
    [P.x, P.z] = W(0, 3.6); P.y = 0; P.state = 'move'; out.side = L.side;
    go(...L.foot); go(...L.colBot); const mid = go(...L.colTop), land = go(...L.landing); out.climb = { mid: mid.y, land: land.y, up: L.up }; out.name = A.areaName(P.x, P.z, P.y);
    go(1.2, -0.85); go(1.2, -2.35); go(0.6, -3.2); out.map = it();
    out.overMira = go(0.0, -2.4); out.talkDown = it() === 'guild';
    out.wallOA = go(-2.0, -3.0, 80);
    go(1.2, -2.35); go(1.2, -0.85); go(-2.8, -0.85); go(-2.8, -2.35); go(-5.9, -2.4); out.books = it();
    go(-2.8, -2.35); go(-2.8, -0.85); go(4.0, -0.6); out.wallLO = go(4.0, -3.0, 80);
    go(4.6, 2.2); out.rail = go(7.2, 2.2, 80);
    const [cx, cz] = W(0, 1.0); out.rayUp = +A.col.raycast(cx, L.up + 1.5, cz, 0, 1, 0, 30).toFixed(2); out.rayDn = +A.col.raycast(cx, L.up + 1.5, cz, 0, -1, 0, 30).toFixed(2);
    C.snap(P.pos); for (let i = 0; i < 30; i++) { g.updateRooms(1 / 30); C.update(1 / 30, P.pos, A.col, A.heightAt); } out.shell = r.shell.visible; out.lightY = +A.inLight.position.y.toFixed(2);
    // a party member left by the front door follows up into the archive, then back down
    go(4.6, -0.5); go(-2.8, -0.85); go(-2.8, -2.35); go(-4.5, -2.4);
    g.save.party = ['yukito']; g.spawnParty(); const c = g.party[0]; [c.x, c.z] = W(-1.0, 4.6); c.y = 0; c.farT = 0; out.tUp = null; out.tDown = null;
    for (let i = 0; i < 450; i++) { c.update(1 / 30); const [lx, lz] = toL(c.x, c.z); if (c.y > L.up - 0.05 && lx < -0.8 && lz < -1.6) { out.tUp = +(i / 30).toFixed(1); break; } }
    go(-2.8, -2.35); go(-2.8, -0.85); go(...L.landing); go(...L.colTop); go(...L.colBot); out.down = go(...L.foot).y; go(-2.0, 2.0);
    for (let i = 0; i < 450; i++) { c.update(1 / 30); if (c.y < 0.05) { out.tDown = +(i / 30).toFixed(1); break; } }
    g.save.party = []; g.spawnParty();
    out.sideBlock = (go(4.8, 2.4), go(7.2, 2.4, 60)); out.patronsUp = g.npcs.filter((n) => n.id.startsWith('patron') && n.y > 4 && A.roomAt(n.x, n.z) === r).length;
    return out;
  });
  ok('v2.11 the guild\'s stairs (right wall) climb to the upper storey, named 2階; the campaign map in the office and the chronicle in the archive can be used', gu.side === 1 && gu.climb.mid > 3 && gu.climb.land > gu.climb.up - 0.02 && gu.name.includes('冒険者ギルド') && gu.name.includes('2階') && gu.map === 'warmap' && gu.books === 'books', JSON.stringify({ climb: gu.climb, name: gu.name, map: gu.map, books: gu.books }));
  ok('v2.11 guild upstairs: the partitions and the stairwell railing hold; Mira below is not reached through the floor; the camera stays between the floors', gu.wallOA.at[0] > -0.6 && gu.wallLO.at[1] > -1.4 && gu.rail.at[0] < 6.0 && gu.rail.y > 4.5 && !gu.talkDown && gu.rayUp > 1 && gu.rayUp < 2.5 && gu.rayDn < 1.6 && !gu.shell && gu.lightY > gu.climb.up, JSON.stringify({ wallOA: gu.wallOA, wallLO: gu.wallLO, rail: gu.rail, talkDown: gu.talkDown, rayUp: gu.rayUp, rayDn: gu.rayDn, shell: gu.shell, lightY: gu.lightY }));
  ok('v2.11 a party member follows up the guild\'s stairs into the archive and back down; the side of the flight holds downstairs; adventurers stand upstairs', gu.tUp !== null && gu.tUp < 12 && gu.down < 0.1 && gu.tDown !== null && gu.tDown < 12 && gu.sideBlock.at[0] < 6.0 && gu.sideBlock.y < 0.1 && gu.patronsUp >= 3, JSON.stringify({ tUp: gu.tUp, tDown: gu.tDown, down: gu.down, side: gu.sideBlock, patronsUp: gu.patronsUp }));
  // the chronicle reads page by page (its 4th page tells how this floor's town is built); the campaign map opens the map
  await ev(() => { window.__AG.game.readChronicle(); });
  await p.waitForTimeout(300);
  const pages = [];
  for (let i = 0; i < 5; i++) { pages.push(await p.evaluate(() => { const h = document.querySelector('.choice h2'), t = document.querySelector('.choice p'); return h ? [h.textContent, t.textContent] : null; })); await p.click('[data-ch="0"]'); await p.waitForTimeout(200); }
  const again = await p.evaluate(() => (document.querySelector('.choice h2') || {}).textContent || null);
  await p.click('[data-ch="1"]'); await p.waitForTimeout(200);
  const town = await ev(() => window.__AG.game.floorDef.town);
  await ev(() => { const g = window.__AG.game; g.interact({ obj: { type: 'warmap' } }); }); await p.waitForTimeout(400);
  const mapOpen = await ev(() => { const m = window.__AG.ui.menus; const r = { mode: m.mode, pop: m.pop }; m.close(); return r; });
  ok('v2.11 the guild\'s chronicle: five pages, the 4th about how this town is built; after the last it starts again; the campaign map opens the map', pages.every(Boolean) && pages.length === 5 && pages[3][1].includes(town.split(' ').pop()) && again && again.includes('其の一') && mapOpen.pop === 'map', JSON.stringify({ heads: pages.map((q) => q && q[0]), p4: pages[3] && pages[3][1].slice(0, 30), again, map: mapOpen }));
  // --- v2.11 building styles: six ways of building, one per floor theme; a theme coming round again keeps its way in other colours
  const sty = await ev(() => { const S = window.__dbg.styleOf, o = {}; for (const n of [1, 2, 3, 4, 5, 6, 7, 9, 13, 15]) { const s = S(n); o[n] = { key: s.key, label: s.label, roof: s.roofs[0], wall: s.walls[0], k: s.roofK, light: s.in.light, lamp: s.in.lamp, decor: s.in.decor }; } return o; });
  const keys6 = [1, 2, 3, 4, 5, 6].map((n) => sty[n].key);
  ok('v2.11 each of floors 1-6 builds in its own style (walls, roofs, pitch, lamps, ornaments); floors 7 and 13 keep floor 1\'s way of building in other colours', new Set(keys6).size === 6 && new Set([1, 2, 3, 4, 5, 6].map((n) => sty[n].lamp)).size === 6 && new Set([1, 2, 3, 4, 5, 6].map((n) => sty[n].decor)).size === 6 && sty[7].key === sty[1].key && sty[7].roof !== sty[1].roof && sty[13].roof !== sty[7].roof && sty[9].key === sty[15].key && sty[9].roof !== sty[15].roof, JSON.stringify(sty));
  const tb = await ev(() => { const A = window.__AG.game.area, r = A.rooms.find((q) => q.name === '冒険者ギルド'); return { style: A.theme.style && A.theme.style.key, light: r.lightC.toString(16) }; });
  ok('v2.11 the town of floor 1 is built in its style (timber framing) and its halls are lit with that style\'s light', tb.style === 'timber' && tb.light === 'ffc890', JSON.stringify(tb));
  // --- v2.11.1 one-handed weapons: the handle runs through the fist (out on the thumb side, the edge toward the knuckles)
  // and the hand turns on the wrist to aim it; standing, walking, running and guarding hold it without slipping; in swings
  // the handle slips little and the hand never jumps; two-handed weapons keep their own grip
  const gr = await ev(() => {
    const g = window.__AG.game, P = g.player, out = {}; g.save.equipped.shield = null;
    // (the most the handle slips: the whole turn in the fist; the rapier, held lightly, by the blade's line alone)
    const run = (A, n, o) => { let mx = 0; for (let i = 0; i < n; i++) { A.update(1 / 60, o); mx = Math.max(mx, A.hold.ew < 0.5 ? A.slipB : A.slip); } return +mx.toFixed(3); };
    for (const wt of ['sword', 'dagger', 'rapier', 'mace', 'great', 'spear']) {
      window.__dbg.gear(1, 1, wt); const A = P.anim; A.setArmed(true); P.state = 'move'; A.stop(); for (let i = 0; i < 60; i++) A.update(1 / 60, {});
      if (!A.oneGrip) { out[wt] = { one: false }; continue; }
      const r = out[wt] = { one: true, idle: run(A, 120, {}) };
      const V = A.b.weapon.position.constructor, q = A.b.weapon.quaternion;
      const bl = new V(0, 1, 0).applyQuaternion(q), ed = new V(1, 0, 0).applyQuaternion(q); r.thumb = +bl.z.toFixed(2); r.knuckle = +(-ed.y).toFixed(2);
      r.walk = run(A, 120, { speed: 2 }); r.run = run(A, 120, { speed: 6 }); run(A, 30, {}); r.guard = run(A, 120, { guard: true }); run(A, 60, {});
      if (wt !== 'sword') continue;
      // the swings: how far the blade's line slips in the fist on average, and the hand never turning much faster than the weapon in one frame
      const Q = q.constructor, ph = new Q(), pw = new Q(); let sum = 0, n = 0, pop = 0;
      for (const nm of ['slash1', 'slash2', 'slash3', 'slash4', 'arts_thrust', 'arts_spin']) {
        run(A, 30, {}); if (!A.play(nm, { windup: 0.4, active: 0.15, recover: 0.4 })) { r.none = nm; continue; }
        ph.copy(A.b.handR.quaternion); pw.copy(A.b.handR.quaternion).multiply(q);
        for (let i = 0; i < 400 && A.acting; i++) { A.update(1 / 60, {}); sum += A.slipB; n++; const hq = A.b.handR.quaternion, wq = hq.clone().multiply(q); pop = Math.max(pop, hq.angleTo(ph) - wq.angleTo(pw)); ph.copy(hq); pw.copy(wq); }
      }
      r.swing = +(sum / Math.max(1, n)).toFixed(2); r.pop = +pop.toFixed(2); run(A, 30, {});
      // put away and drawn again: back in the fist the same way
      if (A.canSheathe) { A.sheathe(); for (let i = 0; i < 300 && (A.acting || A.wb); i++) A.update(1 / 60, {}); r.away = A.b.weapon.parent !== A.b.handR; run(A, 30, {}); A.draw(); for (let i = 0; i < 300 && (A.acting || A.wb); i++) A.update(1 / 60, {}); r.back = run(A, 60, {}); }
    }
    window.__dbg.gear(1, 1, 'sword'); P.state = 'move'; P.anim.stop(); return out;
  });
  ok('v2.11.1 one-handed weapons are held through the fist: the blade comes out on the thumb side, the edge toward the knuckles; standing, walking, running and guarding hold it without slipping', ['sword', 'dagger', 'rapier', 'mace'].every((k) => gr[k].one && gr[k].idle < 0.02 && gr[k].walk < 0.02 && gr[k].run < 0.02 && gr[k].guard < (k === 'rapier' ? 0.2 : 0.1)) && gr.sword.thumb > 0.75 && gr.sword.knuckle > 0.75 && gr.dagger.thumb > 0.75, JSON.stringify({ sword: gr.sword, dagger: gr.dagger, rapier: gr.rapier, mace: gr.mace }));
  ok('v2.11.1 in the swings the wrist turns the hand (the handle slips little, the hand never jumps); sheathed and drawn it is back in the fist; two-handed weapons keep their grip', !gr.sword.none && gr.sword.swing < 0.35 && gr.sword.pop < 1.0 && gr.sword.away === true && gr.sword.back < 0.02 && gr.great.one === false && gr.spear.one === false, JSON.stringify({ sword: gr.sword, great: gr.great, spear: gr.spear }));
  // --- v3.0 the floating castle: one floor above the other (the ceiling, colossal pillars), 2-4 villages per field, the colosseum
  const fc = await ev(() => {
    const g = window.__AG.game, A = g.area, out = {};
    out.ceil = A.ceilY; out.pillars = A.pillars.length; out.lab = { levels: A.lab.levels, top: +A.lab.arena.y.toFixed(1), spawns: A.lab.spawns.length, perLevel: [...new Set(A.lab.spawns.map((q) => q.k))].length };
    out.vill = A.villages.map((v) => ({ n: v.name, c: v.c.map(Math.round), r: Math.round(v.r), town: A.isTown(v.c[0], v.c[1]), name: A.areaName(v.c[0], v.c[1]) === v.name, edge: Math.round(A.countryEdge(v.c[0], v.c[1])),
      npcs: g.npcs.filter((n) => n.village === v.name || (n.role === 'vshop' && n.name.startsWith(v.name))).map((n) => n.role) }));
    let gap = 1e9; for (let i = 0; i < A.villages.length; i++) for (let j = i + 1; j < A.villages.length; j++) gap = Math.min(gap, Math.hypot(A.villages[i].c[0] - A.villages[j].c[0], A.villages[i].c[1] - A.villages[j].c[1])); out.gap = Math.round(gap);
    out.labMap = A.mapLabels.filter((l) => A.villages.some((v) => v.name === l.t)).length;
    const K = A.colo; out.colo = { c: [K.x, K.z], y0: K.y, inCountry: A.countryEdge(K.x, K.z) < -60, seat: +A.heightAt(K.seats[0].x, K.seats[0].z, 0).toFixed(2), seatY: +K.seats[0].y.toFixed(2), sand: A.heightAt(K.x + 3, K.z + 2, 0) - K.y, arena: K.inArena(K.x + 10, K.z), out: K.inArena(K.x + 30, K.z),
      name: A.areaName(K.x, K.z), rc: !!g.npcs.find((n) => n.role === 'colo'), crowd: g.npcs.filter((n) => n.role === 'spectator').length, label: A.mapLabels.some((l) => l.t === 'コロシアム') };
    // the podium wall stops you: from the sand toward the seats (between the passages)
    const P = g.player; P.x = K.x; P.z = K.z; P.y = K.y; for (let i = 0; i < 200; i++) { P.moveBy(0.12, 0.16); P.y = P.groundY(); } out.colo.wall = { inArena: K.inArena(P.x, P.z), y: +(P.y - K.y).toFixed(2) };
    P.x = A.townCenter[0]; P.z = A.townCenter[1] - 6; P.y = A.heightAt(P.x, P.z);
    return out;
  });
  ok('v3.0 floating castle: the floor above is the ceiling (150 m) held up by colossal pillars; the labyrinth tower has several levels with monsters on each, the guardian\'s hall on top', fc.ceil === 150 && fc.pillars >= 3 && fc.lab.levels >= 3 && fc.lab.top > 10 && fc.lab.perLevel >= fc.lab.levels - 1, JSON.stringify(fc));
  ok('v3.0 two to four villages in the wild (apart, safe, named on the map), each with a merchant, an elder and villagers', fc.vill.length >= 2 && fc.vill.length <= 4 && fc.gap >= 420 && fc.labMap === fc.vill.length && fc.vill.every((v) => v.town && v.name && v.edge > 150 && v.npcs.includes('vshop') && v.npcs.includes('elder') && v.npcs.includes('villager')), JSON.stringify(fc.vill));
  ok('v3.0 the colosseum stands in the country: sand inside the podium wall (which stops you), tiers of seats with a crowd, a receptionist, named on the map', fc.colo.inCountry && fc.colo.sand === 0 && Math.abs(fc.colo.seat - fc.colo.seatY) < 0.01 && fc.colo.seatY > 3 + fc.colo.y0 && fc.colo.arena && !fc.colo.out && fc.colo.name.endsWith('コロシアム') && fc.colo.rc && fc.colo.crowd >= 6 && fc.colo.label && fc.colo.wall.inArena && fc.colo.wall.y === 0, JSON.stringify(fc.colo));
  // a duel at the colosseum: started at the gate, fought on the sand with the crowd on its feet; walking out of the sand forfeits
  const cd = await ev(async () => {
    const g = window.__AG.game, A = g.area, K = A.colo, P = g.player; const r = K.receptionist;
    P.x = r.pos[0] + (r.face[0] - r.pos[0]) * 0.3; P.z = r.pos[1] + (r.face[1] - r.pos[1]) * 0.3; P.y = A.heightAt(P.x, P.z); g.save.flags.coloIntro = true;
    const t = g.findInteract(); const who = t && t.obj && t.obj.role; if (t) g.interact(t); await new Promise((q) => setTimeout(q, 500));
    const title = (document.body.innerText.match(/(コロシアムの決闘|訓練場の決闘)/) || [])[0];
    const btn = document.querySelector('[data-duel]:not([disabled])'); if (btn) btn.click(); await new Promise((q) => setTimeout(q, 300));
    const D = g.duel; const res = { who, title, venue: D && D.venue, inArena: K.inArena(P.x, P.z), opp: D && K.inArena(D.opp.x, D.opp.z) };
    window.__dbg.steps = 6; for (let i = 0; i < 75 && g.cutscene; i++) await new Promise((q) => setTimeout(q, 200)); res.scene = !g.cutscene; await new Promise((q) => setTimeout(q, 300)); res.cheer = g.npcs.filter((n) => n.cheering).length;
    P.x = K.gate[0]; P.z = K.gate[1]; P.y = A.heightAt(P.x, P.z); for (let i = 0; i < 30 && g.duel; i++) await new Promise((q) => setTimeout(q, 200)); window.__dbg.steps = 1; res.after = !!g.duel; res.cheer2 = g.npcs.filter((n) => n.cheering).length;
    window.__AG.ui.menus.close(); P.x = A.townCenter[0]; P.z = A.townCenter[1] - 6; P.y = A.heightAt(P.x, P.z); return res;
  });
  ok('v3.0 a duel at the colosseum: arranged by the receptionist, fought on the sand while the crowd cheers; leaving the sand forfeits', cd.who === 'colo' && cd.title === 'コロシアムの決闘' && cd.venue === 'colo' && cd.inArena && cd.opp && cd.cheer >= 6 && !cd.after && cd.cheer2 === 0, JSON.stringify(cd));
  }
  if (runs('c')) {
  // --- v4.2 floor 50 (氷核の心臓部 / 氷結の雪原): five new monsters, the area boss Coaris in its lair, the guardian Valgrim, named drops
  await ev(() => { const ui = window.__AG.ui; ui.menus.close(); const g = window.__AG.game; if (g.duel) g.endDuel(null, true); });
  {
    const fd = await ev(() => { const f = window.__dbg.lvl.getFloor(50); return { title: f.title, field: f.fieldName, theme: f.theme, hue: f.variantHue, zones: f.zones.map((z) => z.name + ':' + z.enemies.join('/')), ab: f.zones[4].areaBoss && f.zones[4].areaBoss.name, elite: !!f.zones[4].elite, boss: f.boss.name, bt: f.boss.type, lv: f.lv, blv: f.boss.lv, alv: f.zones[4].areaBoss.lv, bhp: f.boss.hp, ahp: f.zones[4].areaBoss.hp, dun: f.dungeon.enemies.join('/') }; });
    ok('v4.2 floor 50 data: 氷核の心臓部 / 氷結の雪原, snow, five new monsters, Coaris in the deepest zone, Valgrim guards the labyrinth', fd.title === '氷核の心臓部' && fd.field === '氷結の雪原' && fd.theme === 'snow' && fd.hue === 0 && fd.ab === 'コアリス・ザ・アイス・コア・ドラゴン' && !fd.elite && fd.boss === 'ヴァルグリム・ザ・エンシェントドラゴン' && fd.bt === 'dragon_boss', JSON.stringify(fd));
    // --- go there
    await ev(() => { window.__dbg.give(85); const g = window.__AG.game; g.save.unlocked = 50; g.loadFloor(50, 'entrance'); });
    await p.waitForTimeout(1500);
    const hud = await ev(() => document.getElementById('hFloor').textContent);
    // every new monster spawns, builds and attacks without errors
    const mons = await ev(async () => {
      const g = window.__AG.game, P = g.player, E = window.__dbg.f50.ENEMIES; g.settings.dev = true; g.dev = Object.assign(g.dev || {}, { god: true }); const res = {};
      const z = g.zones.find((z) => z.tier === 1) || g.zones[1]; P.x = z.c[0]; P.z = z.c[1]; P.y = g.area.heightAt(P.x, P.z);
      for (const e of g.enemies) if (!e.isBoss) { e.dead = true; e.remove = true; }
      const ids = ['mist_bear', 'frost_owl', 'frost_lizard', 'silver_elemental', 'snow_slime'];
      const es = ids.map((id, i) => { const e = g.spawnEnemy(E[id], 82, P.x + Math.sin(i * 1.3) * 5, P.z + Math.cos(i * 1.3) * 5, { id }); e.aggro(); return e; });
      window.__dbg.steps = 4; const hp0 = P.hp; let atk = {};
      for (let i = 0; i < 40; i++) { await new Promise((q) => setTimeout(q, 150)); for (const e of es) if (e.cur) atk[e.kindId + ':' + e.cur.anim] = 1; }
      window.__dbg.steps = 1;
      res.names = es.map((e) => e.name); res.atk = Object.keys(atk); res.alive = es.filter((e) => !e.dead).length; res.hp = [es[0].maxHp, es[0].atk | 0];
      for (const e of es) { e.dead = true; e.remove = true; } P.hp = P.stats.maxHp; return res;
    });
    ok('v4.2 the five new monsters: spawn, chase and use their attacks (bear maul/charge, owl ice, lizard tail/spit, elemental shards, snow slime)', mons.names.join() === '白霧ベア,凍オウル,霜リザード,銀エレメンタル,雪スライム' && new Set(mons.atk.map((a) => a.split(':')[0])).size === 5, JSON.stringify(mons));
    // --- area boss lair
    const ab1 = await ev(async () => {
      const g = window.__AG.game, P = g.player, z = g.zones.find((z) => z.areaBoss); const res = {};
      P.x = z.c[0] + 60; P.z = z.c[1]; P.y = g.area.heightAt(P.x, P.z); g.activateZone(z, true);
      const AB = g.areaBoss, H = AB.home; res.lairD = Math.round(Math.hypot(H[0] - z.c[0], H[1] - z.c[1])); res.spawned = !!(AB && AB.boss && !AB.boss.dead); res.state = AB && AB.boss.state; res.name = AB && AB.boss.name; res.zoneName = z.def.name; res.target = z.target; res.elite = !!z.elite;
      res.area = g.area.areaName(z.c[0], z.c[1]); res.wild = (() => { const A = g.area; for (let i = 0; i < 400; i++) { const a = i * 0.37, r = 200 + (i % 9) * 60, x = Math.cos(a) * r, zz = (A.islandCenter ? A.islandCenter[1] : 0) + Math.sin(a) * r; if (!A.onIsland(x, zz) || A.isTown(x, zz)) continue; const n = A.areaName(x, zz); if (n === '氷結の雪原') return n; } return 'none'; })();
      // approach: the fight starts (boss bar, music), it wakes up
      P.x = H[0] + 18; P.z = H[1]; P.y = g.area.heightAt(P.x, P.z);
      window.__dbg.steps = 4; for (let i = 0; i < 20; i++) await new Promise((q) => setTimeout(q, 150)); window.__dbg.steps = 1;
      res.fight = AB.fight; res.awake = AB.boss.state !== 'dormant'; res.bar = getComputedStyle(document.getElementById('bossbar') || document.body).display;
      // run far away: it goes back to its lair, whole again
      AB.boss.hp = AB.boss.maxHp * 0.5; P.x = H[0] + 120; P.z = H[1]; P.y = g.area.heightAt(P.x, P.z);
      await new Promise((q) => setTimeout(q, 400));
      const AB2 = g.areaBoss; res.reset = AB2 && AB2 !== AB && !AB2.fight && AB2.boss.state === 'dormant' && AB2.boss.hp === AB2.boss.maxHp && AB.boss.dead;
      return res;
    });
    ok('v4.2 area boss: waits dormant on its own ground (v0.5.3: no other monster there), wakes when approached, goes back whole when the player runs off', ab1.spawned && ab1.state === 'dormant' && ab1.name === 'コアリス・ザ・アイス・コア・ドラゴン' && !ab1.elite && ab1.target === 0 && ab1.lairD === 0 && ab1.fight && ab1.awake && ab1.reset, JSON.stringify(ab1));
    ok('v4.2 names: the floor is 第50層 氷核の心臓部, the wild is 氷結の雪原', hud.includes('第50層') && hud.includes('氷核の心臓部') && ab1.zoneName.startsWith('氷結の雪原') && ab1.area === '氷結の雪原　氷帝の巣' && ab1.wild === '氷結の雪原', JSON.stringify({ hud, z: ab1.zoneName, a: ab1.area, w: ab1.wild }));
    // fight it for a while (no errors), then defeat it
    const ab2 = await ev(async () => {
      const g = window.__AG.game, P = g.player, z = g.zones.find((z) => z.areaBoss); const res = {}; g.settings.dev = true; g.dev = Object.assign(g.dev || {}, { god: true });
      const AB = g.areaBoss; P.x = AB.home[0] + 15; P.z = AB.home[1]; P.y = g.area.heightAt(P.x, P.z); window.__dbg.steps = 4; const moves = {};
      for (let i = 0; i < 90; i++) { await new Promise((q) => setTimeout(q, 120)); if (AB.boss.cur && AB.boss.cur.anim) moves[AB.boss.cur.anim + (AB.boss.cur.special ? '/' + AB.boss.cur.special : '')] = 1; if (i === 45) AB.boss.hp = AB.boss.maxHp * 0.45; }
      window.__dbg.steps = 1; res.moves = Object.keys(moves); res.phase = AB.boss.phase;
      const g0 = g.save.gear.length, inv0 = { ...g.save.inv };
      res.minions = g.enemies.filter((e) => e.minion && !e.dead).length; // (they fall with it, and each may drop a gem of its own, 1.5 %)
      AB.boss.takeDamage(AB.boss.hp + 10, { dir: [0, 0] });
      await new Promise((q) => setTimeout(q, 600));
      const got = g.save.gear.slice(g0); res.got = got.map((x) => x.name + '|' + x.named + '|' + window.__dbg.v5.gradeOf(x) + '|' + x.tier + '|' + x.iv);
      res.flag = g.save.flags.areaBoss && g.save.flags.areaBoss.coaris != null; res.ab = g.areaBoss && g.areaBoss.boss; res.gem = (g.save.inv.gem || 0) - (inv0.gem || 0);
      // no respawn before 30 minutes of play time
      for (let i = 0; i < 3; i++) g.updateSpawner(0.5); res.early = !!(g.areaBoss && g.areaBoss.boss && !g.areaBoss.boss.dead);
      res.left = Math.round(g.areaBossLeft(z.areaBoss));
      g.save.flags.areaBoss.coaris -= 1800; P.x = AB.home[0] + 100; P.z = AB.home[1]; P.y = g.area.heightAt(P.x, P.z); g.updateSpawner(0.5);
      res.back = !!(g.areaBoss && g.areaBoss.boss && !g.areaBoss.boss.dead && g.areaBoss.boss.state === 'dormant');
      return res;
    });
    const NM = await ev(() => window.__dbg.f50.NAMED.coaris.names);
    ok('v4.2 area boss fight: dragon moves (bite/claw/tail/breath/leap...), enrages at half HP', ab2.moves.length >= 4 && ab2.phase === 2, JSON.stringify(ab2.moves));
    ok('v4.2 area boss defeat: a named Coaris piece (grade 3, IV 50+, upgraded with the snowfield\'s materials), a gem; back 30 minutes (play time) later', ab2.got.length === 1 && ab2.got.every((s) => Object.values(NM).includes(s.split('|')[0]) && s.split('|')[1] === 'coaris' && s.split('|')[2] === '3' && s.split('|')[3] === '7' && +s.split('|')[4] >= 50) && ab2.flag && ab2.gem >= 1 && ab2.gem <= 1 + ab2.minions && !ab2.early && ab2.left > 1700 && ab2.back, JSON.stringify(ab2));
    // named tables: 13 pieces each, random over all 13
    const nt = await ev(() => {
      const F = window.__dbg.f50, res = {};
      for (const set of ['valgrim', 'coaris']) { const seen = {}; for (let i = 0; i < 400; i++) { const it = F.genNamed(set); seen[it.name] = (seen[it.name] || 0) + 1; } res[set] = { n: Object.keys(seen).length, min: Math.min(...Object.values(seen)), keys: Object.keys(F.NAMED[set].names).length }; }
      const v = F.genNamed('valgrim', 'katana'); res.kat = [v.name, v.wtype, window.__dbg.v5.gradeOf(v), v.affixes.length, v.tint && v.tint.glow, v.iv, v.prof && v.prof.lv];
      res.mats = F.upgradeCost(v).mats.map((m) => m.id);
      return res;
    });
    ok('v4.2 named gear: 13 pieces each (7 weapons incl. the katana + 6 armour), every kill picks one of the 13 at random; Valgrim weapons start with 2 effects (IV 70+, proficiency Lv1) and own colours', nt.valgrim.n === 13 && nt.coaris.n === 13 && nt.valgrim.keys === 13 && nt.valgrim.min > 10 && nt.kat[0] === '星屑を断つ始原竜太刀《プライモーディアル・カタナ》' && nt.kat[1] === 'katana' && nt.kat[2] === 4 && nt.kat[3] === 2 && nt.kat[5] >= 70 && nt.kat[6] === 1 && ['mist_fur', 'frost_plume', 'frost_scale', 'silver_core', 'snow_jelly'].includes(nt.mats[0]), JSON.stringify(nt));
    // --- v0.5.3: the area boss's own ground (氷帝の巣): beside the deepest zone, cliffs all round, one gate, the boss alone inside
    const lr = await ev(async () => {
      const g = window.__AG.game, A = g.area, L = A.lair, P = g.player, keep = [P.x, P.z, P.y], res = {}; if (!L) return { none: true };
      const z4 = g.zones.find((z) => z.tier === 4), zl = g.zones.find((z) => z.ground), ux = Math.sin(L.ga), uz = Math.cos(L.ga);
      res.r = L.r; res.z4 = [z4.def.name, z4.target, !!z4.areaBoss, !!z4.elite]; res.zl = [zl.def.name, zl.target, zl.def.enemies.length, zl.areaBoss.id, zl.tier];
      res.d4 = Math.round(Math.hypot(L.c[0] - z4.c[0], L.c[1] - z4.c[1])); res.mobs = g.enemies.filter((e) => !e.dead && !e.isBoss && L.inside(e.x, e.z)).length;
      const walk = (r0, sgn, n) => { P.x = L.c[0] + ux * r0; P.z = L.c[1] + uz * r0; P.y = A.heightAt(P.x, P.z); for (let i = 0; i < n; i++) P.moveBy(sgn * ux * 0.3, sgn * uz * 0.3); return +Math.hypot(P.x - L.c[0], P.z - L.c[1]).toFixed(1); };
      res.in = walk(L.r + 20, -1, 200); // in through the gate all the way to the middle
      res.far = walk(-(L.r - 6), -1, 60); // the far side: into the cliffs
      { const a = L.ga + 0.6; P.x = L.c[0] + Math.sin(a) * (L.r + 22); P.z = L.c[1] + Math.cos(a) * (L.r + 22); P.y = A.heightAt(P.x, P.z); for (let i = 0; i < 120; i++) P.moveBy(-Math.sin(a) * 0.3, -Math.cos(a) * 0.3); res.wall = +Math.hypot(P.x - L.c[0], P.z - L.c[1]).toFixed(1); } // from outside, not by the gate
      res.names = [A.areaName(L.c[0], L.c[1]), A.areaName(L.c[0] + ux * (L.r + 30), L.c[1] + uz * (L.r + 30))];
      // standing outside the gate does not wake it; the fight is for whoever comes in
      const AB = g.areaBoss; P.x = L.c[0] + ux * (L.r + 7); P.z = L.c[1] + uz * (L.r + 7); P.y = A.heightAt(P.x, P.z);
      window.__dbg.steps = 4; for (let i = 0; i < 10; i++) await new Promise((q) => setTimeout(q, 120)); window.__dbg.steps = 1;
      res.outside = !!(AB && AB.boss && !AB.boss.dead && !AB.fight && AB.boss.state === 'dormant');
      window.__AG.ui.menus.openPopup('map', true); await new Promise((q) => setTimeout(q, 300)); res.legend = document.querySelector('#modal .legend').textContent.includes('エリアボスの領域'); window.__AG.ui.menus.close();
      [P.x, P.z, P.y] = keep; return res;
    });
    ok('v0.5.3 area boss ground: 氷帝の巣 beside 氷帝の参道 (now a plain hunting zone), ringed by cliffs with one gate; the boss alone inside, asleep until someone comes in', !lr.none && lr.r === 40 && lr.z4[0] === '氷結の雪原　氷帝の参道' && lr.z4[1] === 4 && !lr.z4[2] && !lr.z4[3] && lr.zl[0] === '氷結の雪原　氷帝の巣' && lr.zl[1] === 0 && lr.zl[2] === 0 && lr.zl[3] === 'coaris' && lr.d4 > 100 && lr.mobs === 0 && lr.in < 1.5 && lr.far < 40.5 && lr.wall > 48 && lr.names[0] === '氷結の雪原　氷帝の巣' && lr.names[1] !== lr.names[0] && lr.outside && lr.legend, JSON.stringify(lr));
    // --- v0.5.3: the guardian's arena is wider (r 17.5 -> 24): from the sanctuary through the vestibule, the doors hold until opened
    const ar = await ev(() => {
      const g = window.__AG.game, P = g.player, lab = g.area.lab, a = lab.arena, keep = [P.x, P.z, P.y], res = { r: a.r };
      const ang = Math.atan2(lab.bdPos[0] - a.x, lab.bdPos[1] - a.z), ux = Math.sin(ang), uz = Math.cos(ang);
      res.sanct = Math.round(Math.hypot(lab.sanct.x - a.x, lab.sanct.z - a.z)); res.door = Math.round(Math.hypot(lab.bdPos[0] - a.x, lab.bdPos[1] - a.z));
      const walk = (r0, dx, dz, n) => { P.x = a.x + ux * r0; P.z = a.z + uz * r0; P.y = a.y; for (let i = 0; i < n; i++) P.moveBy(dx * 0.25, dz * 0.25); return +Math.hypot(P.x - a.x, P.z - a.z).toFixed(1); };
      lab.setDoor(lab.bossDoor, false); res.shut = walk(res.sanct - 3.5, -ux, -uz, 80);
      lab.setDoor(lab.bossDoor, true); res.open = walk(res.sanct - 3.5, -ux, -uz, 118); // 29.5 m: to the middle
      { P.x = a.x + ux * 26; P.z = a.z + uz * 26; P.y = a.y; for (let i = 0; i < 60; i++) P.moveBy(uz * 0.25, -ux * 0.25); res.side = +Math.hypot(P.x - (a.x + ux * 26), P.z - (a.z + uz * 26)).toFixed(1); } // the vestibule's side wall
      res.arenaAt = [lab.arenaAt(a.x + ux * 22, a.z + uz * 22, a.y), lab.arenaAt(a.x + ux * 26, a.z + uz * 26, a.y)];
      res.name = lab.areaName(a.x + ux * 20, a.z + uz * 20, a.y);
      lab.setDoor(lab.bossDoor, false); [P.x, P.z, P.y] = keep; return res;
    });
    ok('v0.5.3 guardian arena: radius 24 (was 17.5), sanctuary 33 m out; shut doors stop you at ~25 m, open ones let you walk to the middle; the vestibule is walled', ar.r === 24 && ar.sanct === 33 && ar.door === 28 && ar.shut > 24.6 && ar.shut < 27 && ar.open < 1.5 && ar.side > 7 && ar.side < 8.7 && ar.arenaAt[0] && !ar.arenaAt[1] && ar.name.endsWith('の間'), JSON.stringify(ar));
    // --- the floor guardian in the labyrinth
    const fg = await ev(async () => {
      const g = window.__AG.game, P = g.player, lab = g.area.lab, res = {}; g.settings.dev = true; g.dev = Object.assign(g.dev || {}, { god: true });
      g.save.quests.g50_boss = { state: 'active', n: 0 };
      g.inTower = true; g.spawnBoss(); const B = g.boss; res.name = B.name; res.type = B.fb.type; res.ai = B.ai;
      const a = lab.arena; P.x = a.x + 4; P.z = a.z; P.y = a.y; g.startBossFight();
      window.__dbg.steps = 4; for (let i = 0; i < 40 && g.cutscene; i++) await new Promise((q) => setTimeout(q, 150));
      const moves = {}; for (let i = 0; i < 80; i++) { await new Promise((q) => setTimeout(q, 120)); if (B.cur && B.cur.anim) moves[B.cur.anim] = 1; P.x = a.x + 4; P.z = a.z; P.y = a.y; }
      window.__dbg.steps = 1; res.moves = Object.keys(moves);
      const g0 = g.save.gear.length; B.takeDamage(B.hp + 10, { dir: [0, 0] }); await new Promise((q) => setTimeout(q, 600));
      res.got = g.save.gear.slice(g0).map((x) => x.named + '|' + window.__dbg.v5.gradeOf(x)); res.cleared = g.save.cleared.includes(50); res.stairs = !!g.stairs;
      return res;
    });
    ok('v4.2 floor guardian Valgrim: a dragon fight in the arena; drops one named Valgrim piece (grade 4) on the first clear (v0.12), the light pillar appears', fg.type === 'dragon_boss' && fg.ai === 'dragon' && fg.moves.length >= 3 && fg.got.length === 1 && fg.got.every((s) => s === 'valgrim|4') && fg.cleared && fg.stairs, JSON.stringify(fg));
  }
  // ================================================================ v5.0
  {
    // individual values (hidden, 1..100) instead of rarity: the same item differs in attack / defence / HP / weight / durability
    const iv = await ev(() => {
      const L = window.__dbg.lvl, V = window.__dbg.v5, res = {};
      const ws = []; for (let i = 0; i < 300; i++) ws.push(L.genEquipment(10, 'weapon', null, undefined, 'sword'));
      res.range = [Math.min(...ws.map((w) => w.iv)), Math.max(...ws.map((w) => w.iv))]; res.noRarity = ws.every((w) => w.rarity === undefined && w.prof && w.prof.lv === 1 && w.affixes.length === 0);
      const lo = L.genEquipment(10, 'weapon', 1, undefined, 'sword'), hi = L.genEquipment(10, 'weapon', 100, undefined, 'sword');
      res.w = [lo.atk, hi.atk, lo.weight, hi.weight, lo.durBase, hi.durBase];
      const al = L.genEquipment(10, 'body', 1), ah = L.genEquipment(10, 'body', 100); res.a = [al.def, ah.def, al.hp, ah.hp];
      const avg = (luck) => { let t = 0; for (let i = 0; i < 2000; i++) t += V.rollIV(undefined, luck); return t / 2000; }; res.luck = [Math.round(avg(0)), Math.round(avg(0.5))];
      let mn = 100; for (let i = 0; i < 300; i++) mn = Math.min(mn, V.rollIV(undefined, 0, 50)); res.min50 = mn;
      return res;
    });
    ok('v5 individual values: 1..100, hidden, no rarity; higher = more attack / defence / HP / durability (v0.5.2: and heavier); LUK pulls it up', iv.range[0] <= 5 && iv.range[1] >= 95 && iv.noRarity && iv.w[1] > iv.w[0] * 1.3 && iv.w[3] > iv.w[2] && iv.w[5] > iv.w[4] && iv.a[1] > iv.a[0] && iv.a[3] > iv.a[2] && iv.luck[1] > iv.luck[0] + 5 && iv.min50 >= 50, JSON.stringify(iv));
    // weapon proficiency: Lv1..100, attack / weight / durability grow by random steps, an effect at 5/15/25/40/55/70/85/100 (8 at most)
    const pf = await ev(() => {
      const L = window.__dbg.lvl, V = window.__dbg.v5, res = {};
      const mk = () => L.genEquipment(20, 'weapon', 60, undefined, 'katana'); const a = mk(), b = JSON.parse(JSON.stringify(a)); b.uid = 'b';
      const base = { atk: V.gearMain(a).atk, wt: V.gearWeight(a), dur: L.maxDurOf(a) };
      const ups = []; res.lv5 = null; while (a.prof.lv < V.PROF_MAX) { const u = V.addProf(a, V.profNext(a.prof.lv) - a.prof.xp); ups.push(...u); if (a.prof.lv === 5 && res.lv5 == null) res.lv5 = a.affixes.length; if (a.prof.lv === 14) res.lv14 = a.affixes.length; if (a.prof.lv === 15) res.lv15 = a.affixes.length; }
      while (b.prof.lv < V.PROF_MAX) V.addProf(b, V.profNext(b.prof.lv) - b.prof.xp);
      res.lv = a.prof.lv; res.n = a.affixes.length; res.ids = new Set(a.affixes.map((e) => e.id)).size; res.gain = ups.filter((u) => u.gained).map((u) => u.lv);
      res.atk = [base.atk, V.gearMain(a).atk, V.gearMain(b).atk]; res.pa = [a.prof.atk, b.prof.atk]; res.wt = [base.wt, V.gearWeight(a)]; res.dur = [base.dur, L.maxDurOf(a)];
      res.grew = a.affixes.slice(0, 4).every((e) => { const d = V.AFFIXES.find((x) => x.id === e.id); return e.v > d.a * 1.8; }); // (gained by Lv40: grown since)
      res.more = V.addProf(a, 99999).length; res.xp = a.prof.xp;
      let t = 0; for (let l = 1; l < 100; l++) t += V.profNext(l); res.total = t;
      return res;
    });
    ok('v5 proficiency: Lv1-100; attack up, lighter, more durable (random steps, two copies differ); 8 effects at Lv5/15/25/40/55/70/85/100, each growing', pf.lv === 100 && pf.n === 8 && pf.ids === 8 && pf.gain.join() === '5,15,25,40,55,70,85,100' && pf.lv5 === 1 && pf.lv14 === 1 && pf.lv15 === 2 && pf.atk[1] > pf.atk[0] * 1.3 && pf.pa[0] !== pf.pa[1] && pf.wt[1] < pf.wt[0] && pf.dur[1] > pf.dur[0] * 1.3 && pf.grew && pf.more === 0 && pf.xp === 0 && pf.total > 20000, JSON.stringify(pf));
    // ...only in battle: a landed blow gives 1, the kill 3 more (elites 10, guardians 40); a level-up is announced
    const pb = await ev(() => {
      const g = window.__AG.game, P = g.player, L = window.__dbg.lvl, res = {}; g.godMode = false; g.settings.dev = false; g.dev = {};
      const w = L.genEquipment(5, 'weapon', 50, undefined, 'sword'); g.save.gear.push(w); g.save.equipped.weapon = w.uid; P.recompute(); P.refreshLook();
      let e = g.enemies.find((x) => !x.dead && !x.isBoss && !x.isAreaBoss && !x.friendly && !x.duelist); if (!e) e = g.spawnEnemy(window.__dbg.f50.ENEMIES.snow_slime, 50, P.x + 2, P.z, { id: 'snow_slime' });
      e.state = 'chase'; e.x = P.x + Math.sin(P.face) * 2; e.z = P.z + Math.cos(P.face) * 2; e.hp = 1e9; e.maxHp = 1e9;
      P.dealDamage(e, { mul: 1, noWear: true }); res.hit = w.prof.xp;
      e.hp = 1; P.dealDamage(e, { mul: 1, noWear: true }); res.kill = w.prof.xp; res.dead = e.dead;
      w.prof.xp = 0; w.prof.lv = 4; const n0 = document.querySelectorAll('.toast').length; P.gainProf({ dead: false }); w.prof.xp = window.__dbg.v5.profNext(4) - 1; P.gainProf({ dead: false });
      res.lv = w.prof.lv; res.eff = w.affixes.length; res.toast = [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | ');
      return res;
    });
    ok('v5 proficiency comes from battle: +1 a hit, +3 for the kill; Lv5 brings the first effect (toast + message)', !pb.none && pb.hit === 1 && pb.kill === 5 && pb.dead && pb.lv === 5 && pb.eff === 1 && /熟練度が Lv5/.test(pb.toast) && /新しい効果/.test(pb.toast), JSON.stringify(pb));
    // upgrades: +1 and 1..10 points, all into ONE parameter picked at random (v0.5.1) (weapons: 5 parameters, armour: speed / weight / sturdiness)
    const up = await ev(() => {
      const L = window.__dbg.lvl, V = window.__dbg.v5, res = { ns: {}, wk: {}, ak: {}, sum: true };
      for (let i = 0; i < 400; i++) { const it = L.genEquipment(5, i % 2 ? 'weapon' : 'feet', 50, undefined, 'sword'); const r = V.applyUpgrade(it); res.ns[r.n] = 1; const ks = Object.keys(it.up).filter((k) => it.up[k] > 0); if (Object.keys(r.gains).length !== 1 || r.gains[r.id] !== r.n || it.plus !== 1 || ks.length !== 1 || it.up[r.id] !== r.n) res.sum = false; (i % 2 ? res.wk : res.ak)[r.id] = 1; }
      res.ns = Object.keys(res.ns).map(Number).sort((a, b) => a - b).join(); res.wk = Object.keys(res.wk).sort().join(); res.ak = Object.keys(res.ak).sort().join();
      return res;
    });
    ok('v5 upgrade: 1-10 points a time, all to one random parameter (weapon: sharp/speed/acc/heavy/sturdy, armour: speed/heavy/sturdy)', up.ns === '1,2,3,4,5,6,7,8,9,10' && up.sum && up.wk === 'acc,heavy,sharp,speed,sturdy' && up.ak === 'heavy,speed,sturdy', JSON.stringify(up));
    // armour parameters: speed -> faster attacks / skills; weight -> less damage taken but slower, worse dodges, more stamina used; sturdiness -> durability
    const am = await ev(() => {
      const L = window.__dbg.lvl, res = {};
      const mk = (up) => { const x = L.newSave('t', { weapon: 'sword' }); x.stats.str = 100; for (const sl of ['body', 'lower']) { const a = L.genEquipment(5, sl, 50); a.up = { ...up }; x.gear.push(a); x.equipped[sl] = a.uid; } return x; };
      const A = L.computeStats(mk({})), H = L.computeStats(mk({ heavy: 30 })), S = L.computeStats(mk({ speed: 30 })), M = L.computeStats(mk({ heavy: 500 }));
      res.heavy = { dmg: [A.dmgTaken, H.dmgTaken], ms: [A.moveSpeed, H.moveSpeed], dodge: [A.dodgeMul, H.dodgeMul], sta: [A.staCost, H.staCost] };
      res.speed = [A.aspd, S.aspd, A.skillSpd, S.skillSpd]; res.cap = [M.dmgTaken, M.dodgeMul, M.staCost];
      const it = L.genEquipment(5, 'head', 50); const d0 = L.maxDurOf(it); it.up = { sturdy: 10 }; res.sturdy = [d0, L.maxDurOf(it)];
      return res;
    });
    ok('v5 armour: weight cuts damage taken but slows moving / dodging and costs stamina (capped); speed quickens attacks and skills; sturdiness = durability', am.heavy.dmg[1] < am.heavy.dmg[0] && am.heavy.ms[1] < am.heavy.ms[0] && am.heavy.dodge[1] < am.heavy.dodge[0] && am.heavy.sta[1] > am.heavy.sta[0] && am.speed[1] > am.speed[0] && am.speed[3] > am.speed[2] && Math.abs(am.cap[0] - 0.65) < 1e-6 && Math.abs(am.cap[1] - 0.7) < 1e-6 && Math.abs(am.cap[2] - 1.5) < 1e-6 && am.sturdy[1] > am.sturdy[0] * 1.25, JSON.stringify(am));
    // exhaustion (v0.5.1): at 0 stamina the player moves at 40% and swings at half speed, can't dodge / jump / dash / use sword skills
    // until 30% is back; standing still, the tired pose
    await ev(() => { const g = window.__AG.game, P = g.player; g.godMode = false; g.settings.dev = false; g.dev = {}; for (const e of g.enemies) e.x += 5000; P.state = 'move'; P.anim.stop(); P.sta = 2; P.exhausted = false; P.vx = P.vz = 0; P.useSta(50); P.staDelay = 30; });
    await fast(1200);
    const ex0 = await ev(() => { const P = window.__AG.game.player; return { ex: P.exhausted, anim: P.anim.act.cur && P.anim.act.cur.name }; });
    await p.keyboard.down('KeyW'); await p.keyboard.down('ShiftLeft'); await fast(2500);
    const ex = await ev(() => { const g = window.__AG.game, P = g.player; const r = { ex: P.exhausted, state: P.state, v: +Math.hypot(P.vx, P.vz).toFixed(2), ms: +P.stats.moveSpeed.toFixed(2), spr: P.sprinting, anim: P.anim.act.cur && P.anim.act.cur.name };
      r.dodge = P.startDodge(); r.can = P.canSpend(1); P.startAttack(0); r.atk = P.state; r.aspd = +(P.anim.act.cur.dur).toFixed(3); P.anim.stop(); P.state = 'move'; P.exhausted = false; P.startAttack(0); r.aspd1 = +(P.anim.act.cur.dur).toFixed(3); P.anim.stop(); P.state = 'move'; P.exhausted = true; P.sta = 0; P.staDelay = 0; return r; });
    await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyW');
    await ev(() => { window.__dbg.steps = 8; }); for (let i = 0; i < 80 && await ev(() => window.__AG.game.player.exhausted); i++) await p.waitForTimeout(250); // (heavy scenes run slowly here)
    await p.waitForTimeout(300); await ev(() => { window.__dbg.steps = 1; });
    const ex2 = await ev(() => { const P = window.__AG.game.player; return { ex: P.exhausted, state: P.state, sta: +(P.sta / P.stats.maxSta).toFixed(2), anim: P.anim.act.cur && P.anim.act.cur.name }; });
    ok('v0.5.1 out of stamina: moves at 40% (no dash), swings at half speed, no dodge; tired pose only standing still; back at 30%', ex0.ex && ex0.anim === 'tired' && ex.ex && ex.state === 'move' && !ex.spr && ex.v > ex.ms * 0.3 && ex.v < ex.ms * 0.45 && ex.anim !== 'tired' && ex.dodge === false && !ex.can && ex.atk === 'attack' && Math.abs(ex.aspd / ex.aspd1 - 2) < 0.05 && !ex2.ex && ex2.sta >= 0.3 && ex2.anim !== 'tired', JSON.stringify({ ex0, ex, ex2 }));
    // overloaded: one swing costs half the stamina or more
    const ov = await ev(() => {
      const g = window.__AG.game, P = g.player, L = window.__dbg.lvl, res = {}; const s = g.save; const str0 = s.stats.str;
      const big = L.genEquipment(40, 'weapon', 50, undefined, 'great'); big.weight = 9999; s.gear.push(big); s.equipped.weapon = big.uid; P.recompute(); P.exhausted = false; P.sta = P.stats.maxSta; P.state = 'move'; P.anim.stop();
      res.over = P.stats.over > 0; res.need = +(P.stats.atkSta / P.stats.maxSta).toFixed(2); const s0 = P.sta; P.startAttack(0); res.used = +((s0 - P.sta) / P.stats.maxSta).toFixed(2);
      s.gear.splice(s.gear.indexOf(big), 1); s.equipped.weapon = s.gear.find((x) => x.slot === 'weapon').uid; s.stats.str = str0; P.recompute(); P.refreshLook(); P.anim.stop(); P.state = 'move'; P.exhausted = false; P.sta = P.stats.maxSta;
      return res;
    });
    ok('v5 overloaded: one swing takes half the stamina or more', ov.over && ov.need >= 0.5 && ov.used >= 0.5, JSON.stringify(ov));
    // the smith: three tabs; the gear list and the panel beside it scroll on their own
    const sm5 = await ev(async () => {
      const g = window.__AG.game, s = g.save, M = window.__AG.ui.menus, res = {}; s.cr = 9e6;
      for (let i = 0; i < 14; i++) s.gear.push(window.__dbg.lvl.genEquipment(3, ['weapon', 'head', 'body', 'lower'][i % 4], null, undefined, 'sword'));
      M.openSmith('up'); res.tabs = [...document.querySelectorAll('.win .tab')].map((t) => t.textContent.trim()).join(',');
      const L = document.querySelector('.smlist'), D = document.querySelector('.smdet'); res.cols = !!(L && D && !L.contains(D)) && getComputedStyle(L).overflowY === 'auto' && getComputedStyle(D).overflowY === 'auto';
      res.listScroll = L.scrollHeight > L.clientHeight; L.scrollTop = 200; res.detTop = D.scrollTop; res.body = document.querySelector('.win .body').scrollHeight <= document.querySelector('.win .body').clientHeight + 1;
      res.upParams = document.querySelectorAll('.kv.upk').length; res.upBtn = !!document.querySelector('[data-upgrade]');
      document.querySelector('.win .tab[data-tab="repair"]').click(); res.rep = !!document.querySelector('[data-repairall]') || /傷んでいない/.test(document.querySelector('.smdet').textContent); res.repList = /耐久/.test(document.querySelector('.smlist').textContent);
      document.querySelector('.win .tab[data-tab="quest"]').click(); res.quest = !!document.querySelector('.smq') && !document.querySelector('.smlist');
      M.close();
      // the equipment screen shows the weapon's proficiency and effects
      M.openPopup('equip', true); await new Promise((q) => setTimeout(q, 200)); res.prof = !!document.querySelector('.edet .prof') && /熟練度/.test(document.querySelector('.edet').textContent); M.close();
      return res;
    });
    ok('v5 smith: tabs 強化 / 修理 / クエスト; list and panel scroll separately; equipment shows proficiency', sm5.tabs === '強化,修理,クエスト' && sm5.cols && sm5.listScroll && sm5.detTop === 0 && sm5.body && sm5.upParams >= 3 && sm5.upBtn && sm5.rep && sm5.repList && sm5.quest && sm5.prof, JSON.stringify(sm5));
    // v5 saves: rarity -> an IV in its band, the look kept, upgrade levels x5 points (armour's sharp / acc -> sturdiness), proficiency Lv1, effects kept, wear kept
    const mg = await ev(() => {
      const L = window.__dbg.lvl;
      const w = { uid: 'w', slot: 'weapon', wtype: 'sword', floor: 20, rarity: 4, name: '【伝説】天空のソード', plus: 3, atk: 120, affixes: [{ id: 'crit', v: 0.05 }, { id: 'atkP', v: 0.1 }], weight: 50, durBase: 5000, dur: 2500, up: { sharp: 2, speed: 1 } };
      const a = { uid: 'a', slot: 'body', floor: 20, rarity: 2, name: '天空の軽鎧', plus: 3, def: 30, hp: 200, affixes: [], weight: 50, durBase: 3000, dur: Math.round(3000 * 1.3 * 0.25), up: { sharp: 1, sturdy: 2 } }; // (v4: +15% durability a sturdiness level)
      const m = L.migrateSave({ v: 5, level: 30, exp: 0, statPoints: 0, stats: { str: 0, agi: 0, dex: 0, vit: 0, luk: 0 }, skills: { core: 1 }, gear: [w, a], equipped: { weapon: 'w', body: 'a' }, inv: {}, flags: {} });
      const W = m.gear[0], A = m.gear[1];
      return { v: m.v, w: [W.iv, W.grade, W.rarity, W.name, W.up.sharp, W.up.speed, W.prof && W.prof.lv, W.affixes.length, +(W.dur / L.maxDurOf(W)).toFixed(2)], a: [A.iv, A.grade, A.up.sturdy, A.up.sharp, +(A.dur / L.maxDurOf(A)).toFixed(2), A.prof] };
    });
    ok('v5 old saves: rarity -> IV in its band (legend 81-100), look kept; +N -> 5 points each; proficiency Lv1 with old effects; wear ratio kept', mg.v === 15 && mg.w[0] >= 81 && mg.w[0] <= 100 && mg.w[1] === 4 && mg.w[2] === undefined && mg.w[3] === '天空のソード' && mg.w[4] === 10 && mg.w[5] === 5 && mg.w[6] === 1 && mg.w[7] === 2 && Math.abs(mg.w[8] - 0.5) < 0.02 && mg.a[0] >= 41 && mg.a[0] <= 60 && mg.a[1] === 2 && mg.a[2] === 15 && mg.a[3] === undefined && Math.abs(mg.a[4] - 0.25) < 0.02 && mg.a[5] === undefined, JSON.stringify(mg));
  }
  // ================================================================ v0.5.1
  {
    const clean = async () => ev(() => { const g = window.__AG.game, P = g.player; window.__AG.ui.menus.close(); g.godMode = false; g.settings.dev = false; g.dev = {}; for (const e of g.enemies) e.x += 5000; P.state = 'move'; P.anim.stop(); P.exhausted = false; P.sta = P.stats.maxSta; P.staDelay = 0; P.dodgeCd = 0; P.lift = 0; P.vy = 0; });
    await clean();
    // key config: System → キー配置; click an action, press a key; a key in use swaps; saved in the settings; Esc cancels; reset
    await ev(() => { const M = window.__AG.ui.menus; M.sysTab = 'keys'; M.openPopup('system', true); });
    await p.waitForTimeout(300);
    await p.click('[data-kb="dodge"]'); await p.waitForTimeout(150); await p.keyboard.press('KeyV'); await p.waitForTimeout(150);
    await p.click('[data-kb="jump"]'); await p.waitForTimeout(150); await p.keyboard.press('KeyF'); await p.waitForTimeout(150);
    await p.click('[data-kb="map"]'); await p.waitForTimeout(150); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    const kc = await ev(() => { const I = window.__AG.input, st = JSON.parse(localStorage.getItem('ars-gladii-settings') || '{}'); return { dodge: I.binds.dodge, jump: I.binds.jump, interact: I.binds.interact, map: I.binds.map, saved: st.keys, open: document.querySelector('#modal').classList.contains('on'), wait: !!document.querySelector('.kb.wait'), rows: document.querySelectorAll('[data-kb]').length }; });
    await ev(() => window.__AG.ui.menus.close()); await p.waitForTimeout(300);
    await ev(() => { const P = window.__AG.game.player; P.state = 'move'; P.anim.stop(); P.dodgeCd = 0; });
    await p.keyboard.down('ControlLeft'); await p.waitForTimeout(120); await p.keyboard.up('ControlLeft'); await p.waitForTimeout(80);
    const kc1 = await ev(() => window.__AG.game.player.state);
    await p.keyboard.down('KeyV'); await p.waitForTimeout(120); await p.keyboard.up('KeyV'); await p.waitForTimeout(80);
    const kc2 = await ev(() => ({ st: window.__AG.game.player.state, hud: document.querySelector('#hKeys').textContent }));
    await fast(800);
    await ev(() => { const M = window.__AG.ui.menus; M.sysTab = 'keys'; M.openPopup('system', true); }); await p.waitForTimeout(300);
    await p.click('[data-kreset]'); await p.waitForTimeout(150);
    const kc3 = await ev(() => { const I = window.__AG.input; return { dodge: I.binds.dodge, jump: I.binds.jump, interact: I.binds.interact, saved: JSON.parse(localStorage.getItem('ars-gladii-settings')).keys }; });
    await ev(() => window.__AG.ui.menus.close()); await p.waitForTimeout(200);
    ok('v0.5.1 key config: rebinding (dodge → V), a used key swaps (jump ↔ interact), Esc cancels, saved, HUD follows, reset restores Ctrl/Space/F', kc.dodge === 'keyv' && kc.jump === 'keyf' && kc.interact === 'space' && kc.map === 'keym' && kc.saved && kc.saved.dodge === 'keyv' && kc.open && !kc.wait && kc.rows >= 16 && kc1 !== 'dodge' && kc2.st === 'dodge' && /回避V/.test(kc2.hud) && kc3.dodge === 'controlleft' && kc3.jump === 'space' && kc3.interact === 'keyf' && Object.keys(kc3.saved || {}).length === 0, JSON.stringify({ kc, kc1, kc2, kc3 }));
    // item belt: set / remove in the Items menu (recovery and buff items only), Q / R switch, E uses the current one; HUD slot
    await clean();
    await ev(() => { const s = window.__AG.game.save; s.belt = []; s.beltI = 0; s.inv.potion_s = 4; s.inv.potion_m = 2; s.inv.tonic_atk = 1; s.inv.feather = 1; s.inv.jelly = 3; window.__AG.ui.menus.openPopup('items', true); });
    await p.waitForTimeout(300);
    const bl0 = await ev(() => ({ setBtns: [...document.querySelectorAll('[data-belt]')].map((b) => b.dataset.belt).sort().join(), win: (window.__w = document.querySelector('#rPop .win'), 1) }));
    for (const id of ['potion_s', 'potion_m', 'tonic_atk']) { await p.click(`[data-belt="${id}"]`); await p.waitForTimeout(120); }
    await p.click('[data-bmove="2"][data-dir="-1"]'); await p.waitForTimeout(120);
    const bl1 = await ev(() => ({ belt: window.__AG.game.save.belt.join(), slots: document.querySelectorAll('.bslot:not(.empty)').length, same: window.__w === document.querySelector('#rPop .win') }));
    await ev(() => window.__AG.ui.menus.close()); await p.waitForTimeout(300);
    await p.keyboard.press('KeyQ'); await p.waitForTimeout(120); const q1 = await ev(() => window.__AG.game.save.beltI);
    await p.keyboard.press('KeyQ'); await p.waitForTimeout(120); await p.keyboard.press('KeyQ'); await p.waitForTimeout(120); const q3 = await ev(() => window.__AG.game.save.beltI);
    await p.keyboard.press('KeyR'); await p.waitForTimeout(120); const r1 = await ev(() => ({ i: window.__AG.game.save.beltI, cur: window.__AG.game.player.beltItem(), hud: document.querySelector('.slot.belt img').getAttribute('src') ? 1 : 0, c: document.querySelector('.slot.belt .c').textContent, k: document.querySelector('.slot.belt .k').textContent }));
    await ev(() => { const P = window.__AG.game.player; P.state = 'move'; P.anim.stop(); });
    await p.keyboard.press('KeyE'); await p.waitForTimeout(200);
    const bu = await ev(() => ({ buff: !!window.__AG.game.player.buffs.atk, n: window.__AG.game.save.inv.tonic_atk || 0 }));
    await p.keyboard.press('KeyQ'); await p.waitForTimeout(120);
    await ev(() => { const P = window.__AG.game.player; P.hp = 30; P.state = 'move'; P.anim.stop(); });
    await p.keyboard.press('KeyE'); await p.waitForTimeout(150); const dr = await ev(() => ({ st: window.__AG.game.player.state, cur: window.__AG.game.player.beltItem() }));
    await fast(1500);
    const dr2 = await ev(() => ({ hp: window.__AG.game.player.hp, n: window.__AG.game.save.inv.potion_s }));
    const mig = await ev(() => { const L = window.__dbg.lvl; const m = L.migrateSave({ v: 6, level: 5, exp: 0, statPoints: 0, stats: { str: 0, agi: 0, dex: 0, vit: 0, luk: 0 }, skills: { core: 1 }, gear: [], equipped: {}, inv: { potion_m: 2, tonic_spd: 1, feather: 1 }, flags: {} }); const n = L.newSave('t', { weapon: 'sword' }); return { m: m.belt.join(), n: n.belt.join() }; });
    ok('v0.5.1 item belt: set potions / buffs in Items (not feathers / materials), reorder; Q next / R previous; E uses the current one (buff, potion); HUD shows it; old saves get their potions', bl0.setBtns === 'potion_m,potion_s,tonic_atk' && bl1.belt === 'potion_s,tonic_atk,potion_m' && bl1.slots === 3 && bl1.same && q1 === 1 && q3 === 0 && r1.i === 2 && r1.cur === 'potion_m' && r1.hud && r1.c === '2' && r1.k === 'E' && bu.n === 1 && dr.st === 'drink' && dr.cur === 'potion_s' && dr2.hp > 30 && dr2.n === 3 && mig.m === 'potion_m,tonic_spd' && mig.n === 'potion_s', JSON.stringify({ bl0, bl1, q1, q3, r1, bu, dr, dr2, mig }));
    // (R from 0 -> 2 = potion_m: E on a potion at full HP does nothing; the buff check above is the tonic at index 1)
    await clean();
    await ev(() => { const s = window.__AG.game.save; s.beltI = 1; const P = window.__AG.game.player; delete P.buffs.atk; P.recompute(); P.state = 'move'; P.anim.stop(); s.inv.tonic_atk = 1; });
    await p.keyboard.press('KeyE'); await p.waitForTimeout(200);
    const bu2 = await ev(() => ({ buff: !!window.__AG.game.player.buffs.atk, n: window.__AG.game.save.inv.tonic_atk || 0 }));
    ok('v0.5.1 item belt: E with a buff item in hand uses it (attack up)', bu2.buff && bu2.n === 0, JSON.stringify(bu2));
    // VIT: +1 max stamina a point; overloaded: stamina never comes back (not even when out of breath) until the load is lightened
    const vs = await ev(() => { const L = window.__dbg.lvl; const a = L.newSave('t', { weapon: 'sword' }), b = L.newSave('t', { weapon: 'sword' }); b.stats.vit = 50; return [L.computeStats(a).maxSta, L.computeStats(b).maxSta]; });
    ok('v0.5.1 VIT: +1 max stamina per point (+50 at 50 VIT)', vs[1] - vs[0] === 50, JSON.stringify(vs));
    await clean();
    await ev(() => { const g = window.__AG.game, P = g.player, L = window.__dbg.lvl, s = g.save; const big = L.genEquipment(40, 'weapon', 50, undefined, 'great'); big.weight = 9999; big.uid = 'ovr'; s.gear.push(big); window.__w0 = s.equipped.weapon; s.equipped.weapon = big.uid; P.recompute(); P.sta = 3; });
    await fast(2500);
    const ov1 = await ev(() => { const P = window.__AG.game.player; return { over: P.stats.over > 0, sta: +P.sta.toFixed(1), ex: P.exhausted }; });
    await fast(2500);
    const ov2 = await ev(() => { const g = window.__AG.game, P = g.player, s = g.save; const r = { sta: +P.sta.toFixed(1), ex: P.exhausted }; s.equipped.weapon = window.__w0; s.gear.splice(s.gear.findIndex((x) => x.uid === 'ovr'), 1); P.recompute(); P.refreshLook(); return r; });
    await fast(2500);
    const ov3 = await ev(() => { const P = window.__AG.game.player; return { over: P.stats.over > 0, sta: +P.sta.toFixed(1) }; });
    ok('v0.5.1 overloaded: stamina drains to 0 and does not come back (still out of breath) until the load is lightened', ov1.over && ov1.sta === 0 && ov1.ex && ov2.sta === 0 && ov2.ex && !ov3.over && ov3.sta > 10, JSON.stringify({ ov1, ov2, ov3 }));
    // individual values are hidden; only developer mode with 「個体値を表示」 shows them
    await clean();
    const ivs = await ev(async () => {
      const g = window.__AG.game, M = window.__AG.ui.menus, w = g.save.gear.find((x) => x.slot === 'weapon'), res = {}; const has = () => /個体値/.test(document.querySelector('#rPop').textContent);
      M.sel = w.uid; M.openPopup('equip', true); M.sel = w.uid; M.render(); await new Promise((q) => setTimeout(q, 150)); res.off = has(); M.close();
      g.settings.dev = true; g.dev = {}; M.openPopup('equip', true); M.sel = w.uid; M.render(); await new Promise((q) => setTimeout(q, 150)); res.dev = has(); M.close();
      g.dev = { ivShow: true }; M.openPopup('equip', true); M.sel = w.uid; M.render(); await new Promise((q) => setTimeout(q, 150)); res.show = has(); M.close();
      M.sysTab = 'dev'; M.openPopup('system', true); res.sw = !!document.querySelector('[data-dtg="ivShow"]'); M.close();
      g.settings.dev = false; g.dev = {}; return res;
    });
    ok('v0.5.1 individual values hidden (also in developer mode) unless 「個体値を表示」 is on', !ivs.off && !ivs.dev && ivs.show && ivs.sw, JSON.stringify(ivs));
    // map: M opens it; the mouse wheel zooms at the cursor (x1-x6), dragging moves the zoomed map, ⟲ shows it all; M closes it
    await clean();
    await p.keyboard.press('KeyM'); await p.waitForTimeout(500);
    const mb = await ev(() => { const c = document.querySelector('#bigMap'); if (!c) return null; const r = c.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    let mz = null;
    if (mb) {
      await p.mouse.move(mb[0] + 80, mb[1] + 50); for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, -120); await p.waitForTimeout(60); }
      const z1 = await ev(() => ({ ...window.__AG.ui.menus._mv }));
      await p.mouse.down(); await p.mouse.move(mb[0] - 40, mb[1] - 20, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(100);
      const z2 = await ev(() => ({ ...window.__AG.ui.menus._mv, label: document.querySelector('.mzoom span').textContent }));
      await p.screenshot({ path: out + '/m_v051_map.png' });
      for (let i = 0; i < 30; i++) await p.mouse.wheel(0, 120); await p.waitForTimeout(100);
      const z3 = await ev(() => ({ ...window.__AG.ui.menus._mv }));
      await p.click('[data-mzfit]'); await p.waitForTimeout(100); const z4 = await ev(() => window.__AG.ui.menus._mv.z);
      await p.keyboard.press('KeyM'); await p.waitForTimeout(300); const closed = await ev(() => !document.querySelector('#modal').classList.contains('on'));
      mz = { z1, z2, z3, z4, closed };
    }
    ok('v0.5.1 map: M opens it, mouse wheel zooms in at the cursor, drag moves it, zooming out stops at the whole map, M closes', mz && mz.z1.z > 2.5 && mz.z1.z <= 6 && mz.z2.cx !== mz.z1.cx && /×/.test(mz.z2.label) && mz.z3.z === 1 && mz.z4 === 1 && mz.closed, JSON.stringify(mz));
    // menus re-render in place (no flicker): the window, its pictures and the scroll positions stay
    await clean();
    const nf = await ev(async () => {
      const g = window.__AG.game, s = g.save, M = window.__AG.ui.menus, res = {}; s.statPoints = 5; s.cr = 9e6; for (let i = 0; i < 20; i++) window.__dbg.items();
      M.openPopup('player', true); await new Promise((q) => setTimeout(q, 150)); const w = document.querySelector('#rPop .win'), img = document.querySelector('#rPop .body img'), anim = getComputedStyle(w).animationName;
      const str0 = s.stats.str; document.querySelector('[data-alloc="str"]').click(); res.pl = { win: w === document.querySelector('#rPop .win'), img: !!img && img === document.querySelector('#rPop .body img'), str: [str0, s.stats.str] }; res.player = res.pl.win && res.pl.img && s.stats.str === str0 + 1; res.anim = anim; M.close();
      for (let i = 0; i < 12; i++) s.gear.push(window.__dbg.lvl.genEquipment(3, ['weapon', 'head', 'body', 'lower'][i % 4], null, undefined, 'sword'));
      M.openSmith('up'); const sw = document.querySelector('#modal .win'), L = document.querySelector('.smlist'); L.scrollTop = 400; const row = [...document.querySelectorAll('[data-sg]')][10]; row.click();
      const D = document.querySelector('.smdet'); res.big = Math.round(sw.offsetWidth / window.innerWidth * 1280); // (layout width: the opening animation scales it)
      const L1 = L.scrollTop; const b = document.querySelector('[data-upgrade]'); const by = b.getBoundingClientRect().top; b.click(); await new Promise((q) => setTimeout(q, 50));
      const b2 = document.querySelector('[data-upgrade]'); res.smith = { same: sw === document.querySelector('#modal .win') && L === document.querySelector('.smlist'), L: [L1, L.scrollTop], D: D.scrollTop, btnMoved: Math.abs(b2.getBoundingClientRect().top - by), res: document.querySelector('.uprow .upres.on') ? document.querySelector('.uprow .upres.on').textContent : '' };
      const it = s.gear.find((x) => x.uid === b2.dataset.upgrade); res.one = Object.keys(it.up || {}).filter((k) => it.up[k] > 0).length === 1;
      M.close(); return res;
    });
    ok('v0.5.1 menus re-render in place (no flicker): status (+), smith (upgrade keeps both scrolls, the button stays put, the result beside it, one parameter; bigger window)', nf.player && nf.smith.same && nf.smith.L[0] > 0 && nf.smith.L[1] === nf.smith.L[0] && nf.smith.D === 0 && nf.smith.btnMoved < 2 && /強化結果/.test(nf.smith.res) && nf.one && nf.big >= 1190, JSON.stringify(nf));
    // the sealed gate's magic circle: seen from the front; fades out once the camera gets between it and the gate
    // (backing away from the gate used to look out through the additive circle and turn the whole view pink)
    const sl = await ev(() => {
      const g = window.__AG.game, A = g.area; if (!A.lab) return { noLab: true };
      g.towerLocked = () => true; g.updateTowerSeal();
      const lab = A.lab, sp = lab.sealPos, T = A.tower, cp = g.cam.camera.position, keep = cp.clone(), ux = sp[0] - T[0], uz = sp[1] - T[1], L = Math.hypot(ux, uz);
      const at = (k) => { cp.set(sp[0] + ux / L * k, lab.sealY, sp[1] + uz / L * k); g.animateArea(0.016); return +A.sealMesh.material.opacity.toFixed(2); };
      const res = { front: at(6), near: at(0.5), behind: at(-1), side: (() => { cp.set(sp[0] - uz / L * 9, lab.sealY, sp[1] + ux / L * 9); g.animateArea(0.016); return +A.sealMesh.material.opacity.toFixed(2); })() };
      cp.copy(keep); delete g.towerLocked; g.updateTowerSeal(); return res;
    });
    ok('v0.5.1 sealed gate: the magic circle shows from the front and fades out with the camera behind it (no pink screen)', !sl.noLab && sl.front > 0.5 && sl.side > 0.5 && sl.near < sl.front && sl.behind === 0, JSON.stringify(sl));
    // ================================================================ v0.5.2
    // gear: a higher IV is heavier; armour has a kind (cloth / leather / metal); the starting coat is cloth and the boots
    // leather; with no body / legs armour the player wears underwear; old saves rescale the weight
    const gk = await ev(() => {
      const L = window.__dbg.lvl, V = window.__dbg.v52, g = window.__AG.game, s = g.save, res = {};
      const lo = L.genEquipment(10, 'body', 1), hi = L.genEquipment(10, 'body', 100), wl = L.genEquipment(10, 'weapon', 1, undefined, 'sword'), wh = L.genEquipment(10, 'weapon', 100, undefined, 'sword');
      res.w = [lo.weight, hi.weight, wl.weight, wh.weight]; res.mul = [V.ivWeight(1), V.ivWeight(50), V.ivWeight(100)];
      const st = V.starterGear('sword'); const coat = st.find((x) => x.slot === 'body'), boots = st.find((x) => x.slot === 'feet'), trs = st.find((x) => x.slot === 'lower'); res.start = [coat, trs, boots].map((x) => x && x.kind); res.startW = st.reduce((a, x) => a + x.weight, 0);
      const kinds = new Set(); let ok = true; for (let i = 0; i < 120; i++) { const sl = ['head', 'body', 'lower', 'hands', 'feet', 'shield'][i % 6]; const it = L.genEquipment(5, sl); kinds.add(it.kind); const k = it.kind; delete it.kind; if (V.armorKind(it) !== k) ok = false; }
      res.kinds = [...kinds].sort().join(); res.kindOk = ok;
      const app = s.app || {}; const sp = (gear) => { const q = V.playerSpec(app, gear).parts; return ['hat', 'upper', 'lower', 'hands', 'feet'].map((k) => (q[k] ? q[k].k : '-')).join('/'); };
      const met = L.genEquipment(10, 'body', 50); met.kind = 'metal'; const lea = L.genEquipment(10, 'body', 50); lea.kind = 'leather';
      const none = { head: null, body: null, lower: null, hands: null, feet: null }, mk = (kind, look) => Object.fromEntries(['head', 'body', 'lower', 'hands', 'feet'].map((sl) => { const x = L.genEquipment(10, sl, 50); x.kind = kind; delete x.color; if (sl === 'head') x.look = look; return [sl, x]; }));
      res.look = { start: sp({ ...none, body: coat, lower: trs, feet: boots }), bare: sp(none), body: sp({ ...none, body: lea }), leather: sp(mk('leather', 'circlet')), metal: sp(mk('metal', 'helm')), preview: sp({}) };
      const m = L.migrateSave({ v: 6, level: 5, exp: 0, statPoints: 0, stats: { str: 0, agi: 0, dex: 0, vit: 0, luk: 0 }, skills: { core: 1 }, gear: [{ uid: 'a', slot: 'body', name: '鉄の胸当て', iv: 100, weight: 92, def: 10 }, { uid: 'b', slot: 'legs', name: '革のブーツ', iv: 50, weight: 10, def: 2 }, { uid: 'c', slot: 'arms', name: '鋼の腕甲', iv: 50, weight: 40, def: 4 }], equipped: { body: 'a', legs: 'b' }, inv: {}, flags: {} });
      res.mig = [m.v, m.gear[0].weight, m.gear[0].kind, m.gear[1].kind]; res.slots = [m.gear.map((x) => x.slot + ':' + x.name).join(), m.equipped.body, m.equipped.feet, (m.gear.find((x) => x.uid === m.equipped.lower) || {}).name, 'legs' in m.equipped || 'arms' in m.equipped];
      // v0.10.0.1: no hats with a brim any more: heads are circlets and helms; hats in a save turn into circlets with the same numbers
      const hd = []; for (let i = 0; i < 80; i++) hd.push(L.genEquipment(1 + (i % 50), 'head')); hd.push(window.__dbg.f50.genNamed('coaris', 'head'), window.__dbg.f50.genNamed('valgrim', 'head'));
      const hat = { uid: 'h1', slot: 'head', name: '灰狼の帽子', look: 'cap', kind: 'cloth', iv: 60, plus: 2, floor: 1, tier: 1, weight: 31, def: 17, hp: 40, up: { sturdy: 2 }, dur: 12, durBase: 50, affixes: [] }, old = L.newSave('t', { weapon: 'sword' }); old.gear.push(hat, { ...hat, uid: 'h2', name: '氷帝の頭巾《コアリス・ヘルム》', named: 'coaris', color: '#8fd0f0' }, { ...hat, uid: 'h3', name: '灰狼の兜', look: 'helm', kind: 'metal' }); old.equipped.head = 'h1';
      const was = JSON.stringify({ ...hat, name: 0, look: 0, kind: 0 }), m2 = L.migrateSave(JSON.parse(JSON.stringify(old))), H = m2.gear.filter((x) => x.slot === 'head'), once = JSON.stringify(m2.gear);
      res.head = { label: V.SLOT_LABEL.head, names: hd.every((x) => !/帽子/.test(x.name)), looks: [...new Set(hd.map((x) => x.look))].sort().join(), kinds: [...new Set(hd.map((x) => x.kind))].join(), worn: [...new Set(hd.map((x) => sp({ ...none, head: x }).split('/')[0]))].sort().join(), mig: H.map((x) => [x.name, x.look, x.kind].join(':')).join(), same: JSON.stringify({ ...H[0], name: 0, look: 0, kind: 0 }) === was, on: m2.equipped.head, twice: JSON.stringify(L.migrateSave(m2).gear) === once };
      // the equipment screen shows the kind; taking the coat and boots off = underwear on the model
      const P = g.player, keep = { ...s.equipped }; for (const sl of ['head', 'body', 'lower', 'hands', 'feet']) s.equipped[sl] = null; P.recompute(); P.refreshLook(); res.bareNow = sp(P.constructor.gearOf(s)); res.map = !!(P.model.type.meta.map && P.model.type.meta.map.image.width >= 1024);
      const out = () => { P.recompute(); P.refreshLook(); return P.model.type.meta.armOut; }; res.out = [out()]; s.gear.push(coat); s.equipped.body = coat.uid; res.out.push(out()); s.gear.splice(s.gear.indexOf(coat), 1);
      Object.assign(s.equipped, keep); P.recompute(); P.refreshLook();
      return res;
    });
    ok('v0.10.0.1 head gear: the slot is called 頭; only circlets and helms (no brimmed hats); hats in a save become circlets with the same numbers, still worn; the ice emperor\'s one is a helm', gk.head.label === '頭' && gk.head.names && gk.head.looks === 'circlet,helm' && gk.head.kinds === 'metal' && gk.head.worn === 'circlet,helm' && gk.head.mig === '灰狼のサークレット:circlet:metal,氷帝の頭巾《コアリス・ヘルム》:helm:metal,灰狼の兜:helm:metal' && gk.head.same && gk.head.on === 'h1' && gk.head.twice, JSON.stringify(gk.head));
    ok('v0.10.0.1 hanging arms keep clear of the tails of a coat', gk.out[1] > 0.1 && gk.out[1] > gk.out[0], JSON.stringify(gk.out));
    ok('v0.5.2 gear: a higher IV is heavier (x0.8 .. x1.2); armour kinds 布 / 革 / 金属; start = cloth coat + leather boots; nothing on = underwear; v6 saves rescale the weight', gk.w[1] > gk.w[0] && gk.w[3] > gk.w[2] && gk.mul[0] < 0.81 && gk.mul[1] === 1 && Math.abs(gk.mul[2] - 1.2) < 1e-9 && gk.start.join() === 'cloth,cloth,leather' && gk.startW <= 50 && gk.kinds === 'cloth,leather,metal' && gk.kindOk && gk.mig[0] === 15 && gk.mig[1] > 92 && gk.mig[2] === 'metal' && gk.mig[3] === 'leather', JSON.stringify(gk));
    const legs0 = gk.look.start.split('/')[2]; ok('v0.10 avatars: head, upper body, lower body, hands and feet each show what is worn (cloth / leather / metal) on their own, nothing = underwear; one painted picture', /^-\/jacket\/(trousers|skirt)\/-\/boots$/.test(gk.look.start) && gk.look.bare === '-/-/-/-/-' && gk.look.body === '-/jerkin/-/-/-' && gk.look.leather === 'circlet/jerkin/breeches/gloves/boots' && gk.look.metal === 'helm/plate/cuisses/gauntlets/greaves' && gk.look.preview === `-/jacket/${legs0}/gloves/boots` && gk.bareNow === '-/-/-/-/-' && gk.map, JSON.stringify(gk.look));
    ok('v0.10 old saves: arm guards become lower-body gear, leg gear becomes footwear (still worn), plain trousers fill the empty slot', /body:鉄の胸当て,feet:革のブーツ,lower:鋼の腿当て,lower:旅人のズボン/.test(gk.slots[0]) && gk.slots[1] === 'a' && gk.slots[2] === 'b' && gk.slots[3] === '旅人のズボン' && gk.slots[4] === false, JSON.stringify(gk.slots));
    // attack: a tap = the next slash (1-2-3-4, then 1 again), held = one thrust (the combo starts afresh after it);
    // a press in the guard is a parry, not a swing
    const at = await ev(() => {
      const g = window.__AG.game, P = g.player, keepW = P.stats.wtype, res = {};
      const m = { x: 0, y: 0, left: false, right: false, leftPressed: false, rightPressed: false, leftReleased: false, rightReleased: false };
      const F = { enabled: true, mouse: m, moveVector: () => [0, 0], act: () => false, held: () => false };
      const fr = (o = {}) => { Object.assign(m, { leftPressed: false, leftReleased: false }, o); P.update(1 / 30, F); };
      const tap = () => { fr({ left: true, leftPressed: true }); fr({ left: false, leftReleased: true }); };
      const settle = () => { let k = 0; while (P.state === 'attack' && k++ < 120) fr(); for (let i = 0; i < 20; i++) fr(); };
      for (const wt of ['sword', 'spear']) {
        P.stats.wtype = wt; P.sta = P.stats.maxSta; P.exhausted = false; P.anim.stop(); P.state = 'move'; P.combo = 0; P.comboWindow = 0; P.pressOn = false; P.calmT = 0;
        for (let k = 0; k < 120 && P.needDraw(); k++) { if (P.state !== 'draw') P.startDraw({ kind: 'none' }); fr(); }
        const seq = []; tap(); seq.push(P.combo + ':' + P.stepAnim);
        for (let n = 0; n < 4; n++) { const c0 = P.combo; tap(); let k = 0; while (P.combo === c0 && P.state === 'attack' && k++ < 90) fr(); seq.push(P.combo + ':' + P.stepAnim); }
        settle();
        fr({ left: true, leftPressed: true }); let h = 0; while (P.state !== 'attack' && h++ < 30) fr({ left: true });
        const hold = { frames: h, step: P.stepAnim, clip: P.anim.act.cur && P.anim.act.cur.name };
        fr({ left: false, leftReleased: true }); { let k = 0; while (P.state === 'attack' && k++ < 120) fr(); } tap(); const after = P.combo + ':' + P.stepAnim; settle();
        m.right = true; fr(); fr({ left: true, leftPressed: true }); const gs = P.state; m.right = false; fr({ left: false, leftReleased: true }); for (let i = 0; i < 30; i++) fr();
        res[wt] = { seq: seq.join(), hold, after, guard: gs, noSwing: P.state !== 'attack' };
      }
      P.stats.wtype = keepW; P.anim.stop(); P.state = 'move'; return res;
    });
    ok('v0.5.2 attack: tap = 4 slashes looping back to the 1st; hold = one thrust (rapier / spear stronger); guard press = parry only', at.sword.seq === '0:slash1,1:slash2,2:slash1,3:slash4,0:slash1' && at.spear.seq === '0:slash2,1:slash1,2:slash2,3:slash4,0:slash2' && at.sword.hold.step === 'thrust' && at.sword.hold.clip === 'slash3' && at.sword.hold.frames >= 7 && at.spear.hold.step === 'thrust' && at.sword.after === '0:slash1' && at.sword.guard === 'guard' && at.sword.noSwing && at.spear.noSwing, JSON.stringify(at));
    // guild from Lv1; buff / debuff icons next to the name in the HUD
    const gi = await ev(() => {
      const g = window.__AG.game, s = g.save, P = g.player, M = window.__AG.ui.menus, V = window.__dbg.v52, res = {};
      const keep = { level: s.level, cr: s.cr, guild: s.guild, duelWins: s.duelWins, cleared: s.cleared, quests: s.quests };
      s.guild = null; s.level = 1; s.cr = V.GUILD_FOUND_COST; s.duelWins = 0; s.cleared = []; s.quests = {};
      M.openRing(); M.showCtx('social'); document.querySelector('.ci[data-p="guild"]').click(); document.querySelector('.ci[data-p="guild_found"]').click();
      const inp = document.getElementById('gName'); inp.value = '一歩目団'; inp.dispatchEvent(new Event('input'));
      const btn = document.querySelector('[data-gfound]'); res.dis = btn.disabled; btn.click(); res.made = !!(s.guild && s.guild.kind === 'own'); res.cr = s.cr; M.close();
      Object.assign(s, keep); P.recompute();
      P.buffs.atk = { amount: 0.25, t: 80, name: '剛力の秘薬' }; P.buffs.meal = { t: 1200, name: '炭火の串焼き', fx: { hpP: 0.12 }, id: 'skewer' }; P.counterT = 1; P.recompute();
      return res;
    });
    await p.waitForTimeout(500);
    const ic = await ev(() => { const el = document.getElementById('hIcons'), nm = document.getElementById('hName'); const r = el.getBoundingClientRect(), rn = nm.getBoundingClientRect(); return { icons: [...el.querySelectorAll('.st')].map((e) => e.dataset.st + (e.classList.contains('bad') ? '!' : '')).join(), right: r.left >= rn.right - 1, row: Math.abs((r.top + r.bottom) / 2 - (rn.top + rn.bottom) / 2) < 14, time: el.querySelector('[data-st="atk"] i') && el.querySelector('[data-st="atk"] i').textContent }; });
    await ev(() => { const P = window.__AG.game.player; P.buffs = {}; P.counterT = 0; P.recompute(); P.stats.over = 0.2; });
    await p.waitForTimeout(400);
    const ic2 = await ev(() => [...document.querySelectorAll('#hIcons .st')].map((e) => e.dataset.st + (e.classList.contains('bad') ? '!' : '')).join());
    await ev(() => { window.__AG.game.player.recompute(); });
    ok('v0.5.2 guild founded at Lv1 (rank F, 100 cr); HUD icons beside the name: buffs (time left) and debuffs (red)', !gi.dis && gi.made && gi.cr === 0 && ic.icons.split(',').sort().join() === 'atk,counter,meal' && ic.right && ic.row && ic.time === '80' && ic2.includes('over!'), JSON.stringify({ gi, ic, ic2 }));
    // developer mode: any floor 1-100 (town / the tower's door / its top); every material, recovery and buff item x99
    const dv = await ev(() => { const g = window.__AG.game, M = window.__AG.ui.menus; g.settings.dev = true; M.sysTab = 'dev'; M.openPopup('system', true); const o = [...document.querySelectorAll('#dvFloor option')]; const r = { n: o.length, first: o[0].value, last: o[o.length - 1].value, where: [...document.querySelectorAll('#dvWhere option')].map((x) => x.value).join() }; const s = g.save, key0 = s.inv.memory || 0; document.querySelector('[data-dact="allItems"]').click(); r.bad = ['jelly', 'gem', 'snow_jelly', 'frost_scale', 'potion_s', 'potion_l', 'tonic_spd'].filter((k) => !(s.inv[k] >= 99)); r.items = !r.bad.length && (s.inv.memory || 0) === key0; return r; });
    await ev(() => { window.__AG.game.dev.god = true; });
    await p.selectOption('#dvFloor', '73'); await p.selectOption('#dvWhere', 'entrance'); await p.click('[data-dact="floor"]');
    await ev(() => { window.__dbg.steps = 10; }); await p.waitForTimeout(3000); await ev(() => { window.__dbg.steps = 1; });
    const dv2 = await ev(() => { const g = window.__AG.game; return { n: g.floorN, town: g.inTown, unl: g.save.unlocked >= 73, found: g.towerInfo().found }; });
    await ev(() => { const g = window.__AG.game; g.settings.dev = false; g.dev = {}; g.loadFloor(1, 'town'); g.player.hp = g.player.stats.maxHp; });
    await p.waitForTimeout(1500);
    ok('v0.5.2 developer mode: choose any floor 1-100 (town / tower door / top) and jump there; every material, recovery and buff item x99', dv.n === 100 && dv.first === '1' && dv.last === '100' && dv.where === 'town,entrance,towerTop,lair0' && dv.items && dv2.n === 73 && !dv2.town && dv2.unl && dv2.found, JSON.stringify({ dv, dv2 }));
    // shop: − / ＋ / 最大 quantity, bought in one go; selling picks materials (− / ＋ / 全) and gear, then confirms the lot
    const sp = await ev(() => {
      const g = window.__AG.game, s = g.save, res = {}; s.cr = 3000; s.inv.fang = 9; s.inv.jelly = 4; const L = window.__dbg.lvl; const x = L.genEquipment(3, 'head', 40); s.gear.push(x);
      const M = window.__AG.ui.menus; M.close(); M.openShop('buy'); const q = () => document.querySelector('[data-bq="potion_s"]').parentElement.querySelector('b').textContent;
      document.querySelector('[data-bq="potion_s"][data-d="1"]').click(); document.querySelector('[data-bq="potion_s"][data-d="1"]').click(); document.querySelector('[data-bq="potion_s"][data-d="1"]').click(); document.querySelector('[data-bq="potion_s"][data-d="-1"]').click();
      res.q = q(); const n0 = s.inv.potion_s || 0, c0 = s.cr; document.querySelector('[data-buy="potion_s"]').click(); res.buy = [s.inv.potion_s - n0, c0 - s.cr, q()];
      document.querySelector('[data-bq="tonic_atk"][data-d="max"]').click(); res.max = document.querySelector('[data-bq="tonic_atk"]').parentElement.querySelector('b').textContent;
      M.openShop('sell');
      document.querySelector('[data-sq="fang"][data-d="1"]').click(); document.querySelector('[data-sq="fang"][data-d="1"]').click(); document.querySelector('[data-sq="jelly"][data-d="all"]').click(); document.querySelector(`[data-sg="${x.uid}"]`).click();
      const c1 = s.cr; document.querySelector('[data-sellgo]').click(); res.cfm = !!document.querySelector('.cfm'); res.lines = document.querySelectorAll('.cfm .lines div').length; res.notYet = s.cr === c1 && s.inv.fang === 9;
      window.__AG.ui.toggleMenu(); res.escCfm = !document.querySelector('.cfm') && window.__AG.ui.menus.mode === 'shop' && s.inv.fang === 9;
      document.querySelector('[data-sellgo]').click(); document.querySelector('[data-sellok]').click();
      res.sold = { fang: s.inv.fang, jelly: s.inv.jelly || 0, gear: s.gear.includes(x), got: s.cr - c1 }; res.after = !document.querySelector('.cfm');
      window.__AG.ui.menus.close(); return res;
    });
    ok('v0.5.2 shop: buy with − / ＋ / 最大 (3 at once), sell in bulk (materials and gear) after a confirmation (Esc cancels it)', sp.q === '3' && sp.buy[0] === 3 && sp.buy[1] > 0 && sp.buy[2] === '1' && Number(sp.max) > 1 && sp.cfm && sp.lines === 3 && sp.notYet && sp.escCfm && sp.sold.fang === 7 && sp.sold.jelly === 0 && !sp.sold.gear && sp.sold.got > 0 && sp.after, JSON.stringify(sp));
    // --- v0.6 skill menu: only the equipped weapon's tree (the common tree is gone); unique skills (二刀流) stay hidden
    // until their condition is met (Lv30 + a 片手直剣 at proficiency Lv30), then always show apart from the weapon tab;
    // two swords picked in order -> right / left hand (one = a plain 片手直剣); sword / dual skills exclude each other
    const u6 = await ev(() => {
      const g = window.__AG.game, s = g.save, P = g.player, M = window.__AG.ui.menus, L = window.__dbg.lvl, V = window.__dbg.v6, SK = window.__AG.SKILL_BY_ID, r = {};
      const tabsDom = () => [...document.querySelectorAll('.skillpop .head .tab')].map((t) => t.dataset.ptab + (t.classList.contains('uq') ? '*' : '')).join();
      const skillTabs = () => { M.skillTree = null; M.openPopup('skills', true); const t = tabsDom(), cur = M.skillTree; M.close(); return t + '@' + cur; };
      M.close(); delete s.uniques.dual; s.equipped.weapon2 = null;
      const lv0 = s.level, w0 = s.equipped.weapon, sh0 = s.equipped.shield, set0 = s.skillSet.slice();
      const sw = L.genEquipment(3, 'weapon', 50, undefined, 'sword'), sw2 = L.genEquipment(3, 'weapon', 50, undefined, 'sword'), dg = L.genEquipment(3, 'weapon', 50, undefined, 'dagger');
      s.gear.push(sw, sw2, dg);
      M.equipWeapons(sw.uid, null); r.t0 = skillTabs();
      M.equipWeapons(dg.uid, null); r.tDag = skillTabs();
      r.common = Object.values(SK).some((k) => k.tree === 'common');
      // the hidden condition
      const mk = (lv, plv, wt = 'sword', solo = [15, 16, 20], one) => ({ level: lv, uniques: {}, solo: { sword: solo, shield: [] }, gear: [plv, one || plv].map((q) => ({ slot: 'weapon', wtype: wt, prof: { lv: q } })) }); // (v0.16.1: two swords, three guardians)
      r.cond = [mk(59, 70), mk(60, 69), mk(60, 90, 'dagger'), mk(60, 70, 'sword', [15, 16, 14]), mk(60, 100, 'sword', undefined, 69), mk(60, 70), mk(80, 90)].map((x) => V.uniquesMet(x).map((u) => u.id).join() || '-').join('|');
      M.equipWeapons(sw.uid, null); sw.prof = { lv: 70, xp: 0, atk: 0, wt: 0, dur: 0 }; sw2.prof = { ...sw.prof }; s.solo.sword = [15, 16, 17];
      s.level = 59; g.checkUniques(); r.lv29 = !!s.uniques.dual;
      M.close(); M.slotSel = 'weapon'; M.wsel = null; M.openPopup('equip', true); r.multi0 = !!M.wsel || !!document.querySelector('.dualsel'); M.close();
      s.level = Math.max(lv0, 60); g.checkUniques(); r.unl = !!s.uniques.dual; const bn = document.querySelector('#hBanner'); r.banner = bn.classList.contains('on') && /二刀流/.test(bn.textContent);
      r.t1 = skillTabs();
      M.skillTree = null; M.openPopup('skills', true); const tb = [...document.querySelectorAll('.skillpop .head .tab')]; const iu = tb.findIndex((t) => t.classList.contains('uq')); r.gap = Math.round(tb[iu].getBoundingClientRect().left - tb[iu - 1].getBoundingClientRect().right); M.close();
      M.equipWeapons(dg.uid, null); r.tDag2 = skillTabs(); M.equipWeapons(sw.uid, null);
      // equipment: picks in click order (1st = right hand, 2nd = left hand)
      M.close(); M.slotSel = 'weapon'; M.wsel = null; M.sel = null; M.openPopup('equip', true);
      const click = (uid) => document.querySelector(`[data-gear="${uid}"]`).click();
      r.init = (M.wsel || []).join() === sw.uid;
      click(dg.uid); click(sw2.uid); r.mixed = (M.wsel || []).join() === sw2.uid; // a non-sword starts the pick afresh
      click(sw2.uid); click(sw2.uid); click(sw.uid);
      r.hands = [sw2.uid, sw.uid].map((u) => { const h = document.querySelector(`[data-gear="${u}"] .hand`) || (document.querySelector(`[data-gear="${u}"]`).closest('.li') || document).querySelector('.hand'); return h ? h.textContent : '-'; }).join(); r.order = (M.wsel || []).join() === [sw2.uid, sw.uid].join(); r.note = !!document.querySelector('.dualsel');
      document.querySelector('[data-equipsel]').click();
      const S = P.stats; r.eq = { R: s.equipped.weapon === sw2.uid, L: s.equipped.weapon2 === sw.uid, wt: S.wtype, item: S.itemType, dual: S.dual, b2: !!P.model.b.weapon2, sh2: !!P.model.b.sheath2, ad: !!P.anim.dual, ms: P.anim.motionSet, shield: S.hasShield, slotL: !!document.querySelector('.eslot.left') };
      r.atkDual = S.atk; r.tDual = skillTabs();
      // the combo: right, left, both, both
      r.combo = [0, 1, 2, 3].map((i) => { P.state = 'move'; P.startAttack(i); return P.stepAnim + ':' + P.strikeHand; }).join(); P.anim.stop(); P.state = 'move';
      // skills: the dual tree only while dual, the sword tree only with one sword
      s.skills.dual_root = 1; s.skills.dual_cross = 1; s.skills.sword_cross = 1; P.cd = {};
      r.artDual = [P.skillReady(SK.dual_cross), P.skillReady(SK.sword_cross), V.artUsable(SK.dual_cross, 'sword', false)];
      // proficiency goes to the sword that struck (both for a two-bladed blow)
      const xp = () => [(sw2.prof || {}).xp || 0, (sw.prof || {}).xp || 0];
      const a0 = xp(); P.strikeHand = 'L'; P.gainProf({ dead: false }); const a1 = xp(); P.strikeHand = 'B'; P.gainProf({ dead: false }); const a2 = xp();
      r.prof = [a1[0] === a0[0], a1[1] > a0[1], a2[0] > a1[0], a2[1] > a1[1]];
      // one sword chosen -> a plain 片手直剣 (no left-hand sword)
      M.close(); M.slotSel = 'weapon'; M.wsel = null; M.openPopup('equip', true); click(sw.uid); r.oneHand = [...document.querySelectorAll('.li .hand')].map((e) => e.textContent).join(); document.querySelector('[data-equipsel]').click();
      r.one = { R: s.equipped.weapon === sw2.uid, L: s.equipped.weapon2, wt: P.stats.wtype, b2: !!P.model.b.weapon2, ad: !!P.anim.dual };
      r.atkOne = P.stats.atk; P.cd = {};
      r.artOne = [P.skillReady(SK.dual_cross), P.skillReady(SK.sword_cross)];
      // the main sword breaking hands the left one to the right hand
      M.equipWeapons(sw2.uid, sw.uid); P.breakItem(sw2); r.brk = { R: s.equipped.weapon === sw.uid, L: s.equipped.weapon2, wt: P.stats.wtype };
      // an old (v7) save: the common tree's points come back, the weapon trees stay
      const old = L.newSave('t', { weapon: 'sword' }); old.v = 7; old.skills.atk_up = 2; old.skills.might_cap = 1; old.skills.sword_cross = 1; old.skillPoints = 1; delete old.uniques; delete old.equipped.weapon2;
      const m = L.migrateSave(old) || old; r.mig = { v: m.v, sp: m.skillPoints, gone: !('atk_up' in m.skills) && !('might_cap' in m.skills), kept: m.skills.sword_cross === 1, flag: m.flags.commonRefund, uq: typeof m.uniques, w2: m.equipped.weapon2 === null };
      M.close(); s.level = lv0 > 30 ? lv0 : 30; s.equipped.weapon = w0; s.equipped.shield = sh0; s.skillSet = set0; P.recompute(); P.refreshLook();
      return r;
    });
    ok('v0.6 skill menu: only the equipped weapon type\'s tab (片手直剣 / 短剣), no common tree, 体術 not before it is learnt (v0.13); 二刀流 hidden until unlocked', u6.t0 === 'sword@sword' && u6.tDag === 'dagger@dagger' && !u6.common && !u6.lv29 && !u6.multi0, JSON.stringify(u6));
    ok('v0.6 unique 二刀流: unlocked at Lv60 with two 片手直剣 at proficiency Lv70 and three guardians from floor 15 up beaten alone (banner); its tab always shows, set apart (UNIQUE)', u6.cond === '-|-|-|-|-|dual|dual' && u6.unl && u6.banner && u6.t1 === 'sword,dual*@sword' && u6.tDag2 === 'dagger,dual*@dagger' && u6.gap >= 30 && u6.tDual === 'sword,dual*@dual', JSON.stringify({ cond: u6.cond, unl: u6.unl, banner: u6.banner, t1: u6.t1, tDag2: u6.tDag2, gap: u6.gap, tDual: u6.tDual }));
    ok('v0.6 二刀流 equipment: two swords in click order = right / left hand (a non-sword restarts the pick); one = a plain 片手直剣', u6.init && u6.mixed && u6.order && u6.hands === '右手,左手' && u6.note && u6.eq.R && u6.eq.L && u6.eq.wt === 'dual' && u6.eq.item === 'sword' && u6.eq.dual && u6.eq.b2 && u6.eq.sh2 && u6.eq.ad && u6.eq.ms === 'dual' && !u6.eq.shield && u6.eq.slotL && u6.oneHand === '選択' && u6.one.R && u6.one.L === null && u6.one.wt === 'sword' && !u6.one.b2 && !u6.one.ad && u6.atkDual > u6.atkOne, JSON.stringify({ eq: u6.eq, one: u6.one, hands: u6.hands, oneHand: u6.oneHand, atk: [u6.atkDual, u6.atkOne] }));
    ok('v0.6 二刀流 combat: combo right / left / both / both; dual skills only while dual, sword skills only with one sword; proficiency to the striking sword; a broken right sword hands over the left', u6.combo === 'dual1:R,dual2:L,dual3:B,dual4:B' && u6.artDual.join() === 'true,false,false' && u6.artOne.join() === 'false,true' && u6.prof.every(Boolean) && u6.brk.R && u6.brk.L === null && u6.brk.wt === 'sword', JSON.stringify({ combo: u6.combo, artDual: u6.artDual, artOne: u6.artOne, prof: u6.prof, brk: u6.brk }));
    ok('v0.6 old saves: the common tree\'s skill points are refunded (weapon trees kept); uniques / left-hand slot added', u6.mig.v === 15 && u6.mig.sp === 1 + 2 + 3 && u6.mig.gone && u6.mig.kept && u6.mig.flag === 5 && u6.mig.uq === 'object' && u6.mig.w2, JSON.stringify(u6.mig));
    // every 二刀流 sword skill and the combo / thrust / sheathe / draw clips run to the end without errors
    const errs6 = errs.length;
    await ev(() => { const g = window.__AG.game, s = g.save, P = g.player, M = window.__AG.ui.menus, L = window.__dbg.lvl; window.__dbg.steps = 4;
      const a = L.genEquipment(3, 'weapon', 50, undefined, 'sword'), b2 = L.genEquipment(3, 'weapon', 50, undefined, 'sword'); s.gear.push(a, b2); M.equipWeapons(a.uid, b2.uid); M.close(); window.__u6w = [a.uid, b2.uid];
      for (const id of ['dual_root', 'dual_cross', 'dual_spin', 'dual_rush', 'dual_guard', 'dual_ult']) s.skills[id] = 1; });
    const arts6 = {};
    for (const id of ['dual_cross', 'dual_spin', 'dual_rush', 'dual_guard', 'dual_ult']) {
      arts6[id] = await ev((id) => { const P = window.__AG.game.player; P.cd = {}; P.state = 'move'; P.anim.setArmed(true); P.sta = P.stats.maxSta; P.exhausted = false; const k = window.__AG.SKILL_BY_ID[id]; if (!P.skillReady(k)) return 'not ready'; P.startSkill(k); return P.state; }, id);
      for (let i = 0; i < 40; i++) { const st = await ev(() => window.__AG.game.player.state); if (st !== 'skill') break; await p.waitForTimeout(250); }
    }
    const clips6 = await ev(async () => { const P = window.__AG.game.player, A = P.anim, out = {};
      for (const nm of ['dual_thrust', 'sheathe_dual', 'draw_dual']) { const c = A.play(nm, { speed: 3 }); out[nm] = !!c; }
      return out; });
    await p.waitForTimeout(2500);
    const end6 = await ev(() => { const g = window.__AG.game, P = g.player, s = g.save; const r = { state: P.state, wt: P.stats.wtype }; window.__dbg.steps = 1; P.anim.stop(); P.state = 'move'; s.equipped.weapon2 = null; P.recompute(); P.refreshLook(); return r; });
    ok('v0.6 二刀流 sword skills (クロス / 旋回 / 連撃 / 防御反撃 / 奥義) and the dual clips run to the end without errors', Object.values(arts6).every((x) => x === 'skill') && clips6.dual_thrust && clips6.sheathe_dual && clips6.draw_dual && errs.length === errs6 && end6.wt === 'dual', JSON.stringify({ arts6, clips6, end6, errs: errs.slice(errs6) }));
    // ---- v0.6.1: STR +2 a point (points refunded), carry spots, 二刀流 fixes, unique 神聖剣
    const errs61 = errs.length;
    const u61 = await ev(() => { const g = window.__AG.game, s = g.save, P = g.player, M = window.__AG.ui.menus, L = window.__dbg.lvl, V = window.__dbg.v6, H = window.__dbg.v61, SK = window.__AG.SKILL_BY_ID; const r = {};
      const w0 = s.equipped.weapon, sh0 = s.equipped.shield, lv0 = s.level, sp0 = s.sheathPos;
      // STR: +2 strength a point; a v8 save gets its STR points back
      const o8 = L.newSave('t', { weapon: 'sword' }); o8.v = 8; o8.stats.str = 7; o8.statPoints = 2; const m8 = L.migrateSave(o8) || o8;
      r.str = { v: m8.v, str: m8.stats.str, pts: m8.statPoints, flag: m8.flags.strRefund, per: L.computeStats({ ...m8, stats: { ...m8.stats, str: 10 } }).strength - L.computeStats(m8).strength };
      M.openPopup('player', true); r.strDesc = /1ptで\+2/.test(document.querySelector('#modal').textContent); M.close();
      // carry spots: chosen per weapon type in the equipment screen
      const mk = (wt) => { const it = L.genEquipment(3, 'weapon', 50, undefined, wt); s.gear.push(it); return it; };
      const sw = mk('sword'), sw2 = mk('sword'), dg = mk('dagger'); s.sheathPos = {};
      const look = () => ({ k: P.anim.sh && P.anim.sh.kind, k2: P.anim.sh2 ? P.anim.sh2.kind : '-', draw: P.anim.carryClip('draw_'), sh: P.anim.carryClip('sheathe_') });
      const pick = (v) => { M.close(); M.slotSel = 'weapon'; M.wsel = null; M.openPopup('equip', true); const btns = [...document.querySelectorAll('[data-sheath]')]; const b = btns.find((x) => x.dataset.sheath === v); r.btns = (r.btns || []).concat(btns.map((x) => x.textContent).join('/')); if (b) b.click(); M.close(); };
      g.unlockUnique('dual');
      M.equipWeapons(sw.uid, null); r.swHip = look(); pick('back'); r.swBack = look();
      M.equipWeapons(dg.uid, null); r.dgBack = look(); pick('hip'); r.dgHip = look();
      M.equipWeapons(sw.uid, sw2.uid); r.dualHip = look(); pick('back'); r.dualBack = look();
      M.equipWeapons(sw.uid, null); r.swKept = look().k; r.saved = JSON.stringify(s.sheathPos);
      // 二刀流: both swords go away together; the thrust is one hand's
      M.equipWeapons(sw.uid, sw2.uid); const A = P.anim; r.dsync = (() => { const c = A.play('sheathe_dual'); const d = c.def; P.anim.stop(); return d.stow[0] === d.stow2[0]; })();
      P.state = 'move'; P.anim.setArmed(true); P.sta = P.stats.maxSta; P.exhausted = false; P.startThrust(); r.thrust = ((P.anim.act.cur && P.anim.act.cur.name) || '-') + ':' + P.strikeHand; P.anim.stop(); P.state = 'move';
      // 神聖剣 (v0.16.1): Lv60, 1000 parries with a shield, 200 of them of bosses, and three guardians beaten alone with one; a set (sword + shield) in the weapon slot
      const cm = (lv, n, uq = {}, bp = 200, solo = [15, 18, 30]) => V.uniquesMet({ level: lv, uniques: uq, gear: [], shieldParries: n, bossParries: bp, solo: { sword: [], shield: solo } }).map((u) => u.id).join() || '-';
      r.hcond = [cm(59, 2000), cm(60, 999), cm(60, 1000, {}, 199), cm(60, 1000, {}, 200, [3, 15, 18]), cm(60, 1000), cm(60, 1000, { dual: {} })].join('|');
      const shd = L.genEquipment(3, 'shield', 50); s.gear.push(shd); M.equipWeapons(sw.uid, null); s.equipped.shield = shd.uid; P.recompute(); P.refreshLook();
      s.level = 60; s.shieldParries = 998; s.bossParries = 200; s.solo = { sword: [], shield: [15, 16, 17] }; P.parrySuccess({}); r.p99 = s.shieldParries; r.early = !!(s.uniques && s.uniques.holy);
      // (v0.15.1) 二刀流 is there: the 1000th parry unlocks nothing, nor does the developer menu; with it given up, the next one does
      P.parrySuccess({}); r.held = [V.uniquesHeld(s).map((u) => u.id).join(), s.gear.some((x) => x.wtype === 'holy'), g.unlockUnique('holy'), V.uniquesHeld(s).length].join();
      V.forgetUnique(s, 'dual'); P.parrySuccess({}); r.unl = !!s.uniques.holy; const hw = s.gear.find((x) => x.wtype === 'holy'); r.item = hw ? { bound: hw.bound, nb: hw.noBreak, fl: hw.floor } : null;
      const bn = document.querySelector('#hBanner'); r.banner = /神聖剣/.test(bn.textContent);
      const atkSw = P.stats.atk;
      M.equipWeapons(hw.uid, null); const S = P.stats;
      r.eq = { wt: S.wtype, sh: S.hasShield, holy: S.holy, guard: +S.guard.toFixed(2), noOther: !S.shield, ms: P.anim.motionSet, aSh: P.anim.shield, mShield: !!P.model.b.shield, k: P.anim.sh && P.anim.sh.kind };
      r.tabs = M.skillTabs().join();
      M.close(); M.slotSel = 'shield'; M.openPopup('equip', true); r.slotSh = (document.querySelector('.eslot[data-slot="shield"] small') || {}).textContent; r.warnSh = /一対/.test(document.querySelector('#modal').textContent); M.close();
      r.art = [V.artUsable(SK.holy_ram, 'holy', true), V.artUsable(SK.sword_cross, 'holy', true), V.artUsable(SK.holy_ram, 'sword', true)];
      // never breaks; regains durability from the damage it deals
      const mx = window.__dbg.lvl.maxDurOf(hw); hw.dur = 1; g.godMode = false; P.wear(hw, 5); r.brk = { still: s.gear.includes(hw), dur: hw.dur, eq: s.equipped.weapon === hw.uid };
      const z = g.zones.find((z) => z.def.enemies.length); g.activateZone(z, true); let e = g.enemies.find((x) => !x.dead && !x.friendly); for (let i = 0; i < 30 && !e; i++) { g.spawnInZone(z); e = g.enemies.find((x) => !x.dead && !x.friendly); }
      e.hp = e.maxHp = 1e7; e.invulnT = 0; if (e.state === 'dormant') e.state = 'chase'; P.dealDamage(e, { mul: 3 }); r.drain = hw.dur > 0 && hw.dur <= mx; e.x += 5000;
      // its strength follows the highest floor reached
      const a0 = hw.atk; r.sync = [H.syncHoly(hw, (hw.floor || 1) + 10), hw.atk > a0, H.syncHoly(hw, 1)];
      // it cannot be sold
      M.equipWeapons(sw.uid, null); M.close(); M.openShop('sell'); const txt = document.querySelector('#modal').textContent; r.sell = !txt.includes(hw.name) && txt.includes(sw2.name); M.close();
      s.level = lv0; s.equipped.weapon = w0; s.equipped.shield = sh0; s.sheathPos = sp0; P.recompute(); P.refreshLook();
      return r;
    });
    ok('v0.6.1 STR: one point = +2 strength (was +10); a v8 save gets its STR points back to place again', u61.str.v === 15 && u61.str.str === 0 && u61.str.pts === 9 && u61.str.flag === 7 && u61.str.per === 20 && u61.strDesc, JSON.stringify(u61.str));
    ok('v0.6.1 carry spots: 片手直剣 hip / back (slung), 短剣 back of the waist / hip, 二刀流 both hips / crossed on the back; each with its own draw / sheathe, kept per type', u61.swHip.k === 'hipL' && u61.swBack.k === 'backD' && u61.swBack.draw === 'draw_sword_back' && u61.dgBack.k === 'back' && u61.dgHip.k === 'hipL' && u61.dgHip.sh === 'sheathe_dagger_hip' && u61.dualHip.k === 'hipL' && u61.dualHip.k2 === 'hipL' && u61.dualBack.k === 'backD' && u61.dualBack.k2 === 'backD' && u61.dualBack.sh === 'sheathe_dual_back' && u61.swKept === 'backD' && u61.saved === '{"sword":"back","dagger":"hip","dual":"back"}' && u61.btns.length === 3, JSON.stringify({ swHip: u61.swHip, swBack: u61.swBack, dgBack: u61.dgBack, dgHip: u61.dgHip, dualHip: u61.dualHip, dualBack: u61.dualBack, kept: u61.swKept, saved: u61.saved, btns: u61.btns }));
    ok('v0.6.1 二刀流: both swords are put away at once; the held thrust is the right hand\'s alone', u61.dsync && u61.thrust === 'dual_thrust:R', JSON.stringify({ sync: u61.dsync, thrust: u61.thrust }));
    ok('v0.6.1 unique 神聖剣: Lv60 + 1000 parries with a shield (200 of bosses) + three guardians alone, but not beside 二刀流 (one unique skill a player, v0.15.1); the sword-and-shield set is handed over (bound, unbreakable)', u61.hcond === '-|-|-|-|holy|-' && u61.held === 'dual,false,false,1' && u61.p99 === 999 && !u61.early && u61.unl && u61.banner && u61.item && u61.item.bound && u61.item.nb && u61.item.fl >= 1, JSON.stringify({ hcond: u61.hcond, held: u61.held, p99: u61.p99, early: u61.early, unl: u61.unl, banner: u61.banner, item: u61.item }));
    ok('v0.6.1 神聖剣 equipped: its own shield (guard up, no other shield), sword-and-shield motions; its tree first; its skills only with it and no others', u61.eq.wt === 'holy' && u61.eq.sh && u61.eq.holy && u61.eq.guard >= 0.8 && u61.eq.noOther && u61.eq.ms === 'sword' && u61.eq.aSh && u61.eq.mShield && u61.tabs === 'holy' && u61.slotSh === '盾（一対）' && u61.warnSh && u61.art.join() === 'true,false,false', JSON.stringify({ eq: u61.eq, tabs: u61.tabs, slotSh: u61.slotSh, art: u61.art }));
    ok('v0.6.1 神聖剣 never breaks, mends itself from the damage it deals, follows the highest floor, cannot be sold', u61.brk.still && u61.brk.dur === 0 && u61.brk.eq && u61.drain && u61.sync.join() === 'true,true,false' && u61.sell, JSON.stringify({ brk: u61.brk, drain: u61.drain, sync: u61.sync, sell: u61.sell }));
    // every 神聖剣 sword skill (shield thrust included) and the carry-spot clips run to the end without errors
    await ev(() => { const g = window.__AG.game, s = g.save, M = window.__AG.ui.menus; window.__dbg.steps = 4; const hw = s.gear.find((x) => x.wtype === 'holy'); M.equipWeapons(hw.uid, null); M.close();
      for (const id of ['holy_root', 'holy_ram', 'holy_edge', 'holy_judge', 'holy_wall', 'holy_ult']) s.skills[id] = 1; });
    const arts61 = {};
    for (const id of ['holy_ram', 'holy_edge', 'holy_judge', 'holy_wall', 'holy_ult']) {
      arts61[id] = await ev((id) => { const P = window.__AG.game.player; P.cd = {}; P.state = 'move'; P.anim.setArmed(true); P.sta = P.stats.maxSta; P.exhausted = false; const k = window.__AG.SKILL_BY_ID[id]; if (!P.skillReady(k)) return 'not ready'; P.startSkill(k); return P.state; }, id);
      for (let i = 0; i < 40; i++) { const st = await ev(() => window.__AG.game.player.state); if (st !== 'skill') break; await p.waitForTimeout(250); }
    }
    const carry61 = {};
    for (const [wt, pos] of [['sword', 'back'], ['dagger', 'hip'], ['dual', 'back']]) {
      await ev(([wt, pos]) => { const g = window.__AG.game, s = g.save, P = g.player, M = window.__AG.ui.menus; const sws = s.gear.filter((x) => x.wtype === 'sword'), d = s.gear.find((x) => x.wtype === 'dagger');
        if (wt === 'dual') { window.__dbg.v6.forgetUnique(s, 'holy'); g.unlockUnique('dual'); } // (one at a time, v0.15.1)
        if (wt === 'dual') M.equipWeapons(sws[0].uid, sws[1].uid); else M.equipWeapons((wt === 'dagger' ? d : sws[0]).uid, null); M.close(); s.sheathPos = { [wt]: pos }; P.refreshLook(); P.anim.stop(); P.state = 'move'; P.anim.setArmed(true); P.anim.sheathe({ speed: 2 }); }, [wt, pos]);
      await p.waitForTimeout(2500);
      const a = await ev(() => { const P = window.__AG.game.player, b = P.anim.b; return { armed: P.anim.armed, inS: P.anim.b.weapon.parent === b.sheath, inS2: b.weapon2 ? b.weapon2.parent === b.sheath2 : null }; });
      await ev(() => { const P = window.__AG.game.player; P.anim.draw({ speed: 2 }); }); await p.waitForTimeout(2000);
      const d = await ev(() => { const P = window.__AG.game.player, b = P.anim.b; return { armed: P.anim.armed, inH: b.weapon.parent === b.handR, inH2: b.weapon2 ? b.weapon2.parent === b.handL : null }; });
      carry61[wt + '_' + pos] = { a, d };
    }
    await ev(() => { const g = window.__AG.game, s = g.save, P = g.player; window.__dbg.steps = 1; P.anim.stop(); P.state = 'move'; s.sheathPos = {}; s.equipped.weapon2 = null; P.recompute(); P.refreshLook(); });
    const cOk = Object.values(carry61).every((c) => !c.a.armed && c.a.inS && c.a.inS2 !== false && c.d.armed && c.d.inH && c.d.inH2 !== false);
    ok('v0.6.1 神聖剣 sword skills (聖盾突 / 二閃 / 光剣 / 聖壁 / 奥義) and the new carry spots\' sheathe / draw run to the end without errors', Object.values(arts61).every((x) => x === 'skill') && cOk && errs.length === errs61, JSON.stringify({ arts61, carry61, errs: errs.slice(errs61) }));
    // ---- v0.15.1: one unique skill a player, the one unlocked first; a save that holds two keeps that one, the other goes with its skills and its points come back
    const uq = await ev(async () => { const g = window.__AG.game, s = g.save, P = g.player, M = window.__AG.ui.menus, V = window.__dbg.v6, L = window.__dbg.lvl, SK = window.__AG.SKILL_BY_ID, r = {}, wait = (n) => new Promise((q) => setTimeout(q, n)), keep = JSON.stringify([s.level, s.shieldParries, s.uniques, s.bossParries, s.solo]), g0 = s.gear.slice(), ids = (q = s) => V.uniquesHeld(q).map((u) => u.id).join();
      const two = (hand, first, bare) => { const o = L.newSave('t', { weapon: 'sword' }), a = L.genEquipment(3, 'weapon', 50, undefined, 'sword'), b = L.genEquipment(3, 'weapon', 50, undefined, 'sword'), h = window.__dbg.v61.genHoly(3); if (bare) o.gear = o.gear.filter((x) => x.slot !== 'weapon'); o.gear.push(...(bare ? [h] : [a, b, h])); o.uniques = { dual: { at: first === 'dual' ? 1 : 9 }, holy: { at: 5 } }; o.equipped.weapon = hand === 'holy' ? h.uid : a.uid; o.equipped.weapon2 = hand === 'holy' ? null : b.uid;
        o.level = 60; o.shieldParries = 2000; o.bossParries = 300; o.solo = { sword: [15, 16, 17], shield: [15, 16, 17] }; o.skills = { sword_cross: 1, dual_cross: 1, dual_mast: 2, holy_ram: 1, holy_oath: 1 }; o.skillSet = ['dual_cross', 'holy_ram', 'sword_cross', null]; o.skillPoints = 5; const cost = (t) => Object.keys(o.skills).filter((k) => SK[k].tree === t).reduce((q, k) => q + SK[k].cost * o.skills[k], 0), c = cost(first === 'dual' ? 'holy' : 'dual');
        const m = L.migrateSave(o) || o, w = m.gear.find((x) => x.uid === m.equipped.weapon) || {}, f = m.flags.uniqueOne || {}; return { ids: ids(m), set: m.skillSet.join(), pts: m.skillPoints - 5 - c, n: f.n === c && c > 0, sk: Object.keys(m.skills).sort().join(), holy: m.gear.filter((x) => x.wtype === 'holy').length, hand: w.wtype, w2: !!m.equipped.weapon2, wt: L.computeStats(m).wtype, arms: m.gear.filter((x) => x.slot === 'weapon').length, more: V.uniquesMet(m).length, twice: (L.migrateSave(m), ids(m) + m.skillPoints) === ids(m) + (5 + c) }; };
      r.dual = two('holy', 'dual'); r.holy = two('dual', 'holy'); r.bare = two('holy', 'dual', true);
      // the condition of both met at once: one is unlocked, and nothing after it, however often it is looked at
      M.close(); s.uniques = {}; const sw = L.genEquipment(3, 'weapon', 50, undefined, 'sword'); sw.prof = { lv: 80, xp: 0, atk: 0, wt: 0, dur: 0 }; s.gear.push(sw, { ...sw, uid: sw.uid + 'b', prof: { ...sw.prof } }); s.level = 60; s.shieldParries = 2000; s.bossParries = 300; s.solo = { sword: [15, 16, 17], shield: [15, 16, 17] }; r.both = V.uniquesMet(s).length; g.checkUniques(); g.checkUniques(); P.parrySuccess({}); g.onLevelUp(60, 60); await wait(1900); r.one = ids() + ':' + s.gear.some((x) => x.wtype === 'holy');
      // the developer menu: with one of them there the other cannot be pressed
      const dv = g.settings.dev; g.settings.dev = true; const B = () => { const d = document.createElement('div'); d.innerHTML = M.tab_dev(); return [...d.querySelectorAll('[data-dact^=uq]')].map((e) => e.dataset.dact + (e.disabled ? '!' : '')).join(); }; r.dev = B(); s.uniques = {}; r.dev0 = B(); g.settings.dev = dv;
      [s.level, s.shieldParries, s.uniques, s.bossParries, s.solo] = JSON.parse(keep); s.gear = g0; P.recompute(); P.refreshLook(); return r; });
    ok('v0.15.1 one unique skill a player: with both conditions met only one unlocks and no other after it; the developer menu offers no second one', uq.both === 2 && uq.one === 'dual:false' && uq.dev === 'uqoff_dual,uq_holy!' && uq.dev0 === 'uq_dual,uq_holy', JSON.stringify({ both: uq.both, one: uq.one, dev: uq.dev, dev0: uq.dev0 }));
    ok('v0.15.1 an old save with two keeps the one unlocked first (either way round); the other goes with its skills and its gear, its points come back, and it cannot be had again', uq.dual.ids === 'dual' && uq.dual.set === 'dual_cross,,sword_cross,' && uq.dual.sk === 'dual_cross,dual_mast,sword_cross' && !uq.dual.holy && uq.dual.hand === 'sword' && uq.dual.wt === 'sword' && uq.holy.ids === 'holy' && uq.holy.set === ',holy_ram,sword_cross,' && uq.holy.sk === 'holy_oath,holy_ram,sword_cross' && uq.holy.holy === 1 && !uq.holy.w2 && uq.holy.wt === 'sword' && uq.bare.arms === 1 && uq.bare.hand === 'sword' && [uq.dual, uq.holy, uq.bare].every((q) => q.pts === 0 && q.n && q.more === 0 && q.twice), JSON.stringify({ dual: uq.dual, holy: uq.holy, bare: uq.bare }));
    // v0.9: characters stand on the paving / boards / sand that is drawn, not in it (the drawn floor lies a little above the walking height)
    const feet = [];
    for (const k of ['plaza', 'avenue', 'market', 'room', 'step', 'upstairs', 'sand', 'village', 'grass']) {
      const set = await ev((k) => { const g = window.__AG.game, P = g.player, A = g.area, r = A.rooms.find((q) => q.levels), at = (lx, lz) => [r.x + lx * r.c + lz * r.s, r.z - lx * r.s + lz * r.c], [tx, tz] = A.townCenter, v = A.villages[0].c;
        const [x, z, y] = { plaza: [tx - 3.5, tz - 13, 0], avenue: [1, tz + 55, 0], market: [9, 46, 0], room: [...at(r.hw * 0.7, -r.hd * 0.6), 0], step: [...at(r.dx, r.d / 2 + 0.7), 0], upstairs: [...at(r.hw * 0.3, -r.hd * 0.6), r.levels.up], sand: [A.colo.x + 1, A.colo.z + 2, 0], village: [v[0] + 4, v[1] + 3, 0], grass: [v[0] + 30, v[1] + 3, 0] }[k];
        P.x = x; P.z = z; P.y = A.heightAt(x, z, y); P.vx = P.vz = 0; P.lift = 0; P.vy = 0; P.anim.stop(); P.state = 'move'; return P.y; }, k);
      await fast(700); // (the step up or down is eased in game time)
      feet.push(await ev(([k, set]) => { const g = window.__AG.game, P = g.player, V = P.root.position.constructor, a = new V(), b = new V(), c = new V(), x = P.x, z = P.z, y = P.y; let top = -1e9;
        g.area.group.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry.attributes.position) return; const G = o.geometry, pos = G.attributes.position; if (!G.boundingBox) G.computeBoundingBox(); const bb = G.boundingBox.clone().applyMatrix4(o.matrixWorld); if (x < bb.min.x || x > bb.max.x || z < bb.min.z || z > bb.max.z || bb.min.y > y + 0.3 || bb.max.y < y - 0.3) return;
          const I = G.index, n = I ? I.count : pos.count, at = (i, v) => v.fromBufferAttribute(pos, I ? I.getX(i) : i).applyMatrix4(o.matrixWorld);
          for (let i = 0; i < n; i += 3) { at(i, a); at(i + 1, b); at(i + 2, c); const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(d) < 1e-9) continue; const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d; if (u < 0 || v < 0 || u + v > 1) continue; const h = u * a.y + v * b.y + (1 - u - v) * c.y; if (h < y + 0.25 && h > top) top = h; } });
        return { k, walk: +(y - set).toFixed(3), sink: +(top - P.root.position.y).toFixed(3) }; }, [k, set]));
    }
    ok('v0.9 characters stand on the drawn floor (paving, boards, doorsteps, sand, villages, grass) within 2.5 cm; the walking height is unchanged', feet.length === 9 && feet.every((f) => Math.abs(f.sink) < 0.025 && Math.abs(f.walk) < 0.05), JSON.stringify(feet));
    // title: 設定 hides the title's buttons and takes the screen (above it, clickable); Esc / 閉じる brings the title back
    await ev(() => { window.__AG.game.saveGame(); window.dispatchEvent(new CustomEvent('ag-title')); }); await p.waitForTimeout(1500);
    await p.click('.title [data-a="set"]'); await p.waitForTimeout(400);
    const ti = await ev(() => { const el = document.elementFromPoint(640, 330); return { onTop: !!(el && el.closest('#modal')), title: getComputedStyle(document.querySelector('.title')).visibility, tabs: [...document.querySelectorAll('#modal .tab')].map((t) => t.textContent).join() }; });
    await p.click('#modal .tab[data-tab="keys"]'); await p.waitForTimeout(200); const tk = await ev(() => document.querySelectorAll('#modal [data-kb]').length);
    await p.screenshot({ path: out + '/m_v051_title_set.png' });
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const ti2 = await ev(() => ({ open: document.querySelector('#modal').classList.contains('on'), title: getComputedStyle(document.querySelector('.title')).visibility, btn: !!document.elementFromPoint(...(() => { const r = document.querySelector('.title [data-a="set"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()).closest('[data-a="set"]') }));
    ok('v0.5.1 title settings: its own screen above the title (buttons hidden), tabs 設定 / キー配置, Esc returns to the title', ti.onTop && ti.title === 'hidden' && ti.tabs === '設定,キー配置' && tk >= 16 && !ti2.open && ti2.title === 'visible' && ti2.btn, JSON.stringify({ ti, tk, ti2 }));
  }
  }
  console.log(errs.join('\n') || 'no errors');
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  await b.close();
})();
