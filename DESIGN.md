# Battle Maze: design

From Ivar and Astra's brief of 2026-12-23. The question the game asks: *when you hear the fighting through the wall, do
you take the shortcut or go back for the shield?*

## Where it stands

| Step in the brief | State |
| --- | --- |
| 1. Conventions, 2. one duel, 3. one complete match | built: this checkpoint |
| Roles (Ivar, 2026-12-23: tank, damage, healer) | the mage and the arena's cover are built; next the guardian, then the healer |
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
- **Landscape only on touch devices** (v0.3.1, Ivar). Upright, a card asks for the turn and the match waits paused under it.

- **Roles are chosen before the match, and the maze makes them stronger** (v0.3.0). A knight finds weapons and shields, a
  mage a fire staff. No role may be needed: each has a fair chance alone, or 2 v 2 is decided by who brought the healer.
  Bots fill the sides with `MAGES(perTeam)` mages each, the player counted.
- **Magic is slow and visible.** A bolt is a thing in the world with a speed: step aside, guard, or send it back with a
  perfect guard. It passes over allies, stops at stone, and shoves whoever it hits, which is a mage's answer to a knight
  up close. Earnest: a hood, a steel face guard and a staff, no pointed hat and no glowing eyes.
- **Cover in the arena** (`COVER` in `map.js`): what is left of two inner rings. Each gate has a wall before it, so you
  come in unseen and choose a side; the sun stays open. Exact shapes like the ring, one rule for feet, bolts and eyes.
- **The floor is laid in tiles**, because SwiftShader lost half of one made of two triangles.

## Numbers of v0.3.0 (2026-12-23), bots and a stand-in, no person

- **K_visible with cover:** 8 fighters: median 3 of 7 (was 5), p95 6; 12 fighters: median 4 of 11 (was 9), p95 8. Inside
  the arena the medians are 4 and 5. The worst case is still nearly everybody (7 of 7, 10 of 11).
- **Bot mage against bot knight, alone:** Easy 59-63, Medium 66-53, Hard 57-32 defeats over 16 matches. In 4 v 4 a mage
  makes 4.9 and suffers 3.1 a match, a knight 5.3 and 5.8.
- **The stand-in, 2 v 2, 16 matches of 90 s:** knight Easy 50-15, Medium 55-45, Hard 40-74; mage 31-11, 24-27, 26-52. Its
  own side wins 12 of 16 on Medium as a knight and 5 of 16 as a mage. It has no aim help, which a player does.
- Side bias over 3,000 matches of 4 v 4: 1,344 to 1,378, 278 draws.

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
