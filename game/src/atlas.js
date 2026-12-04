// atlas.js — the survey charter's fixed facts: names, world kinds, findings.
// Everything the fiction needs that never changes between voyages lives here,
// so the generator, the painter and the panels all read from one table.

export const CHARTER = {
  sols: 90,            // the window the Lantern Port guild allows
  worldsToChart: 10,   // named worlds that must be surveyed
  podsToRescue: 3,     // drift pods whose crews must come home
  sectorW: 5400,
  sectorH: 3700,
};

export const INK = {
  deep: '#050b18',
  panel: 'rgba(8, 20, 38, 0.82)',
  panelEdge: 'rgba(127, 231, 210, 0.35)',
  parchment: '#f4ead2',
  dim: '#9db4c8',
  teal: '#7fe7d2',
  amber: '#ffd98a',
  coral: '#ff9d7a',
  rose: '#ff8fb2',
  good: '#9fe8a8',
  bad: '#ff7a7a',
};

// Each kind paints differently and yields a different survey finding.
// `glow` is the atmosphere colour, `bands` the surface stripes top to bottom.
export const KINDS = {
  ocean: {
    label: 'ocean world',
    glow: 'rgba(84, 190, 255, 0.55)',
    bands: ['#7fd4ff', '#2f8fd0', '#17608f', '#0d4066'],
    spot: '#dff6ff',
    yieldData: 14,
    findings: [
      'A warm current circles the equator; the whole sea breathes twice a day.',
      'Glass eels rise at dusk and write brief silver maps on the surface.',
      'The shallows ring like struck bells when the tide turns.',
    ],
  },
  ember: {
    label: 'ember world',
    glow: 'rgba(255, 140, 80, 0.5)',
    bands: ['#ffb37a', '#e0642f', '#93331c', '#571d12'],
    spot: '#ffe9b0',
    yieldData: 12,
    findings: [
      'Lava rivers braid the night side; the crust ticks as it cools.',
      'Ash falls upward here, drawn by a magnetised storm that never lands.',
      'A black glass plain mirrors the sun in a single blinding sheet.',
    ],
  },
  frost: {
    label: 'frost world',
    glow: 'rgba(190, 230, 255, 0.5)',
    bands: ['#ffffff', '#cfe9f7', '#8fb8d4', '#5d84a6'],
    spot: '#ffffff',
    yieldData: 12,
    findings: [
      'The ice sings under pressure, a low note the hull can feel.',
      'Frozen geysers stand like a city of clear towers at the pole.',
      'Beneath the crust, a dark ocean moves slow as sleep.',
    ],
  },
  jungle: {
    label: 'jungle world',
    glow: 'rgba(120, 230, 160, 0.45)',
    bands: ['#b8f0a0', '#57b96a', '#2c7a45', '#17492a'],
    spot: '#eaffd0',
    yieldData: 15,
    findings: [
      'Canopy rivers of mist run between trees tall as harbour cranes.',
      'Spore lanterns drift up at night and the forest answers in kind.',
      'Something vast and patient moves under the green, never surfacing.',
    ],
  },
  dune: {
    label: 'dune world',
    glow: 'rgba(255, 205, 130, 0.45)',
    bands: ['#ffe3ae', '#e8b96a', '#b97f3a', '#7d5222'],
    spot: '#fff3d6',
    yieldData: 11,
    findings: [
      'Dunes migrate in lockstep, keeping a rhythm older than the guild.',
      'A buried road runs straight for nine hundred leagues, then stops.',
      'Salt flats flash Morse-like patterns no one has yet translated.',
    ],
  },
  violet: {
    label: 'violet giant',
    glow: 'rgba(190, 140, 255, 0.5)',
    bands: ['#e3c8ff', '#a678e8', '#6d43b8', '#40256e'],
    spot: '#f6ecff',
    yieldData: 18,
    findings: [
      'Storms the size of continents chase each other around the bands.',
      'Lightning walks the cloud tops in slow, deliberate steps.',
      'The ring shadow falls like a held breath across the equator.',
    ],
  },
  rose: {
    label: 'rose giant',
    glow: 'rgba(255, 150, 190, 0.5)',
    bands: ['#ffd3e2', '#f28bb4', '#c2527f', '#7c3050'],
    spot: '#fff0f6',
    yieldData: 18,
    findings: [
      'Petal-pink cyclones open and close with the turning of the day.',
      'A calm eye, wide as an ocean, has watched us for a full sol.',
      'Ice crystals in the upper air bend the sunlight into rainbows.',
    ],
  },
  ash: {
    label: 'ash world',
    glow: 'rgba(180, 180, 195, 0.4)',
    bands: ['#d8d8e0', '#9a9aa8', '#62626f', '#383842'],
    spot: '#f2f2f6',
    yieldData: 10,
    findings: [
      'Craters inside craters; the ground remembers every argument.',
      'A thin wind combs the regolith into long grey feathers.',
      'Old landing scars, none of them ours, face the rising sun.',
    ],
  },
  crystal: {
    label: 'crystal world',
    glow: 'rgba(140, 255, 235, 0.5)',
    bands: ['#d8fff4', '#7fe7d2', '#35a58c', '#1c6355'],
    spot: '#ffffff',
    yieldData: 16,
    findings: [
      'Crystal forests chime in chords when the solar wind rises.',
      'Facets in the cliffs split the dawn into a dozen colours.',
      'The ground hums at a pitch that sets the compass spinning.',
    ],
  },
  tide: {
    label: 'tide world',
    glow: 'rgba(110, 160, 255, 0.5)',
    bands: ['#bcd6ff', '#6d9fe8', '#3d63b8', '#223a6e'],
    spot: '#eaf2ff',
    yieldData: 13,
    findings: [
      'Two moons haul the oceans into mountains that travel the globe.',
      'At low tide a causeway of black stone walks out of the sea.',
      'The surf writes, erases, and writes the same word forever.',
    ],
  },
};

