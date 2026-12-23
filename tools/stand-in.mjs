/* stand-in.mjs — a player with ordinary hands, for comparing difficulties: sees everything LATE ticks late, aims a
 * little off, guards about half the wind-ups and otherwise strikes when somebody is near. It is put back on the arena
 * floor whenever it strays, so this measures fighting only. A yardstick between builds, no evidence of how it feels. */
import { createRng } from "../js/sim/rng.js";
export const LATE = 9; // 300 ms before anything is noticed; a guard comes up to 200 ms later still

export function standIn(world, seed) {
  const rng = createRng(seed), past = []; let wait = 0, off = 0, seen = -1, guard = false, hand = 0;
  return () => {
    const me = world.knights[0]; if (me.alive && Math.hypot(me.x, me.z) > 12) (me.x = me.px = -5), (me.z = me.pz = 0);
    past.push(world.knights.map((k) => ({ id: k.id, team: k.team, alive: k.alive, x: k.x, z: k.z, yaw: k.yaw, state: k.state }))); if (past.length > LATE) past.shift();
    let foe = null, d = 14; for (const k of past[0]) { const q = Math.hypot(k.x - me.x, k.z - me.z) - (k.state === "windup" ? 1 : 0); if (k.alive && k.team !== me.team && q < d) (d = q), (foe = k); }
    if (!foe) return { mx: 0, mz: 0, aim: me.yaw };
    if (world.tick % 12 === 0) off = (rng() - 0.5) * 0.5;
    const dx = foe.x - me.x, dz = foe.z - me.z, l = Math.hypot(dx, dz) || 1, threat = foe.state === "windup" && l < 3.4;
    if (threat && seen !== foe.id) (seen = foe.id), (guard = rng() < 0.55), (hand = Math.floor(rng() * 7)); if (!threat && foe.state !== "active") seen = -1;
    if (wait > 0) wait--; const strike = !threat && l < 2.4 && wait === 0; if (strike) wait = 14 + Math.floor(rng() * 14);
    const go = l > 1.9 ? 1 : me.hp < 40 ? -1 : 0; return { mx: (dx / l) * go, mz: (dz / l) * go, aim: Math.atan2(dx, dz) + off, attack: strike, guard: seen >= 0 && guard && hand-- <= 0 };
  };
}
/** defeats made and suffered by the stand-in over n matches */
export function trial(createMatch, perTeam, skill, n = 16) {
  let kills = 0, falls = 0, parries = 0, blocks = 0, hurt = 0, won = 0;
  for (let g = 0; g < n; g++) { const m = createMatch({ seed: 5000 + g * 7717, perTeam, skill, humans: [0], ticks: 90 * 30 }), hand = standIn(m.world, g * 131 + 5); while (m.world.phase !== "over") for (const e of m.step({ 0: hand() })) if (e.whom === 0) (e.type === "parry" ? parries++ : e.type === "block" ? blocks++ : e.type === "hit" ? hurt++ : 0); kills += m.world.knights[0].kills; falls += m.world.knights[0].falls; won += m.world.result.winner === 0; }
  return { perTeam, skill, kills, falls, ratio: +(kills / Math.max(1, falls)).toFixed(2), blocked: +((parries + blocks) / Math.max(1, parries + blocks + hurt)).toFixed(2), parries, won: `${won}/${n}` };
}
