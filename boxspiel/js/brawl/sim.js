// Arenaregeln ohne Grafik. Läuft gleich im Browser und auf dem Server.
// Blickrichtung yaw: vorwärts ist (sin, cos). Eingabe move ist [rechts, vorwärts].
import { makeRng } from '../rng.js';
import { WEAPONS, MODES, MODE_POWER, LIMIT, cleanGoal, gunList, weaponId } from './weapons.js';
import { active, firstWait, stepEvent, stepHazards, stopEvent } from './events.js';
import { useAbility, useUltimate, stepChannel, fire } from './skills.js';
import { bewitched, crash, curse, sheltered, share, stepCurses, stepDoor } from './arsenal-skills.js';
import { astray, landed, skew, slain, stepLarderZone, stored, tickLarder, torn } from './larder-skills.js';
import { aimDown, borrow, hop, lift, note, paid, pitched, spring, stepCircusZone, stomp, tickCircus } from './circus-skills.js';
import { dropSock, expose, gadgetZone, spent, stepGadgetZone, tickGadget, veiled } from './gadget-skills.js';
import { batter, behind, carried, count, hack, pilot, shake, stepPlane, stepWalls, tickWorks, wallHit } from './works-skills.js';
import { stats, LOW, BASE, GLIDE } from './fighters.js';
import { gliding, struckTrait, tickTrait } from './traits.js';
import { reviveAt, setupPractice, stepPractice } from './practice.js';
import { cleanFits } from './perks.js';
import * as perk from './perk-rules.js';

import { here, use, ARENA, R, GATE, BLOCKS } from './place.js';
export { R, GATE, BLOCKS };
export const SPIN = Math.PI * 2, SEATS = 4;
// Der Countdown läuft beim Einlaufen. Ist man drin, beginnt der Kampf.
export const INTRO = 3.4, WALK = 2.6, RESPAWN = 2.6;
export const MOVE = { walk: 4.7, sprint: 7.8, jump: 7.2, gravity: 19, radius: .42 };
export const DODGE = { time: .42, cost: 24, speed: 11, from: .02, to: .34 };
// Abgetrennte Teile als Bits. Bis zum Tod wächst nichts nach, außer bei Axel.
export const PART = { armL: 1, armR: 2, legL: 4, legR: 8, eyeL: 16, eyeR: 32 };
export const ARMS = 3, LEGS = 12, EYES = 48;
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export const gateAngle = i => i * Math.PI / 2;
// Boden unter einem Punkt, je nach Ort (Arena oder Battle-Royale-Map)
export const groundAt = (x, z, y) => here.ground(x, z, y);

const IDLE = Object.freeze({ move: [0, 0] });
export function cleanInput(d) {
  const num = (v, a, b) => Number.isFinite(v) ? clamp(v, a, b) : 0, b = Number.isInteger(d.b) ? d.b : 0;
  return { move: Array.isArray(d.m) ? [num(d.m[0], -1, 1), num(d.m[1], -1, 1)] : [0, 0],
    yaw: num(d.y, -1e4, 1e4), pitch: num(d.p, -1.2, 1.2), attack: !!(b & 1), sprint: !!(b & 2), jump: !!(b & 4),
    ability: !!(b & 8), ult: !!(b & 16), taunt: !!(b & 32), dodge: b & 64 ? -1 : b & 128 ? 1 : 0,
    ...(b & 512 && { scope: true }), ...(b & 1024 && { glide: true }), ...(b & 256 && { use: true }), ...(Number.isInteger(d.s) && d.s >= 0 && d.s < 5 && { slot: d.s }) }; // nur Battle Royale
}