export const WORLD_NAMES = [
  'Pale Harbour', 'Cinderwick', 'Sister Frost', 'Verdigris', 'The Long Dune',
  'Violet Anthem', 'Rosalind', 'Grey Confession', 'Chimefall', 'Twin Tides',
  'Mothlight', 'Brine & Bell', 'Ember Psalm', 'Winter Ledger', 'Fern Cathedral',
  'Saffron Reach', 'Ultraviolet', 'Blush Meridian', 'Cinder Confetti',
  'Prism Hollow', 'Slow Avalanche', 'The Cartographer', 'Low Lantern',
  'Final Anchorage',
];

export const STATION_NAMES = ['Lantern Port', 'Kettle Dock', 'Widow’s Rest'];

export const WRECK_NAMES = [
  'the galleon Mercy of Tides', 'the tug Little Argument',
  'the pilgrim ship Second Dawn', 'the ore barge Heavy Confession',
  'the yacht Improbable',
];

export const POD_NAMES = [
  'pod A-3 “Sparrow”', 'pod B-1 “Kettle”', 'pod C-7 “Moth”',
  'pod D-2 “Lantern”', 'pod E-9 “Button”', 'pod F-4 “Echo”',
];

// Dockyard upgrade lines: each level changes how far the next route reaches.
export const UPGRADES = [
  { id: 'tank',  name: 'Larger ion tank',   blurb: '+40 fuel capacity',        base: 6 },
  { id: 'scan',  name: 'Wider survey ear',  blurb: 'scan pulse reaches further', base: 5 },
  { id: 'plate', name: 'Reef plating',      blurb: '+30 hull, softer impacts', base: 6 },
  { id: 'sail',  name: 'Feather drive',     blurb: 'thrust sips 25% less fuel', base: 7 },
];

export const STORY = [
  'The Lantern Reef is a drowned constellation: eighteen named worlds',
  'around one patient sun, none of them on any guild chart.',
  '',
  'You fly the survey moth Bright Argument. In 90 sols, chart',
  '10 worlds, bring 3 drift-pod crews home, and dock at Lantern',
  'Port with the finished chart. Fuel, hull and time are all',
  'the same argument, made three ways.',
];
