// Preise, Angebote, Trophäen und Straße: reine Regeln ohne Datenbank.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, RARITY, SORTED, STARTERS, indexOf } from '../js/brawl/weapons.js';
import { PERKS, LEVELS } from '../js/brawl/perks.js';
import { draw, SLOTS } from '../js/brawl/collection.js';
import { makeRng } from '../js/rng.js';
import * as eco from '../js/brawl/economy.js';
import { paymentSettings, signed } from '../server/payments.js';
import { createHmac } from 'node:crypto';

const poor = { owned: [...STARTERS], perks: {}, skins: [], fighters: [] };
const rich = { owned: WEAPONS.map(w => w.id), perks: Object.fromEntries(PERKS.map(p => [p.id, LEVELS])), skins: eco.SKINS.map(s => s.id), fighters: eco.LOCKED };

test('Trophäen nach Platz, wie abgemacht', () => {
  const br = place => eco.trophyChange(true, { won: place === 1, place, of: 25 });
  assert.deepEqual([1, 2, 3, 4, 10, 11, 15, 16, 25].map(br), [30, 20, 20, 10, 10, 0, 0, -5, -5]);
  const arena = (won, place, of = 4) => eco.trophyChange(false, { won, place, of });
  assert.deepEqual([arena(true, 1), arena(false, 2), arena(false, 3), arena(false, 4)], [12, 5, 0, -4]); assert.equal(arena(true, 1, 2), 12); assert.equal(arena(false, 2, 2), -4, 'das Verliererteam'); assert.equal(arena(false, 1), 5, 'Gleichstand gewinnt niemand');
});
test('Die Trophäenstraße nennt nur Dinge, die es gibt', () => {
  assert.equal(eco.ROAD.length, 20); assert(eco.ROAD.every((r, i, a) => !i || r.at > a[i - 1].at));
  for (const r of eco.ROAD) { if (r.weapon) assert(indexOf(r.weapon) >= 0); if (r.perk) assert(PERKS.some(p => p.id === r.perk), r.perk); if (r.fighter) assert(eco.fighterOf(r.fighter) >= 0); }
  assert.deepEqual(eco.ROAD.filter(r => r.weapon).map(r => r.weapon), eco.EXCLUSIVE); assert.deepEqual(eco.ROAD.filter(r => r.fighter).map(r => r.fighter), eco.LOCKED);
  assert.equal(eco.DAILY.length, 7);
});
test('Die vier besonderen Waffen gibt es weder im Automaten noch im Shop, die anderen neuen schon', () => {
  const rng = makeRng(5), seen = new Set(); for (let i = 0; i < 40000; i++) seen.add(WEAPONS[draw(rng)].id);
  for (let d = 0; d < 400; d++) for (const o of eco.dailyRow('tag ' + d)) if (o.weapon) assert(!eco.EXCLUSIVE.includes(o.weapon) && !STARTERS.includes(o.weapon));
  assert(eco.EXCLUSIVE.every(id => !seen.has(id))); assert.equal(SLOTS.length, SORTED.length - 4); for (const id of ['cement', 'plane', 'jack', 'icecream', 'remote', 'washer']) assert(seen.has(id), id);
});
test('Alle sehen dieselben Angebote, jeden Tag andere, halb gegen Münzen, halb gegen Edelsteine', () => {
  const a = eco.pickDaily('2026-12-23', poor); assert.deepEqual(a, eco.pickDaily('2026-12-23', { ...poor })); assert.notDeepEqual(a, eco.pickDaily('2026-12-24', poor));
  assert.equal(a.length, 6); assert.equal(a.filter(o => o.currency === 'coins').length, 3); assert.equal(new Set(a.map(o => eco.offerId('x', o))).size, 6);
  const other = { ...poor, owned: [...poor.owned, a.find(o => o.weapon)?.weapon ?? 'saw'] }, b = eco.pickDaily('2026-12-23', other); assert(b.filter(o => a.some(x => eco.offerId('x', x) === eco.offerId('x', o))).length >= 5, 'nur was fehlt, rückt nach');
  assert.equal(eco.pickWeekly('2026-12-21', poor).length, 3); assert(eco.pickWeekly('2026-12-21', poor).every(o => o.skin && o.currency === 'gems'));
});
test('Wer alles hat, bekommt kein Angebot. Preise stimmen mit der Liste überein.', () => {
  assert.deepEqual([eco.pickDaily('x', rich), eco.pickWeekly('x', rich), eco.pickFighters(rich)], [[], [], []]); assert.equal(eco.pickFighters(poor).length, 4);
  assert.deepEqual(Object.keys(eco.PRICES), Object.keys(RARITY)); assert.equal(eco.priceOf({ weapon: 'saw', currency: 'gems' }), eco.PRICES[WEAPONS[indexOf('saw')].rarity][0]); assert.equal(eco.priceOf({ fighter: 'axel' }), 400);
  assert.equal(eco.priceOf({ weapon: 'saw', currency: 'coins' }), eco.priceOf({ weapon: 'saw', currency: 'gems' }) * eco.COINS_PER_GEM);
  assert.deepEqual(eco.PACKS.map(p => [p.gems, p.price]), [[80, 100], [500, 500], [1200, 1000]]); assert(eco.SKINS.length === 8 && eco.SKINS.every(s => s.price >= 80 && s.price <= 200 && indexOf(s.weapon) >= 0));
});
test('Ein Skin gilt nur für seine Waffe', () => { const n = eco.skinIndex('galaxy'); assert.equal(eco.coatOf([n], indexOf('bowling')), n); assert.equal(eco.coatOf([n], indexOf('saw')), -1); assert.equal(eco.coatOf(undefined, 3), -1); });

