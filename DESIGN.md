# Battle Maze: design

From Ivar and Astra's brief of 2026-12-23. The question the game asks: *when you hear the fighting through the wall, do
you take the shortcut or go back for the shield?*

## Where it stands

| Step in the brief | State |
| --- | --- |
| 1. Conventions, 2. one duel, 3. one complete match | built |
| A larger maze full of raiders, levels, then the face-off (Ivar, 2026-12-23) | built, v0.4.0 |
| Special attacks at two levels, and playing together (Ivar, 2026-12-24) | built, v0.5.0 |
| A choice of two at level 3 and 7, a great attack at 10 (Ivar, after Pokémon Unite) | built, v0.6.0 |
| 2 to 8 teams, painted icons, more colour, warnings you cannot miss (Ivar, 2026-12-24) | built: this checkpoint (v0.7.0) |
| Roles (Ivar, 2026-12-23: tank, damage, healer) | the mage and the arena's cover are built; next the guardian, then the healer |
| 4. Gold Rush, Hardcore Labyrinth, PvE | not started. Free-for-all is 3 to 8 teams of one. Generated mazes: built, `maze.js` |
| 5. Swarm baseline and trace format | only `battleMaze.trace()`; the format is to be settled with Astra |

## Files

- `js/sim/` is the game: 30 ticks a second, no DOM, no clock, no `Math.sin`. `maze.js` (a maze from a number), `map.js` (format,
  validation, paths), `mobs.js` (the raiders), `world.js` (rules), `bots.js`, `match.js` (a world with its bots, and the tape), `trig.js`.
- `js/render/` only shows it. `paint.js` shaders, `arena.js` stone and light, `knights.js` poses, `scene.js` camera and
  sparks, `chart.js` the map in the corner, `overlay.js` health bars and the rings that show a fight you cannot see.
- `js/net/` is playing together. `session.js` (the match on several devices), `wire.js` (bytes), `room.js` (who is here), `webrtc.js` and
  `rendezvous.js` (the connection, from NeonFox), `codes.js` (three pictures), `beat.js` (a clock for a hidden tab). `js/together.js`: its screens.
- `js/main.js` joins hands, simulation, picture, sound and screens. `js/config.js` holds every tunable number.

## The maze, the raiders and the swarm (v0.4.0)

Ivar: a bigger maze filled with mobs much weaker than the players, levels on the way, and in the end the other team, with
Gopher Swarm as the later backend. What was chosen with it in mind:

- **The maze is one integer.** 37 x 25 cells, point symmetric, the same on every machine. It replaced the hand-drawn map (in
  git at 6ffbf4c). Each visit gets a maze of its own, kept while the page is open, so its roads can be learned.
- **The camp is the unit of ownership.** A camp reads only itself and the knights within 26 m, has a random stream of its own,
  and sleeps when nobody is near. So one nearby peer could run it and tell only the others nearby. Not settled: who owns it,
  how it is handed over when that peer leaves, and how a cheating owner is noticed.
- **The two halves load a network differently.** In the maze each knight has few others and many raiders in sight; when the
  gates sink the raiders are gone, just as the knights come together and K rises.
- **Experience for the whole side is a small event, not a stream.** Near a kill 70 % each, the rest of the side 20 %.
- **The dial (v0.13)**: map, health, guard, level, clock and scores are one round piece in the corner, about half the screen the
  three frames took. A quick tap on it (or C) unfolds the whole map while the match goes on; it does not take the thumb's
  stick, which may start on it. What you lose shows for two seconds as thin bars at your own feet (`overlay.js`).
- **The corner map shows only what you have seen yourself**, so it asks for nothing about friends behind walls.

The rest of it:

- **Raiders are people**: quilted coats, kettle hats, the camp's strength in the colour of the coat. When the gates sink they lay
  down their arms. That is also what makes the two sides meet: before, bots went on chasing raiders for a minute or two.
- **A level gives damage and health alike** (7 % of each), so a duel between equals is as long at 10 as at 1. A felled knight is
  worth most to whoever is below them; at first it was worth more the higher they were, and the leaders ran away with it.
- **After the gates open you return in a hall by your own gate, after 4 s.** With the 0.8 s of the maze the felled were back at
  once and everybody fought two at a time.

