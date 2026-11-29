// Layout types: the structural families a page can be built from. The world builder
// (src/world/builder.js) reads these presets; the catalogue builder assigns one per page.
// Each preset is a distinct terrain recipe, not a recolour.
export const LAYOUTS = {
  meadow:    { hills: 0.5, hillScale: 0.035, water: null,      features: ['rolling-hills', 'flower-patches', 'hollow'],        props: 'meadow' },
  forest:    { hills: 0.35, hillScale: 0.05, water: null,      features: ['tree-clusters', 'clearings', 'ridge'],             props: 'forest' },
  riverbank: { hills: 0.3, hillScale: 0.04,  water: 'river',   features: ['river', 'banks', 'island'],                       props: 'river' },
  village:   { hills: 0.15, hillScale: 0.03, water: null,      features: ['streets', 'houses', 'square'],                    props: 'village' },
  garden:    { hills: 0.2, hillScale: 0.06,  water: 'pond',    features: ['beds', 'paths', 'giant-flowers'],                 props: 'garden' },
  hills:     { hills: 1.4, hillScale: 0.025, water: null,      features: ['big-hills', 'summits', 'terraces'],               props: 'hills' },
  maze:      { hills: 0.05, hillScale: 0.05, water: null,      features: ['maze-walls', 'centre-goal'],                      props: 'maze' },
  lake:      { hills: 0.4, hillScale: 0.03,  water: 'lake',    features: ['lake', 'floating-pads', 'shore'],                 props: 'lake' },
  cliffs:    { hills: 0.3, hillScale: 0.04,  water: null,      features: ['terraces', 'cliff-drop', 'ledges'],               props: 'cliffs' },
  caves:     { hills: 0.2, hillScale: 0.05,  water: null,      features: ['tunnels', 'chambers', 'roof'],                    props: 'caves' },
  islands:   { hills: 0.6, hillScale: 0.05,  water: 'sea',     features: ['island-chain', 'sea', 'shallows'],                props: 'islands' },
  ocean:     { hills: 0.0, hillScale: 0.05,  water: 'sea',     features: ['open-sea', 'rafts', 'waves'],                     props: 'ocean' },
  underwater:{ hills: 0.8, hillScale: 0.04,  water: 'deep',    features: ['seabed', 'reef', 'bubbles'],                      props: 'underwater' },
  city:      { hills: 0.05, hillScale: 0.03, water: null,      features: ['grid-streets', 'blocks', 'plaza', 'rooftops'],    props: 'city' },
  tower:     { hills: 0.1, hillScale: 0.03,  water: null,      features: ['central-tower', 'spiral-platforms'],              props: 'tower' },
  interior:  { hills: 0.0, hillScale: 0.03,  water: null,      features: ['rooms', 'shelves', 'walls'],                      props: 'interior' },
  arena:     { hills: 0.1, hillScale: 0.03,  water: null,      features: ['ring', 'stands', 'centre-stage'],                 props: 'arena' },
  sky:       { hills: 0.0, hillScale: 0.05,  water: null,      features: ['floating-islands', 'cloud-steps', 'void'],        props: 'sky' },
  mountain:  { hills: 2.2, hillScale: 0.02,  water: null,      features: ['peak', 'switchbacks', 'ledges'],                  props: 'mountain' },
  dunes:     { hills: 0.9, hillScale: 0.02,  water: null,      features: ['dunes', 'ruins', 'oasis'],                        props: 'dunes' },
  canyon:    { hills: 0.3, hillScale: 0.04,  water: 'stream',  features: ['trench', 'walls', 'arches'],                      props: 'canyon' },
  temple:    { hills: 0.1, hillScale: 0.03,  water: null,      features: ['stepped-temple', 'courtyard', 'pillars'],         props: 'temple' },
  impossible:{ hills: 0.4, hillScale: 0.05,  water: null,      features: ['floating-inverted', 'stairs', 'portals'],         props: 'impossible' },
  space:     { hills: 0.3, hillScale: 0.04,  water: null,      features: ['planetoids', 'star-field', 'low-gravity'],        props: 'space' },
  raceway:   { hills: 0.3, hillScale: 0.03,  water: null,      features: ['loop-track', 'checkpoints', 'jumps'],             props: 'raceway' },
  bridges:   { hills: 0.3, hillScale: 0.04,  water: 'chasm',   features: ['gaps', 'bridges', 'pillars'],                     props: 'bridges' },
  glacier:   { hills: 1.0, hillScale: 0.025, water: 'ice',     features: ['ice-shelves', 'crevasses', 'snowfields'],         props: 'glacier' },
};
export const LAYOUT_IDS = Object.keys(LAYOUTS);
