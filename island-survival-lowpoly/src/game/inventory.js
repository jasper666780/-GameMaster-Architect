// Items, the 10-slot backpack and crafting recipes — straight from the design
// document (设定): 10 slots, one item type per slot, max 20 per slot.
export const SLOT_COUNT = 10;
export const STACK_MAX = 20;

export const ITEMS = {
  wood: { stack: STACK_MAX },
  stone: { stack: STACK_MAX },
  iron: { stack: STACK_MAX },
  coconut: { stack: STACK_MAX, food: { hunger: 0.5, hp: 0.5 } },
  raw_meat: { stack: STACK_MAX, food: { hunger: 0.5, hp: -0.5 } },
  cooked_meat: { stack: STACK_MAX, food: { hunger: 1.5, hp: 0 } },
  carrot: { stack: STACK_MAX, food: { hunger: 0.5, hp: 0 } },
  axe: { stack: 1, tool: 'axe', dur: 100 },
  shovel: { stack: 1, tool: 'shovel', dur: 100 },
  sword: { stack: 1, tool: 'sword', dur: 200 },
};

export const RECIPES = [
  { id: 'axe', cost: { stone: 3, wood: 2 }, kind: 'item' },
  { id: 'shovel', cost: { stone: 2, wood: 1 }, kind: 'item' },
  { id: 'sword', cost: { iron: 2, wood: 1 }, kind: 'item' },
  { id: 'campfire', cost: { wood: 5 }, kind: 'place' },
  { id: 'house', cost: { stone: 10, iron: 3, wood: 10 }, kind: 'place' },
  { id: 'houseUp', cost: { stone: 5, wood: 5, iron: 1 }, kind: 'upgrade' },
];

export class Inventory {
  constructor() {
    this.slots = new Array(SLOT_COUNT).fill(null); // {id, count, dur?}
    this.onChange = null;
  }
  changed() { if (this.onChange) this.onChange(); }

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

  // Add items; returns how many could NOT be added.
  add(id, n = 1, dur = null) {
    const def = ITEMS[id];
    let left = n;
    if (def.stack > 1) {
      for (const s of this.slots) {
        if (left <= 0) break;
        if (s && s.id === id && s.count < def.stack) {
          const k = Math.min(left, def.stack - s.count);
          s.count += k; left -= k;
        }
      }
    }
    for (let i = 0; i < this.slots.length && left > 0; i++) {
      if (!this.slots[i]) {
        const k = Math.min(left, def.stack);
        this.slots[i] = { id, count: k };
        if (def.dur) this.slots[i].dur = dur ?? def.dur;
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

  // Find the best tool slot of a type (highest durability).
  toolSlot(tool) {
    let best = -1;
    this.slots.forEach((s, i) => { if (s && ITEMS[s.id].tool === tool && (best < 0 || s.dur > this.slots[best].dur)) best = i; });
    return best;
  }

  // Use 1 durability on the tool in slot i; returns true if it broke.
  wear(i) {
    const s = this.slots[i];
    if (!s || s.dur == null) return false;
    s.dur -= 1;
    if (s.dur <= 0) { this.slots[i] = null; this.changed(); return true; }
    this.changed();
    return false;
  }

  serialize() { return this.slots.map(s => (s ? { ...s } : null)); }
  restore(arr) {
    this.slots = new Array(SLOT_COUNT).fill(null);
    (arr || []).slice(0, SLOT_COUNT).forEach((s, i) => {
      if (s && ITEMS[s.id]) this.slots[i] = { id: s.id, count: Math.min(s.count, ITEMS[s.id].stack), ...(s.dur != null ? { dur: s.dur } : {}) };
    });
    this.changed();
  }
}
