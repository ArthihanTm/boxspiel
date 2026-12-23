import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrawl, step, snapshot, hurt, placement, full } from '../js/brawl/sim.js';
import { here, ARENA } from '../js/brawl/place.js';
import { createRoyale, ROYALE, STAGES, ITEMS, ARMOR, SUPPLY, choice, lootWeapon, outside, missing, hotspot, chestWeapons } from '../js/royale/rules.js';
import { ARMS, falloff } from '../js/royale/arms.js';
import { DRAW } from '../js/royale/things.js';
import { VIEW } from '../js/royale/map-data.js';
import { Batch, Pen } from '../js/royale/pen.js';
import { MAP, groundAt, blocked, pushOut, inside } from '../js/royale/map.js';
import { forPlayer, spot, unpack, NEAR } from '../js/royale/wire.js';
import { WEAPONS } from '../js/brawl/weapons.js';
import { makeRng } from '../js/rng.js';

const DT = 1 / 60, none = () => {};
const crowd = n => Array.from({ length: n }, (_, i) => ({ name: 'P' + i, skin: i % 4, bot: true }));
const run = (m, seconds, input = () => ({ move: [0, 0] })) => {
  const all = [];
  for (let t = 0; t < seconds; t += DT) all.push(...step(m, m.fighters.map((f, i) => input(f, i)), DT));
  return all;
};
const landed = m => run(m, 15);
const FLAT = MAP.finals[0], stand = (m, x = FLAT[0], z = FLAT[1]) => m.fighters.forEach((f, i) => Object.assign(f, { x: x + i * 4, z, y: groundAt(x + i * 4, z, 60), vx: 0, vz: 0 })); // offener Platz

test('Map: Umriss, Boden, Hindernisse und Truhen passen zusammen', () => {
  assert.ok(MAP.bounds.length >= 3 && MAP.chests.length > 40 && MAP.pois.length >= 4);
  assert.ok(inside(0, 0) && !inside(MAP.size, MAP.size));
  for (const c of MAP.chests) {
    assert.ok(inside(c.x, c.z), 'Truhe auf der Map');
    assert.ok(!blocked(c.x, c.y + .5, c.z), 'Truhe nicht in einer Wand');
    assert.ok(Math.abs(groundAt(c.x, c.z, c.y + .5) - c.y) < .05, 'Truhe steht auf dem Boden');
  }
  const box = MAP.boxes.find(b => !b.slab && b.w > 2 && b.d > 2 && b.h - b.y > 2.5);
  assert.ok(blocked(box.x, (box.y + box.h) / 2, box.z));
  const p = pushOut(box.x, box.z, box.y, .42);
  assert.ok(!blocked(p.x, (box.y + box.h) / 2, p.z), 'aus dem Container geschoben');
  assert.equal(groundAt(box.x, box.z, box.h + .1), box.h, 'oben ist begehbar');
});

test('Battle Royale: 25 Plätze, alle springen ab und landen mit der Startwaffe', () => {
  const m = createRoyale({ players: crowd(25), seed: 4 });
  assert.equal(m.fighters.length, 25);
  assert.equal(here, m.place);
  assert.ok(m.fighters.every(f => f.chute && f.y > 60 && f.weapon === ROYALE.start));
  landed(m);
  assert.ok(m.fighters.every(f => !f.chute && f.alive), 'alle gelandet');
  assert.ok(m.fighters.every(f => inside(f.x, f.z) && !blocked(f.x, f.y + .5, f.z)), 'niemand steckt fest');
});

