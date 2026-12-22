// Battle Royale: 25 Kämpfer springen auf die Map, plündern Truhen und die Zone treibt sie zusammen.
// Bis zur Reload-Grenze kommt man nach dem Tod zurück, danach ist jeder Tod endgültig.
// Die Kampfregeln selbst bleiben die der Arena, sie rufen an wenigen Stellen m.rules auf.
import { createBrawl, wound, full, groundAt } from '../brawl/sim.js';
import { WEAPONS, RARITY } from '../brawl/weapons.js';
import { makeRng } from '../rng.js';
import { ROYALE_PLACE } from './place.js';
import { inChests } from './arms.js';

const MAP = ROYALE_PLACE.map, TAU = Math.PI * 2;
export const ROYALE = {
  seats: 25,
  reload: 360,     // bis hierhin (Sekunden) gibt es Respawns
  back: 5,         // Wartezeit bis zum Neuanfang
  height: 135,     // Absprunghöhe
  again: 75,       // Höhe beim Respawn
  glide: 23,       // Fluggeschwindigkeit am Schirm
  fall: 10,        // Sinkgeschwindigkeit am Schirm
  reach: 2.4,      // so nah muss man an Truhe oder Beute stehen
  start: WEAPONS.findIndex(w => w.id === 'wood'),
};
// Zone: Wartezeit, dann Schrumpfen auf Radius r. dps ist der Schaden außerhalb.
export const STAGES = [ // bis 6:00 bleibt Platz für Respawns, danach wird es Schritt für Schritt eng
  { wait: 120, shrink: 60, r: 200, dps: 3 }, // 3:00
  { wait: 60, shrink: 60, r: 160, dps: 5 },  // 5:00
  { wait: 60, shrink: 45, r: 105, dps: 8 },  // 6:45
  { wait: 35, shrink: 40, r: 55, dps: 12 }, // 8:00
  { wait: 30, shrink: 35, r: 21, dps: 18 }, // 9:05
  { wait: 20, shrink: 40, r: 0, dps: 28 },  // 10:05
];
export const ITEMS = {
  snack: { name: 'Snack', heal: 50 },
  feast: { name: 'Feast', heal: 100 },
  shard: { name: 'Shield Shard', armor: 25 },
  plate: { name: 'Shield Plate', armor: 50 },
};
export const ARMOR = 100;
// Seltenheit der Waffen je Truhenstufe
const ODDS = {
  1: { common: 45, uncommon: 35, rare: 15, epic: 5 },
  2: { uncommon: 30, rare: 35, epic: 25, legendary: 10 },
  3: { rare: 25, epic: 35, legendary: 30, mythic: 10 },
};
const BY_RARITY = Object.fromEntries(Object.keys(RARITY).map(r => [r, WEAPONS.map((w, i) => w.rarity === r && inChests(i) ? i : -1).filter(i => i >= 0)]));
const pickOdds = (rng, table) => { let x = rng() * Object.values(table).reduce((a, b) => a + b, 0); for (const [k, v] of Object.entries(table)) if ((x -= v) < 0) return k; return Object.keys(table)[0]; };
export const lootWeapon = (rng, tier) => { const list = BY_RARITY[pickOdds(rng, ODDS[tier] ?? ODDS[1])]; return list[Math.floor(rng() * list.length)]; };
export const chestWeapons = () => Object.values(BY_RARITY).flat();

// Jede Runde ist anders: ein Teil der Truhen fehlt, ein Ort ist Hotspot mit bester Beute, der Himmel wechselt.
// Alles folgt aus einer Zahl, damit jeder Client dasselbe sieht.
export const missing = roll => { const r = makeRng(roll), out = new Set(); MAP.chests.forEach((_, i) => { if (r() < .3) out.add(i); }); return out; };
export const hotspot = roll => MAP.pois[roll % MAP.pois.length];
export const skyOf = roll => ['day', 'sunset', 'day', 'toxic', 'night', 'candy'][Math.floor(roll / 7) % 6];

