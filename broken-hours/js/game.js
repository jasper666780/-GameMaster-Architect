'use strict';
// Ties everything together: renderer, places, villagers, scenes, saving and the main loop.
let Lost = null, W, Fx, Coin, Snd, Input_;
const MOODS = {
  village: { a: '#4aa8ee', b: '#ffe6c2', fog: '#cfe9ee', sun: '#fff0cf', si: 2.5, h1: '#bfe3ff', h2: '#8a9a5a', hi: 1.15, song: 'woods', far: 230 },
  hollow: { a: '#3f8fb8', b: '#cdeed8', fog: '#a6dcd2', sun: '#ffe9d0', si: 2.0, h1: '#b6e8ee', h2: '#6b7fa8', hi: 1.25, song: 'hollow', far: 170 },
  temple: { a: '#5a9fdc', b: '#ffd49a', fog: '#f2dcb6', sun: '#ffd9a0', si: 2.6, h1: '#cfe0f5', h2: '#a08a5a', hi: 1.1, song: 'temple', far: 230 },
  murk: { a: '#3a3468', b: '#a47fc0', fog: '#7d6aa6', sun: '#e6cfff', si: 1.9, h1: '#a79be0', h2: '#4f4870', hi: 1.3, song: 'boss', far: 200 },
  clear: { a: '#45a7ee', b: '#e4f6ff', fog: '#cdeefa', sun: '#fff4d8', si: 2.5, h1: '#cdeaff', h2: '#7a8aa0', hi: 1.2, song: 'calm', far: 260 },
  memory: { a: '#e8a75a', b: '#fff0c6', fog: '#ffe2ab', sun: '#ffe2a0', si: 2.3, h1: '#ffeccb', h2: '#c99a5a', hi: 1.3, song: 'calm', far: 160 },
ferns: { a: '#ff8f52', b: '#ffe2a6', fog: '#ffd6a0', sun: '#ffe2ae', si: 2.4, h1: '#ffe8c8', h2: '#7a9a4a', hi: 1.2, song: 'wilds', far: 260 },
  w_nests: { a: '#ff9f66', b: '#fff0b8', fog: '#f8dca4', sun: '#ffeab8', si: 2.4, h1: '#fff0cf', h2: '#5f9a5a', hi: 1.2, song: 'wilds', far: 240 },
  w_lagoon: { a: '#f58a6a', b: '#ffe6bd', fog: '#ffdcb8', sun: '#ffe0b0', si: 2.3, h1: '#d8f4f4', h2: '#6fae9a', hi: 1.25, song: 'lagoon', far: 230 },
  cave: { a: '#c4604a', b: '#ffbe7a', fog: '#e89a68', sun: '#ffc890', si: 2.1, h1: '#ffd0a8', h2: '#8a5a50', hi: 1.3, song: 'temple', far: 170 },
  lava: { a: '#5a2438', b: '#ff8a4a', fog: '#b85a48', sun: '#ffd0a0', si: 2.1, h1: '#ffb898', h2: '#7a3f44', hi: 1.35, song: 'grumble', far: 220 },
  cool: { a: '#ff9a68', b: '#ffeec4', fog: '#f4cfae', sun: '#fff0cc', si: 2.4, h1: '#ffeedd', h2: '#8a7a70', hi: 1.25, song: 'calm', far: 260 },
  snowdrop: { a: '#5f86cf', b: '#f3d9ea', fog: '#dbe4f7', sun: '#ffe9d6', si: 1.9, h1: '#dfe9ff', h2: '#8a9cc8', hi: 1.3, song: 'snow', far: 210 },
  f_hill: { a: '#5b90dc', b: '#e9f1ff', fog: '#dde9fb', sun: '#fff1dc', si: 2, h1: '#e4eeff', h2: '#8fa4cf', hi: 1.3, song: 'snow', far: 260 },
  f_lake: { a: '#4a78c4', b: '#cfeaf8', fog: '#cfe3f5', sun: '#eef6ff', si: 1.9, h1: '#d9efff', h2: '#7f9cc4', hi: 1.3, song: 'lagoon', far: 220 },
  clock: { a: '#3f5296', b: '#d6c6ee', fog: '#c3cbea', sun: '#ffe6c4', si: 1.8, h1: '#d9dcff', h2: '#7f86b8', hi: 1.35, song: 'tick', far: 200 },
  whale: { a: '#1f2f66', b: '#8fb0dc', fog: '#8ea9d4', sun: '#dcecff', si: 1.7, h1: '#cfe0ff', h2: '#5f78ac', hi: 1.4, song: 'whale', far: 170 },
  dawn: { a: '#7fa8ea', b: '#ffe3c8', fog: '#f0e4ea', sun: '#fff0d0', si: 2.1, h1: '#f0eeff', h2: '#93a4cc', hi: 1.3, song: 'snow', far: 230 },
  sands: { a: '#4fb0e8', b: '#fff0c4', fog: '#fbe3ae', sun: '#fff2c4', si: 2.4, h1: '#fff3d4', h2: '#c99a5a', hi: 1.3, song: 'wilds', far: 220 },
  bazaar: { a: '#2f86d8', b: '#bfe3f0', fog: '#dfe0cc', sun: '#fff0d0', si: 1.9, h1: '#dcecff', h2: '#a07a88', hi: 1.05, song: 'bazaar', far: 230 },
  s_glass: { a: '#2f86d8', b: '#c8e4ea', fog: '#e0ddc4', sun: '#fff0d0', si: 1.9, h1: '#dcecff', h2: '#a07a88', hi: 1.05, song: 'sifting', far: 230 },
  s_pyramid: { a: '#4a78c8', b: '#f0d4b8', fog: '#e4ccac', sun: '#ffe6c0', si: 1.9, h1: '#e0e0ff', h2: '#a07488', hi: 1.05, song: 'bazaar', far: 250 },
  oasis: { a: '#3fa8dc', b: '#e8f6d0', fog: '#d8ecc8', sun: '#fff2c8', si: 2.2, h1: '#e4fbf0', h2: '#8aa860', hi: 1.25, song: 'lagoon', far: 210 },
  tomb: { a: '#0d0a1c', b: '#1c1630', fog: '#120e22', sun: '#b0a4f0', si: 1.1, h1: '#a8a4ec', h2: '#7a6490', hi: 1.5, song: 'tomb', far: 74, near: 14 },
  gilded: { a: '#4a2c14', b: '#d99a4a', fog: '#8a5a2c', sun: '#ffe2a0', si: 2.1, h1: '#ffe6b4', h2: '#a87840', hi: 1.35, song: 'calm', far: 120, near: 20 },
  cog: { a: '#6a4a88', b: '#f0a888', fog: '#d0988c', sun: '#ffdcb8', si: 1.9, h1: '#ecd8ff', h2: '#8a5a70', hi: 1.1, song: 'cog', far: 200 },
  storm: { a: '#a87848', b: '#d9a868', fog: '#cf9f62', sun: '#ffe0b0', si: 1.5, h1: '#ffe2b8', h2: '#a8784a', hi: 1.15, song: 'cog', far: 19, near: 6 },
  gears: { a: '#2a1826', b: '#6a4038', fog: '#4a2c30', sun: '#ffdca8', si: 2, h1: '#ffd9b0', h2: '#7a5048', hi: 1.25, song: 'cog', far: 90, near: 20 },
  sunny: { a: '#2f8ade', b: '#c8e8f0', fog: '#e2e2cc', sun: '#fff2d8', si: 1.9, h1: '#e0f0ff', h2: '#a07a88', hi: 1.1, song: 'calm', far: 230 },
  future: { a: '#241a4a', b: '#7a6cc0', fog: '#5a5296', sun: '#c8d8ff', si: 1.7, h1: '#b8c0ff', h2: '#4a4478', hi: 1.3, song: 'tick', far: 150 },
  lantern: { a: '#1f1f52', b: '#8a6fc4', fog: '#5d5aa2', sun: '#e8dcff', si: 1.9, h1: '#c4c8ff', h2: '#6a5a8c', hi: 1.45, song: 'station', far: 190 },
  lantern2: { a: '#2c3f8c', b: '#f0a8b8', fog: '#8f86c4', sun: '#fff0dc', si: 2.2, h1: '#dce0ff', h2: '#8a7498', hi: 1.4, song: 'station', far: 220 },
  u_city: { a: '#241a58', b: '#b06ac0', fog: '#6a58a8', sun: '#ffe0f4', si: 1.9, h1: '#ccc4ff', h2: '#6a5490', hi: 1.45, song: 'city', far: 190 },
  u_garden: { a: '#24406a', b: '#8fd0b0', fog: '#5a8a98', sun: '#f4ffe0', si: 2.1, h1: '#d4f4f0', h2: '#5a7a64', hi: 1.45, song: 'hollow', far: 170 },
  u_train: { a: '#1a1c50', b: '#ff8a7a', fog: '#7a5c98', sun: '#ffd8c0', si: 2.1, h1: '#d8d0ff', h2: '#8a5a80', hi: 1.45, song: 'rails', far: 170 },
  u_hall: { a: '#16244e', b: '#7ab4dc', fog: '#4a74a8', sun: '#e4f4ff', si: 1.8, h1: '#cfe8ff', h2: '#5a74a0', hi: 1.4, song: 'glasshall', far: 130 },
  dusk: { a: '#120f36', b: '#5a4a9c', fog: '#3a3474', sun: '#dcd4ff', si: 1.9, h1: '#c0c0ff', h2: '#5a5088', hi: 1.45, song: 'shadow', far: 150 },
  dusk2: { a: '#1c0f3c', b: '#7a3f8c', fog: '#4a2f70', sun: '#ffd4f0', si: 1.9, h1: '#d4bcff', h2: '#66487c', hi: 1.4, song: 'shadow', far: 150 },
  dusk3: { a: '#16183e', b: '#6a78b4', fog: '#454c88', sun: '#e4e8ff', si: 1.7, h1: '#c4ccff', h2: '#565c88', hi: 1.35, song: 'calm', far: 160 },
  dusk4: { a: '#04030c', b: '#0c0a1e', fog: '#080716', sun: '#8a90e0', si: 0.75, h1: '#6a70c0', h2: '#2a2850', hi: 0.8, song: 'shadow', far: 70, near: 12 },
  homegold: { a: '#5a4aa8', b: '#ffc98a', fog: '#c49ab8', sun: '#fff0c8', si: 2.4, h1: '#fff0dc', h2: '#9a7a90', hi: 1.4, song: 'calm', far: 230 },
  lab: { a: '#0c1414', b: '#2a5a4a', fog: '#1c3a34', sun: '#b0ffd8', si: 1.5, h1: '#a0e8c8', h2: '#3a4a50', hi: 1.3, song: 'tomb', far: 90, near: 14 },
  l_hall: { a: '#0e2020', b: '#2f6a5c', fog: '#1f4640', sun: '#d4ffe8', si: 1.7, h1: '#a8e8d0', h2: '#3f5558', hi: 1.45, song: 'lab', far: 100, near: 16 },
  l_potion: { a: '#1c1838', b: '#6a4a8c', fog: '#443468', sun: '#ffe4ff', si: 1.8, h1: '#ccc0ff', h2: '#4f4a6c', hi: 1.45, song: 'potion', far: 110, near: 20 },
  l_pipes: { a: '#0c1f34', b: '#2f7a98', fog: '#235670', sun: '#dcf6ff', si: 1.8, h1: '#b0e4ff', h2: '#3c5a6c', hi: 1.45, song: 'pipes', far: 120, near: 20 },
  l_back: { a: '#241a18', b: '#a8744a', fog: '#6a4c3c', sun: '#fff0d0', si: 1.9, h1: '#ffe4c0', h2: '#6a5548', hi: 1.4, song: 'backwards', far: 130, near: 22 },
  l_secret: { a: '#0c2018', b: '#3f8a68', fog: '#2a5a48', sun: '#e4ffe0', si: 1.6, h1: '#c0f4d8', h2: '#4a6a54', hi: 1.4, song: 'hollow', far: 80, near: 12 },
  clockroom: { a: '#140c24', b: '#4a2f6c', fog: '#33244c', sun: '#ffe0c8', si: 1.8, h1: '#d4c0ff', h2: '#4f4460', hi: 1.45, song: 'final', far: 130, near: 24 },
  clock2: { a: '#24102c', b: '#8a3f6c', fog: '#58305a', sun: '#ffdcc0', si: 1.9, h1: '#f0c4ff', h2: '#5f4660', hi: 1.45, song: 'final2', far: 130, near: 24 },
  clock3: { a: '#2c1a14', b: '#d98a3f', fog: '#8a5a34', sun: '#fff0c0', si: 2, h1: '#ffe4b0', h2: '#7a5a50', hi: 1.45, song: 'final2', far: 140, near: 26 },
  goldroom: { a: '#5a3a1c', b: '#ffd58a', fog: '#d9a45c', sun: '#fff0d0', si: 1.6, h1: '#ffeed6', h2: '#a8845a', hi: 1.15, song: 'reunion', far: 170, near: 30 },
  pipewater: { a: '#1f8fc0', b: '#1c6f98', fog: '#2583ac', sun: '#d8f8ff', si: 1.8, h1: '#b8f0ff', h2: '#3f8aa8', hi: 1.55, song: 'pipes', far: 62, near: 6 },
  skyhub: { a: '#17154a', b: '#a05c9c', fog: '#6d4c92', sun: '#ffe6cc', si: 2.1, h1: '#cfc4ff', h2: '#6a5a92', hi: 1.45, song: 'stars', far: 260, near: 60 },
  starsteps: { a: '#0e1244', b: '#5a6cc4', fog: '#46549c', sun: '#fff0d4', si: 2.1, h1: '#c4d0ff', h2: '#5a5e9c', hi: 1.45, song: 'stars', far: 260, near: 60 },
  castle7: { a: '#261446', b: '#d0708a', fog: '#8a5488', sun: '#ffdcb8', si: 2.1, h1: '#e4c8ff', h2: '#7a5a88', hi: 1.45, song: 'castle', far: 260, near: 60 },
  storm7: { a: '#14305c', b: '#7ab8dc', fog: '#5a8cb8', sun: '#eef8ff', si: 2, h1: '#d0ecff', h2: '#5f7ca4', hi: 1.45, song: 'storm', far: 230, near: 50 },
  secret7: { a: '#0c2440', b: '#5cb0a4', fog: '#3f7c88', sun: '#fff0d0', si: 2, h1: '#c4f4ec', h2: '#5a7a88', hi: 1.45, song: 'stars', far: 240, near: 50 },
  nightfall: { a: '#0a0a30', b: '#3c3a98', fog: '#29296c', sun: '#ffe8d0', si: 2.1, h1: '#c4c8ff', h2: '#5c5a98', hi: 1.5, song: 'night', far: 170, near: 40 },
  night2: { a: '#24242c', b: '#74747e', fog: '#4c4c56', sun: '#ffffff', si: 2, h1: '#d8d8e0', h2: '#6a6a74', hi: 1.5, song: 'night', far: 170, near: 40 },
  night3: { a: '#050514', b: '#20204c', fog: '#14143a', sun: '#d4d8ff', si: 1.7, h1: '#a8acf0', h2: '#4c4c88', hi: 1.45, song: 'night', far: 130, near: 30 },
  night4: { a: '#2a2460', b: '#c87a8c', fog: '#6a5490', sun: '#ffe4b8', si: 2.1, h1: '#ffdce8', h2: '#7a6a98', hi: 1.45, song: 'calm', far: 200, near: 40 },
  firstday: { a: '#6a5cc0', b: '#ffa08c', fog: '#e08ca0', sun: '#ffe0b0', si: 2.2, h1: '#ffe0e4', h2: '#a87a98', hi: 1.4, song: 'reunion', far: 260, near: 60 },
  morning7: { a: '#5aa0ec', b: '#ffd890', fog: '#ffdca8', sun: '#fff0c4', si: 2.4, h1: '#fff0dc', h2: '#a88f80', hi: 1.3, song: 'reunion', far: 280, near: 60 },
  sunnysky: { a: '#3f9cee', b: '#fff0c8', fog: '#d8eef4', sun: '#fff2cc', si: 2.5, h1: '#d4ecff', h2: '#9a9a80', hi: 1.25, song: 'encore', far: 300, near: 70 },
  sunrise: { a: '#5f8fe0', b: '#ffcf8a', fog: '#ffdcb0', sun: '#ffe8b8', si: 2.4, h1: '#fff0dc', h2: '#a89a70', hi: 1.25, song: 'reunion', far: 260 },
  party: { a: '#2a2f78', b: '#ff9f7a', fog: '#c88a98', sun: '#ffd8b0', si: 1.6, h1: '#ffdce8', h2: '#7a7088', hi: 1.15, song: 'party', far: 230 },
  mwoods: { a: '#120c3a', b: '#6a3fa8', fog: '#46308a', sun: '#e8dcff', si: 2.1, h1: '#d0c4ff', h2: '#5f5494', hi: 1.5, song: 'mwoods', far: 240, near: 50 },
  m1_isle: { a: '#120c3a', b: '#5a48b0', fog: '#3c3488', sun: '#e8dcff', si: 2.1, h1: '#d0c4ff', h2: '#5f5494', hi: 1.5, song: 'mwoods', far: 240, near: 50 },
  m1_bridge: { a: '#1a0c38', b: '#8a3f98', fog: '#583078', sun: '#ffe0f4', si: 2.1, h1: '#d0c4ff', h2: '#5f5494', hi: 1.5, song: 'mwoods', far: 240, near: 50 },
  m1_tree: { a: '#0c1238', b: '#3f7a9c', fog: '#304f84', sun: '#dcf4ff', si: 2.1, h1: '#d0c4ff', h2: '#5f5494', hi: 1.5, song: 'mwoods', far: 240, near: 50 },
  m1_teeth: { a: '#1c0e34', b: '#a04a7c', fog: '#643468', sun: '#ffe4e4', si: 2.1, h1: '#d0c4ff', h2: '#5f5494', hi: 1.5, song: 'mwoods', far: 240, near: 50 },
  m1_ring: { a: '#140a34', b: '#7a3fae', fog: '#4a2c80', sun: '#f0dcff', si: 2.1, h1: '#d0c4ff', h2: '#5f5494', hi: 1.5, song: 'mwoods', far: 240, near: 50 },
  m1_last: { a: '#0e1040', b: '#4f5cc4', fog: '#38408c', sun: '#e4e8ff', si: 2.1, h1: '#d0c4ff', h2: '#5f5494', hi: 1.5, song: 'mwoods', far: 240, near: 50 },
  mwilds: { a: '#180c34', b: '#a8468c', fog: '#58285c', sun: '#ffe0d0', si: 2.1, h1: '#e8c4f0', h2: '#8a4a5c', hi: 1.55, song: 'mwilds', far: 230, near: 50 },
  m2_isle: { a: '#180c34', b: '#b04a74', fog: '#5e2a54', sun: '#ffe0d0', si: 2.1, h1: '#e8c4f0', h2: '#8a4a5c', hi: 1.55, song: 'mwilds', far: 230, near: 50 },
  m2_throat: { a: '#240a28', b: '#d8543c', fog: '#742c3c', sun: '#ffd8b8', si: 2.1, h1: '#f0c4d0', h2: '#a8503c', hi: 1.55, song: 'mwilds', far: 200, near: 40 },
  m2_rim: { a: '#160c3c', b: '#8a48b4', fog: '#4c2c74', sun: '#ffe4e0', si: 2.1, h1: '#dcc8f8', h2: '#7a4a6c', hi: 1.55, song: 'mwilds', far: 230, near: 50 },
  m2_run: { a: '#260a24', b: '#e0603c', fog: '#7c303c', sun: '#ffd8b8', si: 2.1, h1: '#f0c4d0', h2: '#a8503c', hi: 1.55, song: 'mwilds', far: 210, near: 45 },
  m2_ring: { a: '#160c34', b: '#a04490', fog: '#522a64', sun: '#ffe4e0', si: 2.1, h1: '#dcc8f8', h2: '#7a4a6c', hi: 1.55, song: 'mwilds', far: 230, near: 50 },
  m2_last: { a: '#120e40', b: '#6c54c8', fog: '#40368c', sun: '#ece4ff', si: 2.1, h1: '#dcc8f8', h2: '#6a4a7c', hi: 1.55, song: 'mwilds', far: 240, near: 50 },
  m2_arena: { a: '#1a0828', b: '#b04458', fog: '#5a2648', sun: '#ffe0cc', si: 2.05, h1: '#f0c8dc', h2: '#8a4854', hi: 1.55, song: 'mgrumble', far: 190, near: 40 },
  m1_arena: { a: '#0c0828', b: '#5a3aa0', fog: '#33266c', sun: '#ece0ff', si: 2, h1: '#ccc0ff', h2: '#574c8c', hi: 1.5, song: 'mboss', far: 190, near: 40 },
  mfrozen: { a: '#0c1244', b: '#6a62cc', fog: '#333a86', sun: '#e8e8ff', si: 2.05, h1: '#ccd4ff', h2: '#5a5aa4', hi: 1.55, song: 'mfrozen', far: 220, near: 50 },
  m3_pond: { a: '#0c1244', b: '#5a6ad0', fog: '#2f4088', sun: '#e4ecff', si: 2.05, h1: '#c4d8ff', h2: '#4a64a4', hi: 1.55, song: 'mfrozen', far: 210, near: 45 },
  m3_tower: { a: '#120e40', b: '#7a58c4', fog: '#3e3480', sun: '#f0e4ff', si: 2.05, h1: '#d4ccff', h2: '#64549c', hi: 1.55, song: 'mfrozen', far: 220, near: 50 },
  m3_slope: { a: '#0a1040', b: '#7c70dc', fog: '#4048a0', sun: '#eceaff', si: 2.1, h1: '#d0dcff', h2: '#6064b0', hi: 1.6, song: 'mfrozen', far: 240, near: 50 },
  m3_ring: { a: '#120e44', b: '#6858c8', fog: '#363284', sun: '#eae4ff', si: 2.05, h1: '#d0ccff', h2: '#5c54a4', hi: 1.55, song: 'mfrozen', far: 220, near: 50 },
  m3_last: { a: '#0a0e40', b: '#5c74d8', fog: '#303e90', sun: '#e4ecff', si: 2.05, h1: '#c8d8ff', h2: '#5460a8', hi: 1.55, song: 'mfrozen', far: 240, near: 50 },
  m3_arena: { a: '#0c0e3c', b: '#5a54b8', fog: '#2e2e74', sun: '#e4e4ff', si: 2, h1: '#ccd0ff', h2: '#50509c', hi: 1.55, song: 'mwhale', far: 180, near: 40 },
  msands: { a: '#170d42', b: '#c0607c', fog: '#5e3470', sun: '#ffe4cc', si: 2.1, h1: '#e4ccff', h2: '#84507c', hi: 1.5, song: 'msands', far: 230, near: 50 },
  m4_road: { a: '#1a0c40', b: '#c8586c', fog: '#663264', sun: '#ffdcc0', si: 2.1, h1: '#e8c8f4', h2: '#8a4c70', hi: 1.5, song: 'msands', far: 220, near: 50 },
  m4_glass: { a: '#140c48', b: '#9a54b0', fog: '#4c2f7c', sun: '#ffe8d8', si: 2.1, h1: '#dcccff', h2: '#7a509c', hi: 1.55, song: 'msands', far: 220, near: 50 },
  m4_fly: { a: '#22103c', b: '#e07a64', fog: '#7a3e60', sun: '#ffd8b0', si: 2.1, h1: '#f0c8e4', h2: '#94546c', hi: 1.5, song: 'msands', far: 240, near: 55 },
  m4_ring: { a: '#180e44', b: '#b45a88', fog: '#583474', sun: '#ffe4d0', si: 2.1, h1: '#e0ccff', h2: '#805080', hi: 1.5, song: 'msands', far: 220, near: 50 },
  m4_last: { a: '#100c42', b: '#7a58c4', fog: '#403488', sun: '#f4e8ff', si: 2.1, h1: '#d8ccff', h2: '#66509c', hi: 1.55, song: 'msands', far: 240, near: 50 },
  mfuture: { a: '#160a44', b: '#c04a9c', fog: '#57307c', sun: '#f4dcff', si: 2.1, h1: '#dcc4ff', h2: '#6a509c', hi: 1.5, song: 'mfuture', far: 230, near: 50 },
  m5_ave: { a: '#1a0a40', b: '#d04a84', fog: '#603070', sun: '#ffe0f0', si: 2.1, h1: '#e4c4f8', h2: '#744c90', hi: 1.5, song: 'mfuture', far: 220, near: 50 },
  m5_train: { a: '#0e0a48', b: '#8a4ac8', fog: '#46308a', sun: '#ece0ff', si: 2.1, h1: '#d4c8ff', h2: '#5c509c', hi: 1.55, song: 'mfuture', far: 250, near: 60 },
  m5_train2: { a: '#200c44', b: '#e0586c', fog: '#6c3070', sun: '#ffe0d4', si: 2.1, h1: '#ecc8f0', h2: '#84507c', hi: 1.5, song: 'mfuture', far: 250, near: 60 },
  m5_hall: { a: '#0a1048', b: '#3a7ac8', fog: '#2c4488', sun: '#e0f0ff', si: 2.1, h1: '#c4d8ff', h2: '#4c609c', hi: 1.55, song: 'mfuture', far: 220, near: 50 },
  m5_ring: { a: '#180a44', b: '#b84aa8', fog: '#54307c', sun: '#f8dcff', si: 2.1, h1: '#dcc8ff', h2: '#6c509c', hi: 1.5, song: 'mfuture', far: 220, near: 50 },
  m5_last: { a: '#0c0a44', b: '#6a5ad0', fog: '#3a348c', sun: '#ece4ff', si: 2.1, h1: '#d0ccff', h2: '#5a549c', hi: 1.55, song: 'mfuture', far: 250, near: 50 },
  m5_arena: { a: '#12083c', b: '#a0409c', fog: '#4a2a78', sun: '#f4dcff', si: 2.1, h1: '#dcc4ff', h2: '#664c98', hi: 1.55, song: 'mdusk', far: 210, near: 45 },
  mdusk2: { a: '#240a3c', b: '#d04a78', fog: '#622a68', sun: '#ffdce8', si: 2, h1: '#e8c0f0', h2: '#784880', hi: 1.5, song: 'mdusk', far: 200, near: 45 },
  mdusk3: { a: '#141640', b: '#6a78b4', fog: '#404888', sun: '#e4e8ff', si: 1.9, h1: '#c8ccff', h2: '#565c94', hi: 1.45, song: 'calm', far: 200, near: 45 },
  mdusk4: { a: '#06051c', b: '#2a2a7c', fog: '#181848', sun: '#b4bcff', si: 1.4, h1: '#949cf0', h2: '#3c3a7c', hi: 1.2, song: 'mdusk', far: 150, near: 30 },
  mlab: { a: '#07142e', b: '#2f8f8c', fog: '#1f4c60', sun: '#dcfff4', si: 2.1, h1: '#b8f0e4', h2: '#456c88', hi: 1.5, song: 'mlab', far: 220, near: 50 },
  m6_falls: { a: '#1a0c3c', b: '#8a4aa8', fog: '#4a3074', sun: '#f4e0ff', si: 2.1, h1: '#dcc8ff', h2: '#5c548c', hi: 1.5, song: 'mlab', far: 220, near: 50 },
  m6_echo: { a: '#081c30', b: '#2f9c7c', fog: '#1f5458', sun: '#e4fff0', si: 2.1, h1: '#b8f4dc', h2: '#446c78', hi: 1.55, song: 'mlab', far: 220, near: 50 },
  m6_pipe: { a: '#1c0a38', b: '#6a3ab0', fog: '#3a2a70', sun: '#ece0ff', si: 2.1, h1: '#ccc4ff', h2: '#50508c', hi: 1.5, song: 'mlab', far: 220, near: 50 },
  m6_ring: { a: '#0a1838', b: '#2f7ca0', fog: '#22486c', sun: '#e0f8ff', si: 2.1, h1: '#b8e4f8', h2: '#46608c', hi: 1.5, song: 'mlab', far: 220, near: 50 },
  m6_last: { a: '#140a40', b: '#5a7ad0', fog: '#343c84', sun: '#ece8ff', si: 2.1, h1: '#ccd0ff', h2: '#54589c', hi: 1.55, song: 'mlab', far: 250, near: 50 },
  m6_arena: { a: '#0a1030', b: '#3a7c94', fog: '#254468', sun: '#e4f8ff', si: 2.1, h1: '#bcdcf8', h2: '#4a5c8c', hi: 1.55, song: 'mcoat', far: 210, near: 45 },
  m6_arena2: { a: '#0c1a4c', b: '#3a5cc8', fog: '#2a3c84', sun: '#dce8ff', si: 2, h1: '#bcccff', h2: '#48589c', hi: 1.5, song: 'mcoat', far: 200, near: 45 },
  m6_arena3: { a: '#280a38', b: '#c84a88', fog: '#5c2a6c', sun: '#ffdcf0', si: 2, h1: '#f0c0ec', h2: '#74488c', hi: 1.5, song: 'mcoat', far: 200, near: 45 },
  m6_calm: { a: '#1a1848', b: '#8a84c8', fog: '#54508c', sun: '#f0ecff', si: 1.9, h1: '#d4d0ff', h2: '#605c94', hi: 1.45, song: 'calm', far: 200, near: 45 },
  mhour: { a: '#0c0830', b: '#5a3f9c', fog: '#30266c', sun: '#ece4ff', si: 2.1, h1: '#cfc4ff', h2: '#56508c', hi: 1.55, song: 'mhour', far: 240, near: 50 },
  m7_mid: { a: '#0a0a38', b: '#8a4a9c', fog: '#3f2f74', sun: '#ffe8dc', si: 2.1, h1: '#dcc8ff', h2: '#5c5490', hi: 1.55, song: 'mhour', far: 240, near: 50 },
  m7_arena: { a: '#0a0830', b: '#4a3a9c', fog: '#2c2468', sun: '#f4ecff', si: 2.2, h1: '#d4ccff', h2: '#5c548c', hi: 1.6, song: 'msix', far: 240, near: 55 },
  m7_cloak: { a: '#06061c', b: '#3f2470', fog: '#1f1850', sun: '#e4dcff', si: 2.2, h1: '#c4bcff', h2: '#54508c', hi: 1.6, song: 'mlong', far: 230, near: 50 },
  m7_calm: { a: '#1c1850', b: '#c88aa8', fog: '#6a5898', sun: '#fff0dc', si: 2, h1: '#ffe0f0', h2: '#6c6498', hi: 1.5, song: 'calm', far: 240, near: 50 },
  m4_arena: { a: '#180c3a', b: '#b05878', fog: '#54305e', sun: '#ffe2c8', si: 2.05, h1: '#e8ccf4', h2: '#80506c', hi: 1.5, song: 'mcog', far: 190, near: 40 },
  icy: { a: '#3f8fd0', b: '#2a6fae', fog: '#3a86bd', sun: '#d8f4ff', si: 1.8, h1: '#c4ecff', h2: '#4a86b4', hi: 1.6, song: 'lagoon', far: 48, near: 5 },
  deep: { a: '#0c1c3c', b: '#14305a', fog: '#122a50', sun: '#9fc4f0', si: 0.9, h1: '#6f96cf', h2: '#24406c', hi: 1.1, song: 'whale', far: 24, near: 3 },
  under: { a: '#2f9fb8', b: '#1f7f98', fog: '#2b93a8', sun: '#c8fff4', si: 1.7, h1: '#a8f4f0', h2: '#3f8f8a', hi: 1.5, song: 'lagoon', far: 42, near: 4 },
  frost: { a: '#7fb4e8', b: '#f2f8ff', fog: '#dcebfa', sun: '#f4f8ff', si: 2.0, h1: '#dceaff', h2: '#8fa4c4', hi: 1.3, song: 'calm', far: 170 },
};

