/*
 * overlay.js — the flat layer over the scene: a slim bar over whoever is hurt, and the fighting you can hear but not
 * see. A clash behind a wall rings outwards in brass where it happened, or from the edge of the screen if that is off
 * it, so the game says the same with the sound off. And over whoever is about to strike you, a shield: dim while the
 * blow is drawn back, lit and larger once a guard raised now is a perfect one. A bolt on its way to you carries the same.
 */
import { TEAMS, LEVEL, KNIGHT, WEAPONS, armOf, HZ } from "../config.js";

const SHIELD = new Path2D("M0-10-8-7v7C-8 6-4 9 0 11 4 9 8 6 8 0v-7Z");

export function createOverlay(canvas) {
  const g = canvas.getContext("2d"), rings = Array.from({ length: 14 }, () => ({ x: 0, z: 0, age: 9, loud: 1 })); const gains = Array.from({ length: 10 }, () => ({ x: 0, z: 0, age: 9, text: "" })); let W = 0, H = 0, next = 0, d = 1, turn = 0;
  return {
    /** names over the heads of other people: { id: name } */
    names: {},
    resize() { d = Math.min(2, window.devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * d; canvas.height = H * d; },
    clash(x, z, loud) { Object.assign(rings[next], { x, z, age: 0, loud }); next = (next + 1) % rings.length; },
    /** what a kill was worth to you, rising from where it happened */
    gain(x, z, text) { Object.assign(gains[turn], { x, z, age: 0, text }); turn = (turn + 1) % gains.length; },
    clear() { for (const r of rings) r.age = 9; for (const q of gains) q.age = 9; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); },
    frame(dt, scene, world, mine, open) {
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
      for (const r of rings) {
        if ((r.age += dt) > 0.7) continue; const p = scene.project(r.x, 1.6, r.z), k = r.age / 0.7, m = 34, x = Math.max(m, Math.min(W - m, p.x)), y = Math.max(m + 40, Math.min(H - m, p.y)), off = x !== p.x || y !== p.y;
        g.strokeStyle = `rgba(255,214,130,${(1 - k) * (off ? 0.95 : 0.8) * r.loud})`; g.lineWidth = 2.5; const a = Math.atan2(p.y - y, p.x - x);
        for (let i = 0; i < 2; i++) { g.beginPath(); const q = 5 + k * 20 + i * 7; off ? g.arc(x, y, q, a - 0.8, a + 0.8) : g.arc(x, y, q, 0, 6.2832); g.stroke(); }
      }
      const me = world.knights[mine], sign = (x, y, z, now) => { const p = scene.project(x, y, z), s = now ? 1.7 : 1.1; g.save(); g.translate(p.x, p.y - 30); g.scale(s, s); g.lineJoin = "round"; g.lineWidth = 6; g.strokeStyle = now ? "#fff" : "#0b1a28"; g.stroke(SHIELD); g.lineWidth = 3; g.strokeStyle = "#0b1a28"; g.stroke(SHIELD); g.fillStyle = now ? "#ffd24a" : "#c8402f"; g.fill(SHIELD); g.restore(); };
      if (me.alive) for (const b of world.bolts) { const dx = me.x - b.x, dz = me.z - b.z, along = dx * b.dx + dz * b.dz, near = along - KNIGHT.r - WEAPONS[b.weapon].size; if (b.team !== me.team && !b.done && along > 0 && near < b.left && Math.abs(dx * b.dz - dz * b.dx) < KNIGHT.r + WEAPONS[b.weapon].size && open(b.x, b.z)) sign(b.x, 1.3, b.z, (near / b.v) * HZ <= KNIGHT.parry - 1); }
      for (const k of world.live) { // only the blows that would reach you
        if (k.state !== "windup" || !k.alive || !me.alive || k.team === me.team || !armOf(k).reach || scene.mind(k.id).seen < 0.5) continue; const dx = me.x - k.x, dz = me.z - k.z, l = Math.hypot(dx, dz) || 1, W = armOf(k);
        if (l > W.reach + (W.dash ? 5.5 : 1.6) || (dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw)) / l < Math.cos(Math.min(3.1, W.arc / 2 + 0.5))) continue;
        const m = scene.mind(k.id); sign(m.x, 2.35 * (k.size ?? 1) + 0.25, m.z, k.t <= KNIGHT.parry);
      }
      g.font = "800 13px 'Avenir Next', 'Segoe UI', system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
      const word = (s, x, y, c) => { g.lineWidth = 4; g.strokeStyle = "rgba(9,22,34,.9)"; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); };
      for (const q of gains) { if ((q.age += dt) > 1) continue; const p = scene.project(q.x, 2 + q.age * 1.6, q.z); g.globalAlpha = Math.min(1, (1 - q.age) * 2.5); word(q.text, p.x, p.y, "#ffd984"); g.globalAlpha = 1; }
      for (const k of world.live) {
        const m = scene.mind(k.id); if (this.names[k.id] && k.alive && k.id !== mine && m.seen > 0.5) { const p = scene.project(m.x, 2.35, m.z); word(this.names[k.id], p.x, p.y - 20, k.team === me.team ? "#dffaf3" : "#ffd2c8"); }
        if (!k.alive || m.seen < 0.5 || ((k.kind || k.team === me.team) && k.hp >= k.max && k.guard >= KNIGHT.guard)) continue; // an opponent always shows their level
        if (k.id === mine) continue; // yours is in the corner, large
        const p = scene.project(m.x, 2.35 * (k.size ?? 1), m.z), w = k.kind && !k.size ? 28 : 38, x = Math.round(p.x - w / 2), y = Math.round(p.y - 6); g.fillStyle = "rgba(9,22,34,.82)"; g.fillRect(x - 2, y - 2, w + 4, k.guard < KNIGHT.guard ? 12 : 8); if (k.role) word(k.level, x - 11, y + 2, k.level > me.level + 1 && k.team !== me.team ? "#ff9d8a" : "#fff3d6"); g.fillStyle = k.kind ? "#e9dcc0" : TEAMS[k.team].css; g.fillRect(x, y, (w * Math.max(0, k.hp)) / k.max, 4); if (k.guard < KNIGHT.guard) { g.fillStyle = "#ffd984"; g.fillRect(x, y + 6, (w * k.guard) / KNIGHT.guard, 2); }
      }
    },
  };
}
