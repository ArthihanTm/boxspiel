// Zwei Fehler aus dem Härtetest (tools/stress.js): durch schräge Dächer fallen und zu große Nachrichten
import test from 'node:test';
import assert from 'node:assert/strict';
import { snapshot, step } from '../js/brawl/sim.js';
import { SKINS } from '../js/brawl/economy.js';
import { use } from '../js/brawl/place.js';
import { MAP, groundAt } from '../js/royale/map.js';
import { ROYALE_PLACE } from '../js/royale/place.js';
import { createRoyale } from '../js/royale/rules.js';
import { forPlayer, unpack } from '../js/royale/wire.js';
import { round } from '../tools/stress.js';

const DT = 1 / 60, one = n => createRoyale({ seed: 3, players: Array.from({ length: n }, (_, i) => ({ name: 'Kämpfer ' + i, skin: i % 8, bot: i > 0, coats: SKINS.map((_, k) => k) })) });
test('Im Sturzflug landet man auf jedem schrägen Dach und steckt danach nie darin', () => {
  const m = one(2), f = m.fighters[0]; let count = 0;
  for (const r of MAP.ramps.filter(r => r.h - r.y > 1.5 && groundAt(r.x, r.z, 999) > ROYALE_PLACE.base(r.x, r.z) + 5)) for (const [dx, dz] of [[0, 0], [1, .5], [-1, -1], [.4, 2]]) for (const dive of [false, true]) {
    const x = r.x + dx, z = r.z + dz; Object.assign(f, { x, z, y: groundAt(x, z, 999) + 6.13, vx: 0, vy: 0, vz: 0, alive: true, chute: dive, air: true, hp: 200, act: null, ch: null });
    if (!dive) f.vy = -26; // aus großer Höhe ohne Schirm
    for (let i = 0; i < 90; i++) { step(m, [{ move: [0, dive ? 1 : 0], sprint: dive, yaw: i / 9 }, { move: [0, 0] }], DT); if (!f.air) break; }
    for (let i = 0; i < 12; i++) step(m, [{ move: [0, 0] }, { move: [0, 0] }], DT);
    use(m.place); assert.ok(!ROYALE_PLACE.solid(f.x, f.y + .9, f.z), `steckt fest bei ${f.x.toFixed(1)}, ${f.y.toFixed(1)}, ${f.z.toFixed(1)}`); if (!f.air) count++;
  }
  assert.ok(count > 100, String(count));
});
test('Größtes Gedränge: 25 Kämpfer, hundert Glieder, Feuer und Geschosse bleiben unter 14 KB', () => {
  const m = one(25), [me] = m.fighters; let id = 1;
  m.fighters.forEach((f, i) => Object.assign(f, { chute: false, air: false, x: 10 + i * 1.234, z: 20 + i * .567, y: 5.4321, vx: 1.23456, vz: -4.56789, hp: 123.456, weapon: i, kills: 12, score: 12 }));
  const at = () => ({ id: id++, by: 3, x: 12.3456 + id % 9, y: 6.789, z: 21.98765 - id % 7, r: .3456, t: 1.23456 });
  for (let i = 0; i < 100; i++) m.zones.push({ ...at(), kind: 'limb', part: 'arm', skin: i % 8, time: 25 });
  for (let i = 0; i < 60; i++) { m.zones.push({ ...at(), kind: 'fire', weapon: 3, time: 5, dps: 28 }); m.shots.push({ ...at(), kind: 'staple', weapon: 3, vx: 12.3456, vy: 1.23456, vz: -9.87654, life: 1.2345, roll: .45, every: .5 }); m.loot.push({ id: id++, kind: 'gun', weapon: 7, x: 11.23, z: 22.34, y: 5.67 }); }
  const msg = JSON.stringify(forPlayer(snapshot(m), me)); assert.ok(msg.length < 14000, String(msg.length));
  const got = unpack(JSON.parse(msg)); assert.equal(got.zones.filter(z => z.kind === 'fire').length, 30); assert.equal(got.zones.filter(z => z.kind === 'limb').length, 0, 'Feuer geht vor');
  for (const [i, f] of got.fighters.entries()) assert.deepEqual([f.id, f.team, f.bot, f.max, f.score, f.kills], [i, i, i > 0, m.fighters[i].max, 12, 12]);
  m.zones = m.zones.filter(z => z.kind === 'limb'); assert.equal(unpack(JSON.parse(JSON.stringify(forPlayer(snapshot(m), me)))).zones.length, 14);
});
test('Alle Waffen und zufällige Perks: eine halbe Runde ohne Absturz, kaputte Zahl oder Festsitzende', () => {
  const r = round(4, 240); assert.deepEqual([r.faults.filter(f => !f.includes('kein Sieger')), r.stuck], [[], []]); assert.ok(r.most < 14000, String(r.most)); assert.ok(r.weapons.size > 40);
});
