/*
 * match.js — a world, its bots, and whoever else sends intentions. It keeps the human intentions of the whole match
 * (the bots' follow from the seed), so replay() can play it again to the same end, and so can everybody else in it.
 */
import { TEAMS, MATCH, MAGES } from "../config.js";
import { build } from "./map.js";
import { generate } from "./maze.js";
import { yard, tend } from "./yard.js";
import { createWorld } from "./world.js";
import { createBots } from "./bots.js";

const maps = new Map();
export const theMap = (maze = 1, teams = 2) => { const key = `${maze}/${teams}`; return maps.get(key) ?? maps.set(key, build(maze === "yard" ? yard() : generate(maze, teams))).get(key); };

/**
 * humans: which seats are played by hand (seat % teams is the side). roles: { seat: role }, or `role` for all of them. Every
 * other seat is a bot. perTeam on each side, MAGES of them mages. A hand of { bot: true } leaves its knight to a bot for now.
 */
export function createMatch({ seed, maze = 1, teams = 2, perTeam = 4, skill = "normal", humans = [0], role = "knight", roles = {}, mages = MAGES(perTeam), ticks = MATCH.ticks, delve = MATCH.delve, countdown = MATCH.countdown, level = 1, tape = null }) {
  const options = { seed, maze, teams, perTeam, skill, humans, role, roles, mages, ticks, delve, countdown, level }, roster = [], own = new Set(humans.map((id) => id % teams)); // the setting is about the opposition: your own side is always Medium
  const as = (id) => roles[id] ?? role, taken = (t) => humans.filter((id) => id % teams === t && as(id) === "mage").length;
  for (let i = 0; i < perTeam; i++) for (const t of TEAMS.slice(0, teams)) { const id = roster.length, hand = humans.includes(id); roster.push({ team: t.id, role: hand ? as(id) : i >= perTeam - mages + taken(t.id) ? "mage" : "knight", bot: hand ? null : own.has(t.id) ? "normal" : skill }); }
  const world = createWorld(theMap(maze, teams), { seed, roster, ticks, delve, countdown, level }), think = createBots(world, seed), log = [];
  return {
    world, options, log,
    step(hands = {}) {
      if (tape) hands = tape[world.tick] ?? {};
      world.map.shut = world.shut; // a match that plays ahead has the same map, and may have left the gates open
      const mine = {}; for (const id of humans) { const h = hands[id]; if (h) mine[id] = h; world.knights[id].bot = h?.bot ? "normal" : null; } log.push(mine);
      const events = world.step(world.knights.map((k) => (k.bot ? think(k) : hands[k.id] ?? null))); if (maze === "yard") tend(world); return events;
    },
    save: () => ({ world: world.save(), minds: think.save() }),
    load(s) { world.load(s.world); think.load(s.minds); },
  };
}
export const replay = (options, tape) => createMatch({ ...options, tape });
