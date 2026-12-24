/*
 * session.js — one match on several devices.
 *
 * EVERY DEVICE PLAYS THE WHOLE MATCH. The simulation gives the same answer everywhere from the same hands, so hands are
 * all that is sent: six bytes per player and tick, however many raiders and bots there are. Nobody sends positions.
 *
 * THE HOST DECIDES ONE THING: which hand each player had in each tick. It never waits. A hand that has not arrived in
 * time is taken to be the last one again, and presses that come late count in the next tick, so one bad connection
 * is felt by nobody else.
 *
 * A GUEST keeps two copies. `truth` has only ticks the host has settled. `ahead` starts from truth and guesses on to now
 * with the guest's own hands, so your knight answers at once; each time truth moves, ahead is laid down again from there.
 * What is confirmed (a hit, a defeat) is told from truth, once. A guest's clock runs a little before the host's, just
 * enough for its hands to be there in time, and is steered by how much there was to spare (`slack`).
 *
 * BECAUSE EVERYBODY HAS EVERYTHING, a host who disappears ends nothing: each guest goes on from truth by itself, with
 * bots in the other seats. A guest who disappears leaves their knight to a bot.
 *
 * No DOM, no clock, no WebRTC: `send` is a function, so tools/net-smoke.mjs runs it over a made-up bad network.
 */
import { createMatch } from "../sim/match.js";
import { HAND, BOT, PRESSES, pack, unpack, hostPacket, readHost, guestPacket, readGuest } from "./wire.js";

const HOLD = 15, GONE = 150, CHECK = 90, ROOM = 1100; // ticks a missing hand is held; until a bot takes over; between fingerprints; bytes a packet
export const STALL = 45; // ticks a guest guesses on without word from the host
const PART = 12000; // characters in a message: 16 KB is the most every browser takes

/** seats: every seat played by hand, in one order for all. mine: ours. send(seat, value, fast) */
export function createHost({ match, seats, mine, send = () => {}, from = 0 }) {
  const guests = new Map(seats.filter((s) => s !== mine).map((s) => [s, { got: new Map(), last: null, late: 0, newest: -1, heard: from, held: from - 1, gone: false, helped: -999 }])), frames = []; let n = from, clock = 0; // the clock goes on when the match is over
  /** to each guest, what they have not said they hold */
  const tell = () => { const most = Math.floor(ROOM / (seats.length * HAND)); for (const [s, g] of guests) { const first = Math.max(0, g.held + 1 - from), some = g.gone ? [] : frames.slice(first, first + most); if (some.length) send(s, hostPacket(first + from, g.newest - n, some), true); } };
  const session = {
    host: true, rate: 1, waiting: false, get match() { return match; }, get tick() { return n; },
    step(intent) {
      clock++; if (match.world.phase === "over") { tell(); return { sure: [], guess: [] }; } // whoever has not heard the end yet still gets it
      const frame = new Uint8Array(seats.length * HAND), hands = {};
      seats.forEach((s, i) => {
        let h; if (s === mine) h = pack(intent); else {
          const g = guests.get(s), here = g.got.get(n), quiet = n - g.heard;
          if (g.gone || quiet > GONE) (h = new Uint8Array(HAND)), (h[4] = BOT); else { h = here ? here.slice() : quiet > HOLD || !g.last ? pack(null) : g.last.slice(); if (!here) h[4] &= ~PRESSES; h[4] |= g.late; } g.late = 0; g.got.delete(n - 120);
        }
        frame.set(h, i * HAND); hands[s] = unpack(h);
      });
      frames[n - from] = frame; const events = match.step(hands);
      tell(); if (n % CHECK === 0) { const h = match.world.hash(); for (const [s, g] of guests) if (!g.gone) send(s, { t: "check", n, h }, false); }
      n++; return { sure: events, guess: [] };
    },
    receive(s, b) {
      const g = guests.get(s); if (!g || g.gone) return;
      if (b instanceof Uint8Array) {
        const p = readGuest(b); if (!p) return; g.held = Math.max(g.held, Math.min(p.held, n - 1)); g.heard = n;
        p.hands.forEach((h, i) => { const t = p.first + i; if (t < n - 110 || t > n + 120 || g.got.has(t)) return; g.got.set(t, h); if (t > g.newest) (g.newest = t), (g.last = h); if (t < n) g.late |= h[4] & PRESSES; });
      } else if (b?.t === "lost" && clock - g.helped > 80) { g.helped = clock; const s1 = JSON.stringify(match.save()), of = Math.ceil(s1.length / PART); for (let i = 0; i < of; i++) send(s, { t: "state", n, i, of, part: s1.slice(i * PART, (i + 1) * PART) }, false); }
    },
    leave(s) { const g = guests.get(s); if (g) g.gone = true; },
  };
  return session;
}

