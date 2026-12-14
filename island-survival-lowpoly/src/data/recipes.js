// Expansion recipes. Fields beyond the original { id, cat, cost, kind }:
//   out   item produced when it differs from the recipe id (alternative recipes)
//   n     how many are produced (default 1)
//   near  'fire'  — needs a burning campfire within reach (smelting, kilns)
//   sys   only listed once that game system exists (e.g. 'farming')
//   need  research/flag id that unlocks it (checked through game.recipeUnlocked)
export const MATERIAL_RECIPES = [
  { id: 'rope', cat: 'materials', cost: { fiber: 2 }, kind: 'item' },
  { id: 'hay', cat: 'materials', cost: { fiber: 3 }, n: 2, kind: 'item', sys: 'ranch' },
  { id: 'plank', cat: 'materials', cost: { wood: 3 }, n: 2, kind: 'item' },
  { id: 'cloth', cat: 'materials', cost: { fiber: 4 }, kind: 'item' },
  { id: 'cloth_cotton', out: 'cloth', cat: 'materials', cost: { cotton: 2 }, n: 2, kind: 'item' },
  { id: 'sailcloth', cat: 'materials', cost: { cloth: 3, rope: 1 }, kind: 'item' },
  { id: 'charcoal', cat: 'materials', cost: { wood: 3 }, n: 2, near: 'fire', kind: 'item' },
  { id: 'brick', cat: 'materials', cost: { clay: 2 }, near: 'fire', kind: 'item' },
  { id: 'glass', cat: 'materials', cost: { sand: 3, charcoal: 1 }, near: 'fire', kind: 'item' },
  { id: 'steel', cat: 'materials', cost: { iron: 2, charcoal: 2 }, near: 'fire', kind: 'item' },
  { id: 'gears', cat: 'materials', cost: { iron: 1, copper: 1 }, kind: 'item' },
  { id: 'gears_scrap', out: 'gears', cat: 'materials', cost: { scrap: 3 }, kind: 'item' },
  { id: 'salt', cat: 'materials', cost: { water: 2 }, near: 'fire', kind: 'item' },
  { id: 'steel_bulk', out: 'steel', cat: 'materials', cost: { iron: 3, charcoal: 2 }, n: 2, near: 'forge', need: 'steelworks', kind: 'item' },
  { id: 'cloth_wool', out: 'cloth', cat: 'materials', cost: { wool: 2 }, n: 3, near: 'loom', sys: 'ranch', kind: 'item' },
  { id: 'sailcloth_loom', out: 'sailcloth', cat: 'materials', cost: { cloth: 2, rope: 1 }, near: 'loom', kind: 'item' },
];

export const TOOL_RECIPES = [
  { id: 'copper_axe', cat: 'tools', cost: { copper: 3, wood: 2 }, kind: 'item' },
  { id: 'copper_pickaxe', cat: 'tools', cost: { copper: 3, wood: 2 }, kind: 'item' },
  { id: 'iron_pickaxe', cat: 'tools', cost: { iron: 3, wood: 2 }, kind: 'item' },
  { id: 'steel_axe', cat: 'tools', cost: { steel: 2, plank: 1, rope: 1 }, kind: 'item' },
  { id: 'steel_pickaxe', cat: 'tools', cost: { steel: 3, plank: 1 }, kind: 'item' },
  { id: 'fishing_rod', cat: 'tools', cost: { wood: 2, rope: 2 }, kind: 'item' },
  { id: 'lantern', cat: 'tools', cost: { glass: 1, copper: 2, resin: 1 }, kind: 'item' },
  { id: 'spyglass', cat: 'tools', cost: { glass: 2, copper: 2 }, kind: 'item' },
  { id: 'compass', cat: 'tools', cost: { iron: 1, glass: 1, copper: 1 }, kind: 'item' },
  { id: 'watering_can', cat: 'tools', cost: { copper: 2 }, sys: 'farming', kind: 'item' },
  { id: 'fine_rod', cat: 'tools', cost: { plank: 2, rope: 2, copper: 1 }, near: 'workbench', kind: 'item' },
];

