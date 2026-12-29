import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { arenaServer, siteOrigins } from '../server.js';

test('Der Spielserver liefert den Client, keine internen Dateien und kein Boxspiel mehr', async t => {
  const server = arenaServer(); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port;
  for (const path of ['/', '/style.css', '/arena.css', '/js/rng.js', '/js/brawl/main.js', '/assets/icons.svg', '/manifest.webmanifest', '/assets/icon-192.png']) assert.equal((await fetch(url + path)).status, 200, path);
  for (const path of ['/boxen.html', '/server.js', '/package.json', '/server/brawl.js', '/js/../server.js', '/api/ring']) assert.equal((await fetch(url + path)).status, 404, path);
});

test('Die installierbare App verweist auf Bilder in der angegebenen Größe', () => {
  const root = new URL('../', import.meta.url), app = JSON.parse(readFileSync(new URL('manifest.webmanifest', root), 'utf8'));
  assert.equal(app.display, 'fullscreen');
  for (const icon of app.icons) {
    const png = readFileSync(new URL(icon.src, root));
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), icon.sizes);
  }
});

test('Nur der Spielserver: lässt die eigene Seite herein, fremde nicht, und schickt Besucher zur Seite', async t => {
  const sites = siteOrigins(' https://a.example, https://b.example/ ,'); assert.deepEqual(sites, ['https://a.example', 'https://b.example']); assert.deepEqual(siteOrigins(undefined), []);
  for (const bad of ['a.example', 'https://a.example/pfad', 'ftp://a.example', 'https://a.example;https://b.example']) assert.throws(() => siteOrigins(bad), /SITE_ORIGINS/, bad);
  const server = arenaServer({ sites }), plain = arenaServer(); for (const s of [server, plain]) { s.listen(0, '127.0.0.1'); await once(s, 'listening'); }
  t.after(() => { for (const s of [server, plain]) { s.close(); s.closeAllConnections(); } });
  const at = s => '127.0.0.1:' + s.address().port, get = (s, path) => fetch(`http://${at(s)}${path}`, { redirect: 'manual' });
  for (const s of [server, plain]) assert.equal(await (await get(s, '/healthz')).text(), 'ok');
  for (const path of ['/', '/js/brawl/main.js', '//evil.example']) { const res = await get(server, path); assert.deepEqual([res.status, res.headers.get('location')], [302, 'https://a.example'], path); }
  for (const path of ['/api/game/start', '/api/auth/error', '/api/pay/stripe']) assert.equal((await get(server, path)).status, 404, path);
  const enter = (s, origin) => new Promise(done => { const ws = new WebSocket(`ws://${at(s)}/api/arena`, { headers: origin ? { Origin: origin } : {} }); ws.on('open', () => { ws.terminate(); done(true); }); ws.on('error', () => done(false)); });
  for (const [origin, ok] of [['https://a.example', true], ['https://b.example', true], ['https://evil.example', false], ['http://a.example', false], [null, true]]) assert.equal(await enter(server, origin), ok, String(origin));
  assert.equal(await enter(plain, 'https://a.example'), false, 'ohne SITE_ORIGINS bleibt es bei der eigenen Adresse');
});

test('Der Build trägt den Spielserver nur ein, wenn einer gesetzt ist', t => {
  const out = mkdtempSync(join(tmpdir(), 'rampaws-build-')), root = fileURLToPath(new URL('../', import.meta.url)); t.after(() => rmSync(out, { recursive: true, force: true }));
  const build = GAME_SERVER => { execFileSync(process.execPath, ['tools/build.js', out], { cwd: root, env: { ...process.env, GAME_SERVER }, stdio: 'pipe' }); return readFileSync(join(out, 'index.html'), 'utf8'); };
  assert.doesNotMatch(build(''), /game-server/); assert.match(build('https://game.example/'), /<meta name="game-server" content="https:\/\/game\.example">/);
  for (const bad of ['game.example', 'wss://game.example', 'https://"><script>']) assert.throws(() => build(bad), /GAME_SERVER/, bad);
});
