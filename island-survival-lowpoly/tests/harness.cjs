// Shared Playwright harness: launches Chromium with a software GPU, loads the
// built single-file game and collects console errors.
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');

const GAME = 'file://' + path.resolve(__dirname, '../dist/index.html');
const OUT = path.resolve(__dirname, '../docs/screenshots');
fs.mkdirSync(OUT, { recursive: true });

async function launch({ device, viewport = { width: 1280, height: 800 }, scale = 1 } = {}) {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctxOpts = device ? { ...devices[device] } : { viewport, deviceScaleFactor: scale };
  const context = await browser.newContext(ctxOpts);
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  await page.goto(GAME);
  await page.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 90000 });
  return { browser, context, page, errors };
}

async function shot(page, name) {
  const file = path.join(OUT, name + '.png');
  await page.screenshot({ path: file });
  return file;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
// let a few real frames render (software GL is slow)
async function frames(page, n = 3) {
  for (let i = 0; i < n; i++) await page.evaluate(() => new Promise(r => requestAnimationFrame(() => r())));
}

module.exports = { launch, shot, sleep, frames, OUT };
