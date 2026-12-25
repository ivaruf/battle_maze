/*
 * spells.js — how magic looks: what flies, what is written on the ground before it falls, and what it leaves behind.
 *
 * SEALS are circles of runes, drawn once into one texture: the band round the edge in red, the figure inside it in green,
 * so the shader can turn the two against each other and colour them apart. The band is always the caster's side, the figure
 * is the kind of magic: a star for fire, a crystal of snow for ice, crossed squares for steel and for stepping away.
 *
 * WHAT FLIES has a body and a tail: a cut crystal for the plain staff, a splinter of ice, a ball of fire, and burning rock from
 * the sky. The outside of every tail is the caster's side, so you still see at a glance whose it is.
 */
import { Geo } from "./kit.js";
import { ARMS, ARTS, TEAMS } from "../config.js";

const PITCH = 0.98, CELL = 768, BOLD = 1.55, FIRE = 0, ICE = 1, STEEL = 2, WIDE = 3, BARE = 4; // BARE: lines alone, for red ground that must stay red
const SEAL = { storm: FIRE, meteor: FIRE, fan: FIRE, frost: ICE, leap: STEEL };
const VIOLET = [0.62, 0.35, 1];

/** four seals, two by two */
function paintSeals(scene) {
  const t = new BABYLON.DynamicTexture("seals", { width: CELL * 2, height: CELL * 2 }, scene, true), g = t.getContext(), TAU = Math.PI * 2, R = CELL / 2; g.fillStyle = "#000"; g.fillRect(0, 0, CELL * 2, CELL * 2); g.globalCompositeOperation = "lighter"; g.lineCap = g.lineJoin = "round";
  const RUNES = [[[0, 0, 0, 4], [0, 0, 2, 1], [0, 2, 2, 3]], [[1, 0, 1, 4], [1, 0, 0, 1.5], [1, 0, 2, 1.5]], [[0, 0, 0, 4], [2, 0, 2, 4], [0, 1, 2, 3]], [[0, 4, 1, 0], [1, 0, 2, 4], [0.5, 2.5, 1.5, 2.5]], [[1, 0, 0, 2], [0, 2, 1, 4], [1, 0, 2, 2], [2, 2, 1, 4]], [[0, 0, 0, 4], [0, 0, 2, 1], [2, 1, 0, 2], [0, 2, 2, 4]], [[0, 0, 2, 4], [2, 0, 0, 4]], [[2, 0, 0, 1.3], [0, 1.3, 2, 2.7], [2, 2.7, 0, 4]]];
  const ring = (r, w) => { g.lineWidth = w * BOLD; g.beginPath(); g.arc(0, 0, r * R, 0, TAU); g.stroke(); }, on = (a, r) => [Math.sin(a) * r * R, -Math.cos(a) * r * R];
  const poly = (n, r, turn = 0, skip = 1, w = 7) => { g.lineWidth = w * BOLD; g.beginPath(); for (let s = 0; s < skip; s++) for (let i = 0; i <= n / (n % skip ? 1 : skip); i++) { const q = on(turn + ((i * skip + s) / n) * TAU, r); i ? g.lineTo(...q) : g.moveTo(...q); } g.stroke(); };
  const runes = (n, r, size, w, seed) => { for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * TAU); g.translate(0, -r * R); g.scale(size, size); g.lineWidth = (w * BOLD) / size; g.beginPath(); for (const [a, b, c, d] of RUNES[(i * 5 + seed + (i >> 2)) % RUNES.length]) g.moveTo(a - 1, b - 2), g.lineTo(c - 1, d - 2); g.stroke(); g.restore(); } };
  const dots = (n, r, size, turn = 0) => { for (let i = 0; i < n; i++) { g.beginPath(); g.arc(...on(turn + (i / n) * TAU, r), size, 0, TAU); g.stroke(); } };
  const cell = (n, f) => { g.save(); g.translate(CELL * (n % 2) + R, CELL * (n >> 1) + R); f(); g.restore(); }, band = () => (g.strokeStyle = "#f00"), inner = () => (g.strokeStyle = "#0f0");
  cell(FIRE, () => { band(); ring(0.93, 9); ring(0.76, 5); ring(0.725, 3); runes(22, 0.845, 11, 6, 1); inner(); poly(6, 0.68, 0, 2, 7); poly(6, 0.68, 0, 1, 3); ring(0.34, 5); g.lineWidth = 5 * BOLD; dots(6, 0.68, 13); poly(7, 0.3, 0, 3, 4); });
  cell(ICE, () => { band(); ring(0.93, 7); ring(0.78, 7); runes(18, 0.855, 9, 6, 4); for (let i = 0; i < 36; i++) { g.lineWidth = 4; g.beginPath(); g.moveTo(...on((i / 36) * TAU, 0.78)); g.lineTo(...on((i / 36) * TAU, i % 3 ? 0.74 : 0.69)); g.stroke(); } inner(); for (let i = 0; i < 6; i++) { g.save(); g.rotate((i / 6) * TAU); g.lineWidth = 8 * BOLD; g.beginPath(); g.moveTo(0, -0.1 * R); g.lineTo(0, -0.66 * R); for (const [y, l] of [[0.3, 0.12], [0.44, 0.15], [0.57, 0.09]]) for (const s of [1, -1]) g.moveTo(0, -y * R), g.lineTo(s * l * R, -(y + l * 0.62) * R); g.stroke(); g.restore(); } poly(6, 0.2, 0, 1, 6); poly(6, 0.1, 0, 1, 4); });
  cell(STEEL, () => { band(); ring(0.93, 11); ring(0.77, 4); runes(16, 0.85, 12, 7, 6); inner(); poly(4, 0.7, 0, 1, 7); poly(4, 0.7, Math.PI / 4, 1, 7); ring(0.47, 4); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, l = i % 2 ? 0.3 : 0.45; g.lineWidth = 5 * BOLD; g.beginPath(); g.moveTo(...on(a - 0.22, 0.12)); g.lineTo(...on(a, l)); g.lineTo(...on(a + 0.22, 0.12)); g.stroke(); } });
  cell(WIDE, () => { band(); ring(0.96, 4); ring(0.88, 2.5); runes(44, 0.92, 4.5, 3, 2); g.lineWidth = 2.5; dots(8, 0.88, 9); });
  t.update(true); t.wrapU = t.wrapV = 0; t.anisotropicFilteringLevel = 4; return t;
}

