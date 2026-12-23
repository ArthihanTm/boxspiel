// Wirkung der Perks im Kampf. sim.js ruft diese Funktionen an wenigen festen Stellen auf.
// Am Kämpfer stehen perk (Kennung) und lv (Stufe) für die Waffe, die er gerade hält.
import { here } from './place.js';
import { PERKS } from './perks.js';
import { ARMS, PART, SPIN, above, blast, enemies, full, hurt, put } from './sim.js';

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Punkt bis kurz vor den Rand des Kampfplatzes zurückholen
const inside = (x, z, margin = 1, y) => here.clamp(x, z, margin, y);
// Boden unter dieser Stelle, auf der Höhe von f. Die Arena ist flach, dort fehlt die Angabe.
const floor = (f, x = f.x, z = f.z) => here.arena ? {} : { y: here.ground(x, z, f.y + .6) };
const nearby = (f, x, z, margin) => { const p = inside(x, z, margin, here.arena ? undefined : f.y); return { x: p.x, z: p.z, ...floor(f, p.x, p.z) }; };
const AT = Object.fromEntries(PERKS.map(p => [p.id, p.at]));
export const has = (f, id) => f.perk === id;
const value = f => AT[f.perk][f.lv - 1];
const pct = (f, id) => has(f, id) ? value(f) / 100 : 0;
export function heal(f, n) { if (f.alive && !f.headless) f.hp = Math.min(full(f), f.hp + n); }

// Der Perk hängt an der Waffe. Bekommt man eine andere in die Hand, ist er weg, bis man die eigene zurückhat.
export function fit(m, f) {
  const p = m.mode === 'ladder' || m.perks === false ? null : m.fits[f.id]?.[f.weapon];
  f.perk = p ? PERKS[p[0]].id : undefined; f.lv = p ? p[1] : undefined;
}

// --- Werte, die sim.js beim Rechnen abfragt ---
export const pace = f => (1 + pct(f, 'light')) * (f.rush ? 1 + pct(f, 'adrenaline') : 1) * (f.tiny ? 1.25 : 1);
export const cooldown = f => 1 - pct(f, 'quick');
export const kept = f => has(f, 'encore') ? value(f) : 0;
export const hype = f => has(f, 'hype') ? value(f) : 5;
export const shove = a => 1 + pct(a, 'heavy');
export const tear = a => a ? 1 + pct(a, 'bonesaw') : 1;
export const power = (a, f) => (1 + pct(a, 'sharp')) * (a.foe === f.id ? 1 + pct(a, 'grudge') : 1);

// --- Neues Leben ---
export function born(m, f, emit) {
  if (has(f, 'loan') && f.rate !== 0) { f.ult = 100; f.hp = Math.round(full(f) * value(f) / 100); }
  if (has(f, 'final') && !f.grown && f.dry >= 3) { f.grown = true; f.giant = value(f); emit?.('perk', { who: f.id, id: 'final' }); }
}

// --- Jeder Schritt eines lebenden Kämpfers. Gibt true zurück, wenn er dabei stirbt. ---
export function tick(m, f, dt, emit, kill) {
  for (const k of ['rush', 'tiny', 'slick', 'fuse', 'itch']) if (f[k] && (f[k] -= dt) <= 0) f[k] = undefined;
  if (has(f, 'chicken') && !f.fled && !f.headless && f.hp < .2 * full(f)) { f.fled = true; f.tiny = value(f); emit('perk', { who: f.id, id: 'chicken' }); }
  if (f.potato) carry(m, f, dt, emit);
  if (!f.alive) return true;
  if (f.headless && (f.headless -= dt) <= 0) { const { by, weapon } = f.last; f.last = f.headless = undefined; kill(by, weapon, 'half'); return true; }
  return false;
}
// Die Bombe wandert bei Berührung weiter. Wer sie gerade losgeworden ist, bekommt sie nicht sofort zurück.
function carry(m, f, dt, emit) {
  const p = f.potato;
  if ((p.t -= dt) <= 0) {
    f.potato = undefined;
    emit('boom', { kind: 'potato', x: f.x, y: f.y + 1, z: f.z, r: 2.6 });
    blast(m, f, 2.6, p.dmg, 8, p.by, { weapon: 'potato', gore: 1, from: f }, emit);
    return;
  }
  if ((p.rest -= dt) > 0) return;
  const next = m.fighters.find(o => o !== f && o.alive && !o.potato && gap(o, f) < 1.15 && Math.abs(o.y - f.y) < 1.5);
  if (next) { f.potato = undefined; next.potato = { ...p, rest: .7 }; emit('perk', { who: next.id, id: 'potato', by: f.id }); }
}

