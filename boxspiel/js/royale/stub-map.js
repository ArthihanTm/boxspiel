// Platzhalter-Map für Battle Royale, bis die richtige Map da ist. Sie hat genau die Schnittstelle,
// die auch js/royale/map-data.js liefern soll: MAP, groundAt, pushOut, blocked, inside.
// Alles wird beim Laden aus einem festen Zufallswert gebaut, Browser und Server sehen dieselbe Map.
import { makeRng } from '../rng.js';
import { inPolygon, clampPolygon, nearestEdge, toLocal, toWorld, spatialGrid } from './geo.js';

const TAU = Math.PI * 2, BODY = 1.8, rng = makeRng(20261221);
const SIZE = 240, RADIUS = 104;
const bounds = Array.from({ length: 18 }, (_, i) => {
  const a = i / 18 * TAU, r = RADIUS * (1 + .05 * Math.sin(i * 2.3) + .03 * Math.cos(i * 5.1));
  return [Math.sin(a) * r, Math.cos(a) * r];
});

const boxes = [], cylinders = [], ramps = [], pois = [], chests = [];
const PLACES = [
  ['plaza', 'Crowd Plaza', 0, 0, 24, 3], ['market', 'Meat Market', 0, -66, 18, 2], ['yard', 'Saw Yard', 60, -34, 17, 1],
  ['frost', 'Frost Bite', 62, 34, 17, 1], ['pit', 'Moon Pit', 0, 70, 18, 2], ['barn', 'Blackout Barn', -60, 36, 17, 1],
  ['hill', 'Thunder Hill', -62, -32, 17, 1], ['station', 'Gut Station', 34, 76, 12, 1],
];

const overlaps = (x, z, r) => [...boxes, ...ramps].some(b => Math.hypot(b.x - x, b.z - z) < r + Math.max(b.w, b.d) / 2 + 2.4) || cylinders.some(c => Math.hypot(c.x - x, c.z - z) < r + c.r + 2.4);
const insideMap = (x, z, margin) => inPolygon(bounds, x, z) && nearestEdge(bounds, x, z).d > margin;

// Gebäude mit Rampe aufs Dach, um jeden Ort herum
for (const [id, name, px, pz, r, tier] of PLACES) {
  pois.push({ id, name, x: px, z: pz, r, tier });
  const count = id === 'plaza' ? 7 : id === 'station' ? 3 : 5;
  for (let k = 0, tries = 0; k < count && tries < 80; tries++) {
    const a = rng() * TAU, d = r * (.35 + rng() * .6), x = px + Math.sin(a) * d, z = pz + Math.cos(a) * d;
    const w = 6 + Math.floor(rng() * 6), dd = 6 + Math.floor(rng() * 6), h = Math.round((3 + rng() * 2.6) * 2) / 2, rot = Math.round(rng() * 8) * Math.PI / 4;
    const len = Math.ceil(h / Math.tan(30 * Math.PI / 180));
    const [rx, rz] = toWorld({ x, z, rot }, 0, -(dd / 2 + len / 2));
    if (!insideMap(x, z, 12) || !insideMap(rx, rz, 8) || overlaps(x, z, Math.max(w, dd) / 2 + .5) || overlaps(rx, rz, len / 2 + .5)) continue;
    boxes.push({ x, z, w, d: dd, h, rot, kind: 'house', place: id });
    ramps.push({ x: rx, z: rz, w: 2.6, d: len, h, rot, place: id });
    // Truhen an den Hauswänden und eine auf dem Dach
    for (const [lx, lz] of [[w / 2 + 1.2, 0], [-(w / 2 + 1.2), dd / 4], [0, dd / 2 + 1.2]]) if (rng() < .75) { const [cx, cz] = toWorld({ x, z, rot }, lx, lz); chests.push({ x: cx, z: cz, y: 0, tier }); }
    if (rng() < .6) chests.push({ x, z, y: h, tier: Math.min(3, tier + 1) });
    k++;
  }
  // Niedrige Kisten als Deckung, auf die man springen kann
  for (let k = 0; k < 6; k++) {
    const a = rng() * TAU, d = r * (.2 + rng() * .8), x = px + Math.sin(a) * d, z = pz + Math.cos(a) * d;
    if (!insideMap(x, z, 6) || overlaps(x, z, 1.5)) continue;
    boxes.push({ x, z, w: 2.2, d: 2.2, h: rng() < .7 ? 1 : 2, rot: rng() * Math.PI, kind: 'crate', place: id });
  }
}
// Bäume und Felsen in der Wildnis
for (let k = 0, tries = 0; k < 70 && tries < 600; tries++) {
  const a = rng() * TAU, d = Math.sqrt(rng()) * RADIUS, x = Math.sin(a) * d, z = Math.cos(a) * d;
  if (!insideMap(x, z, 5) || pois.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 4) || overlaps(x, z, 1)) continue;
  if (rng() < .7) cylinders.push({ x, z, r: .55, h: 6, kind: 'tree' }); else cylinders.push({ x, z, r: 1.6 + rng(), h: 1 + Math.floor(rng() * 2), kind: 'rock' });
  k++;
}

