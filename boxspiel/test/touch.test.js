import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aimPull } from '../js/brawl/input.js';

const me = { x: 0, y: 0, z: -14 }, at = (x, z) => ({ x, y: 0, z });

test('Die Zielhilfe zieht nur zu Gegnern nahe am Fadenkreuz', () => {
  const right = aimPull(me, 0, 0, [at(.5, -9)], 22), left = aimPull(me, 0, 0, [at(-.5, -9)], 22);
  assert.ok(right.off > 0 && left.off < 0);
  assert.equal(aimPull(me, 0, 0, [at(5, -12)], 22), null, 'weit neben dem Fadenkreuz');
  assert.equal(aimPull(me, 0, 0, [at(0, -3)], 5), null, 'außer Reichweite');
});

test('Die Zielhilfe nimmt den mittigsten Gegner und rechnet über die volle Drehung hinweg', () => {
  const a = at(.1, -9), b = at(-.8, -9);
  assert.equal(aimPull(me, 0, 0, [b, a], 22).off, aimPull(me, 0, 0, [a], 22).off);
  assert.ok(Math.abs(aimPull(me, Math.PI * 2, 0, [a], 22).off - aimPull(me, 0, 0, [a], 22).off) < 1e-9);
});

test('Die Zielhilfe verrät niemanden hinter einer Säule', () => {
  const c = 10.5 * Math.SQRT1_2, from = { x: c, y: 0, z: c - 4 };
  assert.equal(aimPull(from, 0, 0, [at(c, c + 3)], 22), null);
  assert.ok(aimPull(from, 0, 0, [at(c, c - 2)], 22));
});