for (const k of ['l_hall', 'l_potion', 'l_pipes', 'l_back']) for (const n of [1, 2]) { const m = MOODS[k], up = (c, f) => '#' + new T.Color(c).lerp(new T.Color('#fff2d0'), f * n).getHexString(); MOODS[k + '_' + n] = { ...m, a: up(m.a, 0.08), b: up(m.b, 0.12), fog: up(m.fog, 0.1), h2: up(m.h2, 0.1), si: m.si + n * 0.25, hi: m.hi + n * 0.05, far: m.far + n * 15 }; } // every tube you free makes the lab a little brighter

class Npc {
  constructor(id, home, g) { this.id = id; const big = CAST[id].big, c = big ? { root: new T.Group(), body: new T.Group(), wings: [] } : makeCritter(CAST[id]); this.m = c; const [x, z, yaw] = home; this.p = { x, y: landHeight(x, z), z }; this.yaw = this.base = yaw; this.t = Math.random() * 9; this.sh = blob(0.5); this.sh.visible = !big; g.add(c.root, this.sh); this.a = null; }
  act(k, d) { this.a = { k, d, t: 0 }; } go(x, z) { this.to = { x, z }; } put(x, z, y) { this.to = null; this.p = { x, z, y: y ?? landHeight(x, z) }; }
  update(dt) {
    this.m.root.visible = !this.buried; if (this.buried) { this.sh.visible = false; return; } this.sh.visible = !CAST[this.id].big; if (this.stuck && !this.shell) { const s = CAST[this.id].s || 1; this.shell = new T.Mesh(new T.IcosahedronGeometry(1, 1), ICE); this.shell.scale.set(0.75 * s, 1.05 * s, 0.75 * s); this.shell.renderOrder = 3; this.m.root.parent.add(this.shell); } if (this.shell) this.shell.visible = !!this.stuck && this.id !== 'tock';
    if (this.stuck) { const p = this.p; this.yaw = this.base; this.m.root.position.set(p.x, p.y, p.z); this.m.root.rotation.set(0.1, this.base, 0.08); this.shell.position.set(p.x, p.y + 0.85, p.z); this.sh.position.set(p.x, p.y + 0.04, p.z); return; }
    this.t += dt; const p = this.p, P = G.player.p; let hop = 0, spin = 0, tip = 0;
    if (this.to) { const dx = this.to.x - p.x, dz = this.to.z - p.z, d = hyp(dx, dz); if (d < 0.2) this.to = null; else { const s = Math.min(d, 5.4 * dt); p.x += dx / d * s; p.z += dz / d * s; W.push(p, 0.4, 1); p.y = landHeight(p.x, p.z); this.yaw = turn(this.yaw, Math.atan2(dx, dz), dt * 9); hop = Math.abs(Math.sin(this.t * 11)) * 0.25; } }
    else if (!this.dash) { const near = hyp(P.x - p.x, P.z - p.z) < 6; this.yaw = turn(this.yaw, near ? Math.atan2(P.x - p.x, P.z - p.z) : this.base, dt * 4); }
    if (this.a) { const a = this.a; a.t += dt; const k = a.t / a.d; if (k >= 1) this.a = null; else if (a.k === 'hop') hop = Math.abs(Math.sin(k * PI * 2)) * 1.1; else if (a.k === 'spin') spin = smooth(k) * TAU * 3; else if (a.k === 'roll') { tip = k * TAU; hop = 0.2; } }
    this.m.root.position.set(p.x, p.y + hop, p.z); if (this.id === 'zip' && !this.a && !this.belly && !G.scene_) this.act('hop', 1.1); this.m.root.rotation.set(this.belly ? -1.35 : tip, this.belly ? PI : this.yaw + spin, 0); this.m.body.scale.y = 1 + Math.sin(this.t * 2.4) * 0.02; this.m.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (hop > 0.05 ? 0.9 + Math.sin(this.t * 30) * 0.6 : 0.08); }); this.sh.position.set(p.x, p.y + 0.04, p.z);
  }
}

