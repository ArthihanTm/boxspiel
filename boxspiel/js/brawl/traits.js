// Eigenarten der Figuren, die mehr sind als ein Zahlenwert: Axel wächst nach, Nutmeg segelt,
// Rico klaut Ausdauer und spürt Truhen, Puff bläht sich auf. Ohne Three.js, läuft auch auf dem Server.
import { stats, REGROW, GLIDE, RICO, PUFF } from './fighters.js';
import { attackOf, groundAt, untouchable, hurt, ARMS, LEGS } from './sim.js';
import { here } from './place.js';

const gift = f => stats(f).gift;
// Was zuerst nachwächst: erst wieder laufen, dann greifen, dann sehen
const ORDER = [4, 8, 1, 2, 16, 32];

// Vor dem Zug eines Kämpfers. Meldet true, wenn er dabei stirbt.
export function tickTrait(m, f, dt, emit) {
  if (f.sting) { // Stacheln wirken einen Takt später, damit niemand mitten im eigenen Schlag umfällt
    const { dmg, by } = f.sting; f.sting = undefined;
    if (!untouchable(f)) { emit('sting', { who: f.id, by }); hurt(m, f, dmg, by, { weapon: 'spikes', gore: 0, echo: true, even: true }, emit); if (!f.alive) return true; }
  }
  if (f.puff && (f.puff -= dt) <= 0) f.puff = undefined;
  if (f.stole && (f.stole -= dt) <= 0) f.stole = undefined;
  if (gift(f) === 'regrow') {
    if (!f.lost) f.regrow = undefined;
    else if ((f.regrow = (f.regrow ?? 0) + dt) >= REGROW.every) {
      const part = ORDER.find(p => f.lost & p); f.lost &= ~part; f.regrow = undefined;
      if (f.graft?.[part] !== undefined) f.graft = { ...f.graft, [part]: undefined }; // es wächst der eigene Arm
      if (!f.lost) f.bleed = 0;
      emit('regrow', { who: f.id, part });
    }
  }
  return false;
}

// Nach einem Treffer. touch: mit der Nahkampfwaffe in der Hand getroffen, kein Geschoss und kein Strahl.
export function struckTrait(a, f, o, dmg, emit) {
  if (o.weapon === 'spikes') return; // zurückgegebener Schaden löst nichts aus, auch nicht bei einem anderen Puff
  if (gift(f) === 'puff' && f.hp > 0) {
    if (o.touch && f.puff) a.sting = { dmg: (a.sting?.dmg ?? 0) + dmg * PUFF.back, by: f.id };
    if (!f.puff) emit('puff', { who: f.id });
    f.puff = PUFF.time;
  }
  if (gift(a) === 'thief' && o.touch && !a.stole) {
    const n = Math.min(RICO.steal, f.st); if (n < 1) return;
    f.st -= n; a.st = Math.min(100, a.st + n); a.stole = RICO.every;
    emit('steal', { who: a.id, from: f.id });
  }
}

// Segeln: Springen in der Luft halten. Kostet Ausdauer, die bis zur Landung nicht zurückkommt.
// f.glide: 1 segelt, 2 Flughaut zu, aber noch in der Luft
export function gliding(f, input, dt, emit) {
  if (gift(f) !== 'glide') return false;
  if (!f.air) { f.glide = undefined; return false; }
  const can = input.glide && f.vy <= 0 && f.st > 0 && !f.ch && !f.float && !f.drop && !f.stun && !f.frozen && f.act?.kind !== 'dodge' && (f.glide === 1 || f.st >= GLIDE.open && f.y - groundAt(f.x, f.z, f.y) > .25);
  if (!can) { if (f.glide === 1) f.glide = 2; return false; }
  if (f.glide !== 1) emit('glide', { who: f.id });
  f.glide = 1; f.st = Math.max(0, f.st - GLIDE.cost * dt); f.top = f.top && f.y; // aus dem Segeln heraus gibt es keinen tiefen Sturz mehr
  return true;
}

// Truhen, die Rico durch Wände spürt: [Nummer, Abstand], nächste zuerst
export function sensed(f, chests, closed) {
  if (gift(f) !== 'thief' || !f.alive || f.chute) return [];
  return chests.map((c, i) => [i, Math.hypot(c.x - f.x, c.z - f.z, c.y - f.y)]).filter(([i, d]) => d < RICO.sense && closed(i)).sort((a, b) => a[1] - b[1]);
}

// Bots: Nutmeg springt auf dem Weg zum Gegner ab und segelt, Axel hält verstümmelt Abstand, bis etwas nachwächst
export function traitMind(m, f, input, foe, rng, skill, dt) {
  const own = gift(f);
  if (own === 'glide') {
    const high = f.air ? f.y - groundAt(f.x, f.z, f.y) : 0, d = foe ? Math.hypot(foe.x - f.x, foe.z - f.z) : 0;
    if (f.air) input.glide = f.glide === 1 ? f.st > 6 && (high > .3) : f.st > 35 && (high > 3 || d > attackOf(f).range + 1);
    else if (foe && d > attackOf(f).range + 4 && f.st > 70 && rng() < dt * 1.2 * skill) input.jump = true;
  }
  if (own === 'regrow' && foe && skill > .3 && f.regrow > REGROW.every - 2.5 && ((f.lost & ARMS) === ARMS || (f.lost & LEGS) === LEGS) && Math.hypot(foe.x - f.x, foe.z - f.z) < 5 && !here.royale) {
    const a = Math.atan2(f.x - foe.x, f.z - foe.z) - f.yaw; input.move = [-Math.sin(a), Math.cos(a)]; input.sprint = false;
  }
}
