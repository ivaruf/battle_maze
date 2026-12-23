# Battle Maze

A medieval melee in a stone labyrinth: find a weapon in the lanes, choose your way in, win the arena in the middle.
Two teams of 1, 2, 4 or 6; you and bots; three minutes; most knights felled wins, and an exact tie is a draw.

| | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | WASD or arrows | left thumb, anywhere on the left |
| Aim | pointer | drag the attack button |
| Strike | left button, Space or J | tap the attack button |
| Guard | right button, Shift or K, held | shield button, held |
| Take gear | E | tap the sign over the stand |
| Menu / one step back | Escape | the three bars |

Sword: quick. Axe: wide, slow, two-handed (no shield). Mace: short, breaks a guard. Shield: covers the side you face.

No build step. Serve the hub over HTTP and open `/battle_maze/`. Babylon.js comes from a CDN with `vendor/` behind it.

- `node tools/sim-smoke.mjs` checks the map, the duel rules, 42 bot matches and a replay.
- `?seed=123` plays a given match. `battleMaze.trace()` in the console returns the match so far as JSON (options,
  your intentions tick by tick, confirmed events). Nothing leaves the device.
- `python3 tools/make-icons.py` draws the icons; `node tools/audio/eleven.mjs` makes missing sounds (costs credits).

How it is put together, and why: [DESIGN.md](DESIGN.md).
