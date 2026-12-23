// Ein Prozess für Seite, Räume und Konten. Ohne DATABASE_URL läuft alles ohne Datenbank.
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

export function arenaServer(options) {
  const accounts = options?.accounts ?? createAccounts({});
  const http = createServer((req, res) => isAccountPath(req.url) ? accounts.handle(req, res) : serve(req, res));
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  const arena = createArena(wss, options);
  http.on('upgrade', (request, socket, head) => {
    const { origin, host } = request.headers;
    if (request.url !== '/api/arena' || (origin && origin !== 'https://' + host && origin !== 'http://' + host)) {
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
  arenaServer({ accounts: createAccounts() }).listen(port, host, () => {
    console.log(`Rampaws      http://localhost:${port}/`);
    if (host === '0.0.0.0') for (const nic of Object.values(networkInterfaces()).flat()) {
      if (nic.family === 'IPv4' && !nic.internal) console.log(`On your Wi-Fi http://${nic.address}:${port}/`);
    }
  });
}
