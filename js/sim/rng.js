/* rng.js — mulberry32: a seedable stream, so a match can be played again from its seed and its inputs. */
export function createRng(seed) {
  let a = seed | 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + next() * (hi - lo);
  next.int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  /** where in the stream we are: enough to go on from here somewhere else */
  Object.defineProperty(next, "state", { get: () => a, set: (v) => (a = v | 0) });
  return next;
}
