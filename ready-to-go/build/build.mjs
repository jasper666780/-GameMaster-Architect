// Ready to Go build: bundles src/ with esbuild, inlines JS + CSS into dist/index.html,
// and copies static assets (photos, data, map shapes, locales) beside it.
// dist/index.html holds page CONTENT only (title, meta, fonts, style, markup, script):
// the Artifact platform wraps it in the document skeleton at publish time, and
// build/serve.mjs does the same wrapping locally so tests see what viewers see.
import * as esbuild from 'esbuild';
import { readFile, writeFile, mkdir, rm, cp, readdir, stat } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const prod = !process.argv.includes('--dev');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

const result = await esbuild.build({
  entryPoints: [join(root, 'src/main.jsx')],
  bundle: true,
  write: false,
  outdir: 'out',
  format: 'iife',
  target: ['es2020', 'safari15'],
  jsx: 'automatic',
  jsxImportSource: 'preact',
  minify: prod,
  sourcemap: false,
  legalComments: 'none',
  loader: { '.css': 'css', '.json': 'json', '.svg': 'text' },
  define: { 'process.env.NODE_ENV': prod ? '"production"' : '"development"' },
  logLevel: 'warning',
});

let js = '', css = '';
for (const f of result.outputFiles) {
  if (f.path.endsWith('.js')) js = f.text;
  else if (f.path.endsWith('.css')) css = f.text;
}
// Never let bundled text close the inline script/style element early.
js = js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
css = css.replace(/<\/style/gi, '<\\/style');

const template = await readFile(join(root, 'src/index.html'), 'utf8');
const html = template
  .replace('/*__CSS__*/', () => css)
  .replace('/*__JS__*/', () => js);
await writeFile(join(dist, 'index.html'), html);

// Static assets beside the page.
try { await cp(join(root, 'public'), dist, { recursive: true }); } catch (e) { if (e.code !== 'ENOENT') throw e; }
// Non-English locales are fetched on demand from dist/locales/.
await mkdir(join(dist, 'locales'), { recursive: true });
const locDir = join(root, 'src/i18n/locales');
for (const f of await readdir(locDir)) {
  if (f.endsWith('.json') && f !== 'en.json') await cp(join(locDir, f), join(dist, 'locales', f));
}

async function size(dir) {
  let total = 0, count = 0;
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { const s = await size(p); total += s.total; count += s.count; }
    else { total += (await stat(p)).size; count++; }
  }
  return { total, count };
}
const s = await size(dist);
console.log(`built dist/index.html (${(html.length / 1024).toFixed(0)} KB; js ${(js.length / 1024).toFixed(0)} KB, css ${(css.length / 1024).toFixed(0)} KB); ${s.count} files, ${(s.total / 1024 / 1024).toFixed(2)} MB total`);
