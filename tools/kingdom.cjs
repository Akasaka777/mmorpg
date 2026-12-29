// The kingdoms of the hundred floors (v0.17): node tools/kingdom.cjs [plan|build <from> <to> [step]|play]
// plan: where they lie, how large they are, which way they look; the shops in their streets; roads, towers, landmarks
// build: every floor of the range is built and walked through: from the main square to each shop, the castle, the gate, a village
// play: the map is turned the right way, the names of the quarters and directions agree with it, an old save starts its maps afresh
const { chromium } = require('playwright'); const [part = 'plan', a0 = 1, a1 = 100, step = 1] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(90000);
  const errs = []; p.on('pageerror', (e) => errs.push('pageerror ' + e.message + ' @ ' + (e.stack || '').split('\n')[1])); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  const ev = (f, a) => p.evaluate(f, a); let fails = 0; const ok = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  await require('./testlock.cjs')(p); await p.addInitScript(() => { if (!localStorage.getItem('ars-gladii-settings')) localStorage.setItem('ars-gladii-settings', '{"quality":"low"}'); });
  await p.goto('http://localhost:8080/'); await p.waitForFunction(() => window.__ready); await ev(() => { const R = window.__R; R.__r = R.render; R.render = () => {}; });

  if (part === 'plan') {
    const r = await ev(() => {
      const V = window.__dbg.v17, H = Math.hypot, F = []; let prev = null;
      for (let n = 1; n <= 100; n++) {
        const A = V.layoutOf(n), C = V.planCity(n), W = V.planWild(n), T = V.towerSpot(n), E = V.exitSpot(n), bad = [], say = (c, t) => { if (!c) bad.push(t); };
        const d = H(...A.at); say(d + A.R < 1200, 'sticks out over the coast'); if (prev) say(H(A.at[0] - prev[0], A.at[1] - prev[1]) > 420, 'where the last floor had it'); prev = A.at;
        { const [u, v] = A.toIsle(0, 0); say(H(u - A.at[0], v - A.at[1]) < 1e-6, 'toIsle'); const q = A.fromIsle(...A.toIsle(123, -45)); say(H(q[0] - 123, q[1] + 45) < 1e-6, 'fromIsle'); }
        say(A.islandEdge(0, A.wallZ - 300) < 0, 'no land before the gate'); say(A.castleRect.z1 < A.R - 8 && H(A.castleRect.x1 - 10, A.castleRect.z1 - 26) < A.R - 8, 'castle through the wall');
        // the shops: in five different blocks of houses, none on the main square, their doors on a street
        const K = C.halls, dT = K.map((h) => H(h.x - A.TC[0], h.z - A.TC[1])); let near = 1e9; K.forEach((h, i) => K.forEach((q, j) => { if (i < j) near = Math.min(near, H(h.x - q.x, h.z - q.z)); }));
        say(K.map((h) => h.kind).sort().join() === 'chapel,guild,inn,shop,smithy', 'shops'); say(Math.min(...dT) > A.townR + 8, 'a shop on the square'); say(near > 40, 'shops side by side'); say(C.cells.filter((c) => c.hall).length === 5 && C.cells.every((c) => !c.hall || c.type === 'houses'), 'blocks');
        say(K.every((h) => H(h.x, h.z) < A.R - 14 && !C.inColo(h.x, h.z, 10) && H(h.x - A.lake[0], h.z - A.lake[1]) > A.lakeR + 8), 'a shop in the lake or the colosseum');
        // the wild: ten roads that keep off the walls and the coast, the towers above each other, clear of everything
        say(W.roads.length === 10, 'roads'); for (const r of W.allPaths) if (r !== W.roads[0]) for (let i = 0; i < r.length - 1; i++) for (const t of [0, 0.5, 1]) { const x = r[i][0] + (r[i + 1][0] - r[i][0]) * t, z = r[i][1] + (r[i + 1][1] - r[i][1]) * t; say(A.countryEdge(x, z) > 8 && A.islandEdge(x, z) < -20, 'a road through the wall or the coast'); }
        say(A.countryEdge(...T) > 180 && A.islandEdge(...T) < -140 && W.field.dist(...T) > 55 && W.wildMarks.every((m) => H(m[0] - T[0], m[1] - T[1]) > 110), 'tower'); if (E) { say(A.countryEdge(...E) > 60 && H(E[0] - T[0], E[1] - T[1]) > 280, 'exit'); const q = V.layoutOf(n - 1).toIsle(...V.towerSpot(n - 1)), w = A.toIsle(...E); say(H(q[0] - w[0], q[1] - w[1]) < 1e-6, 'the exit is not above the tower below'); }
        let md = 1e9; W.wildMarks.forEach((a, i) => W.wildMarks.forEach((c, j) => { if (i < j) md = Math.min(md, H(a[0] - c[0], a[1] - c[1])); })); say(md > 200, 'landmarks side by side');
        F.push({ n, s: A.size, R: A.R, turn: A.turn, at: A.at.map(Math.round), far: Math.max(...dT), mid: dT.reduce((x, y) => x + y) / 5, bad: [...new Set(bad)] });
      }
      return F;
    });
    const by = (s) => r.filter((f) => f.s === s); ok('100 floors planned without a flaw', r.length === 100 && r.every((f) => !f.bad.length), r.filter((f) => f.bad.length).slice(0, 8));
    ok('three sizes: 100 % (as large as before), 75 % and 50 %, the smallest far larger than a village', by('L').every((f) => f.R === 400) && by('M').every((f) => f.R === 300) && by('S').every((f) => f.R === 200), { L: by('L').length, M: by('M').length, S: by('S').length });
    ok('every size is there in every ten floors, in no fixed order; the first kingdom is a large one', r[0].s === 'L' && [...Array(10)].every((_, k) => { const t = r.slice(k * 10, k * 10 + 10).map((f) => f.s); return ['L', 'M', 'S'].every((s) => t.filter((q) => q === s).length >= 3); }) && new Set([...Array(10)].map((_, k) => r.slice(k * 10, k * 10 + 10).map((f) => f.s).join(''))).size === 10, r.slice(0, 20).map((f) => f.s).join(''));
    const q = [0, 0, 0, 0], t = [0, 0, 0, 0]; for (const f of r) { q[(f.at[0] > 0 ? 1 : 0) + (f.at[1] > 0 ? 2 : 0)]++; t[f.turn]++; } ok('they lie all over the island and look out on every side', q.every((c) => c >= 12) && t.every((c) => c >= 12) && new Set(r.map((f) => f.at.join())).size === 100, { quarters: q, sides: t });
    const same = await ev(() => { const V = window.__dbg.v17; const u = JSON.stringify([V.layoutOf(37).at, V.planCity(37).halls.map((h) => [h.kind, h.x])]); return [u === JSON.stringify([V.layoutOf(37).at, V.planCity(37).halls.map((h) => [h.kind, h.x])]), new Set([...Array(100)].map((_, i) => V.planCity(i + 1).halls.map((h) => h.kind + Math.round(h.x) + ',' + Math.round(h.z)).sort().join())).size]; }); ok('the shops stand elsewhere on every floor', same[0] && same[1] === 100, { spread: Math.round(r.reduce((a, f) => a + f.mid, 0) / 100) });
  }

  if (part === 'build') {
    for (let n = +a0; n <= +a1; n += +step) {
      const r = await ev((n) => {
        const V = window.__dbg.v17, D = window.__dbg, f = D.lvl.getFloor(n), t = performance.now(), A = V.buildField(f, 'low'), ms = Math.round(performance.now() - t), L = A.lay, C = A.col, bad = [], say = (c, t) => { if (!c) bad.push(t); }, H = Math.hypot;
        // ---- on foot from the main square, a metre at a time: what can be reached inside the walls (and through the gate)?
        const R = L.R + 30, S = 0.8, N = Math.ceil(R * 2 / S), seen = new Uint8Array(N * N), id = (x, z) => Math.round((z + R) / S) * N + Math.round((x + R) / S), pos = (k) => [(k % N) * S - R, Math.floor(k / N) * S - R];
        const free = (x, z) => { const q = C.resolve(x, z, 0.45); return H(q[0] - x, q[1] - z) < 0.06; }, st = id(...A.spawn), q = [st]; seen[st] = 1;
        for (let i = 0; i < q.length; i++) { const k = q[i], [x, z] = pos(k), y = A.heightAt(x, z); for (const d of [1, -1, N, -N]) { const m = k + d; if (m < 0 || m >= N * N || seen[m]) continue; const [a, b] = pos(m); if (Math.abs(a) > R - 2 || Math.abs(b) > R - 2 || z < L.wallZ - 26) continue; if (Math.abs(A.heightAt(a, b) - y) > 0.9 || !free(a, b)) continue; seen[m] = 1; q.push(m); } }
        const at = (x, z, r = 2) => { const w = Math.ceil(r / S), k = id(x, z); for (let i = -w; i <= w; i++) for (let j = -w; j <= w; j++) if (H(i, j) * S <= r && seen[k + i * N + j]) return true; return false; };
        for (const r of A.rooms) say(at(...r.doorIn, 0.9) && at(...r.doorOut, 0.9), 'no way into ' + r.name);
        for (const k in A.npcSpots) say(at(...A.npcSpots[k].pos, k === 'mira' || k === 'garrd' || k === 'elna' || k === 'inn' ? 3.4 : 1.6), 'no way to ' + k); for (const s of A.stations) say(at(...s.drop, 1.2), 'no way to the coach at ' + s.name);
        say(at(L.gate[0], L.gate[1] - 20), 'no way out of the gate'); say(A.stations.length === (L.size === 'S' ? 3 : 4), 'stations ' + A.stations.length); say(A.rooms.length === 4 && A.shops.length === 5, 'rooms');
        for (const h of A.shops) { say(Math.abs(A.heightAt(...h.door)) < 0.05, `${h.name}: the street lies at ${A.heightAt(...h.door).toFixed(1)}`); say(!!A.areaName(...h.door), 'name'); }
        for (const s of A.wanderSets) for (const w of s) say(free(...w), 'a townsperson would walk into something'); // (they walk straight from one point to another)
        // ---- the wild
        const lords = f.zones.filter((z) => z.areaBoss).length; say(A.lairs.length === lords, `grounds of area bosses ${A.lairs.length}/${lords}`); say(A.villages.length >= 2, 'villages ' + A.villages.length); say(A.zones.length >= 26, 'hunting grounds ' + A.zones.length); for (let d = 0; d < 4; d++) say(A.zones.some((z) => z.def === d), 'no hunting ground of kind ' + d);
        for (const z of A.zones) say(A.countryEdge(...z.c) > 5 && A.onIsland(...z.c), 'a hunting ground in the kingdom or the sea'); for (const c of A.chestSpots) say(c.length > 2 || (A.countryEdge(...c) > 0 && A.onIsland(...c)), 'a chest in the kingdom or the sea');
        for (const v of A.villages) say(A.areaName(...v.c) === v.name && A.isTown(...v.c), 'village');
        const tri = { n, s: L.size, ms, bad: [...new Set(bad)], v: A.villages.length, z: A.zones.length }; A.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); return tri;
      }, n);
      ok(`floor ${n}`, !r.bad.length, r);
    }
  }

  if (part === 'play') {
    const talk = async () => { for (let i = 0; i < 80; i++) { if (await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && g.entered && !g.cutscene && !ui.narr.open && !ui.dlg.open; })) break; await p.waitForTimeout(100); } };
    await ev(() => localStorage.removeItem('ars-gladii-save-v1')); await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('#cGo'); await p.waitForFunction(() => window.__AG.game); await ev(() => { window.__dbg.steps = 8; }); await talk(); await ev(() => { window.__dbg.steps = 1; const g = window.__AG.game; g.settings.dev = true; g.dev = { god: true }; g.save.unlocked = 100; });
    const near = await ev(() => { const g = window.__AG.game, m = g.npcs.find((n) => n.id === 'mira'), h = g.area.shops.find((s) => s.kind === 'guild'); return [Math.hypot(m.x - h.x, m.z - h.z) < 9, g.area.areaName(m.x, m.z), g.npcs.filter((n) => ['garrd', 'elna', 'inn'].includes(n.id)).map((n) => g.area.areaName(n.x, n.z))]; }); ok('after the opening everyone is in their own hall', near[0] && near[1].includes('ギルド') && near[2].length === 3 && near[2].every((s) => /鍛冶屋|よろず屋|宿屋/.test(s)), near);
    const turns = await ev(() => { const V = window.__dbg.v17, o = {}; for (let n = 2; n <= 100; n++) { const L = V.layoutOf(n); const k = L.turn; if (o[k] === undefined && n !== 1) o[k] = n; } return Object.values(o); });
    for (const n of turns.slice(0, 4)) {
      const r = await ev(async (n) => {
        const g = window.__AG.game, ui = window.__AG.ui; g.loadFloor(n, 'town'); g.fog.revealAll(); const A = g.area, L = A.lay, P = g.player, cv = document.createElement('canvas'); cv.width = cv.height = 1040;
        // the names on the map lie where the kingdom's things are on the island; north is up
        const c = cv.getContext('2d'), at = {}, f = c.fillText; c.fillText = function (s, x, y) { at[s] = [x, y]; return f.call(this, s, x, y); }; const v = { z: 1 }; ui.drawBigMap(cv, g, v); const w = {}; Object.assign(w, at); const s = 1040 / A.minimap.world, lm = A.landmarks.find((q) => q.name === '古の石門'), [u, q] = L.toIsle(...lm.pos), e1 = Math.hypot(w['古の石門'][0] - (520 + u * s), w['古の石門'][1] - (520 + q * s));
        const [ku, kv] = L.at, ck = w[A.countryName], e2 = Math.hypot(ck[0] - (520 + ku * s), ck[1] - (520 + kv * s)) / s; // (its name lies within the kingdom)
        // zoomed in on the kingdom: every shop has its name
        const m = L.toIsle(0, (L.R + L.wallZ) / 2), z = { z: 1224 / L.R * 0.95, cx: m[0], cz: m[1] }; for (const k in at) delete at[k]; ui.drawBigMap(cv, g, z); const names = [...A.shops.map((h) => h.name), '王城', '正門'].filter((k) => !at[k]);
        const px = (x, y) => { const [a, b] = L.toIsle(x, y), k = s * z.z, d = c.getImageData(Math.round(520 + (a - z.cx) * k), Math.round(520 + (b - z.cz) * k), 1, 1).data; return d[2] > d[0] + 40 ? 1 : 0; }; let lake = 0; for (let k = 0; k < 12; k++) lake += px(L.lake[0] + Math.sin(k * 0.524) * L.lakeR * 0.75, L.lake[1] + Math.cos(k * 0.524) * L.lakeR * 0.75); lake = lake >= 5 && !px(-L.lake[0], L.lake[1]); // the lake is painted where it is
        // directions: whoever stands north of the main square on the map is north of it by name
        const off = [[0, -200], [200, 0], [0, 200], [-200, 0]].map(([a, b]) => { const [x, y] = V(a, b); return window.__dbg.v17.dirName(L, x, y); }); function V(a, b) { return window.__dbg.v17.rotQ((4 - L.turn) % 4, a, b); }
        // the minimap: with the camera looking north on the map, N is at the top
        const [nx, nz] = V(0, -1); g.cam.yaw = Math.atan2(-nx, -nz); ui.drawMinimap(g); const N = document.querySelector('.mm .n'), top = [parseFloat(N.style.left), parseFloat(N.style.top)];
        // the quarters
        const t = L.toIsle(0, 0), qs = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([a, b]) => { const [x, y] = V(a * L.R * 0.7, b * L.R * 0.7), z0 = (L.R + L.wallZ) / 2; return A.countryEdge(x, y + z0) < -4 ? A.areaName(x, y + z0).slice(-3) : null; }); void t; void P;
        return { n, turn: L.turn, size: L.size, e1: +e1.toFixed(2), e2: Math.round(e2), lake, names, off, top, qs };
      }, n);
      ok(`floor ${n}, turned ${r.turn}/4: map, names, directions and N agree`, r.e1 < 1 && r.e2 < r.size.length * 400 && r.lake && !r.names.length && r.off.join() === '北,東,南,西' && Math.abs(r.top[0] - 50) < 1 && r.top[1] < 12 && r.qs.every((q, i) => q === null || !q.endsWith('街区') || q === '央街区' || q === ['北街区', '東街区', '南街区', '西街区'][i]), r);
    }
    const old = await ev(() => { const D = window.__dbg.lvl, s = D.newSave('t', { weapon: 'sword' }); Object.assign(s, { v: 13, floor: 3, unlocked: 3, cleared: [1, 2], explored: { v3r1: 'x', v3r2: 'x', v53t1_0: 'x' }, towers: { 1: { found: true, max: 3 } }, place: { f: 3, m: 'v3r3', x: 1, z: 2, y: 0, face: 0 } }); s.kingdom.open = [1, 2, 3]; const m = D.migrateSave(s); return { v: m.v, ex: Object.keys(m.explored).length, place: m.place, news: !!m.flags.newLands, open: m.kingdom.open.join(), tw: m.towers[1].found, cl: m.cleared.join() }; });
    ok('an older save: the explored maps start afresh, kingdoms, towers and guardians stay found', old.v === 14 && old.ex === 0 && old.place === null && old.news && old.open === '1,2,3' && old.tw && old.cl === '1,2', old);
  }
  console.log(errs.slice(0, 8).join('\n') || 'no errors'); console.log(fails || errs.length ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails || errs.length ? 1 : 0);
})();