const G = window.G = {
  mode: 'title', t: 0, scene_: 0, skipping: false, enemies: [], shots: [], pools: [], items: [], waits: [], ghosts: [], count: { jump: 0, roll: 0, bounce: 0, dodge: 0, combo: 0, charged: 0, freed: 0, crack: 0, throwHit: 0, stun: 0, glide: 0, slide: 0 }, base: {}, freeze: 0, place: 'village', mood: 'village', easy: false, npc: {}, realms: {}, world: 'woods', doors: [],
  busy() { return this.scene_ > 0 || this.mode !== 'play' || !!this.ui.talk; },
  wait(s) { return new Promise((res) => { if (this.skipping) return res(); this.waits.push({ at: this.t + s, res }); }); },
  after(f) { this.later = f; },
  async cut(f) { this.scene_++; this.player.v.x = this.player.v.z = 0; if (this.scene_ === 1) this.skipping = false; try { await f(); } finally { this.scene_--; if (!this.scene_) { this.skipping = false; this.cam.shot = null; this.frozen = false; this.cam.snap(); this.input.pressed = {}; this.input.held = {}; } } },
  skipScene() { this.skipping = true; this.ui.cutTalk(); this.waits.splice(0).forEach((w) => w.res()); },
  shot(a, b, l, dur) { const V = (v) => new T.Vector3(...v); this.cam.shot = { a: V(a), b: V(b), l: V(l), t: 0, dur }; },
  face(id) { if (id === 'dottie') { const P = this.player.p; this.player.yaw = Math.atan2(HEAD.x - P.x, HEAD.z - P.z); return this.shot([HEAD.x + 10, 3.4, HEAD.z + 15], [HEAD.x + 7, 4.2, HEAD.z + 13], [HEAD.x, 6.4, HEAD.z + 2], 7); } const n = this.npc[id], P = this.player, dx = n.p.x - P.p.x, dz = n.p.z - P.p.z, d = hyp(dx, dz) || 1; P.yaw = Math.atan2(dx, dz); n.yaw = P.yaw + PI; const mx = (n.p.x + P.p.x) / 2, mz = (n.p.z + P.p.z) / 2, px = -dz / d, pz = dx / d, y = P.p.y, s = W.blocked(mx + px * 5, y + 2, mz + pz * 5) ? -1 : 1; this.shot([mx + px * 5.4 * s, y + 2.4, mz + pz * 5.4 * s], [mx + px * 4.6 * s, y + 2, mz + pz * 4.6 * s], [mx, y + 0.95, mz], 7); },
  async fade(f) { $('veil').style.opacity = 1; const sk = this.skipping; this.skipping = false; await this.wait(0.4); await f(); await this.wait(0.12); $('veil').style.opacity = 0; this.skipping = sk; },
  whiteout() { const v = $('veil'); if (Prefs.calm) return; v.style.background = '#fff3cf'; v.style.opacity = 0.9; setTimeout(() => { v.style.opacity = 0; setTimeout(() => { v.style.background = ''; }, 400); }, 160); },
  near(p, r) { const q = this.player.p; return hyp(p.x - q.x, p.z - q.z) < r; },

  // ---------- targets and pickups ----------
  targets() { const l = this.enemies.filter((e) => e.alive); for (const d of this.dummies) l.push(d); if (this.boss.active && !this.boss.hidden) l.push(this.boss); for (const g of W.gears || []) if (g.st === 'low' && hyp(g.p.x - this.player.p.x, g.p.z - this.player.p.z) < g.r + 1.5) l.push(g); for (const q of W.blocks || []) if (!q.off) l.push(q); return l; },
  aims() { const l = this.boss.aims(); for (const e of this.enemies) if (e.alive) l.push(e.aim); if (Story.i >= Steps.findIndex((s) => s.id === 'bells')) for (const b of W.bells) if (!b.rung) l.push({ x: b.x, y: b.y, z: b.z, size: 1.5, far: 16, on: () => { b.rung = true; b.t = 3; Snd.play('bell'); Fx.burst(b.x, b.y, b.z, { n: 20, c: ['#ffd75e', '#fff3c2'] }); } }); return l; },
  rockNear() { let b = null, m = 1e9; for (const o of this.items) if (o.kind === 'rock' && o.state === 'loose') { const d = hyp(o.p.x - this.player.p.x, o.p.z - this.player.p.z); if (d < m) { m = d; b = o; } } return b ? b.p : null; },
  usable() {
    const P = this.player, p = P.p; if (Powers.shape) return null; if (P.held) return { label: P.held.light ? 'Put down' : 'Throw', go: null }; if (P.ride || P.sled || P.carpet || P.dug) return null; let best = null, m = 1e9; const c = (q, r, label, go) => { const d = hyp(q.x - p.x, q.z - p.z); if (d < r && Math.abs(q.y - p.y) < 1.8 && d < m) { m = d; best = { label, go }; } };
    if (P.wet) { for (const h of this.chests) if (!h.open) c(h.p, 2.4, 'Open the chest', () => h.go()); return best; }
    for (const o of this.items) if (o.state === 'loose') c(o.p, o.kind === 'gem' ? 2.4 : 1.7, 'Pick up', () => P.take(o)); if (this.boss.active) { if (this.boss.sad) c(this.boss.p, this.boss.hugR || 3, this.boss.hugLabel || 'Hug it', () => this.boss.hug()); return best; } if (this.R.uses) this.R.uses(c);
    for (const n of Object.values(this.npc)) if (!this.tag.on && !n.stuck && !n.buried) c(n.p, CAST[n.id].big ? 4.5 : 2.9, Shop.keepers[n.id] && !Story.wantsTalk(n.id) ? 'Shop' : 'Talk to ' + CAST[n.id].name, () => Story.wantsTalk(n.id) ? Story.finish() : Story.running || Story.chat(n.id)); for (const h of this.chests) if (!h.open) c(h.p, 2, 'Open the chest', () => h.go()); if (this.clue) c(this.clue.p, 2.6, 'Look at the drawing', () => Clues.look(this.clue)); if (!best && Buddy.here) best = { label: 'Talk to Little Murk', go: () => Buddy.talk() }; return best;
  },
  addCoins(n) { this.save.coins += n; Snd.play('coin'); },
  eat() { const P = this.player; if (this.save.snacks < 1) return; if (P.hp >= P.max) return this.ui.pop('You’re already full'); this.save.snacks--; P.hp = Math.min(P.max, P.hp + 45); Snd.play('eat'); Fx.burst(P.p.x, P.p.y + 0.8, P.p.z, { n: 14, c: ['#ffd75e', '#ff8a7a'], up: 3, g: 1 }); },
  foe(k, x, z, o) { const e = new (['stomper', 'swooper', 'snapper'].includes(k) ? Beast : ['roller', 'faker', 'icebat'].includes(k) ? Frosty : SANDY.includes(k) ? Sandy : ROBOTS.includes(k) ? Botty : LABBIES.includes(k) ? Labby : NIGHTIES.includes(k) ? Nighty : WILDIES.includes(k) ? Wildy : CHILLIES.includes(k) ? Chilly : DUNERS.includes(k) ? Duney : NEONS.includes(k) ? Glitchy : TAKEBACKS.includes(k) ? Takeback : Enemy)(this.scene, k, x, z, o); this.enemies.push(e); return e; },

  // ---------- Memory Lights ----------
  touchLight(i) { const l = this.lights[i], P = this.player.p; return l.open && hyp(l.p.x - P.x, l.p.y - P.y - 0.6, l.p.z - P.z) < 2.1; },
  async memory(i, title, lines) {
    const l = this.lights[i].p, was = this.mood, M = this.R.mem[i]; await this.cut(async () => {
      Snd.play('memory'); Fx.burst(l.x, l.y, l.z, { n: 40, c: ['#ffd75e', '#fff3c2', '#ffb8dc'], speed: 5, up: 4, g: 1, life: 1.4 }); await this.wait(0.7); this.lights[i].got = true; const at = M.at, P = this.player, keep = { ...P.p }, F = [];
      await this.fade(() => { $('glowveil').style.opacity = 1; this.mood = 'memory'; P.m.root.visible = false; P.hidden = true; const f = M.show ? M.show() : this.fox(1, at[0], at[1], at[2], M.yaw); F.push(f); f.play = M.play; const r = 6; if (M.shot) this.shot(...M.shot, 12); else this.shot([at[0] + r, at[1] + r * 0.45, at[2] + r], [at[0] + r * 0.4, at[1] + r * 0.32, at[2] + r * 1.05], [at[0], at[1] + 1, at[2]], 12); });
      this.ui.place(title, 'A golden memory'); await this.wait(1.6); for (const t of lines) await say('', t); await this.fade(() => { F.forEach((f) => f.remove()); $('glowveil').style.opacity = 0; this.mood = was; P.hidden = false; this.cam.shot = null; P.hp = P.max; P.place(keep.x, keep.y, keep.z); this.cam.snap(); });
    });
  },
  fox(gold, x, y, z, yaw) { const f = makeFox(gold), g = { f, t: 0, play: null, x, y, z, yaw, remove() { G.scene.remove(f.root); G.ghosts = G.ghosts.filter((q) => q !== g); }, update(dt) { g.t += dt; const t = g.t; let hx = x, hz = z, h = 0, a = yaw; f.tail.rotation.set(Math.sin(t * 1.7) * 0.15, Math.sin(t * 1.3) * 0.4, 0); if (g.play === 'run') { hx = x + Math.cos(t * 1.4) * 4.4; hz = z + Math.sin(t * 1.4) * 4.4; a = -t * 1.4; h = Math.abs(Math.sin(t * 7)) * 0.9; f.body.rotation.x = Math.cos(t * 14) * 0.12; } if (g.play === 'nap') { f.body.scale.y = 0.62 + Math.sin(t * 1.6) * 0.03; f.body.rotation.x = 0.12; } if (g.leave) { g.lt = (g.lt || 0) + dt; h = Math.sin(Math.min(1, g.lt) * PI) * 2; hz -= g.lt * 5; a = yaw + PI; } f.root.position.set(hx, y + h, hz); f.root.rotation.y = a; } }; this.scene.add(f.root); this.ghosts.push(g); g.update(0); return g; },
  streak() { const g = new T.Group(), a = halo(0xffe08a, 9, 1), b = halo(0x7fd0ff, 16, 0.7); g.add(a, b); this.scene.add(g); const s = { t: 0, update(dt) { s.t += dt; const k = s.t / 1.3; g.position.set(lerp(-70, 60, k), lerp(46, 10, k * k), lerp(-90, -8, k)); Fx.burst(g.position.x, g.position.y, g.position.z, { n: 3, c: ['#ffe08a', '#7fd0ff'], size: 0.7, speed: 2, g: 2, life: 1.2 }); }, remove() { G.scene.remove(g); G.ghosts = G.ghosts.filter((q) => q !== s); } }; this.ghosts.push(s); return s; },

  // ---------- world changes ----------
  dropGate(now) { W.gateSolid.off = true; if (now) W.gate.visible = false; else { this.gateT = 1; Snd.play('burst'); } },
  wakeVine(now) { const v = W.bellVine; v.off = false; v.g.visible = true; v.grow = now ? 1 : 0; v.g.scale.y = now ? 1 : 0.02; if (!now) Snd.play('memory'); },
  openPortal() { const d = this.save.done; for (const q of this.doors) q.g.visible = !!q.open(d); },
  putEgg(o, quiet) { const [x, z] = EGG_AT[o.i]; Object.assign(o.p, { x: NEST.x + x, y: nestY(), z: NEST.z + z }); o.state = 'placed'; o.m.position.set(o.p.x, o.p.y, o.p.z); if (!this.save.eggs.includes(o.i)) this.save.eggs.push(o.i); const n = this.save.eggs.length; if (!quiet) { Snd.play('free'); Fx.burst(o.p.x, o.p.y, o.p.z, { n: 22, c: ['#ffd75e', '#fff3c2'], up: 4 }); this.ui.pop(n > 2 ? 'All three eggs are home!' : `${n} of 3 eggs home`); } this.lights[1].open = n > 2; },
  coinsLeft() { const n = (id) => { const c = this.realms[id].coin; return c.fixed.filter((q) => !this.save.gotSet.has(q.i)).length; }; return ['woods', 'wilds', 'frozen', 'sands', 'future', 'lab', 'sky'].map((id) => this.realms[id] ? n(id) : 0); },

  // ---------- worlds ----------
  use(id) { // switch to a world, building it the first time
    Powers.reset(); if (!this.realms[id]) this.realms[id] = buildRealm(REALMS[id]); this.enemies.forEach((e) => e.gone()); this.enemies = []; this.clearShots(); if (this.boss && this.boss.active) this.boss.stop(); this.player.held = null; const r = this.realms[id]; for (const q of Object.values(this.realms)) { q.g.visible = q === r; } W = r.W; Coin = r.coin; if (this.sky) this.sky.clouds.visible = id !== 'lab' && id !== 'sky' && !REALMS[id].mid; if (this.player.brew || this.player.small < 1) this.player.setBrew(null); if (this.R) this.realms[this.world].items = this.items; this.R = r; this.world = id; for (const k of ['npc', 'lights', 'chests', 'rests', 'items', 'dummies', 'boss', 'doors', 'readyG', 'clue']) this[k] = r[k]; this.place = ''; this.tag.on = false; Coin.loose = [];
  },
  populate() { const s = this.save, d = s.done, r = this.R; s.world = this.world; this.sky.skyU.dk.value = d.won6 && !d.won7 && this.world !== 'sky' ? 1 : 0; for (const e of this.enemies) e.gone(); this.enemies = []; for (const [k, x, z, o] of r.foes) this.foe(k, x, z, typeof o === 'number' ? { y: o } : { ...o }); this.clearShots(); this.boss.active = false; this.lights.forEach((l, i) => { l.got = !!d[r.got[i]]; l.open = false; }); r.setup(d); this.openPortal(); this.chests.forEach((c) => c.set(s.chests.includes(c.id))); this.homeAll(); },
  async cross(to) { // through a portal
    if (this.crossing) return; this.crossing = true; const st = Story.step;
    if (st && st.gate && !Story.away && (!st.to || st.to === to)) this.save.done[st.id] = true; const news = REALMS[to].seen && !this.save[REALMS[to].seen]; Snd.play('portal'); await this.cut(async () => { await this.fade(() => { const b = REALMS[to].back; this.use(to); this.populate(); this.player.hp = this.player.max; this.player.place(b.x, landHeight(b.x, b.z), b.z, b.yaw); this.save.place = this.R.hub; this.doorIn = true; this.cam.snap(b.yaw + PI); this.setPlace(true); }); }); if (!news) this.ui.place(this.R.name, 'You went through the portal'); this.store(); this.crossing = false; await Story.begin();
  },
  circle() { const P = this.player.p; Object.values(this.npc).filter((n) => n.id !== 'tansy' && n.id !== 'dottie').forEach((n, i) => { const a = PI * 0.6 + i * 0.72, x = P.x + Math.sin(a) * 2.7, z = P.z + Math.cos(a) * 2.7; n.put(x, z, W.floor(x, z, P.y + 0.4).y); n.act('hop', 0.7); }); },
  homeAll() { const d = this.save.done; for (const [id, n] of Object.entries(this.npc)) n.put(this.R.home[id][0], this.R.home[id][1]); this.R.settle(d); },
  nearReady() { const q = this.R.ready; return { x: q.x, y: landHeight(q.x, q.z), z: q.z }; },
  travel(id) { const L = this.R.rests_, r = L.find((q) => q[0] === id) || L[0]; const y = r[3] ?? landHeight(r[1], r[2]); this.player.place(r[1], y, r[2] + (r[3] === undefined ? 1.6 : 0), PI); this.save.place = r[0]; this.cam.snap(0); this.setPlace(true); },
  async oops(s) { if (this.falling) return; if (Encore.run) { const P = this.player; Snd.play('bounce'); P.place(s.x, s.y + 0.1, 0, PI / 2); return; } this.falling = true; const P = this.player; if (this.R.rescue) s = this.R.rescue(s); Snd.play('lose'); await this.fade(() => { P.hp = Math.max(10, P.hp - (this.boss.active ? 10 : 4)); P.place(s.x, s.y, s.z); P.inv = 1.5; this.cam.snap(); if (this.R.caught) this.R.caught(); }); this.falling = false; },

  // ---------- losing and winning ----------
  async faint() {
    const P = this.player, B = this.boss; if (P.dead) return; P.dead = true; P.held = null; Snd.play('lose');
    if (!B.active) { await this.wait(1.5); await this.fade(() => { P.dead = false; P.hp = P.max; this.enemies.forEach((e) => { if (e.alive) { e.hp = e.max; Object.assign(e.p, e.home); e.st = 'idle'; } }); this.travel(this.save.place); }); this.ui.pop('You wake up feeling better'); return; }
    const lost = Math.min(100, this.save.coins); this.save.coins -= lost; this.save.losses++; Coin.spill(P.p.x, P.p.y, P.p.z, Math.min(24, Math.ceil(lost / 4)), false); if (lost) this.ui.pop(`-${lost} coins`, 'bad'); this.store(); await this.wait(2);
    let r = 0; await this.cut(async () => { r = await this.ui.ask(`${B.name} wins this time`, lost ? `You lost ${lost} coins. The fight starts again from the beginning.` : 'The fight starts again from the beginning.', ['Try again', `Go to ${this.R.hubName}`]); if (this.save.losses % 5 === 0 && !this.easy) { const h = await this.ui.ask(...this.R.helper, ['No thanks, I can do it', 'Yes please']); this.easy = this.save.easy = h === 1; } await this.fade(() => { B.stop(); this.clearShots(); P.dead = false; P.hp = P.max; if (r) { B.reset(); this.travel(this.R.refuge || this.R.hub); } else this.toArena(); }); });
    if (!r) B.begin(); this.store();
  },
  clearShots() { [...this.shots, ...this.pools].forEach((s) => s.remove()); this.shots = []; this.pools = []; },
  toArena() { const f = this.R.fight; this.player.place(f.x, f.y, f.z, PI); this.cam.snap(0); this.setPlace(); },
  async enterBoss() { if (this.entering) return; this.entering = true; Powers.reset(); const P = this.player, R = this.R, won = this.save.done[R.won]; await this.cut(async () => { Snd.play('portal'); await this.fade(() => { P.hp = P.max; this.homeAll(); this.toArena(); if (won) R.setup(this.save.done); else this.boss.reset(); }); this.ui.place(...PLACES[R.arena].slice(2)); if (!won && !this.save[R.met]) { this.save[R.met] = true; await R.intro(); } }); if (!won) this.boss.begin(); this.entering = false; },
  bossWon() { Powers.reset(); this.player.inv = 9; const g = this.boss.gem; this.clearShots(); g && !g.gone && g.remove(); this.player.held = null; this.R.victory().then(() => { this.boss.active = false; }); },

  // ---------- saving ----------
  store() { this.save.got = [...this.save.gotSet]; const { gotSet, ...s } = this.save; const ok = Save.write(s); if (!ok && !Cloud.doc && !this.warned) { this.warned = true; this.ui.pop('This browser isn’t letting me save!', 'bad'); } this.storeT = 0; },
  async start(s) { // put the world in the state the save describes
    this.save = s; s.gotSet = new Set(s.got); const d = s.done, P = this.player; this.easy = !!s.easy; if (d.flash) d.glow = true; $('title').hidden = true; $('hud').hidden = false; this.mode = 'play'; this.input.pressed = {}; Powers.reset(); Powers.cd = { dash: 0, stop: 0, light: 0, morph: 0, split: 0 }; P.setForm(s.dawn && !s.asMallow); P.m.setLook(s.look); P.hp = P.max;
    this.doorIn = true; this.use(REALMS[s.world] ? s.world : 'woods'); this.populate(); this.ui._cut = undefined;
    if (d.hello) this.travel(s.place); else { P.place(0, 0, 16, PI); this.cam.snap(0); this.setPlace(true); } await Story.begin();
  },
  pause() { if (this.mode !== 'play' || this.scene_ || this.ui.talk) return; Menu.open(); },
  setPlace(quiet) { const p = this.player.p; let b = 'village', m = 1e9; for (const [k, v] of Object.entries(PLACES)) { const d = hyp(v[0] - p.x, v[1] - p.z); if (d < m) { m = d; b = k; } } if (p.x > 600 && p.x < PLAY_SPLIT) return; const R = this.R, fight = b === R.arena; if (b !== this.place) { this.place = b; this.mood = b === 'tree' ? 'hollow' : b; if (!quiet && !fight && PLACES[b][2]) this.ui.place(PLACES[b][2], PLACES[b][3]); } if (fight) this.mood = this.save.done[R.won] ? R.clear : this.boss.mood || R.mad; if (R.tint) this.mood = R.tint() || this.mood; },
};

