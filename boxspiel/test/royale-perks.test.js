// Startwaffe und alle 26 Perks auf der Insel: mit Höhe, Häusern, 25 Plätzen, Respawns, Schild und letzter Phase.
import test from 'node:test';
import assert from 'node:assert/strict';
import { step, hurt, wound, sever, snapshot, full } from '../js/brawl/sim.js';
import { PERKS, perkIndex } from '../js/brawl/perks.js';
import { WEAPONS, indexOf } from '../js/brawl/weapons.js';
import { makeRng } from '../js/rng.js';
import { createRoyale, adoptStart, ROYALE } from '../js/royale/rules.js';
import { canStart, inChests } from '../js/royale/arms.js';
import { createRoyaleBot } from '../js/royale/bots.js';
import { forPlayer, unpack } from '../js/royale/wire.js';
import { MAP } from '../js/royale/map.js';
import { ROYALE_PLACE } from '../js/royale/place.js';

const DT = 1 / 60, SAW = indexOf('saw'), idle = { move: [0, 0] };
// Ein freier Platz oben auf einem Hügel, weit über Höhe null
const HILL = MAP.nav.nodes.filter(n => n[2] > 4 && Math.abs(n[2] - ROYALE_PLACE.base(n[0], n[1])) < .1 && [[3, 0], [-3, 0], [0, 3], [0, -3]].every(([x, z]) => Math.abs(ROYALE_PLACE.ground(n[0] + x, n[1] + z, 999) - n[2]) < .5))[0];
function island(id, level = 1, weapon = SAW) {
  const m = createRoyale({ players: [0, 1, 2, 3].map(i => ({ name: 'P' + i, skin: 0, weapon, perks: i || !id ? [] : [[weapon, perkIndex(id), level]] })), seed: 5 });
  m.log = []; m.wait = 1e9; m.supply = 1e9; m.loot = [];
  m.fighters.forEach((f, i) => stand(f, HILL[0] + [0, 2.2, 60, 90][i], HILL[1]));
  run(m, .05); return m;
}
const stand = (f, x, z) => Object.assign(f, { x, z, y: ROYALE_PLACE.ground(x, z, 999), vx: 0, vy: 0, vz: 0, chute: false, air: false, safe: 0, yaw: Math.PI / 2, pitch: 0 });
const emit = m => (type, data) => m.log.push({ type, ...data });
const run = (m, s, input = []) => { for (let i = 0; i < s * 60; i++) m.log.push(...step(m, m.fighters.map((_, k) => input[k] ?? idle), DT)); };
const hit = (m, who, by, dmg, o = {}) => hurt(m, m.fighters[who], dmg, by, { weapon: SAW, gore: 0, ...o }, emit(m));
const kill = (m, who, by) => { m.fighters[who].safe = 0; m.fighters[who].hp = 1; hit(m, who, by, 900); };
const seen = (m, id) => m.log.some(e => e.type === 'perk' && e.id === id);