Numbers, bots and a stand-in, no person: 178 to 202 raiders in 50 camps. 4 v 4 on Medium: level 6 to 10 as the gates open, 2.2
apart in a match, first blow between the sides 5 s later, 5.6 falls to raiders. K_visible of knights: 8 fighters median 1, p95 5, at worst 7 of 7; 12 fighters median 2, p95 7, at worst 11 of 11; in the
arena still 4 and 5. Raiders in sight: p95 6 and 5. Knights near an awake camp: median 2, p95 4 and 6. Sides over 360 matches: 159 to 164, 37 draws.
Stand-in at level 1, alone: first camps 24 of 24 as a knight, 22 of 24 as a mage; a captain 7 of 24. 2 v 2 in the arena: Easy 28-4,
Medium 29-7, Hard 12-32, so Hard is harder than in v0.3 (27-43). No real phone has been measured. Headless frame rates say
nothing here: with every mesh off, old and new both ran at 15 fps.

## Playing together (v0.5.0)

Ivar asked: one host over WebRTC like the arcade, or more ambitious? The connection is the arcade's; what goes over it is not.

- **Every device plays the whole match, and only hands are sent**: six bytes per player and tick. Raiders and bots cost nothing.
  The host settles one thing, which hand each player had in each tick, and never waits for anybody.
- **A guest guesses ahead** with its own hands, so its knight answers at once, and starts again from each settled tick. Hits and
  defeats are shown only when settled. Your own bolt, blink and mark are shown when you make them.
- **Every 3 s the host sends a fingerprint of the match.** A guest that differs, or hears nothing for 3 s, is sent the whole state.
- **A match outlives its host.** Every guest has everything, so each goes on alone with bots. They do not find each other
  again: handing the host's job over is not built. Nor is joining a match under way.
- **Different versions refuse each other** in the room, since the same hands would give two different matches.
- **What it does not do.** Everybody has everything, so a changed copy can see through walls, and each device simulates all. That is
  right for up to 12 and wrong for a crowd. The swarm (O(K), camps owned by whoever is near) is for that, and would replace `session.js`.

Measured on a made-up network, hands moved by a script, no person: 10 to 30 ms each way, a press is settled after 133 ms; 45 to 80 ms and
3 % lost, 264 ms; 60 to 220 ms and 15 % lost, 417 ms and 4.9 KB/s to each guest. Your own knight was moved at most 6 cm at p99. Two
real browsers on one Mac, over real WebRTC: in the room in 1 to 2 s, no fingerprint ever differed. Played by Ivar and family on two devices, 5G and
Wi-Fi, on 2026-12-24: smooth. Never tried: more than two devices, or the relay knowingly.

## More than two teams (v0.7.0)

- **2, 3, 4, 6 or 8 teams, 32 fighters at most** (`COUNTS`, `SIZES`, `CROWD` in `config.js`). Two-team mazes are the same as
  before, byte for byte. With more, the maze is mirrored both ways, each team has a courtyard, a hall and a road
  straight from the hall to a gate, and spare courtyards hold a captain's camp. Three teams use every other place of six.
- **A team is a colour, a shape and a place.** Shapes are cut from one list (`SHAPES` in `icons.js`) for banners, shields,
  score strip and floor. Red is kept for the ground an opponent is about to strike.
- **Gold means growth, steel means guard** (v0.8.1). A new level is a shaft of gold, a ring over the floor and a bell; everyone who sees you
  sees the light, only you hear it. The guard bar is steel with a shield and notches, so it is never taken for experience.
- **The world is of the same plate** (Ivar, 2026-12-25: the characters, the theme, the opening and the sides did not match
  the menus). Weathered grey stone, tarnished bronze, plain steel, a dark sea drawn in lines; no colour is louder than the
  red of ground about to be struck. `cut()` in
  `js/render/paint.js` lays an engraver's lines faintly on the figures only; over stone, shadows and bars it was too much (Ivar, same day).
  A knight is steel, and the side is worn: the
  horsehair crest, the shoulders and the tabard.
- **A side has two colours** (`TEAMS` in `js/config.js`): `rgb` is dyed cloth in the sun; `css`, and `glow` made from it, is
  the same as light: signs, bars, spells. The shape still says it without either.
- **The mark of the game** is the labyrinth in gold, with a sword over it: the opening uncovers `art/ui/maze.webp`, the title
  and the icons (`tools/make-icons.py`) carry `art/logo.webp`. All of it is made by `tools/art`.
