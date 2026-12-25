/*
 * intro.js — the opening sting: a labyrinth draws itself in brass from the outside in, and when the line reaches the
 * middle the heart lights up and the curtain opens onto the game. It loops: the line then drains into the middle and
 * starts again, so it can stay up for as long as an update takes.
 *
 * NOTHING HERE IS DRAWN PER FRAME. The game boots underneath and holds the main thread for long stretches, and the
 * first version, a canvas painted from requestAnimationFrame, stood still with it. Every wall is a plain bar moved by
 * transform and opacity alone, so the browser's compositor keeps the line going whatever the main thread is doing.
 *
 * THE FIRST FRAME OF THE GAME IS THE WORST: every shader is built then, and that stalls the graphics chip the bars
 * move on too. So the game draws nothing while data-shut is set (js/main.js). It is lifted when the light is home and
 * the finished labyrinth stands still, where a stall cannot be seen, and there it stands until the game runs evenly.
 *
 * A curtain, never a gate: it opens then, after six seconds at the latest,
 * and any tap or key opens it and goes no further. Nothing at all with reduced motion. The exception is an update:
 * while <html data-updating> is set (arcade/update-on-open.js, js/update.js; both announce it with "arcade:updating")
 * it loops, says so, and swallows every press, because the page is about to reload.
 */
