/*
 * main.js — the table everything meets at: hands and bots into the simulation at 30 ticks a second, confirmed events
 * out to picture, sound and words, and the screens around it.
 *
 * Each visit gets a maze of its own, the same one for as long as the page is open, so its roads can be learned.
 * ?maze=N asks for a given maze and ?seed=N plays a given match. battleMaze.trace() in the console returns the running or last match as JSON: options,
 * the human's intentions tick by tick, and every confirmed event. It stays on this device.
 *
 * WITH OTHERS (`net`) a session (js/net/session.js) steps the match instead: `sure` is what the host has settled and is
 * told as it is alone, `guess` is this device's own blows, shown at once. Nothing stops such a match: not a menu, not a hidden tab.
 */
import { DT, HZ, TEAMS, SIZES, KNIGHT, WEAPONS, ARMS, ARTS, ROLES, LEVEL, MOBS, MATCH, fits } from "./config.js";
import { pic, sign, mark, preload } from "./icons.js";
import { t, getLang, setLang, paintStatic } from "./i18n.js";
import { createMatch, theMap } from "./sim/match.js";
import { afresh } from "./sim/yard.js";
import { inSight, seesPoint } from "./sim/sight.js";
import { createScene } from "./render/scene.js";
import { createOverlay } from "./render/overlay.js";
import { createChart } from "./render/chart.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { createGovernor, savedLevel } from "./quality.js";
import { createHost, createGuest } from "./net/session.js";
import { roll, clean, crew, esc, LONGEST } from "./names.js";
import { createTogether } from "./together.js";

const $ = (id) => document.getElementById(id), show = (id, yes) => ($(id).hidden = !yes);
if (!window.BABYLON) { $("crash").textContent = t("crash"); show("crash", true); throw Error("no Babylon"); }

const number = (k, d) => { const v = parseInt(new URLSearchParams(location.search).get(k), 10); return Number.isFinite(v) ? v : d; };
const load = (k, d, ok) => { try { const v = localStorage.getItem(`battle_maze.${k}.v1`); return ok(v) ? v : d; } catch { return d; } }, save = (k, v) => { try { localStorage.setItem(`battle_maze.${k}.v1`, v); } catch { /* not remembered */ } };
const pick = { size: load("size", "4", (v) => ["1", "2", "4", "6"].includes(v)), teams: load("teams", "2", (v) => ["2", "3", "4", "6", "8"].includes(v)), role: load("role", "knight", (v) => ["knight", "mage"].includes(v)), skill: load("skill", "normal", (v) => ["easy", "normal", "hard"].includes(v)), get name() { return clean($("name").value) || $("name").placeholder; } };
let maze = number("maze", 1 + Math.floor(Math.random() * 9999)), teams = +pick.teams, map = theMap(maze, teams), chart = createChart($("chart"), $("atlas"), map); const level = savedLevel(), scene = createScene($("view"), map, level), over = createOverlay($("over")), audio = createAudio();
const input = createInput({ canvas: $("view"), touch: $("touch"), stick: $("stick"), attack: $("attack"), guard: $("guard"), take: $("take"), arts: [$("art1"), $("art2"), $("art3")], picks: [$("pick1"), $("pick2")], ground: () => map, unfold,
  ready: (n) => { const m = me(), W = ARTS[m?.arts[n]]; return m?.alive && match.world.phase === "fight" && W?.range && W.delay && !m.cool[n] ? m.arts[n] : null; } }); // the ones that fall on a place
const governor = createGovernor(level, (l) => scene.quality(l)), asked = number("seed", null);

let match, mine = null, mode = "title", paused = false, acc = 0, time = 0, record = [], endAt = 0, toastAt = 0, foe = null, shot = null, seenBy = new Set(), names = [], net = null, drill = false, home = maze; // drill: in the training ground (js/sim/yard.js). home: the maze to go back to

