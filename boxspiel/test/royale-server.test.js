import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { arenaServer } from '../server.js';
import { NEAR, unpack } from '../js/royale/wire.js';

async function arena(t, options) {
  const server = arenaServer(options), sockets = [];
  t.after(async () => { for (const ws of sockets) ws.terminate(); await new Promise(r => server.close(r)); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return async () => {
    const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/api/arena'), queue = [];
    sockets.push(ws);
    ws.on('message', d => { const msg = JSON.parse(d); queue.push({ ...msg, ...(msg.state && { state: unpack(msg.state) }), bytes: d.length }); });
    await once(ws, 'open');
    return {
      send: d => ws.send(JSON.stringify(d)),
      async next(type, ok = () => true) {
        for (const until = Date.now() + 15000; Date.now() < until;) {
          const i = queue.findIndex(m => m.type === type && ok(m));
          if (i >= 0) return queue.splice(0, i + 1).at(-1);
          await new Promise(r => setTimeout(r, 10));
        }
        assert.fail('Keine Meldung ' + type);
      },
    };
  };
}

test('Battle-Royale-Schnellsuche: eigener Raum, Bots füllen auf 25, Nah-Daten', async t => {
  const connect = await arena(t, { royaleWait: 600 }), a = await connect(), b = await connect(), c = await connect();
  a.send({ type: 'royale', name: 'Anna', skin: 1 });
  assert.equal((await a.next('seat')).seat, 0);
  const room = await a.next('room');
  assert.equal(room.options.mode, 'royale'); assert.equal(room.players.length, 25);
  c.send({ type: 'search', name: 'Cem' }); // Arena-Schnellsuche landet nie im Battle Royale
  const arenaRoom = await c.next('room');
  assert.notEqual(arenaRoom.options.mode, 'royale'); assert.equal(arenaRoom.players.length, 4);
  b.send({ type: 'royale', name: 'Ben' });
  assert.equal((await b.next('seat')).seat, 1);
  const { state } = await a.next('start');
  assert.equal(state.fighters.length, 25);
  assert.deepEqual(state.fighters.slice(0, 3).map(f => f.bot), [false, false, true]);
  assert.ok(state.storm && Array.isArray(state.loot));
  // Nach der Landung: ferne Kämpfer nur kurz, Nachrichten klein
  const later = await a.next('state', m => m.state.fighters[0].chute === false && m.state.fighters[0].alive);
  const me = later.state.fighters[0];
  for (const f of later.state.fighters) {
    const d = Math.hypot(f.x - me.x, f.z - me.z);
    if (d > NEAR + 1) assert.ok(f.far, 'Ferne verkürzt');
  }
  assert.ok(later.bytes < 14000, 'Nachricht klein: ' + later.bytes);
  // Truhe öffnen geht übers Netz (Bit 256), Platz wählen mit s
  a.send({ type: 'input', m: [0, 0], y: 0, p: 0, b: 256, s: 0 });
  a.send({ type: 'watch', id: 3 });
  await a.next('state');
});
