// cars.js — the 12 cars and the 8 drivers of EMBERLINE.
// Every car is told apart by silhouette (shape), colour and stats: top speed,
// acceleration, grip and drift behaviour all play differently on the track.

/** Body silhouettes the renderer draws: dart, wedge, coupe, gt, openwheel. */
export const CARS = [
  { id: 'ember-gt', name: 'Ember GT', color: '#e8352c', accent: '#ffb03a', topSpeed: 168, accel: 96, grip: 1.0, drift: 0.9, shape: 'gt' },
  { id: 'azure-dart', name: 'Azure Dart', color: '#2c7de8', accent: '#bfe3ff', topSpeed: 172, accel: 90, grip: 0.95, drift: 1.0, shape: 'dart' },
  { id: 'viper-fang', name: 'Viper Fang', color: '#2fb84f', accent: '#d8ffd0', topSpeed: 165, accel: 100, grip: 1.05, drift: 1.1, shape: 'wedge' },
  { id: 'solar-flare', name: 'Solar Flare', color: '#ff7a1a', accent: '#ffe08a', topSpeed: 170, accel: 92, grip: 0.98, drift: 0.95, shape: 'coupe' },
  { id: 'midnight-owl', name: 'Midnight Owl', color: '#7a4fd0', accent: '#e3ccff', topSpeed: 160, accel: 105, grip: 1.1, drift: 1.2, shape: 'gt' },
  { id: 'ghost-hawk', name: 'Ghost Hawk', color: '#e8ecf2', accent: '#35c8ff', topSpeed: 175, accel: 85, grip: 0.9, drift: 0.85, shape: 'openwheel' },
  { id: 'crimson-bolt', name: 'Crimson Bolt', color: '#c2143c', accent: '#ffd24d', topSpeed: 166, accel: 98, grip: 1.02, drift: 1.0, shape: 'dart' },
  { id: 'jade-comet', name: 'Jade Comet', color: '#0fae8f', accent: '#c9fff1', topSpeed: 162, accel: 102, grip: 1.08, drift: 1.15, shape: 'coupe' },
  { id: 'iron-badger', name: 'Iron Badger', color: '#8a94a6', accent: '#ffb03a', topSpeed: 158, accel: 108, grip: 1.12, drift: 1.25, shape: 'wedge' },
  { id: 'golden-arrow', name: 'Golden Arrow', color: '#f2b705', accent: '#1c1c22', topSpeed: 171, accel: 88, grip: 0.93, drift: 0.9, shape: 'openwheel' },
  { id: 'rose-comet', name: 'Rose Comet', color: '#ff5fa2', accent: '#ffffff', topSpeed: 163, accel: 100, grip: 1.05, drift: 1.05, shape: 'gt' },
  { id: 'storm-raven', name: 'Storm Raven', color: '#23232e', accent: '#ff3b30', topSpeed: 174, accel: 86, grip: 0.92, drift: 0.88, shape: 'dart' },
];

export function carById(id) {
  return CARS.find((c) => c.id === id) ?? CARS[0];
}

/** The driver you are, and the seven rivals who fill the grid with you. */
export const PLAYER_DRIVER = 'Rook Vane';
export const RIVAL_DRIVERS = [
  'Mara Kestrel',
  'Juno Flick',
  'Dax Marlowe',
  'Ilya Voss',
  'Petra Halden',
  'Kofi Mensah',
  'Sana Ito',
];

/** Skill each rival brings: cornering bravery and straight-line nerve, 0..1. */
export const RIVAL_SKILL = [0.97, 0.94, 0.91, 0.88, 0.85, 0.82, 0.78];

/** Championship points for finishing positions 1..8. */
export const CHAMPIONSHIP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

/** km/h shown on the HUD for one world unit per second of speed. */
export const KMH_PER_UNIT = 1.35;
