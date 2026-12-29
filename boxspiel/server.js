// Ein Prozess für Seite, Räume und Konten. Ohne DATABASE_URL läuft alles ohne Datenbank.
// Mit SITE_ORIGINS nur der Spielserver: die Seite und die Konten liegen dann woanders, zum Beispiel auf Vercel.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws';
import { createArena } from './server/brawl.js';
import { createAccounts, isAccountPath } from './server/accounts.js';

const mime = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', woff2: 'font/woff2', txt: 'text/plain' };
async function serve(req, res) {
  const path = req.url.split('?')[0];
  const url = path === '/' ? '/index.html' : path;
  if (!['GET', 'HEAD'].includes(req.method) || !/^\/(?:index\.html|manifest\.webmanifest|style\.css|arena\.css|(?:assets|js|js\/brawl|js\/royale|vendor)\/[\w.-]+\.(?:js|svg|png|woff2|txt))$/.test(url)) {
    res.writeHead(404).end(); return;
  }
  try {
    const data = await readFile(new URL('.' + url, import.meta.url));
    res.writeHead(200, {
      'Content-Type': mime[url.split('.').pop()],
      'Content-Length': data.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'",
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(404).end(); }
}

// Adressen der Seite, durch Kommas getrennt. Ein Tippfehler soll beim Start auffallen, nicht erst beim ersten Spieler.
export const siteOrigins = text => (text ?? '').split(',').map(s => s.trim()).filter(Boolean).map(s => {
  const u = URL.canParse(s) ? new URL(s) : null;
  if (!u || !/^https?:$/.test(u.protocol) || u.pathname !== '/' || u.search || u.hash) throw new Error('SITE_ORIGINS braucht Adressen wie https://example.com, nicht: ' + s);
  return u.origin;
});

export function arenaServer(options) {
  const accounts = options?.accounts ?? createAccounts({}), sites = options?.sites ?? [];
  const http = createServer((req, res) => {
    if (req.url === '/healthz') return res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }).end('ok');
    if (sites.length) return req.url.startsWith('/api/') ? res.writeHead(404).end() : res.writeHead(302, { Location: sites[0] }).end();
    return isAccountPath(req.url) ? accounts.handle(req, res) : serve(req, res);
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  const arena = createArena(wss, options);
  http.on('upgrade', (request, socket, head) => {
    const { origin, host } = request.headers;
    if (request.url !== '/api/arena' || (origin && origin !== 'https://' + host && origin !== 'http://' + host && !sites.includes(origin))) {
      socket.destroy(); return;
    }
    wss.handleUpgrade(request, socket, head, ws => wss.emit('connection', ws, request));
  });
  http.on('close', () => { arena.stop(); wss.close(); });
  return http;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const port = Number(process.env.PORT || 8770);
  const host = process.env.HOST || '127.0.0.1';
  const sites = siteOrigins(process.env.SITE_ORIGINS), server = arenaServer({ accounts: createAccounts(), sites });
  server.listen(port, host, () => {
    if (sites.length) return console.log(`Game server on port ${port} for ${sites.join(', ')}`);
    console.log(`Rampaws      http://localhost:${port}/`);
    if (host === '0.0.0.0') for (const nic of Object.values(networkInterfaces()).flat()) {
      if (nic.family === 'IPv4' && !nic.internal) console.log(`On your Wi-Fi http://${nic.address}:${port}/`);
    }
  });
  // Im Container beendet sich Node auf SIGTERM nicht von selbst
  for (const sign of ['SIGINT', 'SIGTERM']) process.on(sign, () => process.exit(0));
}