export function createRoyale({ players, seed = 1 }) {
  const m = createBrawl({ players, mode: 'ffa', end: 'goal', goal: 100, seed, perks: false, events: true, respawn: ROYALE.back, seats: ROYALE.seats, place: ROYALE_PLACE });
  const rng = m.rng, line = rng() * TAU, side = (rng() - .5) * 160;
  m.phase = 'fight'; m.royale = true; m.rules = RULES; m.wait = 50 + rng() * 20;
  m.loot = []; m.roll = 1 + Math.floor(rng() * 1e6); m.opened = [...missing(m.roll)]; m.lootId = 1;
  const goal = MAP.finals[Math.floor(rng() * MAP.finals.length)];
  m.storm = { x: 0, z: 0, r: MAP.size * .55, stage: 0, moving: false, left: STAGES[0].wait, from: null, to: null, goal, dps: 0, tick: 0 };
  aim(m, 0);
  // Alle starten aus einer Linie über der Map
  const n = m.fighters.length;
  m.fighters.forEach((f, i) => {
    const k = (i / Math.max(1, n - 1) - .5) * 400, cx = Math.cos(line) * side, cz = -Math.sin(line) * side;
    Object.assign(f, { x: cx + Math.sin(line) * k, z: cz + Math.cos(line) * k, y: ROYALE.height + (i % 3) * 1.5, vx: 0, vy: 0, vz: 0, air: true, yaw: 0 });
    f.yaw = Math.atan2(-f.x, -f.z); // Blick zur Mitte der Insel
    arm(f); f.chute = true; f.safe = 0;
  });
  return m;
}
// Wegpunkte unter freiem Himmel
const OPEN = MAP.nav.nodes.filter(n => Math.abs(n[2] - ROYALE_PLACE.base(n[0], n[1])) < .1 && ROYALE_PLACE.ground(n[0], n[1], 999) - n[2] < .1);
const arm = f => { f.bag = [ROYALE.start, -1, -1]; f.slot = 0; f.weapon = ROYALE.start; f.armor = 0; f.home = null; f.pick = null; };

// Nächstes Ziel der Zone: kleiner Kreis ganz im aktuellen, auf dem Weg zum letzten Kreis
function aim(m, stage) {
  const s = m.storm, next = STAGES[stage], r0 = MAP.size * .55, k = 1 - next.r / r0;
  s.from = { x: s.x, z: s.z, r: s.r }; s.to = { x: s.goal[0] * k, z: s.goal[1] * k, r: next.r };
  const gx = s.goal[0] - s.x, gz = s.goal[1] - s.z, room = s.r - next.r;
  if (Math.hypot(s.to.x - s.x, s.to.z - s.z) > room) { const t = Math.min(1, room / (Math.hypot(gx, gz) || 1)); s.to.x = s.x + gx * t; s.to.z = s.z + gz * t; }
  // Umwege: der Kreis springt zufällig zur Seite, bleibt aber im alten Kreis und um das Ziel
  const a = m.rng() * TAU, d = m.rng() * .45 * next.r;
  for (let q = 1; q > .05; q -= .15) { const x = s.to.x + Math.cos(a) * d * q, z = s.to.z + Math.sin(a) * d * q; if (Math.hypot(x - s.x, z - s.z) < s.r - next.r && Math.hypot(x - s.goal[0], z - s.goal[1]) < next.r * .9) { s.to.x = x; s.to.z = z; break; } }
}
export const outside = (m, f) => Math.hypot(f.x - m.storm.x, f.z - m.storm.z) > m.storm.r;

function drop(m, kind, x, z, y, extra = {}) {
  const a = m.rng() * TAU, d = .6 + m.rng() * 1.2, p = ROYALE_PLACE.clamp(x + Math.sin(a) * d, z + Math.cos(a) * d, .5);
  m.loot.push({ id: m.lootId++, kind, x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100, y: ROYALE_PLACE.ground(p.x, p.z, y + .6), ...extra });
  if (m.loot.length > 320) m.loot.shift();
}
function openChest(m, f, i, emit) {
  const c = MAP.chests[i], hot = hotspot(m.roll), tier = Math.hypot(c.x - hot.x, c.z - hot.z) < hot.r ? 3 : c.tier;
  m.opened.push(i);
  drop(m, 'gun', c.x, c.z, c.y, { weapon: lootWeapon(m.rng, tier) });
  drop(m, m.rng() < .6 ? (tier > 1 && m.rng() < .4 ? 'feast' : 'snack') : (tier > 1 && m.rng() < .5 ? 'plate' : 'shard'), c.x, c.z, c.y);
  if (m.rng() < .25 + .15 * tier) drop(m, m.rng() < .5 ? 'snack' : 'shard', c.x, c.z, c.y);
  emit('chest', { who: f.id, chest: i, x: c.x, y: c.y, z: c.z, tier });
}
const near = (f, p, reach = ROYALE.reach) => Math.hypot(p.x - f.x, p.z - f.z) < reach && Math.abs((p.y ?? 0) - f.y) < 1.6;

