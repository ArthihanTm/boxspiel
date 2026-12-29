// Zeigt die Entwürfe mit den echten Modellen des Spiels: node serve.js, dann http://127.0.0.1:8791/a.html
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const mime = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', woff2: 'font/woff2', png: 'image/png' };
createServer(async (req, res) => {
  const path = req.url.split('?')[0]; if (path.includes('..')) return res.writeHead(404).end();
  const file = path.startsWith('/game/') ? new URL('../../../boxspiel/' + path.slice(6), import.meta.url) : new URL('.' + path, import.meta.url);
  try { const data = await readFile(file); res.writeHead(200, { 'Content-Type': mime[path.split('.').pop()] ?? 'text/plain', 'Cache-Control': 'no-store' }).end(data); } catch { res.writeHead(404).end(); }
}).listen(8791, '127.0.0.1');