export function createGuest({ options, seats, mine, send }) {
  const truth = createMatch(options), ahead = createMatch(options), at = seats.indexOf(mine), own = new Map(), frames = new Map(), checks = new Map(), slip = new Float32Array(truth.world.units.length * 2);
  let n = 0, c = 4, last = seats.map(() => pack(null)), spare = [], steered = 0, silent = 0, parts = [], lost = 0, over = false; for (let t = 0; t < c; t++) own.set(t, pack(null));
  const hands = (f) => Object.fromEntries(seats.map((s, i) => [s, unpack(f, i * HAND)]));
  const guess = (t) => Object.fromEntries(seats.map((s, i) => { if (i === at) return [s, unpack(own.get(t) ?? last[i])]; const h = last[i].slice(); if (!(h[4] & BOT)) h[4] &= ~PRESSES; return [s, unpack(h)]; }));
  const session = {
    host: false, rate: 1, waiting: false, slip, get match() { return over ? truth : ahead; }, get tick() { return n; }, get lead() { return c - n; }, get silent() { return silent; }, desyncs: 0,
    step(intent) {
      const sure = []; let moved = false, told = [];
      for (let q = 0; q < 150 && frames.has(n); q++) {
        const f = frames.get(n); frames.delete(n); sure.push(...truth.step(hands(f))); last = seats.map((_, i) => f.slice(i * HAND, (i + 1) * HAND)); own.delete(n - 1); moved = true;
        if (n % CHECK === 0) { const h = truth.world.hash(), theirs = checks.get(n); if (theirs === undefined) checks.set(n, h); else checks.delete(n), theirs !== h && session.astray(); } n++;
      }
      silent = moved ? 0 : silent + 1; session.waiting = silent > STALL; if (!over && silent > 0 && silent % CHECK === 0) send({ t: "lost" }, false); // the host may have ended a match that ours has not
      if (!over && truth.world.phase === "over") { over = true; if (!sure.some((e) => e.type === "end")) sure.push({ type: "end", ...truth.world.result }); }
      if (c < n) c = n; // we were away, and the match went on
      if (c - n < STALL) { own.set(c, pack(intent)); c++; }
      const first = Math.max(n - 6, c - 12, 0), out = []; for (let t = first; t < c; t++) out.push(own.get(t) ?? pack(null)); send(guestPacket(Math.max(0, n - 1), first, out), true);
      if (over) return { sure, guess: [] };
      if (moved) {
        const U = ahead.world.units, was = U.map((k) => [k.x, k.z, k.alive]), t0 = ahead.world.tick; ahead.load(truth.save()); ahead.log.length = 0; for (let t = n; t < c; t++) { if (ahead.world.tick === t0) settle(U, was); told = ahead.step(guess(t)); } if (ahead.world.tick === t0) settle(U, was);
      } else if (c - n < STALL) told = ahead.step(guess(c - 1));
      return { sure, guess: told };
    },
    receive(b) {
      if (b instanceof Uint8Array) {
        const p = readHost(b, seats.length); if (!p) return; p.frames.forEach((f, i) => { const t = p.first + i; if (t >= n && t < n + 20000) frames.set(t, f); }); spare.push(p.slack); if (spare.length > 40) spare.shift(); if (steered > 0) steered--;
        const least = Math.min(...spare); if (steered === 0 && spare.length > 8 && (least < -4 || least > 12)) { const d = Math.max(-20, Math.min(30, 2 - least)); for (let i = 0; i < d; i++) own.set(c + i, pack({ ...unpack(last[at]), attack: false })); c = Math.max(n, c + d); spare = []; steered = 45; }
        session.rate = 1 + Math.max(-0.06, Math.min(0.06, (2 - (spare.length ? least : 2)) * 0.012));
      } else if (b?.t === "check" && Number.isInteger(b.n) && typeof b.h === "string") { const h = checks.get(b.n); if (h === undefined) { if (b.n >= n) checks.set(b.n, b.h); } else { checks.delete(b.n); if (h !== b.h) session.astray(); } }
      else if (b?.t === "state" && Number.isInteger(b.n) && Number.isInteger(b.i) && b.of > 0 && b.of < 80 && typeof b.part === "string") {
        if (b.i === 0) parts = []; parts[b.i] = b.part; if (b.i !== b.of - 1 || parts.length !== b.of) return;
        try { truth.load(JSON.parse(parts.join(""))); } catch { return; } n = b.n; for (const t of frames.keys()) if (t < n) frames.delete(t); checks.clear(); if (c < n) c = n; lost = 0;
      }
    },
    /** our copy no longer agrees with the host's: say so once, and be given theirs */
    astray() { session.desyncs++; if (lost) return; lost = 1; console.warn(`battle_maze: out of step with the host at tick ${n}`); send({ t: "lost" }, false); },
    /** the host is gone: go on from the last thing that was certain */
    alone() { const s = createHost({ match: truth, seats, mine, from: n }); for (const q of seats) s.leave(q); return s; },
  };
  /** whoever turned out to be elsewhere glides there instead of jumping: the renderer eats this up */
  function settle(U, was) { U.forEach((k, i) => { const dx = was[i][0] - k.x, dz = was[i][1] - k.z; if (!k.alive || !was[i][2] || Math.abs(dx) + Math.abs(dz) > 4) return void (slip[i * 2] = slip[i * 2 + 1] = 0); if (k.id === mine && Math.abs(dx) + Math.abs(dz) < 0.02) return; slip[i * 2] += dx; slip[i * 2 + 1] += dz; }); }
  return session;
}