test('Truhe öffnen, Waffe aufheben, drei Plätze, wechseln', () => {
  const m = createRoyale({ players: crowd(2), seed: 7 });
  landed(m);
  const [f] = m.fighters, c = MAP.chests.find((c, i) => !m.opened.includes(i) && MAP.chests.every(o => o === c || Math.hypot(o.x - c.x, o.z - c.z) > 6));
  const before = m.opened.length; m.loot.length = 0;
  Object.assign(f, { x: c.x, z: c.z, y: c.y, vx: 0, vz: 0 });
  const ev = run(m, .2, (o, i) => (i === 0 ? { move: [0, 0], use: true } : { move: [0, 0] }));
  assert.ok(ev.some(e => e.type === 'chest'));
  assert.equal(m.opened.length, before + 1);
  const gun = m.loot.find(l => l.kind === 'gun'); if (gun) { Object.assign(f, { x: gun.x, z: gun.z, y: gun.y }); run(m, .05); } // drüberlaufen
  assert.ok(f.bag.filter(w => w >= 0).length >= 2, 'freier Platz: Waffe wird sofort eingesteckt');
  assert.equal(f.weapon, f.bag[f.slot]);
  run(m, .1, (o, i) => (i === 0 ? { move: [0, 0], slot: 0 } : { move: [0, 0] }));
  assert.equal(f.weapon, ROYALE.start);
  // Volle Taschen: die gehaltene Waffe fliegt raus
  f.bag = [ROYALE.start, 10, 11]; f.slot = 1; f.weapon = 10; f.useCd = 0;
  m.loot.push({ id: 999, kind: 'gun', weapon: 12, x: f.x, z: f.z, y: f.y });
  run(m, .1, (o, i) => (i === 0 ? { move: [0, 0], use: true } : { move: [0, 0] }));
  assert.deepEqual(f.bag, [ROYALE.start, 12, 11]);
  assert.ok(m.loot.some(l => l.kind === 'gun' && l.weapon === 10));
});

test('Schild fängt Schaden zuerst ab, Heilung und Schild wandern in die Tasche', () => {
  const m = createRoyale({ players: crowd(2), seed: 2 });
  landed(m); stand(m);
  const [f, g] = m.fighters;
  f.safe = 0; f.armor = 50; const hp = f.hp;
  hurt(m, f, 30, g.id, { weapon: 'test' }, none);
  assert.equal(f.armor, 20); assert.equal(f.hp, hp);
  hurt(m, f, 30, g.id, { weapon: 'test' }, none);
  assert.equal(f.armor, 0); assert.equal(f.hp, hp - 10);
  m.loot.push({ id: 900, kind: 'plate', x: f.x, z: f.z, y: f.y }, { id: 901, kind: 'snack', x: f.x, z: f.z, y: f.y });
  run(m, .1);
  assert.equal(f.armor, 0); assert.equal(f.hp, hp - 10, 'nichts wird sofort verbraucht');
  assert.deepEqual(f.kit, { snack: 1, feast: 0, shard: 0, plate: 1 });
  // Volle Tasche: der Rest bleibt liegen
  m.loot.length = 0; m.loot.push({ id: 902, kind: 'shard', n: 6, x: f.x, z: f.z, y: f.y }); run(m, .1);
  assert.equal(f.kit.shard, ITEMS.shard.stack); assert.equal(m.loot[0].n, 6 - ITEMS.shard.stack);
});

const press = slot => { let done = false; return (f, i) => { if (i || done) return { move: [0, 1] }; done = true; return { move: [0, 1], slot }; }; };
test('Heilen und Schild anlegen: braucht Zeit, macht langsam, Angriff bricht ab', () => {
  const m = createRoyale({ players: crowd(2), seed: 2 });
  landed(m); stand(m); m.loot.length = 0;
  const [f, g] = m.fighters; m.supply = 999; f.safe = g.safe = 0; f.hp = 40; f.yaw = g.yaw = 0;
  f.kit = { snack: 2, feast: 1, shard: 1, plate: 1 };
  assert.equal(choice(f, 0), 'feast', 'es fehlt viel: großes Stück'); assert.equal(choice(f, 1), 'plate');
  const x = f.x, z = f.z, gx = g.x, gz = g.z;
  const ev = run(m, 1, press(3));
  assert.ok(ev.some(e => e.type === 'sip' && e.kind === 'feast')); assert.equal(f.hp, 40, 'noch nicht fertig');
  assert.ok(Math.hypot(f.x - x, f.z - z) < Math.hypot(g.x - gx, g.z - gz) * .75, 'langsamer unterwegs');
  assert.equal(f.weapon, f.bag[f.slot], 'die Waffe bleibt in der Hand');
  run(m, 1.6); assert.equal(f.hp, 40 + ITEMS.feast.heal); assert.equal(f.kit.feast, 0); assert.equal(f.sip, null);
  // Nichts fehlt: nichts wird verschwendet
  f.hp = full(f); run(m, .2, press(3)); assert.equal(f.sip, null); assert.equal(f.kit.snack, 2);
  // Zuschlagen bricht ab und verbraucht nichts
  run(m, .3, press(4)); assert.equal(f.sip.kind, 'plate');
  run(m, .1, (o, i) => ({ move: [0, 0], attack: i === 0 })); assert.equal(f.sip, null); assert.equal(f.kit.plate, 1); assert.equal(f.armor, 0);
  // Nach dem Tod liegt alles am Boden, der Neue startet leer
  hurt(m, f, 9999, g.id, { weapon: 0 }, none);
  assert.ok(m.loot.some(l => l.kind === 'snack' && l.n === 2) && m.loot.some(l => l.kind === 'plate'));
  run(m, ROYALE.back + .2); assert.deepEqual(f.kit, { snack: 0, feast: 0, shard: 0, plate: 0 });
});

