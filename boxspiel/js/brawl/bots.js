// Computergegner. Sie benutzen dieselben Eingaben wie Menschen.
import { makeRng } from '../rng.js';
import { WEAPONS } from './weapons.js';
import { attackOf, full, nearOf } from './sim.js';
import { here } from './place.js';
import { HARMLESS } from './perks.js';
import { circusMind } from './circus-bots.js';
import { gadgetMind } from './gadget-bots.js';
import { noticed } from './gadget-skills.js';
import { around } from './walls.js';
import { traitMind } from './traits.js';

export const LEVELS = {
  leicht: { label: 'Easy', turn: 3.2, miss: .34, react: .55, lazy: .5,  skill: .25, dodge: .1 },
  mittel: { label: 'Medium', turn: 5.5, miss: .18, react: .3,  lazy: .2, skill: .6,  dodge: .35 },
  schwer: { label: 'Hard', turn: 10,  miss: .06, react: .14, lazy: 0,   skill: 1,   dodge: .7 },
};
const NAMES = ['Hacksaw Hank', 'Goulash Gabby', 'Bonesaw Bill', 'Meaty Martha', 'Spleen Steve', 'Gutsy Gary', 'Liver Lottie', 'Sausage Sid',
  'Chainsaw Chad', 'Gory Gloria', 'Ribcage Rita', 'Stabby Stan', 'Tendon Ted', 'Kidney Karl', 'Brisket Bob', 'Cleaver Cleo', 'Marrow Mary', 'Femur Fred', 'Gristle Greta', 'Bloody Barb', 'Organ Olga', 'Rotten Roger', 'Tripe Trudy', 'Mincemeat Max', 'Skull Sally']; // 25, genug für Battle Royale
export function botNames(n, seed) {
  const rng = makeRng(seed), pool = [...NAMES];
  return Array.from({ length: n }, () => pool.splice(Math.floor(rng() * pool.length), 1)[0]);
}
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));

