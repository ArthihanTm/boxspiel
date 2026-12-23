// Wie Computergegner die fünfte Waffenlieferung benutzen. Ergänzt die Eingabe, die bots.js schon gebaut hat.
import { attackOf, enemies, full, level } from './sim.js';
import { WEAPONS } from './weapons.js';
import { here } from './place.js';
import { BUNGEE, WASHER, noticed, socksOf } from './gadget-skills.js';
import { CLOCK, offBeat, onBeat, planeOf } from './works-skills.js';

const turn = a => Math.atan2(Math.sin(a), Math.cos(a)), gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// So weit neben die Brust steuert ein Bot sein Flugzeug höchstens, in Metern
const DRIFT = { leicht: 2.2, mittel: 1.3, schwer: .7 };

export function gadgetMind(level_, L, rng) {
  let beat = -1, keen = false, press = 0, off = 0, up = 0, flight = -1, hide = 0;
  // Am Steuer: auf den nächsten Gegner zu, vor Wänden hoch, mit Fahrgästen steigen und abladen
  function fly(m, f, input) {
    const s = planeOf(m, f); if (!s) return input;
    if (flight !== s.id) { flight = s.id; const w = DRIFT[level_] ?? DRIFT.mittel; off = (rng() - .5) * 2 * w; up = (rng() - .5) * w; }
    const riders = m.fighters.filter(e => e.carry?.id === s.id).length, big = s.kind === 'jumbo';
    const foe = noticed(m, f).filter(e => !e.carry && !e.chute && gap(e, s) < 70).sort((a, b) => gap(a, s) - gap(b, s))[0], d = foe ? gap(foe, s) : Infinity;
    input.yaw = s.yaw; input.pitch = 0;
    if (foe) { input.yaw = Math.atan2(foe.x + foe.vx * .2 - s.x, foe.z + foe.vz * .2 - s.z) + off / Math.max(2.5, d); input.pitch = Math.atan2(foe.y + 1 + up / 2 - s.y, Math.max(1, d)); }
    const v = 2.6, blocked = [1, 2].some(k => here.solid(s.x + Math.sin(s.yaw) * v * k, s.y + .1, s.z + Math.cos(s.yaw) * v * k)); if (blocked && d > 3) input.pitch = .9;
    if (big && riders && (d > 9 || s.left < 3 || riders === 3)) { // hoch hinaus, dann loslassen
      input.pitch = .8; const high = s.y - here.ground(s.x, s.z, s.y - 1); if (high > (here.arena ? 6.4 : 9) || s.left < .5) { press += 1; input.attack = press % 2 === 0; }
    }
    return input;
  }
  // Unter einem fremden Jumbo: strampeln, je geübter, desto schneller
  function wriggle(m, input, dt) { press += dt * (3 + 5 * L.skill); input.jump = Math.floor(press * 2) % 2 === 0; return input; }

  function mind(m, f, foe, input, dt) {
    const id = WEAPONS[f.weapon].id, d = foe ? gap(foe, f) : Infinity, to = foe ? Math.atan2(foe.x - f.x, foe.z - f.z) : 0, aimed = foe && Math.abs(turn(to - input.yaw)) < .3;
    const go = (p, k = 1) => { const q = turn(Math.atan2(p.x - f.x, p.z - f.z) - input.yaw); input.move = [-Math.sin(q) * k, Math.cos(q) * k]; };
    const seen = foe && !here.hidden(f, foe), chance = k => rng() < dt * k * L.skill;
    switch (id) {
      case 'bungee':
        input.ability = aimed && seen && d < BUNGEE.near - 1 && d > 2 && chance(1.6);
        if (f.ult >= 100) input.ult = enemies(m, f).some(e => gap(e, f) < BUNGEE.reach - 1 && level(e, f)) && chance(2.5);
        break;
      case 'paint':
        input.ability = false;
        if (f.camo) { // stillhalten, bis jemand in Reichweite kommt
          hide += dt; if (d > attackOf(f).range - .3 && hide < 6) { input.move = [0, 0]; input.sprint = input.jump = input.attack = input.ult = false; input.dodge = 0; }
        } else { hide = 0; if (d > (f.hitT ? 8 : 4.5) && d < 24 && f.hp < .9 * full(f) && chance(1.6)) input.ability = true; }
        break;
      case 'remote': input.ability = aimed && seen && d > 3 && d < 24 && chance(f.hp < .5 * full(f) ? .9 : .35); break;
      case 'washer': {
        const n = socksOf(f), lying = n < WASHER.socks - 1 && m.zones.filter(z => z.kind === 'sock' && z.by === f.id && gap(z, f) < (n ? 5 : 11)).sort((a, b) => gap(a, f) - gap(b, f))[0];
        if (lying && (d > 4 || !n)) go(lying);
        break;
      }
      case 'cement': {
        const gun = foe && attackOf(foe).kind !== 'melee'; input.ability = aimed && d > 5.5 && (gun || f.hp < .5 * full(f)) && chance(.8);
        if (f.ult >= 100) input.ult = d < 13 && f.hp < .7 * full(f) && chance(2.5);
        break;
      }
      case 'cuckoo': {
        const n = Math.round(m.t / CLOCK.beat); if (n !== beat) { beat = n; keen = rng() < .25 + .7 * L.skill; }
        if (input.attack && keen && !(offBeat(m.t) < CLOCK.window * .7 && onBeat(m.t))) input.attack = false;
        const then = m.trail?.[f.id]?.list[0]; input.ability = !!then && then.hp - f.hp > .25 * full(f) && f.hp < .6 * full(f) && chance(5);
        break;
      }
      case 'plane': if (!seen || d > attackOf(f).range * .8) input.attack = false; break;
    }
  }
  return { fly, wriggle, mind };
}
