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

/*
 * Who you choose to be. A knight finds weapons and shields in the maze, a mage finds a stronger staff. Neither may be
 * needed: each must have a fair chance alone.
 */
export const ROLES = {
  knight: { hp: 100, speed: 1, weapon: "sword", finds: ["sword", "axe", "mace", "shield"] },
  mage: { hp: 70, speed: 0.92, weapon: "staff", finds: ["ember"] },
};
export const MAGES = (perTeam) => (perTeam >= 6 ? 2 : perTeam >= 2 ? 1 : 0); // on each side, the player among them

export const KNIGHT = {
  r: 0.5,
  speed: 6.6, // m/s
  accel: 16, // how fast the velocity chases the wish, per second
  turn: 16, // rad/s
  guard: 100, // what a guard can take before it breaks
  guardBack: 28, // per second, once left alone
  guardWait: 30, // ticks without a blow before it comes back
  healWait: 210, // the same for health
  heal: 14,
  raise: 1, // ticks from pressing guard to being covered
  parry: 11, // a guard raised no longer ago than this when the blow lands is a perfect one
  parried: 24, // ticks it leaves the attacker open
  stagger: 27, // ticks a broken guard leaves you open
  flinch: 6, // ticks a clean hit takes from you
  safe: 45, // ticks of protection after a spawn; a swing gives it up
  back: 24, // ticks down before a knight is back at an outer spawn: long enough to see who did it
};

/*
 * windup / active / recover in ticks. arc is the whole sweep in radians. guard is what a blow takes from a shield; a
 * bare weapon held up to block pays BARE_GUARD times that. push is metres per second of recoil on whoever is hit.
 *
 * One with a `speed` is a staff: instead of cutting it lets go of a bolt that flies straight, `speed` m/s for `range`
 * metres, `size` wide, over allies, until it meets stone or an opponent. blast: { r, damage } also reaches whoever
 * stands near where it ends and is not behind stone.
 */
export const WEAPONS = {
  sword: { damage: 26, guard: 20, reach: 1.75, arc: 1.6, windup: 7, active: 2, recover: 7, push: 5, lunge: 5, turn: 0.35 },
  axe: { damage: 42, guard: 34, reach: 2.05, arc: 3.7, windup: 11, active: 3, recover: 14, push: 8, lunge: 4, turn: 0.2, twoHands: true },
  mace: { damage: 34, guard: 62, reach: 1.6, arc: 1.2, windup: 9, active: 2, recover: 12, push: 9, lunge: 5, turn: 0.25 },
  staff: { damage: 22, guard: 22, speed: 15, range: 17, size: 0.28, windup: 11, active: 2, recover: 11, push: 16, turn: 0.6 },
  ember: { damage: 30, guard: 34, speed: 12, range: 17, size: 0.4, windup: 16, active: 2, recover: 16, push: 18, turn: 0.5, blast: { r: 2.4, damage: 13 } },
};
export const BARE_GUARD = 1.3;
export const GUARD_ARC = { bare: 2.2, shield: 2.9 };
export const SLOW = { guard: 0.5, windup: 0.55, active: 0.5, recover: 0.7, stagger: 0.25, flinch: 0.4 };
export const STAND = { reach: 1.7, back: 12 * HZ };

export const SIGHT = 27; // m; how far anyone sees along an open line (js/sim/sight.js)

export const MATCH = { ticks: 180 * HZ, countdown: 3 * HZ };

// Two teams for now; the shape is part of the identity, never the colour alone.
export const TEAMS = [
  { id: 0, key: "team.cyan", shape: "chevron", css: "#2fd0cf", rgb: [0.1, 0.66, 0.7] },
  { id: 1, key: "team.coral", shape: "disc", css: "#ff6b57", rgb: [0.93, 0.24, 0.2] },
];

/*
 * How bots differ. tell: extra ticks of wind-up, so a person can see a blow coming and answer it. react: ticks before a
 * bot answers yours. gang: how many may press one knight at once; the rest hold off until it is their turn. lead: how
 * much of a target's running a bot mage allows for.
 */
export const SKILLS = {
  easy: { tell: 8, react: 12, block: 0.2, pause: [22, 46], aim: 0.3, gear: 0.4, flank: 0.1, gang: 1, lead: 0 },
  normal: { tell: 5, react: 8, block: 0.45, pause: [6, 18], aim: 0.14, gear: 0.6, flank: 0.4, gang: 1, lead: 0.5 },
  hard: { tell: 2, react: 6, block: 0.7, pause: [6, 18], aim: 0.1, gear: 0.65, flank: 0.8, gang: 2, lead: 0.9 },
};

// Best first. A device that cannot hold QUALITY_FPS is moved down until it can (js/quality.js).
export const QUALITY_FPS = 30;
export const QUALITY_LEVELS = [
  { name: "high", dpr: 2, sparks: 1 },
  { name: "medium", dpr: 1.4, sparks: 0.8 },
  { name: "low", dpr: 1, sparks: 0.5 },
  { name: "potato", dpr: 0.7, sparks: 0.3 },
];
