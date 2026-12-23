// Konten: verbindet Anmeldung, Spielstand und die Adressen unter /api/auth und /api/game.
import { createHash } from 'node:crypto';
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node';
import { openDb } from './db.js';
import { createAuth } from './auth.js';
import { createProgress, Refused } from './progress.js';
import { mailer } from './mail.js';

export const isAccountPath = url => /^\/api\/(?:auth|game)\//.test(url);
// Nach einer Weiterleitung auf Vercel kann statt der ursprünglichen Adresse das Ziel ankommen, mit den Teilen als Parametern
export function originalUrl(url) {
  const u = new URL(url, 'http://x'), area = u.searchParams.get('area');
  if (u.pathname !== '/api/web' || !['auth', 'game'].includes(area)) return url;
  const path = u.searchParams.getAll('path').join('/'); u.searchParams.delete('area'); u.searchParams.delete('path');
  return `/api/${area}/${path}${u.search}`;
}
const MAX_BODY = 32 * 1024;
const reply = (res, status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(data)); };

async function readJson(req) {
  let size = 0; const parts = [];
  for await (const part of req) { size += part.length; if (size > MAX_BODY) throw new Refused('large', 413); parts.push(part); }
  try { return JSON.parse(Buffer.concat(parts).toString() || '{}') ?? {}; } catch { throw new Refused('bad'); }
}

// Einstellungen aus der Umgebung. Ohne DATABASE_URL gibt es keine Konten, dann bleibt alles im Browser.
export function settings(env = process.env) {
  const live = !!env.VERCEL || env.NODE_ENV === 'production';
  const host = env.VERCEL_ENV === 'production' ? env.VERCEL_PROJECT_PRODUCTION_URL : env.VERCEL_BRANCH_URL || env.VERCEL_URL;
  return { url: env.DATABASE_URL, live, trustProxy: !!env.VERCEL, site: env.SITE_URL?.replace(/\/$/, '') || (host ? 'https://' + host : ''),
    secret: env.BETTER_AUTH_SECRET || (live ? '' : 'nur-auf-dem-eigenen-rechner-nicht-geheim'),
    google: env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } : null,
    mail: mailer({ key: env.RESEND_API_KEY, from: env.MAIL_FROM, live }) };
}

