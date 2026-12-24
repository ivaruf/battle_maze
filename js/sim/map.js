/*
 * map.js — what a map is, the authored one, and what every map must pass before anyone plays it.
 *
 * A MAP IS CELLS CARVED OUT OF STONE. A cell is two tiles of floor with one tile of wall around it, so a map of C x R
 * cells is 3C+1 by 3R+1 tiles. A map is written as the passages cut between cells: { version, name, seed, cells, passages, rooms, arena, spawns, stands } is the whole
 * format (and the camps and halls), and build() turns it into tiles.
 *
 * THE ARENA is a true circle, not tiles: a ring wall with gates, tested in polar coordinates (hit(), blocked()).
 *
 * COVER is what stands on the arena's floor: a line between two points (or one point: a pillar) with a thickness, round
 * at the ends. It stops a knight, a bolt and a look alike, and like the ring it is exact, not tiles.
 *
 * Which cells are open is decided in maze.js. While map.shut is true the gates are barred: stone to feet, bolts and eyes.
 */
import { sin, cos, atan2, asin, hypot } from "./trig.js";
import { TILE, KNIGHT } from "../config.js";

const TAU = Math.PI * 2;
const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };

export function build(spec) {
  const [cw, ch] = spec.cells, w = cw * 3 + 1, h = ch * 3 + 1;
  const solid = new Uint8Array(w * h).fill(1), X = (tx) => (tx - w / 2) * TILE, Z = (ty) => (h / 2 - ty) * TILE;
  const cell = ([i, j]) => ({ x: X(3 * i + 2), z: Z(3 * j + 2) });
  const clear = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x > 0 && y > 0 && x < w - 1 && y < h - 1) solid[y * w + x] = 0; };
  for (const [a, b, c, d] of spec.rooms) clear(3 * a + 1, 3 * b + 1, 3 * c + 2, 3 * d + 2);
  for (const p of spec.passages) for (let k = 1; k < p.length; k++) {
    const [a, b] = p[k - 1], [c, d] = p[k];
    if (a !== c && b !== d) throw Error(`${spec.name}: a passage runs diagonally at ${p[k]}`);
    clear(3 * Math.min(a, c) + 1, 3 * Math.min(b, d) + 1, 3 * Math.max(a, c) + 2, 3 * Math.max(b, d) + 2);
  }
  const { r, th } = spec.arena;
  const gates = spec.arena.gates.map(([i, j, half]) => { const p = cell([i, j]); return { a: atan2(p.x, p.z), half: asin(half / r), width: half }; });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = X(x + 0.5), pz = Z(y + 0.5), d = hypot(px, pz);
    if (d < r + th * 0.5) solid[y * w + x] = 0;
    // a gate opens onto whatever lies outside it: a straight lane, as wide as the gate
    for (const g of gates) { const f = px * sin(g.a) + pz * cos(g.a), s = Math.abs(px * cos(g.a) - pz * sin(g.a)); if (f > 0 && d < r + th + 2.4 && s < g.width - 0.2) solid[y * w + x] = 0; }
  }
  const map = {
    spec, name: spec.name, w, h, solid, cell, gates, r, th, X, Z,
    halfW: (w * TILE) / 2, halfH: (h * TILE) / 2,
    spawns: spec.spawns.map((list) => list.map((c) => { const p = cell(c); return { ...p, yaw: atan2(-p.x, -p.z) }; })),
    halls: spec.halls.map((list) => list.map((c) => { const p = cell(c); return { ...p, yaw: atan2(-p.x, -p.z) }; })), shut: false,
    camps: spec.camps.map(({ at, ...c }, id) => ({ ...c, id, ...cell(at) })),
    stands: spec.stands.map(([kind, i, j], id) => ({ id, kind, ...cell([i, j]) })),
    // u: along it, long: half its length, x z: its middle
    cover: spec.cover.map(([a, b, c, d, rad]) => { const l = hypot(c - a, d - b); return { x: (a + c) / 2, z: (b + d) / 2, long: l / 2, ux: l ? (c - a) / l : 1, uz: l ? (d - b) / l : 0, r: rad }; }),
  };
  map.tx = (x) => Math.floor(x / TILE + w / 2);
  map.ty = (z) => Math.floor(h / 2 - z / TILE);
  map.at = (tx, ty) => tx < 0 || ty < 0 || tx >= w || ty >= h || solid[ty * w + tx] === 1;
  const inGate = (a) => !map.shut && gates.some((g) => Math.abs(wrap(a - g.a)) < g.half);
  map.inGate = inGate;
  /** from the nearest point of a cover's spine to (x, z) */
  const off = (c, x, z) => { const dx = x - c.x, dz = z - c.z, s = Math.max(-c.long, Math.min(c.long, dx * c.ux + dz * c.uz)); return [dx - c.ux * s, dz - c.uz * s]; };
  /** how far along a ray one piece of cover is met: either long side, or the round of either end */
  function meets(c, x, z, dx, dz, far) {
    const px = x - c.x, pz = z - c.z, v = pz * c.ux - px * c.uz, dv = dz * c.ux - dx * c.uz, u = px * c.ux + pz * c.uz, du = dx * c.ux + dz * c.uz;
    if (c.long && Math.abs(v) >= c.r && v * dv < 0) { const t = (Math.abs(v) - c.r) / Math.abs(dv); if (t < far && Math.abs(u + du * t) <= c.long) far = t; }
    for (const s of c.long ? [-c.long, c.long] : [0]) { const b = (u - s) * du + v * dv, o = b * b - (u - s) * (u - s) - v * v + c.r * c.r; if (o > 0 && b < 0) { const t = -b - Math.sqrt(o); if (t >= 0 && t < far) far = t; } }
    return far;
  }
  map.blocked = (x, z) => { if (map.at(map.tx(x), map.ty(z)) || map.cover.some((c) => hypot(...off(c, x, z)) < c.r)) return true; const d = hypot(x, z); return d > r && d < r + th && !inGate(atan2(x, z)); };
  /** how far a ray gets before stone, `far` at most: from tile edge to tile edge, then the two stretches inside the ring wall, felt along for a gate */
  map.ray = (x, z, dx, dz, far) => {
    for (const c of map.cover) far = meets(c, x, z, dx, dz, far);
    let tx = map.tx(x), ty = map.ty(z), t = 0; const sx = dx > 0 ? 1 : -1, sy = dz > 0 ? -1 : 1, ix = dx ? Math.abs(TILE / dx) : 1e9, iy = dz ? Math.abs(TILE / dz) : 1e9;
    let nx = dx ? (X(tx + (dx > 0 ? 1 : 0)) - x) / dx : 1e9, ny = dz ? (Z(ty + (dz > 0 ? 0 : 1)) - z) / dz : 1e9;
    while (t < far) { if (nx < ny) (t = nx), (nx += ix), (tx += sx); else (t = ny), (ny += iy), (ty += sy); if (t < far && map.at(tx, ty)) { far = t; break; } }
    const b = x * dx + z * dz, c = x * x + z * z, o = b * b - c + (r + th) * (r + th); if (o <= 0) return far;
    const q = Math.sqrt(o), n = b * b - c + r * r, p = n > 0 ? Math.sqrt(n) : 0;
    for (let s = 0; s < 2; s++) { const from = s ? p - b : -b - q, to = Math.min(far, s ? q - b : -b - p); for (let k = Math.max(0, from) + 0.01; k < to; k += 0.12) if (!inGate(atan2(x + dx * k, z + dz * k))) return k; }
    return far;
  };
  /** can a point at a see a point at b? */
  map.clear = (ax, az, bx, bz) => { const d = hypot(bx - ax, bz - az); return d < 1e-6 || map.ray(ax, az, (bx - ax) / d, (bz - az) / d, d) >= d; };
  /** can a knight walk it in a straight line? */
  map.walk = (ax, az, bx, bz) => { const d = hypot(bx - ax, bz - az) || 1, sx = ((bz - az) / d) * 0.48, sz = (-(bx - ax) / d) * 0.48; return map.clear(ax + sx, az + sz, bx + sx, bz + sz) && map.clear(ax - sx, az - sz, bx - sx, bz - sz); };
  /** push a circle out of the stone, in place */
  map.hit = (p, rad) => {
    for (const c of map.cover) { const [dx, dz] = off(c, p.x, p.z), d = hypot(dx, dz), o = c.r + rad - d; if (o > 0 && d > 1e-6) (p.x += (dx / d) * o), (p.z += (dz / d) * o); }
    const x0 = map.tx(p.x - rad), x1 = map.tx(p.x + rad), y0 = map.ty(p.z + rad), y1 = map.ty(p.z - rad);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!map.at(tx, ty)) continue;
      const lx = X(tx), hx = lx + TILE, hz = Z(ty), lz = hz - TILE;
      const nx = Math.max(lx, Math.min(hx, p.x)), nz = Math.max(lz, Math.min(hz, p.z)), dx = p.x - nx, dz = p.z - nz, d = hypot(dx, dz);
      if (d >= rad) continue;
      if (d > 1e-6) (p.x += (dx / d) * (rad - d)), (p.z += (dz / d) * (rad - d));
      else { const e = [p.x - lx, hx - p.x, p.z - lz, hz - p.z], m = Math.min(...e), k = e.indexOf(m); if (k < 2) p.x += (k ? 1 : -1) * (m + rad); else p.z += (k > 2 ? 1 : -1) * (m + rad); }
    }
    const d = hypot(p.x, p.z);
    if (d < r - rad || d > r + th + rad) return;
    const a = atan2(p.x, p.z);
    if (!inGate(a)) { const to = d < r + th / 2 ? r - rad : r + th + rad; (p.x *= to / d), (p.z *= to / d); return; }
    for (const g of gates) for (const s of [-1, 1]) { // the two posts of a gate
      const e = g.a + s * g.half, along = Math.max(r, Math.min(r + th, p.x * sin(e) + p.z * cos(e))), dx = p.x - sin(e) * along, dz = p.z - cos(e) * along, q = hypot(dx, dz);
      if (q < rad && q > 1e-6) (p.x += (dx / q) * (rad - q)), (p.z += (dz / q) * (rad - q));
    }
  };
  nav(map);
  // whose camp is it? With two sides the maze says; with more it is the nearest courtyard's, but nobody gets more than their share
  if (map.camps.some((c) => c.side === undefined)) {
    const most = Math.ceil(map.camps.length / map.spawns.length), has = map.spawns.map(() => 0), roads = map.spawns.map((list) => map.field(map.near(list[2].x, list[2].z)));
    const pairs = map.camps.flatMap((c) => roads.map((f, side) => ({ c, side, d: f[map.near(c.x, c.z)] }))).sort((p, q) => p.d - q.d || p.c.id - q.c.id || p.side - q.side);
    for (const { c, side } of pairs) if (c.side === undefined && has[side] < most) (c.side = side), has[side]++;
  }
  return map;
}

