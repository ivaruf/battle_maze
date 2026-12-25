# Battle Maze

A medieval melee in a stone labyrinth full of raiders. For three minutes the arena in the middle is barred: clear camps, grow
to level 10 at most, find better gear. Then the gates sink, the raiders are gone, and the teams meet for two and a half minutes.
Play as a knight or a mage. Two, three, four, six or eight teams of 1, 2, 4 or 6, 32 fighters at most: you, whoever joins you, and bots in the empty places. Most knights felled wins; raiders give levels, never points.

| | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | WASD or arrows | left thumb, anywhere on the left |
| Aim | pointer | drag the attack button |
| Strike or cast | left button, Space or J | tap the attack button |
| Guard | right button, Shift or K, held | shield button, held |
| Special attacks | Q, R and F | the three small buttons over the attack button |
| Placing one that falls on the ground | point and click; the key again, Escape or right button calls it off | drag from its button and let go, back onto it to call it off; or tap it, then the ground |
| Take gear | E | tap the sign over the stand |
| Menu / one step back | Escape | the three bars |

**Special attacks:** at level 3 and again at level 7 you choose one of two (tap a card, or 1 and 2); it is yours for the match. Level 10 gives
the great one. Each has a timer on its button, and one called off with guard costs no time.

| | Level 3 | Level 7 | Level 10 |
| --- | --- | --- | --- |
| Knight | *Charge* (8 s), or *Stand fast*: 60 % less harm for 3 s (14 s) | *Whirl*, all the way round (20 s), or *Earthquake*, a line ahead (18 s) | *Great leap* (60 s) |
| Mage | *Blink* (9 s), or *Ring of frost*, slows everyone close (13 s) | *Firefall*, one marked circle (22 s), or *Fan of fire*, five bolts (15 s) | *Firestorm* (60 s) |

**Training:** a courtyard with straw dummies and every weapon, at level 10, to try the special attacks in.

**Playing together:** choose Play together. One makes a game and reads out its three pictures, the others tap them. Each has
a screen of their own, on either side. The match does not stop for a menu. If somebody leaves, a bot takes their knight;
if the one who made the game leaves, the others play on, each with bots.

**Perfect guard:** raise it as the shield over an attacker lights up. It costs you nothing and throws them off balance.
Pressing guard also calls off a blow of your own that has not fallen yet. You see what your knight sees: what is behind a
wall is dark, friend, foe and gear alike, but you can hear it.

Sword: quick. Axe: wide, slow, two-handed (no shield). Mace: short, breaks a guard. Shield: covers the side you face.
Mage: less health, a staff whose bolts fly slowly enough to dodge, block or send back with a perfect guard. Fire staff:
slower, and burns everyone near the hit. Ice staff: slows whoever it hits for a moment. In the arena, ruined walls stop bolts and eyes alike.
Raiders: most fall to a blow or two and strike slowly. A captain guards good gear, hits hard, and is best met with a friend or
a few levels. Camps further from your courtyard are stronger and worth more. The map in the corner shows what you have seen.

No build step. Serve the hub over HTTP and open `/battle_maze/`. Babylon.js comes from a CDN with `vendor/` behind it.

- `node tools/sim-smoke.mjs` checks 150 mazes, lines of sight, the duel, bolt, camp and level rules, 42 bot matches, a replay, and that a
  slow-handed stand-in player (`tools/stand-in.mjs`) finds Easy, Medium and Hard in that order in either role. It prints K_visible.
- `node tools/net-smoke.mjs [part]` plays one match on several made-up devices over a made-up network, bad ones included, and checks that all end
  with the same match. `sim-smoke.mjs` takes a part too (`rules`, `matches`, `seen`, `hands`, `mage`). It is no evidence of how many can play.
- `?relay` forces a networked match through the relay, to test it; only the live site may use the relay.
- `?maze=7` asks for a given maze (each visit gets its own otherwise) and `?seed=123` for a given match. `battleMaze.trace()` in the console returns the match so far as JSON (options,
  your intentions tick by tick, confirmed events). Nothing leaves the device.
- Alone, the game talks to nobody. Playing together uses a public matchmaker (PeerJS), which sees the room code and connection details, and
  Cloudflare's relay where two networks cannot reach each other, which sees IP addresses and amounts, never the game. Players see each other's addresses.
- `Blender -b --python tools/art/models.py -- <tmp>` and then `python3 tools/art/paint.py <tmp> art/ui game` make the buttons and panels.
- `python3 tools/make-icons.py` draws the icons; `node tools/audio/eleven.mjs` makes missing sounds (costs credits).

How it is put together, and why: [DESIGN.md](DESIGN.md).
