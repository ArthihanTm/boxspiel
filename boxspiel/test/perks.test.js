import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrawl, step, hurt, sever, snapshot, size, PART, INTRO } from '../js/brawl/sim.js';
import { PERKS, perkIndex, perkText, cleanFits, armBots, drawPerk, LEVELS } from '../js/brawl/perks.js';
import { WEAPONS, RARITY, indexOf } from '../js/brawl/weapons.js';
import { makeRng } from '../js/rng.js';

const DT = 1 / 60, AXE = indexOf('wood'), POWER = WEAPONS[AXE].power, still = { move: [0, 0] };
// Vier Kämpfer mit Axt, der erste trägt den Perk. Alle stehen weit auseinander und sind verwundbar.
function ring(id, level = 1, o = {}) {
  const m = createBrawl({ players: [0, 1, 2, 3].map(i => ({ name: 'P' + i, weapon: AXE, skin: 0, perks: i || !id ? [] : [[AXE, perkIndex(id), level]] })), events: false, seed: 7, end: 'time', time: 600, ...o });
  const log = []; m.log = log;
  while (m.phase === 'intro') step(m, [], DT);
  m.fighters.forEach((f, i) => Object.assign(f, { x: [0, 8, -8, 0][i], z: [8, 0, 0, -8][i], y: 0, vx: 0, vz: 0, yaw: 0, safe: 0 }));
  return m;
}
const emit = m => (type, data) => m.log.push({ type, ...data });
const run = (m, s, input = []) => { for (let i = 0; i < s * 60; i++) m.log.push(...step(m, input, DT)); };
const hit = (m, who, by, dmg, o = {}) => hurt(m, m.fighters[who], dmg / POWER, by, { weapon: AXE, gore: 0, ...o }, emit(m));
const seen = (m, id) => m.log.some(e => e.type === 'perk' && e.id === id);
const fill = m => m.fighters.forEach(f => { f.hp = f.max = 1000; });