/* ---------- finding the way ---------- */

export const FAR = 65535; // no way there
const STEPS = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
function nav(map) {
  const { w, h } = map, open = new Uint8Array(w * h), cache = new Map();
  const free = (x, z) => { const p = { x, z }; map.hit(p, KNIGHT.r); return hypot(p.x - x, p.z - z) < 0.12; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) open[y * w + x] = !map.at(x, y) && free(map.X(x + 0.5), map.Z(y + 0.5)) ? 1 : 0;
  map.open = open;
  map.near = (x, z) => { // the open tile nearest a point
    const tx = map.tx(x), ty = map.ty(z); let best = -1, bd = 1e9;
    for (let y = ty - 2; y <= ty + 2; y++) for (let k = tx - 2; k <= tx + 2; k++) if (k >= 0 && y >= 0 && k < w && y < h && open[y * w + k]) { const d = hypot(map.X(k + 0.5) - x, map.Z(y + 0.5) - z); if (d < bd) (bd = d), (best = y * w + k); }
    return best;
  };
  /** walking distance (tenths of a tile) from every tile to one goal tile; kept, because goals repeat */
  map.field = (goal) => {
    let f = cache.get(goal); if (f) return f;
    f = new Uint16Array(w * h).fill(FAR); f[goal] = 0;
    const buckets = [[goal]];
    for (let d = 0; d < buckets.length; d++) for (const i of buckets[d] ?? []) {
      if (f[i] !== d) continue;
      const x = i % w, y = (i / w) | 0;
      for (const [sx, sy, c] of STEPS) { const n = i + sx + sy * w; if (!open[n] || (sx && sy && (!open[i + sx] || !open[i + sy * w]))) continue; if (d + c < f[n]) (f[n] = d + c), (buckets[d + c] ??= []).push(n); }
    }
    if (cache.size > 400) cache.clear();
    cache.set(goal, f);
    return f;
  };
  map.steps = STEPS;
  /** a direction along the shortest road to a point, cutting corners where a knight fits */
  map.road = (x, z, gx, gz) => {
    if (map.walk(x, z, gx, gz)) return [gx - x, gz - z];
    const goal = map.near(gx, gz); let i = map.near(x, z); if (goal < 0 || i < 0) return [gx - x, gz - z];
    const f = map.field(goal); let tx = map.X((i % w) + 0.5), tz = map.Z(((i / w) | 0) + 0.5);
    for (let n = 0; n < 9; n++) {
      let b = i; for (const [sx, sy] of STEPS) { const j = i + sx + sy * w; if (open[j] && f[j] < f[b] && (!(sx && sy) || (open[i + sx] && open[i + sy * w]))) b = j; }
      if (b === i) break; i = b;
      const nx = map.X((i % w) + 0.5), nz = map.Z(((i / w) | 0) + 0.5); if (n > 0 && !map.walk(x, z, nx, nz)) break; tx = nx; tz = nz;
    }
    return [tx - x, tz - z];
  };
}

