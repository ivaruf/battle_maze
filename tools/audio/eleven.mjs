// eleven.mjs — every sound in Battle Maze, made in ElevenLabs (the hub's default, CLAUDE.md §9). The prompts are the
// source, the shipped audio/<name>.m4a is the copy of record: a take never comes back the same twice, and one is asked
// for only when tools/audio/media/eleven/<name>.opus is missing, because each spends the owner's credits.
// The machinery is before_the_ice/tools/audio/eleven.mjs's; its header explains levels, loops and layers.
//
//   node tools/audio/eleven.mjs [name ...]     node tools/audio/eleven.mjs --quota
//
// THE KEY is in ~/.config/elevenlabs.env, outside every served folder. This script never reads it: a bash child sources
// it and runs the CLI. Nothing here runs in the game.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const TAKES = path.join(GAME, "tools/audio/media/eleven");
const OUT = path.join(GAME, "audio");
const ENV_FILE = process.env.ELEVEN_ENV || path.join(os.homedir(), ".config/elevenlabs.env");
const PEAK_MAX = -3;
const DRY = "Close and dry, one single sound, no music, no voice.";

// name: [seconds, momentary LUFS, prompt]
const CUES = {
  "swing-sword": [0.5, -25, `A medieval sword cuts fast through the air, one short sharp whoosh with a faint steel edge. No impact. ${DRY}`],
  "swing-axe": [0.9, -22, `A heavy two-handed battle axe swung in a wide arc, one deep slow whoosh that swells and passes. No impact. ${DRY}`],
  "swing-mace": [0.7, -23, `A heavy iron mace swung hard, one short low whoosh, blunt and weighty. No impact. ${DRY}`],
  "swing-staff": [0.6, -27, `Magical energy gathers at the tip of a wooden staff: a very short soft rising airy hum, like breath over embers. No impact. ${DRY}`],
  cast: [0.8, -22, `A bolt of light leaves a wizard's staff: one short firm airy thump and a bright whoosh flying quickly away. Serious, not cartoonish, no sparkle chimes. ${DRY}`],
  bolt: [0.7, -19, `A bolt of magical energy strikes stone and steel: one short dull crack with a small burst of hot air and a quick fizzle. ${DRY}`],
  fire: [1.3, -15, `A ball of fire bursts against a stone wall: one deep compact whump, a rush of flame, a few embers crackling out. ${DRY}`],
  hit: [0.7, -17, `A sword strikes a knight's steel breastplate: one sharp metallic clang with a solid body thump under it, short ring. No blood, no gore. ${DRY}`],
  "hit-heavy": [1, -15, `A huge axe slams into a knight's plate armour: one massive crunching metal impact, deep thump, plates rattling briefly. No blood, no gore. ${DRY}`],
  block: [0.8, -18, `A sword blow is stopped by a round steel shield: one bright solid clang, ringing for a moment. ${DRY}`],
  parry: [1.1, -14, `A perfectly timed parry: a sword glances off a raised guard with one very bright, high, ringing steel clang that sings on for a second, powerful and satisfying. ${DRY}`],
  "guard-break": [1.3, -15, `A shield guard is smashed aside: a heavy blunt impact on a steel shield, the metal buckling and shuddering, a loose rattle after. ${DRY}`],
  defeat: [1.4, -18, `A knight in full plate armour drops heavily to one knee on stone, armour plates clattering together, then stillness. No voice, no blood. ${DRY}`],
  take: [0.9, -20, `A steel weapon lifted out of a brass stand: a crisp metallic slide and a short bright shimmer. ${DRY}`],
  spawn: [0.9, -24, `A knight's visor snaps shut and armour settles, two small steel clicks. ${DRY}`],
  step: [0.5, -32, `One single footstep of a knight in steel boots on dry sandstone, soft with a tiny armour clink. ${DRY}`],
  point: [0.9, -20, `A small bright bronze bell struck once, warm and short, a point scored in a medieval tournament. No music, no voice.`],
  tick: [0.6, -24, `A loud, clear, single knock of a wooden mallet on a hollow wood block. ${DRY}`],
  level: [1.8, -15, `A hero gains a new level: one bright, clear golden bell DING, struck once at the very start, with a warm shimmering halo of high chimes blooming around it and ringing out. Joyful, rewarding, magical and warm. No melody, no voice, not electronic.`],
  gates: [3, -14, `Six huge iron portcullis gates grind down into a stone floor: heavy chains running, iron scraping on stone, one deep final boom echoing in a courtyard. No voice, no music.`],
  charge: [1.1, -17, `A knight in plate armour bursts into a charge: three very fast heavy steel footsteps and a rushing whoosh of air and armour, ending abruptly. No impact, no voice. ${DRY}`],
  whirl: [1.1, -16, `A long steel blade swung in one full powerful circle: a deep whirling whoosh that sweeps round once and ends with a faint steel ring. No impact, no voice. ${DRY}`],
  blink: [0.7, -18, `Magic snatches a person away in an instant: one short sharp inward rush of air, then a soft airy thump. Serious, not electronic, no sparkle chimes. ${DRY}`],
  brace: [1, -18, `A knight in plate armour plants both feet and locks a shield: one heavy stamp on stone and a deep solid steel clunk that hums for a moment. No voice. ${DRY}`],
  frost: [1.2, -17, `A ring of ice bursts outward over a stone floor: one sharp cracking snap of freezing ice, a rush of cold air, small ice splinters settling. No sparkle chimes. ${DRY}`],
  quake: [1.2, -15, `The stone floor is split open from below: one deep heavy crack of breaking rock, a short low rumble and gravel falling back. ${DRY}`],
  leap: [2, -12, `A giant armoured warrior lands from a great height on a stone courtyard: one enormous deep slam, the ground shaking, stone slabs cracking, debris raining down, a long low rumble dying out. No voice, no music.`],
  storm: [2, -13, `A great ball of fire falls from the sky and slams into a stone courtyard: one huge deep explosion, a roar of flame rolling outwards, stones rattling, embers crackling out. No voice, no music.`],
  start: [2.4, -15, `Medieval tournament war horn, one bold rising call from two natural horns, echoing off the stone walls of a courtyard, with one deep drum hit. No voice.`],
  end: [3.2, -15, `The end of a medieval tournament round: three strokes on a great bronze gong and one long low war horn over it, echoing across a stone fortress. No voice.`],
  win: [4, -15, `A short triumphant medieval fanfare for the winners, natural trumpets and field drums, major key, noble and earnest, ending on one ringing chord. No voice.`],
  lose: [3.5, -17, `A short dignified medieval horn phrase for the side that lost, two low horns falling to a quiet close, respectful, not comic. No voice.`],
};
const LOOPS = {
  sea: [10, -33, `Gentle sea around a stone island fortress on a bright day: small waves washing against rocks below, light wind, a distant gull now and then, cloth pennants flapping softly. Calm. No music. Seamless loop.`],
};
const STEADY = "One steady loopable mood: no intro, no build, no big ending. Instrumental only, no vocals, no choir.";
const LAYERS = {
  menu: [80, -22, `Music for the start screen of a medieval arena game. ${STEADY} D dorian, 92 BPM. Plucked lute and dulcimer with a proud simple melody, a low drone on fiddle, soft frame drum, a distant natural horn. Bright morning by the sea before a tournament, earnest and expectant.`],
  battle: [80, -22, `Fast medieval battle music for an arena melee game, played live under sound effects. ${STEADY} D dorian, 138 BPM. Driving field drums and frame drums, a gritty nyckelharpa and hurdy-gurdy ostinato, low strings chugging, short natural horn calls. Energetic, sporting, competitive and heroic, not grim, not epic trailer music. Modern tight production, punchy rhythm.`],
};
const LAYER_FROM = 8, LAYER_LOOP = 60, XFADE = 4; // s
const HARD_END = {}, SNAP = {};

