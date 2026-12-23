// Angriffe, Fähigkeiten und Ultimates der zweiten Waffenlieferung, dazu Flüche wie Blindheit oder Furcht.
import { here } from './place.js';
import { WEAPONS } from './weapons.js';
import { aimAt, blast, crowd, enemies, groundAt, hurt, level, melee, powerOf, put, sever, untouchable, SPIN, R, BLOCKS, full } from './sim.js';
import { astray } from './larder-skills.js';
import { ahead, cast, channel, onTarget, rotate, shoot, shot, wave } from './skills.js';

const idOf = f => WEAPONS[f.weapon].id, gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));
// Punkt bis kurz vor den Rand des Kampfplatzes zurückholen
const inside = (x, z, margin = 1) => here.clamp(x, z, margin);

// --- Flüche: laufen von selbst ab und stehen nur im Zustand, solange sie wirken ---
export const CURSES = ['blind', 'root', 'fear', 'dizzy', 'float', 'pain', 'frozen', 'miss', 'small', 'mute', 'stuck'];
export function curse(f, list, by, emit) {
  if (f.giant) return;
  for (const [kind, time] of Object.entries(list)) {
    f[kind] = Math.max(f[kind] ?? 0, time);
    if (kind === 'fear') f.fearBy = by;
    if (kind === 'float') { f.vy = 1.7; f.air = true; }
    emit('curse', { who: f.id, by, kind });
  }
}
export function stepCurses(f, dt) {
  for (const k of CURSES) if (f[k] && (f[k] -= dt) <= 0) f[k] = undefined;
  if (f.mark && (f.mark.t -= dt) <= 0) f.mark = undefined;
}
// Flüche verändern die Eingabe
export function bewitched(m, f, input) {
  if (f.mute) input = { ...input, ability: false, ult: false, scope: false };
  if (f.stuck) input = { ...input, jump: false, dodge: 0 }; // im Beton: gehen ja, springen und rollen nein
  let [side, fore] = input.move;
  if (f.dizzy) { side = -side; fore = -fore; }
  if (f.float) { side *= .15; fore *= .15; }
  if (f.frozen) return { ...input, move: [0, 0], jump: false, dodge: 0, attack: false, ability: false, ult: false, taunt: false, sprint: false };
  if (f.root) return { ...input, move: [0, 0], jump: false, dodge: 0 };
  if (f.fear) {
    const o = m.fighters[f.fearBy], a = turn((o ? Math.atan2(f.x - o.x, f.z - o.z) : 0) - f.yaw);
    return { ...input, move: [-Math.sin(a), Math.cos(a)], attack: false, ability: false, ult: false };
  }
  return f.dizzy || f.float ? { ...input, move: [side, fore] } : input;
}

// Säulen schützen vor dem Mond
export const sheltered = (at, f) => here.shelter(at, f);

// --- Normale Angriffe. Gibt zurück, ob die Waffe hier zu Hause ist. ---
export function fireNew(m, f, a, emit) {
  switch (idOf(f)) {
    case 'stapler': {
      const d = aimAt(m, f, a.range);
      for (let i = 0; i < 3; i++) shot(m, f, rotate(d, (i - 1) * .03 + (m.rng() - .5) * .03, (m.rng() - .5) * .03), a.range, a.dmg, emit);
      return true;
    }
    case 'bowling': shoot(m, f, 'ball', aimAt(m, f, a.range), { speed: 15, dmg: a.dmg, grav: 14, life: 1.3, r: .5, roll: .42, gore: a.gore, pierce: true, knock: 7 }); return true;
    case 'shark': { const s = Math.sin(f.yaw), c = Math.cos(f.yaw); f.vx += s * 6; f.vz += c * 6; f.slide = Math.max(f.slide, .15); melee(m, f, a, emit); return true; }
    case 'trident': {
      const hit = {}; melee(m, f, a, emit, hit);
      const z = m.zones.find(z => z.kind === 'door' && z.by === f.id);
      if (z) for (const [near, far] of [[{ x: z.x, z: z.z }, { x: z.x2, z: z.z2 }], [{ x: z.x2, z: z.z2 }, { x: z.x, z: z.z }]]) {
        if (gap(f, near) > 3.2) continue;
        for (const e of enemies(m, f)) if (!hit[e.id] && gap(e, far) < 2.8) { hit[e.id] = 1; hurt(m, e, a.dmg, f.id, { weapon: f.weapon, gore: a.gore, touch: true }, emit); }
      }
      return true;
    }
    case 'voodoo': { // wer anvisiert wird, hängt an der Puppe. Danach trifft jeder Stich aus jeder Entfernung.
      const seen = aimAt(m, f, a.range).target, old = f.mark && m.fighters[f.mark.id], e = seen ?? (old?.alive ? old : null);
      if (!e || astray(m, f)) return true;
      const fresh = f.mark?.id !== e.id;
      f.mark = { id: e.id, t: 5 };
      emit('stab', { who: f.id, to: e.id });
      hurt(m, e, a.dmg * (fresh ? .5 : 1), f.id, { weapon: f.weapon, gore: a.gore, far: true }, emit);
      return true;
    }
  }
  return false;
}

