// Shop, Straße und Tagesgeschenk ohne Konto: alles liegt im Browser und folgt denselben Regeln wie auf dem Server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pocket, pouch, packed } from '../js/brawl/pocket.js';
import { collection } from '../js/brawl/collection.js';
import { DAILY, EXCLUSIVE, LATE, LOCKED, ROAD, SKINS, fighterOf, tidyCoats, trophiesFor } from '../js/brawl/economy.js';

const DAY = 24 * 3600e3;
function start(data = {}) {
  const clock = { at: new Date(2026, 6, 15, 12) }, state = Object.assign(collection(data), pouch(data)); // ein Mittwoch
  return { state, clock, p: pocket(state, { now: () => new Date(clock.at), rng: () => .5 }) };
}
const no = (p, name, body, reason) => assert.throws(() => p.call(name, body), e => e.reason === reason, name + ' ' + JSON.stringify(body));
const again = s => { const d = JSON.parse(JSON.stringify({ money: s.money, owned: s.owned, perks: s.perks, worn: s.worn, ...packed(s) })); return Object.assign(collection(d), pouch(d)); };

test('Straße ohne Konto: jede Belohnung einmal und nichts vor der Zeit', () => {
  const { state, p } = start({ trophies: 299 }); no(p, 'claim', { step: 51 }, 'bad'); no(p, 'claim', { step: 300 }, 'early');
  assert.deepEqual(p.call('claim', { step: 50 }).result, { coins: 100 }); no(p, 'claim', { step: 50 }, 'again'); assert.equal(state.money, 100);
  assert.deepEqual(p.call('claim', { step: 100 }).result, { perk: 'quick', level: 1 }); assert.deepEqual(p.call('claim', { step: 150 }).result, { fighter: 'axel' }); assert.deepEqual(state.fighters, [fighterOf('axel')]);
  state.trophies = 2000; for (const r of ROAD.slice(3)) p.call('claim', { step: r.at });
  assert(EXCLUSIVE.every(id => state.owned.includes(id))); assert.equal(state.fighters.length, LOCKED.length); assert.deepEqual([state.money, state.gems], [1100, 110]);
});
test('Straße ohne Konto: was man schon hat, wird zu Münzen', () => {
  const { state, p } = start({ trophies: 300, perks: { quick: 3 }, owned: ['piggy'] });
  assert.equal(p.call('claim', { step: 100 }).result.double, true); assert.equal(p.call('claim', { step: 300 }).result.double, true); assert.equal(state.perks.quick, 3); assert.equal(state.owned.filter(id => id === 'piggy').length, 1); assert(state.money > 50);
});
test('Tagesgeschenk ohne Konto: eines am Tag, verpasste Tage setzen nichts zurück', () => {
  const { state, clock, p } = start(); assert(p.gift().ready);
  DAILY.forEach((_, i) => { assert.equal(p.call('gift').result.day, i + 1); no(p, 'gift', {}, 'again'); assert(!p.gift().ready); assert(new Date(p.gift().ends) > clock.at); clock.at = new Date(+clock.at + (i === 2 ? 5 : 1) * DAY); });
  assert.equal(p.call('gift').result.day, 1); assert.equal(state.gifts, 8); assert.equal(state.gems, 15);
  clock.at = new Date(+clock.at - 30 * DAY); assert(p.gift().ready, 'eine einmal falsch gestellte Uhr sperrt das Geschenk nicht');
});
test('Shop ohne Konto: dieselben Angebote am selben Tag, Gekauftes rückt nicht nach', () => {
  const { state, clock, p } = start({ money: 9000, gems: 9000 }), shop = p.call('shop').shop; assert.equal(shop.daily.list.length, 6); assert.equal(shop.weekly.list.length, 3); assert.equal(shop.fighters.list.length, LOCKED.length);
  assert.deepEqual(p.call('shop').shop, shop); assert(!shop.daily.list.some(o => EXCLUSIVE.includes(o.weapon)));
  assert.equal(new Date(shop.daily.ends).getDate(), 16); assert.equal(new Date(shop.weekly.ends).getDay(), 1); assert.equal(new Date(shop.weekly.ends).getDate(), 20);
  for (const kind of ['daily', 'weekly']) for (const [n, o] of shop[kind].list.entries()) {
    const before = [state.money, state.gems], out = p.call('buy', { offer: o.id }); assert.deepEqual([state.money, state.gems], o.currency === 'gems' ? [before[0], before[1] - o.price] : [before[0] - o.price, before[1]]);
    assert.deepEqual(out.shop[kind].list.map(x => x.id), shop[kind].list.map(x => x.id)); assert(out.shop[kind].list[n].bought); no(p, 'buy', { offer: o.id }, 'again');
  }
  p.call('buy', { offer: shop.fighters.list[0].id }); assert.equal(state.fighters.length, 1); assert.equal(p.call('shop').shop.fighters.list.length, LOCKED.length - 1); no(p, 'buy', { offer: 'x' }, 'ended');
  clock.at = new Date(+clock.at + DAY); no(p, 'buy', { offer: shop.daily.list[0].id }, 'ended'); assert(p.call('shop').shop.daily.list.every(o => !o.bought));
});
test('Shop ohne Konto: ohne Guthaben kein Kauf, und nichts für echtes Geld', () => {
  const { state, p } = start(), { shop } = p.call('shop'); for (const o of [...shop.daily.list, ...shop.weekly.list, ...shop.fighters.list]) no(p, 'buy', { offer: o.id }, 'money');
  for (const name of ['checkout', 'purchases', 'toString', 'constructor']) no(p, name, { pack: 'small' }, 'off'); assert.deepEqual([state.money, state.gems], [0, 0]);
});
test('Speichern und Laden ergibt denselben Stand, kaputte Daten einen leeren', () => {
  const { state, p } = start({ money: 5000, gems: 5000, trophies: 500 }); p.call('claim', { step: 150 }); p.call('gift'); const { shop } = p.call('shop'); p.call('buy', { offer: shop.weekly.list[0].id }); state.coats = [SKINS.findIndex(s => s.id === shop.weekly.list[0].skin)];
  assert.deepEqual(again(state), state); assert.equal(pocket(again(state), { now: () => new Date(2026, 6, 15, 12) }).call('shop').shop.weekly.list[0].bought, true);
  const empty = pouch(null); for (const d of [undefined, 5, 'x', [], { trophies: -5, gems: 'viel', fighters: 7, skins: [null, 'x', {}], coats: [-1, 99, 'x', null], road: ['50', 51], gifts: 1.5, gifted: 3, bought: [4, null] }]) assert.deepEqual(pouch(d), empty);
  assert.deepEqual(tidyCoats([0, 0, 99, -1, 1.5, 'x', 1]), [0, 1]);
});
test('Trophäen: nur in schnellen Kämpfen, nie unter null, Nachzügler verlieren nichts', () => {
  const spot = { won: false, place: 4, of: 4 }, base = { open: true, royale: false, late: false, ranked: true, left: false, spot };
  assert.equal(trophiesFor(base), -4); assert.equal(trophiesFor({ ...base, open: false }), 0); assert.equal(trophiesFor({ ...base, left: true, spot: { won: false, place: 1, of: 4 } }), -4, 'wer geht, wird Letzter');
  assert.equal(trophiesFor({ ...base, late: true }), 0); assert.equal(trophiesFor({ ...base, late: true, ranked: false, spot: { won: true, place: 1, of: 4 } }), 0); assert.equal(trophiesFor({ ...base, royale: true, late: true, ranked: false, spot: { won: true, place: 1, of: 25 } }), 30); assert.equal(LATE, 20);
  const { state, p } = start({ trophies: 3 }); assert.equal(p.cups(-4), -3); assert.equal(p.cups(30), 30); assert.equal(state.trophies, 30);
});
