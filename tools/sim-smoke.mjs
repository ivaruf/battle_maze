/* sim-smoke.mjs — node tools/sim-smoke.mjs [rules | matches | seen | hands | mage]: one part, or all of them. Do the mazes hold, do matches end, do replays agree, and how do both sides grow?
 * Bot matches say how BOTS play. They are no evidence of how it feels, nor of any networked player count. */
import assert from "node:assert/strict";
import fs from "node:fs";
import { createMatch, replay, theMap } from "../js/sim/match.js";
import { build, validate } from "../js/sim/map.js";
import { generate } from "../js/sim/maze.js";
import { createWorld } from "../js/sim/world.js";
import { WEAPONS, ARTS, HZ, KNIGHT, LEVEL, MATCH, CAMP } from "../js/config.js";
import { inSight } from "../js/sim/sight.js";
import { trial, raid } from "./stand-in.mjs";

const map = theMap(), v = validate(map), part = process.argv[2], on = (p) => !part || part === p;
if (on("rules")) {
for (let seed = 1; seed <= 150; seed++) { const m = build(generate(seed)), q = validate(m); assert.deepEqual(q.bad, [], `maze ${seed} passes`); assert(q.stats.mobs > 140, `maze ${seed} is full`); for (const c of m.camps) assert(m.spawns.flat().every((s) => Math.hypot(s.x - c.x, s.z - c.z) > 9), `maze ${seed}: nobody camps on a spawn`); }
assert.deepEqual(generate(5), generate(5), "a maze follows from its number");
for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) assert.equal(map.at(x, y), map.at(map.w - 1 - x, map.h - 1 - y), "point symmetric");

