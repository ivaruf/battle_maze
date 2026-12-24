/*
 * maze.js — a maze from a number. The same seed gives the same maze, camps and gear on every machine, so over a network
 * the whole map is one integer.
 *
 * POINT SYMMETRIC. Only the western half is grown; the eastern half is the same half turned 180 degrees, so neither side
 * can be given a shorter road, an easier camp or a nearer shield by accident.
 *
 * MORE THAN TWO SIDES: a quarter is grown instead and mirrored both ways, with a courtyard for each side spread evenly
 * round the edge (LAYOUT) and a hall of its own near a gate. No plan is the same for three as for four, so who gets
 * which courtyard turns with the seed: no colour has the better corner in the long run.
 *
 * How: a courtyard at the edge and a hall before the king's gate are always there; chambers are thrown in where they
 * fit; every cell is joined into one tree (rooms count as one cell); then most dead ends are opened and a few walls
 * knocked through, because a maze you fight in needs a second way out. TIERS: the further a camp is from the
 * courtyard, the stronger it is and the more it is worth.
 */
import { createRng } from "./rng.js";

const C = 37, R = 25, MI = 18, MJ = 12; // cells; the arena sits on the middle one
// What is left of two inner rings, [x0, z0, x1, z1, half its thickness] in metres. Each gate has a wall before it, so you
// come in unseen and choose a side; the sun itself stays open.
const COVER = [
  [-8.27, -3.01, -8.27, 3.01, 0.5], // before the king's gate
  [-6.74, 5.66, -3.01, 8.27, 0.5], // before the north-west gate
  [-3.01, -8.27, -6.74, -5.66, 0.5], // before the south-west gate
  [-3.95, 1.44, -1.02, 4.08, 0.5], // and one arc of the heart
];
const GATES = [[-4, 0, 2.5], [-2, -3, 1.75], [-2, 3, 1.75], [4, 0, 2.5], [2, 3, 1.75], [2, -3, 1.75]];
const COURT = [0, 11, 1, 13], HALL = [12, 11, 13, 13];
// more than two sides: the courtyards and halls that touch the north-western quarter, each with its mirror images. way: from a
// hall straight to its gate, or a side now and then gets a long way round to every fight
const LAYOUT = {
  4: [{ court: [2, 0, 4, 1], hall: [15, 6, 17, 7], way: [[16, 7], [16, 8], [16, 9]] }],
  6: [{ court: [0, 11, 1, 12], hall: [12, 11, 13, 12], way: [[13, 12], [14, 12]] }, { court: [8, 0, 10, 1], hall: [15, 6, 17, 7], way: [[16, 7], [16, 8], [16, 9]] }],
  8: [{ court: [9, 0, 11, 1], hall: [15, 6, 17, 7], way: [[16, 7], [16, 8], [16, 9]] }, { court: [0, 4, 1, 6], hall: [11, 8, 12, 10] }],
};
const GEAR = ["shield", "mace", "ember", "axe", "ice", "shield", "axe", "ember", "mace"]; // nearest chamber first; with more than two sides only the first five
const turn = ([i, j]) => [C - 1 - i, R - 1 - j];

