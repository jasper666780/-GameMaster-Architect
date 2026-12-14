// Builds docs/TEST_REPORT.md from docs/test-results-*.json and the screenshots.
// Run after the suites: node tests/make-report.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docs = path.join(root, 'docs');
const suites = ['desktop', 'ipad', 'expansion'].map(n => {
  const f = path.join(docs, `test-results-${n}.json`);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
}).filter(Boolean);
const shots = fs.readdirSync(path.join(docs, 'screenshots')).filter(f => f.endsWith('.png')).sort();
const lines = [];
lines.push('# Test report', '');
lines.push('Automated end-to-end tests play the **built game** (`dist/index.html`) in a real Chromium browser through Playwright.',
  'They use real keyboard, mouse and multi-touch input, and they read the game state to check every rule.',
  'Rendering is software WebGL (SwiftShader). Long waits are skipped with the `__game.fastForward()` test hook, which runs the',
  'same simulation step as a normal frame.', '');
lines.push('| Suite | Device | Passed | Failed | Duration | Date |', '|---|---|---|---|---|---|');
const dev = { desktop: 'Desktop 1280×800, keyboard + mouse', ipad: 'iPad Pro 11" landscape emulation, multi-touch (CDP touch events)', expansion: 'Desktop 1280×800, the expansion systems end to end' };
for (const s of suites) lines.push(`| ${s.suite} | ${dev[s.suite] || ''} | ${s.passed} | ${s.failed} | ${Math.round(s.seconds / 60)} min | ${s.date.slice(0, 10)} |`);
lines.push('');
for (const s of suites) {
  lines.push(`## ${s.suite === 'ipad' ? 'iPad (touch)' : s.suite === 'expansion' ? 'Expansion' : 'Desktop'} — ${s.passed}/${s.passed + s.failed}`, '');
  for (const r of s.results) lines.push(`- ${r.pass ? '✅' : '❌'} ${r.label}${r.pass || !r.detail ? '' : ` — \`${r.detail}\``}`);
  lines.push('');
}
lines.push('## Screenshots (taken by the tests)', '');
for (const f of shots) lines.push(`### ${f.replace(/\.png$/, '').replace(/_/g, ' ')}`, '', `![${f}](screenshots/${f})`, '');
lines.push('## How to run', '', '```bash', 'npm install', 'npm run build', 'npm test            # all three suites', 'node tests/make-report.mjs', '```', '');
fs.writeFileSync(path.join(docs, 'TEST_REPORT.md'), lines.join('\n'));
console.log('wrote docs/TEST_REPORT.md');
