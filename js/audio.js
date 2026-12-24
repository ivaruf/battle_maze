/*
 * audio.js — files from ElevenLabs (audio/CREDITS.md), placed in the maze.
 *
 * A sound beyond a wall is duller and quieter than one in the open: that is how a fight is heard before it is seen.
 * Cues vary by a little playbackRate, never by synthesis. MUSIC and EFFECTS are two gains under one mute.
 */
const CUES = ["swing-sword", "swing-axe", "swing-mace", "swing-staff", "cast", "bolt", "fire", "hit", "hit-heavy", "block", "parry", "guard-break", "defeat", "take", "spawn", "step", "point", "tick", "start", "end", "win", "lose", "level", "gates", "charge", "whirl", "blink", "storm", "brace", "frost", "quake", "leap"];
const read = (k, d) => { try { const v = parseFloat(localStorage.getItem(k)); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* not remembered */ } };
const K = { music: "battle_maze.vol.music.v1", sfx: "battle_maze.vol.sfx.v1", muted: "battle_maze.muted.v1" };

export function createAudio() {
  const vol = { music: read(K.music, 0.55), sfx: read(K.sfx, 0.85) }, buf = new Map(), last = {}; let muted = read(K.muted, 0) > 0.5, ctx = null, master, music, sfx, bed = null, wanted = null, ear = { x: 0, z: 0, clear: () => true }, heard = 0;
  const load = (n) => { if (!buf.has(n)) buf.set(n, fetch(`audio/${n}.m4a`).then((r) => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).catch((e) => (console.warn(`battle_maze: no sound ${n}`, e), null))); return buf.get(n); };
  function wake() {
    if (ctx) { if (ctx.state === "suspended" && !document.hidden) ctx.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); master = ctx.createGain(); music = ctx.createGain(); sfx = ctx.createGain(); const lid = ctx.createDynamicsCompressor(); lid.threshold.value = -12; lid.ratio.value = 6; music.connect(master); sfx.connect(lid).connect(master); master.connect(ctx.destination); level(); CUES.forEach(load);
    load("sea").then((b) => { if (!b) return; const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 5; s.loopEnd = 15; s.connect(sfx); s.start(0, 5); }); if (wanted) bedOf(wanted);
  }
  const level = () => { if (!ctx) return; const t = ctx.currentTime; master.gain.setTargetAtTime(muted ? 0 : 1, t, 0.02); music.gain.setTargetAtTime(vol.music ** 1.6, t, 0.03); sfx.gain.setTargetAtTime(vol.sfx ** 1.4 * 1.3, t, 0.03); };
  async function bedOf(name) {
    wanted = name; if (!ctx || bed?.name === name) return; const b = await load(`music-${name}`); if (wanted !== name || bed?.name === name || !b) return; const g = ctx.createGain(), s = ctx.createBufferSource(), t = ctx.currentTime; s.buffer = b; s.loop = true;
    // some decoders put silence in front: loop from the first real sample, for exactly the sixty seconds that were made
    const x = b.getChannelData(0); let i = 0; while (i < 9600 && Math.abs(x[i]) < 1e-4) i++; s.loopStart = i / b.sampleRate; s.loopEnd = Math.min(b.duration, s.loopStart + 60); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1.2); s.connect(g).connect(music); s.start(0, s.loopStart); if (bed) { bed.g.gain.cancelScheduledValues(t); bed.g.gain.setTargetAtTime(0, t, 0.4); bed.s.stop(t + 2.5); } bed = { name, g, s };
  }
  /** at: { x, z } to place it in the maze; without, it is yours */
  async function play(name, { gain = 1, at = null, rate = 1, gap = 0.03 } = {}) {
    if (!ctx || ctx.state !== "running" || muted) return; const t = ctx.currentTime; if (t - (last[name] ?? -9) < gap) return; let g = gain, pan = 0, dull = 20000;
    if (at) { const dx = at.x - ear.x, dz = at.z - ear.z, d = Math.hypot(dx, dz); if (d > 34) return; g *= 1 / (1 + (d / 7) ** 2 * 0.9); pan = Math.max(-0.8, Math.min(0.8, dx / 14)); if (d > 1.5 && !ear.clear(ear.x, ear.z, at.x, at.z)) (dull = 750), (g *= 1.25); } if (g < 0.02) return; last[name] = t;
    const b = await load(name); if (!b) return; const s = ctx.createBufferSource(), v = ctx.createGain(), p = ctx.createStereoPanner?.(), f = ctx.createBiquadFilter(); s.buffer = b; s.playbackRate.value = rate * (0.95 + Math.random() * 0.1); v.gain.value = g; f.type = "lowpass"; f.frequency.value = dull; s.connect(f).connect(v); p ? ((p.pan.value = pan), v.connect(p).connect(sfx)) : v.connect(sfx); s.start();
  }
  for (const e of ["pointerdown", "keydown", "touchend"]) addEventListener(e, wake, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (!ctx) return; document.hidden ? ctx.suspend().catch(() => {}) : ctx.resume().catch(() => {}); });
  return {
    play, bed: bedOf, vol, get muted() { return muted; }, listen(x, z, clear) { ear.x = x; ear.z = z; ear.clear = clear; },
    mute(v) { muted = v; write(K.muted, v ? 1 : 0); wake(); level(); },
    set(which, v) { vol[which] = v; write(K[which], v); if (muted) this.mute(false); level(); if (which === "sfx" && ctx && ctx.currentTime - heard > 0.14) { heard = ctx.currentTime; play("block", { gain: 0.8 }); } },
  };
}
