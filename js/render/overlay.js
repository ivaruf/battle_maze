/*
 * overlay.js — the flat layer over the scene: a slim bar over whoever is hurt, and the fighting you can hear but not
 * see. A clash behind a wall rings outwards in brass where it happened, or from the edge of the screen if that is off
 * it, so the game says the same with the sound off. And over whoever is about to strike you, a shield: dim while the
 * blow is drawn back, lit and larger once a guard raised now is a perfect one. A bolt on its way to you carries the same.
 */
import { TEAMS, KNIGHT, WEAPONS, HZ } from "../config.js";

const SHIELD = new Path2D("M0-10-8-7v7C-8 6-4 9 0 11 4 9 8 6 8 0v-7Z");

export function createOverlay(canvas) {
  const g = canvas.getContext("2d"), rings = Array.from({ length: 14 }, () => ({ x: 0, z: 0, age: 9, loud: 1 })); let W = 0, H = 0, next = 0, d = 1;
  return {
    resize() { d = Math.min(2, window.devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * d; canvas.height = H * d; },
    clash(x, z, loud) { Object.assign(rings[next], { x, z, age: 0, loud }); next = (next + 1) % rings.length; },
    clear() { for (const r of rings) r.age = 9; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); },
    frame(dt, scene, world, mine, open) {
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
      for (const r of rings) {
        if ((r.age += dt) > 0.7) continue; const p = scene.project(r.x, 1.6, r.z), k = r.age / 0.7, m = 34, x = Math.max(m, Math.min(W - m, p.x)), y = Math.max(m + 40, Math.min(H - m, p.y)), off = x !== p.x || y !== p.y;
        g.strokeStyle = `rgba(255,214,130,${(1 - k) * (off ? 0.95 : 0.8) * r.loud})`; g.lineWidth = 2.5; const a = Math.atan2(p.y - y, p.x - x);
        for (let i = 0; i < 2; i++) { g.beginPath(); const q = 5 + k * 20 + i * 7; off ? g.arc(x, y, q, a - 0.8, a + 0.8) : g.arc(x, y, q, 0, 6.2832); g.stroke(); }
      }
      const me = world.knights[mine], sign = (x, y, z, now) => { const p = scene.project(x, y, z), s = now ? 1.7 : 1.1; g.save(); g.translate(p.x, p.y - 30); g.scale(s, s); g.lineJoin = "round"; g.lineWidth = 6; g.strokeStyle = now ? "#fff" : "#0b1a28"; g.stroke(SHIELD); g.lineWidth = 3; g.strokeStyle = "#0b1a28"; g.stroke(SHIELD); g.fillStyle = now ? "#ffd24a" : "#c8402f"; g.fill(SHIELD); g.restore(); };
      if (me.alive) for (const b of world.bolts) { const dx = me.x - b.x, dz = me.z - b.z, along = dx * b.dx + dz * b.dz, near = along - KNIGHT.r - WEAPONS[b.weapon].size; if (b.team !== me.team && !b.done && along > 0 && near < b.left && Math.abs(dx * b.dz - dz * b.dx) < KNIGHT.r + WEAPONS[b.weapon].size && open(b.x, b.z)) sign(b.x, 1.3, b.z, (near / b.v) * HZ <= KNIGHT.parry - 1); }
      for (const k of world.knights) { // only the blows that would reach you
        if (k.state !== "windup" || !k.alive || !me.alive || k.team === me.team || WEAPONS[k.weapon].speed || scene.mind(k.id).seen < 0.5) continue; const dx = me.x - k.x, dz = me.z - k.z, l = Math.hypot(dx, dz) || 1, W = WEAPONS[k.weapon];
        if (l > W.reach + 1.6 || (dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw)) / l < Math.cos(Math.min(3.1, W.arc / 2 + 0.5))) continue;
        const m = scene.mind(k.id); sign(m.x, 2.35, m.z, k.t <= KNIGHT.parry);
      }
      for (const k of world.knights) {
        const m = scene.mind(k.id); if (!k.alive || m.seen < 0.5 || (k.hp >= k.max && k.guard >= KNIGHT.guard && k.id !== mine)) continue;
        if (k.id === mine) continue; // yours is in the corner, large
        const p = scene.project(m.x, 2.35, m.z), w = 38, x = Math.round(p.x - w / 2), y = Math.round(p.y - 6); g.fillStyle = "rgba(9,22,34,.82)"; g.fillRect(x - 2, y - 2, w + 4, k.guard < KNIGHT.guard ? 12 : 8); g.fillStyle = TEAMS[k.team].css; g.fillRect(x, y, (w * Math.max(0, k.hp)) / k.max, 4); if (k.guard < KNIGHT.guard) { g.fillStyle = "#ffd984"; g.fillRect(x, y + 6, (w * k.guard) / KNIGHT.guard, 2); }
      }
    },
  };
}
