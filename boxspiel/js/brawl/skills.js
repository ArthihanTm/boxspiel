// Angriffe, Fähigkeiten und Ultimates aller Waffen.
import { WEAPONS } from './weapons.js';
import { aimAt, attackOf, blast, enemies, hurt, melee, put, size, SPIN, R, BLOCKS } from './sim.js';

const weaponOf = f => WEAPONS[f.weapon].id;
const pizza = { speed: 16, dmg: 18, life: 1.5, back: 17, pierce: true, r: .35, gore: 1 };
const bone = { speed: 30, dmg: 10, life: .32, r: .14, gore: 1 };

function shoot(m, f, kind, dir, { speed, up = 0, ...o }) {
  put(m, 'shots', { kind, by: f.id, weapon: f.weapon, x: f.x + dir.x * .7, y: f.y + 1.25 * size(f), z: f.z + dir.z * .7,
    vx: dir.x * speed, vy: dir.y * speed + up, vz: dir.z * speed, t: 0, r: .3, hit: {}, ...o });
}
const rotate = (d, a, up = 0) => ({ x: d.x * Math.cos(a) + d.z * Math.sin(a), y: d.y + up, z: d.z * Math.cos(a) - d.x * Math.sin(a) });
function bones(m, f, dir, n, o) {
  for (let i = 0; i < n; i++) shoot(m, f, 'bone', rotate(dir, (m.rng() - .5) * .34, (m.rng() - .5) * .16), { ...bone, ...o });
}

// Strahl: trifft den Ersten oder alle bis zum nächsten Pfeiler. Gibt die Länge zurück.
function ray(m, f, dir, range, dmg, width, pierce, emit) {
  const ox = f.x, oy = f.y + 1.25 * size(f), oz = f.z;
  let end = range;
  for (let d = 1; d < range; d += .25) {
    const x = ox + dir.x * d, y = oy + dir.y * d, z = oz + dir.z * d;
    if (y < 0 || Math.hypot(x, z) > R || BLOCKS.some(b => y < b.h && Math.hypot(x - b.x, z - b.z) < b.r)) { end = d; break; }
  }
  const hits = [];
  for (const e of enemies(m, f)) {
    const dx = e.x - ox, dy = e.y + size(e) - oy, dz = e.z - oz, t = dx * dir.x + dy * dir.y + dz * dir.z;
    if (t < 0 || t > end + .3) continue;
    if (Math.hypot(dx - dir.x * t, dz - dir.z * t) < width + .42 * size(e) && Math.abs(dy - dir.y * t) < size(e) + width) hits.push([t, e]);
  }
  hits.sort((a, b) => a[0] - b[0]);
  for (const [t, e] of pierce ? hits : hits.slice(0, 1)) {
    hurt(m, e, dmg, f.id, { weapon: f.weapon, gore: .9, far: true, kx: dir.x * 2, kz: dir.z * 2 }, emit);
    if (!pierce) end = t;
  }
  return end;
}

export function fire(m, f, emit) {
  const a = attackOf(f);
  if (a.kind === 'melee' || a.kind === 'cone') { melee(m, f, a, emit); return; }
  const dir = aimAt(m, f, a.range);
  if (a.kind === 'ray') {
    const d = ray(m, f, dir, a.range, a.dmg, .1, false, emit);
    emit('ray', { who: f.id, x: dir.x, y: dir.y, z: dir.z, d });
  } else if (a.shot === 'pizza') shoot(m, f, 'pizza', dir, pizza);
  else if (a.shot === 'duck') shoot(m, f, 'duck', dir, { speed: 13, up: 3, dmg: a.dmg, life: 1.5, grav: 13, bounce: true, boom: 2.6, r: .35, gore: a.gore });
  else bones(m, f, dir, a.pellets);
}

function ahead(f, d) {
  const x = f.x + Math.sin(f.yaw) * d, z = f.z + Math.cos(f.yaw) * d, k = Math.min(1, (R - 1) / (Math.hypot(x, z) || 1));
  return { x: x * k, z: z * k };
}
const onTarget = (m, f, range, d) => { const { target } = aimAt(m, f, range, .5); return target ? { x: target.x, z: target.z } : ahead(f, d); };
const channel = (f, kind, time, o = {}) => { f.ch = { kind, t: 0, time, next: 0, hit: {}, ...o }; };
const cast = (f, time) => { f.act = { kind: 'cast', t: 0, time }; };
function wave(m, f, r, dmg, knock, o, emit) {
  emit('boom', { kind: 'wave', x: f.x, y: f.y, z: f.z, r });
  blast(m, f, r, dmg, knock, f.id, { weapon: f.weapon, selfless: true, gore: .5, ...o }, emit);
}

