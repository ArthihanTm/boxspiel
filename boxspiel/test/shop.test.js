// Trophäen, Straße, Tagesgeschenk, Shop und Käufe gegen ein echtes Postgres. Stripe wird nachgestellt, die Unterschriften sind echt.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { accounts, balanced, base, browser, close, guest, logs, now, open, player, rich, seat, skip, travel } from '../tools/account-kit.js';
import { WEAPONS, STARTERS, indexOf } from '../js/brawl/weapons.js';
import { PERKS } from '../js/brawl/perks.js';
import { DAILY, EXCLUSIVE, ROAD, SKINS, skinIndex } from '../js/brawl/economy.js';
import { ROYALE } from '../js/royale/rules.js';

const HOOK = 'whsec_nur_fuer_den_test', asked = []; let stripe = null;
const fakeStripe = async (url, o) => { asked.push({ url, headers: o.headers, form: new URLSearchParams(o.body) }); if (stripe) return stripe(); return new Response(JSON.stringify({ id: 'cs_1', url: 'https://checkout.stripe.com/c/pay/1' })); };
before(() => open({ pay: { mode: 'test', key: 'sk_' + 'test_geheim', hook: HOOK, fetch: fakeStripe } })); after(close);
const q = (sql, ...args) => accounts.db.query(sql, args).then(r => r.rows);
// Guthaben für den Test, sauber gebucht
const give = async (b, currency, amount) => { const { id } = await player(b); await accounts.db.tx(c => accounts.progress.book(c, id, currency, amount, 'test', randomUUID())); return b; };
const no = async (b, name, body, reason, status) => { const r = await b.raw('/api/game/' + name, body); assert.deepEqual([r.status, r.data.error], [status, reason], name + ' ' + JSON.stringify(body)); };
const DAY = 24 * 3600e3;

test('Trophäenstraße: jede Belohnung einmal, nichts vor der Zeit, auch nicht bei zehn Klicks gleichzeitig', { skip }, async () => {
  const b = await guest(); await no(b, 'claim', { step: 50 }, 'early', 409); await no(b, 'claim', { step: 51 }, 'bad', 400); await no(b, 'claim', { step: '50' }, 'bad', 400);
  await give(b, 'trophies', 299); const all = await Promise.all(Array.from({ length: 10 }, () => b.raw('/api/game/claim', { step: 50 }))); assert.equal(all.filter(r => r.status === 200).length, 1); assert.equal((await player(b)).coins, 100);
  assert.deepEqual((await b.game('claim', { step: 100 })).result, { perk: 'quick', level: 1 }); assert.deepEqual((await b.game('claim', { step: 150 })).result, { fighter: 'axel' }); assert.deepEqual((await b.game('claim', { step: 200 })).result, { gems: 10 });
  await no(b, 'claim', { step: 300 }, 'early', 409); await give(b, 'trophies', 5000); await give(b, 'trophies', -5200);
  const s = (await b.game('start')).state; assert.deepEqual([s.road, s.trophies, s.fighters], [[50, 100, 150, 200], 99, ['axel']], 'Abgeholtes bleibt, auch wenn die Trophäen sinken'); await no(b, 'claim', { step: 400 }, 'early', 409);
  await give(b, 'trophies', 1901); for (const r of ROAD.slice(4)) await b.game('claim', { step: r.at });
  const end = (await b.game('start')).state; assert(EXCLUSIVE.every(id => end.owned.includes(id))); assert.deepEqual(end.fighters, ['axel', 'nutmeg', 'rico', 'puff']); assert.deepEqual([end.money, end.gems], [1100, 110]); await balanced();
});
test('Straße: ein fertiger Perk und eine Waffe, die man schon hat, werden zu Münzen', { skip }, async () => {
  const b = await guest({ wallet: { perks: { quick: 3 } } }), { id } = await player(b); await give(b, 'trophies', 300); await q('insert into player_weapon (player, weapon) values ($1,$2)', id, 'piggy');
  assert.deepEqual((await b.game('claim', { step: 100 })).result, { perk: 'quick', level: 3, coins: 25, double: true }); assert.deepEqual((await b.game('claim', { step: 300 })).result, { weapon: 'piggy', coins: 50, double: true }); await balanced();
});
test('Alte Spielstände bringen keine der vier besonderen Waffen mit', { skip }, async () => { const b = await guest({ wallet: { owned: ['saw', ...EXCLUSIVE] } }); assert.deepEqual(b.first.state.owned.filter(id => EXCLUSIVE.includes(id)), []); });

