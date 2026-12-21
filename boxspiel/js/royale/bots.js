// Bots für Battle Royale: landen, plündern, der Zone folgen. Im Nahkampf übernimmt der Arena-Bot.
import { makeRng } from '../rng.js';
import { createBot } from '../brawl/bots.js';
import { full } from '../brawl/sim.js';
import { WEAPONS, RARITY } from '../brawl/weapons.js';
import { MAP } from './map.js';
import { ITEMS, ARMOR, ROYALE, outside } from './rules.js';

const FIGHT = 14, START = 8, ORDER = Object.keys(RARITY), worth = w => (w < 0 ? -1 : ORDER.indexOf(WEAPONS[w].rarity));
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));

// Wegenetz einmal aufbereiten
const NODES = MAP.nav.nodes, LINKS = NODES.map(() => []);
for (const [a, b] of MAP.nav.links) { const d = Math.hypot(NODES[a][0] - NODES[b][0], NODES[a][1] - NODES[b][1]); LINKS[a].push([b, d]); LINKS[b].push([a, d]); }
const nearest = (x, z, y = 0) => {
  let best = -1, bd = Infinity;
  for (let i = 0; i < NODES.length; i++) { const n = NODES[i], d = Math.hypot(n[0] - x, n[1] - z) + Math.abs(n[2] - y) * 3; if (d < bd) { bd = d; best = i; } }
  return best;
};
// A* von Knoten zu Knoten, Ergebnis als Liste von Punkten
export function route(from, to) {
  const goal = NODES[to], h = i => Math.hypot(NODES[i][0] - goal[0], NODES[i][1] - goal[1]);
  const g = new Map([[from, 0]]), back = new Map(), open = [[h(from), from]], done = new Set();
  while (open.length) {
    let k = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i;
    const [, at] = open.splice(k, 1)[0];
    if (at === to) break;
    if (done.has(at)) continue; done.add(at);
    for (const [n, d] of LINKS[at]) {
      const c = g.get(at) + d;
      if (c < (g.get(n) ?? Infinity)) { g.set(n, c); back.set(n, at); open.push([c + h(n), n]); }
    }
  }
  if (from !== to && !back.has(to)) return null;
  const path = [];
  for (let at = to; at !== undefined; at = back.get(at)) path.unshift({ x: NODES[at][0], z: NODES[at][1], y: NODES[at][2] });
  return path;
}

