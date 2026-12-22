// Dritte Waffenlieferung. Die meisten dieser Waffen haben statt einer Fähigkeit eine Wirkung, die von selbst läuft (abi.passive).
import { here } from './place.js';
import { WEAPONS, indexOf } from './weapons.js';
import { above, aimAt, blast, crowd, enemies, full, groundAt, hurt, melee, powerOf, put, wound, SPIN, R } from './sim.js';
import { ahead, cast, channel, rotate, shoot } from './skills.js';
import { curse } from './arsenal-skills.js';

const idOf = f => WEAPONS[f.weapon].id, gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Punkt bis kurz vor den Rand des Kampfplatzes zurückholen
const inside = (x, z, margin = 1) => here.clamp(x, z, margin);
export const FREEZE = 4, ORBIT = 5, VENOM = 6, COPY = .3; // Treffer bis zum Einfrieren, kreisende Teile, Giftstapel, Anteil des Spiegelbilds
const THAW = 2.5; // so lange nach dem Auftauen friert niemand wieder ein

// --- Angriffe ---
export function fireLarder(m, f, a, emit) {
  switch (idOf(f)) {
    case 'icecream': shoot(m, f, 'scoop', aimAt(m, f, a.range), { speed: 18, up: 1, grav: 5, dmg: a.dmg, life: 1, r: .34, gore: a.gore }); return true;
    case 'snow': shoot(m, f, 'snow', aimAt(m, f, a.range), { speed: 15, up: .8, grav: 2.2, dmg: a.dmg, life: 1.25, r: .24, gore: a.gore, knock: 4, grow: .5, more: a.dmg * 1.6 }); return true;
    case 'blowgun': shoot(m, f, 'dart', aimAt(m, f, a.range), { speed: 32, dmg: a.dmg, life: .55, r: .2, gore: a.gore, knock: .5 }); return true;
    case 'zombie': case 'magnet': case 'mirror': case 'baguette': case 'cactus': case 'roo': case 'jack': melee(m, f, a, emit); return true;
  }
  return false;
}

export function abilityLarder(m, f, emit) {
  switch (idOf(f)) {
    case 'baguette': cast(f, .5); f.hp = Math.min(full(f), f.hp + 40); emit('snack', { who: f.id }); break;
    case 'cactus': cast(f, .35); for (let i = 0; i < 14; i++) { const a = f.yaw + i / 14 * SPIN; shoot(m, f, 'needle', { x: Math.sin(a), y: 0, z: Math.cos(a) }, { speed: 21, dmg: 24, life: .5, r: .28, gore: .5 }); } break;
    case 'jack': {
      const mine = m.zones.filter(z => z.kind === 'box' && z.by === f.id && !z.pop); if (mine.length > 2) m.zones.splice(m.zones.indexOf(mine[0]), 1);
      put(m, 'zones', { kind: 'box', by: f.id, weapon: f.weapon, ...ahead(f, 1.6), r: 1.5, t: 0, time: 16, dmg: 52 }); cast(f, .35); break;
    }
    case 'roo': channel(f, 'pouch', 2); f.bleed = f.burn = 0; break;
    default: return false;
  }
  return true;
}

