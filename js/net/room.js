/*
 * room.js — who is in the match before it starts, and the lines to them while it runs. One device hosts, the others are
 * each connected to it. The host's word is the room: guests ask, the host decides and tells everybody.
 *
 * Everything that comes in is checked here or in wire.js: a role, a side and a hand are all a guest can ask for.
 *
 * A player gets a name from NAMES instead of typing one, and it goes over the wire as its number.
 */
import { newCode } from "./codes.js";
import { hostRendezvous, joinRendezvous } from "./rendezvous.js";
import { createMatch } from "../sim/match.js";
import * as config from "../config.js";

export const NAMES = ["Brage", "Hild", "Sverre", "Tora", "Magne", "Liv", "Odd", "Ragna", "Kåre", "Vigdis", "Geir", "Eir", "Sigrid", "Torgeir", "Astrid", "Halvor", "Gudrun", "Eirik", "Leiv", "Solveig", "Frode", "Åse", "Trond", "Borghild", "Arne", "Signe", "Harald", "Unni", "Steinar", "Gro", "Roar", "Turid", "Egil", "Siv", "Inga", "Tore"];
const { SIZES, COUNTS, fits } = config, LEVELS = ["easy", "normal", "hard"], ROLE = Object.keys(config.ROLES), PEOPLE = 12, WAIT = 10000;
/** the most knights a side can have when there are this many sides */
const most = (teams) => Math.max(...SIZES.filter((s) => fits(teams, s)));
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** 600 ticks of a crowded match. Two devices that disagree on it have different rules, or do sums differently, and must not play together */
let mark = null;
export function print() {
  if (mark) return mark; const m = createMatch({ seed: 4, maze: 2, perTeam: 4, humans: [], delve: 200, countdown: 1, ticks: 900 }); for (const k of m.world.knights) k.level = 8; for (let i = 0; i < 600; i++) m.step();
  const c = createMatch({ seed: 5, maze: 3, teams: 6, perTeam: 1, humans: [], delve: 120, countdown: 1, ticks: 900 }); for (let i = 0; i < 200; i++) c.step();
  let h = 5381; for (const c of JSON.stringify([config.RULES, config.MATCH, config.ROLES, config.WEAPONS, config.ARTS, config.KNIGHT, config.LEVEL, config.MOBS, config.CAMP, config.SKILLS])) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0; return (mark = `${m.world.hash()}-${c.world.hash()}-${h.toString(16)}`);
}

