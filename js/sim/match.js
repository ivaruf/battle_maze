/*
 * match.js — a world, its bots, and whoever else sends intentions. It keeps the human intentions of the whole match
 * (the bots' follow from the seed), so replay() can play it again to the same end on the same build and browser.
 */
import { TEAMS, MATCH, MAGES } from "../config.js";
import { build } from "./map.js";
import { generate } from "./maze.js";
import { createWorld } from "./world.js";
import { createBots } from "./bots.js";

const maps = new Map();
export const theMap = (maze = 1) => maps.get(maze) ?? maps.set(maze, build(generate(maze))).get(maze);

/** humans: which seats are played by hand, all as `role`; every other seat is a bot. perTeam on each side, MAGES of them mages. */
export function createMatch({ seed, maze = 1, perTeam = 4, skill = "normal", humans = [0], role = "knight", mages = MAGES(perTeam), ticks = MATCH.ticks, delve = MATCH.delve, countdown = MATCH.countdown, tape = null }) {
  const options = { seed, maze, perTeam, skill, humans, role, mages, ticks, delve, countdown }, roster = [], own = new Set(humans.map((id) => id % TEAMS.length)); // the setting is about the opposition: your own side is always Medium
  for (let i = 0; i < perTeam; i++) for (const t of TEAMS) roster.push({ team: t.id, role: humans.includes(roster.length) ? role : i >= perTeam - mages + (role === "mage" ? humans.filter((id) => id % TEAMS.length === t.id).length : 0) ? "mage" : "knight", bot: humans.includes(roster.length) ? null : own.has(t.id) ? "normal" : skill });
  const world = createWorld(theMap(maze), { seed, roster, ticks, delve, countdown }), think = createBots(world, seed), log = [];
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