test('Tagesgeschenk: sieben Tage in fester Reihe, einmal am Tag, ausgelassene Tage zählen nicht', { skip }, async t => {
  t.after(() => travel(0)); const b = await guest(); travel(0); assert(b.first.state.gift.ready);
  const all = await Promise.all(Array.from({ length: 8 }, () => b.raw('/api/game/gift', {}))); assert.equal(all.filter(r => r.status === 200).length, 1, 'acht Klicks, ein Geschenk'); assert.equal((await player(b)).coins, 25);
  const got = []; for (let i = 1; i <= 8; i++) { travel(i * 3 * DAY); const r = await b.game('gift'); got.push(r); assert.equal(r.state.gift.ready, false); await no(b, 'gift', {}, 'again', 409); } // nur jeder dritte Tag
  assert.deepEqual(got.map(r => r.result.day), [2, 3, 4, 5, 6, 7, 1, 2]);
  got.forEach((r, i) => { const w = DAILY[(i + 1) % 7]; if (w.perk) assert(PERKS.some(p => p.id === r.result.perk)); else if (w.weapon) assert(indexOf(r.result.weapon) >= 0 && !EXCLUSIVE.includes(r.result.weapon)); else for (const k in w) assert.equal(r.result[k], w[k]); });
  travel(0); assert.equal((await b.raw('/api/game/gift', {})).status, 409, 'die Uhr zurückdrehen hilft nicht'); await balanced();
});
test('Tagesgeschenk: der Tag wechselt um Mitternacht in Zürich, auch bei der Zeitumstellung', { skip }, async t => {
  t.after(() => travel(0)); const at = iso => travel(new Date(iso) - Date.now());
  for (const [last, next, end] of [['2027-03-27T22:59:00Z', '2027-03-27T23:01:00Z', '2027-03-28T22:00:00.000Z'], ['2027-10-30T21:59:00Z', '2027-10-30T22:01:00Z', '2027-10-31T23:00:00.000Z']]) {
    at(last); const b = await guest(); await b.game('gift'); await no(b, 'gift', {}, 'again', 409); at(next); const r = await b.game('gift'); assert.equal(r.state.gift.count, 2); assert.equal(r.state.gift.ends, end, 'der Tag hat 23 oder 25 Stunden');
    travel(new Date(end) - Date.now() - 60e3); await no(b, 'gift', {}, 'again', 409); travel(new Date(end) - Date.now() + 5e3); await b.game('gift');
  }
});

