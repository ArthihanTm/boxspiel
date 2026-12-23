// Fünfte Waffenlieferung, zweiter Teil: Betonmischer mit Mauern auf Zeit, Kuckucksuhr und Papierflieger.
import { here, use } from './place.js';
import { WEAPONS } from './weapons.js';
import { aimAt, attackOf, blast, enemies, hurt, melee, powerOf, put, size, untouchable } from './sim.js';
import { cast, origin, shoot } from './skills.js';
import { fizzle } from './gadget-skills.js';
import { FORT, WALL, boxesOf, cut, wallAt } from './walls.js';

const idOf = f => WEAPONS[f.weapon].id, gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), turn = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const CEMENT = { stuck: 2, reach: 3.2 };
export const CLOCK = { beat: .8, window: .15, on: 2, off: .6, back: 3, alarm: 10, cap: 100 };
export const PLANE = { time: 5, hover: 6, speed: [10, 19], turn: 5, r: 2.3, high: [7.5, 40] };
export const JUMBO = { time: 7, speed: [7.5, 14], turn: 2.6, seats: 3, grab: 2.1, shakes: 7, crash: 120 };

// --- Kuckucksuhr ---
// Der Takt läuft für alle gleich mit der Uhr des Kampfes. Abstand zum nächsten Schlag in Sekunden.
export const offBeat = t => { const p = ((t % CLOCK.beat) + CLOCK.beat) % CLOCK.beat; return Math.min(p, CLOCK.beat - p); };
export const onBeat = t => offBeat(t) <= CLOCK.window;
// Übers Netz zählt der Takt, den der Spieler beim Drücken gesehen hat
const heard = (m, f) => m.t - (f.act?.t ?? 0) - (f.bot ? 0 : m.delay?.[f.id] ?? 0);

// Wo jemand war und wie viel Leben er hatte. Steht am Kampf und bleibt auf dem Server.
function remember(m, f) {
  const all = (m.trail ??= {})[f.id] ??= { life: f.deaths, list: [] };
  if (all.life !== f.deaths) { all.life = f.deaths; all.list = []; }
  const last = all.list.at(-1); if (last && m.t - last.t < .1) return;
  all.list.push({ t: m.t, x: f.x, y: f.y, z: f.z, hp: f.hp });
  while (all.list.length > 1 && all.list[1].t <= m.t - CLOCK.back) all.list.shift();
}
const fits = (m, p) => {
  if (!here.inside(p.x, p.z) && here.arena || m.storm && Math.hypot(p.x - m.storm.x, p.z - m.storm.z) > m.storm.r) return false;
  const q = { x: p.x, y: p.y, z: p.z, vy: 0 }; here.push(q); return Math.hypot(q.x - p.x, q.z - p.z) < .1 && Math.abs(q.y - p.y) < .1;
};
function rewind(m, f, emit) {
  const all = m.trail?.[f.id], list = all && all.life === f.deaths ? all.list : [], then = list[0]; if (!then) { fizzle(f, emit, 'time'); return; }
  const spot = list.find(p => fits(m, p)), from = { x: f.x, y: f.y, z: f.z }; // der älteste Platz, der noch frei ist
  if (spot) Object.assign(f, { x: spot.x, y: spot.y, z: spot.z, vx: 0, vy: 0, vz: 0, air: spot.y > here.ground(spot.x, spot.z, spot.y + .1) + .15, drop: undefined, snap: undefined, tow: undefined });
  f.hp = Math.min(f.max, then.hp); all.list = []; cast(f, .2); emit('rewind', { who: f.id, ...from });
}
// Alarm: jeder Schaden wird je Gegner mitgezählt
export function count(a, f, dmg, o) { if (a?.alarm && !o.echo && dmg > 0) { const s = a.alarm.sum; s[f.id] = Math.min(CLOCK.cap, (s[f.id] ?? 0) + dmg); } }
function ring(m, f, emit) {
  const { sum } = f.alarm; f.alarm = undefined; emit('ring', { who: f.id });
  for (const [i, n] of Object.entries(sum)) { const e = m.fighters[i]; if (e.alive) { emit('rung', { who: e.id, by: f.id }); hurt(m, e, n / powerOf(m, f.weapon), f.id, { weapon: f.weapon, gore: .8, even: true, echo: true, pure: true, cap: CLOCK.cap }, emit); } }
}

