# Battle Maze: design

From Ivar and Astra's brief of 2026-12-23. The question the game asks: *when you hear the fighting through the wall, do
you take the shortcut or go back for the shield?*

## Where it stands

| Step in the brief | State |
| --- | --- |
| 1. Conventions, 2. one duel, 3. one complete match | built: this checkpoint |
| 4. Gold Rush, Hardcore Labyrinth, free-for-all, 3 to 8 teams, PvE, generated mazes | not started |
| 5. Swarm baseline and trace format | only `battleMaze.trace()`; the format is to be settled with Astra |

## Files

- `js/sim/` is the game: 30 ticks a second, no DOM, no clock, no `Math.sin`. `map.js` (format, the authored map,
  validation, paths), `world.js` (rules), `bots.js`, `match.js` (a world with its bots, and the tape), `trig.js`.
- `js/render/` only shows it. `paint.js` shaders, `arena.js` stone and light, `knights.js` poses, `scene.js` camera and
  sparks, `overlay.js` health bars and the rings that show a fight you cannot see.
- `js/main.js` joins hands, simulation, picture, sound and screens. `js/config.js` holds every tunable number.

## Decisions worth knowing

- **"Instant" respawn is 0.8 s.** The brief says instant. With none, you never see who felled you. `KNIGHT.back`.
- **The axe takes both hands**, so taking it drops the shield, and taking a shield turns the axe back into a sword.
- **Helm crowns and pauldrons are enamelled in the team's colour.** Bare steel was fitted plate as asked, but from this
  high every knight was the same grey. Shapes are still on chest, back, shield and banner.
- **Nothing is decided by list order.** All blows in a tick are found first and applied after, so two knights can fell
  each other; two hands on one stand at exactly the same distance take nothing.
- **A drawn swing is speculative; `hit`, `defeat` and `end` are confirmed**, carry an id and are shown once.
- **Own trigonometry.** Chrome and Node round `Math.atan2` differently, and a recorded match drifted from tick 278.
- **You see what your knight sees** (2026-12-23, after Ivar's first playtest: seeing past the walls defeats the
  maze and the O(K) idea). One rule, `sim/sight.js`: an open line, 27 m. It decides friends, foes, gear and sparks; the
  light on the floor is the same `map.ray()`. Wall tops and banners stay faintly visible, so the roads can be learned.
  A fight behind a wall is heard, and shows as a ring.
- **A blow can be read.** An opponent's danger area is red on the ground, and a shield over them lights up when a guard
  raised now is perfect (`KNIGHT.parry`, 11 ticks). A perfect guard is free and staggers the attacker. Bots never do it.
- **Bots wind up longer than people** (`SKILLS.tell`), answer no sooner than their `react`, and take turns on one knight
  (`gang`). Your own side is always Medium: the setting is about the opposition.
- **Weight is a held breath**: 40 to 130 ms of near stillness when a blow of yours or on you lands. It slows the whole
  local match; over a network it has to become a pause in the drawing only.

## Numbers (2026-12-23, v0.2.0), and what they are not

- **The first version was unfair, not just hard.** A stand-in with 300 ms hands (`tools/stand-in.mjs`), 2 v 2, 16 matches
  of 90 s, defeats made and suffered: Easy 54-199, Medium 89-156, Hard 77-206, and it guarded at most 1 % of blows. The sword
  fell 167 ms after it moved, bots guarded at half their stated reaction, and nothing stopped them mobbing. Now: Easy
  80-5, Medium 78-22, Hard 64-114, guarding 34 % on Medium. A yardstick between builds, not a person.
- **K_visible, bots, sampled once a second for every living knight:** 8 knights: median 5 of 7; 12 knights: median 9 of
  11; at worst everybody. The walls bound it in the lanes, but the arena is one open room and draws everyone in, so there
  K is close to N. To keep K small as N grows, the arena needs cover, a shorter sight, or more than one arena.
- 4 v 4 on Medium: about 40 defeats a match (80 before), 81 % in the arena, first hit at 10.6 s.
- No frame rate on a real phone and no networked player count has been measured.
