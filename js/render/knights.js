/*
 * knights.js — the knights: a dozen rigid pieces each, posed on the CPU and drawn as crowds, one draw call per kind of
 * piece however many knights there are.
 *
 * A POSE IS WHERE THE HANDS AND FEET ARE. The weapon hand, the way the weapon points, the shield hand and the feet are
 * placed in the knight's own space, and the limbs reach for them (ik()). So a blade really passes where the blow lands,
 * and a shield really stands between you and it. Poses ease into each other, except the blow itself, which does not wait.
 *
 * The raiders are people too: a kettle hat and a scarf, their camp's colour on the coat, and captains a head taller in
 * looted plate. They use the same poses. Whoever is far from the picture is skipped.
 *
 * Space: +z is where the knight faces, x is their right, y is up. Matrices are Babylon's: rows are axes, the fourth is
 * the place.
 */
import { Geo, Crowd, C } from "./kit.js";
import { emblem } from "./arena.js";
import { TEAMS, TIERS, WEAPONS, ARMS, ARTS, armOf, KNIGHT, MOBS, HZ } from "../config.js";

const MAX = 32, MOB = 44, FAR = 27, L = { arm: 0.27, fore: 0.27, thigh: 0.36, shin: 0.38 }, HIP = 0.76, CHEST = 0.5;
const RED = [0.93, 0.03, 0.02]; // the ground an opponent is about to strike, and nothing else in the game
const M = () => new Float32Array(16);
function mul(o, a, b) { for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + a[r * 4 + 3] * b[12 + c]; return o; }
/** axes from a "down the limb" direction and a hint of which way is forward */
function along(o, x, y, z, dx, dy, dz, fx, fy, fz) {
  const l = Math.hypot(dx, dy, dz) || 1, yx = -dx / l, yy = -dy / l, yz = -dz / l; let xx = yy * fz - yz * fy, xy = yz * fx - yx * fz, xz = yx * fy - yy * fx; const m = Math.hypot(xx, xy, xz) || 1; (xx /= m), (xy /= m), (xz /= m);
  o[0] = xx; o[1] = xy; o[2] = xz; o[3] = 0; o[4] = yx; o[5] = yy; o[6] = yz; o[7] = 0; o[8] = xy * yz - xz * yy; o[9] = xz * yx - xx * yz; o[10] = xx * yy - xy * yx; o[11] = 0; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
}
const euler = (o, x, y, z, yaw, pitch, roll) => { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll); // roll, then pitch, then yaw
  o[0] = cr * cy + sr * sp * sy; o[1] = sr * cp; o[2] = -cr * sy + sr * sp * cy; o[3] = 0; o[4] = -sr * cy + cr * sp * sy; o[5] = cr * cp; o[6] = sr * sy + cr * sp * cy; o[7] = 0; o[8] = cp * sy; o[9] = -sp; o[10] = cp * cy; o[11] = 0; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o; };
/** two bones from a joint to a target, bending towards the pole */
const J = [0, 0, 0];
function ik(up, lo, ax, ay, az, tx, ty, tz, a, b, px, py, pz) {
  let dx = tx - ax, dy = ty - ay, dz = tz - az, d = Math.hypot(dx, dy, dz) || 1e-4; const D = Math.min(d, (a + b) * 0.995); (dx /= d), (dy /= d), (dz /= d); d = D;
  const k = (a * a - b * b + d * d) / (2 * d), s = Math.sqrt(Math.max(0, a * a - k * k)), q = px * dx + py * dy + pz * dz; let ox = px - dx * q, oy = py - dy * q, oz = pz - dz * q; const m = Math.hypot(ox, oy, oz) || 1;
  J[0] = ax + dx * k + (ox / m) * s; J[1] = ay + dy * k + (oy / m) * s; J[2] = az + dz * k + (oz / m) * s;
  along(up, ax, ay, az, J[0] - ax, J[1] - ay, J[2] - az, px, py, pz); along(lo, J[0], J[1], J[2], ax + dx * d - J[0], ay + dy * d - J[1], az + dz * d - J[2], px, py, pz);
}

