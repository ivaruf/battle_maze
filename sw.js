/*
 * sw.js — offline play and updates the player accepts (hub CLAUDE.md §3; neonfox/sw.js explains each step).
 * Bump VERSION with every deploy. MEDIA_VERSION only when something in audio/ or vendor/ changes.
 */
// v0.13.1 A staff crosses the sword on the icon, and the two meet over the labyrinth in the opening.
// v0.13.0 The map is a dial with your health and guard round it and the scores outside; a tap unfolds it. Bars at your feet as you lose them, finer red ground, and menus that fit beside a camera cutout.
// v0.12.1 Calmer: no lines cut over the stone, and the turn-your-phone screen matches the rest.
// v0.12.0 The world, the knights, the sides, the opening and the icon in the same engraved style as the menus.
// v0.11.0 Buttons, menus and signs are engravings now, in dark metal and gold, with letters of the game's own.
// v0.10.1 A spell falls where you tap, and a sword goes where you point, on sharp screens too.
// v0.10.0 A larger training ground with two machines to guard against, one that cuts and one that casts.
// v0.9.1  On touch a placed spell no longer seeks out the nearest enemy, and the thumb has further to go: finer aim.
// v0.9.0  Spells with bodies, tails and circles of runes; you choose where the great ones fall; and a training ground.
// v0.8.1  A new level is a shaft of gold and a bell, and the guard bar no longer looks like the experience bar.
// v0.8.0  A second staff for the mage to find: ice, which slows whoever it hits.
// v0.7.5  Quick taps no longer zoom the game on an iPhone or iPad.
// v0.7.4  Choose your own name, or roll one; the bots are named after knights and sorcerers of legend.
// v0.7.3  Joining a game no longer hangs now and then.
// v0.7.2  Online, devices no longer go out of step as the gates open.
// v0.7.1  Raiders no longer hunt a knight who fell and came back far away.
// v0.7.0  Two to eight teams, painted icons with a colour for each attack, more colour in the maze, and red ground you cannot miss.
const VERSION = "v0.13.1";
const MEDIA_VERSION = "m7";
const CACHE = `battle_maze-${VERSION}`;
const MEDIA = `battle_maze-media-${MEDIA_VERSION}`;
const HEAVY = /\/(audio|vendor)\//; // fetched when first used, kept across releases
const ASSETS = [
  "./", "./index.html", "./manifest.webmanifest", "./css/style.css",
  "./js/audio.js", "./js/config.js", "./js/i18n.js", "./js/icons.js", "./js/input.js", "./js/intro.js", "./js/main.js", "./js/names.js", "./js/quality.js", "./js/screen.js", "./js/together.js", "./js/touch-guard.js", "./js/update.js",
  "./js/net/beat.js", "./js/net/codes.js", "./js/net/rendezvous.js", "./js/net/room.js", "./js/net/session.js", "./js/net/webrtc.js", "./js/net/wire.js",
  "./js/render/arena.js", "./js/render/chart.js", "./js/render/kit.js", "./js/render/knights.js", "./js/render/overlay.js", "./js/render/paint.js", "./js/render/scene.js", "./js/render/sight.js", "./js/render/spells.js",
  "./js/sim/bots.js", "./js/sim/map.js", "./js/sim/match.js", "./js/sim/maze.js", "./js/sim/mobs.js", "./js/sim/rng.js", "./js/sim/sight.js", "./js/sim/trig.js", "./js/sim/world.js", "./js/sim/yard.js",
  "./art/ui/axe-bare.webp", "./art/ui/axe.webp", "./art/ui/blink.webp", "./art/ui/brace.webp", "./art/ui/cancel.webp", "./art/ui/charge.webp", "./art/ui/ember-bare.webp", "./art/ui/ember.webp", "./art/ui/fan.webp", "./art/ui/frost.webp", "./art/ui/gold.webp", "./art/ui/ice-bare.webp", "./art/ui/ice.webp", "./art/ui/leap.webp", "./art/logo.webp", "./art/ui/maze.webp", "./art/ui/mace-bare.webp", "./art/ui/mace.webp", "./art/ui/meteor.webp", "./art/ui/none.webp", "./art/ui/panel.webp", "./art/ui/plate.webp", "./art/ui/quake.webp", "./art/ui/shield-bare.webp", "./art/ui/shield.webp", "./art/ui/staff-bare.webp", "./art/ui/staff-long.webp", "./art/ui/staff.webp", "./art/ui/storm.webp", "./art/ui/sword-bare.webp", "./art/ui/sword-long.webp", "./art/ui/sword.webp", "./art/ui/whirl.webp",
  "./fonts/alegreya.woff2", "./fonts/alegreya-italic.woff2", "./fonts/cinzel.woff2",
  "./icons/favicon-32.png", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-512-maskable.png",
];

// `cache: 'reload'` on everything the install stores. Without it the precache
// reads through the browser's HTTP cache, which may still hold yesterday's copy
// of a file, so a new version could be filed with some of the old files in it —
// on 2026-10-11 dam_break ran a new screens.js against a stale sound.js and the
// menu never wired up. The arcade learned this first (arcade/sw.js, `fresh`).
const fresh = (url) => new Request(url, { cache: "reload" });

self.addEventListener("install", (event) => {
  // No skipWaiting() here. After precaching, the new worker stays WAITING until
  // the player accepts it from the menu. This is the whole "respect the
  // session" rule: nothing a deploy does may interrupt a round in progress.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS.map(fresh))));
});

self.addEventListener("message", (event) => {
  const msg = event.data || {};
  if (msg.type === "SKIP_WAITING") self.skipWaiting();
  if (msg.type === "GET_VERSION" && event.ports[0]) {
    event.ports[0].postMessage({ version: VERSION, media: MEDIA_VERSION });
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            // Ours, and only ours. Widening this prefix would delete a sibling
            // game's offline install on the shared origin.
            .filter(
              (k) => k.startsWith("battle_maze-") && k !== CACHE && k !== MEDIA,
            )
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  // Cross-origin is left entirely alone: Babylon and its glTF loader come from
  // jsDelivr pinned with integrity hashes, and the browser's own HTTP cache is
  // better at immutable CDN bytes than we would be.
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // The arcade's files are the arcade's to version; cached here they would freeze.
  if (!request.url.startsWith(self.registration.scope)) return;

  // A Range request wants a slice. Answering one with a whole cached body is
  // how media playback breaks in ways nobody connects back to the worker, so
  // these go straight to the network.
  if (request.headers.has("range")) return;

  const store = HEAVY.test(url.pathname) ? MEDIA : CACHE;

  // Matched against ONE named cache rather than the whole CacheStorage. A bare
  // caches.match() searches every cache this origin holds — ours from older
  // releases, and every other game in the hub, because the hub is one origin.
  // Naming the store is what keeps the split above meaning something: a module
  // can only ever be answered out of this release's cache.
  event.respondWith(
    caches
      .open(store)
      .then((cache) => cache.match(request, { ignoreSearch: true }))
      .then((hit) => {
        if (hit) return hit;
        return fetch(request)
          .then((res) => {
            if (res.ok && res.type === "basic") {
              const copy = res.clone();
              caches.open(store).then((c) => c.put(request, copy));
            }
            return res;
          })
          .catch(() =>
            // Offline and uncached. A navigation still gets the shell, which is
            // the difference between the game booting and the browser's
            // dinosaur. The shell only ever lives in the release cache.
            request.mode === "navigate"
              ? caches.open(CACHE).then((c) => c.match("./index.html"))
              : undefined,
          );
      }),
  );
});
