/*
 * input.js — hands. Keyboard and pointer, or two thumbs, turned into the one intent the world understands.
 *
 * Presses are latched until a tick has taken them, so a tap between two ticks is never lost and the frame rate does not
 * matter. A held attack keeps swinging.
 *
 * TOUCH: a stick wherever the left thumb lands. On the right, a big attack button: a tap strikes at whoever is nearest
 * in front of you, a drag aims and strikes where you point. Guard is its own button, held.
 */
import { ARTS } from "./config.js";

export function createInput({ canvas, touch, stick, attack, guard, take, arts, picks }) {
  const keys = new Set(), s = { px: 0, py: 0, pointer: false, down: false, right: false, hit: false, grab: false, mx: 0, mz: 0, drag: null, touchGuard: false, fingers: false, art: 0, pick: 0 }; let on = false;
  const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  addEventListener("keydown", (e) => { if (!on || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code in MOVE || ["KeyE", "Space", "ShiftLeft", "KeyJ", "KeyK", "KeyQ", "KeyR", "KeyF", "Digit1", "Digit2"].includes(e.code)) e.preventDefault(); else return; if (e.repeat) return; keys.add(e.code); if (e.code === "KeyE") s.grab = true; if (e.code === "KeyQ") s.art = 1; if (e.code === "KeyR") s.art = 2; if (e.code === "KeyF") s.art = 3; if (e.code === "Digit1") s.pick = 1; if (e.code === "Digit2") s.pick = 2; if (e.code === "Space" || e.code === "KeyJ") s.hit = true; });
  addEventListener("keyup", (e) => keys.delete(e.code));
  const drop = () => { keys.clear(); s.down = s.right = s.touchGuard = false; s.mx = s.mz = 0; s.drag = null; s.hit = s.grab = false; s.art = s.pick = 0; for (const b of [attack, guard, ...arts]) b.classList.remove("held"); stick.hidden = true; }; addEventListener("blur", drop);
  const fingers = (yes) => { if (s.fingers === yes) return; s.fingers = yes; touch.hidden = !(yes && on); document.documentElement.classList.toggle("fingers", yes); };
  addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; fingers(false); s.pointer = true; s.px = e.clientX; s.py = e.clientY; });
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") { fingers(true); if (on && !stickId && e.clientX < innerWidth * 0.55) grabStick(e); return; }
    if (!on) return; s.pointer = true; s.px = e.clientX; s.py = e.clientY; if (e.button === 0) (s.down = true), (s.hit = true); if (e.button === 2) s.right = true;
  });
  addEventListener("pointerup", (e) => { if (e.pointerType === "touch") return; if (e.button === 0) s.down = false; if (e.button === 2) s.right = false; });
  if (matchMedia("(pointer: coarse)").matches) fingers(true);

  let stickId = null, ox = 0, oy = 0; const knob = stick.firstElementChild, R = 46;
  function grabStick(e) { stickId = e.pointerId + 1; ox = Math.max(70, e.clientX); oy = Math.min(innerHeight - 70, e.clientY); stick.hidden = false; stick.style.left = `${ox}px`; stick.style.top = `${oy}px`; knob.style.translate = "0 0"; try { canvas.setPointerCapture(e.pointerId); } catch { /* a made-up pointer cannot be held */ } }
  canvas.addEventListener("pointermove", (e) => { if (stickId !== e.pointerId + 1) return; const dx = e.clientX - ox, dy = e.clientY - oy, l = Math.hypot(dx, dy), k = Math.min(1, l / R); if (l > R * 1.5) (ox += (dx / l) * (l - R * 1.5)), (oy += (dy / l) * (l - R * 1.5)), (stick.style.left = `${ox}px`), (stick.style.top = `${oy}px`); s.mx = k > 0.15 ? (dx / l) * k : 0; s.mz = k > 0.15 ? (-dy / l) * k : 0; knob.style.translate = `${(dx / (l || 1)) * k * R}px ${(dy / (l || 1)) * k * R}px`; });
  for (const t of ["pointerup", "pointercancel"]) canvas.addEventListener(t, (e) => { if (stickId !== e.pointerId + 1) return; stickId = null; s.mx = s.mz = 0; stick.hidden = true; });
  let hold = null;
  attack.addEventListener("pointerdown", (e) => { e.preventDefault(); fingers(true); hold = { id: e.pointerId, x: e.clientX, y: e.clientY }; s.hit = true; s.down = true; attack.classList.add("held"); try { attack.setPointerCapture(e.pointerId); } catch { /* as above */ } });
  attack.addEventListener("pointermove", (e) => { if (hold?.id !== e.pointerId) return; const dx = e.clientX - hold.x, dy = e.clientY - hold.y; if (Math.hypot(dx, dy) > 16) s.drag = Math.atan2(dx, -dy); });
  for (const t of ["pointerup", "pointercancel"]) attack.addEventListener(t, (e) => { if (hold?.id !== e.pointerId) return; hold = null; s.down = false; s.drag = null; attack.classList.remove("held"); });
  guard.addEventListener("pointerdown", (e) => { e.preventDefault(); s.touchGuard = true; guard.classList.add("held"); try { guard.setPointerCapture(e.pointerId); } catch { /* as above */ } });
  for (const t of ["pointerup", "pointercancel"]) guard.addEventListener(t, () => { s.touchGuard = false; guard.classList.remove("held"); });
  arts.forEach((b, i) => { // a tap goes at whoever is nearest; dragging from it aims, for as long as the blow is drawn back
    let at = null; b.addEventListener("pointerdown", (e) => { e.preventDefault(); if (e.pointerType === "touch") fingers(true); if (!on) return; s.art = i + 1; at = { id: e.pointerId, x: e.clientX, y: e.clientY }; b.classList.add("held"); try { b.setPointerCapture(e.pointerId); } catch { /* as above */ } });
    b.addEventListener("pointermove", (e) => { if (at?.id !== e.pointerId || !s.fingers) return; const dx = e.clientX - at.x, dy = e.clientY - at.y; if (Math.hypot(dx, dy) > 16) s.drag = Math.atan2(dx, -dy); });
    for (const t of ["pointerup", "pointercancel"]) b.addEventListener(t, (e) => { if (at?.id !== e.pointerId) return; at = null; s.drag = null; b.classList.remove("held"); });
  });
  picks.forEach((b, i) => { // on the way down: a second finger, with the first on the stick, makes no click
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); if (e.pointerType === "touch") fingers(true); if (on) s.pick = i + 1; });
    b.addEventListener("click", (e) => { if (on && e.detail === 0) s.pick = i + 1; }); // from a keyboard
  });
  take.addEventListener("click", () => (s.grab = true));

  let face = null; // the way a player without a pointer last went
  const point = (scene, me) => { const p = scene.ground(s.px, s.py); return Math.atan2(p.x - me.x, p.z - me.z); };
  return {
    /** the way the pointer lies, if there is one */
    pointer: (scene, me) => (s.pointer ? point(scene, me) : null),
    get fingers() { return s.fingers; },
    enable(yes) { on = yes; drop(); touch.hidden = !(on && s.fingers); if (yes) face = null; },
    /** the aim right now, for drawing: a pointer is followed between ticks */
    aim(scene, me, foe, shot) {
      const guarding = s.right || s.touchGuard || keys.has("ShiftLeft") || keys.has("KeyK"); if (guarding && shot) foe = shot; // a guard turns to the bolt on its way
      if (s.drag !== null) return (face = s.drag); if (ARTS[me.using]?.delay && !s.fingers && s.pointer) return point(scene, me); // it falls just where the pointer is
      if (!s.fingers && s.pointer) { const a = point(scene, me); if (!foe || !(guarding || s.down || s.hit || keys.has("KeyJ") || keys.has("Space") || (foe.far && me.state === "windup"))) return a;
        const to = Math.atan2(foe.x - me.x, foe.z - me.z), off = Math.abs(Math.atan2(Math.sin(a - to), Math.cos(a - to))); return off < (guarding ? 1.2 : foe.far ? 0.22 : 0.5) ? to : a; } // pointing roughly at somebody is enough, and a guard forgives more than a blow
      const [mx, mz] = this.move(); if (foe && (s.down || s.hit || s.art || guarding || me.state !== "none")) return (face = Math.atan2(foe.x - me.x, foe.z - me.z)); if (mx || mz) face = Math.atan2(mx, mz); return face ?? me.yaw;
    },
    move() { let x = s.mx, z = s.mz; for (const k of keys) if (MOVE[k]) (x += MOVE[k][0]), (z += MOVE[k][1]); const l = Math.hypot(x, z); return l > 1 ? [x / l, z / l] : [x, z]; },
    /** how far off the pointer is, for what is thrown at a place */
    far(scene, me) { if (s.fingers || !s.pointer) return null; const p = scene.ground(s.px, s.py); return Math.hypot(p.x - me.x, p.z - me.z); },
    /** once a tick: takes the presses with it */
    intent(aim, far = null) { const [mx, mz] = this.move(), i = { mx, mz, aim, attack: s.hit || s.down || keys.has("Space") || keys.has("KeyJ"), guard: s.right || s.touchGuard || keys.has("ShiftLeft") || keys.has("KeyK"), take: s.grab, art: s.art, pick: s.pick, far }; s.hit = s.grab = false; s.art = s.pick = 0; return i; },
  };
}
