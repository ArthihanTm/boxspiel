// Eigenarten der vier neuen Figuren: Axel, Nutmeg, Rico und Puff
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrawl, step, hurt, melee, size, sever, cleanInput, INTRO } from '../js/brawl/sim.js';
import { createBot } from '../js/brawl/bots.js';
import { FIGHTERS, GLIDE, PUFF, REGROW, RICO } from '../js/brawl/fighters.js';
import { sensed } from '../js/brawl/traits.js';
import { indexOf } from '../js/brawl/weapons.js';
import { BOXERS } from '../js/roster.js';
import { forPlayer, unpack } from '../js/royale/wire.js';
import { createRoyale } from '../js/royale/rules.js';
import { snapshot } from '../js/brawl/sim.js';

const DT = 1 / 60, none = () => {}, [AXEL, NUTMEG, RICO_, PUFF_] = ['Axel', 'Nutmeg', 'Rico', 'Puff'].map(n => BOXERS.findIndex(b => b.name === n));
const run = (m, s, inputs = () => []) => { const all = []; for (let i = 0; i < s * 60; i++) all.push(...step(m, inputs(i), DT)); return all; };
function duel(a, b = 0, weapon = 0, other = 0) {
  const m = createBrawl({ players: [{ name: '', skin: a, weapon }, { name: '', skin: b, weapon: other }], events: false, seed: 5 });
  run(m, INTRO + 1.2); m.fighters.forEach((f, i) => Object.assign(f, { x: i ? 1.4 : 0, z: 10, y: 0, vx: 0, vz: 0, safe: 0, yaw: Math.PI / 2, st: 100 })); return m;
}
const smack = (m, emit = none) => melee(m, m.fighters[0], { range: 3, arc: 4, dmg: 20, gore: 0 }, emit);

