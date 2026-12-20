// Tastatur, Maus und Touch für die Arena. Liefert dieselben Eingaben wie ein Bot.
import { $ } from '../menu.js';
import { clamp } from '../art.js';
import { BLOCKS } from './sim.js';

const KEYS = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', ArrowUp: 'lookU', ArrowDown: 'lookD', ArrowLeft: 'lookL', ArrowRight: 'lookR', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyJ: 'attack' };
const TAPS = { Space: 'jump', KeyQ: 'dodgeL', KeyE: 'dodgeR', KeyF: 'ult', KeyR: 'ult', KeyL: 'ult', KeyC: 'ability', KeyK: 'ability', KeyG: 'taunt' };
const BIT = { attack: 1, sprint: 2, jump: 4, ability: 8, ult: 16, taunt: 32, dodgeL: 64, dodgeR: 128 };
const EYE = 1.62, HAND = 1.25, FAR = 14;

// Ohne Maus führt der Weg immer gerade auf den Gegner zu: über Niedriges springen, um Säulen herum laufen
export function pathAssist(f, yaw, move, foe) {
  const turn = a => Math.atan2(Math.sin(a), Math.cos(a)), n = Math.hypot(...move); let heading = yaw - Math.atan2(move[0], move[1]), jump = false;
  if (n < .2) return { move, jump };
  for (const b of BLOCKS) {
    const dx = b.x - f.x, dz = b.z - f.z, d = Math.hypot(dx, dz), gap = d - b.r, off = turn(Math.atan2(dx, dz) - heading);
    if (f.y >= b.h - .3 || gap > 1.4 || Math.abs(off) > 1.2 || foe && Math.hypot(foe.x - f.x, foe.z - f.z) < gap + .4) continue;
    if (b.h < 1.1) jump ||= gap < 1; else heading += (off > 0 ? -1 : 1) * (1.45 - Math.abs(off));
  }
  const a = yaw - heading;
  return { move: [Math.sin(a) * n, Math.cos(a) * n], jump };
}

