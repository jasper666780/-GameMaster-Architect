// Opens the game in a headless browser. Needs Playwright.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
exports.open = async (opts = {}) => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: 1280, height: 720 }, ...opts }), p = await c.newPage(); const errors = [];
  p.on('pageerror', (e) => errors.push(e.stack)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); }); await p.addInitScript({ path: path.join(__dirname, 'filled.js') }); await p.route(/googleapis|gstatic/, (r) => r.abort()); await p.goto(`http://localhost:${srv.address().port}/`); try { await p.waitForSelector('#titlebtns button', { timeout: 20000 }); } catch (e) { console.error('The game did not start.', errors); await b.close(); srv.close(); process.exit(1); } return { p, errors, close: async () => { await b.close(); srv.close(); } };
};
