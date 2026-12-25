/*
 * mobs.js — the raiders who have moved into the maze: weak one by one, in camps, worth experience.
 *
 * THE CAMP IS THE UNIT, with a peer-to-peer swarm in mind. A camp reads nothing but itself and the knights within WAKE
 * metres of it, and draws from a random stream of its own. So it gives the same answer whoever computes it, a camp with
 * nobody near is asleep and costs nothing, and later one nearby peer can run it and tell only the others who are near.
 *
 * A raider keeps to its post until it sees a knight or is struck, warns the rest of its camp, and gives up when it has
 * been drawn LEASH metres from home. Two at most strike at one knight at a time; the rest crowd round.
 */
import { atan2, hypot } from "./trig.js";
import { MOBS, WEAPONS, KNIGHT, CAMP } from "../config.js";
import { createRng } from "./rng.js";
import { wrap } from "./world.js";

/** the posts of a camp: round the middle of a room, or along a lane */
export function posts(map, c, n) {
  const p = { x: c.x, z: c.z }, a = (n * 2.4) % 6.2832, far = c.room ? 2.3 : 0.7 * (n > 0);
  p.x += Math.sign(wrap(a) || 1) * (c.room ? far : 0.8) * (n % 3 ? 1 : 0.4); p.z += (n % 2 ? -1 : 1) * (c.room ? far * (n > 3 ? 0.4 : 1) : 0.8 * (n > 1 ? 1.6 : 0.6));
  map.hit(p, KNIGHT.r); return p;
}

