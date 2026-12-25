/*
 * intro.js — the opening sting: a labyrinth engraved in gold (art/ui/maze.webp, made by tools/art) is uncovered from the outside in, and when the line reaches the
 * middle a staff and a sword cross over it, the heart lights up and the curtain opens onto the game. It loops: the line then drains into the middle and
 * starts again, so it can stay up for as long as an update takes.
 *
 * NOTHING HERE IS DRAWN PER FRAME. The game boots underneath and holds the main thread for long stretches, and the
 * first version, a canvas painted from requestAnimationFrame, stood still with it. Every stretch is a window
 * slid over its piece of the picture while the piece slides back as much, by transform alone, so the browser's compositor keeps the line going whatever the main thread is doing.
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
  var LAP = 4600, DRAWN = 1900, DRAIN = 2700, DRY = 4300, HOME = 2300, LONGEST = 6000, STUCK = 22000; // ms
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

  /** one stretch of the way: a window as large as the stretch, and in it that part of the picture (16 of our units across) */
  function bar(maze, i) {
    var a = P[i - 1], b = P[i], h = 0.86, sx = Math.sign(b[0] - a[0]), sy = Math.sign(b[1] - a[1]), x = Math.min(a[0], b[0]) - h, y = Math.min(a[1], b[1]) - h, w = Math.abs(b[0] - a[0]) + 2 * h, t = Math.abs(b[1] - a[1]) + 2 * h;
    var pane = el(maze, box(x, y, w, t) + "overflow:hidden"), art = el(pane, "inset:0;background:url(art/ui/maze.webp) " + u(-x - 8) + " " + u(-y - 8) + "/" + u(16) + " " + u(16) + " no-repeat");
    function slide(k) { return [[-1, 0], [-1, drawn(L[i - 1])], [0, drawn(L[i])], [0, drained(L[i - 1])], [1, drained(L[i])], [1, 1]].map(function (s) { return { transform: "translate(" + sx * s[0] * k * 100 + "%," + sy * s[0] * k * 100 + "%)", offset: s[1] }; }); }
    return [lap(pane, slide(1)), lap(art, slide(-1))];
  }

  function raise() {
    if (up) return;
    var c = document.createElement("div"), maze, bars = [], glows, front, heart, word, calm = 0, last = 0, born = performance.now(), leaving = false;
    c.id = "intro"; c.dataset.shut = "";
    c.style.cssText = "position:fixed;inset:0;z-index:50;overflow:hidden;touch-action:none;--u:calc(100vmin/19);background:" +
      "radial-gradient(circle at 50% 50%,#2a313b,#161b21 45%,#07090c 85%)";
    maze = el(c, "left:50%;top:50%;width:0;height:0");
    for (i = 1; i < P.length; i++) bars = bars.concat(bar(maze, i));
    front = el(maze, box(-2, -2, 4, 4) + "background:radial-gradient(closest-side,rgba(255,240,190,.9),rgba(255,190,80,0))");
    glows = [lap(front, P.map(function (p, n) { return { transform: "translate(" + p[0] * 25 + "%," + p[1] * 25 + "%)", opacity: 1, offset: drawn(L[n]) }; })
      .concat([{ transform: "translate(0%,0%)", opacity: 0, offset: DRAIN / LAP }, { transform: "translate(0%,0%)", opacity: 0, offset: 1 }]))];
    // the two weapons, each along its own length: the staff first, the sword over it as the heart lights. Among the bars, since they too stand still when the curtain opens
    [["staff", 1, 1380, 1720], ["sword", -1, 1560, 1900]].forEach(function (a) {
      var far = "translate(" + a[1] * 75 + "%,75%)", past = "translate(" + a[1] * -2.5 + "%,-2.5%)";
      bars.push(lap(el(maze, box(-7.4, -7.4, 14.8, 14.8) + "background:url(art/ui/" + a[0] + "-long.webp) center/contain no-repeat"), [{ transform: far, opacity: 0, offset: 0 }, { transform: far, opacity: 0, offset: a[2] / LAP, easing: "cubic-bezier(.5,0,.9,.6)" }, { transform: past, opacity: 1, offset: a[3] / LAP, easing: "ease-out" },
        { transform: "none", opacity: 1, offset: (a[3] + 130) / LAP }, { transform: "none", opacity: 1, offset: DRAIN / LAP, easing: "ease-in" }, { transform: far, opacity: 0, offset: (DRAIN + 600) / LAP }, { transform: far, opacity: 0, offset: 1 }]));
    });
    heart = el(maze, box(-9, -9, 18, 18) + "background:radial-gradient(closest-side,rgba(255,236,180,.85),rgba(255,190,80,.35) 35%,rgba(255,190,80,0))");
    glows.push(lap(heart, [{ transform: "scale(.2)", opacity: 0, offset: 0 }, { transform: "scale(.2)", opacity: 0, offset: (DRAWN - 120) / LAP }, { transform: "scale(.8)", opacity: 1, offset: (DRAWN + 200) / LAP }, { transform: "scale(1)", opacity: 0, offset: (DRAIN + 300) / LAP }, { transform: "scale(1)", opacity: 0, offset: 1 }]));
    word = el(c, "left:0;right:0;bottom:max(3vmin,env(safe-area-inset-bottom));text-align:center;color:#f7e9c8;font-weight:700;font-size:18px;text-shadow:0 2px 3px #07090c"); word.setAttribute("role", "status");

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
    // the line waits for its pictures, but not for long
    function go() { if (!glows) return; bars.concat(glows).forEach(function (b) { b.play(); }); glows = null; }
    bars.concat(glows).forEach(function (b) { b.pause(); }); Promise.all(["maze", "staff-long", "sword-long"].map(function (n) { var art = new Image(); art.src = "art/ui/" + n + ".webp"; return art.decode(); })).then(go, go); setTimeout(go, 900);
    up = c; document.body.appendChild(c); window.addEventListener("pointerdown", press, true); window.addEventListener("keydown", press, true);
    setTimeout(gone, STUCK); requestAnimationFrame(watch);
  }
  document.addEventListener("arcade:updating", raise); raise();
})();
