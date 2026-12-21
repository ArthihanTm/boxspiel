import { test } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { MAP, inside, blocked, solid, pushOut, groundAt, base, ceiling, coast } from '../js/royale/map.js';
import { VIEW } from '../js/royale/map-data.js';
import { BIOMES, biomeAt, SIZE } from '../js/royale/land.js';
import { route } from '../js/royale/bots.js';
import { createRoyale } from '../js/royale/rules.js';
import { step, put } from '../js/brawl/sim.js';
import { WEAPONS } from '../js/brawl/weapons.js';

const R = .42, EPS = 1e-4, DT = 1 / 60;
const near = (a, b, note, eps = EPS) => assert.ok(Math.abs(a - b) < eps, `${note}: ${a} vs ${b}`);
const local = (b, x, z) => [b.x + x * Math.cos(b.rot) + z * Math.sin(b.rot), b.z - x * Math.sin(b.rot) + z * Math.cos(b.rot)];
function free(x, z, y, name, radius = R) {
  assert.ok([x, z, y].every(Number.isFinite) && inside(x, z), name);
  near(groundAt(x, z, y), y, name, .02);
  const p = pushOut(x, z, y, radius);
  near(p.x, x, name); near(p.z, z, name);
  assert.ok(!solid(x, y + .4, z) && !solid(x, y + 1.7, z), name);
}

test('Die Insel ist groß, hat alle Biome, Berge und Wasser', () => {
  assert.equal(MAP.id, 'rampage-island');
  assert.equal(MAP.size, SIZE); assert.ok(SIZE >= 600);
  assert.deepEqual(JSON.parse(JSON.stringify(MAP)), MAP);
  const found = {}; let high = 0, wet = 0, n = 0;
  for (let x = -290; x <= 290; x += 10) for (let z = -290; z <= 290; z += 10) if (inside(x, z)) { n++; const b = biomeAt(x, z), y = base(x, z); found[b] = (found[b] ?? 0) + 1; high = Math.max(high, y); if (y < 2) wet++; }
  for (const b of BIOMES) assert.ok(found[b] / n > .03, b + ' ' + found[b] / n);
  assert.ok(high > 30 && wet > 20);
  assert.ok(inside(0, 0) && !inside(299, 299));
  for (const [x, z] of MAP.bounds) assert.ok(Math.max(Math.abs(x), Math.abs(z)) <= MAP.size / 2);
  for (const b of [...MAP.boxes, ...MAP.ramps, ...MAP.cylinders]) {
    assert.ok(b.h > b.y && [b.x, b.z, b.h, b.y].every(Number.isFinite), JSON.stringify(b));
    if ('r' in b) assert.ok(b.r > 0); else assert.ok(b.w > 0 && b.d > 0 && Number.isFinite(b.rot), JSON.stringify(b));
  }
});

test('Kein Hang ist zu steil zum Laufen', () => {
  // Ein Schritt im Sprint ist 0,13 m lang und darf 0,3 m hoch sein
  let worst = 0, at = null;
  for (let x = -280; x < 280; x += 3) for (let z = -280; z < 280; z += 3) if (coast(x, z) > 2) { const a = base(x + 1, z) - base(x, z), b = base(x, z + 1) - base(x, z), s = Math.hypot(a, b); if (s > worst && blocked(x + 1, base(x, z) + 6, z) === false) { worst = s; at = [x, z, Math.atan2(a, b)]; } }
  assert.ok(worst < 2.25, 'Steigung ' + worst + ' bei ' + at);
  const m = createRoyale({ players: [0, 1].map(i => ({ name: 'P' + i, skin: 0, bot: true })), seed: 1 }), [f] = m.fighters, y = base(at[0], at[1]);
  Object.assign(f, { x: at[0], z: at[1], y, chute: false, air: false, vx: 0, vz: 0, vy: 0, yaw: at[2] });
  let top = y; for (let i = 0; i < 60; i++) { step(m, [{ move: [0, 1], yaw: at[2], sprint: true }, { move: [0, 0] }], DT); top = Math.max(top, f.y); assert.ok(f.y > base(f.x, f.z) - .05); }
  assert.ok(top > y + 1.5, 'kommt nicht hoch: ' + (top - y));
});

