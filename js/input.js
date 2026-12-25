/*
 * input.js — hands. Keyboard and pointer, or two thumbs, turned into the one intent the world understands.
 *
 * Presses are latched until a tick has taken them, so a tap between two ticks is never lost and the frame rate does not
 * matter. A held attack keeps swinging.
 *
 * TOUCH: a stick wherever the left thumb lands. On the right, a big attack button: a tap strikes at whoever is nearest
 * in front of you, a drag aims and strikes where you point. Guard is its own button, held.
 *
 * A SPELL THAT FALLS ON A PLACE (`aimed`) is shown on the ground first. With a mouse it follows the pointer until a click.
 * On touch, drag from its button and let go; back onto the button calls it off. A tap on the button leaves it lying there
 * for the next tap on the ground. It never seeks anybody out: where they will be is for the player to guess, and the other
 * thumb walks all the while. Meanwhile the button is a way out, and so are Escape and the right mouse button. Once let go
 * (`thrown`) the place is held until the spell has left your hands, however you walk or turn. All of this is on this device
 * alone: the match only ever hears a press, a direction and a distance.
 */
import { ARTS } from "./config.js";

const BACK = 30, REACH = 90; // px from the middle of a button: inside, a drag is called off; that much further out (less towards a near edge of the screen), a spell is at the end of its reach

