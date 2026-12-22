// Faire Treffer übers Netz: Strahlen prüft der Server gegen das Bild, das der Schütze beim Zielen gesehen hat.
// Der Client zeigt den letzten Stand plus Vorausberechnung (net.js). Zusammen ist das die Welt vor einer
// Laufzeit hin und zurück. So weit wird für den Schuss zurückgespult, höchstens MEMORY Sekunden.
import { untouchable } from '../brawl/sim.js';

export const MEMORY = .25;
const JUMP = 3; // weiter bewegt sich niemand zwischen zwei Takten: dann war es ein Teleport oder ein neues Leben

// Die Verzögerung misst der Server selbst: Laufzeit seiner eigenen Pings und Alter der letzten Eingabe
export const delayOf = (rtt, age) => Number.isFinite(rtt) ? Math.max(0, Math.min(MEMORY, (rtt + Math.max(0, age)) / 1000)) : 0;

export function createPast() {
  const frames = [], delay = [];
  // Stand eines Kämpfers zur Zeit t. Nie weiter zurück als bis zum Beginn dieses Lebens oder zum letzten Sprung.
  function at(f, t) {
    let late = { x: f.x, y: f.y, z: f.z, safe: false, t: Infinity };
    for (let i = frames.length; i--;) {
      const p = frames[i].at[f.id];
      if (!p || Math.hypot(p.x - late.x, p.z - late.z) > JUMP || Math.abs(p.y - late.y) > JUMP) return late;
      if (frames[i].t <= t) {
        if (late.t === Infinity) return p;
        const k = (t - frames[i].t) / (late.t - frames[i].t || 1);
        return { x: p.x + (late.x - p.x) * k, y: p.y + (late.y - p.y) * k, z: p.z + (late.z - p.z) * k, safe: p.safe && late.safe };
      }
      late = { ...p, t: frames[i].t };
    }
    return late;
  }
  return {
    delay,
    record(m) {
      frames.push({ t: m.t, at: m.fighters.map(f => f.alive ? { x: f.x, y: f.y, z: f.z, safe: untouchable(f) } : null) });
      while (frames.length > 1 && frames[1].t < m.t - MEMORY - .02) frames.shift();
    },
    // Was f gerade sieht: self ist die eigene Stelle, of(e) die eines Gegners. null, wenn nichts zurückzuspulen ist.
    look(m, f) {
      const back = Math.min(MEMORY, delay[f.id] ?? 0), t = m.t - back;
      if (!(back > .001) || f.bot) return null;
      const { x, y, z } = at(f, t);
      return { self: { x, y, z }, of: e => at(e, t) };
    },
  };
}
