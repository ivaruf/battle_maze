/*
 * sight.js — the shape of what one knight can see, for the shaders. Rays go out all the way round, each to the first
 * stone it meets, and the distances become a one-row picture: a point is in sight if it is nearer than the ray through
 * it. The work is the same however large the maze is. It asks the same map.ray() as the
 * rule in js/sim/sight.js, so the light and what is hidden cannot disagree.
 */
import { SIGHT } from "../config.js";

const RAYS = 720, FULL = 32; // metres that fit in the picture's 16 bits

export function createSight(scene, map) {
  const px = new Uint8Array(RAYS * 4).fill(255), tex = BABYLON.RawTexture.CreateRGBATexture(px, RAYS, 1, scene, false, false, BABYLON.Texture.NEAREST_SAMPLINGMODE);
  tex.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE; tex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
  return {
    tex,
    cast(x, z) {
      for (let k = 0; k < RAYS; k++) { const a = ((k + 0.5) / RAYS - 0.5) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), v = Math.round((map.ray(x, z, dx, dz, SIGHT) / FULL) * 65535); px[k * 4] = v >> 8; px[k * 4 + 1] = v & 255; }
      tex.update(px);
    },
  };
}
