import test from 'node:test';
import assert from 'node:assert/strict';
import { collection, draw, loadout, owns, roll, reward, ownedList, COST, KIT } from '../js/brawl/collection.js';
import { WEAPONS, RARITY, STARTERS, indexOf } from '../js/brawl/weapons.js';
import { makeRng } from '../js/rng.js';

test('Jeder startet mit Axt, Pistole und Schild, alle gewöhnlich', () => {
  const s = collection(null);
  assert.deepEqual(ownedList(s).map(i => WEAPONS[i].id), STARTERS); assert.equal(s.money, 0);
  assert.ok(STARTERS.every(id => WEAPONS.find(w => w.id === id).rarity === 'common'));
  assert.deepEqual(collection({ money: -5, owned: ['duck', 'quatsch', 'duck'] }), { money: 0, owned: [...STARTERS, 'duck'], paid: null });
});
test('Eine Runde kostet Geld, ohne Geld gibt es keine', () => {
  const s = collection({ money: COST * 2 + 1 }), rng = makeRng(4);
  assert.ok(roll(s, rng)); assert.ok(roll(s, rng)); assert.equal(s.money, 1); assert.equal(roll(s, rng), null); assert.equal(s.money, 1);
});
test('Doppelte kommen vor und ändern die Sammlung nicht, am Ende ist alles erreichbar', () => {
  const s = collection({ money: 999999 }), rng = makeRng(9); let doubles = 0;
  for (let i = 0; i < 4000; i++) { const n = s.owned.length, r = roll(s, rng); assert.equal(s.owned.length, n + (r.fresh ? 1 : 0)); if (!r.fresh) doubles++; }
  assert.ok(doubles > 0); assert.equal(s.owned.length, WEAPONS.length);
});
test('Chancen stimmen mit der Anzeige überein, seltener heißt auch je Waffe unwahrscheinlicher', () => {
  const rng = makeRng(2), hits = WEAPONS.map(() => 0), N = 200000;
  for (let i = 0; i < N; i++) hits[draw(rng)]++;
  let before = Infinity;
  assert.equal(Object.values(RARITY).reduce((n, r) => n + r.odds, 0), 100);
  for (const [id, r] of Object.entries(RARITY)) {
    const list = WEAPONS.flatMap((w, i) => w.rarity === id ? [hits[i]] : []), sum = list.reduce((a, b) => a + b);
    assert.ok(Math.abs(sum / N * 100 - r.odds) < .6, r.name);
    assert.ok(r.odds / list.length < before); before = r.odds / list.length;
  }
});
test('Ein Online-Sieg zahlt nur einmal', () => {
  const s = collection(null);
  const win = { won: true, place: 1, of: 4, kills: 0 };
  assert.equal(reward(s, 'online', win, 'a').total, 150); assert.equal(reward(s, 'online', win, 'a'), null); assert.equal(reward(s, 'schwer', win).total, 150); assert.equal(s.money, 300);
});
test('Kills und Plätze bringen Geld, der letzte Platz nur das für Kills', () => {
  const pay = (place, of, kills, won = false) => reward(collection(null), 'mittel', { won, place, of, kills }).total;
  assert.deepEqual([pay(1, 4, 12, true), pay(2, 4, 7), pay(3, 4, 5), pay(4, 4, 3), pay(2, 2, 6), pay(1, 4, 4)], [112, 27, 15, 3, 6, 24]);
});

test('Drei Waffen kommen mit, immer eigene und nie doppelt', () => {
  const ids = kit => kit.map(i => WEAPONS[i].id), fresh = collection(null), rich = collection({ owned: ['saw', 'moon', 'axe'] });
  assert.equal(loadout(fresh, undefined).length, KIT); assert.deepEqual([...ids(loadout(fresh, undefined))].sort(), [...STARTERS].sort());
  assert.deepEqual(ids(loadout(rich, ['moon', 'saw', 'pistol'])), ['moon', 'saw', 'pistol']);
  assert.equal(ids(loadout(rich, null, indexOf('axe')))[0], 'axe', 'Die frühere Einzelwahl wird zur Startwaffe');
  for (const broken of [['duck', 'saw', 'saw'], ['quatsch', 4, null], 'moon', [], [-1, 99]]) {
    const kit = loadout(rich, broken, 99); assert.equal(new Set(kit).size, KIT); assert(kit.every(i => owns(rich, i)));
  }
  assert.equal(ids(loadout(rich, ['duck', 'saw', 'saw']))[0], 'saw', 'Fremde Waffen fallen heraus');
});
