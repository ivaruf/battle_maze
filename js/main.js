/*
 * main.js — the table everything meets at: hands and bots into the simulation at 30 ticks a second, confirmed events
 * out to picture, sound and words, and the screens around it.
 *
 * Each visit gets a maze of its own, the same one for as long as the page is open, so its roads can be learned.
 * ?maze=N asks for a given maze and ?seed=N plays a given match. battleMaze.trace() in the console returns the running or last match as JSON: options,
 * the human's intentions tick by tick, and every confirmed event. It stays on this device.
 */
import { DT, HZ, TEAMS, KNIGHT, WEAPONS, LEVEL, MATCH } from "./config.js";
import { t, getLang, setLang, paintStatic } from "./i18n.js";
import { createMatch, theMap } from "./sim/match.js";
import { inSight, seesPoint } from "./sim/sight.js";
import { createScene } from "./render/scene.js";
import { createOverlay } from "./render/overlay.js";
import { createChart } from "./render/chart.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { createGovernor, savedLevel } from "./quality.js";

const $ = (id) => document.getElementById(id), show = (id, yes) => ($(id).hidden = !yes);
if (!window.BABYLON) { $("crash").textContent = t("crash"); show("crash", true); throw Error("no Babylon"); }

const NAMES = ["Brage", "Hild", "Sverre", "Tora", "Magne", "Liv", "Odd", "Ragna", "Kåre", "Vigdis", "Geir", "Eir"];
const number = (k, d) => { const v = parseInt(new URLSearchParams(location.search).get(k), 10); return Number.isFinite(v) ? v : d; };
const maze = number("maze", 1 + Math.floor(Math.random() * 9999)), map = theMap(maze), chart = createChart($("chart"), map), level = savedLevel(), scene = createScene($("view"), map, level), over = createOverlay($("over")), audio = createAudio();
const input = createInput({ canvas: $("view"), touch: $("touch"), stick: $("stick"), attack: $("attack"), guard: $("guard"), take: $("take") });
const governor = createGovernor(level, (l) => scene.quality(l)), asked = number("seed", null);
const load = (k, d, ok) => { try { const v = localStorage.getItem(`battle_maze.${k}.v1`); return ok(v) ? v : d; } catch { return d; } }, save = (k, v) => { try { localStorage.setItem(`battle_maze.${k}.v1`, v); } catch { /* not remembered */ } };
const pick = { size: load("size", "4", (v) => ["1", "2", "4", "6"].includes(v)), role: load("role", "knight", (v) => ["knight", "mage"].includes(v)), skill: load("skill", "normal", (v) => ["easy", "normal", "hard"].includes(v)) };

let match, mine = null, mode = "title", paused = false, acc = 0, time = 0, record = [], endAt = 0, toastAt = 0, foe = null, shot = null, seenBy = new Set(), names = [];

function begin(human) {
  const seed = asked ?? (Math.random() * 2 ** 31) | 0;
  match = createMatch({ seed, maze, perTeam: human ? +pick.size : 5, skill: human ? pick.skill : "normal", humans: human ? [0] : [], role: pick.role, ...(human ? {} : { ticks: 1e7, delve: 60 * HZ, countdown: 1 }) });
  mine = human ? 0 : null; record = []; acc = 0; foe = shot = null; seenBy.clear(); stop = 0; names = match.world.knights.map((_, i) => NAMES[(i + (seed % 12) + 12) % 12]);
  if (!human) for (let i = 0; i < 420; i++) match.step(); // the start screen opens on a fight already going
  scene.show(match.world); over.clear(); chart.clear(); governor.hold(); endAt = 0;
}
const who = (id) => (id === mine ? t("you") : match.world.units[id].kind ? t(`a.${match.world.units[id].kind}`) : names[id]), me = () => (mine === null ? null : match.world.knights[mine]);
const live = () => mode === "play" && !paused;