export function ultimateLarder(m, f, emit) {
  switch (idOf(f)) {
    case 'baguette': channel(f, 'bakery', 2.8); break;
    case 'cactus': { // einer vor jedem Gegner, der Rest verteilt sich über die Arena
      const spots = crowd(m, f).map(e => ({ x: e.x + e.vx * .25, z: e.z + e.vz * .25 }));
      for (let i = 0; spots.length < 12; i++) { const a = i * 2.4 + m.rng(), r = 3.5 + i / 12 * 11; spots.push(here.arena ? { x: Math.sin(a) * r, z: Math.cos(a) * r } : { x: f.x + Math.sin(a) * r, z: f.z + Math.cos(a) * r }); }
      for (const s of spots) put(m, 'zones', { kind: 'cactus', by: f.id, weapon: f.weapon, ...inside(s.x, s.z), r: 1.5, t: 0, time: 7, hit: {} });
      cast(f, .5); break;
    }
    case 'jack': { // sechs Kisten, reihum bei den Gegnern
      const foes = crowd(m, f).sort((a, b) => gap(a, f) - gap(b, f));
      for (let i = 0; i < 6; i++) {
        const e = foes[i % (foes.length || 1)], n = Math.floor(i / (foes.length || 1)), a = i * 2.1, at = e ? { x: e.x + e.vx * .4 * n + Math.sin(a) * n * .5, z: e.z + e.vz * .4 * n + Math.cos(a) * n * .5 } : ahead(f, 4);
        put(m, 'zones', { kind: 'box', by: f.id, weapon: f.weapon, ...inside(at.x, at.z), r: 2.3, t: 0, time: 3, pop: .75 + n * .3, dmg: 78 });
      }
      cast(f, .5); break;
    }
    case 'roo': channel(f, 'uppercut', .7); break;
    case 'icecream': channel(f, 'rush', 2.8, { speed: 14.5, every: .2, dmg: 30, dir: f.yaw, truck: true, knock: 9 }); break;
    case 'snow': channel(f, 'avalanche', 1.5, { dir: f.yaw }); break;
    case 'magnet': { // alles auf einmal weg, was kreist, plus alles, was in der Arena herumliegt
      const n = 9 + (f.orbit ?? 0) * 2; f.orbit = undefined;
      for (let i = 0; i < n; i++) { const a = i / n * SPIN; shoot(m, f, 'meat', { x: Math.sin(a), y: .25, z: Math.cos(a) }, { speed: 13, dmg: 25, life: 2.6, r: .34, gore: 1.2, home: 16, knock: 3 }); }
      emit('boom', { kind: 'wave', x: f.x, y: f.y, z: f.z, r: 4 }); cast(f, .5); break;
    }
    case 'zombie': for (let i = 0; i < 6; i++) { const a = i / 6 * SPIN + .5; rise(m, f, inside(f.x + Math.sin(a) * 2.2, f.z + Math.cos(a) * 2.2), i % 4, 6.5); } emit('boom', { kind: 'wave', x: f.x, y: f.y, z: f.z, r: 4 }); cast(f, .5); break;
    case 'mirror': f.mirrors = 6; f.glint = .2; cast(f, .4); break;
    case 'blowgun': shoot(m, f, 'spore', aimAt(m, f, 18), { speed: 22, dmg: 34, life: .85, r: .4, gore: .2, boom: 4.2, curse: { miss: 5 } }); cast(f, .4); break;
    default: return false;
  }
  return true;
}

export function channelLarder(m, f, c, pulse, dt, emit) {
  switch (c.kind) {
    case 'bakery': if (pulse(.14)) {
      const foes = crowd(m, f), e = foes.length && m.rng() < .75 ? foes[Math.floor(m.rng() * foes.length)] : null, a = m.rng() * SPIN, r = e ? m.rng() * 1.2 : Math.sqrt(m.rng()) * 9, o = e ?? f;
      put(m, 'strikes', { kind: 'baguette', ...inside(o.x + o.vx * .5 + Math.sin(a) * r, o.z + o.vz * .5 + Math.cos(a) * r), r: 1.6, t: 0, time: .75, dmg: 52, by: f.id, weapon: f.weapon });
    } break;
    case 'avalanche': if (pulse(.3)) for (let i = -2; i <= 2; i++) { // eine ganze Wand aus Kugeln
      const s = Math.sin(c.dir), k = Math.cos(c.dir), w = i * 1.7 + (m.rng() - .5);
      shoot(m, f, 'snow', { x: s, y: 0, z: k }, { speed: 13 + m.rng() * 3, dmg: 30, life: 2, r: .75, roll: .7, grav: 10, gore: .3, pierce: true, plow: true, knock: 8, x: f.x + s * .7 - k * w, z: f.z + k * .7 + s * w });
    } break;
    case 'uppercut': {
      f.vx = Math.sin(f.yaw) * 13; f.vz = Math.cos(f.yaw) * 13;
      const e = enemies(m, f).filter(e => gap(e, f) < 1.9 && Math.abs(e.y - f.y) < 1.8).sort((a, b) => gap(a, f) - gap(b, f))[0];
      if (!e) break;
      f.ch = null; cast(f, .5); f.vx = f.vz = 0;
      if (!hurt(m, e, 60, f.id, { weapon: f.weapon, gore: .8, stun: .3 }, emit)) break;
      emit('boom', { kind: 'wave', x: e.x, y: e.y, z: e.z, r: 2.4 });
      if (e.alive && !e.giant) { Object.assign(e, { vy: 17, vx: 0, vz: 0, air: true, act: null, ch: null, drop: { by: f.id, weapon: f.weapon } }); emit('curse', { who: e.id, by: f.id, kind: 'launch' }); }
    } break;
  }
}

