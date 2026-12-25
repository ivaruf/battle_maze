/*
 * chart.js — the map. It holds only what you have seen for yourself: floor you have had in sight, gear you passed, raiders
 * and knights in view right now. Friends behind a wall are not on it, so it asks nothing of the network. It is drawn twice:
 * close round you in the dial, and whole, unfolded over the match.
 */
import { TEAMS } from "../config.js";

const NEAR = 2.15, SHARP = Math.min(3, Math.ceil(window.devicePixelRatio || 1) + 1); // css pixels to a metre in the dial; canvas pixels to a css pixel, with some over for the larger dial of a large screen

export function createChart(dial, atlas, map) {
  const K = 6, [C, R] = map.spec.cells, land = document.createElement("canvas"); land.width = map.w * K; land.height = map.h * K; dial.width = dial.height = 116 * SHARP; atlas.width = 1008; atlas.height = Math.round((1008 * map.halfH) / map.halfW);
  const l = land.getContext("2d"), known = new Uint8Array(C * R), gear = new Set();
  /** the map on g, W by H, k pixels to a metre, with (cx, cz) in the middle and its signs s times their size */
  function paint(cv, k, cx, cz, s, world, me, seen) {
    const g = cv.getContext("2d"), W = cv.width, H = cv.height, px = (x) => W / 2 + (x - cx) * k, pz = (z) => H / 2 - (z - cz) * k; g.clearRect(0, 0, W, H); g.drawImage(land, px(-map.halfW), pz(map.halfH), map.halfW * 2 * k, map.halfH * 2 * k);
    const dot = (x, z, r, c) => { g.fillStyle = "#07090c"; g.beginPath(); g.arc(px(x), pz(z), (r + 1) * s, 0, 6.3); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(px(x), pz(z), r * s, 0, 6.3); g.fill(); };
    if (map.r) {
      const r = map.r * k; g.fillStyle = world.shut ? "#3a3022" : "#8a6226"; g.strokeStyle = "#ffd67c"; g.lineWidth = 2 * s; g.beginPath(); g.arc(px(0), pz(0), r, 0, 6.3); g.fill(); g.stroke();
      g.strokeStyle = world.shut ? "#9b641d" : "#39424d"; g.lineWidth = 3.5 * s; for (const q of map.gates) { g.beginPath(); g.arc(px(0), pz(0), r, q.a - q.half - Math.PI / 2, q.a + q.half - Math.PI / 2); g.stroke(); }
    }
    for (const id of gear) { const q = world.stands[id], x = px(q.x), y = pz(q.z), r = 4.6 * s; g.globalAlpha = q.back > 0 ? 0.35 : 1; g.fillStyle = "#ffd67c"; g.strokeStyle = "#07090c"; g.lineWidth = s; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.stroke(); g.fill(); g.globalAlpha = 1; }
    for (const id of seen) { const o = world.units[id]; if (o.alive) o.kind ? dot(o.x, o.z, o.size ? 2.8 : 1.8, "#f3ead2") : dot(o.x, o.z, 3.2, TEAMS[o.team].css); }
    g.save(); g.translate(px(me.x), pz(me.z)); g.rotate(me.yaw); g.scale(s * 0.68, s * 0.68); g.fillStyle = "#fff"; g.strokeStyle = "#07090c"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.stroke(); g.fill(); g.restore();
  }
  return {
    clear() { known.fill(0); gear.clear(); l.clearRect(0, 0, land.width, land.height); },
    /** a cell is known once its middle has been seen from within 20 m, and is then drawn with the wall round it */
    learn(world, me) {
      const ci = Math.floor((map.tx(me.x) - 0.5) / 3), cj = Math.floor((map.ty(me.z) - 0.5) / 3);
      for (let j = Math.max(0, cj - 4); j <= Math.min(R - 1, cj + 4); j++) for (let i = Math.max(0, ci - 4); i <= Math.min(C - 1, ci + 4); i++) {
        if (known[j * C + i]) continue; const p = map.cell([i, j]); if (Math.hypot(p.x, p.z) < map.r + map.th || !map.clear(me.x, me.z, p.x, p.z)) continue; known[j * C + i] = 1;
        for (let y = 3 * j; y < 3 * j + 4; y++) for (let x = 3 * i; x < 3 * i + 4; x++) { l.fillStyle = map.at(x, y) ? "#a98d5c" : "#39424d"; l.fillRect(x * K, y * K, K, K); }
      }
      for (const s of world.stands) if (!gear.has(s.id) && Math.hypot(s.x - me.x, s.z - me.z) < 20 && map.clear(me.x, me.z, s.x, s.z)) gear.add(s.id);
    },
    draw(world, me, seen) { paint(dial, NEAR * SHARP, me.x, me.z, SHARP, world, me, seen); if (!atlas.hidden) paint(atlas, 504 / map.halfW, 0, 0, 1008 / (atlas.clientWidth || 1008), world, me, seen); },
  };
}
