// Vierte Waffenlieferung: Giraffengewehr, Pogostab und Sparschwein.
import { here } from './place.js';
import { WEAPONS } from './weapons.js';
import { BASE } from './fighters.js';
import { above, aimAt, enemies, hurt, melee, powerOf, put, size, untouchable, wound } from './sim.js';
import { cast, rotate, shot } from './skills.js';

const idOf = f => WEAPONS[f.weapon].id;
export const NECK = { royale: 15, arena: 5, time: 6, speed: 24 }; // Meter, Sekunden, Meter je Sekunde
export const POGO = { jump: 1.3, steps: [1.38, 1.66, 1.92], time: 12, head: 7.8, base: 22, fall: 11, cap: 110 };
export const CASTLE = { r: 8, time: 5, hop: 8.4 };
export const PIG = { step: .1, most: 6, hold: 5, look: 5, cash: 90, within: 3, tab: 6, pay: 6 };

// --- Giraffengewehr ---
// Schaden wächst mit der Entfernung, umgekehrt zu allen anderen Strahlen: close ist der Anteil direkt davor, peak die Meter bis zum vollen Schaden
export const rising = a => d => a.dmg * (a.close + (1 - a.close) * Math.min(1, d / a.peak));
export const CAP = BASE - 1; // so viel kostet ein Schuss höchstens, egal was ihn verstärkt
// Um wie viel Kamera und Schüsse über dem Körper liegen
export const lift = f => f.neck ? f.neck.h : 0;
export const holds = f => !!WEAPONS[f.weapon].abi.hold;
// Zielfernrohr: gilt, solange die Taste gehalten wird. Rollen, Betäubung und Waffenwechsel beenden es, bis man neu drückt.
export function aimDown(f, input, free) {
  if (!input.scope) { f.scope = f.latch = undefined; return; }
  if (!holds(f) || !free || f.act?.kind === 'dodge') { if (f.scope) f.latch = true; f.scope = undefined; return; }
  f.scope = f.latch ? undefined : true;
}
// Freie Höhe über dem Kopf: unter einem Dach streckt sich der Hals nur bis zur Decke
function headroom(f) {
  const most = here.arena ? NECK.arena : NECK.royale;
  for (let h = .4; h <= most; h += .4) if (here.solid(f.x, f.y + 1.62 + h, f.z)) return Math.max(0, h - .6);
  return most;
}

// --- Angriffe ---
export function fireCircus(m, f, a, emit) {
  switch (idOf(f)) {
    case 'giraffe': {
      // Bots zielen hier selbst (circus-bots.js), sonst träfe jeder ihrer Schüsse
      const cp = Math.cos(f.pitch), eye = { x: Math.sin(f.yaw) * cp, y: Math.sin(f.pitch), z: Math.cos(f.yaw) * cp }, d = f.bot || f.miss ? (f.miss ? aimAt(m, f, a.range) : eye) : aimAt(m, f, a.range, f.scope ? .03 : .1);
      const wide = f.scope ? 0 : a.spread;
      shot(m, f, wide ? rotate(d, (m.rng() - .5) * wide, (m.rng() - .5) * wide * .5) : d, a.range, rising(a), emit, 0, { cap: CAP, pure: true }); // pure: auch Nahkämpfer bekommen den vollen Schaden ab
      return true;
    }
    case 'pogo':
      if (f.air && f.vy < 1) { f.vy = Math.min(f.vy, -13); return true; } // in der Luft: steil nach unten
      melee(m, f, a, emit); return true;
    case 'piggy': {
      let hit = false; const n = f.pig ?? 0, bonus = f.cash ? f.cash.n / powerOf(m, f.weapon) : 0;
      melee(m, f, { ...a, dmg: a.dmg * (1 + PIG.step * n) + bonus }, (type, e) => { if (type === 'hit' && e.by === f.id && e.who !== f.id) hit = true; emit(type, e); });
      if (hit) { f.pig = Math.min(PIG.most, n + 1); f.pigT = PIG.hold; if (f.cash) { f.cash = undefined; emit('coins', { who: f.id }); } else emit('clink', { who: f.id, n: f.pig }); }
      else { f.pig = f.pigT = undefined; }
      return true;
    }
  }
  return false;
}

export function abilityCircus(m, f, emit) {
  switch (idOf(f)) {
    case 'pogo': f.spring = { n: 0, t: POGO.time }; cast(f, .2); break;
    case 'piggy': f.cash = { n: Math.round(Math.min(PIG.cash, taken(m, f))), t: PIG.within }; cast(f, .2); emit('cash', { who: f.id, n: f.cash.n }); break;
    default: return false;
  }
  return true;
}

export function ultimateCircus(m, f, emit) {
  switch (idOf(f)) {
    case 'giraffe': f.neck = { t: NECK.time, h: 0 }; cast(f, .3); break;
    case 'pogo': put(m, 'zones', { kind: 'castle', by: f.id, weapon: f.weapon, x: f.x, z: f.z, r: CASTLE.r, t: 0, time: CASTLE.time }); cast(f, .3); break;
    case 'piggy': f.tab = { t: PIG.tab, owed: f.tab?.owed ?? [] }; cast(f, .3); break; // alte Schulden bleiben stehen
    default: return false;
  }
  return true;
}

