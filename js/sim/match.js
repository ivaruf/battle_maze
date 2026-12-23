/*
 * match.js — a world, its bots, and whoever else sends intentions. It keeps the human intentions of the whole match
 * (the bots' follow from the seed), so replay() can play it again to the same end on the same build and browser.
 */
import { TEAMS, MATCH } from "../config.js";
import { build, SUNKEN_MINT } from "./map.js";
import { createWorld } from "./world.js";
import { createBots } from "./bots.js";

let mint = null;
export const theMap = () => (mint ??= build(SUNKEN_MINT));

/** humans: which seats are played by hand; every other seat is a bot. perTeam knights on each side. */
export function createMatch({ seed, perTeam = 4, skill = "normal", humans = [0], ticks = MATCH.ticks, countdown = MATCH.countdown, tape = null }) {
  const options = { seed, perTeam, skill, humans, ticks, countdown }, roster = [], own = new Set(humans.map((id) => id % TEAMS.length)); // the setting is about the opposition: your own side is always Medium
  for (let i = 0; i < perTeam; i++) for (const t of TEAMS) roster.push({ team: t.id, bot: humans.includes(roster.length) ? null : own.has(t.id) ? "normal" : skill });
  const world = createWorld(theMap(), { seed, roster, ticks, countdown }), think = createBots(world, seed), log = [];
  return {
    world, options, log,
    step(hands = {}) {
      const intents = world.knights.map((k) => (k.bot ? think(k) : (tape ? tape[world.tick]?.[k.id] : hands[k.id]) ?? null));
      const mine = {}; for (const id of humans) if (intents[id]) mine[id] = intents[id]; log.push(mine);
      return world.step(intents);
    },
  };
}
export const replay = (options, tape) => createMatch({ ...options, tape });