/** go: how a match with others starts, from js/net/room.js */
function begin(human, go = null) {
  net = null; if (go) {
    remaze(go.options.maze, go.options.teams); mine = go.mine; match = null;
    const session = go.host ? createHost({ match: createMatch(go.options), seats: go.seats, mine, send: together.net.send }) : createGuest({ options: go.options, seats: go.seats, mine, send: (v, fast) => together.net.send(0, v, fast) });
    net = { session, seats: go.seats }; match = session.match; names = crew(match.world.knights, go.options.seed, go.names);
    over.names = Object.fromEntries(go.seats.filter((q) => q !== mine).map((q) => [q, names[q]])); record = []; acc = 0; foe = shot = null; seenBy.clear(); stop = 0; scene.show(match.world); over.clear(); chart.clear(); governor.hold(); endAt = 0; return;
  }
  if (human) drill ? remaze("yard", 1) : remaze(home, +pick.teams); over.names = {}; const seed = asked ?? (Math.random() * 2 ** 31) | 0;
  match = createMatch(human && drill ? { seed, maze, teams, perTeam: 1, humans: [0], role: pick.role, level: LEVEL.top, delve: 1e9, ticks: 1e9, countdown: 1 } : { seed, maze, teams, perTeam: human ? +pick.size : Math.min(5, Math.ceil(16 / teams)), skill: human ? pick.skill : "normal", humans: human ? [0] : [], role: pick.role, ...(human ? {} : { ticks: 1e7, delve: 0, countdown: 1, level: 5 }) });
  mine = human ? 0 : null; record = []; acc = 0; foe = shot = null; seenBy.clear(); stop = 0; names = crew(match.world.knights, seed, human ? { 0: pick.name } : {});
  if (!human) for (let i = 0; i < 420; i++) match.step(); // the start screen opens on a fight already going, in the arena, where its camera stands
  scene.show(match.world); over.clear(); chart.clear(); governor.hold(); endAt = 0;
}
/** another maze, or the same number for another count of sides */
function remaze(n, sides = teams) { if (n === maze && sides === teams) return; if (n !== "yard") home = n; maze = n; teams = sides; map = theMap(n, sides); chart = createChart($("chart"), $("atlas"), map); scene.remap(map); if (mode === "title") begin(false); }
const who = (id) => (id === mine ? t("you") : match.world.units[id].kind ? t(`a.${match.world.units[id].kind}`) : names[id]), me = () => (mine === null ? null : match.world.knights[mine]);
const live = () => mode === "play" && !paused;

