// Fünfte Waffenlieferung, erster Teil: Gummiseil, Farbroller, Fernbedienung und Waschmaschine.
// Betonmischer, Kuckucksuhr und Papierflieger stehen in works-skills.js.
import { here } from './place.js';
import { WEAPONS } from './weapons.js';
import { aimAt, enemies, hurt, level, melee, put, size, untouchable } from './sim.js';
import { cast, origin, shoot, shot } from './skills.js';
import { curse } from './arsenal-skills.js';
import { astray } from './larder-skills.js';

const idOf = f => WEAPONS[f.weapon].id, gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), turn = a => Math.atan2(Math.sin(a), Math.cos(a));
export const BUNGEE = { weak: .45, from: .8, leash: 7, tie: 5, reach: 14, near: 11, pair: 4, war: 6, snap: 30, slam: 44, speed: 24 };
export const PAINT = { mark: 6, see: 60, wait: .5, time: 8, ready: 5, close: 2.5, area: 20, mask: 8 };
export const REMOTE = { drain: 6, reach: 25, cone: .12, area: 12, mute: 6 };
export const WASHER = { socks: 6, back: 3, lie: 30, small: 4, foam: 8, foamTime: 8, clear: 2.2 };

// --- Wer sieht wen? ---
// Schaum: wie viele Meter der Strecke liegen in einer Wolke? Mehr als ein kurzes Stück sieht niemand hindurch.
export function fogged(m, a, b) {
  for (const z of m.zones) {
    if (z.kind !== 'foam') continue;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1e-6, px = a.x - z.x, py = a.y - (z.y ?? 0), pz = a.z - z.z;
    const k = (px * dx + py * dy + pz * dz) / l, q = px * px + py * py + pz * pz - z.r * z.r, w = k * k - q; if (w <= 0) continue;
    const s = Math.sqrt(w); if (Math.min(l, -k + s) - Math.max(0, -k - s) > WASHER.clear) return true;
  }
  return false;
}
export const inFoam = (m, p) => m.zones.some(z => z.kind === 'foam' && Math.hypot(p.x - z.x, p.y - (z.y ?? 0), p.z - z.z) < z.r);
// Getarnt oder hinter Schaum: Bots, Zielhilfe und Namensschilder finden e dann nicht
export const veiled = (m, f, e) => !!e.camo?.on && gap(f, e) > PAINT.close || fogged(m, f, e);
// Gegner, die f gerade bemerken kann
export const noticed = (m, f) => enemies(m, f).filter(e => !veiled(m, f, e));

// Wer steht unter dem Fadenkreuz? Freie Sicht nötig, alle zielen dafür selbst.
export function pointed(m, f, range, cone, ok = () => true) {
  const o = origin(f), cp = Math.cos(f.pitch), dir = [Math.sin(f.yaw) * cp, Math.sin(f.pitch), Math.cos(f.yaw) * cp]; let best = null, off = Infinity;
  for (const e of enemies(m, f)) {
    const x = e.x - o.x, y = e.y + size(e) - o.y, z = e.z - o.z, d = Math.hypot(x, y, z) || 1; if (d > range || e.chute || !ok(e)) continue;
    const a = here.arena || f.bot ? Math.abs(turn(Math.atan2(x, z) - f.yaw)) : Math.acos(Math.max(-1, Math.min(1, (x * dir[0] + y * dir[1] + z * dir[2]) / d)));
    if (a < cone + .5 / d && a < off && !veiled(m, f, e) && !here.hidden(f, e)) { off = a; best = e; }
  }
  return best;
}
const roomy = (e, p) => { const q = { x: p.x, y: p.y, z: p.z, vy: 0 }; here.push(q); return Math.hypot(q.x - p.x, q.z - p.z) < .1 && Math.abs(q.y - p.y) < .1; };
// Nichts getroffen: die Fähigkeit ist gleich wieder da
export function fizzle(f, emit, why) { f.cd = Math.min(f.cd, .6); emit('fizzle', { who: f.id, why }); }
// Ruft hit für jeden Treffer auf, den f bei diesem Angriff landet
const watch = (m, f, emit, hit) => (type, e) => { emit(type, e); if (type === 'hit' && e.by === f.id && e.who !== f.id) hit(m.fighters[e.who]); };

