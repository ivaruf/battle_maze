/* stand-in.mjs — a player with ordinary hands, for comparing difficulties: sees everything LATE ticks late, aims a
 * little off, guards about half the wind-ups and otherwise strikes when somebody is near. It is put back on the arena
 * As a mage it stays seven metres off and shoots where they were going. It is put back on the arena
 * floor whenever it strays, so this measures fighting only. A yardstick between builds, no evidence of how it feels. */
import { createRng } from "../js/sim/rng.js";
import { WEAPONS } from "../js/config.js";
export const LATE = 9; // 300 ms before anything is noticed; a guard comes up to 200 ms later still

/** at: { x, z } stays near that place instead of on the arena floor, for fighting a camp */
export function standIn(world, seed, at = null) {
  const rng = createRng(seed), past = [], mage = world.knights[0].role === "mage", { map } = world; let wait = 0, off = 0, seen = -1, guard = false, hand = 0;
  return () => {
    const me = world.knights[0]; if (!at && me.alive && Math.hypot(me.x, me.z) > 12) (me.x = me.px = -5), (me.z = me.pz = 0);
    past.push((at ? world.live : world.knights).map((k) => ({ id: k.id, team: k.team, alive: k.alive, x: k.x, z: k.z, vx: k.vx, vz: k.vz, yaw: k.yaw, state: k.state }))); if (past.length > LATE) past.shift();
    let foe = null, d = 14; for (const k of past[0]) { const q = Math.hypot(k.x - me.x, k.z - me.z) - (k.state === "windup" ? 1 : 0); if (k.alive && k.team !== me.team && q < d && map.clear(me.x, me.z, k.x, k.z)) (d = q), (foe = k); }
    if (!foe && at) { const [x, z] = map.road(me.x, me.z, at.x, at.z), l = Math.hypot(x, z) || 1; return { mx: x / l, mz: z / l, aim: Math.atan2(x, z) }; }
    if (!foe) { const l = Math.hypot(me.x, me.z) || 1; return { mx: -me.z / l, mz: me.x / l, aim: me.yaw }; } // round the arena until somebody shows
    if (world.tick % 12 === 0) off = (rng() - 0.5) * 0.5;
    const dx = foe.x - me.x, dz = foe.z - me.z, l = Math.hypot(dx, dz) || 1, threat = foe.state === "windup" && l < 3.4 && !WEAPONS[world.units[foe.id].weapon].speed;
    if (threat && seen !== foe.id) (seen = foe.id), (guard = rng() < 0.55), (hand = Math.floor(rng() * 7)); if (!threat && foe.state !== "active") seen = -1;
    if (wait > 0) wait--; const strike = !threat && l < 2.4 && wait === 0; if (strike) wait = 14 + Math.floor(rng() * 14);
    if (mage) { const shoot = l < 13 && wait === 0 && !(threat && guard), t = l / 15 + LATE / 30, go = l < 6 ? -1 : l > 9 ? 1 : 0; if (shoot) wait = 24 + Math.floor(rng() * 14); return { mx: (dx / l) * go - (dz / l) * 0.5, mz: (dz / l) * go + (dx / l) * 0.5, aim: Math.atan2(dx + foe.vx * t, dz + foe.vz * t) + off * 0.4, attack: shoot, guard: seen >= 0 && guard && hand-- <= 0 }; }
    const go = l > 1.9 ? 1 : me.hp < 40 ? -1 : 0; return { mx: (dx / l) * go, mz: (dz / l) * go, aim: Math.atan2(dx, dz) + off, attack: strike, guard: seen >= 0 && guard && hand-- <= 0 };
  };
}
/** defeats made and suffered by the stand-in over n matches */
export function trial(createMatch, perTeam, skill, n = 16, role = "knight") {
  let kills = 0, falls = 0, parries = 0, blocks = 0, hurt = 0, won = 0;
  for (let g = 0; g < n; g++) { const m = createMatch({ seed: 5000 + g * 7717, perTeam, skill, role, humans: [0], ticks: 90 * 30, delve: 0 }), hand = standIn(m.world, g * 131 + 5); while (m.world.phase !== "over") for (const e of m.step({ 0: hand() })) if (e.whom === 0) (e.type === "parry" ? parries++ : e.type === "block" ? blocks++ : e.type === "hit" ? hurt++ : 0); kills += m.world.knights[0].kills; falls += m.world.knights[0].falls; won += m.world.result.winner === 0; }
  return { role, perTeam, skill, kills, falls, ratio: +(kills / Math.max(1, falls)).toFixed(2), blocked: +((parries + blocks) / Math.max(1, parries + blocks + hurt)).toFixed(2), parries, won: `${won}/${n}` };
}
/** alone against a camp at level 1, from its edge: how often is it cleared, in how long, and with what health left? */
export function raid(createMatch, tier, captain, role = "knight", n = 24) {
  let won = 0, secs = 0, hp = 0, tried = 0;
  for (let g = 0; g < n; g++) {
    const m = createMatch({ seed: 900 + g, maze: 1 + (g % 6), perTeam: 1, role, humans: [0, 1], countdown: 1 }), w = m.world, c = w.camps.filter((c) => c.tier === tier && (c.crew[0] === "captain") === captain)[g % 3]; if (!c) continue; tried++;
    m.step(); const me = w.knights[0], a = w.map.field(w.map.near(c.x, c.z)); let i = w.map.near(me.x, me.z); while (a[i] > 80) i = w.map.steps.map(([x, y]) => i + x + y * w.map.w).filter((q) => w.map.open[q]).sort((p, q) => a[p] - a[q])[0]; // about twelve metres down the road
    me.x = me.px = w.map.X((i % w.map.w) + 0.5); me.z = me.pz = w.map.Z(((i / w.map.w) | 0) + 0.5); const hand = standIn(w, g * 17 + 3, c); let t = 0;
    while (t++ < 60 * 30 && me.falls === 0 && c.mobs.some((o) => o.alive)) m.step({ 0: hand() }); if (!c.mobs.some((o) => o.alive)) (won++, (secs += t / 30), (hp += me.hp / me.max));
  }
  return { tier, captain, role, won, tried, secs: +(secs / (won || 1)).toFixed(1), hp: +(hp / (won || 1)).toFixed(2) };
}
