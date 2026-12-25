/*
 * config.js — every number that decides how Battle Maze plays and looks.
 *
 * The simulation counts in ticks and metres. x runs right, z runs up the screen (north), yaw 0 looks north and grows
 * clockwise, so a direction is (sin yaw, cos yaw). Nothing here is read from the clock.
 */
// Raise it with every change of the rules in js/sim: two devices that disagree on it may not play together (js/net/room.js), and
// a small change can leave the short match compared there as it was. 2: raiders forget whoever is gone. 3: the ice staff
export const RULES = 3;
export const HZ = 30;
export const DT = 1 / HZ;
export const TILE = 1.5; // m; a corridor is two tiles wide and a wall one thick
export const WALL_H = 2.1;

/*
 * Who you choose to be. A knight finds weapons and shields in the maze, a mage finds stronger staffs. Neither may be
 * needed: each must have a fair chance alone.
 */
export const ROLES = {
  knight: { hp: 100, speed: 1, weapon: "sword", finds: ["sword", "axe", "mace", "shield"], arts: [["charge", "brace"], ["whirl", "quake"], ["leap"]] },
  mage: { hp: 70, speed: 0.92, weapon: "staff", finds: ["ember", "ice"], arts: [["blink", "frost"], ["storm", "fan"], ["meteor"]] },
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
  rest: 120, // the same once the gates are open: the hall is close, so the wait has to stand in for the walk
};

/*
 * windup / active / recover in ticks. arc is the whole sweep in radians. guard is what a blow takes from a shield; a
 * bare weapon held up to block pays BARE_GUARD times that. push is metres per second of recoil on whoever is hit.
 *
 * One with a `speed` is a staff: instead of cutting it lets go of a bolt that flies straight, `speed` m/s for `range`
 * metres, `size` wide, over allies, until it meets stone or an opponent. blast: { r, damage } also reaches whoever
 * stands near where it ends and is not behind stone. cold: ticks of slow feet for whoever it hits, less than from one bolt
 * to the next, so there is always a moment to get away.
 */
export const WEAPONS = {
  sword: { damage: 26, guard: 20, reach: 1.75, arc: 1.6, windup: 7, active: 2, recover: 7, push: 5, lunge: 5, turn: 0.35 },
  axe: { damage: 42, guard: 34, reach: 2.05, arc: 3.7, windup: 11, active: 3, recover: 14, push: 8, lunge: 4, turn: 0.2, twoHands: true },
  mace: { damage: 34, guard: 62, reach: 1.6, arc: 1.2, windup: 9, active: 2, recover: 12, push: 9, lunge: 5, turn: 0.25 },
  staff: { damage: 22, guard: 22, speed: 15, range: 17, size: 0.28, windup: 11, active: 2, recover: 11, push: 16, turn: 0.6 },
  // what the raiders carry: slow to fall and light, but for a captain's maul. `thrown` flies like a bolt and has no magic in it
  cudgel: { damage: 8, guard: 10, reach: 1.45, arc: 1.3, windup: 15, active: 2, recover: 12, push: 3, lunge: 3, turn: 0.3 },
  javelin: { damage: 9, guard: 10, speed: 13, range: 14, size: 0.14, windup: 20, active: 2, recover: 14, push: 3, turn: 0.5, thrown: true },
  maul: { damage: 24, guard: 45, reach: 2.1, arc: 1.5, windup: 22, active: 3, recover: 18, push: 11, lunge: 5, turn: 0.15 },
  ember: { damage: 30, guard: 34, speed: 12, range: 17, size: 0.4, windup: 16, active: 2, recover: 16, push: 18, turn: 0.5, blast: { r: 2.4, damage: 13 } },
  ice: { damage: 21, guard: 22, speed: 16, range: 17, size: 0.32, windup: 12, active: 2, recover: 14, push: 8, turn: 0.6, cold: 22 },
};
/*
 * The special attacks: at each level in LEVEL.arts a knight chooses one of two (ROLES.arts), and at the top there is only
 * the great one. Each has a clock of its own, `cool` ticks from the
 * moment it is let go. Called off before that, it costs nothing. While one is under way it stands in for the weapon in
 * hand, so it is read, guarded and answered like any other blow.
 *
 * dash: metres per second straight ahead while it is active. step: gone at once, that many metres the way you are going,
 * leaving a shove behind. delay: it falls on a marked piece of ground, `r` round, that many ticks later, on whoever
 * has not left it. A guard held up takes it wherever it comes from. r without delay: at once, round your own feet.
 * firm: ticks of standing fast, `soak` of every blow gone and no blow stops you. cold: ticks of slow feet for whoever it
 * hits. line: metres ahead at which it breaks out of the ground, one after the other, `gap` ticks apart. fan: so many
 * bolts across `arc`. leap: you go there yourself, over everybody's heads. rain: so many falls within `wide` metres.
 */