/** on: { change(), go({ options, seats, mine, names }), data(seat, value), gone(seat | null) }. gone(null): the host */
export function createRoom(on) {
  const room = { state: "none", code: "", host: false, me: 0, players: [], teams: 2, size: 4, skill: "normal", maze: 1, playing: false, note: null }; let door = null, line = null, lines = new Map(), seat = {}, next = 1, turn = 0;
  const change = () => on.change(room), tell = () => { for (const [id, l] of lines) if (l.in) l.channel.send({ t: "room", you: id, players: room.players, teams: room.teams, size: room.size, skill: room.skill, maze: room.maze, playing: room.playing }); change(); };
  const count = (side) => room.players.filter((p) => p.side === side).length;
  const sides = () => Array.from({ length: room.teams }, (_, i) => i), least = () => sides().reduce((b, s) => (count(s) < count(b) ? s : b), 0);
  /** everybody on a side there is room on, and sides large enough for the people on them */
  const fit = () => { const top = most(room.teams); for (const p of room.players) if (p.side >= room.teams || count(p.side) > top) (p.side = -1), (p.side = least()); const full = Math.max(...sides().map(count)); if (room.size < full) room.size = SIZES.find((s) => s >= full); if (room.size > top) room.size = top; };
  const add = (id, role) => { const used = new Set(room.players.map((p) => p.name)); let name = Math.floor(Math.random() * NAMES.length); while (used.has(name)) name = (name + 1) % NAMES.length; room.players.push({ id, role, side: least(), name }); fit(); };
  function want(id, m) { const p = room.players.find((p) => p.id === id); if (!p) return; if (ROLE.includes(m.role)) p.role = m.role; if (whole(m.side, 0, room.teams - 1) && m.side !== p.side && count(m.side) < most(room.teams)) p.side = m.side; fit(); tell(); }
  function arrive(channel) {
    const id = next++, l = { channel, in: false }; lines.set(id, l);
    channel.onMessage = (m) => {
      if (m instanceof Uint8Array || m?.t === "lost") return void (seat[id] !== undefined && on.data(seat[id], m)); if (!m || typeof m !== "object") return;
      if (m.t === "hello" && !l.in) { const no = m.print !== print() ? "version" : room.players.length >= PEOPLE ? "full" : null; if (no) { channel.send({ t: "no", why: no }); setTimeout(() => channel.close(), 800); return; } l.in = true; add(id, ROLE.includes(m.role) ? m.role : "knight"); tell(); }
      else if (m.t === "want" && l.in) want(id, m);
    };
    channel.onClose = () => { lines.delete(id); room.players = room.players.filter((p) => p.id !== id); if (seat[id] !== undefined) on.gone(seat[id]); delete seat[id]; if (room.state === "in") tell(); };
  }
  function heard(m) {
    if (m instanceof Uint8Array || m?.t === "check" || m?.t === "state") return on.data(0, m); if (!m || typeof m !== "object") return;
    if (m.t === "no") { room.note = { key: `err.${m.why === "full" ? "full" : "version"}` }; const c = line; line = null; c.close(); room.state = "none"; change(); }
    else if (m.t === "room" && Array.isArray(m.players) && m.players.length <= PEOPLE && COUNTS.includes(m.teams) && m.players.every((p) => whole(p?.id, 0, 1e6) && ROLE.includes(p.role) && whole(p.side, 0, m.teams - 1) && whole(p.name, 0, NAMES.length - 1)) && fits(m.teams, m.size) && LEVELS.includes(m.skill) && whole(m.maze, 1, 99999)) { Object.assign(room, { state: "in", me: m.you, players: m.players, teams: m.teams, size: m.size, skill: m.skill, maze: m.maze, playing: !!m.playing, note: null }); change(); }
    else if (m.t === "go") { const g = order(m); if (g) on.go(g); }
  }
  /** a start as the host sends it, or null if it is not one */
  function order(m) {
    const o = m.options, top = COUNTS.includes(o?.teams) && fits(o.teams, o.perTeam) ? o.perTeam * o.teams : 0; if (!top || !whole(o.seed, 0, 2 ** 31) || !whole(o.maze, 1, 99999) || !LEVELS.includes(o.skill) || !Array.isArray(m.seats) || new Set(m.seats).size !== m.seats.length || !m.seats.every((s) => whole(s, 0, top - 1)) || !m.seats.includes(m.mine)) return null;
    const roles = {}, names = {}; for (const s of m.seats) { if (!ROLE.includes(o.roles?.[s]) || !whole(m.names?.[s], 0, NAMES.length - 1)) return null; roles[s] = o.roles[s]; names[s] = m.names[s]; }
    return { options: { seed: o.seed, maze: o.maze, teams: o.teams, perTeam: o.perTeam, skill: o.skill, humans: m.seats, roles }, seats: m.seats, mine: m.mine, names };
  }
  const self = {
    room,
    async open({ role, teams, size, skill, maze }) {
      self.close(); const my = ++turn; Object.assign(room, { state: "opening", host: true, me: 0, teams, size, skill, maze, players: [], note: null, playing: false }); add(0, role); change(); await new Promise((r) => setTimeout(r, 30)); print();
      for (let i = 0; i < 4; i++) {
        room.code = newCode(); const d = await hostRendezvous(room.code, (_, channel) => arrive(channel)); if (my !== turn) return void d.close();
        if (d.why?.key === "err.codeInUse" && i < 3) { d.close(); continue; } // somebody has those three pictures already
        door = d; room.state = "in"; if (d.why) room.note = { key: d.why.key ?? "err.trouble", args: d.why.args, bad: true }; d.watch?.((h) => { room.note = h.reachable ? null : { key: h.note, args: h.args, bad: true }; change(); }); break;
      }
      change();
    },
    async join(code, role) {
      self.close(); const my = ++turn; Object.assign(room, { state: "opening", host: false, code, players: [], note: null }); change(); await new Promise((r) => setTimeout(r, 30)); print();
      try {
        const d = await joinRendezvous(code); if (my !== turn) { d.channel.close(); return void d.close?.(); } door = d; line = d.channel; line.onMessage = heard;
        line.onClose = () => { if (line !== d.channel) return; line = null; room.state = "none"; room.note = { key: "err.hostGone", bad: true }; door?.close?.(); door = null; on.gone(null); change(); }; line.send({ t: "hello", print: print(), role });
        setTimeout(() => { if (line !== d.channel || room.state !== "opening") return; self.close(); room.note = { key: "err.noAnswer", bad: true }; change(); }, WAIT); // a host that never answers must not leave anybody waiting for ever
      } catch (e) { if (my !== turn) return; room.state = "none"; room.note = { key: e.key ?? "err.noAnswer", args: e.args, bad: true }; change(); }
    },
    /** what I want to be: { role } or { side } */
    want(m) { if (room.host) want(0, m); else line?.send({ t: "want", ...m }); },
    set(m) { if (!room.host) return; if (COUNTS.includes(m.teams)) room.teams = m.teams; if (SIZES.includes(m.size)) room.size = m.size; if (LEVELS.includes(m.skill)) room.skill = m.skill; fit(); tell(); },
    start() {
      if (!room.host || room.state !== "in") return; const free = sides(), roles = {}, names = {}, seats = []; seat = {};
      for (const p of room.players) { const s = free[p.side]; free[p.side] += room.teams; seat[p.id] = s; seats.push(s); roles[s] = p.role; names[s] = p.name; }
      const options = { seed: Math.floor(Math.random() * 2 ** 31), maze: room.maze, teams: room.teams, perTeam: room.size, skill: room.skill, roles }; for (const [id, l] of lines) if (l.in) l.channel.send({ t: "go", options, seats, mine: seat[id], names });
      room.playing = true; on.go({ options: { ...options, humans: seats }, seats, mine: seat[0], names }); tell();
    },
    over() { if (room.host && room.playing) { room.playing = false; tell(); } },
    send(s, v, fast) { if (!room.host) return line?.send(v, fast); for (const id in seat) if (seat[id] === s) lines.get(+id)?.channel.send(v, fast); },
    close() { turn++; const l = line, d = door, all = [...lines.values()]; line = door = null; lines = new Map(); seat = {}; for (const q of all) { q.channel.onClose = null; q.channel.close(); } l?.close(); d?.close?.(); Object.assign(room, { state: "none", players: [], note: null, playing: false }); },
  };
  return self;
}
