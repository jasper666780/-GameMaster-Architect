// Entry point: boot the game and make sure a failure never leaves a silent
// black screen — any startup error is shown on the loading screen.
import { Game } from './game/game.js';

function showFatal(err) {
  console.error(err);
  const box = document.getElementById('ld-text');
  const msg = (navigator.language || '').startsWith('zh')
    ? '启动失败：你的浏览器可能不支持 WebGL。请尝试更新浏览器或开启硬件加速。'
    : 'Could not start: your browser may not support WebGL. Try updating it or enabling hardware acceleration.';
  if (box) box.textContent = msg;
  else document.body.insertAdjacentHTML('beforeend', `<p style="position:fixed;inset:auto 0 40%;text-align:center;color:#fff;font:16px system-ui">${msg}</p>`);
}

try {
  const game = new Game();
  game.boot().catch(showFatal);
} catch (err) {
  showFatal(err);
}