test('26 Perks, jede Stufe vorhanden, Texte nennen den Wert', () => {
  assert.equal(PERKS.length, 26); assert.equal(new Set(PERKS.map(p => p.id)).size, 26);
  for (const r of Object.keys(RARITY)) assert(PERKS.some(p => p.rarity === r), r);
  PERKS.forEach((p, i) => { assert.equal(p.at.length, LEVELS); for (const l of [1, 2, 3]) assert(perkText(i, l).includes(String(p.at[l - 1])), p.name); });
});
test('Ausrüstung wird geprüft: jede Waffe und jeder Perk nur einmal', () => {
  assert.deepEqual(cleanFits([[0, 1, 2], [0, 2, 1], [3, 1, 1], [4, 99, 1], [99, 3, 1], [5, 4, 9], 'x', [6, 5, 3]]), { 0: [1, 2], 6: [5, 3] });
  for (const broken of [null, 'x', {}, 4, [null]]) assert.deepEqual(cleanFits(broken), {});
});
test('Bots bekommen nur Perks, wenn ein Mensch welche hat', () => {
  const bot = { weapon: 3, bot: true }; assert.equal(armBots([{ weapon: 1, perks: [] }, bot])[1].perks, undefined);
  const [me, b] = armBots([{ weapon: 1, perks: [[1, 2, 3]] }, bot], makeRng(1)); assert.deepEqual(me.perks, [[1, 2, 3]]); assert.equal(b.perks[0][0], 3); assert.equal(b.perks[0][2], 1);
});
test('Chancen am Perk-Automaten folgen der Seltenheit', () => {
  const rng = makeRng(5), n = {}; for (let i = 0; i < 60000; i++) { const r = PERKS[drawPerk(rng)].rarity; n[r] = (n[r] ?? 0) + 1; }
  for (const [id, r] of Object.entries(RARITY)) assert(Math.abs(n[id] / 600 - r.odds) < .8, id);
});
test('Der Perk hängt an der Waffe und zählt nicht im Gun Game oder wenn er abgeschaltet ist', () => {
  const m = ring('sharp'); run(m, .1); assert.equal(m.fighters[0].perk, 'sharp'); assert.equal(m.fighters[1].perk, undefined);
  m.fighters[0].weapon = indexOf('pistol'); run(m, .05); assert.equal(m.fighters[0].perk, undefined); m.fighters[0].weapon = AXE; run(m, .05); assert.equal(m.fighters[0].perk, 'sharp');
  for (const o of [{ mode: 'ladder' }, { perks: false }]) { const q = ring('sharp', 1, o); run(q, .1); assert.equal(q.fighters[0].perk, undefined); }
  assert.equal(snapshot(m).fits, undefined);
});
test('Sharpened, Vampire, Heavy Hitter, Bone Saw', () => {
  let m = ring('sharp'); fill(m); hit(m, 1, 0, 40); assert(Math.abs(1000 - m.fighters[1].hp - 42) < .01);
  m = ring('vampire'); m.fighters[0].hp = 50; hit(m, 1, 0, 40); assert(Math.abs(m.fighters[0].hp - 54) < .01);
  const push = id => { const m = ring(id); hit(m, 1, 0, 10, { kx: 10 }); return m.fighters[1].vx; }; assert(Math.abs(push('heavy') / push() - 1.4) < .01);
  const torn = id => { const m = ring(id); let n = 0; for (let i = 0; i < 1500; i++) { m.fighters[1].hp = 1e6; hit(m, 1, 0, 20, { gore: 1 }); if (m.fighters[1].lost) n++; m.fighters[1].lost = 0; } return n; }; assert(torn('bonesaw') > torn() * 1.3);
});
test('Light Grip, Quick Hands, Encore, Hype Man', () => {
  const dash = id => { const m = ring(id); m.fighters[0].x = 4; m.fighters[0].z = -6; run(m, 1, [{ move: [0, 1], yaw: 0 }]); return m.fighters[0].z + 6; }; assert(dash('light') > dash() * 1.03);
  let m = ring('quick'); run(m, .05, [{ ...still, ability: true }]); assert(m.fighters[0].cd < WEAPONS[AXE].abi.cd * .89);
  m = ring('encore'); m.fighters[0].ult = 100; run(m, .02, [{ ...still, ult: true }]); assert(m.fighters[0].ult >= 30 && m.fighters[0].ult < 35);
  m = ring('hype'); m.fighters[0].ult = 0; run(m, .02, [{ ...still, taunt: true }]); assert(m.fighters[0].ult >= 15);
});
test('Slip Hazard macht den Boden unter Gegnern glatt, nicht unter einem selbst', () => {
  const m = ring('slip'); fill(m); hit(m, 1, 0, 20); assert.equal(m.zones[0].kind, 'blood'); Object.assign(m.fighters[0], { x: 9, z: 0 }); run(m, .05);
  assert(m.fighters[1].slick > 0); assert(!m.fighters[0].slick); run(m, 6); assert.equal(m.zones.length, 0);
});
test('Hot Sauce zündet beim fünften Treffer', () => {
  const m = ring('sauce'); fill(m); for (let i = 1; i <= 5; i++) { hit(m, 1, 0, 5); if (i < 5) assert.equal(m.fighters[1].burn, 0); run(m, .4); } assert(m.fighters[1].burn > 1);
});
test('Adrenaline und Grudge', () => {
  let m = ring('adrenaline'); hit(m, 1, 0, 500); assert.equal(m.fighters[0].rush, 3);
  m = ring('grudge'); hit(m, 0, 1, 500); assert.equal(m.fighters[0].foe, 1); fill(m); run(m, 5); m.fighters[1].hp = m.fighters[2].hp = 1000; m.fighters[1].safe = m.fighters[2].safe = 0; hit(m, 1, 0, 40); hit(m, 2, 0, 40);
  assert(Math.abs(1000 - m.fighters[1].hp - 48) < .5); assert(Math.abs(1000 - m.fighters[2].hp - 40) < .5);
});
test('Spare Parts: fremden Arm anlegen, heilen und nur mit Perk', () => {
  const m = ring('parts'); m.fighters[1].skin = 1; const f = m.fighters[0]; f.lost = PART.armR; f.hp = 50; f.bleed = 2;
  do { m.fighters[1].lost = 60; sever(m, m.fighters[1], emit(m), 0); } while (!m.zones.length); const z = m.zones[0]; assert.equal(z.part, 'arm'); Object.assign(m.fighters[2], { x: z.x, z: z.z }); run(m, .5); assert.equal(m.zones.length, 1);
  m.fighters[2].x = -8; m.fighters[2].z = 0; Object.assign(f, { x: z.x, z: z.z, bleed: 0 }); f.hp = 50; run(m, .1); assert.equal(f.lost, 0); assert.equal(f.hp, 65); assert.deepEqual(f.graft, { 2: 1 });
  const q = ring('sharp'); sever(q, q.fighters[1], emit(q), 0); assert.equal(q.zones.length, 0);
});
test('Return to Sender schlägt den, der den Arm abgetrennt hat', () => {
  const m = ring('sender'); m.fighters[0].lost = 62; sever(m, m.fighters[0], emit(m), 2); assert.equal(m.shots[0].kind, 'slap'); run(m, 2.5);
  const e = m.log.find(e => e.type === 'hit' && e.weapon === 'sender'); assert.equal(e.who, 2); assert.equal(e.by, 0); assert.equal(e.dmg, 20);
});
test('Meat Shield heilt bei Arm und Bein, nicht beim Auge', () => {
  const m = ring('meat'), f = m.fighters[0]; f.hp = 40; f.lost = 62; sever(m, f, emit(m), 1); assert.equal(f.hp, 80); f.lost = 47; sever(m, f, emit(m), 1); assert.equal(f.hp, 80);
});
test('Chicken Out schrumpft einmal je Leben, Reichweite bleibt', () => {
  const m = ring('chicken'), f = m.fighters[0]; f.hp = 15; run(m, .05); assert.equal(size(f), .5); run(m, 4.2); assert.equal(size(f), 1); run(m, .5); assert.equal(size(f), 1);
  f.hp = 100; f.safe = 0; hit(m, 0, 1, 500); run(m, 3); f.safe = 0; f.hp = 10; run(m, .05); assert.equal(size(f), .5);
});
test('Loan Shark: volles Ultimate, weniger Leben, ohne Ultimates wirkungslos', () => {
  const m = ring('loan'); assert.equal(m.fighters[0].ult, 100); assert.equal(m.fighters[0].hp, 90); m.fighters[0].ult = 0; hit(m, 0, 1, 500); run(m, 2.7); assert.equal(m.fighters[0].ult, 100); assert.equal(m.fighters[0].hp, 90);
  assert.equal(ring('loan', 1, { ults: 0 }).fighters[0].hp, 200);
});
test('Corpse Bomb, Last Laugh und der Absender in der Meldung', () => {
  let m = ring('corpse'); Object.assign(m.fighters[2], { x: 8, z: 1.2 }); hit(m, 1, 0, 500); run(m, .5); assert(m.fighters[2].hp < 190 && m.fighters[2].hp > 160); assert.equal(m.fighters[3].hp, 200);
  m = ring('laugh'); Object.assign(m.fighters[1], { x: 0, z: 7, hp: 30 }); hit(m, 0, 1, 500); m.fighters[1].hp = 30; run(m, 1.3); const k = m.log.filter(e => e.type === 'kill')[1]; assert.equal(k.weapon, 'laugh'); assert.equal(k.by, 0); assert.equal(m.fighters[0].kills, 1);
});
test('Piñata heilt jeden, aber keine Gesunden', () => {
  const m = ring('pinata'); hit(m, 1, 0, 500); const c = m.zones.filter(z => z.kind === 'candy'); assert.equal(c.length, 3); Object.assign(m.fighters[2], { x: c[0].x, z: c[0].z, hp: 50 }); Object.assign(m.fighters[3], { x: c[1].x, z: c[1].z }); run(m, .05);
  assert.equal(m.fighters[2].hp, 66); assert.equal(m.zones.length, 2);
});
test('Gut Rope bringt Gegner zu Fall', () => {
  const m = ring('rope'); hit(m, 1, 0, 500); const z = m.zones.find(z => z.kind === 'rope'), f = m.fighters[2], a = Math.atan2(z.x2 - z.x, z.z2 - z.z) + Math.PI / 2; Object.assign(f, { x: (z.x + z.x2) / 2 - Math.sin(a), z: (z.z + z.z2) / 2 - Math.cos(a) });
  run(m, .5, [, , { move: [0, 1], yaw: a }]); assert(seen(m, 'rope')); assert(f.hp < 200 && f.hp > 185);
});
test('Crowd Favorite wirft nach einem Doppelkill etwas in die Arena', () => {
  const got = new Set(); for (let s = 0; s < 12; s++) { const m = ring('crowd', 1, { seed: s }); hit(m, 1, 0, 500); assert(!seen(m, 'crowd')); hit(m, 2, 0, 500); got.add(m.log.find(e => e.id === 'crowd').what); run(m, 2); } assert.deepEqual([...got].sort(), ['bomb', 'hp', 'ult']);
});
test('Hot Potato klebt, wandert bei Berührung und explodiert', () => {
  const m = ring('potato'); fill(m); hit(m, 1, 0, 5); assert(m.fighters[1].potato); Object.assign(m.fighters[2], { x: 8.9, z: 0 }); run(m, 1); assert(!m.fighters[1].potato || !m.fighters[2].potato);
  assert(m.log.some(e => e.id === 'potato' && e.who === 2)); run(m, 3.3); assert(m.log.some(e => e.type === 'boom' && e.kind === 'potato')); hit(m, 3, 0, 5); assert(!m.fighters[3].potato, 'Erst nach der Pause eine neue');
});
test('Nine Lives rettet einmal je Kampf', () => {
  const m = ring('nine'), f = m.fighters[0]; hit(m, 0, 1, 500); assert(f.alive); assert.equal(f.hp, 1); assert.equal(hit(m, 0, 1, 500), false); run(m, 1.1); f.safe = 0; hit(m, 0, 1, 500); assert(!f.alive); run(m, 5); f.safe = 0; hit(m, 0, 1, 500); assert(!f.alive);
});
test('Headless Chicken kämpft weiter, der Kill zählt danach für den Richtigen', () => {
  const m = ring('headless'), f = m.fighters[0]; hit(m, 0, 2, 500); assert(f.alive && f.headless); assert.equal(m.fighters[2].kills, 0); hit(m, 0, 1, 500); run(m, 1.5); assert(f.alive); hit(m, 3, 0, 900); assert.equal(f.kills, 1);
  run(m, .7); assert(!f.alive); assert.equal(m.fighters[2].kills, 1); assert.equal(m.fighters[1].kills, 0); run(m, 3); assert(f.alive && !f.headless);
});
test('Final Form nach drei Toden ohne Kill, einmal je Kampf', () => {
  const m = ring('final'), f = m.fighters[0], die = () => { f.safe = 0; f.giant = 0; hit(m, 0, 1, 900); assert(!f.alive); run(m, 2.7); assert(f.alive); };
  die(); die(); assert.equal(f.giant, 0); die(); assert(f.giant > 7); die(); die(); die(); assert.equal(f.giant, 0);
});
test('Perks machen aus keinem Treffer, den volles Leben aushält, einen sofortigen Tod', () => {
  for (const id of ['sharp', 'grudge']) { const m = ring(id, 3); m.fighters[0].foe = 1; hit(m, 1, 0, 98); assert(m.fighters[1].alive, id); }
});
test('Lange Kämpfe mit allen Perks bleiben heil', () => {
  const rng = makeRng(3);
  return import('../js/brawl/bots.js').then(({ createBot }) => { for (let s = 0; s < 26; s++) {
    const m = createBrawl({ players: [0, 1, 2, 3].map(i => { const w = Math.floor(rng() * 30); return { name: '', weapon: w, skin: i, perks: [[w, (s + i * 7) % 26, 1 + s % 3]] }; }), seed: s, time: 60, end: 'time', mode: ['ffa', 'team', 'crown', 'lives'][s % 4] }), bots = [0, 1, 2, 3].map(i => createBot('schwer', s + i));
    for (let i = 0; i < 60 * 70 && m.phase !== 'end'; i++) { step(m, bots.map((b, i) => b(m, i, DT)), DT); for (const f of m.fighters) { assert(Number.isFinite(f.x + f.z + f.hp + f.ult)); assert(f.hp <= f.max + .01 && (!f.alive || f.hp > 0)); } }
    assert(m.zones.length < 60); assert(JSON.stringify(snapshot(m)).length < 20000);
  } });
});