// --- Pogostab ---
// Absprunggeschwindigkeit. Mit Big Bounce springt man dreimal, jedes Mal höher.
export function spring(f, v) {
  if (idOf(f) !== 'pogo') return v;
  if (!f.spring) return v * POGO.jump;
  const k = POGO.steps[f.spring.n++]; if (f.spring.n >= POGO.steps.length) f.spring = undefined;
  return v * POGO.jump * k;
}
export const stompDamage = drop => Math.min(POGO.cap, POGO.base + POGO.fall * Math.max(0, drop));
// Fallend auf einen Kopf: Schaden nach Fallhöhe, danach geht es wieder nach oben
export function stomp(m, f, emit) {
  if (idOf(f) !== 'pogo') return;
  if (!f.air) { f.top = undefined; return; }
  f.top = Math.max(f.top ?? f.y, f.y);
  if (f.vy >= 0 || m.phase !== 'fight') return;
  for (const e of enemies(m, f)) {
    const h = f.y - e.y, k = size(e);
    if (h > 2.05 * k || h < .95 * k || f.vy >= e.vy || Math.hypot(e.x - f.x, e.z - f.z) > .75 + .4 * k) continue;
    const drop = f.top - e.y; f.vy = POGO.head; f.top = f.y; if (f.act?.kind === 'atk') f.act = null;
    emit('stomp', { who: e.id, by: f.id });
    hurt(m, e, stompDamage(drop), f.id, { weapon: f.weapon, gore: .5, stun: .2, how: 'squash' }, emit);
    return;
  }
}
// Auf der Hüpfburg federt jede Landung sofort wieder hoch
export function hop(f, emit) {
  if (!f.bouncy || f.air) return;
  f.vy = CASTLE.hop; f.air = true; emit('boing', { who: f.id });
}

// --- Sparschwein ---
// Wie viel f in den letzten Sekunden eingesteckt hat. Steht am Kampf statt am Kämpfer, weil es niemand sehen muss.
export function note(m, f, dmg) {
  if (!(dmg > 0) || idOf(f) !== 'piggy') return;
  const all = (m.ledger ??= {})[f.id] ??= { life: f.deaths, list: [] };
  if (all.life !== f.deaths) { all.life = f.deaths; all.list = []; }
  const last = all.list.at(-1); if (last && m.t - last[0] < .1) last[1] += dmg; else all.list.push([m.t, dmg]);
  while (all.list[0][0] < m.t - PIG.look) all.list.shift();
}
export function taken(m, f) {
  const all = m.ledger?.[f.id]; if (!all || all.life !== f.deaths) return 0;
  return all.list.reduce((n, [t, d]) => n + (t >= m.t - PIG.look ? d : 0), 0);
}
// Pay Later: Schaden wird angeschrieben statt abgezogen. Zone und Versorgungskiste geben keinen Kredit.
export function borrow(f, dmg, by, weapon) {
  if (!(f.tab?.t > 0) || weapon === 'zone' || weapon === 'supply') return false;
  const same = f.tab.owed.find(o => o.by === by && o.weapon === weapon);
  if (same) same.n += dmg; else f.tab.owed.push({ by, weapon, n: dmg });
  return true;
}
// Abzahlen in gleichen Raten, das Älteste zuerst. Wer den Schaden gemacht hat, bekommt auch den Kill.
function repay(m, f, dt, emit) {
  const tab = f.tab;
  if (tab.t > 0) { if ((tab.t -= dt) > 0) return; tab.rate = tab.owed.reduce((n, o) => n + o.n, 0) / PIG.pay; }
  let due = tab.rate * dt;
  while (due > 1e-6 && tab.owed.length && f.alive) {
    const o = tab.owed[0], n = Math.min(o.n, due), hp = f.hp; due -= n; o.n -= n; if (o.n <= 1e-6) tab.owed.shift();
    wound(m, f, n, o.by, o.weapon, emit, true);
    tab.sum = (tab.sum ?? 0) + Math.max(0, hp - f.hp); if (tab.sum >= 4) { emit('dot', { who: f.id, by: o.by, dmg: Math.round(tab.sum), kind: 'debt' }); tab.sum = 0; }
  }
  if (!tab.owed.length) f.tab = undefined;
}
// Ein eigener Kill tilgt alles, was noch offen ist
export function paid(a, emit) { if (a?.alive && a.tab?.owed.length) { a.tab.owed = []; emit('paid', { who: a.id }); } }

// --- Jeder Schritt eines lebenden Kämpfers. Gibt true zurück, wenn er dabei stirbt. ---
export function tickCircus(m, f, dt, emit) {
  if (f.bouncy && (f.bouncy -= dt) <= 0) f.bouncy = undefined;
  const id = idOf(f);
  if (f.neck) {
    const n = f.neck; n.t -= dt;
    if (n.t <= 0 && n.h <= 0 || id !== 'giraffe') f.neck = undefined;
    else { const to = n.t > 0 ? headroom(f) : 0; n.h = to < n.h && n.t > 0 ? to : n.h + Math.max(-NECK.speed * dt, Math.min(NECK.speed * dt, to - n.h)); }
  }
  if (f.scope && id !== 'giraffe') { f.scope = undefined; f.latch = true; }
  if (f.spring && ((f.spring.t -= dt) <= 0 || id !== 'pogo')) f.spring = undefined;
  if (f.pig && ((f.pigT -= dt) <= 0 || id !== 'piggy')) f.pig = f.pigT = undefined;
  if (f.cash && ((f.cash.t -= dt) <= 0 || id !== 'piggy')) f.cash = undefined;
  if (f.tab) repay(m, f, dt, emit);
  return !f.alive;
}

// --- Am Boden ---
export const pitched = z => z.kind === 'castle';
export function stepCircusZone(m, z, dt) {
  z.t += dt;
  for (const e of enemies(m, m.fighters[z.by])) {
    const h = above(e, z); if (Math.hypot(e.x - z.x, e.z - z.z) > z.r || h < -1.5 || h > 9 || untouchable(e) || e.giant) continue;
    e.bouncy = .3;
  }
  return z.t < z.time;
}