G.tag = { // the squirrel twins' game: hop, then dash past you
  on: false, n: 0, begin(goal, free) { Object.assign(this, { on: true, n: 0, goal, free, t: -0.8, who: 0, st: 'wait' }); },
  update(dt) {
    if (!this.on || G.busy()) return; this.t += dt; const P = G.player.p, n = G.npc[this.who ? 'pom' : 'pip'], p = n.p, dx = P.x - p.x, dz = P.z - p.z, d = hyp(dx, dz) || 1;
    if (hyp(P.x, P.z) > 38) { this.t = 0; this.st = 'wait'; n.dash = n.to = null; if (this.free) { this.on = false; G.homeAll(); } else if (!this.told) { this.told = true; G.ui.pop('Pip and Pom are waiting in the village'); } return; } this.told = false;
    if (this.st === 'wait') { if (d > 7) { n.go(P.x - dx / d * 5.5, P.z - dz / d * 5.5); if (this.t > 5) { this.t = 0; for (let i = 0; i < 12; i++) { const a = i * 0.53 + this.n, x = P.x + Math.sin(a) * 5, z = P.z + Math.cos(a) * 5; if (edgeDist(x, z) > 2 && !W.blocked(x, P.y + 0.8, z)) { n.put(x, z); Fx.burst(x, n.p.y + 0.5, z, { n: 10, c: '#fff1d6' }); break; } } } } else if (this.t > 0.6) { n.to = null; this.st = 'hop'; this.t = 0; n.act('hop', 0.8); Snd.play('jump'); } }
    else if (this.st === 'hop' && this.t > 0.85) { this.st = 'dash'; this.t = 0; n.dash = { x: dx / d, z: dz / d }; n.yaw = Math.atan2(dx, dz); this.res = 0; Snd.play('roll'); }
    else if (this.st === 'dash') { const s = 11 * dt; if (edgeDist(p.x + n.dash.x, p.z + n.dash.z) > 2) { p.x += n.dash.x * s; p.z += n.dash.z * s; W.push(p, 0.4, 1); p.y = landHeight(p.x, p.z); } n.act('hop', 0.3); if (!this.res && d < 2.3 && G.player.rollT > 0.05) { this.res = 1; this.n++; Snd.play('perfect'); G.ui.pop(['Whoosh!', 'So close!', 'Can’t catch you!'][this.n % 3]); } if (!this.res && d < 0.95) { this.res = 2; Snd.play('no'); G.ui.pop('Tagged! Roll just before they reach you'); } if (this.t > 1) { n.dash = null; this.st = 'wait'; this.t = 0; this.who = 1 - this.who; if (this.free && this.n >= this.goal) { this.on = false; Coin.spill(P.x, P.y, P.z, 5); G.ui.pop('You win! Five coins from the twins'); G.homeAll(); } } }
  },
};

