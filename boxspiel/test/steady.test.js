import test from 'node:test';
import assert from 'node:assert/strict';
import { steadySprint } from '../js/brawl/steady.js';
import { createBrawl, step } from '../js/brawl/sim.js';

test('Mit leerer Ausdauer bleibt der Sprint im Bild ruhig', () => {
  const m = createBrawl({ players: [0, 1].map(i => ({ name: 'B' + i, skin: i, weapon: 0 })), mode: 'ffa', end: 'time', time: 60, seed: 4 });
  m.phase = 'fight'; m.wait = 999;
  const f = m.fighters[0], seen = steadySprint(), net = steadySprint(), n = [0, 0, 0], was = [false, false, false];
  const count = (i, on) => { if (on !== was[i]) { n[i]++; was[i] = on; } };
  for (let t = 0; t < 60 * 12; t++) {
    step(m, [{ move: [0, 1], yaw: Math.atan2(f.x, f.z) + 1.7, sprint: true }, { move: [0, 0] }], 1 / 60);
    count(0, f.sprint); count(1, seen(f.sprint, 1 / 60)); if (t % 3 === 0) count(2, net(f.sprint, 1 / 20)); // online kommt jeder dritte Takt
  }
  assert.ok(n[0] > 50, 'der Sprint selbst wechselt ständig'); assert.equal(n[1], 1); assert.equal(n[2], 1);
});

test('Nach dem Loslassen endet der Sprint im Bild rasch', () => {
  const seen = steadySprint(); assert.equal(seen(true, .016), true);
  assert.equal(seen(false, .1), true); assert.equal(seen(false, .2), false);
});