test('Als Startwaffe geht nur, was höchstens Rare ist und auch in Truhen liegt, dazu die Holzaxt', () => {
  const ok = WEAPONS.filter((_, i) => canStart(i));
  assert(ok.some(w => w.id === 'wood')); assert(ok.every(w => ['common', 'uncommon', 'rare'].includes(w.rarity)));
  for (const w of ['baguette', 'goose', 'scythe', 'laser']) assert(!canStart(indexOf(w)), w);
  assert(WEAPONS.every((w, i) => !canStart(i) || w.id === 'wood' || inChests(i))); assert.equal(canStart(-1), false); assert.equal(canStart(undefined), false);
  const m = createRoyale({ players: ['saw', 'laser', 'baguette', undefined].map(id => ({ name: 'x', weapon: indexOf(id) })), seed: 1 });
  assert.deepEqual(m.fighters.map(f => WEAPONS[f.weapon].id), ['saw', 'wood', 'wood', 'wood']);
});
test('Die Startwaffe fällt beim Tod nicht herunter und ist nach dem Respawn wieder da', () => {
  const m = island(), [f, g] = m.fighters; f.bag[1] = indexOf('laser'); kill(m, 0, 1);
  assert.deepEqual(m.loot.filter(l => l.kind === 'gun').map(l => WEAPONS[l.weapon].id), ['laser']);
  run(m, ROYALE.back + .1); assert(f.alive); assert.deepEqual(f.bag, [SAW, -1, -1]); assert.equal(f.weapon, SAW);
  // Dieselbe Waffe noch einmal aus einer Truhe: nur das eigene Stück bleibt
  g.bag[2] = SAW; m.loot = []; stand(g, HILL[0], HILL[1]); kill(m, 1, 0); assert.deepEqual(m.loot.filter(l => l.kind === 'gun').map(l => l.weapon), [SAW]);
});
test('Wer die Startwaffe gegen Beute tauscht, legt sie hin. Aufgehoben ist sie normale Beute.', () => {
  const m = island(), f = m.fighters[0], laser = indexOf('laser'); f.bag = [SAW, indexOf('axe'), indexOf('flame')];
  m.loot = [{ id: 9, kind: 'gun', weapon: laser, x: f.x, y: f.y, z: f.z }]; run(m, .05, [{ ...idle, use: true }]);
  assert.equal(f.bag[0], laser); assert.equal(f.own, -1); assert(m.loot.some(l => l.weapon === SAW));
  m.loot = []; kill(m, 0, 1); assert.equal(m.loot.filter(l => l.kind === 'gun').length, 3); run(m, ROYALE.back + .1); assert.equal(f.weapon, SAW);
});
test('Ein Nachzügler bekommt seine Startwaffe an den Platz der alten', () => {
  const m = island(), f = m.fighters[0]; f.bag[1] = indexOf('laser'); adoptStart(f, indexOf('axe')); assert.deepEqual(f.bag.slice(0, 2), [indexOf('axe'), indexOf('laser')]); assert.equal(f.weapon, indexOf('axe'));
  adoptStart(f, indexOf('scythe')); assert.equal(f.start, ROYALE.start);
});

test('Perks gelten für die Startwaffe und für dieselbe Waffe aus einer Truhe', () => {
  const laser = indexOf('laser'), m = createRoyale({ players: [{ name: 'a', weapon: SAW, perks: [[SAW, perkIndex('sharp'), 1], [laser, perkIndex('light'), 2]] }, { name: 'b' }], seed: 3 }), f = m.fighters[0]; m.log = [];
  run(m, .05); assert.equal(f.perk, 'sharp'); f.chute = false; f.bag[1] = laser; run(m, .05, [{ ...idle, slot: 1 }]); assert.equal(f.perk, 'light'); assert.equal(f.lv, 2);
  assert.equal(m.fighters[1].perk, undefined); assert.equal(snapshot(m).fits, undefined);
});

