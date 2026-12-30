// Bots für Battle Royale: landen, plündern, der Zone folgen. Im Nahkampf übernimmt der Arena-Bot.
import { makeRng } from '../rng.js';
import { createBot } from '../brawl/bots.js';
import { sniper } from '../brawl/circus-bots.js';
import { veiled } from '../brawl/gadget-skills.js';
import { around } from '../brawl/walls.js';
import { traitMind } from '../brawl/traits.js';
import { full, nearOf } from '../brawl/sim.js';
import { WEAPONS, RARITY } from '../brawl/weapons.js';
import { MAP, base } from './map.js';
import { ROYALE_PLACE } from './place.js';
import { ARMS } from './arms.js';
import { ITEMS, ARMOR, ROYALE, choice, outside, hotspot } from './rules.js';

// Wie weit ein Bot sich auf einen Kampf einlässt, hängt an seiner Waffe
// Geübte Schützen nutzen die Reichweite des Giraffengewehrs, andere warten, bis der Gegner nah ist.
const startOf = (f, sharp) => sharp && sniper(f) ? 60 : Math.max(8, Math.min(24, ARMS[f.weapon].atk.range * .7)), fightOf = (f, sharp) => startOf(f, sharp) + (sharp && sniper(f) ? 15 : 7);
const ORDER = Object.keys(RARITY), worth = w => (w < 0 ? -1 : ORDER.indexOf(WEAPONS[w].rarity));
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));

// Wegenetz einmal aufbereiten
const NODES = MAP.nav.nodes, LINKS = NODES.map(() => []);
for (const [a, b] of MAP.nav.links) { const d = Math.hypot(NODES[a][0] - NODES[b][0], NODES[a][1] - NODES[b][1]); LINKS[a].push([b, d]); LINKS[b].push([a, d]); }
const TILE = 16, tiles = new Map(), tile = (i, j) => i * 4096 + j;
NODES.forEach((n, i) => { const k = tile(Math.floor(n[0] / TILE), Math.floor(n[1] / TILE)); if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(i); });
const SKY = NODES.map(n => Math.abs(n[2] - base(n[0], n[1])) < .1 && ROYALE_PLACE.ground(n[0], n[1], 999) - n[2] < .1); // unter freiem Himmel
const nearest = (x, z, y, sky = false) => {
  const found = [], a = Math.floor(x / TILE), b = Math.floor(z / TILE);
  for (let ring = 1; !found.length && ring < 40; ring += 2) for (let i = a - ring; i <= a + ring; i++) for (let j = b - ring; j <= b + ring; j++) for (const k of tiles.get(tile(i, j)) ?? []) { const n = NODES[k]; if (sky && !SKY[k]) continue; const d = Math.hypot(n[0] - x, n[1] - z) + (sky ? 0 : Math.abs(n[2] - y) * 3); found.push([d, k]); }
  // Der nächste Punkt, zu dem keine Wand im Weg steht
  found.sort((p, q) => p[0] - q[0]); const at = { x, z, y };
  return (found.slice(0, sky ? 1 : 8).find(([, k]) => !ROYALE_PLACE.walled(at, { x: NODES[k][0], z: NODES[k][1], y: NODES[k][2] })) ?? found[0])?.[1] ?? -1;
};
const floor = p => p.y ?? base(p.x, p.z); // Höhe eines Ziels, ohne Angabe das Gelände
// A* von Knoten zu Knoten, Ergebnis als Liste von Punkten
export function route(from, to) {
  const goal = NODES[to], h = i => Math.hypot(NODES[i][0] - goal[0], NODES[i][1] - goal[1]);
  const g = new Map([[from, 0]]), back = new Map(), open = [[h(from), from]], done = new Set();
  // Halde: kleinster Wert steht vorn
  const push = e => { let i = open.push(e) - 1; while (i) { const p = i - 1 >> 1; if (open[p][0] <= e[0]) break; open[i] = open[p]; i = p; } open[i] = e; };
  const pop = () => { const top = open[0], e = open.pop(); if (open.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[c][0] >= e[0]) break; open[i] = open[c]; i = c; } open[i] = e; } return top; };
  while (open.length) {
    const [, at] = pop();
    if (at === to) break;
    if (done.has(at)) continue; done.add(at);
    for (const [n, d] of LINKS[at]) {
      const c = g.get(at) + d;
      if (c < (g.get(n) ?? Infinity)) { g.set(n, c); back.set(n, at); push([c + h(n), n]); }
    }
  }
  if (from !== to && !back.has(to)) return null;
  const path = [];
  for (let at = to; at !== undefined; at = back.get(at)) path.unshift({ x: NODES[at][0], z: NODES[at][1], y: NODES[at][2] });
  return path;
}

