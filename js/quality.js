/*
 * quality.js — how much picture this device can afford, found by watching it (neonfox/js/quality.js, where the
 * reasoning is written out). Each window of settled frames is judged by its slowest quarter against a line just under
 * 30 fps; too slow, and the level goes down and is remembered. It never climbs back: clear the key to start over.
 */
import { QUALITY_FPS, QUALITY_LEVELS } from "./config.js";
const KEY = "battle_maze.quality.v1", WINDOW = 2500, SETTLE = 1500, LINE = 1000 / (QUALITY_FPS - 2), LAST = QUALITY_LEVELS.length - 1;
export function savedLevel() { try { return Math.max(0, QUALITY_LEVELS.findIndex((l) => l.name === localStorage.getItem(KEY))); } catch { return 0; } }
export function createGovernor(level, onStep) {
  const times = new Float32Array(1024); let n = 0, sum = 0, settle = SETTLE;
  const say = (fps) => document.dispatchEvent(new CustomEvent("battle_maze:quality", { detail: { level: QUALITY_LEVELS[level].name, fps } })), hold = () => { settle = SETTLE; n = 0; sum = 0; }; say(0);
  return { hold, sample(ms) {
    if (document.hidden || !(ms > 0) || ms > 1000) return hold(); if (settle > 0) return void (settle -= ms); if (n < times.length) times[n++] = ms; if ((sum += ms) < WINDOW) return;
    const slow = times.subarray(0, n).sort()[Math.floor(n * 0.75)]; hold(); if (slow <= LINE || level === LAST) return say(1000 / slow);
    level = Math.min(LAST, level + (slow > 83 ? 3 : slow > 50 ? 2 : 1)); try { localStorage.setItem(KEY, QUALITY_LEVELS[level].name); } catch { /* found again next visit */ } console.info(`battle_maze: graphics down to ${QUALITY_LEVELS[level].name} (${Math.round(slow)} ms)`); say(0); onStep(level);
  } };
}