test('Shop: der Server bestimmt Angebot und Preis, jedes gibt es einmal', { skip }, async () => {
  const a = await guest(), b = await guest(), A = (await a.game('shop')).shop, B = (await b.game('shop')).shop; assert.deepEqual(A, B, 'alle sehen dasselbe');
  assert.deepEqual([A.daily.list.length, A.weekly.list.length, A.fighters.list.length], [6, 3, 4]); assert(new Date(A.daily.ends) > now() && new Date(A.daily.ends) - now() <= 25 * 3600e3 && new Date(A.weekly.ends) - now() <= 7 * DAY + 3600e3);
  const gems = A.daily.list.find(o => o.currency === 'gems'), coins = A.daily.list.find(o => o.currency === 'coins');
  await no(a, 'buy', { offer: gems.id }, 'money', 409); await give(a, 'gems', gems.price); await give(a, 'coins', coins.price);
  const all = await Promise.all(Array.from({ length: 6 }, () => a.raw('/api/game/buy', { offer: gems.id, price: 1 }))); assert.equal(all.filter(r => r.status === 200).length, 1); assert(all.filter(r => r.status !== 200).every(r => r.data.error === 'again')); assert.equal((await player(a)).gems, 0);
  const done = await a.game('buy', { offer: coins.id }); assert.equal(done.state.money, 0); assert.equal(done.result.weapon ?? done.result.perk, coins.weapon ?? coins.perk);
  assert.deepEqual(done.shop.daily.list.map(o => o.id), A.daily.list.map(o => o.id), 'nichts rückt nach'); assert.deepEqual(done.shop.daily.list.filter(o => o.bought).map(o => o.id).sort(), [gems.id, coins.id].sort());
  await balanced();
});
test('Shop: erfundene, alte und fremde Angebote gehen nicht, die vier besonderen Waffen auch nicht', { skip }, async t => {
  t.after(() => travel(0)); const b = await guest(); await give(b, 'gems', 5000); const { shop } = await b.game('shop'), day = shop.daily.list[0].id.split(':')[0];
  for (const offer of [day + ':weapon.piggy', day + ':weapon.mirror', 'fighters:fighter.rocko', 'fighters:weapon.saw', 'fighters:fighter.axel:x', 'gems']) await no(b, 'buy', { offer }, 'ended', 409);
  for (const offer of [null, 5, {}, 'x'.repeat(200)]) await no(b, 'buy', { offer }, 'bad', 400);
  travel(DAY + 3600e3); await no(b, 'buy', { offer: shop.daily.list.find(o => o.currency === 'gems').id }, 'ended', 409); travel(0);
  assert.equal((await player(b)).gems, 5000); const f = await b.game('buy', { offer: 'fighters:fighter.puff' }); assert.deepEqual([f.state.gems, f.state.fighters], [4600, ['puff']]); await no(b, 'buy', { offer: 'fighters:fighter.puff' }, 'ended', 409);
  await no(b, 'spin', { kind: 'gems', id: 'kennung-x1' }, 'bad', 400); await no(b, 'spin', { kind: 'weapon', id: 'kennung-x2', currency: 'gems' }, 'money', 409); await balanced(); // für Edelsteine dreht nichts
});
test('Skin kaufen und anlegen: nur eigene, nur auf eigenen Waffen. Startwaffe nur, was erlaubt ist.', { skip }, async () => {
  const b = await rich(0, { owned: ['bowling', 'saw', 'laser'] }), { id } = await player(b); let s = (await b.game('gear', { coats: ['galaxy', 'hotrod'], start: 'duck' })).state; assert.deepEqual([s.coats, s.start], [[], 'wood']);
  await q("insert into player_skin (player, skin) values ($1,'galaxy'), ($1,'molten')", id); s = (await b.game('gear', { coats: ['galaxy', 'galaxy', 'molten', 5, null, 'x'], start: 'saw' })).state; assert.deepEqual([s.coats, s.start], [['galaxy'], 'saw'], 'die Sense hat man nicht');
  for (const start of ['laser', 'mirror', 5, null, '__proto__']) assert.equal((await b.game('gear', { start })).state.start, 'wood'); s = (await b.game('gear', { loadout: ['saw'] })).state; assert.deepEqual(s.coats, ['galaxy'], 'bleibt, wenn nichts dazu gesagt wird'); await b.game('gear', { coats: [], start: 'saw' }); assert.deepEqual((await b.game('start')).state.coats, []);
});