test('Supply Drop: fällt im kommenden Kreis, zerquetscht, gibt die beste Beute', () => {
  const order = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
  for (const seed of [1, 2, 3, 4, 5]) {
    const m = createRoyale({ players: crowd(3), seed });
    landed(m); m.loot.length = 0; m.supply = 0;
    const call = run(m, .05).find(e => e.type === 'supply'), [d] = m.drops, [f] = m.fighters;
    assert.ok(call && d.left > SUPPLY.fall - 1);
    assert.ok(Math.hypot(d.x - m.storm.to.x, d.z - m.storm.to.z) < m.storm.to.r, 'im nächsten Kreis');
    const p = pushOut(d.x, d.z, d.y, 1); assert.ok(Math.abs(p.x - d.x) + Math.abs(p.z - d.z) < .02, 'freier Platz');
    assert.ok(Math.abs(groundAt(d.x, d.z, 999) - d.y) < .1, 'unter freiem Himmel');
    // In der Luft lässt sie sich nicht öffnen, wer drunter steht, wird platt
    Object.assign(f, { x: d.x, z: d.z, y: d.y, vx: 0, vz: 0, safe: 0, armor: 0 });
    run(m, 1, (o, i) => ({ move: [0, 0], use: i === 0 })); assert.equal(m.drops.length, 1);
    Object.assign(f, { x: d.x, z: d.z, y: d.y, safe: 0 }); d.left = .01;
    const land = run(m, .05); assert.ok(land.some(e => e.type === 'thud') && land.some(e => e.type === 'kill' && e.who === f.id && e.how === 'squash'));
    // Öffnen: zwei starke Waffen, Heilung und Schild
    const g = m.fighters[1]; Object.assign(g, { x: d.x + 1.5, z: d.z, y: d.y, vx: 0, vz: 0, useCd: 0 }); m.loot.length = 0;
    const open = run(m, 1 / 60, (o, i) => ({ move: [0, 0], use: i === 1 })); assert.ok(open.some(e => e.type === 'crate' && e.who === g.id));
    assert.equal(m.drops.length, 0);
    const guns = m.loot.filter(l => l.kind === 'gun'); assert.equal(guns.length, 2);
    assert.ok(guns.every(l => order.indexOf(WEAPONS[l.weapon].rarity) >= 3), 'episch oder besser');
    for (const k of ['feast', 'plate', 'shard']) assert.ok(m.loot.some(l => l.kind === k));
    assert.ok(snapshot(m).drops, 'Drops kommen beim Client an');
  }
});

test('Reload: bis zur Grenze zurück ins Spiel, danach ist der Tod endgültig', () => {
  const m = createRoyale({ players: crowd(3), seed: 3 });
  landed(m);
  const [f, g] = m.fighters;
  f.bag = [ROYALE.start, 20, -1]; f.safe = 0; f.armor = 0;
  const before = m.loot.length;
  hurt(m, f, 9999, g.id, { weapon: 0 }, none);
  assert.ok(!f.alive && !f.out);
  assert.ok(m.loot.length > before && m.loot.some(l => l.weapon === 20), 'Beute fällt');
  run(m, ROYALE.back + .2);
  assert.ok(f.alive && f.chute && f.y > 30 && f.weapon === ROYALE.start, 'neu abgesprungen ohne Beute');
  m.t = ROYALE.reload + 1; run(m, 15);
  f.safe = 0; hurt(m, f, 9999, g.id, { weapon: 0 }, none);
  run(m, ROYALE.back + 1);
  assert.ok(!f.alive && f.out);
  assert.equal(placement(m, f.id).place, 3);
});

