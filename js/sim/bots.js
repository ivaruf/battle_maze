/*
 * bots.js — computer knights. A bot sees what a player could see (a clear line, 15 m), walks the same floor, and
 * answers with the same intent a hand would send. It never reads another knight's intent, and it reacts late: SKILLS'
 * `react` ticks after a wind-up begins, not on it. Against one knight they take turns (SKILLS' `gang`).
 *
 * A mage keeps its distance and shoots; the others step aside from a bolt or take it on a guard, late like everything.
 *
 * What it wants, in order: finish the fight in front of it, back off when nearly beaten, fetch something from a stand on
 * the way, and otherwise clear camps on its own side while the gates are barred, wait in the hall as they are about to open,
 * and then go to the middle, because that is where the others are.
 */
import { sin, cos, atan2, hypot } from "./trig.js";
import { SKILLS, WEAPONS, ARTS, armOf, KNIGHT, HZ } from "../config.js";
import { createRng } from "./rng.js";
import { wrap } from "./world.js";

const SIGHT = 15, MUSTER = 14 * HZ; // m; ticks before the gates open that a bot sets out for them

export function createBots(world, seed) {
  const { map } = world, minds = world.knights.map((k) => ({ rng: createRng(seed * 31 + k.id * 7919 + 1), foe: null, goal: null, path: -1, look: 0, wait: 0, side: 1, swap: 0, saw: 0, block: false, gear: null, life: -1, off: 0, stuck: 0, camp: null, shot: 0, swap: 0, dare: false, flee: null, fled: 0, cover: false, duck: false, ward: false })); // a hand gets one too, for when it lets go

  function plan(k, m, S) { // once per life: which road, and is there something to pick up on it?
    m.life = k.falls; m.gear = null; m.goal = m.camp = null;
    if (m.rng() < S.gear) {
      const near = world.stands.filter((s) => s.back === 0 && world.wants(k, s.kind)).map((s) => ({ s, d: map.field(map.near(s.x, s.z))[map.near(k.x, k.z)] })).filter((o) => o.d < 330).sort((a, b) => a.d - b.d);
      if (near.length) m.gear = near[Math.min(near.length - 1, Math.floor(m.rng() * 3))].s;
    }
  }
  /** how many on k's side are already busy with o and closer to them */
  const mates = (k, o) => { const d = hypot(o.x - k.x, o.z - k.z); let n = 0; for (const a of world.knights) if (a !== k && a.alive && a.team === k.team && !WEAPONS[a.weapon].speed && minds[a.id]?.foe === o.id) { const q = hypot(o.x - a.x, o.z - a.z); if (q < d || (q === d && a.id < k.id)) n++; } return n; };
  /** a camp worth going to: near, not too strong yet, and one friend along rather than three */
  function camp(k, m) {
    const at = map.near(k.x, k.z); let best = null, bs = 1e9;
    for (const c of world.camps) {
      if (c.side !== k.team || !c.mobs.some((o) => o.alive)) continue;
      const with_ = world.knights.filter((a) => a !== k && a.team === k.team && minds[a.id]?.camp === c).length, hard = Math.max(0, c.tier - 1 - (k.level - 1) / 2.5);
      const v = map.field(map.near(c.x, c.z))[at] + (with_ === 1 ? -60 : with_ * 130) + hard * 260 + m.rng() * 60; if (v < bs) (bs = v), (best = c);
    }
    return best;
  }

  /** is this the moment for a special attack? Never on one lone raider: they are worth waiting with */
  function special(k, m, o, d, S) {
    if (!m.dare) return 0;
    const near = (r, x, z) => { let n = 0; for (const q of world.live) if (q.alive && q.team !== k.team && hypot(q.x - x, q.z - z) < r) n += q.kind && !q.size ? 0.5 : 1; return n; };
    const few = o.kind ? 1.5 : 1, many = world.knights.length > 4 ? 2 : 1, strong = !o.kind || o.size;
    const now = {
      charge: () => d > 3 && d < 5.5 && strong && map.walk(k.x, k.z, o.x, o.z),
      brace: () => d < 3 && strong && (k.hp < k.max * 0.7 || o.state === "windup"),
      whirl: () => d < 2.6 && near(ARTS.whirl.reach, k.x, k.z) >= few,
      quake: () => d > 1.4 && d < 8 && near(3, o.x, o.z) >= few,
      leap: () => d > 2.5 && d < 8.5 && !o.kind && near(3.6, o.x, o.z) >= many,
      blink: () => d < 2.6 && strong,
      frost: () => d < 3.2 && near(ARTS.frost.r, k.x, k.z) >= few,
      storm: () => d < 11 && d > 3 && near(ARTS.storm.r, o.x, o.z) >= few,
      fan: () => d < 7 && near(3, o.x, o.z) >= few,
      meteor: () => d < 11 && d > 3 && !o.kind && near(5, o.x, o.z) >= many,
    };
    for (const n of [2, 1, 0]) { const a = k.arts[n]; if (a && k.cool[n] === 0 && (k.state === "none" || a === "brace") && now[a]()) return n + 1; }
    return 0;
  }

  function think(k) {
    const m = minds[k.id], S = SKILLS[k.bot], out = { mx: 0, mz: 0, aim: k.yaw, attack: false, guard: false, take: false, art: 0, pick: 0, far: null };
    if (!k.alive) return out;
    if (world.open(k) >= 0) out.pick = m.rng() < 0.5 ? 1 : 2;
    if (m.life !== k.falls) plan(k, m, S);
    if (--m.look <= 0) { // who is in front of me? Looked up five times a second, each bot on its own beat
      m.look = 6; let best = null, bs = 1e9;
      for (const o of world.live) { if (!o.alive || o.team === k.team) continue; const d = hypot(o.x - k.x, o.z - k.z), v = d - (o.id === m.foe ? 1.5 : 0) + (o.hp < 40 ? -1 : 0) + (WEAPONS[k.weapon].speed ? 0 : 2.5 * mates(k, o)) + (o.kind ? 2 : 0); if (d < SIGHT && v < bs && map.clear(k.x, k.z, o.x, o.z)) (bs = v), (best = o); }
      const lost = m.foe === null ? null : world.units[m.foe]; if (!best && lost?.alive) m.goal = { x: lost.x, z: lost.z }; // slipped behind something: look there
      m.foe = best ? best.id : null;
      m.off = (m.rng() - 0.5) * 2 * S.aim; m.dare = m.rng() < S.art;
    }
    if (m.wait > 0) m.wait--;
    const o = m.foe === null ? null : world.units[m.foe], W = WEAPONS[k.weapon];
    let mx = 0, mz = 0;
    const shot = world.bolts.find((b) => { const x = k.x - b.x, z = k.z - b.z, along = x * b.dx + z * b.dz; return b.team !== k.team && along > 0 && along < 10 && Math.abs(x * b.dz - z * b.dx) < 1 && Math.abs(wrap(atan2(-x, -z) - k.yaw)) < 1.7; });
    if (!shot) m.shot = 0; else if ((m.shot = (m.shot ?? 0) + 1) === 1) (m.duck = m.rng() < S.block), (m.ward = m.rng() < S.block * (k.shield ? 1 : 0.35));
    if (o?.alive) {
      const dx = o.x - k.x, dz = o.z - k.z, d = hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, reach = (W.reach ?? 0) + KNIGHT.r * 0.7;
      out.aim = atan2(dx, dz) + m.off;
      const facesMe = Math.abs(wrap(atan2(-dx, -dz) - o.yaw)) < 1.1, danger = (o.state === "windup" || o.state === "active") && facesMe && d < (armOf(o).reach ?? 0) + (armOf(o).dash ? 5 : 1.4);
      if (danger) { if (m.saw++ === 0) m.block = m.rng() < S.block; } else m.saw = 0;
      const guarding = danger && m.block && m.saw > S.react && k.guard > 22;
      if (--m.swap <= 0) { m.swap = m.rng.int(18, 60); m.side = m.rng() < 0.5 ? -1 : 1; m.cover = m.rng() < S.block * (k.shield ? 1 : 0.4); }
      const open = o.state === "recover" || o.state === "stagger" || o.state === "flinch", weak = k.hp < 34 && o.hp > k.hp && !open, waits = !open && !o.kind && mates(k, o) >= S.gang;
      if (guarding) { out.guard = true; (mx = -ux * 0.3), (mz = -uz * 0.3); }
      else if (W.speed) { // a mage: near enough to hit, too far to be hit
        const away = d < 5 && map.ray(k.x, k.z, -ux, -uz, 1.4) < 1.4, along = away ? 0 : Math.max(-1, Math.min(1, (d - (weak ? 11 : 8)) * 0.6)), round = away ? 1 : 0.55, lead = (S.lead * d) / W.speed;
        (mx = ux * along - uz * m.side * round), (mz = uz * along + ux * m.side * round); out.aim = atan2(dx + o.vx * lead, dz + o.vz * lead) + m.off * 0.6;
        out.guard = m.cover && d < 3 && !open && k.guard > 30 && m.wait > 0;
        if (k.state === "none" && !out.guard && m.wait <= 0 && d < W.range * 0.8 && Math.abs(wrap(out.aim - k.yaw)) < 0.2) { out.attack = true; m.wait = W.windup + W.recover + Math.round(1.4 * HZ) + m.rng.int(...S.pause); }
      }
      else if (weak && m.rng() < 0.96) { (mx = -ux + -uz * m.side * 0.5), (mz = -uz + ux * m.side * 0.5); out.guard = d < 3 && k.guard > 30; }
      else {
        if (m.cover && m.wait > 3 && d < reach + 1.6 && k.guard > 40 && !open) out.guard = true; // between blows, behind the shield
        const want = k.state === "windup" ? reach * 0.45 : waits ? reach + 2.4 : m.wait > 6 && !open ? reach + 0.8 : reach * 0.75, along = Math.max(-1, Math.min(1, (d - want) * 1.4)), round = o.up && S.flank ? S.flank : d < 5 ? 0.35 : 0.1;
        (mx = ux * along - uz * m.side * round), (mz = uz * along + ux * m.side * round);
        const aimed = Math.abs(wrap(atan2(dx, dz) - k.yaw)) < W.arc / 2;
        if (!waits && k.state === "none" && aimed && d < reach * 0.92 && (m.wait <= 0 || open)) { out.attack = true; m.wait = m.rng.int(...S.pause) + (o.up && k.weapon !== "mace" ? 6 : 0); }
      }
      if (Math.abs(wrap(atan2(dx, dz) - k.yaw)) < 0.3 || W.speed) out.art = special(k, m, o, d, S);
      if (out.art && k.arts[out.art - 1] === "blink") (mx = -ux + -uz * m.side * 0.6), (mz = -uz + ux * m.side * 0.6); // a mage steps out from under a sword
      if (d > (W.speed ? 9 : 2.2) && !map.walk(k.x, k.z, o.x, o.z)) [mx, mz] = map.road(k.x, k.z, o.x, o.z);
    } else {
      m.saw = 0;
      if (m.gear && (m.gear.back > 0 || !world.wants(k, m.gear.kind))) m.gear = null;
      if (m.gear) { if (world.offer(k) === m.gear) out.take = true; [mx, mz] = map.road(k.x, k.z, m.gear.x, m.gear.z); }
      else {
        const early = world.shut && world.delve > MUSTER;
        if (early) { if (!m.camp?.mobs.some((q) => q.alive) || m.stuck > 40) (m.camp = camp(k, m)), (m.stuck = 0); if (m.camp) m.goal = { x: m.camp.x, z: m.camp.z }; }
        else if (m.camp) m.camp = m.goal = null;
        if (world.shut && !(early && m.camp)) { if (!m.goal || hypot(m.goal.x - k.x, m.goal.z - k.z) < 1 || m.stuck > 60) (m.goal = map.halls[k.team][m.rng.int(0, 5)]), (m.stuck = 0); }
        else if (!m.camp && (!m.goal || hypot(m.goal.x - k.x, m.goal.z - k.z) < 2.2 || m.stuck > 20)) { const a = m.rng() * 6.283, r = 3 + m.rng() * 7.5; m.goal = { x: sin(a) * r, z: cos(a) * r }; m.stuck = 0; }
        [mx, mz] = map.road(k.x, k.z, m.goal.x, m.goal.z);
      }
      if (mx || mz) out.aim = atan2(mx, mz);
      const near = world.stands.find((s) => s.back === 0 && s.kind === "shield" && hypot(s.x - k.x, s.z - k.z) < 1.5); if (near && !k.shield && k.weapon !== "axe") out.take = true;
      m.stuck = hypot(k.x - k.px, k.z - k.pz) < 0.03 ? m.stuck + 1 : 0;
    }
    if (shot && m.shot > S.react && k.state === "none") {
      if (m.ward && k.guard > 30) { out.guard = true; out.attack = false; out.aim = atan2(shot.x - k.x, shot.z - k.z); }
      else if (m.duck) { const s = (k.x - shot.x) * shot.dz - (k.z - shot.z) * shot.dx < 0 ? -1 : 1; (mx = shot.dz * s), (mz = -shot.dx * s); }
    }
    // ground that something is about to fall on: get off it, if it was noticed in time
    const hot = world.zones.find((b) => b.team !== k.team && b.t > 1 && b.t <= b.wind && hypot(b.x - k.x, b.z - k.z) < ARTS[b.weapon].r + 0.7);
    if (!hot) m.fled = 0; else if ((m.fled += 1) === 1) m.flee = m.rng() < 0.3 + S.block; else if (m.flee && m.fled > S.react) { const x = k.x - hot.x, z = k.z - hot.z, d = hypot(x, z) || 1, r = map.ray(k.x, k.z, x / d, z / d, 2) < 1.2 ? 1 : 0; (mx = x / d - (z / d) * r * 1.5), (mz = z / d + (x / d) * r * 1.5); out.attack = false; }
    const l = hypot(mx, mz) || 1; out.mx = mx / Math.max(1, l); out.mz = mz / Math.max(1, l); if (!o?.alive && l < 1) (out.mx = mx / l), (out.mz = mz / l);
    return out;
  }
  // what a mind points at in the world is kept as its number
  think.save = () => minds.map((m) => ({ ...m, rng: m.rng.state, gear: m.gear?.id ?? null, camp: m.camp?.id ?? null }));
  think.load = (s) => s.forEach((o, i) => { const m = minds[i], { rng } = m; Object.assign(m, o, { rng, gear: o.gear === null ? null : world.stands[o.gear], camp: o.camp === null ? null : world.camps[o.camp] }); rng.state = o.rng; });
  return think;
}
