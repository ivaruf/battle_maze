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
import { DT, HZ, TEAMS, KNIGHT, WEAPONS, ARMS, ARTS, ROLES, LEVEL, MATCH } from "./config.js";
import { t, getLang, setLang, paintStatic } from "./i18n.js";
import { createMatch, theMap } from "./sim/match.js";
import { inSight, seesPoint } from "./sim/sight.js";
import { createScene } from "./render/scene.js";
import { createOverlay } from "./render/overlay.js";
import { createChart } from "./render/chart.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { createGovernor, savedLevel } from "./quality.js";
import { createHost, createGuest } from "./net/session.js";
import { NAMES } from "./net/room.js";
import { createTogether } from "./together.js";

const $ = (id) => document.getElementById(id), show = (id, yes) => ($(id).hidden = !yes);
if (!window.BABYLON) { $("crash").textContent = t("crash"); show("crash", true); throw Error("no Babylon"); }

const number = (k, d) => { const v = parseInt(new URLSearchParams(location.search).get(k), 10); return Number.isFinite(v) ? v : d; };
let maze = number("maze", 1 + Math.floor(Math.random() * 9999)), map = theMap(maze), chart = createChart($("chart"), map); const level = savedLevel(), scene = createScene($("view"), map, level), over = createOverlay($("over")), audio = createAudio();
const input = createInput({ canvas: $("view"), touch: $("touch"), stick: $("stick"), attack: $("attack"), guard: $("guard"), take: $("take"), arts: [$("art1"), $("art2"), $("art3")], picks: [$("pick1"), $("pick2")] });
const governor = createGovernor(level, (l) => scene.quality(l)), asked = number("seed", null);
const load = (k, d, ok) => { try { const v = localStorage.getItem(`battle_maze.${k}.v1`); return ok(v) ? v : d; } catch { return d; } }, save = (k, v) => { try { localStorage.setItem(`battle_maze.${k}.v1`, v); } catch { /* not remembered */ } };
const pick = { size: load("size", "4", (v) => ["1", "2", "4", "6"].includes(v)), role: load("role", "knight", (v) => ["knight", "mage"].includes(v)), skill: load("skill", "normal", (v) => ["easy", "normal", "hard"].includes(v)) };

let match, mine = null, mode = "title", paused = false, acc = 0, time = 0, record = [], endAt = 0, toastAt = 0, foe = null, shot = null, seenBy = new Set(), names = [], net = null;

/** go: how a match with others starts, from js/net/room.js */
function begin(human, go = null) {
  net = null; if (go) {
    remaze(go.options.maze); mine = go.mine; match = null;
    const session = go.host ? createHost({ match: createMatch(go.options), seats: go.seats, mine, send: together.net.send }) : createGuest({ options: go.options, seats: go.seats, mine, send: (v, fast) => together.net.send(0, v, fast) });
    net = { session, seats: go.seats }; match = session.match; const free = NAMES.map((_, i) => (i + go.options.seed) % NAMES.length).filter((i) => !Object.values(go.names).includes(i)); names = match.world.knights.map((k) => NAMES[go.names[k.id] ?? free.shift()]);
    over.names = Object.fromEntries(go.seats.filter((q) => q !== mine).map((q) => [q, names[q]])); record = []; acc = 0; foe = shot = null; seenBy.clear(); stop = 0; scene.show(match.world); over.clear(); chart.clear(); governor.hold(); endAt = 0; return;
  }
  over.names = {}; const seed = asked ?? (Math.random() * 2 ** 31) | 0;
  match = createMatch({ seed, maze, perTeam: human ? +pick.size : 5, skill: human ? pick.skill : "normal", humans: human ? [0] : [], role: pick.role, ...(human ? {} : { ticks: 1e7, delve: 0, countdown: 1, level: 5 }) });
  mine = human ? 0 : null; record = []; acc = 0; foe = shot = null; seenBy.clear(); stop = 0; names = match.world.knights.map((_, i) => NAMES[(i + (seed % 12) + 12) % 12]);
  if (!human) for (let i = 0; i < 420; i++) match.step(); // the start screen opens on a fight already going, in the arena, where its camera stands
  scene.show(match.world); over.clear(); chart.clear(); governor.hold(); endAt = 0;
}
/** the maze everybody in the room is to play in */
function remaze(n) { if (n === maze) return; maze = n; map = theMap(n); chart = createChart($("chart"), map); scene.remap(map); if (mode === "title") begin(false); }
const who = (id) => (id === mine ? t("you") : match.world.units[id].kind ? t(`a.${match.world.units[id].kind}`) : names[id]), me = () => (mine === null ? null : match.world.knights[mine]);
const live = () => mode === "play" && !paused;