(function () {
  "use strict";
  try { if (matchMedia("(prefers-reduced-motion: reduce)").matches || !Element.prototype.animate) return; } catch (e) { return; }
  var LAP = 4600, DRAWN = 1900, DRAIN = 2700, DRY = 4300, HOME = 2050, LONGEST = 6000, STUCK = 22000; // ms
  var P = [[-6, 7], [-6, -6], [6, -6], [6, 6], [-4, 6], [-4, -4], [4, -4], [4, 4], [-2, 4], [-2, -2], [2, -2], [2, 2], [0, 2], [0, 0]], L = [0], i;
  for (i = 1; i < P.length; i++) L[i] = L[i - 1] + Math.abs(P[i][0] - P[i - 1][0]) + Math.abs(P[i][1] - P[i - 1][1]);
  var all = L[P.length - 1], root = document.documentElement, up = null;
  /** when in the lap (0..1) the line's front, or later its tail, has come this far */
  function drawn(l) { return ((1 - Math.pow(1 - l / all, 1 / 1.7)) * DRAWN) / LAP; }
  function drained(l) { return (DRAIN + Math.pow(l / all, 1 / 1.4) * (DRY - DRAIN)) / LAP; }
  function el(into, css) { var e = document.createElement("div"); e.style.cssText = "position:absolute;" + css; into.appendChild(e); return e; }
  function u(n) { return "calc(var(--u)*" + n + ")"; }
  function box(x, y, w, h) { return "left:" + u(x) + ";top:" + u(y) + ";width:" + u(w) + ";height:" + u(h) + ";"; }
  function lap(e, frames) { return e.animate(frames, { duration: LAP, iterations: Infinity }); }

  function bar(maze, i, wide, colour, dx, dy) {
    var a = P[i - 1], b = P[i], h = wide / 2, sx = Math.sign(b[0] - a[0]), sy = Math.sign(b[1] - a[1]);
    var e = el(maze, box(Math.min(a[0], b[0]) - h + dx, Math.min(a[1], b[1]) - h + dy, Math.abs(b[0] - a[0]) + wide, Math.abs(b[1] - a[1]) + wide) +
      "background:" + colour + ";transform-origin:" + (sx < 0 ? "100%" : "0") + " " + (sy < 0 ? "100%" : "0"));
    var none = sx ? "scale(0,1)" : "scale(1,0)", still = "translate(0%,0%) ", past = "translate(" + sx * 100 + "%," + sy * 100 + "%) ";
    return lap(e, [
      { transform: still + none, offset: 0 }, { transform: still + none, offset: drawn(L[i - 1]) }, { transform: still + "scale(1,1)", offset: drawn(L[i]) },
      { transform: still + "scale(1,1)", offset: drained(L[i - 1]) }, { transform: past + none, offset: drained(L[i]) }, { transform: past + none, offset: 1 },
    ]);
  }

  function raise() {
    if (up) return;
    var c = document.createElement("div"), maze, bars = [], front, heart, word, calm = 0, last = 0, born = performance.now(), leaving = false;
    c.id = "intro"; c.dataset.shut = "";
    c.style.cssText = "position:fixed;inset:0;z-index:50;overflow:hidden;touch-action:none;--u:calc(100vmin/19);background:" +
      "linear-gradient(rgba(3,14,22,.3) 0 2px,transparent 2px) 50% 50%/100% calc(var(--u)*1.6)," +
      "linear-gradient(90deg,rgba(3,14,22,.3) 0 2px,transparent 2px 50%) 0 0/calc(var(--u)*3.2) calc(var(--u)*3.2)," +
      "radial-gradient(circle at 50% 50%,#2a313b,#161b21 45%,#07090c 85%)";
    maze = el(c, "left:50%;top:50%;width:0;height:0");
    for (i = 1; i < P.length; i++) bars.push(bar(maze, i, 1.12, "#04121b", 0.14, 0.2));
    for (i = 1; i < P.length; i++) bars.push(bar(maze, i, 0.86, "#d9952e", 0, 0));
    for (i = 1; i < P.length; i++) bars.push(bar(maze, i, 0.3, "#ffe09a", 0, 0));
    front = el(maze, box(-2, -2, 4, 4) + "background:radial-gradient(closest-side,rgba(255,240,190,.9),rgba(255,190,80,0))");
    lap(front, P.map(function (p, n) { return { transform: "translate(" + p[0] * 25 + "%," + p[1] * 25 + "%)", opacity: 1, offset: drawn(L[n]) }; })
      .concat([{ transform: "translate(0%,0%)", opacity: 0, offset: DRAIN / LAP }, { transform: "translate(0%,0%)", opacity: 0, offset: 1 }]));
    heart = el(maze, box(-9, -9, 18, 18) + "background:radial-gradient(closest-side,rgba(255,236,180,.85),rgba(255,190,80,.35) 35%,rgba(255,190,80,0))");
    lap(heart, [{ transform: "scale(.2)", opacity: 0, offset: 0 }, { transform: "scale(.2)", opacity: 0, offset: (DRAWN - 120) / LAP }, { transform: "scale(.8)", opacity: 1, offset: (DRAWN + 200) / LAP }, { transform: "scale(1)", opacity: 0, offset: (DRAIN + 300) / LAP }, { transform: "scale(1)", opacity: 0, offset: 1 }]);
    word = el(c, "left:0;right:0;bottom:max(3vmin,env(safe-area-inset-bottom));text-align:center;color:#fff7e6;font-weight:800;font-size:17px;text-shadow:0 2px 3px #04121b"); word.setAttribute("role", "status");

    function gone() { if (!up) return; up = null; c.remove(); window.removeEventListener("pointerdown", press, true); window.removeEventListener("keydown", press, true); }
    function open() {
      if (leaving) return; leaving = true; delete c.dataset.shut;
      maze.animate([{ transform: "scale(1)" }, { transform: "scale(2.2)" }], { duration: 480, easing: "ease-in", fill: "forwards" }); // in through the heart
      c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: "ease-in", fill: "forwards" }); setTimeout(gone, 480);
    }
    function press(e) { e.preventDefault(); e.stopImmediatePropagation(); if (!("updating" in root.dataset)) open(); }
    function watch(now) {
      if (!up || leaving) return; requestAnimationFrame(watch);
      calm = now - last < 40 ? calm + 1 : 0; last = now; var busy = "updating" in root.dataset, says = busy ? (root.lang === "en" ? "Updating …" : "Oppdaterer …") : "";
      if (word.textContent !== says) word.textContent = says;
      if (busy) { if (!("shut" in c.dataset)) { c.dataset.shut = ""; bars.forEach(function (b) { b.play(); }); } return; }
      if (now - born > LONGEST) return open(); var at = bars[0].currentTime % LAP;
      if (!("shut" in c.dataset)) { if (calm > 6) open(); }
      else if (at > HOME && at < DRAIN && window.battleMaze && document.readyState === "complete") { bars.forEach(function (b) { b.pause(); }); calm = 0; delete c.dataset.shut; }
    }
    up = c; document.body.appendChild(c); window.addEventListener("pointerdown", press, true); window.addEventListener("keydown", press, true);
    setTimeout(gone, STUCK); requestAnimationFrame(watch);
  }
  document.addEventListener("arcade:updating", raise); raise();
})();