export function createRoyaleBot(level, seed) {
  const rng = makeRng(seed), brawl = createBot(level, seed + 101);
  let plan = null, path = [], think = 0, stuck = 0, px = 0, pz = 0, hop = false, yaw = null, drop = null, engaged = false;
  // Kämpfer in der Nähe bleiben echt, alle anderen sind für den Arena-Bot nicht da
  const local = (m, f) => ({ ...m, fighters: m.fighters.map(o => (o === f || (o.alive && !o.chute && Math.hypot(o.x - f.x, o.z - f.z) < FIGHT) ? o : { id: o.id, team: o.team, alive: false })) });

  function want(m, f) {
    const s = m.storm, hurt = f.hp < full(f) * .8, bare = f.armor < ARMOR - 20, open = f.bag.includes(-1), low = Math.min(...f.bag.map(worth));
    const inZone = p => Math.hypot(p.x - s.x, p.z - s.z) < s.r - 4, d = p => Math.hypot(p.x - f.x, p.z - f.z);
    const foes = m.fighters.filter(o => o !== f && o.alive), crowded = p => foes.filter(o => Math.hypot(o.x - p.x, o.z - p.z) < 12).length * 25;
    if (outside(m, f) || (s.moving && Math.hypot(f.x - s.to.x, f.z - s.to.z) > s.to.r - 3)) {
      const target = s.moving ? s.to : s;
      return { kind: 'zone', x: target.x + (rng() - .5) * target.r * .6, z: target.z + (rng() - .5) * target.r * .6 };
    }
    const items = m.loot.filter(l => inZone(l) && d(l) < 30 && (ITEMS[l.kind]?.heal ? hurt : ITEMS[l.kind]?.armor ? bare : l.kind === 'gun' && !f.bag.includes(l.weapon) && (open || worth(l.weapon) > low)));
    const chests = MAP.chests.map((c, i) => ({ ...c, i })).filter(c => !m.opened.includes(c.i) && inZone(c) && d(c) < 55);
    const pick = [...items.map(l => ({ kind: 'item', l, x: l.x, z: l.z, y: l.y, cost: d(l) + crowded(l) })), ...chests.map(c => ({ kind: 'chest', i: c.i, x: c.x, z: c.z, y: c.y, cost: d(c) * 1.3 + 4 + crowded(c) }))].sort((a, b) => a.cost - b.cost)[0];
    if (pick) return pick;
    // Nach der Reload-Zeit lieber in Deckung warten als herumlaufen
    if (m.t > ROYALE.reload && rng() < .7) return { kind: 'hold', x: f.x, z: f.z, until: m.t + 6 + rng() * 10 };
    const pois = MAP.pois.filter(inZone);
    const p = pois.length ? pois[Math.floor(rng() * pois.length)] : s;
    return { kind: 'roam', x: p.x + (rng() - .5) * 16, z: p.z + (rng() - .5) * 16 };
  }
  function reroute(f, goal) {
    const a = nearest(f.x, f.z, f.y), b = nearest(goal.x, goal.z, goal.y ?? 0);
    path = (a >= 0 && b >= 0 && route(a, b)) || [];
    path.push({ x: goal.x, z: goal.z, y: goal.y ?? 0 });
    // Den ersten Knoten überspringen, wenn er hinter uns liegt
    if (path.length > 1 && Math.hypot(path[1].x - f.x, path[1].z - f.z) < Math.hypot(path[1].x - path[0].x, path[1].z - path[0].z)) path.shift();
  }

  return function bot(m, id, dt) {
    const f = m.fighters[id], input = { move: [0, 0], yaw: yaw ?? f.yaw, pitch: 0 };
    if (!f.alive || m.phase !== 'fight') { plan = null; path = []; drop = null; yaw = null; return input; }
    yaw ??= f.yaw;
    const steer = (x, z, sprint) => {
      const to = Math.atan2(x - f.x, z - f.z), delta = turn(to - yaw);
      yaw += Math.sign(delta) * Math.min(Math.abs(delta), 6 * dt);
      const a = turn(to - yaw);
      input.yaw = yaw; input.move = [-Math.sin(a), Math.cos(a)]; input.sprint = sprint;
    };
    // Fallschirm: auf eine Truhe in einem Ort zusteuern
    if (f.chute) {
      if (!drop) { // eine Truhe, wo möglichst wenig andere hinfliegen
        const others = m.fighters.filter(o => o !== f && o.alive), list = MAP.chests.filter(c => Math.hypot(c.x - f.x, c.z - f.z) < 90 && Math.hypot(c.x - m.storm.x, c.z - m.storm.z) < m.storm.r - 10);
        const score = c => Math.min(60, ...others.map(o => Math.hypot(o.x + o.vx * 3 - c.x, o.z + o.vz * 3 - c.z))) + rng() * 25;
        drop = list.map(c => [score(c), c]).sort((a, b) => b[0] - a[0])[0]?.[1] ?? { x: m.storm.x, z: m.storm.z };
      }
      const d = Math.hypot(drop.x - f.x, drop.z - f.z);
      if (d > 2) steer(drop.x, drop.z, d < f.y * .5); else input.yaw = yaw;
      return input;
    }
    drop = null;
    // Beste Waffe in die Hand
    const best = f.bag.reduce((b, w, i) => (worth(w) > worth(f.bag[b]) ? i : b), f.slot);
    if (best !== f.slot) input.slot = best;
    // Gegner nah: Arena-Bot kämpft
    const gap = Math.min(Infinity, ...m.fighters.filter(o => o !== f && o.alive && !o.chute && Math.abs(o.y - f.y) < 4).map(o => Math.hypot(o.x - f.x, o.z - f.z)));
    // Angeschlagen: nur kämpfen, wenn der Gegner schon dran ist, sonst Heilung suchen
    const late = m.t > ROYALE.reload, weak = f.hp < full(f) * (late ? .55 : .35) && f.armor < 10 && gap > (late ? 3 : 4);
    // Kampf beginnt erst aus der Nähe oder wenn man getroffen wird, endet erst mit Abstand
    engaged = gap < (engaged || f.hitT > 0 ? FIGHT : late ? START * .75 : START) && !weak && !outside(m, f);
    if (engaged) {
      const out = brawl(local(m, f), id, dt);
      yaw = out.yaw; plan = null;
      if (input.slot !== undefined) out.slot = input.slot;
      return out;
    }
    if ((think -= dt) <= 0 || !plan) { think = 1.5 + rng(); const next = plan?.kind === 'hold' && m.t < plan.until && !outside(m, f) ? plan : want(m, f); if (!plan || next.kind !== plan.kind || Math.hypot(next.x - plan.x, next.z - plan.z) > 3) { plan = next; reroute(f, plan); } }
    while (path.length > 1 && Math.hypot(path[0].x - f.x, path[0].z - f.z) < 1.6) path.shift();
    const wp = path[0] ?? plan, d = Math.hypot(plan.x - f.x, plan.z - f.z);
    if (plan.kind === 'chest' && d < ROYALE.reach * .8) { input.use = rng() < .5; input.yaw = yaw; if (m.opened.includes(plan.i)) plan = null; }
    else if (plan.kind === 'item' && d < 1.2) { input.use = rng() < .5; if (!m.loot.includes(plan.l)) plan = null; }
    else if (plan.kind === 'hold') { input.yaw = yaw += dt * .8; if (m.t > plan.until) plan = null; }
    else if (plan.kind !== 'chest' && plan.kind !== 'item' && d < 3) plan = null;
    else steer(wp.x, wp.z, d > 6 && f.st > (f.sprint ? 8 : 40));
    // Festgelaufen: springen, dann neuen Weg suchen
    if ((stuck += dt) > .8) {
      if (Math.hypot(f.x - px, f.z - pz) < .4 && plan) { hop = true; if (rng() < .5) { path = []; think = 0; } }
      stuck = 0; px = f.x; pz = f.z;
    }
    if (hop) { input.jump = true; hop = false; }
    return input;
  };
}