export function createBrawl({ players = [], mode = 'ffa', goal, end = 'goal', time = 180, events = true, seed = 1, practice = false, random = false, health = 1, respawn = RESPAWN, ults = 1, perks = true, seats = SEATS, place = ARENA } = {}) {
  use(place);
  mode = Object.hasOwn(MODES, mode) ? mode : 'ffa';
  const rng = makeRng(seed), { timed } = MODES[mode];
  if (!timed) end = 'goal';
  const m = {
    mode, end, goal: cleanGoal(mode, goal), time, back: respawn, random: random && mode !== 'ladder',
    phase: 'intro', t: 0, tick: 0, clock: end === 'time' ? time : LIMIT, over: 0, result: null, next: 1, rng, events,
    event: null, wait: firstWait(rng), bag: [], lastEvent: null,
    place, shots: [], zones: [], strikes: [], saws: [], crown: null, teams: [0, 0], first: false, perks, fits: players.map(p => cleanFits(p.perks)),
  };
  if (mode === 'ladder') m.ladder = gunList(m.goal);
  if (mode === 'crown') m.crown = { x: 0, z: 0, by: -1 };
  m.fighters = players.slice(0, seats).map((p, i) => ({
    id: i, name: p.name, skin: p.skin ?? 0, weapon: mode === 'ladder' ? m.ladder[0] : weaponId(p.weapon), home: null, pick: null, bot: !!p.bot, team: mode === 'team' ? i % 2 : i,
    kills: 0, deaths: 0, score: 0, lives: mode === 'lives' ? m.goal : 0, parts: 0, out: false, gone: false, swing: 0, ...(p.coats?.length && { coats: p.coats }), ...fresh(),
  }));
  for (const f of m.fighters) {
    f.hp = f.max = Math.round(BASE * stats(f).hp * health);
    if (ults !== 1) f.rate = ults;
    if (m.random) f.weapon = Math.floor(rng() * WEAPONS.length);
    perk.fit(m, f); perk.born(m, f);
    toGate(f, f.id, R + 5);
  }
  if (practice) setupPractice(m);
  return m;
}
export const full = f => f.max ?? BASE;
// Ein anderer Spieler übernimmt den Platz mit seiner Figur, der Anteil am Leben bleibt
export function reskin(f, skin) {
  const share = f.hp / full(f), unit = full(f) / stats(f).hp;
  f.skin = skin; f.max = Math.round(unit * stats(f).hp); f.hp = f.max * share;
}
const fresh = () => ({
  alive: true, wait: 0, safe: 0, hp: BASE, st: 100, ult: 0, cd: 0, lost: 0, bleed: 0, burn: 0, burnBy: -1, stun: 0, slide: 0, giant: 0, rage: 0, slow: 0,
  act: null, ch: null, air: false, jumped: 0, sprint: false, vx: 0, vy: 0, vz: 0, y: 0, pitch: 0, streak: 0, multi: 0, multiT: 0, hitBy: -1, hitT: 0, tauntCd: 0,
  blind: undefined, root: undefined, fear: undefined, dizzy: undefined, float: undefined, pain: undefined, mark: undefined, drop: undefined, // undefined kostet im Netz nichts
  frozen: undefined, miss: undefined, chill: undefined, thaw: undefined, thorn: undefined, venom: undefined, orbit: undefined, mirrors: undefined,
  scope: undefined, latch: undefined, neck: undefined, spring: undefined, top: undefined, bouncy: undefined, pig: undefined, pigT: undefined, cash: undefined, tab: undefined,
  small: undefined, mute: undefined, stuck: undefined, snap: undefined, tow: undefined, seen: undefined, camo: undefined, mask: undefined, socks: undefined, sockT: undefined, alarm: undefined, fly: undefined, carry: undefined,
  rush: undefined, tiny: undefined, slick: undefined, fuse: undefined, itch: undefined, spice: undefined, fled: undefined, potato: undefined, headless: undefined, last: undefined, graft: undefined, // von Perks
  regrow: undefined, glide: undefined, puff: undefined, sting: undefined, stole: undefined, // Eigenarten der Figuren
});
function toGate(f, i, r) {
  const a = gateAngle(i);
  Object.assign(f, { x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: a + Math.PI });
}
export const put = (m, list, item) => {
  const o = { id: m.next++, ...item };
  // Mit Hügeln und Stockwerken braucht alles am Boden eine Höhe. In der Arena ist sie 0 und fehlt.
  if (!here.arena && o.y === undefined) o.y = here.ground(o.x, o.z, list === 'zones' && m.fighters[o.by] ? m.fighters[o.by].y + .6 : 999);
  m[list].push(o);
};
export const above = (f, z) => f.y - (z.y ?? 0); // wie hoch f über einer Fläche am Boden steht
export const enemies = (m, f) => m.fighters.filter(o => o.alive && o.id !== f.id && (m.mode !== 'team' || o.team !== f.team));
export const size = f => f.giant > 0 ? 1.7 : f.tiny || f.small ? .5 : 1; // tiny: Perk, small: zu heiß gewaschen
// Nahe Gegner, für Wirkungen auf alle. Im Ring sind das alle, auf der Insel nur der Umkreis.
export const crowd = (m, f) => here.crowd ? enemies(m, f).filter(e => Math.hypot(e.x - f.x, e.z - f.z) < here.crowd) : enemies(m, f);
export const attackOf = f => (here.arms ?? WEAPONS)[f.weapon].atk;
// Schadensfaktor der Waffe, in Modi, wo Sterben kostet, und auf der Insel mit eigenen Werten
export const powerOf = (m, i) => here.arms?.[i].power ?? WEAPONS[i].power * (MODE_POWER[m.mode]?.[WEAPONS[i].id] ?? 1);
// Auf gleicher Höhe? Auf der Insel gibt es Stockwerke, dort wirkt nichts durch die Decke.
export const level = (a, b) => here.arena || Math.abs(a.y - b.y) < 3;
export const nearOf = f => (here.arms ?? WEAPONS)[f.weapon].near;
// Einhändig geht es langsamer. Ohne Arme steckt die Waffe zwischen den Zähnen.
export const handicap = f => [1, 1.18, 1.18, 1.45][f.lost & ARMS];

export function step(m, inputs, dt) {
  const events = [], emit = (type, data = {}) => events.push({ type, ...data });
  use(m.place, m.walls); // mehrere Kämpfe auf einem Server: jeder mit seinem Ort und seinen Mauern
  m.t += dt; m.tick++; if (m.walls && m.phase !== 'end') stepWalls(m, dt, emit);
  if (m.phase === 'end') return events;
  if (m.phase === 'intro') {
    const passed = at => m.t - dt < at && m.t >= at;
    m.fighters.forEach((f, i) => { if (passed(.05)) emit('entrance', { who: i }); });
    for (const n of [3, 2, 1]) if (passed(INTRO - n)) emit('count', { n });
    if (m.t >= INTRO) { m.phase = 'fight'; for (const f of m.fighters) f.safe = 1; emit('start'); }
  } else {
    if (!m.practice && !m.rules) stepClock(m, dt, emit);
    if (m.rules) m.rules.tick(m, dt, emit);
    if (m.phase === 'end') return events;
    if (m.events) stepEvent(m, dt, emit);
    stepHazards(m, dt, emit);
  }
  for (const f of m.fighters) stepFighter(m, f, inputs[f.id] ?? IDLE, dt, emit);
  if (m.practice) stepPractice(m, dt, emit);
  separate(m);
  stepShots(m, dt, emit);
  stepZones(m, dt, emit);
  if (m.phase === 'fight' && !m.practice) { if (m.crown) stepCrown(m, dt, emit); judge(m, emit); }
  return events;
}

function stepClock(m, dt, emit) {
  const before = m.clock;
  m.clock = Math.max(0, m.clock - dt);
  if (before > 30 && m.clock <= 30) emit('hurry');
  if (m.clock) return;
  const [a, b] = ranking(m);
  if (!b || rank(m, a) !== rank(m, b) || m.over > 45) finish(m, 'time', emit);
  else { if (!m.over) emit('overtime'); m.over += dt; }
}

