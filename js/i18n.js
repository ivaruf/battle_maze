/*
 * i18n.js — every word Battle Maze says, in bokmål and in English (hub CLAUDE.md §2). Norwegian unless the player has
 * chosen English somewhere in the arcade; arcade.lang.v1 is one key for every game on the origin. A value may be a
 * function, because a language is not a template with blanks in it.
 */
const KEY = "arcade.lang.v1", LANGS = ["nb", "en"];
const STRINGS = {
  nb: {
    view: "Labyrinten og arenaen", kicker: "Bli sterk i labyrinten. Møt dem på arenaen.", menu: "Meny", mute: "Lyd av", unmute: "Lyd på", play: "Spill", back: "Tilbake", resume: "Fortsett", restart: "Start på nytt", leave: "Avslutt", settings: "Innstillinger", paused: "Pause",
    "row.role": "Du er", knight: "Ridder", mage: "Magiker", "row.size": "Spillere per lag", "row.skill": "Motstand", easy: "Lett", normal: "Middels", hard: "Vrien", music: "Musikk", sfx: "Effekter", language: "Språk", "exit.arcade": "Tilbake til arkaden", "exit.close": "Lukk", "exit.refused": "Lukk vinduet selv",
    turn: "Snu skjermen på tvers for å spille",
    "duel": "duell", "of": (n) => (n === 1 ? "1 mot 1, duell" : `${n} mot ${n}`),
    "team.cyan": "Turkis", "team.coral": "Korall", you: "Du", sword: "Sverd", axe: "Øks", mace: "Stridsklubbe", shield: "Skjold", staff: "Stav", ember: "Ildstav", attack: "Slå", cast: "Kast", guard: "Dekk", health: "Helse", guardbar: "Dekning",
    "take": (k) => `Ta ${{ sword: "sverdet", axe: "øksa", mace: "stridsklubba", shield: "skjoldet", ember: "ildstaven" }[k]}`, "take.two": "Ta øksa, slipp skjoldet", "take.drop": "Ta skjoldet, bytt øksa i sverd",
    got: (k) => ({ sword: "Sverd: raskt og presist", axe: "Øks: bredt slag, treffer flere", mace: "Stridsklubbe: knuser dekning", shield: "Skjold: hold dekning mot slaget", ember: "Ildstav: flammene tar alle rundt treffet" })[k],
    "goal": (m) => `Røverne i labyrinten gjør deg sterkere. Om ${m} minutter åpner portene til arenaen.`, go: "Av sted!", "felled": (n) => `Du felte ${n}`, "fell": (n) => `Felt av ${n}`, "both": (n) => `Du og ${n} felte hverandre`, parried: "Perfekt dekning! Slå nå!", returned: "Perfekt dekning! Rett i retur!", broken: "Dekningen din er brutt!", broke: "Du brøt dekningen!", last: "Ti sekunder igjen",
    "tip.keys": "<b>WASD</b> gå · <b>mus</b> sikt · <b>venstre</b> slå · <b>høyre</b> dekk · <b>E</b> ta<br>Dekk idet skjoldtegnet lyser opp", "tip.touch": "Venstre tommel går. Trykk for å slå, dra for å sikte.<br>Dekk idet skjoldtegnet lyser opp", "tip.keys.mage": "<b>WASD</b> gå · <b>mus</b> sikt · <b>venstre</b> kast · <b>høyre</b> dekk · <b>E</b> ta<br>Hold avstand, og bruk murene som skjul", "tip.touch.mage": "Venstre tommel går. Trykk for å kaste, dra for å sikte.<br>Hold avstand, og bruk murene som skjul",
    win: (t) => `${t} vinner`, draw: "Uavgjort", won: "Seier!", lost: "Tap", again: "Spill igjen", "col.level": "Nivå", "col.slain": "Røvere", level: (n) => `Nivå ${n}: hardere slag og mer helse`, "stage.delve": "til portene åpner", "stage.fight": "igjen av kampen", gates: "Portene er åpne!", "goal.fight": "Røverne har lagt ned våpnene. Nå er det dere mot dem.", soon: "Portene åpner om ti sekunder", "a.raider": "en røver", "a.thrower": "en spydkaster", "a.captain": "røverhøvdingen", "col.felled": "Felt", "col.falls": "Falt", "col.name": "Navn", score: "Poeng", time: "Tid igjen",
    crash: "Babylon.js kunne ikke lastes. En annonseblokkerer kan ha stoppet både kopien på nett og vendor/babylon.js.",
  },
  en: {
    view: "The maze and the arena", kicker: "Grow strong in the maze. Meet them in the arena.", menu: "Menu", mute: "Mute", unmute: "Unmute", play: "Play", back: "Back", resume: "Resume", restart: "Restart", leave: "End match", settings: "Settings", paused: "Paused",
    "row.role": "You are", knight: "Knight", mage: "Mage", "row.size": "Players a side", "row.skill": "Opposition", easy: "Easy", normal: "Medium", hard: "Hard", music: "Music", sfx: "Effects", language: "Language", "exit.arcade": "Back to arcade", "exit.close": "Close", "exit.refused": "Close the window yourself",
    turn: "Turn the screen sideways to play",
    "duel": "duel", "of": (n) => (n === 1 ? "1 against 1, a duel" : `${n} against ${n}`),
    "team.cyan": "Cyan", "team.coral": "Coral", you: "You", sword: "Sword", axe: "Axe", mace: "Mace", shield: "Shield", staff: "Staff", ember: "Fire staff", attack: "Strike", cast: "Cast", guard: "Guard", health: "Health", guardbar: "Guard",
    "take": (k) => `Take the ${k === "ember" ? "fire staff" : k}`, "take.two": "Take the axe, drop the shield", "take.drop": "Take the shield, axe becomes sword",
    got: (k) => ({ sword: "Sword: quick and precise", axe: "Axe: a wide blow that hits several", mace: "Mace: breaks a guard", shield: "Shield: hold guard towards the blow", ember: "Fire staff: the flames take everyone near the hit" })[k],
    "goal": (m) => `Raiders in the maze make you stronger. In ${m} minutes the gates to the arena open.`, go: "Go!", "felled": (n) => `You felled ${n}`, "fell": (n) => `Felled by ${n}`, "both": (n) => `You and ${n} felled each other`, parried: "Perfect guard! Strike now!", returned: "Perfect guard! Right back at them!", broken: "Your guard is broken!", broke: "You broke their guard!", last: "Ten seconds left",
    "tip.keys": "<b>WASD</b> move · <b>mouse</b> aim · <b>left</b> strike · <b>right</b> guard · <b>E</b> take<br>Guard as the shield sign lights up", "tip.touch": "Left thumb moves. Tap to strike, drag to aim.<br>Guard as the shield sign lights up", "tip.keys.mage": "<b>WASD</b> move · <b>mouse</b> aim · <b>left</b> cast · <b>right</b> guard · <b>E</b> take<br>Keep your distance, and use the walls as cover", "tip.touch.mage": "Left thumb moves. Tap to cast, drag to aim.<br>Keep your distance, and use the walls as cover",
    win: (t) => `${t} wins`, draw: "A draw", won: "Victory!", lost: "Defeat", again: "Play again", "col.level": "Level", "col.slain": "Raiders", level: (n) => `Level ${n}: harder blows and more health`, "stage.delve": "until the gates open", "stage.fight": "left of the battle", gates: "The gates are open!", "goal.fight": "The raiders have laid down their arms. Now it is you against them.", soon: "The gates open in ten seconds", "a.raider": "a raider", "a.thrower": "a javelin thrower", "a.captain": "the raider captain", "col.felled": "Felled", "col.falls": "Fell", "col.name": "Name", score: "Score", time: "Time left",
    crash: "Babylon.js could not load. A content blocker may have stopped both the CDN copy and vendor/babylon.js.",
  },
};
let lang = "nb"; try { const v = localStorage.getItem(KEY); if (LANGS.includes(v)) lang = v; } catch { /* bokmål */ }
document.documentElement.lang = lang;
const warned = new Set();
export const getLang = () => lang;
export function t(key, ...args) { const v = STRINGS[lang][key] ?? STRINGS.en[key]; if (v === undefined) { if (!warned.has(key)) warned.add(key), console.warn(`battle_maze: no words for ${key}`); return key; } return typeof v === "function" ? v(...args) : v; }
export function paintStatic(root = document) { for (const e of root.querySelectorAll("[data-i18n]")) e.textContent = t(e.dataset.i18n); for (const e of root.querySelectorAll("[data-i18n-label]")) { const w = t(e.dataset.i18nLabel); e.setAttribute("aria-label", w); e.title = w; } }
export function setLang(next) { if (!LANGS.includes(next)) return; lang = next; document.documentElement.lang = lang; try { localStorage.setItem(KEY, lang); } catch { /* this visit only */ } paintStatic(); document.dispatchEvent(new CustomEvent("arcade:lang", { detail: lang })); }
paintStatic();
