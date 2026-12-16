// Kampfregeln. Kennt weder Grafik noch Tastatur und läuft daher auch auf einem Server.
import { activeEvent, advanceEvent, clearEvent, createChaos, invert, resolveTomatoes } from './chaos.js';
import { collection, COINS, gain, missing, popPart, recover, spend } from './arsenal.js';

export const RULES = { rounds: 3, roundTime: 90, introTime: 2.6, breakTime: 12, tkoDowns: 3 };

// Ein Schlag trifft genau am Ende von `windup` (Sekunden bei Tempo 1),
// sofern der Gegner dann höchstens `range` entfernt ist.
export const PUNCHES = {
  jab:      { label: 'Jab',      range: 2.3,  hand: 'L', windup: 0.17, recover: 0.2,  dmg: 2.5,  cost: 6,  heavy: false },
  cross:    { label: 'Cross',    range: 2.25, hand: 'R', windup: 0.27, recover: 0.32, dmg: 4.5,  cost: 11, heavy: true },
  hook:     { label: 'Hook',    range: 2.05, hand: 'L', windup: 0.35, recover: 0.4,  dmg: 6.5, cost: 16, heavy: true },
  uppercut: { label: 'Uppercut', range: 2,    hand: 'R', windup: 0.43, recover: 0.5,  dmg: 9, cost: 22, heavy: true },
  special:  { label: 'Rampage',  range: 2.35, hand: 'R', windup: 0.52, recover: 0.55, dmg: 12, cost: 0, heavy: true },
};
export const DODGE = { time: 0.5, from: 0.04, to: 0.4, cost: 8 };

// Der Ring liegt um den Ursprung. Beide Boxer schauen sich immer an.
export const RING = { half: 2.3, start: 1.87, min: 1.45 };
export const MOVE = { forward: 1.5, back: 1.15, side: 1.4, accel: 14 };

const COUNTER_TIME = 0.9, COUNTER_POWER = 1.8, BUFFER = 0.35, EXHAUSTED = 8;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;

export const NO_INPUT = Object.freeze({ punch: null, body: false, block: false, dodge: null, tap: false, move: null });

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const makeFighter = (name, tempo, skin, profile) => ({
  name, tempo, skin, hp: 100, st: 100, stMax: 100,
  x: 0, z: 0, vx: 0, vz: 0, side: 0, ahead: 0, // Ort, Tempo im Ring, Tempo aus eigener Sicht
  act: null, block: false, buffer: null,
  counter: 0, rest: 0, armor: 0,
  downs: 0, downsRound: 0, dealt: 0, thrown: 0, landed: 0,
  splat: 0, tomatoes: 0, combo: 0, comboTime: 0, best: 0, taunt: 0,
  ...collection(profile),
});

export function createMatch({ names = ['You', 'Opponent'], tempo = [1, 1], seed = 1,
  skins = [0, 1], chaos = false, practice = false, profiles = [] } = {}) {
  const m = {
    fighters: names.map((n, i) => makeFighter(n, tempo[i], skins[i], profiles[i])),
    specials: chaos || practice, effectsRng: makeRng(seed ^ 0x5ca1), debris: [],
    // Unabhängige Zufallsfolge, damit Events das Aufstehen nicht beeinflussen.
    chaos: chaos && !practice ? createChaos(makeRng(seed ^ 0xb055)) : null, practice,
    phase: 'intro', timer: RULES.introTime, round: 1, clock: RULES.roundTime,
    tick: 0, down: null, cards: [], result: null, rng: makeRng(seed),
  };
  toCorners(m);
  return m;
}

export const gap = m => Math.hypot(m.fighters[0].x - m.fighters[1].x, m.fighters[0].z - m.fighters[1].z);

function toCorners(m) {
  const z = m.practice ? [RING.start, 0] : [RING.start / 2, -RING.start / 2];
  m.fighters.forEach((f, i) => Object.assign(f, { x: 0, z: z[i], vx: 0, vz: 0, side: 0, ahead: 0 }));
}

// Im Ring bleiben und Mindestabstand halten. Der Sandsack weicht nicht.
function separate(m, half = RING.half) {
  const [a, b] = m.fighters, share = m.practice ? 1 : 0.5;
  const inside = f => { f.x = clamp(f.x, -half, half); f.z = clamp(f.z, -half, half); };
  inside(a); inside(b);
  for (let k = 0; k < 6; k++) {
    const d = gap(m), lack = RING.min - d;
    if (lack <= 1e-6) break;
    const x = d ? (a.x - b.x) / d : 0, z = d ? (a.z - b.z) / d : 1;
    a.x += x * lack * share; a.z += z * lack * share;
    b.x -= x * lack * (1 - share); b.z -= z * lack * (1 - share);
    inside(a); inside(b);
  }
}

