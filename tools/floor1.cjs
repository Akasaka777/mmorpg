// Floor 1 as redone in v0.11 (牙鳴りの草原): node tools/floor1.cjs <outdir>
// its data, the five monsters, the gentle hills, the tall grass with the wolves lying in it, the two area
// bosses (each on ground of its own, with drops and a clock of its own), the guardian, the three named sets, quests and older saves.
const { chromium } = require('playwright');
const out = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(90000);
  const errs = []; p.on('pageerror', (e) => errs.push('pageerror ' + e.message + ' @ ' + (e.stack || '').split('\n')[1])); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const ev = (fn, a) => p.evaluate(fn, a); let fails = 0;
  const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
  const talk = async () => { for (let i = 0; i < 80; i++) { const d = await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && !g.cutscene && !ui.narr.open && !ui.dlg.open; }); if (d && i > 2) break; await p.waitForTimeout(200); } };
  await require('./testlock.cjs')(p);
  // almost all of the time goes into drawing (there is no graphics card here): the checks are about the rules, so draw only when asked to
  const draw = (on) => ev((on) => { const R = window.__R; if (!R.__r) { R.__r = R.render; } R.render = on ? R.__r : () => {}; }, on);
  await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready, null, { timeout: 90000 }); await draw(false);
  await ev(() => localStorage.clear()); await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('#cGo'); await p.waitForTimeout(1200);
  await ev(() => { window.__dbg.steps = 10; }); await talk();
  await ev(() => { const g = window.__AG.game, ui = window.__AG.ui, t = ui.toast; window.__dbg.steps = 1; window.__toasts = []; ui.toast = function (s, ...a) { window.__toasts.push(s); return t.call(this, s, ...a); }; g.settings.dev = true; g.dev = Object.assign(g.dev || {}, { god: true });
    window.wait = (ms) => new Promise((q) => setTimeout(q, ms)); window.put = (x, z) => { const P = g.player; P.x = x; P.z = z; P.y = g.area.heightAt(x, z); P.vx = P.vz = 0; };
    window.until = async (f, ms) => { const t0 = performance.now(); while (performance.now() - t0 < ms) { const v = f(); if (v) return v; await window.wait(60); } return null; }; });

  // --- data
  const fd = await ev(() => { const f = window.__dbg.lvl.getFloor(1), z = f.zones, A = z[4].areaBoss, B = z[5].areaBoss; return { title: f.title, field: f.fieldName, theme: f.theme, mobs: [...new Set(z.flatMap((q) => q.enemies))].map((k) => window.__dbg.f50.ENEMIES[k].name).sort(), a: [A.name, A.lv, A.ai, A.drops], b: [B.name, B.lv, B.ai, B.drops], boss: [f.boss.name, f.boss.lv, f.boss.ai, f.boss.drops], hud: document.getElementById('hFloor').textContent, elite: z.some((q) => q.elite), dun: [...f.dungeon.enemies, f.dungeon.guard].join() }; });
  ok('floor 1 data: 牙鳴りの草原 (草原), five monsters, two area bosses, the guardian', fd.title === '牙鳴りの草原' && fd.field === '牙鳴りの草原' && fd.theme === 'meadow' && fd.hud.includes('牙鳴りの草原') && fd.mobs.join() === ['グラス・ラビット', 'ホーン・ラット', 'スラリム', 'リーフ・ワスプ', 'バイト・ウルフ'].sort().join() && fd.a[0] === 'ザ・グリーン・ボア' && fd.b[0] === 'ウルフ・オブ・メドウ' && fd.boss[0] === 'ガルヴォルグ・ザ・ファング' && !fd.elite && fd.dun === 'dart_mole,ritter_pup,den_wolf,barrow_rat,fang_guard', JSON.stringify(fd));

  // --- the wild: name, hills (gentle: nothing steep, a wide view), few trees, the light breeze
  const wild = await ev(() => { const g = window.__AG.game, A = g.area, hs = []; let sl = 0, mx = 0, n = 0, name = null; for (let x = -900; x <= 900; x += 30) for (let z = -1650; z <= -230; z += 30) { if (Math.hypot(x, z + 785) > 1050 || A.isTown(x, z)) continue; const h = A.heightAt(x, z), s = Math.hypot(A.heightAt(x + 1.5, z) - h, A.heightAt(x, z + 1.5) - h) / 1.5; hs.push(h); if (s < 2) { sl += s; mx = Math.max(mx, s); n++; } if (!name && A.areaName(x, z) === '牙鳴りの草原') name = '牙鳴りの草原'; } hs.sort((a, b) => a - b); return { name, lo: +hs[hs.length * 0.05 | 0].toFixed(1), hi: +hs[hs.length * 0.95 | 0].toFixed(1), slope: +(sl / n).toFixed(3), steep: +mx.toFixed(2), air: g.floorDef.particles }; });
  ok('the wild is 牙鳴りの草原: gentle hills, a light breeze', wild.name === '牙鳴りの草原' && wild.hi - wild.lo > 9 && wild.hi - wild.lo < 30 && wild.slope > 0.04 && wild.slope < 0.2 && wild.air === 'breeze', JSON.stringify(wild));

  // --- the monsters attack
  const mons = await ev(async () => { const g = window.__AG.game, P = g.player, E = window.__dbg.f50.ENEMIES, z = g.zones.find((q) => q.tier === 0), res = {}; window.put(z.c[0], z.c[1]); for (const e of g.enemies) { e.dead = true; e.remove = true; }
    const ids = ['grass_rabbit', 'horn_rat', 'slalim', 'leaf_wasp', 'bite_wolf'], es = ids.map((id, i) => { const e = g.spawnEnemy(E[id], 3, P.x + Math.sin(i * 1.26) * 5, P.z + Math.cos(i * 1.26) * 5, { id }); e.maxHp = e.hp = 9999; e.aggro(); return e; }), atk = {};
    window.__dbg.steps = 4; for (let i = 0; i < 60; i++) { await window.wait(120); for (const e of es) if (e.cur) atk[e.kindId + ':' + e.cur.anim] = 1; if (i === 30) { P.x += 8; P.y = g.area.heightAt(P.x, P.z); } } window.__dbg.steps = 1;
    res.names = es.map((e) => e.name).join(); res.atk = Object.keys(atk); for (const e of es) { e.dead = true; e.remove = true; } P.hp = P.stats.maxHp; return res; });
  ok('the five monsters chase and attack (what each of them does: tools/beasts.cjs)', mons.names === 'グラス・ラビット,ホーン・ラット,スラリム,リーフ・ワスプ,バイト・ウルフ' && new Set(mons.atk.map((a) => a.split(':')[0])).size === 5, JSON.stringify(mons));

  // --- tall grass: patches in the wolves' zones, drawn and on the map; the wolves lie in it unseen and leap out when someone comes near
  const tg = await ev(async () => {
    const g = window.__AG.game, A = g.area, T = A.tall, P = g.player, res = {}; const z = g.zones.find((q) => q.tier === 2);
    res.patches = T.patches.length; res.perZone = g.zones.filter((q) => q.tier === 2).map((q) => T.patches.filter((p) => p.zone === q.i && p.n > 30).length); res.city = T.patches.filter((p) => A.isTown(p.c[0], p.c[1])).length;
    { let bad = 0, n = 0; for (const p of T.patches) for (let i = 0; i < 10; i++) { const a = i * 2.4, r = p.r * 0.09 * i; n++; if (A.col.covers(p.c[0] + Math.cos(a) * r, p.c[1] + Math.sin(a) * r, 0)) bad++; } res.blocked = +(bad / n).toFixed(3); }
    window.put(z.c[0] + z.r + 32, z.c[1]); for (const q of g.zones) if (q !== z) q.quiet = true;
    await window.until(() => z.alive.length >= z.target, 9000); for (let i = 0; i < 40 && !z.alive.some((e) => e.kindId === 'bite_wolf'); i++) g.spawnInZone(z);
    const ws = z.alive.filter((e) => e.kindId === 'bite_wolf' && !e.dead); res.wolves = ws.length; res.lurk = ws.filter((e) => e.state === 'lurk').length; res.inGrass = ws.filter((e) => T.at(e.x, e.z) > 0.5).length;
    const w = ws.find((e) => e.state === 'lurk'); if (!w) return res; await window.wait(500);
    // unseen: no name tag, never the nearest foe, not a companion's target; it stays put
    window.put(w.x + 11, w.z); for (const e of g.enemies) if (e !== w && e.distTo(w) < 40) { e.dead = true; e.remove = true; } const p0 = [w.x, w.z]; await window.wait(900);
    res.still = w.state === 'lurk' && Math.hypot(w.x - p0[0], w.z - p0[1]) < 0.3; res.tag = [...document.querySelectorAll('#overlay *, .nameplates *')].some((d) => d.offsetParent && d.textContent.includes('バイト・ウルフ')); res.near = g.nearestEnemy(P, 30) === w; res.drawn = w.root.visible; res.crouch = +(w.anim.cr || 0).toFixed(2);
    res.draw = T.patches.filter((p) => p.near && p.near.visible).length;
    window.__toasts.length = 0; window.put(w.x + 6.5, w.z); const cur = await window.until(() => w.cur && w.cur.anim, 4000); res.leap = cur; res.awake = w.state !== 'lurk'; res.toast = window.__toasts.some((t) => t.includes('草むら')); res.flag = !!g.save.flags.ambushed;
    // out of reach: it goes home and lies down again
    window.put(w.home[0] + 90, w.home[1]); w.zone.alive = w.zone.alive.filter((e) => e === w); window.__dbg.steps = 6; res.again = !!(await window.until(() => w.dead || w.remove || w.state === 'lurk', 15000)) && !w.dead; window.__dbg.steps = 1;
    // a blow wakes it as well
    w.state = 'lurk'; w.takeDamage(1, { dir: [0, 1], src: P }); res.hit = w.state !== 'lurk'; w.dead = true; w.remove = true;
    g.fog.revealAll(); window.__AG.ui.menus.openPopup('map', true); await window.wait(300); res.legend = document.querySelector('#modal .legend').textContent.includes('背の高い草むら'); return res;
  });
  await draw(true); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/f1_map.png' }); await draw(false); await ev(() => window.__AG.ui.menus.close());
  ok('tall grass: several big patches in every wolf zone, none in the country, not over rocks; shown on the map', tg.patches > 120 && Math.min(...tg.perZone) >= 2 && tg.city === 0 && tg.blocked < 0.06 && tg.draw >= 1 && tg.legend, JSON.stringify({ n: tg.patches, z: tg.perZone, city: tg.city, blocked: tg.blocked, draw: tg.draw }));
  ok('wolves lie hidden in the grass: crouched, no tag, no target; near them (or hit) they leap out; chased off, they lie down again', tg.wolves >= 1 && tg.lurk === tg.wolves && tg.inGrass === tg.wolves && tg.still && !tg.tag && !tg.near && tg.drawn && tg.crouch > 0.7 && tg.leap === 'q_hop' && tg.awake && tg.toast && tg.flag && tg.again && tg.hit, JSON.stringify(tg));

  // --- two area bosses
  const NAMES = {
    galvorg: 'プラテンシス,グラミナ,ウィンドステッチ,メドウスプリッター,ヴィーゼンシュラーク,グリーンホーン,青嵐薙,コロラフローラ,プレインズコート,メドウキルト,シードグリップ,プレリアール,サンフラワード',
    satyros: 'マルシュアス,シレノス,シュリンクス,アウロス,テュルソス,ナルテックス,水神切兼光,サテュロスヘルム,サテュロスキュイラス,サテュロスクウィス,サテュロスフィスト,サテュロスサンダル,サテュロスガード',
    ratatosk: 'ヴェズルフェルニル,ドゥネイル,ドヴァリン,ドゥラスロール,レーラズ,エイクスュルニル,若狭正宗,ラタトスクサークレット,ラタトスクローブ,ラタトスクホーゼン,ラタトスクグリップ,ラタトスクソルレット,ラタトスクランパート',
  };
  const TYPE = { プラテンシス: 'sword', ウィンドステッチ: 'rapier', グラミナ: 'dagger', メドウスプリッター: 'great', 青嵐薙: 'katana', ヴィーゼンシュラーク: 'mace', グリーンホーン: 'spear', プレインズコート: 'body', メドウキルト: 'lower', シードグリップ: 'hands', プレリアール: 'feet', コロラフローラ: 'head', サンフラワード: 'shield', マルシュアス: 'sword', シュリンクス: 'rapier', シレノス: 'dagger', アウロス: 'great', 水神切兼光: 'katana', テュルソス: 'mace', ナルテックス: 'spear', サテュロスキュイラス: 'body', サテュロスクウィス: 'lower', サテュロスフィスト: 'hands', サテュロスサンダル: 'feet', サテュロスヘルム: 'head', サテュロスガード: 'shield', ヴェズルフェルニル: 'sword', ドヴァリン: 'rapier', ドゥネイル: 'dagger', ドゥラスロール: 'great', 若狭正宗: 'katana', レーラズ: 'mace', エイクスュルニル: 'spear', ラタトスクローブ: 'body', ラタトスクホーゼン: 'lower', ラタトスクグリップ: 'hands', ラタトスクソルレット: 'feet', ラタトスクサークレット: 'head', ラタトスクランパート: 'shield' };
  const nt = await ev(() => { const F = window.__dbg.f50, res = {}; for (const set of ['galvorg', 'satyros', 'ratatosk']) { const seen = {}, slot = {}; let iv = 100, tier = new Set(), eff = 9; for (let i = 0; i < 500; i++) { const it = F.genNamed(set, null, undefined, 1); seen[it.name] = (seen[it.name] || 0) + 1; slot[it.name] = it.wtype || it.slot; iv = Math.min(iv, it.iv); tier.add(it.tier + '/' + it.floor); if (it.atk) eff = Math.min(eff, it.affixes.length); } res[set] = { names: Object.keys(seen).sort().join(), slot, min: Math.min(...Object.values(seen)), iv, tier: [...tier].join(), eff }; }
    res.spear = F.genNamed('satyros', 'spear', undefined, 1); const u = F.genNamed('galvorg', 'sword', undefined, 1); res.mats = [0, 1, 2, 3].map((k) => { u.plus = k; return F.upgradeCost(u).mats[0].id; }); return res; });
  const sameNames = Object.keys(NAMES).every((k) => nt[k].names === NAMES[k].split(',').sort().join()), slots = Object.keys(NAMES).every((k) => Object.entries(nt[k].slot).every(([n, s]) => TYPE[n] === s));
  ok('named gear: 13 pieces of ガルヴォルグ, 13 of the boar (with its spear ナルテックス, v0.14), 13 of the wolf; the right slot each, all of them turn up; upgraded with floor 1 materials', sameNames && slots && Object.keys(NAMES).every((k) => nt[k].min >= 8 && nt[k].tier === '1/1' && nt[k].eff === 1) && nt.galvorg.iv >= 60 && nt.satyros.iv >= 40 && nt.ratatosk.iv >= 40 && nt.spear && nt.spear.name === 'ナルテックス' && nt.spear.wtype === 'spear' && [...nt.mats].sort().join() === 'fang,fur,jelly,stinger', JSON.stringify({ sameNames, slots, mats: nt.mats, iv: [nt.galvorg.iv, nt.satyros.iv, nt.ratatosk.iv] }));
  const wear = await ev(async () => { const g = window.__AG.game, P = g.player, res = {}; for (const set of ['galvorg', 'satyros', 'ratatosk']) { for (const k of window.__dbg.f50.namedKeys(set)) { const it = window.__dbg.named(set, k); if (!it) return { bad: set + k }; } await window.wait(120); res[set] = [P.model && P.model.skinned ? 1 : 1, g.save.gear.filter((q) => q.named === set).length]; } return res; });
  ok('every piece can be worn (the avatar is rebuilt without errors)', wear.galvorg && wear.galvorg[1] === 13 && wear.satyros[1] === 13 && wear.ratatosk[1] === 13 && !errs.length, JSON.stringify(wear) + errs.slice(0, 2).join('|'));

  await ev(() => { const Q = window.__AG.game.save.quests; for (const k of ['s1_2', 's1_4', 'k1_b']) Q[k] = { state: 'active', n: 0 }; });
  const names = { green_boar: ['ザ・グリーン・ボア', '苔むす大猪の窪', 'satyros', 's1_2', 's1_4'], meadow_wolf: ['ウルフ・オブ・メドウ', '花狼の草庭', 'ratatosk', 's1_4', null] };
  for (const id of ['green_boar', 'meadow_wolf']) {
    const r = await ev(async (id) => {
      const g = window.__AG.game, P = g.player, A = g.area, res = {}; window.__dbg.give(12); const L = A.lairs.find((l) => l.def === (id === 'green_boar' ? 4 : 5)), z = g.zones.find((q) => q.ground === L), ux = Math.sin(L.ga), uz = Math.cos(L.ga);
      res.lairs = A.lairs.length; res.apart = Math.round(Math.hypot(A.lairs[0].c[0] - A.lairs[1].c[0], A.lairs[0].c[1] - A.lairs[1].c[1])); res.name = A.areaName(L.c[0], L.c[1]); res.grass = A.tall.patches.filter((q) => q.zone === -2 && L.inside(q.c[0], q.c[1])).length;
      // in through its gate
      const walk = (r0, n) => { window.put(L.c[0] + ux * r0, L.c[1] + uz * r0); for (let i = 0; i < n; i++) P.moveBy(-ux * 0.3, -uz * 0.3); return +Math.hypot(P.x - L.c[0], P.z - L.c[1]).toFixed(1); }; res.in = walk(L.r + 20, 200);
      window.put(L.c[0] + ux * (L.r + 9), L.c[1] + uz * (L.r + 9)); g.activateZone(z, true); const AB = await window.until(() => g.areaBossOf(z), 4000); res.boss = AB && AB.boss.name; res.asleep = AB && AB.boss.state === 'dormant' && !AB.fight; if (!AB) return res;
      window.put(AB.home[0] + ux * 14, AB.home[1] + uz * 14); window.__dbg.steps = 4; res.fight = !!(await window.until(() => AB.fight && AB.boss.state !== 'dormant', 6000)); const moves = {}, B = AB.boss; res.is = g.areaBoss === AB; res.others = g.areaBosses.filter((q) => q !== AB && q.fight).length;
      const t0 = performance.now(); while (performance.now() - t0 < 14000) { await window.wait(90); if (B.cur && B.cur.anim) moves[B.cur.anim + (B.cur.special ? '/' + B.cur.special : '')] = 1; if (performance.now() - t0 > 6000 && B.phase < 2) B.hp = Math.min(B.hp, B.maxHp * 0.45); const d = Math.hypot(P.x - AB.home[0], P.z - AB.home[1]); if (d > 24) window.put(AB.home[0] + 6, AB.home[1]); } window.__dbg.steps = 1;
      res.moves = Object.keys(moves); res.phase = B.phase; const g0 = g.save.gear.length, gem0 = g.save.inv.gem || 0; for (const e of g.enemies) if (e.minion) { e.dead = true; e.remove = true; }
      const was = [B.state, !!B.gone, B.invulnT > 0]; res.seen = [...was, !!(await window.until(() => !B.gone && !(B.invulnT > 0), 8000))]; B.takeDamage(B.hp + 10, { dir: [0, 0] }); await window.wait(600); res.got = g.save.gear.slice(g0).map((q) => q.name + '|' + q.named + '|' + q.tier); res.gem = (g.save.inv.gem || 0) - gem0; res.gone = !g.areaBossOf(z); res.q = ['s1_2', 's1_4', 'k1_b'].map((k) => k + ':' + g.save.quests[k].state).join(' '); res.flags = Object.keys(g.save.flags.areaBoss || {}).join();
      for (let i = 0; i < 3; i++) g.updateSpawner(0.5); res.early = !!g.areaBossOf(z); res.left = Math.round(g.areaBossLeft(z.areaBoss)); g.save.flags.areaBoss[id] -= 1800; window.put(L.c[0] + 90, L.c[1]); for (let i = 0; i < 4; i++) g.updateSpawner(0.5); res.back = !!g.areaBossOf(z); return res;
    }, id);
    const [nm, lair, set, q1, q2] = names[id];
    ok(`area boss ${nm}: asleep on its own ground (${lair}), wakes for whoever comes in, fights with moves of its own, enrages; drops one piece of its set (the first win, v0.12) and a gem, is back after 30 minutes`, r.lairs === 2 && r.apart > 140 && r.name === '牙鳴りの草原　' + lair && r.in < 1.5 && r.boss === nm && r.asleep && r.fight && r.is && r.others === 0 && r.moves.length >= 4 && r.phase === 2 && r.got.length === 1 && r.got.every((s) => s.split('|')[1] === set && s.split('|')[2] === '1' && NAMES[set].split(',').includes(s.split('|')[0])) && r.gem >= 1 && r.gone && !r.early && r.left > 1700 && r.back && (id === 'green_boar' ? r.grass === 0 : r.grass >= 6), JSON.stringify(r));
    ok(`its defeat counts for its own quest only (${q1})`, r.q.includes(q1 + ':ready') && (!q2 || r.q.includes(q2 + ':active')) && r.q.includes('k1_b:ready'), r.q);
  }

  // --- the guardian
  const fg = await ev(async () => {
    const g = window.__AG.game, P = g.player, lab = g.area.lab, res = {}; g.save.quests.m1_3 = { state: 'active', n: 0 }; g.inTower = true; g.spawnBoss(); const B = g.boss, a = lab.arena; res.name = B.name; res.ai = B.ai; res.type = B.fb.type; window.put(a.x + 4, a.z); P.y = a.y; g.startBossFight();
    window.__dbg.steps = 4; await window.until(() => !g.cutscene, 9000); const moves = {}; const t0 = performance.now(); while (performance.now() - t0 < 14000) { await window.wait(90); if (B.cur && B.cur.anim) moves[B.cur.anim + (B.cur.special ? '/' + B.cur.special : '')] = 1; P.x = a.x + 4; P.z = a.z; P.y = a.y; if (performance.now() - t0 > 6000 && B.phase < 2) B.hp = Math.min(B.hp, B.maxHp * 0.45); } window.__dbg.steps = 1;
    res.moves = Object.keys(moves); res.phase = B.phase; const was = [B.state, !!B.gone, B.invulnT > 0]; res.seen = [...was, !!(await window.until(() => !B.gone && !(B.invulnT > 0), 8000))]; const g0 = g.save.gear.length; B.takeDamage(B.hp + 10, { dir: [0, 0] }); await window.wait(600); res.got = g.save.gear.slice(g0).map((x) => x.name + '|' + x.named); res.cleared = g.save.cleared.includes(1); res.quest = g.save.quests.m1_3 && g.save.quests.m1_3.state; res.stairs = !!g.stairs; return res;
  });
  ok('the guardian ガルヴォルグ・ザ・ファング: its own moves, enrages, drops one named piece, the way up opens', fg.name === 'ガルヴォルグ・ザ・ファング' && fg.type === 'galvorg' && fg.ai === 'fang' && fg.moves.length >= 4 && fg.phase === 2 && fg.got.length === 1 && fg.got.every((s) => s.endsWith('|galvorg')) && fg.cleared && fg.stairs, JSON.stringify(fg));

  // --- quests: their targets live here; a save from before v0.11 goes on
  const qs = await ev(() => { const Q = window.__AG.QUESTS, on = new Set(window.__dbg.lvl.getFloor(1).zones.flatMap((z) => z.enemies)), E = window.__dbg.f50.ENEMIES, res = {}; res.bad = Object.entries(Q).filter(([, q]) => q.floor === 1 && q.obj.type === 'kill' && !q.obj.targets.every((t) => on.has(t))).map(([k]) => k); res.txt = Object.entries(Q).filter(([, q]) => q.floor === 1).map(([k, q]) => k + ':' + q.title); const drops = new Set([...on].flatMap((k) => E[k].drops.map((d) => d[0]))); res.mats = window.__dbg.MAT_BY_TIER[1].filter((m) => !drops.has(m) || !window.__dbg.ITEMS[m]); res.old = JSON.stringify(Object.values(Q).filter((q) => q.floor === 1)).match(/ルプス|グレイウルフ|グリーンジェル|ツノウサギ|ドドン/g); const r = window.__dbg.royalBounties(1, window.__dbg.lvl.getFloor(1)); res.k = Object.values(r).map((q) => q.title); return res; });
  ok('floor 1 quests ask for what lives there; every floor 1 material can be found', !qs.bad.length && !qs.mats.length && !qs.old && qs.k.length === 3 && qs.k[1].includes('ザ・グリーン・ボア'), JSON.stringify(qs));
  await ev(() => { const g = window.__AG.game; g.saveGame(); });
  const old = await ev(() => { const k = Object.keys(localStorage).find((q) => { try { return JSON.parse(localStorage[q]).quests; } catch { return false; } }); const s = JSON.parse(localStorage[k]); s.quests = { m1_1: { state: 'done', n: 3 }, m1_2: { state: 'active', n: 2 }, s1_1: { state: 'active', n: 1 }, s1_2: { state: 'active', n: 0 }, k1_b: { state: 'active', n: 0 } }; delete s.flags.areaBoss; delete s.flags.ambushed; s.cleared = []; s.floor = 1; s.gear.push({ uid: 'oldw', slot: 'weapon', wtype: 'sword', name: '灰狼のブレード', iv: 55, floor: 1, tier: 1, plus: 4, atk: 21, affixes: [], up: {}, weight: 50, durBase: 200, dur: 100, value: 40, prof: { lv: 1, xp: 0, atk: 0, wt: 0, dur: 0 } }); s.equipped.weapon = 'oldw'; window.onbeforeunload = null; window.__keep = JSON.stringify(s); return [k, window.__keep]; });
  await p.goto('about:blank'); await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready); await ev(([k, v]) => { localStorage.setItem(k, v); }, old); await p.reload(); await p.waitForFunction(() => window.__ready); await draw(false); await p.click('text=つづきから'); await p.waitForFunction(() => window.__AG.game && window.__AG.game.area, null, { timeout: 90000 }); await ev(() => { window.__dbg.steps = 6; }); await talk();
  const os = await ev(async () => { const g = window.__AG.game, P = g.player, res = {}; g.settings.dev = true; g.dev = { god: true }; res.w = P.weapon ? P.weapon.name : (g.save.gear.find((q) => q.uid === g.save.equipped.weapon) || {}).name; const e = (id) => { const q = g.spawnEnemy(window.__dbg.f50.ENEMIES[id], 1, P.x + 3, P.z, { id }); g.player.dealDamage(q, { mul: 999 }); }; e('bite_wolf'); e('bite_wolf'); e('grass_rabbit'); await new Promise((q) => setTimeout(q, 500)); res.q = ['m1_2', 's1_1', 's1_2'].map((k) => g.save.quests[k].state + g.save.quests[k].n).join(); res.cost = window.__dbg.f50.upgradeCost(g.save.gear.find((q) => q.uid === 'oldw')).mats[0].id; return res; });
  ok('a save from before v0.11 goes on: its quests count the new monsters, its gear stays', os.w === '灰狼のブレード' && os.q === 'ready4,active2,active0', JSON.stringify(os));
  console.log(errs.join('\n') || 'no errors'); if (errs.length) fails++;
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  await b.close();
})();