// Waffe in einen Platz legen. Ist keiner frei, fliegt die aktuelle raus.
function take(m, f, item, emit) {
  let slot = f.bag.indexOf(-1);
  if (slot < 0) { slot = f.slot; drop(m, 'gun', f.x, f.z, f.y, { weapon: f.bag[slot] }); }
  f.bag[slot] = item.weapon; m.loot = m.loot.filter(l => l !== item);
  switchTo(f, slot);
  emit('loot', { who: f.id, kind: 'gun', weapon: item.weapon });
}
function switchTo(f, slot) {
  if (f.bag[slot] < 0 || slot === f.slot && f.weapon === f.bag[slot]) return;
  f.slot = slot; f.weapon = f.bag[slot]; f.act = null; f.ch = null; f.cd = Math.max(f.cd, .8);
}

// Am Schirm: lenken mit Bewegung, Sprinten heißt Sturzflug
function glide(m, f, input, dt, emit) {
  if (Number.isFinite(input.yaw)) f.yaw = input.yaw;
  f.pitch = input.pitch ?? 0;
  const [side, ahead] = input.move ?? [0, 0], dive = !!input.sprint && ahead > .2, n = Math.max(1, Math.hypot(side, ahead));
  const speed = (dive ? ROYALE.glide * .6 : ROYALE.glide) / n, s = Math.sin(f.yaw), c = Math.cos(f.yaw);
  const tx = (-c * side + s * ahead) * speed, tz = (s * side + c * ahead) * speed, k = 1 - Math.exp(-2.5 * dt);
  f.vx += (tx - f.vx) * k; f.vz += (tz - f.vz) * k; f.vy = -(dive ? ROYALE.fall * 2.4 : ROYALE.fall);
  f.x += f.vx * dt; f.z += f.vz * dt; f.y += f.vy * dt; f.air = true;
  ROYALE_PLACE.push(f);
  const ground = groundAt(f.x, f.z, f.y);
  if (f.y <= ground) {
    Object.assign(f, { y: ground, vy: 0, air: false, chute: false, safe: Math.max(f.safe, 2.5) }); // kurz geschützt nach der Landung
    emit('land', { who: f.id, chute: true });
  }
}