// Einheiten der Wertung: Teams oder einzelne Kämpfer
// Battle Royale: wer länger durchhält, steht weiter oben
const rank = (m, s) => s.gone ? -1 : m.royale ? (s.out ? s.at : 1e6) + s.kills / 1e3 : m.mode === 'lives' ? s.lives * 1000 + s.kills : Math.floor(s.score);
export function ranking(m) {
  const list = m.mode === 'team'
    ? [0, 1].map(team => { const list = m.fighters.filter(f => f.team === team); return { team, score: m.teams[team], who: list.map(f => f.id), gone: list.every(f => f.gone) }; })
    : m.fighters.map(f => ({ team: f.team, score: f.score, lives: f.lives, kills: f.kills, who: [f.id], gone: f.gone, out: f.out, at: f.outAt }));
  return list.sort((a, b) => rank(m, b) - rank(m, a));
}
// Platz 1 ist der beste. Gleichstand teilt sich den Platz.
export function placement(m, id) {
  const list = ranking(m), mine = list.find(u => u.who.includes(id));
  return { place: 1 + list.filter(u => rank(m, u) > rank(m, mine)).length, of: list.length };
}
// Jemand verlässt den Kampf endgültig und kein Bot springt ein
export function retire(m, id) {
  const f = m.fighters[id];
  if (m.phase === 'end') return;
  Object.assign(f, { gone: true, out: true, alive: false, lives: 0, act: null, ch: null });
  if (m.crown?.by === id) Object.assign(m.crown, { by: -1, x: f.x, z: f.z });
}
function judge(m, emit) {
  if (m.rules) { if (m.rules.judge(m)) finish(m, 'goal', emit); return; }
  if (m.fighters.some(f => f.gone) && ranking(m).filter(u => !u.gone).length < 2) { finish(m, 'left', emit); return; }
  if (m.end === 'time') return;
  if (m.mode === 'lives') { if (m.fighters.length > 1 && m.fighters.filter(f => !f.out).length <= 1) finish(m, 'goal', emit); }
  else if (ranking(m)[0]?.score >= m.goal) finish(m, 'goal', emit);
}
function finish(m, how, emit) {
  const [a, b] = ranking(m);
  stopEvent(m);
  m.strikes = []; m.shots = []; m.zones = []; if (m.walls) { m.walls = undefined; use(m.place); }
  for (const f of m.fighters) { f.act = f.ch = null; f.burn = f.bleed = 0; f.fly = f.carry = undefined; }
  m.phase = 'end'; m.t = 0;
  m.result = { how, winners: b && rank(m, a) === rank(m, b) ? [] : a.who };
  emit('end', m.result);
}

function stepCrown(m, dt, emit) {
  const c = m.crown, king = m.fighters[c.by];
  if (king?.alive) { c.x = king.x; c.z = king.z; if (king.ch?.kind !== 'pouch') king.score += dt; return; } // im Beutel versteckt zählt nicht
  const f = m.fighters.find(o => o.alive && Math.hypot(o.x - c.x, o.z - c.z) < 1.1);
  if (f) { c.by = f.id; emit('crown', { who: f.id }); }
}

function stepFighter(m, f, input, dt, emit) {
  if (!f.alive) {
    if (!f.out && (f.wait -= dt) <= 0) respawn(m, f, emit);
    return;
  }
  perk.fit(m, f);
  const ev = active(m, f), fight = m.phase === 'fight';
  for (const k of ['safe', 'cd', 'stun', 'slide', 'giant', 'rage', 'slow', 'hitT', 'multiT', 'tauntCd', 'jumped']) f[k] = Math.max(0, f[k] - dt);
  stepCurses(f, dt);
  if (fight && perk.tick(m, f, dt, emit, (...how) => die(m, f, how[0], how[1], emit, how[2]))) return;
  if (fight && (tickLarder(m, f, dt, emit) || tickCircus(m, f, dt, emit) || tickGadget(m, f, dt, emit) || tickWorks(m, f, dt, emit) || tickTrait(m, f, dt, emit))) return;
  if (!f.multiT) f.multi = 0;
  if (fight) charge(f, dt * (ev === 'frenzy' ? 7 : 1.1));
  if (f.bleed > 0) { f.bleed -= dt; wound(m, f, 4 * dt, f.hitT ? f.hitBy : -1, 'bleed', emit); }
  if (f.alive && f.burn > 0) { f.burn -= dt; wound(m, f, 13 * dt, f.burnBy, 'flame', emit); }
  if (!f.alive) return;
  if (m.rules?.act(m, f, input, dt, emit)) return; // Battle Royale: Fallschirm, Truhen, Beute

  const entering = m.phase === 'intro';
  if (entering) input = { move: [0, WALK / MOVE.walk], yaw: gateAngle(f.id) + Math.PI };
  if (!f.fly) { if (Number.isFinite(input.yaw)) f.yaw = input.yaw; f.pitch = input.pitch ?? 0; }
  if (fight) input = bewitched(m, f, input);
  if (f.carry) { carried(m, f, input, emit); return; } // hängt unter einem Jumbo
  if (f.fly) input = pilot(m, f, input, dt, emit);

  if (f.act) {
    f.act.t += dt;
    if (f.act.kind === 'atk' && !f.act.done && f.act.t >= f.act.wind) { f.act.done = true; if (fight) fire(m, f, emit); }
    if (f.act && f.act.t >= f.act.time) f.act = null;
  }
  if (f.fly) input = IDLE; // eben erst losgeflogen: der noch gedrückte Knopf wirft keinen zweiten Flieger
  if (f.ch) stepChannel(m, f, dt, emit);

  const free = !f.stun && !entering;
  if (free && input.dodge && f.act?.kind !== 'dodge' && f.st >= DODGE.cost * stats(f).dodge && !f.ch && (f.lost & LEGS) !== LEGS) {
    f.st -= DODGE.cost * stats(f).dodge;
    f.act = here.royale ? { kind: 'dodge', to: rollTo(f.yaw, input.move), t: 0, time: DODGE.time } : { kind: 'dodge', dir: input.dodge, t: 0, time: DODGE.time };
    emit('dodge', { who: f.id });
  }
  if (free && fight && !f.ch) {
    if (input.ult && f.ult >= 100 && !f.headless) { f.ult = perk.kept(f); f.safe = 0; f.act = null; emit('ult', { who: f.id, weapon: f.weapon }); useUltimate(m, f, emit); }
    else if (input.ability && !WEAPONS[f.weapon].abi.passive && !WEAPONS[f.weapon].abi.hold && !f.cd && f.act?.kind !== 'dodge') {
      f.cd = WEAPONS[f.weapon].abi.cd * perk.cooldown(f); f.safe = 0; f.act = null;
      emit('ability', { who: f.id, weapon: f.weapon }); useAbility(m, f, emit);
    }
  }
  if (free && fight && !f.act && !f.ch && input.attack && !spent(f)) {
    const a = attackOf(f), slow = (a.loop ? 1 : handicap(f)) * (f.rage ? .55 : 1);
    f.swing = 1 - f.swing; f.safe = 0;
    f.act = { kind: 'atk', t: 0, wind: a.wind * slow, time: a.time * slow, done: false, n: f.swing };
    emit('attack', { who: f.id, weapon: f.weapon });
  }
  if (free && input.taunt && !f.act && !f.tauntCd) {
    f.act = { kind: 'taunt', t: 0, time: 1.3 }; f.tauntCd = 7;
    if (fight) charge(f, perk.hype(f));
    emit('taunt', { who: f.id, skin: f.skin });
  }
  aimDown(f, input, free && fight);
  move(m, f, free || entering ? input : IDLE, dt, ev, emit);
}

