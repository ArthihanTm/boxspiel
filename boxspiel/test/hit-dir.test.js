import test from 'node:test';
import assert from 'node:assert/strict';
import { bearing, source } from '../js/brawl/hit-dir.js';
import { createBrawl, hurt, step } from '../js/brawl/sim.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} statt ${b}`);
const fight = () => {
  const m = createBrawl({ players: [0, 1].map(i => ({ name: 'B' + i, skin: i, weapon: 0 })), mode: 'ffa', end: 'time', time: 60, seed: 4 });
  m.phase = 'fight'; for (const f of m.fighters) f.safe = 0; return m;
};

test('Der Pfeil zeigt vorne, rechts, hinten und links richtig', () => {
  const f = { x: 0, z: 0 };
  // Blick nach +z: die rechte Hand zeigt nach -x
  near(bearing(f, { x: 0, z: 5 }, 0), 0); near(bearing(f, { x: -5, z: 0 }, 0), Math.PI / 2);
  near(bearing(f, { x: 5, z: 0 }, 0), -Math.PI / 2); near(Math.abs(bearing(f, { x: 0, z: -5 }, 0)), Math.PI);
  near(bearing(f, { x: 5, z: 0 }, Math.PI / 2), 0); // zum Angreifer gedreht
});

test('Nur Treffer von anderen zählen', () => {
  const m = fight(), [a, b] = m.fighters; Object.assign(a, { x: 0, z: 0 }); Object.assign(b, { x: 0, z: 6 });
  assert.deepEqual(source({ type: 'hit', who: 0, by: 1, dmg: 5 }, m, 0), { x: 0, z: 6 });
  assert.equal(source({ type: 'hit', who: 1, by: 0, dmg: 5 }, m, 0), null);
  assert.equal(source({ type: 'hit', who: 0, by: 0, dmg: 5 }, m, 0), null);
  assert.equal(source({ type: 'hit', who: 0, by: -1, dmg: 5 }, m, 0), null);
  assert.deepEqual(source({ type: 'hit', who: 0, by: -1, dmg: 5, at: { x: 3, z: 0 } }, m, 0), { x: 3, z: 0 });
});

test('Eine Falle zeigt auf sich selbst und nicht auf ihren Besitzer', () => {
  const m = fight(), [a, b] = m.fighters; Object.assign(a, { x: 0, z: 0, y: 0 }); Object.assign(b, { x: 0, z: 9, y: 0 });
  m.zones.push({ kind: 'mine', x: 1, z: 0, y: 0, t: 2, time: 20, r: 3, dmg: 20, by: 1, weapon: 0 });
  const hit = step(m, m.fighters.map(() => ({ move: [0, 0] })), 1 / 60).find(e => e.type === 'hit' && e.who === 0);
  assert.deepEqual(hit?.at, { x: 1, z: 0 });
  const seen = []; hurt(m, a, 5, 1, { weapon: 0 }, (type, e) => seen.push({ type, ...e }));
  assert.equal(seen.find(e => e.type === 'hit').at, undefined);
});