// --- a hat f mit seiner Waffe getroffen. Läuft bei jedem Treffer, auch aus der Ferne. ---
export function landed(m, a, f, o, dmg, emit) {
  const id = WEAPONS[o.weapon].id;
  switch (id) {
    case 'cactus': if (f.hp > 0) f.thorn = { by: a.id, weapon: o.weapon, t: 3 }; break;
    case 'blowgun': if (f.hp > 0) { f.venom = { by: a.id, weapon: o.weapon, t: 4.5, n: Math.min(VENOM, (f.venom?.n ?? 0) + (o.curse ? 2 : 1)) }; emit('venom', { who: f.id, by: a.id, n: f.venom.n }); } break;
    case 'icecream': {
      if (f.hp <= 0 || f.frozen || f.thaw || f.giant || a.ch) break;
      const n = (f.chill?.n ?? 0) + 1; f.chill = { n, t: 6 };
      if (n >= FREEZE) { f.chill = undefined; f.thaw = 1.5 + THAW; if (f.ch?.kind !== 'ritual') f.ch = null; f.act = null; curse(f, { frozen: 1.5 }, a.id, emit); }
    } break;
    case 'mirror': reflect(m, a, f, dmg / powerOf(m, o.weapon) * COPY, .22, emit); break;
  }
}
// Das Spiegelbild steht auf der anderen Seite des Opfers und schlägt kurz nach seinem Besitzer zu
function reflect(m, a, f, dmg, wait, emit, turn = 0) {
  const q = Math.atan2(f.x - a.x, f.z - a.z) + turn, at = inside(f.x + Math.sin(q) * 1.6, f.z + Math.cos(q) * 1.6, .5);
  put(m, 'zones', { kind: 'reflect', by: a.id, weapon: a.weapon, skin: a.skin, to: f.id, ...at, y: groundAt(at.x, at.z, f.y + .4), yaw: Math.atan2(f.x - at.x, f.z - at.z), t: 0, time: wait + .3, wait, dmg });
}
// Wer mit diesen Waffen tötet oder zuschaut, wie Teile fliegen
export function torn(m, f) {
  for (const a of m.fighters) if (a.alive && a !== f && idOf(a) === 'magnet' && gap(a, f) < 9) collect(a);
}
const collect = a => { a.orbit = Math.min(ORBIT, (a.orbit ?? 0) + 1); a.loose = 7; };
export function slain(m, f, a, weapon, emit) {
  if (!a?.alive || typeof weapon !== 'number') return;
  const id = WEAPONS[weapon].id;
  if (id === 'magnet' && idOf(a) === 'magnet') collect(a);
  if (id === 'zombie') { rise(m, a, f, f.skin, 5, weapon); emit('rise', { x: f.x, z: f.z }); }
}
function rise(m, f, at, skin, time, weapon = f.weapon) {
  const mine = m.shots.filter(s => s.kind === 'zombie' && s.by === f.id); if (mine.length >= 8) m.shots.splice(m.shots.indexOf(mine[0]), 1);
  put(m, 'shots', { kind: 'zombie', by: f.id, weapon, skin, x: at.x, y: .9, z: at.z, vx: 0, vy: 0, vz: 0, t: 0, life: time, r: .75, roll: .9, home: 5.6, pierce: true, again: .7, every: .7, dmg: 18, gore: .8, knock: 2, hit: Object.fromEntries(m.fighters.map(o => [o.id, 1])) });
}