test('Jede Runde ist anders, für alle Spieler aber gleich', () => {
  const [a, b, c] = [1, 1, 2].map(seed => createRoyale({ players: crowd(2), seed }));
  assert.deepEqual(a.opened, b.opened); assert.equal(a.roll, b.roll);
  assert.notDeepEqual(a.opened, c.opened);
  assert.deepEqual([...missing(a.roll)], a.opened); assert.equal(snapshot(a).roll, a.roll);
  assert.ok(MAP.chests.length - a.opened.length > 120 && MAP.pois.includes(hotspot(a.roll)));
});

test('Kreise bleiben ineinander und ums Ziel', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const m = createRoyale({ players: crowd(2), seed }), s = m.storm; m.fighters.forEach(f => { f.safe = 1e9; });
    for (let i = 0; i < STAGES.length; i++) {
      const { from, to } = s; assert.ok(Math.hypot(to.x - from.x, to.z - from.z) <= from.r - to.r + 1e-6, 'Kreis verlässt den alten'); assert.ok(Math.hypot(to.x - s.goal[0], to.z - s.goal[1]) <= to.r + 1e-6);
      for (const n of [s.stage, s.stage]) { s.left = 0; m.rules.tick(m, .001, none); void n; }
    }
  }
});

test('Sprungpilz schleudert hoch, danach landet man heil', () => {
  const m = createRoyale({ players: crowd(2), seed: 7 }); landed(m);
  const [f] = m.fighters, p = MAP.pads[0]; Object.assign(f, { x: p.x, z: p.z, y: p.y + .3, vx: 0, vy: 0, vz: 0, air: true });
  const hp = f.hp, ev = []; let top = 0; for (let i = 0; i < 80; i++) { ev.push(...step(m, m.fighters.map(() => ({ move: [0, 0] })), DT)); top = Math.max(top, f.y - p.y); }
  assert.ok(ev.some(e => e.type === 'bounce' && e.who === 0)); assert.ok(top > 4, 'nur ' + top); assert.equal(f.hp, hp);
});

test('Zone schrumpft in Stufen und tut draußen weh', () => {
  const m = createRoyale({ players: crowd(2), seed: 9 });
  landed(m);
  const r0 = m.storm.r;
  run(m, STAGES[0].wait + STAGES[0].shrink + 1);
  assert.equal(m.storm.stage, 1);
  assert.ok(Math.abs(m.storm.r - STAGES[0].r) < .01 && m.storm.r < r0);
  const [f] = m.fighters, s = m.storm;
  const p = here.clamp(s.x + s.r + 20, s.z, 2);
  Object.assign(f, { x: p.x, z: p.z, y: groundAt(p.x, p.z, 50), safe: 0, armor: 50, hp: 200 });
  assert.ok(outside(m, f));
  run(m, 2);
  assert.ok(f.hp < 200, 'Zone schadet'); assert.equal(f.armor, 50, 'Zone geht am Schild vorbei');
});

test('Der Letzte gewinnt, Plätze nach Ausscheiden', () => {
  const m = createRoyale({ players: crowd(4), seed: 5 });
  landed(m); m.t = ROYALE.reload + 1;
  for (const id of [2, 1, 3]) { const f = m.fighters[id]; f.safe = 0; hurt(m, f, 9999, 0, { weapon: 0 }, none); run(m, .1); }
  assert.equal(m.phase, 'end');
  assert.deepEqual(m.result.winners, [0]);
  assert.deepEqual([0, 3, 1, 2].map(id => placement(m, id).place), [1, 2, 3, 4]);
});

