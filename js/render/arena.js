/*
 * arena.js — the Sunken Mint as a place: stone, glaze, brass, greenery, banners, sea. Built once from a map's tiles, so
 * any generated maze gets the same treatment. Stone and trimmings are cut in squares of CHUNK metres, so what is out of
 * the picture is not drawn and a larger maze costs memory, not frames; the
 * sun's shadows on the floor are painted once into a small picture.
 */
import { Geo, Crowd, C } from "./kit.js";
import { SUN } from "./paint.js";
import { createSight } from "./sight.js";
import { TILE as T, WALL_H as H, TEAMS, MOBS } from "../config.js";
import { createRng } from "../sim/rng.js";
import { SHAPES } from "../icons.js";

const FLOWERS = [[0.5, 0.2, 0.26], [0.72, 0.56, 0.26], [0.4, 0.32, 0.5], [0.62, 0.38, 0.22], [0.8, 0.76, 0.66], [0.42, 0.13, 0.13]]; // dried, as on an old plate
const CHUNK = 28, CAP = 0.26, OUT = 0.07, TAU = Math.PI * 2;

export function createArena(scene, paint, map) {
  const old = new Set([...scene.meshes, ...scene.textures]), chunks = new Map(), rng = createRng(77), { w, h } = map; let stone, trim;
  /** what is built from here on belongs to the square round this point */
  const site = (x, z) => { const k = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`; if (!chunks.has(k)) chunks.set(k, { stone: new Geo(), trim: new Geo() }); ({ stone, trim } = chunks.get(k)); };
  const near = (x, z) => Math.hypot(x, z) < map.r + map.th - 0.15; // tiles swallowed by the ring

  /* ---------- the walls ---------- */
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    if (!map.at(tx, ty)) continue;
    const x0 = map.X(tx), z1 = map.Z(ty), x1 = x0 + T, z0 = z1 - T, cx = x0 + T / 2, cz = z1 - T / 2, mid = [cx, H / 2, cz];
    if (near(cx, cz)) continue; site(cx, cz);
    const E = { n: !map.at(tx, ty - 1), s: !map.at(tx, ty + 1), w: !map.at(tx - 1, ty), e: !map.at(tx + 1, ty) }, edge = tx === 0 || ty === 0 || tx === w - 1 || ty === h - 1;
    if (tx === 0) E.w = true; if (tx === w - 1) E.e = true; if (ty === 0) E.n = true; if (ty === h - 1) E.s = true;
    const y0 = edge ? -3 : 0, y1 = H - CAP, side = (a, b, u0, u1) => stone.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], mid, { c: C.stone, kind: 1, uv2: [[u0, y0], [u1, y0], [u1, y1], [u0, y1]] });
    if (E.s) side([x0, z0], [x1, z0], x0, x1); if (E.n) side([x0, z1], [x1, z1], x0, x1); if (E.w) side([x0, z0], [x0, z1], z0, z1); if (E.e) side([x1, z0], [x1, z1], z0, z1);
    // the cap: overhanging, with a cut edge that catches the sun
    const a = x0 - (E.w ? OUT : 0), b = x1 + (E.e ? OUT : 0), c = z0 - (E.s ? OUT : 0), d = z1 + (E.n ? OUT : 0), k = 0.1, ia = a + (E.w ? k : 0), ib = b - (E.e ? k : 0), ic = c + (E.s ? k : 0), id = d - (E.n ? k : 0), yk = H - k;
    const flat = (P) => P.map((p) => [p[0], p[2]]), top = [[ia, H, ic], [ib, H, ic], [ib, H, id], [ia, H, id]]; const bed = !E.n && !E.s && !E.w && !E.e && [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([i, j]) => map.at(tx + i, ty + j)); // stone too thick for one cap holds a garden
    if (bed) { stone.face(top, mid, { c: [0.15, 0.19, 0.1], kind: 3, uv2: flat(top) }); for (let i = 0; i < 2; i++) bush(trim, cx + (rng() - 0.5) * T, H - 0.1, cz + (rng() - 0.5) * T, rng, 1.5); continue; }
    stone.face(top, mid, { c: C.cap, kind: 2, uv2: flat(top) });
    const lip = (p, q, r, s) => { const P = [p, q, r, s]; stone.face([[p[0], y1, p[2]], [q[0], y1, q[2]], q, p], mid, { c: C.capEdge }); stone.face(P, mid, { c: C.capLip }); };
    if (E.s) lip([a, yk, c], [b, yk, c], [ib, H, ic], [ia, H, ic]); if (E.n) lip([a, yk, d], [b, yk, d], [ib, H, id], [ia, H, id]);
    if (E.w) lip([a, yk, c], [a, yk, d], [ia, H, id], [ia, H, ic]); if (E.e) lip([b, yk, c], [b, yk, d], [ib, H, id], [ib, H, ic]);
    // brass on every corner that stands free
    for (const [zs, xs] of [["n", "w"], ["n", "e"], ["s", "w"], ["s", "e"]]) if (E[zs] && E[xs]) { const px = xs === "w" ? a : b, pz = zs === "s" ? c : d, sx = xs === "w" ? 1 : -1, sz = zs === "s" ? 1 : -1; if (Math.hypot(px, pz) < map.r + map.th + 0.5) continue; trim.box(px + sx * 0.17, H - 0.1, pz + sz * 0.17, 0.44, 0.3, 0.44, { c: C.brass, metal: 0.75, cut: 0.07 }); trim.box(px + sx * 0.12, H - 0.62, pz + sz * 0.12, 0.3, 0.66, 0.3, { c: C.brass, metal: 0.7, top: 1, bottom: 0.7 }); }
    if (E.s && !edge && !E.w && !E.e && rng() < 0.3) meander(trim, cx, 1.02, z0 - 0.02, 0);
    if (E.s && rng() < 0.2) ivy(trim, cx + (rng() - 0.5), z0 - 0.06, rng, 0.8 + rng() * 0.8);
    if (rng() < (edge ? 0.2 : 0.035)) bush(trim, cx + (rng() - 0.5) * 0.6, H, cz + (rng() - 0.5) * 0.6, rng);
  }
  function meander(g, x, y, z, yaw) { // the labyrinth key, in brass, on the face of a wall
    const s = 0.115, P = [[-3, -3, 7, 1], [3, -3, 1, 7], [-3, 3, 7, 1], [-3, -1, 1, 5], [-3, -1, 5, 1], [1, -1, 1, 3], [-1, 1, 3, 1]];
    g.placed(x, y, z, yaw, () => { for (const [a, b, ww, hh] of P) g.box((a + (ww - 1) / 2) * s, (b + (hh - 1) / 2) * s, 0, ww * s, hh * s, 0.06, { c: C.brass, metal: 0.65 }); });
  }
  function leaf(g, x, y, z, s, r) { const a = r() * TAU, q = 0.5 + r() * 0.7, c = [0.17 + r() * 0.17, 0.25 + r() * 0.15, 0.12], u = Math.cos(a) * s, v = Math.sin(a) * s; g.face([[x - u, y - v * 0.6, z], [x + v * q * 0.5, y - s * 0.5, z - s * 0.5], [x + u, y + v * 0.6, z - s * 0.2], [x - v * q * 0.5, y + s * 0.5, z - s * 0.1]], [x, y - 0.1, z + 1], { c }); }
  function ivy(g, x, z, r, len) { const f = r() < 0.6 ? FLOWERS[Math.floor(r() * 6)] : null; for (let i = 0; i < 16; i++) { const t = i / 16, px = x + (r() - 0.5) * 0.7 * (1 - t * 0.6), py = H + 0.05 - t * len; leaf(g, px, py, z - 0.05 - r() * 0.05, 0.13 + r() * 0.06, r); if (f && i % 3 === 1) flower(g, px, py, z - 0.17, 0.085, f, true); } }
  function flower(g, x, y, z, s, c, hangs) { const P = (k, n, o) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, u = Math.sin(a) * s * k, v = Math.cos(a) * s * k; return hangs ? [x + u, y + v, z - o] : [x + u, y + o, z + v]; }), back = hangs ? [x, y, z + 1] : [x, y - 1, z]; g.face(P(1, 5, 0), back, { c }); g.face(P(0.4, 4, 0.02), back, { c: c[1] > 0.7 && c[2] < 0.3 ? [0.75, 0.3, 0.08] : [0.7, 0.55, 0.25] }); }
  function bush(g, x, y, z, r, k = 1) { const f = r() < 0.75 ? FLOWERS[Math.floor(r() * 6)] : null; for (let i = 0; i < 12 * k * k * k; i++) { const a = r() * TAU, d = r() * 0.42 * k, c = [0.16 + r() * 0.16, 0.23 + r() * 0.14, 0.11], s = 0.13 + r() * 0.09, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, py = y + 0.1 + r() * 0.25; g.face([[px - s, py, pz - s * 0.4], [px, py + s * 0.5, pz - s], [px + s, py + s * 0.3, pz + s * 0.2], [px, py + s * 0.8, pz + s]], [px, py - 1, pz], { c }); if (f && i % 2) flower(g, px + s * 0.4, py + s * 0.9, pz - s * 0.2, 0.09 + r() * 0.05, f); } }

  /* ---------- the ring ---------- */
  const { r, th } = map, posts = [];
  for (const [i, g] of map.gates.entries()) {
    const sorted = [...map.gates].sort((a, b) => ((a.a + TAU) % TAU) - ((b.a + TAU) % TAU)), k = sorted.indexOf(g), n = sorted[(k + 1) % sorted.length];
    const from = g.a + g.half; let to = n.a - n.half; while (to < from) to += TAU; const N = Math.ceil((to - from) / 0.075);
    const P = (a, d, y) => [Math.sin(a) * d, y, Math.cos(a) * d];
    for (let j = 0; j < N; j++) {
      const a = from + ((to - from) * j) / N, b = from + ((to - from) * (j + 1)) / N, m = P((a + b) / 2, r + th / 2, H / 2), _ = site(m[0], m[2]), ri = r - OUT, ro = r + th + OUT, y1 = H - CAP, q = 0.1;
      for (const d of [r, r + th]) stone.face([P(a, d, 0), P(b, d, 0), P(b, d, y1), P(a, d, y1)], m, { c: C.stone, kind: 1, uv2: [[a * d, 0], [b * d, 0], [b * d, y1], [a * d, y1]] });
      stone.face([P(a, ri + q, H + 0.05), P(b, ri + q, H + 0.05), P(b, ro - q, H + 0.05), P(a, ro - q, H + 0.05)], m, { c: C.cap, kind: 2, uv2: [[a * r, 0.05], [b * r, 0.05], [b * r, th], [a * r, th]] });
      for (const [d, e] of [[ri, ri + q], [ro, ro - q]]) { stone.face([P(a, d, y1), P(b, d, y1), P(b, d, H - q), P(a, d, H - q)], m, { c: C.capEdge }); stone.face([P(a, d, H - q), P(b, d, H - q), P(b, e, H + 0.05), P(a, e, H + 0.05)], m, { c: C.capLip }); }
    }
    for (let j = 1; j < 3; j++) { const a = from + ((to - from) * j) / 3, x = Math.sin(a) * (r - 0.03), z = Math.cos(a) * (r - 0.03); site(x, z); if (z > 0) meander(trim, x, 1.02, z, a); }
    for (const a of [from, to]) { // a brass-bound pillar on each side of every gate
      const x = Math.sin(a) * (r + th / 2), z = Math.cos(a) * (r + th / 2); site(x, z);
      stone.placed(x, 0, z, a, () => stone.box(0, H / 2, 0, 0.7, H, th + 0.24, { c: C.stoneDark, kind: 1 })); trim.placed(x, 0, z, a, () => { trim.box(0, H + 0.05, 0, 0.98, 0.42, th + 0.52, { c: C.brass, metal: 0.75, cut: 0.12 }); trim.box(0, 0.16, 0, 0.86, 0.32, th + 0.4, { c: C.brassDark, metal: 0.6, cut: 0.08 }); });
      posts.push([x, z, a]);
    }
  }

  /* ---------- what is left of the inner rings: cut stone under the same cap, round at the ends, coming down ---------- */
  for (const c of map.cover) {
    site(c.x, c.z); const N = 7, out = (rad) => { const P = []; for (const s of [1, -1]) for (let i = 0; i <= N; i++) { const a = (i / N - 0.5) * Math.PI, u = s * (c.long + Math.cos(a) * rad), v = s * Math.sin(a) * rad; P.push([c.x + c.ux * u - c.uz * v, c.z + c.uz * u + c.ux * v]); } return P; };
    const at = (P, y) => P.map(([x, z]) => [x, y, z]), wall = out(c.r), lipO = out(c.r + OUT), lipI = out(c.r + OUT - 0.1), mid = [c.x, H / 2, c.z], y1 = H - CAP; let run = 0;
    wall.forEach((p, i) => { const j = (i + 1) % wall.length, q = wall[j], l = Math.hypot(q[0] - p[0], q[1] - p[1]), f = (P, o) => stone.face(P, mid, o);
      const A = lipO[i], B = lipO[j], a = lipI[i], b = lipI[j];
      f([[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], { c: C.stone, kind: 1, uv2: [[run, 0], [run + l, 0], [run + l, y1], [run, y1]] }); run += l;
      f([[A[0], y1, A[1]], [B[0], y1, B[1]], [B[0], H - 0.1, B[1]], [A[0], H - 0.1, A[1]]], { c: C.capEdge }); f([[A[0], H - 0.1, A[1]], [B[0], H - 0.1, B[1]], [b[0], H, b[1]], [a[0], H, a[1]]], { c: C.capLip }); });
    stone.face(at(lipI, H), mid, { c: C.cap, kind: 2, uv2: lipI });
    const yaw = Math.atan2(c.ux, c.uz), end = (s, d) => [c.x + c.ux * s * d, c.z + c.uz * s * d]; // a brass band near each end, a key on the faces, and what has fallen off lying about
    for (const s of [1, -1]) { const [x, z] = end(s, c.long - 0.15); trim.placed(x, 0, z, yaw, () => { trim.box(0, H + 0.02, 0, c.r * 2 + 0.34, 0.2, 0.42, { c: C.brass, metal: 0.75, cut: 0.06 }); for (const q of [1, -1]) trim.box(q * (c.r + 0.06), H - 0.55, 0, 0.12, 1, 0.34, { c: C.brass, metal: 0.7 }); }); }
    for (const s of [1, -1]) meander(trim, c.x + c.uz * s * (c.r + 0.02), 1.02, c.z - c.ux * s * (c.r + 0.02), Math.atan2(c.uz * s, -c.ux * s));
    for (let i = 0; i < 9; i++) { const s = rng() < 0.5 ? -1 : 1, u = (rng() - 0.5) * 2 * c.long, v = s * (c.r + 0.1 + rng() * 0.22), k = 0.07 + rng() * 0.13; trim.placed(c.x + c.ux * u + c.uz * v, k * 0.4, c.z + c.uz * u - c.ux * v, rng() * 6, () => trim.box(0, 0, 0, k * 2, k * 1.3, k * 1.5, { c: rng() < 0.4 ? C.cap : C.stone, cut: k * 0.3 })); }
    for (let i = 0; i < 3; i++) { const u = (rng() - 0.5) * 1.6 * c.long; bush(trim, c.x + c.ux * u, H, c.z + c.uz * u, rng); } ivy(trim, c.x + c.ux * c.long * 0.3, c.z + c.uz * c.long * 0.3 - c.r * Math.hypot(1, c.uz / (Math.abs(c.ux) + 0.3)) - 0.02, rng, 1.2);
  }

  /* ---------- the island ---------- */
  for (let k = 0; k < map.halfW * 4.4; k++) {
    const along = rng() * (map.halfW + map.halfH) * 4; let x, z; const W = map.halfW, D = map.halfH;
    if (along < W * 2) (x = along - W), (z = D); else if (along < W * 4) (x = along - W * 3), (z = -D); else if (along < W * 4 + D * 2) (x = W), (z = along - W * 4 - D); else (x = -W), (z = along - W * 4 - D * 3);
    site(x, z); const o = 0.4 + rng() * 2.2, s = 0.8 + rng() * 1.5; if (Math.abs(x) === W) x += Math.sign(x) * o; else z += Math.sign(z) * o;
    const n = 5 + Math.floor(rng() * 3), c = [0.2 + rng() * 0.06, 0.2 + rng() * 0.06, 0.21 + rng() * 0.06], top = -1.6 + rng() * 1.9 - o * 0.3;
    trim.turned(n, [[-4.2, s * 1.2], [top - 0.7, s * (0.9 + rng() * 0.2)], [top, s * 0.5]], { x, z, turn: rng() * 6, c });
  }

  /* ---------- stands, poles, banners ---------- */
  for (const s of map.stands) {
    site(s.x, s.z); trim.turned(8, [[0, 0.82], [0.16, 0.78], [0.2, 0.62], [0.42, 0.52]], { x: s.x, z: s.z, c: C.brassDark, metal: 0.55 }); trim.turned(8, [[0.42, 0.62], [0.5, 0.66], [0.56, 0.58]], { x: s.x, z: s.z, c: C.brass, metal: 0.8 });
  }
  const flags = [], pole = (x, z, y0, y1, team, size = 1) => { site(x, z); trim.turned(6, [[y0, 0.075], [y1, 0.055]], { x, z, c: C.wood }); trim.turned(6, [[y1, 0.05], [y1 + 0.1, 0.15], [y1 + 0.34, 0.02]], { x, z, c: C.brass, metal: 0.8 }); trim.box(x + 0.55 * size, y1 - 0.12, z, 1.2 * size, 0.07, 0.07, { c: C.brass, metal: 0.7 }); flags.push({ x: x + 0.6 * size, y: y1 - 0.16, z: z - 0.04, team, size }); };
  // every side's banners stand on the stone round its courtyard, two on the outer wall and two further in
  const mid = (list) => ({ x: list.reduce((s, p) => s + p.x, 0) / list.length, z: list.reduce((s, p) => s + p.z, 0) / list.length }), courts = map.spawns.map(mid), halls = map.halls.map(mid);
  const nearest = (P, x, z) => P.reduce((b, p, i) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(P[b].x - x, P[b].z - z) ? i : b), 0);
  const onWall = (x, z) => { let best = null, bd = 1e9; for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) if (map.at(tx, ty)) { const cx = map.X(tx) + T / 2, cz = map.Z(ty) - T / 2, d = Math.hypot(cx - x, cz - z); if (d < bd && !near(cx, cz)) (bd = d), (best = [cx, cz]); } return best; };
  courts.forEach((c, t) => { const side = map.halfW - Math.abs(c.x) <= map.halfH - Math.abs(c.z), ox = side ? Math.sign(c.x) : 0, oz = side ? 0 : Math.sign(c.z), edge = (side ? map.halfW : map.halfH) - 0.75; for (const s of [-1, 1]) { pole(...onWall(ox ? ox * edge : c.x + s * 5.6, oz ? oz * edge : c.z + s * 5.6), H, H + 3.4, t, 1.25); pole(...onWall(c.x - ox * 5.5 + (oz ? s * 6.5 : 0), c.z - oz * 5.5 + (ox ? s * 6.5 : 0)), H, H + 2.6, t); } });
  posts.forEach(([x, z], i) => { if (i % 2 === 0) pole(x, z, H + 0.2, H + 2.2, nearest(halls, x, z), 0.8); }); // pennants over every gate: whose way in it is, seen over the walls

  // the bars: iron with a brass foot rail, across every gate until they sink into the floor
  const iron = new Geo(); for (const g of map.gates) iron.placed(Math.sin(g.a) * (r + th / 2), 0, Math.cos(g.a) * (r + th / 2), g.a, () => {
    const W = g.width, n = Math.round(W * 3.2); for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * 2 * (W - 0.15); iron.turned(6, [[0, 0.065], [H + 0.25, 0.065], [H + 0.55, 0.005]], { x, c: C.iron, metal: 0.8 }); }
    for (const [y, c] of [[0.35, C.brassDark], [1.2, C.iron], [H + 0.05, C.brass]]) iron.box(0, y, 0, W * 2, 0.13, 0.2, { c, metal: 0.8 });
    iron.turned(12, [[1.02, 0.02], [1.02, 0.5], [1.38, 0.5], [1.38, 0.02]], { c: C.brass, metal: 0.8 });
  });
  const bars = iron.mesh("bars", scene, paint.solid); let sunk = 0;
  for (const [k, c] of chunks) for (const [name, mat] of [["stone", paint.stone], ["trim", paint.solid]]) if (c[name].idx.length) c[name].mesh(`${name} ${k}`, scene, mat).freezeWorldMatrix();
  chunks.clear();

  // cloth: a swallowtail with the team's own shape on it, one mesh per team, waving in the shader
  TEAMS.slice(0, map.spawns.length).forEach((team) => {
    const g = new Geo(), N = 5, wd = 1.0, len = 1.7, y = (i) => -(i / N) * len;
    for (let i = 0; i < N; i++) { const cut = i === N - 1, f = [[-wd / 2, y(i), 0], [wd / 2, y(i), 0], [wd / 2, y(i + 1), 0], ...(cut ? [[0, y(i + 1) + 0.32, 0]] : []), [-wd / 2, y(i + 1), 0]], u = f.map((p) => [Math.max(0, -p[1] / len), 0]); if (cut) { g.face([f[0], f[1], f[3]], [0, 0, 1], { c: C.cloth, team: 1, uv2: [u[0], u[1], u[3]] }); g.face([f[1], f[2], f[3]], [0, 0, 1], { c: C.cloth, team: 1, uv2: [u[1], u[2], u[3]] }); g.face([f[0], f[3], f[4]], [0, 0, 1], { c: C.cloth, team: 1, uv2: [u[0], u[3], u[4]] }); } else g.face(f, [0, 0, 1], { c: C.cloth, team: 1, uv2: u }); }
    emblem(g, team.shape, 0, -0.72, -0.11, 0.34, { c: C.bone, wave: len });
    const mine = flags.filter((f) => f.team === team.id), crowd = new Crowd(g.mesh(`flags${team.id}`, scene, paint.flag), mine.length);
    for (const f of mine) crowd.put([f.size, 0, 0, 0, 0, f.size, 0, 0, 0, 0, f.size, 0, f.x, f.y, f.z, 1], ...team.rgb, 1); crowd.flush();
  });

  /* ---------- the floor, the light on it, and the sea ---------- */
  // in tiles: one renderer (SwiftShader) lost or misplaced half of a floor made of two huge triangles
  const floor = BABYLON.MeshBuilder.CreateGround("floor", { width: map.halfW * 2, height: map.halfH * 2, subdivisions: 32 }, scene); floor.material = paint.floor; floor.isPickable = false;
  const sea = BABYLON.MeshBuilder.CreateGround("sea", { width: 420, height: 420, subdivisions: 16 }, scene); sea.position.y = -2.6; sea.material = paint.sea; sea.isPickable = false;
  const half = new BABYLON.Vector2(map.halfW, map.halfH); paint.floor.setVector2("half_", half); paint.sea.setVector2("half_", half); paint.floor.setVector2("ring", new BABYLON.Vector2(map.r, map.th));
  paint.floor.setTexture("baked", bakeLight(scene, map)); paint.floor.setTexture("sunmap", paintSun(scene)); paint.floor.setTexture("stain", paintDye(scene, map, courts, halls, rng));
  const sight = createSight(scene, map); for (const m of [paint.floor, paint.stone, paint.solid]) m.setTexture("sight", sight.tex), m.setVector2("half_", half);
  /** what the local knight can see, laid over stone and floor; without one, everything */
  return { made: [...scene.meshes, ...scene.textures].filter((x) => !old.has(x)), look(hero, shut, dt) {
    if (hero) sight.cast(hero.x, hero.z);
    sunk = shut ? 0 : Math.min(1, sunk + dt / 1.6); bars.position.y = -(H + 0.8) * sunk * sunk; bars.isVisible = sunk < 1;
  } };
}

/** a team's shape as a raised badge in the xy plane, facing -z */
export function emblem(g, shape, x, y, z, s, o = {}) {
  const c = o.c ?? C.bone, back = [x, y, z + 1], wave = o.wave, put = (P) => g.face(P.map(([a, b]) => [x + a * s, y + b * s, z]), back, { c, uv2: P.map((p) => [wave ? Math.max(0, -(y + p[1] * s) / wave) : 0, 0]) });
  for (const P of SHAPES[shape]) put(P);
}

/** the colour on the floor: each side's mosaic in its courtyard and its hall, their part of the key round the arena, a rug under every camp, a tile under every stand, petals */
function paintDye(scene, map, courts, halls, rng) {
  const k = 10, W = Math.round(map.halfW * 2 * k), D = Math.round(map.halfH * 2 * k), t = new BABYLON.DynamicTexture("stain", { width: W, height: D }, scene, true), g = t.getContext(); g.clearRect(0, 0, W, D);
  const css = (c, a) => `rgba(${c.map((v) => Math.round(Math.min(1, v) * 255))},${a})`, put = (x, z, f, turn = 0) => { g.save(); g.translate((x + map.halfW) * k, (map.halfH - z) * k); g.rotate(turn); g.scale(k, k); f(); g.restore(); };
  const disc = (r, c) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = c; g.fill(); }, hoop = (r, wd, c, n = 0) => { g.lineWidth = wd; g.strokeStyle = c; g.setLineDash(n ? [(TAU * r) / n / 2, (TAU * r) / n / 2] : []); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.setLineDash([]); };
  const sign = (shape, s, c) => { g.fillStyle = c; for (const P of SHAPES[shape]) { g.beginPath(); for (const [x, y] of P) g.lineTo(x * s, -y * s); g.closePath(); g.fill(); } }, pale = [0.8, 0.72, 0.56];
  courts.forEach((c, i) => { const { rgb, shape } = TEAMS[i]; put(c.x, c.z, () => { disc(4.1, css(rgb, 0.78)); hoop(3.75, 0.16, css(pale, 0.9)); hoop(3.3, 0.42, css(pale, 0.75), 24); hoop(2.85, 0.1, css(pale, 0.9)); sign(shape, 1.9, css(pale, 0.95)); }); });
  halls.forEach((c, i) => { const { rgb, shape } = TEAMS[i]; put(c.x, c.z, () => { disc(1.9, css(rgb, 0.78)); hoop(1.65, 0.12, css(pale, 0.9)); sign(shape, 1.05, css(pale, 0.95)); }); });
  put(0, 0, () => { for (let i = 0; i < 72; i++) { const a = ((i + 0.5) / 72) * TAU, own = halls.reduce((b, h, j) => { const d = (q) => Math.abs(Math.atan2(Math.sin(a - Math.atan2(q.x, q.z)), Math.cos(a - Math.atan2(q.x, q.z)))); return d(h) < d(halls[b]) ? j : b; }, 0); g.lineWidth = i % 2 ? 1.36 : 0.5; g.strokeStyle = css(TEAMS[own].rgb, i % 2 ? 0.7 : 0.35); g.beginPath(); g.arc(0, 0, 10.07, a - Math.PI / 2 - TAU / 144, a - Math.PI / 2 + TAU / 144); g.stroke(); } });
  const RUGS = [[[0.42, 0.24, 0.12], [0.72, 0.56, 0.3]], [[0.25, 0.16, 0.34], [0.66, 0.54, 0.4]], [[0.12, 0.17, 0.25], [0.68, 0.52, 0.28]]];
  // where to stand and guard: the reach of the machine that cuts, the lane of the one that casts, and a shield on the floor
  const post = (s) => { disc(1.05 * s, css([0.11, 0.14, 0.18], 0.9)); hoop(0.92 * s, 0.1 * s, css(pale, 0.95)); g.fillStyle = css([0.78, 0.6, 0.32], 0.95); g.beginPath(); g.moveTo(0, -0.62 * s); g.quadraticCurveTo(0.3 * s, -0.42 * s, 0.52 * s, -0.44 * s); g.quadraticCurveTo(0.56 * s, 0.3 * s, 0, 0.66 * s); g.quadraticCurveTo(-0.56 * s, 0.3 * s, -0.52 * s, -0.44 * s); g.quadraticCurveTo(-0.3 * s, -0.42 * s, 0, -0.62 * s); g.fill(); }, warn = [0.13, 0.15, 0.2], ochre = [0.78, 0.57, 0.24]; // never red: that is ground about to be struck
  for (const c of map.camps) if (MOBS[c.crew[0]].fixed) { const far = c.crew[0] === "caster"; put(c.x, c.z, () => { disc(far ? 1.5 : 2.5, css(warn, 0.5)); hoop(far ? 1.4 : 2.4, 0.2, css(ochre, 0.95), far ? 14 : 22); if (far) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { g.fillStyle = css(i % 2 ? ochre : warn, 0.85); g.fillRect(s * 1.5 - 0.1, 1.9 + i, 0.2, 1); } }); put(c.x, c.z - (far ? 9 : 2.1), () => post(far ? 1.25 : 1)); }
  for (const c of map.camps) { if (MOBS[c.crew[0]].fixed) continue; const [a, b] = RUGS[(c.tier - 1) % 3]; put(c.x, c.z, () => { g.fillStyle = css(a, 0.82); g.fillRect(-1.3, -0.85, 2.6, 1.7); g.fillStyle = css(b, 0.85); for (const x of [-1.12, 0.96]) g.fillRect(x, -0.85, 0.16, 1.7); for (const x of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(x, -0.5); g.lineTo(x + 0.25, 0); g.lineTo(x, 0.5); g.lineTo(x - 0.25, 0); g.fill(); } for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.fillRect(s * 1.36 - 0.06, -0.8 + i * 0.19, 0.12, 0.07); }, (c.id * 1.3) % 0.9 - 0.45); }
  for (const s of map.stands) put(s.x, s.z, () => { disc(1.35, css([0.11, 0.14, 0.18], 0.8)); hoop(1.12, 0.2, css([0.76, 0.57, 0.28], 0.95), 16); });
  for (let i = 0; i < map.w * map.h * 0.22; i++) { const x = (rng() - 0.5) * 2 * map.halfW, z = (rng() - 0.5) * 2 * map.halfH, c = FLOWERS[Math.floor(rng() * 5)]; if (map.at(map.tx(x), map.ty(z)) || Math.hypot(x, z) < map.r + map.th) continue; for (let n = 0; n < 5; n++) put(x + (rng() - 0.5) * 1.3, z + (rng() - 0.5) * 1.3, () => { g.fillStyle = css(c, 0.85); g.beginPath(); g.ellipse(0, 0, 0.1, 0.055, 0, 0, TAU); g.fill(); }, rng() * 3); }
  t.update(true, true); t.hasAlpha = true; t.wrapU = t.wrapV = 0; t.anisotropicFilteringLevel = 4; return t;
}

/** the sun's shadow of every wall, and the dimness along their feet, painted from above once */
function bakeLight(scene, map) {
  const k = 12, W = Math.round(map.halfW * 2 * k), D = Math.round(map.halfH * 2 * k), cv = document.createElement("canvas"); cv.width = W; cv.height = D;
  const g = cv.getContext("2d", { willReadFrequently: true }), px = (x) => (x + map.halfW) * k, pz = (z) => (map.halfH - z) * k, len = H / SUN[1];
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, D);
  const walls = (dx, dz, grow) => {
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (map.at(x, y)) g.fillRect(px(map.X(x) + dx) - grow, pz(map.Z(y) + dz) - grow, T * k + grow * 2, T * k + grow * 2);
    g.lineWidth = map.th * k + grow * 2; const s = [...map.gates].sort((a, b) => ((a.a + TAU) % TAU) - ((b.a + TAU) % TAU));
    s.forEach((q, i) => { const n = s[(i + 1) % s.length], a = q.a + q.half; let b = n.a - n.half; while (b < a) b += TAU; g.beginPath(); g.arc(px(dx), pz(dz), (map.r + map.th / 2) * k, a - Math.PI / 2, b - Math.PI / 2); g.stroke(); });
    g.lineCap = "round"; for (const c of map.cover) { g.lineWidth = c.r * 2 * k + grow * 2; g.beginPath(); for (const e of [-1, 1]) g.lineTo(px(c.x + c.ux * c.long * e + dx), pz(c.z + c.uz * c.long * e + dz)); g.stroke(); }
  };
  g.fillStyle = g.strokeStyle = "rgba(0,0,0,.16)"; for (const q of [13, 8, 4]) walls(0, 0, q);
  g.fillStyle = g.strokeStyle = "#1c1c1c"; for (let i = 0; i <= 14; i++) walls((-SUN[0] * len * i) / 14, (-SUN[2] * len * i) / 14, 0);
  // soften: twice down and up is a cheap, even blur
  const s = document.createElement("canvas"); s.width = W / 2; s.height = D / 2; const q = s.getContext("2d"); q.drawImage(cv, 0, 0, W / 2, D / 2); g.drawImage(s, 0, 0, W, D);
  const t = new BABYLON.DynamicTexture("light", { width: W, height: D }, scene, true); t.getContext().drawImage(cv, 0, 0); t.update(true); t.wrapU = t.wrapV = 0; t.anisotropicFilteringLevel = 4; return t;
}

/** the labyrinth sun, inlaid flush in the middle of the floor */
function paintSun(scene) {
  const S = 1024, t = new BABYLON.DynamicTexture("sun", S, scene, true), g = t.getContext(), u = S / 13; g.clearRect(0, 0, S, S); g.translate(S / 2, S / 2);
  const gold = g.createLinearGradient(-300, -300, 300, 300); gold.addColorStop(0, "#b98a43"); gold.addColorStop(0.5, "#94682c"); gold.addColorStop(1, "#6f4a1e");
  const dark = "#33220f", ray = (n, r0, r1, wd, turn) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(((i + turn) / n) * TAU); g.beginPath(); g.moveTo(-wd, -r0); g.lineTo(0, -r1); g.lineTo(wd, -r0); g.closePath(); g.fillStyle = gold; g.fill(); g.lineWidth = 3; g.strokeStyle = dark; g.stroke(); g.restore(); } };
  ray(20, 3.7 * u, 6 * u, 0.42 * u, 0); ray(20, 3.7 * u, 4.7 * u, 0.24 * u, 0.5);
  const disc = (r, c, line) => { g.beginPath(); g.arc(0, 0, r * u, 0, TAU); g.fillStyle = c; g.fill(); if (line) { g.lineWidth = line; g.strokeStyle = dark; g.stroke(); } };
  disc(3.75, gold, 5); disc(3.15, "#6d5a41", 5); disc(2.95, gold, 4); disc(2.62, "#7d684a", 4);
  g.lineWidth = 0.34 * u; g.lineJoin = "miter"; g.lineCap = "butt"; // the labyrinth itself: one line, wound inwards
  const p = new Path2D("M-5 5V-5H5V5H-3V-3H3V3H-1V-1H1"), m = new DOMMatrix().scale(0.36 * u), q = new Path2D(); q.addPath(p, m); g.strokeStyle = dark; g.lineWidth = 0.42 * u; g.stroke(q); g.strokeStyle = gold; g.lineWidth = 0.32 * u; g.stroke(q);
  g.globalCompositeOperation = "source-atop"; for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${i % 2 ? "255,235,180" : "70,40,10"},.06)`; g.fillRect((Math.random() - 0.5) * S, (Math.random() - 0.5) * S, 3 + Math.random() * 26, 1.5); }
  t.update(true); t.hasAlpha = true; t.wrapU = t.wrapV = 0; t.anisotropicFilteringLevel = 8; return t;
}