const Menu = {
  open() {
    const sl = (id, l, v, max = 1) => `<div class="row"><label for="${id}">${l}</label><input type="range" id="${id}" min="0" max="${max}" step="0.05" value="${v}"></div>`, L = LABELS[G.input.device];
    G.ui.open(`<h2>Paused</h2><p>${Story.goalText()}</p><div class="stack"><button data-a="go">Keep playing</button>${Encore.run ? '' : '<button class="quiet" data-a="stuck">I’m stuck: go back to a safe place</button>'}${G.R.mid ? '<button class="quiet" data-a="leave">Leave (your place is saved)</button>' : G.boss.active || Encore.run ? '' : `<button class="quiet" data-a="home">Go to ${G.R.hubName}</button>`}${(Story.guide ? Story.guide.skip : Story.step && Story.step.skip) && !G.boss.active ? '<button class="quiet" data-a="skip">Skip this part</button>' : ''}${Encore.run ? '<button class="quiet" data-a="end2">Skip the names</button>' : `${Story.away && !G.boss.active && !G.R.mid ? `<button class="quiet" data-a="next">Go to the next part of the story</button>` : ''}${G.save.done.won6 && !G.boss.active && !G.R.mid ? '<button class="quiet" data-a="ending">Watch the first ending again</button>' : ''}${G.save.done.won7 && !G.boss.active && !G.R.mid ? '<button class="quiet" data-a="encore">Watch the last ending again</button>' : ''}`}</div>
      <h3>Controls</h3><p>Move: ${L.move}. Look: ${L.cam}. Jump: ${L.jump}. Swipe: ${L.attack} (hold for a big hit). Roll: ${L.roll}.${G.save.dive ? ` In deep water: ${L.roll} dives, ${L.jump} swims up.` : ''}${G.save.belly ? ` Belly Slide: hold ${L.roll} after a roll.` : ''}${G.save.burrow ? ` Burrow: hold ${L.dig}.` : ''}${G.save.pulse ? ` Glow Pulse: ${L.glow}.` : ''}${Powers.awake ? (G.player.form || Powers.split) ? '' : ' Your new powers only work while you look like Dawn.' : ''} Talk, pick up, throw: ${L.use}. Eat a berry bun: ${L.snack}.</p>
      ${Powers.awake ? `<h3>Dawn’s powers</h3>${Powers.card()}` : ''}<h3>Settings</h3>${sl('s-music', 'Music', Prefs.music)}${sl('s-sfx', 'Sounds', Prefs.sfx)}${sl('s-look', 'Camera speed', Prefs.look, 2)}<div class="row"><label for="s-inv">Flip camera up and down</label><input type="checkbox" id="s-inv" ${Prefs.invert ? 'checked' : ''}></div><div class="row"><label for="s-calm">Less shaking and flashing</label><input type="checkbox" id="s-calm" ${Prefs.calm ? 'checked' : ''}></div>${G.save.losses >= 5 ? `<div class="row"><label for="s-easy">${G.R.helper[0]}’s help (attacks hurt half as much)</label><input type="checkbox" id="s-easy" ${G.easy ? 'checked' : ''}></div>` : ''}<div class="row"><label for="s-q">Picture quality</label><select id="s-q">${[['auto', 'Automatic'], ['0', 'Fastest'], ['1', 'Low'], ['2', 'Medium'], ['3', 'Best']].map(([v, n]) => `<option value="${v}" ${String(Prefs.quality) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div><p>Speed just now: ${Gfx.ms ? Math.round(1000 / Gfx.ms) : '–'} pictures a second, quality ${['fastest', 'low', 'medium', 'best'][Gfx.level]}.</p>`);
    const on = (id, f) => { const e = $(id); if (e) e.oninput = () => { f(e); Save.writePrefs(Prefs); }; }; on('s-music', (e) => { Prefs.music = +e.value; Snd.volumes(); }); on('s-sfx', (e) => { Prefs.sfx = +e.value; Snd.volumes(); }); on('s-look', (e) => { Prefs.look = Math.max(0.1, +e.value); }); on('s-inv', (e) => { Prefs.invert = e.checked; }); on('s-calm', (e) => { Prefs.calm = e.checked; }); on('s-easy', (e) => { G.easy = G.save.easy = e.checked; }); on('s-q', (e) => { Prefs.quality = e.value; Gfx.set(e.value === 'auto' ? Gfx.level : +e.value); });
    $('panelbox').querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => { const a = b.dataset.a; G.ui.close(); Snd.play('ui'); if (a === 'stuck') { if (G.boss.active) G.oops(G.R.fight); else G.fade(() => G.travel(G.save.place)); } if (a === 'home') G.fade(() => G.travel(G.R.hub)); if (a === 'skip') Story.skipStep(); if (a === 'leave') Mid.leave(); if (a === 'ending') Ending.play(true); if (a === 'encore') Encore.play(true); if (a === 'end2') Encore.quit = true; if (a === 'next') G.cross(Story.step.world || 'woods'); }; });
  },
};

const Gfx = { // picture quality follows how fast the device is
  level: 2, acc: 0, n: 0, good: 0, slow: 23, f: 0,
  set(l) { this.level = l; const r = G.renderer; r.setPixelRatio(Math.min(devicePixelRatio || 1, [0.7, 1, 1.5, 2][l])); r.setSize(innerWidth, innerHeight, false); G.sun.castShadow = l > 0; const s = [512, 1024, 1536, 2048][l]; if (G.sun.shadow.mapSize.x !== s) { G.sun.shadow.mapSize.set(s, s); if (G.sun.shadow.map) { G.sun.shadow.map.dispose(); G.sun.shadow.map = null; } } for (const q of Object.values(G.realms)) for (const g of q.W.grass) g.m.count = Math.ceil(g.n * [0.25, 0.5, 0.8, 1][l]); this.f = 0; G.camera.far = l ? 900 : 700; G.camera.updateProjectionMatrix(); },
  track(ms) { // about once a second, compare the average frame with what looks smooth
    if (document.hidden || ms > 2000) return; this.acc += ms; this.n++; if (this.acc < 1100 || this.n < 4) return; const a = this.acc / this.n; this.acc = this.n = 0; this.ms = a; if (Prefs.quality !== 'auto') return;
    if (this.was) { const w = this.was; this.was = null; if (a > w.a * 0.93 && w.a < 36) { this.slow = 42; this.topped = true; return this.set(w.l); } } // still 30 a second: the device is saving battery, so low quality would not help
    if (a > this.slow && this.level > 0) { this.was = { a, l: this.level }; this.good = 0; if (this.lifted) this.topped = true; this.set(Math.max(0, this.level - (a > 45 ? 2 : 1))); }
    else if (a < 17.5 && this.level < 3 && !this.topped && ++this.good > 7) { this.topped = this.lifted = true; this.set(this.level + 1); }
  },
};

function build() {
  const canvas = $('view'), r = G.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.outputEncoding = T.sRGBEncoding; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
  const sc = G.scene = new T.Scene(); G.camera = new T.PerspectiveCamera(58, 1, 0.15, 900); sc.fog = new T.Fog(0xffffff, 40, 230); G.sun = new T.DirectionalLight(0xffffff, 2); Object.assign(G.sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 130 }); G.sun.shadow.bias = -0.0006; G.sun.shadow.normalBias = 0.04; G.hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1); sc.add(G.sun, G.sun.target, G.hemi); r.useLegacyLights !== undefined && (r.useLegacyLights = true);
  G.save = newState(); G.save.gotSet = new Set(); Input_ = G.input = new Input(canvas); Snd = new Sound(); G.ui = new UI(); Fx = new Particles(sc); G.player = new Player(sc); G.cam = new Cam(G.camera);
  const disc = G.disc = () => { const g = new T.Group(); g.add(one('ring', '#d3a6ff', 0, 0.12, 0, 1.6, 1.6, 0.5, PI / 2).mesh(MAT.glow, false)); const h = halo(0xa56cff, 5, 0.6); h.position.y = 0.8; g.add(h); g.visible = false; return g; }; G.lift = disc(); sc.add(G.lift); G.lift.children[1].material.color.set(0xffc65c); G.lift.scale.setScalar(0.85);
  G.use('woods'); Gfx.set(Prefs.quality === 'auto' ? (matchMedia('(pointer: coarse)').matches ? 1 : 2) : +Prefs.quality); resize(); addEventListener('resize', resize);
}
function makeDoor([c1, c2]) {
  const p = new T.Group(), col = (c) => { const q = new T.Color(c); return `vec3(${q.r.toFixed(3)}, ${q.g.toFixed(3)}, ${q.b.toFixed(3)})`; };
  p.add(new Builder(4).add('ring', '#ffd75e', 0, 2, 0, 1.9, 1.9, 1.4, 0, 0, 0, 0.2).add('rock', '#8593aa', -1.7, 0.3, 0, 0.8, 0.6, 0.7).add('rock', '#6d7b93', 1.7, 0.3, 0, 0.8, 0.6, 0.7).mesh());
  const s = new T.Mesh(new T.CircleGeometry(1.8, 9), new T.ShaderMaterial({ uniforms: { uT: uTime }, side: T.DoubleSide, vertexShader: 'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform float uT; varying vec2 v; void main(){ float r = length(v) * 2., a = atan(v.y, v.x); float k = floor(fract(a * .955 + r * 1.6 - uT * .35) * 3.) / 3.; gl_FragColor = vec4(mix(${col(c1)}, ${col(c2)}, k) + (1. - r) * .25, 1.); }` })); s.position.y = 2; const h = halo(new T.Color(c1), 8, 0.6); h.position.y = 2; p.add(s, h); return p;
}
function buildRealm(R) {
  const g0 = new T.Group(), old = W; G.scene.add(g0); W = R.make(g0); const w = W, r = { ...R, rests_: R.rests, g: g0, W: w, coin: new Coins(g0, w.coins, R.first), boss: R.boss(g0), npc: {}, items: [] };
  for (const id of R.cast) r.npc[id] = new Npc(id, R.home[id], g0); r.dummies = (w.dummies || []).map(([x, z]) => new Dummy(g0, x, z)); if (R.id === 'woods') for (const [x, z] of [[11, -150], [13, -150.8], [15, -152], [3, -160], [22, -160]]) r.items.push(new Throwable(g0, 'rock', x, landHeight(x, z) + 0.45, z));
  r.lights = R.lights.map((p, i) => { const m = makeLight(i); m.position.set(p.x, p.y, p.z); g0.add(m); return { m, p, open: false, got: false }; });
  r.chests = Object.entries(W.chestAt).map(([id, [x, y, z]]) => { const g = new T.Group(), lid = new T.Group(); g.add(new Builder(2).add('box', '#a5673c', 0, 0.35, 0, 1.3, 0.7, 0.9).add('box', '#ffc531', 0, 0.4, 0.46, 0.24, 0.3, 0.06).add('box', '#c98e22', 0, 0.1, 0, 1.36, 0.14, 0.96).mesh()); lid.position.set(0, 0.7, -0.45); lid.add(new Builder(3).add('cyl', '#b87646', 0, 0, 0.45, 0.45, 1.3, 0.45, 0, 0, PI / 2).mesh()); g.add(lid); g.position.set(x, y, z); if (id !== 'temple') g.rotation.y = PI / 2; g0.add(g); W.box(x, z, 0.65, 0.5, y - 1, y + 0.9, { thin: true }); const c = { id, p: { x, y, z }, open: false, set(o) { c.open = o; lid.rotation.x = o ? -1.7 : 0; }, go() { c.set(true); G.save.chests.push(id); if (id === 'sky' && !G.save.looks.includes('starry')) { G.save.looks.push('starry'); G.save.look = 'starry'; G.player.m.setLook('starry'); } Snd.play('buy'); Snd.play('memory'); Coin.spill(x, y + 0.6, z, ['cave', 'oasis', 'tomb', 'garden', 'star', 'labgarden', 'sky'].includes(id) ? 30 : 15); G.ui.pop({ cave: 'A secret stash! Someone drew a fox-rabbit on the cave wall', tree: 'A secret stash! Someone carved a fox-rabbit in the wood', palace: 'A secret stash! The palace was upside down all along', oasis: 'A secret stash! A little sign says “Told you it was real”', tomb: 'A secret stash! There’s a tiny camel-sized bed in here too', garden: 'A secret stash! Somebody has been watering these flowers all along', labgarden: 'A secret stash! Somebody has been keeping carrots in here', sky: 'A tail full of night sky! And a note: “For whoever learned everything. Love, the Night”', star: 'A secret stash! You can see the whole city from up here' }[id] || 'You found the climbers’ chest!'); G.store(); } }; return c; });
  r.rests = R.rests.map(([id, x, z, y0]) => { const y = y0 ?? landHeight(x, z), b = new Builder(5), g = new T.Group(); for (let i = 0; i < 8; i++) { const a = i * PI / 4; b.add('leaf', i % 2 ? '#ffd75e' : '#ffb02e', Math.cos(a) * 0.95, 0.08, Math.sin(a) * 0.95, 0.42, 0.08, 0.2, 0, -a, 0); } b.add('drum', '#fff3c2', 0, 0.05, 0, 0.6, 0.08, 0.6); g.add(b.mesh(MAT.glow, false)); const h = halo(0xffc65c, 3.4, 0.5); h.position.y = 0.6; g.add(h); g.position.set(x, y, z); g0.add(g); return { id, p: { x, y, z }, g, up: y0 !== undefined }; });
  r.readyG = G.disc(); r.readyG.position.set(R.ready.x, landHeight(R.ready.x, R.ready.z), R.ready.z); g0.add(r.readyG);
  r.doors = R.doors.map((q) => { const p = q.at ? R[q.at] : { ...q.p, y: landHeight(q.p.x, q.p.z) }, g = makeDoor(q.c); g.position.set(p.x, p.y, p.z); g.visible = false; g0.add(g); return { ...q, p, g }; });
  r.clue = Clues.make(R.id, g0); if (old) for (const q of w.grass) q.m.count = Math.ceil(q.n * [0.25, 0.5, 0.8, 1][Gfx.level]); W = old || w; return r;
}
function resize() { G.camera.aspect = innerWidth / innerHeight; G.camera.fov = innerWidth < innerHeight ? 72 : 58; G.camera.updateProjectionMatrix(); G.renderer.setSize(innerWidth, innerHeight, false); }