export function generate(seed, teams = 2) {
  const quarter = teams > 2, plan = quarter ? LAYOUT[teams === 3 ? 6 : teams] : [{ court: COURT, hall: HALL }], chambersWanted = quarter ? 5 : GEAR.length, campsWanted = quarter ? 8 : 16;
  const rng = createRng(seed), id = (i, j) => j * C + i, pick = (list) => list[Math.floor(rng() * list.length)];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const gate = (i, j) => GATES.some(([a, b]) => i === MI + a && j === MJ + b);
  const ours = (i, j) => i >= 0 && j >= 0 && (quarter ? i <= MI && j <= MJ : j < R && (i < MI || (i === MI && j < MJ))) && ((i - MI) ** 2 + (j - MJ) ** 2 >= 16 || gate(i, j));

  const away = (i, j) => (quarter ? plan.every(({ court: [a, b, c, d] }) => i < a - 3 || i > c + 3 || j < b - 3 || j > d + 3) && i < MI && j < MJ : i > 4 || Math.abs(j - MJ) > 3.4); // nobody camps behind the courtyard wall
  const byHall = (i, j) => plan.some(({ hall: [a, b, c, d] }) => Math.abs(i - (a + c) / 2) + Math.abs(j - (quarter ? (b + d) / 2 : 12)) < 4);

  /* ---------- rooms ---------- */
  const rooms = plan.flatMap((p) => [p.court, p.hall]), fixed = rooms.length, apart = ([a, b, c, d]) => rooms.every(([e, f, g, h]) => a > g + 1 || c < e - 1 || b > h + 1 || d < f - 1);
  for (let n = 0; n < 600 && rooms.length < fixed + chambersWanted; n++) {
    const [w, h] = pick([[2, 2], [3, 2], [2, 3]]), a = Math.floor(rng() * (MI + 1 - w)), b = Math.floor(rng() * ((quarter ? MJ : R) + 1 - h)), r = [a, b, a + w - 1, b + h - 1];
    let ok = apart(r) && away((a + r[2]) / 2, (b + r[3]) / 2); for (let i = a; i <= r[2]; i++) for (let j = b; j <= r[3]; j++) ok &&= ours(i, j) && !gate(i, j);
    if (ok) rooms.push(r);
  }
  const roomAt = (i, j) => rooms.findIndex(([a, b, c, d]) => i >= a && i <= c && j >= b && j <= d);

  /* ---------- one tree, then loops ---------- */
  const cells = []; for (let i = 0; i <= MI; i++) for (let j = 0; j < R; j++) if (ours(i, j)) cells.push([i, j]);
  const up = new Map(cells.map(([i, j]) => [id(i, j), id(i, j)])), root = (n) => { while (up.get(n) !== n) n = up.get(n); return n; };
  const node = (i, j) => { const r = roomAt(i, j); return r < 0 ? id(i, j) : id(rooms[r][0], rooms[r][1]); }; // a room is one place
  const edges = shuffle(cells.flatMap(([i, j]) => [[i + 1, j], [i, j + 1]].filter(([a, b]) => ours(a, b) && node(a, b) !== node(i, j)).map((q) => [[i, j], q])));
  const links = new Map(), passages = [], shut = [];
  const join = (e) => { passages.push(e); const [a, b] = e.map((c) => node(...c)); for (const [x, y] of [[a, b], [b, a]]) (links.get(x) ?? links.set(x, new Set()).get(x)).add(y); };
  for (const { way = [] } of plan) for (let k = 1; k < way.length; k++) { up.set(root(node(...way[k - 1])), root(node(...way[k]))); join([way[k - 1], way[k]]); }
  for (const e of edges) { const [a, b] = e.map((c) => root(node(...c))); if (a === b) shut.push(e); else up.set(a, b), join(e); }
  const courts = plan.map(({ court: [a, b] }) => node(a, b)), few = (n) => links.get(n).size;
  for (const e of shut) { const [a, b] = e.map((c) => node(...c)); if (links.get(a).has(b)) continue; if (((few(a) < 2 || few(b) < 2) && rng() < 0.75) || courts.some((c) => (a === c || b === c) && few(c) < 4) || rng() < 0.05) join(e); }
  // the ways round to the other side, over the top; their twins run under the bottom
  if (!quarter) for (const j of shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 2)) passages.push([[MI, j], [MI + 1, j]]);

  /* ---------- who lives where ---------- */
  const steps = new Map(courts.map((c) => [c, 0])), queue = [...courts]; for (const n of queue) for (const m of links.get(n)) if (!steps.has(m)) steps.set(m, steps.get(n) + 1), queue.push(m);
  const far = Math.max(...steps.values()), tier = (n) => (steps.get(n) < far * 0.34 ? 1 : steps.get(n) < far * 0.62 ? 2 : 3);
  const camps = [], stands = [], chambers = rooms.slice(fixed).sort((p, q) => steps.get(node(p[0], p[1])) - steps.get(node(q[0], q[1])));
  chambers.forEach(([a, b, c, d], n) => {
    const at = [(a + c) / 2, (b + d) / 2], t = tier(node(a, b)), crew = ["raider", "raider", "raider", "thrower"]; if (t > 1) crew.push("raider"); if (n > 1 && n % 2 === 0) crew.unshift("captain"); if (t > 2) crew.push("thrower");
    stands.push([GEAR[n], ...at]); camps.push({ at, tier: t, crew, room: true });
  });
  for (const [i, j] of shuffle(cells.slice())) {
    if (camps.length >= chambers.length + campsWanted) break; const n = node(i, j);
    if (roomAt(i, j) >= 0 || steps.get(n) < 4 || !away(i, j) || camps.some((c) => Math.abs(c.at[0] - i) + Math.abs(c.at[1] - j) < 3.5) || byHall(i, j)) continue;
    const t = tier(n), crew = ["raider", "raider"]; if (t > 1 && rng() < 0.6) crew.push("thrower"); if (t > 2) crew.push("raider"); camps.push({ at: [i, j], tier: t, crew, room: false });
  }

  if (quarter) return mirrored({ seed, teams, plan, rooms, passages, camps, stands, turnBy: Math.floor(rng() * 24) });
  const both = (list, f) => [...list, ...list.map(f)], box = ([a, b, c, d]) => [...turn([c, d]), ...turn([a, b])];
  return {
    version: 2, name: "The Sunken Mint", seed, cells: [C, R], rooms: both(rooms, box), passages: both(passages, (p) => p.map(turn)),
    arena: { r: 14, th: 1.2, gates: GATES.map(([i, j, half]) => [MI + i, MJ + j, half]) },
    spawns: [spots(COURT), spots(COURT).map(turn)], halls: [spots(HALL), spots(HALL).map(turn)],
    cover: both(COVER, ([a, b, c, d, r]) => [-a, -b, -c, -d, r]), stands: both(stands, ([k, ...at]) => [k, ...turn(at)]),
    camps: [...camps.map((c) => ({ ...c, side: 0 })), ...camps.map((c) => ({ ...c, at: turn(c.at), side: 1 }))],
  };
}