test('Neue Figuren stehen hinten an, mit Eigenart und Trophäenstand', () => {
  assert.equal(BOXERS.length, 8); assert.equal(FIGHTERS.length, 8);
  assert.deepEqual(BOXERS.slice(0, 4).map(b => b.name), ['Rocko', 'Bruno', 'Mako', 'Gunny']);
  assert.deepEqual(FIGHTERS.map(f => f.road ?? 0), [0, 0, 0, 0, 150, 500, 1000, 1800]);
});
test('Axel: alle 8 Sekunden wächst ein Teil nach, erst die Beine', () => {
  const m = duel(AXEL), f = m.fighters[0]; f.lost = 1 | 4 | 16; f.bleed = 0; f.graft = { 1: 2 };
  assert.ok(!run(m, REGROW.every - .1).some(e => e.type === 'regrow')); assert.equal(f.lost, 21);
  assert.deepEqual(run(m, .2).filter(e => e.type === 'regrow').map(e => e.part), [4]);
  run(m, REGROW.every - .3); assert.equal(f.lost, 17); run(m, .3); assert.equal(f.lost, 16); assert.equal(f.graft[1], undefined);
  run(m, REGROW.every); assert.equal(f.lost, 0); assert.equal(f.regrow, undefined);
});
test('Bei anderen Figuren wächst nichts nach', () => { const m = duel(0), f = m.fighters[0]; f.lost = 4; run(m, 20); assert.equal(f.lost, 4); });
test('Nutmeg: gehaltenes Springen segelt, kostet Ausdauer und lässt sich lenken', () => {
  const fly = (skin, glide, side = 0) => { const m = duel(skin), f = m.fighters[0]; Object.assign(f, { x: -10, z: 0, y: 8, air: true, vy: 0 }); let t = 0; while (f.air && t < 10) { step(m, [{ move: [side, 1], yaw: Math.PI / 2, glide }], DT); t += DT; } return { t, st: f.st, x: f.x, z: f.z, glide: f.glide }; };
  const fall = fly(NUTMEG, false), sail = fly(NUTMEG, true), other = fly(0, true);
  assert.ok(sail.t > fall.t * 2, `${sail.t} zu ${fall.t}`); assert.ok(sail.x > fall.x + 6); assert.ok(sail.st < 100 - GLIDE.cost); assert.equal(fall.st, 100);
  assert.ok(Math.abs(other.t - fall.t) < .02); assert.ok(Math.abs(fly(NUTMEG, true, 1).z) > 3);
});
test('Nutmeg: ohne Ausdauer fällt sie, und in der Luft kommt keine zurück', () => {
  const m = duel(NUTMEG), f = m.fighters[0]; Object.assign(f, { y: 60, air: true, vy: 0, st: 100 });
  run(m, 100 / GLIDE.cost + 1, () => [{ move: [0, 0], glide: true }]);
  assert.equal(f.st, 0); assert.equal(f.glide, 2); assert.ok(f.vy < -6); const y = f.y; run(m, .3, () => [{ move: [0, 0], glide: true }]); assert.equal(f.st, 0); assert.ok(f.y < y - 2);
});
test('Nutmeg: am Boden und betäubt gibt es kein Segeln', () => {
  const m = duel(NUTMEG), f = m.fighters[0]; run(m, .3, () => [{ move: [0, 1], glide: true }]); assert.ok(!f.glide); assert.equal(f.st, 100);
  Object.assign(f, { y: 9, air: true, vy: -1 }); run(m, .2, () => [{ move: [0, 0], glide: true }]); assert.equal(f.glide, 1); f.stun = .5; run(m, .1, () => [{ move: [0, 0], glide: true }]); assert.equal(f.glide, 2);
});
test('Segeln kommt als eigenes Bit übers Netz', () => { assert.equal(cleanInput({ b: 1024 }).glide, true); assert.ok(!('glide' in cleanInput({ b: 4 }))); });
test('Rico: Nahkampf klaut Ausdauer, Schüsse nicht, und nicht öfter als alle halbe Sekunde', () => {
  const m = duel(RICO_), [a, b] = m.fighters; a.st = 50; const seen = []; smack(m, (t, e) => seen.push([t, e]));
  assert.equal(b.st, 100 - RICO.steal); assert.equal(a.st, 50 + RICO.steal); assert.ok(seen.some(([t, e]) => t === 'steal' && e.from === 1)); smack(m); assert.equal(b.st, 100 - RICO.steal);
  a.stole = undefined; hurt(m, b, 20, 0, { weapon: indexOf('pistol'), far: true, gore: 0 }, none); assert.equal(b.st, 100 - RICO.steal);
  const other = duel(0); smack(other); assert.equal(other.fighters[1].st, 100);
});
test('Rico spürt nur geschlossene Truhen im Umkreis, andere gar keine', () => {
  const f = { skin: RICO_, alive: true, x: 0, y: 0, z: 0 }, chests = [{ x: 20, y: 0, z: 0 }, { x: 5, y: 0, z: 0 }, { x: RICO.sense + 1, y: 0, z: 0 }, { x: 3, y: 0, z: 0 }];
  assert.deepEqual(sensed(f, chests, i => i !== 3).map(([i]) => i), [1, 0]); assert.deepEqual(sensed({ ...f, skin: 0 }, chests, () => true), []); assert.deepEqual(sensed({ ...f, chute: true }, chests, () => true), []);
});
test('Puff: bläht sich drei Sekunden auf und gibt Nahkämpfern Schaden zurück', () => {
  const m = duel(0, PUFF_), [a, b] = m.fighters, wide = size(b); smack(m); run(m, .05); assert.ok(b.puff > PUFF.time - .2); assert.equal(a.hp, a.max); // der erste Treffer bläht ihn nur auf
  assert.equal(size(b), wide); const was = b.hp; smack(m); const dealt = was - b.hp; run(m, .05); assert.ok(Math.abs(a.max - a.hp - dealt * PUFF.back) < .02);
  run(m, PUFF.time + .1); assert.equal(b.puff, undefined);
  b.puff = 2; const hp = a.hp; hurt(m, b, 20, 0, { weapon: indexOf('pistol'), far: true, gore: 0 }, none); run(m, .05); assert.equal(a.hp, hp);
});
test('Puff gegen Puff: zurückgegebener Schaden löst nichts aus', () => {
  const m = duel(PUFF_, PUFF_), [a, b] = m.fighters; b.puff = 2; a.puff = 1; smack(m); const hp = b.hp; run(m, .1); assert.ok(a.hp < a.max); assert.ok(a.puff < 1); assert.equal(b.hp, hp);
});
test('Stacheln können töten und zählen für Puff', () => {
  const m = duel(0, PUFF_), [a, b] = m.fighters; b.puff = 2; a.hp = 1; smack(m); const kill = run(m, .05).find(e => e.type === 'kill'); assert.equal(kill?.by, 1); assert.equal(kill.weapon, 'spikes'); assert.equal(b.kills, 1);
});
test('Nach dem Tod ist alles zurückgesetzt', () => {
  const m = duel(AXEL), f = m.fighters[0]; Object.assign(f, { regrow: 5, glide: 2, puff: 2, stole: .3, sting: undefined }); hurt(m, f, 9999, 1, { gore: 0 }, none); run(m, 3); assert.ok(f.alive);
  for (const k of ['glide', 'puff', 'stole', 'regrow']) assert.equal(f[k], undefined, k);
});
test('Vier neue Figuren kämpfen als Bots ohne Fehler, Nutmeg segelt dabei', () => {
  let sails = 0, stolen = 0, stings = 0;
  for (let s = 0; s < 4; s++) {
    const m = createBrawl({ players: [AXEL, NUTMEG, RICO_, PUFF_].map((skin, i) => ({ name: '', skin, weapon: i, bot: true })), end: 'time', time: 60, seed: s }), bots = m.fighters.map((_, i) => createBot('schwer', s * 9 + i));
    while (m.phase !== 'end') for (const e of step(m, bots.map((b, i) => b(m, i, DT)), DT)) { sails += e.type === 'glide'; stolen += e.type === 'steal'; stings += e.type === 'sting'; }
    for (const f of m.fighters) for (const k of ['x', 'y', 'z', 'hp', 'st']) assert.ok(Number.isFinite(f[k]));
  }
  assert.ok(sails && stolen && stings, `${sails} ${stolen} ${stings}`);
});
test('Battle Royale: Nachbarn sehen Segeln und Aufblähen, den Rest nur man selbst', () => {
  const m = createRoyale({ players: Array.from({ length: 25 }, (_, i) => ({ name: 'B' + i, skin: i % 8, bot: true })), seed: 3 });
  Object.assign(m.fighters[1], { x: m.fighters[0].x + 5, z: m.fighters[0].z, puff: 2.123, glide: 1, regrow: 3, stole: .2 });
  const o = unpack(forPlayer(snapshot(m), m.fighters[0])).fighters[1]; assert.equal(o.puff, 2.1); assert.equal(o.glide, 1); assert.equal(o.regrow, undefined); assert.equal(o.stole, undefined);
});