// Auf der Insel rollt man dorthin, wo man hinläuft, in acht Richtungen, im Stand nach hinten. Das Ergebnis ist
// eine feste Richtung in der Welt: dreht sich die Kamera während der Rolle, bleibt die Bahn gerade.
export function rollTo(yaw, [side, ahead]) {
  const step = Math.PI / 4, way = Math.hypot(side, ahead) < .2 ? Math.PI : Math.round(Math.atan2(-side, ahead) / step) * step;
  return turn(yaw + way);
}
// Rollrichtung aus Sicht der Figur: x zeigt nach links, z nach vorn
export const rollWay = (act, yaw) => act.to === undefined ? { x: -act.dir, z: 0 } : { x: Math.sin(act.to - yaw), z: Math.cos(act.to - yaw) };

const PACE = { solo: .6, guard: .75, spin: 1.35, beam: .35, gatling: .55, whirl: .5, blades: .9, mulch: .8, harvest: .9, ritual: .7, pouch: .8, avalanche: .5 };
function move(m, f, input, dt, ev, emit) {
  let [side, ahead] = input.move;
  if (ev === 'frost') { // wandernder Stick
    const t = m.event.t + f.id * 2.7;
    side += .42 * Math.sin(t * 1.3) + .2 * Math.sin(t * 3.1); ahead += .34 * Math.sin(t * .9 + 1.4);
  }
  const n = Math.max(1, Math.hypot(side, ahead)), legs = ((f.lost & 4) ? 1 : 0) + ((f.lost & 8) ? 1 : 0), wings = gliding(f, input, dt, emit);
  const sprint = !!input.sprint && ahead > .2 && f.st > 1 && !legs && f.ch?.kind !== 'beam' && !f.scope && !wings;
  f.st = sprint ? Math.max(0, f.st - 16 * dt) : f.glide ? f.st : Math.min(100, f.st + (f.act ? 14 : 26) * dt);
  f.sprint = sprint;
  const busy = f.act?.kind === 'atk' ? (attackOf(f).loop ? .95 : .8) : f.act?.kind === 'taunt' ? 0 : 1;
  const speed = (wings ? GLIDE.speed : sprint ? MOVE.sprint : MOVE.walk) * (m.phase === 'intro' ? 1 : stats(f).speed * perk.pace(f)) * (wings ? 1 : [1, .66, .34][legs]) * busy * (PACE[f.ch?.kind] ?? 1) * (f.slow ? .42 : 1) * (f.scope ? .42 : 1) * (f.rage ? 1.2 : 1) * (ev === 'frenzy' ? 1.15 : 1) * (attackOf(f).kind === 'melee' ? here.stride ?? 1.14 : 1) / n;
  const s = Math.sin(f.yaw), c = Math.cos(f.yaw);
  let tx = (-c * side + s * ahead) * speed, tz = (s * side + c * ahead) * speed, grip = wings ? GLIDE.grip : f.air ? 3.5 : f.slide ? 3 : f.slick ? 1.2 : ev === 'frost' ? 1.6 : 13;
  if (f.act?.kind === 'dodge') {
    const k = f.act.dir, to = f.act.to, v = DODGE.speed * (1 - .5 * f.act.t / f.act.time);
    if (to === undefined) { tx = -c * k * v; tz = s * k * v; } else { tx = Math.sin(to) * v; tz = Math.cos(to) * v; }
    grip = 30;
  }
  if (f.ch?.kind === 'rush') {
    if (f.ch.dir !== undefined) f.ch.dir += clamp(turn(f.yaw - f.ch.dir), -1.7 * dt, 1.7 * dt); // der Rasenmäher lenkt schwer
    const a = f.ch.dir ?? f.yaw; tx = Math.sin(a) * f.ch.speed; tz = Math.cos(a) * f.ch.speed; grip = 40;
  }
  const k = 1 - Math.exp(-grip * dt);
  f.vx += (tx - f.vx) * k; f.vz += (tz - f.vz) * k;
  if (ev === 'storm') {
    const gust = (f.air ? 24 : 17) * (.65 + .35 * Math.sin(m.event.t * 2)) * dt;
    f.vx += Math.sin(m.event.dir) * gust; f.vz += Math.cos(m.event.dir) * gust;
  }
  if (input.jump && !f.air && legs < 2 && !f.jumped) {
    f.vy = spring(f, MOVE.jump * Math.sqrt(stats(f).jump) * (legs ? .8 : 1)); f.air = true; f.jumped = .2; emit('jump', { who: f.id });
  }
  f.vy -= MOVE.gravity * (f.float ? .07 : ev === 'moon' ? .32 : 1) * dt;
  if (wings && f.vy < -GLIDE.fall) f.vy += (-GLIDE.fall - f.vy) * (1 - Math.exp(-9 * dt));
  f.x += f.vx * dt; f.z += f.vz * dt; f.y += f.vy * dt;
  if (!here.arena && f.vy < 0) f.y = Math.max(f.y, groundAt(f.x, f.z, f.y - f.vy * dt)); // von der alten Höhe aus, sonst fällt man durch schräge Dächer
  collide(m, f);
  const ground = groundAt(f.x, f.z, f.y);
  if (!here.arena && !f.air && f.vy <= 0 && f.y > ground && f.y - ground < .45) f.y = ground; // bergab am Boden bleiben
  if (f.y <= ground) {
    if (f.air && f.vy < -5) emit('land', { who: f.id });
    f.y = ground; f.vy = 0; f.air = false;
    if (f.ch?.kind === 'leap' && f.ch.t > .15) f.ch.landed = true;
    if (f.drop) { if (f.spring) f.drop = undefined; else crash(m, f, emit); } // mit Big Bounce federt man jeden Sturz ab
    hop(f, emit);
  } else if (f.y > ground + .12) f.air = true;
  stomp(m, f, emit);
}

