// UI icons: item icons are rendered from the actual low-poly 3D models so the
// interface matches the world; small glyphs are inline SVG.
import * as THREE from 'three';
import { itemGeometry } from '../models/items.js';
import { flatMaterial } from '../core/lowpoly.js';
import { dogModel, rabbitModel } from '../models/animals.js';
import { Campfire } from '../game/buildings.js';

import { NEW_ITEMS } from '../data/items.js';

// Icons are data URLs. Expansion items are rendered the first time an icon
// is asked for (dozens of items, most never seen in one session).
const store = {};
let lazyShoot = null;
const extra = new Map(); // id -> () => Object3D for non-item icons (buildings, NPCs…)
export const ICONS = new Proxy(store, {
  get(tg, k) {
    if (k in tg) return tg[k];
    if (typeof k !== 'string' || !lazyShoot) return undefined;
    if (NEW_ITEMS[k] || extra.has(k)) { lazyShoot(k); return tg[k]; }
    return undefined;
  },
});
// register a builder for an icon that is rendered on first use
export function iconSource(key, build, view, spin) { extra.set(key, { build, view, spin }); }

export function renderIcons(renderer) {
  const size = 128;
  const rt = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 1.6));
  const d = new THREE.DirectionalLight(0xffffff, 2.4); d.position.set(2, 4, 3); scene.add(d);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
  const buf = new Uint8Array(size * size * 4);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const prevTone = renderer.toneMapping;
  const prevClear = renderer.getClearColor(new THREE.Color()); const prevAlpha = renderer.getClearAlpha();
  renderer.toneMapping = THREE.NoToneMapping;

  const shoot = (obj, key, view = [1, 0.8, 1.4], spin = 0.6) => {
    scene.add(obj);
    obj.rotation.y = spin;
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const sph = box.getBoundingSphere(new THREE.Sphere());
    const dir = new THREE.Vector3(...view).normalize();
    const dist = sph.radius / Math.sin(THREE.MathUtils.degToRad(15)) * 1.02;
    cam.position.copy(sph.center).addScaledVector(dir, dist);
    cam.lookAt(sph.center);
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, size, size, buf);
    for (let y = 0; y < size; y++) {
      const src = (size - 1 - y) * size * 4;
      img.data.set(buf.subarray(src, src + size * 4), y * size * 4);
    }
    ctx.putImageData(img, 0, 0);
    ICONS[key] = canvas.toDataURL('image/png');
    scene.remove(obj);
  };

  for (const id of ['wood', 'stone', 'iron', 'coconut', 'raw_meat', 'cooked_meat', 'carrot', 'hide', 'herb', 'banana', 'berries', 'raw_fish', 'cooked_fish', 'stew', 'fish_stew', 'salve', 'armor']) {
    shoot(new THREE.Mesh(itemGeometry(id), flatMaterial()), id, [0.6, 1.0, 1.3], 0.5);
  }
  for (const id of ['axe', 'iron_axe', 'pickaxe', 'shovel', 'spear', 'sword', 'torch']) {
    const m = new THREE.Mesh(itemGeometry(id), flatMaterial());
    m.rotation.z = -0.75;
    const g = new THREE.Group(); g.add(m);
    shoot(g, id, [0.1, 0.25, 1.4], 0.2);
  }
  // campfire (lit)
  const fs = new THREE.Scene();
  const cf = new Campfire(fs, 0, 0, 0, 100);
  cf.group.parent.remove(cf.group);
  shoot(cf.group, 'campfire', [1, 1.0, 1.4], 0.4);
  // house icons (small preview built on demand)
  ICONS.dogFace = null;
  const dog = dogModel(); dog.collar.visible = true;
  shoot(dog.root, 'dog', [1.2, 0.5, 1.2], 0.2);
  const rab = rabbitModel(0xf4f1ea);
  shoot(rab.root, 'rabbit', [1.2, 0.5, 1.2], 0.2);
  // big backpack perk
  const bp = new THREE.Group();
  const bpm = new THREE.Mesh(itemGeometry('hide'), flatMaterial()); bpm.scale.set(1.2, 1.6, 1.2); bp.add(bpm);
  const bpw = new THREE.Mesh(itemGeometry('wood'), flatMaterial()); bpw.position.set(0, 0.35, 0.15); bpw.scale.setScalar(0.7); bp.add(bpw);
  shoot(bp, 'bigpack', [0.6, 1.0, 1.3], 0.5);
  ICONS._shoot = shoot;
  renderer.setRenderTarget(null);
  renderer.toneMapping = prevTone;
  renderer.setClearColor(prevClear, prevAlpha);
  lazyShoot = (id) => {
    const tone = renderer.toneMapping, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), target = renderer.getRenderTarget();
    renderer.toneMapping = THREE.NoToneMapping;
    try {
      const ex = extra.get(id);
      if (ex) shoot(ex.build(), id, ex.view || [1, 0.85, 1.25], ex.spin ?? 0.55);
      else {
        const m = new THREE.Mesh(itemGeometry(id), flatMaterial());
        const ic = NEW_ITEMS[id].ic || [];
        if (ic[0] === 'tool') {
          m.rotation.z = -0.75;
          const g = new THREE.Group(); g.add(m);
          shoot(g, id, [0.1, 0.25, 1.4], 0.2);
        } else shoot(m, id, [0.6, 1.0, 1.3], 0.5);
      }
    } catch (e) { store[id] = ''; console.warn('icon', id, e); }
    renderer.setRenderTarget(target);
    renderer.toneMapping = tone;
    renderer.setClearColor(cc, ca);
  };
  return ICONS;
}