// Ein Nachweis je Perk. Fehlt hier einer, schlägt der letzte Test an.
const PROOF = {
  sharp() { const lose = id => { const m = island(id); hit(m, 1, 0, 40); return full(m.fighters[1]) - m.fighters[1].hp; }; assert(Math.abs(lose('sharp') / lose() - 1.05) < .001); },
  light() { const dash = id => { const m = island(id), x = m.fighters[0].x; m.fighters[1].x += 40; run(m, .8, [{ move: [0, -1], yaw: Math.PI / 2 }]); return x - m.fighters[0].x; }; assert(dash('light') > dash() * 1.02); },
  quick() { const m = island('quick'); run(m, .05, [{ ...idle, ability: true }]); assert(m.fighters[0].cd > 0 && m.fighters[0].cd < WEAPONS[SAW].abi.cd * .89); },
  vampire() { const m = island('vampire'), [f, g] = m.fighters; f.hp = 50; hit(m, 1, 0, 40); const plain = f.hp - 50; assert(plain > 0); g.armor = 100; hit(m, 1, 0, 40); assert(Math.abs(f.hp - 50 - plain) < .01, 'vom Schild gibt es nichts'); },
  heavy() { const push = id => { const m = island(id); hit(m, 1, 0, 10, { kx: 10 }); return m.fighters[1].vx; }; assert(Math.abs(push('heavy') / push() - 1.4) < .01); },
  bonesaw() { const torn = id => { const m = island(id), g = m.fighters[1]; let n = 0; for (let i = 0; i < 800; i++) { g.hp = 1e5; g.max = 1e5; hit(m, 1, 0, 20, { gore: 1 }); if (g.lost) n++; g.lost = 0; } return n; }; assert(torn('bonesaw') > torn() * 1.25); },
  slip() { const m = island('slip'), g = m.fighters[1]; hit(m, 1, 0, 5); const z = m.zones.find(z => z.kind === 'blood'); assert(Math.abs(z.y - g.y) < .3, 'die Lache liegt am Hang'); run(m, .05); assert(g.slick > 0); assert(!m.fighters[0].slick); },
  sauce() { const m = island('sauce'); for (let i = 0; i < 5; i++) { hit(m, 1, 0, 2); run(m, .4); } assert(seen(m, 'sauce')); assert(m.fighters[1].burn > 0); },
  adrenaline() { const m = island('adrenaline'); kill(m, 1, 0); assert.equal(m.fighters[0].rush, 3); },
  hype() { const m = island('hype'); m.fighters[0].ult = 0; run(m, .02, [{ ...idle, taunt: true }]); assert(m.fighters[0].ult >= 15); },
  parts() {
    const m = island('parts'), [f, g] = m.fighters; f.lost = 1; f.hp = 60; sever(m, g, emit(m), 0); while (!(g.lost & 15)) sever(m, g, emit(m), 0);
    const z = m.zones.find(z => z.kind === 'limb'); assert(Math.abs(z.y - g.y) < 1, 'liegt neben dem Opfer'); run(m, .5); stand(f, z.x, z.z); run(m, .05); assert(seen(m, 'parts')); assert(f.hp > 60);
    for (let i = 0; i < 60; i++) { g.lost = 0; sever(m, g, emit(m), 0); } assert(m.zones.filter(z => z.kind === 'limb').length <= 40);
    // Im Erdgeschoss abgetrennt landet nichts auf dem Dach
    const inHouse = MAP.nav.nodes.find(n => ROYALE_PLACE.ground(n[0], n[1], 999) - n[2] > 2.5 && Math.abs(n[2] - ROYALE_PLACE.base(n[0], n[1])) < .3);
    m.zones = []; Object.assign(g, { x: inHouse[0], z: inHouse[1], y: inHouse[2], lost: 0 }); for (let i = 0; i < 12; i++) { g.lost = 0; sever(m, g, emit(m), 0); }
    assert(m.zones.length && m.zones.every(z => z.y < inHouse[2] + 1.8));
  },
  sender() { const m = island('sender'), [f, a] = m.fighters; stand(a, HILL[0] + 9, HILL[1]); for (let i = 0; i < 40 && !(f.lost & 3); i++) sever(m, f, emit(m), 1); assert(seen(m, 'sender')); const hp = a.hp; run(m, 3); assert(a.hp < hp || a.lost, 'der Arm kommt an'); },
  chicken() { const m = island('chicken'), f = m.fighters[0]; f.hp = 20; run(m, .05); assert(f.tiny > 3.5 && f.fled); f.tiny = undefined; run(m, .1); assert(!f.tiny, 'nur einmal je Leben'); },
  loan() { const m = createRoyale({ players: [{ name: 'a', weapon: SAW, perks: [[SAW, perkIndex('loan'), 1]] }, { name: 'b' }], seed: 3 }), f = m.fighters[0]; const check = () => { assert(f.ult >= 99); assert.equal(f.hp, Math.round(full(f) * .45)); }; check(); m.log = []; m.supply = 1e9; f.chute = false; stand(f, HILL[0], HILL[1]); kill(m, 0, 1); f.ult = 0; while (!f.alive) run(m, .02); check(); },
  corpse() { const m = island('corpse'); stand(m.fighters[2], HILL[0] + 3.4, HILL[1]); const hp = m.fighters[2].hp; kill(m, 1, 0); run(m, .5); assert(m.log.some(e => e.type === 'boom' && e.kind === 'corpse' && e.y > 3), 'knallt auf der Höhe der Leiche'); assert(m.fighters[2].hp < hp); },
  meat() { const m = island('meat'), f = m.fighters[0]; f.hp = 60; for (let i = 0; i < 30 && !(f.lost & 15); i++) sever(m, f, emit(m), 1); assert.equal(f.hp, 100); },
  grudge() { const m = island('grudge'); kill(m, 0, 1); run(m, ROYALE.back + .1); assert.equal(m.fighters[0].foe, 1); Object.assign(m.fighters[1], { hp: 150, safe: 0 }); hit(m, 1, 0, 20); const a = 150 - m.fighters[1].hp; Object.assign(m.fighters[2], { hp: 150, safe: 0 }); hit(m, 2, 0, 20); assert(Math.abs(a / (150 - m.fighters[2].hp) - 1.2) < .01); },
  pinata() { const m = island('pinata'), f = m.fighters[0], at = m.fighters[1].y; kill(m, 1, 0); const all = m.zones.filter(z => z.kind === 'candy'); assert.equal(all.length, 3); assert(all.every(z => Math.abs(z.y - at) < 1)); f.hp = 50; stand(f, all[0].x, all[0].z); run(m, .05); assert(f.hp > 60); },
  rope() {
    const m = island('rope'), g = m.fighters[2]; kill(m, 1, 0); const z = m.zones.find(z => z.kind === 'rope'); assert(z.y > 3 && z.y2 > 3); m.fighters[0].x -= 20;
    stand(g, (z.x + z.x2) / 2 - 1, (z.z + z.z2) / 2); run(m, .6, [null, null, { move: [0, 1], yaw: Math.PI / 2 }]); assert(seen(m, 'rope'), 'stolpert auch am Hang');
  },
  crowd() { const m = island('crowd', 1); for (const i of [1, 2]) kill(m, i, 0); assert(seen(m, 'crowd')); const z = m.zones.find(z => ['candy', 'grenade'].includes(z.kind)); assert(Math.abs(z.y - m.fighters[0].y) < 1); run(m, 2); },
  potato() { const m = island('potato'), [, g, h] = m.fighters; hit(m, 1, 0, 5); assert(g.potato); stand(h, g.x + .9, g.z); run(m, .8); assert(h.potato || g.potato); run(m, 4); assert(m.log.some(e => e.type === 'boom' && e.kind === 'potato' && e.y > 3)); },
  laugh() { const m = island('laugh'); kill(m, 0, 1); assert(Math.abs(m.zones.find(z => z.kind === 'grenade').y - m.fighters[0].y) < .3); const g = m.fighters[1], hp = g.hp; run(m, 1.3); assert(g.hp < hp); },
  encore() { const m = island('encore'); m.fighters[0].ult = 100; run(m, .02, [{ ...idle, ult: true }]); assert(m.fighters[0].ult >= 30 && m.fighters[0].ult < 36); },
  nine() {
    const m = island('nine', 2), f = m.fighters[0]; m.t = ROYALE.reload + 1; f.armor = 50; hit(m, 0, 1, 9999); hit(m, 0, 1, 9999); assert(f.alive && !f.out && f.saved, 'rettet auch in der letzten Phase');
    f.safe = 0; f.hp = 1; hit(m, 0, 1, 900); assert(f.out, 'aber nur einmal');
    const q = island('nine', 1), g = q.fighters[0]; g.hp = 1; g.safe = 0; wound(q, g, 9, -1, 'zone', emit(q)); assert(g.alive && g.saved); kill(q, 0, 1); assert(!g.alive); run(q, ROYALE.back + .1); g.hp = 1; g.safe = 0; hit(q, 0, 1, 900); assert(!g.alive, 'nach dem Respawn nicht noch einmal');
  },
  headless() {
    const m = island('headless'), f = m.fighters[0]; m.t = ROYALE.reload + 1; kill(m, 0, 1); assert(f.alive && f.headless); assert(!f.out); run(m, 2.2); assert(!f.alive && f.out); assert.equal(m.fighters[1].kills, 1);
    // Zu zweit übrig: ohne Kopf noch den letzten Gegner geschafft
    const q = island('headless'); q.t = ROYALE.reload + 1; for (const i of [2, 3]) kill(q, i, 1); kill(q, 0, 1); assert(q.fighters[0].headless); kill(q, 1, 0); run(q, .1); assert.equal(q.phase, 'end'); assert.deepEqual(q.result.winners, [0]);
  },
  final() {
    const m = island('final'), f = m.fighters[0]; for (let i = 0; i < 3; i++) { kill(m, 0, 1); while (!f.alive) run(m, .1); } assert(seen(m, 'final')); assert(f.chute && f.giant > 7);
    while (f.chute) run(m, .1); assert(f.giant > 7.7, 'die Zeit läuft erst ab der Landung'); run(m, 8.2); assert.equal(f.giant, 0);
  },
};
for (const p of PERKS) test('Insel: ' + p.name, () => { assert(PROOF[p.id], 'kein Nachweis'); PROOF[p.id](); });

