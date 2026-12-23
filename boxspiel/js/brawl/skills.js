// Angriffe, Fähigkeiten und Ultimates aller Waffen.
import { WEAPONS } from './weapons.js';
import { here } from './place.js';
import { aimAt, attackOf, crowd, untouchable, blast, enemies, hurt, level, melee, put, size, SPIN, R, BLOCKS, full } from './sim.js';
import { fireNew, abilityNew, ultimateNew, channelNew } from './arsenal-skills.js';
import { abilityCircus, fireCircus, lift, ultimateCircus } from './circus-skills.js';
import { abilityGadget, fireGadget, ultimateGadget, veiled } from './gadget-skills.js';
import { abilityWorks, batter, fireWorks, ultimateWorks, wallHit } from './works-skills.js';
import { abilityLarder, channelLarder, fireLarder, skew, ultimateLarder } from './larder-skills.js';

const weaponOf = f => WEAPONS[f.weapon].id;
const pizza = { speed: 16, dmg: 18, life: 1.5, back: 17, pierce: true, r: .35, gore: 1 };
// Geschosse der normalen Angriffe
const SHOTS = {
  duck: { speed: 13, up: 3, life: 1.5, grav: 13, bounce: true, boom: 2.6, r: .35 },
  note: { speed: 19, life: .62, r: .5, pierce: true },
  gnome: { speed: 15, up: 3.2, life: 2, grav: 12, boom: 2.5, r: .35 },
};
const bee = { speed: 10, life: 2, r: .22, home: 11.5, gore: .4 };
const bone = { speed: 30, dmg: 10, life: .32, r: .14, gore: 1 };

// Auf der Insel zielt jeder Mensch selbst. Dort beginnt der Schuss genau im Auge der Kamera (view.js),
// so liegt er auf jede Entfernung unter dem Fadenkreuz. Den Strahl selbst malt view.js ab dem Lauf.
export const EYE = 1.62, FRONT = .12; // Augenhöhe und wie weit das Auge vor der Körpermitte sitzt
const free = f => here.royale && !f.bot;
export const muzzle = f => (free(f) ? (f.lost & 12) === 12 ? .75 : EYE : 1.25) * size(f) + lift(f);
export const origin = f => { const k = free(f) ? FRONT : 0; return { x: f.x + Math.sin(f.yaw) * k, y: f.y + muzzle(f), z: f.z + Math.cos(f.yaw) * k }; };
export function shoot(m, f, kind, dir, set) {
  const { speed, up: lift = 0, ...o } = here.sling ? here.sling(kind, set) : set, own = free(f), up = own ? 0 : lift, at = origin(f); // wer selbst zielt, wirft genau aufs Fadenkreuz
  put(m, 'shots', { kind, by: f.id, weapon: f.weapon, x: at.x + dir.x * .7, y: at.y + (own ? dir.y * .7 : 0), z: at.z + dir.z * .7,
    vx: dir.x * speed, vy: dir.y * speed + up, vz: dir.z * speed, t: 0, r: .3, hit: {}, ...o, ...(f.miss && o.home ? { home: 0 } : {}) });
}
export const rotate = (d, a, up = 0) => ({ x: d.x * Math.cos(a) + d.z * Math.sin(a), y: d.y + up, z: d.z * Math.cos(a) - d.x * Math.sin(a) });
function bones(m, f, dir, n, o) {
  for (let i = 0; i < n; i++) shoot(m, f, 'bone', rotate(dir, (m.rng() - .5) * .34, (m.rng() - .5) * .16), { ...bone, ...o });
}

