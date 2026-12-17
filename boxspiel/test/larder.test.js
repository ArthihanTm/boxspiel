import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBrawl, hurt, step, INTRO } from '../js/brawl/sim.js';
import { WEAPONS, indexOf } from '../js/brawl/weapons.js';

const DT = 1 / 60, none = () => {}, still = { move: [0, 0], yaw: Math.PI / 2 };
// Zwei Kämpfer nebeneinander, die anderen sind weit weg
function duel(id, dist = 1.8, foe = 'wood') {
  const m = createBrawl({ players: [id, foe, 'wood', 'wood'].map((w, i) => ({ name: 'P' + i, weapon: indexOf(w), skin: 0 })), end: 'time', time: 300, seed: 5, events: false });
  while (m.phase !== 'fight') step(m, [], DT);
  m.fighters.forEach((f, i) => Object.assign(f, { x: [0, dist, -3, 3][i], z: i < 2 ? 5 : -14, y: 0, yaw: Math.PI / 2, safe: 0 })); return m;
}
function run(m, secs, input = () => []) { const out = []; for (let k = 0; k < Math.round(secs / DT); k++) out.push(...step(m, input(k), DT)); return out; }
const hit = (m, dmg = 5, o = {}) => hurt(m, m.fighters[1], dmg / WEAPONS[m.fighters[0].weapon].power, 0, { weapon: m.fighters[0].weapon, gore: 0, ...o }, none);