export function createAccounts(options = settings()) {
  const { url, live, site, secret, trustProxy, google, mail, log = console.error, ...rest } = options;
  if (!url) return { enabled: false, handle: (req, res) => /^\/api\/game\/start(?:\?|$)/.test(req.url) ? reply(res, 200, { accounts: false }) : reply(res, 404, { error: 'missing' }), stop() {} };
  if (live && (!secret || secret.length < 32)) throw new Error('BETTER_AUTH_SECRET fehlt oder ist kürzer als 32 Zeichen');
  if (live && !site.startsWith('https://')) throw new Error('SITE_URL muss mit https:// beginnen');
  const db = openDb(url), progress = createProgress(db, rest);
  const hash = text => createHash('sha256').update(secret + text).digest('base64url').slice(0, 22); // keine Adressen in der Datenbank
  const auth = createAuth({ pool: db.pool, secret, site, secure: live, google, mail, trustProxy, onLink: progress.link, mayMail: email => progress.allow('mail:' + hash(email.toLowerCase()), 5, 3600) });
  const authHandler = toNodeHandler(auth);
  const address = req => (trustProxy ? req.headers['x-real-ip'] : req.socket.remoteAddress) || 'unknown';
  const sameSite = req => { const { origin, host } = req.headers; return !origin || origin === 'https://' + host || !live && origin === 'http://' + host; };
  const session = headers => auth.api.getSession({ headers });
  const cookies = (res, from) => { const list = from.getSetCookie(); if (list.length) res.setHeader('Set-Cookie', list); };

  const routes = {
    // Beim Öffnen des Spiels. Wer noch keine Sitzung hat, bekommt ein Gastkonto.
    async start(req, res, body) {
      const headers = fromNodeHeaders(req.headers), got = await auth.api.getSession({ headers, returnHeaders: true });
      let user = got.response?.user;
      if (user) cookies(res, got.headers); // eine alte Sitzung wird dabei verlängert
      else {
        if (!await progress.allow('guest:' + hash(address(req)), 60, 3600)) throw new Refused('slow', 429); // eine Schulklasse teilt sich eine Adresse
        const made = await auth.api.signInAnonymous({ headers, asResponse: true });
        if (!made.ok) throw new Error('guest ' + made.status);
        user = (await made.json()).user; user.isAnonymous = true; cookies(res, made.headers);
      }
      const out = await progress.start(user.id, body.old);
      return { ...out, accounts: true, account: user.isAnonymous ? { linked: false } : { linked: true, email: user.email }, offers: { google: !!google, email: !!mail } };
    },
    spin: (req, res, body, user) => progress.spin(user.id, body.kind, body.id),
    gear: (req, res, body, user) => progress.gear(user.id, body),
    bots: (req, res, body, user) => progress.bots(user.id, body.match),
    export: (req, res, body, user) => progress.dump(user.id),
    async delete(req, res, body, user) {
      if (body.confirm !== true) throw new Refused('confirm');
      await progress.remove(user.id);
      const out = await auth.api.signOut({ headers: fromNodeHeaders(req.headers), asResponse: true }).catch(() => null);
      if (out) cookies(res, out.headers);
      return { deleted: true };
    },
  };

  async function handle(req, res) {
    try {
      const path = req.url.split('?')[0];
      if (path.startsWith('/api/auth/')) {
        if (!trustProxy) req.headers['x-game-ip'] = req.socket.remoteAddress;
        // Gäste legt nur /api/game/start an, dort gilt die Grenze pro Adresse
        if (!/^\/api\/auth\/(?:sign-in\/(?:social|email-otp)|email-otp\/send-verification-otp|callback\/google|sign-out|error)$/.test(path)) return reply(res, 404, { error: 'missing' });
        return await authHandler(req, res);
      }
      const name = path.slice('/api/game/'.length);
      if (!Object.hasOwn(routes, name)) throw new Refused('missing', 404);
      if (req.method !== 'POST') throw new Refused('method', 405);
      if (!sameSite(req) || !/^application\/json\b/.test(req.headers['content-type'] ?? '')) throw new Refused('origin', 403);
      if (!await progress.allow('ip:' + hash(address(req)), 600, 60)) throw new Refused('slow', 429);
      const body = await readJson(req); let user = null;
      if (name !== 'start') {
        user = (await session(fromNodeHeaders(req.headers)))?.user;
        if (!user) throw new Refused('session', 401);
        if (!await progress.allow('user:' + user.id, name === 'export' || name === 'delete' ? 10 : 90, 60)) throw new Refused('slow', 429);
      }
      reply(res, 200, await routes[name](req, res, body, user));
    } catch (e) {
      if (res.headersSent) { res.end(); return; }
      if (e instanceof Refused) return reply(res, e.status, { error: e.reason });
      log('Konten:', e.code ?? '', e.message); reply(res, 503, { error: 'down' });
    }
  }

  return {
    enabled: true, handle, auth, db, progress,
    // Für den Spielserver: was darf dieser Spieler mitnehmen? null heißt, es wird nichts gespeichert.
    async who(req) {
      try { const s = await session(fromNodeHeaders({ cookie: req.headers.cookie ?? '' })); return s ? await progress.profile(s.user.id) : null; }
      catch (e) { log('Konten:', e.code ?? '', e.message); return null; }
    },
    async settle(id, key, result) {
      for (let i = 0; ; i++) try { return await progress.online(id, key, result); } // die Kennung des Kampfs schützt vor doppeltem Lohn
      catch (e) { if (i >= 2) { log('Konten:', e.code ?? '', e.message); return undefined; } await new Promise(r => setTimeout(r, 400 * (i + 1))); }
    },
    stop: () => db.end(),
  };
}