export function useAbility(m, f, emit) {
  switch (weaponOf(f)) {
    case 'saw': channel(f, 'rush', .65, { speed: 14, every: .1, dmg: 16 }); break;
    case 'machete': channel(f, 'rush', .26, { speed: 24, every: 0, dmg: 48 }); f.safe = .22; break;
    case 'axe': shoot(m, f, 'axe', aimAt(m, f, 16), { speed: 20, dmg: 62, life: 1.5, back: 22, pierce: true, r: .5, gore: 1.2 }); cast(f, .35); break;
    case 'hook': shoot(m, f, 'hook', aimAt(m, f, 15), { speed: 30, dmg: 22, life: .5, pull: true, r: .4, gore: .7 }); cast(f, .4); break;
    case 'hammer': cast(f, .45); wave(m, f, 4, 28, 4, { lift: 9, stun: .4 }, emit); break;
    case 'laser': cast(f, .3); wave(m, f, 4.6, 18, 15, { lift: 4, stun: .9 }, emit); break;
    case 'flame': put(m, 'zones', { kind: 'fire', by: f.id, weapon: f.weapon, ...ahead(f, 4), r: 2.7, t: 0, time: 5, dps: 28 }); cast(f, .3); break;
    case 'pizza': { const d = aimAt(m, f, 12); for (const a of [-.4, -.2, 0, .2, .4]) shoot(m, f, 'pizza', rotate(d, a), pizza); cast(f, .35); break; }
    case 'duck': put(m, 'zones', { kind: 'hole', by: f.id, weapon: f.weapon, ...onTarget(m, f, 11, 7), r: 5.2, t: 0, time: 2.3, dps: 20 }); cast(f, .35); break;
    case 'bone':
      bones(m, f, aimAt(m, f, 8), 11);
      Object.assign(f, { vx: -Math.sin(f.yaw) * 13, vz: -Math.cos(f.yaw) * 13, vy: 6.5, air: true, slide: .5 });
      cast(f, .35);
  }
}

export function useUltimate(m, f) {
  switch (weaponOf(f)) {
    case 'saw': channel(f, 'spin', 4); break;
    case 'axe': channel(f, 'leap', 3); Object.assign(f, { vx: Math.sin(f.yaw) * 8, vz: Math.cos(f.yaw) * 8, vy: 10, air: true, slide: 1.2 }); break;
    case 'machete': channel(f, 'blades', 2.4); break;
    case 'hammer': f.giant = 5.5; f.hp = Math.min(100, f.hp + 20); break;
    case 'hook': channel(f, 'whirl', 2.8); break;
    case 'flame': channel(f, 'inferno', 1.7); break;
    case 'laser': channel(f, 'beam', 2.7); break;
    case 'pizza': channel(f, 'swarm', 1.8); break;
    case 'bone': channel(f, 'gatling', 3); break;
    case 'duck': put(m, 'strikes', { kind: 'duck', ...onTarget(m, f, 16, 8), r: 5.6, t: 0, time: 1.3, dmg: 170, by: f.id }); cast(f, .5);
  }
}

export function stepChannel(m, f, dt, emit) {
  const c = f.ch;
  c.t += dt; c.next -= dt;
  const pulse = every => { if (c.next > 0) return false; c.next += every; return true; };
  const ring = (range, dmg) => melee(m, f, { range, arc: 4, dmg, knock: 1, gore: 1 }, emit);
  switch (c.kind) {
    case 'rush':
      if (!c.every || pulse(c.every)) melee(m, f, { range: 2.1, arc: 1.3, dmg: c.dmg, knock: 2, gore: 1.1 }, emit, c.every ? null : c.hit);
      break;
    case 'spin': if (pulse(.12)) ring(2.9, 21); break;
    case 'whirl':
      for (const e of enemies(m, f)) {
        const dx = f.x - e.x, dz = f.z - e.z, d = Math.hypot(dx, dz);
        if (d < 8.5 && d > 1.3) { e.vx += dx / d * 85 * dt; e.vz += dz / d * 85 * dt; }
      }
      if (pulse(.15)) ring(3, 19);
      break;
    case 'leap':
      if (c.landed) {
        f.ch = null;
        emit('boom', { kind: 'quake', x: f.x, y: f.y, z: f.z, r: 6.2 });
        blast(m, f, 6.2, 115, 9, f.id, { weapon: f.weapon, selfless: true, lift: 8 }, emit);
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
        if (Math.hypot(x, z) < R) put(m, 'zones', { kind: 'fire', by: f.id, weapon: f.weapon, x, z, r: 1.7, t: 0, time: 2.8, dps: 45 });
      }
    } break;
    case 'beam': if (pulse(.1)) { const d = aimAt(m, f, 24, .08); Object.assign(c, { x: d.x, y: d.y, z: d.z, d: ray(m, f, d, 26, 14, .5, true, emit) }); } break;
    case 'swarm': if (pulse(.18)) {
      const a = f.yaw + (m.rng() - .5) * 3;
      shoot(m, f, 'pizza', { x: Math.sin(a), y: .5, z: Math.cos(a) }, { speed: 10, dmg: 30, life: 4, r: .35, gore: 1, home: 14 });
    } break;
    case 'gatling': if (pulse(.055)) { bones(m, f, aimAt(m, f, 18, .1), 1, { life: .7 }); emit('attack', { who: f.id, weapon: f.weapon }); }
  }
  if (c.t >= c.time) f.ch = null;
}
