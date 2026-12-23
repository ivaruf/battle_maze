/*
 * world.js — the fight. One step() per tick, fed with intentions, out come positions and confirmed events.
 *
 * WHO STEERS IS NOT ITS BUSINESS. A knight moves by an intent { mx, mz, aim, attack, guard, take }: a hand, a bot and a
 * replay all send the same thing. `attack` and `take` are presses, `guard` is held.
 *
 * NOTHING IS DECIDED BY WHO COMES FIRST IN A LIST. Every blow of a tick is found against the state the tick began
 * with, and only then are they all applied, so two knights can fell each other. Two hands on one stand: the nearer
 * takes it, and an exact tie takes nothing this tick.
 *
 * Every event has an id and a tick, and is said once. A drawn swing is only a swing; "hit", "defeat" and "end" are the
 * confirmed ones.
 */
import { sin, cos, atan2, asin, hypot, decay } from "./trig.js";
import { DT, KNIGHT, WEAPONS, BARE_GUARD, GUARD_ARC, SLOW, STAND, MATCH, SKILLS } from "../config.js";
import { createRng } from "./rng.js";

const TAU = Math.PI * 2;
export const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const IDLE = { mx: 0, mz: 0, aim: null, attack: false, guard: false, take: false };
const num = (v) => (Number.isFinite(v) ? v : 0);

