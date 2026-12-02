// Packages the Electron desktop app: node tools/package.mjs [win32|linux|darwin]
import { packager } from '@electron/packager';
import path from 'node:path'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const platform = process.argv[2] || 'linux';
execFileSync('node', [path.join(root, 'tools/build.mjs'), '--min'], { stdio: 'inherit' });
const outDir = path.join(root, 'dist');
const paths = await packager({
  dir: root, out: outDir, overwrite: true, platform, arch: 'x64', name: 'ArsGladii', executableName: 'ArsGladii',
  appVersion: '1.0.0', asar: true, prune: true,
  ignore: [/^\/src($|\/)/, /^\/tools($|\/)/, /^\/static($|\/)/, /^\/dist($|\/)/, /^\/\.audio-tmp/, /^\/node_modules($|\/)/, /\.md$/],
});
for (const p of paths) {
  const zip = p + '.zip';
  try { fs.rmSync(zip, { force: true }); execFileSync('zip', ['-qr', path.basename(zip), path.basename(p)], { cwd: outDir }); console.log('created', zip); } catch (e) { console.log('packaged', p, '(zip skipped)'); }
}
