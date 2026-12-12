const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
// Needs three@0.128.0 installed next to this script: npm i three@0.128.0
const T = path.join(__dirname, 'node_modules/three');
const map = {
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js': T + '/build/three.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js': T + '/examples/js/loaders/GLTFLoader.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/FBXLoader.js': T + '/examples/js/loaders/FBXLoader.js',
};
(async () => {
  const file = process.argv[2], out = process.argv[3], fixInflate = process.argv[4] === 'fix';
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const logs = [];
  page.on('console', m => logs.push(m.type() + ': ' + m.text().slice(0, 300)));
  page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message.slice(0, 300)));
  await page.route('**/*', async route => {
    const u = route.request().url();
    if (map[u]) return route.fulfill({ path: map[u], contentType: 'application/javascript' });
    if (u.includes('inflate.min.js')) {
      if (fixInflate) return route.fulfill({ path: T + '/examples/js/libs/fflate.min.js', contentType: 'application/javascript' });
      return route.fulfill({ status: 404, body: 'Couldn\'t find the requested file /examples/js/libs/inflate.min.js in three.' });
    }
    if (u.startsWith('file:')) return route.continue();
    logs.push('BLOCKED ' + u); return route.abort();
  });
  await page.goto('file://' + file);
  await page.waitForTimeout(9000);
  await page.screenshot({ path: out });
  console.log(logs.join('\n'));
  console.log('hint:', await page.textContent('#hint'));
  await browser.close();
})();
