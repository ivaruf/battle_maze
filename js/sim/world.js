/*
 * world.js — the fight. One step() per tick, fed with intentions, out come positions and confirmed events.
 *
 * WHO STEERS IS NOT ITS BUSINESS. A knight moves by an intent { mx, mz, aim, attack, guard, take, art, far }: a hand, a bot and a
 * replay all send the same thing. `attack`, `take` and `art` (1 or 2, a special attack) are presses, `guard` is held, and
 * `far` is how far away the pointer is, for what is thrown at a place; without it the place is chosen for you.
 *
 * NOTHING IS DECIDED BY WHO COMES FIRST IN A LIST. Every blow of a tick is found against the state the tick began
 * with, and only then are they all applied, so two knights can fell each other. Two hands on one stand: the nearer
 * takes it, and an exact tie takes nothing this tick.
 *
 * BOLTS from a staff are things in the world (w.bolts), so everyone can see one coming, step aside, take it on a guard,
 * or with a perfect guard send it back to whoever cast it.
 *
 * w.zones are the pieces of ground something is about to fall on. Everyone can see them, and walk out of them.
 *
 * save() is everything that changes, as plain data, and load() puts it into any world made with the same options. That is
 * what a networked game guesses ahead with (js/net/session.js).
 *
 * w.units is everybody: the knights first, then the raiders of every camp (mobs.js), under the same rules of blow, guard
 * and bolt. An id is a place in w.units. w.live is who takes part this tick: a sleeping camp does not.
 *
 * TWO HALVES. While w.shut the arena is barred and both sides grow in the maze; then the gates sink ("gates"), the
 * raiders lay down their arms and are gone, and from then on you come back in the hall before your own gate. Felled knights score all along, raiders never do.
 *
 * Every event has an id and a tick, and is said once. A drawn swing is only a swing; "hit", "defeat" and "end" are the
 * confirmed ones.
 */
import { sin, cos, atan2, asin, hypot, decay } from "./trig.js";
import { DT, KNIGHT, WEAPONS, ARMS, ARTS, armOf, BARE_GUARD, GUARD_ARC, SLOW, STAND, MATCH, SKILLS, ROLES, LEVEL, MOBS, TIERS } from "../config.js";
import { createRng } from "./rng.js";
import { createCamps, posts } from "./mobs.js";

const TAU = Math.PI * 2;
export const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const IDLE = { mx: 0, mz: 0, aim: null, attack: false, guard: false, take: false, art: 0, pick: 0, far: null };
const num = (v) => (Number.isFinite(v) ? v : 0);

