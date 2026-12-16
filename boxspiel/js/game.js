// Kampfregeln. Kennt weder Grafik noch Tastatur und läuft daher auch auf einem Server.

export const RULES = { rounds: 3, roundTime: 90, introTime: 2.6, breakTime: 12, tkoDowns: 3 };

// Ein Schlag trifft genau am Ende von `windup` (Sekunden bei Tempo 1).
export const PUNCHES = {
  jab:      { label: 'Jab',      hand: 'L', windup: 0.17, recover: 0.2,  dmg: 2.5,  cost: 6,  heavy: false },
  cross:    { label: 'Cross',    hand: 'R', windup: 0.27, recover: 0.32, dmg: 4.5,  cost: 11, heavy: true },
  hook:     { label: 'Haken',    hand: 'L', windup: 0.35, recover: 0.4,  dmg: 6.5, cost: 16, heavy: true },
  uppercut: { label: 'Uppercut', hand: 'R', windup: 0.43, recover: 0.5,  dmg: 9, cost: 22, heavy: true },
};
export const DODGE = { time: 0.5, from: 0.04, to: 0.4, cost: 8 };

const COUNTER_TIME = 0.9, COUNTER_POWER = 1.8, BUFFER = 0.35, EXHAUSTED = 8;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;

export const NO_INPUT = Object.freeze({ punch: null, body: false, block: false, dodge: null, tap: false });

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const makeFighter = (name, tempo) => ({
  name, tempo, hp: 100, st: 100, stMax: 100,
  act: null, block: false, buffer: null,
  counter: 0, rest: 0, armor: 0,
  downs: 0, downsRound: 0, dealt: 0, thrown: 0, landed: 0,
});

export function createMatch({ names = ['Du', 'Gegner'], tempo = [1, 1], seed = 1 } = {}) {
  return {
    fighters: names.map((n, i) => makeFighter(n, tempo[i])),
    phase: 'intro', timer: RULES.introTime, round: 1, clock: RULES.roundTime,
    tick: 0, down: null, cards: [], result: null, rng: makeRng(seed),
  };
}

// Position des Strichs beim Aufstehen, 0 bis 1 und zurück
export const riseMarker = d => { const p = (d.t * d.speed) % 2; return p < 1 ? p : 2 - p; };

// Ein Zeitschritt. `inputs` enthält je Boxer ein Objekt wie NO_INPUT. Gibt Ereignisse zurück.
export function step(m, inputs, dt) {
  const events = [];
  const emit = (type, data = {}) => events.push({ type, ...data });
  m.tick++;
  if (m.phase === 'fight') stepFight(m, inputs, dt, emit);
  else if (m.phase === 'down') stepDown(m, inputs, dt, emit);
  else if (m.phase !== 'end') {
    m.timer -= dt;
    if (m.timer <= 0) {
      if (m.phase === 'break') { m.round++; m.clock = RULES.roundTime; m.phase = 'intro'; m.timer = RULES.introTime; emit('intro', { round: m.round }); }
      else { if (m.phase === 'intro') emit('bell', { start: true }); m.phase = 'fight'; }
    }
  }
  return events;
}

export function skipBreak(m) { if (m.phase === 'break') m.timer = 0; }

function stepFight(m, inputs, dt, emit) {
  m.clock = Math.max(0, m.clock - dt);
  const landing = [];
  for (const i of [0, 1]) { const act = advance(m.fighters[i], i, inputs[i], dt, emit); if (act) landing.push([i, act]); }
  if (m.tick % 2) landing.reverse(); // bei Gleichstand hat niemand dauerhaft Vorrang
  for (const [i, act] of landing) if (m.phase === 'fight') resolve(m, i, act, emit); // bei Doppeltreffern zählen beide
  if (m.phase === 'fight' && m.clock <= 0) endRound(m, emit);
}

function advance(f, i, input, dt, emit) {
  let lands = null;
  f.counter = Math.max(0, f.counter - dt);
  f.armor = Math.max(0, f.armor - dt);

  const a = f.act;
  if (a) {
    a.t += dt;
    if (a.type === 'punch') {
      if (!a.done && a.t >= a.windup) { a.done = true; lands = a; }
      if (a.t >= a.windup + a.recover) f.act = null;
    } else if (a.t >= a.time) f.act = null;
  }

  if (input.punch) f.buffer = { punch: input.punch, body: !!input.body, t: BUFFER };
  else if (input.dodge) f.buffer = { dodge: input.dodge, t: BUFFER };
  if (f.buffer && !f.act) {
    const b = f.buffer; f.buffer = null;
    if (b.punch) startPunch(f, i, b, emit);
    else if (f.st >= DODGE.cost) { f.st -= DODGE.cost; f.rest = 0; f.act = { type: 'dodge', dir: b.dodge, t: 0, time: DODGE.time }; emit('dodgeStart', { who: i, dir: b.dodge }); }
  } else if (f.buffer && (f.buffer.t -= dt) <= 0) f.buffer = null;

  f.block = !!input.block && !f.act;
  f.rest = f.act ? 0 : f.rest + dt;
  if (f.rest > 0.3) f.st = Math.min(f.stMax, f.st + dt * (f.block ? 8 : 20));
  return lands;
}

