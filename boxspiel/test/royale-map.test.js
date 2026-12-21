import { test } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { MAP, inside, blocked, pushOut, groundAt } from '../js/royale/map.js';

const R = .42, EPS = 1e-5;
const near = (a, b, note) => assert.ok(Math.abs(a - b) < EPS, `${note}: ${a} vs ${b}`);
const local = (b, x, z) => [b.x + x * Math.cos(b.rot) + z * Math.sin(b.rot), b.z - x * Math.sin(b.rot) + z * Math.cos(b.rot)];
function free(x, z, y, name, radius = R) {
  assert.ok([x, z, y].every(Number.isFinite) && inside(x, z), name);
  near(groundAt(x, z, y), y, name);
  const p = pushOut(x, z, y, radius);
  near(p.x, x, name); near(p.z, z, name);
  assert.ok(!blocked(x, y + .01, z) && !blocked(x, y + 1.78, z), name);
}

test('Royale map is portable, bounded and uses valid solid dimensions', () => {
  assert.equal(MAP.id, 'knockout-cay');
  assert.equal(MAP.size, 240);
  assert.deepEqual(JSON.parse(JSON.stringify(MAP)), MAP);
  assert.ok(inside(0, 0) && !inside(120, 120));
  assert.ok(blocked(0, -1, 0) && blocked(0, 100, 121));
  for (const [x, z] of MAP.bounds) assert.ok(inside(x, z) && Math.max(Math.abs(x), Math.abs(z)) <= MAP.size / 2);
  for (const b of [...MAP.boxes, ...MAP.ramps, ...MAP.cylinders]) {
    assert.ok(b.h > (b.y ?? 0) && Object.values(b).every(Number.isFinite));
    if ('r' in b) assert.ok(b.r > 0);
    else {
      assert.ok(b.w > 0 && b.d > 0 && Number.isFinite(b.rot));
      for (const s of [-1, 1]) for (const t of [-1, 1])
        assert.ok(inside(...local(b, s * b.w / 2, t * b.d / 2)), JSON.stringify(b));
    }
  }
});

test('Loot and named landing spots are inside, unobstructed, spaced and on the correct surface', () => {
  assert.equal(new Set(MAP.pois.map(p => p.id)).size, MAP.pois.length);
  assert.ok(MAP.chests.length >= 25 * 3 && MAP.pois.length >= 6);
  for (const p of MAP.pois) {
    free(p.x, p.z, 0, p.name, 1);
    assert.ok(p.name && p.r > 0 && [1, 2, 3].includes(p.tier));
    assert.ok(MAP.chests.filter(c => Math.hypot(c.x - p.x, c.z - p.z) < p.r).length >= 5, p.name);
  }
  for (const [i, c] of MAP.chests.entries()) {
    free(c.x, c.z, c.y, 'chest ' + i, .94);
    near(groundAt(c.x, c.z, Infinity), c.y, 'drop height ' + i);
    assert.ok([1, 2, 3].includes(c.tier));
    for (const other of MAP.chests.slice(i + 1)) assert.ok(Math.hypot(other.x - c.x, other.z - c.z) > 2, 'chest overlap');
  }
  for (const tier of [1, 2, 3]) assert.ok(MAP.chests.some(c => c.tier === tier));
});

test('Final circles leave a continuous open floor with room for a fighter at the rim', () => {
  assert.ok(MAP.finals.length >= 3);
  for (const [x, z] of MAP.finals) {
    for (let i = -24; i <= 24; i++) for (let j = -24; j <= 24; j++)
      if (i * i + j * j <= 24 * 24) free(x + i / 2, z + j / 2, 0, 'final ' + [x, z]);
  }
});

test('Bridge, rotated walls, round posts and raised decks use the same collision as projectiles', () => {
  const b = MAP.boxes.find(b => b.y > 2 && b.w > 20);
  free(b.x, b.z, 0, 'underpass');
  assert.ok(!blocked(b.x, b.y - .02, b.z) && blocked(b.x, b.y + .02, b.z));
  assert.equal(groundAt(b.x, b.z, 0), 0);
  free(b.x, b.z, b.h, 'bridge deck');
  for (const obj of [...MAP.boxes, ...MAP.cylinders]) {
    const { x, z, y, h } = obj;
    assert.ok(blocked(x, (y + h) / 2, z));
    const p = pushOut(x, z, y, R);
    assert.ok(Math.hypot(p.x - x, p.z - z) >= R && !blocked(p.x, y + .31, p.z), JSON.stringify(obj));
    near(groundAt(x, z, h), h, 'solid top');
  }
  const wall = MAP.boxes.find(b => b.rot !== 0 && b.w > b.d && b.h < 1.3);
  const [x, z] = local(wall, 0, wall.d / 2 + .1);
  const p = pushOut(x, z, 0, R), [a, b2] = local(wall, 0, wall.d / 2 + R);
  near(p.x, a, 'rotated normal x'); near(p.z, b2, 'rotated normal z');
});

