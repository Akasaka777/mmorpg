// Usage: node tools/shot.cjs "<query>" out.png [w h] [waitMs]
const { chromium } = require('playwright');
(async () => {
  const [q, out, w = 1280, h = 720, wait = 600] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await p.goto('http://localhost:8080/' + q);
  await p.waitForFunction(() => window.__ready, null, { timeout: 60000 }).catch(() => errs.push('timeout waiting ready'));
  await p.waitForTimeout(+wait);
  await p.screenshot({ path: out });
  console.log(errs.slice(0, 20).join('\n') || 'no errors');
  await b.close();
})();