export function abilityNew(m, f, emit) {
  switch (idOf(f)) {
    case 'plunger': shoot(m, f, 'plunger', aimAt(m, f, 13), { speed: 23, dmg: 26, life: .6, r: .4, gore: .3, curse: { blind: 2.2 } }); cast(f, .35); break;
    case 'stapler': shoot(m, f, 'staple', aimAt(m, f, 16), { speed: 27, dmg: 28, life: .7, r: .35, gore: .5, curse: { root: 1.7 } }); cast(f, .35); break;
    case 'goose': cast(f, .45); emit('boom', { kind: 'wave', x: f.x, y: f.y + .5, z: f.z, r: 5.5 }); blast(m, f, 5.5, 20, 3, f.id, { weapon: f.weapon, selfless: true, gore: .3, lift: 0, curse: { fear: 1.5 } }, emit); break;
    case 'mower': channel(f, 'rush', 1.1, { speed: 16.5, every: .1, dmg: 17, dir: f.yaw }); break;
    case 'bowling': shoot(m, f, 'ball', aimAt(m, f, 16), { speed: 13, dmg: 50, life: 2.4, r: .5, roll: .42, gore: .5, pierce: true, knock: 7, home: 13, again: .9 }); cast(f, .4); break;
    case 'shark': shoot(m, f, 'fin', aimAt(m, f, 16), { speed: 8, dmg: 58, life: 2.8, r: .7, roll: .12, gore: 1.4, home: 9.5, lift: 8, knock: 1 }); cast(f, .4); break;
    case 'trident': {
      const { target } = aimAt(m, f, 15, .5), a = ahead(f, 2.2), far = target ? inside(target.x + Math.sin(f.yaw) * 1.7, target.z + Math.cos(f.yaw) * 1.7) : ahead(f, 11);
      m.zones = m.zones.filter(z => z.kind !== 'door' || z.by !== f.id);
      put(m, 'zones', { kind: 'door', by: f.id, weapon: f.weapon, ...a, x2: far.x, z2: far.z, r: .9, t: 0, time: 8, rest: .25, ...(here.arena ? {} : { y2: groundAt(far.x, far.z, (target ?? f).y + .6) }) });
      emit('boom', { kind: 'float', ...far, y: here.arena ? 0 : groundAt(far.x, far.z, (target ?? f).y + .6), r: 2.6 });
      blast(m, here.arena ? far : { ...far, y: groundAt(far.x, far.z, (target ?? f).y + .6) }, 2.6, 34, 5, f.id, { weapon: f.weapon, selfless: true, gore: .6 }, emit); cast(f, .35); break;
    }
    case 'voodoo': {
      const e = aimAt(m, f, 18, .4).target ?? m.fighters[f.mark?.id]; cast(f, .4);
      if (e?.alive) { f.mark = { id: e.id, t: 5 }; emit('stab', { who: f.id, to: e.id }); hurt(m, e, 24, f.id, { weapon: f.weapon, gore: .3, far: true, curse: { dizzy: 2.2 } }, emit); }
      break;
    }
    case 'scythe': {
      const e = aimAt(m, f, 16, .5).target, from = { x: f.x, z: f.z }, to = e ? inside(e.x - Math.sin(e.yaw) * 1.5, e.z - Math.cos(e.yaw) * 1.5) : ahead(f, 6);
      Object.assign(f, to, { vx: 0, vz: 0, safe: .25 }); f.y = !here.arena ? groundAt(f.x, f.z, (e ?? f).y + .8) : Math.max(groundAt(f.x, f.z, 9) > 2 ? 0 : groundAt(f.x, f.z, 9), e ? Math.min(e.y, 3) : 0);
      if (e) f.yaw = Math.atan2(e.x - f.x, e.z - f.z);
      cast(f, .35); f.act.face = f.yaw; // Bots drehen sich sofort mit
      emit('blink', { who: f.id, ...from, yaw: f.yaw });
      melee(m, f, { range: 2.7, arc: 1.6, dmg: 34, knock: 1, gore: 1.4 }, emit); break;
    }
    case 'moon': cast(f, .4); emit('boom', { kind: 'float', x: f.x, y: f.y, z: f.z, r: 8 }); blast(m, f, 8, 24, 0, f.id, { weapon: f.weapon, selfless: true, gore: .2, curse: { float: 2.5 } }, emit); break;
    default: return false;
  }
  return true;
}