/* ---------- what happened ---------- */
function say(text, kind = "") { const e = $("toast"); e.textContent = text; e.className = `on ${kind}`; toastAt = 1.7; }
function handle(e) {
  if (mode === "play") record.push(e);
  if (e.type !== "end" && e.type !== "start" && e.type !== "gates") scene.event(e, mine, mine === null || ((e.who === mine || e.whom === mine) && e.type !== "burst") || (e.x !== undefined && seesPoint(map, me(), e.x, e.z)));
  const at = e.x === undefined ? null : { x: e.x, z: e.z }, my = mine !== null && (e.who === mine || e.whom === mine || !!e.by?.includes(mine)), quiet = mode === "title" ? 0 : 1; if (!quiet) return;
  const hush = { at: my ? null : at, gain: my ? 1 : 0.8 };
  if (e.type === "swing") audio.play(e.weapon === "ember" || e.weapon === "javelin" ? "swing-staff" : e.weapon === "cudgel" ? "swing-mace" : e.weapon === "maul" ? "swing-axe" : `swing-${e.weapon}`, { ...hush, gain: my ? 0.9 : 0.5 });
  if (e.type === "cast" && !WEAPONS[e.weapon].thrown) audio.play("cast", hush);
  if (e.type === "burst" && !WEAPONS[e.weapon].thrown) audio.play(WEAPONS[e.weapon].blast ? "fire" : "bolt", { at, gain: 0.8 });
  if (e.type === "hit") audio.play(WEAPONS[e.weapon].speed && !WEAPONS[e.weapon].thrown ? "bolt" : ["sword", "cudgel", "javelin"].includes(e.weapon) ? "hit" : "hit-heavy", hush);
  if (e.type === "block") audio.play("block", hush);
  if (e.type === "parry") { audio.play("parry", hush); if (e.whom === mine) say(t(e.back ? "returned" : "parried"), "good"); }
  if (my && WEIGHT[e.type]) { const small = [e.who, e.whom].some((i) => match.world.units[i]?.kind && match.world.units[i].kind !== "captain"); stop = Math.max(stop, small ? 0.018 : WEAPONS[e.weapon].speed && e.whom !== mine && e.type !== "defeat" ? 0.02 : WEIGHT[e.type]); if (input.fingers) navigator.vibrate?.(e.whom === mine ? 30 : 15); }
  if (e.type === "break") { audio.play("guard-break", hush); if (e.whom === mine) say(t("broken"), "bad"); else if (e.who === mine) say(t("broke"), "good"); }
  if (["hit", "block", "break", "parry"].includes(e.type) && me() && !my && !sees(match.world.units[e.whom]) && Math.hypot(e.x - me().x, e.z - me().z) < 26) over.clash(e.x, e.z, 1);
  if (e.type === "take") { audio.play("take", hush); if (e.who === mine) { say(t("got", e.kind), "good"); paintGear(); } }
  const worth = e.gain?.find(([id]) => id === mine)?.[1]; if (worth && me().level < LEVEL.top && Math.hypot(e.x - me().x, e.z - me().z) < 18) over.gain(e.x, e.z, `+${worth}`);
  if (e.type === "slain") { audio.play("defeat", { at, gain: my ? 0.75 : 0.5, rate: 1.12 }); if (e.kind === "captain" && e.by.includes(mine)) { say(t("felled", t("a.captain")), "good"); audio.play("point"); } }
  if (e.type === "level" && e.who === mine) { audio.play("level"); say(t("level", e.level), "good"); }
  if (e.type === "gates") { audio.play("gates"); $("stage").textContent = t("stage.fight"); $("call-top").textContent = t("goal.fight"); $("call-big").textContent = t("gates"); $("call-tip").textContent = ""; $("call").className = "go words"; show("call", true); setTimeout(() => { if (match.world.phase === "fight") show("call", false); }, 2600); }
  if (e.type === "spawn" && e.who === mine) { audio.play("spawn"); paintGear(); }
  if (e.type === "defeat") {
    audio.play("defeat", hush); $("s0").textContent = e.score[0]; $("s1").textContent = e.score[1];
    if (e.whom === mine) say(match.world.units[e.by[0]].alive || match.world.units[e.by[0]].kind ? t("fell", who(e.by[0])) : t("both", who(e.by[0])), "bad"); else if (e.by.includes(mine)) { say(t("felled", who(e.whom)), "good"); audio.play("point"); }
  }
  if (e.type === "start") { audio.play("start"); $("call-big").textContent = t("go"); $("call").classList.add("go"); setTimeout(() => show("call", false), 700); }
  if (e.type === "end") { audio.play("end"); audio.bed("menu"); endAt = 2.1; input.enable(false); show("take", false); scene.fanfare(e.winner); const won = e.winner === me().team; setTimeout(() => audio.play(e.winner === null || won ? "win" : "lose"), 1100); $("call-top").textContent = ""; $("call-tip").textContent = ""; $("call-big").textContent = verdict(); $("call").className = "go"; show("call", true); }
}
const verdict = () => { const w = match.world.result.winner; return w === null ? t("draw") : w === me().team ? t("won") : t("win", t(TEAMS[w].key)); };
const sees = (k) => mine === null || k.id === mine || seenBy.has(k.id), spot = (s) => seesPoint(map, me(), s.x, s.z);
// The moment a blow of yours or on you lands, time almost stands still: that is its weight. shortcut: it slows the whole
// match, which only works while it runs here alone; over a network it must become a pause in the drawing only.
const WEIGHT = { hit: 0.055, block: 0.04, parry: 0.13, break: 0.1, defeat: 0.12 }; let stop = 0;

