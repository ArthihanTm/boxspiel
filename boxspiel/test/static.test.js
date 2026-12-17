import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { arenaServer } from '../server.js';

test('Der Spielserver liefert den Client, keine internen Dateien und kein Boxspiel mehr', async t => {
  const server = arenaServer(); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port;
  for (const path of ['/', '/style.css', '/arena.css', '/js/rng.js', '/js/brawl/main.js', '/assets/icons.svg']) assert.equal((await fetch(url + path)).status, 200, path);
  for (const path of ['/boxen.html', '/server.js', '/package.json', '/server/brawl.js', '/js/../server.js', '/api/ring']) assert.equal((await fetch(url + path)).status, 404, path);
});
