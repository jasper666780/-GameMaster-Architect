// The Book itself: covers, spine, and 500 individually built pages (visible as layered edges).
// The current page's surface is y = 0 on the right-hand side (x -80..80); the spine runs along z at SPINE_X.
// Read pages are stacked on the left. Unlocked pages show gilded edges and chapter tabs: the physical progress view.
import { Mesh } from '../render/mesh.js';
import { makeRng } from '../core/rng.js';
import { hex } from '../world/colours.js';
import { shade, mix } from '../core/math.js';
import { HX, HZ } from '../world/builder.js';
import { SPINE_X } from '../game/pageturn.js';

export const PAGE_T = 0.09;            // thickness of one page
export const TOTAL = 500;
const COVER_T = 2.4, OVER = 4;          // cover thickness and overhang
const CH_COL = ['#8fc46a', '#3f9a62', '#3f7fc0', '#bfe0f0', '#e8b830', '#b8503a', '#8a5ac8', '#3a3a8a', '#e0442a', '#c8a0d8'].map(hex);

export function bookLayout(current) {
  const right = TOTAL - current + 1, left = current - 1;        // pages under the current page / already turned
  const bottom = -right * PAGE_T;                               // top of the back cover
  return { right, left, bottom, leftTop: bottom + left * PAGE_T, rightX0: SPINE_X + 2, rightX1: HX + 0.6, leftX0: SPINE_X - (HX * 2 + 2.6), leftX1: SPINE_X - 2 };
}