export const ARTS = {
  charge: { cool: 8 * HZ, damage: 24, guard: 45, reach: 1.35, arc: 2, windup: 6, active: 9, recover: 9, push: 15, dash: 17, turn: 0.12 },
  whirl: { cool: 20 * HZ, damage: 42, guard: 58, reach: 2.9, arc: 6.2832, windup: 13, active: 6, recover: 15, push: 14, turn: 0.2 },
  blink: { cool: 9 * HZ, damage: 14, guard: 15, r: 2.4, step: 5.5, push: 16 },
  storm: { cool: 22 * HZ, damage: 56, guard: 58, range: 13, r: 3.4, delay: 24, windup: 12, active: 2, recover: 12, push: 13, turn: 0.5 },
  brace: { cool: 14 * HZ, firm: 3 * HZ, soak: 0.6 },
  frost: { cool: 13 * HZ, damage: 14, guard: 20, r: 3.6, cold: 2.5 * HZ, windup: 6, active: 2, recover: 8, push: 4, turn: 0.5 },
  quake: { cool: 18 * HZ, damage: 40, guard: 50, r: 1.75, line: [2.3, 6.2, 10.1], delay: 12, gap: 5, windup: 13, active: 3, recover: 14, push: 6, turn: 0.25 },
  fan: { cool: 15 * HZ, damage: 21, guard: 22, speed: 14, range: 12, size: 0.3, fan: 5, arc: 0.9, windup: 12, active: 2, recover: 13, push: 9, turn: 0.5 },
  leap: { cool: 60 * HZ, damage: 80, guard: 100, range: 9, r: 4.2, delay: 22, windup: 9, active: 22, recover: 14, push: 17, turn: 0.3, leap: 3.4 },
  meteor: { cool: 60 * HZ, damage: 40, guard: 40, range: 13, r: 2.3, delay: 24, gap: 8, rain: 10, wide: 5.6, windup: 18, active: 3, recover: 14, push: 9, turn: 0.4 },
};
export const ARMS = { ...WEAPONS, ...ARTS };
/** what is behind the blow this unit is making, or would make */
export const armOf = (k) => ARMS[k.using ?? k.weapon];
export const BARE_GUARD = 1.3;
export const GUARD_ARC = { bare: 2.2, shield: 2.9 };
export const SLOW = { guard: 0.5, windup: 0.55, active: 0.5, recover: 0.7, stagger: 0.25, flinch: 0.4, cold: 0.45 };
export const STAND = { reach: 1.7, back: 12 * HZ };

export const SIGHT = 27; // m; how far anyone sees along an open line (js/sim/sight.js)

// delve: how long the arena's gates stay barred while both sides grow in the maze. ticks: the whole match.
export const MATCH = { delve: 180 * HZ, ticks: 330 * HZ, countdown: 3 * HZ };

/*
 * Growing. A level gives might (damage) and health, the same share of both, so two knights of one level take as long to
 * settle it at 10 as at 1. need() climbs, so whoever is behind catches up. Allies near a kill get `share` of it each,
 * which is worth more in all than fighting apart; the rest of the side gets `far`, so nobody is left behind for good. A felled knight is worth
 * most to whoever is below them: a way back, not a way to run off with the match.
 */
export const LEVEL = { top: 10, arts: [3, 7, 10], might: 0.07, hp: 0.07, heal: 0.4, near: 16, share: 0.7, far: 0.2, need: (level) => 40 + 24 * (level - 1), knight: (theirs, yours) => 15 + 20 * Math.max(0, theirs - yours) };

