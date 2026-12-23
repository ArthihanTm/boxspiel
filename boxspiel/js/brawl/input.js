// Tastatur, Maus und Touch für die Arena. Liefert dieselben Eingaben wie ein Bot.
import { here } from './place.js';
import { $ } from '../menu.js';
import { clamp } from '../art.js';
import { BLOCKS } from './sim.js';

const KEYS = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', ArrowUp: 'lookU', ArrowDown: 'lookD', ArrowLeft: 'lookL', ArrowRight: 'lookR', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyJ: 'attack' };
const TAPS = { Space: 'jump', KeyQ: 'dodgeL', KeyE: 'dodgeR', KeyF: 'ult', KeyR: 'ult', KeyL: 'ult', KeyC: 'ability', KeyK: 'ability', KeyG: 'taunt' };
const BIT = { attack: 1, sprint: 2, jump: 4, ability: 8, ult: 16, taunt: 32, dodgeL: 64, dodgeR: 128, use: 256, scope: 512, glide: 1024 };
const EYE = 1.62, HAND = 1.25, FAR = 14;

// Ohne Maus führt der Weg immer gerade auf den Gegner zu: über Niedriges springen, um Säulen herum laufen
export function pathAssist(f, yaw, move, foe) {
  const turn = a => Math.atan2(Math.sin(a), Math.cos(a)), n = Math.hypot(...move); let heading = yaw - Math.atan2(move[0], move[1]), jump = false;
  if (n < .2) return { move, jump };
  for (const b of here.posts) {
    const dx = b.x - f.x, dz = b.z - f.z, d = Math.hypot(dx, dz), gap = d - b.r, off = turn(Math.atan2(dx, dz) - heading);
    if (f.y >= b.h - .3 || gap > 1.4 || Math.abs(off) > 1.2 || foe && Math.hypot(foe.x - f.x, foe.z - f.z) < gap + .4) continue;
    if (b.h < 1.1) jump ||= gap < 1; else heading += (off > 0 ? -1 : 1) * (1.45 - Math.abs(off));
  }
  const a = yaw - heading;
  return { move: [Math.sin(a) * n, Math.cos(a) * n], jump };
}

// Auf dem Handy zieht ein Gegner nahe am Fadenkreuz den Blick sanft an. near sagt,
// wie mittig er schon steht. Durch Säulen hindurch zieht nichts.
export function aimPull(f, yaw, pitch, foes, reach) {
  let best = null;
  for (const o of foes) {
    const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz) - yaw;
    if (d > reach || d < .2) continue;
    const off = Math.atan2(Math.sin(a), Math.cos(a)), near = 1 - Math.abs(off) / Math.min(.55, .13 + 1.15 / d);
    if (near <= (best?.near ?? 0)) continue;
    const hidden = here.hidden(f, o);
    if (!hidden) best = { near, off, lift: clamp(Math.atan2(o.y + 1.15 - f.y - EYE, Math.max(1, d)), -.7, .7) - pitch };
  }
  return best;
}

