// Wie Computergegner die vierte Waffenlieferung benutzen. Ergänzt die Eingabe, die bots.js schon gebaut hat.
import { attackOf, full } from './sim.js';
import { WEAPONS } from './weapons.js';
import { lift, taken } from './circus-skills.js';
import { here } from './place.js';

const turn = a => Math.atan2(Math.sin(a), Math.cos(a));
// So weit daneben zielt ein Bot höchstens, in Metern neben der Brust. Ein Kämpfer ist etwa einen Meter breit.
const WOBBLE = { leicht: 1.9, mittel: 1.15, schwer: .72 }; // feste Annahme, nicht zum Ausgleichen da: das machen die Werte der Waffe
export const sniper = f => WEAPONS[f.weapon].id === 'giraffe';

export function circusMind(level, L, rng) {
  let steady = 0, off = 0, up = 0, seen = -1, last = null;
  const roll = () => { const w = WOBBLE[level] ?? WOBBLE.mittel; off = (rng() - .5) * 2 * w; up = (rng() - .5) * w; };
  return function mind(m, f, foe, input, dt) {
    const id = WEAPONS[f.weapon].id, d = foe ? Math.hypot(foe.x - f.x, foe.z - f.z) : Infinity, to = foe ? Math.atan2(foe.x - f.x, foe.z - f.z) : 0;
    const go = (a, k = 1) => { const q = turn(a - input.yaw); input.move = [-Math.sin(q) * k, Math.cos(q) * k]; };
    if (id === 'giraffe') {
      input.attack = input.ability = false;
      if (foe?.id !== seen) { seen = foe?.id ?? -1; steady = 0; roll(); }
      if (f.act?.kind === 'atk' && f.act !== last && f.act.done) { last = f.act; steady = 0; roll(); } // jeder Schuss wird neu gezielt
      if (!foe || d > attackOf(f).range || here.hidden({ ...f, y: f.y + lift(f) }, foe)) { steady = 0; return; }
      const aim = to + off / Math.max(1.5, d), near = Math.abs(turn(aim - input.yaw));
      steady = near < .3 ? steady + dt : 0;
      if (level !== 'leicht' && d > (here.arena ? 7 : 14)) input.scope = true;
      if (steady > .1 + L.react * .5) { input.yaw = aim; input.pitch = Math.atan2(foe.y + 1.05 + up / 2 - f.y - 1.62 - lift(f), Math.max(1, d)); }
      input.attack = steady > .3 + L.react * 1.5;
      if (f.ult >= 100 && d > 8 && rng() < dt * L.skill) input.ult = true;
    } else if (id === 'pogo') {
      if (!foe) return;
      if (f.air) { // über den Kopf steuern und dann herunterstoßen
        if (d < 9 && d > .2) go(to, Math.min(1, d));
        input.attack = d < .9 && f.vy < 0 && f.y > foe.y + 1.9 && L.skill > .3;
      } else if (d > 1.2 && d < (f.spring ? 7 : 4.5) && rng() < dt * (1 + 5 * L.skill)) { input.jump = true; input.sprint = true; }
      if (d < 8) input.ability = rng() < dt * 1.5 * L.skill;
    } else if (id === 'piggy') {
      input.ability = d < 4 && taken(m, f) > 45 && rng() < dt * 4 * L.skill;
      input.ult = f.ult >= 100 && d < 6 && f.hp < full(f) * .7 && rng() < dt * 4 * L.skill;
    }
  };
}