/* ---------- what happened ---------- */
function say(text, kind = "") { const e = $("toast"); e.textContent = text; e.className = `on ${kind}`; toastAt = 1.7; }
// what is heard as a blow is drawn back, and as it comes down
const DRAWN = { charge: "charge", whirl: "whirl", quake: "swing-mace", leap: "charge", ember: "swing-staff", ice: "swing-staff", javelin: "swing-staff", cudgel: "swing-mace", maul: "swing-axe", frost: "swing-staff", storm: "swing-staff", fan: "swing-staff", meteor: "swing-staff" };
const FALLS = { storm: ["storm", 1, 1], meteor: ["storm", 0.7, 1.2], quake: ["quake", 0.8, 1], leap: ["leap", 1, 1], frost: ["frost", 0.9, 1], ice: ["frost", 0.45, 1.5] };
function handle(e) {
  if (mode === "play") record.push(e);
  if (e.type !== "end" && e.type !== "start" && e.type !== "gates") scene.event(e, mine, mine === null || ((e.who === mine || e.whom === mine) && e.type !== "burst") || (e.x !== undefined && seesPoint(map, me(), e.x, e.z)));
  const at = e.x === undefined ? null : { x: e.x, z: e.z }, my = mine !== null && (e.who === mine || e.whom === mine || !!e.by?.includes(mine)), quiet = mode === "title" ? 0 : 1; if (!quiet) return;
  const hush = { at: my ? null : at, gain: my ? 1 : 0.8 };
  if (e.type === "blink" || e.type === "brace") audio.play(e.type, hush);
  if (e.type === "pick" && e.who === mine) { audio.play("take"); say(t(e.art), "good"); }
  if (e.type === "swing") audio.play(DRAWN[e.weapon] ?? `swing-${e.weapon}`, { ...hush, gain: my ? 0.9 : 0.5 });
  if (e.type === "cast" && !ARMS[e.weapon].thrown) audio.play("cast", hush);
  if (e.type === "burst" && !ARMS[e.weapon].thrown && e.weapon !== "blink") { const [cue, gain, rate] = FALLS[e.weapon] ?? [ARMS[e.weapon].blast ? "fire" : "bolt", 0.8, 1]; audio.play(cue, { at, gain, rate }); }
  if (e.type === "hit") audio.play(ARMS[e.weapon].speed && !ARMS[e.weapon].thrown ? "bolt" : ["sword", "cudgel", "javelin"].includes(e.weapon) ? "hit" : "hit-heavy", hush);
  if (drill && e.type === "hit" && e.who === mine) over.gain(e.x, e.z, e.damage); // what a blow is worth
  if (e.type === "block") audio.play("block", hush);
  if (e.type === "parry") { audio.play("parry", hush); if (e.whom === mine) say(t(e.back ? "returned" : "parried"), "good"); }
  if (my && WEIGHT[e.type]) { const small = [e.who, e.whom].some((i) => match.world.units[i]?.kind && match.world.units[i].kind !== "captain" && !MOBS[match.world.units[i].kind].fixed); stop = Math.max(stop, small ? 0.018 : ARMS[e.weapon].speed && e.whom !== mine && e.type !== "defeat" ? 0.02 : WEIGHT[e.type]); if (input.fingers) navigator.vibrate?.(e.whom === mine ? 30 : 15); }
  if (e.type === "break") { audio.play("guard-break", hush); if (e.whom === mine) say(t("broken"), "bad"); else if (e.who === mine) say(t("broke"), "good"); }
  if (["hit", "block", "break", "parry"].includes(e.type) && me() && !my && !sees(match.world.units[e.whom]) && Math.hypot(e.x - me().x, e.z - me().z) < 26) over.clash(e.x, e.z, 1);
  if (e.type === "take") { audio.play("take", hush); if (e.who === mine) { say(t("got", e.kind), "good"); paintGear(); } }
  const worth = e.gain?.find(([id]) => id === mine)?.[1]; if (worth && me().level < LEVEL.top && Math.hypot(e.x - me().x, e.z - me().z) < 18) over.gain(e.x, e.z, `+${worth}`);
  if (e.type === "slain") { audio.play("defeat", { at, gain: my ? 0.75 : 0.5, rate: 1.12 }); if (e.kind === "captain" && e.by.includes(mine)) { say(t("felled", t("a.captain")), "good"); audio.play("point"); } }
  if (e.type === "level" && e.who === mine) { audio.play("level"); const lv = $("lv"); lv.className = ""; void lv.offsetWidth; lv.className = "up"; const n = LEVEL.arts.indexOf(e.level); const a = n < 0 ? null : ROLES[me().role].arts[n]; say(!a ? t("level", e.level) : a.length > 1 ? t("art.pick", e.level) : t("art.new", e.level, t(a[0])), "good"); }
  if (e.type === "gates") { audio.play("gates"); paintStage(); $("call-top").textContent = t("goal.fight", teams); $("call-big").textContent = t("gates"); $("call-tip").textContent = ""; $("call").className = "go words"; show("call", true); setTimeout(() => { if (match.world.phase === "fight") show("call", false); }, 2600); }
  if (e.type === "spawn" && e.who === mine) { audio.play("spawn"); paintGear(); }
  if (e.type === "defeat") {
    audio.play("defeat", hush); paintScores();
    if (e.whom === mine) say(match.world.units[e.by[0]].alive || match.world.units[e.by[0]].kind ? t("fell", who(e.by[0])) : t("both", who(e.by[0])), "bad"); else if (e.by.includes(mine)) { say(t("felled", who(e.whom)), "good"); audio.play("point"); }
  }
  if (e.type === "start" && !drill) { audio.play("start"); $("call-big").textContent = t("go"); $("call").classList.add("go"); setTimeout(() => show("call", false), 700); }
  if (e.type === "end") { audio.play("end"); audio.bed("menu"); endAt = 2.1; input.enable(false); show("take", false); scene.fanfare(e.winner); const won = e.winner === me().team; setTimeout(() => audio.play(e.winner === null || won ? "win" : "lose"), 1100); $("call-top").textContent = ""; $("call-tip").textContent = ""; $("call-big").textContent = verdict(); $("call").className = "go"; show("call", true); }
}
const verdict = () => { const w = match.world.result.winner; return w === null ? t("draw") : w === me().team ? t("won") : t("win", t(TEAMS[w].key)); };
const sees = (k) => mine === null || k.id === mine || seenBy.has(k.id), spot = (s) => seesPoint(map, me(), s.x, s.z);
// The moment a blow of yours or on you lands, time almost stands still: that is its weight. Alone it slows the match
// itself; with others only the drawing holds its breath, because the match is everybody's.
const WEIGHT = { hit: 0.055, block: 0.04, parry: 0.13, break: 0.1, defeat: 0.12 }; let stop = 0;