// Strahl: trifft den Ersten oder alle bis zum nächsten Pfeiler. Gibt die Länge zurück.
// dmg ist eine Zahl oder eine Funktion der Entfernung, extra geht an hurt()
function ray(m, f, dir, range, dmg, width, pierce, emit, struck, extra) {
  const then = m.past?.look(m, f), { x: ox, y: oy, z: oz } = origin(then ? { ...f, ...then.self } : f); // online: was der Schütze gesehen hat (js/royale/lag.js)
  let end = range, built = null;
  for (let d = here.royale ? .25 : 1; d < range; d += .25) {
    const x = ox + dir.x * d, y = oy + dir.y * d, z = oz + dir.z * d;
    if (here.arena && y < 0 || here.solid(x, y, z)) { end = d; if (m.walls) built = wallHit(m, x, y, z); break; }
  }
  const hits = [];
  for (const e of enemies(m, f)) {
    const p = then?.of(e) ?? e, dx = p.x - ox, dy = p.y + size(e) - oy, dz = p.z - oz, t = dx * dir.x + dy * dir.y + dz * dir.z;
    if (t < 0 || t > end + .3) continue;
    if (Math.hypot(dx - dir.x * t, dz - dir.z * t) < width + .42 * size(e) && Math.abs(dy - dir.y * t) < size(e) + width) hits.push([t, e]);
  }
  hits.sort((a, b) => a[0] - b[0]);
  if (built && (pierce || !hits.length)) batter(m, built, typeof dmg === 'function' ? dmg(end) : dmg, f.weapon, emit);
  for (const [t, e] of pierce ? hits : hits.slice(0, 1)) {
    if (then?.of(e)?.safe) { emit('evade', { who: e.id, by: f.id }); if (!pierce) end = t; continue; } // rollte im Bild des Schützen
    hurt(m, e, typeof dmg === 'function' ? dmg(t) : here.falloff ? dmg * here.falloff(t, range) : dmg, f.id, { weapon: f.weapon, gore: .9, far: true, kx: dir.x * 2, kz: dir.z * 2, ...extra }, emit);
    struck?.push(e); if (!pierce) end = t;
  }
  return end;
}

// Wo ein Schuss begann, gerundet fürs Netz
const start = (m, f) => { const then = m.past?.look(m, f), o = origin(then ? { ...f, ...then.self } : f); return [o.x, o.y, o.z].map(v => Math.round(v * 100) / 100); };

// Einzelner Schuss. Mit chain springt er vom Getroffenen auf Umstehende über.
export function shot(m, f, dir, range, dmg, emit, chain = 0, extra) {
  const struck = [], d = ray(m, f, dir, range, dmg, .1, false, emit, struck, extra);
  emit('ray', { who: f.id, x: dir.x, y: dir.y, z: dir.z, d, ...(here.royale && { from: start(m, f) }) });
  for (let from = struck[0]; from && chain--;) {
    const gap = e => Math.hypot(e.x - from.x, e.z - from.z), next = enemies(m, f).filter(e => !struck.includes(e) && gap(e) < 7).sort((a, b) => gap(a) - gap(b))[0];
    if (!next) break;
    emit('arc', { from: from.id, to: next.id });
    hurt(m, next, dmg * .8, f.id, { weapon: f.weapon, gore: .4, far: true }, emit);
    struck.push(from = next);
  }
}

export function fire(m, f, emit) {
  const a = attackOf(f);
  // Auf der Insel: Nahkämpfer springen beim Schlag nach vorn, Hausgeräte fliegen
  if (here.arms) {
    const t = here.arms[f.weapon].toss;
    if (t) { const { shot: kind, count = 1, fan = 0, ...o } = t, d = aimAt(m, f, a.range); for (let i = 0; i < count; i++) shoot(m, f, kind, rotate(d, (i - (count - 1) / 2) * fan), { ...o, dmg: a.dmg, gore: a.gore }); return; }
    if (a.kind === 'melee' && !a.loop && !a.plant && !f.air && f.vx * Math.sin(f.yaw) + f.vz * Math.cos(f.yaw) > 1) { f.vx += Math.sin(f.yaw) * here.lunge; f.vz += Math.cos(f.yaw) * here.lunge; f.slide = Math.max(f.slide, .14); }
  }
  if (fireNew(m, f, a, emit) || fireLarder(m, f, a, emit) || fireCircus(m, f, a, emit) || fireGadget(m, f, a, emit) || fireWorks(m, f, a, emit)) return;
  if (a.kind === 'melee' || a.kind === 'cone') { melee(m, f, a, emit); return; }
  const dir = aimAt(m, f, a.range);
  if (a.kind === 'ray') {
    shot(m, f, a.spread ? rotate(dir, (m.rng() - .5) * a.spread, (m.rng() - .5) * a.spread * .6) : dir, a.range, a.dmg, emit, a.chain);
  } else if (a.shot === 'pizza') shoot(m, f, 'pizza', dir, pizza);
  else if (a.shot === 'bee') for (let i = 0; i < a.pellets; i++) shoot(m, f, 'bee', rotate(dir, (i - 1) * .35, free(f) ? 0 : .12), { ...bee, dmg: a.dmg });
  else if (SHOTS[a.shot]) shoot(m, f, a.shot, dir, { ...SHOTS[a.shot], dmg: a.dmg, gore: a.gore });
  else bones(m, f, dir, a.pellets);
}