export function createCamps(w, seed) {
  const { map } = w;
  w.camps = map.camps.map((c) => ({ ...c, mobs: w.units.filter((u) => u.camp === c.id), rng: createRng(seed * 131 + c.id * 6151 + 7), awake: false, empty: 0 }));

  const settle = (m) => Object.assign(m, { x: m.home.x, z: m.home.z, px: m.home.x, pz: m.home.z, vx: 0, vz: 0, yaw: m.home.yaw, hp: m.max, guard: KNIGHT.guard, alive: true, state: "none", t: 0, foe: null, back: false, wait: 0, hits: [], buffer: 0, up: 0 });
  /** once a tick: who is awake? A camp left alone goes back to its posts, and one with losses fills up again in time */
  function rouse() {
    for (const c of w.camps) {
      if ((w.tick + c.id) % CAMP.beat) continue;
      const near = w.knights.some((k) => k.alive && hypot(k.x - c.x, k.z - c.z) < CAMP.wake);
      if (near) { c.awake = true; c.empty = 0; continue; }
      if (c.awake) { c.awake = false; for (const m of c.mobs) if (m.alive) settle(m); }
      if (c.mobs.some((m) => !m.alive) && (c.empty += CAMP.beat) >= CAMP.refill) { c.empty = 0; c.mobs.forEach(settle); }
    }
  }

  const sees = (m, k, far) => k.alive && hypot(k.x - m.x, k.z - m.z) < far && map.clear(m.x, m.z, k.x, k.z);
  const near = (m, k) => k.alive && hypot(k.x - m.x, k.z - m.z) < CAMP.keep;
  /** a machine in the training ground: whoever stands in front of it gets one blow after another, never quite in time */
  function machine(m) {
    const M = MOBS[m.kind], out = { mx: 0, mz: 0, aim: m.home.yaw, attack: false, guard: false, take: false }, way = (k) => atan2(k.x - m.x, k.z - m.z); if (m.wait > 0) m.wait--;
    const o = w.knights.find((k) => k.safe === 0 && sees(m, k, M.sees) && Math.abs(wrap(way(k) - m.home.yaw)) < M.cone); if (!o) { m.wait = Math.max(m.wait, 20); return out; }
    out.aim = way(o); if (m.state !== "none" || m.wait > 0 || Math.abs(wrap(out.aim - m.yaw)) > 0.2) return out;
    m.look = ((m.look ?? -1) + 1) % M.arms.length; m.weapon = M.arms[m.look]; const W = WEAPONS[m.weapon]; m.wait = W.windup + M.tell + W.active + W.recover + w.camps[m.camp].rng.int(...M.pause); out.attack = true; return out;
  }
  function think(m) {
    if (MOBS[m.kind].fixed) return machine(m);
    const c = w.camps[m.camp], W = WEAPONS[m.weapon], out = { mx: 0, mz: 0, aim: m.yaw, attack: false, guard: false, take: false }, home = hypot(m.home.x - m.x, m.home.z - m.z);
    if (m.wait > 0) m.wait--;
    if ((w.tick + m.id) % 8 === 0) {
      let foe = null, bd = 1e9; for (const k of w.knights) if (sees(m, k, m.foe === k.id ? CAMP.keep : CAMP.see)) { const d = hypot(k.x - m.x, k.z - m.z) - (m.foe === k.id ? 1.5 : 0); if (d < bd) (bd = d), (foe = k); }
      if (foe) m.foe = foe.id; else if (m.foe !== null && !near(m, w.knights[m.foe])) m.foe = null;
      if (m.foe === null && !m.back) { const f = c.mobs.find((o) => o.alive && o.foe !== null && !o.back && near(m, w.knights[o.foe])); if (f) m.foe = f.foe; } // the shout goes round, but not after somebody who is gone
      if (home > CAMP.leash) m.back = true; else if (home < 2) m.back = false;
    }
    if (m.back || m.kind === "dummy") m.foe = null; // straw bears no grudge, and slides back to its place
    const o = m.foe === null ? null : w.knights[m.foe];
    if (!o?.alive) {
      if (home > 0.5) { const [x, z] = map.road(m.x, m.z, m.home.x, m.home.z), l = hypot(x, z) || 1, v = m.back ? 1 : 0.6; out.mx = (x / l) * v; out.mz = (z / l) * v; out.aim = m.kind === "dummy" ? m.home.yaw : atan2(x, z); if (m.back) m.hp = Math.min(m.max, m.hp + m.max / 60); }
      else if (m.kind !== "dummy") { if (m.wait <= 0) (m.look = m.home.yaw + (c.rng() - 0.5) * 1.8), (m.wait = c.rng.int(40, 130)); out.aim = m.look ?? m.home.yaw; }
      return out;
    }
    const dx = o.x - m.x, dz = o.z - m.z, d = hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, open = map.clear(m.x, m.z, o.x, o.z), side = m.id % 2 ? 1 : -1; out.aim = atan2(dx, dz);
    if (!open || (d > 3 && !map.walk(m.x, m.z, o.x, o.z))) { const [x, z] = map.road(m.x, m.z, o.x, o.z), l = hypot(x, z) || 1; out.mx = x / l; out.mz = z / l; if (!open) { out.aim = atan2(x, z); return out; } }
    else { const reach = W.speed ? 7 : W.reach + KNIGHT.r * 0.5, ready = W.speed || m.wait < 10, want = ready ? reach * 0.8 : reach + 0.7, go = Math.max(-1, Math.min(1, (d - want) * 1.2)), round = d < want + 1.5 ? 0.25 : 0; out.mx = ux * go - uz * side * round; out.mz = uz * go + ux * side * round; }
    const aimed = Math.abs(wrap(out.aim - m.yaw)) < 0.3, busy = W.speed ? 0 : c.mobs.filter((q) => q !== m && q.alive && q.foe === m.foe && (q.state === "windup" || q.state === "active")).length;
    if (m.state === "none" && m.wait <= 0 && aimed && busy < CAMP.gang && d < (W.speed ? 11 : W.reach + KNIGHT.r * 0.6)) { out.attack = true; m.wait = W.windup + W.recover + c.rng.int(...MOBS[m.kind].pause); }
    return out;
  }
  const save = () => w.camps.map((c) => [c.awake, c.empty, c.rng.state]);
  const load = (s) => w.camps.forEach((c, i) => ([c.awake, c.empty, c.rng.state] = s[i]));
  return { rouse, think, save, load };
}