// `move` ist [rechts, vorwärts] aus eigener Sicht, jeweils -1 bis 1.
// Seitwärts geht es auf einer Kreisbahn um den Gegner.
function walk(m, inputs, dt) {
  const d = gap(m), from = m.fighters.map(f => ({ x: f.x, z: f.z }));
  m.fighters.forEach((f, i) => {
    if (m.practice && i === 1) return;
    let [side, ahead] = inputs[i].move ?? [0, 0];
    const length = Math.max(1, Math.hypot(side, ahead)), type = f.act?.type;
    const pace = (type === 'flinch' || type === 'broken' ? 0 : type ? 0.5 : f.block ? 0.55 : 1) * (missing(f, 'leg') ? 0.6 : 1) / length;
    const k = 1 - Math.exp(-MOVE.accel * dt);
    f.side += (side * MOVE.side * pace - f.side) * k;
    f.ahead += (ahead * (ahead > 0 ? MOVE.forward : MOVE.back) * pace - f.ahead) * k;
    const o = from[1 - i], angle = Math.atan2(f.x - o.x, f.z - o.z) + f.side * dt / d, r = Math.max(RING.min, d - f.ahead * dt);
    f.x = o.x + Math.sin(angle) * r; f.z = o.z + Math.cos(angle) * r;
  });
  separate(m);
  m.fighters.forEach((f, i) => { f.vx = (f.x - from[i].x) / dt; f.vz = (f.z - from[i].z) / dt; });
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
      if (m.phase === 'break') { m.round++; m.clock = RULES.roundTime; toCorners(m); m.phase = 'intro'; m.timer = RULES.introTime; emit('intro', { round: m.round }); }
      else { if (m.phase === 'intro') emit('bell', { start: true }); m.phase = 'fight'; }
    }
  }
  return events;
}

export function skipBreak(m) { if (m.phase === 'break') m.timer = 0; }

function stepFight(m, inputs, dt, emit) {
  if (!m.practice) m.clock = Math.max(0, m.clock - dt);
  advanceEvent(m, dt, emit);
  const effect = activeEvent(m);
  if (effect === 'mirror') inputs = inputs.map(invert);
  const landing = [];
  walk(m, inputs, dt);
  for (const i of [0, 1]) {
    const act = advance(m.fighters[i], i, inputs[i], dt, emit, effect, m.specials);
    if (act) landing.push([i, act]);
  }
  resolveTomatoes(m, evading, emit);
  if (m.tick % 2) landing.reverse(); // bei Gleichstand hat niemand dauerhaft Vorrang
  for (const [i, act] of landing) if (m.phase === 'fight') resolve(m, i, act, emit); // bei Doppeltreffern zählen beide
  if (m.phase === 'fight' && m.clock <= 0) endRound(m, emit);
}

const evading = d => d?.type === 'dodge' && d.t >= DODGE.from && d.t <= (d.until ?? DODGE.to);

function advance(f, i, input, dt, emit, effect, specials) {
  let lands = null;
  recover(f, i, dt, emit);
  if (specials) gain(f, 2 * dt);
  f.counter = Math.max(0, f.counter - dt);
  f.armor = Math.max(0, f.armor - dt);
  f.splat = Math.max(0, f.splat - dt);
  f.comboTime = Math.max(0, f.comboTime - dt);
  if (!f.comboTime) f.combo = 0;
  f.taunt = Math.max(0, f.taunt - dt);
  if (input.taunt && !f.taunt && !f.act) {
    f.taunt = 2.5;
    emit('taunt', { who: i, skin: f.skin });
  }

  const a = f.act;
  if (a) {
    a.t += dt;
    if (a.type === 'punch') {
      if (!a.done && a.t >= a.windup) { a.done = true; lands = a; }
      if (a.t >= a.windup + a.recover) f.act = null;
    } else if (a.t >= a.time) f.act = null;
  }

  if (specials && input.special && f.charge >= 100) f.buffer = { punch: 'special', body: false, t: BUFFER };
  else if (input.punch && input.punch !== 'special' && Object.hasOwn(PUNCHES, input.punch)) {
    f.buffer = { punch: input.punch, body: !!input.body, t: BUFFER };
  }
  else if (input.dodge) f.buffer = { dodge: input.dodge, t: BUFFER };
  if (f.buffer && !f.act) {
    const b = f.buffer; f.buffer = null;
    if (b.punch) startPunch(f, i, b, emit, effect, specials);
    else {
      const limp = missing(f, 'leg'), cost = DODGE.cost * (limp ? 1.5 : 1);
      if (f.st >= cost) {
        f.st -= cost; f.rest = 0;
        f.act = { type: 'dodge', dir: b.dodge, t: 0, time: DODGE.time, until: limp ? 0.27 : DODGE.to };
        emit('dodgeStart', { who: i, dir: b.dodge });
      }
    }
  } else if (f.buffer && (f.buffer.t -= dt) <= 0) f.buffer = null;

  f.block = !!input.block && !f.act;
  f.rest = f.act ? 0 : f.rest + dt;
  if (f.rest > 0.3) f.st = Math.min(f.stMax, f.st + dt * (f.block ? 8 : 20));
  return lands;
}