export const socksOf = f => f.socks ?? WASHER.socks;
export const spent = f => idOf(f) === 'washer' && !socksOf(f); // keine Socke, kein Wurf

// --- Angriffe ---
// Peitsche: am Griff schwach, erst das letzte Fünftel trifft mit voller Wucht
export const whip = (d, range) => { const k = d / range; return k >= BUNGEE.from ? 1 : BUNGEE.weak + (.75 - BUNGEE.weak) * k / BUNGEE.from; };
export function fireGadget(m, f, a, emit) {
  switch (idOf(f)) {
    case 'bungee': {
      const range = a.range * Math.max(1, size(f));
      for (const e of enemies(m, f)) {
        const d = gap(e, f); if (d > range || Math.abs(e.y - f.y) > 1.9 * Math.max(1, size(f)) || d > .7 && Math.abs(turn(Math.atan2(e.x - f.x, e.z - f.z) - f.yaw)) > a.arc || here.hidden(f, e)) continue;
        if (astray(m, f)) { emit('evade', { who: e.id, by: f.id }); continue; }
        const k = whip(d, range); hurt(m, e, a.dmg * k, f.id, { weapon: f.weapon, gore: a.gore, touch: true, kx: (e.x - f.x) / (d || 1) * a.knock * k, kz: (e.z - f.z) / (d || 1) * a.knock * k }, emit);
        if (k === 1) emit('crack', { who: e.id, by: f.id });
      }
      return true;
    }
    case 'paint': melee(m, f, a, watch(m, f, emit, e => { if (e.alive) (f.seen ??= {})[e.id] = PAINT.mark; })); return true;
    case 'remote': shot(m, f, aimAt(m, f, a.range), a.range, a.dmg, watch(m, f, emit, e => { e.ult = Math.max(0, e.ult - REMOTE.drain); })); return true;
    case 'washer':
      f.socks = socksOf(f) - 1; if (!f.socks) f.sockT = WASHER.back;
      shoot(m, f, 'sock', aimAt(m, f, a.range), { speed: 20, up: 1.2, grav: 5, dmg: a.dmg, life: 1.1, r: .32, gore: a.gore, knock: 3, sock: f.id }); return true;
  }
  return false;
}

export function abilityGadget(m, f, emit) {
  switch (idOf(f)) {
    case 'bungee': {
      const e = pointed(m, f, BUNGEE.near, .3, o => !untouchable(o) && !o.giant); if (!e) { fizzle(f, emit, 'target'); break; }
      e.snap = { x: e.x, y: e.y, z: e.z, t: BUNGEE.tie, by: f.id, weapon: f.weapon }; emit('curse', { who: e.id, by: f.id, kind: 'snap' }); cast(f, .3); break;
    }
    case 'paint': f.camo = { t: PAINT.ready, still: 0 }; break;
    case 'remote': {
      const e = pointed(m, f, REMOTE.reach, REMOTE.cone, o => !untouchable(o) && !o.carry && roomy(f, o) && roomy(o, f)); if (!e) { fizzle(f, emit, 'target'); break; }
      const a = { x: f.x, y: f.y, z: f.z, air: f.air }, b = { x: e.x, y: e.y, z: e.z, air: e.air };
      Object.assign(f, b, { vx: 0, vy: 0, vz: 0 }); Object.assign(e, a, { vx: 0, vy: 0, vz: 0, act: null });
      emit('flip', { who: f.id, to: e.id }); cast(f, .15); break;
    }
    case 'washer': shoot(m, f, 'suds', aimAt(m, f, 15), { speed: 19, up: 1.5, grav: 6, dmg: 22, life: 1.2, r: .5, gore: .1, curse: { small: WASHER.small } }); cast(f, .35); break;
    default: return false;
  }
  return true;
}