// --- Betonmischer ---
const NET = () => { // Wegenetz der Insel: Nachbarn, Lage im Haus und ein Raster zum Suchen
  if (NET.made) return NET.made;
  const { nodes, links } = here.map.nav, next = nodes.map(() => []), cells = new Map(), key = (x, z) => Math.floor(x / 8) * 4096 + Math.floor(z / 8);
  for (const [a, b] of links) { next[a].push(b); next[b].push(a); }
  nodes.forEach((n, i) => { const k = key(n[0], n[1]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
  const ground = here.plain?.ground ?? here.ground, open = nodes.map(n => ground(n[0], n[1], 999) - n[2] < .1);
  return NET.made = { nodes, next, open, near(x, z, r) { const out = []; for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) out.push(...cells.get(i * 4096 + j) ?? []); return out; } };
};
// Kommt man aus jedem Raum neben den Mauern noch ins Freie?
function exits(walls, at) {
  if (here.arena) return true;
  const { nodes, next, open, near } = NET(), p = i => ({ x: nodes[i][0], y: nodes[i][2], z: nodes[i][1] }), shut = (a, b) => !!cut(walls, p(a), p(b), .8, .3), safe = new Set();
  for (const start of near(at.x, at.z, 14)) {
    if (open[start] || safe.has(start) || Math.abs(nodes[start][2] - at.y) > 4) continue;
    const seen = new Set([start]), list = [start]; let out = false;
    for (let k = 0; k < list.length && !out && list.length < 500; k++) for (const n of next[list[k]]) if (!seen.has(n) && !shut(list[k], n)) { if (open[n] || safe.has(n)) { out = true; break; } seen.add(n); list.push(n); }
    if (!out) return false; for (const i of seen) safe.add(i);
  }
  return true;
}
// Steht ein Teil einer Truhe, Kiste oder Figur im Weg?
const near = (b, p, pad) => { const dx = p.x - b.x, dz = p.z - b.z; return Math.abs(dx * b.c - dz * b.s) < b.hw + pad && Math.abs(dx * b.s + dz * b.c) < b.hd + pad; };
const chests = (m, w) => here.arena ? [] : [...here.map.chests, ...m.drops ?? []].filter(c => gap(c, w) < 7 && Math.abs(c.y - w.y) < 3);
const stands = (m, b, but) => m.fighters.some(e => e.alive && e.id !== but && e.y < b.y1 && e.y + 1.8 > b.y0 && near(b, e, .46));
// Was neben einer neuen Mauer von f stehen bleibt: von den eigenen nur die jüngste
const others = (m, f) => { const mine = (m.walls ?? []).filter(w => w.by === f.id).slice(1 - WALL.most); return (m.walls ?? []).filter(w => w.by !== f.id || mine.includes(w)); };
function raise(m, f, w, emit) {
  m.walls = [...others(m, f), { id: m.next++, by: f.id, t: 0, ...w }]; use(m.place, m.walls); emit('wall', { who: f.id, x: w.x, y: w.y, z: w.z });
  for (const e of m.fighters) if (e.alive) here.push(e); // wer knapp daneben steht, wird nach draußen geschoben
}
function slab(m, f, emit) {
  for (const d of [CEMENT.reach, 2.6, 4, 2, 4.8]) {
    const x = f.x + Math.sin(f.yaw) * d, z = f.z + Math.cos(f.yaw) * d, c = Math.cos(f.yaw), s = Math.sin(f.yaw);
    const feet = [-1, -.5, 0, .5, 1].map(k => [x + c * k * WALL.hw, z - s * k * WALL.hw]), ys = feet.map(([a, b]) => here.ground(a, b, f.y + .8)); if (!here.arena && !feet.every(([a, b]) => here.inside(a, b) || here.ground(a, b, f.y + .8) > here.base(a, b) + .2) || here.arena && !here.inside(x, z, .6)) continue;
    const y = Math.min(...ys), top = Math.max(...ys); if (top - y > 1.6 || Math.abs(y - f.y) > 2.2) continue;
    const w = { kind: 'slab', weapon: f.weapon, x, y, z, rot: f.yaw, lift: Math.round((top - y) * 100) / 100, hp: WALL.hp, max: WALL.hp, time: WALL.time }, [b] = boxesOf(w);
    if (stands(m, b) || chests(m, w).some(o => near(b, o, 1.3)) || here.walled?.(f, { x: x - Math.sin(f.yaw) * .4, y: f.y, z: z - Math.cos(f.yaw) * .4 }) || !exits([...others(m, f), w], w)) continue;
    raise(m, f, w, emit); return true;
  }
  return false;
}
function fort(m, f, emit) {
  const w = { kind: 'fort', weapon: f.weapon, x: f.x, y: here.ground(f.x, f.z, f.y + .3), z: f.z, rot: f.yaw, hp: FORT.hp, max: FORT.hp, time: FORT.time }, all = boxesOf(w), held = chests(m, w);
  // Teile, die eine Truhe verstellen oder in jemandem stehen, fehlen einfach
  const skip = all.filter(b => held.some(o => near(b, o, .9)) || stands(m, b, f.id)).map(b => b.i); let made = { ...w, ...(skip.length && { skip }) };
  if (!exits([...others(m, f), made], w)) for (const side of [[6, 7], [0, 1], [2, 3], [4, 5], [0, 1, 2, 3, 4, 5, 6, 7]]) { made = { ...w, skip: [...new Set([...skip, ...side])] }; if (exits([...others(m, f), made], w)) break; }
  raise(m, f, made, emit);
}
// Eine Mauer steckt Schaden ein und fällt um. a: wer sie trifft
export function batter(m, w, dmg, weapon, emit) {
  if (!m.walls?.includes(w) || m.phase !== 'fight') return;
  w.hp -= dmg * (typeof weapon === 'number' ? powerOf(m, weapon) : 1); if (w.hp <= 0) topple(m, w, emit);
}
function topple(m, w, emit) { m.walls = m.walls.filter(o => o !== w); if (!m.walls.length) m.walls = undefined; use(m.place, m.walls); emit('rubble', { x: w.x, y: w.y, z: w.z, rot: w.rot, fort: w.kind === 'fort' ? 1 : 0 }); }
export function stepWalls(m, dt, emit) { for (const w of [...m.walls]) if ((w.t += dt) >= w.time) topple(m, w, emit); }
export const wallHit = (m, x, y, z) => wallAt(m.walls, x, y, z);
export const behind = (m, a, b, up) => !!m.walls && !!cut(m.walls, a, b, up);
// Hiebe und Explosionen treffen auch Mauern
export function hack(m, f, o, emit) { if (m.walls) for (const w of m.walls) { const p = { x: f.x + Math.sin(f.yaw) * Math.min(o.range, 2.6), z: f.z + Math.cos(f.yaw) * Math.min(o.range, 2.6), y: f.y }; if (cut([w], f, p, .6)) batter(m, w, o.dmg, f.weapon, emit); } }
export function shake(m, at, r, dmg, weapon, emit) { if (m.walls) for (const w of m.walls) if (boxesOf(w).some(b => near(b, at, r) && (at.y ?? 0) < b.y1 + r)) batter(m, w, dmg, weapon, emit); }

// --- Papierflieger: das Flugzeug ist ein Geschoss, das der Server nach der Blickrichtung des Piloten steuert ---
export const planeOf = (m, f) => f.fly ? m.shots.find(s => s.id === f.fly.id) : undefined;
// Von wo aus f gerade schaut: aus dem Flugzeug oder aus dem eigenen Kopf
export const seatOf = (m, f) => { const s = f && planeOf(m, f); return s ? { ...f, x: s.x, y: s.y - 1.62, z: s.z } : f; };
function launch(m, f, kind) {
  const big = kind === 'jumbo', o = origin(f), cp = Math.cos(f.pitch), x = Math.sin(f.yaw) * cp, y = Math.sin(f.pitch), z = Math.cos(f.yaw) * cp;
  f.fly = { id: m.next, down: true, up: true }; f.act = f.ch = null;
  let d = big ? 1.4 : .8; while (d > .1 && here.solid(o.x + x * d, o.y + y * d, o.z + z * d)) d -= .2;
  put(m, 'shots', { kind, by: f.id, weapon: f.weapon, x: o.x + x * d, y: o.y + y * d + (big ? .5 : 0), z: o.z + z * d, vx: 0, vy: 0, vz: 0, yaw: f.yaw, pitch: f.pitch, t: 0, left: big ? JUMBO.time : PLANE.time, plane: true, hit: {} });
}
const riders = (m, s) => m.fighters.filter(e => e.carry?.id === s.id);
function unload(m, s, emit) {
  for (const e of riders(m, s)) {
    const high = e.y - here.ground(e.x, e.z, e.y + .2); e.carry = undefined; s.hit[e.id] = s.t + 2; e.vx = e.vz = 0; e.vy = -2; e.air = true; here.push(e);
    if (high > 2.5) e.drop = { by: s.by, weapon: s.weapon, dmg: Math.min(JUMBO.crash, 45 + high * 13) }; // tiefer Fall, harte Landung
    emit('dropped', { who: e.id, by: s.by });
  }
}
// Eingabe des Piloten: gelenkt wird mit dem Blick, der Körper steht still
export function pilot(m, f, input, dt, emit) {
  const s = planeOf(m, f), still = { move: [0, 0], yaw: f.yaw, pitch: 0 }; if (!s) { f.fly = undefined; return still; }
  const c = f.fly, k = (s.kind === 'jumbo' ? JUMBO : PLANE).turn * dt;
  if (Number.isFinite(input.yaw)) s.yaw += clamp(turn(input.yaw - s.yaw), -k, k); s.pitch += clamp((input.pitch ?? 0) - s.pitch, -k, k);
  const press = input.attack && !c.down, leave = input.jump && !c.up; c.down = !!input.attack; c.up = !!input.jump;
  if (input.ability && !f.cd && s.kind === 'plane' && !s.stop) { s.stop = PLANE.hover; f.cd = WEAPONS[f.weapon].abi.cd; emit('ability', { who: f.id, weapon: f.weapon }); }
  if (press && s.stop) { s.stop = undefined; s.left = Math.max(s.left, 2.5); emit('relaunch', { who: f.id }); }
  else if (press && s.kind === 'jumbo') unload(m, s, emit);
  if (leave) s.done = true; // Springen holt einen zurück in den eigenen Körper
  return still;
}
function crashPlane(m, s, emit) {
  const f = m.fighters[s.by], big = s.kind === 'jumbo'; unload(m, s, emit);
  if (f.fly?.id === s.id) { f.fly = undefined; if (f.alive) { cast(f, .4); emit('home', { who: f.id }); } }
  if (m.phase !== 'fight') return;
  emit('boom', { kind: 'plane', x: s.x, y: s.y, z: s.z, r: big ? 3.4 : PLANE.r });
  blast(m, { x: s.x, z: s.z, y: Math.max(0, s.y - 1) }, big ? 3.4 : PLANE.r, big ? 55 : attackOf({ weapon: s.weapon }).dmg, 6, s.by, { weapon: s.weapon, selfless: true, gore: 1, far: true, lift: 3, from: { x: s.x, z: s.z } }, emit);
}
export function stepPlane(m, s, dt, emit) {
  const f = m.fighters[s.by], big = s.kind === 'jumbo', land = here.arena ? 0 : 1; s.t += dt;
  if (!f.alive || f.fly?.id !== s.id || idOf(f) !== 'plane') { unload(m, s, emit); if (f.fly?.id === s.id) f.fly = undefined; emit('boom', { kind: 'paper', x: s.x, y: s.y, z: s.z, r: 1 }); return false; }
  if (s.done) { crashPlane(m, s, emit); return false; }
  const v = s.stop ? 0 : (big ? JUMBO : PLANE).speed[land], cp = Math.cos(s.pitch); s.vx = Math.sin(s.yaw) * cp * v; s.vy = Math.sin(s.pitch) * v; s.vz = Math.cos(s.yaw) * cp * v;
  if (s.stop) { if ((s.stop -= dt) <= 0) s.stop = undefined; } else if ((s.left -= dt) <= 0) { crashPlane(m, s, emit); return false; }
  const p = { x: s.x + s.vx * dt, z: s.z + s.vz * dt }, low = here.arena ? 0 : here.base(p.x, p.z);
  if (big && !(here.arena ? here.inside(p.x, p.z, 1.2) : here.map && here.inside(p.x, p.z, 3)) && !here.solid(p.x, s.y, p.z)) { // der Jumbo bleibt über der Insel
    const q = (here.plain ?? here).clamp(p.x, p.z, here.arena ? 1.3 : 3.2, s.y); if (Math.hypot(q.x - p.x, q.z - p.z) < 5) Object.assign(p, q);
  }
  const y = Math.min(s.y + s.vy * dt, low + PLANE.high[land]);
  if (y < low + .15 || here.solid(p.x, y, p.z)) { const w = wallHit(m, p.x, y, p.z); if (w) batter(m, w, attackOf(f).dmg, s.weapon, emit); crashPlane(m, s, emit); return false; }
  Object.assign(s, p, { y });
  if (big) {
    let seats = JUMBO.seats - riders(m, s).length;
    for (const e of enemies(m, f)) if (seats && !e.carry && !e.giant && !e.chute && !untouchable(e) && !(s.hit[e.id] > s.t) && Math.hypot(e.x - s.x, e.y + 1 - s.y, e.z - s.z) < JUMBO.grab) {
      e.carry = { id: s.id, by: f.id, n: JUMBO.seats - seats, shakes: 0, down: true }; e.act = e.ch = null; e.snap = e.tow = e.scope = undefined; if (e.fly) e.fly = undefined; seats--; emit('curse', { who: e.id, by: f.id, kind: 'carry' });
    }
    return true;
  }
  for (const e of enemies(m, f)) if (!untouchable(e) && !e.chute && Math.hypot(e.x - s.x, e.y + size(e) - s.y, e.z - s.z) < .45 + .62 * size(e)) { crashPlane(m, s, emit); return false; }
  return true;
}
// Mitgenommen: man hängt unter dem Jumbo und kann sich losstrampeln. Danach fällt man, ohne sich wehzutun.
export function carried(m, f, input, emit) {
  const c = f.carry, s = m.shots.find(o => o.id === c.id); if (!s) { f.carry = undefined; return; }
  const press = !!(input.jump || input.dodge || input.attack); if (press && !c.down) { c.shakes++; emit('shake', { who: f.id, n: c.shakes }); } c.down = press;
  const k = (c.n - 1) * .75, x = s.x + Math.cos(s.yaw) * k, z = s.z - Math.sin(s.yaw) * k, y = Math.max(s.y - 2.3, here.ground(x, z, s.y - 1.5));
  Object.assign(f, { x, z, y, vx: 0, vy: 0, vz: 0, air: true, sprint: false }); here.push(f); if (Number.isFinite(input.yaw)) f.yaw = input.yaw;
  if (c.shakes < JUMBO.shakes) return;
  f.carry = undefined; f.safe = Math.max(f.safe, .5); s.hit[f.id] = s.t + 2; emit('loose', { who: f.id });
}

// --- Angriffe, Fähigkeiten, Ultimates ---
export function fireWorks(m, f, a, emit) {
  switch (idOf(f)) {
    case 'cement': shoot(m, f, 'splat', aimAt(m, f, a.range), { speed: 17, up: 2.6, grav: 12, dmg: a.dmg, life: 2, r: .4, boom: 1.9, gore: a.gore, curse: { stuck: CEMENT.stuck } }); return true;
    case 'cuckoo': { const hit = onBeat(heard(m, f)); if (hit) emit('beat', { who: f.id }); melee(m, f, { ...a, dmg: a.dmg * (hit ? CLOCK.on : CLOCK.off) }, emit); return true; }
    case 'plane': launch(m, f, 'plane'); return true;
  }
  return false;
}
export function abilityWorks(m, f, emit) {
  switch (idOf(f)) {
    case 'cement': if (slab(m, f, emit)) cast(f, .35); else fizzle(f, emit, 'room'); break;
    case 'cuckoo': rewind(m, f, emit); break;
    case 'plane': fizzle(f, emit, 'plane'); break; // schweben kann nur, wer schon fliegt (pilot)
    default: return false;
  }
  return true;
}
export function ultimateWorks(m, f, emit) {
  switch (idOf(f)) {
    case 'cement': fort(m, f, emit); cast(f, .3); break;
    case 'cuckoo': f.alarm = { t: CLOCK.alarm, sum: {} }; cast(f, .3); break;
    case 'plane': launch(m, f, 'jumbo'); break;
    default: return false;
  }
  return true;
}
export function tickWorks(m, f, dt, emit) {
  const id = idOf(f);
  if (id === 'cuckoo' && !f.chute) remember(m, f);
  if (f.alarm) { if (id !== 'cuckoo') f.alarm = undefined; else if ((f.alarm.t -= dt) <= 0) ring(m, f, emit); }
  if (f.fly && id !== 'plane') f.fly = undefined;
  return !f.alive;
}