/** What a map must pass. Returns the reasons it fails, and the numbers worth looking at. */
export function validate(map) {
  const bad = [], centre = map.near(0, 0), f = map.field(centre), m = (v) => +((v / 10) * TILE).toFixed(1);
  const from = (p, field = f) => field[map.near(p.x, p.z)], stats = { toCentre: [], toGear: [], gates: map.gates.length };
  for (const [t, list] of map.spawns.entries()) {
    const d = list.map((s) => from(s)); if (d.some((v) => v >= FAR)) bad.push(`team ${t}: a spawn cannot reach the centre`);
    stats.toCentre.push([m(Math.min(...d)), m(Math.max(...d))]);
    stats.toGear.push(Object.fromEntries(["shield", "axe", "mace", "ember", "ice"].map((k) => [k, m(Math.min(...map.stands.filter((s) => s.kind === k).map((s) => from(list[2], map.field(map.near(s.x, s.z))))))])));
  }
  for (const s of map.stands) if (from(s) >= FAR) bad.push(`stand ${s.kind} ${s.id} cannot be reached`);
  for (const c of map.camps) if (from(c) >= FAR) bad.push(`camp ${c.id} cannot be reached`);
  for (const s of map.halls.flat()) if (from(s) >= FAR) bad.push("a hall cannot reach the centre");
  // a cell's middle is the corner of four tiles, so a road measured in tiles may differ by one at either end
  const best = stats.toCentre.map((d) => d[0]); if (best.length === 2 && Math.max(...best) - Math.min(...best) > 3.1) bad.push(`unfair roads: ${best}`);
  // with more sides it is the road from the hall that is walked over and over
  stats.hall = map.halls.map((l) => m(Math.min(...l.map((s) => from(s))))); if (Math.max(...stats.hall) - Math.min(...stats.hall) > 22) bad.push(`unfair halls: ${stats.hall}`);
  // bottlenecks: with any one gate shut, every spawn must still get in
  for (const g of map.gates) {
    const seen = new Uint8Array(map.w * map.h), q = [centre]; seen[centre] = 1;
    while (q.length) { const i = q.pop(); for (const [sx, sy] of map.steps.slice(0, 4)) { const n = i + sx + sy * map.w; if (seen[n] || !map.open[n]) continue; const x = map.X((n % map.w) + 0.5), z = map.Z(((n / map.w) | 0) + 0.5), d = hypot(x, z); if (d > map.r - 1 && d < map.r + map.th + 1 && Math.abs(wrap(atan2(x, z) - g.a)) < g.half * 1.3) continue; (seen[n] = 1), q.push(n); } }
    if (map.spawns.flat().some((s) => !seen[map.near(s.x, s.z)])) bad.push("one gate is the only way in");
  }
  // two ways out of each courtyard: shut the tiles round any one door and the centre is still reachable is implied by
  // the gate test only for gates, so count the courtyard's doors directly
  let floor = 0; for (const o of map.open) floor += o; stats.floor = floor; stats.mobs = map.camps.reduce((n, c) => n + c.crew.length, 0); stats.camps = map.camps.length;
  return { bad, stats };
}