// --- Jeder Schritt eines lebenden Kämpfers. Gibt true zurück, wenn er dabei stirbt. ---
export function tickLarder(m, f, dt, emit) {
  for (const k of ['thaw', 'mirrors']) if (f[k] && (f[k] -= dt) <= 0) f[k] = undefined;
  if (f.chill && (f.chill.t -= dt) <= 0) f.chill = undefined;
  // Die Stärke von Stacheln und Gift folgt der Waffe, damit tools/arena.js --tune beides angleicht
  for (const [key, dps] of [['thorn', () => 7], ['venom', v => 2.6 * v.n]]) {
    const v = f[key]; if (!v) continue;
    if ((v.t -= dt) <= 0) f[key] = undefined;
    const d = dps(v) * powerOf(m, v.weapon) * dt, hp = f.hp; wound(m, f, d, v.by, v.weapon, emit);
    // Schadenszahl alle 4 Punkte, damit man das Gift sieht, ohne dass jedes Bild eine Zahl bekommt
    v.sum = (v.sum ?? 0) + hp - f.hp; if (v.sum >= 4 || (!f[key] || !f.alive) && v.sum >= .5) { emit('dot', { who: f.id, by: v.by, dmg: Math.round(v.sum * 10) / 10, kind: key }); v.sum = 0; }
    if (!f.alive) return true;
  }
  const id = idOf(f);
  if (f.orbit) {
    if (id !== 'magnet') f.orbit = undefined;
    else {
      if ((f.loose -= dt) <= 0) { f.loose = 7; if (!--f.orbit) f.orbit = undefined; }
      if (f.orbit && (f.whip = (f.whip ?? 0) - dt) <= 0) { f.whip = .4; for (const e of enemies(m, f)) if (gap(e, f) < 2.5 && Math.abs(e.y - f.y) < 1.8) hurt(m, e, 3.2 * f.orbit, f.id, { weapon: f.weapon, gore: .2 }, emit); }
    }
  }
  if (f.mirrors) {
    if (id !== 'mirror') f.mirrors = undefined;
    else if ((f.glint -= dt) <= 0) { // drei Spiegelbilder teilen sich die Nächsten
      f.glint = .9; const foes = enemies(m, f).filter(e => gap(e, f) < 12).sort((a, b) => gap(a, f) - gap(b, f));
      if (foes.length) for (let i = 0; i < 3; i++) reflect(m, f, foes[i % foes.length], 17, .3 + i * .1, emit, i * 2.1 + m.rng());
    }
  }
  return false;
}

// --- Am Boden ---
const KINDS = new Set(['box', 'cactus', 'reflect']);
export const stored = z => KINDS.has(z.kind);
export function stepLarderZone(m, z, dt, emit) {
  const f = m.fighters[z.by], before = z.t; z.t += dt;
  if (z.kind === 'reflect') {
    const e = m.fighters[z.to];
    if (before < z.wait && z.t >= z.wait && e.alive && gap(e, z) < 3.2 && Math.abs(e.y - z.y) < 2.2) hurt(m, e, z.dmg, z.by, { weapon: z.weapon, gore: .6, echo: true, kx: Math.sin(z.yaw) * 1.5, kz: Math.cos(z.yaw) * 1.5, from: z }, emit);
    return z.t < z.time;
  }
  if (z.kind === 'box') {
    const near = z.pop ? z.t >= z.pop : z.t > .5 && enemies(m, f).some(e => gap(e, z) < z.r && above(e, z) < 1.3 && above(e, z) > -1.5 && !e.safe);
    if (near) { emit('boom', { kind: 'box', x: z.x, y: groundAt(z.x, z.z, (z.y ?? 0) + 1), z: z.z, r: z.r }); blast(m, z, z.r + .3, z.dmg, 5, z.by, { weapon: z.weapon, selfless: true, gore: .7, lift: 9, stun: z.pop ? 0 : .6, from: z }, emit); return false; }
    return z.t < z.time;
  }
  if (z.t > .6) for (const e of enemies(m, f)) {
    if (z.hit[e.id] > z.t || above(e, z) > 2 || above(e, z) < -1.5 || gap(e, z) > z.r) continue;
    const d = gap(e, z) || 1; z.hit[e.id] = z.t + .5;
    hurt(m, e, 30, z.by, { weapon: z.weapon, gore: .5, kx: (e.x - z.x) / d * 3, kz: (e.z - z.z) / d * 3, from: z }, emit);
  }
  return z.t < z.time;
}

// --- Geblendet: alles geht daneben ---
export const astray = (m, f) => f.miss && m.rng() < .8;
export const skew = (m, d) => rotate(d, (m.rng() < .5 ? -1 : 1) * (.35 + m.rng() * .45), (m.rng() - .5) * .3);