// --- Kämpfe ---
const settled = async (b, count = 1) => { const { id } = await player(b); for (let i = 0; i < 200; i++) { if ((await q('select 1 from settled where player = $1', id)).length >= count) return player(b); await new Promise(r => setTimeout(r, 25)); } assert.fail('nicht abgerechnet'); };
test('Trophäen gibt es nur in schnellen Kämpfen. Wer geht, wird Letzter, aber nie unter null.', { skip }, async () => {
  const b = await give(await guest(), 'trophies', 10), z = await guest();
  let s = await seat(b); s.send({ type: 'create', name: 'A' }); await s.next('room'); s.send({ type: 'begin' }); await s.next('start'); s.send({ type: 'leave' }); assert.equal((await settled(b)).trophies, 10, 'privater Raum');
  s = await seat(b); s.send({ type: 'search', name: 'A' }); await s.next('start'); s.send({ type: 'leave' }); assert.equal((await settled(b, 2)).trophies, 6);
  s = await seat(b); s.send({ type: 'royale', name: 'A' }); await s.next('start'); s.send({ type: 'leave' }); assert.equal((await settled(b, 3)).trophies, 1);
  s = await seat(z); s.send({ type: 'search', name: 'Z' }); await s.next('start'); s.send({ type: 'leave' }); assert.equal((await settled(z)).trophies, 0); await balanced();
});
test('Verbindung weg: 1,5 Sekunden Frist im Test, danach zählt es als letzter Platz', { skip }, async () => {
  const b = await give(await guest(), 'trophies', 10), s = await seat(b); s.send({ type: 'search', name: 'A' }); await s.next('start'); const { id } = await player(b); s.ws.terminate(); await new Promise(r => setTimeout(r, 600));
  assert.equal((await q('select 1 from settled where player = $1', id)).length, 0, 'innerhalb der Frist passiert nichts'); assert.equal((await settled(b)).trophies, 6);
});
test('Ein abgerechneter Kampf zahlt Trophäen genau einmal, gemeldete Bot-Kämpfe nie', { skip }, async () => {
  const b = await guest(), { id } = await player(b), win = { won: true, place: 1, of: 25, kills: 3, ranked: true, share: 2, quests: {}, day: '2026-01-01', trophies: 30 };
  const [x, y] = await Promise.all([accounts.settle(id, 'k1', win), accounts.settle(id, 'k1', win)]); assert([x, y].filter(Boolean).length === 1 && (x ?? y).trophies === 30 && (x ?? y).state.trophies === 30);
  assert.equal((await accounts.settle(id, 'k2', { ...win, won: false, trophies: -50 })).trophies, -30); await b.game('bots', { match: { id: 'kennung-tr1', won: true, place: 1, of: 25, royale: true, trophies: 30, open: true } }); assert.equal((await player(b)).trophies, 0); await balanced();
});
test('In den Kampf kommen nur eigene Figuren, Skins und Startwaffen, auch in Battle Royale', { skip }, async () => {
  const b = await guest({ wallet: { owned: ['saw'], perks: { sharp: 2 }, worn: { saw: 'sharp' } } }), { id } = await player(b); await give(b, 'trophies', 5000);
  let s = await seat(b); s.send({ type: 'royale', name: 'A', skin: 7, start: indexOf('bone'), coats: [0, 1, 2], perks: [[indexOf('saw'), 3, 3]] }); let { state } = await s.next('start'), me = state.fighters.find(f => f.name === 'A');
  assert.deepEqual([me.skin, me.weapon, me.coats ?? []], [0, ROYALE.start, []], 'Trophäen allein schalten nichts frei'); s.send({ type: 'leave' }); await settled(b);
  await q("insert into player_fighter (player, fighter) values ($1,'puff')", id); await q("insert into player_skin (player, skin) values ($1,'hotrod')", id); await b.game('gear', { coats: ['hotrod'], start: 'saw' });
  s = await seat(b); s.send({ type: 'royale', name: 'A', skin: 7, start: indexOf('saw') }); ({ state } = await s.next('start')); me = state.fighters.find(f => f.name === 'A'); assert.deepEqual([me.skin, me.weapon, me.coats, me.perk, me.lv], [7, indexOf('saw'), [skinIndex('hotrod')], 'sharp', 2]); s.send({ type: 'leave' }); await settled(b, 2);
});