export function createBot(level, seed) {
  const L = LEVELS[level] ?? LEVELS.mittel, rng = makeRng(seed), mind = circusMind(level, L, rng), gadget = gadgetMind(level, L, rng);
  let target = -1, think = 0, side = 0, yaw = null, error = 0, rest = 0, hop = false, stuck = 0, px = 0, pz = 0, seen = null, detour = 0;
  return function bot(m, id, dt) {
    const f = m.fighters[id], input = { move: [0, 0], yaw: yaw ?? f.yaw, pitch: 0 };
    if (m.phase === 'intro') { yaw = f.yaw; input.taunt = rng() < dt * .6; return input; }
    if (!f.alive || m.phase !== 'fight') { yaw = null; target = -1; return input; }
    if (f.carry) return gadget.wriggle(m, input, dt);
    if (f.fly) return gadget.fly(m, f, input);
    yaw = f.act?.face ?? yaw ?? f.yaw;
    const all = noticed(m, f), // wer getarnt ist oder im Schaum steht, den sehen auch Bots nicht
       real = all.filter(o => !o.headless), foes = real.length ? real : all, // Kopflose sind ohnehin gleich tot
       dist = o => Math.hypot(o.x - f.x, o.z - f.z);
    if ((think -= dt) <= 0 || !foes.some(o => o.id === target)) {
      think = L.react + rng() * .8;
      const king = m.crown?.by >= 0 ? foes.find(o => o.id === m.crown.by) : null;
      const same = foes.filter(o => o.mask && dist(o) < 20); // alle gleich: irgendeiner davon
      target = (king ?? (same.length ? same[Math.floor(rng() * same.length)] : null) ?? foes.sort((a, b) => dist(a) + a.hp * .05 - dist(b) - b.hp * .05)[0])?.id ?? -1;
      side = [-1, 0, 1][Math.floor(rng() * 3)];
      error = (rng() - .5) * 2 * L.miss;
      if (rng() < L.lazy * .4) rest = .4 + rng() * .7;
      if (rng() < .12) hop = true;
    }
    rest -= dt;
    const foe = foes.find(o => o.id === target), loose = m.crown?.by === -1;
    const goal = loose ? m.crown : foe ?? { x: 0, z: 0 }; // freie Krone zuerst
    const d = dist(goal), near = loose || !foe ? 0 : nearOf(f), bearing = o => Math.atan2(o.x - f.x, o.z - f.z);
    const to = bearing(goal), delta = turn((foe && dist(foe) < (here.arena ? 14 : Math.max(14, attackOf(f).range)) ? bearing(foe) + error : to) - yaw);
    yaw += Math.sign(delta) * Math.min(Math.abs(delta), L.turn * dt);
    input.yaw = yaw;

    // Weltrichtung: heran, weg oder umkreisen, dazu Hindernisse und Gefahren meiden
    let x = 0, z = 0;
    const go = (a, k) => { x += Math.sin(a) * k; z += Math.cos(a) * k; };
    if (d > near + .25) go(to, 1); else if (d < near - 1) go(to + Math.PI, .8);
    if (foe && d < near + 3) go(to + Math.PI / 2 * side, .7);
    for (const b of here.posts) {
      const gap = dist(b) - b.r, dir = bearing(b);
      if (f.y >= b.h - .3 || gap > 1.6 || Math.abs(turn(dir - Math.atan2(x, z))) > 1.2) continue;
      if (b.h < 1.1) { if (gap < 1) hop = true; }
      else go(dir + (turn(to - dir) >= 0 ? 1.7 : -1.7), 1.8);
    }
    if (L.skill > .3) for (const s of [...m.strikes, ...m.zones]) if (s.by !== id && !HARMLESS.has(s.kind) && s.t > L.react * 2 && dist(s) < s.r + 1) {
      if (!s.cover) { go(bearing(s) + Math.PI, 2.4); continue; }
      // Vor dem Mond hinter die nächste Säule
      const b = here.posts.filter(b => b.h > 2).sort((p, q) => dist(p) - dist(q))[0];
      if (!b) { go(bearing(s) + Math.PI, 2.4); continue; }
      const a = Math.atan2(b.x - s.x, b.z - s.z), spot = { x: b.x + Math.sin(a) * 1.7, z: b.z + Math.cos(a) * 1.7 };
      if (dist(spot) > .3) go(bearing(spot), 4);
    }
    if (f.hp < .7 * full(f)) for (const s of m.zones) if ((s.kind === 'candy' || s.kind === 'limb' && f.perk === 'parts') && dist(s) < 5) go(bearing(s), 1.3);
    for (const s of m.saws) if (Math.hypot(s.x + s.vx * .25 - f.x, s.z + s.vz * .25 - f.z) < 1.9 && rng() < L.dodge) hop = true;
    if (!here.inside(f.x, f.z, 1.4)) { const q = here.arena ? { x: 0, z: 0 } : here.clamp(f.x, f.z, 3); go(Math.atan2(q.x - f.x, q.z - f.z), .6); }
    // Festgelaufen: kurz seitlich ausbrechen
    if ((stuck += dt) > .6) {
      if (Math.hypot(f.x - px, f.z - pz) < .25 && d > near + .6) { detour = .7; side = rng() < .5 ? 1 : -1; hop = true; }
      stuck = 0; px = f.x; pz = f.z;
    }
    if ((detour -= dt) > 0) go(to + Math.PI / 2 * side, 1.6);
    // Mauern auf Zeit: außen herum, im eigenen Bunker bleiben
    if (m.walls) { const way = around(m.walls, f, goal); if (m.walls.some(w => w.kind === 'fort' && w.by === id && dist(w) < 2.3)) x = z = 0; else if (way) { x = z = 0; go(bearing(way), 1.2); } }
    const n = Math.hypot(x, z);
    if (n > .1 && rest <= 0) {
      const a = turn(Math.atan2(x, z) - yaw), k = Math.min(1, n);
      input.move = [-Math.sin(a) * k, Math.cos(a) * k];
      input.sprint = d > (near < 3 ? 2.6 : 6) && f.st > (f.sprint ? 8 : 35);
    }
    if (hop) { input.jump = true; hop = false; }

    if (foe && rest <= 0) {
      const td = dist(foe), a = attackOf(f), aimed = Math.abs(turn(bearing(foe) - yaw)) < (td < 3 ? .7 : .2 + L.miss * .4);
      input.attack = aimed && td < a.range + .2;
      if (aimed && td < Math.max(4.5, Math.min(a.range, 9)) && rng() < dt * 1.6 * L.skill) input.ability = true;
      if (f.ult >= 100 && td < Math.max(5, Math.min(a.range, 9)) && rng() < dt * 2.5 * (.3 + L.skill)) input.ult = true;
      if (foe.act !== seen) { // ausholende Schläge sehen und ausweichen
        seen = foe.act;
        if (seen?.kind === 'atk' && seen.wind > .15 && td < 3.2 && rng() < L.dodge * .6) input.dodge = rng() < .5 ? -1 : 1;
      }
    }
    // Essen nur bei Hunger, verstecken nur in Not
    const own = WEAPONS[f.weapon].id;
    if (own === 'baguette') input.ability = f.hp < full(f) - 50 && rng() < dt * 2; else if (own === 'roo') input.ability = f.hp < .45 * full(f) && !!foe && dist(foe) < 5 && rng() < dt * 3 * L.skill;
    if (rest <= 0) { mind(m, f, foe, input, dt); gadget.mind(m, f, foe, input, dt); }
    traitMind(m, f, input, foe, rng, L.skill, dt);
    if (f.blind) input.attack = input.ability = input.ult = false;
    if (f.streak >= 3 && d > 9 && rng() < dt * .3) input.taunt = true;
    return input;
  };
}
