// Battle Royale: 25 Kämpfer springen auf die Map, plündern Truhen und die Zone treibt sie zusammen.
// Bis zur Reload-Grenze kommt man nach dem Tod zurück, danach ist jeder Tod endgültig.
// Die Kampfregeln selbst bleiben die der Arena, sie rufen an wenigen Stellen m.rules auf.
import { createBrawl, wound, hurt, full, groundAt } from '../brawl/sim.js';
import { WEAPONS, RARITY } from '../brawl/weapons.js';
import { makeRng } from '../rng.js';
import { ROYALE_PLACE } from './place.js';
import { canStart, inChests } from './arms.js';
import { pushOut } from './map.js';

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
  start: WEAPONS.findIndex(w => w.id === 'wood'), // ohne eigene Startwaffe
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
// Heilung und Schild: stack passt in die Tasche, time dauert das Benutzen in Sekunden
export const ITEMS = {
  snack: { name: 'Snack', heal: 50, stack: 4, time: 1.2 },
  feast: { name: 'Feast', heal: 100, stack: 2, time: 2.4 },
  shard: { name: 'Shield Potion', armor: 25, stack: 4, time: 1.1 },
  plate: { name: 'Shield Plate', armor: 50, stack: 2, time: 2 },
};
export const ARMOR = 100;
export const POUCHES = [['heal', ['snack', 'feast']], ['armor', ['shard', 'plate']]]; // Tasche 1 heilt, Tasche 2 gibt Schild
// Was die Tasche als Nächstes hergibt: das kleinste Stück, das reicht, sonst das größte. null, wenn nichts da ist oder nichts fehlt.
export function choice(f, pouch) {
  const [gives, kinds] = POUCHES[pouch], lack = gives === 'heal' ? full(f) - f.hp : ARMOR - f.armor, have = kinds.filter(k => f.kit[k] > 0);
  return lack < 1 ? null : have.find(k => ITEMS[k][gives] >= lack) ?? have.at(-1) ?? null;
}
// Supply Drop: Kiste am Ballon mit der besten Beute. Alle sehen, wo sie landet.
export const SUPPLY = { first: 65, every: 70, fall: 16, speed: 7.5, crush: 1.6 }; // crush: in diesem Umkreis ist man platt
// Seltenheit der Waffen je Truhenstufe
const ODDS = {
  1: { common: 45, uncommon: 35, rare: 15, epic: 5 },
  2: { uncommon: 30, rare: 35, epic: 25, legendary: 10 },
  3: { rare: 25, epic: 35, legendary: 30, mythic: 10 },
  4: { epic: 40, legendary: 40, mythic: 20 }, // Supply Drop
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
  players = players.map(p => ({ ...p, weapon: canStart(p.weapon) ? p.weapon : ROYALE.start })); // damit fängt jedes Leben an
  const m = createBrawl({ players, mode: 'ffa', end: 'goal', goal: 100, seed, events: true, respawn: ROYALE.back, seats: ROYALE.seats, place: ROYALE_PLACE });
  const rng = m.rng, way = MAP.drop ?? { turn: 0, swing: TAU, long: 400, side: 160, x: 0, z: 0 }, line = way.turn + (rng() - .5) * way.swing, side = (rng() - .5) * way.side; // Fluglinie: jede Insel kennt ihre lange Seite
  m.phase = 'fight'; m.royale = true; m.rules = RULES; m.wait = 50 + rng() * 20;
  m.loot = []; m.roll = 1 + Math.floor(rng() * 1e6); m.opened = [...missing(m.roll)]; m.lootId = 1; m.drops = []; m.supply = SUPPLY.first + rng() * 15;
  const goal = MAP.finals[Math.floor(rng() * MAP.finals.length)];
  m.storm = { x: 0, z: 0, r: MAP.size * .55, stage: 0, moving: false, left: STAGES[0].wait, from: null, to: null, goal, dps: 0, tick: 0 };
  aim(m, 0);
  // Alle starten aus einer Linie über der Map
  const n = m.fighters.length;
  m.fighters.forEach((f, i) => {
    const k = (i / Math.max(1, n - 1) - .5) * way.long, cx = way.x + Math.cos(line) * side, cz = way.z - Math.sin(line) * side;
    Object.assign(f, { x: cx + Math.sin(line) * k, z: cz + Math.cos(line) * k, y: ROYALE.height + (i % 3) * 1.5, vx: 0, vy: 0, vz: 0, air: true, yaw: 0 });
    f.yaw = Math.atan2(-f.x, -f.z); // Blick zur Mitte der Insel
    f.start = f.weapon; arm(f); f.chute = true; f.safe = 0;
  });
  return m;
}
// Wegpunkte unter freiem Himmel
const OPEN = MAP.nav.nodes.filter(n => Math.abs(n[2] - ROYALE_PLACE.base(n[0], n[1])) < .1 && ROYALE_PLACE.ground(n[0], n[1], 999) - n[2] < .1);
// own: Platz der Startwaffe. Sie bleibt beim Tod in der Tasche, solange man sie nicht selbst weggelegt hat.
const arm = f => { f.bag = [f.start, -1, -1]; f.own = f.slot = 0; f.weapon = f.start; f.armor = 0; f.home = null; f.pick = null; f.kit = { snack: 0, feast: 0, shard: 0, plate: 0 }; f.sip = f.want = null; };