/* ---------- making takes (spends credits) ---------- */

function eleven(args, input) {
  const run = spawnSync("bash", ["-c", 'set -a; . "$ENV_FILE"; set +a; exec npx -y @elevenlabs/cli@latest "$@"', "eleven", ...args], {
    env: { ...process.env, ENV_FILE, DO_NOT_TRACK: "1" },
    input,
    encoding: "utf8",
    stdio: [input ? "pipe" : "ignore", "pipe", "pipe"],
  });
  if (run.status !== 0) throw new Error(`elevenlabs ${args[0]} failed: ${(run.stdout + run.stderr).slice(-600)}`);
}
let made = { sfx: 0, music: 0 };

// THE QUOTA (hub CLAUDE.md §9: read it before and after a batch), asked for the way the CLI is run: in a bash child
// that sources the key, so it never passes through this script or whoever runs it. Only the two numbers come back.
// ElevenLabs updates it a minute or two late, so the reading after a batch may not show the batch yet.
const QUOTA_JS = `fetch("https://api.elevenlabs.io/v1/user/subscription", { headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY } })
  .then((r) => r.json()).then((d) => console.log(d.character_count + " " + d.character_limit))
  .catch(() => console.log("? ?"))`;
function quota(when) {
  const run = spawnSync("bash", ["-c", 'set -a; . "$ENV_FILE"; set +a; exec node -e "$QUOTA_JS"'], { env: { ...process.env, ENV_FILE, QUOTA_JS }, encoding: "utf8" });
  const [used, limit] = (run.stdout || "").trim().split(" ").map(Number);
  console.log(Number.isFinite(used) && limit > 0 ? `credits ${when}: ${used} of ${limit} used (${((100 * used) / limit).toFixed(1)} %)` : `credits ${when}: could not be read`);
}
function sfxTake(name, secs, prompt, loop) {
  const take = path.join(TAKES, `${name}.opus`);
  if (existsSync(take) && statSync(take).size > 0) return take;
  console.log(`asking for ${name} (${secs} s${loop ? ", a loop" : ""})`);
  eleven(["text-to-sound-effects", "convert", "--text", prompt, "--duration-seconds", String(secs), "--model-id", "eleven_text_to_sound_v3",
    "--prompt-influence", "0.5", "--output-format", "opus_48000_128", ...(loop ? ["--loop", "true"] : []), "-o", take]);
  made.sfx += secs;
  return take;
}
function musicTake(name, body, secs) {
  const take = path.join(TAKES, `${name}.opus`);
  if (existsSync(take) && statSync(take).size > 0) return take;
  console.log(`asking for ${name} (${secs} s of music)`);
  eleven(["music", "compose", "--output-format", "opus_48000_128", "-o", take, "--json", "-"], JSON.stringify({ model_id: "music_v2_5", ...body }));
  made.music += secs;
  return take;
}