- **Buttons, menus and signs are engravings** (Ivar chose this over oil and ink, 2026-12-25; the three are in
  `design/graphics/`): dark metal, cut lines, a struck gold rim. Each thing is modelled and lit in Blender
  (`tools/art/models.py`) and cut by `tools/art/paint.py` into `art/ui/`. Every attack keeps a colour of its own in the
  middle of its medal, so the hand still learns fire from ice.
- **The letters are the game's own** (`fonts/`: Alegreya, and Cinzel for headings; open licence, served from here). A device's
  own serif is up to a fifth wider, and pushed words to the edge of their buttons on a phone (Ivar, 2026-12-25).
- **The warning** is nearly solid and fills outwards from the opponent; full is when the blow falls. A seal of runes lies over it
  as lines alone, so red stays red. Your own side's marks are seals with a dark ground.
- Checked in `sim-smoke teams` (40 mazes for each count, matches replayed to the same end) and `net-smoke sides`. Bot matches
  say nothing of how 8 x 4 feels, no phone has been measured with 32 fighters, and it is no networked player count.

## Placing a spell, and how magic looks (v0.9.0)

- **What falls on a place is placed first** (firefall, firestorm, great leap; Ivar, after Pokémon Unite). Mouse: the seal follows the pointer
  until a click. Touch: drag from the button and let go, back onto the button to call it off; or tap the button, then the ground.
  On touch it never seeks anybody out (v0.9.1): guessing where they will be is the skill, and the other thumb walks meanwhile.
  Meanwhile the button is a red cross. Escape, the right mouse button or the key again call it off too. All of it is in
  `input.js`: the match hears a press, a direction and a distance as before, so the rules and old devices are untouched.
- **What is shown is what falls**: the seal stops at the end of the reach and before stone, by the same sum as `mark()`.
- **Magic has bodies** (`render/spells.js`): a cut crystal, a splinter of ice, fire with a tail, burning rock; seals that
  turn, frost that grows, scorched ground that cools. The outside of a tail and the band of a seal are always the side's colour.

## The training ground (v0.9.0)

`sim/yard.js`: a round courtyard, level 10, straw dummies in a crowd, in a row and alone, every weapon on a stand. The ordinary rules, but
special attacks are back in 2 s. Numbers show what a blow did. You can change role, or choose your attacks again. Alone only.

- **Two machines to guard against** (v0.10.0): one cuts (sword, sword, axe), one casts (staff, ice, ember), at level 10 strength and with a Medium
  bot's tell, so the timing learnt is the timing outside. They wait for whoever is in front of them; a shield on the floor shows where to stand.
  The pause between blows varies: read the wind-up, do not count. A perfect guard throws the arm back, or sends the spell home.
- **They kill, and you are back in a tick** with the weapon you held. They are left out of the version fingerprint, like the dummies.

## Special attacks (v0.6.0)

- **A choice of two at level 3 and 7, one great attack at 10** (`ROLES.arts`). Each pair is two ways to play, not a better and a worse: go
  in or hold out, everyone round you or a line ahead; get away or slow them, one big circle or a fan up close.
- **The choice is made in the match, on two cards that wait.** Nothing stops and nothing is chosen for you. It is a press like any other
  (`pick`), so it goes through the network and the replay. Bots toss a coin.
- **The great ones last a minute between.** The leaper cannot be touched in the air, but the ground shows where they land 0.7 s before.
  The firestorm is ten falls in 3 s: the first where you point, the rest around it.
- **The time starts when the blow is let go**, so one called off with guard, or knocked out of your hands, is not lost.
- **Firefall is the mage's answer to a group.** The mark lies on the ground 0.8 s before it burns, enough to run out of
  from the middle. A wall between you and the middle of it shelters you, and so does a raised guard. It falls where you put it (below).
- **Bots use them, and run from a mark.** On Easy they seldom do.

4 v 4 on Medium with bots: 47 defeats a match, 75 % in the arena, sides 8-6 over 14 matches. Over 42 matches a special attack made the last blow in about four of ten
defeats; quake and whirl most, firestorm (17) least of the great ones, against 85 by the leap. No person has judged that balance. The stand-in, 2 v 2: knight Easy 24-4, Medium 24-13, Hard 8-30; mage 11-4,
12-15, 9-24. Small samples.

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
  mage a fire staff or, from v0.8.0, an ice staff that slows whoever it hits. No role may be needed: each has a fair chance alone, or 2 v 2 is decided by who brought the healer.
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