for (const f of fs.readdirSync(new URL("../js/sim/", import.meta.url))) assert(!/Math\.(sin|cos|tan|atan2?|asin|acos|hypot|exp|log|pow)\(/.test(fs.readFileSync(new URL(`../js/sim/${f}`, import.meta.url), "utf8").replace(/\/\*[^]*?\*\//g, "")), `${f} leaves its last bit to the browser`);

// one duel, by hand: reach, block, break, trade and draw, on the arena floor
const duel = () => { const w = createWorld(map, { seed: 1, roster: [{ team: 0 }, { team: 1 }], countdown: 1, ticks: 999 }); w.step([]); const [a, b] = w.knights; Object.assign(a, { x: 0, z: 0, yaw: 0 }); Object.assign(b, { x: 0, z: 1.8, yaw: Math.PI }); return { w, a, b }; };
const run = (w, n, f) => { const all = []; for (let i = 0; i < n; i++) all.push(...w.step(f(i))); return all; };
{ const { w, b } = duel(); const e = run(w, 14, (i) => [{ aim: 0, attack: i === 0 }, null]); assert.equal(e.filter((x) => x.type === "hit").length, 1, "one swing, one hit"); assert.equal(b.hp, 100 - WEAPONS.sword.damage); }
{ const { w, b } = duel(); b.z = 3.2; const e = run(w, 14, (i) => [{ aim: 0, attack: i === 0 }, null]); assert(!e.some((x) => x.type === "hit"), "out of reach is a miss"); }
{ const { w, b } = duel(); b.shield = true; run(w, KNIGHT.parry + 1, () => [null, { aim: Math.PI, guard: true }]); const e = run(w, 14, (i) => [{ aim: 0, attack: i === 0 }, { aim: Math.PI, guard: true }]); assert(e.some((x) => x.type === "block") && b.hp === 100, "a shield in front takes it"); }
{ const { w, a, b } = duel(); const e = run(w, 14, (i) => [{ aim: 0, attack: i === 0 }, { aim: Math.PI, guard: i > 3 }]); assert(e.some((x) => x.type === "parry") && b.hp === 100 && b.guard === 100 && a.state === "stagger", "a guard raised just in time throws the attacker open"); }
{ const { w, a, b } = duel(); const e = run(w, 16, (i) => [{ aim: 0, attack: i === 0, guard: i > 3 }, null]); assert(e.some((x) => x.type === "swing") && b.hp === 100 && a.up > 0, "pressing guard calls off a blow that has not fallen"); }
{ let n = 0; for (let i = 0; i < 9000; i++) { const f = (k) => ((i * k) % 1) - 0.5, ax = f(0.618034) * map.halfW * 2, az = f(0.754878) * map.halfH * 2, bx = ax + f(0.569840) * 30, bz = az + f(0.324718) * 30; if (map.blocked(ax, az) || map.blocked(bx, bz) || !map.clear(ax, az, bx, bz)) continue; n++; for (let t = 0.02; t < 0.99; t += 0.02) { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (map.blocked(x, z)) assert(Math.abs(Math.hypot(x, z) - map.r - map.th / 2) < map.th / 2 + 0.01 && [-0.1, 0.1].some((o) => map.inGate(Math.atan2(x, z) + o / map.r)), `sight goes through stone at ${x}, ${z}`); } } assert(n > 500, "enough open lines tried"); }
{ const { w, b } = duel(); b.shield = true; b.yaw = 0; const e = run(w, 14, (i) => [{ aim: 0, attack: i === 0 }, { aim: 0, guard: true }]); assert(e.some((x) => x.type === "hit") && b.hp < 100, "and does nothing from behind"); }
{ const { w, a, b } = duel(); b.shield = true; a.weapon = "mace"; run(w, KNIGHT.parry + 1, () => [null, { aim: Math.PI, guard: true }]); const e = run(w, 60, (i) => { b.z = Math.min(b.z, a.z + 1.7); return [{ aim: 0, attack: true }, { aim: Math.PI, guard: true }]; }); assert(e.some((x) => x.type === "break"), "a mace breaks a guard"); }
{ const { w, a, b } = duel(); a.hp = b.hp = 10; const e = run(w, 14, (i) => [{ aim: 0, attack: i === 0 }, { aim: Math.PI, attack: i === 0 }]); assert.equal(e.filter((x) => x.type === "defeat").length, 2, "two can fell each other"); assert.deepEqual(w.score, [1, 1]); }

// a mage and a knight, nine metres apart across the sun
const shoot = (n, f, set = () => {}) => { const w = createWorld(map, { seed: 1, roster: [{ team: 0, role: "mage" }, { team: 1 }], countdown: 1, ticks: 999 }); w.step([]); const [a, b] = w.knights; Object.assign(a, { x: 0, z: -4.5, yaw: 0 }); Object.assign(b, { x: 0, z: 4.5, yaw: Math.PI }); set(a, b); return { w, a, b, e: run(w, n, f) }; };
const cast = (i) => ({ aim: 0, attack: i === 0 }), kinds = (e) => e.map((x) => x.type).join(" ");
{ const { b, e } = shoot(40, (i) => [cast(i), null]); assert.equal(e.filter((x) => x.type === "hit" && x.weapon === "staff").length, 1, "a bolt hits once"); assert.equal(b.hp, 100 - WEAPONS.staff.damage); assert(e.find((x) => x.type === "hit").tick - e.find((x) => x.type === "cast").tick > KNIGHT.parry, "and gives time to answer"); }
{ const { b, e } = shoot(40, (i) => [cast(i), i > 12 ? { mx: 1, mz: 0 } : null]); assert(!kinds(e).includes("hit") && b.hp === 100, "a step aside is enough"); }
{ const { b, e } = shoot(40, (i) => [cast(i), { aim: Math.PI, guard: true }]); assert(kinds(e).includes("block") && b.hp === 100, "a guard takes a bolt"); }
{ const { a, b, e } = shoot(70, (i) => [cast(i), { aim: Math.PI, guard: i > 24 }]); assert(kinds(e).includes("parry") && b.hp === 100 && b.guard === 100 && a.hp === a.max - WEAPONS.staff.damage && a.state !== "stagger", "a perfect guard sends it home"); }
{ const c = map.cover[0], { b, e } = shoot(60, (i) => [{ aim: Math.PI / 2, attack: i === 0 }, null], (a, b) => { Object.assign(a, { x: c.x - 2.5, z: c.z }); Object.assign(b, { x: c.x + 1.6, z: c.z }); a.weapon = "ember"; }); assert(kinds(e).includes("burst") && b.hp === 100 && !map.clear(c.x - 2.5, c.z, c.x + 1.6, c.z), "cover stops a bolt, its blast and a look"); }
{ const { b, w } = shoot(1, () => [null, null]); const c = map.cover[0]; Object.assign(b, { x: c.x + 0.2, z: c.z }); w.step([]); assert(!map.blocked(b.x, b.z), "nobody stands in cover"); assert(!w.wants(w.knights[0], "axe") && !w.wants(b, "ember") && w.wants(w.knights[0], "ember"), "each finds their own kind of gear"); }

// the raiders, the bars and growing
{ const w = createWorld(map, { seed: 3, roster: [{ team: 0 }, { team: 0 }, { team: 0 }, { team: 1 }], countdown: 1, delve: 900, ticks: 2000 }); w.step([]); const [a, b, far] = w.knights, c = w.camps.find((c) => c.side === 0 && c.room && c.tier === 1), o = c.mobs.find((m) => m.kind === "raider");
  w.step([]); const asleep = w.camps.filter((x) => !w.knights.some((k) => Math.hypot(k.x - x.x, k.z - x.z) < CAMP.wake)); run(w, 60, () => []); assert(asleep.length > 20 && asleep.every((x) => !x.awake && x.mobs.every((m) => !w.live.includes(m) && m.x === m.home.x)), "a camp with nobody near sleeps");
  Object.assign(a, { x: o.x, z: o.z - 1.5, yaw: 0 }); Object.assign(b, { x: a.x, z: a.z }); const e = run(w, 30, (i) => { a.hp = b.hp = 100; b.x = a.x; b.z = a.z - 0.5; return [{ aim: Math.atan2(o.x - a.x, o.z - a.z), attack: i % 20 === 6 }]; }), s = e.find((x) => x.type === "slain");
  assert(s && a.slain >= 1 && w.score[0] === 0, "a raider falls to one blow of a sword, and scores nothing"); const got = Object.fromEntries(s.gain); assert(got[0] === got[1] && got[2] < got[0] && got[2] > 0 && !(3 in got), "friends near share it, friends far away get a little, opponents nothing"); assert(far.xp > 0);
  Object.assign(a, { x: map.r + map.th + 3, z: 0 }); assert(!map.clear(a.x, 0, 0, 0) && map.blocked(map.r + 0.5, 0), "the bars stop a look and a step"); const g = run(w, 900, () => []); assert.equal(g.filter((x) => x.type === "gates").length, 1); assert(!w.shut && !map.blocked(map.r + 0.5, 0) && w.live.every((k) => k.role), "then they sink and the raiders are gone"); }
{ const w = createWorld(map, { seed: 1, roster: [{ team: 0 }, { team: 1 }], countdown: 1, ticks: 9999 }); w.step([]); const [a, b] = w.knights; for (let n = 0; n < 60; n++) { Object.assign(a, { x: 0, z: 0, yaw: 0 }); Object.assign(b, { x: 0, z: 1.6, alive: true, hp: 1, safe: 0, level: 10 }); run(w, 20, (i) => [{ aim: 0, attack: i === 0 }]); } assert(a.level === LEVEL.top && a.max === Math.round(100 * (1 + LEVEL.hp * (LEVEL.top - 1))) && a.xp === 0, "growing stops at the top"); }
for (const [tier, captain, role] of [[1, false, "knight"], [1, false, "mage"], [2, false, "knight"], [3, false, "knight"], [2, true, "knight"]]) { const q = raid(createMatch, tier, captain, role); console.log(`a stand-in ${role} at level 1, alone against a camp of tier ${tier}${captain ? " with a captain" : ""}: ${q.won} of ${q.tried}, ${q.secs} s, ${Math.round(q.hp * 100)} % health left`); if (tier === 1) assert(q.won / q.tried > 0.8, "the first camps are for beginners"); }

// the special attacks: level, clock, and what each does
{ const duelAt = (role, level, z, n, f, set = () => {}) => { const w = createWorld(map, { seed: 1, roster: [{ team: 0, role }, { team: 1 }, { team: 1 }], countdown: 1, ticks: 9999 }); w.step([]); const [a, b, c] = w.knights; a.level = level; Object.assign(a, { x: 0, z: 0, yaw: 0 }); Object.assign(b, { x: 0, z, yaw: Math.PI }); Object.assign(c, { x: 0, z: -z, yaw: 0 }); set(a, b, c); return { w, a, b, c, e: run(w, n, f) }; }, tap = (art, o = {}) => (i) => [{ aim: 0, art: i === 0 ? art : 0, ...o }], hits = (e, who = 0) => e.filter((x) => x.type === "hit" && x.who === who);
  for (const [role, n] of [["knight", 0], ["knight", 1], ["mage", 0], ["mage", 1]]) { const early = duelAt(role, LEVEL.arts[n] - 1, 2, 60, tap(n + 1)), late = duelAt(role, LEVEL.arts[n], 2, 60, tap(n + 1)); assert(!early.a.cool[n] && !hits(early.e).length, `${role} ${n}: not before its level`); assert(late.a.cool[n] > 0 && hits(late.e).length, `${role} ${n}: from its level on`); }
  { const { e, w } = duelAt("knight", 7, 2.2, 700, (i) => [{ aim: 0, art: i % 2 ? 2 : 0 }], (a, b, c) => { b.hp = c.hp = b.max = c.max = 1e6; }), at = e.filter((x) => x.type === "swing" && x.weapon === "whirl").map((x) => x.tick); assert(at.length === 2 && at[1] - at[0] >= ARTS.whirl.cool, "the clock runs from when it is let go"); assert.equal(hits(e.filter((x) => x.tick < 60)).length, 2, "a whirl takes the one in front and the one behind"); }
  { const { e, a } = duelAt("knight", 3, 4.6, 40, tap(1)); assert(hits(e).length === 1 && a.z > 2, "a charge covers ground and strikes at the end of it"); }
  { const { e, a, b } = duelAt("knight", 7, 2, 9, (i) => [{ aim: 0, art: i === 0 ? 2 : 0, guard: i > 4 }]); assert(!hits(e).length && a.cool[1] === 0 && b.hp === 100, "called off, it costs nothing"); }
  { const { e, a } = duelAt("mage", 3, 1.6, 6, tap(1, { mx: 1, mz: 0 })); assert(a.x > 4 && hits(e).length === 2, "a blink leaves a shove behind"); }
  { const c = map.cover[0], { a, w } = duelAt("mage", 3, 9, 3, (i) => [{ aim: Math.PI / 2, art: i === 0 ? 1 : 0 }], (a) => Object.assign(a, { x: c.x - 2, z: c.z })); assert(!map.blocked(a.x, a.z) && a.x < c.x, "and never goes through stone"); }
  const put = (a, b, c) => { Object.assign(c, { x: 1.5, z: 7 }); }, fall = ARTS.storm.windup + ARTS.storm.delay + 4;
  { const { e } = duelAt("mage", 7, 7, fall, tap(2), put); assert.equal(hits(e).length, 2, "fire falls on everyone on the ground it marked"); assert(e.find((x) => x.type === "burst").tick - e.find((x) => x.type === "mark").tick > KNIGHT.parry * 2, "and gives time to leave it"); }
  { const { e } = duelAt("mage", 7, 7, fall, (i) => (i > ARTS.storm.windup + 1 ? [null, { mx: -1, mz: -0.4 }, { mx: 1, mz: -0.4 }] : tap(2)(i)), put); assert.equal(hits(e).length, 0, "whoever leaves is not hurt"); }
  { const { e, b } = duelAt("mage", 7, 7, fall, (i) => [tap(2)(i)[0], { aim: Math.PI, guard: true }]); assert(b.hp === 100 && e.some((x) => x.type === "block"), "a guard takes it"); }
  { const { w } = duelAt("mage", 7, 7, ARTS.storm.windup + 2, tap(2, { far: 4 })); assert(Math.abs(w.zones[0].z - 4) < 0.2, "it falls where the pointer is"); } }
}

// whole matches
if (on("matches")) {
const t0 = performance.now(), sum = { games: 0, wins: [0, 0], draws: 0, defeats: 0, centre: 0, first: [], types: {}, weapons: {}, level: [], apart: [], raiders: 0 };
for (const [perTeam, skill, n] of [[1, "normal", 12], [4, "easy", 6], [4, "normal", 14], [4, "hard", 6], [6, "normal", 4]]) for (let g = 0; g < n; g++) {
  const m = createMatch({ seed: 1000 + g, maze: 1 + g, perTeam, skill, humans: [] }), w = m.world; let first = null, falls = 0, mid = 0; const ids = new Set();
  while (w.phase !== "over") for (const e of m.step()) {
    assert(!ids.has(e.id), "an event is said once"); ids.add(e.id); sum.types[e.type] = (sum.types[e.type] ?? 0) + 1;
    if (e.type === "hit" && !w.shut) first ??= e.tick - 90 - MATCH.delve; if (e.type === "gates") { const l = w.knights.map((k) => k.level); if (skill === "normal" && perTeam === 4) sum.level.push(...l), sum.apart.push(Math.max(...l) - Math.min(...l)); }
    if (e.type === "defeat") { falls++; if (e.by.every((id) => w.units[id].kind)) { if (skill === "normal" && perTeam === 4) sum.raiders++; continue; } sum.weapons[e.weapon] = (sum.weapons[e.weapon] ?? 0) + 1; if (Math.hypot(e.x, e.z) < map.r) mid++; }
  }
  for (const k of w.knights) assert(!w.map.blocked(k.x, k.z) && Number.isFinite(k.x), "nobody is in a wall");
  assert.equal(w.knights.reduce((s, k) => s + k.falls, 0), falls); assert(w.score[0] + w.score[1] <= falls * 2);
  if (skill === "normal" && perTeam === 4) { sum.games++; w.result.winner === null ? sum.draws++ : sum.wins[w.result.winner]++; sum.defeats += falls; sum.centre += mid; sum.first.push(first / 30); }
  if (g === 0) console.log(`${perTeam} v ${perTeam} ${skill}: score ${w.score.join("-")}, levels ${w.knights.map((k) => k.level).join(" ")}, ${mid} of ${falls} defeats in the arena`);
}
console.log(`4 v 4 normal, ${sum.games} matches: wins ${sum.wins.join("-")}, draws ${sum.draws}, ${(sum.defeats / sum.games).toFixed(1)} defeats a match, ${((100 * sum.centre) / sum.defeats).toFixed(0)} % in the arena, ${(sum.raiders / sum.games).toFixed(1)} to raiders; first hit ${(sum.first.reduce((a, b) => a + b) / sum.first.length).toFixed(1)} s after the gates; level then ${Math.min(...sum.level)} to ${Math.max(...sum.level)}, ${(sum.apart.reduce((a, b) => a + b) / sum.apart.length).toFixed(1)} apart in a match`);
console.log(sum.types, "defeats by", sum.weapons, `${((performance.now() - t0) / 1000).toFixed(1)} s`);
}
// what one knight can see, the number a peer's interest set starts from
if (on("seen")) for (const perTeam of [4, 6]) { const seen = [], inside = [], mobs = [], held = [], out = new Set(); for (let g = 0; g < 4; g++) { const m = createMatch({ seed: 60 + g * 7717, maze: 20 + g, perTeam, humans: [] }), w = m.world; while (w.phase !== "over") { m.step(); if (w.tick % 30 === 0 && w.phase === "fight") for (const k of w.knights) if (k.alive) { const n = inSight(w, k, out).size; seen.push(n); if (Math.hypot(k.x, k.z) < map.r) inside.push(n); if (w.shut) mobs.push(inSight(w, k, out, w.live.filter((o) => o.kind)).size); } if (w.shut && w.tick % 30 === 0) for (const c of w.camps) { const n = w.knights.filter((k) => k.alive && Math.hypot(k.x - c.x, k.z - c.z) < CAMP.wake).length; if (n) held.push(n); } } } seen.sort((a, b) => a - b); for (const l of [inside, mobs, held]) l.sort((a, b) => a - b); const p = (q) => seen[Math.floor((seen.length - 1) * q)]; console.log(`K_visible, bots, ${perTeam * 2} knights: p50 ${p(0.5)}, p95 ${p(0.95)}, max ${p(1)} of ${perTeam * 2 - 1}; in the arena p50 ${inside[inside.length >> 1]}; raiders in sight p50 ${mobs[mobs.length >> 1]}, p95 ${mobs[Math.floor(mobs.length * 0.95)]}; knights near an awake camp p50 ${held[held.length >> 1]}, p95 ${held[Math.floor(held.length * 0.95)]}`); }
// a player with ordinary hands must find the settings in order, as either, and guarding must be worth the bother
if (on("hands")) { const [easy, normal, hard] = ["easy", "normal", "hard"].map((s) => trial(createMatch, 2, s, 10)); console.log("a stand-in player, 2 v 2:", [easy, normal, hard].map((r) => `${r.skill} ${r.kills}-${r.falls}`).join(", ")); assert(easy.ratio > normal.ratio && normal.ratio > hard.ratio && normal.ratio > 1 && normal.blocked > 0.15, "the difficulties are in order"); }
if (on("mage")) { const [easy, normal, hard] = ["easy", "normal", "hard"].map((s) => trial(createMatch, 2, s, 10, "mage")); console.log("the same as a mage:", [easy, normal, hard].map((r) => `${r.skill} ${r.kills}-${r.falls}`).join(", ")); assert(easy.ratio > normal.ratio && normal.ratio > hard.ratio && normal.ratio > 0.6, "the difficulties are in order for a mage"); }
// a replay from the seed and the human's intentions alone
if (on("rules")) { const m = createMatch({ seed: 7, perTeam: 4, humans: [0], role: "mage", ticks: 1500, delve: 900 }), hand = (i) => ({ 0: { mx: Math.sin(i / 40), mz: Math.cos(i / 23), aim: i / 9, attack: i % 17 === 0, guard: i % 50 > 40, take: i % 11 === 0 } }); for (let i = 0; m.world.phase !== "over"; i++) m.step(hand(i));
  const r = replay(m.options, JSON.parse(JSON.stringify(m.log))); while (r.world.phase !== "over") r.step(); assert.equal(r.world.hash(), m.world.hash(), "the replay ends the same"); assert.equal(r.world.eventId, m.world.eventId); }
if (on("rules")) console.log(JSON.stringify(v.stats));