const turned = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); let beat = 0;
function tick() {
  const w = match.world, m = me(); let hands = {};
  if (m) {
    shot = w.bolts.find((b) => { const x = m.x - b.x, z = m.z - b.z; return b.team !== m.team && x * b.dx + z * b.dz > 0 && Math.abs(x * b.dz - z * b.dx) < 1; }) ?? null;
    if (++beat % 3 === 0) { inSight(w, m, seenBy, w.live); chart.learn(w, m); foe = null; const W = WEAPONS[m.weapon]; let bd = W.speed ? 15 : 5; const px = W.speed && !input.fingers ? input.pointer(scene, m) : null; for (const k of w.live) if (k.team !== m.team && k.alive && seenBy.has(k.id)) { const l = Math.hypot(k.x - m.x, k.z - m.z), d = px === null ? l - (k.state === "windup" ? 1.5 : 0) : l > 15 ? 99 : turned(Math.atan2(k.x - m.x, k.z - m.z), px) * 20; if (d < bd) (bd = d), (foe = k); }
      if (foe && W.speed) { const s = Math.hypot(foe.x - m.x, foe.z - m.z) / W.speed + (m.state === "windup" ? m.t : W.windup) * DT * 0.7; foe = { x: foe.x + foe.vx * s, z: foe.z + foe.vz * s, far: true }; } } // a bolt is helped to where they will be
    hands = { [mine]: input.intent(input.aim(scene, m, foe, shot)) }; audio.listen(m.x, m.z, map.clear);
    if (w.phase === "countdown" && w.countdown % HZ === 0) { audio.play("tick"); }
    if (w.phase === "fight" && w.shut && w.delve <= 10 * HZ && w.delve % HZ === 0) { audio.play("tick", { gain: 1.1 }); if (w.delve === 10 * HZ) say(t("soon"), "good"); }
    if (w.phase === "fight" && w.left <= 10 * HZ && w.left % HZ === 0) { audio.play("tick", { gain: 1.1 }); if (w.left === 10 * HZ) say(t("last"), "good"); }
  }
  for (const e of match.step(hands)) handle(e);
  if (m) for (const k of w.live) { const v = Math.hypot(k.vx, k.vz); if (k.alive && v > 2.5 && (w.tick + k.id * 5) % 9 === 0) audio.play("step", { at: k.id === mine ? null : k, gain: k.id === mine ? 0.6 : 0.8, gap: 0.05 }); }
}

