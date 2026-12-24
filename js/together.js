/*
 * together.js — the screens for playing with others: choose, tap three pictures, and the room where sides are picked.
 * It shows what js/net/room.js says and passes on what is tapped; it decides nothing.
 */
import { t } from "./i18n.js";
import { SYMBOLS, CODE_LENGTH, codeIcons } from "./net/codes.js";
import { createRoom, NAMES } from "./net/room.js";
import { TEAMS, fits } from "./config.js";
import { pic, mark } from "./icons.js";

const $ = (id) => document.getElementById(id), show = (id, yes) => ($(id).hidden = !yes);

/** pick: the settings of the start screen, with set(key, value); on: { go, data, gone, maze(n), leave() } */
export function createTogether({ pick, set, maze, on }) {
  let step = "none", tapped = []; const net = createRoom({ change: paint, go: on.go, data: on.data, gone: on.gone }), { room } = net;
  const sym = (n) => t(`sym.${n}`);
  for (const s of SYMBOLS) { const b = document.createElement("button"); b.type = "button"; b.dataset.name = s.name; b.textContent = s.icon; b.addEventListener("click", () => { if (tapped.length < CODE_LENGTH) tapped.push(s.name); room.note = null; paint(); }); $("keys").append(b); }
  const press = (id, f) => $(id).addEventListener("click", f);
  press("room-host", () => { step = "room"; net.open({ role: pick.role, teams: +pick.teams, size: +pick.size, skill: pick.skill, maze: maze() }); });
  press("room-join", () => { step = "code"; tapped = []; room.note = null; paint(); }); press("room-clear", () => { tapped = []; room.note = null; paint(); });
  press("room-enter", () => { if (tapped.length === CODE_LENGTH) net.join(tapped.join("-"), pick.role); }); press("room-back", back); press("room-out", back); $("sides").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) net.want({ side: +b.dataset.side }); }); press("room-start", () => net.start());
  for (const [id, f] of [["room-role", (v) => { set("role", v); net.want({ role: v }); }], ["room-teams", (v) => { set("teams", v); net.set({ teams: +v }); set("size", String(room.size)); }], ["room-size", (v) => { set("size", v); net.set({ size: +v }); }], ["room-skill", (v) => { set("skill", v); net.set({ skill: v }); }]]) $(id).addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && !b.disabled) f(b.dataset.v); });
  const mine = () => room.players.find((p) => p.id === room.me);
  addEventListener("pagehide", () => net.close()); // hang up on the way out, or the others wait a dozen seconds for a line that is dead
  function back() { if (step === "code" && room.state !== "opening") { step = "pick"; room.note = null; return paint(); } net.close(); if (step === "pick" || step === "none") { step = "none"; paint(); return on.leave(); } step = "pick"; paint(); }
  const pressed = (id, v, off) => { for (const b of $(id).children) { b.setAttribute("aria-pressed", String(b.dataset.v === String(v))); b.disabled = off && b.dataset.v !== String(v); } };
  function paint() {
    if (step === "code" && room.state === "in") step = "room"; if (step === "room" && room.state === "none") step = room.host ? "pick" : "code";
    show("room", step !== "none" && !$("room").dataset.away); if (step === "none") return; for (const s of ["pick", "code", "room"]) show(`room-at-${s}`, s === step); show("room-back", step !== "room");
    $("room-title").textContent = t(step === "code" ? "room.code" : step === "room" ? "room.yours" : "together"); const busy = room.state === "opening", n = room.note;
    $("room-note").textContent = n ? t(n.key, ...(n.args ?? [])) : busy ? t("room.opening") : step === "code" ? t("room.tap") : step === "pick" ? t("room.what") : room.playing ? t("room.playing") : room.host ? t(room.players.length > 1 ? "room.ready" : "room.wait") : t("room.waiting"); $("room-note").classList.toggle("bad", !!n?.bad || !!n?.key);
    if (step === "code") { [...$("slots").children].forEach((e, i) => { const s = SYMBOLS.find((q) => q.name === tapped[i]); e.textContent = s?.icon ?? ""; e.classList.toggle("on", !!s); }); $("slots").setAttribute("aria-label", tapped.map(sym).join(" · ")); $("room-enter").disabled = busy || tapped.length < CODE_LENGTH; $("room-clear").disabled = busy || !tapped.length; for (const b of $("keys").children) { b.disabled = busy || tapped.length >= CODE_LENGTH; const w = sym(b.dataset.name); b.title = w; b.setAttribute("aria-label", w); } }
    if (step !== "room") return;
    if (room.maze && room.state === "in") on.maze(room.maze, room.teams); $("room-icons").innerHTML = codeIcons(room.code).map((c) => `<span>${c}</span>`).join(""); $("room-words").textContent = room.code && room.code.split("-").map(sym).join(" · ");
    const at = document.activeElement?.dataset?.side; $("sides").className = room.teams > 3 ? "many" : ""; $("sides").style.setProperty("--n", room.teams === 6 ? 3 : Math.min(4, room.teams)); // a side is a button: tap it to join it
    $("sides").innerHTML = TEAMS.slice(0, room.teams).map((x) => `<button type="button" data-side="${x.id}" style="--c:${x.css}" aria-pressed="${mine()?.side === x.id}"><b>${mark(x.shape)}<span>${t(x.key)}</span></b>${room.players.filter((p) => p.side === x.id).map((p) => `<span class="who${p.id === room.me ? " me" : ""}">${pic(p.role === "mage" ? "staff" : "sword")}<span>${p.id === room.me && room.teams > 2 ? t("you") : NAMES[p.name] + (p.id === room.me ? ` (${t("you").toLowerCase()})` : "")}</span></span>`).join("") || `<span class="none">${t(room.teams > 2 ? "room.few" : "room.bots")}</span>`}</button>`).join(""); if (at) $("sides").children[at]?.focus({ preventScroll: true });
    pressed("room-role", mine()?.role ?? pick.role); pressed("room-teams", room.teams, !room.host); pressed("room-size", room.size, !room.host); if (room.host) for (const b of $("room-size").children) b.disabled = !fits(room.teams, +b.dataset.v); pressed("room-skill", room.skill, !room.host); show("room-start", room.host); $("room-start").disabled = busy || room.playing;
  }
  document.addEventListener("arcade:lang", paint);
  return {
    net, back, paint, get at() { return step; },
    open() { step = "pick"; delete $("room").dataset.away; paint(); $("room-host").focus({ preventScroll: true }); },
    /** out of the way while a match runs, and back again after it */
    away(yes) { if (yes) $("room").dataset.away = "1"; else delete $("room").dataset.away; paint(); },
    close() { net.close(); step = "none"; delete $("room").dataset.away; paint(); },
  };
}