export function buildBook({ current = 1, unlocked = new Set([1]) } = {}) {
  const m = new Mesh(); const rng = makeRng('the-book'); const L = bookLayout(current);
  const cover = hex('#7a2a2a'), coverDark = shade(cover, 0.75), gold = hex('#e8c04a'), cream = hex('#f6efdc'), cream2 = hex('#ece2c6');
  const z0 = -HZ - 0.6, z1 = HZ + 0.6;
  // ---- covers (thick cloth-bound cardstock) ----
  m.setPaper('cardstock');
  const back = L.bottom - COVER_T / 2;
  m.box([(L.rightX0 + L.rightX1) / 2 + OVER / 2, back, 0], [L.rightX1 - L.rightX0 + OVER + 2, COVER_T, z1 - z0 + OVER * 2], cover, { top: shade(cover, 1.05) });
  m.box([(L.leftX0 + L.leftX1) / 2 - OVER / 2, back, 0], [L.leftX1 - L.leftX0 + OVER + 2, COVER_T, z1 - z0 + OVER * 2], cover, { top: shade(cover, 1.05) });
  // Gold-foil corner pieces and an embossed border on the outside of the covers.
  m.setPaper('foil');
  for (const sx of [L.rightX1 + OVER - 2, L.leftX0 - OVER + 2]) for (const sz of [z0 - OVER + 2, z1 + OVER - 2]) m.box([sx, back - COVER_T / 2 - 0.06, sz], [4, 0.12, 4], gold);
  // ---- spine: a huge rounded spine with raised bands ----
  m.setPaper('cardstock');
  for (let i = 0; i < 10; i++) {
    const a0 = Math.PI + (i / 10) * Math.PI, a1 = Math.PI + ((i + 1) / 10) * Math.PI, r = 4;
    const xA = SPINE_X + Math.cos(a0) * r, xB = SPINE_X + Math.cos(a1) * r, yA = L.bottom - COVER_T + Math.sin(a0) * 3, yB = L.bottom - COVER_T + Math.sin(a1) * 3;
    m.quad([xA, yA, z0 - OVER], [xB, yB, z0 - OVER], [xB, yB, z1 + OVER], [xA, yA, z1 + OVER], i % 2 ? cover : coverDark);
  }
  for (let b = 0; b < 6; b++) { const z = z0 - OVER + 6 + b * ((z1 - z0 + 2 * OVER - 12) / 5); m.box([SPINE_X, L.bottom - COVER_T - 2.2, z], [8.4, 1.2, 1.4], shade(cover, 0.9)); }
  // ---- the page stacks: every page is its own sheet edge ----
  const sheetEdge = (n, x0, x1, y, side) => {
    const ch = Math.ceil(n / 50) - 1, un = unlocked.has(n);
    const jitter = (rng.next() - 0.5) * 0.5;
    let c = n % 2 ? cream : cream2;
    if (un) c = mix(c, gold, 0.55);                           // gilded edge: unlocked
    if (n % 50 === 1) c = mix(c, CH_COL[ch], 0.6);           // chapter opening page edge
    const xo = side > 0 ? x1 + jitter : x0 - jitter, yb = y - PAGE_T, yt = y;
    m.setPaper('rice');
    // Outer fore-edge strip and the two head/tail edges, slightly uneven like real paper.
    if (side > 0) m.quad([xo, yb, z0], [xo, yb, z1], [xo, yt, z1], [xo, yt, z0], c);
    else m.quad([xo, yb, z1], [xo, yb, z0], [xo, yt, z0], [xo, yt, z1], c);
    const xa = side > 0 ? x0 : xo, xb = side > 0 ? xo : x1;
    m.quad([xa, yb, z1], [xb, yb, z1], [xb, yt, z1], [xa, yt, z1], shade(c, 0.94));
    m.quad([xb, yb, z0], [xa, yb, z0], [xa, yt, z0], [xb, yt, z0], shade(c, 0.9));
  };
  for (let i = 0; i < L.right; i++) sheetEdge(current + i, L.rightX0, L.rightX1, -i * PAGE_T, +1);
  for (let i = 0; i < L.left; i++) sheetEdge(current - 1 - i, L.leftX0, L.leftX1, L.leftTop - i * PAGE_T, -1);
  // Top surface of the left stack (the last read page, showing faint printed text lines).
  m.setPaper('rice');
  if (L.left > 0) { m.quad([L.leftX0, L.leftTop, z1], [L.leftX1, L.leftTop, z1], [L.leftX1, L.leftTop, z0], [L.leftX0, L.leftTop, z0], cream);
    m.setPaper('newsprint'); for (let r = 0; r < 18; r++) { const z = z0 + 8 + r * 5; m.quad([L.leftX0 + 14, L.leftTop + 0.02, z + 0.6], [L.leftX1 - 14 - (r % 4) * 9, L.leftTop + 0.02, z + 0.6], [L.leftX1 - 14 - (r % 4) * 9, L.leftTop + 0.02, z], [L.leftX0 + 14, L.leftTop + 0.02, z], hex('#d8cfb8')); } }
  // ---- chapter tabs (paper ribbons sticking out of the fore-edge) and a ribbon bookmark at the current page ----
  m.setPaper('crepe');
  for (let c = 0; c < 10; c++) {
    const n = c * 50 + 1; const onRight = n >= current;
    const i = onRight ? n - current : current - 1 - n; const y = onRight ? -i * PAGE_T : L.leftTop - i * PAGE_T;
    const x = onRight ? L.rightX1 : L.leftX0, dir = onRight ? 1 : -1, z = z0 + 6 + c * ((z1 - z0 - 12) / 9);
    const col = unlocked.has(n) ? CH_COL[c] : shade(CH_COL[c], 0.55);
    m.quad([x, y - 0.05, z - 1.8], [x + dir * 3.5, y - 0.05, z - 1.6], [x + dir * 3.5, y - 0.05, z + 1.6], [x, y - 0.05, z + 1.8], col);
  }
  const rib = hex('#c8352e');
  m.quad([SPINE_X + 1, 0.05, z0 + 20], [SPINE_X + 3, 0.05, z0 + 20], [SPINE_X + 3, -6, z0 - 8], [SPINE_X + 1, -6, z0 - 8], rib);
  return { mesh: m, layout: L };
}

// The current page's surface (blank paper with a printed page number and margin), drawn under the world.
export function buildPageSurface(current, chapterColour) {
  const m = new Mesh(); m.setPaper('rice');
  const c = hex('#f6efdc'), x0 = SPINE_X + 2, x1 = HX + 0.6, z0 = -HZ - 0.6, z1 = HZ + 0.6;
  m.quad([x0, -0.02, z1], [x1, -0.02, z1], [x1, -0.02, z0], [x0, -0.02, z0], c);
  // Margin rule and a large printed page number in the corner.
  m.setPaper('newsprint'); const ink = chapterColour || hex('#b8a888');
  m.quad([x1 - 1.2, -0.01, z1 - 0.4], [x1 - 0.6, -0.01, z1 - 0.4], [x1 - 0.6, -0.01, z0 + 0.4], [x1 - 1.2, -0.01, z0 + 0.4], ink);
  return m;
}