const EARLY = new Set(["swing", "cast", "blink", "mark", "brace"]); // of your own: shown when you do it, not when the host has said so
/** the host is gone: everything is here already, so go on with it */
function alone() { if (!net || net.session.host) return; net.session = net.session.alone(); match = net.session.match; scene.show(match.world); over.names = {}; say(t("host.gone"), "bad"); toastAt = 3; }
const turned = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); let beat = 0;
function tick() {
  const w = match.world, m = me(); let hand = null;
  if (m) {
    shot = w.bolts.find((b) => { const x = m.x - b.x, z = m.z - b.z; return b.team !== m.team && x * b.dx + z * b.dz > 0 && Math.abs(x * b.dz - z * b.dx) < 1; }) ?? null;
    if (++beat % 3 === 0) { inSight(w, m, seenBy, w.live); chart.learn(w, m); foe = null; const W = WEAPONS[m.weapon]; let bd = input.spell ? ARTS[input.spell].range : W.speed ? 15 : ARTS[m.using]?.delay ? 10 : 5; const px = W.speed && !input.fingers ? input.pointer(scene, m) : null; for (const k of w.live) if (k.team !== m.team && k.alive && seenBy.has(k.id)) { const l = Math.hypot(k.x - m.x, k.z - m.z), d = px === null ? l - (k.state === "windup" ? 1.5 : 0) : l > 15 ? 99 : turned(Math.atan2(k.x - m.x, k.z - m.z), px) * 20; if (d < bd) (bd = d), (foe = k); }
      if (foe && (W.speed || input.spell)) { const A = ARTS[input.spell], s = A ? (A.windup + A.delay) * DT * 0.5 : Math.hypot(foe.x - m.x, foe.z - m.z) / W.speed + (m.state === "windup" ? m.t : W.windup) * DT * 0.7; foe = { x: foe.x + foe.vx * s, z: foe.z + foe.vz * s, far: true }; } } // a bolt is helped to where they will be
    input.follow(scene, m, foe); hand = input.intent(input.aim(scene, m, foe, shot), input.far(m)); audio.listen(m.x, m.z, map.clear);
    if (w.phase === "countdown" && w.countdown % HZ === 0) { audio.play("tick"); }
    if (w.phase === "fight" && w.shut && w.delve <= 10 * HZ && w.delve % HZ === 0) { audio.play("tick", { gain: 1.1 }); if (w.delve === 10 * HZ) say(t("soon"), "good"); }
    if (w.phase === "fight" && w.left <= 10 * HZ && w.left % HZ === 0) { audio.play("tick", { gain: 1.1 }); if (w.left === 10 * HZ) say(t("last"), "good"); }
  }
  if (net) {
    const { sure, guess } = net.session.step(hand), own = (e) => e.who === mine && EARLY.has(e.type); match = net.session.match;
    if (net.session.host) sure.forEach(handle); else { for (const e of guess) if (own(e)) handle(e); for (const e of sure) if (!own(e)) handle(e); }
    if (net.session.waiting && toastAt < 0.3) say(t("wait.host"), "bad"); if (net.session.silent > 12 * HZ) alone();
  } else for (const e of match.step(m ? { [mine]: hand } : {})) handle(e);
  if (m) for (const k of w.live) { const v = Math.hypot(k.vx, k.vz); if (k.alive && v > 2.5 && (w.tick + k.id * 5) % 9 === 0) audio.play("step", { at: k.id === mine ? null : k, gain: k.id === mine ? 0.6 : 0.8, gap: 0.05 }); }
}

