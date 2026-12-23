/* sim-smoke.mjs — node tools/sim-smoke.mjs. Does the map hold, do matches end, do replays agree, and where do they fight?
 * Bot matches say how BOTS play. They are no evidence of how it feels, nor of any networked player count. */
import assert from "node:assert/strict";
import fs from "node:fs";
import { createMatch, replay, theMap } from "../js/sim/match.js";
import { validate } from "../js/sim/map.js";
import { createWorld } from "../js/sim/world.js";
import { WEAPONS, KNIGHT } from "../js/config.js";
import { inSight } from "../js/sim/sight.js";
import { trial } from "./stand-in.mjs";

const map = theMap(), v = validate(map);
assert.deepEqual(v.bad, [], "the authored map passes");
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

// whole matches
const t0 = performance.now(), sum = { games: 0, wins: [0, 0], draws: 0, defeats: 0, centre: 0, first: [], types: {}, weapons: {} };
for (const [perTeam, skill, n] of [[1, "normal", 12], [4, "easy", 6], [4, "normal", 14], [4, "hard", 6], [6, "normal", 4]]) for (let g = 0; g < n; g++) {
  const m = createMatch({ seed: 1000 + g, perTeam, skill, humans: [] }), w = m.world; let first = null, falls = 0, mid = 0; const ids = new Set();
  while (w.phase !== "over") for (const e of m.step()) {
    assert(!ids.has(e.id), "an event is said once"); ids.add(e.id); sum.types[e.type] = (sum.types[e.type] ?? 0) + 1;
    if (e.type === "hit") first ??= e.tick; if (e.type === "defeat") { falls++; sum.weapons[e.weapon] = (sum.weapons[e.weapon] ?? 0) + 1; if (Math.hypot(e.x, e.z) < map.r) mid++; }
  }
  for (const k of w.knights) assert(!map.blocked(k.x, k.z) && Number.isFinite(k.x), "nobody is in a wall");
  assert.equal(w.knights.reduce((s, k) => s + k.falls, 0), falls); assert.equal(w.score[0] + w.score[1] >= falls, true);
  if (skill === "normal" && perTeam === 4) { sum.games++; w.result.winner === null ? sum.draws++ : sum.wins[w.result.winner]++; sum.defeats += falls; sum.centre += mid; sum.first.push(first / 30); }
  if (g === 0) console.log(`${perTeam} v ${perTeam} ${skill}: score ${w.score.join("-")}, first hit ${(first / 30).toFixed(1)} s, ${mid} of ${falls} defeats in the arena`);
}
// what one knight can see, the number a peer's interest set starts from
for (const perTeam of [4, 6]) { const seen = [], inside = [], out = new Set(); for (let g = 0; g < 4; g++) { const m = createMatch({ seed: 60 + g * 7717, perTeam, humans: [] }), w = m.world; while (w.phase !== "over") { m.step(); if (w.tick % 30 === 0 && w.phase === "fight") for (const k of w.knights) if (k.alive) { const n = inSight(w, k, out).size; seen.push(n); if (Math.hypot(k.x, k.z) < map.r) inside.push(n); } } } seen.sort((a, b) => a - b); inside.sort((a, b) => a - b); const p = (q) => seen[Math.floor((seen.length - 1) * q)]; console.log(`K_visible, bots, ${perTeam * 2} knights: p50 ${p(0.5)}, p95 ${p(0.95)}, max ${p(1)} of ${perTeam * 2 - 1}; in the arena p50 ${inside[inside.length >> 1]}`); }
// a player with ordinary hands must find the settings in order, as either, and guarding must be worth the bother
{ const [easy, normal, hard] = ["easy", "normal", "hard"].map((s) => trial(createMatch, 2, s, 10)); console.log("a stand-in player, 2 v 2:", [easy, normal, hard].map((r) => `${r.skill} ${r.kills}-${r.falls}`).join(", ")); assert(easy.ratio > normal.ratio && normal.ratio > hard.ratio && normal.ratio > 1 && normal.blocked > 0.15, "the difficulties are in order"); }
{ const [easy, normal, hard] = ["easy", "normal", "hard"].map((s) => trial(createMatch, 2, s, 10, "mage")); console.log("the same as a mage:", [easy, normal, hard].map((r) => `${r.skill} ${r.kills}-${r.falls}`).join(", ")); assert(easy.ratio > normal.ratio && normal.ratio > hard.ratio && normal.ratio > 0.6, "the difficulties are in order for a mage"); }
// a replay from the seed and the human's intentions alone
{ const m = createMatch({ seed: 7, perTeam: 4, humans: [0], role: "mage", ticks: 1500 }), hand = (i) => ({ 0: { mx: Math.sin(i / 40), mz: Math.cos(i / 23), aim: i / 9, attack: i % 17 === 0, guard: i % 50 > 40, take: i % 11 === 0 } }); for (let i = 0; m.world.phase !== "over"; i++) m.step(hand(i));
  const r = replay(m.options, JSON.parse(JSON.stringify(m.log))); while (r.world.phase !== "over") r.step(); assert.equal(r.world.hash(), m.world.hash(), "the replay ends the same"); assert.equal(r.world.eventId, m.world.eventId); }
console.log(JSON.stringify(v.stats)); console.log(`4 v 4 normal, ${sum.games} matches: wins ${sum.wins.join("-")}, draws ${sum.draws}, ${(sum.defeats / sum.games).toFixed(1)} defeats a match, ${((100 * sum.centre) / sum.defeats).toFixed(0)} % in the arena, first hit ${(sum.first.reduce((a, b) => a + b) / sum.first.length).toFixed(1)} s`);
console.log(sum.types, "defeats by", sum.weapons, `${((performance.now() - t0) / 1000).toFixed(1)} s`);