test('Über das Netz geht der eigene Perk mit, fremde nur, wenn man etwas davon sieht', () => {
  const m = island('sharp'), [f, g] = m.fighters; Object.assign(g, { headless: 1.23456, potato: { by: 0, t: 3.14159, rest: .5, dmg: 45 } }); const s = snapshot(m), own = unpack(forPlayer(s, f)).fighters, other = unpack(forPlayer(s, g)).fighters;
  assert.equal(own[0].perk, 'sharp'); assert.equal(own[0].start, SAW); assert.equal(other[0].perk, undefined); assert.equal(other[0].start, undefined); assert.equal(own[1].headless, 1.2); assert.deepEqual(own[1].potato, { t: 3.1 });
});
test('25 Kämpfer mit zufälligen Perks: keine kaputten Zahlen, keine zu großen Nachrichten', () => {
  const rng = makeRng(77), start = WEAPONS.map((_, i) => i).filter(canStart), any = n => Math.floor(rng() * n);
  const players = Array.from({ length: 25 }, (_, i) => { const w = start[any(start.length)]; return { name: 'Kämpfer ' + i, skin: i % 8, bot: true, weapon: w, perks: [[w, i % 26, 3], [any(WEAPONS.length), (i + 13) % 26, 3]], coats: [0, 1, 2, 3, 4, 5, 6, 7] }; });
  const m = createRoyale({ players, seed: 21 }), bots = players.map((_, i) => createRoyaleBot('mittel', 300 + i)); m.log = []; let most = 0;
  for (let t = 0; t < 150 * 60; t++) {
    for (const e of step(m, bots.map((b, i) => b(m, i, DT)), DT)) if (e.type === 'perk') m.log.push(e);
    if (t % 45 === 0) {
      for (const o of [...m.fighters, ...m.shots, ...m.zones]) for (const k of ['x', 'y', 'z', 'hp', 'ult', 'vx', 'vy', 'vz']) assert(o[k] === undefined || Number.isFinite(o[k]), k);
      const s = snapshot(m); for (const f of m.fighters) most = Math.max(most, Buffer.byteLength(JSON.stringify({ type: 'state', state: forPlayer(s, f), events: [] })));
    }
  }
  assert(most < 14 * 1024, most + ' Bytes'); assert(m.log.length > 3, 'Perks wirken');
});
