/*
 * sight.js — who sees what. One rule for the picture, for sound rings and, later, for what a peer needs to be told: a
 * knight sees along an open line, SIGHT metres at most, and what they cannot see is neither drawn nor known to them.
 * The number of knights in inSight() is K_visible for that knight.
 */
import { hypot } from "./trig.js";
import { SIGHT, KNIGHT } from "../config.js";

export const seesPoint = (map, a, x, z) => hypot(x - a.x, z - a.z) < SIGHT && map.clear(a.x, a.z, x, z);
/** any part of them: the middle or either shoulder, so nobody pops out of a corner whole */
export function seesKnight(map, a, o) {
  const dx = o.x - a.x, dz = o.z - a.z, d = hypot(dx, dz) || 1, s = (KNIGHT.r * 0.8) / d;
  return d < SIGHT && (map.clear(a.x, a.z, o.x, o.z) || map.clear(a.x, a.z, o.x + dz * s, o.z - dx * s) || map.clear(a.x, a.z, o.x - dz * s, o.z + dx * s));
}
/** ids of every other knight (or of everybody `among`) this knight can see, friend or foe, into a set that is kept */
export function inSight(world, me, out, among = world.knights) { out.clear(); for (const o of among) if (o !== me && seesKnight(world.map, me, o)) out.add(o.id); return out; }
