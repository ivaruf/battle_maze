/*
 * kit.js — solids cut from flat faces, gathered into one mesh. Everything you see that is stone, steel or cloth is
 * made here, at load, so there are no model files and one place decides what a surface is.
 *
 * Per corner: position, a flat normal, colour (alpha = how much of it is the team's), uv = (metal, kind) and
 * uv2 = metres along the surface, which paint.js turns into courses of stone. kind: 0 plain, 1 stone, 2 the cap of a wall.
 */
export const C = {
  stone: [0.25, 0.255, 0.27], stoneDark: [0.18, 0.185, 0.2], cap: [0.43, 0.43, 0.42], capEdge: [0.3, 0.3, 0.3], capLip: [0.62, 0.6, 0.56], brass: [0.5, 0.35, 0.155], brassDark: [0.38, 0.26, 0.12], trim: [0.7, 0.55, 0.3],
  steel: [0.52, 0.545, 0.58], steelDark: [0.27, 0.285, 0.31], iron: [0.19, 0.2, 0.22], black: [0.05, 0.06, 0.08], leather: [0.32, 0.19, 0.12], wood: [0.42, 0.26, 0.15], cloth: [1, 1, 1], bone: [0.85, 0.79, 0.66], robe: [0.115, 0.115, 0.14], ember: [1, 0.5, 0.14], ice: [0.55, 0.88, 1], glass: [0.8, 0.95, 1],
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mean = (P) => P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length, s[2] + p[2] / P.length], [0, 0, 0]);