function collide(m, f) { here.push(f, m.phase === 'intro'); }
function separate(m) {
  const list = m.fighters.filter(f => f.alive);
  for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) {
    const a = list[i], b = list[j], dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || 1e-6, lack = .85 - d;
    if (lack <= 0 || Math.abs(a.y - b.y) > 1.6) continue;
    a.x += dx / d * lack / 2; a.z += dz / d * lack / 2; b.x -= dx / d * lack / 2; b.z -= dz / d * lack / 2;
    collide(m, a); collide(m, b);
  }
}

// --- Schaden, Körperteile, Tod ---
export const untouchable = f => f.safe > 0 || f.ch?.kind === 'pouch' || (f.act?.kind === 'dodge' && f.act.t >= DODGE.from && f.act.t <= DODGE.to);

// Der Schild deckt nach vorne, solange ihn noch ein Arm hält
const covered = (f, p) => WEAPONS[f.weapon].id === 'shield' && (f.lost & ARMS) !== ARMS && !f.stun && f.ch?.kind !== 'bounce' && Math.abs(turn(Math.atan2(p.x - f.x, p.z - f.z) - f.yaw)) < 1.15;
export const guarding = (f, p) => f.ch?.kind === 'guard' && covered(f, p);

const charge = (f, n) => { f.ult = Math.min(100, f.ult + n * (f.rate ?? 1) * stats(f).ult); };

export function hurt(m, f, dmg, by, o, emit) {
  if (!f.alive || f.headless || m.phase !== 'fight') return false;
  const a = m.fighters[by], armed = typeof o.weapon === 'number';
  if (a && a !== f && m.mode === 'team' && a.team === f.team) return false;
  if (untouchable(f)) { emit('evade', { who: f.id, by }); return false; }
  if (a && a !== f && guarding(f, a)) { emit('block', { who: f.id, by }); return false; }
  if (armed) dmg *= powerOf(m, o.weapon);
  if (a && a !== f && covered(f, a)) dmg *= .7;
  if (active(m, f) === 'frenzy') dmg *= 1.4;
  if (a?.giant) dmg *= 1.7;
  if (a?.small) dmg *= .5;
  if (f.giant) dmg *= .45;
  if (o.far && !o.pure && attackOf(f).kind === 'melee') dmg *= here.tough ?? .65; // Nahkämpfer halten Beschuss besser aus
  // Werte der Figur. Sie machen aus einem Treffer, den 100 Leben aushalten, nie einen sofortigen Tod.
  const base = dmg, max = full(f);
  if (a && a !== f && !o.even) { const s = stats(a); dmg *= s.dmg * (f.hp < LOW * max ? s.finish : 1); if (armed) dmg *= perk.power(a, f); if (a.headless) dmg *= .25; }
  if (f.hp >= max && base < max / stats(f).hp) dmg = Math.min(dmg, max - 1);
  if (o.cap) dmg = Math.min(dmg, o.cap, f.hp >= max ? max - 1 : dmg);
  if (a && a !== f) { f.hitBy = by; f.hitT = 3; charge(a, dmg * .15); if (a.rage && a.alive) a.hp = Math.min(full(a), a.hp + dmg * .3); }
  const weight = (f.giant ? .3 : 1) * stats(f).push * (a && a !== f && armed ? perk.shove(a) : 1);
  if (o.kx || o.kz || o.ky) {
    f.vx += (o.kx ?? 0) * weight; f.vz += (o.kz ?? 0) * weight;
    if (o.ky) { f.vy = Math.max(f.vy, o.ky * weight); f.air = true; }
    f.slide = Math.max(f.slide, Math.min(.5, Math.hypot(o.kx ?? 0, o.kz ?? 0) * .04));
  }
  if (o.burn) { f.burn = Math.max(f.burn, o.burn); f.burnBy = by; }
  if (o.stun && !f.giant) { f.stun = Math.max(f.stun, o.stun); f.act = null; if (f.ch?.kind !== 'ritual') f.ch = null; }
  if (f.pain && a && a !== f && !o.echo) share(m, f, dmg, emit);
  const taken = dmg; note(m, f, dmg); expose(f); if (a && a !== f) count(a, f, dmg, o);
  if (borrow(f, dmg, by, o.weapon)) dmg = 0; // Pay Later: kommt später
  if (f.armor > 0) { const s = Math.min(f.armor, dmg); f.armor -= s; dmg -= s; } // Schild fängt zuerst ab
  f.hp -= dmg;
  // Fallen und Einschläge nennen ihre Stelle (from), damit die Richtungsanzeige nicht auf ihren Besitzer zeigt
  emit('hit', { who: f.id, by, dmg: Math.round(taken * 10) / 10, weapon: o.weapon, ...(o.from && { at: { x: Math.round(o.from.x * 10) / 10, z: Math.round(o.from.z * 10) / 10 } }) });
  if (a && a !== f && armed && !o.echo) perk.struck(m, a, f, dmg + Math.min(0, f.hp), emit);
  if (f.hp > 0 && m.rng() < (o.gore ?? .6) * dmg / 100 * (armed ? perk.tear(a) : 1)) sever(m, f, emit, by);
  if (a && a !== f && armed && !o.echo) landed(m, a, f, o, dmg, emit);
  if (a && a !== f) struckTrait(a, f, o, taken, emit);
  if (o.curse && f.hp > 0 && by !== f.id) curse(f, o.curse, by, emit);
  if (f.hp <= 0 && !perk.cheat(m, f, by, o.weapon, emit)) die(m, f, by, o.weapon, emit, o.how);
  return true;
}
// Schaden ohne Treffer: Blutverlust und Feuer
export function wound(m, f, dmg, by, weapon, emit, debt = false) {
  if (f.safe || f.ch?.kind === 'pouch' || f.headless || m.phase !== 'fight') return;
  expose(f);
  if (!debt) { if (borrow(f, dmg, by, weapon)) return; note(m, f, dmg); }
  if (f.armor > 0 && weapon !== 'zone') { const s = Math.min(f.armor, dmg); f.armor -= s; dmg -= s; }
  f.hp -= dmg;
  if (f.hp <= 0 && !perk.cheat(m, f, by, weapon, emit)) die(m, f, by, weapon, emit);
}