function startPunch(f, i, { punch, body }, emit, effect, specials) {
  const p = PUNCHES[punch], counter = f.counter > 0;
  const special = punch === 'special';
  const hand = special && missing(f,'arm',1) ? 'L' : p.hand;
  if (missing(f,'arm',hand === 'L' ? -1 : 1)) return;
  const item = special ? spend(f) : specials && hand === 'R' ? f.item : null;
  const pace = f.tempo * lerp(0.55, 1, clamp(f.st / 40)) * (effect === 'rush' ? 1.42 : 1);
  f.act = {
    type: 'punch', name: punch, body, counter, t: 0, done: false,
    windup: p.windup / pace * (counter ? 0.7 : 1), recover: p.recover / pace,
    power: p.dmg * lerp(0.42, 1, clamp(f.st / 45)) * (counter ? COUNTER_POWER : 1) * (effect === 'giant' ? 1.4 : 1),
    giant: effect === 'giant', hand, item,
  };
  f.st = Math.max(0, f.st - p.cost * (effect === 'rush' ? 0.5 : 1)); f.counter = 0; f.thrown++;
  emit('punch', { who: i, name: punch, body, counter, hand, item });
}

function resolve(m, i, act, emit) {
  const a = m.fighters[i], b = m.fighters[1 - i], p = PUNCHES[act.name], d = b.act;
  const info = { by: i, target: 1 - i, name: act.name, body: act.body, counter: act.counter, giant: act.giant, hand: act.hand, item: act.item };

  if (gap(m) > p.range) { emit('miss', { ...info, short: true }); return; }

  // Haken erwischt seitliches Ausweichen, nur Zurückweichen hilft.
  if (evading(d) && (d.dir === 'back' || act.name !== 'hook')) {
    act.recover *= 1.35;
    if (d.dir !== 'back') b.counter = COUNTER_TIME;
    emit('miss', { ...info, dir: d.dir, counterReady: d.dir !== 'back' });
    return;
  }

  if (b.block) {
    if (m.specials) gain(b, 8);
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
  a.combo++; a.comboTime = 2; a.best = Math.max(a.combo, a.best);
  b.combo = 0;
  const reward = m.practice ? COINS.training : COINS.hit;
  a.earned += reward;
  // Nur die noch nicht gesicherten Münzen dieses Kampfes können wegfliegen.
  const lost = m.practice ? 0 : Math.min(1, b.earned);
  b.earned -= lost;
  b.lost += lost;
  if (m.specials) {
    if (act.name !== 'special') gain(a, 20);
    gain(b, 15);
  }
  emit('hit', { ...info, dmg, blocked: false, open, combo: a.combo, lost, reward });
  if (m.practice) { b.hp = 100; return; }
  if (m.chaos && (act.name === 'special' || (dmg >= 10 && m.effectsRng() < .34))) {
    popPart(m, 1 - i, emit);
    if (b.injury?.part === 'arm' && b.act?.type === 'punch' && missing(b,'arm',b.act.hand==='L' ? -1 : 1)) b.act = null;
  }
  if (b.hp <= 0) knockdown(m, 1 - i, emit);
}

function knockdown(m, who, emit) {
  m.fighters[1 - who].earned += COINS.down;
  const f = m.fighters[who]; f.downs++; f.downsRound++;
  resetExchange(m);
  separate(m, 1.6); // Platz zum Umfallen vor den Seilen
  emit('down', { who, total: f.downs });
  if (f.downsRound >= RULES.tkoDowns) return finish(m, 1 - who, 'tko', emit);
  m.phase = 'down';
  m.down = { who, t: 0, count: 0, got: 0, need: 2 + f.downs, speed: 0.7 + 0.2 * f.downs, width: Math.max(0.13, 0.3 - 0.05 * f.downs), zone: 0.5 };
}

function resetExchange(m) {
  clearEvent(m);
  for (const f of m.fighters) Object.assign(f, {
    act: null, buffer: null, block: false, counter: 0, splat: 0, combo: 0, comboTime: 0, taunt: 0, vx: 0, vz: 0, side: 0, ahead: 0,
  });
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
      for (const boxer of m.fighters) boxer.injury = null;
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
  resetExchange(m);
  for (const f of m.fighters) {
    Object.assign(f, { dealt: 0, downsRound: 0, injury: null });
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

function finish(m, winner, how, emit) {
  if (winner >= 0 && how !== 'left') m.fighters[winner].earned += COINS.win;
  m.phase = 'end'; m.result = { winner, how, round: m.round }; emit('end', m.result);
}

export function forfeit(m, who) {
  if (m.phase === 'end') return [];
  resetExchange(m);
  m.down = null;
  const events = [];
  finish(m, 1 - who, 'left', (type, data) => events.push({ type, ...data }));
  return events;
}

// Gleiche kurze Trefferpause in der lokalen und der Server-Simulation.
export function hitPause(events) {
  let pause = 0;
  for (const e of events) if (e.type === 'hit' && !e.blocked) {
    pause = Math.max(pause, Math.min(0.095, 0.012 + e.dmg * 0.007));
  }
  return pause;
}