test('Ferne Ausgeschiedene behalten im Netz ihren Platz', () => {
  const m = createRoyale({ players: crowd(4), seed: 5 });
  landed(m); m.t = ROYALE.reload + 1;
  for (const id of [2, 1, 3]) { const f = m.fighters[id]; f.safe = 0; hurt(m, f, 9999, 0, { weapon: 0 }, none); run(m, .1); }
  const state = snapshot(m), at = { id: 0, x: 0, z: 0 };
  for (const f of state.fighters) if (f.id) Object.assign(f, { x: NEAR * 3, z: 0 }); // alle anderen weit weg
  const seen = unpack(JSON.parse(JSON.stringify(forPlayer(state, at))));
  assert.ok(seen.fighters[2].far);
  assert.deepEqual([0, 3, 1, 2].map(id => placement(seen, id).place), [1, 2, 3, 4]);
});

test('Strahlen zählen beim Filtern am Ort des Schützen', () => {
  const m = { fighters: [{ x: 90, z: -80 }] };
  assert.deepEqual(spot({ type: 'ray', who: 0, x: .6, y: 0, z: .8, d: 12 }, m), { x: 90, z: -80 });
  assert.deepEqual(spot({ type: 'loot', x: 5, z: 6 }, m), { x: 5, z: 6 });
  assert.deepEqual(spot({ type: 'hit', who: 0 }, m), { x: 90, z: -80 });
  assert.equal(spot({ type: 'calm' }, m), null);
});

test('Events treffen nur ihr Gebiet', () => {
  const m = createRoyale({ players: crowd(4), seed: 6 });
  landed(m);
  let warn;
  run(m, 90, () => ({ move: [0, 0] })).forEach(e => { if (e.type === 'warning') warn ??= e; });
  assert.ok(warn?.area && warn.area.r > 0 && warn.area.r < 60);
});

test('Truheninhalt: höhere Stufen geben bessere Waffen', () => {
  const rng = makeRng(1), order = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
  const avg = tier => { let s = 0; for (let i = 0; i < 400; i++) s += order.indexOf(WEAPONS[lootWeapon(rng, tier)].rarity); return s / 400; };
  const [a, b, c] = [1, 2, 3].map(avg);
  assert.ok(a < b && b < c);
});

test('Schnappschuss ohne Map und Regeln, Arena danach wieder normal', () => {
  const m = createRoyale({ players: crowd(25), seed: 1 });
  landed(m);
  const s = snapshot(m);
  assert.equal(s.place, undefined); assert.equal(s.rules, undefined);
  assert.ok(s.storm && Array.isArray(s.loot));
  const arena = createBrawl({ players: crowd(4) });
  assert.equal(here, ARENA);
  step(arena, [], DT);
  assert.equal(here, ARENA);
  step(m, [], DT);
  assert.equal(here, m.place);
});

test('Eine ganze Runde mit 25 Bots endet mit einem Sieger', async () => {
  const { createRoyaleBot } = await import('../js/royale/bots.js');
  const m = createRoyale({ players: crowd(25), seed: 11 }), bots = m.fighters.map((_, i) => createRoyaleBot('mittel', 500 + i));
  let chests = 0, final = 0;
  while (m.phase !== 'end' && m.t < 900) for (const e of step(m, m.fighters.map((_, i) => bots[i](m, i, DT)), DT)) { if (e.type === 'chest') chests++; if (e.out) final++; }
  assert.equal(m.phase, 'end');
  assert.equal(m.result.winners.length, 1);
  assert.equal(final, 24);
  assert.ok(chests > 30, 'Bots plündern');
});

test('Jede Waffe aus Truhen trifft auf ihrem üblichen Abstand', () => {
  for (const id of chestWeapons()) {
    const m = createRoyale({ players: crowd(2), seed: 7 });
    landed(m); stand(m); m.loot.length = 0;
    const [a, b] = m.fighters, gap = Math.min(ARMS[id].near, 14);
    Object.assign(a, { bag: [id, -1, -1], slot: 0, weapon: id, safe: 0 }); Object.assign(b, { x: a.x, z: a.z + gap, safe: 0 });
    b.y = groundAt(b.x, b.z, 60);
    const ev = run(m, 4, (f, i) => {
      if (i) return { move: [0, 0] };
      const d = Math.hypot(b.x - a.x, b.z - a.z); // hinschauen und im Nahkampf nachrücken
      return { move: [0, d > Math.max(1.6, gap) ? 1 : 0], yaw: Math.atan2(b.x - a.x, b.z - a.z), pitch: Math.atan2(b.y - a.y, d), attack: true, scope: true }; // scope: nur das Giraffengewehr kennt es, ohne streut es absichtlich
    });
    assert.ok(ev.some(e => e.type === 'hit' && e.who === b.id), `${WEAPONS[id].name} trifft auf ${gap} m`);
  }
});

