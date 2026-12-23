/*
 * trig.js — sin, cos, atan2, asin, hypot and exp(-x) that come out the same on every machine.
 *
 * JavaScript leaves the last bit of Math.sin and friends to the browser, and Chrome and Node really do differ: a match
 * recorded in one drifted in the other from its 278th tick. + - * / and Math.sqrt are exact by the standard, so what is
 * built from those alone is too. Everything in js/sim uses these and never Math's own (tools/sim-smoke.mjs checks).
 */
const PI = Math.PI, HALF = PI / 2;
export const hypot = (x, y) => Math.sqrt(x * x + y * y);
export function sin(a) {
  a -= Math.round(a / (2 * PI)) * 2 * PI; if (a > HALF) a = PI - a; else if (a < -HALF) a = -PI - a;
  const q = a * a; return a * (1 - (q / 6) * (1 - (q / 20) * (1 - (q / 42) * (1 - (q / 72) * (1 - (q / 110) * (1 - (q / 156) * (1 - (q / 210) * (1 - q / 272))))))));
}
export const cos = (a) => sin(a + HALF);
const atan = (t) => { // halved twice, so |t| <= tan(pi/16) and the series is short
  for (let i = 0; i < 2; i++) t = t / (1 + Math.sqrt(1 + t * t)); const q = t * t;
  let s = 0; for (let n = 21; n > 0; n -= 2) s = 1 / n - q * s; return 4 * t * s;
};
export function atan2(y, x) {
  if (x === 0 && y === 0) return 0; const ax = Math.abs(x), ay = Math.abs(y);
  let a = ay <= ax ? atan(ay / ax) : HALF - atan(ax / ay); if (x < 0) a = PI - a; return y < 0 ? -a : a;
}
export const asin = (v) => atan2(v, Math.sqrt(Math.max(0, 1 - v * v)));
/** e to the -x, for small x: (1 - x/n)^n would be crude, so the series */
export const decay = (x) => { let s = 1; for (let n = 20; n > 0; n--) s = 1 - (x / n) * s; return s; };
