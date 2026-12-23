// Arenaräume für bis zu vier Spieler. Clients senden nur Eingaben, alles andere
// entscheidet der Server. Freie Plätze übernehmen Bots, in privaten Räumen nur auf Wunsch.
import { randomBytes, randomInt } from 'node:crypto';
import { createBrawl, step, snapshot, cleanInput, reskin, retire, SEATS } from '../js/brawl/sim.js';
import { WEAPONS, MODES, ENDS, RULES, DEFAULTS, cleanGoal, isTime, weaponId } from '../js/brawl/weapons.js';
import { createBot, botNames, LEVELS } from '../js/brawl/bots.js';
import { skinId } from '../js/roster.js';
import { armBots, cleanFits, tidyFits } from '../js/brawl/perks.js';
import { BOXERS } from '../js/roster.js';
import { use } from '../js/brawl/place.js';
import { seatOf } from '../js/brawl/works-skills.js';
import { createRoyale, ROYALE } from '../js/royale/rules.js';
import { createRoyaleBot } from '../js/royale/bots.js';
import { forPlayer, focus, concerns, slim, RATE } from '../js/royale/wire.js';
import { createPast, delayOf } from '../js/royale/lag.js';

const DT = 1 / 60, HELD = 1 | 2 | 512 | 1024; // Bits für Angriff, Sprint, Zielfernrohr und Segeln gelten, solange sie gehalten werden
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode = () => Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join('');
const send = (ws, msg) => { if (ws?.readyState === 1 && ws.bufferedAmount < 256 * 1024) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); };
const cleanName = s => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14) : '') || 'Gladiator';

