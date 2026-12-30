// Smooth pictures on a fast machine (v0.17.1.1): node tools/smooth.cjs [run|trees|beasts|people|grove|hall]
// A test browser draws a few pictures a second, a player's machine 150 and more, and some faults only show there. So the clock is ours
// here: each picture is 1/150 or 1/240 s after the one before, however long it takes to draw. Every picture is then compared with one
// drawn entirely anew of the very same moment: not one point may differ (a body behind its face, a tree without its colours ...).
// run: the player runs through the town at 150 and 240 pictures a second   trees: a wood comes near and turns from the light trees to the rich ones
// beasts: monsters move and strike   people: townsfolk walk about, near and far
// grove: the forest of floor 3: a tree wakes and strikes, the great roots come near   hall: the tree king and his vines fight
// And each time the place of every visible part is worked out in the plain way and compared with where graph.js has put it.
const { chromium } = require('playwright'); const [part = 'run', dir] = process.argv.slice(2); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.setDefaultTimeout(150000);
  const errs = []; p.on('pageerror', (e) => errs.push('pageerror ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  const ev = (f, a) => p.evaluate(f, a); let fails = 0; const ok = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  await require('./testlock.cjs')(p); await p.addInitScript(() => localStorage.setItem('ars-gladii-settings', '{"quality":"high"}'));
  await p.goto(`http://localhost:${process.env.PORT || 8080}/`); await p.waitForFunction(() => window.__ready); await ev(() => { const R = window.__R; window.__draw = R.render.bind(R); R.render = () => {}; localStorage.removeItem('ars-gladii-save-v1'); });
  await p.click('text=はじめから'); await p.waitForTimeout(400); await p.click('#cGo'); await p.waitForFunction(() => window.__AG.game); await ev(() => { window.__dbg.steps = 8; });
  for (let i = 0; i < 80; i++) { if (await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.narr.open) ui.advanceNarr(); if (ui.dlg.open) { ui.advanceDialog(); ui.advanceDialog(); } return g && g.entered && !g.cutscene && !ui.narr.open && !ui.dlg.open; })) break; await p.waitForTimeout(100); }
  await ev(() => { window.__dbg.steps = 1; const g = window.__AG.game; g.settings.dev = true; g.dev = Object.assign(g.dev || {}, { god: true }); window.requestAnimationFrame = (f) => { window.__next = f; return 1; }; }); await p.waitForFunction(() => window.__next);
  await ev(() => {
    const R = window.__R, r = R.renderer, gl = r.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight; let t = performance.now(); performance.now = () => t;
    const px = () => { const a = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; }, pic = () => document.querySelector('#gl').toDataURL('image/jpeg', 0.92);
    window.__tick = (fps, draw) => { t += 1000 / fps; const f = window.__next; window.__next = null; R.render = draw ? window.__draw : () => {}; f(t); };
    // the moment that has just been drawn, once more with everything taken over anew; all: every shape, tree and colour sent to the card again as well
    window.__anew = (all) => { if (all) R.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); r.info.render.frame++; r.shadowMap.needsUpdate = true; r.render(R.scene, R.camera); };
    const same = (a, b) => { for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 0.002 * Math.max(1, Math.abs(b[i]))) return false; return true; };
    window.__graph = () => { let bad = 0, of = 0; const walk = (o, up) => { if (!o.visible) return; const l = o.matrix.clone(); if (o.matrixAutoUpdate) l.compose(o.position, o.quaternion, o.scale); const w = up ? up.clone().multiply(l) : l; if (o.isMesh || o.isSprite) { of++; if (!same(o.matrixWorld.elements, w.elements)) bad++; } for (const c of o.children) walk(c, w); }; walk(R.scene, null); return { bad, of }; };
    window.__check = (all) => { const a = px(), seen = pic(); window.__anew(all); const c = px(); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - c[i]) > 10 || Math.abs(a[i + 1] - c[i + 1]) > 10 || Math.abs(a[i + 2] - c[i + 2]) > 10) n++; return n ? { n, seen, right: pic() } : { n }; };
    window.__put = (x, z, yaw, pitch) => { const g = window.__AG.game, P = g.player; P.x = x; P.z = z; P.y = g.area.heightAt(x, z); g.cam.yaw = yaw; g.cam.pitch = pitch; g.cam.inited = false; };
  });
  const tick = (fps, n, draw = false) => ev(([f, n, d]) => { for (let i = 0; i < n; i++) window.__tick(f, d); }, [fps, n, draw]); let shot = 0;
  // n pictures at so many a second, each checked; the last one against everything sent anew
  const watch = async (name, fps, n, step) => { const d = []; let off = 0, of = 0; for (let i = 0; i < n; i++) { if (step) await step(i); const c = await ev(([f, all]) => { window.__tick(f, true); const g = window.__graph(); return { ...window.__check(all), g }; }, [fps, i === n - 1]); d.push(c.n); off += c.g.bad; of = c.g.of; if (c.n && dir && shot < 6) { for (const k of ['seen', 'right']) fs.writeFileSync(`${dir}/smooth_${part}${shot}_${k}.jpg`, Buffer.from(c[k].split(',')[1], 'base64')); shot++; } } ok(name, d.every((q) => q === 0) && !off, d.join(' ') + (off ? `  ${off} parts in the wrong place` : `  (${of} parts)`)); };

  if (part === 'run') {
    for (const [fps, yaw] of [[150, 3.6], [240, 1.2]]) {
      await ev((yaw) => { const T = window.__AG.game.area.townCenter; window.__put(T[0], T[1] - 9, yaw, 0.12); }, yaw); await tick(fps, 6); await p.keyboard.down('d'); await tick(fps, 50);
      const a = await ev(() => { const P = window.__AG.game.player; return [P.x, P.z]; }); await watch(`running at ${fps} pictures a second: body, face, weapon and shadow belong together`, fps, 10);
      const c = await ev(() => { const P = window.__AG.game.player; return [P.x, P.z]; }); await p.keyboard.up('d'); ok(`and the player did run (${fps})`, Math.hypot(a[0] - c[0], a[1] - c[1]) > 0.1, +Math.hypot(a[0] - c[0], a[1] - c[1]).toFixed(2));
    }
  }
  if (part === 'trees') {
    // the thickest wood of the first floor, seen from 55 m off; steps of 2.6 m, so every picture has trees coming near
    const at = await ev(() => { const g = window.__AG.game, N = g.area.nearTrees || null; let F = N; const seen = new Set(), look = (o, d) => { if (F || !o || typeof o !== 'object' || d > 3 || seen.has(o)) return; seen.add(o); if (o.on instanceof Map && o.list && o.sets) { F = o; return; } if (o.isObject3D || o instanceof Map || ArrayBuffer.isView(o)) return; for (const k of Object.keys(o)) look(o[k], d + 1); }; look(g.area, 0); window.__N = F; let best = null, bn = -1; for (let i = 0; i < F.list.length; i += 7) { const t = F.list[i].t; let n = 0; for (const e of F.list) if (Math.hypot(e.t.x - t.x, e.t.z - t.z) < 26) n++; if (n > bn) { bn = n; best = t; } } return { n: bn, x: best.x, z: best.z }; });
    for (const odd of [0, 1]) { // (whichever picture the first of them comes with)
      await ev(([x, z]) => window.__put(x - 55, z + 3, -Math.PI / 2, 0.15), [at.x, at.z]); await tick(150, 6); await tick(150, 1 + odd, true);
      await watch(`a wood comes near (${odd + 1}): its trees keep their crowns, trunks and colours`, 150, 12, () => ev(() => { const g = window.__AG.game, P = g.player; P.x += 2.6; P.y = g.area.heightAt(P.x, P.z); }));
      ok(`rich trees stand near (${odd + 1})`, (await ev(() => window.__N.on.size)) > 15, await ev(() => window.__N.on.size));
    }
  }
  if (part === 'beasts') {
    const n = await ev(() => { const g = window.__AG.game, z = g.zones.find((q) => q.tier === 1) || g.zones[0]; window.__put(z.c[0], z.c[1], 1, 0.3); return 1; }); await tick(60, 150);
    const e = await ev(() => { const g = window.__AG.game, P = g.player, l = g.enemies.filter((e) => !e.dead && !e.hidden).sort((a, c) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(c.x - P.x, c.z - P.z)); l.slice(0, 4).forEach((e, i) => { e.x = P.x + Math.sin(g.cam.yaw) * -(5 + i * 2) + (i - 1.5) * 2; e.z = P.z + Math.cos(g.cam.yaw) * -(5 + i * 2) + (i - 1.5) * 2; e.y = g.area.heightAt(e.x, e.z); }); return l.length; }); ok('monsters are about', e > 0 && n, e); await tick(150, 40);
    await watch('monsters on the move at 150 pictures a second', 150, 12); await p.keyboard.press('f'); await ev(() => { const P = window.__AG.game.player; if (P.attack) P.attack(); }); await tick(150, 12); await watch('and in the fight', 150, 8);
  }
  if (part === 'people') {
    await ev(() => { const g = window.__AG.game, T = g.area.townCenter; window.__put(T[0], T[1] - 16, 3.14, 0.12); g.npcs.filter((n) => n.wander && !n.vendor).slice(0, 6).forEach((n, i) => { n.x = T[0] - 6 + i * 2.4; n.z = T[1] - 6 + (i % 3) * 14; n.target = [n.x + 12, n.z]; n.waitT = 0; }); }); await tick(150, 60);
    await watch('townsfolk at 150 pictures a second', 150, 12); await watch('and at 240', 240, 8);
  }
  if (part === 'grove') {
    await ev(() => { const g = window.__AG.game; g.save.unlocked = 3; g.loadFloor(3, 'field'); }); await tick(30, 40); await ev(() => { const g = window.__AG.game, l = [...g.area.walkers.list].sort((a, b) => b.k - a.k); window.__W = l[0]; window.__clear = () => { g.updateSpawner = () => {}; for (const e of g.enemies) { e.dead = true; e.remove = true; } }; window.__clear(); window.__put(l[0].wx + 2.4, l[0].wz + 2.4, Math.atan2(l[0].wx - l[0].hx, l[0].wz - l[0].hz), 0.2); g.cutscene = null; });
    for (let i = 0; i < 60; i++) { await tick(30, 20); if (await ev(() => window.__W.away && !!window.__W.swing)) break; } ok('a tree has woken, stepped out and draws back its bough', await ev(() => window.__W.away && !!window.__W.swing)); await watch('a waking tree at 150 pictures a second', 150, 8);
    for (let i = 0; i < 2; i++) { await ev((i) => { const g = window.__AG.game, c = g.area.grove.cross.filter((q) => q.kind === (i ? 'arch' : 'low'))[2]; window.__C = c; window.__put(c.x - Math.sin(c.dir) * 74, c.z - Math.cos(c.dir) * 74, c.dir + Math.PI, 0.16); }, i); await tick(150, 6); await watch(`a great root comes near (${i ? 'an arch' : 'a low one'})`, 150, 10, () => ev(() => { const g = window.__AG.game, P = g.player, c = window.__C; P.x += Math.sin(c.dir) * 6; P.z += Math.cos(c.dir) * 6; P.y = g.area.heightAt(P.x, P.z); })); }
  }
  if (part === 'hall') {
    await ev(() => { const g = window.__AG.game; g.save.unlocked = 3; g.loadFloor(3, 'field'); }); await tick(30, 40);
    await ev(() => { const g = window.__AG.game, a = g.area.lab.arena, P = g.player; g.towerMobs = []; g.updateTowerMobs = () => {}; g.inTower = true; g.save.flags.door3 = true; g.spawnBoss(); P.x = a.x + 11; P.z = a.z; P.y = a.y; g.startBossFight(); });
    for (let i = 0; i < 120; i++) { await tick(30, 20); await p.waitForTimeout(5); if (await ev(() => { const g = window.__AG.game, ui = window.__AG.ui; if (ui.dlg.open) ui.advanceDialog(); return !g.cutscene && g.boss && g.boss.state !== 'dormant' && (g.boss.vines || []).length === 3; })) break; }
    ok('the tree king is awake, three vines about him', await ev(() => { const g = window.__AG.game; return !g.cutscene && g.boss.state !== 'dormant' && g.boss.vines.length === 3; })); await ev(() => { const g = window.__AG.game, a = g.area.lab.arena, P = g.player; P.x = a.x + 12; P.z = a.z; P.y = a.y; g.cam.yaw = Math.PI / 2; g.cam.pitch = 0.2; g.cam.inited = false; }); await tick(30, 20);
    await watch('the tree king and his vines at 150 pictures a second', 150, 8); await tick(30, 50); await watch('and further into the fight', 240, 8);
  }
  console.log([...new Set(errs)].slice(0, 6).join('\n') || 'no errors'); console.log(fails || errs.length ? 'FAILED ' + fails : 'ALL PASSED'); await b.close(); process.exit(fails || errs.length ? 1 : 0);
})().catch((e) => { console.log('ERR', e.message.slice(0, 500)); process.exit(1); });
