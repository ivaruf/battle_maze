/*
 * intro.js — the opening sting, three seconds: a labyrinth draws itself in brass from the outside in, and when the line
 * reaches the middle two shapes meet there, chevron and disc, in one flash that opens the gate onto the game.
 *
 * A curtain, never a gate: the game boots underneath. Any tap or key lifts it and goes no further. Only at page load,
 * no words, nothing at all with reduced motion, and six seconds is the longest it can last whatever goes wrong.
 */
(function () {
  "use strict";
  try { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; } catch (e) { /* play it */ }
  var c = document.createElement("canvas"), g = c.getContext("2d"), last = 0, t = 0, done = false, out = 0;
  c.id = "intro"; c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:50;touch-action:none"; document.body.appendChild(c);
  function gone() { if (done) return; done = true; c.remove(); ["pointerdown", "keydown"].forEach(function (n) { window.removeEventListener(n, skip, true); }); }
  function skip(e) { e.preventDefault(); e.stopImmediatePropagation(); if (!out) out = performance.now(); }
  ["pointerdown", "keydown"].forEach(function (n) { window.addEventListener(n, skip, true); }); setTimeout(gone, 6000);
  var P = [[-6, 7], [-6, -6], [6, -6], [6, 6], [-4, 6], [-4, -4], [4, -4], [4, 4], [-2, 4], [-2, -2], [2, -2], [2, 2], [0, 2], [0, 0]], L = [0], i;
  for (i = 1; i < P.length; i++) L[i] = L[i - 1] + Math.abs(P[i][0] - P[i - 1][0]) + Math.abs(P[i][1] - P[i - 1][1]);
  var all = L[P.length - 1], clamp = function (v) { return Math.max(0, Math.min(1, v)); };
  function draw(now) {
    if (done) return; requestAnimationFrame(draw);
    try {
      t += Math.min(0.05, last ? (now - last) / 1000 : 0); last = now; // a stall while the game boots pauses the line, never skips it
      var d = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
      if (!out && t > 2.35) out = now; var o = out ? clamp((now - out) / 520) : 0; if (o >= 1) return gone();
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); var u = Math.min(W, H) / 19, e = o * o * (3 - 2 * o), R = Math.hypot(W, H) * 0.55 * e, X = W / 2, Y = H / 2;
      g.save(); g.beginPath(); g.rect(0, 0, W, H); if (R > 0) g.arc(X, Y, R, 0, 6.2832, true); g.clip("evenodd"); // the flash opens as a round gate
      var b = g.createRadialGradient(X, Y, 0, X, Y, Math.max(W, H) * 0.7); b.addColorStop(0, "#1d5266"); b.addColorStop(0.6, "#0f3042"); b.addColorStop(1, "#061722"); g.fillStyle = b; g.fillRect(0, 0, W, H);
      g.strokeStyle = "rgba(3,14,22,.35)"; g.lineWidth = 2; g.beginPath(); for (var y = 0, r = 0; y < H; y += u * 1.6, r++) { g.moveTo(0, y); g.lineTo(W, y); for (var x = (r % 2) * u * 1.6; x < W; x += u * 3.2) { g.moveTo(x, y); g.lineTo(x, y + u * 1.6); } } g.stroke();
      g.translate(X, Y); g.scale(u, u); var k = clamp(t / 1.45), reach = all * (1 - Math.pow(1 - k, 1.7)), hx = P[0][0], hy = P[0][1]; g.lineJoin = "miter"; g.lineCap = "square";
      for (var s = 0; s < 3; s++) { g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (i = 1; i < P.length && L[i - 1] < reach; i++) { var f = Math.min(1, (reach - L[i - 1]) / (L[i] - L[i - 1])); hx = P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f; hy = P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f; g.lineTo(hx, hy); } g.lineWidth = [1.12, 0.86, 0.3][s]; g.strokeStyle = ["#04121b", "#d9952e", "#ffe09a"][s]; g.save(); if (s === 0) g.translate(0.14, 0.2); g.stroke(); g.restore(); }
      if (k < 1) { var h = g.createRadialGradient(hx, hy, 0, hx, hy, 2); h.addColorStop(0, "rgba(255,240,190,.95)"); h.addColorStop(1, "rgba(255,190,80,0)"); g.fillStyle = h; g.fillRect(hx - 2, hy - 2, 4, 4); }
      var m = clamp((t - 1.35) / 0.42), q = 1 - m * m * m, a = clamp((t - 1.3) / 0.12); if (a > 0) { g.globalAlpha = a; var S = 2.1; g.lineWidth = 0.35; g.strokeStyle = "#04121b"; g.fillStyle = "#2fd0cf"; g.save(); g.translate(-0.05 - q * 11, -0.7); g.beginPath(); g.moveTo(-S, -S * 0.6); g.lineTo(-S * 0.45, -S * 0.6); g.lineTo(0, -S * 0.05); g.lineTo(S * 0.45, -S * 0.6); g.lineTo(S, -S * 0.6); g.lineTo(0, S * 0.75); g.closePath(); g.stroke(); g.fill(); g.restore(); g.fillStyle = "#ff6b57"; g.beginPath(); g.arc(q * 11, 1.5, 1.25, 0, 6.2832); g.stroke(); g.fill(); g.globalAlpha = 1; }
      var z = clamp((t - 1.77) / 0.5); if (t > 1.77 && z < 1) { g.strokeStyle = "rgba(255,240,200," + (1 - z) + ")"; g.lineWidth = 0.5 * (1 - z) + 0.05; g.beginPath(); for (i = 0; i < 20; i++) { var n = (i / 20) * 6.2832, r0 = 2 + z * 6, r1 = r0 + 3 * (1 - z) + (i % 2); g.moveTo(Math.sin(n) * r0, Math.cos(n) * r0); g.lineTo(Math.sin(n) * r1, Math.cos(n) * r1); } g.stroke(); } g.restore();
      if (t > 1.77 && t < 1.95) { g.fillStyle = "rgba(255,246,220," + (1 - (t - 1.77) / 0.18) * 0.7 + ")"; g.fillRect(0, 0, W, H); }
    } catch (e) { gone(); }
  }
  requestAnimationFrame(draw);
})();