test('Ramp rise follows local +z and is continuous at the lip from either direction', () => {
  for (const ramp of MAP.ramps) {
    for (const dir of [-1, 1]) {
      let feet = dir < 0 ? ramp.h : 0;
      const steps = Math.ceil((ramp.d + 1) / (7.8 / 60));
      for (let i = 0; i <= steps; i++) {
        const v = dir * (i / steps - .5) * (ramp.d + 1), [x, z] = local(ramp, 0, v);
        const h = Math.min(1, Math.max(0, v / ramp.d + .5)) * ramp.h;
        const p = pushOut(x, z, feet, R);
        near(p.x, x, 'ramp x'); near(p.z, z, 'ramp z');
        feet = groundAt(x, z, feet);
        near(feet, h, 'slope');
        if (h > .01) assert.ok(blocked(x, h - .01, z));
        assert.ok(!blocked(x, h + .01, z));
      }
    }
  }
});

test('The bot graph reaches every chest, landing spot and final, and every link works both ways', () => {
  const { nodes, links } = MAP.nav, adj = nodes.map(() => []), unique = new Set();
  for (const [i, xyz] of nodes.entries()) free(...xyz, 'node ' + i);
  for (const [a, b] of links) {
    assert.ok(Number.isInteger(a) && Number.isInteger(b) && a !== b && nodes[a] && nodes[b]);
    const key = Math.min(a, b) + '/' + Math.max(a, b);
    assert.ok(!unique.has(key)); unique.add(key);
    adj[a].push(b); adj[b].push(a);
    for (const [i, j] of [[a, b], [b, a]]) {
      const [x, z, y] = nodes[i], [u, v, h] = nodes[j], steps = Math.ceil(Math.hypot(x - u, z - v) / .13);
      let feet = y;
      for (let k = 1; k <= steps; k++) {
        const s = k / steps, X = x + (u - x) * s, Z = z + (v - z) * s;
        const p = pushOut(X, Z, feet, R);
        assert.ok(Math.abs(p.x - X) + Math.abs(p.z - Z) < EPS && inside(X, Z), key);
        feet = groundAt(X, Z, feet);
        assert.ok(Math.abs(feet - (y + (h - y) * s)) < EPS && !blocked(X, feet + 1.7, Z), key);
      }
    }
  }
  const visited = new Set([0]);
  for (const i of visited) for (const j of adj[i]) visited.add(j);
  assert.equal(visited.size, nodes.length);
  const at = (x, z, y = 0) => nodes.some(([a, b, c]) => Math.hypot(a - x, b - z, c - y) < EPS);
  for (const p of [...MAP.chests, ...MAP.pois]) assert.ok(at(p.x, p.z, p.y));
  for (const [x, z] of MAP.finals) assert.ok(at(x, z));
});

test('Players stay inside at corners and recover from deep overlaps without oscillating', () => {
  const positions = MAP.bounds.map(([x, z]) => [x * 1.25, z * 1.25]);
  for (let i = 1; i <= 6000; i++) positions.push([(i * 31.1317 % 300) - 150, (i * 15.887 % 300) - 150]);
  for (const [x, z] of positions) {
    const p = pushOut(x, z, 0, R), q = pushOut(p.x, p.z, 0, R);
    near(p.x, q.x, 'x stable'); near(p.z, q.z, 'z stable');
    assert.ok(!blocked(p.x, .31, p.z));
    for (let j = 0; j < 12; j++) assert.ok(inside(p.x + R * Math.cos(j * Math.PI / 6), p.z + R * Math.sin(j * Math.PI / 6)));
  }
});

test('Collision budget for 25 fighters at 60 Hz', t => {
  // 40 Sekunden Spielzeit. Auch mit parallelen Tests unter 5 % eines CPU-Kerns bleiben.
  const start = performance.now(), steps = 40 * 60;
  let total = 0;
  for (let i = 0; i < steps; i++) for (let j = 0; j < 25; j++) {
    const x = (j * 31.73 + i * .13) % 240 - 120, z = (j * 11.19 + i * .075) % 240 - 120;
    const p = pushOut(x, z, 0, R);
    total += groundAt(p.x, p.z, 0);
  }
  const ms = performance.now() - start;
  t.diagnostic(`${(ms / steps).toFixed(3)} ms/tick for 25 fighters`);
  assert.ok(Number.isFinite(total) && ms < 2000, 'collision budget exceeded');
});