export function createWorld(map, { seed = 1, roster, ticks = MATCH.ticks, delve = 0, countdown = MATCH.countdown, level = 1 }) {
  const unit = (o) => ({ bot: null, role: null, x: 0, z: 0, vx: 0, vz: 0, px: 0, pz: 0, yaw: 0, alive: false, hp: 0, guard: 0, might: 1, speed: 1, level: 1, xp: 0, slain: 0,
    weapon: "sword", shield: false, state: "none", t: 0, wind: 0, held: false, hits: [], buffer: 0, up: 0, quiet: 0, safe: 0, back: 0, kills: 0, falls: 0, using: null, arts: [null, null, null], cool: [0, 0, 0], art: 0, artT: 0, firm: 0, cold: 0, ...o });
  const rng = createRng(seed), w = {
    map, seed, tick: 0, phase: "countdown", left: ticks, countdown, eventId: 0, events: [], result: null, bolts: [], boltId: 0, zones: [],
    shut: delve > 0, delve, live: [], camps: [],
    score: map.spawns.map(() => 0),
    knights: roster.map((r, id) => { const R = ROLES[r.role ?? "knight"]; return unit({ id, team: r.team, bot: r.bot ?? null, role: r.role ?? "knight", max: R.hp, speed: R.speed }); }),
    stands: map.stands.map((s) => ({ ...s, back: 0 })),
  };
  w.units = [...w.knights];
  for (const c of map.camps) c.crew.forEach((kind, n) => {
    const M = MOBS[kind], T = TIERS[c.tier], p = M.fixed ? { x: c.x, z: c.z } : posts(map, c, n), yaw = rng() * TAU;
    w.units.push(unit({ id: w.units.length, team: -1, kind, camp: c.id, tier: c.tier, max: M.hp * T.hp, hp: M.hp * T.hp, guard: KNIGHT.guard, alive: true, speed: M.speed, might: T.might * (M.might ?? 1), weapon: M.weapon, size: M.size, x: p.x, z: p.z, px: p.x, pz: p.z, yaw, home: { ...p, yaw: c.yaw ?? yaw }, foe: null, back: false, wait: 0, look: null }));
  });
  const camps = createCamps(w, seed);
  const say = (type, data) => w.events.push({ id: w.eventId++, tick: w.tick, type, ...data });

  function spawn(k, first) {
    const list = (w.shut || first ? map.spawns : map.halls)[k.team], foes = w.knights.filter((o) => o.alive && o.team !== k.team);
    let best = null, bs = -1e9;
    list.forEach((s, i) => {
      if (first && i !== w.knights.filter((o) => o.team === k.team).indexOf(k) % 6) return;
      const foe = Math.min(18, ...foes.map((o) => hypot(o.x - s.x, o.z - s.z))), crowd = w.knights.some((o) => o.alive && hypot(o.x - s.x, o.z - s.z) < 1.4) ? 12 : 0;
      const v = foe - crowd + rng() * 2; if (v > bs) (bs = v), (best = s);
    });
    Object.assign(k, { x: best.x, z: best.z, px: best.x, pz: best.z, vx: 0, vz: 0, yaw: best.yaw, alive: true, hp: k.max, guard: KNIGHT.guard, weapon: ROLES[k.role].weapon, shield: false, state: "none", t: 0, hits: [], buffer: 0, using: null, art: 0, artT: 0, up: 0, quiet: 999, firm: 0, cold: 0, safe: first ? 0 : KNIGHT.safe });
    say("spawn", { who: k.id, x: k.x, z: k.z });
  }
  for (const k of w.knights) { (k.level = level), size(k); spawn(k, true); }

  const set = (k, state, t) => { k.state = state; k.t = t; if (state !== "windup" && state !== "active" && state !== "recover") k.using = null; };
  /** is `k` covered against a blow coming from (x, z)? */
  const covered = (k, x, z) => k.up >= KNIGHT.raise && Math.abs(wrap(atan2(x - k.x, z - k.z) - k.yaw)) < (k.shield ? GUARD_ARC.shield : GUARD_ARC.bare) / 2;

  function loose(k, W) {
    const weapon = k.using ?? k.weapon, n = W.fan ?? 1;
    for (let i = 0; i < n; i++) { const a = k.yaw + (n > 1 ? (i / (n - 1) - 0.5) * W.arc : 0); w.bolts.push({ id: w.boltId++, who: k.id, team: k.team, weapon, x: k.x, z: k.z, px: k.x, pz: k.z, dx: sin(a), dz: cos(a), v: W.speed, left: W.range, done: false }); }
    say("cast", { who: k.id, weapon, x: k.x, z: k.z, yaw: k.yaw });
  }

  /** the ground something is to fall on: where the pointer is, or on whoever is most nearly ahead */
  function mark(k, W, far) {
    let dx = sin(k.yaw), dz = cos(k.yaw), d = 7;
    if (Number.isFinite(far)) d = Math.max(1, Math.min(W.range, far));
    else { let bs = 1e9; for (const o of w.live) {
      if (!o.alive || o.team === k.team) continue; const x = o.x + o.vx * W.delay * DT * 0.4 - k.x, z = o.z + o.vz * W.delay * DT * 0.4 - k.z, l = hypot(x, z), off = Math.abs(wrap(atan2(x, z) - k.yaw)); if (l > W.range || l < 0.1 || off > 0.6 || !map.clear(k.x, k.z, o.x, o.z)) continue;
      const v = off * 8 + l * 0.3 + (o.kind ? 3 : 0); if (v < bs) (bs = v), (dx = x / l), (dz = z / l), (d = l);
    } }
    d = Math.max(0, Math.min(d, map.ray(k.x, k.z, dx, dz, d + 0.6) - 0.6));
    const x = k.x + dx * d, z = k.z + dz * d; drop(k, x, z, W.delay, W.delay); say("mark", { who: k.id, weapon: k.using, x, z });
    if (W.leap) (k.vx = (dx * d) / (W.active * DT)), (k.vz = (dz * d) / (W.active * DT)); // there just as it falls
    for (let i = 1; i < (W.rain ?? 1); i++) { const a = rng() * TAU, l = 1.6 + rng() * (W.wide - 1.6), u = sin(a), v = cos(a), q = Math.max(0, Math.min(l, map.ray(x, z, u, v, l + 0.6) - 0.6)); drop(k, x + u * q, z + v * q, W.delay + i * W.gap, W.delay); }
  }
  /** t: ticks until it falls. It is seen on the ground, and can be fled from, for the last `wind` of them */
  const drop = (k, x, z, t, wind) => w.zones.push({ who: k.id, team: k.team, weapon: k.using, x, z, t, wind });
  /** the ground breaks open ahead, further and further off, as far as the first wall */
  function crack(k, W) {
    const dx = sin(k.yaw), dz = cos(k.yaw), far = map.ray(k.x, k.z, dx, dz, W.line.at(-1) + 0.3); say("mark", { who: k.id, weapon: k.using, x: k.x, z: k.z });
    W.line.forEach((d, i) => { if (d < far) drop(k, k.x + dx * d, k.z + dz * d, W.delay + i * W.gap, W.delay + i * W.gap); });
  }
  /** gone from here, there at once: the way you are walking, or straight ahead, and never through stone */
  function blink(k, i, W) {
    let dx = num(i.mx), dz = num(i.mz); const l = hypot(dx, dz), x = k.x, z = k.z; if (l > 0.2) (dx /= l), (dz /= l); else (dx = sin(k.yaw)), (dz = cos(k.yaw));
    const d = Math.max(0, Math.min(W.step, map.ray(x, z, dx, dz, W.step + KNIGHT.r) - KNIGHT.r)); k.x += dx * d; k.z += dz * d; map.hit(k, KNIGHT.r); k.px = k.x; k.pz = k.z; k.vx = dx * 3; k.vz = dz * 3; k.safe = 0; set(k, "none", 0);
    w.zones.push({ who: k.id, team: k.team, weapon: "blink", x, z, t: 1, wind: 1 }); say("blink", { who: k.id, x, z, tox: k.x, toz: k.z });
  }

  function act(k, i) {
    k.quiet++;
    if (k.safe > 0) k.safe--; if (k.firm > 0) k.firm--; if (k.cold > 0) k.cold--;
    if (i.attack) k.buffer = 7; else if (k.buffer > 0) k.buffer--; // a press a moment early still counts
    if (i.art) (k.art = i.art), (k.artT = 8); else if (k.artT > 0 && --k.artT === 0) k.art = 0;
    const W = armOf(k), turn = k.state === "none" ? 1 : W.turn;
    if (Number.isFinite(i.aim)) { const d = wrap(i.aim - k.yaw), m = KNIGHT.turn * DT * turn; k.yaw = wrap(k.yaw + Math.max(-m, Math.min(m, d))); }
    if (k.state !== "none" && --k.t <= 0) {
      if (k.state === "windup") { set(k, "active", W.active); k.hits = []; if (k.using) k.cool[k.arts.indexOf(k.using)] = W.cool; if (W.speed) loose(k, W); else if (W.line) crack(k, W); else if (W.r && !W.delay) drop(k, k.x, k.z, 1, 1); else if (W.delay) mark(k, W, i.far); else if (W.lunge) k.vx += sin(k.yaw) * W.lunge, k.vz += cos(k.yaw) * W.lunge; }
      else if (k.state === "active") set(k, "recover", W.recover);
      else set(k, "none", 0);
    }
    // pressing guard calls off a blow that has not fallen yet, and the tail of one that has: a guard asked for comes
    if (i.guard && !k.held && (k.state === "windup" || (k.state === "recover" && k.t <= W.recover / 2))) { set(k, "none", 0); k.buffer = 0; }
    k.held = !!i.guard;
    const name = k.art && k.role ? k.arts[k.art - 1] : null;
    if (name && k.level >= LEVEL.arts[k.art - 1] && k.cool[k.art - 1] === 0) {
      const A = ARTS[name]; // a step away calls off a blow of your own; the others wait until your hands are free
      if (A.firm) { if (k.state !== "stagger") { k.cool[k.art - 1] = A.cool; k.art = k.artT = 0; k.firm = A.firm; say("brace", { who: k.id, x: k.x, z: k.z }); } }
      else if (A.step) { if (k.state !== "stagger" && k.state !== "flinch") { k.cool[k.art - 1] = A.cool; k.art = k.artT = k.buffer = 0; blink(k, i, A); } }
      else if (k.state === "none") { k.art = k.artT = k.buffer = 0; k.up = 0; k.safe = 0; k.wind = A.windup + (SKILLS[k.bot]?.tell ?? 0); k.using = name; set(k, "windup", k.wind); say("swing", { who: k.id, weapon: name, x: k.x, z: k.z, yaw: k.yaw }); }
    }
    if (k.state === "none" && k.buffer > 0) { k.buffer = 0; k.up = 0; k.safe = 0; k.wind = W.windup + (SKILLS[k.bot]?.tell ?? MOBS[k.kind]?.tell ?? 0); set(k, "windup", k.wind); say("swing", { who: k.id, weapon: k.weapon, x: k.x, z: k.z, yaw: k.yaw }); }
    k.up = k.state === "none" && i.guard && k.guard > 0 ? k.up + 1 : 0;
    if (k.quiet > KNIGHT.guardWait && !k.up) k.guard = Math.min(KNIGHT.guard, k.guard + KNIGHT.guardBack * DT);
    if (k.quiet > KNIGHT.healWait) k.hp = Math.min(k.max, k.hp + KNIGHT.heal * DT);
    let mx = num(i.mx), mz = num(i.mz); const l = hypot(mx, mz); if (l > 1) (mx /= l), (mz /= l);
    const v = KNIGHT.speed * k.speed * (k.up ? SLOW.guard : SLOW[k.state] ?? 1) * (k.cold > 0 ? SLOW.cold : 1), e = 1 - decay(KNIGHT.accel * DT);
    const dash = k.state === "active" && ARTS[k.using]?.dash; if (dash) (k.vx = sin(k.yaw) * dash), (k.vz = cos(k.yaw) * dash); else if (aloft(k)) k.safe = 2; // in the air: out of reach, and on its way
    else (k.vx += (mx * v - k.vx) * e), (k.vz += (mz * v - k.vz) * e);
    k.x += k.vx * DT; k.z += k.vz * DT;
  }

  const aloft = (k) => k.state === "active" && !!ARTS[k.using]?.leap;
  function jostle() {
    const K = w.live, push = K.map(() => [0, 0]);
    for (let a = 0; a < K.length; a++) for (let b = a + 1; b < K.length; b++) {
      if (!K[a].alive || !K[b].alive || aloft(K[a]) || aloft(K[b])) continue;
      const dx = K[b].x - K[a].x, dz = K[b].z - K[a].z, d = hypot(dx, dz), o = KNIGHT.r * 2 - d; if (o <= 0) continue;
      const ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0; push[a][0] -= (ux * o) / 2; push[a][1] -= (uz * o) / 2; push[b][0] += (ux * o) / 2; push[b][1] += (uz * o) / 2;
    }
    K.forEach((k, i) => { if (!k.alive) return; k.x += push[i][0]; k.z += push[i][1]; map.hit(k, KNIGHT.r); });
  }

  /** every bolt a tick further: to stone, to the end of its reach, or to whoever it meets first */
  function fly(found) {
    w.bolts = w.bolts.filter((b) => !b.done);
    for (const b of w.bolts) {
      const W = ARMS[b.weapon], step = Math.min(b.left, b.v * DT); let far = map.ray(b.x, b.z, b.dx, b.dz, step), met = [];
      const stone = far < step;
      for (const o of w.live) {
        if (!o.alive || o.team === b.team || o.safe > 0) continue;
        const rx = o.x - b.x, rz = o.z - b.z, along = rx * b.dx + rz * b.dz, side = Math.abs(rx * b.dz - rz * b.dx), R = KNIGHT.r + W.size; if (side >= R) continue;
        const half = Math.sqrt(R * R - side * side); if (along + half < 0) continue; const t = Math.max(0, along - half);
        if (t < far - 1e-9) (far = t), (met = [o]); else if (met.length && t - far <= 1e-9) met.push(o);
      }
      b.px = b.x; b.pz = b.z; b.x += b.dx * far; b.z += b.dz * far; b.left -= far;
      const k = w.units[b.who]; for (const o of met) found.push({ k, o, W, b, damage: W.damage * k.might, ux: b.dx, uz: b.dz, block: covered(o, o.x - b.dx, o.z - b.dz) });
      if (!met.length && (stone || b.left <= 1e-9)) { b.done = true; if (stone || W.blast) spend(b, found, null); }
    }
  }
  /** what was to fall, falls: on everyone still standing there and not behind stone */
  function land(found) {
    w.zones = w.zones.filter((b) => b.t > 0);
    for (const b of w.zones) {
      if (--b.t > 0) continue; const W = ARTS[b.weapon], k = w.units[b.who]; say("burst", { who: b.who, weapon: b.weapon, x: b.x, z: b.z, yaw: 0 });
      for (const o of w.live) { const dx = o.x - b.x, dz = o.z - b.z, d = hypot(dx, dz); if (!o.alive || o.team === b.team || o.safe > 0 || d > W.r + KNIGHT.r * 0.5 || !map.clear(b.x, b.z, o.x, o.z)) continue; found.push({ k, o, W, b, splash: true, damage: W.damage * k.might, ux: dx / (d || 1), uz: dz / (d || 1), block: o.up >= KNIGHT.raise }); }
    }
  }
  /** a bolt ends here. One with a blast reaches further, but not round stone */
  function spend(b, found, but) {
    const W = ARMS[b.weapon], x = b.x - b.dx * 0.05, z = b.z - b.dz * 0.05; b.done = true; say("burst", { who: b.who, weapon: b.weapon, x, z, yaw: atan2(b.dx, b.dz) }); if (!W.blast) return;
    for (const o of w.live) {
      const dx = o.x - x, dz = o.z - z, d = hypot(dx, dz); if (o === but || !o.alive || o.team === b.team || o.safe > 0 || d > W.blast.r + KNIGHT.r || !map.clear(x, z, o.x, o.z)) continue;
      found.push({ k: w.units[b.who], o, W, b, splash: true, damage: W.blast.damage * w.units[b.who].might, ux: dx / (d || 1), uz: dz / (d || 1), block: covered(o, x, z) });
    }
  }

  function blows() {
    const found = []; fly(found); land(found);
    for (const k of w.live) {
      if (!k.alive || k.state !== "active") continue;
      const W = armOf(k); if (!W.reach) continue;
      for (const o of w.live) {
        if (!o.alive || o.team === k.team || o.safe > 0 || k.hits.includes(o.id)) continue;
        const dx = o.x - k.x, dz = o.z - k.z, d = hypot(dx, dz); if (d > W.reach + KNIGHT.r) continue;
        const slack = asin(Math.min(1, KNIGHT.r / Math.max(d, KNIGHT.r)));
        if (Math.abs(wrap(atan2(dx, dz) - k.yaw)) > W.arc / 2 + slack || !map.clear(k.x, k.z, o.x, o.z)) continue;
        k.hits.push(o.id); found.push({ k, o, W, by: k.using ?? k.weapon, damage: W.damage * k.might, ux: dx / (d || 1), uz: dz / (d || 1), block: covered(o, k.x, k.z) });
      }
    }
    const felled = new Map(), grown = [];
    for (const { k, o, W, b, by, damage, splash, ux, uz, block } of found) { // a blast adds to the list while it is read
      const at = { who: k.id, whom: o.id, weapon: b ? b.weapon : by, x: o.x - ux * 0.45, z: o.z - uz * 0.45, yaw: b ? atan2(ux, uz) : k.yaw };
      o.quiet = 0; k.quiet = Math.min(k.quiet, KNIGHT.guardWait);
      if (b && !splash && block && !o.bot && o.up <= KNIGHT.parry) { // a perfect guard sends a bolt home, a little faster
        const dx = k.x - o.x, dz = k.z - o.z, d = hypot(dx, dz), back = k.alive && d > 1e-6; o.guard = Math.min(KNIGHT.guard, o.guard + 25);
        Object.assign(b, { who: o.id, team: o.team, x: o.x, z: o.z, dx: back ? dx / d : -b.dx, dz: back ? dz / d : -b.dz, v: b.v * 1.25, left: W.range }); say("parry", { ...at, back: true }); continue;
      }
      if (b && !splash && !b.done) spend(b, found, o);
      if (block && !b && !o.bot && o.up <= KNIGHT.parry) { // perfect: it costs nothing and throws the attacker open. Bots never do it; it would be unfair in their hands
        o.guard = Math.min(KNIGHT.guard, o.guard + 25); k.vx -= ux * 9; k.vz -= uz * 9; k.up = 0; k.buffer = 0; set(k, "stagger", KNIGHT.parried); say("parry", at); continue;
      }
      if (block) {
        o.guard -= W.guard * (o.shield ? 1 : BARE_GUARD); o.vx += ux * W.push * 0.5; o.vz += uz * W.push * 0.5; if (!b) (k.vx -= ux * 5), (k.vz -= uz * 5);
        if (o.guard <= 0) { o.guard = 0; o.up = 0; set(o, "stagger", KNIGHT.stagger); say("break", at); } else say("block", { ...at, guard: Math.round(o.guard), shield: o.shield });
        continue;
      }
      const heavy = o.kind === "captain" || o.firm > 0 || !!MOBS[o.kind]?.fixed, hurt = damage * (o.firm > 0 ? 1 - ARTS.brace.soak : 1); // too big to be thrown about, and not stopped by a cut: step aside, or guard
      o.hp -= hurt; o.vx += ux * W.push * (heavy ? 0.3 : 1); o.vz += uz * W.push * (heavy ? 0.3 : 1); if (W.cold) o.cold = Math.max(o.cold, W.cold); if (o.kind && k.role && !o.back) o.foe = k.id;
      if (!heavy && o.state !== "stagger" && !(o.state === "active") && !(armOf(o).windup > 8 && armOf(o).reach && o.state === "windup" && o.t < 5)) { set(o, "flinch", KNIGHT.flinch); o.buffer = 0; } // a heavy blow already falling still falls
      say("hit", { ...at, damage: Math.round(hurt), hp: Math.max(0, Math.round(o.hp)) });
      if (o.hp <= 0) felled.set(o, [...(felled.get(o) ?? []), { k, damage, weapon: at.weapon }]);
    }
    for (const [o, by] of felled) { // the heaviest blow of the tick fells; equals share it, and a team scores once
      const top = Math.max(...by.map((b) => b.damage)), who = [...new Set(by.filter((b) => b.damage === top).map((b) => b.k))];
      o.alive = false; set(o, "none", 0); o.up = 0;
      const teams = new Set(who.map((k) => k.team).filter((t) => t >= 0)), worth = (k) => (o.kind ? MOBS[o.kind].xp * TIERS[o.tier].xp : LEVEL.knight(o.level, k.level)), gain = [];
      for (const t of teams) { const side = w.knights.filter((k) => k.team === t), by = side.filter((k) => who.includes(k) || (k.alive && hypot(k.x - o.x, k.z - o.z) < LEVEL.near)); for (const k of side) gain.push([k, Math.round(worth(k) * (!by.includes(k) ? LEVEL.far : by.length > 1 ? LEVEL.share : 1))]); }
      grown.push(...gain);
      if (o.kind) { for (const k of who) k.slain++; say("slain", { whom: o.id, kind: o.kind, by: who.map((k) => k.id), x: o.x, z: o.z, gain: gain.map(([k, n]) => [k.id, n]) }); continue; }
      o.back = w.shut ? KNIGHT.back : KNIGHT.rest; o.falls++;
      for (const k of who) if (k.role) k.kills++;
      for (const t of teams) w.score[t]++;
      say("defeat", { whom: o.id, by: who.map((k) => k.id), weapon: by.find((b) => b.k === who[0]).weapon, x: o.x, z: o.z, score: [...w.score], gain: gain.map(([k, n]) => [k.id, n]) });
    }
    for (const [k, n] of grown) grow(k, n);
  }

  function grow(k, n) {
    if (k.level >= LEVEL.top) return; k.xp += n;
    while (k.level < LEVEL.top && k.xp >= LEVEL.need(k.level)) {
      k.xp -= LEVEL.need(k.level); k.level++; size(k);
      if (k.alive) k.hp = Math.min(k.max, k.hp + k.max * LEVEL.heal); say("level", { who: k.id, level: k.level, x: k.x, z: k.z });
    }
    if (k.level >= LEVEL.top) k.xp = 0;
  }

  function size(k) { k.might = 1 + LEVEL.might * (k.level - 1); k.max = Math.round(ROLES[k.role].hp * (1 + LEVEL.hp * (k.level - 1))); }
  /** the first place that is open and not filled yet, or -1. It is filled once, for the whole match */
  w.open = (k) => k.arts.findIndex((a, n) => !a && k.level >= LEVEL.arts[n]);
  function choose(k, pick) {
    const n = w.open(k); if (n < 0) return; const two = ROLES[k.role].arts[n], name = two.length === 1 ? two[0] : two[pick - 1]; if (!name) return;
    k.arts[n] = name; if (two.length > 1) say("pick", { who: k.id, art: name, x: k.x, z: k.z });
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
  w.wants = (k, kind) => ROLES[k.role].finds.includes(kind) && !(kind === "shield" ? k.shield : k.weapon === kind);
  /** the stand this knight would take from now, if any: near enough, filled, and something they are not already holding */
  w.offer = (k) => {
    let best = null, bd = STAND.reach;
    for (const s of w.stands) { if (s.back > 0 || !w.wants(k, s.kind)) continue; const d = hypot(k.x - s.x, k.z - s.z); if (d < bd) (bd = d), (best = s); }
    return best;
  };

  w.step = (intents) => {
    w.events = [];
    if (w.phase === "over") return w.events;
    w.tick++; map.shut = w.shut; // the map is shared by every world on it, the bars are not
    if (w.shut) camps.rouse();
    w.live = w.units.filter((k) => k.role ? k.alive : k.alive && w.camps[k.camp].awake);
    for (const k of w.units) (k.px = k.x), (k.pz = k.z);
    if (w.phase === "countdown") {
      for (const k of w.knights) { const a = intents[k.id]?.aim; if (Number.isFinite(a)) k.yaw = a; }
      if (--w.countdown <= 0) { w.phase = "fight"; say("start", {}); }
      return w.events;
    }
    const wish = w.live.map((k) => (k.role ? intents[k.id] ?? IDLE : camps.think(k))); w.live.forEach((k, i) => act(k, wish[i])); // everybody makes up their mind before anybody moves
    jostle(); blows(); takes(intents); for (const k of w.knights) { choose(k, intents[k.id]?.pick); for (const n of [0, 1, 2]) if (k.cool[n] > 0) k.cool[n]--; }
    for (const k of w.knights) if (!k.alive && --k.back <= 0) spawn(k, false);
    if (w.shut && --w.delve <= 0) { w.shut = map.shut = false; for (const c of w.camps) for (const m of c.mobs) m.alive = false; say("gates", {}); }
    if (--w.left <= 0) {
      const top = Math.max(...w.score), won = w.score.flatMap((s, t) => (s === top ? [t] : []));
      w.phase = "over"; w.result = { winner: won.length === 1 ? won[0] : null, score: [...w.score] }; say("end", w.result); // an exact tie is a draw
    }
    return w.events;
  };
  const PLAIN = ["tick", "phase", "left", "countdown", "eventId", "result", "boltId", "shut", "delve"];
  w.save = () => ({ now: PLAIN.map((k) => w[k]), rng: rng.state, score: [...w.score], units: w.units.map((k) => ({ ...k, hits: [...k.hits], cool: [...k.cool], arts: [...k.arts] })), live: w.live.map((k) => k.id), stands: w.stands.map((s) => s.back), bolts: w.bolts.map((b) => ({ ...b })), zones: w.zones.map((b) => ({ ...b })), camps: camps.save() });
  /** takes over what it is given: one saved state is good for one load() */
  w.load = (s) => { PLAIN.forEach((k, i) => (w[k] = s.now[i])); rng.state = s.rng; w.score = s.score; s.units.forEach((k, i) => Object.assign(w.units[i], k)); w.live = s.live.map((i) => w.units[i]); s.stands.forEach((b, i) => (w.stands[i].back = b)); w.bolts = s.bolts; w.zones = s.zones; camps.load(s.camps); w.events = []; };
  /** a fingerprint of everything that matters, for replays */
  w.hash = () => { let h = 2166136261; const add = (v) => { h = Math.imul(h ^ (Math.round(v * 1e4) | 0), 16777619); }; for (const k of w.units) [k.x, k.z, k.yaw, k.hp, k.guard, k.t, k.kills, k.falls, k.level, k.xp].forEach(add); for (const k of w.knights) { k.cool.forEach(add); k.arts.forEach((a, n) => add(ROLES[k.role].arts[n].indexOf(a))); } for (const k of w.units) add(k.firm + k.cold * 1000); for (const b of w.bolts) [b.x, b.z, b.who, b.left].forEach(add); for (const b of w.zones) [b.x, b.z, b.t].forEach(add); w.score.forEach(add); add(w.eventId); return (h >>> 0).toString(16); };
  return w;
}