export function shootObject(renderer, obj, key, view, spin) {
  // reuse shoot with renderer state handling
  const prevTone = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  ICONS._shoot(obj, key, view, spin);
  renderer.setRenderTarget(null);
  renderer.toneMapping = prevTone;
}

// ---------- SVG glyphs ----------
let uid = 0;
export function heartSVG(fill) {
  const id = 'hc' + (uid++);
  const p = 'M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.2 5.3 3.1 1.7-1.9 3.1-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z';
  return `<svg viewBox="0 0 24 24"><defs><clipPath id="${id}"><rect x="0" y="0" width="${(24 * fill).toFixed(2)}" height="24"/></clipPath></defs>
  <path d="${p}" fill="rgba(20,10,10,.55)" stroke="#3a0d0d" stroke-width="1.6"/>
  <path d="${p}" fill="#ff4d5e" clip-path="url(#${id})"/>
  <path d="M7 7.2c-1.2.3-2 1.4-1.9 2.6" stroke="#ffd0d4" stroke-width="1.6" fill="none" stroke-linecap="round" clip-path="url(#${id})"/></svg>`;
}
export function foodSVG(fill) {
  const id = 'fc' + (uid++);
  const p = 'M14.5 3.5c3.6 0 6 2.6 6 5.8 0 3.4-2.8 5.6-6 5.6-.9 0-1.6-.1-2.3-.4l-3.4 3.4c.4 1.1-.1 2.5-1.3 2.9-1.3.4-2.6-.5-2.6-1.8-1.3 0-2.2-1.3-1.8-2.6.4-1.2 1.8-1.7 2.9-1.3l3.4-3.4c-.3-.7-.4-1.4-.4-2.3 0-3.3 2.2-5.9 5.5-5.9z';
  return `<svg viewBox="0 0 24 24"><defs><clipPath id="${id}"><rect x="0" y="0" width="${(24 * fill).toFixed(2)}" height="24"/></clipPath></defs>
  <path d="${p}" fill="rgba(20,10,0,.5)" stroke="#3a220a" stroke-width="1.5"/>
  <path d="${p}" fill="#d9894a" clip-path="url(#${id})"/>
  <path d="M14.5 5.8c1.8.2 3.4 1.5 3.6 3.4" stroke="#ffd2a0" stroke-width="1.5" fill="none" stroke-linecap="round" clip-path="url(#${id})"/></svg>`;
}
const S = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="#fff8ec" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
export const GLYPH = {
  book: S('<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5"/><path d="M9 7h6"/>'),
  people: S('<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0112 0"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.5A5 5 0 0121 20"/>'),
  coin: S('<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10h4a1.5 1.5 0 010 3h-3a1.5 1.5 0 000 3h4"/>'),
  drop: S('<path d="M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z"/>'),
  thermo: S('<path d="M10 14V5a2 2 0 014 0v9a4 4 0 11-4 0z"/>'),
  bolt: S('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
  leaf: S('<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l8-8"/>'),
  star: S('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
  flask: S('<path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"/>'),
  sword: S('<path d="M14 4h6v6L9 21l-6-6z"/><path d="M5 13l6 6"/>'),
  dive: S('<path d="M4 9h16v4a3 3 0 01-3 3h-2l-3-3-3 3H7a3 3 0 01-3-3z"/><path d="M12 16v5"/>'),
  seed: S('<path d="M12 21v-8"/><path d="M12 13c0-4 3-7 7-7 0 4-3 7-7 7z"/><path d="M12 15c0-3-2-5-6-5 0 3 2 5 6 5z"/>'),
  craft: S('<path d="M14 6l4 4-9 9-4-4z"/><path d="M13 3l8 8"/><path d="M4 20l2-2"/>'),
  bag: S('<path d="M6 8h12l1 12H5z"/><path d="M9 8V6a3 3 0 016 0v2"/><path d="M9 13h6"/>'),
  menu: S('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  map: S('<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>'),
  jump: S('<path d="M12 19V6"/><path d="M6 11l6-6 6 6"/>'),
  sun: S('<circle cx="12" cy="12" r="4.5" fill="#ffc65c" stroke="#ffc65c"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="#ffc65c"/>'),
  moon: S('<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" fill="#cfe0ff" stroke="#cfe0ff"/>'),
  hand: S('<path d="M7 12V6.5a1.5 1.5 0 013 0V11M10 10V4.5a1.5 1.5 0 013 0V11M13 10.5V5.5a1.5 1.5 0 013 0V12M16 9.5a1.5 1.5 0 013 0V14c0 4-3 7-7 7s-5.5-2-7-4.5L3.5 13a1.5 1.5 0 012.5-1.6L7 13"/>', 'stroke="#4a2a0c"'),
  fist: S('<path d="M7 10V7a1.6 1.6 0 013.2 0v3M10.2 9V6a1.6 1.6 0 013.2 0v3M13.4 9V6.6a1.6 1.6 0 013.2 0V10M16.6 10a1.6 1.6 0 013.2 0v3c0 4.4-3 8-7.6 8C8 21 5 18 5 14v-2.5a1.8 1.8 0 012-1.5"/>', 'stroke="#4a2a0c"'),
  bed: S('<path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 00-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>', 'stroke="#4a2a0c"'),
  up: S('<path d="M12 20V8M6 13l6-6 6 6M5 4h14"/>', 'stroke="#4a2a0c"'),
  search: S('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>', 'stroke="#4a2a0c"'),
  stop: S('<rect x="6" y="6" width="12" height="12" rx="2"/>', 'stroke="#fff8ec"'),
  leave: S('<path d="M15 4h4v16h-4M10 17l-5-5 5-5M5 12h11"/>'),
  check: S('<path d="M5 12l5 5 9-10"/>', 'stroke="#4a2a0c"'),
  close: S('<path d="M6 6l12 12M18 6L6 18"/>'),
  rotate: S('<path d="M20 11a8 8 0 10-2.3 6.3M20 4v7h-7"/>'),
  chest: S('<path d="M4 10h16v9H4z"/><path d="M4 10a8 5 0 0116 0"/><path d="M11 12h2v3h-2z"/>', 'stroke="#4a2a0c"'),
  pot: S('<path d="M5 11h14l-1.5 8h-11z"/><path d="M3 11h18"/><path d="M9 7c0-1.5 1-1.5 1-3M13 7c0-1.5 1-1.5 1-3"/>', 'stroke="#4a2a0c"'),
  compass: S('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
  save: S('<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>'),
  gear: S('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'),
  trophy: S('<path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 20h8"/>'),
  swim: S('<path d="M3 17c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0"/><circle cx="15" cy="6" r="2"/><path d="M5 13l5-4 3 3 3-1"/>'),
};