// --- a trifft f mit der Waffe ---
export function struck(m, a, f, dmg, emit) {
  if (has(a, 'vampire')) heal(a, dmg * value(a) / 100);
  if (has(a, 'sauce') && !a.itch) { // Dauerfeuer zählt höchstens drei Treffer je Sekunde
    a.itch = .33; a.spice = (a.spice ?? 0) + 1;
    if (a.spice >= 5) { a.spice = 0; f.burn = Math.max(f.burn, value(a)); f.burnBy = a.id; emit('perk', { who: f.id, id: 'sauce', by: a.id }); }
  }
  if (has(a, 'potato') && !a.fuse && f.hp > 0 && !f.potato) { a.fuse = 9; f.potato = { by: a.id, t: 4, rest: .7, dmg: value(a) }; emit('perk', { who: f.id, id: 'potato', by: a.id }); }
  if (has(a, 'slip') && !a.itch) {
    a.itch = .8; const mine = m.zones.filter(z => z.kind === 'blood' && z.by === a.id);
    if (mine.length >= 5) m.zones.splice(m.zones.indexOf(mine[0]), 1);
    put(m, 'zones', { kind: 'blood', by: a.id, x: f.x, z: f.z, ...floor(f), r: 1.7, t: 0, time: value(a) });
  }
}

// --- f verliert ein Teil. by ist, wer zugeschlagen hat. ---
export function lost(m, f, part, by, emit) {
  if (part > 8) return; // Augen zählen nicht
  if (has(f, 'meat')) { heal(f, value(f)); emit('perk', { who: f.id, id: 'meat' }); }
  const a = m.fighters[by];
  if (has(f, 'sender') && part & ARMS && a?.alive && a !== f) {
    const dx = a.x - f.x, dz = a.z - f.z, d = Math.hypot(dx, dz) || 1;
    put(m, 'shots', { kind: 'slap', by: f.id, weapon: 'sender', skin: f.skin, aim: a.id, x: f.x, y: f.y + 1.4, z: f.z, vx: dx / d * 9, vy: 5, vz: dz / d * 9, t: 0, life: 3, r: .45, dmg: value(f), gore: .2, knock: 9, home: 17, hit: {},
      ...(here.royale && { life: 4, home: 28 }) }); // auf der Insel steht der Schütze oft weit weg
    emit('perk', { who: f.id, id: 'sender', by }); return;
  }
  drop(m, f, part);
}
// Arme und Beine liegen nur im Spiel herum, wenn sie jemand gebrauchen kann
function drop(m, f, part) {
  if (!m.fighters.some(o => Object.values(m.fits[o.id] ?? {}).some(p => PERKS[p[0]].id === 'parts')) || m.mode === 'ladder' || m.perks === false) return;
  const a = m.rng() * SPIN, r = .8 + m.rng() * 1.2, all = m.zones.filter(z => z.kind === 'limb');
  if (all.length >= (here.royale ? 40 : 8)) m.zones.splice(m.zones.indexOf(all[0]), 1);
  put(m, 'zones', { kind: 'limb', by: -1, part: part & ARMS ? 'arm' : 'leg', skin: f.skin, ...nearby(f, f.x + Math.sin(a) * r, f.z + Math.cos(a) * r), r: .9, t: 0, time: 25 });
}
function attach(f, z) {
  const bits = z.part === 'arm' ? [PART.armR, PART.armL] : [PART.legL, PART.legR], bit = bits.find(b => f.lost & b);
  if (!bit && f.hp >= full(f)) return false;
  if (bit) { f.lost &= ~bit; if (z.part === 'arm') f.graft = { ...f.graft, [bit]: z.skin }; if (!f.lost) f.bleed = 0; }
  heal(f, value(f)); return true;
}

// --- Der tödliche Treffer. Gibt true zurück, wenn f doch noch steht. ---
export function cheat(m, f, by, weapon, emit) {
  if (has(f, 'nine') && !f.saved) {
    f.saved = true; Object.assign(f, { hp: Math.min(full(f), value(f)), safe: 1, bleed: 0, burn: 0 });
    emit('perk', { who: f.id, id: 'nine' }); return true;
  }
  if (has(f, 'headless') && !f.last) {
    const credit = m.fighters[by] && by !== f.id ? by : f.hitT > 0 ? f.hitBy : -1;
    Object.assign(f, { hp: 1, headless: value(f), last: { by: credit, weapon }, bleed: 0, burn: 0, stun: 0, blind: undefined, root: undefined, fear: undefined, dizzy: undefined, float: undefined, potato: undefined, frozen: undefined, miss: undefined, venom: undefined, thorn: undefined });
    emit('perk', { who: f.id, id: 'headless', by: credit }); return true;
  }
  return false;
}