test('Truhen geben keine Waffen, die nur in der Arena Sinn ergeben', () => {
  const ids = chestWeapons().map(i => WEAPONS[i].id);
  for (const id of ['wood', 'voodoo', 'baguette', 'goose', 'roo', 'mirror', 'zombie']) assert.ok(!ids.includes(id), id);
  assert.ok(ids.length > 25);
});

test('Strahlen werden auf Entfernung schwächer, Arena-Werte bleiben gleich', () => {
  assert.equal(falloff(5, 40), 1);
  assert.equal(falloff(40, 40), .5);
  assert.ok(falloff(30, 40) < 1 && falloff(30, 40) > .5);
  assert.equal(ARENA.arms, undefined);
});

test('Beute und Wahrzeichen aus Blender haben Fläche und Tusche', () => {
  for (const kind of ['snack', 'feast', 'shard', 'plate']) { const b = new Batch(); new Pen(b).sculpt(kind); const { fill, ink } = b.build(); assert.ok(fill.geometry.attributes.position.count > 100 && ink.geometry.attributes.position.count > 100, kind); }
  assert.throws(() => new Pen(new Batch()).sculpt('nothing'));
  assert.ok(DRAW.duck && DRAW.skull);
});

test('Waffe in der Hand und gewählter Platz stimmen immer überein', () => {
  const m = createRoyale({ players: crowd(12), seed: 3 }), rng = makeRng(8);
  landed(m); stand(m); let swaps = 0, spawns = 0;
  for (let i = 0; i < 60 * 40; i++) {
    if (i % 90 === 0) { const f = m.fighters[Math.floor(rng() * 12)]; if (f.alive) m.loot.push({ id: 5000 + i, kind: 'gun', weapon: Math.floor(rng() * WEAPONS.length), x: f.x, z: f.z, y: f.y }); }
    if (i % 200 === 199) { const f = m.fighters[Math.floor(rng() * 12)]; f.safe = 0; hurt(m, f, 999, -1, {}, none); }
    const ev = step(m, m.fighters.map(() => ({ move: [0, 0], attack: rng() < .3, use: rng() < .1, ...(rng() < .1 ? { slot: Math.floor(rng() * 3) } : {}) })), DT);
    swaps += ev.filter(e => e.type === 'loot').length; spawns += ev.filter(e => e.type === 'spawn').length;
    for (const f of m.fighters) if (f.alive) assert.equal(f.weapon, f.bag[f.slot], `Spieler ${f.id} bei ${m.t.toFixed(2)} s`);
  }
  assert.ok(swaps > 10 && spawns > 3);
});

test('Sprungpilze sind so hoch gezeichnet, wie sie abspringen lassen', () => {
  const caps = VIEW.props.filter(o => o.kind === 'shroom');
  assert.ok(caps.length > 5);
  for (const o of caps) {
    const b = new Batch(); DRAW.shroom(new Pen(b), o);
    const { geometry } = b.build().fill; geometry.computeBoundingBox();
    const pad = MAP.pads.find(p => Math.hypot(p.x - o.x, p.z - o.z) < .1), top = o.y + geometry.boundingBox.max.y;
    assert.ok(Math.abs(top - pad.y) < .15, `Pilz ${top.toFixed(2)}, Absprung ${pad.y}`);
  }
});
test('Im Vorbeigehen Aufgesammeltes nimmt einem die bessere Waffe nicht aus der Hand', () => {
  const m = createRoyale({ players: crowd(2), seed: 7 }); landed(m); stand(m); m.loot.length = 0;
  const [f] = m.fighters, id = k => WEAPONS.findIndex(w => w.id === k), lay = (weapon, n) => { m.loot.push({ id: 7000 + n, kind: 'gun', weapon, x: f.x, z: f.z, y: f.y }); run(m, .1); };
  lay(id('laser'), 1); assert.equal(f.weapon, id('laser'), 'besser als die Startwaffe');
  lay(id('pistol'), 2); assert.equal(f.weapon, id('laser')); assert.ok(f.bag.includes(id('pistol')), 'liegt trotzdem in der Tasche');
});