/* ---------- the pieces ---------- */
const steel = (o = {}) => ({ c: C.steel, metal: 0.8, ...o }), dark = { c: C.steelDark, metal: 0.6 }, cloth = { c: C.cloth, team: 1 }, brass = { c: C.brass, metal: 0.8 };
const crown = (g, y, n, r) => { for (let i = 0; i < n; i++) g.placed(0, y, 0, (i / n) * 6.2832, () => g.plate([[-0.03, 0], [0.03, 0], [r + 0.03, 0.14], [r - 0.01, 0.32], [r * 0.35, 0.44], [r - 0.06, 0.28], [r - 0.045, 0.16]], 0, 0.05, brass)); };
const gem = (g, y, r, o) => g.turned(6, [[y - r * 1.3, 0.01], [y, r], [y + r * 1.3, 0.01]], o);
const PIECES = {
  torso(g) { // from the hips up: mail, breastplate, surcoat
    g.turned(8, [[-0.12, 0.2, 0.16], [0.08, 0.21, 0.165], [0.2, 0.25, 0.2], [0.4, 0.29, 0.21], [0.52, 0.2, 0.16]], steel()); g.turned(8, [[0.5, 0.17, 0.15], [0.6, 0.16, 0.15]], dark);
    for (const s of [1, -1]) { // the tabard, front and back, flaring over the thighs
      const z = (y) => s * (y > 0.3 ? 0.235 : y > 0.1 ? 0.225 : 0.2), P = [[-0.17, 0.5], [0.17, 0.5], [0.24, 0.34], [0.215, 0.06], [-0.215, 0.06], [-0.24, 0.34]];
      g.face(P.map(([x, y]) => [x, y, z(y)]), [0, 0.3, 0], cloth); g.loft([[[-0.215, 0.05, s * 0.2], [0.215, 0.05, s * 0.2], [0.215, 0.05, s * 0.17], [-0.215, 0.05, s * 0.17]], [[-0.26, -0.3, s * 0.27], [0.26, -0.3, s * 0.27], [0.26, -0.3, s * 0.24], [-0.26, -0.3, s * 0.24]]], cloth);
      g.box(0, -0.31, s * 0.258, 0.53, 0.05, 0.05, { c: C.trim });
    }
    g.turned(8, [[0.02, 0.245, 0.215], [0.09, 0.245, 0.215]], { c: C.leather }); g.box(0, 0.055, 0.225, 0.1, 0.1, 0.04, brass);
  },
  helm(g) { // a closed great helm: flat-topped, a ridge down the face, one dark slit, brass cross-bands, a team crest
    const o = steel({ c: [0.56, 0.585, 0.62] }), R = (y, w, d, f) => [[-w * 0.55, y, -d], [w * 0.55, y, -d], [w, y, -d * 0.45], [w, y, d * 0.35], [w * 0.45, y, d * 0.95], [0, y, d + f], [-w * 0.45, y, d * 0.95], [-w, y, d * 0.35], [-w, y, -d * 0.45]];
    g.loft([R(0, 0.185, 0.2, 0.05), R(0.2, 0.215, 0.225, 0.07), R(0.34, 0.206, 0.215, 0.06)], o); g.loft([R(0.34, 0.206, 0.215, 0.06), R(0.4, 0.195, 0.205, 0.05), R(0.49, 0.12, 0.14, 0.01)], o);
    for (const s of [1, -1]) { g.face([[s * 0.012, 0.235, 0.302], [s * 0.1, 0.235, 0.228], [s * 0.216, 0.235, 0.09], [s * 0.216, 0.3, 0.09], [s * 0.1, 0.3, 0.226], [s * 0.012, 0.3, 0.3]], [0, 0.26, 0], { c: C.black }); for (let i = 0; i < 3; i++) g.box(s * (0.06 + i * 0.035), 0.12 - i * 0.012, 0.262 - i * 0.03, 0.014, 0.07, 0.02, { c: C.black }); }
    g.loft([[[-0.02, 0.02, 0.24], [0.02, 0.02, 0.24], [0.02, 0.02, 0.27], [-0.02, 0.02, 0.27]], [[-0.022, 0.22, 0.29], [0.022, 0.22, 0.29], [0.022, 0.22, 0.315], [-0.022, 0.22, 0.315]]], brass);
    g.loft([R(0.315, 0.217, 0.226, 0.075), R(0.355, 0.214, 0.222, 0.072)], brass); g.loft([R(-0.02, 0.2, 0.215, 0.05), R(0.025, 0.2, 0.215, 0.055)], brass);
    // the crest: a stiff brush of dyed horsehair in an arc from the brow to the nape. Seen from this high it is most of what tells you whose they are
    g.loft([1.05, 0.7, 0.35, 0, -0.4, -0.8, -1.2, -1.6, -1.95].map((a, i) => { const s = Math.sin(a), c = Math.cos(a), r = 0.4 + 0.07 * Math.sin((i / 8) * 3.14), p = (w, d) => [w, 0.3 + c * d, s * d * 0.95]; return [p(-0.035, 0.17), p(0.035, 0.17), p(0.062, r), p(0, r + 0.035), p(-0.062, r)]; }), cloth);
  },
  arm(g) { g.turned(6, [[-L.arm, 0.062], [0, 0.075]], { c: C.black }); g.turned(8, [[-0.15, 0.165, 0.17], [-0.05, 0.17, 0.175]], steel()); g.turned(8, [[-0.05, 0.172, 0.177], [0.07, 0.12, 0.13], [0.11, 0.05, 0.05]], { c: C.cloth, team: 1, metal: 0.25 }); g.turned(8, [[-0.2, 0.135, 0.14], [-0.13, 0.155, 0.16]], { c: C.steelDark, metal: 0.7 }); },
  fore(g) { g.turned(6, [[-L.fore, 0.06], [0, 0.07]], { c: C.black }); g.turned(7, [[-0.24, 0.085], [-0.06, 0.12], [0.02, 0.09]], steel()); g.box(0, -L.fore - 0.02, 0.01, 0.15, 0.15, 0.165, steel({ cut: 0.03, c: [0.44, 0.46, 0.5] })); g.box(0, -L.fore + 0.07, 0, 0.18, 0.035, 0.18, brass); },
  thigh(g) { g.turned(6, [[-L.thigh, 0.075], [0, 0.1]], { c: C.black }); g.turned(7, [[-0.32, 0.1, 0.105], [-0.08, 0.125, 0.13]], steel()); },
  shin(g) { g.turned(7, [[-0.36, 0.085], [-0.2, 0.115, 0.12], [-0.02, 0.09]], steel()); g.turned(6, [[-0.07, 0.06, 0.06], [0.0, 0.11, 0.12], [0.07, 0.05, 0.06]], steel({ c: [0.6, 0.62, 0.65], z: 0.03 })); g.loft([[[-0.085, -0.43, -0.12], [0.085, -0.43, -0.12], [0.1, -0.43, 0.14], [0, -0.43, 0.24], [-0.1, -0.43, 0.14]], [[-0.075, -0.33, -0.1], [0.075, -0.33, -0.1], [0.08, -0.35, 0.1], [0, -0.38, 0.19], [-0.08, -0.35, 0.1]]], dark); },
  ribbon(g) { g.loft([[[-0.055, 0, -0.008], [0.055, 0, -0.008], [0.055, 0, 0.008], [-0.055, 0, 0.008]], [[-0.06, -0.25, -0.008], [0.06, -0.25, -0.008], [0.06, -0.25, 0.008], [-0.06, -0.25, 0.008]]], cloth); },
  sword(g) { g.turned(6, [[-0.12, 0.03], [0.1, 0.026]], { c: C.leather }); g.turned(6, [[-0.2, 0.02], [-0.16, 0.055], [-0.11, 0.03]], brass); g.box(0, 0.13, 0, 0.34, 0.055, 0.07, { ...brass, cut: 0.015 }); g.plate([[-0.058, 0.15], [0.058, 0.15], [0.05, 0.98], [0, 1.14], [-0.05, 0.98]], 0, 0.024, steel({ c: [0.66, 0.68, 0.71], metal: 1, ridge: 0.3 })); },
  axe(g) { g.turned(6, [[-0.5, 0.034], [0.98, 0.03]], { c: C.wood }); g.turned(6, [[-0.55, 0.05], [-0.47, 0.045]], brass); g.turned(6, [[0.52, 0.05], [0.56, 0.05]], brass);
    g.plate([[0.03, 0.62], [0.2, 0.6], [0.36, 0.4], [0.5, 0.62], [0.53, 0.82], [0.47, 1.05], [0.34, 1.2], [0.2, 0.96], [0.03, 0.92]], 0, 0.05, steel({ c: [0.46, 0.49, 0.53], metal: 0.95 })); g.plate([[0.36, 0.4], [0.44, 0.4], [0.57, 0.62], [0.6, 0.82], [0.54, 1.06], [0.38, 1.22], [0.34, 1.2], [0.47, 1.05], [0.53, 0.82], [0.5, 0.62]], 0, 0.02, steel({ c: [0.94, 0.96, 0.98], metal: 1 })); g.plate([[-0.03, 0.68], [-0.24, 0.74], [-0.24, 0.8], [-0.03, 0.88]], 0, 0.05, dark); g.box(0, 0.78, 0, 0.09, 0.36, 0.09, brass); },
  mace(g) { g.turned(6, [[-0.18, 0.035], [0.62, 0.032]], { c: C.wood }); g.turned(6, [[-0.23, 0.05], [-0.16, 0.04]], brass); g.turned(6, [[0.52, 0.055], [0.58, 0.05]], brass); g.turned(8, [[0.58, 0.08], [0.66, 0.17], [0.8, 0.19], [0.94, 0.15], [1.0, 0.06]], { c: C.iron, metal: 0.85 });
    for (let i = 0; i < 8; i++) for (const [y, r] of [[0.72, 0.17], [0.87, 0.15]]) { const a = ((i + (y > 0.8 ? 0.5 : 0)) / 8) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); g.loft([[[s * r - c * 0.035, y - 0.035, c * r + s * 0.035], [s * r + c * 0.035, y - 0.035, c * r - s * 0.035], [s * r, y + 0.045, c * r]], [[s * (r + 0.12), y + 0.001, c * (r + 0.12)], [s * (r + 0.12) + 0.004, y, c * (r + 0.12)], [s * (r + 0.12), y + 0.004, c * (r + 0.12)]]], steel()); } g.turned(5, [[0.98, 0.05], [1.14, 0.004]], steel()); },
  robe(g) { // a mage from the hips: a long dark robe that opens downwards, a sash, a mantle in the team's colour
    const robe = { c: C.robe }, R = (y, w, d, n = 10) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.2832 + 0.314, f = 1 + (i % 2 ? 0.07 : -0.05); return [Math.sin(a) * w * f, y, Math.cos(a) * d * f]; });
    g.loft([R(-0.64, 0.4, 0.38), R(-0.3, 0.32, 0.29), R(0.04, 0.215, 0.18), R(0.3, 0.26, 0.2), R(0.52, 0.2, 0.17)], robe); g.loft([R(-0.665, 0.415, 0.395), R(-0.585, 0.395, 0.373)], { c: C.trim, metal: 0.4 });
    for (const s of [1, -1]) g.loft([[[-0.09, 0.1, s * 0.2], [0.09, 0.1, s * 0.2], [0.09, 0.1, s * 0.17], [-0.09, 0.1, s * 0.17]], [[-0.12, -0.6, s * 0.415], [0.12, -0.6, s * 0.415], [0.12, -0.6, s * 0.38], [-0.12, -0.6, s * 0.38]]], cloth);
    g.turned(9, [[0.02, 0.235, 0.205], [0.1, 0.235, 0.205]], { c: C.leather }); g.box(0, 0.06, 0.21, 0.1, 0.1, 0.04, brass);
    g.loft([R(0.24, 0.42, 0.29), R(0.42, 0.36, 0.26), R(0.56, 0.17, 0.16)], cloth); g.loft([R(0.215, 0.43, 0.3), R(0.262, 0.418, 0.292)], { c: C.trim, metal: 0.4 });
  },
  hood(g) { // drawn forward over a plain steel face guard: somebody is in there, with a face of their own
    const H = (y, w, b, f) => [[-w * 0.5, y, -b], [w * 0.5, y, -b], [w, y, -b * 0.3], [w * 0.92, y, f * 0.6], [w * 0.5, y, f], [-w * 0.5, y, f], [-w * 0.92, y, f * 0.6], [-w, y, -b * 0.3]];
    g.loft([H(-0.06, 0.21, 0.22, 0.15), H(0.12, 0.235, 0.27, 0.17), H(0.3, 0.225, 0.29, 0.2), H(0.42, 0.15, 0.27, 0.17), H(0.47, 0.06, 0.24, 0.04)], cloth);
    g.loft([[[-0.05, 0.4, -0.2], [0.05, 0.4, -0.2], [0.05, 0.26, -0.27], [-0.05, 0.26, -0.27]], [[-0.012, 0.3, -0.44], [0.012, 0.3, -0.44], [0.012, 0.26, -0.44], [-0.012, 0.26, -0.44]]], cloth);
    g.loft([[[-0.125, -0.01, 0.13], [0.125, -0.01, 0.13], [0.125, -0.01, 0.17], [0, -0.03, 0.215], [-0.125, -0.01, 0.17]], [[-0.15, 0.27, 0.15], [0.15, 0.27, 0.15], [0.15, 0.27, 0.2], [0, 0.29, 0.245], [-0.15, 0.27, 0.2]]], steel()); g.face([[-0.12, 0.17, 0.212], [0, 0.18, 0.247], [0.12, 0.17, 0.212], [0.12, 0.215, 0.216], [0, 0.228, 0.251], [-0.12, 0.215, 0.216]], [0, 0.2, 0], { c: C.black });
    for (const s of [1, -1]) g.loft([[[s * 0.15, -0.02, 0.15], [s * 0.21, -0.02, 0.1], [s * 0.21, 0.02, 0.13], [s * 0.15, 0.02, 0.2]], [[s * 0.16, 0.28, 0.2], [s * 0.222, 0.28, 0.13], [s * 0.2, 0.33, 0.15], [s * 0.14, 0.34, 0.23]]], { c: C.trim, metal: 0.4 }); g.box(0, 0.335, 0.2, 0.3, 0.05, 0.07, { c: C.trim, metal: 0.4 });
  },
  sleeve(g) { g.turned(7, [[-L.arm, 0.1], [-0.1, 0.105], [0.05, 0.1], [0.09, 0.04]], { c: C.robe }); },
  cuff(g) { g.turned(8, [[-0.22, 0.15, 0.16], [-0.1, 0.115], [0.02, 0.095]], { c: C.robe }); g.turned(8, [[-0.24, 0.158, 0.168], [-0.19, 0.15, 0.158]], { c: C.trim, metal: 0.4 }); g.box(0, -L.fore - 0.02, 0.01, 0.11, 0.13, 0.12, { c: C.leather, cut: 0.03 }); },
  staff(g) { g.turned(6, [[-0.72, 0.03], [0.86, 0.036]], { c: C.wood }); g.turned(6, [[-0.76, 0.045], [-0.66, 0.04]], brass); g.turned(6, [[0.6, 0.05], [0.66, 0.05]], brass); crown(g, 0.86, 3, 0.15); gem(g, 1.05, 0.1, { c: C.glass, team: 0.75 }); },
  ember(g) { g.turned(6, [[-0.72, 0.034], [0.84, 0.042]], { c: [0.16, 0.12, 0.13] }); for (const y of [-0.7, 0.2, 0.62]) g.turned(6, [[y, 0.056], [y + 0.07, 0.052]], brass); crown(g, 0.84, 5, 0.21); gem(g, 1.09, 0.155, { c: C.ember }); },
  ice(g) { g.turned(6, [[-0.72, 0.034], [0.84, 0.042]], { c: [0.3, 0.42, 0.52] }); for (const y of [-0.7, 0.2, 0.62]) g.turned(6, [[y, 0.056], [y + 0.07, 0.052]], brass); crown(g, 0.84, 4, 0.18); g.turned(5, [[0.88, 0.02], [1.06, 0.13], [1.46, 0.004]], { c: C.ice }); },
  coat(g) { // a raider from the hips: a quilted coat in the camp's colour, belted, patched, a strap across it
    const coat = { c: C.cloth, team: 0.85 }, R = (y, w, d, n = 9) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.2832, f = 1 + (i % 2 ? 0.06 : -0.04); return [Math.sin(a) * w * f, y, Math.cos(a) * d * f]; });
    g.loft([R(-0.34, 0.31, 0.27), R(0.03, 0.215, 0.18), R(0.32, 0.27, 0.2), R(0.5, 0.21, 0.17), R(0.58, 0.1, 0.1)], coat); g.loft([R(-0.36, 0.32, 0.28), R(-0.29, 0.31, 0.27)], { c: [0.3, 0.22, 0.16] });
    g.turned(8, [[0.0, 0.235, 0.205], [0.08, 0.235, 0.205]], { c: C.leather }); g.box(0, 0.04, 0.21, 0.09, 0.09, 0.04, { c: C.iron, metal: 0.7 }); g.box(0.17, -0.06, 0.17, 0.14, 0.17, 0.1, { c: [0.42, 0.28, 0.17], cut: 0.03 });
    for (const s of [1, -1]) g.loft([[[-0.24, 0.42, s * 0.16], [-0.16, 0.46, s * 0.16], [-0.16, 0.46, s * 0.2], [-0.24, 0.42, s * 0.2]], [[0.15, 0.06, s * 0.2], [0.23, 0.1, s * 0.2], [0.23, 0.1, s * 0.225], [0.15, 0.06, s * 0.225]]], { c: C.leather });
  },
  kettle(g) { // a face with a scarf over the chin, under a dented iron hat
    g.turned(8, [[-0.04, 0.09], [0.04, 0.125, 0.13], [0.2, 0.145, 0.155], [0.3, 0.13, 0.14]], { c: [0.72, 0.5, 0.37] }); for (const s of [1, -1]) g.box(s * 0.055, 0.185, 0.146, 0.034, 0.024, 0.02, { c: [0.12, 0.09, 0.08] }); g.box(0, 0.15, 0.165, 0.035, 0.07, 0.04, { c: [0.66, 0.44, 0.32] });
    g.turned(8, [[-0.1, 0.19, 0.18], [0.02, 0.175, 0.18], [0.12, 0.155, 0.17]], { c: C.cloth, team: 1 });
    g.turned(10, [[0.235, 0.3, 0.31], [0.265, 0.29, 0.3], [0.285, 0.17, 0.18], [0.4, 0.145, 0.155], [0.46, 0.05, 0.055]], { c: C.steelDark, metal: 0.65 }); g.turned(8, [[0.28, 0.178, 0.188], [0.315, 0.172, 0.182]], { c: C.leather });
  },
  casque(g) { // a captain: a pointed helmet with a bar down the nose, a grey beard, a plume of the camp's colour
    g.turned(8, [[-0.04, 0.1], [0.05, 0.14, 0.14], [0.24, 0.155, 0.165]], { c: [0.7, 0.48, 0.35] }); for (const s of [1, -1]) g.box(s * 0.06, 0.185, 0.155, 0.036, 0.026, 0.02, { c: [0.12, 0.09, 0.08] });
    g.loft([[[-0.12, 0.13, 0.1], [0.12, 0.13, 0.1], [0.12, 0.13, 0.17], [-0.12, 0.13, 0.17]], [[-0.09, -0.12, 0.12], [0.09, -0.12, 0.12], [0.05, -0.14, 0.2], [-0.05, -0.14, 0.2]]], { c: [0.4, 0.38, 0.37] });
    g.turned(9, [[0.22, 0.185, 0.195], [0.34, 0.18, 0.19], [0.48, 0.1, 0.105], [0.6, 0.012]], steel()); g.turned(9, [[0.2, 0.195, 0.205], [0.26, 0.195, 0.205]], brass); g.box(0, 0.16, 0.2, 0.04, 0.2, 0.035, brass);
    g.loft([[[-0.03, 0.52, -0.02], [0.03, 0.52, -0.02], [0.03, 0.5, -0.1], [-0.03, 0.5, -0.1]], [[-0.07, 0.62, -0.16], [0.07, 0.62, -0.16], [0.07, 0.46, -0.24], [-0.07, 0.46, -0.24]], [[-0.03, 0.3, -0.36], [0.03, 0.3, -0.36], [0.03, 0.26, -0.33], [-0.03, 0.26, -0.33]]], cloth);
  },
  dummy(g) { // straw in sacking on a post, arms out, a painted target, an old helmet
    const wood = { c: C.wood }, sack = { c: [0.8, 0.66, 0.42] }, straw = { c: [0.95, 0.78, 0.33] }, rope = { c: [0.45, 0.3, 0.16] }, ring = (r, n = 12) => Array.from({ length: n }, (_, i) => [Math.sin((i / n) * 6.2832) * r, 1.12 + Math.cos((i / n) * 6.2832) * r]);
    g.box(0, 0.05, 0, 1, 0.1, 0.16, wood); g.box(0, 0.05, 0, 0.16, 0.1, 1, wood); g.turned(6, [[0.05, 0.07], [1.75, 0.06]], wood); g.box(0, 1.34, 0, 1.5, 0.1, 0.1, wood);
    g.turned(9, [[0.66, 0.2], [0.8, 0.31, 0.27], [1.12, 0.35, 0.3], [1.4, 0.29, 0.25], [1.5, 0.12]], sack); for (const y of [0.83, 1.37]) g.turned(9, [[y, 0.325, 0.285], [y + 0.05, 0.325, 0.285]], rope);
    for (const s of [1, -1]) { g.placed(s * 0.52, 1.34, 0, 0, () => g.loft([-0.24, 0.2].map((x) => Array.from({ length: 6 }, (_, i) => [s * x, Math.sin(i * 1.0472) * 0.115, Math.cos(i * 1.0472) * 0.115])), sack)); for (let i = 0; i < 6; i++) g.box(s * 0.8, 1.34 + Math.sin(i * 1.05) * 0.07, Math.cos(i * 1.05) * 0.07, 0.2, 0.035, 0.035, straw); }
    for (let i = 0; i < 9; i++) g.box(Math.sin(i * 0.7) * 0.19, 0.6, Math.cos(i * 0.7) * 0.17, 0.05, 0.2, 0.05, straw);
    for (const [r, z, c] of [[0.24, 0.315, [0.95, 0.92, 0.84]], [0.165, 0.325, [0.86, 0.2, 0.14]], [0.085, 0.335, [1, 0.82, 0.2]]]) for (const s of [1, -1]) g.face(ring(r).map(([x, y]) => [x, y, s * z]), [0, 1.12, 0], { c });
    g.turned(9, [[1.52, 0.13], [1.62, 0.2, 0.2], [1.8, 0.2, 0.2], [1.95, 0.1]], sack); g.turned(10, [[1.78, 0.31], [1.81, 0.3], [1.83, 0.21], [1.94, 0.18], [2.03, 0.05]], { c: C.steelDark, metal: 0.65 });
  },
  striker(g) { // a post on an iron-shod cross, with the works in an open cage: it goes nowhere
    const wood = { c: C.wood }, iron = { c: C.iron, metal: 0.8 }, red = { c: [0.8, 0.16, 0.1] }, cream = { c: [0.95, 0.88, 0.7] };
    for (const a of [0.785, 2.356]) g.placed(0, 0, 0, a, () => { g.box(0, 0.09, 0, 1.5, 0.18, 0.2, { ...wood, cut: 0.03 }); for (const s of [1, -1]) g.box(s * 0.68, 0.1, 0, 0.2, 0.22, 0.24, { ...iron, cut: 0.03 }); });
    g.turned(8, [[0.12, 0.3], [0.3, 0.24], [0.42, 0.21], [0.82, 0.19]], wood); for (const [y, c] of [[0.3, red], [0.44, cream], [0.58, red]]) g.turned(8, [[y, 0.245 - y * 0.05], [y + 0.12, 0.24 - y * 0.05]], c);
    g.turned(10, [[0.8, 0.3], [0.88, 0.34], [0.93, 0.3]], iron); g.turned(8, [[0.9, 0.1], [1.5, 0.1]], iron); g.turned(10, [[1.28, 0.34], [1.34, 0.34], [1.52, 0.2], [1.62, 0.06]], brass); g.turned(8, [[1.58, 0.05], [1.68, 0.09], [1.78, 0.02]], red);
    for (let i = 0; i < 4; i++) g.placed(0, 0, 0, i * 1.571 + 0.785, () => g.box(0, 1.1, 0.27, 0.05, 0.4, 0.05, brass));
  },
  boom(g) { // the arm of it, out along +z, a counterweight behind
    const iron = { c: C.iron, metal: 0.8 }; g.turned(10, [[-0.09, 0.2], [0.09, 0.2]], brass); g.box(0, 0, 0.12, 0.12, 0.12, 0.92, { c: C.wood, cut: 0.02 }); for (const z of [0.3, 0.52]) g.box(0, 0, z, 0.17, 0.17, 0.08, iron); g.box(0, 0, -0.42, 0.3, 0.3, 0.26, { ...iron, cut: 0.06 });
    for (let i = 0; i < 10; i++) { const a = i * 0.6283; g.box(Math.sin(a) * 0.22, 0, Math.cos(a) * 0.22, 0.05, 0.08, 0.05, brass); }
  },
  caster(g) { // a gun carriage for staffs: two cheeks, a cross-bed and a stone foot with a ring of brass
    const wood = { c: C.wood }, iron = { c: C.iron, metal: 0.8 }; g.turned(8, [[0, 0.72], [0.14, 0.7], [0.2, 0.6]], { c: C.stone }); g.turned(12, [[0.18, 0.52], [0.25, 0.5]], brass); g.turned(8, [[0.2, 0.24], [0.5, 0.17], [0.62, 0.26]], iron);
    for (const s of [1, -1]) { g.loft([[[s * 0.3, 0.55, -0.26], [s * 0.42, 0.55, -0.26], [s * 0.42, 0.55, 0.26], [s * 0.3, 0.55, 0.26]], [[s * 0.42, 1.2, -0.12], [s * 0.52, 1.2, -0.12], [s * 0.52, 1.2, 0.12], [s * 0.42, 1.2, 0.12]]], wood); g.box(s * 0.48, 1.18, 0, 0.12, 0.2, 0.28, { ...brass, cut: 0.03 }); } g.box(0, 0.6, 0, 0.86, 0.1, 0.5, { ...wood, cut: 0.02 });
  },
  drum(g) { // three staffs go through it, and it turns to the next
    const N = 12, ring = (r, z) => Array.from({ length: N }, (_, i) => [Math.sin((i / N) * 6.2832) * r, Math.cos((i / N) * 6.2832) * r, z]);
    for (const [z, r] of [[-0.3, 0.34], [0.22, 0.38]]) g.loft([ring(r - 0.03, z), ring(r, z + 0.02), ring(r, z + 0.1), ring(r - 0.03, z + 0.12)], brass); g.loft([ring(0.26, -0.24), ring(0.3, 0.26)], { c: [0.36, 0.12, 0.1] }); g.loft([ring(0.12, 0.32), ring(0.09, 0.42), ring(0.02, 0.48)], { c: C.iron, metal: 0.8 });
  },
  rag(g) { g.turned(7, [[-L.arm, 0.078], [-0.1, 0.092], [0.05, 0.1], [0.09, 0.04]], { c: C.cloth, team: 0.75 }); },
  wrist(g) { g.turned(7, [[-0.2, 0.07], [0.02, 0.085]], { c: [0.45, 0.36, 0.26] }); for (const y of [-0.17, -0.09]) g.turned(6, [[y - 0.02, 0.082], [y + 0.02, 0.085]], { c: C.leather }); g.box(0, -L.fore - 0.01, 0.01, 0.1, 0.12, 0.11, { c: [0.7, 0.49, 0.36], cut: 0.03 }); },
  hose(g) { g.turned(7, [[-L.thigh, 0.08], [-0.05, 0.12, 0.125], [0.02, 0.1]], { c: [0.33, 0.29, 0.25] }); },
  boot(g) { g.turned(7, [[-0.34, 0.085], [-0.16, 0.11, 0.115], [-0.1, 0.1], [0, 0.08]], { c: C.leather }); g.loft([[[-0.08, -0.43, -0.11], [0.08, -0.43, -0.11], [0.085, -0.43, 0.2], [-0.085, -0.43, 0.2]], [[-0.075, -0.32, -0.1], [0.075, -0.32, -0.1], [0.06, -0.36, 0.17], [-0.06, -0.36, 0.17]]], { c: [0.2, 0.13, 0.09] }); },
  cudgel(g) { g.turned(6, [[-0.14, 0.032], [0.2, 0.036], [0.5, 0.062], [0.74, 0.075], [0.8, 0.04]], { c: C.wood }); for (const y of [0.46, 0.66]) g.turned(6, [[y, 0.078], [y + 0.055, 0.084]], { c: C.iron, metal: 0.8 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; g.box(Math.sin(a) * 0.09, 0.59, Math.cos(a) * 0.09, 0.03, 0.03, 0.03, { c: C.steel, metal: 0.8 }); } },
  javelin(g) { g.turned(6, [[-0.75, 0.018], [0.62, 0.022]], { c: [0.5, 0.33, 0.19] }); g.plate([[-0.045, 0.62], [0.045, 0.62], [0.06, 0.72], [0, 0.92], [-0.06, 0.72]], 0, 0.02, steel({ ridge: 0.3 })); g.turned(6, [[0.52, 0.03], [0.63, 0.034]], { c: C.cloth, team: 1 }); },
  maul(g) { g.turned(6, [[-0.5, 0.036], [0.95, 0.036]], { c: C.wood }); g.turned(6, [[-0.55, 0.05], [-0.46, 0.05]], brass); g.box(0, 0.92, 0, 0.26, 0.28, 0.56, { c: C.iron, metal: 0.8, cut: 0.04 }); for (const s of [1, -1]) g.box(0, 0.92, s * 0.27, 0.3, 0.32, 0.08, { ...brass, cut: 0.02 }); },
  shield(g) { // a round shield, dished, standing in the xy plane and facing +z
    const N = 14, ring = (r, z) => Array.from({ length: N }, (_, i) => [Math.sin((i / N) * 6.2832) * r, Math.cos((i / N) * 6.2832) * r, z]);
    g.loft([ring(0.44, 0), ring(0.46, 0.03), ring(0.42, 0.07), ring(0.36, 0.075)], steel({ caps: false })); g.loft([ring(0.36, 0.07), ring(0.14, 0.115)], { ...cloth, caps: false }); g.loft([ring(0.14, 0.11), ring(0.12, 0.16), ring(0.05, 0.19)], brass); g.face(ring(0.44, 0), [0, 0, 1], { c: C.wood });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.2832; g.box(Math.sin(a) * 0.39, Math.cos(a) * 0.39, 0.085, 0.045, 0.045, 0.03, brass); }
  },
};
const BADGES = [[0.17], [0.17], [0.13]];

