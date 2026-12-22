// Zufallsereignisse während des Kampfes. Alles wird vorher angekündigt.
import { here } from './place.js';
import { WEAPONS } from './weapons.js';
import { R, SPIN, blast, hurt, put } from './sim.js';

export const EVENTS = {
  storm:    { name: 'Thunderstorm', hint: 'The wind pushes you. Get out of the lightning circles!', time: 15 },
  frost:    { name: 'Ice Age', hint: 'Slick as glass, and your controls drift!', time: 14 },
  saws:     { name: 'Sawmill', hint: 'Jump or get sliced!', time: 14 },
  meteor:   { name: 'Meteor Shower', hint: 'Red circles are a bad address!', time: 13 },
  moon:     { name: 'Moon Gravity', hint: 'Up you go!', time: 14 },
  frenzy:   { name: 'Blood Frenzy', hint: 'More damage, and ultimates charge like crazy!', time: 12 },
  dark:     { name: 'Blackout', hint: 'Who turned off the lights?', time: 13 },
  roulette: { name: 'Weapon Roulette', hint: 'A different weapon every few seconds!', time: 15 },
};
export const WARN = 3;
// Ein Event mit Gebiet (Battle Royale) wirkt nur auf Kämpfer darin
export const within = (e, f) => !e?.area || !f || Math.hypot(f.x - e.area.x, f.z - e.area.z) < e.area.r;
export const active = (m, f) => m.event?.t >= 0 && within(m.event, f) ? m.event.kind : null;
export const firstWait = rng => 12 + rng() * 5;

export function stepEvent(m, dt, emit) {
  if (!m.event) {
    if ((m.wait -= dt) > 0 || m.clock < 8) return;
    if (!m.bag.length) m.bag = Object.keys(EVENTS).filter(k => k !== m.lastEvent && !(k === 'roulette' && (m.mode === 'ladder' || m.rules)));
    const kind = m.lastEvent = m.bag.splice(Math.floor(m.rng() * m.bag.length), 1)[0];
    m.event = { kind, t: -WARN, next: 0, dir: m.rng() * SPIN, area: m.rules?.area(m) };
    emit('warning', { kind, area: m.event.area });
    return;
  }
  const e = m.event, before = e.t;
  e.t += dt;
  if (e.t < 0) return;
  if (before < 0) emit('event', { kind: e.kind });
  if (e.t >= EVENTS[e.kind].time) { const { kind } = e; stopEvent(m); emit('calm', { kind }); return; }
  const every = s => { if ((e.next -= dt) > 0) return false; e.next = s; return true; };
  const alive = m.fighters.filter(f => f.alive && within(e, f)), mid = e.area ?? { x: 0, z: 0, r: R };
  const spot = chance => {
    const f = alive.length && m.rng() < chance ? alive[Math.floor(m.rng() * alive.length)] : null;
    const a = m.rng() * SPIN, r = f ? m.rng() * 2 : Math.sqrt(m.rng()) * (mid.r - 1);
    return { x: (f ? f.x + f.vx * .4 : mid.x) + Math.sin(a) * r, z: (f ? f.z + f.vz * .4 : mid.z) + Math.cos(a) * r };
  };
  switch (e.kind) {
    case 'storm':
      e.dir += dt * .35;
      if (every(.5)) put(m, 'strikes', { kind: 'bolt', ...spot(.6), r: 1.7, t: 0, time: 1.15, dmg: 250, by: -1 });
      break;
    case 'meteor':
      if (every(.3)) put(m, 'strikes', { kind: 'meteor', ...spot(.45), r: 2.3, t: 0, time: 1.5, dmg: 280, by: -1 });
      break;
    case 'saws':
      if (every(.8)) {
        const a = m.rng() * SPIN, b = a + Math.PI + (m.rng() - .5) * .9, v = 8 + m.rng() * 4;
        put(m, 'saws', { x: mid.x + Math.sin(a) * (mid.r + 1), z: mid.z + Math.cos(a) * (mid.r + 1), vx: Math.sin(b) * v, vz: Math.cos(b) * v, t: 0, hit: {} });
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
    emit('boom', { kind: s.kind, x: s.x, y: s.y ?? 0, z: s.z, r: s.r });
    blast(m, { x: s.x, y: s.y, z: s.z }, s.r, s.dmg, 9, s.by, { weapon: s.weapon ?? s.kind, selfless: s.weapon != null, cover: s.cover, from: s.weapon == null && s }, emit);
    return false;
  });
  m.saws = m.saws.filter(s => {
    s.t += dt; s.x += s.vx * dt; s.z += s.vz * dt;
    if (s.y !== undefined) s.y = here.ground(s.x, s.z, s.y + .8); // folgt dem Gelände
    for (const f of m.fighters) if (f.alive && !s.hit[f.id] && Math.abs(f.y - (s.y ?? 0)) < .85 && Math.hypot(f.x - s.x, f.z - s.z) < 1.15) {
      s.hit[f.id] = 1;
      hurt(m, f, 92, -1, { weapon: 'saws', kx: s.vx * .6, kz: s.vz * .6, ky: 4, gore: 1.3, from: { x: s.x - s.vx, z: s.z - s.vz } }, emit);
    }
    const mid = m.event?.area ?? { x: 0, z: 0, r: R };
    return s.t < 1 || Math.hypot(s.x - mid.x, s.z - mid.z) < mid.r + 1.5;
  });
}
