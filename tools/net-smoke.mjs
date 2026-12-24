/* net-smoke.mjs — node tools/net-smoke.mjs. One match on several made-up devices over a made-up bad network, with a clock of its own.
 * It shows that everybody ends with the same match, and how long a hand takes. No browser, no WebRTC: no evidence of a player count. */
import assert from "node:assert/strict";
import { createMatch } from "../js/sim/match.js";
import { createHost, createGuest } from "../js/net/session.js";
import { pack, unpack } from "../js/net/wire.js";
import { createRng } from "../js/sim/rng.js";
import { DT, COUNTS, SIZES, fits } from "../js/config.js";
globalThis.document = { documentElement: {}, querySelectorAll: () => [], dispatchEvent() {} }; // as much of a page as js/i18n.js asks for

{ const i = { mx: 0.5, mz: -1, aim: 2, attack: true, guard: false, take: true, art: 2, pick: 0, far: 7.3 }, o = unpack(pack(i)); assert(Math.abs(o.mx - 0.5) < 0.01 && o.mz === -1 && Math.abs(o.aim - 2) < 1e-3 && o.attack && !o.guard && o.take && o.art === 2 && o.far === 7.3); assert.deepEqual(unpack(pack(null)), { mx: 0, mz: 0, aim: null, attack: false, guard: false, take: false, art: 0, pick: 0, far: null }); for (const art of [1, 2, 3]) assert.equal(unpack(pack({ art })).art, art); for (const pick of [1, 2]) { const p = unpack(pack({ pick })); assert(p.pick === pick && p.art === 0); } }
// a match put away and taken up again somewhere else goes on the same
{ const o = { seed: 9, maze: 4, perTeam: 4, humans: [], delve: 700, ticks: 2400, countdown: 1, level: 10 }, a = createMatch(o), b = createMatch(o); for (let i = 0; i < 2300; i++) { a.step(); if (i % 97 === 0) b.load(JSON.parse(JSON.stringify(a.save()))); else if (i % 41 === 0) b.load(a.save()); else b.step(); if (i % 40 === 5) assert.equal(a.world.hash(), b.world.hash(), `the same at ${i}`); } }