const mood = {}; // the look of the sky and light, blended towards the current place
function blendMood(dt) {
  const cp = G.camera.position, wt = G.mode === 'title' ? null : W.waterAt(cp.x, cp.z), under = !!wt && cp.y < wt.y, m = under ? MOODS[G.R.mood ? G.R.mood() : 'under'] : MOODS[G.mood], k = mood.on ? 1 - Math.exp(-dt * (under || mood.under ? 9 : 1.8)) : 1; if (under) mood.under = 1; else if (mood.under) mood.under = Math.max(0, mood.under - dt); mood.on = true; const S = G.scene, c = (t, v) => t.lerp(_c.set(v), k); const Y = G.sky; c(Y.skyU.a.value, m.a); c(Y.skyU.b.value, m.b); S.fog.near = lerp(S.fog.near, m.near ?? 40, k); c(S.fog.color, m.fog); c(G.sun.color, m.sun); c(G.hemi.color, m.h1); c(G.hemi.groundColor, m.h2); G.sun.intensity = lerp(G.sun.intensity, m.si * 0.42, k); G.hemi.intensity = lerp(G.hemi.intensity, m.hi * 0.62, k); S.fog.far = lerp(S.fog.far, m.far, k);
  const boss = G.boss.active; Snd.want = !under && G.R && G.mood === G.R.mad && !boss ? G.R.madSong : m.song; if (boss) Snd.want = MOODS[G.R.mad].song; if (Race.on || G.player.carpet) Snd.want = 'race'; const p = G.mode === 'title' ? { x: 0, y: 0, z: 0 } : G.player.p; G.sun.position.set(p.x + 34, p.y + 52, p.z + 28); G.sun.target.position.set(p.x, p.y, p.z); Y.dome.position.set(G.camera.position.x, 0, G.camera.position.z); Y.clouds.position.set(G.camera.position.x, 0, G.camera.position.z);
}
function step(dt) {
  const I = G.input, P = G.player; I.poll(dt);
  if (G.ui.pad(I)) { I.pressed = {}; }
  G.t += dt; for (const w of G.waits.filter((q) => q.at <= G.t)) { G.waits.splice(G.waits.indexOf(w), 1); w.res(); }
  if (G.mode === 'play' && I.pressed.pause && !G.busy()) { G.pause(); I.pressed = {}; return; }
  if (G.mode !== 'play') { G.ui.tick(dt); I.pressed = {}; return; }
  if (G.freeze > 0) { G.freeze -= dt; return; }
  Powers.tick(dt); const still = Powers.still; uTime.value += G.frozen || still ? 0 : dt; G.save.secs += dt;
  if (!G.busy() && !P.dead && I.pressed.use && !P.held) { const u = G.usable(); if (u && u.go) { u.go(); I.pressed.use = false; } }
  if (!G.frozen && !still) { G.sky.clouds.rotation.y += dt * 0.004; W.update(dt, G.t - (G.lost_ || 0), P); } if (still) G.lost_ = (G.lost_ || 0) + dt; if (!P.dead) P.update(dt, I); else { P.v.x *= 0.9; P.v.z *= 0.9; P.p.y = Math.max(P.p.y - 6 * dt, W.floor(P.p.x, P.p.z, P.p.y + 0.3).y); P.t += dt; } P.pose(dt); if (P.hidden) P.m.root.visible = P.m.shadow.visible = false;
  if (!still) { for (const n of Object.values(G.npc)) n.update(dt); G.tag.update(dt); const real = P.dead; if (Powers.unseen) P.dead = true; for (const e of G.enemies) e.update(dt); P.dead = real; for (const d of G.dummies) d.update(dt); for (const a of [...G.items, ...G.shots, ...G.pools]) if (!a.gone) a.update(dt); } G.items = G.items.filter((o) => !o.gone); G.shots = G.shots.filter((o) => !o.gone); G.pools = G.pools.filter((o) => !o.gone); if (!still) { if (G.boss.near()) G.boss.update(dt); if (G.R.tick) G.R.tick(dt); } if (G.R.always) G.R.always(dt); for (const g of [...G.ghosts]) g.update(dt); Buddy.update(dt); Coin.update(dt, G.t, P.p); Fx.update(dt);
  G.lights.forEach((l, i) => { l.m.visible = !l.got; l.m.scale.setScalar(l.open ? 1 : 0.55); l.m.position.y = l.p.y + Math.sin(G.t * 2 + i) * 0.15; l.m.userData.core.rotation.y += dt; l.m.userData.ring.rotation.set(G.t, G.t * 0.7, 0); });
  for (const r of G.rests) { r.g.rotation.y += dt * 0.4; const up = r.up; if (!G.busy() && !G.boss.active && G.near(r.p, up ? 3.5 : 11) && Math.abs(P.p.y - r.p.y) < (up ? 1 : 3)) { if (P.hp < P.max && G.near(r.p, 1.5)) { P.hp = Math.min(P.max, P.hp + 45 * dt); if (Math.random() < 0.3) Fx.burst(P.p.x, P.p.y + 0.3, P.p.z, { n: 1, c: '#ffd75e', g: 0, up: 2 }); } if (G.save.place !== r.id) { G.save.place = r.id; G.store(); Snd.play('ready'); G.ui.pop('Rest spot. You’ll come back here if you fall'); } } }
  const d = G.save.done, R = G.R; G.readyG.visible = !!d[R.called]; if (d[R.called] && !G.busy() && G.place === R.hub) { if (G.near(R.ready, 1.5)) { if (!G.readyIn) { G.readyIn = true; if (d[R.won]) G.enterBoss(); else Story.calling(false); } } else G.readyIn = false; }
  if (!G.busy() && !G.crossing && !G.boss.active) { const q = G.doors.find((o) => o.g.visible && G.near(o.p, 1.3) && Math.abs(o.p.y - P.p.y) < 2.5); if (!q) G.doorIn = false; else if (!G.doorIn) { G.doorIn = true; G.cross(q.to); } }
  // a golden light that lifts you back up the temple after a fall
  const LF = R.lift, hi = !!LF && LF.ids.includes(G.save.place), low = hi && P.ground && P.p.y < LF.y && hyp(P.p.x - LF.x, P.p.z - LF.z) < LF.r; if (hi && low && !G.lift.visible) { const a = Math.atan2(P.p.x - LF.x, P.p.z - LF.z), k = 3.4; let x = P.p.x + Math.sin(a + PI / 2) * k, z = P.p.z + Math.cos(a + PI / 2) * k; const q = { x, y: P.p.y, z }; W.push(q, 1.2, 1); G.lift.position.set(q.x, landHeight(q.x, q.z), q.z); G.lift.visible = true; G.ui.pop('Step into the golden light to go back up'); } if (G.lift.visible) { if (!hi || G.place !== LF.place) G.lift.visible = false; else if (!G.busy() && low && G.near(G.lift.position, 1.3)) { G.lift.visible = false; Snd.play('portal'); G.fade(() => G.travel(G.save.place)); } }
  if (G.gateT > 0) { G.gateT -= dt * 0.7; W.gate.position.y = -(1 - G.gateT) * 5; if (G.gateT <= 0) W.gate.visible = false; } const bv = W.bellVine; if (bv && bv.grow < 1) { bv.grow += dt * 0.9; bv.g.scale.y = smooth(bv.grow) || 0.02; }
  if (!G.busy()) G.setPlace(); G.ui.tick(dt); Story.update(dt); G.cam.update(dt, I); if (G.later) { const f = G.later; G.later = null; f(); } if ((G.storeT = (G.storeT || 0) + dt) > 15 && !G.busy()) G.store(); I.pressed = {};
}
function render(dt) { blendMood(dt); Snd.update(); G.renderer.shadowMap.needsUpdate = Gfx.f++ % (Gfx.level < 2 ? 2 : 1) === 0; G.renderer.render(G.scene, G.camera); }
let last = 0;
function warmUp() { // prepare the drawing code for pictures with and without shadows now, so changing quality later does not freeze
  const l = Gfx.level; for (const k of [l ? 0 : 1, l]) { Gfx.set(k); G.renderer.compile(G.scene, G.camera); render(1); }
}
function frame(now) {
  requestAnimationFrame(frame); const ms = now - last; last = now; if (G.manual) return; Gfx.track(ms); const dt = Math.min(0.07, ms / 1000), n = Math.max(1, Math.ceil(dt * 60 - 0.05)); for (let i = 0; i < n; i++) step(dt / n);
  if (G.mode === 'title') { const a = Prefs.calm ? 0.6 : now * 0.00005 + 0.5; G.camera.position.set(Math.sin(a) * 27, 10, Math.cos(a) * 27); G.camera.lookAt(0, 3, 0); uTime.value = now / 1000; W.update(dt, now / 1000, G.player); }
  render(dt);
}
function titleButtons() {
  const mine = Save.read(), s = mine || (Cloud.save && { ...newState(), ...Cloud.save }), box = $('titlebtns'), add = (t, q, f) => { const b = document.createElement('button'); b.textContent = t; if (q) b.className = 'quiet'; b.onclick = () => { Snd.start(); f(b); }; box.append(b); }; box.replaceChildren(); if (s && s.done.hello) { add('Continue', 0, () => G.start(s)); let sure = false; add('Start again', 1, (b) => { if (!sure) { sure = true; b.textContent = 'Erase my save and start again?'; return; } G.start(newState()); }); } else add('Play', 0, () => G.start(newState())); const best = Save.best(); if (best && Save.far(best) > Save.far(s)) add('Bring back my furthest save', 1, () => G.start(best)); box.hidden = false; $('loadtext').hidden = $('loadbar').hidden = true;
}
async function boot(hot) {
  const bar = (k) => { $('loadbar').firstElementChild.style.transform = `scaleX(${k})`; }; bar(0.4); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  try { build(); } catch (e) { console.error(e); $('loadtext').textContent = 'This game needs 3D graphics (WebGL), and this browser couldn’t start them. Try another browser or device.'; return; }
  bar(0.9); G.mood = 'village'; blendMood(1); G.camera.position.set(13, 10, 24); G.camera.lookAt(0, 3, 0); for (const l of G.lights) l.m.scale.setScalar(0.55); for (const n of Object.values(G.npc)) n.update(0); for (const d of G.dummies) d.update(0); G.player.pose(0); G.player.m.root.visible = false; warmUp(); requestAnimationFrame(frame); { const mine = Save.read(); if (hot && hot.save && (!mine || (hot.save.at || 0) > (mine.at || 0))) Save.write(hot.save); } titleButtons(); // an older copy never replaces a newer one
  Cloud.init(() => { if (G.mode === 'title') { if (!G.ui.panelOpen) titleButtons(); } else if (Save.far(Cloud.best) > Save.far(G.save)) G.ui.pop('Found an older save! Reload the page to pick it'); });
  addEventListener('pointerdown', () => Snd.start()); addEventListener('keydown', () => Snd.start()); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.mode === 'play') { G.store(); G.pause(); } Cloud.flush(); if (Snd.ctx) Snd.ctx.suspend(); } else if (Snd.ctx) Snd.ctx.resume(); });
}
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => { if (G.mode !== 'title') G.store(); return { save: Save.read() }; });
let booted = false; const once = (d) => { if (!booted) { booted = true; boot(d || {}); } }; if (hot && hot.ready) { hot.ready(once); setTimeout(once, 5000); } else boot((hot && hot.data) || {});
