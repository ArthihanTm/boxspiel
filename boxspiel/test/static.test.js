import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { arenaServer } from '../server.js';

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