/* ---------- the HUD ---------- */
/** every side's score in a circle outside the dial, clockwise: yours first, in gold */
function boards() { const mine = me().team, T = [TEAMS[mine], ...TEAMS.slice(0, teams).filter((x) => x.id !== mine)]; $("scores").innerHTML = T.map((x, i) => { const a = ((50 + i * 20.5) * Math.PI) / 180; return `<span class="side${i ? "" : " mine"}" data-team="${x.id}" style="--c:${x.css};left:${(89 * Math.sin(a)).toFixed(1)}px;top:${(-89 * Math.cos(a)).toFixed(1)}px">${mark(x.shape)}<b></b></span>`; }).join(""); paintScores(); }
const paintScores = () => { for (const e of $("scores").children) e.lastElementChild.textContent = match.world.score[e.dataset.team]; };
/** the gate beside the clock: it counts down to the gates until they open, and then to the end */
const paintStage = () => { const w = match.world, s = t(w.shut ? "stage.delve" : "stage.fight"); $("shut").style.display = w.shut ? "" : "none"; $("clock").title = s; $("clock").setAttribute("aria-label", s); };
/** a tap on the dial unfolds the whole map, another folds it; with a finger, on the map itself will do. True if it was meant for the map */
function unfold(x, y, finger) { const on = (e) => { const r = e.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom; }; if (!on($("chart")) && !(finger && !$("atlas").hidden && on($("atlas")))) return false; show("atlas", $("atlas").hidden); return true; }
const tip = () => t(`tip.${input.fingers ? "touch" : "keys"}${me()?.role === "mage" ? ".mage" : ""}`);
/** a button in the colour and with the picture of what it does */
function dress(b, name) { b.querySelector(".at").innerHTML = pic(name); }
function paintGear() { const m = me(); if (!m) return; const mage = m.role === "mage", b = $("attack"); dress(b, m.weapon); b.title = t(mage ? "cast" : "attack"); b.setAttribute("aria-label", b.title); }
const arts = [$("art1"), $("art2"), $("art3")].map((b) => ({ b, num: b.querySelector("b"), was: "" }));
let shown = false; // how to place a spell has been told, once a visit
/** the special attacks: from which level, not chosen yet, how long until the next, ready, or the way out of placing one */
function paintArts(m) {
  arts.forEach((a, n) => {
    const two = ROLES[m.role].arts[n], name = m.arts[n] ?? (two.length > 1 ? "none" : two[0]), W = ARTS[name], open = !!m.arts[n], left = m.cool[n], aiming = input.aiming === n + 1, now = aiming ? `cancel${input.backing ? " back" : ""}` : !open ? "locked" : left > 0 ? "waiting" : "ready", key = `${name} ${now} ${getLang()}`; a.b.style.setProperty("--k", W ? left / W.cool : 0);
    const text = !open ? t("art.lock", LEVEL.arts[n]) : left > 0 ? String(Math.ceil(left / HZ)) : ""; if (a.num.textContent !== text) a.num.textContent = text; if (a.was === key) return;
    const held = a.b.classList.contains("held"), fresh = now === "ready" && a.was.startsWith(name) && !a.was.includes(" cancel"); a.was = key; a.b.className = `${now}${fresh ? " fresh" : ""}${held ? " held" : ""}`; dress(a.b, aiming ? "cancel" : name); if (aiming && !shown) (shown = true), say(t(input.fingers ? "aim.touch" : "aim.keys")); a.b.title = aiming ? t("cancel") : open ? t(name) : t("art.at", t(name), LEVEL.arts[n]); a.b.setAttribute("aria-label", a.b.title);
  });
}
/** two cards while there is a choice to make. The match goes on, and the cards wait */
const picks = [$("pick1"), $("pick2")]; let picking = "";
function paintPicks(m) {
  const n = match.world.open(m), two = n < 0 ? [] : ROLES[m.role].arts[n], key = two.length > 1 ? `${two} ${getLang()}` : ""; if (key === picking) return; picking = key; show("picks", !!key); if (!key) return;
  $("picks").setAttribute("aria-label", t("art.pick", LEVEL.arts[n])); picks.forEach((b, i) => { dress(b, two[i]); b.querySelector("b").textContent = t(two[i]); b.querySelector("small").textContent = t(`${two[i]}.how`); });
}
let shownTime = -1, offered = null, charted = 0; const rim = $("rim"), [hp, gd, xp] = ["hp", "gd", "xp"].map((c) => rim.querySelector(`.${c}`)), fill = (e, part) => { const v = `${(part * 100).toFixed(1)} 200`; if (e.was !== v) e.style.strokeDasharray = e.was = v; };
function paintHud(dt) {
  if (toastAt > 0 && (toastAt -= dt) <= 0) $("toast").className = "";
  const w = match.world, m = me(); if (!m) return; paintArts(m); paintPicks(m);
  const left = Math.ceil((w.shut ? w.delve : w.left) / HZ); if (left !== shownTime) { shownTime = left; $("clock").lastElementChild.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`; $("clock").classList.toggle("last", left <= 10); }
  fill(hp, Math.max(0, m.hp) / m.max); fill(gd, m.guard / KNIGHT.guard); rim.classList.toggle("low", m.hp < m.max * 0.35); $("lv").textContent = m.level; fill(xp, m.level >= LEVEL.top ? 1 : m.xp / LEVEL.need(m.level)); if ((charted -= dt) <= 0) (charted = 0.03), chart.draw(w, m, seenBy);
  if (w.phase === "countdown") $("call-big").textContent = Math.ceil(w.countdown / HZ);
  const s = live() && w.phase === "fight" && m.alive ? w.offer(m) : null;
  if (s !== offered) { offered = s; show("take", !!s); if (s) $("take").querySelector(".at").innerHTML = pic(s.kind), $("take").lastElementChild.textContent = s.kind === "axe" && m.shield ? t("take.two") : s.kind === "shield" && WEAPONS[m.weapon].twoHands ? t("take.drop") : t("take", s.kind); }
  if (s) { const p = scene.project(s.x, 2.7, s.z), half = $("take").offsetWidth / 2 + 8; $("take").style.left = `${Math.max(half, Math.min(innerWidth - half, p.x))}px`; $("take").style.top = `${Math.max(120, p.y)}px`; }
}

/* ---------- screens ---------- */
function title() { if (drill) (drill = false), remaze(home, +pick.teams); mode = "title"; paused = false; input.enable(false); begin(false); for (const id of ["hud", "atlas", "arts", "picks", "end", "panel", "scrim", "call", "take"]) show(id, false); show("menu", true); $("toast").className = ""; audio.bed("menu"); $("play").focus({ preventScroll: true }); }
function start(go = null) {
  mode = "play"; paused = false; begin(true, go); for (const id of ["menu", "atlas", "end", "panel", "scrim", "take"]) show(id, false); boards(); shownTime = -1; offered = null; show("hud", true); show("arts", true); picking = ""; show("picks", false); input.enable(true); audio.bed("battle"); paintGear(); paintStage();
  $("hud").classList.toggle("drill", drill); if (drill) { for (const b of $("drill-role").children) b.setAttribute("aria-pressed", String(b.dataset.v === pick.role)); show("call", false); say(t("yard.tip"), "good"); toastAt = 3.5; document.activeElement?.blur(); return; }
  $("call").className = ""; $("call-top").textContent = t("goal", MATCH.delve / HZ / 60); $("call-tip").innerHTML = tip(); show("call", true); document.activeElement?.blur();
}
function finish() {
  mode = "end"; const w = match.world, m = me(); show("call", false); show("hud", false); show("atlas", false); show("arts", false); show("picks", false); net?.session.host && together.net.over(); $("end-title").textContent = verdict(); $("end-kicker").textContent = t("of", w.knights.length / teams, teams);
  const order = TEAMS.slice(0, teams); if (teams > 2) order.sort((a, b) => w.score[b.id] - w.score[a.id] || a.id - b.id); $("end-score").className = teams > 2 ? "many" : ""; $("end-score").style.setProperty("--n", teams === 6 ? 3 : Math.min(4, teams));
  $("end-score").innerHTML = order.map((x) => `<span class="side${teams > 2 && x.id === m.team ? " mine" : ""}" style="--c:${x.css}">${mark(x.shape)}<b>${w.score[x.id]}</b></span>`).join(""); $("end-score").setAttribute("aria-label", order.map((x) => `${t(x.key)} ${w.score[x.id]}`).join(", "));
  $("end-table").tHead.innerHTML = `<tr><th>${t("col.name")}</th><th>${t("col.level")}</th><th>${t("col.slain")}</th><th>${t("col.felled")}</th><th>${t("col.falls")}</th></tr>`; const best = [...w.knights].sort((a, b) => b.kills - a.kills || a.falls - b.falls || a.id - b.id), rows = best.slice(0, 5); if (!rows.includes(m)) rows[4] = m;
  $("end-table").tBodies[0].innerHTML = rows.map((k) => `<tr${k === m ? ' class="me" aria-current="true"' : ""} style="--c:${TEAMS[k.team].css}"><td>${mark(TEAMS[k.team].shape)}${esc(names[k.id])}</td><td>${k.level}</td><td>${k.slain}</td><td>${k.kills}</td><td>${k.falls}</td></tr>`).join(""); show("end", true); $("again").focus({ preventScroll: true });
}
function openPanel(yes) {
  if (yes === !$("panel").hidden) return; const inPlay = mode === "play"; if (inPlay && endAt > 0) return;
  paused = yes && inPlay && !net; if (!(net && inPlay)) input.enable(live()); show("panel", yes); show("scrim", yes && mode !== "title"); $("scrim").classList.toggle("live", !!net && inPlay); if (mode === "title") together.at === "none" ? show("menu", !yes) : together.away(yes); if (mode === "end") show("end", !yes);
  if (yes) { $("panel-title").textContent = t(inPlay ? (net ? "menu" : "paused") : "settings"); show("restart", !net); for (const [id, on] of [["resume", inPlay], ["match-tools", inPlay], ["panel-back", !inPlay]]) show(id, on); show("take", false); offered = null; $("panel").focus({ preventScroll: true }); } else { governor.hold(); (mode === "title" ? $("menu-open") : document.activeElement)?.blur?.(); }
}
const press = (id, f) => $(id).addEventListener("click", f);
// with others, "again" and "back" lead to the room, where the same people are; leaving the match leaves them too
const together = createTogether({ pick, set: (k, v) => choose[k](v), maze: () => maze, on: {
  maze: remaze, leave: () => { show("menu", true); $("together").focus({ preventScroll: true }); },
  go(go) { together.away(true); show("menu", false); start({ ...go, host: together.net.room.host }); }, data: (seat, v) => (net?.session.host ? net.session.receive(seat, v) : net?.session.receive(v)),
  gone(seat) { if (!net) return; if (seat === null) { if (mode === "play" && !endAt) alone(); } else { net.session.leave?.(seat); if (mode === "play" && !endAt) say(t("guest.gone", names[seat]), "bad"); } },
} });
const lobby = () => { const was = together.net.room.state === "in"; title(); if (was) { show("menu", false); together.away(false); } else together.close(); }, leave = () => { together.close(); title(); };
press("play", () => start()); press("yard", () => { drill = true; start(); }); press("afresh", () => { const m = me(); if (!m || !drill) return; afresh(m, ROLES[m.role].weapon); input.enable(live()); paintGear(); document.activeElement?.blur(); }); $("drill-role").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && live()) choose.role(b.dataset.v), start(); }); press("together", () => { show("menu", false); together.open(); }); press("again", () => (net ? lobby() : start())); press("restart", () => start()); press("end-back", () => (net ? lobby() : title())); press("leave", leave); press("resume", () => openPanel(false)); press("panel-back", () => openPanel(false)); press("menu-open", () => openPanel($("panel").hidden));
/** more sides, fewer on each if need be; and the maze behind the menu becomes one for them */
function recount() { choose.size(fits(+pick.teams, +pick.size) ? pick.size : String(Math.max(...SIZES.filter((s) => fits(+pick.teams, s))))); setTimeout(() => { if (mode === "title") remaze(maze, +pick.teams); }, 40); }
const choose = {}; for (const id of ["role", "teams", "size", "skill"]) { const paint = () => { for (const b of $(id).children) { b.setAttribute("aria-pressed", String(b.dataset.v === pick[id])); if (id === "size") b.disabled = !fits(+pick.teams, +b.dataset.v); } }; choose[id] = (v) => { pick[id] = v; save(id, v); paint(); if (id === "teams") recount(); }; $(id).addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) choose[id](b.dataset.v); }); paint(); }
// your name: typed, thrown with the die, or, with the field empty, the suggestion in it. Only what you chose is remembered
const field = $("name"), suggest = () => (field.placeholder = roll(pick.role, field.placeholder)); field.maxLength = LONGEST; field.value = clean(load("name", "", () => true)); suggest();
field.addEventListener("input", () => save("name", clean(field.value))); field.addEventListener("change", () => (field.value = clean(field.value))); press("roll", () => { field.value = roll(pick.role, pick.name); save("name", field.value); }); $("role").addEventListener("click", suggest); document.addEventListener("arcade:lang", suggest);
const paintMute = () => { const w = t(audio.muted ? "unmute" : "mute"); $("mute").setAttribute("aria-pressed", String(audio.muted)); $("mute").setAttribute("aria-label", w); $("mute").title = w; };
press("mute", () => { audio.mute(!audio.muted); paintMute(); }); paintMute();
for (const id of ["music", "sfx"]) { const r = $(id), out = $(`${id}-out`), paint = () => { out.textContent = r.value; r.style.setProperty("--v", `${r.value}%`); }; r.value = Math.round(audio.vol[id] * 100); paint(); r.addEventListener("input", () => { audio.set(id, r.value / 100); paint(); paintMute(); }); }
const paintLang = () => { for (const b of document.querySelectorAll("[data-lang]")) b.setAttribute("aria-pressed", String(b.dataset.lang === getLang())); };
for (const b of document.querySelectorAll("[data-lang]")) b.addEventListener("click", () => setLang(b.dataset.lang)); paintLang();

let refused = false; const doors = () => window.ArcadeExit && (window.ArcadeExit.framed() || window.ArcadeExit.standalone());
function paintDoors() { const yes = doors(); for (const id of ["quit", "panel-quit"]) { show(id, !!yes); if (yes) $(id).querySelector(".exit-label").textContent = refused ? t("exit.refused") : window.ArcadeExit.verb({ arcade: t("exit.arcade"), app: t("exit.close") }); } }
const quit = () => window.ArcadeExit.quit().then((how) => { if (how === "refused") (refused = true), paintDoors(); });
press("quit", quit); press("panel-quit", quit); paintDoors(); addEventListener("load", paintDoors);
document.addEventListener("arcade:lang", () => { paintLang(); paintMute(); paintDoors(); if (!$("panel").hidden) $("panel-title").textContent = t(mode === "play" ? (net ? "menu" : "paused") : "settings"); if (mode !== "title") paintGear(); if (mode === "end") { const hid = $("end").hidden; finish(); show("end", !hid); } if (mode === "play" && match.world.phase === "countdown") { $("call-top").textContent = t("goal", MATCH.delve / HZ / 60); $("call-tip").innerHTML = tip(); } paintStage(); $("toast").className = ""; });

addEventListener("keydown", (e) => {
  if (e.target === $("name")) { if ((e.code === "Escape" || e.code === "Enter") && !e.isComposing) { e.preventDefault(); e.target.blur(); } return; } // letters there are letters
  if (e.code === "KeyM" && !e.repeat && !e.ctrlKey && !e.metaKey) return $("mute").click(); if (e.code === "KeyC" && !e.repeat && !e.ctrlKey && !e.metaKey && live()) return show("atlas", $("atlas").hidden); if (e.code !== "Escape" || e.defaultPrevented) return; e.preventDefault(); if (e.repeat) return; // one step back, never two
  if (!$("panel").hidden) openPanel(false); else if (!$("atlas").hidden) show("atlas", false); else if (mode === "play") openPanel(true); else if (mode === "end") net ? lobby() : title(); else if (together.at !== "none") together.back(); else if (doors()) quit();
});
document.addEventListener("visibilitychange", () => { if (document.hidden && live() && !endAt && !net) openPanel(true); });
// Upright on a touch device the turn card covers everything (css/style.css has the same query): the match waits under it.
const upright = matchMedia("(pointer: coarse) and (orientation: portrait)"), turnedUp = () => { if (upright.matches && live() && !endAt && !net) openPanel(true); }; upright.addEventListener("change", turnedUp);
const fit = () => { scene.resize(); over.resize(); }; addEventListener("resize", fit); fit();

/* ---------- the loop ---------- */
let before = performance.now(); const view = { mine: null, aim: null, ax: 0, az: 0, sees, spot, open: (x, z) => mine === null || seesPoint(map, me(), x, z), win: false };
/** the match moves on by dt seconds. slow: how near time is to standing still, which with others it never is */
function advance(dt, slow) {
  if (paused) return; if (net) slow = net.session.rate; if (mode !== "end" || net) acc += dt * slow; let n = 0;
  while (acc >= DT && n++ < 5) { acc -= DT; if (mode === "end") net.session.step(null); else tick(); } if (n > 5) acc = 0; if (mode === "end" && !net) acc = DT * 0.999;
}
function frame(now) {
  requestAnimationFrame(frame); if ($("intro")?.dataset.shut === "") return governor.hold(); // the curtain says when (js/intro.js)
  const ms = now - before, dt = Math.min(0.1, Math.max(0, ms / 1000)); before = now; const slow = endAt > 0 ? 0.35 : stop > 0 ? 0.05 : 1; if (!paused) stop -= dt, time += dt * slow;
  if (!upright.matches || net) advance(dt, slow);
  if (endAt > 0 && !paused && (endAt -= dt) <= 0) { endAt = 0; finish(); }
  if (upright.matches) return governor.hold(); governor.sample(ms);
  const m = me(); view.mine = mine; view.win = endAt > 0 || mode === "end"; view.aim = m && live() ? input.aim(scene, m, foe, shot) : null; const [mx, mz] = m && live() ? input.move() : [0, 0], a = view.aim; view.ax = a === null ? 0 : Math.sin(a) * 0.7 + mx * 0.5; view.az = a === null ? 0 : Math.cos(a) * 0.7 + mz * 0.5;
  view.spell = m && live() ? input.target(scene, scene.mind(mine), foe) : null; view.slip = net?.session.slip ?? null; scene.frame(paused ? 0 : dt * slow, time, mode === "end" ? 0.999 : Math.min(1, acc / DT), view); if (m && mode === "play") { over.frame(paused ? 0 : dt, scene, match.world, mine, view.open); paintHud(dt); }
}
// frames stop in a hidden tab, and the others would be left standing: a worker keeps the beat meanwhile
try { new Worker(new URL("./net/beat.js", import.meta.url)).onmessage = () => { if (!document.hidden || !net) return; const now = performance.now(); advance(Math.min(0.15, (now - before) / 1000), 1); before = now; if (endAt > 0) (endAt = 0), finish(); }; } catch { /* then a hidden host is a host who is gone */ }
window.battleMaze = { trace: () => JSON.stringify({ build: "battle_maze", map: map.name, options: match.options, intents: match.log, events: record }), get world() { return match.world; }, get net() { return net?.session ?? null; }, scene };
for (const e of document.querySelectorAll("[data-pic]")) e.innerHTML = (e.closest("#touch") ? pic : sign)(e.dataset.pic); preload(); paintStatic(); title(); requestAnimationFrame(frame);