/** tools: what scene.js already has for sparks. quad(name, material, max), bit(...), burst(...), ring(...) */
export function createSpells(scene, paint, { quad, bit, burst, ring }) {
  paint.seal.setTexture("runes", paintSeals(scene));
  const seals = quad("seals", paint.seal, 160), scorch = quad("scorch", paint.scorch, 64), comets = quad("comets", paint.comet, 160), waves = quad("waves", paint.wave, 48), pool = quad("bolt-light", paint.blob, 96); scorch.mesh.alphaIndex = 1; seals.mesh.alphaIndex = 4; waves.mesh.alphaIndex = 5; pool.mesh.alphaIndex = 2;
  const solid = (name, max, f) => { const g = new Geo(); f(g); return new Crowd3(g.mesh(name, scene, paint.knight), max); }, Crowd3 = seals.constructor;
  const javelin = solid("flying", 24, (g) => { g.turned(6, [[-0.86, 0.028], [0.71, 0.032]], { c: [0.5, 0.33, 0.19] }); g.turned(4, [[0.69, 0.08], [0.83, 0.086], [1.09, 0.006]], { c: [0.66, 0.7, 0.75], metal: 0.8 }); });
  const gem = solid("gem", 64, (g) => g.turned(5, [[-0.62, 0.01], [0.12, 0.3], [0.8, 0.01]], { c: [1, 1, 1], team: 0.8, metal: 0.5 }));
  const shard = solid("shard", 220, (g) => { g.turned(6, [[-0.55, 0.02], [-0.1, 0.24], [0.35, 0.19], [1, 0.005]], { c: [0.62, 0.9, 1], metal: 0.6 }); for (const [x, z, s] of [[0.17, 0.06, 0.62], [-0.13, -0.13, 0.5]]) g.turned(4, [[-0.6 * s, 0.02], [0, 0.17 * s], [0.95 * s, 0.004]], { c: [0.82, 0.97, 1], metal: 0.6, x, z }); });
  const rock = solid("rock", 48, (g) => { const lump = [0.86, 1.1, 0.92, 1.14, 0.84, 1.05, 0.95]; g.loft([[-0.62, 0.3], [-0.3, 0.78], [0.15, 0.86], [0.55, 0.5]].map(([y, r], k) => lump.map((_, i) => { const a = (i / 7) * 6.2832, q = r * lump[(i * 3 + k * 2) % 7]; return [Math.sin(a) * q, y + 0.1 * lump[(i + k) % 7], Math.cos(a) * q]; })), { c: [0.2, 0.1, 0.08] }); });
  const m = new Float32Array(16), left = []; m[15] = 1; let wake = 0, puffs = false, spin = 0;

  const flat = (crowd, x, y, z, r, rgb, a) => { m[0] = r; m[1] = m[2] = m[4] = m[5] = m[8] = m[10] = 0; m[6] = r; m[9] = 1; m[12] = x; m[13] = y; m[14] = z; crowd.put(m, rgb[0], rgb[1], rgb[2], a); };
  const seal = (x, z, r, kind, rgb, k, y = 0.09) => { if (k > 0.01) flat(seals, x, y, z, r, rgb, kind + Math.min(0.98, k)); };
  /** something long pointing along d, turned `a` about itself: +y of the mesh is its point */
  function along(crowd, x, y, z, dx, dy, dz, s, a, rgb, light, thick = 1) {
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let ux = Math.abs(dy) > 0.95 ? 1 : dz, uz = Math.abs(dy) > 0.95 ? 0 : -dx; const n = Math.hypot(ux, uz) || 1; ux /= n; uz /= n; const o = ux * dx + uz * dz; let px = ux - o * dx, py = -o * dy, pz = uz - o * dz; const q = Math.hypot(px, py, pz) || 1; px /= q; py /= q; pz /= q;
    const vx = py * dz - pz * dy, vy = pz * dx - px * dz, vz = px * dy - py * dx, c = Math.cos(a) * s * thick, e = Math.sin(a) * s * thick; m[0] = px * c + vx * e; m[1] = py * c + vy * e; m[2] = pz * c + vz * e; m[4] = dx * s; m[5] = dy * s; m[6] = dz * s; m[8] = vx * c - px * e; m[9] = vy * c - py * e; m[10] = vz * c - pz * e; m[12] = x; m[13] = y; m[14] = z; crowd.put(m, rgb[0], rgb[1], rgb[2], light);
  }
  /** a head with its tail behind it, always seen broadside. kind: 1 magic, 2 fire, 3 frost; the head is at x, y, z */
  function comet(x, y, z, dx, dy, dz, wide, kind, rgb, k = 0.98, gone = 99) { // gone: metres flown, for a tail no longer than the way behind it
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; const cy = Math.sin(PITCH), cz = -Math.cos(PITCH); let vx = cy * dz - cz * dy, vy = cz * dx, vz = -cy * dx; const n = Math.hypot(vx, vy, vz) || 1, w = wide / n, L = Math.max(wide * 1.1, Math.min(wide * 3, gone * 0.62)), o = L / 1.5;
    m[0] = dx * L; m[1] = dy * L; m[2] = dz * L; m[4] = vx * w; m[5] = vy * w; m[6] = vz * w; m[8] = 0; m[9] = cy; m[10] = cz; m[12] = x - dx * o; m[13] = y - dy * o; m[14] = z - dz * o; comets.put(m, rgb[0], rgb[1], rgb[2], kind + Math.min(0.98, k));
  }
  const rest = (kind, x, z, r, life, more = {}) => { if (left.length > 90) left.shift(); left.push({ kind, x, z, r, life, age: 0, a: Math.random() * 6.28, ...more }); };
  const blaze = (x, z, r, n) => { rest("scorch", x, z, r, 2.4, { style: 0 }); rest("wave", x, z, r * 1.25, 0.42, { rgb: [1, 0.5, 0.14] }); for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + Math.random(), d = i ? r * (0.25 + Math.random() * 0.45) : 0; rest("flame", x + Math.sin(a) * d, z + Math.cos(a) * d, i ? 0.55 + Math.random() * 0.4 : 1, 0.45 + Math.random() * 0.35, { tall: r }); } };
  const spikes = (x, z, r, n, s) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + Math.random() * 0.3, d = r * (i % 2 ? 0.86 : 0.55); rest("spike", x + Math.sin(a) * d, z + Math.cos(a) * d, s * (0.75 + Math.random() * 0.5), 0.75 + Math.random() * 0.3, { out: a }); } };

  return {
    clear() { left.length = 0; },
    /** what a confirmed event leaves behind. rgb: the side it came from. scene.js adds sparks, dust and the shaking */
    event(e, rgb) {
      const W = ARMS[e.weapon];
      if (e.type === "cast" && !W.thrown) rest("gate", e.x + Math.sin(e.yaw) * 0.95, e.z + Math.cos(e.yaw) * 0.95, W.fan ? 0.95 : 0.7, 0.3, { yaw: e.yaw, seal: W.cold ? ICE : W.blast || W.fan ? FIRE : STEEL, rgb });
      if (e.type === "blink") { rest("seal", e.x, e.z, 1.2, 0.5, { seal: STEEL, rgb: VIOLET }); rest("seal", e.tox, e.toz, 1.5, 0.6, { seal: STEEL, rgb: VIOLET }); }
      if (e.type === "brace") rest("seal", e.x, e.z, 1.6, 0.7, { seal: STEEL, rgb });
      if (e.type !== "burst") return;
      if (e.weapon === "storm" || e.weapon === "meteor") blaze(e.x, e.z, ARTS[e.weapon].r, e.weapon === "storm" ? 9 : 4);
      else if (e.weapon === "leap" || e.weapon === "quake") { rest("scorch", e.x, e.z, ARTS[e.weapon].r, 2.2, { style: 2 }); rest("wave", e.x, e.z, ARTS[e.weapon].r * 1.2, 0.4, { rgb: [1, 0.8, 0.45] }); }
      else if (e.weapon === "frost") { const r = ARTS.frost.r; rest("scorch", e.x, e.z, r, 2.4, { style: 1 }); rest("seal", e.x, e.z, r, 0.6, { seal: ICE, rgb }); rest("wave", e.x, e.z, r * 1.15, 0.4, { rgb: [0.5, 0.85, 1] }); spikes(e.x, e.z, r, 20, 0.95); }
      else if (e.weapon === "ember") blaze(e.x, e.z, 1.5, 3);
      else if (e.weapon === "ice") { rest("scorch", e.x, e.z, 1.1, 1.5, { style: 1 }); spikes(e.x, e.z, 0.7, 6, 0.55); }
      else if (e.weapon === "fan") blaze(e.x, e.z, 0.85, 1);
      else if (e.weapon === "staff") rest("gate", e.x, e.z, 0.85, 0.26, { yaw: e.yaw, seal: STEEL, rgb });
    },
    /** open(x, z): can it be seen. aim: the place being looked for, if any. mine: your side, or null behind a menu */
    frame(world, mind, dt, time, part, open, aim, mine, rgbs) {
      wake += dt; puffs = wake > 0.022 && dt > 0; if (puffs) wake = 0; spin += dt * 9;
      for (const b of world.bolts) {
        const W = ARMS[b.weapon], x = b.px + (b.x - b.px) * part, z = b.pz + (b.z - b.pz) * part; if (b.done || !open(x, z)) continue;
        if (W.thrown) { along(javelin, x, 1.1, z, b.dx, 0, b.dz, 1, 0, [1, 1, 1], 1); continue; }
        const side = b.team < 0 ? 1 : b.team, rgb = TEAMS[side].glow, t = 6 + side, fire = !!W.blast || !!W.fan, s = W.size, gone = W.range - b.left;
        if (fire) comet(x, 1.05, z, b.dx, 0, b.dz, s * (W.blast ? 2.3 : 2), 2, rgb, 0.98, gone); else if (W.cold) comet(x, 1.05, z, b.dx, 0, b.dz, 0.55, 3, rgb, 0.98, gone), along(shard, x, 1.05, z, b.dx, 0, b.dz, 0.72, spin * 0.5 + b.id, rgb, 1.22); else comet(x, 1.05, z, b.dx, 0, b.dz, 0.6, 1, rgb, 0.98, gone), along(gem, x, 1.05, z, b.dx, 0, b.dz, 0.56, spin + b.id, rgb, 1.4);
        flat(pool, x, 0.06, z, 1.6, fire ? [1, 0.5, 0.15] : W.cold ? [0.35, 0.75, 1] : rgb, 0.5);
        if (puffs && Math.random() < (fire ? 0.8 : 0.5)) bit(x - b.dx * 0.3, 1.05, z - b.dz * 0.3, b.dx * 2 + (Math.random() - 0.5) * 3, 1 + Math.random() * 2, b.dz * 2 + (Math.random() - 0.5) * 3, 0.32, 0.05, 0, fire ? 0 : W.cold ? 5 : t);
      }
      for (const b of world.zones) {
        const W = ARTS[b.weapon]; if (!W.delay || b.t < 1 || b.t > b.wind || !open(b.x, b.z)) continue; const q = Math.min(1, (b.wind - b.t + part) / b.wind), rgb = TEAMS[b.team].glow, foe = mine !== null && b.team !== mine, kind = SEAL[b.weapon];
        if (kind !== undefined) seal(b.x, b.z, W.r * (foe ? 1 : 1.06 - 0.06 * q), foe ? kind + BARE : kind, foe ? [1, 0.62, 0.3] : rgb, (foe ? 0.6 : 0.5) + 0.45 * q);
        if (kind !== FIRE) continue; // burning rock on its way down
        const big = b.weapon === "storm" ? 1 : 0.62, y = 0.4 + (1 - q) * 15, x = b.x + (1 - q) * 3.4, z = b.z + (1 - q) * 5; comet(x, y, z, -3.4, -15, -5, big * 1.7, 2, rgb); along(rock, x, y, z, 0.3, 1, 0.2, big * 0.62, spin * 0.7 + b.x, rgb, 1.12);
        flat(pool, b.x, 0.065, b.z, (1.2 + q * 3) * big, [1, 0.5, 0.12], q * 0.6); if (puffs) bit(x, y, z, 1 + Math.random() * 2, 5, 1 + Math.random() * 2, 0.4, 0.09, 0, 0);
      }
      for (const k of world.live) { // a mage calling down something great stands in a seal of their own
        const kind = SEAL[k.using]; if (kind === undefined || k.using === "leap" || k.state !== "windup" || !k.alive) continue; const at = mind[k.id]; if (at.seen < 0.5) continue; const p = 1 - (k.t - part) / k.wind; seal(at.x, at.z, 0.7 + 0.8 * Math.min(1, p * 1.6), mine !== null && k.team !== mine ? kind + BARE : kind, TEAMS[k.team].glow, 0.35 + 0.6 * p, 0.1);
      }
      if (aim) {
        const W = ARTS[aim.art], kind = SEAL[aim.art], k = aim.sent ? 0.95 : 0.78 + 0.12 * Math.sin(time * 5); seal(aim.x, aim.z, W.r * (1 + 0.015 * Math.sin(time * 5)), kind, rgbs, k); if (W.wide) seal(aim.x, aim.z, W.wide + W.r, WIDE, rgbs, 0.7, 0.085);
        if (dt && Math.random() < dt * 30) { const a = Math.random() * 6.28, d = W.r * (0.3 + Math.random() * 0.6); bit(aim.x + Math.sin(a) * d, 0.1, aim.z + Math.cos(a) * d, 0, 4 + Math.random() * 3, 0, 0.5, 0.06, 0, kind === ICE ? 5 : kind === FIRE ? 0 : 4); } // motes rising from the lines
      }
      for (let i = left.length - 1; i >= 0; i--) {
        const f = left[i], q = (f.age += dt) / f.life; if (q >= 1) { left.splice(i, 1); continue; } if (!open(f.x, f.z)) continue; const out = 1 - (1 - q) ** 3;
        if (f.kind === "scorch") flat(scorch, f.x, 0.05, f.z, f.r * 1.1 * Math.min(1, 0.6 + q * 8), [f.a / 6.28, 0, 0], f.style + Math.min(0.98, 1 - q));
        else if (f.kind === "wave") flat(waves, f.x, 0.1, f.z, f.r * (0.3 + 0.7 * out), f.rgb, 1 - q);
        else if (f.kind === "seal") seal(f.x, f.z, f.r * (0.75 + 0.25 * out), f.seal, f.rgb, 1 - q * q);
        else if (f.kind === "flame") comet(f.x, 0.25, f.z, 0.04, -1, 0, f.r * (0.55 + 0.45 * Math.min(1, q * 5)) * Math.min(1.1, 0.5 + f.tall * 0.2), 2, [0.75, 0.16, 0.04], 1 - q * q);
        else if (f.kind === "spike") { const up = Math.min(1, q * 7) * (q > 0.65 ? 1 - (q - 0.65) / 0.35 : 1); along(shard, f.x, 0.1 + 0.3 * f.r * up, f.z, Math.sin(f.out) * 0.45, 1, Math.cos(f.out) * 0.45, f.r * Math.max(0.05, up), f.a, [1, 1, 1], 1.15, 1.25); }
        else { const c = Math.cos(f.yaw), s = Math.sin(f.yaw), r = f.r * (0.6 + 0.4 * out), n = 0.77, h = 0.64; m[0] = c * r; m[1] = 0; m[2] = -s * r; m[4] = -s * h * r; m[5] = n * r; m[6] = -c * h * r; m[8] = s * n; m[9] = h; m[10] = c * n; m[12] = f.x; m[13] = 1.1; m[14] = f.z; seals.put(m, ...f.rgb, f.seal + 0.98 * (1 - q * q)); } // a seal standing in the air, that a bolt leaves through or breaks against
      }
      for (const c of [seals, scorch, comets, waves, pool, javelin, gem, shard, rock]) c.flush();
    },
  };
}