// The raiders. A camp's tier multiplies health, blow and worth.
export const MOBS = {
  raider: { hp: 25, speed: 0.66, weapon: "cudgel", xp: 8, pause: [20, 55] },
  thrower: { hp: 18, speed: 0.6, weapon: "javelin", xp: 9, pause: [45, 90] },
  dummy: { hp: 260, speed: 0.4, weapon: "cudgel", xp: 0, pause: [99, 99] }, // straw, in the training ground alone (js/sim/yard.js)
  // the two machines beside it: bolted down (`fixed`), they turn to whoever is in front of them, `sees` metres and `cone` radians to either side,
  // and use the knights' own `arms` in turn with a Medium bot's tell, so what is learnt here holds outside. might: a level 10's
  striker: { hp: 900, speed: 0, weapon: "sword", xp: 0, pause: [30, 60], fixed: true, sees: 4, cone: 1.5, tell: 5, might: 1.6, arms: ["sword", "sword", "axe"] },
  caster: { hp: 900, speed: 0, weapon: "staff", xp: 0, pause: [24, 54], fixed: true, sees: 11.5, cone: 0.5, tell: 5, might: 1.6, arms: ["staff", "ice", "ember"] },
  captain: { hp: 130, speed: 0.62, weapon: "maul", xp: 60, pause: [14, 34], size: 1.22 },
};
export const TIERS = [null, { hp: 1, might: 1, xp: 1, rgb: [0.72, 0.5, 0.24] }, { hp: 1.5, might: 1.35, xp: 1.6, rgb: [0.5, 0.34, 0.62] }, { hp: 2.1, might: 1.7, xp: 2.4, rgb: [0.23, 0.24, 0.3] }];
// see and keep: metres at which a raider notices a knight, and loses them again. gang: how many strike at one knight at once
export const CAMP = { wake: 26, beat: 6, refill: 45 * HZ, see: 10, keep: 15, leash: 14, gang: 2 };

// The shape is part of the identity, never the colour alone. `rgb` is cloth in the sun, `css` the same on a dark panel.
export const TEAMS = [
  { id: 0, key: "team.cyan", shape: "chevron", css: "#45a3a3", rgb: [0.05, 0.38, 0.4] },
  { id: 1, key: "team.coral", shape: "disc", css: "#c9543d", rgb: [0.6, 0.14, 0.09] },
  { id: 2, key: "team.gold", shape: "star", css: "#d6a440", rgb: [0.74, 0.48, 0.08] },
  { id: 3, key: "team.violet", shape: "diamond", css: "#9474c8", rgb: [0.3, 0.15, 0.52] },
  { id: 4, key: "team.lime", shape: "peak", css: "#84a24a", rgb: [0.24, 0.4, 0.1] },
  { id: 5, key: "team.rose", shape: "heart", css: "#d0809f", rgb: [0.72, 0.3, 0.45] },
  { id: 6, key: "team.ivory", shape: "cross", css: "#ddd3bb", rgb: [0.78, 0.74, 0.64] },
  { id: 7, key: "team.blue", shape: "tower", css: "#6385cf", rgb: [0.09, 0.19, 0.55] },
];
/** the side as light instead of cloth: spells, sparks, the sweep of a blade */
for (const t of TEAMS) t.glow = [1, 3, 5].map((i) => parseInt(t.css.slice(i, i + 2), 16) / 255);
/** what can be asked for, and how many knights one match may hold */
export const COUNTS = [2, 3, 4, 6, 8], SIZES = [1, 2, 4, 6], CROWD = 32;
export const fits = (teams, size) => SIZES.includes(size) && teams * size <= CROWD;

/*
 * How bots differ. tell: extra ticks of wind-up, so a person can see a blow coming and answer it. react: ticks before a
 * bot answers yours. gang: how many may press one knight at once; the rest hold off until it is their turn. lead: how
 * much of a target's running a bot mage allows for. art: how readily they use a special attack that would land.
 */
export const SKILLS = {
  easy: { tell: 8, react: 12, block: 0.2, pause: [22, 46], aim: 0.3, gear: 0.4, flank: 0.1, gang: 1, lead: 0, art: 0.1 },
  normal: { tell: 5, react: 8, block: 0.45, pause: [6, 18], aim: 0.14, gear: 0.6, flank: 0.4, gang: 1, lead: 0.5, art: 0.35 },
  hard: { tell: 2, react: 6, block: 0.7, pause: [6, 18], aim: 0.1, gear: 0.65, flank: 0.8, gang: 2, lead: 0.9, art: 0.7 },
};

// Best first. A device that cannot hold QUALITY_FPS is moved down until it can (js/quality.js).
export const QUALITY_FPS = 30;
export const QUALITY_LEVELS = [
  { name: "high", dpr: 2, sparks: 1 },
  { name: "medium", dpr: 1.4, sparks: 0.8 },
  { name: "low", dpr: 1, sparks: 0.5 },
  { name: "potato", dpr: 0.7, sparks: 0.3 },
];