export function sever(m, f, emit, by = -1) {
  // Arme und Beine fliegen öfter als Augen
  const pool = [1, 1, 2, 2, 4, 4, 8, 8, 16, 32].filter(p => !(f.lost & p));
  if (!pool.length) return;
  const part = pool[Math.floor(m.rng() * pool.length)];
  f.lost |= part; f.bleed = 3; f.parts++;
  emit('sever', { who: f.id, part });
  perk.lost(m, f, part, by, emit); torn(m, f);
}

const WILD = { bolt: ['melt', 'boom'], meteor: ['boom'], saws: ['half'], bleed: ['drop'], duck: ['boom'], spikes: ['drop'], flame: ['melt'], corpse: ['boom'], laugh: ['boom'], potato: ['boom'], crowd: ['boom'], sender: ['head'], rope: ['drop'] };
function die(m, f, by, weapon, emit, how) {
  const credit = m.fighters[by] && by !== f.id ? by : f.hitT > 0 ? f.hitBy : -1, a = m.fighters[credit];
  const ways = typeof weapon === 'number' ? WEAPONS[weapon].deaths : WILD[weapon] ?? ['boom'];
  const e = { who: f.id, by: credit, weapon, how: how ?? ways[Math.floor(m.rng() * ways.length)], lost: f.lost, ended: f.streak };
  f.alive = false; f.deaths++; f.wait = m.back; f.act = f.ch = null; f.hp = 0; f.streak = f.multi = 0; f.giant = 0;
  if (m.mode === 'lives' && --f.lives <= 0) { f.out = true; e.out = true; }
  // Wer den König tötet, bekommt die Krone, auch aus der Ferne. Sonst bleibt sie liegen.
  if (m.crown?.by === f.id) { Object.assign(m.crown, { by: a?.alive ? a.id : -1, x: f.x, z: f.z }); if (a?.alive) emit('crown', { who: a.id }); }
  if (a) {
    a.kills++; a.streak++; a.multi = a.multiT > 0 ? a.multi + 1 : 1; a.multiT = 4.5;
    if (a.alive) { a.hp = Math.min(full(a), a.hp + .35 * full(a)); charge(a, 12.5); a.bleed = 0; }
    if (m.mode === 'ffa') a.score++;
    // Der letzte Kill zählt nur mit der besten Waffe, nicht mit Resten der vorigen
    if (m.mode === 'ladder' && (a.score < m.goal - 1 || typeof weapon !== 'number' || weapon === m.ladder[m.goal - 1])) { a.score++; e.up = true; }
    if (m.mode === 'team') m.teams[a.team]++;
    if (e.up && a.score < m.goal) { a.weapon = m.ladder[a.score]; a.cd = 0; a.act = a.ch = null; e.next = a.weapon; e.last = a.score === m.goal - 1; }
    Object.assign(e, { multi: a.multi, streak: a.streak });
    if (!m.first) { m.first = true; e.first = true; }
  }
  m.rules?.died(m, f, a, e);
  emit('kill', e);
  perk.died(m, f, a, emit); slain(m, f, a, weapon, emit); paid(a, emit);
}

function respawn(m, f, emit) {
  // Das Tor, das am weitesten von allen Gegnern entfernt ist
  const free = i => {
    const a = gateAngle(i), x = Math.sin(a) * GATE, z = Math.cos(a) * GATE;
    return Math.min(30, ...enemies(m, f).map(o => Math.hypot(o.x - x, o.z - z))) + m.rng();
  };
  const [far] = [0, 1, 2, 3].map(i => [free(i), i]).sort((a, b) => b[0] - a[0])[0].slice(1);
  Object.assign(f, fresh(), { ult: f.ult, safe: 1.6, hp: full(f) });
  if (f.pick != null && m.mode !== 'ladder') { f[f.home == null ? 'weapon' : 'home'] = f.pick; f.pick = null; }
  if (m.random && f.home == null) f.weapon = Math.floor(m.rng() * WEAPONS.length);
  if (m.rules) m.rules.respawn(m, f); else toGate(f, far, GATE);
  if (m.practice) reviveAt(f);
  emit('spawn', { who: f.id, yaw: f.yaw });
  perk.fit(m, f); if (!f.dummy) perk.born(m, f, emit);
}

