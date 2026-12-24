/*
 * wire.js — one hand for one tick in six bytes, and the two packets that carry them. Both ends use this file, so they
 * cannot disagree. A hand is played exactly as it reads here on every device, the sender's own included.
 *
 *   hand    mx, mz (int8) · aim (uint16, 65535 = none) · presses (uint8) · far (uint8, tenths of a metre x2, 255 = none)
 *   host    1 · first tick (uint32) · slack (int8) · frames, each one hand per seat
 *   guest   2 · last tick held (uint32) · first tick (uint32) · its own hands from there
 */
export const HAND = 6, BOT = 32, PRESSES = 1 | 4 | 8 | 16 | 64 | 128; // attack, take, the special attacks (8, 16, 64), and 128: 8 and 16 are a choice between two instead
const TAU = Math.PI * 2, whole = (v) => Math.max(-127, Math.min(127, Math.round((Number.isFinite(v) ? v : 0) * 127)));

export function pack(i) {
  const b = new Uint8Array(HAND); if (!i) return (b[2] = b[3] = b[5] = 255), b;
  b[0] = whole(i.mx) & 255; b[1] = whole(i.mz) & 255; let a = 65535; if (Number.isFinite(i.aim)) { let q = (i.aim + Math.PI) / TAU; q -= Math.floor(q); a = Math.min(65534, Math.round(q * 65534)); } b[2] = a >> 8; b[3] = a & 255;
  b[4] = (i.attack ? 1 : 0) | (i.guard ? 2 : 0) | (i.take ? 4 : 0) | (i.pick ? 128 | (i.pick === 2 ? 16 : 8) : [0, 8, 16, 64][i.art] ?? 0) | (i.bot ? BOT : 0); b[5] = Number.isFinite(i.far) ? Math.max(0, Math.min(254, Math.round(i.far * 10))) : 255; return b;
}
export function unpack(b, o = 0) {
  const a = (b[o + 2] << 8) | b[o + 3], f = b[o + 4]; if (f & BOT) return { bot: true };
  return { mx: ((b[o] << 24) >> 24) / 127, mz: ((b[o + 1] << 24) >> 24) / 127, aim: a === 65535 ? null : (a / 65534) * TAU - Math.PI, attack: !!(f & 1), guard: !!(f & 2), take: !!(f & 4), art: f & 128 ? 0 : f & 8 ? 1 : f & 16 ? 2 : f & 64 ? 3 : 0, pick: f & 128 ? (f & 8 ? 1 : 2) : 0, far: b[o + 5] === 255 ? null : b[o + 5] / 10 };
}
const u32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0, put32 = (b, o, v) => { b[o] = v >>> 24; b[o + 1] = v >>> 16; b[o + 2] = v >>> 8; b[o + 3] = v; };

export function hostPacket(first, slack, frames) { const l = frames[0]?.length ?? 0, b = new Uint8Array(6 + l * frames.length); b[0] = 1; put32(b, 1, first); b[5] = Math.max(-128, Math.min(127, slack)) & 255; frames.forEach((f, i) => b.set(f, 6 + i * l)); return b; }
/** null for anything that is not a whole packet for this many seats */
export function readHost(b, seats) { const l = seats * HAND; if (b[0] !== 1 || b.length < 6 || (b.length - 6) % l) return null; const frames = []; for (let o = 6; o < b.length; o += l) frames.push(b.slice(o, o + l)); return { first: u32(b, 1), slack: (b[5] << 24) >> 24, frames }; }
export function guestPacket(held, first, hands) { const b = new Uint8Array(9 + hands.length * HAND); b[0] = 2; put32(b, 1, held); put32(b, 5, first); hands.forEach((h, i) => b.set(h, 9 + i * HAND)); return b; }
export function readGuest(b) { if (b[0] !== 2 || b.length < 9 || b.length > 9 + 40 * HAND || (b.length - 9) % HAND) return null; const hands = []; for (let o = 9; o < b.length; o += HAND) { const h = b.slice(o, o + HAND); h[4] &= ~BOT; hands.push(h); } return { held: u32(b, 1), first: u32(b, 5), hands }; }