export const RULES = {
  tick(m, dt, emit) {
    const s = m.storm, stage = STAGES[s.stage];
    if (m.t - dt < ROYALE.reload && m.t >= ROYALE.reload) emit('final');
    if (stage) {
      if ((s.left -= dt) <= 0) {
        if (!s.moving) { s.moving = true; s.left = stage.shrink; emit('zone', { stage: s.stage, moving: true }); }
        else { s.moving = false; Object.assign(s, { x: s.to.x, z: s.to.z, r: s.to.r }); s.stage++; s.dps = stage.dps; if (STAGES[s.stage]) { s.left = STAGES[s.stage].wait; aim(m, s.stage); } emit('zone', { stage: s.stage, moving: false }); }
      }
      if (s.moving) { const k = 1 - Math.max(0, s.left) / stage.shrink; s.x = s.from.x + (s.to.x - s.from.x) * k; s.z = s.from.z + (s.to.z - s.from.z) * k; s.r = s.from.r + (s.to.r - s.from.r) * k; s.dps = stage.dps; }
    }
    if ((s.tick -= dt) <= 0) {
      s.tick = .5;
      for (const f of m.fighters) if (f.alive && !f.chute && outside(m, f)) wound(m, f, Math.max(1, s.dps) * .5, -1, 'zone', emit);
    }
  },
  // Ein lebender Kämpfer: Waffe wechseln, aufheben, Truhen öffnen, Schirm
  // true heißt: der Kämpfer schwebt noch und tut sonst nichts
  act(m, f, input, dt, emit) {
    f.useCd = Math.max(0, (f.useCd ?? 0) - dt);
    if (f.chute) { glide(m, f, input, dt, emit); return true; }
    // Sprungpilze und Trampoline schleudern hoch
    if (f.vy <= .5) for (const p of MAP.pads) if (Math.abs(p.x - f.x) < 5 && Math.hypot(p.x - f.x, p.z - f.z) < p.r + .5 && f.y > p.y - 1.1 && f.y < p.y + .4) { f.y = Math.max(f.y, p.y + .05); f.vy = p.power; f.air = true; f.jumped = .2; emit('bounce', { who: f.id, x: p.x, y: p.y, z: p.z }); break; }
    if (input.slot !== undefined) switchTo(f, input.slot);
    for (const l of [...m.loot]) {
      if (!near(f, l, 1.4)) continue;
      const it = ITEMS[l.kind];
      if (it?.heal && f.hp < full(f)) { f.hp = Math.min(full(f), f.hp + it.heal); m.loot = m.loot.filter(o => o !== l); emit('loot', { who: f.id, kind: l.kind }); }
      else if (it?.armor && f.armor < ARMOR) { f.armor = Math.min(ARMOR, f.armor + it.armor); m.loot = m.loot.filter(o => o !== l); emit('loot', { who: f.id, kind: l.kind }); }
      else if (l.kind === 'gun' && f.bag.includes(-1) && !f.bag.includes(l.weapon)) take(m, f, l, emit);
    }
    if (!input.use || f.useCd) return false;
    f.useCd = .35;
    const chest = MAP.chests.findIndex((c, i) => !m.opened.includes(i) && near(f, c));
    if (chest >= 0) { openChest(m, f, chest, emit); return false; }
    const gun = m.loot.filter(l => l.kind === 'gun' && near(f, l)).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0];
    if (gun) take(m, f, gun, emit);
    return false;
  },
  died(m, f, a, e) {
    for (const w of f.bag ?? []) if (w >= 0 && w !== ROYALE.start) drop(m, 'gun', f.x, f.z, f.y, { weapon: w });
    if (f.armor > 0) drop(m, 'shard', f.x, f.z, f.y);
    f.chute = false; f.armor = 0;
    if (m.t < ROYALE.reload) { e.back = true; return; }
    f.out = true; f.outAt = m.t; e.out = true; e.left = m.fighters.filter(o => !o.out && !o.gone).length;
  },
  // Neu landen: innerhalb der Zone, weit weg von allen anderen
  respawn(m, f) {
    const s = m.storm, foes = m.fighters.filter(o => o.alive && o !== f), spots = OPEN.filter(n => Math.hypot(n[0] - s.x, n[1] - s.z) < Math.max(6, s.r - 8));
    let best = null;
    for (let i = 0; i < 14 && spots.length; i++) {
      const n = spots[Math.floor(m.rng() * spots.length)], gap = Math.min(80, ...foes.map(o => Math.hypot(o.x - n[0], o.z - n[1]))) + m.rng() * 4;
      if (!best || gap > best.gap) best = { n, gap };
    }
    const [x, z] = best ? best.n : [s.x, s.z];
    arm(f);
    Object.assign(f, { x, z, y: ROYALE_PLACE.base(x, z) + ROYALE.again, vy: 0, air: true, chute: true, yaw: m.rng() * TAU });
  },
  judge(m) {
    return m.t > 3 && m.fighters.filter(f => !f.out && !f.gone).length <= 1;
  },
  // Events treffen in Battle Royale nur ein Gebiet in der Zone
  area(m) {
    const s = m.storm, list = MAP.pois.filter(p => Math.hypot(p.x - s.x, p.z - s.z) < s.r);
    const p = list.length ? list[Math.floor(m.rng() * list.length)] : { x: s.x, z: s.z };
    return { x: p.x, z: p.z, r: Math.max(18, Math.min(48, s.r * .8)) };
  },
};