// --- Trefferflächen ---
// Zielhilfe: Blickrichtung leicht auf den nächstbesten Gegner im Sichtkegel ziehen.
export function aimAt(m, f, range, cone = .14) {
  if (f.miss) return { ...skew(m, { x: Math.sin(f.yaw) * Math.cos(f.pitch), y: Math.sin(f.pitch), z: Math.cos(f.yaw) * Math.cos(f.pitch) }), target: null };
  let best = null, off = Infinity;
  // Auf der Insel zielt jeder selbst: nur Bots werden auf ihr Ziel gezogen. Gesucht wird ein Ziel nur für Fähigkeiten, die eins brauchen.
  const free = here.royale && !f.bot, cut = free ? cone > .3 : true;
  if (cut) for (const o of enemies(m, f)) {
    const d = Math.hypot(o.x - f.x, o.z - f.z);
    if (d > range + 2 || veiled(m, f, o)) continue;
    const a = Math.abs(turn(Math.atan2(o.x - f.x, o.z - f.z) - f.yaw));
    if (a < cone + .4 / Math.max(1, d) && a < off) { off = a; best = o; }
  }
  if (!best || free) return { x: Math.sin(f.yaw) * Math.cos(f.pitch), y: Math.sin(f.pitch), z: Math.cos(f.yaw) * Math.cos(f.pitch), target: best };
  const dx = best.x - f.x, dy = best.y + 1.05 * size(best) - f.y - 1.25 * size(f) - lift(f), dz = best.z - f.z, d = Math.hypot(dx, dy, dz) || 1;
  return { x: dx / d, y: dy / d, z: dz / d, target: best };
}
export function melee(m, f, o, emit, hitOnce) {
  const reach = o.range * Math.max(1, size(f)); // Geschrumpfte schlagen so weit wie sonst
  if (m.walls) hack(m, f, o, emit);
  for (const e of enemies(m, f)) {
    if (hitOnce?.[e.id]) continue;
    const dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz);
    if (d > reach + (size(e) - 1) * .4 || Math.abs(e.y - f.y) > 1.9 * Math.max(1, size(f))) continue;
    if (d > .7 && Math.abs(turn(Math.atan2(dx, dz) - f.yaw)) > o.arc) continue;
    if (behind(m, f, e, 1.2)) continue;
    if (hitOnce) hitOnce[e.id] = 1;
    if (astray(m, f)) { emit('evade', { who: e.id, by: f.id }); continue; }
    const k = (o.knock ?? 0) / (d || 1);
    hurt(m, e, o.dmg, f.id, { weapon: f.weapon, gore: o.gore, burn: o.burn, kx: dx * k, kz: dz * k, touch: attackOf(f).kind === 'melee' }, emit);
  }
}
export function blast(m, at, r, dmg, knock, by, o, emit) {
  const { x, z, y = 0 } = at; if (m.walls) shake(m, at, r, dmg, o.weapon, emit);
  for (const f of m.fighters) {
    if (!f.alive || (by === f.id && o.selfless) || (o.cover && sheltered(at, f))) continue;
    const dx = f.x - x, dz = f.z - z, d = Math.hypot(dx, dz);
    if (d > r + .3 || Math.abs(f.y - y) > r + .5 || behind(m, { x, y, z }, f, 1)) continue;
    const k = 1 - .55 * clamp(d / r), self = by === f.id ? .35 : 1, push = knock * k / (d || 1);
    hurt(m, f, dmg * k * self, by, { gore: 1, ...o, kx: dx * push, kz: dz * push, ky: (o.lift ?? knock * .6) * k }, emit);
  }
}

