// Bundles src/js into app/game.js and copies static assets + html/css into app/
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'app');
const watch = process.argv.includes('--watch');

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

fs.mkdirSync(out, { recursive: true });
copyDir(path.join(root, 'static'), out);
fs.copyFileSync(path.join(root, 'src/index.html'), path.join(out, 'index.html'));
fs.copyFileSync(path.join(root, 'src/style.css'), path.join(out, 'style.css'));

const opts = {
  entryPoints: [path.join(root, 'src/js/main.js')],
  bundle: true,
  format: 'iife',
  target: ['chrome110'],
  outfile: path.join(out, 'game.js'),
  sourcemap: false,
  minify: process.argv.includes('--min'),
  legalComments: 'none',
  logLevel: 'info',
};
if (watch) {
  const ctx = await esbuild.context(opts);
  await ctx.watch();
} else {
  await esbuild.build(opts);
}
