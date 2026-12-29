// Konzept-Studio für die neue Insel: zeichnet die drei Entwürfe mit den Werkzeugen des Spiels. Kein Teil des Spiels.
// Wird gelöscht, sobald die gewählte Insel als echte Map-Daten gebaut ist.
//   node tools/konzepte/shoot.js '[{"concept":"prime","cam":{"ortho":208},"w":1200,"h":800,"out":"karte.webp"}]'
//   cam: {ortho} von oben oder {eye:[x,y,z], at:[x,y,z], fov, ground:true}. look: day, sunset, night, stage.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const LAB = fileURLToPath(new URL('.', import.meta.url)), GAME = join(LAB, '../..'), TYPE = { '.js': 'text/javascript', '.html': 'text/html', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const srv = createServer((q, r) => { const u = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = u.startsWith('/lab/') ? join(LAB, u.slice(5)) : join(GAME, u); if (!existsSync(f)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': TYPE[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f)); }); await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const jobs = JSON.parse(process.argv[2]), browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const j of jobs) { const p = await browser.newPage(), t = Date.now(); p.on('pageerror', e => console.error('FEHLER', e.stack)); p.on('console', m => { if (m.type() === 'error') console.error('KONSOLE', m.text().slice(0, 900)); }); p.setDefaultTimeout(150000); await p.goto(`http://127.0.0.1:${srv.address().port}/lab/page.html`); await p.waitForFunction(() => window.ready); const o = await p.evaluate(j => shoot(j), j); writeFileSync(j.out, Buffer.from(o.url.split(',')[1], 'base64')); if (j.places) writeFileSync(j.places, JSON.stringify(o.places)); console.log(j.out.split('/').pop(), Math.round(o.triangles), 'Dreiecke', ((Date.now() - t) / 1000).toFixed(1) + ' s'); await p.close(); }
await browser.close(); srv.close();
