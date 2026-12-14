// Port Haven's street plan. The harbour (and the pier) is on the south side
// (+z); the main street climbs north from the harbour to the plaza.
// Buildings face their street (yaw: the direction the door looks).
const E = Math.PI / 2, W = -Math.PI / 2, S = 0, N = Math.PI;

export const CITY_STREETS = [
  [[0, 74], [0, 19]],                       // Harbour Street
  [[-48, 30], [48, 30]],                    // Market Row
  [[-28, 30], [-28, -30]],                  // West Lane
  [[28, 30], [28, -30]],                    // East Lane
  [[-46, -16], [46, -16]],                  // Hill Road
  [[-28, 10], [-9, 10]], [[9, 10], [28, 10]], // plaza links
  [[0, 1], [0, -16]],                       // Town Hall walk
  [[0, -16], [0, -34]],                     // park path
  [[0, 64], [-22, 64]], [[0, 64], [24, 64]], // quay
];
export const PLAZA = { x: 0, z: 10, r: 9 };

// type → which building model; npc → who works there (see game/npcs.js)
export const CITY_LOTS = [
  { id: 'harbour', type: 'harbour', x: -11, z: 54, w: 9, d: 7, yaw: E, npc: 'odile' },
  { id: 'workshop', type: 'workshop', x: 12, z: 54, w: 10, d: 8, yaw: W, npc: 'rafi' },
  { id: 'warehouse', type: 'warehouse', x: 26, z: 56, w: 10, d: 8, yaw: W },
  { id: 'store', type: 'store', x: -14, z: 22, w: 10, d: 7, yaw: S, npc: 'mara' },
  { id: 'inn', type: 'inn', x: 14, z: 22, w: 10, d: 8, yaw: S, npc: 'lena' },
  { id: 'clinic', type: 'clinic', x: -15, z: 39, w: 9, d: 6, yaw: N, npc: 'ines' },
  { id: 'market', type: 'market', x: 15, z: 39, w: 12, d: 5, yaw: N, npc: 'tomas' },
  { id: 'hall', type: 'hall', x: 0, z: -7, w: 13, d: 9, yaw: S, npc: 'sela' },
  { id: 'institute', type: 'institute', x: -15, z: -5, w: 10, d: 8, yaw: S, npc: 'okafor' },
  { id: 'guild', type: 'guild', x: 15, z: -5, w: 10, d: 8, yaw: S, npc: 'bruno' },
  { id: 'apt1', type: 'apartment', x: -40, z: 18, w: 8, d: 11, yaw: E },
  { id: 'apt2', type: 'apartment', x: 40, z: 18, w: 8, d: 11, yaw: W },
  { id: 'apt3', type: 'apartment', x: -40, z: -2, w: 8, d: 10, yaw: E },
  { id: 'apt4', type: 'apartment', x: 40, z: -2, w: 8, d: 10, yaw: W },
  { id: 'house1', type: 'house', x: -38, z: -26, w: 7, d: 6, yaw: S },
  { id: 'house2', type: 'house', x: -16, z: -26, w: 7, d: 6, yaw: S },
  { id: 'house3', type: 'house', x: 16, z: -26, w: 7, d: 6, yaw: S },
  { id: 'house4', type: 'house', x: 38, z: -26, w: 7, d: 6, yaw: S },
  { id: 'house5', type: 'house', x: -38, z: 42, w: 7, d: 6, yaw: N },
  { id: 'house6', type: 'house', x: 38, z: 42, w: 7, d: 6, yaw: N },
  { id: 'lighthouse', type: 'lighthouse', x: -30, z: 62, w: 5, d: 5, yaw: E },
];
// park, fountain, benches, lamps and planters
export const CITY_PROPS = {
  lamps: [[3.5, 68], [-3.5, 58], [3.5, 46], [-3.5, 36], [6, 26], [-6, 26], [24, 32], [-24, 32], [31, 8], [-31, 8], [24, -13], [-24, -13], [3.5, -22], [-3.5, -30], [44, 32], [-44, 32]],
  benches: [[-6.5, 10, E], [6.5, 10, W], [0, 16.5, N], [-4, -30, E], [4, -30, W], [-20, 34, N]],
  planters: [[-9, 4], [9, 4], [-9, 16], [9, 16], [-10, -30], [10, -30], [-6, -36], [6, -36], [0, -40], [-32, 24], [32, 24], [-32, -8], [32, -8]],
  crates: [[19, 62], [21, 63], [-20, 62], [17, 47], [-4, 70]],
};

// where people stand: the counter in front of each workplace (2.6 m out
// from the door) plus idle spots for townsfolk and recruits
export function doorPoint(L, out = 2.6) {
  const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw);
  const dd = (L.yaw === E || L.yaw === W) ? L.w / 2 : L.d / 2;
  return { x: L.x + fx * (dd + out), z: L.z + fz * (dd + out), yaw: L.yaw };
}
export const CITY_WANDER = [[0, 60], [0, 40], [0, 24], [-6, 12], [6, 8], [-20, 30], [20, 30], [-28, 10], [28, 10], [-28, -16], [28, -16], [0, -24], [-12, 30], [12, 30], [-36, 30], [36, 30]];
