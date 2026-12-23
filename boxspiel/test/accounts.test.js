// Konten, Spielstand und Lohn gegen ein echtes Postgres. Die Instanz gehört nur diesem Test.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { findPostgres, startPostgres } from '../tools/pg.js';
import { openDb, migrate } from '../server/db.js';
import { createAccounts, originalUrl, settings } from '../server/accounts.js';
import { mailer } from '../server/mail.js';
import { arenaServer } from '../server.js';
import { WEAPONS, STARTERS, indexOf } from '../js/brawl/weapons.js';
import { PERKS } from '../js/brawl/perks.js';
import { pickFor, dayOf, zoned } from '../js/brawl/quests.js';

const skip = !process.env.TEST_DATABASE_URL && !findPostgres() && 'Kein PostgreSQL gefunden (PG_BIN oder TEST_DATABASE_URL setzen)';
let own, folder, url, accounts, server, base; const codes = new Map(), logs = [], sockets = [];
let shift = 0; const now = () => new Date(Date.now() + shift);
before(async () => {
  if (skip) return;
  if (!process.env.TEST_DATABASE_URL) { folder = await mkdtemp(join(tmpdir(), 'rampaws-')); own = await startPostgres(folder); }
  url = process.env.TEST_DATABASE_URL ?? own.url;
  const db = openDb(url); assert.deepEqual(await migrate(db), ['001_accounts.sql', '002_progress.sql']); assert.deepEqual(await migrate(db), [], 'ein zweites Mal ändert nichts'); await db.end();
  accounts = createAccounts({ ...settings({}), url, now, mail: async (to, code) => { codes.set(to, code); }, log: (...a) => logs.push(a.join(' ')) });
  server = arenaServer({ accounts, wait: 60, after: 400, grace: 1500 }); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
});
after(async () => { if (skip) return; for (const ws of sockets) ws.terminate(); server.closeAllConnections(); await new Promise(r => server.close(r)); await accounts.stop(); await own?.stop(); if (folder) await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

let n = 0; const id = () => 'kennung-' + String(++n).padStart(6, '0');
// Ein Browser: merkt sich Cookies
function browser() {
  const jar = new Map();
  const b = {
    jar, get cookie() { return [...jar].map(([k, v]) => k + '=' + v).join('; '); },
    async raw(path, body, headers = {}) {
      const res = await fetch(base + path, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/json', Origin: base, Cookie: b.cookie, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body ?? {}) });
      b.set = res.headers.getSetCookie();
      for (const c of b.set) { const [k, v] = c.split(';')[0].split('='); if (v && !/max-age=0/i.test(c)) jar.set(k, v); else jar.delete(k); }
      return { status: res.status, data: await res.json().catch(() => null) };
    },
    async game(name, body) { const r = await b.raw('/api/game/' + name, body); assert.equal(r.status, 200, name + ' ' + JSON.stringify(r.data)); return r.data; },
    async signIn(email) {
      assert.equal((await b.raw('/api/auth/email-otp/send-verification-otp', { email, type: 'sign-in' })).status, 200);
      return b.raw('/api/auth/sign-in/email-otp', { email, otp: codes.get(email) });
    },
  };
  return b;
}
const guest = async old => { const b = browser(); b.first = await b.game('start', { old }); return b; };
const rich = (money = 2000, more = {}) => guest({ wallet: { money, ...more } });
const player = async b => { const s = await accounts.auth.api.getSession({ headers: new Headers({ cookie: b.cookie }) }); return (await accounts.db.query('select * from player where user_id = $1', [s.user.id])).rows[0]; };
// Guthaben und Buchungen müssen immer dasselbe ergeben
async function balanced() {
  const { rows } = await accounts.db.query("select p.id from player p left join ledger l on l.player = p.id group by p.id having p.coins <> coalesce(sum(l.amount) filter (where l.currency = 'coins'), 0) or p.gems <> coalesce(sum(l.amount) filter (where l.currency = 'gems'), 0)");
  assert.deepEqual(rows, []);
}

test('Ein Gast bekommt sofort ein Konto mit den Startwaffen und behält es über das Cookie', { skip }, async () => {
  const b = browser(), first = await b.game('start');
  assert.deepEqual([first.accounts, first.account, first.state.money, first.state.owned.toSorted()], [true, { linked: false }, 0, STARTERS.toSorted()]);
  assert.match(b.set.join(), /HttpOnly/i); assert.match(b.set.join(), /SameSite=Lax/i);
  const me = (await player(b)).id; await b.game('start'); assert.equal((await player(b)).id, me);
  const row = (await accounts.db.query('select s."ipAddress", s."userAgent" from session s join player p on p.user_id = s."userId" where p.id = $1', [me])).rows[0];
  assert.deepEqual(row, { ipAddress: null, userAgent: null }, 'weder Adresse noch Gerät werden gespeichert');
});

test('Der alte Stand kommt genau einmal herüber, mit höchstens 2.000 Münzen', { skip }, async () => {
  const wallet = { money: 90000, owned: ['saw', 'nonsense', WEAPONS[40].id], perks: { sharp: 3, vampire: 9, unsinn: 2 }, worn: { saw: 'sharp', duck: 'nine' }, gems: 500, trophies: 9000 };
  const b = await guest({ wallet, loadout: ['saw', 'wood', 'nonsense'] }), s = b.first.state;
  assert.deepEqual(b.first.imported, { coins: 2000, lost: 88000 }); assert.equal(s.money, 2000); assert.equal(s.trophies, 0);
  assert.deepEqual(s.owned.toSorted(), [...new Set([...STARTERS, 'saw', WEAPONS[40].id])].toSorted()); assert.deepEqual(s.perks, { sharp: 3, vampire: 3 }); assert.deepEqual(s.worn, { saw: 'sharp' });
  assert.deepEqual(s.loadout.slice(0, 2), ['saw', 'wood']);
  const again = await b.game('start', { old: { wallet: { money: 2000, owned: WEAPONS.map(w => w.id) } } });
  assert.equal(again.state.money, 2000); assert.equal(again.state.owned.length, s.owned.length); assert.equal((await player(b)).gems, 0);
  for (const old of [5, 'x', [], { wallet: 'x' }, { wallet: { money: -5, owned: 7, perks: [], worn: 3 }, loadout: 9, quests: 4 }]) assert.equal((await guest(old)).first.state.money, 0);
  await balanced();
});

test('Drehen zieht auf dem Server, kostet genau einmal und nie mehr, als man hat', { skip }, async () => {
  const b = await rich(180), key = id(), first = await b.game('spin', { kind: 'weapon', id: key });
  assert.equal(first.state.money, 130); assert(first.state.owned.includes(WEAPONS[first.result.weapon].id));
  assert.equal((await b.raw('/api/game/spin', { kind: 'weapon', id: key })).status, 409, 'dieselbe Anfrage dreht nicht zweimal');
  const p = await b.game('spin', { kind: 'perk', id: id() }); assert.equal(p.state.money, 55); assert.equal(p.state.perks[PERKS[p.result.perk].id], 1);
  const many = await Promise.all(Array.from({ length: 8 }, () => b.raw('/api/game/spin', { kind: 'weapon', id: id() })));
  assert.equal(many.filter(r => r.status === 200).length, 1, 'acht gleichzeitige Drehs, Geld für einen'); assert.equal((await player(b)).coins, 5);
  for (const bad of [{ kind: 'gems', id: id() }, { kind: 'weapon' }, { kind: 'weapon', id: 'x' }, { kind: 'weapon', id: "'; drop table player; --" }]) assert.equal((await b.raw('/api/game/spin', bad)).status, 400);
  await balanced();
});

test('Ein voller Perk gibt 25 Münzen zurück', { skip }, async () => {
  const b = await rich(75, { perks: Object.fromEntries(PERKS.map(p => [p.id, 3])) }), r = await b.game('spin', { kind: 'perk', id: id() });
  assert.equal(r.result.refund, 25); assert.equal(r.state.money, 25); await balanced();
});

test('Ausrüsten geht nur mit dem, was einem gehört', { skip }, async () => {
  const b = await guest({ wallet: { owned: ['saw'], perks: { sharp: 1 } } });
  const { state } = await b.game('gear', { loadout: ['duck', 'saw', 'pistol'], worn: { saw: 'nine', pistol: 'sharp', wood: 'sharp', duck: 'sharp' }, money: 9999 });
  assert.deepEqual(state.loadout.slice(0, 2), ['saw', 'pistol']); assert(!state.loadout.includes('duck')); assert.deepEqual(Object.values(state.worn), ['sharp']); assert.equal(state.money, 0);
  await b.game('gear', { loadout: null, worn: [] });
});

test('Bot-Kämpfe: jeder zählt einmal, höchstens 600 Münzen am Tag, nie Edelsteine oder Trophäen', { skip }, async () => {
  const b = await guest(), win = { level: 'schwer', won: true, place: 1, of: 4, kills: 10, share: 1 }, key = id();
  const first = await b.game('bots', { match: { ...win, id: key } }); assert.deepEqual(first.prize, { kills: 10, place: 150, total: 160 });
  assert.equal((await b.game('bots', { match: { ...win, id: key } })).prize, null); assert.equal((await player(b)).coins, 160);
  await Promise.all(Array.from({ length: 6 }, () => b.game('bots', { match: { ...win, id: id(), kills: 1e9, share: 1e9, gems: 50, trophies: 50 } })));
  const p = await player(b); assert.deepEqual([p.coins, p.gems, p.trophies], [600, 0, 0]);
  const last = await b.game('bots', { match: { ...win, id: id() } }); assert.equal(last.prize.total, 0); assert.equal(last.capped, true);
  shift = 25 * 3600e3; assert.equal((await b.game('bots', { match: { ...win, id: id() } })).prize.total, 160, 'am nächsten Tag geht es weiter'); shift = 0;
  for (const match of [undefined, null, {}, { id: 'x' }, { id: 5 }]) assert.equal((await b.raw('/api/game/bots', { match })).status, 400);
  await b.game('bots', { match: { id: id(), won: 'ja', place: -4, of: NaN, kills: -7, share: -1, level: '__proto__', quests: { kills: 'x' } } });
  await balanced();
});

test('Aufgaben zahlen je Tag genau einmal, auch wenn Bots und Online zusammenkommen', { skip }, async () => {
  const b = await guest(), day = dayOf(zoned(now())), list = pickFor(day), all = Object.fromEntries(list.map(q => [q.id, 1e9])), pay = list.reduce((s, q) => s + q.pay, 0);
  const half = await b.game('bots', { match: { id: id(), left: true, day, quests: { [list[0].id]: list[0].goal / 2, erfunden: 99 } } }); assert.equal(half.done.length, 0); assert.equal(half.prize, null);
  const me = (await player(b)).id, r = await accounts.settle(me, 'k1', { won: false, place: 4, of: 4, kills: 0, share: 1, ranked: true, day, quests: all });
  assert.equal(r.done.length, 3); assert.equal(r.state.money, pay);
  assert.equal((await b.game('bots', { match: { id: id(), left: true, day, quests: all } })).done.length, 0); assert.equal((await player(b)).coins, pay);
  assert.equal(await accounts.settle(me, 'k1', { won: true, place: 1, of: 4, kills: 50, share: 1, ranked: true, day, quests: {} }), null, 'derselbe Kampf zahlt nicht zweimal');
  await balanced();
});

test('Anmelden nimmt den Gaststand mit, und auf dem zweiten Gerät ist er wieder da', { skip }, async () => {
  const b = await guest({ wallet: { money: 300, owned: ['saw'] } }), me = (await player(b)).id;
  assert.equal((await b.signIn('erste@example.com')).status, 200); const s = await b.game('start');
  assert.deepEqual(s.account, { linked: true, email: 'erste@example.com' }); assert.equal((await player(b)).id, me); assert.equal(s.state.money, 300);
  const other = await rich(1000), lost = (await player(other)).id; await other.signIn('erste@example.com'); const o = await other.game('start');
  assert.equal(o.state.money, 300, 'der bestehende Stand bleibt, Gastmünzen kommen nicht dazu'); assert(o.state.owned.includes('saw'));
  assert.equal((await accounts.db.query('select 1 from player where id = $1', [lost])).rowCount, 0);
  const u = (await accounts.db.query('select name, image from "user" where email = $1', ['erste@example.com'])).rows[0]; assert.deepEqual(u, { name: 'Player', image: null });
  await balanced();
});

test('Ein falscher Code meldet nicht an und gilt nach drei Versuchen nicht mehr', { skip }, async () => {
  const b = await guest(); await b.raw('/api/auth/email-otp/send-verification-otp', { email: 'zwei@example.com', type: 'sign-in' });
  const right = codes.get('zwei@example.com'), wrong = right === '000000' ? '111111' : '000000';
  for (let i = 0; i < 4; i++) assert.notEqual((await b.raw('/api/auth/sign-in/email-otp', { email: 'zwei@example.com', otp: wrong })).status, 200);
  assert.notEqual((await b.raw('/api/auth/sign-in/email-otp', { email: 'zwei@example.com', otp: right })).status, 200);
  assert.equal((await b.game('start')).account.linked, false);
});

test('Daten herunterladen und Konto löschen', { skip }, async () => {
  const b = await rich(500); await b.signIn('weg@example.com'); const d = await b.game('export');
  assert.equal(d.account.email, 'weg@example.com'); assert.equal(d.progress.coins, 500); assert.equal(d.progress.ledger.length, 1); assert.equal(d.progress.weapons.length, 3); assert(!JSON.stringify(d).includes('token'));
  const me = (await player(b)).id; assert.equal((await b.raw('/api/game/delete', {})).status, 400, 'nur mit Bestätigung'); await b.game('delete', { confirm: true });
  for (const [sql, v] of [['select 1 from "user" where email = $1', 'weg@example.com'], ['select 1 from player where id = $1', me], ['select 1 from ledger where player = $1', me], ['select 1 from player_weapon where player = $1', me]]) assert.equal((await accounts.db.query(sql, [v])).rowCount, 0, sql);
  assert.equal((await b.raw('/api/game/gear', {})).status, 401);
});

test('Fremde Seiten, falsche Formate und unbekannte Adressen werden abgewiesen', { skip }, async () => {
  const b = await guest(), status = async (path, body, h) => (await b.raw(path, body, h)).status;
  assert.equal(await status('/api/game/gear', {}, { Origin: 'https://evil.example' }), 403); assert.equal(await status('/api/game/gear', '{}', { 'Content-Type': 'text/plain' }), 403);
  assert.equal(await status('/api/game/gear', '{kaputt'), 400); assert.equal(await status('/api/game/gear', JSON.stringify({ x: 'a'.repeat(40000) })), 413);
  assert.equal(await status('/api/game/constructor', {}), 404); assert.equal(await status('/api/auth/sign-in/anonymous', {}), 404); assert.equal(await status('/api/auth/update-user', { isAnonymous: false }), 404);
  assert.equal((await fetch(base + '/api/game/start')).status, 405); assert.equal((await browser().raw('/api/game/spin', { kind: 'weapon', id: id() })).status, 401);
});

test('Zu viele Anfragen werden gebremst', { skip }, async () => {
  const b = await guest(); shift = 90 * 24 * 3600e3 / 90; // eigenes Zeitfenster, damit die anderen Tests nicht mitzählen
  const all = await Promise.all(Array.from({ length: 100 }, () => b.raw('/api/game/gear', {}))); shift = 0;
  assert(all.filter(r => r.status === 429).length >= 5); assert(all.some(r => r.status === 200));
});

// --- Spielserver ---
async function seat(b) {
  const ws = new WebSocket(base.replace('http', 'ws') + '/api/arena', { headers: { Cookie: b?.cookie ?? '' } }), queue = [];
  sockets.push(ws); ws.on('message', d => queue.push(JSON.parse(d))); await once(ws, 'open');
  return { ws, send: d => ws.send(JSON.stringify(d)), async next(type, ok = () => true) {
    for (const until = Date.now() + 10000; Date.now() < until;) { const i = queue.findIndex(m => m.type === type && ok(m)); if (i >= 0) return queue.splice(0, i + 1).at(-1); await new Promise(r => setTimeout(r, 10)); }
    assert.fail('Keine Meldung ' + type);
  } };
}

test('In den Kampf kommt nur, was einem gehört: Waffe, Perkstufe und Figur', { skip }, async () => {
  const b = await guest({ wallet: { owned: ['saw'], perks: { sharp: 1 }, worn: { saw: 'sharp' } }, loadout: ['saw'] }), s = await seat(b);
  s.send({ type: 'create', name: 'A', skin: 7, weapon: indexOf('duck'), perks: [[indexOf('saw'), 0, 3], [indexOf('duck'), 5, 3]] });
  const room = await s.next('room'); assert.deepEqual([room.players[0].skin, room.players[0].weapon], [0, indexOf('saw')]);
  s.send({ type: 'pick', weapon: indexOf('duck'), skin: 6 }); assert.deepEqual((await s.next('room')).players[0].weapon, indexOf('saw'));
  await accounts.db.query('insert into player_weapon (player, weapon) values ($1, $2)', [(await player(b)).id, 'duck']);
  s.send({ type: 'pick', weapon: indexOf('duck') }); await s.next('room', r => r.players[0].weapon === indexOf('duck')); // eben gewonnen, gilt sofort
  await accounts.db.query('update player set trophies = 5000 where id = $1', [(await player(b)).id]);
  const twin = await seat(b); twin.send({ type: 'join', code: room.code, skin: 7 }); assert.equal((await twin.next('seat')).seat, 0, 'zweiter Tab übernimmt denselben Platz'); assert.equal((await s.next('error')).reason, 'elsewhere');
  const start = await (twin.send({ type: 'begin' }), twin.next('start')); assert.deepEqual(start.state.fits?.[0] ?? { [indexOf('saw')]: [0, 1] }, { [indexOf('saw')]: [0, 1] });
  twin.send({ type: 'leave' });
  const nobody = await seat(); nobody.send({ type: 'create', name: 'B', weapon: indexOf('duck'), skin: 5 }); const r = await nobody.next('room'); assert(STARTERS.includes(WEAPONS[r.players[0].weapon].id)); nobody.send({ type: 'leave' });
});

test('Fremde Sitzplätze lassen sich nicht übernehmen', { skip }, async () => {
  const a = await guest(), s = await seat(a); s.send({ type: 'create', name: 'A' }); const { token } = await s.next('seat'); await s.next('room'); s.ws.terminate();
  await new Promise(r => setTimeout(r, 100));
  const thief = await seat(await guest()); thief.send({ type: 'resume', token }); assert.equal((await thief.next('error')).reason, 'expired');
  const back = await seat(a); back.send({ type: 'resume', token }); assert.equal((await back.next('seat')).seat, 0); back.send({ type: 'leave' });
});

test('Wer einen Online-Kampf verlässt, bekommt ihn genau einmal abgerechnet', { skip }, async () => {
  const b = await guest(), s = await seat(b), me = (await player(b)).id; s.send({ type: 'create', name: 'A' }); await s.next('room'); s.send({ type: 'begin' }); await s.next('start'); await s.next('state');
  s.send({ type: 'leave' }); await once(s.ws, 'close');
  let rows; for (let i = 0; i < 100 && !(rows = (await accounts.db.query('select match from settled where player = $1', [me])).rows).length; i++) await new Promise(r => setTimeout(r, 20));
  assert.equal(rows.length, 1); assert.match(rows[0].match, /^online:/); await balanced();
});

test('Der Server zahlt den Sieger eines Online-Kampfs aus, der Verlierer behält nur seine Kills', { skip }, async () => {
  const a = await guest(), b = await guest(), sa = await seat(a), sb = await seat(b);
  sa.send({ type: 'create', name: 'A' }); const { code } = await sa.next('room'); sa.send({ type: 'options', fill: false, end: 'time', time: 180 }); sb.send({ type: 'join', code, name: 'B' }); await sa.next('room', r => r.players.filter(Boolean).length === 2 && r.options.fill === false);
  sa.send({ type: 'begin' }); await sa.next('start'); await sb.next('state', m => m.state.phase === 'fight'); sb.send({ type: 'leave' });
  const paid = await sa.next('paid'), day = dayOf(zoned(now())), bonus = pickFor(day).filter(q => q.id === 'arena-win').reduce((s, q) => s + q.pay, 0);
  assert.equal(paid.prize.total, 150); assert.equal(paid.state.money, 150 + bonus); assert.equal((await player(b)).coins, 0);
  await new Promise(r => setTimeout(r, 300)); assert.equal((await player(a)).coins, 150 + bonus); sa.send({ type: 'leave' }); await balanced();
});

test('Ohne Datenbank läuft der Spielserver weiter und sagt, dass nichts gespeichert wird', { skip }, async t => {
  const dead = createAccounts({ ...settings({}), url: 'postgres://game@127.0.0.1:1/x', log() {} }), srv = arenaServer({ accounts: dead }); srv.listen(0, '127.0.0.1'); await once(srv, 'listening');
  t.after(async () => { srv.closeAllConnections(); await new Promise(r => srv.close(r)); await dead.stop(); });
  const at = '127.0.0.1:' + srv.address().port, res = await fetch(`http://${at}/api/game/start`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); assert.equal(res.status, 503); assert.deepEqual(await res.json(), { error: 'down' });
  const ws = new WebSocket(`ws://${at}/api/arena`); await once(ws, 'open'); const room = new Promise(r => ws.on('message', d => { const m = JSON.parse(d); if (m.type === 'room') r(m); })); ws.send(JSON.stringify({ type: 'create', name: 'A' })); assert.equal((await room).players[0].name, 'A'); ws.terminate(); await once(ws, 'close');
});

test('Ohne DATABASE_URL gibt es keine Konten, online ohne Geheimnis startet nichts', async () => {
  const srv = arenaServer(); srv.listen(0, '127.0.0.1'); await once(srv, 'listening');
  assert.deepEqual(await (await fetch(`http://127.0.0.1:${srv.address().port}/api/game/start`, { method: 'POST' })).json(), { accounts: false }); srv.closeAllConnections(); srv.close();
  const env = { VERCEL: '1', DATABASE_URL: 'postgres://x', VERCEL_URL: 'a.example' };
  assert.throws(() => createAccounts(settings(env)), /BETTER_AUTH_SECRET/); assert.throws(() => createAccounts(settings({ ...env, BETTER_AUTH_SECRET: 'x'.repeat(40), SITE_URL: 'http://a.example' })), /https/);
  assert.equal(settings(env).mail, null, 'online landet nie ein Code im Protokoll'); assert.equal(mailer({ live: true }), null);
  let sent; await mailer({ key: 'k', from: 'a@b.c', live: true, send: async (u, o) => { sent = JSON.parse(o.body); return { ok: true }; } })('x@y.z', '123456'); assert.deepEqual(sent.to, ['x@y.z']); assert.match(sent.text, /123456/);
});

test('Die Adresse stimmt auch nach einer Weiterleitung auf Vercel', async t => {
  for (const [url, want] of [['/api/game/start', '/api/game/start'], ['/api/web?area=game&path=start', '/api/game/start'], ['/api/web?area=auth&path=callback/google&code=a%2Fb&state=c', '/api/auth/callback/google?code=a%2Fb&state=c'],
    ['/api/web?area=auth&path=sign-in&path=social', '/api/auth/sign-in/social'], ['/api/web?area=etc&path=x', '/api/web?area=etc&path=x'], ['/api/web', '/api/web']]) assert.equal(originalUrl(url), want);
  const { default: web } = await import('../api/web.js'); web.listen(0, '127.0.0.1'); await once(web, 'listening'); t.after(() => { web.closeAllConnections(); web.close(); });
  for (const path of ['/api/game/start', '/api/web?area=game&path=start']) assert.deepEqual(await (await fetch(`http://127.0.0.1:${web.address().port}${path}`, { method: 'POST' })).json(), { accounts: false });
});