/* ---------- levelling and cutting ---------- */

function ffmpeg(args) {
  const run = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", "-y", ...args], { encoding: "utf8", maxBuffer: 1 << 28 });
  if (run.status !== 0) throw new Error(`ffmpeg failed: ${run.stderr.slice(-800)}`);
  return run.stderr;
}
// [loudest momentary LUFS, integrated LUFS, true peak dBFS] of a file after the filter graph `graph` (ends in [m])
function measure(input, graph) {
  const log = ffmpeg(["-i", input, "-filter_complex", `${graph};[m]apad=pad_dur=0.5,ebur128=peak=true`, "-f", "null", "-"]);
  let mmax = -Infinity;
  for (const m of log.matchAll(/ M:\s*(-?[\d.]+)/g)) mmax = Math.max(mmax, +m[1]);
  const integrated = +(log.match(/I:\s+(-?[\d.]+) LUFS/g)?.pop()?.match(/-?[\d.]+/)?.[0] ?? NaN);
  const peak = +(log.match(/Peak:\s+(-?[\d.inf]+) dBFS/g)?.pop()?.match(/-?[\d.]+/)?.[0] ?? NaN);
  if (!Number.isFinite(integrated) || !Number.isFinite(peak)) throw new Error(`${input}: nothing measured`);
  return [mmax, integrated, peak];
}
// a brickwall at -5 dBFS sample peak, so the true peak after AAC stays under PEAK_MAX; latency compensated
const LIMIT = "alimiter=limit=0.56:attack=2:release=40:level=false:latency=true";
const LIMIT_DB = 20 * Math.log10(0.56); // its ceiling, about -5 dBFS
const aac = (bitrate, ch) => ["-ac", String(ch), "-ar", "48000", "-c:a", "aac", "-b:a", bitrate, "-movflags", "+faststart"];
// mono samples of a file, decoded, as floats
function samples(input, graph = "[0]aformat=channel_layouts=mono[m]") {
  const run = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", "-i", input, "-filter_complex", graph, "-map", "[m]", "-f", "f32le", "-ar", "48000", "-"], { maxBuffer: 1 << 28 });
  if (run.status !== 0) throw new Error(`ffmpeg decode failed: ${run.stderr}`);
  return new Float32Array(run.stdout.buffer, run.stdout.byteOffset, run.stdout.length / 4);
}
// How a loop's seam compares with the rest of it: the step from its last sample to its first, over the 99.9th
// percentile step inside it. Around 1 or under is no click; well over is one.
function seam(x) {
  const d = new Float32Array(x.length - 1);
  for (let i = 1; i < x.length; i++) d[i - 1] = Math.abs(x[i] - x[i - 1]);
  const sorted = Float32Array.from(d).sort();
  const p = sorted[Math.floor(sorted.length * 0.999)] || 1e-9;
  return Math.abs(x[0] - x[x.length - 1]) / p;
}
const f1 = (v) => v.toFixed(1).padStart(6);
const kb = (file) => `${Math.round(statSync(file).size / 1024)} KB`;
const length = (file) => +spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).stdout;