// Nächstes Ziel der Zone: kleiner Kreis ganz im aktuellen, auf dem Weg zum letzten Kreis
function aim(m, stage) {
  const s = m.storm, next = STAGES[stage], r0 = MAP.size * .55, k = Math.min(1, (1 - next.r / r0) * (MAP.drop?.pull ?? 1));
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
// Nächste Kiste: ein freier Platz im kommenden Kreis, weg von den letzten
function callSupply(m, emit) {
  const s = m.storm, c = s.to ?? s, free = n => { const p = pushOut(n[0], n[1], n[2], 1.5); return Math.abs(p.x - n[0]) + Math.abs(p.z - n[1]) < .01; };
  const spots = OPEN.filter(n => Math.hypot(n[0] - c.x, n[1] - c.z) < Math.max(5, c.r - 6) && m.drops.every(d => Math.hypot(n[0] - d.x, n[1] - d.z) > Math.min(50, c.r * .5)));
  for (let i = 0; i < 25 && spots.length; i++) {
    const n = spots[Math.floor(m.rng() * spots.length)]; if (!free(n)) continue;
    const d = { id: m.lootId++, x: n[0], z: n[1], y: n[2], left: SUPPLY.fall }; m.drops.push(d);
    emit('supply', { x: d.x, z: d.z }); return;
  }
}
function openSupply(m, f, d, emit) {
  m.drops = m.drops.filter(o => o !== d);
  const first = lootWeapon(m.rng, 4); let second = lootWeapon(m.rng, 4); for (let i = 0; i < 5 && second === first; i++) second = lootWeapon(m.rng, 4);
  for (const weapon of [first, second]) drop(m, 'gun', d.x, d.z, d.y, { weapon });
  drop(m, 'feast', d.x, d.z, d.y); drop(m, 'plate', d.x, d.z, d.y); drop(m, 'shard', d.x, d.z, d.y, { n: 2 });
  emit('crate', { who: f.id, x: d.x, y: d.y, z: d.z });
}
// Läuft je Kämpfer und Bild über die ganze Beute, darum erst der billige Vergleich
const near = (f, p, reach = ROYALE.reach) => { const x = p.x - f.x, z = p.z - f.z; return x < reach && x > -reach && z < reach && z > -reach && Math.hypot(x, z) < reach && Math.abs((p.y ?? 0) - f.y) < 1.6; };

// Ein Nachzügler übernimmt einen Bot. Seine Startwaffe liegt da, wo die des Bots war, und kommt nach jedem Tod wieder.
export function adoptStart(f, weapon) {
  f.start = canStart(weapon) ? weapon : ROYALE.start;
  if (f.own < 0 || !f.alive || f.bag.includes(f.start)) return;
  if (f.weapon === f.bag[f.own] && f.slot === f.own) Object.assign(f, { weapon: f.start, act: null, ch: null });
  f.bag[f.own] = f.start;
}
const tierOf = i => i === ROYALE.start ? -1 : Object.keys(RARITY).indexOf(WEAPONS[i].rarity);
// Waffe in einen Platz legen. Ist keiner frei, fliegt die aktuelle raus.
// auto: im Vorbeigehen aufgesammelt, dann bleibt eine bessere Waffe in der Hand
function take(m, f, item, emit, auto = false) {
  let slot = f.bag.indexOf(-1);
  if (slot < 0) { slot = f.slot; if (slot === f.own) f.own = -1; drop(m, 'gun', f.x, f.z, f.y, { weapon: f.bag[slot] }); }
  f.bag[slot] = item.weapon; m.loot = m.loot.filter(l => l !== item);
  if (!auto || tierOf(item.weapon) > tierOf(f.weapon)) switchTo(f, slot);
  emit('loot', { who: f.id, kind: 'gun', weapon: item.weapon });
}
function switchTo(f, slot) {
  if (f.bag[slot] < 0 || slot === f.slot && f.weapon === f.bag[slot]) return;
  f.slot = slot; f.weapon = f.bag[slot]; f.act = null; f.ch = null; f.sip = f.want = null; f.cd = Math.max(f.cd, .8);
}

// Heilen und Schild anlegen: braucht Zeit, macht langsam, jede Aktion bricht ab
function consume(m, f, input, dt, emit) {
  if (input.slot >= 3 && !f.sip) f.want = { pouch: input.slot - 3, t: .7 }; // kurz merken, falls gerade noch ein Schlag läuft
  if (f.want) {
    const kind = choice(f, f.want.pouch);
    if (!kind) f.want = null;
    else if (!f.act && !f.ch && !f.stun) { f.want = null; f.sip = { kind, t: 0, time: ITEMS[kind].time }; emit('sip', { who: f.id, kind }); }
    else if ((f.want.t -= dt) <= 0) f.want = null;
  }
  if (!f.sip) return;
  if (input.attack || input.ability || input.ult || input.dodge || f.stun || f.ch) { f.sip = null; return; }
  input.sprint = false; input.move = input.move.map(v => v * .55);
  if ((f.sip.t += dt) < f.sip.time) return;
  const { kind } = f.sip, it = ITEMS[kind]; f.sip = null; f.kit[kind]--;
  if (it.heal) f.hp = Math.min(full(f), f.hp + it.heal); else f.armor = Math.min(ARMOR, f.armor + it.armor);
  emit('healed', { who: f.id, kind });
}

// Am Schirm: lenken mit Bewegung, Sprinten heißt Sturzflug
function glide(m, f, input, dt, emit) {
  if (Number.isFinite(input.yaw)) f.yaw = input.yaw;
  f.pitch = input.pitch ?? 0;
  const [side, ahead] = input.move ?? [0, 0], dive = !!input.sprint && ahead > .2, n = Math.max(1, Math.hypot(side, ahead));
  const speed = (dive ? ROYALE.glide * .6 : ROYALE.glide) / n, s = Math.sin(f.yaw), c = Math.cos(f.yaw);
  const tx = (-c * side + s * ahead) * speed, tz = (s * side + c * ahead) * speed, k = 1 - Math.exp(-2.5 * dt);
  f.vx += (tx - f.vx) * k; f.vz += (tz - f.vz) * k; f.vy = -(dive ? ROYALE.fall * 2.4 : ROYALE.fall);
  const from = f.y; f.x += f.vx * dt; f.z += f.vz * dt; f.y += f.vy * dt; f.air = true;
  // Von der alten Höhe aus: im Sturzflug fällt man in einem Schritt tiefer, als ein schräges Dach dick ist
  f.y = Math.max(f.y, groundAt(f.x, f.z, from)); ROYALE_PLACE.push(f);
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
    if ((m.supply -= dt) <= 0) { m.supply = SUPPLY.every + m.rng() * 20; if (s.r > 40) callSupply(m, emit); }
    for (const d of m.drops) if (d.left > 0 && (d.left = Math.max(0, d.left - dt)) === 0) { // wer drunter steht, wird platt
      emit('thud', { x: d.x, y: d.y, z: d.z });
      for (const f of m.fighters) if (f.alive && !f.chute && Math.hypot(f.x - d.x, f.z - d.z) < SUPPLY.crush && Math.abs(f.y - d.y) < 2.5) hurt(m, f, 9999, -1, { weapon: 'supply', how: 'squash', gore: 1 }, emit);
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
    if (f.chute && f.giant) f.giant += dt; // Final Form zählt erst ab der Landung
    if (f.chute) { glide(m, f, input, dt, emit); return true; }
    // Sprungpilze und Trampoline schleudern hoch
    if (f.vy <= .5) for (const p of MAP.pads) if (Math.abs(p.x - f.x) < 5 && Math.hypot(p.x - f.x, p.z - f.z) < p.r + .5 && f.y > p.y - 1.1 && f.y < p.y + .4) { f.y = Math.max(f.y, p.y + .05); f.vy = p.power; f.air = true; f.jumped = .2; emit('bounce', { who: f.id, x: p.x, y: p.y, z: p.z }); break; }
    if (input.slot < 3) switchTo(f, input.slot);
    consume(m, f, input, dt, emit);
    for (const l of m.loot) { // Aufheben ersetzt die Liste, ändert sie nicht
      if (!near(f, l, 1.4)) continue;
      const it = ITEMS[l.kind];
      if (it) { // so viel einstecken, wie noch in die Tasche passt
        const n = Math.min(l.n ?? 1, it.stack - f.kit[l.kind]); if (n <= 0) continue;
        f.kit[l.kind] += n; l.n = (l.n ?? 1) - n; if (!l.n) m.loot = m.loot.filter(o => o !== l);
        emit('loot', { who: f.id, kind: l.kind, n });
      }
      else if (l.kind === 'gun' && f.bag.includes(-1) && !f.bag.includes(l.weapon)) take(m, f, l, emit, true);
    }
    if (!input.use || f.useCd) return false;
    f.useCd = .35;
    const chest = MAP.chests.findIndex((c, i) => !m.opened.includes(i) && near(f, c));
    if (chest >= 0) { openChest(m, f, chest, emit); return false; }
    const crate = m.drops.find(d => !d.left && near(f, d, ROYALE.reach + .6)); if (crate) { openSupply(m, f, crate, emit); return false; }
    const gun = m.loot.filter(l => l.kind === 'gun' && near(f, l)).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0];
    if (gun) take(m, f, gun, emit);
    return false;
  },
  died(m, f, a, e) {
    for (const [i, w] of (f.bag ?? []).entries()) if (w >= 0 && i !== f.own) drop(m, 'gun', f.x, f.z, f.y, { weapon: w });
    if (f.armor > 0) drop(m, 'shard', f.x, f.z, f.y);
    for (const [kind, n] of Object.entries(f.kit ?? {})) if (n) drop(m, kind, f.x, f.z, f.y, { n });
    f.chute = false; f.armor = 0; f.kit = { snack: 0, feast: 0, shard: 0, plate: 0 }; f.sip = f.want = null;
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