export function controls({ touched = () => {}, playing, pause, practice, pick, leaf: page, browsing, browse, lockOn, royale = () => false, spectate = () => {}, gliding = () => false, scoping = () => false }) {
  let slot = null, cycle = 0; // Battle Royale: gewählter Platz (0 bis 2 Waffe, 3 Heilung, 4 Schild) oder Richtung fürs Mausrad
  const canvas = $('c'), held = new Set(), taps = new Map();
  let yaw = 0, pitch = 0, touch = false, speed = 1, stick = [0, 0], target = null, captured = false, noMouse = false, spin = 0, leafKey = '', leafAt = 0, assist = true, near = 0, looked = -9, zoom = 1, aimed = false; // zoom: durchs Zielfernrohr dreht sich der Blick langsamer

  // Anvisieren, Zielhilfe und Spielen ohne Maus gibt es nur in der Arena. Im Battle Royale zielt man selbst.
  const keysOnly = () => noMouse && !royale();
  const capture = () => { if (!touch && !keysOnly() && playing()) try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* ohne Zeigersperre dreht die Maus trotzdem */ } };
  const reset = () => {
    held.clear(); taps.clear(); lookId = null; release();
    for (const b of document.querySelectorAll('#touch .pressed')) b.classList.remove('pressed');
  };
  const tap = a => taps.set(a, .14); // kurz merken, damit Eingaben während eines Schlags nicht verloren gehen
  const ability = () => { if (scoping()) held.add('scope'); else tap('ability'); }; // manche Fähigkeit gilt, solange die Taste gehalten wird
  const turn = (dx, dy, k) => { if (target !== null && !touch) return; k /= zoom; yaw -= dx * k * speed; pitch = clamp(pitch - dy * k * speed, -1.25, 1.15); };

  // Wer tot ist, blättert mit A und D, den Pfeilen oder dem Rad durch seine Waffen
  const leaf = dir => { if (performance.now() - leafAt < 90) return; leafAt = performance.now(); browse(dir); };
  addEventListener('wheel', e => { if (playing() && royale() && !e.ctrlKey && Math.abs(e.deltaY) > 3) { cycle = Math.sign(e.deltaY); return; } if (playing() && (browsing() || practice()) && !e.ctrlKey && Math.abs(e.deltaY) > 3) leaf(Math.sign(e.deltaY)); }, { passive: true });

  addEventListener('keydown', e => {
    if (!playing() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); pause(); return; }
    if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat && !royale()) lockOn(); return; }
    if (practice() && (e.code === 'KeyV' || e.code === 'KeyB')) { e.preventDefault(); browse(e.code === 'KeyV' ? -1 : 1); return; }
    const dir = { left: -1, lookL: -1, right: 1, lookR: 1 }[KEYS[e.code]];
    if (dir && browsing()) { // eine Taste, die vom Laufen noch gedrückt ist, zählt nicht
      e.preventDefault(); if (!e.repeat) { leafKey = e.code; leafAt = 0; }
      if (leafKey === e.code) leaf(dir);
      return;
    }
    if (royale() && e.code === 'KeyE') { e.preventDefault(); if (!e.repeat) tap('use'); return; } // Truhe öffnen, Waffe aufheben
    if (royale() && /^Digit[1-5]$/.test(e.code)) { e.preventDefault(); slot = Number(e.code[5]) - 1; return; }
    if (browsing() && (e.code === 'KeyQ' || e.code === 'KeyE')) { e.preventDefault(); if (!e.repeat) page(e.code === 'KeyQ' ? -1 : 1); return; }
    if (KEYS[e.code]) { e.preventDefault(); held.add(KEYS[e.code]); return; }
    if (TAPS[e.code]) { e.preventDefault(); if (!e.repeat) { if (TAPS[e.code] === 'ability') ability(); else tap(TAPS[e.code]); if (TAPS[e.code] === 'jump') held.add('glide'); } return; }
    if (/^Digit\d$/.test(e.code) && !e.repeat) pick((Number(e.code[5]) + 9) % 10);
  });
  addEventListener('keyup', e => { if (e.code === leafKey) leafKey = ''; if (KEYS[e.code]) held.delete(KEYS[e.code]); if (TAPS[e.code] === 'ability') held.delete('scope'); if (TAPS[e.code] === 'jump') held.delete('glide'); });
  addEventListener('blur', reset);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('mousedown', e => {
    if (!playing() || touch) return;
    if (document.pointerLockElement !== canvas) capture();
    if (e.button === 0 && royale() && spectate()) return;
    if (e.button === 0) held.add('attack');
    if (e.button === 2) ability();
    if (e.button === 1) { e.preventDefault(); if (!royale()) lockOn(); }
  });
  canvas.addEventListener('pointerdown', () => { if (touch && playing() && royale()) spectate(); }); // ausgeschieden: antippen wechselt den Zuschauerplatz
  addEventListener('mouseup', e => { if (e.button === 0) held.delete('attack'); if (e.button === 2) held.delete('scope'); });
  addEventListener('mousemove', e => { if (playing() && !touch && !keysOnly() && Math.abs(e.movementX) < 400) turn(e.movementX, e.movementY, .0023); });
  document.addEventListener('pointerlockchange', () => {
    const now = document.pointerLockElement === canvas;
    if (captured && !now && playing()) pause();
    captured = now; document.body.classList.toggle('captured', now);
  });

  // Touch: links laufen, rechts umsehen. Der Stick kommt dorthin, wo der Daumen aufsetzt.
  const zone = $('look'), lane = $('move'), s = $('stick'), knob = s.firstElementChild;
  let lookId = null, stickId = null, lx = 0, ly = 0, cx = 0, cy = 0;
  const swipe = (dx, dy) => { looked = performance.now(); turn(dx, dy, .0062 * (1 - .38 * near)); };
  zone.addEventListener('pointerdown', e => { if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; zone.setPointerCapture(lookId); } });
  zone.addEventListener('pointermove', e => { if (e.pointerId === lookId) { swipe(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; } });
  function release() {
    stickId = null; stick = [0, 0]; knob.style.transform = s.style.translate = ''; s.classList.remove('pressed');
  }
  const drag = e => {
    const r = s.offsetWidth / 2, far = Math.hypot(e.clientX - cx, e.clientY - cy);
    // Rutscht der Daumen über den Rand, kommt der Stick mit. So greift jeder Richtungswechsel sofort.
    if (far > r) { cx += (e.clientX - cx) * (1 - r / far); cy += (e.clientY - cy) * (1 - r / far); }
    s.style.translate = `${cx - s.offsetLeft - r}px ${cy - s.offsetTop - r}px`;
    const x = (e.clientX - cx) / r, y = (e.clientY - cy) / r, length = Math.hypot(x, y), scale = length < .08 ? 0 : Math.min(1, (length - .08) / .78) / length;
    stick = [x * scale, -y * scale];
    const range = (s.clientWidth - knob.offsetWidth) / 2;
    knob.style.transform = `translate(${stick[0] * range}px,${-stick[1] * range}px)`;
  };
  lane.addEventListener('pointerdown', e => {
    if (stickId !== null) return;
    stickId = e.pointerId; lane.setPointerCapture(stickId); s.classList.add('pressed');
    const r = s.offsetWidth / 2; cx = Math.max(r * .8, e.clientX); cy = Math.min(innerHeight - r * .8, e.clientY);
    drag(e);
  });
  lane.addEventListener('pointermove', e => { if (e.pointerId === stickId) drag(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    zone.addEventListener(t, e => { if (e.pointerId === lookId) lookId = null; });
    lane.addEventListener(t, e => { if (e.pointerId === stickId) release(); });
  }
  for (const b of document.querySelectorAll('#touch [data-do]')) {
    const a = b.dataset.do;
    const pointers = new Map();
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); b.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); b.classList.add('pressed'); touched();
      if (a === 'ability' && scoping()) { if (held.has('scope')) held.delete('scope'); else { held.add('scope'); aimed = false; } } // auf Touch ein Schalter
      else if (a === 'attack') held.add(a); else if (a === 'jump' && gliding()) held.add('dive'); else if (a === 'lock') { if (!royale()) lockOn(); }
      else if (a === 'jump') { tap(a); held.add('glide'); } // gehalten segelt Nutmeg
      else tap(a === 'roll' ? royale() || stick[0] < -.15 ? 'dodgeL' : 'dodgeR' : a);
    });
    // Der Daumen bleibt auf dem Knopf und zielt beim Ziehen weiter.
    b.addEventListener('pointermove', e => {
      const at = pointers.get(e.pointerId);
      if (at) { swipe(e.clientX - at[0], e.clientY - at[1]); pointers.set(e.pointerId, [e.clientX, e.clientY]); }
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, e => {
      if (!pointers.delete(e.pointerId) || pointers.size) return;
      b.classList.remove('pressed'); held.delete(a === 'jump' ? 'dive' : a); if (a === 'jump') held.delete('glide');
    });
  }

  return {
    capture, reset,
    release() { captured = false; if (document.pointerLockElement) document.exitPointerLock(); },
    set touch(v) { touch = v; reset(); }, get touch() { return touch; }, set assist(v) { assist = v; }, set speed(v) { speed = v; },
    set zoom(v) { zoom = v; },
    set noMouse(v) { noMouse = v; target = null; if (v && document.pointerLockElement) { captured = false; document.exitPointerLock(); } }, get noMouse() { return keysOnly(); },
    face(y) { yaw = y; pitch = 0; target = null; },
    set target(t) { target = t; }, get target() { return target; },
    // Blick nachführen, wenn ein Gegner anvisiert ist
    track(f, foe, dt, foes = [], reach = 22) {
      // Pfeiltasten drehen die Kamera, erst langsam zum Zielen, dann schneller
      const side = (held.has('lookR') ? 1 : 0) - (held.has('lookL') ? 1 : 0), lift = (held.has('lookU') ? 1 : 0) - (held.has('lookD') ? 1 : 0);
      spin = side || lift ? Math.min(1, spin + dt * 3) : 0; dt /= zoom;
      if (!foe && playing()) { yaw -= side * (.9 + 2.3 * spin) * dt; pitch = clamp(pitch + lift * (.6 + 1 * spin) * dt, -1.25, 1.15); }
      near = 0;
      if (!foe) {
        const pull = touch && assist && !royale() && aimPull(f, yaw, pitch, foes, reach); if (!pull) return;
        near = pull.near; // nur mitziehen, solange die Daumen auch etwas tun
        const rate = held.has('attack') ? 5.5 : performance.now() - looked < 250 || Math.hypot(...stick) > .3 ? 1.7 : 0, k = near * (1 - Math.exp(-rate * dt));
        yaw += pull.off * k; pitch += pull.lift * k * .7; return;
      }
      const dx = foe.x - f.x, dz = foe.z - f.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), k = 1 - Math.exp(-11 * dt);
      yaw += Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * k;
      pitch += (clamp(Math.atan2(foe.y + 1.15 - f.y - EYE, Math.max(1, d)), -.7, .7) - pitch) * k;
    },
    aim(f, foe) {
      if (foe) return { yaw, pitch, face: Math.atan2(foe.x - f.x, foe.z - f.z), tilt: Math.atan2(foe.y - f.y, Math.hypot(foe.x - f.x, foe.z - f.z)) };
      // Geschossen wird auf Brusthöhe, gezielt auf den Punkt unter dem Fadenkreuz
      // Auf der Insel beginnt der Schuss im Auge (skills.js), da gilt der Blick selbst.
      return { yaw, pitch, face: yaw, tilt: royale() ? pitch : Math.atan2(EYE - HAND + Math.sin(pitch) * FAR, Math.cos(pitch) * FAR) };
    },
    read(aim, dt, f, foe) {
      const axis = (a, b) => (held.has(a) ? 1 : 0) - (held.has(b) ? 1 : 0);
      let m = [clamp(axis('right', 'left') + stick[0], -1, 1), clamp(axis('up', 'down') + stick[1], -1, 1)];
      // Beendet das Spiel das Zielen (Rolle, Betäubung, Waffenwechsel), springt der Schalter auf Touch zurück
      if (touch && held.has('scope')) { aimed ||= !!f?.scope; if (!scoping() || aimed && !f?.scope) held.delete('scope'); }
      let b = 0; for (const a of held) b |= BIT[a] ?? 0; for (const a of taps.keys()) b |= BIT[a];
      if (touch && stick[1] > .82) b |= BIT.sprint;
      if (held.has('dive') && f?.chute) { b |= BIT.sprint; m[1] = Math.max(m[1], .5); } // am Schirm: Sturzflug
      if (keysOnly() && foe && f?.alive) { const way = pathAssist(f, aim.face, m, foe); m = way.move; if (way.jump) b |= BIT.jump; }
      for (const [a, t] of taps) if (t - dt <= 0) taps.delete(a); else taps.set(a, t - dt);
      const out = { m, y: aim.face, p: aim.tilt, b };
      if (cycle && f?.bag) { const n = f.bag.length; for (let k = 1; k < n; k++) { const i = ((f.slot + cycle * k) % n + n) % n; if (f.bag[i] >= 0) { slot = i; break; } } cycle = 0; }
      if (slot !== null) { out.s = slot; slot = null; }
      return out;
    },
    used(a) { taps.delete(a); },
    choose(i) { slot = i; touched(); }, grab() { tap('use'); touched(); }, // Battle Royale: Tippen auf die Anzeigen
  };
}