// --- Edelsteine kaufen ---
let mails = 0, serial = 0, payer;
const buyer = async () => { const b = await guest(); await b.signIn(`k${++mails}@example.com`); return b; };
const send = (body, { at = Math.floor(now() / 1000), secret = HOOK, head } = {}) => { const raw = typeof body === 'string' ? body : JSON.stringify(body); return fetch(base + '/api/pay/stripe', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': head ?? `t=${at},v1=${createHmac('sha256', secret).update(at + '.' + raw).digest('hex')}` }, body: raw }).then(async r => ({ status: r.status, data: await r.json() })); };
const event = (type, object, more = {}) => ({ id: 'evt_' + ++serial, type, created: Math.floor(now() / 1000), livemode: false, data: { object }, ...more });
async function order(b, pack = 'medium') { const r = await b.game('checkout', { pack }); assert.match(r.url, /^https:\/\/checkout\.stripe\.com\//); const f = asked.at(-1).form, id = f.get('metadata[order]'); return { id, pay: 'pi_' + id, session: (o = {}) => ({ object: 'checkout.session', metadata: { order: id }, payment_intent: 'pi_' + id, payment_status: 'paid', amount_total: Number(f.get('line_items[0][price_data][unit_amount]')), currency: 'chf', ...o }) }; }
const gems = async b => (await player(b)).gems;

test('Kaufen: nur mit Konto, nur bekannte Pakete, der Preis kommt vom Server', { skip }, async () => {
  await no(await guest(), 'checkout', { pack: 'small' }, 'link', 403); const b = await buyer(); await no(b, 'checkout', { pack: 'riesig' }, 'bad', 400);
  asked.length = 0; await b.game('checkout', { pack: 'large', price: 1, gems: 99999 }); const { url, headers, form } = asked[0]; assert.equal(url, 'https://api.stripe.com/v1/checkout/sessions'); assert.deepEqual([form.get('line_items[0][price_data][unit_amount]'), form.get('line_items[0][price_data][currency]'), form.get('mode')], ['1000', 'chf', 'payment']);
  assert.match(form.get('line_items[0][price_data][product_data][name]'), /1200 gems.*TEST/); assert(headers['Idempotency-Key']); assert(!form.toString().includes('example.com'), 'keine Adresse des Spielers'); assert.equal(await gems(b), 0, 'die Rückkehrseite schreibt nichts gut');
  const list = (await b.game('purchases')).list; assert.deepEqual([list.length, list[0].state, list[0].mode, list[0].price], [1, 'open', 'test', 1000]);
});
test('Eine Zahlung schreibt genau einmal gut, auch doppelt, gleichzeitig und mit anderer Kennung', { skip }, async () => {
  const b = payer = await buyer(), o = await order(b), e = event('checkout.session.completed', o.session()); const all = await Promise.all(Array.from({ length: 5 }, () => send(e))); assert(all.every(r => r.status === 200)); await send(event('checkout.session.completed', o.session())); await send(event('checkout.session.expired', o.session({ payment_status: 'unpaid' })));
  assert.equal(await gems(b), 500); assert.equal((await b.game('purchases')).list[0].state, 'paid'); await balanced();
});
test('Gefälschte, veraltete und echte Nachrichten im Testbetrieb bringen nichts', { skip }, async () => {
  const b = await buyer(), o = await order(b), e = event('checkout.session.completed', o.session());
  assert.equal((await send(e, { secret: 'whsec_falsch' })).status, 400); assert.equal((await send(e, { at: Math.floor(now() / 1000) - 400 })).status, 400); assert.equal((await send(e, { head: '' })).status, 400); assert.equal((await send({ ...e, livemode: true })).status, 400); assert.equal((await send('kein json')).status, 400); assert.equal((await fetch(base + '/api/pay/stripe')).status, 405);
  await send(event('checkout.session.completed', o.session({ amount_total: 1 }))); await send(event('checkout.session.completed', o.session({ currency: 'jpy' }))); await send(event('checkout.session.completed', o.session({ metadata: { order: randomUUID() } }))); await send(event('checkout.session.completed', o.session({ metadata: { order: "' or 1=1" } }))); await send(event('customer.created', { id: 'cus_1' }));
  assert.equal(await gems(b), 0);
});
test('Abgebrochen, fehlgeschlagen und verzögert', { skip }, async () => {
  const b = await buyer(), a = await order(b), c = await order(b), d = await order(b); await send(event('checkout.session.expired', a.session({ payment_status: 'unpaid' })));
  await send(event('checkout.session.completed', c.session({ payment_status: 'unpaid' }))); await send(event('checkout.session.async_payment_failed', c.session({ payment_status: 'unpaid' })));
  await send(event('checkout.session.async_payment_succeeded', d.session())); assert.equal(await gems(b), 500); await send(event('checkout.session.completed', d.session({ payment_status: 'unpaid' }))); // falsche Reihenfolge
  assert.deepEqual(Object.fromEntries((await b.game('purchases')).list.map(p => [p.id, p.state])), { [a.id]: 'cancelled', [c.id]: 'failed', [d.id]: 'paid' }); assert.equal(await gems(b), 500);
});
const refund = (o, amount, more = {}) => ({ object: 'refund', id: 're_' + ++serial, payment_intent: o.pay, amount, status: 'succeeded', ...more });
test('Rückzahlung: Edelsteine gehen zurück, teilweise nur anteilig, auch wenn sie vor der Zahlung ankommt', { skip }, async () => {
  const b = await buyer(), o = await order(b); await send(event('checkout.session.completed', o.session())); await send(event('refund.created', refund(o, 200))); assert.equal(await gems(b), 300); const r = refund(o, 300); await send(event('refund.created', r)); assert.equal(await gems(b), 0);
  await send(event('refund.failed', { ...r, status: 'failed' })); assert.equal(await gems(b), 300); await send(event('refund.updated', r)); assert.equal(await gems(b), 300, 'eine ältere Nachricht ändert nichts mehr'); assert.equal((await player(b)).pay_block, false);
  const early = await order(b); await send(event('refund.created', refund(early, 500))); await send(event('checkout.session.completed', early.session())); assert.equal(await gems(b), 300); await balanced();
});
test('Schon ausgegeben: kein negatives Guthaben, sondern Sperre für weitere Käufe', { skip }, async () => {
  const b = await buyer(), o = await order(b); await send(event('checkout.session.completed', o.session())); await b.game('buy', { offer: 'fighters:fighter.axel' }); await send(event('refund.created', refund(o, 500)));
  const p = await player(b); assert.deepEqual([p.gems, p.pay_block], [0, true]); assert.equal((await q('select problem from purchase where id = $1', o.id))[0].problem, 'spent 400'); await no(b, 'checkout', { pack: 'small' }, 'blocked', 403); assert.equal((await b.game('start')).state.money, 0, 'spielen geht weiter'); await balanced();
});
test('Einspruch: gewonnen kommt alles zurück, verloren bleibt es weg, Voranfragen ändern nichts', { skip }, async () => {
  const b = await buyer(), o = await order(b), dp = (status, id = 'dp_' + o.id) => ({ object: 'dispute', id, payment_intent: o.pay, amount: 500, status }); await send(event('checkout.session.completed', o.session()));
  await send(event('charge.dispute.created', dp('warning_needs_response', 'dp_w' + o.id))); assert.equal(await gems(b), 500); await b.game('buy', { offer: 'fighters:fighter.axel' });
  await send(event('charge.dispute.created', dp('needs_response'))); assert.deepEqual([(await player(b)).gems, (await player(b)).pay_block], [0, true]); await send(event('charge.dispute.closed', dp('won'))); assert.deepEqual([(await player(b)).gems, (await player(b)).pay_block], [100, false]);
  await send(event('charge.dispute.updated', dp('under_review'))); assert.equal(await gems(b), 100); const x = 'dp_x' + o.id; await send(event('charge.dispute.closed', dp('lost', x))); await send(event('charge.dispute.created', dp('needs_response', x))); assert.equal(await gems(b), 0); await balanced();
});
test('Stripe antwortet nicht oder mit einer fremden Adresse: kein Kauf, keine Schlüssel im Protokoll', { skip }, async t => {
  t.after(() => { stripe = null; }); const b = await buyer(); for (const bad of [() => { throw new Error('offline'); }, () => new Response('{"error":{"type":"x"}}', { status: 402 }), () => new Response('{"url":"https://boese.example/"}')]) { stripe = bad; await no(b, 'checkout', { pack: 'small' }, 'stripe', 502); }
  assert((await b.game('purchases')).list.every(p => p.state === 'failed')); assert(!logs.join().includes('geheim') && !logs.join().includes('whsec'));
});
test('Konto löschen: der Kauf bleibt ohne Bezug stehen, eine späte Rückzahlung stört nicht', { skip }, async () => {
  const b = await buyer(), o = await order(b); await send(event('checkout.session.completed', o.session())); const dump = await b.game('export'); assert.equal(dump.progress.purchases.length, 1); await b.game('delete', { confirm: true });
  assert.equal((await send(event('refund.created', refund(o, 500)))).status, 200); assert.deepEqual((await q('select player, state from purchase where id = $1', o.id))[0], { player: null, state: 'paid' });
});
test('Zu viele Kaufversuche werden gebremst', { skip }, async () => { const b = await buyer(); let r; for (let i = 0; i < 11; i++) r = await b.raw('/api/game/checkout', { pack: 'small' }); assert.equal(r.status, 429); });
test('In der Datenbank der echten Seite schreibt ein Testkauf nichts gut', { skip }, async () => {
  const b = payer, before = await gems(b), o = await order(b); await q("insert into fact (key, value) values ('database', 'live')"); assert.equal((await send(event('checkout.session.completed', o.session()))).data.ignored, true); assert.equal(await gems(b), before); await no(b, 'checkout', { pack: 'small' }, 'off', 409);
  await q("delete from fact where key = 'database'");
});
test('Negative und kaputte Zahlen ändern an keiner Stelle ein Guthaben', { skip }, async () => {
  const b = await give(await guest(), 'gems', 100); await give(b, 'coins', 100); await give(b, 'trophies', 40); const key = ['coins', 'gems', 'trophies'], before = await player(b);
  for (const v of [-1, -50, -1e308, 1e308, .5, '50', null, true, [], {}]) {
    for (const [name, body] of [['claim', { step: v }], ['buy', { offer: v }], ['buy', { offer: 'fighters:fighter.puff', price: v, amount: v }], ['checkout', { pack: v, gems: v, price: v }], ['spin', { kind: v, id: 'kennung-neg' }], ['bots', { match: { id: 'kennung-n' + JSON.stringify(v).length, kills: -5, share: v, place: v, of: v } }]]) {
      const r = await b.raw('/api/game/' + name, body); assert(r.status < 500, name + ' ' + JSON.stringify(body)); if (name !== 'bots') assert(r.status >= 400, name + ' ' + JSON.stringify(body) + ' ' + r.status);
    }
  }
  const after = await player(b); assert.deepEqual([after.gems, after.trophies], [before.gems, before.trophies]); assert(after.coins >= before.coins); await balanced();
});
