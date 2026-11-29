// Bundles the game into dist/artifact/index.html (one inline module bundle + inline CSS) for publishing as a
// Claude Artifact. The data JSON files are published beside it and fetched by relative URL (unchanged main.js).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, copyFileSync } from 'node:fs';
import { join, dirname, relative, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'dist/artifact');
const files = []; const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') && files.push(p); } }; walk(join(ROOT, 'src'));
const id = (p) => relative(ROOT, p).split('\\').join('/');
const mods = files.map((p) => {
  const me = id(p); let src = readFileSync(p, 'utf8'); const names = [];
  const res = (spec) => posix.normalize(posix.join(posix.dirname(me), spec));
  src = src.replace(/^import\s+\*\s+as\s+(\w+)\s+from\s+'([^']+)';/gm, (_, n, s) => `const ${n} = __req('${res(s)}');`);
  src = src.replace(/^import\s+\{([^}]+)\}\s+from\s+'([^']+)';/gm, (_, list, s) => `const {${list.replace(/(\w+)\s+as\s+(\w+)/g, '$1: $2')}} = __req('${res(s)}');`);
  src = src.replace(/^export\s+\{([^}]+)\};?/gm, (_, list) => { list.split(',').forEach((n) => names.push(n.trim())); return ''; });
  src = src.replace(/^export\s+(async\s+function|function|class)\s+(\w+)/gm, (_, k, n) => { names.push(n); return `${k} ${n}`; });
  src = src.replace(/^export\s+(const|let)\s+(.*)$/gm, (_, k, rest) => { for (const m of rest.matchAll(/(\w+)\s*=(?![=>])/g)) { names.push(m[1]); if (!rest.includes(',') || /=>|\{|\(/.test(rest)) break; } return `${k} ${rest}`; });
  if (/^(import|export)\b/m.test(src)) throw new Error(`unhandled import/export in ${me}`);
  return `__def('${me}', (__exp) => {\n${src}\n${names.map((n) => `__exp.${n} = ${n};`).join(' ')}\n});`;
});
const bundle = `const __defs = {}, __cache = {};
const __def = (k, f) => { __defs[k] = f; };
const __req = (k) => { if (__cache[k]) return __cache[k]; if (!__defs[k]) throw new Error('missing module ' + k); const e = (__cache[k] = {}); __defs[k](e); return e; };
${mods.join('\n')}
__req('src/main.js');`;
const css = readFileSync(join(ROOT, 'styles/paper-ui.css'), 'utf8');
const html = `<title>The Book of a Thousand Folds</title>
<style>
${css}
</style>
<canvas id="view" aria-label="Game view"></canvas>
<div id="ui"></div>
<div id="boot" class="boot"><div class="paper sheet"><h2>Opening the Book…</h2></div></div>
<script type="module">
${bundle.replace(/<\/script/gi, '<\\/script')}
</script>
`;
mkdirSync(join(OUT, 'data/pages'), { recursive: true });
writeFileSync(join(OUT, 'index.html'), html);
for (const f of ['folds.json', 'dialogue.json', 'story.json', 'chapters.json', 'tracker.json']) copyFileSync(join(ROOT, 'data', f), join(OUT, 'data', f));
for (let i = 1; i <= 10; i++) { const f = `ch${String(i).padStart(2, '0')}.json`; copyFileSync(join(ROOT, 'data/pages', f), join(OUT, 'data/pages', f)); }
console.log(`dist/artifact/index.html ${(html.length / 1024).toFixed(0)} KB, ${mods.length} modules`);