export class Geo {
  pos = []; nor = []; col = []; uv = []; uv2 = []; idx = []; at = null;
  /** a flat face. `from` is any point behind it. o: { c, team, metal, kind, shade: colour per corner, uv2 } */
  face(P, from, o = {}) {
    if (this.at) { P = P.map(this.at); from = this.at(from); }
    let n = cross(sub(P[1], P[0]), sub(P[2], P[0])); const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
    const flip = dot(n, sub(mean(P), from)) < 0; if (flip) n = n.map((v) => -v);
    const b = this.pos.length / 3, c = o.c ?? C.steel;
    P.forEach((p, i) => { this.pos.push(...p); this.nor.push(...n); this.col.push(...(o.shade?.[i] ?? c), o.team ?? 0); this.uv.push(o.metal ?? 0, o.kind ?? 0); this.uv2.push(...(o.uv2?.[i] ?? [p[0] + p[2], p[1]])); });
    for (let i = 1; i < P.length - 1; i++) flip ? this.idx.push(b, b + i, b + i + 1) : this.idx.push(b, b + i + 1, b + i); // Babylon's front is clockwise
    return this;
  }
  /** rings of equally many points, skinned together and capped */
  loft(rings, o = {}) {
    for (let r = 1; r < rings.length; r++) { const A = rings[r - 1], B = rings[r], m = mean([...A, ...B]); for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; this.face([A[i], A[j], B[j], B[i]], m, o); } }
    const all = mean(rings.flat()); if (o.caps !== false) { this.face(rings[0], all, o); this.face(rings.at(-1), all, o); }
    return this;
  }
  /** a block; `c` cuts the top edges, `top` scales the upper face */
  box(x, y, z, sx, sy, sz, o = {}) {
    const k = o.cut ?? 0, t = o.top ?? 1, q = (w, d, h) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [x + a, h, z + b]);
    const R = [q((sx / 2) * (o.bottom ?? 1), (sz / 2) * (o.bottom ?? 1), y - sy / 2), q((sx / 2) * t, (sz / 2) * t, y + sy / 2 - k)]; if (k) R.push(q((sx / 2) * t - k, (sz / 2) * t - k, y + sy / 2));
    return this.loft(R, o);
  }
  /** a round of n sides standing on y: list of [height, radius x, radius z, z offset] */
  turned(n, list, o = {}) { const a0 = o.turn ?? Math.PI / n; return this.loft(list.map(([y, rx, rz = rx, oz = 0]) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return [(o.x ?? 0) + Math.sin(a) * rx, y, (o.z ?? 0) + Math.cos(a) * rz + oz]; })), o); }
  /** a flat outline (x, y pairs) given a thickness along z, with a bevelled ridge if `ridge` */
  plate(P, z, th, o = {}) {
    const f = P.map(([x, y]) => [x, y, z + th / 2]), b = P.map(([x, y]) => [x, y, z - th / 2]), m = mean([...f, ...b]);
    if (o.ridge) { const c = mean(P.map(([x, y]) => [x, y, 0])), k = o.ridge; for (const s of [1, -1]) { const Q = (s > 0 ? f : b), I = P.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k, z + s * th]); Q.forEach((p, i) => { const j = (i + 1) % Q.length; this.face([p, Q[j], I[j], I[i]], m, o); }); this.fan(I, m, o); } }
    else { this.fan(f, m, o); this.fan(b, m, o); }
    P.forEach((_, i) => { const j = (i + 1) % P.length; this.face([f[i], f[j], b[j], b[i]], m, o); });
    return this;
  }
  /** a flat outline that may be hollow (an axe head): triangulated by cutting ears */
  fan(P, from, o) {
    const V = P.map((p, i) => i), area = P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), s = Math.sign(area) || 1, X = (a, b, c) => s * ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    let guard = 200;
    while (V.length > 3 && guard--) for (let i = 0; i < V.length; i++) {
      const a = P[V[(i + V.length - 1) % V.length]], b = P[V[i]], c = P[V[(i + 1) % V.length]];
      if (X(a, b, c) <= 1e-9 || V.some((v) => { const p = P[v]; return p !== a && p !== b && p !== c && X(a, b, p) >= 0 && X(b, c, p) >= 0 && X(c, a, p) >= 0; })) continue;
      this.face([a, b, c], from, o); V.splice(i, 1); break;
    }
    this.face(V.map((v) => P[v]), from, o); return this;
  }
  /** run fn with every point passed through a turn about y and a move */
  placed(x, y, z, yaw, fn, scale = 1) { const old = this.at, s = Math.sin(yaw) * scale, c = Math.cos(yaw) * scale; this.at = (p) => { const q = [x + p[0] * c + p[2] * s, y + p[1] * scale, z - p[0] * s + p[2] * c]; return old ? old(q) : q; }; fn(this); this.at = old; return this; }
  mesh(name, scene, material) {
    const m = new BABYLON.Mesh(name, scene), v = new BABYLON.VertexData();
    Object.assign(v, { positions: this.pos, normals: this.nor, colors: this.col, uvs: this.uv, uvs2: this.uv2, indices: this.idx }); v.applyToMesh(m);
    m.hasVertexAlpha = false; m.material = material; m.isPickable = false; return m;
  }
}

/** Many copies of one mesh in one draw: put() a matrix and a tint for each, flush() once a frame. Nothing is allocated. */
export class Crowd {
  n = 0;
  constructor(mesh, max) {
    this.mesh = mesh; this.max = max; this.mats = new Float32Array(max * 16); this.tint = new Float32Array(max * 4);
    mesh.thinInstanceSetBuffer("matrix", this.mats, 16, false); mesh.thinInstanceSetBuffer("tint", this.tint, 4, false); mesh.thinInstanceCount = 0; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true;
  }
  put(m, r, g, b, a) { if (this.n >= this.max) return; this.mats.set(m, this.n * 16); const t = this.n * 4; this.tint[t] = r; this.tint[t + 1] = g; this.tint[t + 2] = b; this.tint[t + 3] = a; this.n++; }
  flush() { this.mesh.thinInstanceCount = this.n; this.mesh.isVisible = this.n > 0; if (this.n) { this.mesh.thinInstanceBufferUpdated("matrix"); this.mesh.thinInstanceBufferUpdated("tint"); } this.n = 0; }
}