function startPunch(f, i, { punch, body }, emit) {
  const p = PUNCHES[punch], counter = f.counter > 0;
  const pace = f.tempo * lerp(0.55, 1, clamp(f.st / 40));
  f.act = {
    type: 'punch', name: punch, body, counter, t: 0, done: false,
    windup: p.windup / pace * (counter ? 0.7 : 1), recover: p.recover / pace,
    power: p.dmg * lerp(0.42, 1, clamp(f.st / 45)) * (counter ? COUNTER_POWER : 1),
  };
  f.st = Math.max(0, f.st - p.cost); f.counter = 0; f.thrown++;
  emit('punch', { who: i, name: punch, body, counter });
}

function resolve(m, i, act, emit) {
  const a = m.fighters[i], b = m.fighters[1 - i], p = PUNCHES[act.name], d = b.act;
  const info = { by: i, target: 1 - i, name: act.name, body: act.body, counter: act.counter };

  // Haken erwischt seitliches Ausweichen, nur Zurückweichen hilft.
  if (d?.type === 'dodge' && d.t >= DODGE.from && d.t <= DODGE.to && (d.dir === 'back' || act.name !== 'hook')) {
    act.recover *= 1.35;
    if (d.dir !== 'back') b.counter = COUNTER_TIME;
    emit('miss', { ...info, dir: d.dir, counterReady: d.dir !== 'back' });
    return;
  }

  if (b.block) {
    const dmg = act.power * (act.body ? 0.35 : 0.15);
    b.st -= act.power * 2.2; b.rest = 0; b.hp = Math.max(1, b.hp - dmg); a.dealt += dmg;
    const broken = b.st <= 0;
    if (broken) { b.st = 0; b.block = false; b.buffer = null; b.act = { type: 'broken', t: 0, time: 1.1 }; }
    emit('hit', { ...info, dmg, blocked: true, broken });
    return;
  }

  let dmg = act.power * (act.body ? 0.6 : 1);
  const open = d?.type === 'broken' || (d?.type === 'punch' && !d.done);
  if (open) dmg *= 1.25;
  if (b.st < EXHAUSTED) dmg *= 1.25; // wer leer ist, steckt schlecht ein
  if (act.body) { b.st = Math.max(0, b.st - act.power * 2.4); b.stMax = Math.max(50, b.stMax - act.power * 0.8); b.st = Math.min(b.st, b.stMax); }
  a.dealt += dmg; a.landed++; b.hp = Math.max(0, b.hp - dmg); b.rest = 0;
  if (p.heavy && b.armor <= 0 && d?.type !== 'broken') { b.act = { type: 'flinch', t: 0, time: 0.16 + dmg * 0.02 }; b.buffer = null; b.armor = 1; }
  emit('hit', { ...info, dmg, blocked: false, open });
  if (b.hp <= 0) knockdown(m, 1 - i, emit);
}

function knockdown(m, who, emit) {
  const f = m.fighters[who]; f.downs++; f.downsRound++;
  for (const x of m.fighters) { x.act = null; x.buffer = null; x.block = false; x.counter = 0; }
  emit('down', { who, total: f.downs });
  if (f.downsRound >= RULES.tkoDowns) return finish(m, 1 - who, 'tko', emit);
  m.phase = 'down';
  m.down = { who, t: 0, count: 0, got: 0, need: 2 + f.downs, speed: 0.7 + 0.2 * f.downs, width: Math.max(0.13, 0.3 - 0.05 * f.downs), zone: 0.5 };
}

function stepDown(m, inputs, dt, emit) {
  const d = m.down; d.t += dt;
  const count = Math.max(0, Math.floor(d.t - 0.6));
  if (count > d.count) {
    d.count = count; emit('count', { n: count, who: d.who });
    if (count >= 10) return finish(m, 1 - d.who, 'ko', emit);
  }
  if (!inputs[d.who].tap) return;
  if (Math.abs(riseMarker(d) - d.zone) <= d.width / 2) {
    d.got++; d.zone = 0.15 + m.rng() * 0.7; emit('rise', { who: d.who, ok: true });
    if (d.got >= d.need) {
      const f = m.fighters[d.who];
      f.hp = Math.max(20, 75 - 15 * f.downs); f.st = f.stMax * 0.8; f.armor = 1;
      m.phase = 'resume'; m.timer = 1.6; m.down = null; emit('up', { who: d.who });
    }
  } else { d.got = Math.max(0, d.got - 1); emit('rise', { who: d.who, ok: false }); }
}

function endRound(m, emit) {
  const [a, b] = m.fighters, diff = a.dealt - b.dealt;
  const card = [10, 10];
  if (Math.abs(diff) >= 2) card[diff > 0 ? 1 : 0] = 9;
  card[0] -= a.downsRound; card[1] -= b.downsRound;
  m.cards.push(card);
  for (const f of m.fighters) {
    Object.assign(f, { dealt: 0, downsRound: 0, act: null, buffer: null, block: false, counter: 0 });
    f.hp = Math.min(100, f.hp + 18); f.stMax = Math.min(100, f.stMax + 20); f.st = f.stMax;
  }
  emit('bell', { start: false });
  if (m.round >= RULES.rounds) {
    const [x, y] = totals(m);
    return finish(m, x === y ? -1 : x > y ? 0 : 1, 'points', emit);
  }
  m.phase = 'break'; m.timer = RULES.breakTime; emit('roundEnd', { round: m.round, card });
}

export const totals = m => m.cards.reduce((s, c) => [s[0] + c[0], s[1] + c[1]], [0, 0]);

function finish(m, winner, how, emit) { m.phase = 'end'; m.result = { winner, how, round: m.round }; emit('end', m.result); }