export function ahead(f, d) {
  return here.clamp(f.x + Math.sin(f.yaw) * d, f.z + Math.cos(f.yaw) * d, 1, f.y);
}
export const onTarget = (m, f, range, d) => { const { target } = aimAt(m, f, range, .5); return target ? { x: target.x, z: target.z } : ahead(f, d); };
export const channel = (f, kind, time, o = {}) => { f.ch = { kind, t: 0, time, next: 0, hit: {}, ...o }; };
export const cast = (f, time) => { f.act = { kind: 'cast', t: 0, time }; };
export function wave(m, f, r, dmg, knock, o, emit) {
  emit('boom', { kind: 'wave', x: f.x, y: f.y, z: f.z, r });
  blast(m, f, r, dmg, knock, f.id, { weapon: f.weapon, selfless: true, gore: .5, ...o }, emit);
}

export function useAbility(m, f, emit) {
  if (abilityNew(m, f, emit) || abilityLarder(m, f, emit) || abilityCircus(m, f, emit) || abilityGadget(m, f, emit) || abilityWorks(m, f, emit)) return;
  switch (weaponOf(f)) {
    case 'saw': channel(f, 'rush', .65, { speed: 14, every: .1, dmg: 16 }); break;
    case 'machete': channel(f, 'rush', .26, { speed: 24, every: 0, dmg: 48 }); f.safe = .22; break;
    case 'axe': shoot(m, f, 'axe', aimAt(m, f, 16), { speed: 20, dmg: 58, life: 1.5, back: 22, pierce: true, r: .5, gore: 1.2 }); cast(f, .35); break;
    case 'hook': shoot(m, f, 'hook', aimAt(m, f, 15), { speed: 30, dmg: 22, life: .5, pull: true, r: .4, gore: .7 }); cast(f, .4); break;
    case 'hammer': cast(f, .45); wave(m, f, 4, 28, 4, { lift: 9, stun: .4 }, emit); break;
    case 'laser': cast(f, .3); wave(m, f, 4.6, 18, 15, { lift: 4, stun: .9 }, emit); break;
    case 'flame': put(m, 'zones', { kind: 'fire', by: f.id, weapon: f.weapon, ...ahead(f, 4), r: 2.7, t: 0, time: 5, dps: 28 }); cast(f, .3); break;
    case 'pizza': { const d = aimAt(m, f, 12); for (const a of [-.4, -.2, 0, .2, .4]) shoot(m, f, 'pizza', rotate(d, a), pizza); cast(f, .35); break; }
    case 'duck': put(m, 'zones', { kind: 'hole', by: f.id, weapon: f.weapon, ...onTarget(m, f, 11, 7), r: 5.2, t: 0, time: 2.3, dps: 20 }); cast(f, .35); break;
    case 'wood': cast(f, .4); emit('boom', { kind: 'wave', x: f.x, y: f.y + .6, z: f.z, r: 3.1 }); melee(m, f, { range: 3.1, arc: 4, dmg: 45, knock: 8, gore: 1 }, emit); break;
    case 'pistol': channel(f, 'fan', .48); break;
    case 'shield': channel(f, 'guard', 1.8); break;
    case 'pan': shoot(m, f, 'egg', aimAt(m, f, 11), { speed: 15, up: 2.6, grav: 10, dmg: 34, life: 1.6, boom: 2.4, r: .35, gore: .3, burn: 2 }); cast(f, .35); break;
    case 'nailer': shoot(m, f, 'nail', aimAt(m, f, 16), { speed: 27, dmg: 30, life: .7, r: .3, gore: .8, stun: 1.2 }); cast(f, .35); break;
    case 'bees': put(m, 'zones', { kind: 'honey', by: f.id, weapon: f.weapon, ...onTarget(m, f, 10, 5), r: 3.2, t: 0, time: 5, dps: 14 }); cast(f, .3); break;
    case 'guitar': channel(f, 'leap', 2, { r: 3.8, dmg: 58 }); Object.assign(f, { vx: Math.sin(f.yaw) * 10, vz: Math.cos(f.yaw) * 10, vy: 7, air: true, slide: .8 }); break;
    case 'tesla': shoot(m, f, 'orb', aimAt(m, f, 14), { speed: 5.5, dmg: 13, life: 2.6, r: 1, gore: .4, pierce: true, again: .28 }); cast(f, .35); break;
    case 'gnome': for (const a of [-.6, 0, .6]) { const x = f.x + Math.sin(f.yaw + a) * 3, z = f.z + Math.cos(f.yaw + a) * 3; if (here.inside(x, z, .5)) put(m, 'zones', { kind: 'mine', by: f.id, weapon: f.weapon, x, z, r: 2.4, t: 0, time: 14, dps: 0, dmg: 60 }); } cast(f, .35); break;
    case 'lance': channel(f, 'rush', .7, { speed: 17, every: 0, dmg: 56 }); break;
    case 'bone':
      bones(m, f, aimAt(m, f, 8), 8);
      Object.assign(f, { vx: -Math.sin(f.yaw) * 13, vz: -Math.cos(f.yaw) * 13, vy: 6.5, air: true, slide: .5 });
      cast(f, .35);
  }
}