function cue(name, [secs, target, prompt]) {
  const take = sfxTake(name, secs, prompt, false);
  const trim = "aformat=channel_layouts=mono,silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-60dB,areverse";
  const [mmax, , peak] = measure(take, `[0]${trim}[m]`);
  // To its level whatever its peak, and a limiter takes the top off a transient: capping the gain at the peak left
  // the wind-up, the tell, 5 dB under the level it was tuned at, held down by the snap in front of the draw.
  // Limiting lowers the loudest 400 ms too, so measure the result and give back what it took, a few times at most.
  let gain = target - mmax;
  const hard = HARD_END[name];
  const end = hard ? `atrim=end=${hard},afade=t=out:st=${(hard - 0.03).toFixed(3)}:d=0.03` : "areverse,afade=t=in:d=0.01,areverse";
  const dst = path.join(OUT, `${name}.m4a`);
  let m2, p2;
  const snap = SNAP[name];
  for (let i = 0; i < 4; i++) {
    if (snap !== undefined) gain = Math.min(gain, LIMIT_DB + snap - peak);
    ffmpeg(["-i", take, "-af", `${trim},volume=${gain.toFixed(2)}dB,${LIMIT},afade=t=in:d=0.0015,${end}`, ...aac("80k", 1), dst]);
    [m2, , p2] = measure(dst, "[0]anull[m]");
    if (snap !== undefined || Math.abs(target - m2) < 0.3) break;
    gain += target - m2;
  }
  console.log(`cue   ${name.padEnd(12)} momentary ${f1(mmax)} -> ${f1(m2)} (${f1(target)})  peak ${f1(peak)} -> ${f1(p2)}  gain ${f1(gain)}  ${length(dst).toFixed(2)} s`);
}

function loop(name, [secs, target, prompt]) {
  const take = sfxTake(name, secs, prompt, true);
  const [, lufs, peak] = measure(take, "[0]aformat=channel_layouts=mono[m]");
  const gain = Math.min(target - lufs, PEAK_MAX - peak);
  const x = samples(take);
  const dst = path.join(OUT, `${name}.m4a`);
  ffmpeg(["-i", take, "-filter_complex", `[0]aformat=channel_layouts=mono,volume=${gain.toFixed(2)}dB,asplit[a][b];[a][b]concat=n=2:v=0:a=1[o]`, "-map", "[o]", ...aac("80k", 1), dst]);
  console.log(`loop  ${name.padEnd(12)} integrated ${f1(lufs)} -> ${f1(target)}  peak ${f1(peak)}  gain ${f1(gain)}  LOOPS ${(x.length / 48000).toFixed(4)} s  seam ${seam(x).toFixed(2)}`);
}

function layer(name, [secs, target, prompt]) {
  const take = musicTake(`music-${name}`, { prompt, music_length_ms: secs * 1000, force_instrumental: true }, secs);
  if (length(take) < LAYER_FROM + LAYER_LOOP + XFADE) throw new Error(`music-${name}: the take is too short to loop`);
  const a = LAYER_FROM, b = LAYER_FROM + LAYER_LOOP, c = b + XFADE;
  const fold =
    `[0]asplit[x][y];[x]atrim=start=${a}:end=${b},asetpts=PTS-STARTPTS,afade=t=in:d=${XFADE}:curve=qsin[body];` +
    `[y]atrim=start=${b}:end=${c},asetpts=PTS-STARTPTS,afade=t=out:d=${XFADE}:curve=qsin[tail];` +
    `[body][tail]amix=inputs=2:normalize=0:duration=first`;
  const [, lufs, peak] = measure(take, `${fold}[m]`);
  const gain = Math.min(target - lufs, PEAK_MAX - peak);
  const dst = path.join(OUT, `music-${name}.m4a`);
  ffmpeg(["-i", take, "-filter_complex", `${fold},volume=${gain.toFixed(2)}dB[o]`, "-map", "[o]", ...aac("96k", 2), dst]);
  const x = samples(take, `${fold},aformat=channel_layouts=mono[m]`);
  console.log(`music music-${name.padEnd(8)} integrated ${f1(lufs)} -> ${f1(target)}  peak ${f1(peak)}  gain ${f1(gain)}  ${(x.length / 48000).toFixed(2)} s  seam ${seam(x).toFixed(2)}  ${kb(dst)}`);
}

/* ---------- run ---------- */

mkdirSync(TAKES, { recursive: true });
const only = new Set(process.argv.slice(2).filter((a) => a !== "--quota"));
quota("before");
if (process.argv.includes("--quota")) process.exit(0);
const want = (name) => only.size === 0 || only.has(name);
for (const [name, spec] of Object.entries(CUES)) if (want(name)) cue(name, spec);
for (const [name, spec] of Object.entries(LOOPS)) if (want(name)) loop(name, spec);
for (const [name, spec] of Object.entries(LAYERS)) if (want(name) || want(`music-${name}`)) layer(name, spec);
console.log(`\nasked for this run: ${made.sfx.toFixed(1)} s of sound effects, ${made.music} s of music`);
if (made.sfx || made.music) quota("after");