export function createArena(wss, { grace = 45000, wait = 12000, after = 20000, royaleWait = 30000 } = {}) {
  const rooms = new Map(), tokens = new Map();
  const humans = room => room.seats.filter(p => p);
  const online = room => humans(room).filter(p => p.ws);
  const broadcast = (room, msg) => { const text = JSON.stringify(msg); for (const p of online(room)) send(p.ws, text); };

  function info(room) {
    const host = online(room)[0];
    broadcast(room, { type: 'room', code: room.open ? null : room.code, options: room.options, playing: !!room.match,
      left: room.open && !room.match ? Math.max(0, room.begin - Date.now()) : null,
      players: room.seats.map(p => p && { name: p.name, skin: p.skin, weapon: p.weapon, away: !p.ws, host: p === host }) });
  }
  // Schnelle Spiele bekommen einen zufälligen Modus, nie zweimal denselben hintereinander
  function shuffle(room) {
    const list = Object.keys(MODES).filter(k => k !== room.options.mode);
    room.options.mode = list[randomInt(list.length)]; room.options.goal = MODES[room.options.mode].goals[0];
  }
  function vacate(p) {
    const { room } = p, f = room.match?.fighters[p.seat];
    room.seats[p.seat] = null; tokens.delete(p.token);
    if (room.strict && f && !f.gone && room.match.phase !== 'end') { retire(room.match, p.seat); room.events.push({ type: 'left', who: p.seat }); }
  }
  function drop(room) {
    for (const p of humans(room)) { tokens.delete(p.token); if (p.ws) { p.ws.player = null; p.ws.close(1000); } }
    rooms.delete(room.code);
  }
  // Battle Royale: jeder sieht nur seine Umgebung
  const stateFor = (room, p) => room.royale ? forPlayer(snapshot(room.match), seatOf(room.match, focus(room.match, p.seat, p.watch))) : snapshot(room.match);
  function beginRoyale(room) {
    const seed = randomInt(2 ** 32), names = botNames(ROYALE.seats, seed);
    const players = room.seats.map((p, i) => p ? { name: p.name, skin: p.skin, bot: !p.ws }
      : { name: names[i], skin: randomInt(BOXERS.length), bot: true });
    room.match = createRoyale({ players, seed });
    room.match.key = randomBytes(6).toString('hex');
    room.match.past = createPast();
    room.bots = players.map((_, i) => createRoyaleBot(room.options.level, seed + i + 1));
    room.events = []; room.over = 0;
    for (const p of humans(room)) p.input = { b: 0 };
    for (const p of online(room)) send(p.ws, { type: 'start', state: stateFor(room, p) });
  }
  function begin(room) {
    if (room.royale) return beginRoyale(room);
    const { options } = room, seed = randomInt(2 ** 32), names = botNames(SEATS, seed);
    room.strict = !options.fill;
    const count = options.mode === 'team' ? SEATS : Math.max(options.size, humans(room).length);
    if (room.strict || count < SEATS) { // die Anwesenden rücken auf die vorderen Plätze
      const here = online(room);
      if (room.strict && here.length < 2) return;
      [...here, ...humans(room).filter(p => !p.ws), null, null, null, null].slice(0, SEATS).forEach((p, i) => { room.seats[i] = p; if (p) p.seat = i; });
      for (const p of here) send(p.ws, { type: 'seat', seat: p.seat, token: p.token });
    }
    const taken = humans(room).map(p => p.skin), looks = [...BOXERS.keys()].filter(i => !taken.includes(i)).map(i => [randomInt(1e6), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i); // Bots nehmen Figuren, die noch keiner hat
    const players = armBots((room.strict ? online(room) : room.seats.slice(0, count)).map((p, i) => p ? { name: p.name, skin: p.skin, weapon: p.weapon, perks: p.perks, bot: !p.ws }
      : { name: names[i], skin: looks.pop(), weapon: randomInt(WEAPONS.length), bot: true }));
    room.match = createBrawl({ ...options, players, seed });
    room.match.key = randomBytes(6).toString('hex'); // damit ein Sieg nur einmal ausgezahlt wird
    room.bots = players.map((_, i) => createBot(options.level, seed + i + 1));
    room.events = []; room.over = 0;
    for (const p of humans(room)) p.input = { b: 0 };
    broadcast(room, { type: 'start', state: snapshot(room.match) });
  }
  function simulate(room) {
    use(room.match.place, room.match.walls); // Bots vor dem Schritt brauchen schon den richtigen Ort
    const m = room.match, inputs = m.fighters.map((_, i) => {
      const p = room.seats[i];
      (m.delay ??= [])[i] = p?.ws ? delayOf(p.ws.rtt, performance.now() - p.heard) : 0; // für faire Treffer und den Takt der Kuckucksuhr
      if (m.past) m.past.delay[i] = m.delay[i];
      if (!p?.ws) return room.bots[i](m, i, DT);
      const input = cleanInput(p.input);
      p.input.b &= HELD; p.input.s = undefined; // jeder Platzwechsel zählt genau einmal
      return input;
    });
    room.events.push(...step(m, inputs, DT)); m.past?.record(m);
    if (room.royale) shareRoyale(room);
    else if (m.tick % 3 === 0 && m.phase !== 'end' || room.events.some(e => e.type === 'end')) {
      broadcast(room, { type: 'state', state: snapshot(m), events: room.events });
      room.events = [];
    }
    if (m.phase === 'end') {
      room.over ||= Date.now() + after;
      if (Date.now() > room.over) { room.match = null; room.begin = Date.now() + (room.royale ? royaleWait : wait); if (room.open && !room.royale) shuffle(room); info(room); }
    }
  }
  function shareRoyale(room) {
    const m = room.match, ended = room.events.some(e => e.type === 'end');
    if (m.phase === 'end' && !ended || m.tick % RATE && !ended) return;
    const base = snapshot(m), events = slim(room.events);
    for (const p of online(room)) {
      const at = seatOf(m, focus(m, p.seat, p.watch)), news = events.filter(e => concerns(e, m, at) || e.who === p.seat || e.by === p.seat);
      send(p.ws, { type: 'state', state: forPlayer(base, at), events: news });
    }
    room.events = [];
  }

  function assign(ws, room, msg) {
    const seat = room.seats.findIndex(p => !p);
    const p = { token: randomBytes(24).toString('hex'), seat, room, ws, name: cleanName(msg.name), skin: skinId(msg.skin), weapon: weaponId(msg.weapon), perks: tidyFits(msg.perks), input: { b: 0 } };
    room.seats[seat] = p; ws.player = p; tokens.set(p.token, p);
    send(ws, { type: 'seat', seat, token: p.token });
    const f = room.match?.fighters[seat];
    if (f && !room.strict) { // Nachzügler übernehmen einen Bot, ohne Bots warten sie auf den nächsten Kampf
      reskin(f, p.skin); room.match.fits[seat] = cleanFits(p.perks); Object.assign(f, { bot: false, name: p.name, pick: p.weapon, before: f.kills });
      send(ws, { type: 'start', state: stateFor(room, p), late: true });
    }
    info(room);
  }
  function away(p, leaving) {
    const { room } = p;
    if (p.ws) p.ws.player = null;
    p.ws = null; p.until = Date.now() + grace;
    const f = room.match?.fighters[p.seat];
    if (f) f.bot = true; // springt ein, solange der Platz reserviert ist
    if (leaving) vacate(p);
    if (!humans(room).length) drop(room); else info(room);
  }

  function onMessage(ws, msg) {
    if (!msg || typeof msg.type !== 'string') return;
    const p = ws.player, error = reason => send(ws, { type: 'error', reason });
    if (p) {
      const { room } = p, host = online(room)[0] === p;
      if (msg.type === 'input') { p.heard = performance.now(); p.input = { m: msg.m, y: msg.y, p: msg.p, b: (p.input.b & ~HELD) | (Number.isInteger(msg.b) ? msg.b & (room.royale ? 2047 : 1791) : 0), s: room.royale ? msg.s ?? p.input.s : undefined }; return; }
      if (msg.type === 'watch' && room.royale && Number.isInteger(msg.id)) { p.watch = msg.id; return; }
      if (msg.type === 'leave') { away(p, true); ws.close(1000); return; }
      if (msg.type === 'pick') {
        p.weapon = weaponId(msg.weapon); if ('skin' in msg && !room.match) p.skin = skinId(msg.skin);
        const f = room.match?.fighters[p.seat];
        if (f && !f.gone) f.pick = p.weapon;
        info(room);
      }
      if (msg.type === 'options' && host && !room.open && !room.match) {
        const { mode, end, goal, time, level, fill, size } = msg;
        if (typeof fill === 'boolean') room.options.fill = fill;
        if (ENDS.includes(end)) room.options.end = end;
        if (Object.hasOwn(MODES, mode)) room.options.mode = mode;
        room.options.goal = cleanGoal(room.options.mode, goal);
        if (isTime(time)) room.options.time = time;
        if ([2, 3, 4].includes(size)) room.options.size = size;
        for (const [k, r] of Object.entries(RULES)) if (r.list.some(o => o[0] === msg[k])) room.options[k] = msg[k];
        if (Object.hasOwn(LEVELS, level)) room.options.level = level;
        info(room);
      }
      if (msg.type === 'begin' && host && !room.match) begin(room);
      return;
    }
    if (msg.type === 'resume') {
      const back = tokens.get(msg.token);
      if (!back || back.ws) return error('expired');
      back.ws = ws; ws.player = back; back.input = { b: 0 };
      send(ws, { type: 'seat', seat: back.seat, token: back.token });
      const f = back.room.match?.fighters[back.seat];
      if (f && !f.gone) {
        f.bot = false;
        send(ws, { type: 'start', state: stateFor(back.room, back), late: true });
      }
      return info(back.room);
    }
    if (msg.type === 'join') {
      const room = rooms.get(msg.code);
      if (!room) return error('missing');
      if (!room.seats.includes(null)) return error('taken');
      return assign(ws, room, msg);
    }
    if (msg.type !== 'create' && msg.type !== 'search' && msg.type !== 'royale') return;
    const open = msg.type !== 'create', royale = msg.type === 'royale';
    if (open) { // Battle Royale: Nachzügler nur, solange es noch Respawns gibt
      const room = [...rooms.values()].find(r => r.open && !!r.royale === royale && r.seats.includes(null) && (royale ? !r.match || r.match.phase !== 'end' && r.match.t < ROYALE.reload - 60 : r.match?.phase !== 'end'));
      if (room) return assign(ws, room, msg);
    }
    if (rooms.size >= 128) return error('full');
    let code;
    do { code = makeCode(); } while (rooms.has(code));
    const room = royale
      ? { code, open, royale, seats: Array(ROYALE.seats).fill(null), options: { mode: 'royale', level: 'mittel', fill: true, size: ROYALE.seats }, match: null, begin: Date.now() + royaleWait, events: [] }
      : { code, open, seats: Array(SEATS).fill(null), options: { mode: 'ffa', end: 'time', goal: 15, time: 180, level: 'mittel', fill: true, size: SEATS, ...DEFAULTS }, match: null, begin: Date.now() + wait, events: [] };
    if (open && !royale) shuffle(room);
    rooms.set(code, room);
    assign(ws, room, msg);
  }

  wss.on('connection', ws => {
    ws.alive = true;
    // Laufzeit selbst messen: Mittelwert der letzten Pings. Der Client kann seine Antwort höchstens verzögern, und das ist gedeckelt.
    const trips = [];
    ws.on('pong', data => {
      ws.alive = true;
      if (!ws.probe || String(data) !== ws.probe.id) return;
      trips.push(performance.now() - ws.probe.at); ws.probe = null; if (trips.length > 5) trips.shift();
      ws.rtt = [...trips].sort((a, b) => a - b)[trips.length >> 1];
    });
    ws.on('error', () => ws.terminate());
    let since = Date.now(), count = 0;
    ws.on('message', (data, binary) => {
      if (Date.now() - since > 1000) { since = Date.now(); count = 0; }
      if (binary || ++count > 120) { ws.close(1008); return; }
      let msg;
      try { msg = JSON.parse(data); } catch { ws.close(1003); return; }
      onMessage(ws, msg);
    });
    ws.on('close', () => { if (ws.player?.ws === ws) away(ws.player, false); });
  });

  const probes = setInterval(() => {
    for (const ws of wss.clients) if (ws.player?.room.match && ws.readyState === 1 && !(ws.probe && performance.now() - ws.probe.at < 3000)) { ws.probe = { id: randomBytes(4).toString('hex'), at: performance.now() }; ws.ping(ws.probe.id); }
  }, 500);
  const health = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); }
    }
    for (const room of [...rooms.values()]) {
      for (const p of humans(room)) if (!p.ws && Date.now() > p.until) vacate(p);
      if (!humans(room).length) drop(room);
    }
  }, 4000);
  let last = performance.now(), acc = 0;
  const tick = setInterval(() => {
    const now = performance.now();
    acc += Math.min(.2, (now - last) / 1000); last = now;
    for (; acc >= DT; acc -= DT) for (const room of rooms.values()) {
      if (!online(room).length) continue;
      if (room.match) simulate(room);
      else if (room.open && (Date.now() > room.begin || !room.seats.includes(null))) begin(room);
    }
  }, 8);
  return { stop() { clearInterval(health); clearInterval(probes); clearInterval(tick); } };
}