export function createInput({ canvas, touch, stick, attack, guard, take, arts, picks, ready, ground, unfold }) {
  const keys = new Set(), s = { px: 0, py: 0, pointer: false, down: false, right: false, hit: false, grab: false, mx: 0, mz: 0, drag: null, touchGuard: false, fingers: false, art: 0, pick: 0 }; let on = false;
  const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  let face = null; // the way a player without a pointer last went
  let aimed = null, thrown = null, tap = null; const spot = { x: 0, z: 0, art: "", drag: false, soft: false, sent: false }; // aimed: { n, art, held, left, back, go, drag: metres from you, px, py: a place on the screen }
  /** a press of a special attack: at once, or first a place for it, or never mind */
  const press = (n) => { if (aimed?.n === n) return void (aimed = null); const art = ready(n - 1); if (art) (aimed = { n, art }), (s.hit = false); else s.art = n; };
  addEventListener("keydown", (e) => { if (on && aimed && e.code === "Escape" && !e.repeat) { e.preventDefault(); aimed = null; return; } if (!on || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code in MOVE || ["KeyE", "Space", "ShiftLeft", "KeyJ", "KeyK", "KeyQ", "KeyR", "KeyF", "Digit1", "Digit2"].includes(e.code)) e.preventDefault(); else return; if (e.repeat) return; keys.add(e.code); if (e.code === "KeyE") s.grab = true; if (e.code === "KeyQ") press(1); if (e.code === "KeyR") press(2); if (e.code === "KeyF") press(3); if (e.code === "Digit1") s.pick = 1; if (e.code === "Digit2") s.pick = 2; if (e.code === "Space" || e.code === "KeyJ") aimed ? (aimed.go = true) : (s.hit = true); });
  addEventListener("keyup", (e) => keys.delete(e.code));
  const drop = () => { keys.clear(); aimed = thrown = tap = null; s.down = s.right = s.touchGuard = false; s.mx = s.mz = 0; s.drag = null; s.hit = s.grab = false; s.art = s.pick = 0; for (const b of [attack, guard, ...arts]) b.classList.remove("held"); stick.hidden = true; }; addEventListener("blur", drop);
  const fingers = (yes) => { if (s.fingers === yes) return; s.fingers = yes; touch.hidden = !(yes && on); document.documentElement.classList.toggle("fingers", yes); };
  addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; fingers(false); s.pointer = true; s.px = e.clientX; s.py = e.clientY; });
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") { fingers(true); if (!on) return; if (!stickId && e.clientX < innerWidth * 0.55) grabStick(e); else if (!aimed && unfold(e.clientX, e.clientY, true)) return; else if (aimed && !aimed.held && !tap) { tap = e.pointerId + 1; aimed.px = e.clientX; aimed.py = e.clientY; try { canvas.setPointerCapture(e.pointerId); } catch { /* as below */ } } return; }
    if (!on) return; if (!aimed && e.button === 0 && unfold(e.clientX, e.clientY)) return; s.pointer = true; s.px = e.clientX; s.py = e.clientY; if (aimed && e.button !== 1) { if (e.button === 0) (aimed.px = s.px), (aimed.py = s.py), (aimed.go = true); else aimed = null; return; } if (e.button === 0) (s.down = true), (s.hit = true); if (e.button === 2) s.right = true;
  });
  addEventListener("pointerup", (e) => { if (e.pointerType === "touch") return; if (e.button === 0) s.down = false; if (e.button === 2) s.right = false; });
  if (matchMedia("(pointer: coarse)").matches) fingers(true);

  let stickId = null, ox = 0, oy = 0, sx = 0, sy = 0, since = 0; const knob = stick.firstElementChild, R = 46;
  function grabStick(e) { stickId = e.pointerId + 1; sx = e.clientX; sy = e.clientY; since = e.timeStamp; ox = Math.max(70, e.clientX); oy = Math.min(innerHeight - 70, e.clientY); stick.hidden = false; stick.style.left = `${ox}px`; stick.style.top = `${oy}px`; knob.style.translate = "0 0"; try { canvas.setPointerCapture(e.pointerId); } catch { /* a made-up pointer cannot be held */ } }
  canvas.addEventListener("pointermove", (e) => { if (stickId !== e.pointerId + 1) return; const dx = e.clientX - ox, dy = e.clientY - oy, l = Math.hypot(dx, dy), k = Math.min(1, l / R); if (l > R * 1.5) (ox += (dx / l) * (l - R * 1.5)), (oy += (dy / l) * (l - R * 1.5)), (stick.style.left = `${ox}px`), (stick.style.top = `${oy}px`); s.mx = k > 0.15 ? (dx / l) * k : 0; s.mz = k > 0.15 ? (-dy / l) * k : 0; knob.style.translate = `${(dx / (l || 1)) * k * R}px ${(dy / (l || 1)) * k * R}px`; });
  for (const t of ["pointerup", "pointercancel"]) canvas.addEventListener(t, (e) => { if (stickId !== e.pointerId + 1) return; stickId = null; s.mx = s.mz = 0; stick.hidden = true; if (t === "pointerup" && e.timeStamp - since < 260 && Math.hypot(e.clientX - sx, e.clientY - sy) < 12) { if (!aimed) unfold(sx, sy, true); else if (!aimed.held) (aimed.px = sx), (aimed.py = sy), (aimed.go = true); } }); // a quick tap is a place or the map, not a step
  canvas.addEventListener("pointermove", (e) => { if (tap === e.pointerId + 1 && aimed) (aimed.px = e.clientX), (aimed.py = e.clientY); });
  for (const t of ["pointerup", "pointercancel"]) canvas.addEventListener(t, (e) => { if (tap !== e.pointerId + 1) return; tap = null; if (aimed) t === "pointerup" ? (aimed.go = true) : (aimed.px = null); });
  let hold = null;
  attack.addEventListener("pointerdown", (e) => { e.preventDefault(); fingers(true); if (aimed) return void (aimed.go = true); hold = { id: e.pointerId, x: e.clientX, y: e.clientY }; s.hit = true; s.down = true; attack.classList.add("held"); try { attack.setPointerCapture(e.pointerId); } catch { /* as above */ } });
  attack.addEventListener("pointermove", (e) => { if (hold?.id !== e.pointerId) return; const dx = e.clientX - hold.x, dy = e.clientY - hold.y; if (Math.hypot(dx, dy) > 16) s.drag = Math.atan2(dx, -dy); });
  for (const t of ["pointerup", "pointercancel"]) attack.addEventListener(t, (e) => { if (hold?.id !== e.pointerId) return; hold = null; s.down = false; s.drag = null; attack.classList.remove("held"); });
  guard.addEventListener("pointerdown", (e) => { e.preventDefault(); s.touchGuard = true; guard.classList.add("held"); try { guard.setPointerCapture(e.pointerId); } catch { /* as above */ } });
  for (const t of ["pointerup", "pointercancel"]) guard.addEventListener(t, () => { s.touchGuard = false; guard.classList.remove("held"); });
  arts.forEach((b, i) => { // a tap goes at whoever is nearest; dragging from it aims, for as long as the blow is drawn back
    let at = null; b.addEventListener("pointerdown", (e) => { e.preventDefault(); if (e.pointerType === "touch") fingers(true); if (!on) return; press(i + 1); if (aimed?.n === i + 1) aimed.held = true; at = { id: e.pointerId, x: e.clientX, y: e.clientY }; b.classList.add("held"); try { b.setPointerCapture(e.pointerId); } catch { /* as above */ } });
    b.addEventListener("pointermove", (e) => { if (at?.id !== e.pointerId || !s.fingers) return;
      if (aimed?.held && aimed.n === i + 1) { const q = b.getBoundingClientRect(), dx = e.clientX - q.x - q.width / 2, dy = e.clientY - q.y - q.height / 2, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, room = Math.min(ux > 0 ? (innerWidth - q.x - q.width / 2) / ux : 1e3, uy > 0 ? (innerHeight - q.y - q.height / 2) / uy : 1e3) - BACK - 12, far = Math.min(1, (l - BACK) / Math.max(20, Math.min(REACH, room))) * ARTS[aimed.art].range; aimed.back = l <= BACK && !!aimed.left; if (l > BACK) (aimed.left = true), (aimed.drag = [ux * far, -uy * far]); return; }
      const dx = e.clientX - at.x, dy = e.clientY - at.y; if (Math.hypot(dx, dy) > 16) s.drag = Math.atan2(dx, -dy); });
    for (const t of ["pointerup", "pointercancel"]) b.addEventListener(t, (e) => { if (at?.id !== e.pointerId) return; at = null; s.drag = null; if (aimed?.held && aimed.n === i + 1) { if (aimed.back || t === "pointercancel") aimed = null; else if (aimed.left) aimed.go = true; else aimed.held = false; } b.classList.remove("held"); });
  });
  picks.forEach((b, i) => { // on the way down: a second finger, with the first on the stick, makes no click
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); if (e.pointerType === "touch") fingers(true); if (on) s.pick = i + 1; });
    b.addEventListener("click", (e) => { if (on && e.detail === 0) s.pick = i + 1; }); // from a keyboard
  });
  take.addEventListener("click", () => (s.grab = true));

  const point = (scene, me) => { const p = scene.ground(s.px, s.py); return Math.atan2(p.x - me.x, p.z - me.z); };
  return {
    /** the way the pointer lies, if there is one */
    pointer: (scene, me) => (s.pointer ? point(scene, me) : null),
    get fingers() { return s.fingers; },
    /** which special attack is looking for its place (1 to 3, or 0), and whether letting go now would call it off */
    get aiming() { return aimed?.n ?? 0; }, get backing() { return !!aimed?.back; }, get spell() { return aimed?.art ?? null; },
    /** where it would fall, seen from `from`: as far as it reaches, and never through stone (the same sum as mark() in js/sim/world.js) */
    target(scene, from, foe) {
      const q = thrown ?? aimed; if (!q || q.back) return null; const W = ARTS[q.art]; let x, z; spot.soft = false; spot.drag = !thrown && !!q.drag;
      if (thrown) (x = q.x - from.x), (z = q.z - from.z); else if (q.drag) [x, z] = q.drag; else if (q.px != null || (!s.fingers && s.pointer)) { const p = scene.ground(q.px ?? s.px, q.py ?? s.py); (x = p.x - from.x), (z = p.z - from.z); }
      else { spot.soft = true; if (foe && !s.fingers) /* keys alone cannot place it */ (x = foe.x - from.x), (z = foe.z - from.z); else (x = Math.sin(face ?? from.yaw) * 7), (z = Math.cos(face ?? from.yaw) * 7); }
      const l = Math.hypot(x, z), dx = l > 1e-3 ? x / l : 0, dz = l > 1e-3 ? z / l : 1; let d = Math.max(1, Math.min(W.range, l)); d = Math.max(0, Math.min(d, ground().ray(from.x, from.z, dx, dz, d + 0.6) - 0.6));
      spot.x = from.x + dx * d; spot.z = from.z + dz * d; spot.art = q.art; spot.sent = !!thrown; return spot;
    },
    /** once a tick, before the aim: a spell let go of is turned towards, pressed, and held on its place until it is away */
    follow(scene, me, foe) {
      if (!me.alive) return void (aimed = thrown = null);
      if (aimed?.go) { const p = aimed.back ? null : this.target(scene, me, foe); if (p) thrown = { n: aimed.n, art: aimed.art, x: p.x, z: p.z, age: 0, sent: 0, begun: false }; aimed = null; }
      if (!thrown) return; const q = thrown, away = me.using === q.art && me.state === "windup"; q.age++;
      if (q.begun) { if (!away) thrown = null; } else if (away) q.begun = true;
      else if (q.sent) { if (q.age - q.sent > 10) thrown = null; }
      else if (me.state === "none") { const off = Math.atan2(q.x - me.x, q.z - me.z) - me.yaw; if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.5 || q.age > 8) (s.art = q.n), (q.sent = q.age); } // it turns slowly once begun
      else if (q.age > 40) thrown = null;
    },
    enable(yes) { on = yes; drop(); touch.hidden = !(on && s.fingers); if (yes) face = null; },
    /** the aim right now, for drawing: a pointer is followed between ticks */
    aim(scene, me, foe, shot) {
      const guarding = s.right || s.touchGuard || keys.has("ShiftLeft") || keys.has("KeyK"); if (thrown || (aimed && !guarding)) { const p = this.target(scene, me, foe); if (p && Math.hypot(p.x - me.x, p.z - me.z) > 0.3) return (face = Math.atan2(p.x - me.x, p.z - me.z)); if (p) return me.yaw; }
      if (guarding && shot) foe = shot; // a guard turns to the bolt on its way
      if (s.drag !== null) return (face = s.drag); if (ARTS[me.using]?.delay && !s.fingers && s.pointer) return point(scene, me); // it falls just where the pointer is
      if (!s.fingers && s.pointer) { const a = point(scene, me); if (!foe || !(guarding || s.down || s.hit || keys.has("KeyJ") || keys.has("Space") || (foe.far && me.state === "windup"))) return a;
        const to = Math.atan2(foe.x - me.x, foe.z - me.z), off = Math.abs(Math.atan2(Math.sin(a - to), Math.cos(a - to))); return off < (guarding ? 1.2 : foe.far ? 0.22 : 0.5) ? to : a; } // pointing roughly at somebody is enough, and a guard forgives more than a blow
      const [mx, mz] = this.move(); if (foe && (s.down || s.hit || s.art || guarding || me.state !== "none")) return (face = Math.atan2(foe.x - me.x, foe.z - me.z)); if (mx || mz) face = Math.atan2(mx, mz); return face ?? me.yaw;
    },
    move() { let x = s.mx, z = s.mz; for (const k of keys) if (MOVE[k]) (x += MOVE[k][0]), (z += MOVE[k][1]); const l = Math.hypot(x, z); return l > 1 ? [x / l, z / l] : [x, z]; },
    /** how far off a spell that has been let go of is to fall */
    far(me) { return thrown ? Math.hypot(thrown.x - me.x, thrown.z - me.z) : null; },
    /** once a tick: takes the presses with it */
    intent(aim, far = null) { const [mx, mz] = this.move(), i = { mx, mz, aim, attack: !aimed && !thrown && (s.hit || s.down || keys.has("Space") || keys.has("KeyJ")), guard: s.right || s.touchGuard || keys.has("ShiftLeft") || keys.has("KeyK"), take: s.grab, art: s.art, pick: s.pick, far }; s.hit = s.grab = false; s.art = s.pick = 0; return i; },
  };
}
