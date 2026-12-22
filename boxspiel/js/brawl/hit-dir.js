// Zeigt rund ums Fadenkreuz, aus welcher Richtung man getroffen wird.
import { clamp } from '../art.js';

const TIME = 1.7, NEAR = .7, MOST = 6;

// Winkel auf dem Bildschirm im Uhrzeigersinn: 0 vorne, π/2 rechts, ±π hinten
export function bearing(f, at, yaw) {
  const a = yaw - Math.atan2(at.x - f.x, at.z - f.z);
  return Math.atan2(Math.sin(a), Math.cos(a));
}
// Woher kam der Treffer? Fallen und Einschläge nennen ihre Stelle selbst, sonst zählt der Angreifer.
export function source(e, m, me) {
  if (e.type !== 'hit' || e.who !== me || e.by === me) return null;
  const at = e.at ?? m.fighters[e.by], f = m.fighters[me];
  return at && Math.hypot(at.x - f.x, at.z - f.z) > NEAR ? { x: at.x, z: at.z } : null; // direkt am Körper gibt es keine Richtung
}

export function hitDir(box) {
  const marks = Array.from({ length: MOST }, () => {
    const n = document.createElement('div'); n.hidden = true; box.append(n);
    n.innerHTML = '<svg viewBox="-104 -104 208 208"><path class="edge" d="M-59-73A94 94 0 0 1 59-73"/><path d="M-59-73A94 94 0 0 1 59-73"/><path class="shine" d="M-44-86.5A97 97 0 0 1 44-86.5"/></svg>';
    return { n, t: 0 };
  });
  const clear = () => { for (const k of marks) { k.t = 0; k.n.hidden = true; } };
  return {
    clear,
    onEvent(e, m, me) {
      if ((e.type === 'spawn' || e.type === 'kill') && e.who === me) return clear();
      const at = source(e, m, me); if (!at) return;
      const id = e.at ? `${Math.round(at.x)},${Math.round(at.z)}` : e.by; // je Angreifer ein Bogen, neue Treffer frischen ihn auf
      const k = marks.find(k => k.t > 0 && k.id === id) ?? marks.reduce((a, b) => (b.t < a.t ? b : a));
      if (k.id !== id || k.t <= 0) k.sum = 0;
      k.sum = Math.min(90, k.sum + e.dmg); Object.assign(k, at, { id, t: TIME, pop: 1 }); k.n.hidden = false;
      k.n.classList.toggle('shield', m.fighters[me].armor > 0); // Schild hat alles abgefangen
    },
    update(f, yaw, dt, on) {
      if (!on) return clear();
      const calm = document.body.classList.contains('calm');
      for (const k of marks) {
        if (k.t <= 0) continue;
        k.t -= dt; k.pop *= Math.exp(-13 * dt); if (k.t <= 0) { k.n.hidden = true; continue; }
        const size = .84 + k.sum / 90 * .26 + (calm ? 0 : k.pop * .2); // stärkere Treffer, größerer Bogen
        k.n.style.opacity = clamp(k.t / .55).toFixed(2);
        k.n.style.transform = `rotate(${bearing(f, k, yaw).toFixed(3)}rad) scale(${size.toFixed(3)})`;
      }
    },
  };
}