/* ---------- what happened ---------- */
function say(text, kind = "") { const e = $("toast"); e.textContent = text; e.className = `on ${kind}`; toastAt = 1.7; }
// what is heard as a blow is drawn back, and as it comes down
const DRAWN = { charge: "charge", whirl: "whirl", quake: "swing-mace", leap: "charge", ember: "swing-staff", javelin: "swing-staff", cudgel: "swing-mace", maul: "swing-axe", frost: "swing-staff", storm: "swing-staff", fan: "swing-staff", meteor: "swing-staff" };
const FALLS = { storm: ["storm", 1, 1], meteor: ["storm", 0.7, 1.2], quake: ["quake", 0.8, 1], leap: ["leap", 1, 1], frost: ["frost", 0.9, 1] };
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
  if (e.type === "block") audio.play("block", hush);
  if (e.type === "parry") { audio.play("parry", hush); if (e.whom === mine) say(t(e.back ? "returned" : "parried"), "good"); }
  if (my && WEIGHT[e.type]) { const small = [e.who, e.whom].some((i) => match.world.units[i]?.kind && match.world.units[i].kind !== "captain"); stop = Math.max(stop, small ? 0.018 : ARMS[e.weapon].speed && e.whom !== mine && e.type !== "defeat" ? 0.02 : WEIGHT[e.type]); if (input.fingers) navigator.vibrate?.(e.whom === mine ? 30 : 15); }
  if (e.type === "break") { audio.play("guard-break", hush); if (e.whom === mine) say(t("broken"), "bad"); else if (e.who === mine) say(t("broke"), "good"); }
  if (["hit", "block", "break", "parry"].includes(e.type) && me() && !my && !sees(match.world.units[e.whom]) && Math.hypot(e.x - me().x, e.z - me().z) < 26) over.clash(e.x, e.z, 1);
  if (e.type === "take") { audio.play("take", hush); if (e.who === mine) { say(t("got", e.kind), "good"); paintGear(); } }
  const worth = e.gain?.find(([id]) => id === mine)?.[1]; if (worth && me().level < LEVEL.top && Math.hypot(e.x - me().x, e.z - me().z) < 18) over.gain(e.x, e.z, `+${worth}`);
  if (e.type === "slain") { audio.play("defeat", { at, gain: my ? 0.75 : 0.5, rate: 1.12 }); if (e.kind === "captain" && e.by.includes(mine)) { say(t("felled", t("a.captain")), "good"); audio.play("point"); } }
  if (e.type === "level" && e.who === mine) { audio.play("level"); const n = LEVEL.arts.indexOf(e.level); const a = n < 0 ? null : ROLES[me().role].arts[n]; say(!a ? t("level", e.level) : a.length > 1 ? t("art.pick", e.level) : t("art.new", e.level, t(a[0])), "good"); }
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
    if (++beat % 3 === 0) { inSight(w, m, seenBy, w.live); chart.learn(w, m); foe = null; const W = WEAPONS[m.weapon]; let bd = W.speed ? 15 : ARTS[m.using]?.delay ? 10 : 5; const px = W.speed && !input.fingers ? input.pointer(scene, m) : null; for (const k of w.live) if (k.team !== m.team && k.alive && seenBy.has(k.id)) { const l = Math.hypot(k.x - m.x, k.z - m.z), d = px === null ? l - (k.state === "windup" ? 1.5 : 0) : l > 15 ? 99 : turned(Math.atan2(k.x - m.x, k.z - m.z), px) * 20; if (d < bd) (bd = d), (foe = k); }
      if (foe && W.speed) { const s = Math.hypot(foe.x - m.x, foe.z - m.z) / W.speed + (m.state === "windup" ? m.t : W.windup) * DT * 0.7; foe = { x: foe.x + foe.vx * s, z: foe.z + foe.vz * s, far: true }; } } // a bolt is helped to where they will be
    hand = input.intent(input.aim(scene, m, foe, shot), input.far(scene, m)); audio.listen(m.x, m.z, map.clear);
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
const GLYPH = { sword: "M19 3 8.500 13.500M5.500 11.500l7 7M8.500 15.500 4 20", axe: "M6 21 15 6M12 4c4-2 8 1 8 6-3-1-6-1-9 0", mace: "M5 20 13 11M13 11a4.500 4.500 0 1 0 4-6.500 4.500 4.500 0 0 0-4 6.500M20 3l1-1M21 9h2M14 2l-1-1", shield: "M12 3 5 5.500v6c0 4.500 3 7.500 7 9.500 4-2 7-5 7-9.500v-6Z", staff: "M5 21 14.500 9.500M17.500 2.500l1.300 3.200 3.200 1.300-3.200 1.300-1.300 3.200-1.300-3.200L13 7l3.200-1.300Z", ember: "M5 21 12.500 12M16 2c.5 3 4.500 4 4.500 8a4.500 4.500 0 0 1-9 0c0-2 1.500-3 2-4.500 1 .5 1.500 1 1.500 2 1-1.500 1.500-3 1-5.500Z" }, SWORDS = $("attack").querySelector("path").getAttribute("d");
const tip = () => t(`tip.${input.fingers ? "touch" : "keys"}${me()?.role === "mage" ? ".mage" : ""}`);
function paintGear() { const m = me(); if (!m) return; const slot = (k) => `<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${GLYPH[k]}"/></svg>${t(k)}</span>`; const mage = m.role === "mage", b = $("attack"); b.querySelector("path").setAttribute("d", mage ? GLYPH.staff : SWORDS); b.title = t(mage ? "cast" : "attack"); b.setAttribute("aria-label", b.title); $("gear").innerHTML = slot(m.weapon) + (m.shield ? slot("shield") : ""); }
const ART = { charge: "M3 12h9M5 7.500h5M5 16.500h5M12 5l8 7-8 7 2.500-7Z", whirl: "M12 7.500a4.500 4.500 0 1 1-4.500 4.500M12 3a9 9 0 1 1-9 9M3 12l-1.500-3M3 12l3-1.500", blink: "M13 2 6 13h5l-1 9 8-12h-5.500Z", brace: "M12 3 5 5.500v6c0 4.500 3 7.500 7 9.500 4-2 7-5 7-9.500v-6ZM12 8v7M8.500 11.500h7", quake: "M3 19h18M12 3v7M8.500 7 12 10.500 15.500 7M4 19l2.500-5 3 5 2.500-6 2.500 6 3-5 2.500 5", leap: "M4 14C5 5 14 3 17 11M17 11l-4-1.500M17 11l2.500-3.500M9 17l-3 3.500M16 17v4M20 16l2 3.500M12 17.500 11 21", frost: "M12 2v20M3.500 7l17 10M20.500 7l-17 10M9.500 3.500 12 6l2.500-2.500M9.500 20.500 12 18l2.500 2.500", fan: "M12 21V4M12 21 5 6M12 21l7-15M12 21 2.500 12M12 21l9.500-9M10 5.500 12 3l2 2.500", meteor: "M20 3l-6 6M21 9l-4 4M14 2.500l-4 4M11.500 11a4.500 4.500 0 1 1-6.500 6.200 4.500 4.500 0 0 1 6.500-6.200ZM15 21h6M18 17v1", none: "M12 4l2.300 5.200 5.700.6-4.300 3.800 1.200 5.600L12 16.300l-4.900 2.900 1.200-5.600L4 9.800l5.700-.6Z", storm: "M14 3c.5 3 4 4 4 7.500a5 5 0 0 1-10 0c0-1.800 1.200-2.800 1.800-4.300 1 .5 1.400 1.200 1.500 2 1.300-1.500 2.300-2.700 2.700-5.200ZM4 20c4 2 12 2 16 0" }, arts = [$("art1"), $("art2"), $("art3")].map((b) => ({ b, num: b.querySelector("b"), was: "" }));
/** the special attacks: from which level, not chosen yet, how long until the next, or ready */
function paintArts(m) {
  arts.forEach((a, n) => {
    const two = ROLES[m.role].arts[n], name = m.arts[n] ?? (two.length > 1 ? "none" : two[0]), W = ARTS[name], open = !!m.arts[n], left = m.cool[n], now = !open ? "locked" : left > 0 ? "waiting" : "ready", key = `${name} ${now} ${getLang()}`; a.b.style.setProperty("--k", W ? left / W.cool : 0);
    const text = !open ? t("art.lock", LEVEL.arts[n]) : left > 0 ? String(Math.ceil(left / HZ)) : ""; if (a.num.textContent !== text) a.num.textContent = text; if (a.was === key) return;
    const held = a.b.classList.contains("held"), fresh = now === "ready" && a.was.startsWith(name); a.was = key; a.b.className = `${now}${fresh ? " fresh" : ""}${held ? " held" : ""}`; a.b.querySelector("path").setAttribute("d", ART[name]); a.b.title = open ? t(name) : t("art.at", t(name), LEVEL.arts[n]); a.b.setAttribute("aria-label", a.b.title);
  });
}
/** two cards while there is a choice to make. The match goes on, and the cards wait */
const picks = [$("pick1"), $("pick2")]; let picking = "";
function paintPicks(m) {
  const n = match.world.open(m), two = n < 0 ? [] : ROLES[m.role].arts[n], key = two.length > 1 ? `${two} ${getLang()}` : ""; if (key === picking) return; picking = key; show("picks", !!key); if (!key) return;
  $("picks").setAttribute("aria-label", t("art.pick", LEVEL.arts[n])); picks.forEach((b, i) => { b.querySelector("path").setAttribute("d", ART[two[i]]); b.querySelector("b").textContent = t(two[i]); b.querySelector("small").textContent = t(`${two[i]}.how`); });
}
let shownTime = -1, offered = null, charted = 0; const hp = document.querySelector("#me .hp"), gd = document.querySelector("#me .gd"), xp = document.querySelector("#me .xp");
function paintHud(dt) {
  if (toastAt > 0 && (toastAt -= dt) <= 0) $("toast").className = "";
  const w = match.world, m = me(); if (!m) return; paintArts(m); paintPicks(m);
  const left = Math.ceil((w.shut ? w.delve : w.left) / HZ); if (left !== shownTime) { shownTime = left; $("clock").textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`; $("clock").classList.toggle("last", left <= 10); }
  hp.firstElementChild.style.scale = `${Math.max(0, m.hp) / m.max} 1`; gd.firstElementChild.style.scale = `${m.guard / KNIGHT.guard} 1`; hp.classList.toggle("low", m.hp < m.max * 0.35); $("lv").textContent = m.level; xp.firstElementChild.style.scale = `${m.level >= LEVEL.top ? 1 : m.xp / LEVEL.need(m.level)} 1`; if ((charted -= dt) <= 0) (charted = 0.2), chart.draw(w, m, seenBy);
  if (w.phase === "countdown") $("call-big").textContent = Math.ceil(w.countdown / HZ);
  const s = live() && w.phase === "fight" && m.alive ? w.offer(m) : null;
  if (s !== offered) { offered = s; show("take", !!s); if (s) $("take").lastElementChild.textContent = s.kind === "axe" && m.shield ? t("take.two") : s.kind === "shield" && WEAPONS[m.weapon].twoHands ? t("take.drop") : t("take", s.kind); }
  if (s) { const p = scene.project(s.x, 2.7, s.z), half = $("take").offsetWidth / 2 + 8; $("take").style.left = `${Math.max(half, Math.min(innerWidth - half, p.x))}px`; $("take").style.top = `${Math.max(120, p.y)}px`; }
}

/* ---------- screens ---------- */
function title() { mode = "title"; paused = false; input.enable(false); begin(false); for (const id of ["hud", "arts", "picks", "end", "panel", "scrim", "call", "take"]) show(id, false); show("menu", true); $("toast").className = ""; audio.bed("menu"); $("play").focus({ preventScroll: true }); }
function start(go = null) {
  mode = "play"; paused = false; begin(true, go); for (const id of ["menu", "end", "panel", "scrim", "take"]) show(id, false); $("s0").textContent = $("s1").textContent = "0"; shownTime = -1; offered = null; show("hud", true); show("arts", true); picking = ""; show("picks", false); input.enable(true); audio.bed("battle"); paintGear(); $("stage").textContent = t("stage.delve");
  $("call").className = ""; $("call-top").textContent = t("goal", MATCH.delve / HZ / 60); $("call-tip").innerHTML = tip(); show("call", true); document.activeElement?.blur();
}
function finish() {
  mode = "end"; const w = match.world, m = me(); show("call", false); show("hud", false); show("arts", false); show("picks", false); net?.session.host && together.net.over(); $("end-title").textContent = verdict(); $("end-kicker").textContent = t("of", w.knights.length / 2);
  $("end-score").innerHTML = `<b class="cyan">${w.score[0]}</b><i>–</i><b class="coral">${w.score[1]}</b>`; $("end-score").setAttribute("aria-label", `${t(TEAMS[0].key)} ${w.score[0]}, ${t(TEAMS[1].key)} ${w.score[1]}`);
  $("end-table").tHead.innerHTML = `<tr><th>${t("col.name")}</th><th>${t("col.level")}</th><th>${t("col.slain")}</th><th>${t("col.felled")}</th><th>${t("col.falls")}</th></tr>`; const best = [...w.knights].sort((a, b) => b.kills - a.kills || a.falls - b.falls || a.id - b.id), rows = best.slice(0, 5); if (!rows.includes(m)) rows[4] = m;
  $("end-table").tBodies[0].innerHTML = rows.map((k) => `<tr class="${TEAMS[k.team].shape}${k === m ? " me" : ""}"><td>${who(k.id)}</td><td>${k.level}</td><td>${k.slain}</td><td>${k.kills}</td><td>${k.falls}</td></tr>`).join(""); show("end", true); $("again").focus({ preventScroll: true });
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
press("play", () => start()); press("together", () => { show("menu", false); together.open(); }); press("again", () => (net ? lobby() : start())); press("restart", () => start()); press("end-back", () => (net ? lobby() : title())); press("leave", leave); press("resume", () => openPanel(false)); press("panel-back", () => openPanel(false)); press("menu-open", () => openPanel($("panel").hidden));
const choose = {}; for (const id of ["role", "size", "skill"]) { const paint = () => { for (const b of $(id).children) b.setAttribute("aria-pressed", String(b.dataset.v === pick[id])); }; choose[id] = (v) => { pick[id] = v; save(id, v); paint(); }; $(id).addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) choose[id](b.dataset.v); }); paint(); }
const paintMute = () => { const w = t(audio.muted ? "unmute" : "mute"); $("mute").setAttribute("aria-pressed", String(audio.muted)); $("mute").setAttribute("aria-label", w); $("mute").title = w; };
press("mute", () => { audio.mute(!audio.muted); paintMute(); }); paintMute();
for (const id of ["music", "sfx"]) { const r = $(id), out = $(`${id}-out`), paint = () => { out.textContent = r.value; r.style.setProperty("--v", `${r.value}%`); }; r.value = Math.round(audio.vol[id] * 100); paint(); r.addEventListener("input", () => { audio.set(id, r.value / 100); paint(); paintMute(); }); }
const paintLang = () => { for (const b of document.querySelectorAll("[data-lang]")) b.setAttribute("aria-pressed", String(b.dataset.lang === getLang())); };
for (const b of document.querySelectorAll("[data-lang]")) b.addEventListener("click", () => setLang(b.dataset.lang)); paintLang();

let refused = false; const doors = () => window.ArcadeExit && (window.ArcadeExit.framed() || window.ArcadeExit.standalone());
function paintDoors() { const yes = doors(); for (const id of ["quit", "panel-quit"]) { show(id, !!yes); if (yes) $(id).querySelector(".exit-label").textContent = refused ? t("exit.refused") : window.ArcadeExit.verb({ arcade: t("exit.arcade"), app: t("exit.close") }); } }
const quit = () => window.ArcadeExit.quit().then((how) => { if (how === "refused") (refused = true), paintDoors(); });
press("quit", quit); press("panel-quit", quit); paintDoors(); addEventListener("load", paintDoors);
document.addEventListener("arcade:lang", () => { paintLang(); paintMute(); paintDoors(); if (!$("panel").hidden) $("panel-title").textContent = t(mode === "play" ? (net ? "menu" : "paused") : "settings"); if (mode !== "title") paintGear(); if (mode === "end") { const hid = $("end").hidden; finish(); show("end", !hid); } if (mode === "play" && match.world.phase === "countdown") { $("call-top").textContent = t("goal", MATCH.delve / HZ / 60); $("call-tip").innerHTML = tip(); } $("stage").textContent = t(match.world.shut ? "stage.delve" : "stage.fight"); $("toast").className = ""; });

addEventListener("keydown", (e) => {
  if (e.code === "KeyM" && !e.repeat && !e.ctrlKey && !e.metaKey) return $("mute").click(); if (e.code !== "Escape" || e.defaultPrevented) return; e.preventDefault(); if (e.repeat) return; // one step back, never two
  if (!$("panel").hidden) openPanel(false); else if (mode === "play") openPanel(true); else if (mode === "end") net ? lobby() : title(); else if (together.at !== "none") together.back(); else if (doors()) quit();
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
  view.slip = net?.session.slip ?? null; scene.frame(paused ? 0 : dt * slow, time, mode === "end" ? 0.999 : Math.min(1, acc / DT), view); if (m && mode === "play") { over.frame(paused ? 0 : dt, scene, match.world, mine, view.open); paintHud(dt); }
}
// frames stop in a hidden tab, and the others would be left standing: a worker keeps the beat meanwhile
try { new Worker(new URL("./net/beat.js", import.meta.url)).onmessage = () => { if (!document.hidden || !net) return; const now = performance.now(); advance(Math.min(0.15, (now - before) / 1000), 1); before = now; if (endAt > 0) (endAt = 0), finish(); }; } catch { /* then a hidden host is a host who is gone */ }
window.battleMaze = { trace: () => JSON.stringify({ build: "battle_maze", map: map.name, options: match.options, intents: match.log, events: record }), get world() { return match.world; }, get net() { return net?.session ?? null; }, scene };
paintStatic(); title(); requestAnimationFrame(frame);
