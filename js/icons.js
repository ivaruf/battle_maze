/*
 * icons.js — the painted signs: what you hold, what you can do, and whose side it is. Each is drawn in the round, light from
 * the upper left like everything else, with one idea in it that reads at thumb size. HUE is the colour of its button, so
 * a hand learns the colour before the eye has read the picture: fire is red, ice is blue, earth is brown.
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

const p = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`, soft = (d, fill) => p(d, fill, 'stroke="none"'), line = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`, tilt = (a, s, x = 24, y = 24) => `<g transform="rotate(${a} ${x} ${y})">${s}</g>`;
const GOLD = "#ffc648", GOLD2 = "#c9821f", WOOD = "#8a5530", STEEL = "#eef5fa", STEEL2 = "#a3b7c8", IRON = "#66788c";
const both = (d, c) => line(d, "#0b1a28", 8) + line(d, c, 4.4); // a thick line with a dark edge
const flame = (x, y, s, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${p("M0-15C2-9 9-6 9 2A9 9 0 0 1-9 2C-9-2-6-4-5-8-3-6-2-5-1.500-3 0-6 .500-10 0-15Z", "#ff6a1f")}${soft("M.5-6C2-2 5-1 5 3.500A5 5 0 0 1-5 3.500C-5 1-3 0-2.500-2-1 0 .500-2 .500-6Z", "#ffd84a")}</g>`;
const comet = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${p("M-7-4 14-25 9-13 22-20 12-8 24-9 5 7Z", "#ff5a1c")}${soft("M-3-3 11-17 7-8 15-11 4 4Z", "#ffb02e")}<circle r="8.500" fill="#ffd84a"/><circle cx="-2" cy="-1" r="4.500" fill="#fff6cf" stroke="none"/></g>`;
const DRAWN = {
  sword: tilt(45, p("M24 1 29 8V30H19V8Z", STEEL) + soft("M24 3 28 8.500V29H24Z", STEEL2) + p("M12 30H36V35H12Z", GOLD) + p("M21.500 35h5v7h-5Z", WOOD) + `<circle cx="24" cy="44" r="3" fill="${GOLD}"/>`),
  axe: tilt(32, p("M21.500 5h5v41h-5Z", WOOD) + p("M21 11 11 14.500 21 20Z", STEEL2) + p("M26.500 7C33 7 37 4 40 1 47 10 47 23 40 32 37 28 33 25 26.500 25Z", STEEL) + soft("M39.700 4C44.500 12 44.500 21 39.700 29.500 41.500 21 41.500 12 39.700 4Z", "#fff") + p("M20 13h8v5h-8Z", GOLD)),
  mace: tilt(38, p("M21.500 22h5v24h-5Z", WOOD) + p("M24 0 28 6H20ZM11 13 17 9V17ZM37 13 31 9V17ZM13 3 20 6 15 10ZM35 3 28 6 33 10ZM13 23 20 20 15 16ZM35 23 28 20 33 16Z", STEEL2) + `<circle cx="24" cy="13" r="9.500" fill="${IRON}"/><circle cx="21" cy="10" r="3" fill="#b9c8d6" stroke="none"/>` + p("M19 23h10v4H19Z", GOLD)),
  shield: p("M24 3 42 8.500V23C42 34.500 34.500 42 24 46 13.500 42 6 34.500 6 23V8.500Z", GOLD) + p("M24 9 36.500 12.800V23C36.500 31.500 31.500 37 24 40.200 16.500 37 11.500 31.500 11.500 23V12.800Z", "#2f93ad") + soft("M24 10 35.500 13.500V23C35.500 31 31 36 24 39Z", "#1f6c86") + `<circle cx="24" cy="23" r="5.500" fill="${GOLD}"/><circle cx="22.500" cy="21.500" r="1.800" fill="#fff3c9" stroke="none"/>`,
  staff: tilt(38, p("M21.800 20h4.400v27h-4.400Z", WOOD) + p("M13 9C13 19 17 23 24 23S35 19 35 9L30 13C30 17 28 18.500 24 18.500S18 17 18 13Z", GOLD) + p("M24 0 30.500 8.500 24 17.500 17.500 8.500Z", "#8cf0ff") + soft("M24 2 29 8.500 24 15.500Z", "#36b6dc")),
  ember: tilt(38, p("M21.800 22h4.400v25h-4.400Z", WOOD) + p("M13 12C13 21 17 25 24 25S35 21 35 12L30 16C30 19 28 20.500 24 20.500S18 19 18 16Z", GOLD) + flame(24, 12, 0.92)),
  ice: tilt(38, p("M21.800 22h4.400v25h-4.400Z", WOOD) + p("M13 12C13 21 17 25 24 25S35 21 35 12L30 16C30 19 28 20.500 24 20.500S18 19 18 16Z", GOLD) + p("M24-4 29 5 27 18H21L19 5Z", "#d8f7ff") + soft("M24-1 27 6 25.500 16H24Z", "#58c4ee")),
  // a shield that comes at you
  charge: line("M3 13H17M1 24H14M3 35H17", "#fff3c9", 4) + p("M31 6 45 11V24C45 33 39.500 39 31 43 22.500 39 17 33 17 24V11Z", GOLD) + p("M31 12 40 15V24C40 30 36.500 34 31 37 25.500 34 22 30 22 24V15Z", "#e2543a") + p("M26 18 35 24.500 26 31Z", "#fff3c9"),
  // a tower: this one does not move
  brace: p("M8 5H15V10H20.500V5H27.500V10H33V5H40V18H36V37H41V44H7V37H12V18H8Z", "#dfe8ee") + soft("M27 17H35V37H40V43H27Z", "#9fb2c2") + line("M13 23H20M28 28H35M13 32H18", "#8398ab", 2) + p("M19 43V33A5 5 0 0 1 29 33V43Z", GOLD2) + p("M9 12H39V18H9Z", GOLD),
  // four blades round one middle
  whirl: [0, 90, 180, 270].map((a) => tilt(a, p("M21 3C35 1 46 11 45 26 41 17 34 13 23 14Z", a % 180 ? "#8cf0e2" : STEEL))).join("") + `<circle cx="24" cy="24" r="5" fill="${GOLD}"/>`,
  // the ground comes up
  quake: p("M5 33 11 15 19 33Z", "#b98a5a") + p("M29 33 37 13 44 33Z", "#a37646") + p("M15 33 24 3 33 33Z", "#e0b27c") + soft("M24 5 32 32H25Z", "#b07c49") + p("M2 32H46L41 45H7Z", "#6b4526") + line("M8 38 16 35 21 41 28 35 34 41 41 37", "#ffd84a", 3),
  // up, over, and down on them
  leap: both("M6 33C7 13 24 4 34 18", GOLD) + p("M25.500 18.500 43 14.500 37 31Z", GOLD) + p("M35 29 38 35 45 33 42 39 47 44H23L28 39 25 33 32 35Z", "#ff5a3c") + soft("M35 35 37 39 40 42H30L33 39Z", "#ffe27a"),
  // here, and then there
  blink: p("M8 30 10 35 15 37 10 39 8 44 6 39 1 37 6 35Z", "#8f63e8") + p("M17 19 19.500 25 26 27.500 19.500 30 17 36 14.500 30 8 27.500 14.500 25Z", "#b48cff") + p("M32 2 36 14 47 18 36 22 32 34 28 22 17 18 28 14Z", "#f3e8ff") + soft("M32 9 34 16 40 18 34 20 32 27Z", "#c9a7ff"),
  frost: [0, 60, 120].map((a) => tilt(a, line("M24 4V44M18 6 24 12 30 6M18 42 24 36 30 42", "#0b1a28", 7.5))).join("") + [0, 60, 120].map((a) => tilt(a, line("M24 4V44M18 6 24 12 30 6M18 42 24 36 30 42", "#e6fbff", 3.6))).join("") + p("M24 18 29.200 21V27L24 30 18.800 27V21Z", "#7fdcff"),
  storm: `<ellipse cx="19" cy="39" rx="17" ry="6.500" fill="#5b1712"/><ellipse cx="19" cy="39" rx="10" ry="3.500" fill="#ff8a2b" stroke="none"/>` + comet(19, 27, 1.08),
  fan: [-50, -25, 0, 25, 50].map((a) => tilt(a, flame(24, 15, a ? 0.56 : 0.72), 24, 45)).join("") + `<circle cx="24" cy="43" r="3.500" fill="#fff3c9"/>`,
  meteor: comet(32, 15, 0.56) + comet(10, 20, 0.5) + comet(24, 36, 0.86),
  cancel: tilt(45, p("M19 3H29V19H45V29H29V45H19V29H3V19H19Z", "#fff3e0") + soft("M24 5H27V21H43V27H27V43H24Z", "#f3b9a6")),
  none: p("M24 3 30 17 45 18.500 33.500 28.500 37 43.500 24 35.500 11 43.500 14.500 28.500 3 18.500 18 17Z", GOLD) + soft("M24 6 29 18 42 19.500 32.500 28 35 40.500 24 34Z", GOLD2),
  heart: p("M24 43C8 31 4 24 4 16.500A10.500 10.500 0 0 1 24 12 10.500 10.500 0 0 1 44 16.500C44 24 40 31 24 43Z", "#5fdc8b") + soft("M12 11A6 6 0 0 0 8.500 17C10 14 12 12.500 15.500 12Z", "#e2ffe9"),
};
/** [light, dark] of the button it sits on */
export const HUE = { sword: ["#ffe9b4", "#d58a24"], axe: ["#ffe9b4", "#d58a24"], mace: ["#ffe9b4", "#d58a24"], staff: ["#c9b5ff", "#5b3fb0"], ember: ["#ffc08a", "#b8371c"], ice: ["#c8f3ff", "#2476ad"], charge: ["#ffd08a", "#c25a17"], brace: ["#a9d4ff", "#2f5f9e"], whirl: ["#9ff0dd", "#1c7f7a"], quake: ["#cfe08a", "#5d7a24"], leap: ["#ffb0c4", "#a3234c"], blink: ["#d9c2ff", "#5a2fae"], frost: ["#bdf0ff", "#1f79b8"], storm: ["#ffb98f", "#a52c16"], fan: ["#ffe08a", "#c0511a"], meteor: ["#ff9d8a", "#7c1220"], cancel: ["#ff8f7a", "#a1160f"], none: ["#8fb3c4", "#274a5c"] };
export const pic = (name) => `<svg class="pic" viewBox="0 0 48 48" aria-hidden="true">${DRAWN[name]}</svg>`;
