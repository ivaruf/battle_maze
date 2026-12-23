/*
 * config.js — every number that decides how Battle Maze plays and looks.
 *
 * The simulation counts in ticks and metres. x runs right, z runs up the screen (north), yaw 0 looks north and grows
 * clockwise, so a direction is (sin yaw, cos yaw). Nothing here is read from the clock.
 */
export const HZ = 30;
export const DT = 1 / HZ;
export const TILE = 1.5; // m; a corridor is two tiles wide and a wall one thick
export const WALL_H = 2.1;

export const KNIGHT = {
  r: 0.5,
  hp: 100,
  speed: 6.6, // m/s
  accel: 16, // how fast the velocity chases the wish, per second
  turn: 16, // rad/s
  guard: 100, // what a guard can take before it breaks
  guardBack: 28, // per second, once left alone
  guardWait: 30, // ticks without a blow before it comes back
  healWait: 150, // the same for health
  heal: 14,
  raise: 2, // ticks from pressing guard to being covered
  stagger: 27, // ticks a broken guard leaves you open
  flinch: 6, // ticks a clean hit takes from you
  safe: 45, // ticks of protection after a spawn; a swing gives it up
  back: 24, // ticks down before a knight is back at an outer spawn: long enough to see who did it
};

/*
 * windup / active / recover in ticks. arc is the whole sweep in radians. guard is what a blow takes from a shield; a
 * bare weapon held up to block pays BARE_GUARD times that. push is metres per second of recoil on whoever is hit.
 */
export const WEAPONS = {
  sword: { damage: 26, guard: 20, reach: 1.75, arc: 1.6, windup: 5, active: 2, recover: 7, push: 5, lunge: 3, turn: 0.35 },
  axe: { damage: 42, guard: 34, reach: 2.05, arc: 3.7, windup: 11, active: 3, recover: 14, push: 8, lunge: 2, turn: 0.2, twoHands: true },
  mace: { damage: 34, guard: 62, reach: 1.6, arc: 1.2, windup: 9, active: 2, recover: 12, push: 9, lunge: 3.5, turn: 0.25 },
};
export const BARE_GUARD = 1.8;
export const GUARD_ARC = { bare: 1.7, shield: 2.5 };
export const SLOW = { guard: 0.5, windup: 0.55, active: 0.5, recover: 0.7, stagger: 0.25, flinch: 0.4 };
export const STAND = { reach: 1.7, back: 12 * HZ };

export const MATCH = { ticks: 180 * HZ, countdown: 3 * HZ };

// Two teams for now; the shape is part of the identity, never the colour alone.
export const TEAMS = [
  { id: 0, key: "team.cyan", shape: "chevron", css: "#2fd0cf", rgb: [0.1, 0.66, 0.7] },
  { id: 1, key: "team.coral", shape: "disc", css: "#ff6b57", rgb: [0.93, 0.24, 0.2] },
];

export const SKILLS = {
  easy: { react: 13, block: 0.3, pause: [20, 44], aim: 0.34, gear: 0.45, flank: 0.2 },
  normal: { react: 8, block: 0.6, pause: [9, 26], aim: 0.18, gear: 0.6, flank: 0.55 },
  hard: { react: 5, block: 0.85, pause: [3, 14], aim: 0.08, gear: 0.65, flank: 0.85 },
};

// Best first. A device that cannot hold QUALITY_FPS is moved down until it can (js/quality.js).
export const QUALITY_FPS = 30;
export const QUALITY_LEVELS = [
  { name: "high", dpr: 2, sparks: 1 },
  { name: "medium", dpr: 1.4, sparks: 0.8 },
  { name: "low", dpr: 1, sparks: 0.5 },
  { name: "potato", dpr: 0.7, sparks: 0.3 },
];