export function controls({ playing, pause, practice, pick, leaf: page, browsing, browse, lockOn }) {
  const canvas = $('c'), held = new Set(), taps = new Map();
  let yaw = 0, pitch = 0, touch = false, speed = 1, stick = [0, 0], target = null, captured = false, noMouse = false, spin = 0, leafKey = '', leafAt = 0;

  const capture = () => { if (!touch && !noMouse && playing()) try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* ohne Zeigersperre dreht die Maus trotzdem */ } };
  const reset = () => {
    held.clear(); taps.clear(); lookId = stickId = null; stick = [0, 0];
    s.firstElementChild.style.transform = '';
    for (const b of document.querySelectorAll('#touch .pressed')) b.classList.remove('pressed');
  };
  const tap = a => taps.set(a, .14); // kurz merken, damit Eingaben während eines Schlags nicht verloren gehen
  const turn = (dx, dy, k) => { if (target !== null && !touch) return; yaw -= dx * k * speed; pitch = clamp(pitch - dy * k * speed, -1.25, 1.15); };

  // Wer tot ist, blättert mit A und D, den Pfeilen oder dem Rad durch seine Waffen
  const leaf = dir => { if (performance.now() - leafAt < 90) return; leafAt = performance.now(); browse(dir); };
  addEventListener('wheel', e => { if (playing() && (browsing() || practice()) && !e.ctrlKey && Math.abs(e.deltaY) > 3) leaf(Math.sign(e.deltaY)); }, { passive: true });

  addEventListener('keydown', e => {
    if (!playing() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); pause(); return; }
    if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) lockOn(); return; }
    if (practice() && (e.code === 'KeyV' || e.code === 'KeyB')) { e.preventDefault(); browse(e.code === 'KeyV' ? -1 : 1); return; }
    const dir = { left: -1, lookL: -1, right: 1, lookR: 1 }[KEYS[e.code]];
    if (dir && browsing()) { // eine Taste, die vom Laufen noch gedrückt ist, zählt nicht
      e.preventDefault(); if (!e.repeat) { leafKey = e.code; leafAt = 0; }
      if (leafKey === e.code) leaf(dir);
      return;
    }
    if (browsing() && (e.code === 'KeyQ' || e.code === 'KeyE')) { e.preventDefault(); if (!e.repeat) page(e.code === 'KeyQ' ? -1 : 1); return; }
    if (KEYS[e.code]) { e.preventDefault(); held.add(KEYS[e.code]); return; }
    if (TAPS[e.code]) { e.preventDefault(); if (!e.repeat) tap(TAPS[e.code]); return; }
    if (/^Digit\d$/.test(e.code) && !e.repeat) pick((Number(e.code[5]) + 9) % 10);
  });
  addEventListener('keyup', e => { if (e.code === leafKey) leafKey = ''; if (KEYS[e.code]) held.delete(KEYS[e.code]); });
  addEventListener('blur', reset);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('mousedown', e => {
    if (!playing() || touch) return;
    if (document.pointerLockElement !== canvas) capture();
    if (e.button === 0) held.add('attack');
    if (e.button === 2) tap('ability');
    if (e.button === 1) { e.preventDefault(); lockOn(); }
  });
  addEventListener('mouseup', e => { if (e.button === 0) held.delete('attack'); });
  addEventListener('mousemove', e => { if (playing() && !touch && !noMouse && Math.abs(e.movementX) < 400) turn(e.movementX, e.movementY, .0023); });
  document.addEventListener('pointerlockchange', () => {
    const now = document.pointerLockElement === canvas;
    if (captured && !now && playing()) pause();
    captured = now; document.body.classList.toggle('captured', now);
  });

  // Touch: links laufen, rechts umsehen
  const zone = $('look'), s = $('stick'); let lookId = null, stickId = null, lx = 0, ly = 0;
  zone.addEventListener('pointerdown', e => { if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; zone.setPointerCapture(lookId); } });
  zone.addEventListener('pointermove', e => { if (e.pointerId === lookId) { turn(e.clientX - lx, e.clientY - ly, .0062); lx = e.clientX; ly = e.clientY; } });
  const drag = e => {
    const b = s.getBoundingClientRect(), x = (e.clientX - b.x) / b.width * 2 - 1, y = (e.clientY - b.y) / b.height * 2 - 1;
    const length = Math.hypot(x, y), scale = length < .08 ? 0 : Math.min(1, (length - .08) / .78) / length;
    stick = [x * scale, -y * scale];
    const range = (s.clientWidth - s.firstElementChild.offsetWidth) / 2;
    s.firstElementChild.style.transform = `translate(${stick[0] * range}px,${-stick[1] * range}px)`;
  };
  s.addEventListener('pointerdown', e => { if (stickId !== null) return; stickId = e.pointerId; s.setPointerCapture(stickId); drag(e); });
  s.addEventListener('pointermove', e => { if (e.pointerId === stickId) drag(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    zone.addEventListener(t, e => { if (e.pointerId === lookId) lookId = null; });
    s.addEventListener(t, e => { if (e.pointerId === stickId) { stickId = null; stick = [0, 0]; s.firstElementChild.style.transform = ''; } });
  }
  for (const b of document.querySelectorAll('#touch [data-do]')) {
    const a = b.dataset.do;
    const pointers = new Set();
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); b.setPointerCapture(e.pointerId); pointers.add(e.pointerId); b.classList.add('pressed');
      if (a === 'attack') held.add(a); else if (a === 'lock') lockOn(); else tap(a);
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, e => {
      if (!pointers.delete(e.pointerId) || pointers.size) return;
      b.classList.remove('pressed'); held.delete(a);
    });
  }

  return {
    capture, reset,
    release() { captured = false; if (document.pointerLockElement) document.exitPointerLock(); },
    set touch(v) { touch = v; reset(); }, get touch() { return touch; }, set speed(v) { speed = v; },
    set noMouse(v) { noMouse = v; target = null; if (v && document.pointerLockElement) { captured = false; document.exitPointerLock(); } }, get noMouse() { return noMouse; },
    face(y) { yaw = y; pitch = 0; target = null; },
    set target(t) { target = t; }, get target() { return target; },
    // Blick nachführen, wenn ein Gegner anvisiert ist
    track(f, foe, dt) {
      // Pfeiltasten drehen die Kamera, erst langsam zum Zielen, dann schneller
      const side = (held.has('lookR') ? 1 : 0) - (held.has('lookL') ? 1 : 0), lift = (held.has('lookU') ? 1 : 0) - (held.has('lookD') ? 1 : 0);
      spin = side || lift ? Math.min(1, spin + dt * 3) : 0;
      if (!foe && playing()) { yaw -= side * (.9 + 2.3 * spin) * dt; pitch = clamp(pitch + lift * (.6 + 1 * spin) * dt, -1.25, 1.15); }
      if (!foe) return;
      const dx = foe.x - f.x, dz = foe.z - f.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), k = 1 - Math.exp(-11 * dt);
      yaw += Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * k;
      pitch += (clamp(Math.atan2(foe.y + 1.15 - f.y - EYE, Math.max(1, d)), -.7, .7) - pitch) * k;
    },
    aim(f, foe) {
      if (foe) return { yaw, pitch, face: Math.atan2(foe.x - f.x, foe.z - f.z), tilt: Math.atan2(foe.y - f.y, Math.hypot(foe.x - f.x, foe.z - f.z)) };
      // Geschossen wird auf Brusthöhe, gezielt auf den Punkt unter dem Fadenkreuz
      return { yaw, pitch, face: yaw, tilt: Math.atan2(EYE - HAND + Math.sin(pitch) * FAR, Math.cos(pitch) * FAR) };
    },
    read(aim, dt, f, foe) {
      const axis = (a, b) => (held.has(a) ? 1 : 0) - (held.has(b) ? 1 : 0);
      let m = [clamp(axis('right', 'left') + stick[0], -1, 1), clamp(axis('up', 'down') + stick[1], -1, 1)];
      let b = 0; for (const a of held) b |= BIT[a] ?? 0; for (const a of taps.keys()) b |= BIT[a];
      if (touch && stick[1] > .82) b |= BIT.sprint;
      if (noMouse && foe && f?.alive) { const way = pathAssist(f, aim.face, m, foe); m = way.move; if (way.jump) b |= BIT.jump; }
      for (const [a, t] of taps) if (t - dt <= 0) taps.delete(a); else taps.set(a, t - dt);
      return { m, y: aim.face, p: aim.tilt, b };
    },
    used(a) { taps.delete(a); },
  };
}