export function createWorld(map, { seed = 1, roster, ticks = MATCH.ticks, countdown = MATCH.countdown }) {
  const rng = createRng(seed), w = {
    map, seed, tick: 0, phase: "countdown", left: ticks, countdown, eventId: 0, events: [], result: null,
    score: map.spawns.map(() => 0),
    knights: roster.map((r, id) => ({
      id, team: r.team, name: r.name, bot: r.bot ?? null, x: 0, z: 0, vx: 0, vz: 0, px: 0, pz: 0, yaw: 0, alive: false, hp: 0, guard: 0,
      weapon: "sword", shield: false, state: "none", t: 0, wind: 0, held: false, hits: [], buffer: 0, up: 0, quiet: 0, safe: 0, back: 0, kills: 0, falls: 0, dealt: [],
    })),
    stands: map.stands.map((s) => ({ ...s, back: 0 })),
  };
  const say = (type, data) => w.events.push({ id: w.eventId++, tick: w.tick, type, ...data });

  function spawn(k, first) {
    const list = map.spawns[k.team], foes = w.knights.filter((o) => o.alive && o.team !== k.team);
    let best = null, bs = -1e9;
    list.forEach((s, i) => {
      if (first && i !== w.knights.filter((o) => o.team === k.team).indexOf(k) % 6) return;
      const foe = Math.min(22, ...foes.map((o) => hypot(o.x - s.x, o.z - s.z))), crowd = w.knights.some((o) => o.alive && hypot(o.x - s.x, o.z - s.z) < 1.4) ? 12 : 0;
      const v = foe - crowd - (i > 5 ? 4 : 0) + rng() * 2; if (v > bs) (bs = v), (best = s);
    });
    Object.assign(k, { x: best.x, z: best.z, px: best.x, pz: best.z, vx: 0, vz: 0, yaw: best.yaw, alive: true, hp: KNIGHT.hp, guard: KNIGHT.guard, weapon: "sword", shield: false, state: "none", t: 0, hits: [], buffer: 0, up: 0, quiet: 999, safe: first ? 0 : KNIGHT.safe, dealt: [] });
    say("spawn", { who: k.id, x: k.x, z: k.z });
  }
  for (const k of w.knights) spawn(k, true);

  const set = (k, state, t) => { k.state = state; k.t = t; };
  /** is `k` covered against a blow coming from (x, z)? */
  const covered = (k, x, z) => k.up >= KNIGHT.raise && Math.abs(wrap(atan2(x - k.x, z - k.z) - k.yaw)) < (k.shield ? GUARD_ARC.shield : GUARD_ARC.bare) / 2;

  function act(k, i) {
    k.quiet++;
    if (k.safe > 0) k.safe--;
    if (i.attack) k.buffer = 7; else if (k.buffer > 0) k.buffer--; // a press a moment early still counts
    const W = WEAPONS[k.weapon], turn = k.state === "none" ? 1 : W.turn;
    if (Number.isFinite(i.aim)) { const d = wrap(i.aim - k.yaw), m = KNIGHT.turn * DT * turn; k.yaw = wrap(k.yaw + Math.max(-m, Math.min(m, d))); }
    if (k.state !== "none" && --k.t <= 0) {
      if (k.state === "windup") { set(k, "active", W.active); k.hits = []; k.vx += sin(k.yaw) * W.lunge; k.vz += cos(k.yaw) * W.lunge; }
      else if (k.state === "active") set(k, "recover", W.recover);
      else set(k, "none", 0);
    }
    // pressing guard calls off a blow that has not fallen yet, and the tail of one that has: a guard asked for comes
    if (i.guard && !k.held && (k.state === "windup" || (k.state === "recover" && k.t <= W.recover / 2))) { set(k, "none", 0); k.buffer = 0; }
    k.held = !!i.guard;
    if (k.state === "none" && k.buffer > 0) { k.buffer = 0; k.up = 0; k.safe = 0; k.wind = W.windup + (SKILLS[k.bot]?.tell ?? 0); set(k, "windup", k.wind); say("swing", { who: k.id, weapon: k.weapon, x: k.x, z: k.z, yaw: k.yaw }); }
    k.up = k.state === "none" && i.guard && k.guard > 0 ? k.up + 1 : 0;
    if (k.quiet > KNIGHT.guardWait && !k.up) k.guard = Math.min(KNIGHT.guard, k.guard + KNIGHT.guardBack * DT);
    if (k.quiet > KNIGHT.healWait) k.hp = Math.min(KNIGHT.hp, k.hp + KNIGHT.heal * DT);
    let mx = num(i.mx), mz = num(i.mz); const l = hypot(mx, mz); if (l > 1) (mx /= l), (mz /= l);
    const v = KNIGHT.speed * (k.up ? SLOW.guard : SLOW[k.state] ?? 1), e = 1 - decay(KNIGHT.accel * DT);
    k.vx += (mx * v - k.vx) * e; k.vz += (mz * v - k.vz) * e;
    k.x += k.vx * DT; k.z += k.vz * DT;
  }

  function jostle() {
    const K = w.knights, push = K.map(() => [0, 0]);
    for (let a = 0; a < K.length; a++) for (let b = a + 1; b < K.length; b++) {
      if (!K[a].alive || !K[b].alive) continue;
      const dx = K[b].x - K[a].x, dz = K[b].z - K[a].z, d = hypot(dx, dz), o = KNIGHT.r * 2 - d; if (o <= 0) continue;
      const ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0; push[a][0] -= (ux * o) / 2; push[a][1] -= (uz * o) / 2; push[b][0] += (ux * o) / 2; push[b][1] += (uz * o) / 2;
    }
    K.forEach((k, i) => { if (!k.alive) return; k.x += push[i][0]; k.z += push[i][1]; map.hit(k, KNIGHT.r); });
  }

  function blows() {
    const found = [];
    for (const k of w.knights) {
      if (!k.alive || k.state !== "active") continue;
      const W = WEAPONS[k.weapon];
      for (const o of w.knights) {
        if (!o.alive || o.team === k.team || o.safe > 0 || k.hits.includes(o.id)) continue;
        const dx = o.x - k.x, dz = o.z - k.z, d = hypot(dx, dz); if (d > W.reach + KNIGHT.r) continue;
        const slack = asin(Math.min(1, KNIGHT.r / Math.max(d, KNIGHT.r)));
        if (Math.abs(wrap(atan2(dx, dz) - k.yaw)) > W.arc / 2 + slack || !map.clear(k.x, k.z, o.x, o.z)) continue;
        k.hits.push(o.id); found.push({ k, o, W, ux: dx / (d || 1), uz: dz / (d || 1), block: covered(o, k.x, k.z) });
      }
    }
    const felled = new Map();
    for (const { k, o, W, ux, uz, block } of found) {
      const at = { who: k.id, whom: o.id, weapon: k.weapon, x: o.x - ux * 0.45, z: o.z - uz * 0.45, yaw: k.yaw };
      o.quiet = 0; k.quiet = Math.min(k.quiet, KNIGHT.guardWait);
      if (block && !o.bot && o.up <= KNIGHT.parry) { // perfect: it costs nothing and throws the attacker open. Bots never do it; it would be unfair in their hands
        o.guard = Math.min(KNIGHT.guard, o.guard + 25); k.vx -= ux * 9; k.vz -= uz * 9; k.up = 0; k.buffer = 0; set(k, "stagger", KNIGHT.parried); say("parry", at); continue;
      }
      if (block) {
        o.guard -= W.guard * (o.shield ? 1 : BARE_GUARD); o.vx += ux * W.push * 0.5; o.vz += uz * W.push * 0.5; k.vx -= ux * 5; k.vz -= uz * 5;
        if (o.guard <= 0) { o.guard = 0; o.up = 0; set(o, "stagger", KNIGHT.stagger); say("break", at); } else say("block", { ...at, guard: Math.round(o.guard), shield: o.shield });
        continue;
      }
      o.hp -= W.damage; o.vx += ux * W.push; o.vz += uz * W.push; o.dealt.push({ who: k.id, tick: w.tick, damage: W.damage });
      if (o.state !== "stagger" && !(o.state === "active") && !(WEAPONS[o.weapon].windup > 8 && o.state === "windup" && o.t < 5)) { set(o, "flinch", KNIGHT.flinch); o.buffer = 0; } // a heavy blow already falling still falls
      say("hit", { ...at, damage: W.damage, hp: Math.max(0, Math.round(o.hp)) });
      if (o.hp <= 0) felled.set(o, [...(felled.get(o) ?? []), { k, damage: W.damage }]);
    }
    for (const [o, by] of felled) { // the heaviest blow of the tick fells; equals share it, and a team scores once
      const top = Math.max(...by.map((b) => b.damage)), who = by.filter((b) => b.damage === top).map((b) => b.k);
      o.alive = false; o.back = KNIGHT.back; o.falls++; set(o, "none", 0); o.up = 0;
      for (const k of who) k.kills++;
      for (const t of new Set(who.map((k) => k.team))) w.score[t]++;
      say("defeat", { whom: o.id, by: who.map((k) => k.id), weapon: who[0].weapon, x: o.x, z: o.z, score: [...w.score] });
    }
  }

  function takes(intents) {
    for (const s of w.stands) {
      if (s.back > 0) { if (--s.back === 0) say("ready", { stand: s.id, kind: s.kind, x: s.x, z: s.z }); continue; }
      let best = null, bd = STAND.reach, tie = false;
      for (const k of w.knights) {
        if (!k.alive || !intents[k.id]?.take || k.state !== "none" || w.offer(k) !== s) continue;
        const d = hypot(k.x - s.x, k.z - s.z); if (d < bd - 1e-9) (best = k), (bd = d), (tie = false); else if (best && Math.abs(d - bd) <= 1e-9) tie = true;
      }
      if (!best || tie) continue;
      if (s.kind === "shield") { best.shield = true; if (WEAPONS[best.weapon].twoHands) best.weapon = "sword"; }
      else { best.weapon = s.kind; if (WEAPONS[s.kind].twoHands) best.shield = false; }
      best.guard = KNIGHT.guard; s.back = STAND.back; say("take", { who: best.id, stand: s.id, kind: s.kind, x: s.x, z: s.z });
    }
  }
  /** the stand this knight would take from now, if any: near enough, filled, and something they are not already holding */
  w.offer = (k) => {
    let best = null, bd = STAND.reach;
    for (const s of w.stands) { if (s.back > 0 || (s.kind === "shield" ? k.shield : k.weapon === s.kind)) continue; const d = hypot(k.x - s.x, k.z - s.z); if (d < bd) (bd = d), (best = s); }
    return best;
  };

  w.step = (intents) => {
    w.events = [];
    if (w.phase === "over") return w.events;
    w.tick++;
    for (const k of w.knights) (k.px = k.x), (k.pz = k.z);
    if (w.phase === "countdown") {
      for (const k of w.knights) { const a = intents[k.id]?.aim; if (Number.isFinite(a)) k.yaw = a; }
      if (--w.countdown <= 0) { w.phase = "fight"; say("start", {}); }
      return w.events;
    }
    for (const k of w.knights) if (k.alive) act(k, intents[k.id] ?? IDLE);
    jostle(); blows(); takes(intents);
    for (const k of w.knights) if (!k.alive && --k.back <= 0) spawn(k, false);
    if (--w.left <= 0) {
      const top = Math.max(...w.score), won = w.score.flatMap((s, t) => (s === top ? [t] : []));
      w.phase = "over"; w.result = { winner: won.length === 1 ? won[0] : null, score: [...w.score] }; say("end", w.result); // an exact tie is a draw
    }
    return w.events;
  };
  /** a fingerprint of everything that matters, for replays */
  w.hash = () => { let h = 2166136261; const add = (v) => { h = Math.imul(h ^ (Math.round(v * 1e4) | 0), 16777619); }; for (const k of w.knights) [k.x, k.z, k.yaw, k.hp, k.guard, k.t, k.kills, k.falls].forEach(add); w.score.forEach(add); add(w.eventId); return (h >>> 0).toString(16); };
  return w;
}
