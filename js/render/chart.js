/*
 * chart.js — the map in the corner. It holds only what you have seen for yourself: floor you have had in sight, gear you
 * passed, raiders and knights in view right now. Friends behind a wall are not on it, so it asks nothing of the network.
 */
import { TEAMS } from "../config.js";

export function createChart(canvas, map) {
  const g = canvas.getContext("2d"), K = 2, [C, R] = map.spec.cells, land = document.createElement("canvas"); land.width = map.w * K; land.height = map.h * K; canvas.width = land.width; canvas.height = land.height;
  const l = land.getContext("2d"), px = (x) => (x + map.halfW) / map.halfW / 2 * land.width, pz = (z) => (map.halfH - z) / map.halfH / 2 * land.height; let known = new Uint8Array(C * R), gear = new Set();
  const dot = (x, z, r, c) => { g.fillStyle = "#04121b"; g.beginPath(); g.arc(px(x), pz(z), r + 1.5, 0, 6.3); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(px(x), pz(z), r, 0, 6.3); g.fill(); };
  return {
    clear() { known.fill(0); gear.clear(); l.clearRect(0, 0, land.width, land.height); },
    /** a cell is known once its middle has been seen from within 20 m, and is then drawn with the wall round it */
    learn(world, me) {
      const ci = Math.floor((map.tx(me.x) - 0.5) / 3), cj = Math.floor((map.ty(me.z) - 0.5) / 3);
      for (let j = Math.max(0, cj - 4); j <= Math.min(R - 1, cj + 4); j++) for (let i = Math.max(0, ci - 4); i <= Math.min(C - 1, ci + 4); i++) {
        if (known[j * C + i]) continue; const p = map.cell([i, j]); if (Math.hypot(p.x, p.z) < map.r + map.th || !map.clear(me.x, me.z, p.x, p.z)) continue; known[j * C + i] = 1;
        for (let y = 3 * j; y < 3 * j + 4; y++) for (let x = 3 * i; x < 3 * i + 4; x++) { l.fillStyle = map.at(x, y) ? "#7fc7ae" : "#17455a"; l.fillRect(x * K, y * K, K, K); }
      }
      for (const s of world.stands) if (!gear.has(s.id) && Math.hypot(s.x - me.x, s.z - me.z) < 20 && map.clear(me.x, me.z, s.x, s.z)) gear.add(s.id);
    },
    draw(world, me, seen) {
      g.clearRect(0, 0, canvas.width, canvas.height); g.drawImage(land, 0, 0);
      const r = (map.r / map.halfW / 2) * land.width; g.fillStyle = world.shut ? "#3a3022" : "#8a6226"; g.strokeStyle = "#ffd67c"; g.lineWidth = 3; g.beginPath(); g.arc(px(0), pz(0), r, 0, 6.3); g.fill(); g.stroke();
      g.strokeStyle = world.shut ? "#9b641d" : "#17455a"; g.lineWidth = 5; for (const q of map.gates) { g.beginPath(); g.arc(px(0), pz(0), r, q.a - q.half - Math.PI / 2, q.a + q.half - Math.PI / 2); g.stroke(); }
      for (const id of gear) { const s = world.stands[id]; g.globalAlpha = s.back > 0 ? 0.35 : 1; g.fillStyle = "#ffd67c"; const x = px(s.x), y = pz(s.z); g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 5, y); g.lineTo(x, y + 6); g.lineTo(x - 5, y); g.fill(); g.globalAlpha = 1; }
      for (const id of seen) { const o = world.units[id]; if (o.alive) o.kind ? dot(o.x, o.z, o.size ? 4 : 2.5, "#e9dcc0") : dot(o.x, o.z, 4.5, TEAMS[o.team].css); }
      const x = px(me.x), y = pz(me.z); g.save(); g.translate(x, y); g.rotate(me.yaw); g.fillStyle = "#fff"; g.strokeStyle = "#04121b"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.stroke(); g.fill(); g.restore();
    },
  };
}
