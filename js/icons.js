/*
 * icons.js — the signs on the screen: what you hold, what you can do, and whose side it is.
 *
 * SHAPES are the sides' own marks as convex pieces in a square from -1 to 1, y up. The banners, shields and helmets of the
 * world (render/arena.js, emblem) and the signs on the screen are cut from the same list.
 */
const TAU = Math.PI * 2, on = (r, i, n) => [Math.sin((i / n) * TAU) * r, Math.cos((i / n) * TAU) * r], flip = (P) => P.map(([x, y]) => [-x, y]);
const rect = (x0, y0, x1, y1) => [[x0, y1], [x1, y1], [x1, y0], [x0, y0]], arm = [[1, 0.55], [0.45, 0.55], [0, 0], [0, -0.75]], lobe = [[0, 0.38], [0.24, 0.68], [0.56, 0.72], [0.82, 0.46], [0.8, 0.1], [0, -0.8]];
export const SHAPES = {
  chevron: [flip(arm), arm],
  disc: [Array.from({ length: 12 }, (_, i) => on(0.72, i, 12))],
  star: [0, 1, 2, 3, 4].map((i) => [[0, 0], on(0.42, i - 0.5, 5), on(0.95, i, 5), on(0.42, i + 0.5, 5)]),
  diamond: [[[0, 0.92], [0.64, 0], [0, -0.92], [-0.64, 0]]],
  peak: [[[0, 0.8], [0.88, -0.62], [-0.88, -0.62]]],
  heart: [flip(lobe), lobe],
  cross: [rect(-0.27, -0.85, 0.27, 0.85), rect(-0.8, -0.27, -0.27, 0.27), rect(0.27, -0.27, 0.8, 0.27)],
  tower: [rect(-0.5, -0.8, 0.5, 0.3), rect(-0.66, 0.3, -0.3, 0.8), rect(-0.18, 0.3, 0.18, 0.8), rect(0.3, 0.3, 0.66, 0.8), rect(-0.66, 0.12, 0.66, 0.32)],
};
export const mark = (shape) => `<svg class="mark" viewBox="-1.15 -1.15 2.3 2.3" aria-hidden="true"><path d="${SHAPES[shape].map((P) => `M${P.map(([x, y]) => `${+x.toFixed(3)} ${+(-y).toFixed(3)}`).join("L")}Z`).join("")}"/></svg>`;

/**
 * The pictures are engravings in a struck rim, art/ui/<name>.webp, made by tools/art (models.py lights them, paint.py cuts them).
 * pic is the whole medal, for a button; sign is the thing alone, for the small places beside a word.
 */
const HELD = ["sword", "axe", "mace", "shield", "staff", "ember", "ice"], ARTS = ["charge", "brace", "whirl", "quake", "leap", "blink", "frost", "storm", "fan", "meteor", "none", "cancel"];
const img = (file, cls) => `<img class="${cls}" src="art/ui/${file}.webp" alt="" draggable="false">`;
export const pic = (name) => img(name, "pic"), sign = (name) => img(`${name}-bare`, "pic sign");
/** fetch them all now, so that a button never stands empty the first time it changes */
export const preload = () => { for (const n of [...HELD, ...ARTS, ...HELD.map((h) => `${h}-bare`)]) new Image().src = `art/ui/${n}.webp`; };