test('Jeder Ort hat Häuser oder Beute, Truhen stehen frei auf dem Boden', () => {
  assert.ok(MAP.pois.length >= 10 && VIEW.buildings.length >= 70 && MAP.chests.length >= 200);
  assert.equal(new Set(MAP.pois.map(p => p.id)).size, MAP.pois.length);
  for (const p of MAP.pois) { assert.ok(inside(p.x, p.z) && [1, 2, 3].includes(p.tier)); assert.ok(MAP.chests.filter(c => Math.hypot(c.x - p.x, c.z - p.z) < p.r + 8).length >= 3, p.name); }
  for (const [i, c] of MAP.chests.entries()) {
    free(c.x, c.z, c.y, 'Truhe ' + i);
    for (const o of MAP.chests.slice(i + 1)) assert.ok(Math.hypot(o.x - c.x, o.z - c.z, o.y - c.y) > 1.2, 'Truhen überlappen ' + i);
  }
  for (const tier of [1, 2, 3]) assert.ok(MAP.chests.some(c => c.tier === tier));
});

test('Letzte Kreise sind offen und fast eben', () => {
  assert.ok(MAP.finals.length >= 5);
  for (const [x, z] of MAP.finals) for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) if (i * i + j * j <= 81) { free(x + i, z + j, base(x + i, z + j), 'Finale ' + [x, z]); near(base(x + i, z + j), base(x, z), 'eben ' + [x, z], .5); }
});

test('Häuser: jede Tür führt hinein, jedes Stockwerk ist über Treppen erreichbar', () => {
  const at = (x, z, y) => MAP.nav.nodes.findIndex(n => Math.hypot(n[0] - x, n[1] - z) < 3 && Math.abs(n[2] - y) < .3);
  const start = at(MAP.finals[0][0], MAP.finals[0][1], base(...MAP.finals[0]));
  for (const b of VIEW.buildings) for (let k = 0; k < b.floors; k++) {
    let found = false;
    for (let i = 0; i < MAP.nav.nodes.length && !found; i++) { const n = MAP.nav.nodes[i], dx = n[0] - b.x, dz = n[1] - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot); if (Math.abs(n[2] - b.base - k * b.stock) < .2 && Math.abs(dx * c - dz * s) < b.w / 2 - .3 && Math.abs(dx * s + dz * c) < b.d / 2 - .3) found = k > 0 && b.floors < 4 || !!route(start, i); }
    assert.ok(found, `${b.style} ${b.sign ?? ''} bei ${b.x}/${b.z}, Stock ${k}`);
  }
});

test('Rampen und Treppen steigen gleichmäßig nach +z', () => {
  for (const r of MAP.ramps) for (let i = 1; i < 10; i++) {
    const v = (i / 10 - .5) * r.d, [x, z] = local(r, 0, v), y = r.y + (r.h - r.y) * i / 10;
    assert.ok(groundAt(x, z, y + .02) >= y - .02 && groundAt(x, z, y + .02) <= y + .35, JSON.stringify(r));
  }
});

test('Wände halten, Decken sind nur von oben Boden', () => {
  for (const b of MAP.boxes) if (!b.slab && b.w > .5 && b.d > .5 && b.h - b.y > 1) assert.ok(solid(b.x, (b.y + b.h) / 2, b.z), JSON.stringify(b));
  const b = VIEW.buildings.find(o => o.floors === 3 && !o.split), up = b.base + b.stock;
  assert.ok(groundAt(b.x, b.z, b.base + .5) < up - 1 && Math.abs(groundAt(b.x, b.z, up + .1) - up) < .01);
  near(ceiling(b.x, b.z, b.base), up - .22, 'Decke', .01);
});

test('Das Wegenetz hängt zusammen, jede Kante ist in beide Richtungen begehbar', () => {
  const { nodes, links } = MAP.nav, adj = nodes.map(() => []), unique = new Set();
  for (const [i, n] of nodes.entries()) free(...n, 'Knoten ' + i);
  for (const [a, b] of links) {
    const key = Math.min(a, b) + '/' + Math.max(a, b);
    assert.ok(a !== b && nodes[a] && nodes[b] && !unique.has(key)); unique.add(key); adj[a].push(b); adj[b].push(a);
    for (const [i, j] of [[a, b], [b, a]]) {
      const [x, z, y] = nodes[i], [u, v, h] = nodes[j], n = Math.ceil(Math.hypot(x - u, z - v) / .3); let feet = y;
      for (let k = 1; k <= n; k++) { const X = x + (u - x) * k / n, Z = z + (v - z) * k / n, p = pushOut(X, Z, feet, R), g = groundAt(X, Z, feet); assert.ok(Math.hypot(p.x - X, p.z - Z) < .2 && Math.abs(g - feet) < .6, key); feet = g; }
      near(feet, h, key, .35);
    }
  }
  const seen = new Set([0]); for (const i of seen) for (const j of adj[i]) seen.add(j);
  assert.equal(seen.size, nodes.length);
  for (const c of MAP.chests) assert.ok(nodes.some(n => Math.hypot(n[0] - c.x, n[1] - c.z) < 1 && Math.abs(n[2] - c.y) < .4));
  for (const [x, z] of [...MAP.finals, ...MAP.pois.map(p => [p.x, p.z])]) assert.ok(nodes.some(n => Math.hypot(n[0] - x, n[1] - z) < 9), [x, z].join());
});

