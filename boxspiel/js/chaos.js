// Zufall, Zeiten und Auswirkungen werden nur in der Simulation bestimmt.
// Grafik und Eingabegeräte lesen denselben Zustand, auch im Netzwerkspiel.
export const EVENTS = {
  tomato: { name: 'Tomatenalarm', hint: 'Blocken oder ausweichen!', duration: 6.3 },
  mirror: { name: 'Spiegelverkehrt', hint: 'Links und rechts vertauscht!', duration: 7 },
  giant:  { name: 'Riesenfäuste', hint: 'Mehr Wumms für beide!', duration: 8 },
  rush:   { name: 'Zuckerrausch', hint: 'Schneller schlagen, halbe Kosten!', duration: 7 },
};

export const WARNING = 2;
export const throws = [0, 2.1, 4.2];
export const FLIGHT = 1.35;
const SWAP = { jab: 'cross', cross: 'jab', hook: 'uppercut', uppercut: 'hook', left: 'right', right: 'left', back: 'back' };
export const invert = input => ({ ...input, punch: SWAP[input.punch], dodge: SWAP[input.dodge], move: input.move && [-input.move[0], input.move[1]] });
export const activeEvent = m => m.chaos?.t >= 0 ? m.chaos.kind : null;

export function createChaos(rng) {
  return { kind: null, t: 0, wait: 4 + 2 * rng(), wave: 0, bag: [], rng };
}

export function clearEvent(m) {
  const c = m.chaos;
  if (c) Object.assign(c, { kind: null, t: 0, wait: 5 + c.rng() * 3, wave: 0 });
}

export function advanceEvent(m, dt, emit) {
  const c = m.chaos;
  if (!c) return;
  if (!c.kind) {
    if ((c.wait -= dt) > 0 || m.clock < 11) return;
    if (!c.bag.length) c.bag = Object.keys(EVENTS);
    const i = Math.floor(c.rng() * c.bag.length);
    // Nicht zweimal hintereinander dasselbe Ereignis, auch beim Nachfüllen.
    const index = c.bag[i] === c.previous && c.bag.length > 1 ? (i + 1) % c.bag.length : i;
    c.kind = c.previous = c.bag.splice(index, 1)[0];
    c.t = -WARNING;
    c.wave = 0;
    emit('warning', { kind: c.kind });
    return;
  }
  const before = c.t;
  c.t += dt;
  if (before < 0 && c.t >= 0) emit('chaos', { kind: c.kind });
  if (c.t >= EVENTS[c.kind].duration) {
    emit('normal', { kind: c.kind });
    c.kind = null;
    c.wait = 8 + 5 * c.rng();
  } else if (c.kind === 'tomato' && throws.some(t => before < t && c.t >= t)) {
    emit('throw', { wave: c.wave });
  }
}

// Beide Seiten bekommen denselben Wurf. Keine Tomate kann einen K. o. verursachen.
export function resolveTomatoes(m, evading, emit) {
  const c = m.chaos;
  if (c?.kind !== 'tomato' || c.t < throws[c.wave] + FLIGHT || c.wave >= throws.length) return;
  m.fighters.forEach((f, who) => {
    const saved = f.block || evading(f.act);
    if (!saved) {
      f.st = Math.max(0, f.st - 16);
      f.rest = 0;
      f.splat = 1.65;
      f.tomatoes++;
    }
    emit('tomato', { who, saved, blocked: f.block, wave: c.wave });
  });
  c.wave++;
}
