import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
mkdirSync('dist', { recursive: true });
for (const [format, outfile] of [['esm', 'dist/index.js'], ['cjs', 'dist/index.cjs']]) {
  await build({ entryPoints: ['src/index.ts'], bundle: true, minify: true, format, outfile, target: 'es2020' });
}
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc'], { stdio: 'inherit' });
copyFileSync('dist/index.d.ts', 'dist/index.d.cts');
const bytes = readFileSync('dist/index.js');
console.log(`ESM: ${bytes.length} bytes minified; ${gzipSync(bytes, { level: 9 }).length} bytes min+gzip (Node ${process.versions.node})`);
const result = await build({ entryPoints: ['src/index.ts'], bundle: true, minify: true, format: 'iife', globalName: 'Library', write: false, target: 'es2020' });
const path = 'demo/index.html';
const marker = /\/\* BEGIN LIBRARY \*\/[\s\S]*?\/\* END LIBRARY \*\//;
const html = readFileSync(path, 'utf8');
if (!marker.test(html)) throw Error('Missing demo markers');
writeFileSync(path, html.replace(marker, () => '/* BEGIN LIBRARY */\n' + result.outputFiles[0].text + '/* END LIBRARY */'));