export function useUltimate(m, f, emit) {
  if (ultimateNew(m, f, emit) || ultimateLarder(m, f, emit) || ultimateCircus(m, f, emit) || ultimateGadget(m, f, emit) || ultimateWorks(m, f, emit)) return;
  switch (weaponOf(f)) {
    case 'saw': channel(f, 'spin', 4); break;
    case 'axe': channel(f, 'leap', 3); Object.assign(f, { vx: Math.sin(f.yaw) * 8, vz: Math.cos(f.yaw) * 8, vy: 10, air: true, slide: 1.2 }); break;
    case 'machete': channel(f, 'blades', 2.4); break;
    case 'hammer': f.giant = 5.5; f.hp = Math.min(full(f), f.hp + 40); break;
    case 'hook': channel(f, 'whirl', 2.8); break;
    case 'flame': channel(f, 'inferno', 1.7); break;
    case 'laser': channel(f, 'beam', 2.7); break;
    case 'pizza': channel(f, 'swarm', 1.8); break;
    case 'bone': channel(f, 'gatling', 3); break;
    case 'wood': f.rage = 6; f.hp = Math.min(full(f), f.hp + 50); break;
    case 'pistol': channel(f, 'deadeye', 2.1); break;
    case 'shield': channel(f, 'bounce', .5); shoot(m, f, 'shield', aimAt(m, f, 16), { speed: 15, dmg: 46, life: 4, r: .5, gore: 1, home: 19, pierce: true, chain: 7, again: .4 }); break;
    case 'pan': wave(m, f, 8.5, 76, 6, { stun: 1.8, lift: 3 }, emit); cast(f, .5); break;
    case 'nailer': channel(f, 'spikes', 2.2); break;
    case 'bees': channel(f, 'hive', 2); break;
    case 'guitar': channel(f, 'solo', 3.1); break;
    case 'tesla': channel(f, 'thunder', 2.6); break;
    case 'gnome': channel(f, 'revolt', 1.7); break;
    case 'lance': channel(f, 'beam', 2.7, { rainbow: true }); break;
    case 'duck': put(m, 'strikes', { kind: 'duck', ...onTarget(m, f, 16, 8), r: 5.6, t: 0, time: 1.3, dmg: 170, by: f.id, weapon: f.weapon }); cast(f, .5);
  }
}

