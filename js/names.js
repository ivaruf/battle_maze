/*
 * names.js — what people and bots are called.
 *
 * A player who has typed nothing still has a name: one is rolled for them, in their own language and for the role they
 * play, and stands in the field as a suggestion (fishtank's idea, js/names.js there). The die writes into the field
 * instead, because a name asked for is a name chosen. Once chosen it is never translated.
 *
 * Bots carry the names of knights and sorcerers from the old stories. Every device works out the same ones by itself.
 */
import { getLang } from "./i18n.js";

/** the longest name there is room for. The longest word pair in ROLL is exactly this long; tools/net-smoke.mjs checks it */
export const LONGEST = 18;
const split = (s) => s.split(" ");
const ROLL = {
  nb: {
    knight: [split("Sir Ridder Jarl Kaptein Baron Modige Tapre Ville Gamle Svarte Edle Store Barske"), split("Jernneve Ulvehjelm Dragebane Løvehjerte Tordenøks Ravnesverd Stålhanske Eikeskjold Rustnagle Jernskjold Ørneblikk Villsvin Bulkehjelm")],
    mage: [split("Magister Mester Vise Gamle Gale Lærde Store Stille Mørke Blide Lure"), split("Månestav Gnistregn Stjernøye Tåkekappe Ravnefjær Stormøye Nattugle Rimfrost Runestein Trollhatt Sotfinger Tordensky")],
  },
  en: {
    knight: [split("Sir Dame Captain Baron Bold Brave Wild Old Black Noble Grim Mighty"), split("Ironfist Wolfhelm Dragonbane Lionheart Thunderaxe Ravenblade Steelglove Oakshield Rustynail Boarhelm Stoneheart Swiftsword")],
    mage: [split("Magister Master Wise Old Mad Learned Great Quiet Dark Merry Sly"), split("Moonstaff Emberhand Frostbite Starcloak Mistcloak Stormeye Nightowl Runestone Sootbeard Crookhat Flamehand")],
  },
};
const LEGEND = {
  knight: split("Galahad Percival Lancelot Gawain Tristan Bors Bedivere Gareth Gaheris Agravain Mordred Lamorak Palamedes Ector Yvain Erec Dagonet Pelleas Balin Caradoc Geraint Brunor Roland Ogier Siegfried Hagen Dietrich Beowulf Wiglaf Bradamante Britomart Segwarides"),
  mage: split("Merlin Morgana Viviane Nimue Medea Circe Prospero Sycorax Taliesin Morgause Faustus Hecate Louhi Gwydion Ceridwen Melusine Maugris Urganda Alcina Armida Atlante"),
};
const one = (list) => list[Math.floor(Math.random() * list.length)];

/** a random name; never `not`, the one already showing, or the die would seem to do nothing */
export function roll(role, not = "") { const [a, b] = ROLL[getLang()][role]; let name; do name = `${one(a)} ${one(b)}`; while (name === not); return name; }

/** a name as typed, or as another device sent it: no invisible characters, single spaces, not too long. "" if nothing is left */
export const clean = (s) => (typeof s === "string" ? [...s.slice(0, 200).normalize("NFC").replace(/\s+/g, " ").replace(/\p{C}/gu, "").trim()].slice(0, LONGEST).join("").trim() : "");
/** a name inside HTML: people type them, on other devices too */
export const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** everybody's name in a match. given: { seat: name } of the people in it */
export function crew(knights, seed, given) {
  const taken = new Set(Object.values(given).map((n) => n.toLowerCase())), free = {};
  for (const role in LEGEND) { const L = LEGEND[role]; free[role] = L.map((_, i) => L[(i + Math.abs(seed)) % L.length]).filter((n) => !taken.has(n.toLowerCase())); }
  return knights.map((k) => given[k.id] ?? free[k.role].shift() ?? free.knight.shift());
}
export const TEST = { ROLL, LEGEND };