/* ---------- the HUD ---------- */
const GLYPH = { sword: "M19 3 8.500 13.500M5.500 11.500l7 7M8.500 15.500 4 20", axe: "M6 21 15 6M12 4c4-2 8 1 8 6-3-1-6-1-9 0", mace: "M5 20 13 11M13 11a4.500 4.500 0 1 0 4-6.500 4.500 4.500 0 0 0-4 6.500M20 3l1-1M21 9h2M14 2l-1-1", shield: "M12 3 5 5.500v6c0 4.500 3 7.500 7 9.500 4-2 7-5 7-9.500v-6Z", staff: "M5 21 14.500 9.500M17.500 2.500l1.300 3.200 3.200 1.300-3.200 1.300-1.300 3.200-1.300-3.200L13 7l3.200-1.300Z", ember: "M5 21 12.500 12M16 2c.5 3 4.500 4 4.500 8a4.500 4.500 0 0 1-9 0c0-2 1.500-3 2-4.500 1 .5 1.500 1 1.500 2 1-1.500 1.500-3 1-5.500Z" }, SWORDS = $("attack").querySelector("path").getAttribute("d");
const tip = () => t(`tip.${input.fingers ? "touch" : "keys"}${me()?.role === "mage" ? ".mage" : ""}`);
function paintGear() { const m = me(); if (!m) return; const slot = (k) => `<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${GLYPH[k]}"/></svg>${t(k)}</span>`; const mage = m.role === "mage", b = $("attack"); b.querySelector("path").setAttribute("d", mage ? GLYPH.staff : SWORDS); b.title = t(mage ? "cast" : "attack"); b.setAttribute("aria-label", b.title); $("gear").innerHTML = slot(m.weapon) + (m.shield ? slot("shield") : ""); }
let shownTime = -1, offered = null, charted = 0; const hp = document.querySelector("#me .hp"), gd = document.querySelector("#me .gd"), xp = document.querySelector("#me .xp");
function paintHud(dt) {
  if (toastAt > 0 && (toastAt -= dt) <= 0) $("toast").className = "";
  const w = match.world, m = me(); if (!m) return;
  const left = Math.ceil((w.shut ? w.delve : w.left) / HZ); if (left !== shownTime) { shownTime = left; $("clock").textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`; $("clock").classList.toggle("last", left <= 10); }
  hp.firstElementChild.style.scale = `${Math.max(0, m.hp) / m.max} 1`; gd.firstElementChild.style.scale = `${m.guard / KNIGHT.guard} 1`; hp.classList.toggle("low", m.hp < m.max * 0.35); $("lv").textContent = m.level; xp.firstElementChild.style.scale = `${m.level >= LEVEL.top ? 1 : m.xp / LEVEL.need(m.level)} 1`; if ((charted -= dt) <= 0) (charted = 0.2), chart.draw(w, m, seenBy);
  if (w.phase === "countdown") $("call-big").textContent = Math.ceil(w.countdown / HZ);
  const s = live() && w.phase === "fight" && m.alive ? w.offer(m) : null;
  if (s !== offered) { offered = s; show("take", !!s); if (s) $("take").lastElementChild.textContent = s.kind === "axe" && m.shield ? t("take.two") : s.kind === "shield" && WEAPONS[m.weapon].twoHands ? t("take.drop") : t("take", s.kind); }
  if (s) { const p = scene.project(s.x, 2.7, s.z), half = $("take").offsetWidth / 2 + 8; $("take").style.left = `${Math.max(half, Math.min(innerWidth - half, p.x))}px`; $("take").style.top = `${Math.max(120, p.y)}px`; }
}

/* ---------- screens ---------- */
function title() { mode = "title"; paused = false; input.enable(false); begin(false); for (const id of ["hud", "end", "panel", "scrim", "call", "take"]) show(id, false); show("menu", true); $("toast").className = ""; audio.bed("menu"); $("play").focus({ preventScroll: true }); }
function start() {
  mode = "play"; paused = false; begin(true); for (const id of ["menu", "end", "panel", "scrim", "take"]) show(id, false); $("s0").textContent = $("s1").textContent = "0"; shownTime = -1; offered = null; show("hud", true); input.enable(true); audio.bed("battle"); paintGear(); $("stage").textContent = t("stage.delve");
  $("call").className = ""; $("call-top").textContent = t("goal", MATCH.delve / HZ / 60); $("call-tip").innerHTML = tip(); show("call", true); document.activeElement?.blur();
}
function finish() {
  mode = "end"; const w = match.world, m = me(); show("call", false); show("hud", false); $("end-title").textContent = verdict(); $("end-kicker").textContent = t("of", w.knights.length / 2);
  $("end-score").innerHTML = `<b class="cyan">${w.score[0]}</b><i>–</i><b class="coral">${w.score[1]}</b>`; $("end-score").setAttribute("aria-label", `${t(TEAMS[0].key)} ${w.score[0]}, ${t(TEAMS[1].key)} ${w.score[1]}`);
  $("end-table").tHead.innerHTML = `<tr><th>${t("col.name")}</th><th>${t("col.level")}</th><th>${t("col.slain")}</th><th>${t("col.felled")}</th><th>${t("col.falls")}</th></tr>`; const best = [...w.knights].sort((a, b) => b.kills - a.kills || a.falls - b.falls || a.id - b.id), rows = best.slice(0, 5); if (!rows.includes(m)) rows[4] = m;
  $("end-table").tBodies[0].innerHTML = rows.map((k) => `<tr class="${TEAMS[k.team].shape}${k === m ? " me" : ""}"><td>${who(k.id)}</td><td>${k.level}</td><td>${k.slain}</td><td>${k.kills}</td><td>${k.falls}</td></tr>`).join(""); show("end", true); $("again").focus({ preventScroll: true });
}
function openPanel(yes) {
  if (yes === !$("panel").hidden) return; const inPlay = mode === "play"; if (inPlay && endAt > 0) return;
  paused = yes && inPlay; input.enable(live()); show("panel", yes); show("scrim", yes && mode !== "title"); if (mode === "title") show("menu", !yes); if (mode === "end") show("end", !yes);
  if (yes) { $("panel-title").textContent = t(inPlay ? "paused" : "settings"); for (const [id, on] of [["resume", inPlay], ["match-tools", inPlay], ["panel-back", !inPlay]]) show(id, on); show("take", false); offered = null; $("panel").focus({ preventScroll: true }); } else { governor.hold(); (mode === "title" ? $("menu-open") : document.activeElement)?.blur?.(); }
}
const press = (id, f) => $(id).addEventListener("click", f);
press("play", start); press("again", start); press("restart", start); press("end-back", title); press("leave", title); press("resume", () => openPanel(false)); press("panel-back", () => openPanel(false)); press("menu-open", () => openPanel($("panel").hidden));
for (const [id, f] of [["role", (v) => v], ["size", (v) => v], ["skill", (v) => v]]) { const paint = () => { for (const b of $(id).children) b.setAttribute("aria-pressed", String(b.dataset.v === pick[id])); }; $(id).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; pick[id] = f(b.dataset.v); save(id, pick[id]); paint(); }); paint(); }
const paintMute = () => { const w = t(audio.muted ? "unmute" : "mute"); $("mute").setAttribute("aria-pressed", String(audio.muted)); $("mute").setAttribute("aria-label", w); $("mute").title = w; };
press("mute", () => { audio.mute(!audio.muted); paintMute(); }); paintMute();
for (const id of ["music", "sfx"]) { const r = $(id), out = $(`${id}-out`), paint = () => { out.textContent = r.value; r.style.setProperty("--v", `${r.value}%`); }; r.value = Math.round(audio.vol[id] * 100); paint(); r.addEventListener("input", () => { audio.set(id, r.value / 100); paint(); paintMute(); }); }
const paintLang = () => { for (const b of document.querySelectorAll("[data-lang]")) b.setAttribute("aria-pressed", String(b.dataset.lang === getLang())); };
for (const b of document.querySelectorAll("[data-lang]")) b.addEventListener("click", () => setLang(b.dataset.lang)); paintLang();

let refused = false; const doors = () => window.ArcadeExit && (window.ArcadeExit.framed() || window.ArcadeExit.standalone());
function paintDoors() { const yes = doors(); for (const id of ["quit", "panel-quit"]) { show(id, !!yes); if (yes) $(id).querySelector(".exit-label").textContent = refused ? t("exit.refused") : window.ArcadeExit.verb({ arcade: t("exit.arcade"), app: t("exit.close") }); } }
const quit = () => window.ArcadeExit.quit().then((how) => { if (how === "refused") (refused = true), paintDoors(); });
press("quit", quit); press("panel-quit", quit); paintDoors(); addEventListener("load", paintDoors);
document.addEventListener("arcade:lang", () => { paintLang(); paintMute(); paintDoors(); if (!$("panel").hidden) $("panel-title").textContent = t(mode === "play" ? "paused" : "settings"); if (mode !== "title") paintGear(); if (mode === "end") { const hid = $("end").hidden; finish(); show("end", !hid); } if (mode === "play" && match.world.phase === "countdown") { $("call-top").textContent = t("goal", MATCH.delve / HZ / 60); $("call-tip").innerHTML = tip(); } $("stage").textContent = t(match.world.shut ? "stage.delve" : "stage.fight"); $("toast").className = ""; });

addEventListener("keydown", (e) => {
  if (e.code === "KeyM" && !e.repeat && !e.ctrlKey && !e.metaKey) return $("mute").click(); if (e.code !== "Escape" || e.defaultPrevented) return; e.preventDefault(); if (e.repeat) return; // one step back, never two
  if (!$("panel").hidden) openPanel(false); else if (mode === "play") openPanel(true); else if (mode === "end") title(); else if (doors()) quit();
});
document.addEventListener("visibilitychange", () => { if (document.hidden && live() && !endAt) openPanel(true); });
// Upright on a touch device the turn card covers everything (css/style.css has the same query): the match waits under it.
const upright = matchMedia("(pointer: coarse) and (orientation: portrait)"), turnedUp = () => { if (upright.matches && live() && !endAt) openPanel(true); }; upright.addEventListener("change", turnedUp);
const fit = () => { scene.resize(); over.resize(); }; addEventListener("resize", fit); fit();

/* ---------- the loop ---------- */
let before = performance.now(); const view = { mine: null, aim: null, ax: 0, az: 0, sees, spot, open: (x, z) => mine === null || seesPoint(map, me(), x, z), win: false };
function frame(now) {
  requestAnimationFrame(frame); const ms = now - before, dt = Math.min(0.1, Math.max(0, ms / 1000)); before = now; if (upright.matches) return governor.hold(); governor.sample(ms); const slow = endAt > 0 ? 0.35 : stop > 0 ? 0.05 : 1; if (!paused) stop -= dt;
  if (!paused) { time += dt * slow; if (mode !== "end") acc += dt * slow; let n = 0; while (acc >= DT && n++ < 5) { acc -= DT; tick(); } if (n > 5) acc = 0; if (mode === "end") acc = DT * 0.999; }
  if (endAt > 0 && !paused && (endAt -= dt) <= 0) { endAt = 0; finish(); }
  const m = me(); view.mine = mine; view.win = endAt > 0 || mode === "end"; view.aim = m && live() ? input.aim(scene, m, foe, shot) : null; const [mx, mz] = m && live() ? input.move() : [0, 0], a = view.aim; view.ax = a === null ? 0 : Math.sin(a) * 0.7 + mx * 0.5; view.az = a === null ? 0 : Math.cos(a) * 0.7 + mz * 0.5;
  scene.frame(paused ? 0 : dt * slow, time, Math.min(1, acc / DT), view); if (m && mode === "play") { over.frame(paused ? 0 : dt, scene, match.world, mine, view.open); paintHud(dt); }
}
window.battleMaze = { trace: () => JSON.stringify({ build: "battle_maze", map: map.name, options: match.options, intents: match.log, events: record }), get world() { return match.world; }, scene };
paintStatic(); title(); requestAnimationFrame(frame);