export function createRoyaleBot(level, seed) {
  const sharp = level !== 'leicht', rng = makeRng(seed), brawl = createBot(level, seed + 101);
  let plan = null, path = [], think = 0, stuck = 0, px = 0, pz = 0, hop = false, yaw = null, drop = null, engaged = false, avoid = null, calm = 0; // avoid: Ziel, an das wir gerade nicht herankommen
  // Kämpfer in der Nähe bleiben echt, alle anderen sind für den Arena-Bot nicht da
  const local = (m, f) => ({ ...m, fighters: m.fighters.map(o => (o === f || (o.alive && !o.chute && Math.hypot(o.x - f.x, o.z - f.z) < fightOf(f, sharp)) ? o : { id: o.id, team: o.team, alive: false })) });

  function want(m, f) {
    const s = m.storm, hurt = f.hp < full(f) * .8, bare = f.armor < ARMOR - 20, open = f.bag.includes(-1), low = Math.min(...f.bag.map(worth));
    const inZone = p => !(m.t < calm && Math.hypot(p.x - avoid[0], p.z - avoid[1]) < 1.5) && Math.hypot(p.x - s.x, p.z - s.z) < s.r - 4, d = p => Math.hypot(p.x - f.x, p.z - f.z);
    const foes = m.fighters.filter(o => o !== f && o.alive), crowded = p => foes.filter(o => Math.hypot(o.x - p.x, o.z - p.z) < 12).length * 25;
    if (outside(m, f) || (s.moving && Math.hypot(f.x - s.to.x, f.z - s.to.z) > s.to.r - 3)) {
      const target = s.moving ? s.to : s;
      return { kind: 'zone', x: target.x + (rng() - .5) * target.r * .6, z: target.z + (rng() - .5) * target.r * .6 };
    }
    const items = m.loot.filter(l => inZone(l) && d(l) < 34 && Math.abs(l.y - f.y) < 9 && (ITEMS[l.kind] ? f.kit[l.kind] < ITEMS[l.kind].stack && (d(l) < 14 || (ITEMS[l.kind].heal ? hurt : bare)) : l.kind === 'gun' && !f.bag.includes(l.weapon) && (open || worth(l.weapon) > low)));
    const chests = MAP.chests.map((c, i) => ({ ...c, i })).filter(c => !m.opened.includes(c.i) && inZone(c) && d(c) < 85);
    // Ein Supply Drop zieht viele an, aber nicht alle
    const crates = m.drops.filter(c => c.left < 9 && inZone(c) && d(c) < 130 && (c.id + f.id) % 3);
    const pick = [...crates.map(c => ({ kind: 'crate', c, x: c.x, z: c.z, y: c.y, cost: d(c) * .45 })), ...items.map(l => ({ kind: 'item', l, x: l.x, z: l.z, y: l.y, cost: d(l) + crowded(l) })), ...chests.map(c => ({ kind: 'chest', i: c.i, x: c.x, z: c.z, y: c.y, cost: d(c) * 1.3 + 4 + Math.abs(c.y - f.y) * 2 + crowded(c) }))].sort((a, b) => a.cost - b.cost)[0];
    if (pick) return pick;
    // Nach der Reload-Zeit lieber in Deckung warten als herumlaufen
    if (m.t > ROYALE.reload && rng() < .7) return { kind: 'hold', x: f.x, z: f.z, until: m.t + 6 + rng() * 10 };
    const pois = MAP.pois.filter(inZone);
    const p = pois.length ? pois[Math.floor(rng() * pois.length)] : s;
    return { kind: 'roam', x: p.x + (rng() - .5) * 16, z: p.z + (rng() - .5) * 16 };
  }
  function reroute(f, goal) {
    const feet = ROYALE_PLACE.ground(f.x, f.z, f.y); let a = nearest(f.x, f.z, feet);
    if (a >= 0 && feet - NODES[a][2] > 1.2 && ROYALE_PLACE.ground(f.x, f.z, 999) - feet < .1) a = nearest(f.x, f.z, 0, true); // auf einem Dach gelandet: über die Kante hinunter
    const b = nearest(goal.x, goal.z, floor(goal));
    path = (a >= 0 && b >= 0 && route(a, b)) || [];
    path.push({ x: goal.x, z: goal.z, y: floor(goal) });
    // Den ersten Knoten überspringen, wenn er hinter uns liegt
    if (path.length > 1 && Math.abs(path[0].y - feet) < .5 && Math.abs(path[1].y - feet) < .5 && !ROYALE_PLACE.walled(f, path[1]) && Math.hypot(path[1].x - f.x, path[1].z - f.z) < Math.hypot(path[1].x - path[0].x, path[1].z - path[0].z)) path.shift();
  }

  bot.peek = () => ({ plan, path });
  return bot;
  function bot(m, id, dt) {
    const f = m.fighters[id], input = { move: [0, 0], yaw: yaw ?? f.yaw, pitch: 0 };
    if (!f.alive || m.phase !== 'fight') { plan = null; path = []; drop = null; yaw = null; return input; }
    if (f.fly || f.carry) return brawl(m, id, dt); // am Steuer oder unterm Jumbo
    yaw ??= f.yaw;
    const steer = (x, z, sprint) => {
      const way = m.walls && around(m.walls, f, { x, z }); if (way) ({ x, z } = way);
      const to = Math.atan2(x - f.x, z - f.z), delta = turn(to - yaw);
      yaw += Math.sign(delta) * Math.min(Math.abs(delta), 6 * dt);
      const a = turn(to - yaw);
      input.yaw = yaw; input.move = [-Math.sin(a), Math.cos(a)]; input.sprint = sprint;
    };
    // Fallschirm: auf eine Truhe in einem Ort zusteuern
    if (f.chute) {
      if (!drop) { // eine Truhe, wo möglichst wenig andere hinfliegen
        const others = m.fighters.filter(o => o !== f && o.alive), list = MAP.chests.filter(c => Math.hypot(c.x - f.x, c.z - f.z) < 210 && Math.hypot(c.x - m.storm.x, c.z - m.storm.z) < m.storm.r - 10);
        const hot = hotspot(m.roll), score = c => (Math.hypot(c.x - hot.x, c.z - hot.z) < hot.r ? MAP.drop?.hot ?? 0 : 0) + Math.min(MAP.drop?.gap ?? 45, ...others.map(o => Math.hypot(o.x + o.vx * 3 - c.x, o.z + o.vz * 3 - c.z))) + rng() * 30 - Math.hypot(c.x - f.x, c.z - f.z) * .12;
        drop = list.map(c => [score(c), c]).sort((a, b) => b[0] - a[0])[0]?.[1] ?? { x: m.storm.x, z: m.storm.z };
        const n = NODES[nearest(drop.x, drop.z, 0, true)]; if (n) drop = { x: n[0], z: n[1] }; // vor dem Haus landen, nicht auf dem Dach
      }
      const d = Math.hypot(drop.x - f.x, drop.z - f.z);
      if (d > 2) steer(drop.x, drop.z, d < (f.y - base(f.x, f.z)) * .7); else input.yaw = yaw;
      return input;
    }
    drop = null;
    // Beste Waffe in die Hand
    const best = f.bag.reduce((b, w, i) => (worth(w) > worth(f.bag[b]) ? i : b), f.slot);
    if (best !== f.slot && !f.sip) input.slot = best;
    // Gegner nah: Arena-Bot kämpft
    const gap = Math.min(Infinity, ...m.fighters.filter(o => o !== f && o.alive && !o.chute && Math.abs(o.y - f.y) < (sharp && sniper(f) ? 14 : 4) && Math.hypot(o.x - f.x, o.z - f.z) < fightOf(f, sharp) && !veiled(m, f, o) && !ROYALE_PLACE.hidden(f, o)).map(o => Math.hypot(o.x - f.x, o.z - f.z)));
    // Angeschlagen: nur kämpfen, wenn der Gegner schon dran ist, sonst Heilung suchen
    const late = m.t > ROYALE.reload, weak = f.hp < full(f) * (late ? .55 : .35) && f.armor < 10 && gap > (late ? 3 : 4);
    // Kampf beginnt erst aus der Nähe oder wenn man getroffen wird, endet erst mit Abstand
    engaged = gap < (engaged || f.hitT > 0 ? fightOf(f, sharp) : startOf(f, sharp) * (late ? .75 : 1)) && !weak && !outside(m, f);
    if (engaged) {
      const out = brawl(local(m, f), id, dt);
      yaw = out.yaw; plan = null;
      if (out.dodge) { // Schützen rollen weg oder zur Seite, Nahkämpfer zur Seite oder schräg auf den Gegner zu
        const side = out.dodge, back = nearOf(f) > 5;
        out.move = [[side, 0], back ? [side, -1] : [side, 1], back ? [0, -1] : [side, 0]][Math.floor(rng() * 3)];
      }
      if (input.slot !== undefined) out.slot = input.slot;
      return out;
    }
    // Durchatmen: heilen, Schild anlegen
    if (!f.sip && !f.want && input.slot === undefined) { if (f.hp < full(f) * .8 && choice(f, 0)) input.slot = 3; else if (f.armor < ARMOR - 20 && choice(f, 1)) input.slot = 4; }
    if ((think -= dt) <= 0 || !plan) { think = 1.5 + rng(); const next = plan?.kind === 'hold' && m.t < plan.until && !outside(m, f) ? plan : want(m, f); if (!plan || next.kind !== plan.kind || Math.hypot(next.x - plan.x, next.z - plan.z) > 3) { plan = next; reroute(f, plan); } }
    while (path.length > 1 && Math.hypot(path[0].x - f.x, path[0].z - f.z) < (Math.abs(path[0].y - f.y) > .4 ? .7 : 1.1) && Math.abs(path[0].y - f.y) < 1.2) path.shift();
    const wp = path[0] ?? plan, d = Math.hypot(plan.x - f.x, plan.z - f.z) + (Math.abs(floor(plan) - f.y) > 1.5 ? 20 : 0);
    if (plan.kind === 'chest' && d < ROYALE.reach * .8) { input.use = rng() < .5; input.yaw = yaw; if (m.opened.includes(plan.i)) plan = null; }
    else if (plan.kind === 'crate' && d < ROYALE.reach) { input.yaw = yaw; input.use = !plan.c.left && rng() < .5; if (!m.drops.includes(plan.c)) plan = null; }
    else if (plan.kind === 'item' && d < 1.2) {
      // Beim Tauschen fliegt die schwächste Waffe raus, nicht die in der Hand
      if (plan.l.kind === 'gun' && !f.bag.includes(-1)) { const weak = f.bag.reduce((b, w, i) => (worth(w) < worth(f.bag[b]) ? i : b), 0); if (weak !== f.slot) { input.slot = weak; return input; } delete input.slot; }
      input.use = rng() < .5; if (!m.loot.includes(plan.l)) plan = null; }
    else if (plan.kind === 'hold') { input.yaw = yaw += dt * .8; if (m.t > plan.until) plan = null; }
    else if (plan.kind !== 'chest' && plan.kind !== 'item' && plan.kind !== 'crate' && d < 3) plan = null;
    else steer(wp.x, wp.z, d > 6 && f.st > (f.sprint ? 8 : 40));
    // Festgelaufen: springen, dann neuen Weg suchen
    if ((stuck += dt) > .8) {
      if (Math.hypot(f.x - px, f.z - pz) < .4 && plan && !(plan.kind === 'crate' && d < ROYALE.reach)) { hop = true; if (rng() < .4) { if (plan.kind !== 'zone') { avoid = [plan.x, plan.z]; calm = m.t + 25; } plan = null; path = []; think = 0; } }
      stuck = 0; px = f.x; pz = f.z;
    }
    if (hop) { input.jump = true; hop = false; }
    traitMind(m, f, input, null, rng, 1, dt);
    return input;
  }
}