// --- Abfragen mit Raster ---
const solids = [...boxes.map(b => ({ ...b, type: 'box' })), ...cylinders.map(c => ({ ...c, type: 'cyl' })), ...ramps.map(b => ({ ...b, type: 'ramp' }))];
const grid = spatialGrid(SIZE + 16, 8, solids), seen = new Set();
const top = s => s.h, base = s => s.y ?? 0;
const rampHeight = (s, lz) => s.h * Math.max(0, Math.min(1, lz / s.d + .5));

export function inside(x, z) { return inPolygon(bounds, x, z); }

export function groundAt(x, z, y) {
  let h = 0;
  for (const k of grid.at(x, z)) {
    const s = solids[k];
    if (s.type === 'cyl') { if (y >= top(s) - .3 && Math.hypot(x - s.x, z - s.z) < s.r + .15) h = Math.max(h, top(s)); continue; }
    const [lx, lz] = toLocal(s, x, z);
    if (s.type === 'ramp') { if (Math.abs(lx) < s.w / 2 && Math.abs(lz) < s.d / 2) { const r = rampHeight(s, lz); if (y >= r - .5) h = Math.max(h, r); } continue; }
    if (y >= top(s) - .3 && Math.abs(lx) < s.w / 2 + .15 && Math.abs(lz) < s.d / 2 + .15) h = Math.max(h, top(s));
  }
  return h;
}

export function pushOut(x, z, y, radius) {
  for (const k of grid.near(x, z, radius + .2, seen)) {
    const s = solids[k];
    if (s.type === 'ramp' || y >= top(s) - .3 || y + BODY <= base(s)) continue;
    if (s.type === 'cyl') {
      const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz) || 1e-6, min = s.r + radius;
      if (d < min) { x = s.x + dx / d * min; z = s.z + dz / d * min; }
      continue;
    }
    let [lx, lz] = toLocal(s, x, z);
    const hw = s.w / 2, hd = s.d / 2, cx = Math.max(-hw, Math.min(hw, lx)), cz = Math.max(-hd, Math.min(hd, lz)), dx = lx - cx, dz = lz - cz, d = Math.hypot(dx, dz);
    if (d >= radius) continue;
    if (d > 1e-6) { lx = cx + dx / d * radius; lz = cz + dz / d * radius; }
    else if (hw - Math.abs(lx) < hd - Math.abs(lz)) lx = Math.sign(lx || 1) * (hw + radius);
    else lz = Math.sign(lz || 1) * (hd + radius);
    [x, z] = toWorld(s, lx, lz);
  }
  return clampPolygon(bounds, x, z, radius);
}