/** one way: [least, most] ms; loss: share of packets on the fast lane; act(t, session) may interfere */
function play({ name, way, loss, seats, ticks = 1500, drift = 0, teams = 2, act = () => {} }) {
  const rng = createRng(77), options = { seed: 21, maze: 3, teams, perTeam: 3, humans: seats, roles: { [seats[1]]: "mage" }, countdown: 90, delve: 450, ticks, level: 10 }, post = [], sent = {}, S = {}; let now = 0, bytes = 0, most = 0;
  const ship = (from, to, v, fast) => { if (S[to]?.dead || S[from]?.dead) return; const size = v instanceof Uint8Array ? v.length : JSON.stringify(v).length; if (from === 0) (bytes += size), (most = Math.max(most, size)); if (fast && rng() < loss) return; const x = v instanceof Uint8Array ? v.slice() : JSON.parse(JSON.stringify(v)); post.push({ at: now + way[0] + rng() * (way[1] - way[0]) * (fast ? 1 : 2), from, to, v: x }); };
  const match = createMatch(options); S[0] = { s: createHost({ match, seats, mine: 0, send: (to, v, fast) => ship(0, to, v, fast) }), next: 0, ms: DT * 1000 };
  for (const q of seats.slice(1)) S[q] = { s: createGuest({ options, seats, mine: q, send: (v, fast) => ship(q, 0, v, fast) }), next: 40 + rng() * 60, ms: DT * 1000 * (1 + drift * (q % 2 ? 1 : -1)) };
  const presses = {}, landed = {}, delay = [], leads = [], slips = []; let done = 0;
  for (; now < (ticks / 30 + 40) * 1000 && done < seats.length; now++) {
    for (let i = post.length - 1; i >= 0; i--) if (post[i].at <= now) { const p = post.splice(i, 1)[0]; if (S[p.to].dead) continue; p.to === 0 ? S[0].s.receive(p.from, p.v) : S[p.to].s.receive(p.v); }
    act(now, S);
    for (const q of seats) { const d = S[q]; if (d.dead || now < d.next) continue; d.next += d.ms / d.s.rate; const w = d.s.match.world, t = Math.floor(now / 33), me = w.knights[q];
      const tap = now > 4000 && t % 40 === (q * 7) % 40; if (tap && me.alive && me.state === "none") presses[q] ??= { now, tick: w.tick };
      const { sure } = d.s.step({ mx: Math.sin(now / 900 + q), mz: Math.cos(now / 1300 + q * 2), aim: now / 1500 + q, attack: tap, guard: t % 90 > 75, take: t % 20 === 0, art: t % 200 === 60 ? 1 : t % 200 === 130 ? 2 : t % 200 === 180 ? 3 : 0, pick: t % 50 === 20 ? 1 + (q % 2) : 0 });
      if (q && !d.s.host && now > 6000) { leads.push(d.s.lead); slips.push(Math.hypot(d.s.slip[2 * q], d.s.slip[2 * q + 1])); d.s.slip.fill(0); }
      if (sure.some((e) => e.type === "end")) { assert(!d.over, "the end is told once"); d.over = true; done++; }
      if (q === seats[1] && presses[q]) { const e = sure.find((e) => (e.type === "swing" || e.type === "cast") && e.who === q); if (e) delay.push(now - presses[q].now), (presses[q] = null); } }
  }
  const alive = seats.filter((q) => !S[q].dead), out = alive.map((q) => S[q].s.match.world.hash()); leads.sort((a, b) => a - b); delay.sort((a, b) => a - b); slips.sort((a, b) => a - b);
  console.log(`${name}: ${alive.length} devices, ${way.join("-")} ms each way, ${loss * 100} % lost: a guest guesses ${leads[leads.length >> 1]} ticks ahead (most ${leads.at(-1)}), a press is confirmed after ${delay[delay.length >> 1]} ms, own knight moved by ${slips[Math.floor(slips.length * 0.99)].toFixed(2)} m at p99; the host sends ${(bytes / 1024 / (now / 1000) / (seats.length - 1)).toFixed(1)} KB/s to each, largest packet ${most} B`);
  return { S, out, alive, leads, delay };
}
const same = (r, what) => { assert(r.alive.every((q) => r.S[q].over), `${what}: everybody reaches the end`); assert.equal(new Set(r.out).size, 1, `${what}: everybody has the same match`); };
const part = process.argv[2], on = (p) => !part || part === p;
if (on("home")) { const r = play({ name: "one house", way: [2, 9], loss: 0.005, seats: [0, 1] }); same(r, "one house"); assert(r.leads[r.leads.length >> 1] <= 6); }
if (on("far")) same(play({ name: "far apart", way: [45, 80], loss: 0.03, seats: [0, 1, 2, 3], drift: 0.002 }), "far apart");
if (on("bad")) same(play({ name: "a bad line", way: [60, 220], loss: 0.15, seats: [0, 1, 2], drift: 0.01 }), "a bad line");
if (on("sides")) same(play({ name: "six sides", way: [20, 60], loss: 0.03, seats: [0, 1, 3, 8], teams: 6 }), "six sides");
if (on("ended")) { let done = false; const r = play({ name: "the host's match ended first", way: [10, 30], loss: 0.01, seats: [0, 1], act: (t, S) => { if (t > 15000 && !done) { done = true; S[0].s.match.world.left = 25; } } }); same(r, "the host's match ended first"); assert(r.S[1].over, "the guest is told"); }
if (on("astray")) { let done = false; const r = play({ name: "one led astray", way: [10, 30], loss: 0.01, seats: [0, 1], act: (t, S) => { if (t > 15000 && !done) { done = true; const g = S[1].s; g.receive({ t: "check", n: (Math.floor(g.tick / 90) + 1) * 90, h: "nonsense" }); } } }); same(r, "one led astray"); assert(r.S[1].s.desyncs >= 1, "it was noticed"); }
if (on("away")) { const r = play({ name: "a guest away for eight seconds", way: [10, 30], loss: 0.01, seats: [0, 1, 2], act: (t, S) => { if (t === 12000) S[2].next = t + 8000; } }); same(r, "a guest away"); }
if (on("leaves")) { const r = play({ name: "the host leaves", way: [10, 30], loss: 0.01, seats: [0, 1, 2], act: (t, S) => { if (t === 20000) S[0].dead = true; if (t === 20400) for (const q of [1, 2]) S[q].s = S[q].s.alone(); } }); assert(r.S[1].over && r.S[2].over && r.S[1].s.match.world.knights[0].bot, "the guests play on, a bot in the host's place"); }
if (on("quits")) { const r = play({ name: "a guest quits", way: [10, 30], loss: 0.01, seats: [0, 1, 2], act: (t, S) => { if (t === 15000) { S[2].dead = true; S[0].s.leave(2); } } }); same(r, "a guest quits"); assert(r.S[1].s.match.world.knights[2].bot); }
if (on("names")) {
  const { TEST, LONGEST, clean, crew, esc } = await import("../js/names.js"), long = (l) => Math.max(...l.map((w) => w.length));
  for (const lang in TEST.ROLL) for (const role in TEST.ROLL[lang]) { const [a, b] = TEST.ROLL[lang][role]; assert(long(a) + 1 + long(b) <= LONGEST, `${lang} ${role}: every rolled name fits`); }
  for (const teams of COUNTS) for (const perTeam of SIZES) if (fits(teams, perTeam)) for (const seed of [0, 5, -7, 2 ** 31 - 1]) { const n = crew(createMatch({ seed: 1, teams, perTeam, humans: [0], delve: 9 }).world.knights, seed, { 0: "merlin" }); assert(n.every(Boolean) && new Set(n.map((s) => s.toLowerCase())).size === teams * perTeam, `${teams} x ${perTeam}: everybody has a name of their own`); }
  assert.equal(clean("  Sir\u200b \n Ulv\u202e  "), "Sir Ulv"); assert.equal(clean("x".repeat(99)).length, LONGEST); for (const no of [null, 7, {}, "", " \u0000 "]) assert.equal(clean(no), ""); assert(!/[<>"]/.test(esc('<img src="x">')));
}
if (on("early")) { // a hello that gets here before the host has been told of the second lane is still heard, once and in order
   const { hostOverWebRTC } = await import("../js/net/webrtc.js"); let pc, hear; const lane = (label) => ({ label, readyState: "open", send() {} }), got = [];
  globalThis.fetch = async () => ({ ok: false }); globalThis.RTCPeerConnection = class { constructor() { pc = this; } async setRemoteDescription() {} async createAnswer() { return { type: "answer", sdp: "" }; } async setLocalDescription() {} close() {} };
  hostOverWebRTC({ on: (fn) => (hear = fn), off() {}, post() {}, close() {} }, (_, channel) => (channel.onMessage = (m) => got.push(m.n))); await hear({ type: "OFFER", from: "x", description: {} });
  const game = lane("game"), say = (n) => game.onmessage?.({ data: JSON.stringify({ n }) }); pc.ondatachannel({ channel: game }); say(1); say(2); pc.ondatachannel({ channel: lane("fast") }); say(3); assert.deepEqual(got, [1, 2, 3], "nothing said early is lost"); }
console.log("net ok");