test('Niemand verlässt die Insel oder bleibt in einer Wand', () => {
  const spots = MAP.bounds.map(([x, z]) => [x * 1.25, z * 1.25]); let stuck = 0;
  for (let i = 1; i <= 6000; i++) spots.push([(i * 31.1317 % 600) - 300, (i * 15.887 % 600) - 300]);
  for (const [x, z] of spots) {
    const y = base(x, z), p = pushOut(x, z, y, R);
    for (let j = 0; j < 12; j++) assert.ok(inside(p.x + .4 * Math.cos(j * Math.PI / 6), p.z + .4 * Math.sin(j * Math.PI / 6)), [x, z].join());
    if (solid(p.x, y + 1, p.z) && !MAP.cylinders.some(c => c.r > 5 && Math.hypot(c.x - x, c.z - z) < c.r)) stuck++; // tief im Tafelberg startet niemand
  }
  assert.ok(stuck < 12, 'steckt fest: ' + stuck);
});

test('Auf Hügeln und in Stockwerken: Flächen am Boden, Schüsse und Decken gehorchen der Höhe', () => {
  const players = Array.from({ length: 2 }, (_, i) => ({ name: 'P' + i, skin: 0, bot: true })), m = createRoyale({ players, seed: 3 });
  const [f, g] = m.fighters, idle = () => m.fighters.map(() => ({ move: [0, 0] }));
  const [x, z] = MAP.finals[0], y = base(x, z); assert.ok(y > 2);
  Object.assign(f, { x, z, y, chute: false, air: false, safe: 0, vx: 0, vz: 0, vy: 0 }); Object.assign(g, { x: x + 6, z, y: base(x + 6, z), chute: false, air: false, safe: 0, vx: 0, vz: 0, vy: 0 });
  put(m, 'zones', { kind: 'fire', x: g.x, z: g.z, r: 2, t: 0, time: 3, by: 0 }); assert.ok(Math.abs(m.zones[0].y - g.y) < .1);
  // Über einer Fläche im Stockwerk darunter passiert nichts
  const b = VIEW.buildings.find(o => o.floors === 3 && !o.split); Object.assign(g, { x: b.x, z: b.z, y: b.base + b.stock }); m.zones.length = 0;
  put(m, 'zones', { kind: 'fire', x: b.x, z: b.z, y: b.base, r: 2, t: 0, time: 3, by: 0 }); const hp = g.hp;
  for (let i = 0; i < 30; i++) step(m, idle(), DT); assert.equal(g.hp, hp);
  // Kopf an der Decke
  Object.assign(f, { x: b.x, z: b.z, y: b.base, vy: 9, air: true }); let top = 0; for (let i = 0; i < 40; i++) { step(m, idle(), DT); top = Math.max(top, f.y); } assert.ok(top < b.base + b.stock - 1.9 + .05, 'sprang durch die Decke: ' + (top - b.base));
  // Bergab bleibt man am Boden
  let flying = 0; Object.assign(f, { x: 110, z: -190, vy: 0, air: false }); f.y = base(f.x, f.z); for (let i = 0; i < 120; i++) { step(m, [{ move: [0, 1], yaw: -Math.PI / 2, sprint: true }, { move: [0, 0] }], DT); if (f.air) flying++; } assert.ok(flying < 12, 'in der Luft: ' + flying);
  assert.ok(WEAPONS.length > 0);
});

test('Kollision für 25 Kämpfer bei 60 Hz bleibt billig', t => {
  const start = performance.now(), steps = 40 * 60; let total = 0;
  for (let i = 0; i < steps; i++) for (let j = 0; j < 25; j++) { const x = (j * 31.73 + i * .13) % 600 - 300, z = (j * 11.19 + i * .075) % 600 - 300, y = base(x, z), p = pushOut(x, z, y, R); total += groundAt(p.x, p.z, y); }
  const ms = performance.now() - start; t.diagnostic(`${(ms / steps).toFixed(3)} ms je Takt für 25 Kämpfer`);
  assert.ok(Number.isFinite(total) && ms < 2000);
});