export function ultimateGadget(m, f, emit) {
  switch (idOf(f)) {
    case 'bungee': { // immer die beiden Nächsten zusammen, wer übrig bleibt, hängt am Boden
      const list = enemies(m, f).filter(e => gap(e, f) < BUNGEE.reach && level(e, f) && !untouchable(e) && !e.giant && !e.chute && !e.carry).sort((a, b) => gap(a, f) - gap(b, f)), o = { t: BUNGEE.war, by: f.id, weapon: f.weapon };
      while (list.length) {
        const a = list.shift(), b = list.sort((p, q) => gap(p, a) - gap(q, a)).shift();
        if (b) { a.tow = { ...o, to: b.id }; b.tow = { ...o, to: a.id }; } else a.tow = { ...o, x: a.x, y: a.y, z: a.z };
        for (const e of b ? [a, b] : [a]) emit('curse', { who: e.id, by: f.id, kind: 'tow' });
      }
      cast(f, .4); break;
    }
    case 'paint': for (const e of m.fighters) if (e.alive && !e.chute && gap(e, f) < PAINT.area && level(e, f)) { e.mask = { t: PAINT.mask, skin: f.skin }; } emit('masks', { who: f.id }); cast(f, .3); break;
    case 'remote': for (const e of enemies(m, f)) if (gap(e, f) < REMOTE.area && !untouchable(e) && !e.chute) { curse(e, { mute: REMOTE.mute }, f.id, emit); if (e.scope) e.latch = true; } cast(f, .3); break;
    case 'washer': put(m, 'zones', { kind: 'foam', by: f.id, weapon: f.weapon, x: f.x, z: f.z, r: WASHER.foam, t: 0, time: WASHER.foamTime }); cast(f, .3); break;
    default: return false;
  }
  return true;
}

// --- Gummiseil: ziehen, ohne jemanden durch eine Wand zu holen. Die Seile bewegen nur, der Ort schiebt zurück. ---
function snapBack(m, f, dt, emit) {
  const s = f.snap; if ((s.t -= dt) <= 0 || f.carry || f.chute) { f.snap = undefined; return; }
  const dx = s.x - f.x, dz = s.z - f.z, d = Math.hypot(dx, dz);
  if (!s.fly) {
    if (d <= BUNGEE.leash) return;
    if (d > 3 * BUNGEE.leash) { f.snap = undefined; return; } // wer sich weggezaubert hat, ist frei
    s.fly = .9; emit('snapback', { who: f.id, by: s.by }); if (!hurt(m, f, BUNGEE.snap, s.by, { weapon: s.weapon, gore: .2, stun: .35 }, emit) || !f.alive) { f.snap = undefined; return; }
  }
  if (d < 1.2) { s.fly = undefined; f.vx *= .2; f.vz *= .2; return; }
  if ((s.fly -= dt) <= 0) { f.snap = undefined; return; } // hängt an einer Wand fest: das Seil reißt
  const v = Math.min(BUNGEE.speed, 6 + d * 3); f.vx = dx / d * v; f.vz = dz / d * v; f.slide = Math.max(f.slide, .15);
  if (!f.air && s.y - f.y > -.5) { f.vy = 3; f.air = true; }
}
function tugOfWar(m, f, dt, emit) {
  const w = f.tow, e = w.to === undefined ? w : m.fighters[w.to]; w.t -= dt;
  if (w.t <= 0 || f.carry || w.to !== undefined && (!e.alive || e.tow?.to !== f.id)) { f.tow = undefined; return; }
  const dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz), over = d - BUNGEE.pair;
  if (d > 40 || Math.abs((e.y ?? f.y) - f.y) > 8) { f.tow = undefined; return; }
  if (over > 1) w.far = true;
  if (over <= 0) { if (w.far && w.to !== undefined) { w.far = undefined; emit('slam', { who: f.id, by: w.by }); hurt(m, f, BUNGEE.slam, w.by, { weapon: w.weapon, gore: .4, stun: .25 }, emit); } return; }
  const pull = Math.min(over, 13 * dt) / d; f.x += dx * pull; f.z += dz * pull; here.push(f);
  const away = -(f.vx * dx + f.vz * dz) / d; if (away > 0) { f.vx += dx / d * away; f.vz += dz / d * away; } // weiter weg geht nicht
}