test('Suchende Geschosse fliegen auf der Insel nicht durch Häuser', () => {
  const m = createRoyale({ players: crowd(2), seed: 7 }); landed(m); m.events = false;
  const [a, b] = m.fighters, box = MAP.boxes.find(o => !o.slab && o.w > 2 && o.d > 2 && o.h - o.y > 4 && !o.rot), x = box.x, y = box.y + .4;
  Object.assign(a, { x: x - box.w / 2 - 3, z: box.z, y }); Object.assign(b, { x: x + box.w / 2 + 3, z: box.z, y, safe: 0 });
  m.shots = [{ id: 1, kind: 'bee', by: 0, weapon: 5, x: a.x, y: y + 1, z: a.z, vx: 10, vy: 0, vz: 0, t: 0, life: 9, r: .22, home: 12, dmg: 10, hit: {} }];
  const far = [], hold = [{ ...a }, { ...b }];
  for (let i = 0; i < 200 && m.shots.length; i++) { m.fighters.forEach((f, k) => Object.assign(f, { x: hold[k].x, y: hold[k].y, z: hold[k].z, vx: 0, vy: 0, vz: 0 })); step(m, [], DT); if (m.shots[0]) far.push(m.shots[0].x); }
  assert.equal(m.shots.length, 0); assert.ok(Math.max(...far) < x, 'an der Wand zu Ende');
});

test('Eigene Werte auf der Insel, die Arena behält ihre. Nichts tötet mit einem Treffer aus vollem Leben.', () => {
  const i = WEAPONS.findIndex(w => w.id === 'pistol'), dealt = make => { const m = make(), [a, b] = m.fighters; m.phase = 'fight'; Object.assign(b, { safe: 0, chute: false, weapon: i }); Object.assign(a, { weapon: i }); const ev = []; hurt(m, b, 10, a.id, { weapon: i }, (type, d) => ev.push({ type, ...d })); return ev.find(e => e.type === 'hit').dmg / (WEAPONS[i].power * 10); };
  const arena = dealt(() => createBrawl({ players: crowd(4), events: false })), island = dealt(() => createRoyale({ players: crowd(4), seed: 1 }));
  assert.ok(Math.abs(island / arena - ARMS[i].power / WEAPONS[i].power) < .02);
  assert.ok(ARMS[ROYALE.start].power < WEAPONS[ROYALE.start].power, 'die Startaxt ist auf der Insel schwächer');
  for (const k of chestWeapons()) assert.ok(ARMS[k].atk.dmg * ARMS[k].power < 190, `${WEAPONS[k].name}: ${ARMS[k].atk.dmg * ARMS[k].power}`);
});

test('Auch im Takt und mit der Fähigkeit tötet auf der Insel kein einzelner Treffer aus vollem Leben', () => {
  for (const k of chestWeapons()) for (const what of ['attack', 'ability']) for (const d of [1.2, 2.5, 4.5]) {
    const m = createRoyale({ players: crowd(2), seed: 3 }), [a, b] = m.fighters; m.phase = 'fight'; stand(m);
    for (const f of m.fighters) { Object.assign(f, { chute: false, safe: 0, bot: false, skin: 0, weapon: k }); f.bag[0] = k; }
    Object.assign(b, { x: a.x, z: a.z + d, y: groundAt(a.x, a.z + d, 60), weapon: ROYALE.start }); b.bag[0] = ROYALE.start;
    for (let t = 0, i = 0; t < 4; t += DT, i++) {
      b.hp = full(b); b.armor = 0; const hits = step(m, [{ move: [0, 0], yaw: 0, [what]: what === 'attack' || i % 30 < 3 }, { move: [0, 0], yaw: Math.PI }], DT).filter(e => e.type === 'hit' && e.who === b.id);
      for (const e of hits) assert.ok(e.dmg < 200, `${WEAPONS[k].name}, ${what}: ${e.dmg}`);
    }
  }
});