function stepShots(m, dt, emit) {
  const before = m.shots; m.shots = before.filter(s => {
    if (s.plane) return stepPlane(m, s, dt, emit);
    s.t += dt;
    const owner = m.fighters[s.by], steer = (o, y, v, k) => {
      const dx = o.x - s.x, dy = o.y + y - s.y, dz = o.z - s.z, d = Math.hypot(dx, dy, dz) || 1;
      s.vx += (dx / d * v - s.vx) * k; s.vy += (dy / d * v - s.vy) * k; s.vz += (dz / d * v - s.vz) * k;
      return d;
    };
    if (s.home) { // sucht den nächsten Gegner
      const far = o => Math.hypot(o.x - s.x, o.z - s.z), o = enemies(m, owner).filter(e => !s.hit[e.id] && !e.camo?.on && (s.aim === undefined || s.aim === e.id)).sort((a, b) => far(a) - far(b))[0];
      if (o) steer(o, 1, s.home, 1 - Math.exp(-(s.chain ? 16 : 5) * dt));
    } else if (s.back && s.t > s.life / 2) {
      if (!s.turned) { s.turned = true; s.hit = {}; }
      if (!owner.alive || steer(owner, 1.2, s.back, 1) < .9) return false;
    }
    if (s.again && (s.every = (s.every ?? s.again) - dt) <= 0) { s.every = s.again; s.hit = {}; }
    if (s.grow) { s.r += s.grow * dt; s.dmg += s.more * dt; } // Schneebälle
    if (s.grav) s.vy -= s.grav * dt;
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    if (s.roll) { // rollt oder läuft auf dem Boden und über niedrige Hindernisse
      const floor = s.roll + (here.arena ? BLOCKS.reduce((h, b) => b.h < 2 && Math.hypot(s.x - b.x, s.z - b.z) < b.r ? Math.max(h, b.h) : h, 0) : here.ground(s.x, s.z, s.y - s.roll + .6));
      if (s.home || s.y < floor) { s.y = floor; s.vy = 0; }
      if (s.home && !here.inside(s.x, s.z, .5)) Object.assign(s, here.clamp(s.x, s.z, .5));
    }
    for (const f of enemies(m, owner)) {
      if (s.hit[f.id] || Math.hypot(f.x - s.x, f.z - s.z) > s.r + MOVE.radius * size(f) || s.y < f.y - .15 || s.y > f.y + 2 * size(f)) continue;
      if (guarding(f, s)) { // zurück an den Absender
        emit('block', { who: f.id, by: s.by });
        Object.assign(s, { by: f.id, vx: -s.vx, vz: -s.vz, hit: {}, back: 0, home: 0, pull: false, t: 0, life: Math.min(s.life, 1.5) });
        return true;
      }
      if (s.chain) s.hit = {};
      s.hit[f.id] = 1;
      if (s.boom) { explode(m, s, emit); return false; }
      const v = Math.hypot(s.vx, s.vz) || 1;
      const hit = hurt(m, f, s.dmg, s.by, { weapon: s.weapon, gore: s.gore, far: s.aim === undefined, kx: s.vx / v * (s.knock ?? 2), kz: s.vz / v * (s.knock ?? 2), ky: s.lift, curse: s.curse, stun: s.pull ? .5 : s.stun ?? 0 }, emit);
      if (hit && s.kind === 'fin') emit('bite', { x: f.x, z: f.z });
      if (hit && s.pull && f.alive) {
        const dx = owner.x - f.x, dz = owner.z - f.z, d = Math.hypot(dx, dz) || 1, p = Math.min(24, d * 3.4);
        f.vx = dx / d * p; f.vz = dz / d * p; f.vy = 3; f.air = true; f.slide = .5;
      }
      if (s.chain && !--s.chain) return false;
      if (!s.pierce) return false;
    }
    const built = m.walls && s.kind !== 'fin' && wallHit(m, s.x, s.y, s.z);
    if (built) { // Mauern auf Zeit: der Schuss geht hinein, statt hindurch
      if (!s.plow || !s.hit['w' + built.id]) batter(m, built, s.dmg, s.weapon, emit);
      if (s.plow) s.hit['w' + built.id] = 1;
      else if (s.back) { s.t = Math.max(s.t, s.life / 2); s.vx = -s.vx; s.vz = -s.vz; }
      else if (s.bounce) { s.x -= s.vx * dt; s.z -= s.vz * dt; s.vx *= -.8; s.vz *= -.8; }
      else { s.x -= s.vx * dt; s.z -= s.vz * dt; if (s.boom) explode(m, s, emit); return false; }
    }
    const low = here.arena ? 0 : here.base(s.x, s.z), { wall, block } = here.arena ? arenaHit(s) : here.hit(s);
    if (s.bounce) {
      if (wall || block) { // an der Fläche spiegeln
        const cx = wall ? 0 : block.x, cz = wall ? 0 : block.z, d = Math.hypot(s.x - cx, s.z - cz) || 1, nx = (s.x - cx) / d, nz = (s.z - cz) / d;
        const dot = s.vx * nx + s.vz * nz;
        if (wall ? dot > 0 : dot < 0) { s.vx -= 1.8 * dot * nx; s.vz -= 1.8 * dot * nz; }
      }
      if (s.y < low + .22) { s.y = low + .22; s.vy = Math.abs(s.vy) * .62; emit('squeak', { x: s.x, z: s.z }); }
    } else if (s.home) {
      if (block && !here.arena && s.kind !== 'fin') { if (s.boom) explode(m, s, emit); return false; } // auf der Insel fliegt nichts durch Häuser
      if (s.y < low + .25) { s.y = low + .25; s.vy = Math.abs(s.vy) * .4; }
    } else if ((wall || block || s.y < low + .05) && !s.turned) {
      if (!s.back) { if (s.boom) explode(m, s, emit); return false; }
      s.t = Math.max(s.t, s.life / 2);
    }
    if (s.t < s.life) return true;
    if (s.boom) explode(m, s, emit);
    return false;
  });
  if (before.some(s => s.sock !== undefined)) for (const s of before) if (s.sock !== undefined && !m.shots.includes(s)) dropSock(m, s);
}
// Trifft ein Geschoss den Ring (wall) oder eine Säule (block)? Andere Orte liefern dasselbe über hit().
function arenaHit(s) {
  return { wall: Math.hypot(s.x, s.z) > R - .2, block: !s.plow && BLOCKS.find(b => s.y < b.h && !(s.roll && b.h < 2) && Math.hypot(s.x - b.x, s.z - b.z) < b.r) };
}
function explode(m, s, emit) {
  emit('boom', { kind: s.kind, x: s.x, y: s.y, z: s.z, r: s.boom });
  blast(m, { x: s.x, z: s.z, y: Math.max(0, s.y - 1) }, s.boom, s.dmg, 8, s.by, { weapon: s.weapon, gore: s.gore, far: true, burn: s.burn, curse: s.curse, from: s.from }, emit);
}

function stepZones(m, dt, emit) {
  m.zones = m.zones.filter(z => {
    if (z.kind === 'door') return stepDoor(m, z, dt, emit);
    if (stored(z)) return stepLarderZone(m, z, dt, emit);
    if (pitched(z)) return stepCircusZone(m, z, dt);
    if (gadgetZone(z)) return stepGadgetZone(m, z, dt, emit);
    if (perk.ours(z)) return perk.stepPerkZone(m, z, dt, emit);
    const tick = Math.floor((z.t + dt) / .2) > Math.floor(z.t / .2), owner = m.fighters[z.by], honey = z.kind === 'honey', mine = z.kind === 'mine', hole = z.kind === 'hole';
    z.t += dt;
    for (const f of enemies(m, owner)) {
      const dx = z.x - f.x, dz = z.z - f.z, d = Math.hypot(dx, dz) || 1e-6;
      if (mine) {
        if (d > 1.35 || z.t < .7 || above(f, z) > 1.2 || above(f, z) < -1.5 || untouchable(f)) continue;
        explode(m, { kind: 'gnome', x: z.x, y: (z.y ?? 0) + .4, z: z.z, boom: z.r, dmg: z.dmg, by: z.by, weapon: z.weapon, gore: 1, from: z }, emit);
        return false;
      }
      if (d > z.r || above(f, z) < -1.5) continue;
      if (honey && above(f, z) < .9 && !f.giant) f.slow = .25;
      if (hole && !untouchable(f)) { const p = 80 * dt * (1.1 - d / z.r * .5); f.vx += dx / d * p; f.vz += dz / d * p; }
      if (tick && (!hole || d < 1.8) && above(f, z) < 1.6) hurt(m, f, z.dps * .2, z.by, { weapon: z.weapon, gore: hole ? 2 : .3, burn: hole || honey ? 0 : .7, from: z }, emit);
    }
    if (z.t < z.time) return true;
    if (hole) { emit('boom', { kind: 'hole', x: z.x, y: z.y ?? 0, z: z.z, r: 3 }); blast(m, { x: z.x, y: z.y, z: z.z }, 3, 35, 9, z.by, { weapon: z.weapon, selfless: true, from: z }, emit); }
    return false;
  });
}

// Nur was Mitspieler sehen müssen. Zahlen werden fürs Netz gerundet.
export function snapshot(m) {
  const { rng, bag, wait, lastEvent, next, fits, rules, place, past, ledger, trail, delay, ...rest } = m;
  return JSON.parse(JSON.stringify(rest, (k, v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));
}