// --- Jeder Schritt eines lebenden Kämpfers. Gibt true zurück, wenn er dabei stirbt. ---
export function tickGadget(m, f, dt, emit) {
  const id = idOf(f);
  if (f.snap) snapBack(m, f, dt, emit);
  if (f.tow && f.alive) tugOfWar(m, f, dt, emit);
  if (!f.alive) return true;
  if (f.seen) { for (const k in f.seen) if ((f.seen[k] -= dt) <= 0 || !m.fighters[k].alive) delete f.seen[k]; if (id !== 'paint' || !Object.keys(f.seen).length) f.seen = undefined; }
  if (f.mask && (f.mask.t -= dt) <= 0) f.mask = undefined;
  if (f.camo) {
    const c = f.camo, busy = f.air || !!f.act || !!f.ch || Math.hypot(f.vx, f.vz) > .5; c.t -= dt;
    if (id !== 'paint' || c.t <= 0 || c.on && busy) { if (c.on) emit('reveal', { who: f.id }); f.camo = undefined; }
    else if (!c.on && (c.still = busy ? 0 : c.still + dt) >= PAINT.wait) { c.on = true; c.t = PAINT.time; emit('fade', { who: f.id }); }
  }
  // Socken: wer keine hat, bekommt alle drei Sekunden eine zurück. In der Tasche füllt sich die Trommel genauso, sonst lüde Waffenwechsel sofort nach.
  if (f.socks !== undefined && (id !== 'washer' || !f.socks) && (f.sockT = (f.sockT ?? WASHER.back) - dt) <= 0) {
    f.sockT = WASHER.back; f.socks++;
    const lying = m.zones.find(z => z.kind === 'sock' && z.by === f.id); if (lying) m.zones = m.zones.filter(z => z !== lying);
  }
  if (f.socks >= WASHER.socks) f.socks = f.sockT = undefined;
  return false;
}
// Ein Treffer oder eine Wunde verrät den Getarnten
export const expose = f => { if (f.camo) f.camo = undefined; };

// --- Am Boden ---
// Eine geworfene Socke bleibt liegen, wo ihr Flug endet
export function dropSock(m, s) {
  const f = m.fighters[s.sock]; if (!f.alive || idOf(f) !== 'washer') return;
  const p = here.clamp(s.x, s.z, .6, here.arena ? undefined : here.ground(s.x, s.z, s.y + .3));
  put(m, 'zones', { kind: 'sock', by: f.id, x: p.x, z: p.z, y: here.ground(p.x, p.z, s.y + .3), r: .4, t: 0, time: WASHER.lie });
}
export const gadgetZone = z => z.kind === 'sock' || z.kind === 'foam';
export function stepGadgetZone(m, z, dt, emit) {
  z.t += dt; if (z.kind === 'foam') return z.t < z.time;
  const f = m.fighters[z.by]; if (!f.alive || idOf(f) !== 'washer') return false;
  if (socksOf(f) >= WASHER.socks) return false;
  if (z.t < z.time && (z.t < .25 || gap(f, z) > 1.3 || Math.abs(f.y - z.y) > 1.6)) return true;
  f.socks = socksOf(f) + 1; emit('sockup', { who: f.id, n: f.socks }); return false;
}
