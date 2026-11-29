// Entry point: load the data, start the game loop, expose a small test hook (window.__botf).
import { Game } from './game/game.js';

async function json(path) { const r = await fetch(path); if (!r.ok) throw new Error(`Could not load ${path} (${r.status})`); return r.json(); }

async function boot() {
  const status = document.getElementById('boot');
  try {
    const chapterFiles = await Promise.all(Array.from({ length: 10 }, (_, i) => json(`data/pages/ch${String(i + 1).padStart(2, '0')}.json`)));
    const [folds, dialogue, story, chapters, tracker] = await Promise.all([json('data/folds.json'), json('data/dialogue.json'), json('data/story.json'), json('data/chapters.json'), json('data/tracker.json').catch(() => ({ pages: {} }))]);
    const data = { pages: chapterFiles.flatMap((c) => c.pages), folds: folds.folds, dialogue, story, chapters: chapters.chapters, tracker: tracker.pages };
    let storage; try { storage = window.localStorage; storage.getItem('x'); } catch { storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }; }
    const game = new Game({ canvas: document.getElementById('view'), uiRoot: document.getElementById('ui'), data, storage });
    status.remove();
    let last = performance.now(), acc = 0, frames = 0;
    const loop = (now) => {
      const dt = (now - last) / 1000; last = now;
      const t0 = performance.now(); game.frame(dt); const ms = performance.now() - t0;
      game.frameMs.push(ms); if (game.frameMs.length > 120) game.frameMs.shift();
      acc += dt; frames++; if (acc >= 1) { game.fps = Math.round(frames / acc); acc = 0; frames = 0; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    window.__botf = {
      game, state: () => game.debugState(),
      step: (seconds, fps = 60) => { const n = Math.max(1, Math.round(seconds * fps)); for (let i = 0; i < n; i++) game.frame(1 / fps, i === n - 1); return game.debugState(); },
    };
  } catch (e) {
    status.innerHTML = `<div class="paper sheet"><h2>The Book could not open</h2><p>${String(e.message || e)}</p><p>This game needs a browser with WebGL2 (recent Chrome, Edge, Firefox or Safari on iPad/iPhone).</p></div>`;
    console.error(e);
    window.__botf = { error: String(e.message || e) };
  }
}
boot();
