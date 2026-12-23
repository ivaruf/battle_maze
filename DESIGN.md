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
- **Opponents behind walls are hidden, not merely covered**; their blows show as a ring in their direction.

## Numbers (2026-12-23), and what they are not

- Bots only, 1,050 matches of 4 v 4: cyan 492, coral 519, draws 39. 700 of 1 v 1: 283, 312, 105. No side is favoured
  measurably. About 80 defeats a match, 88 % in the arena, first hit at 9.6 s (the 14-match run in `sim-smoke`).
- 24 draw calls and 72,000 triangles in the arena.
- No frame rate on a real phone, no human playtest, and no networked player count has been measured.