export function createKnights(scene, paint, world, stands) {
  const crowd = {}; const many = { arm: 2, fore: 2, thigh: 2, shin: 2, ribbon: 6, sword: 2, axe: 2, mace: 2, shield: 2, sleeve: 2, cuff: 2, staff: 2, ember: 2, ice: 2, rag: 2, wrist: 2, hose: 2, boot: 2 }, camp = new Set(["dummy", "coat", "kettle", "casque", "rag", "wrist", "hose", "boot", "cudgel", "javelin", "maul"]);
  for (const [k, f] of Object.entries(PIECES)) { const g = new Geo(); f(g); crowd[k] = new Crowd(g.mesh(k, scene, paint.knight), (camp.has(k) ? MOB : MAX) * (many[k] ?? 1)); }
  const badge = TEAMS.map((t) => { const g = new Geo(); emblem(g, t.shape, 0, 0, 0, 1, {}); return new Crowd(g.mesh(`badge-${t.shape}`, scene, paint.knight), MAX * 3); });
  const quad = (name, mat, max, flat) => { const m = new BABYLON.Mesh(name, scene), v = new BABYLON.VertexData(); v.positions = flat ? [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1] : [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]; v.uvs = [0, 0, 1, 0, 1, 1, 0, 1]; v.indices = [0, 1, 2, 0, 2, 3]; v.applyToMesh(m); m.material = mat; m.isPickable = false; return new Crowd(m, max); };
  const shade = quad("shade", paint.blob, (MAX + MOB) * 2 + stands.length, true), halo = quad("halo", paint.halo, stands.length * 2 + MAX * 2 + MOB, false), mark = quad("mark", paint.ring, 1, true); mark.mesh.alphaIndex = 2; shade.mesh.alphaIndex = 1;
  // the cut of each weapon as a sheet of light, and (for the heavy ones) the ground it is about to cover
  const sweeps = {}; for (const [k, W] of Object.entries(ARMS)) { if (k === "blink" || k === "brace") continue; const round = !!W.r, straight = !round && (W.dash || (W.speed && !W.fan)); const m = new BABYLON.Mesh(`sweep-${k}`, scene), v = new BABYLON.VertexData(), P = [], U = [], I = [], N = round || W.fan || W.reach > 2.5 ? 40 : 18, r0 = round ? 0.02 : 0.55, r1 = round ? W.r : W.speed ? 7 : W.dash ? 5.6 : W.reach + 0.25;
    // whole numbers riding on uv tell the shader its size, so the red rim is as wide on a sword's cut as on an earthquake: .x how deep in tenths of a metre, twice, +1 if straight; .y half metres along the edge, or tenths across a straight one
    const teeth = Math.round(straight ? (W.dash ? 2.1 : 2 * W.size * 1.5) * 10 : ((round ? 6.2832 : W.arc ?? 0) * r1) / 0.5), deep = Math.round((r1 - r0) * 10) * 2 + (straight ? 1 : 0);
    for (let i = 0; i <= N; i++) { const a = W.dash ? 0 : (round ? 6.2832 : W.arc ?? 0) * (0.5 - i / N) * -1, lane = W.speed && !W.fan ? (i / N - 0.5) * 2 * W.size * 1.5 : W.dash ? (i / N - 0.5) * 2.1 : 0; for (const [j, r] of [r0, r1].entries()) { P.push(lane + Math.sin(a) * r, 0, Math.cos(a) * r); U.push((1 - i / N) * 0.998 + 0.001 + deep, j * 0.998 + 0.001 + teeth); } if (i < N) I.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); } v.positions = P; v.uvs = U; v.indices = I; v.applyToMesh(m); m.material = paint.sweep; m.isPickable = false; m.alphaIndex = 3; sweeps[k] = new Crowd(m, W.delay ? MAX * 4 : MAX * 2 + MOB); }

  const mind = world.units.map(() => ({ x: 0, z: 0, yaw: 0, phase: Math.random() * 6, run: 0, mx: 0, mz: 1, h: [0.34, 0.85, 0.2], d: [0.2, 0.7, 0.7], s: [-0.34, 0.95, 0.15], sf: [-0.5, 0, 0.85], twist: 0, lean: 0, low: 0, kneel: 0, fade: 0, seen: 1, flash: 0, wob: 0, tail: [], swing: null, dead: 0 }));
  const root = M(), body = M(), head = M(), A = M(), B = M(), P = M(), Q = M(), I = M(); I[0] = I[5] = I[10] = I[15] = 1;
  const ease3 = (v, a, b, c, e) => { v[0] += (a - v[0]) * e; v[1] += (b - v[1]) * e; v[2] += (c - v[2]) * e; };
  const turnTo = (a, b, e) => { let d = (b - a) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; return a + d * e; };

  function pose(k, m, dt, tickPart) {
    if (MOBS[k.kind]?.fixed) { // the arm is wound back and let go; the drum turns a staff to the top
      const W = armOf(k), p = k.state === "none" ? 1 : Math.min(1, Math.max(0, 1 - (k.t - tickPart) / (k.state === "windup" ? k.wind : k.state === "stagger" ? KNIGHT.parried : W[k.state] ?? 1))), half = (W.arc ?? 0) / 2, slow = 1 - Math.exp(-dt * 9);
      const a = k.kind === "caster" ? ((k.look ?? 0) * 6.2832) / 3 : k.state === "windup" ? half * (0.35 + 0.8 * p) : k.state === "active" ? half - W.arc * p : k.state === "recover" ? -half * (1 - p) : k.state === "stagger" ? 2.4 * (1 - p) * Math.cos(p * 14) : 0;
      m.whirl = 0; m.twist = k.kind === "caster" ? turnTo(m.twist, a, slow * 1.6 > 1 ? 1 : slow * 1.6) : k.state === "active" ? a : m.twist + (a - m.twist) * (1 - Math.exp(-dt * 22)); m.low += ((k.state === "windup" ? -0.14 * p : k.state === "active" ? 0.3 : 0) - m.low) * (k.state === "active" ? 1 : slow); m.kneel += ((k.alive ? 0 : 1) - m.kneel) * slow; return;
    }
    const W = armOf(k), fast = 1 - Math.exp(-dt * 22), soft = 1 - Math.exp(-dt * 11); let h, d, s, sf, twist = 0, lean = m.run * 0.16, low = 0, e = soft;
    const two = k.weapon === "axe" || k.weapon === "maul", over = k.weapon === "mace" || k.weapon === "maul", bob = Math.sin(m.phase * 2) * 0.03 * m.run;
    // at rest and on the run
    if (two) (h = [0.24, 0.92 + bob, 0.24]), (d = [-0.62, 0.72, 0.12]); else (h = [0.37, 0.84 + bob, 0.16 - m.run * 0.05]), (d = [0.12, 0.66, 0.74 - m.run * 0.5]);
    s = k.shield ? [-0.36, 0.98 + bob, 0.16] : [-0.36, 0.84 - bob, 0.1 + Math.sin(m.phase) * 0.2 * m.run]; sf = [-0.62, 0.05, 0.78];
    if (k.up) { // braced
      low = 0.1; lean = 0.1; e = fast; if (k.shield) (s = [-0.06, 1.08, 0.42]), (sf = [0.05, 0.08, 1]), (h = [0.42, 0.95, 0.02]), (d = [0.25, 0.85, 0.35]); else (h = [0.28, 1.02, 0.42]), (d = [-0.94, 0.34, 0.1]);
    }
    m.whirl = 0; m.air = 0;
    if (k.using === "whirl") { // drawn back low, then once round with everything behind it
      const p = Math.min(1, Math.max(0, 1 - (k.t - tickPart) / (k.state === "windup" ? k.wind : W[k.state]))); e = k.state === "active" ? 1 : fast; low = 0.17; lean = 0.1;
      if (k.state === "windup") (twist = 0.75 * p), (h = [0.5, 0.95, -0.12]), (d = [0.8, 0.12, -0.55]); else (h = [0.5, 1, 0.2]), (d = [0.97, 0.08, 0.25]), (twist = k.state === "active" ? 0.2 : 0.2 * (1 - p)); if (k.state === "active") m.whirl = -6.2832 * p; s = k.shield ? [-0.4, 1.02, 0.1] : [-0.5, 0.95, -0.1];
    } else if (k.using === "charge") { // behind the shoulder
      e = fast; low = k.state === "windup" ? 0.2 : 0.1; lean = k.state === "windup" ? 0.05 : 0.5; h = k.state === "windup" ? [0.4, 0.8, -0.2] : [0.3, 0.98, 0.42]; d = [0, 0.12, 1]; s = [-0.08, 1.08, 0.44]; sf = [0.05, 0.08, 1];
    } else if (k.using === "quake" || k.using === "leap") { // high over the head, and down into the ground
      const p = Math.min(1, Math.max(0, 1 - (k.t - tickPart) / (k.state === "windup" ? k.wind : W[k.state]))), jump = k.using === "leap", up = k.state === "windup" || (jump && k.state === "active" && p < 0.8); e = fast;
      if (jump && k.state === "active") m.air = 4 * W.leap * p * (1 - p);
      h = up ? [0.2, 1.5, -0.05] : [0.12, 0.62, 0.5]; d = up ? [0.05, 0.6, -0.8] : [0, -0.5, 0.85]; s = up ? [-0.3, 1.25, 0.25] : [-0.3, 0.7, 0.4]; lean = up ? -0.15 : 0.45; low = k.state === "windup" ? (jump ? 0.3 * p : 0.05) : up ? 0 : 0.26;
    } else if (k.using === "storm" || k.using === "meteor" || k.using === "frost") { // the staff held up in both hands, then brought down
      const up = k.state === "windup"; e = fast; h = up ? [0.22, 1.42, 0.2] : [0.16, 0.9, 0.5]; d = up ? [0, 1, 0.05] : [0, 0.6, 0.8]; s = up ? [-0.22, 1.4, 0.2] : [-0.2, 0.95, 0.4]; lean = up ? -0.12 : 0.3; low = up ? 0 : 0.12;
    } else if (W.speed) { // a staff stands beside you, is drawn back, and is thrust at whoever is to have it
      if (!k.up) (h = [0.4, 0.98 + bob, 0.2]), (d = [0.06, 0.97, 0.12 + m.run * 0.25]);
      const total = k.state === "windup" ? k.wind : 1, p = Math.min(1, Math.max(0, 1 - (k.t - tickPart) / total));
      if (k.state === "windup") (h = [0.32, 1.12 + p * 0.12, 0.02 - p * 0.12]), (d = [0.02, 0.9, 0.35 - p * 0.55]), (s = [-0.26, 1.15, 0.42]), (lean = -0.1 * p), (e = fast);
      if (k.state === "active" || (k.state === "recover" && k.t > W.recover - 6)) (h = [0.2, 1.1, 0.46]), (d = [-0.05, 0.42, 0.9]), (s = [-0.4, 0.95, -0.05]), (lean = 0.24), (low = 0.06), (e = k.state === "active" ? 1 : fast);
    } else if (k.state === "windup" || k.state === "active" || k.state === "recover") {
      const total = k.state === "windup" ? k.wind : W[k.state], p = Math.min(1, Math.max(0, 1 - (k.t - tickPart) / total)), half = W.arc / 2; e = fast;
      if (over) { // over the shoulder and down
        if (k.state === "windup") (h = [0.26, 1.2 + p * 0.38, -0.06 - p * 0.1]), (d = [0.1, 0.75, -0.65]), (lean = -0.16 * p), (low = -0.03);
        else { const q = k.state === "active" ? p : 1, a = 0.4 + q * 1.75; (h = [0.14, 1.1 + Math.cos(a) * 0.4, 0.12 + Math.sin(a) * 0.42]), (d = [0, Math.cos(a + 0.5), Math.sin(a + 0.5)]), (lean = 0.34), (low = 0.12); if (k.state === "active") e = 1; }
      } else { // round: right to left, and an axe goes with the whole body behind it
        const wide = two ? 0.62 : 0.85, a = k.state === "windup" ? half * (0.6 + 0.55 * p) : k.state === "active" ? half - W.arc * p : -half * (1 - p * 0.25), y = two ? 0.98 : 1.04 + (k.state === "windup" ? 0.1 * p : -0.08 * p);
        twist = a * (two ? 0.55 : 0.3); const b = a - twist, hb = b * wide; (h = [Math.sin(hb) * 0.42 + 0.1, y, Math.cos(hb) * 0.42 + 0.02]), (d = [Math.sin(b), two ? 0.12 : 0.18, Math.cos(b)]); lean = 0.14; low = two ? 0.14 : 0.07; if (k.state === "active") e = 1;
      }
    }
    if (k.state === "stagger") { const wob = Math.sin(world.tick * 0.7) * 0.1; (h = [0.5, 0.72, -0.1]), (d = [0.5, -0.1, 0.4]), (s = [-0.55, 0.75, -0.1]), (lean = -0.28 + wob), (twist = wob), (low = 0.12), (e = fast); }
    if (k.state === "flinch") (lean = -0.24), (e = fast);
    if (!k.alive) (h = [0.32, 0.62, 0.34]), (d = [0.1, -0.75, 0.65]), (s = [-0.3, 0.62, 0.3]), (lean = 0.42), (e = soft);
    ease3(m.h, ...h, e); ease3(m.d, ...d, e); ease3(m.s, ...s, e); ease3(m.sf, ...sf, e); m.twist += (twist - m.twist) * e; m.lean += (lean - m.lean) * soft; m.low += (low - m.low) * soft; m.kneel += ((k.alive ? 0 : 1) - m.kneel) * (1 - Math.exp(-dt * 9));
  }

  const grown = M();
  /** one of the two machines in the training ground. m.twist: the swing of the arm, or how far the drum has turned; m.low: the recoil */
  function works(k, m, alpha) {
    const [r, g, b] = TEAMS[1].rgb, t = alpha >= 1 ? 1 + m.flash * 0.6 : alpha, rock = m.wob * 0.06 * Math.sin(m.wob * 40), big = (x) => { for (let i = 0; i < 16; i++) grown[i] = i % 4 < 3 ? x[i] * 1.3 : x[i]; grown[12] -= m.x * 0.3; grown[14] -= m.z * 0.3; return grown; }, put = (c, x) => c.put(big(x), r, g, b, t); euler(root, m.x, 0, m.z, k.home.yaw, rock - m.kneel * 1.2, 0);
    if (k.kind === "striker") { put(crowd.striker, root); euler(P, m.x, 1.08, m.z, m.yaw + m.twist, 0, 0); put(crowd.boom, P); const sx = P[8], sz = P[10]; along(Q, m.x + sx * 0.62, 1.08, m.z + sz * 0.62, -sx, 0, -sz, 0, 1, 0.01); put(crowd[k.weapon], Q); }
    else {
      euler(root, m.x, 0, m.z, m.yaw, rock - m.kneel * 1.2, 0); put(crowd.caster, root); euler(P, 0, 1.2, m.low, 0, -0.55, m.twist); mul(body, P, root); put(crowd.drum, body);
      MOBS.caster.arms.forEach((name, i) => { const a = -(i / 3) * 6.2832, x = Math.sin(a) * 0.21, y = Math.cos(a) * 0.21; A.fill(0); A[0] = A[6] = 0.86; A[9] = -0.86; A[12] = x; A[13] = y; A[14] = 0.05; A[15] = 1; mul(Q, A, body); put(crowd[name], Q); if (name === k.weapon && k.alive) A.set(grown), glow(A, k, m, t); });
    }
    euler(P, m.x + 0.34, 0.03, m.z - 0.3, 0.85 + Math.PI / 2, 0, 0); for (let i = 0; i < 12; i++) if (i % 4 < 3) P[i] *= 1.6; shade.put(P, 0.05, 0.07, 0.16, 0.55 * Math.min(1, alpha));
  }
  function draw(k, m, team, alpha, time) {
    if (MOBS[k.kind]?.fixed) return works(k, m, alpha);
    if (k.kind === "dummy") { euler(P, m.x, 0, m.z, m.yaw, -m.kneel * 1.35 - m.wob * 0.42 * Math.cos(m.wob * 22), m.wob * 0.12 * Math.sin(m.wob * 25)); crowd.dummy.put(P, 1, 1, 1, alpha >= 1 ? 1 + m.flash : alpha); euler(P, m.x + 0.3, 0.03, m.z - 0.27, 0.85 + Math.PI / 2, 0, 0); shade.put(P, 0.05, 0.07, 0.16, 0.5 * Math.min(1, alpha)); return; } // it rocks when struck, and is thrown on its back
    const mage = k.role === "mage", boss = k.kind === "captain", low = !!k.kind && !boss, [r, g, b] = team.rgb, t = alpha >= 1 ? 1 + m.flash : alpha, size = k.size ?? 1, hipY = HIP - m.low - m.kneel * 0.32 + Math.abs(Math.cos(m.phase)) * 0.05 * m.run + (m.air ?? 0);
    // a captain is simply larger: every piece is grown about the ground between the feet
    const put = size === 1 ? (c, x) => c.put(x, r, g, b, t) : (c, x) => { for (let i = 0; i < 16; i++) grown[i] = i % 4 < 3 ? x[i] * size : x[i]; grown[12] += m.x * (1 - size); grown[14] += m.z * (1 - size); c.put(grown, r, g, b, t); };
    euler(root, m.x, 0, m.z, m.yaw, 0, 0); euler(P, 0, hipY, 0, m.twist, m.lean, 0); mul(body, P, root); put(k.kind ? crowd.coat : mage ? crowd.robe : crowd.torso, body);
    euler(P, 0, CHEST + 0.05, 0.02, -m.twist * 0.7, -m.lean * 0.55 + m.kneel * 0.5, 0); for (let i = 0; i < 12; i++) if (i % 4 < 3) P[i] *= 1.1; mul(head, P, body); put(boss ? crowd.casque : low ? crowd.kettle : mage ? crowd.hood : crowd.helm, head);
    // badges: chest and back carry the shape, so the front and the rear read alike
    if (!k.kind) for (const [z, y] of [[0.245, 0.29], [-0.245, 0.3]]) { euler(P, 0, mage ? y + 0.03 : y, mage ? z * 1.24 : z, z > 0 ? Math.PI : 0, 0, 0); for (let i = 0; i < 12; i++) if (i % 4 < 3) P[i] *= 0.15; mul(Q, P, body); badge[team.id].put(Q, 1, 1, 1, t); }
    // the hands are placed in root space, turned with the twist
    const c = Math.cos(m.twist), s = Math.sin(m.twist), dy = hipY - HIP, tx = (v) => v[0] * c + v[2] * s, tz = (v) => -v[0] * s + v[2] * c, lz = Math.sin(m.lean) * 0.4;
    const hx = tx(m.h), hy = m.h[1] + dy, hz = tz(m.h) + lz, wx = tx(m.d), wy = m.d[1], wz = tz(m.d), wl = Math.hypot(wx, wy, wz) || 1, two = (k.weapon === "axe" || k.weapon === "maul") && k.alive, over = k.weapon === "mace" || k.weapon === "maul";
    let ox = tx(m.s), oy = m.s[1] + dy, oz = tz(m.s) + lz; if (two) (ox = hx - (wx / wl) * 0.36), (oy = hy - (wy / wl) * 0.36), (oz = hz - (wz / wl) * 0.36);
    const sho = (x) => { const y = CHEST - 0.06; return [x * body[0] + y * body[4] + body[12], x * body[1] + y * body[5] + body[13], x * body[2] + y * body[6] + body[14]]; };
    const cy = Math.cos(m.yaw), sy = Math.sin(m.yaw), wX = (x, z) => m.x + x * cy + z * sy, wZ = (x, z) => m.z - x * sy + z * cy, dX = (x, z) => x * cy + z * sy, dZ = (x, z) => -x * sy + z * cy;
    for (const [side, x, y, z] of [[1, hx, hy, hz], [-1, ox, oy, oz]]) { const S = sho(side * 0.31); ik(A, B, S[0], S[1], S[2], wX(x, z), y, wZ(x, z), L.arm, L.fore, dX(side * 0.75, -0.6), -0.55, dZ(side * 0.75, -0.6)); put(low ? crowd.rag : mage ? crowd.sleeve : crowd.arm, A); put(low ? crowd.wrist : mage ? crowd.cuff : crowd.fore, B); if (side === 1) { A[12] = B[12] - B[4] * (L.fore + 0.02); A[13] = B[13] - B[5] * (L.fore + 0.02); A[14] = B[14] - B[6] * (L.fore + 0.02); along(P, A[12], A[13], A[14], -dX(wx, wz), -wy, -dZ(wx, wz), 0, over ? 0.2 : 1, 0.01); if (over) along(P, A[12], A[13], A[14], -dX(wx, wz), -wy, -dZ(wx, wz), dX(0, 1), 0.3, dZ(0, 1)); put(crowd[k.weapon], P); if (WEAPONS[k.weapon].speed && !k.kind && k.alive) glow(P, k, m, t); }
      else if (k.shield) { const fx = dX(tx(m.sf), tz(m.sf)), fz = dZ(tx(m.sf), tz(m.sf)), px = B[12] - B[4] * L.fore, py = B[13] - B[5] * L.fore, pz = B[14] - B[6] * L.fore; along(P, px + fx * 0.09, py, pz + fz * 0.09, 0, -1, 0, fx, m.sf[1], fz); put(crowd.shield, P); euler(Q, 0, 0, 0.2, Math.PI, 0, 0); for (let i = 0; i < 12; i++) if (i % 4 < 3) Q[i] *= 0.24; mul(A, Q, P); badge[team.id].put(A, 1, 1, 1, t); } }
    // feet: a stride along the way the knight is actually moving, whichever way they face
    for (const side of [1, -1]) {
      const ph = m.phase + (side > 0 ? 0 : Math.PI), st = Math.sin(ph) * 0.34 * m.run, up = Math.max(0, Math.cos(ph)) * 0.24 * m.run, brace = (1 - m.run) * (0.05 + m.low * 1.1), back = m.kneel * (side > 0 ? 0.32 : -0.16);
      const fx = side * (0.14 + brace * 0.5) + m.mx * st, fz = m.mz * st - side * brace * 0.8 - back, hX = side * 0.12; ik(A, B, wX(hX, 0), hipY - 0.02, wZ(hX, 0), wX(fx, fz), 0.42 + up - m.kneel * (side > 0 ? 0.26 : 0) - 0.36 + (m.air ?? 0), wZ(fx, fz), L.thigh, L.shin, dX(side * 0.12, 1), 0.1, dZ(side * 0.12, 1)); if (!mage) put(low ? crowd.hose : crowd.thigh, A); put(low ? crowd.boot : crowd.shin, B);
    }
    // two streamers from the back of the helm, each a short chain that lags behind
    const ax = head[12] + head[4] * 0.42 - head[8] * 0.22, ay = head[13] + head[5] * 0.42 - head[9] * 0.22, az = head[14] + head[6] * 0.42 - head[10] * 0.22;
    for (let q = 0; q < (mage || k.kind ? 0 : 2); q++) { let px = ax, py = ay - q * 0.05, pz = az; for (let i = 0; i < 3; i++) { const n = m.tail[q * 3 + i] ?? (m.tail[q * 3 + i] = [px, py - 0.2, pz]), w = time * 6 + i * 1.1 + q * 2 + k.id; let vx = n[0] + Math.sin(w) * 0.012 * (1 + m.run * 1.5) - px, vy = n[1] - 0.05 * (1 - m.run * 0.75) + Math.cos(w * 1.3) * 0.008 - py, vz = n[2] + Math.cos(w * 0.9) * 0.012 - pz; const l = Math.hypot(vx, vy, vz) || 1; (vx *= 0.24 / l), (vy *= 0.24 / l), (vz *= 0.24 / l); along(P, px, py, pz, vx, vy, vz, dX(q ? 0.4 : -0.4, -1), 0.3, dZ(q ? 0.4 : -0.4, -1)); put(crowd.ribbon, P); (px += vx), (py += vy), (pz += vz); n[0] = px; n[1] = py; n[2] = pz; } }
    euler(P, m.x + 0.34, 0.03, m.z - 0.3, 0.85 + Math.PI / 2, 0, 0); for (let i = 0; i < 3; i++) (P[i] *= 0.95), (P[8 + i] *= 0.5); shade.put(P, 0.05, 0.07, 0.16, 0.5 * Math.min(1, alpha)); euler(P, m.x, 0.035, m.z, 0, 0, 0); for (let i = 0; i < 12; i++) if (i % 4 < 3) P[i] *= 0.52; shade.put(P, 0.05, 0.06, 0.12, 0.5 * Math.min(1, alpha));
  }

  /** the head of a staff: a low light always, a gathering one while something is on its way */
  function glow(at, k, m, t) {
    const y = k.weapon === "staff" ? 1.05 : 1.09, p = k.state === "windup" ? 1 - k.t / k.wind : 0, s = 0.34 + p * 0.75, c = { ember: [1, 0.45, 0.12], ice: [0.35, 0.8, 1] }[k.weapon] ?? (TEAMS[k.team] ?? TEAMS[1]).glow;
    m.tip = [at[4] * y + at[12], at[5] * y + at[13], at[6] * y + at[14]]; euler(Q, m.tip[0], m.tip[1], m.tip[2], 0, 0.95, 0); for (let i = 0; i < 12; i++) if (i % 4 < 3) Q[i] *= s; halo.put(Q, c[0] * 0.7 + 0.3, c[1] * 0.7 + 0.3, c[2] * 0.7 + 0.3, Math.min(1, t) * (0.45 + p * 0.55));
  }

  const shown = [];
  return {
    mind,
    /** what was confirmed this tick, as far as bodies care */
    event(e) { if (e.type === "hit") mind[e.whom].flash = mind[e.whom].wob = 1; if (e.type === "parry" && !e.back) mind[e.who].flash = 0.8; if (e.type === "spawn") { const m = mind[e.who]; (m.x = e.x), (m.z = e.z), (m.tail = []), (m.fade = 0), (m.kneel = 0); } if (e.type === "defeat") mind[e.whom].dead = 0; },
    /** part: how far between the last tick and the next; mine: the local knight's id, their aim is drawn as it is now */
    frame(dt, time, part, mine, aim, sees, spot, cx, cz, slip = null) {
      for (const k of world.units) {
        const m = mind[k.id]; if (k.kind && (Math.abs(k.x - cx) > FAR || Math.abs(k.z - cz) > FAR || (!k.alive && m.fade <= 0))) { m.seen = 0; if (!k.alive) m.fade = 0; else (m.x = k.x), (m.z = k.z), (m.fade = 1), (m.kneel = 0); continue; }
        const team = k.kind ? TIERS[k.tier] : TEAMS[k.team], i = k.id * 2; if (slip) { const e = Math.exp(-dt * 11); slip[i] *= e; slip[i + 1] *= e; } const x = k.px + (k.x - k.px) * part + (slip ? slip[i] : 0), z = k.pz + (k.z - k.pz) * part + (slip ? slip[i + 1] : 0);
        if (k.alive) { const vx = k.vx, vz = k.vz, v = Math.hypot(vx, vz), cy = Math.cos(m.yaw), sy = Math.sin(m.yaw); m.run += (Math.min(1, v / KNIGHT.speed) - m.run) * (1 - Math.exp(-dt * 12)); m.phase += (v * dt * 6.2832) / 2.5; if (v > 0.6) { const a = 1 - Math.exp(-dt * 14); m.mx += ((vx * cy - vz * sy) / v - m.mx) * a; m.mz += ((vx * sy + vz * cy) / v - m.mz) * a; } m.x = x; m.z = z; m.yaw = turnTo(m.yaw, k.id === mine && aim !== null && k.state === "none" ? aim : k.yaw, 1 - Math.exp(-dt * 28)); m.dead = 0; m.fade = Math.min(1, m.fade + dt * 6); }
        else { m.run *= Math.exp(-dt * 10); m.dead += dt; if (m.dead > 0.45) m.fade = Math.max(0, m.fade - dt * 3); }
        const visible = mine === null || k.id === mine || sees(k); m.seen += ((visible ? 1 : 0) - m.seen) * (1 - Math.exp(-dt * 14)); m.flash = Math.max(0, m.flash - dt * 7); m.wob = Math.max(0, m.wob - dt * 1.5);
        pose(k, m, dt, part); const a = Math.min(m.fade, m.seen > 0.97 ? 1 : m.seen) * (k.safe > 0 && k.alive && !m.air ? 0.55 + 0.35 * Math.sin(time * 14) : 1); if (a < 0.03) continue;
        m.yaw += m.whirl; draw(k, m, team, a, time); m.yaw -= m.whirl;
        if (k.alive && (k.firm > 0 || k.cold > 0)) { const s = 1.5 + 0.08 * Math.sin(time * 9), c = k.firm > 0 ? [1, 0.78, 0.3] : [0.45, 0.8, 1]; euler(P, m.x, 0.95, m.z, 0, 0.95, 0); for (let i = 0; i < 12; i++) if (i % 4 < 3) P[i] *= s; halo.put(P, c[0], c[1], c[2], 0.75 * a); } // standing fast, or slowed
        const W = armOf(k), sw = sweeps[k.using ?? k.weapon]; euler(P, m.x, 1.02, m.z, k.yaw, 0, 0);
        if (W.reach && (k.state === "active" || (k.state === "recover" && k.t > W.recover - 4))) { const p = (k.state === "active" ? W.active - k.t + part : W.active + W.recover - k.t + part) / (W.active + 4); sw.put(P, ...(team.glow ?? team.rgb), Math.min(0.99, Math.max(0.01, p))); }
        else if (k.state === "windup" && mine !== null && !W.delay && k.team !== world.knights[mine].team && m.seen > 0.5) { P[13] = 0.07; sw.put(P, ...RED, (W.r ? 3 : 2) + Math.min(0.99, (k.wind - k.t + part) / k.wind)); } // an opponent's blow shows its ground before it falls
        if (k.id === mine && k.alive) { euler(P, m.x, 0.05, m.z, m.yaw, 0, 0); for (let i = 0; i < 12; i++) if (i % 4 < 3) P[i] *= 0.98; mark.put(P, 1, 0.9, 0.55, 0.95); }
      }
      for (const b of world.zones) if (ARTS[b.weapon].delay && b.t > 0 && b.t <= b.wind && (mine === null || spot(b))) { const foe = mine !== null && b.team !== world.knights[mine].team; if (!foe && ARTS[b.weapon].range) continue; /* a seal says it: spells.js */ euler(P, b.x, 0.075, b.z, 0, 0, 0); const c = foe ? RED : TEAMS[b.team].glow; sweeps[b.weapon].put(P, c[0], c[1], c[2], (foe ? 3 : 1) + Math.min(0.99, 0.2 + (0.8 * (b.wind - b.t + part)) / b.wind)); } // get off it
      world.stands.forEach((s) => { // the prize turns slowly over its stand, and the stand stays dark while it is gone
        const v = shown[s.id] = Math.max(0, Math.min(1, (shown[s.id] ?? 0) + (mine === null || spot(s) ? dt : -dt) * 6)); if (s.back > 0 || v < 0.03) return; const y = 1.0 + Math.sin(time * 1.6 + s.id) * 0.07, a = time * 0.9 + s.id; euler(P, s.x, y, s.z, s.kind === "shield" ? Math.sin(a) * 0.7 + Math.PI : a, 0, s.kind === "shield" ? 0 : 0.22); if (s.kind === "shield") P[13] += 0.35; for (let i = 0; i < 12; i++) if (i % 4 < 3) P[i] *= 1.12; crowd[s.kind].put(P, 0.95, 0.72, 0.3, v < 1 ? v : 1.22 + 0.1 * Math.sin(time * 3 + s.id));
        euler(P, s.x, 1.35, s.z, 0, 0.95, 0); for (let i = 0; i < 12; i++) if (i % 4 < 3) P[i] *= 1.5; halo.put(P, 1, 0.68, 0.22, v * (0.5 + 0.08 * Math.sin(time * 3 + s.id))); euler(P, s.x + 0.4, 0.03, s.z - 0.35, 0, 0, 0); for (let i = 0; i < 12; i++) if (i % 4 < 3) P[i] *= 1.25; shade.put(P, 0.05, 0.07, 0.14, 0.55 * v);
      });
      for (const c of Object.values(crowd)) c.flush(); for (const c of badge) c.flush(); for (const c of Object.values(sweeps)) c.flush(); shade.flush(); halo.flush(); mark.flush();
    },
    dispose() { for (const c of [...Object.values(crowd), ...badge, ...Object.values(sweeps), shade, halo, mark]) c.mesh.dispose(); },
  };
}
