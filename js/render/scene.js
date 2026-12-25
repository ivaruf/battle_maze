/*
 * scene.js — the engine, the camera, the sparks and dust. Give it a world and it shows it; it never changes one.
 *
 * THE CAMERA never turns: north is always up, so a corner learned once stays learned. It sits high and a little south,
 * leans towards where you aim, and pulls in on a tall phone so knights stay big enough to read.
 */
import { createPaint } from "./paint.js";
import { createArena } from "./arena.js";
import { createKnights } from "./knights.js";
import { Crowd, Geo, C } from "./kit.js";
import { QUALITY_LEVELS, TEAMS, WEAPONS, ARMS } from "../config.js";

const light = (e) => ["sword", "staff", "cudgel", "javelin"].includes(e.weapon);
const PITCH = 0.98, FOV = 0.5, BITS = 460;

export function createScene(canvas, map, level) {
  const engine = new BABYLON.Engine(canvas, true, { antialias: true, adaptToDeviceRatio: false, powerPreference: "high-performance" });
  const scale = () => engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, QUALITY_LEVELS[level].dpr)); scale();
  const scene = new BABYLON.Scene(engine); scene.clearColor = new BABYLON.Color4(0.05, 0.32, 0.42, 1); scene.skipPointerMovePicking = true; scene.autoClear = true;
  const camera = new BABYLON.TargetCamera("camera", new BABYLON.Vector3(0, 30, -20), scene); camera.fov = FOV; camera.minZ = 2; camera.maxZ = 260;
  const paint = createPaint(scene); let arena = createArena(scene, paint, map), knights = null, stage = null;
  const aim = new BABYLON.Vector3(0, 0, 0), place = new BABYLON.Vector3(0, 0, 0); let cx = 0, cz = 0, dist = 40, shake = 0, snap = true;

  /* ---------- sparks and dust: one pool each, written over when full ---------- */
  const bits = new Float32Array(BITS * 11), m = new Float32Array(16); let next = 0; m[15] = 1; // x y z vx vy vz age life size kind hue
  const quad = (name, mat) => { const q = new BABYLON.Mesh(name, scene), v = new BABYLON.VertexData(); v.positions = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]; v.uvs = [0, 0, 1, 0, 1, 1, 0, 1]; v.indices = [0, 1, 2, 0, 2, 3]; v.applyToMesh(q); q.material = mat; q.isPickable = false; q.alphaIndex = 9; return new Crowd(q, BITS); };
  const sparks = quad("sparks", paint.spark), dust = quad("dust", paint.blob), flare = quad("flare", paint.halo);
  const bit = (x, y, z, vx, vy, vz, life, size, kind, hue = 0) => { bits.set([x, y, z, vx, vy, vz, 0, life, size, kind, hue], next * 11); next = (next + 1) % BITS; };
  const HUES = [[1, 0.6, 0.2], [0.85, 0.75, 0.62], [0.72, 0.42, 1], [0.55, 0.85, 0.35], [1, 0.86, 0.45], [0.5, 0.82, 1], ...TEAMS.map((t) => t.rgb)]; // fire, dust, magic, earth, gold, ice, and from 6 on the sides
  function burst(x, y, z, yaw, n, power, hue = 0) { n = Math.round(n * QUALITY_LEVELS[level].sparks); for (let i = 0; i < n; i++) { const a = yaw + (Math.random() - 0.5) * 2.4, v = power * (0.35 + Math.random()); bit(x, y, z, Math.sin(a) * v, 1.5 + Math.random() * power * 0.7, Math.cos(a) * v, 0.16 + Math.random() * 0.24, 0.05 + Math.random() * 0.05, 0, hue); } bit(x, y, z, 0, 0, 0, 0.13, 0.55 + power * 0.06, 2, hue); }
  const puff = (x, z, n, s = 0.4) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; bit(x, 0.15, z, Math.sin(a) * 1.4, 0.5, Math.cos(a) * 1.4, 0.4 + Math.random() * 0.3, s * (0.6 + Math.random() * 0.6), 1, 1); } };
  const ring = (x, z, n, v, s, hue) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.28; bit(x, 0.35, z, Math.sin(a) * v, 0.5, Math.cos(a) * v, 0.36, s, 3, hue(i)); } };
  function drawBits(dt) {
    const c = Math.cos(PITCH), s = Math.sin(PITCH);
    for (let i = 0; i < BITS; i++) {
      const o = i * 11; if (bits[o + 6] >= bits[o + 7]) continue; bits[o + 6] += dt; const k = bits[o + 9], f = 1 - bits[o + 6] / bits[o + 7]; if (f <= 0) continue;
      bits[o] += bits[o + 3] * dt; bits[o + 1] = Math.max(0.04, bits[o + 1] + bits[o + 4] * dt); bits[o + 2] += bits[o + 5] * dt; if (k === 0) bits[o + 4] -= 16 * dt; else (bits[o + 3] *= 0.94), (bits[o + 5] *= 0.94);
      // facing the camera; a spark is stretched along where it is going on the screen
      let ux = 1, uy = 0, L = bits[o + 8], S = L; if (k === 0) { const sx = bits[o + 3], sy = bits[o + 4] * c + bits[o + 5] * s, l = Math.hypot(sx, sy) || 1; (ux = sx / l), (uy = sy / l), (S = L + l * 0.028); } else if (k === 1 || k === 3) L = S = L * (1.6 - f * 0.6);
      m[0] = ux * S; m[1] = uy * c * S; m[2] = uy * s * S; m[4] = -uy * L; m[5] = ux * c * L; m[6] = ux * s * L; m[8] = 0; m[9] = s; m[10] = -c; m[12] = bits[o]; m[13] = bits[o + 1]; m[14] = bits[o + 2];
      const h = HUES[bits[o + 10]]; (k === 0 ? sparks : k === 2 ? flare : dust).put(m, h[0], h[1], h[2], k === 1 ? f * 0.38 : k === 3 ? f * 0.6 : f);
    }
    sparks.flush(); dust.flush(); flare.flush();
  }

  /* ---------- bolts: light in the caster's colour, more of it on the floor below, a wake behind ---------- */
  const orb = quad("bolt", paint.orb), pool = quad("bolt-light", paint.blob); pool.mesh.alphaIndex = 2; let wake = 0;
  const shaft = new Geo(); shaft.turned(6, [[-0.75, 0.024], [0.62, 0.028]], { c: [0.5, 0.33, 0.19] }); shaft.turned(4, [[0.6, 0.07], [0.72, 0.075], [0.95, 0.005]], { c: C.steel, metal: 0.8 }); const flying = new Crowd(shaft.mesh("flying", scene, paint.knight), 24);
  function drawBolts(world, dt, time, part, sees) {
    wake += dt; const puffs = wake > 0.022; if (puffs) wake = 0;
    for (const b of world.bolts) {
      const W = ARMS[b.weapon], hot = !!W.blast || !!W.fan, x = b.px + (b.x - b.px) * part, z = b.pz + (b.z - b.pz) * part; if (b.done || !sees(x, z)) continue;
      if (W.thrown) { m[0] = b.dz * 1.15; m[1] = 0; m[2] = -b.dx * 1.15; m[4] = b.dx * 1.15; m[5] = 0; m[6] = b.dz * 1.15; m[8] = 0; m[9] = 1.15; m[10] = 0; m[12] = x; m[13] = 1.1; m[14] = z; flying.put(m, 1, 1, 1, 1); continue; }
      const s = W.size * 2.1 * (1 + 0.07 * Math.sin(time * 40 + b.id * 2)), rgb = TEAMS[b.team].rgb, c = Math.cos(PITCH) * s, n = Math.sin(PITCH) * s;
      m[0] = s; m[1] = m[2] = m[4] = m[8] = 0; m[5] = c; m[6] = n; m[9] = n; m[10] = -c; m[12] = x; m[13] = 1.05; m[14] = z; orb.put(m, ...rgb, W.cold ? 3 : hot ? 2 : 1);
      m[0] = 1.5; m[1] = m[2] = m[4] = m[5] = 0; m[6] = 1.5; m[8] = 0; m[9] = 1; m[10] = 0; m[12] = x; m[13] = 0.06; m[14] = z; pool.put(m, ...rgb, 0.55);
      if (puffs && dt) { bit(x - b.dx * 0.2, 1.05, z - b.dz * 0.2, b.dx * 2, 0, b.dz * 2, 0.26, s * 0.55, 3, (hot || W.cold) && Math.random() < 0.5 ? (hot ? 0 : 5) : 6 + b.team); if (W.blast || Math.random() < 0.35) bit(x, 1.05, z, (Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3, 0.3, 0.05, 0, W.blast ? 0 : W.cold ? 5 : 6 + b.team); }
    }
    for (const b of world.zones) { // fire on its way down to a marked piece of ground
      const small = b.weapon === "meteor"; if ((!small && b.weapon !== "storm") || b.t < 1 || b.t > b.wind || !sees(b.x, b.z)) continue; const q = Math.min(1, (b.wind - b.t + part) / b.wind), y = 1 + (1 - q) * 15, s = (0.9 + q * 0.7) * (small ? 0.65 : 1), x = b.x + (1 - q) * 3.4, z = b.z + (1 - q) * 5, rgb = TEAMS[b.team].rgb;
      m[0] = s; m[1] = m[2] = m[4] = m[8] = 0; m[5] = Math.cos(PITCH) * s; m[6] = m[9] = Math.sin(PITCH) * s; m[10] = -Math.cos(PITCH) * s; m[12] = x; m[13] = y; m[14] = z; orb.put(m, ...rgb, 2); if (puffs && dt) bit(x, y, z, 0.6, 2, 1, 0.34, s * 0.8, 3, Math.random() < 0.7 ? 0 : 6 + b.team);
      m[0] = (1.2 + q * 3) * (small ? 0.7 : 1); m[5] = 0; m[6] = m[0]; m[9] = 1; m[10] = 0; m[12] = b.x; m[13] = 0.065; m[14] = b.z; pool.put(m, 1, 0.55, 0.15, q * 0.6);
    }
    orb.flush(); pool.flush(); flying.flush();
  }

  /* ---------- a new level: a shaft of gold that goes with whoever earned it, a ring over the floor, sparkles rising ---------- */
  const shine = quad("shaft", paint.shaft), wave = quad("wave", paint.wave), rises = []; wave.mesh.alphaIndex = 2; const GOLD = [1, 0.72, 0.12], RISE = 1.7;
  function drawRises(dt) {
    for (let i = rises.length - 1; i >= 0; i--) {
      const r = rises[i], k = knights.mind[r.who], q = (r.age += dt) / RISE; if (q >= 1 || !stage.units[r.who].alive) { rises.splice(i, 1); continue; } if (k.seen < 0.5) continue;
      const up = 1 - (1 - Math.min(1, q * 5)) ** 3, left = q < 0.45 ? 1 : 1 - (q - 0.45) / 0.55, w = 1.15 * (0.55 + 0.45 * left), h = 3.1 * up; // quads are 2 high: -1 is the floor
      m[0] = w; m[1] = m[2] = m[4] = m[6] = m[8] = m[9] = 0; m[5] = h; m[10] = 1; m[12] = k.x; m[13] = h + 0.03; m[14] = k.z; shine.put(m, ...GOLD, left * 0.8);
      const s = 0.6 + 3.2 * (1 - (1 - Math.min(1, q * 1.7)) ** 2), f = Math.max(0, 1 - q * 1.5); if (f) { m[0] = s; m[5] = 0; m[6] = s; m[9] = 1; m[10] = 0; m[12] = r.x; m[13] = 0.07; m[14] = r.z; wave.put(m, ...GOLD, f); }
      if (q < 0.6 && Math.random() < dt * 45) { const a = Math.random() * 6.28; bit(k.x + Math.sin(a) * 0.75, 0.2 + Math.random(), k.z + Math.cos(a) * 0.75, 0, 5 + Math.random() * 4, 0, 0.5 + Math.random() * 0.35, 0.07, 0, 4); }
    }
    shine.flush(); wave.flush();
  }

  const v0 = new BABYLON.Vector3(), id = BABYLON.Matrix.Identity(), out = new BABYLON.Vector3();
  return {
    engine, scene,
    show(world) { stage = world; rises.length = 0; knights?.dispose(); knights = createKnights(scene, paint, world, world.stands); snap = true; },
    /** another maze: everything the old one was made of goes */
    remap(next) { const old = new Set(arena.made); map = next; for (const x of old) x.dispose(); arena = createArena(scene, paint, map); snap = true; },
    quality(l) { level = l; scale(); },
    resize() { scale(); engine.resize(); },
    /** confirmed events only: nothing here is drawn for a swing that might have landed */
    event(e, mine, shown = true) {
      knights.event(e); if (!shown) return; const me = e.who === mine || e.whom === mine;
      if (e.type === "hit") { burst(e.x, 1.05, e.z, e.yaw, light(e) ? 16 : 26, light(e) ? 6.5 : 8.5); if (me) shake = Math.max(shake, e.whom === mine ? 0.3 : light(e) ? 0.14 : 0.26); }
      if (e.type === "block") { burst(e.x, 1.1, e.z, e.yaw + Math.PI, 12, 5, 4); if (me) shake = Math.max(shake, 0.12); }
      if (e.type === "parry") { burst(e.x, 1.15, e.z, e.yaw + Math.PI, 30, 9, 4); bit(e.x, 1.15, e.z, 0, 0, 0, 0.24, 2.6, 2, 4); if (me) shake = Math.max(shake, 0.22); }
      if (e.type === "break") { burst(e.x, 1.1, e.z, e.yaw, 24, 8, 4); puff(e.x, e.z, 5); if (me) shake = Math.max(shake, 0.32); }
      if (e.type === "defeat") { puff(e.x, e.z, 8, 0.5); if (me) shake = Math.max(shake, 0.26); }
      if (e.type === "cast" && !ARMS[e.weapon].thrown) { const t = 6 + stage.units[e.who].team; burst(e.x + Math.sin(e.yaw) * 0.8, 1.1, e.z + Math.cos(e.yaw) * 0.8, e.yaw, 6, 4, t); }
      if (e.type === "blink") { const t = 6 + stage.units[e.who].team, n = 14; for (let i = 0; i <= n; i++) { const q = i / n; bit(e.x + (e.tox - e.x) * q, 0.5 + Math.random() * 1.1, e.z + (e.toz - e.z) * q, 0, 0.6, 0, 0.25 + q * 0.25, 0.42, 3, i % 2 ? 2 : t); } bit(e.tox, 1, e.toz, 0, 0, 0, 0.2, 1.7, 2, t); }
      if (e.type === "burst" && e.weapon === "blink") { const t = 6 + stage.units[e.who].team; ring(e.x, e.z, 18, 8, 0.45, (i) => (i % 2 ? 2 : t)); bit(e.x, 0.9, e.z, 0, 0, 0, 0.2, 2.2, 2, t); return; }
      if (e.type === "brace") { bit(e.x, 1, e.z, 0, 0, 0, 0.3, 2.4, 2, 4); ring(e.x, e.z, 16, 5, 0.4, () => 4); }
      if (e.type === "burst" && e.weapon === "frost") { bit(e.x, 0.8, e.z, 0, 0, 0, 0.3, 4.4, 2, 5); ring(e.x, e.z, 30, 14, 0.6, () => 5); ring(e.x, e.z, 18, 8, 0.8, () => 5); return; }
      if (e.type === "burst" && e.weapon === "quake") { puff(e.x, e.z, 8, 0.7); ring(e.x, e.z, 14, 6, 0.6, (i) => (i % 2 ? 3 : 1)); for (let i = 0; i < 3; i++) burst(e.x, 0.3, e.z, i * 2.1, 7, 8, i % 2 ? 3 : 1); shake = Math.max(shake, me ? 0.3 : 0.2); return; }
      if (e.type === "burst" && e.weapon === "leap") { const t = 6 + stage.units[e.who].team; bit(e.x, 0.8, e.z, 0, 0, 0, 0.3, 5.5, 2, 4); ring(e.x, e.z, 30, 16, 0.8, (i) => (i % 3 ? 1 : t)); ring(e.x, e.z, 18, 9, 0.9, () => 4); for (let i = 0; i < 6; i++) burst(e.x, 0.4, e.z, i * 1.05, 9, 11, i % 2 ? 1 : 4); puff(e.x, e.z, 14, 1); shake = Math.max(shake, me ? 0.65 : 0.4); return; }
      if (e.type === "burst" && e.weapon === "meteor") { const t = 6 + stage.units[e.who].team; bit(e.x, 1, e.z, 0, 0, 0, 0.28, 3.6, 2, 0); ring(e.x, e.z, 16, 9, 0.6, (i) => (i % 3 ? 0 : t)); for (let i = 0; i < 3; i++) burst(e.x, 0.5, e.z, i * 2.1, 7, 9, 0); puff(e.x, e.z, 4, 0.6); shake = Math.max(shake, me ? 0.3 : 0.2); return; }
      if (e.type === "burst" && e.weapon === "storm") { const t = 6 + stage.units[e.who].team; bit(e.x, 1.2, e.z, 0, 0, 0, 0.34, 5.6, 2, 0); bit(e.x, 0.8, e.z, 0, 0, 0, 0.5, 3.6, 2, t); ring(e.x, e.z, 26, 13, 0.75, (i) => (i % 3 ? 0 : t)); ring(e.x, e.z, 14, 6, 0.9, () => 0); for (let i = 0; i < 5; i++) burst(e.x, 0.6, e.z, i * 1.26, 9, 11, 0); puff(e.x, e.z, 9, 0.8); shake = Math.max(shake, me ? 0.5 : 0.3); return; }
      if (e.type === "burst") { const hot = !!ARMS[e.weapon].blast, t = ARMS[e.weapon].thrown ? 1 : 6 + stage.units[e.who].team; burst(e.x, 1.05, e.z, e.yaw + Math.PI, hot ? 26 : 9, hot ? 7 : 4, t); if (e.weapon === "ice") { burst(e.x, 1.05, e.z, e.yaw + Math.PI, 14, 5, 5); ring(e.x, e.z, 10, 5, 0.4, () => 5); } if (hot) { bit(e.x, 0.9, e.z, 0, 0, 0, 0.22, 2.9, 2, 0); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28; bit(e.x, 0.35, e.z, Math.sin(a) * 9, 0.6, Math.cos(a) * 9, 0.34, 0.55, 3, i % 3 ? 0 : t); } if (me) shake = Math.max(shake, 0.12); } }
      if (e.type === "slain") puff(e.x, e.z, 5, 0.4);
      if (e.type === "level") { for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.28; bit(e.x + Math.sin(a) * 0.7, 0.2, e.z + Math.cos(a) * 0.7, Math.sin(a) * 1.4, 6 + Math.random() * 5, Math.cos(a) * 1.4, 0.5 + Math.random() * 0.4, 0.08, 0, 4); } bit(e.x, 0.8, e.z, 0, 0, 0, 0.45, 2.4, 2, 4); rises.push({ who: e.who, x: e.x, z: e.z, age: 0 }); }
      if (e.type === "take") burst(e.x, 1.2, e.z, 0, 12, 3, 4);
      if (e.type === "spawn") puff(e.x, e.z, 6, 0.5);
    },
    fanfare(team) { for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, d = Math.random() * 11; bit(Math.sin(a) * d + cx * 0.6, 2 + Math.random() * 7, Math.cos(a) * d + cz * 0.6, (Math.random() - 0.5) * 3, 3 + Math.random() * 5, (Math.random() - 0.5) * 3, 1 + Math.random() * 1.2, 0.09, 0, team === null ? 4 : i % 3 ? 6 + team : 4); } },
    /** where the pointer touches the ground */
    ground(px, py) { const s = engine.getHardwareScalingLevel(), r = scene.createPickingRay(px / s, py / s, id, camera); const k = (1.0 - r.origin.y) / r.direction.y; v0.set(r.origin.x + r.direction.x * k, 0, r.origin.z + r.direction.z * k); return v0; },
    /** a place in the world as css pixels */
    project(x, y, z) { v0.set(x, y, z); const s = engine.getHardwareScalingLevel(); BABYLON.Vector3.ProjectToRef(v0, id, scene.getTransformMatrix(), camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()), out); out.x *= s; out.y *= s; return out; },
    mind: (i) => knights.mind[i],
    /** view: { mine, aim, ax, az, sees, attract, win } */
    frame(dt, time, part, view) {
      knights.frame(dt, time, part, view.mine, view.aim, view.sees, view.spot, cx, cz, view.slip);
      const wide = engine.getRenderWidth() / engine.getRenderHeight(), hero = view.mine === null ? null : knights.mind[view.mine]; let tx, tz, td;
      if (hero) (tx = hero.x + view.ax * 2.1), (tz = hero.z + view.az * 1.7 + 0.4), (td = (wide > 1 ? 23.5 : 42 - 14 * wide) * (view.win ? 0.82 : 1) * (wide > 1.9 ? 0.9 : 1)); else (tx = wide > 1.1 ? -4.5 : 0), (tz = wide > 1.1 ? 0 : -8.5), (td = wide > 1 ? 27 : 30), (shake = 0); // behind a menu the camera stands still over the arena
      const e = snap ? 1 : 1 - Math.exp(-dt * (hero ? 7 : 0.7)); cx += (tx - cx) * e; cz += (tz - cz) * e; dist += (td - dist) * (snap ? 1 : 1 - Math.exp(-dt * 2.5)); snap = false; shake *= Math.exp(-dt * 11);
      const sx = Math.sin(time * 71) * shake, sz = Math.cos(time * 83) * shake; aim.set(cx + sx, 0.6, cz + sz); place.set(cx + sx, 0.6 + Math.sin(PITCH) * dist, cz + sz - Math.cos(PITCH) * dist); camera.position.copyFrom(place); camera.setTarget(aim);
      arena.look(hero, stage.shut, dt); drawBolts(stage, dt, time, part, view.open); drawRises(dt); drawBits(dt); paint.frame(time, camera, engine, hero ? hero.x : 0, hero ? hero.z : -99, hero ? 1 : 0); scene.render();
    },
  };
}