test('Es sind 40 Waffen, jede mit eigenem Namen, sechs der neuen wirken von selbst', () => {
  assert.equal(WEAPONS.length, 40); assert.equal(new Set(WEAPONS.map(w => w.name)).size, 40);
  assert.deepEqual(WEAPONS.filter(w => w.abi.passive).map(w => w.id), ['blowgun', 'snow', 'magnet', 'icecream', 'zombie', 'mirror']);
});
test('Kein normaler Treffer und keine Fähigkeit der neuen Waffen tötet aus vollem Leben', () => {
  for (const w of WEAPONS.slice(30)) for (const dist of [1.8, 4, 8, 15]) for (const ability of [false, true]) for (const foe of ['wood', 'pistol']) {
    const m = duel(w.id, dist, foe), f = m.fighters[1]; let last = 100;
    for (let k = 0; k < 110 && last === 100; k++) { step(m, [{ ...still, attack: !ability && k === 0, ability: ability && k === 0 }], DT); if (f.hp < last) last = f.hp; }
    assert.ok(f.alive && last > 0, `${w.name} auf ${dist}`);
  }
});
test('Baguette heilt 20, aber nie über das volle Leben', () => {
  const m = duel('baguette', 9), f = m.fighters[0]; f.hp = 40; run(m, .1, k => [{ ...still, ability: k === 0 }]); assert.equal(f.hp, 60);
  f.hp = 95; f.cd = 0; run(m, .1, k => [{ ...still, ability: k === 0 }]); assert.equal(f.hp, 100);
});
test('Kaktusstacheln tun nach dem Treffer weiter weh und hören wieder auf', () => {
  const m = duel('cactus', 6), f = m.fighters[1]; hit(m); const a = f.hp; run(m, 1); assert.ok(f.hp < a - 5); run(m, 3); const b = f.hp; run(m, 1); assert.equal(f.hp, b);
});
test('Gift stapelt sich bis sechs und tut mit jedem Stapel mehr weh', () => {
  const loss = n => { const m = duel('blowgun', 12), f = m.fighters[1]; for (let i = 0; i < n; i++) hit(m, 1); const a = f.hp; run(m, 1); return a - f.hp; };
  assert.ok(loss(3) > loss(1) * 2.5); assert.ok(Math.abs(loss(9) - loss(6)) < .01);
});
test('Der blendende Pfeil lässt den Gegner danebenschießen, sich selbst trifft man damit nicht', () => {
  const m = duel('blowgun', 6, 'pistol'), ev = run(m, .6, k => [{ ...still, ult: k === 0, attack: false }].map(i => { if (k === 0) m.fighters[0].ult = 100; return i; }));
  assert.ok(ev.some(e => e.type === 'curse' && e.kind === 'miss')); const [a, b] = m.fighters; assert.ok(b.miss > 4); assert.equal(a.miss, undefined);
  const shots = miss => { const m = duel('baguette', 7, 'pistol'); m.fighters[1].miss = miss; return run(m, 5, () => [still, { move: [0, 0], yaw: -Math.PI / 2, attack: true }]).filter(e => e.type === 'hit' && e.by === 1).length; };
  assert.ok(shots(undefined) > 5); assert.ok(shots(9) <= shots(undefined) * .2);
});
test('Der vierte Eistreffer friert 1,5 Sekunden ein, danach ist man kurz sicher davor', () => {
  const m = duel('icecream', 9), f = m.fighters[1]; for (let i = 0; i < 3; i++) hit(m, 2); assert.equal(f.frozen, undefined); hit(m, 2); assert.equal(f.frozen, 1.5);
  const x = f.x; run(m, 1.3, () => [still, { move: [0, 1], yaw: 0, attack: true }]); assert.ok(Math.abs(f.x - x) < .3 && f.frozen > 0 && !f.act);
  run(m, .3); assert.equal(f.frozen, undefined); for (let i = 0; i < 4; i++) hit(m, 2); assert.equal(f.frozen, undefined);
});
test('Schneebälle treffen aus der Ferne härter', () => {
  const dmg = dist => { const m = duel('snow', dist); return run(m, 1.6, k => [{ ...still, attack: k === 0 }]).find(e => e.type === 'hit')?.dmg; };
  assert.ok(dmg(12) > dmg(2) * 1.7);
});
test('Die Kiste wartet auf den Gegner und lässt den Besitzer in Ruhe', () => {
  const m = duel('jack', 9), [a, b] = m.fighters; run(m, 1, k => [{ ...still, ability: k === 0 }]); const box = m.zones.find(z => z.kind === 'box'); assert.ok(box);
  Object.assign(a, { x: box.x, z: box.z }); run(m, .3); assert.ok(m.zones.includes(box)); a.x = -8; Object.assign(b, { x: box.x, z: box.z }); run(m, .1); assert.ok(b.hp < 100 && !m.zones.some(z => z.kind === 'box'));
});
test('Im Beutel nimmt man zwei Sekunden lang keinen Schaden', () => {
  const m = duel('roo', 1.8), a = m.fighters[0]; run(m, .1, k => [{ ...still, ability: k === 0 }]);
  assert.equal(hurt(m, a, 50, 1, { weapon: 0 }, none), false); a.burn = 1; run(m, 1.7); assert.equal(a.hp, 100); run(m, .4); assert.ok(hurt(m, a, 20, 1, { weapon: 0 }, none));
});
test('Abgerissene Teile kreisen um den Magneten und treffen, wer zu nahe kommt', () => {
  const m = duel('magnet', 2.2), [a, b] = m.fighters; hit(m, 1, { gore: 900 }); assert.equal(a.orbit, 1); b.bleed = 0; const hp = b.hp; run(m, .6); assert.ok(b.hp < hp);
});
test('Kills des Zombiearms stehen fünf Sekunden auf und beißen die anderen', () => {
  const m = duel('zombie'), f = m.fighters[1]; Object.assign(m.fighters[2], { x: 4, z: 5 }); f.hp = 1; hit(m, 20); assert.ok(!f.alive);
  const z = m.shots.find(s => s.kind === 'zombie'); assert.ok(z && z.by === 0); const ev = run(m, 3); assert.ok(ev.some(e => e.type === 'hit' && e.who === 2 && e.by === 0)); run(m, 2.3); assert.ok(!m.shots.some(s => s.kind === 'zombie'));
});
test('Das Spiegelbild wiederholt einen Treffer mit 30 Prozent, aber nicht sich selbst', () => {
  const m = duel('mirror'); hit(m, 40); const ev = run(m, 1).filter(e => e.type === 'hit'); assert.equal(ev.length, 1); assert.ok(Math.abs(ev[0].dmg - 12) < .2);
});
