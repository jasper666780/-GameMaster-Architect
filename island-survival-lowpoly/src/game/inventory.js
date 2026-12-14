// Items, the backpack and crafting recipes. The design document's rules are
// kept: 10 slots, one item type per slot, max 20 per slot. The upgrade adds
// more items, tools and recipes, and a crafted Big Backpack (15 slots).
import { NEW_ITEMS, BASE_VALUES, BASE_SPOIL, BASE_FOOD_EXTRA } from '../data/items.js';
import { MATERIAL_RECIPES, TOOL_RECIPES, WEAPON_RECIPES, GEAR_RECIPES } from '../data/recipes.js';

export const SLOT_COUNT = 10;
export const BIG_SLOTS = 15;
export const MAX_SLOTS = 25;      // big backpack 15, explorer pack 20, expedition pack 25
export const STACK_MAX = 20;

// tool: behaviour category (several items can share one), tier: better wins
export const ITEMS = {
  wood: { stack: STACK_MAX, cat: 'res' },
  stone: { stack: STACK_MAX, cat: 'res' },
  iron: { stack: STACK_MAX, cat: 'res' },
  hide: { stack: STACK_MAX, cat: 'res' },
  herb: { stack: STACK_MAX, cat: 'res' },
  coconut: { stack: STACK_MAX, cat: 'food', food: { hunger: 0.5, hp: 0.5 } },
  banana: { stack: STACK_MAX, cat: 'food', food: { hunger: 1, hp: 0 } },
  berries: { stack: STACK_MAX, cat: 'food', food: { hunger: 0.5, hp: 0.25 } },
  carrot: { stack: STACK_MAX, cat: 'food', food: { hunger: 0.5, hp: 0 } },
  raw_meat: { stack: STACK_MAX, cat: 'food', food: { hunger: 0.5, hp: -0.5 } },
  cooked_meat: { stack: STACK_MAX, cat: 'food', food: { hunger: 1.5, hp: 0 } },
  raw_fish: { stack: STACK_MAX, cat: 'food', food: { hunger: 0.5, hp: -0.25 } },
  cooked_fish: { stack: STACK_MAX, cat: 'food', food: { hunger: 1.5, hp: 0.5 } },
  stew: { stack: STACK_MAX, cat: 'food', food: { hunger: 4, hp: 1 } },
  fish_stew: { stack: STACK_MAX, cat: 'food', food: { hunger: 3.5, hp: 1.5 } },
  salve: { stack: STACK_MAX, cat: 'food', food: { hunger: 0, hp: 1.5 }, med: true },
  axe: { stack: 1, tool: 'axe', dur: 100, tier: 1, cat: 'tool' },
  iron_axe: { stack: 1, tool: 'axe', dur: 250, tier: 2, cat: 'tool' },
  pickaxe: { stack: 1, tool: 'pickaxe', dur: 120, tier: 1, cat: 'tool' },
  shovel: { stack: 1, tool: 'shovel', dur: 100, tier: 1, cat: 'tool' },
  spear: { stack: 1, tool: 'spear', dur: 120, tier: 1, cat: 'tool' },
  sword: { stack: 1, tool: 'sword', dur: 200, tier: 2, cat: 'tool' },
  torch: { stack: 1, tool: 'torch', dur: 240, tier: 1, cat: 'tool' },
  armor: { stack: 1, dur: 40, wear: true, cat: 'gear', gear: 'armor' },
};
// the expansion's items (materials, crops, dishes, tiered tools, gear, keys…)
Object.assign(ITEMS, NEW_ITEMS);
for (const [id, v] of Object.entries(BASE_VALUES)) if (ITEMS[id]) ITEMS[id].value = v;
for (const [id, d] of Object.entries(BASE_SPOIL)) if (ITEMS[id]) ITEMS[id].spoil = d;
for (const [id, f] of Object.entries(BASE_FOOD_EXTRA)) if (ITEMS[id]) ITEMS[id].food = { ...ITEMS[id].food, ...f };
// damage reduction of worn armour (the original hide armour blocks a quarter heart)
export const ARMOR_BLOCK = { chain_armor: 0.4, steel_armor: 0.55, relic_armor: 0.7 };
// strongest weapon first; everything here can be swung at animals and enemies
export const WEAPON_ORDER = ['relic_blade', 'steel_sword', 'iron_sword', 'sword', 'relic_axe', 'steel_axe', 'iron_axe', 'copper_axe', 'spear', 'axe'];

export const RECIPES = [
  { id: 'axe', cat: 'tools', cost: { stone: 3, wood: 2 }, kind: 'item' },
  { id: 'shovel', cat: 'tools', cost: { stone: 2, wood: 1 }, kind: 'item' },
  { id: 'pickaxe', cat: 'tools', cost: { stone: 4, wood: 2 }, kind: 'item' },
  { id: 'iron_axe', cat: 'tools', cost: { iron: 2, wood: 2, stone: 1 }, kind: 'item' },
  { id: 'torch', cat: 'tools', cost: { wood: 2, coconut: 1 }, kind: 'item' },
  { id: 'spear', cat: 'weapons', cost: { wood: 3, stone: 1 }, kind: 'item' },
  { id: 'sword', cat: 'weapons', cost: { iron: 2, wood: 1 }, kind: 'item' },
  { id: 'armor', cat: 'weapons', cost: { hide: 3, wood: 1 }, kind: 'item' },
  { id: 'salve', cat: 'survival', cost: { herb: 3 }, kind: 'item' },
  { id: 'bigpack', cat: 'survival', cost: { hide: 3, wood: 2 }, kind: 'perk' },
  { id: 'campfire', cat: 'build', cost: { wood: 5 }, kind: 'place' },
  { id: 'chest', cat: 'build', cost: { wood: 6, stone: 2 }, kind: 'place' },
  { id: 'fence', cat: 'build', cost: { wood: 3 }, kind: 'place' },
  { id: 'tiki', cat: 'build', cost: { wood: 3, coconut: 1 }, kind: 'place' },
  { id: 'house', cat: 'build', cost: { stone: 10, iron: 3, wood: 10 }, kind: 'place' },
  { id: 'houseUp', cat: 'build', cost: { stone: 5, wood: 5, iron: 1 }, kind: 'upgrade' },
];
RECIPES.push(...TOOL_RECIPES, ...WEAPON_RECIPES, ...GEAR_RECIPES, ...MATERIAL_RECIPES);
// the house and buildings stay last
RECIPES.sort((a, b) => (a.cat === 'build') - (b.cat === 'build'));
export const RECIPE_CATS = ['tools', 'weapons', 'survival', 'gear', 'materials', 'build'];

