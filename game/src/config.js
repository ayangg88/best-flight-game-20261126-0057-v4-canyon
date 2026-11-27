// Canyon Dawn Run — shared tuning and world constants.
// Every number here is picked for this canyon: a low, fast bush plane
// threading red-rock walls at dawn, not a generic arcade flyer.

export const WORLD = {
  size: 4200,            // playable square, metres, centred on origin
  plateau: 96,           // desert plateau height outside the canyon
  plateauVar: 26,        // rolling noise on the plateau
  canyonFloor: 2,        // canyon floor height
  wallHalf: 70,          // half-width of the flat canyon floor
  wallOuter: 300,        // distance where the wall reaches the plateau
  riverY: 1.4,           // ribbon river surface
  mesa: { x: 520, z: 640, r: 300, cliff: 90, top: 152 },
  seed: 20261127,
};

export const STRIPS = {
  canyon: { x: 0, z: -260, y: 3.2, heading: 0, len: 300, wid: 20, name: 'Canyon Floor Strip' },
  mesa: { x: 520, z: 640, y: 152.6, heading: 0.35, len: 260, wid: 18, name: 'Mesa Top Strip' },
};

export const PLANE = {
  stallSpeed: 26,        // m/s — below this the wing stops flying
  maxSpeed: 92,          // m/s at full throttle, level
  accel: 14,             // m/s^2 at full throttle
  drag: 0.16,            // quadratic drag coefficient
  climbRate: 9,          // m/s at best climb, full power
  sinkRate: 6.5,         // m/s sinking when stalled, power off
  rollRate: 1.9,         // rad/s
  pitchRate: 1.1,        // rad/s
  turnRate: 0.55,        // rad/s at full bank
  fuelCap: 100,
  burnRate: 1.15,        // fuel % per second at full throttle
  damageOnHardLanding: 55,
};

export const MISSIONS = {
  mail: {
    id: 'mail',
    name: 'Canyon Mail Run',
    blurb: 'Thread 8 mail rings down the slot canyon and bring the letters home.',
    rings: 8,
    timeLimit: 300,
    fuelStart: 100,
  },
  rescue: {
    id: 'rescue',
    name: 'Mesa Rescue',
    blurb: 'A hiker is stranded on the mesa. Climb out of the canyon in a crosswind and put her down on the mesa strip.',
    rings: 0,
    timeLimit: 420,
    fuelStart: 100,
  },
  trial: {
    id: 'trial',
    name: 'Dawn Time Trial',
    blurb: 'Six gates, one canyon, best time wins. Dust devils included, free of charge.',
    rings: 6,
    timeLimit: 240,
    fuelStart: 100,
  },
};

export const COLOURS = {
  skyTop: 0x2e4a7a,
  skyHorizon: 0xffb36b,
  sun: 0xffd9a0,
  fog: 0xe8a06a,
  rock: 0xb4552d,
  rockDark: 0x7e3418,
  sand: 0xd99a5b,
  river: 0x3f7d8c,
  strip: 0x4a4038,
  planeBody: 0xe86a1f,
  planeCream: 0xf5e6c8,
  ring: 0xffc93c,
};
