/*
 * yard.js — the training ground: a round castle courtyard behind barred gates, every weapon on a stand, and dummies of straw that
 * stand in a crowd, in a row and alone, because that is what the special attacks differ on. It is a map like any other and
 * the match in it follows the ordinary rules, so a blow is worth here what it is worth outside. tend() is all that is
 * different: nothing takes long to come back, you least of all.
 *
 * TWO MACHINES TO GUARD AGAINST, one that cuts and one that casts (mobs.js, machine()). They do real harm.
 */
import { KNIGHT, MOBS, HZ } from "../config.js";

const MID = 5, at = (x, z) => [MID + x / 4.5, MID - z / 4.5]; // metres from the middle, written as cells
const CROWD = [[-5.6, 3], [-3.7, 3.9], [-6.9, 4.8], [-5, 5.7], [-3.1, 6.6]], ROW = [[3.2, 0.6], [3.2, 4.4], [3.2, 8.2]], ALONE = [[8.6, 4.4], [-12, 1.5]], MACHINES = [["striker", -10.5, -6], ["caster", 10.5, -2]];
const RACK = [["mace", -12.3, 9.6], ["axe", -9.5, 12.4], ["sword", -6.1, 14.3], ["shield", 6.1, 14.3], ["ember", 9.5, 12.4], ["ice", 12.3, 9.6]];

export const yard = () => ({
  version: 2, name: "The Training Yard", seed: 0, cells: [11, 11], rooms: [], passages: [], arena: { r: 18, th: 1.2, gates: [[5, 1, 1.75], [9, 5, 1.75], [5, 9, 1.75], [1, 5, 1.75]] },
  spawns: [[at(0, -9)]], halls: [[at(0, -9)]], cover: [[14.8, 2.5, 13.6, 5.2, 0.5], [-14.8, 2.5, -13.6, 5.2, 0.5]], stands: RACK.map(([kind, x, z]) => [kind, ...at(x, z)]),
  camps: [...CROWD, ...ROW, ...ALONE].map(([x, z]) => ({ at: at(x, z), tier: 1, crew: ["dummy"], room: false, side: 0 })).concat(MACHINES.map(([kind, x, z]) => ({ at: at(x, z), yaw: Math.PI, tier: 1, crew: [kind], room: false, side: 0 }))),
});

/** after every tick: special attacks are back in two seconds, a stand is filled again, straw is soon put up straight, and whoever falls is back at once with what they held */
export function tend(w) {
  for (const k of w.knights) k.cool = k.cool.map((c) => Math.min(c, 2 * HZ)); for (const s of w.stands) s.back = Math.min(s.back, 2 * HZ);
  for (const k of w.knights) if (!k.alive) (k.back = 1), (k.kept ??= [k.weapon, k.shield]); else if (k.kept) ([k.weapon, k.shield] = k.kept), (k.kept = null);
  for (const m of w.units) if (m.kind) {
    if (MOBS[m.kind].fixed) Object.assign(m, { x: m.home.x, z: m.home.z, vx: 0, vz: 0 });
    if (m.alive) { if (m.quiet > 2 * HZ) m.hp = m.max; m.gone = 0; continue; } if (++m.gone < 1.5 * HZ) continue;
    Object.assign(m, { ...m.home, px: m.home.x, pz: m.home.z, vx: 0, vz: 0, hp: m.max, guard: KNIGHT.guard, alive: true, cold: 0, state: "none", t: 0 }); w.events.push({ id: w.eventId++, tick: w.tick, type: "spawn", who: m.id, x: m.x, z: m.z });
  }
}
/** hands empty again: both choices of special attack, and the weapon you came with */
export function afresh(k, weapon) { Object.assign(k, { arts: [null, null, null], cool: [0, 0, 0], weapon, shield: false, using: null, state: "none", t: 0, art: 0, artT: 0 }); }
