// Ein Prozess pro Arena. Ohne externen Dienst, Konten oder Datenbank.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws';
import { createLobby } from './server/lobby.js';
import { createArena } from './server/brawl.js';

const mime = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', woff2: 'font/woff2', txt: 'text/plain' };
async function serve(req, res) {
  const path = req.url.split('?')[0];
  const url = path === '/' ? '/index.html' : path;
  if (!['GET', 'HEAD'].includes(req.method) || !/^\/(?:index\.html|boxen\.html|style\.css|arena\.css|(?:assets|js|js\/brawl|vendor)\/[\w.-]+\.(?:js|svg|woff2|txt))$/.test(url)) {
    res.writeHead(404).end(); return;
  }
  try {
    const data = await readFile(new URL('.' + url, import.meta.url));
    res.writeHead(200, {
      'Content-Type': mime[url.split('.').pop()],
      'Content-Length': data.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(404).end(); }
}

export function arenaServer(options) {
  const http = createServer(serve);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  const lobby = createLobby(wss, options);
  const wide = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  const arena = createArena(wide, options);
  http.on('upgrade', (request, socket, head) => {
    const { origin, host } = request.headers;
    const target = { '/api/arena': wide, '/api/ring': wss, '/ring': wss }[request.url];
    if (!target || (origin && origin !== 'https://' + host && origin !== 'http://' + host)) {
      socket.destroy(); return;
    }
    target.handleUpgrade(request, socket, head, ws => target.emit('connection', ws));
  });
  http.on('close', () => { lobby.stop(); arena.stop(); wss.close(); wide.close(); });
  return http;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const port = Number(process.env.PORT || 8770);
  const host = process.env.HOST || '127.0.0.1';
  arenaServer().listen(port, host, () => {
    console.log(`Rampaws      http://localhost:${port}/`);
    if (host === '0.0.0.0') for (const nic of Object.values(networkInterfaces()).flat()) {
      if (nic.family === 'IPv4' && !nic.internal) console.log(`On your Wi-Fi http://${nic.address}:${port}/`);
    }
  });
}
