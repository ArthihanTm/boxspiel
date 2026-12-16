// Zufallsereignisse während des Kampfes. Alles wird vorher angekündigt.
import { WEAPONS } from './weapons.js';
import { R, SPIN, blast, hurt, put } from './sim.js';

export const EVENTS = {
  storm:    { name: 'Gewittersturm', hint: 'Wind schiebt dich. Raus aus den Blitzkreisen!', time: 15 },
  frost:    { name: 'Eiszeit', hint: 'Spiegelglatt, und deine Steuerung driftet!', time: 14 },
  saws:     { name: 'Sägewerk', hint: 'Springen oder in Scheiben!', time: 14 },
  meteor:   { name: 'Meteoritenhagel', hint: 'Rote Kreise sind eine schlechte Adresse!', time: 13 },
  moon:     { name: 'Mondgravitation', hint: 'Hoch hinaus!', time: 14 },
  frenzy:   { name: 'Blutrausch', hint: 'Mehr Schaden, Ultimates laden rasend schnell!', time: 12 },
  dark:     { name: 'Stromausfall', hint: 'Wer hat das Licht ausgemacht?', time: 13 },
  roulette: { name: 'Waffenroulette', hint: 'Alle paar Sekunden eine andere Waffe!', time: 15 },
};
export const WARN = 3;
export const active = m => m.event?.t >= 0 ? m.event.kind : null;
export const firstWait = rng => 12 + rng() * 5;

export function stepEvent(m, dt, emit) {
  if (!m.event) {
    if ((m.wait -= dt) > 0 || m.clock < 8) return;
    if (!m.bag.length) m.bag = Object.keys(EVENTS).filter(k => k !== m.lastEvent && !(k === 'roulette' && m.mode === 'ladder'));
    const kind = m.lastEvent = m.bag.splice(Math.floor(m.rng() * m.bag.length), 1)[0];
    m.event = { kind, t: -WARN, next: 0, dir: m.rng() * SPIN };
    emit('warning', { kind });
    return;
  }
  const e = m.event, before = e.t;
  e.t += dt;
  if (e.t < 0) return;
  if (before < 0) emit('event', { kind: e.kind });
  if (e.t >= EVENTS[e.kind].time) { const { kind } = e; stopEvent(m); emit('calm', { kind }); return; }
  const every = s => { if ((e.next -= dt) > 0) return false; e.next = s; return true; };
  const alive = m.fighters.filter(f => f.alive);
  const spot = chance => {
    const f = alive.length && m.rng() < chance ? alive[Math.floor(m.rng() * alive.length)] : null;
    const a = m.rng() * SPIN, r = f ? m.rng() * 2 : Math.sqrt(m.rng()) * (R - 1);
    return { x: (f ? f.x + f.vx * .4 : 0) + Math.sin(a) * r, z: (f ? f.z + f.vz * .4 : 0) + Math.cos(a) * r };
  };
  switch (e.kind) {
    case 'storm':
      e.dir += dt * .35;
      if (every(.5)) put(m, 'strikes', { kind: 'bolt', ...spot(.6), r: 1.7, t: 0, time: 1.15, dmg: 125, by: -1 });
      break;
    case 'meteor':
      if (every(.3)) put(m, 'strikes', { kind: 'meteor', ...spot(.45), r: 2.3, t: 0, time: 1.5, dmg: 140, by: -1 });
      break;
    case 'saws':
      if (every(.8)) {
        const a = m.rng() * SPIN, b = a + Math.PI + (m.rng() - .5) * .9, v = 8 + m.rng() * 4;
        put(m, 'saws', { x: Math.sin(a) * (R + 1), z: Math.cos(a) * (R + 1), vx: Math.sin(b) * v, vz: Math.cos(b) * v, t: 0, hit: {} });
      }
      break;
    case 'roulette':
      if (every(5)) for (const f of m.fighters) {
        f.home ??= f.weapon;
        f.weapon = (f.weapon + 1 + Math.floor(m.rng() * (WEAPONS.length - 1))) % WEAPONS.length;
        f.act = f.ch = null; f.cd = Math.min(f.cd, 1);
        emit('swap', { who: f.id });
      }
  }
}

export function stopEvent(m) {
  if (m.event?.kind === 'roulette') for (const f of m.fighters) if (f.home != null) {
    f.weapon = f.home; f.home = null; f.act = f.ch = null;
  }
  m.event = null;
  m.saws = [];
  m.wait = 9 + m.rng() * 6;
}

export function stepHazards(m, dt, emit) {
  m.strikes = m.strikes.filter(s => {
    if ((s.t += dt) < s.time) return true;
    emit('boom', { kind: s.kind, x: s.x, y: 0, z: s.z, r: s.r });
    blast(m, { x: s.x, z: s.z }, s.r, s.dmg, 9, s.by, { weapon: s.weapon ?? s.kind, selfless: s.weapon != null }, emit);
    return false;
  });
  m.saws = m.saws.filter(s => {
    s.t += dt; s.x += s.vx * dt; s.z += s.vz * dt;
    for (const f of m.fighters) if (f.alive && !s.hit[f.id] && f.y < .85 && Math.hypot(f.x - s.x, f.z - s.z) < 1.15) {
      s.hit[f.id] = 1;
      hurt(m, f, 92, -1, { weapon: 'saws', kx: s.vx * .6, kz: s.vz * .6, ky: 4, gore: 1.3 }, emit);
    }
    return s.t < 1 || Math.hypot(s.x, s.z) < R + 1.5;
  });
}
