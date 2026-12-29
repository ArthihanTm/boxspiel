// Testserver mit eigenem Postgres, Konten und Spielserver. Für test/accounts.test.js und test/shop.test.js.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { findPostgres, startPostgres } from './pg.js';
import { openDb, migrate } from '../server/db.js';
import { createAccounts, settings } from '../server/accounts.js';
import { arenaServer } from '../server.js';

export const skip = !process.env.TEST_DATABASE_URL && !findPostgres() && 'Kein PostgreSQL gefunden (PG_BIN oder TEST_DATABASE_URL setzen)';
export const codes = new Map(), logs = [], sockets = [];
export let url, accounts, server, base, shift = 0;
let own, folder;
export const now = () => new Date(Date.now() + shift), travel = ms => { shift = ms; };
export async function open(options = {}) {
  if (skip) return;
  if (!process.env.TEST_DATABASE_URL) { folder = await mkdtemp(join(tmpdir(), 'rampaws-')); own = await startPostgres(folder); }
  url = process.env.TEST_DATABASE_URL ?? own.url;
  const db = openDb(url); assert.deepEqual(await migrate(db), ['001_accounts.sql', '002_progress.sql', '003_rewards.sql']); assert.deepEqual(await migrate(db), [], 'ein zweites Mal ändert nichts'); await db.end();
  accounts = createAccounts({ ...settings({}), url, now, mail: async (to, code) => { codes.set(to, code); }, log: (...a) => logs.push(a.join(' ')), ...options });
  server = arenaServer({ accounts, wait: 60, after: 400, grace: 1500, royaleWait: 60 }); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
}
export async function close() { if (skip) return; for (const ws of sockets) ws.terminate(); server.closeAllConnections(); await new Promise(r => server.close(r)); await accounts.stop(); await own?.stop(); if (folder) await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }

let n = 0; export const id = () => 'kennung-' + String(++n).padStart(6, '0');
// Ein Browser: merkt sich Cookies
export function browser() {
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
export const guest = async old => { const b = browser(); b.first = await b.game('start', { old }); return b; };
export const rich = (money = 2000, more = {}) => guest({ wallet: { money, ...more } });
export const player = async b => { const s = await accounts.auth.api.getSession({ headers: new Headers({ cookie: b.cookie }) }); return (await accounts.db.query('select * from player where user_id = $1', [s.user.id])).rows[0]; };
// Guthaben und Buchungen müssen immer dasselbe ergeben
export async function balanced() {
  const { rows } = await accounts.db.query("select p.id from player p left join ledger l on l.player = p.id group by p.id having p.coins <> coalesce(sum(l.amount) filter (where l.currency = 'coins'), 0) or p.gems <> coalesce(sum(l.amount) filter (where l.currency = 'gems'), 0) or p.trophies <> coalesce(sum(l.amount) filter (where l.currency = 'trophies'), 0)");
  assert.deepEqual(rows, []);
}
// Ein Platz im Spielserver. Mit card auf einem Spielserver unter anderer Adresse (at), wo es kein Cookie gibt.
export async function seat(b, { at = base, card } = {}) {
  const ws = new WebSocket(at.replace('http', 'ws') + '/api/arena', { headers: card === undefined ? { Cookie: b?.cookie ?? '' } : { Origin: base } }), queue = [];
  sockets.push(ws); ws.on('message', d => queue.push(JSON.parse(d))); await once(ws, 'open'); if (card !== undefined) ws.send(JSON.stringify({ type: 'ticket', ticket: card }));
  return { ws, send: d => ws.send(JSON.stringify(d)), async next(type, ok = () => true) {
    for (const until = Date.now() + 10000; Date.now() < until;) { const i = queue.findIndex(m => m.type === type && ok(m)); if (i >= 0) return queue.splice(0, i + 1).at(-1); await new Promise(r => setTimeout(r, 10)); }
    assert.fail('Keine Meldung ' + type);
  } };
}