test('Bezahlen ist aus, solange nichts anderes eingestellt ist, und startet nicht mit falschen Schlüsseln', () => {
  const T = { STRIPE_SECRET_KEY: 'sk_' + 'test_x', STRIPE_WEBHOOK_SECRET: 'whsec_x' }, L = { ...T, STRIPE_SECRET_KEY: 'sk_' + 'live_x' };
  assert.equal(paymentSettings({}).mode, 'off'); assert.equal(paymentSettings({ PAYMENTS_MODE: 'test', ...T }, []).mode, 'test');
  const no = (env, why, texts = []) => assert.throws(() => paymentSettings(env, texts), e => why.test(e.message) && !e.message.includes('_x'));
  no({ PAYMENTS_MODE: 'an' }, /PAYMENTS_MODE/); no({ PAYMENTS_MODE: 'test' }, /SECRET_KEY/); no({ PAYMENTS_MODE: 'test', ...L }, /für test/); no({ PAYMENTS_MODE: 'test', ...T, STRIPE_WEBHOOK_SECRET: '' }, /WEBHOOK/); no({ PAYMENTS_MODE: 'test', ...T, VERCEL_ENV: 'production' }, /echten Seite/);
  no({ PAYMENTS_MODE: 'live', PAYMENTS_LIVE: 'yes', ...T }, /für live/); no({ PAYMENTS_MODE: 'live', ...L }, /PAYMENTS_LIVE/); no({ PAYMENTS_MODE: 'live', PAYMENTS_LIVE: 'yes', ...L }, /Texte/, ['Terms of sale']);
  assert.throws(() => paymentSettings({ PAYMENTS_MODE: 'live', PAYMENTS_LIVE: 'yes', ...L }), /Texte/, 'die Texte fehlen im Moment wirklich'); assert.equal(paymentSettings({ PAYMENTS_MODE: 'live', PAYMENTS_LIVE: 'yes', ...L }, []).mode, 'live');
});
test('Unterschriften: nur die richtige, nur frisch, nur für genau diesen Text', () => {
  const at = 1766480000, mac = (body, t = at, s = 'whsec_a') => createHmac('sha256', s).update(t + '.' + body).digest('hex'), now = at * 1000;
  assert(signed('{}', `t=${at},v1=${mac('{}')}`, 'whsec_a', now)); assert(signed('{}', `t=${at},v1=00,v1=${mac('{}')}`, 'whsec_a', now));
  for (const [body, head, t = now] of [['{ }', `t=${at},v1=${mac('{}')}`], ['{}', `t=${at},v1=${mac('{}', at, 'whsec_b')}`], ['{}', `t=${at},v0=${mac('{}')}`], ['{}', `t=${at + 1},v1=${mac('{}')}`], ['{}', `t=${at},v1=${mac('{}')}`, now + 301e3], ['{}', ''], ['{}', undefined], ['{}', 't=x,v1=']]) assert.equal(signed(body, head, 'whsec_a', t), false);
});