const spots = ([a, b, c, d]) => { const s = []; for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) s.push([i, j]); return s; };
/** a quarter laid out four times over. What lies on an axis is its own mirror image, and is there once */
function mirrored({ seed, teams, plan, rooms, passages, camps, stands, turnBy }) {
  const over = (i) => C - 1 - i, under = (j) => R - 1 - j, WAYS = [[0, 0], [1, 0], [1, 1], [0, 1]]; // which of x and z is turned over
  const point = ([i, j], [x, y]) => [x ? over(i) : i, y ? under(j) : j], box = ([a, b, c, d], w) => { const [p, q] = [point([a, b], w), point([c, d], w)]; return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])]; };
  const four = (list, f) => WAYS.flatMap((w) => list.map((v) => f(v, w)));
  // a room that lies against the middle row is one room with its own image
  const whole = (r) => [r[0], r[1], r[2], r[3] === MJ ? under(r[1]) : r[3]], places = [], seen = new Set();
  for (const p of plan) for (const w of WAYS) { const court = box(whole(p.court), w), hall = box(whole(p.hall), w); if (!seen.has(String(court))) seen.add(String(court)), places.push({ court, hall }); }
  const angle = ({ court: [a, b, c, d] }) => { const x = (a + c) / 2 - MI, y = (b + d) / 2 - MJ; return y < 0 ? x / (Math.abs(x) - y) : 2 - x / (Math.abs(x) + y); }; // grows clockwise, and needs no trigonometry
  places.sort((p, q) => angle(p) - angle(q)); const step = places.length / teams, own = [], spare = [];
  places.forEach((p, i) => ((i + turnBy) % step === 0 ? own : spare).push(p)); const mine = own.map((_, i) => own[(i + turnBy) % own.length]);
  // a courtyard nobody starts in has been taken over
  const guests = spare.map(({ court: [a, b, c, d] }) => ({ at: [(a + c) / 2, (b + d) / 2], tier: 3, crew: ["captain", "raider", "raider", "raider", "thrower"], room: true }));
  return {
    version: 3, name: "The Sunken Mint", seed, cells: [C, R], rooms: [...four(rooms, box), ...places.flatMap((p) => [p.court, p.hall])], passages: four(passages, (p, w) => p.map((c) => point(c, w))),
    arena: { r: 14, th: 1.2, gates: GATES.map(([i, j, half]) => [MI + i, MJ + j, half]) },
    spawns: mine.map((p) => spots(p.court)), halls: mine.map((p) => spots(p.hall)),
    cover: [COVER[0], COVER[1], [-3.7, 1.9, -1.75, 3.7, 0.5]].flatMap(([a, b, c, d, r], n) => (n ? WAYS : [[0, 0], [1, 0]]).map(([x, y]) => [x ? -a : a, y ? -b : b, x ? -c : c, y ? -d : d, r])),
    stands: four(stands, ([k, ...at], w) => [k, ...point(at, w)]), camps: [...four(camps, (c, w) => ({ ...c, at: point(c.at, w) })), ...guests],
  };
}