export function blocked(x, y, z) {
  if (!inPolygon(bounds, x, z)) return true;
  for (const k of grid.at(x, z)) {
    const s = solids[k];
    if (s.type === 'cyl') { if (y >= base(s) && y < top(s) && Math.hypot(x - s.x, z - s.z) < s.r) return true; continue; }
    const [lx, lz] = toLocal(s, x, z);
    if (Math.abs(lx) >= s.w / 2 || Math.abs(lz) >= s.d / 2) continue;
    if (s.type === 'ramp' ? y >= 0 && y < rampHeight(s, lz) : y >= base(s) && y < top(s)) return true;
  }
  return false;
}

// --- Wegenetz für Bots: Raster auf freiem Boden, dazu Rampen hinauf aufs Dach ---
const free = (x, z, pad) => insideMap(x, z, pad) && !blocked(x, .5, z) && !blocked(x + pad, .5, z) && !blocked(x - pad, .5, z) && !blocked(x, .5, z + pad) && !blocked(x, .5, z - pad);
const walkable = (a, b) => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .5);
  for (let i = 1; i < n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (!free(x, z, .6)) return false; }
  return true;
};
const nodes = [], links = [], STEP = 7, at = new Map();
for (let i = -15; i <= 15; i++) for (let j = -15; j <= 15; j++) {
  const x = i * STEP, z = j * STEP;
  if (free(x, z, 1.2)) { at.set(i + ',' + j, nodes.length); nodes.push([x, z, 0]); }
}
for (const [key, a] of at) {
  const [i, j] = key.split(',').map(Number);
  for (const [di, dj] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const b = at.get((i + di) + ',' + (j + dj));
    if (b !== undefined && walkable(nodes[a], nodes[b])) links.push([a, b]);
  }
}
const closest = (x, z) => nodes.reduce((best, n, k) => n[2] === 0 && Math.hypot(n[0] - x, n[1] - z) < best.d ? { k, d: Math.hypot(n[0] - x, n[1] - z) } : best, { k: -1, d: Infinity });
ramps.forEach((r, k) => {
  const house = boxes.find(b => b.kind === 'house' && b.place === r.place && Math.abs(b.h - r.h) < .01 && Math.hypot(b.x - r.x, b.z - r.z) < r.d / 2 + Math.max(b.w, b.d) / 2 + .5);
  const [bx, bz] = toWorld(r, 0, -r.d / 2 - 1.2), foot = closest(bx, bz);
  if (!house || foot.d > STEP * 1.6 || !free(bx, bz, .8)) return;
  const low = nodes.push([bx, bz, 0]) - 1, high = nodes.push([...toWorld(r, 0, r.d / 2 - .8), r.h]) - 1, roof = nodes.push([house.x, house.z, house.h]) - 1;
  links.push([foot.k, low], [low, high], [high, roof]);
});

// Truhen nur an freien Stellen
const goodChests = chests.filter(c => c.y > 0 ? groundAt(c.x, c.z, c.y + .5) === c.y : free(c.x, c.z, .7)).map(c => ({ ...c, x: Math.round(c.x * 10) / 10, z: Math.round(c.z * 10) / 10 }));
for (let k = 0, tries = 0; k < 14 && tries < 400; tries++) { // ein paar einzelne in der Wildnis
  const a = rng() * TAU, d = Math.sqrt(rng()) * RADIUS * .9, x = Math.round(Math.sin(a) * d * 10) / 10, z = Math.round(Math.cos(a) * d * 10) / 10;
  if (!free(x, z, 1) || pois.some(p => Math.hypot(p.x - x, p.z - z) < p.r)) continue;
  goodChests.push({ x, z, y: 0, tier: 1 }); k++;
}
const finals = [...pois.map(p => [p.x, p.z]), ...nodes.filter(n => n[2] === 0 && insideMap(n[0], n[1], 30)).filter((_, k) => k % 37 === 0).map(n => [n[0], n[1]])]
  .filter(([x, z]) => free(x, z, 1)).slice(0, 10);

export const MAP = {
  id: 'stub', name: 'Test Island', size: SIZE, bounds,
  boxes: boxes.map(({ place, kind, ...b }) => ({ ...b, kind })), cylinders, ramps: ramps.map(({ place, ...r }) => r),
  pois, chests: goodChests, nav: { nodes, links }, finals,
};