export function ultimateNew(m, f, emit) {
  switch (idOf(f)) {
    case 'plunger': channel(f, 'clog', 1.3); break;
    case 'stapler':
      f.hp = full(f); f.lost = 0; f.bleed = f.burn = 0; emit('mend', { who: f.id });
      channel(f, 'staples', 1.8); break;
    case 'goose': shoot(m, f, 'goose', aimAt(m, f, 16), { speed: 8, dmg: 24, life: 6, r: .6, roll: .45, gore: 1.3, home: 10, pierce: true, again: .55, knock: 2 }); cast(f, .4); break;
    case 'mower': channel(f, 'mulch', 3); break;
    case 'bowling': shoot(m, f, 'bigball', aimAt(m, f, 18), { speed: 15, dmg: 150, life: 2.6, r: 1.9, roll: 1.8, grav: 14, gore: .5, pierce: true, plow: true, knock: 9 }); cast(f, .6); break;
    case 'shark': for (const a of [-1.2, 0, 1.2]) shoot(m, f, 'fin', rotate(aimAt(m, f, 16), a), { speed: 9, dmg: 34, life: 5, r: .7, roll: .12, gore: 1.5, home: 10.5, pierce: true, again: .9, lift: 6, knock: 1 }); cast(f, .5); break;
    case 'trident':
      for (const e of crowd(m, f)) if (!untouchable(e)) {
        Object.assign(e, { y: here.arena ? 11 : e.y + 11, vx: 0, vz: 0, vy: -1, air: true, act: null, ch: null, drop: { by: f.id, weapon: f.weapon } });
        emit('curse', { who: e.id, by: f.id, kind: 'drop' });
      }
      cast(f, .5); break;
    case 'voodoo': f.pain = 3.1; channel(f, 'ritual', 3.1); break; // acht Stiche, nur der Tod bricht ab
    case 'scythe': channel(f, 'harvest', 1.3); break;
    case 'moon': put(m, 'strikes', { kind: 'moon', ...onTarget(m, f, 18, 8), r: 13, t: 0, time: 2.2, dmg: 200, cover: true, by: f.id, weapon: f.weapon }); cast(f, .6); break;
    default: return false;
  }
  return true;
}

