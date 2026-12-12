// Build script: bundles src/ with esbuild and inlines everything into ONE
// self-contained HTML file (no CDN, no external assets) so the game works
// offline, from a file, on iPad Safari, or as a hosted page.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const watch = process.argv.includes('--watch');
const dev = process.argv.includes('--dev');

function inline(js) {
  const tpl = fs.readFileSync(path.join(root, 'src/index.template.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'src/ui/style.css'), 'utf8');
  // Avoid prematurely closing the script tag.
  const safeJs = js.replace(/<\/script/gi, '<\\/script');
  const html = tpl
    .replace('/*__CSS__*/', () => css)
    .replace('/*__JS__*/', () => safeJs);
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(root, 'dist/index.html'), html);
  fs.writeFileSync(path.join(root, 'dist/荒岛求生_低多边形重制版.html'), html);
  console.log(`[build] dist/index.html  ${(html.length / 1024).toFixed(0)} KB`);
}

const options = {
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true,
  format: 'iife',
  target: ['es2020', 'safari15'],
  minify: !dev,
  sourcemap: false,
  write: false,
  legalComments: 'none',
  logLevel: 'warning',
};

if (watch) {
  const ctx = await esbuild.context({
    ...options,
    plugins: [{
      name: 'inline',
      setup(b) { b.onEnd(r => { if (r.outputFiles?.[0]) inline(r.outputFiles[0].text); }); },
    }],
  });
  await ctx.watch();
  console.log('[build] watching…');
} else {
  const r = await esbuild.build(options);
  inline(r.outputFiles[0].text);
}