export function stepChannel(m, f, dt, emit) {
  const c = f.ch;
  c.t += dt; c.next -= dt;
  const pulse = every => { if (c.next > 0) return false; c.next += every; return true; };
  const ring = (range, dmg) => melee(m, f, { range, arc: 4, dmg, knock: 1, gore: 1 }, emit);
  switch (c.kind) {
    case 'rush':
      if (!c.every || pulse(c.every)) melee(m, f, { range: 2.1, arc: c.dir === undefined ? 1.3 : 4, dmg: c.dmg, knock: c.knock ?? 2, gore: 1.1 }, emit, c.every ? null : c.hit);
      break;
    case 'spin': if (pulse(.12)) ring(2.9, 21); break;
    case 'whirl':
      for (const e of enemies(m, f)) {
        const dx = f.x - e.x, dz = f.z - e.z, d = Math.hypot(dx, dz);
        if (d < 8.5 && d > 1.3 && level(e, f)) { e.vx += dx / d * 85 * dt; e.vz += dz / d * 85 * dt; }
      }
      if (pulse(.15)) ring(3, 19);
      break;
    case 'leap':
      if (c.landed) {
        f.ch = null;
        const r = c.r ?? 6.2;
        emit('boom', { kind: c.r ? 'wave' : 'quake', x: f.x, y: f.y, z: f.z, r });
        blast(m, f, r, c.dmg ?? 115, 9, f.id, { weapon: f.weapon, selfless: true, lift: 8 }, emit);
        return;
      }
      break;
    case 'blades': if (pulse(.22)) for (let i = 0; i < 6; i++) {
      const a = i / 6 * SPIN + c.t * 1.7;
      shoot(m, f, 'blade', { x: Math.sin(a), y: 0, z: Math.cos(a) }, { speed: 17, dmg: 32, life: .7, r: .35, gore: 1, pierce: true });
    } break;
    case 'inferno': if (pulse(.5)) {
      const k = Math.round(c.t / .5), n = 4 + k * 4, r = 2.4 + k * 2.6;
      for (let i = 0; i < n; i++) {
        const a = i / n * SPIN, x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r;
        if (here.inside(x, z)) put(m, 'zones', { kind: 'fire', by: f.id, weapon: f.weapon, x, z, r: 1.7, t: 0, time: 2.8, dps: 45 });
      }
    } break;
    case 'beam': if (pulse(.1)) { const d = aimAt(m, f, 24, .08); Object.assign(c, { x: d.x, y: d.y, z: d.z, d: ray(m, f, d, 26, 14, .5, true, emit) }); } break;
    case 'swarm': if (pulse(.18)) {
      const a = f.yaw + (m.rng() - .5) * 3;
      shoot(m, f, 'pizza', { x: Math.sin(a), y: .5, z: Math.cos(a) }, { speed: 10, dmg: 30, life: 4, r: .35, gore: 1, home: 14 });
    } break;
    case 'fan': if (pulse(.08)) { shot(m, f, rotate(aimAt(m, f, 20), (m.rng() - .5) * .09, (m.rng() - .5) * .04), 14, 14, emit); emit('attack', { who: f.id, weapon: f.weapon }); } break;
    case 'deadeye': if (pulse(.3)) {
      if (here.royale && !f.bot) { shot(m, f, aimAt(m, f, 60), 60, 52, emit); emit('attack', { who: f.id, weapon: f.weapon }); break; } // selbst zielen, dafür mehr Schaden
      const far = e => Math.hypot(e.x - f.x, e.z - f.z), e = enemies(m, f).filter(e => !untouchable(e) && !veiled(m, f, e)).sort((a, b) => far(a) - far(b))[0];
      if (!e) break;
      const x = e.x - f.x, y = e.y + 1 - f.y - 1.25 * size(f), z = e.z - f.z, d = Math.hypot(x, y, z) || 1, dir = { x: x / d, y: y / d, z: z / d };
      shot(m, f, f.miss ? skew(m, dir) : dir, 24, 40, emit); emit('attack', { who: f.id, weapon: f.weapon });
    } break;
    case 'spikes': if (pulse(.16)) for (let i = 0; i < 9; i++) {
      const a = i / 9 * SPIN + c.t * 2.3;
      shoot(m, f, 'nail', { x: Math.sin(a), y: 0, z: Math.cos(a) }, { speed: 22, dmg: 20, life: .45, r: .25, gore: .6 });
    } break;
    case 'hive': if (pulse(.1)) { const a = m.rng() * SPIN; shoot(m, f, 'bee', { x: Math.sin(a), y: .5, z: Math.cos(a) }, { ...bee, dmg: 13, life: 4 }); } break;
    case 'solo': if (pulse(.42)) wave(m, f, 6.4, 24, 3, { stun: .3, lift: 2 }, emit); break;
    case 'thunder': if (pulse(.5)) for (const e of crowd(m, f)) put(m, 'strikes', { kind: 'bolt', x: e.x + e.vx * .35, z: e.z + e.vz * .35, r: 1.9, t: 0, time: .6, dmg: 72, by: f.id, weapon: f.weapon }); break;
    case 'revolt': if (pulse(.12)) { const a = m.rng() * SPIN; shoot(m, f, 'gnome', { x: Math.sin(a), y: .3, z: Math.cos(a) }, { speed: 7, dmg: 36, life: 4, r: .35, gore: .9, boom: 2.1, home: 8.5 }); } break;
    case 'gatling': if (pulse(.055)) { bones(m, f, aimAt(m, f, 18, .1), 1, { life: .7 }); emit('attack', { who: f.id, weapon: f.weapon }); }
  }
  channelNew(m, f, c, pulse, dt, emit); channelLarder(m, f, c, pulse, dt, emit);
  if (c.t >= c.time) f.ch = null;
}