// Cooking at a burning campfire. Raw meat and fish cook instantly in batches
// (design doc); stews need a cooking pot hung over the fire.
export const COOKING = [
  { id: 'cooked_meat', from: { raw_meat: 1 }, batch: true },
  { id: 'cooked_fish', from: { raw_fish: 1 }, batch: true },
  { id: 'stew', from: { raw_meat: 1, carrot: 1, coconut: 1 }, pot: true },
  { id: 'fish_stew', from: { raw_fish: 1, banana: 1, berries: 1 }, pot: true },
];
export const POT_COST = { iron: 1, stone: 2 };

export class Inventory {
  constructor(size = SLOT_COUNT) {
    this.size = size;
    this.slots = new Array(size).fill(null); // {id, count, dur?}
    this.onChange = null;
  }
  changed() { if (this.onChange) this.onChange(); }

  setSize(n) {
    if (n <= this.size) return;
    while (this.slots.length < n) this.slots.push(null);
    this.size = n;
    this.changed();
  }

  count(id) { return this.slots.reduce((n, s) => n + (s && s.id === id ? s.count : 0), 0); }
  has(cost) { return Object.entries(cost).every(([id, n]) => this.count(id) >= n); }

  // How many of `id` could be added right now.
  room(id) {
    const st = ITEMS[id].stack;
    let r = 0;
    for (const s of this.slots) {
      if (!s) r += st;
      else if (s.id === id && st > 1) r += st - s.count;
    }
    return r;
  }

  // Add items; returns how many could NOT be added. Perishable stacks keep an
  // average age (in days) so fresh food mixed into an old stack lasts longer.
  add(id, n = 1, dur = null, age = 0) {
    const def = ITEMS[id];
    if (!def) return n;
    let left = n;
    if (def.stack > 1) {
      for (const s of this.slots) {
        if (left <= 0) break;
        if (s && s.id === id && s.count < def.stack) {
          const k = Math.min(left, def.stack - s.count);
          if (def.spoil) s.age = ((s.age || 0) * s.count + (age || 0) * k) / (s.count + k);
          s.count += k; left -= k;
        }
      }
    }
    for (let i = 0; i < this.slots.length && left > 0; i++) {
      if (!this.slots[i]) {
        const k = Math.min(left, def.stack);
        this.slots[i] = { id, count: k };
        if (def.dur) this.slots[i].dur = dur ?? def.dur;
        if (def.spoil) this.slots[i].age = age || 0;
        left -= k;
      }
    }
    if (left !== n) this.changed();
    return left;
  }

  remove(id, n = 1) {
    let left = n;
    for (let i = this.slots.length - 1; i >= 0 && left > 0; i--) {
      const s = this.slots[i];
      if (s && s.id === id) {
        const k = Math.min(left, s.count);
        s.count -= k; left -= k;
        if (s.count <= 0) this.slots[i] = null;
      }
    }
    this.changed();
    return n - left;
  }

  pay(cost) {
    if (!this.has(cost)) return false;
    for (const [id, n] of Object.entries(cost)) this.remove(id, n);
    return true;
  }

  // Best slot holding a tool of this category (higher tier, then durability).
  toolSlot(tool) {
    let best = -1;
    this.slots.forEach((s, i) => {
      if (!s || ITEMS[s.id].tool !== tool) return;
      if (best < 0) { best = i; return; }
      const b = this.slots[best], ta = ITEMS[s.id].tier || 1, tb = ITEMS[b.id].tier || 1;
      if (ta > tb || (ta === tb && s.dur > b.dur)) best = i;
    });
    return best;
  }
  findSlot(id) { return this.slots.findIndex(s => s && s.id === id); }

  // Use 1 durability on the item in slot i; returns true if it broke.
  wear(i, amount = 1) {
    const s = this.slots[i];
    if (!s || s.dur == null) return false;
    s.dur -= amount;
    if (s.dur <= 0) { this.slots[i] = null; this.changed(); return true; }
    this.changed();
    return false;
  }

  serialize() { return this.slots.map(s => (s ? { ...s } : null)); }
  restore(arr, size) {
    const n = Math.max(SLOT_COUNT, Math.min(MAX_SLOTS, size || (arr ? arr.length : 0) || SLOT_COUNT));
    this.size = n;
    this.slots = new Array(n).fill(null);
    (arr || []).slice(0, n).forEach((s, i) => {
      if (s && ITEMS[s.id]) this.slots[i] = { id: s.id, count: Math.max(1, Math.min(s.count | 0 || 1, ITEMS[s.id].stack)), ...(s.dur != null ? { dur: s.dur } : {}), ...(ITEMS[s.id].spoil ? { age: +s.age || 0 } : {}) };
    });
    this.changed();
  }
}