export const WEAPON_RECIPES = [
  { id: 'steel_sword', cat: 'weapons', cost: { steel: 3, plank: 1 }, kind: 'item' },
  { id: 'chain_armor', cat: 'weapons', cost: { iron: 4, rope: 2 }, kind: 'item' },
  { id: 'steel_armor', cat: 'weapons', cost: { steel: 4, hide: 2 }, kind: 'item' },
  { id: 'iron_sword', cat: 'weapons', cost: { iron: 3, plank: 1 }, near: 'forge', kind: 'item' },
  { id: 'relic_blade', cat: 'weapons', cost: { relic: 4, steel: 2, crystal: 1 }, need: 'relicSmith', near: 'forge', kind: 'item' },
  { id: 'relic_pickaxe', cat: 'tools', cost: { relic: 3, steel: 2 }, need: 'relicSmith', near: 'forge', kind: 'item' },
  { id: 'relic_axe', cat: 'tools', cost: { relic: 3, steel: 2 }, need: 'relicSmith', near: 'forge', kind: 'item' },
  { id: 'relic_armor', cat: 'weapons', cost: { relic: 5, steel: 3, crystal: 2 }, need: 'relicSmith', near: 'forge', kind: 'item' },
];

export const GEAR_RECIPES = [
  { id: 'bandage', cat: 'survival', cost: { cloth: 1, herb: 1 }, n: 2, kind: 'item' },
  { id: 'antidote', cat: 'survival', cost: { herb: 2, mushroom: 1 }, kind: 'item' },
  { id: 'medicine', cat: 'survival', cost: { herb: 3, moonflower: 1 }, kind: 'item' },
  { id: 'water_boil', out: 'water', cat: 'survival', cost: { coconut: 1 }, n: 2, near: 'fire', kind: 'item' },
  { id: 'diving_mask', cat: 'gear', cost: { glass: 1, hide: 1, rope: 1 }, sys: 'diving', kind: 'item' },
  { id: 'fins', cat: 'gear', cost: { hide: 2, rope: 1 }, sys: 'diving', kind: 'item' },
  { id: 'air_tank', cat: 'gear', cost: { copper: 4, iron: 2, gears: 1 }, sys: 'diving', kind: 'item' },
  { id: 'deep_suit', cat: 'gear', cost: { steel: 2, cloth: 4, glass: 1 }, sys: 'diving', kind: 'item' },
  { id: 'warm_coat', cat: 'gear', cost: { hide: 3, cloth: 2 }, sys: 'needs', kind: 'item' },
  { id: 'wool_coat', cat: 'gear', cost: { wool: 4, cloth: 2 }, near: 'loom', sys: 'needs', kind: 'item' },
  { id: 'sun_hat', cat: 'gear', cost: { fiber: 6 }, sys: 'needs', kind: 'item' },
  { id: 'rain_cloak', cat: 'gear', cost: { cloth: 2, resin: 1 }, sys: 'needs', kind: 'item' },
];

// items whose use lands with a later system: shops and recipes hide them until it exists
export const ITEM_SYS = {
  watering_can: 'farming', hay: 'ranch', compost: 'farming', golden_seed: 'farming',
  diving_mask: 'diving', fins: 'diving', air_tank: 'diving', deep_suit: 'diving',
  warm_coat: 'needs', sun_hat: 'needs', rain_cloak: 'needs', wool_coat: 'needs',
  // crops and animal products that only farms and pens produce
  potato: 'farming', wheat: 'farming', corn: 'farming', tomato: 'farming', pumpkin: 'farming', rice: 'farming', melon: 'farming', cotton: 'farming',
  wool: 'ranch', feast: 'cooking',
  chicken_crate: 'ranch', goat_crate: 'ranch', sheep_crate: 'ranch', cow_crate: 'ranch', golden_pumpkin: 'farming',
};