// --- f ist tot, a hat ihn getötet (oder niemand) ---
export function died(m, f, a, emit) {
  f.dry = (f.dry ?? 0) + 1;
  if (a) { f.foe = a.id; a.dry = 0; }
  if (has(f, 'laugh')) { put(m, 'zones', { kind: 'grenade', by: f.id, weapon: 'laugh', x: f.x, z: f.z, ...floor(f), r: 3.2, t: 0, time: 1.1, dmg: value(f) }); emit('perk', { who: f.id, id: 'laugh' }); }
  drop(m, f, m.rng() < .5 ? 1 : 4);
  if (!a) return;
  if (has(a, 'adrenaline')) a.rush = 3;
  // Kurz verzögert, damit man den Knall kommen sieht
  if (has(a, 'corpse')) put(m, 'zones', { kind: 'corpse', by: a.id, weapon: 'corpse', x: f.x, z: f.z, ...floor(f), r: 3, t: 0, time: .35, dmg: value(a) });
  if (has(a, 'pinata')) for (let i = 0; i < 3; i++) {
    const q = (i + m.rng() * .6) / 3 * SPIN; put(m, 'zones', { kind: 'candy', by: a.id, what: 'hp', n: value(a), skin: i, ...nearby(f, f.x + Math.sin(q) * 1.6, f.z + Math.cos(q) * 1.6), r: .8, t: 0, time: 9 });
  }
  if (has(a, 'rope')) { // quer zur Schlagrichtung gespannt
    const q = Math.atan2(f.x - a.x, f.z - a.z) + Math.PI / 2, p = nearby(f, f.x + Math.sin(q) * 2, f.z + Math.cos(q) * 2, .6), o = nearby(f, f.x - Math.sin(q) * 2, f.z - Math.cos(q) * 2, .6);
    put(m, 'zones', { kind: 'rope', by: a.id, ...p, x2: o.x, z2: o.z, ...(o.y !== undefined && { y2: o.y }), r: .4, t: 0, time: value(a), hit: {} });
  }
  if (has(a, 'crowd') && a.alive && a.multi >= 2) {
    const what = ['hp', 'ult', 'bomb'][Math.floor(m.rng() * 3)], spot = nearby(a, a.x + Math.sin(a.yaw) * 2.4, a.z + Math.cos(a.yaw) * 2.4);
    if (what === 'bomb') put(m, 'zones', { kind: 'grenade', by: a.id, weapon: 'crowd', ...spot, r: 3, t: -.5, time: 1.3, dmg: 45 });
    else put(m, 'zones', { kind: 'candy', by: a.id, what, n: what === 'hp' ? value(a) * 2 : value(a), skin: 3, ...spot, r: 1, t: -.5, time: 10 });
    emit('perk', { who: a.id, id: 'crowd', what });
  }
}

// --- Was von Perks auf dem Boden liegt ---
const KINDS = new Set(['blood', 'limb', 'candy', 'rope', 'grenade', 'corpse']);
export const ours = z => KINDS.has(z.kind);
export function stepPerkZone(m, z, dt, emit) {
  z.t += dt;
  if (z.kind === 'grenade' || z.kind === 'corpse') {
    if (z.t < z.time) return true;
    emit('boom', { kind: z.kind, x: z.x, y: (z.y ?? 0) + .4, z: z.z, r: z.r });
    blast(m, z, z.r, z.dmg, 8, z.by, { weapon: z.weapon, gore: 1.2, from: z }, emit);
    return false;
  }
  if (z.t >= z.time) return false;
  if (z.t < 0) return true; // noch in der Luft
  for (const f of z.kind === 'blood' || z.kind === 'rope' ? enemies(m, m.fighters[z.by]) : m.fighters) {
    if (!f.alive || f.chute || z.kind !== 'rope' && Math.abs(above(f, z)) > 1.1) continue;
    const d = gap(f, z);
    if (z.kind === 'blood') { if (d < z.r && !f.giant) f.slick = .2; }
    else if (z.kind === 'rope') {
      if (z.hit[f.id] > z.t || f.giant) continue;
      const dx = z.x2 - z.x, dz = z.z2 - z.z, k = Math.max(0, Math.min(1, ((f.x - z.x) * dx + (f.z - z.z) * dz) / (dx * dx + dz * dz || 1))), up = f.y - (z.y ?? 0) - ((z.y2 ?? 0) - (z.y ?? 0)) * k;
      if (Math.abs(up) > .35) continue;
      if (Math.hypot(f.x - z.x - dx * k, f.z - z.z - dz * k) > z.r || Math.hypot(f.vx, f.vz) < 1.5) continue;
      z.hit[f.id] = z.t + 3;
      if (hurt(m, f, 6, z.by, { weapon: 'rope', gore: 0, stun: .7, from: f }, emit)) { f.slide = Math.max(f.slide, .6); emit('perk', { who: f.id, id: 'rope', by: z.by }); }
    } else if (d < z.r) {
      if (z.kind === 'limb') { if (has(f, 'parts') && z.t > .4 && attach(f, z)) { emit('perk', { who: f.id, id: 'parts' }); return false; } continue; }
      if (z.what === 'hp' && f.hp >= full(f)) continue;
      if (z.what === 'ult') f.ult = Math.min(100, f.ult + (f.rate === 0 ? 0 : z.n)); else heal(f, z.n);
      emit('perk', { who: f.id, id: 'candy', what: z.what, n: z.n }); return false;
    }
  }
  return true;
}