export function channelNew(m, f, c, pulse, dt, emit) {
  switch (c.kind) {
    case 'clog': if (pulse(.42)) {
      emit('boom', { kind: 'wave', x: f.x, y: f.y, z: f.z, r: 6.5 });
      for (const e of enemies(m, f)) {
        const dx = f.x - e.x, dz = f.z - e.z, d = Math.hypot(dx, dz) || 1;
        if (d > 6.5 || !level(e, f) || !hurt(m, e, 34, f.id, { weapon: f.weapon, gore: 0, kx: dx / d * 7, kz: dz / d * 7, ky: 2.5 }, emit)) continue;
        if (e.alive) sever(m, e, emit, f.id);
      }
    } break;
    case 'staples': if (pulse(.16)) for (let i = 0; i < 9; i++) {
      const a = i / 9 * SPIN + c.t * 2.1;
      shoot(m, f, 'staple', { x: Math.sin(a), y: 0, z: Math.cos(a) }, { speed: 20, dmg: 17, life: .4, r: .25, gore: .5 });
    } break;
    case 'mulch':
      for (const e of enemies(m, f)) { // vorne einsaugen
        const dx = f.x - e.x, dz = f.z - e.z, d = Math.hypot(dx, dz) || 1;
        if (d < 8 && d > 1.4 && level(e, f) && Math.abs(turn(Math.atan2(-dx, -dz) - f.yaw)) < .9) { e.vx += dx / d * 62 * dt; e.vz += dz / d * 62 * dt; }
      }
      if (pulse(.1)) { melee(m, f, { range: 2.1, arc: 1, dmg: 9, knock: 0, gore: 1.6 }, emit); shoot(m, f, 'meat', rotate(aimAt(m, f, 16, .1), (m.rng() - .5) * .28, (m.rng() - .5) * .12), { speed: 24, dmg: 11, life: .6, r: .22, gore: .9 }); }
      break;
    case 'ritual': if (pulse(.4)) for (const e of crowd(m, f)) { emit('stab', { who: f.id, to: e.id }); hurt(m, e, 10 / powerOf(m, f.weapon), f.id, { weapon: f.weapon, gore: 0, far: true, even: true }, emit); } break; // genau 10 je Stich, ohne Abtrennen, sonst kämen Blutungen dazu
    case 'harvest': if (pulse(.9)) {
      emit('reap', { who: f.id, r: 7.5 });
      for (const e of enemies(m, f)) if (gap(e, f) < 7.5 && level(e, f)) { const low = e.hp < full(e) / 2; hurt(m, e, low ? 999 : 54, f.id, { weapon: f.weapon, gore: 1.2, how: low ? 'head' : undefined }, emit); }
    } break;
  }
}

// Wer durch eine Tür des Dreizacks geht, kommt aus der anderen heraus. Nur der Besitzer darf.
export function stepDoor(m, z, dt, emit) {
  const f = m.fighters[z.by]; z.t += dt;
  if (!f.alive || z.t >= z.time) return false;
  if ((z.rest -= dt) > 0) return true;
  for (const [a, b] of [[[z.x, z.z, z.y ?? 0], [z.x2, z.z2, z.y2 ?? 0]], [[z.x2, z.z2, z.y2 ?? 0], [z.x, z.z, z.y ?? 0]]]) {
    if (Math.hypot(f.x - a[0], f.z - a[1]) > z.r || Math.abs(f.y - a[2]) > 2) continue;
    emit('blink', { who: f.id, x: f.x, z: f.z });
    Object.assign(f, inside(b[0] + Math.sin(f.yaw) * 1.1, b[1] + Math.cos(f.yaw) * 1.1)); f.y = here.arena ? Math.max(f.y, groundAt(f.x, f.z, 1)) : groundAt(f.x, f.z, b[2] + .8); z.rest = .8;
    break;
  }
  return true;
}
// Aufprall nach dem falschen Ausgang
export function crash(m, f, emit) {
  const { by, weapon, dmg = 120 } = f.drop; f.drop = undefined;
  emit('boom', { kind: 'wave', x: f.x, y: f.y, z: f.z, r: 2 });
  hurt(m, f, dmg, by, { weapon, gore: 1.2 }, emit);
}
// Geteilter Schmerz: was der Puppenspieler abbekommt, spüren alle Gegner
export function share(m, f, dmg, emit) {
  for (const e of crowd(m, f)) hurt(m, e, dmg, f.id, { weapon: f.weapon, gore: .5, far: true, echo: true }, emit);
}
