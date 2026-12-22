import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS, PAY, questLog, pickFor, dayOf, minutesLeft } from '../js/brawl/quests.js';
import { WEAPONS, indexOf } from '../js/brawl/weapons.js';

const at = (d, h = 12) => () => new Date(2026, 11, d, h);
// Sucht einen Tag, an dem die Aufgabe dran ist
function dayWith(id) {
  for (let i = 1; i < 400; i++) { const now = () => new Date(2027, 0, i, 12); if (pickFor(dayOf(now())).some(q => q.id === id)) return now; }
  assert.fail(`${id} kommt nie dran`);
}
const of = (log, id) => log.list.find(q => q.id === id);

test('Jeden Tag drei Aufgaben, für alle dieselben: überall, Arena, Battle Royale', () => {
  assert.deepEqual(pickFor('2026-12-22').map(q => q.place), ['any', 'arena', 'royale']);
  assert.deepEqual(pickFor('2026-12-22').map(q => q.id), pickFor('2026-12-22').map(q => q.id));
  const seen = new Set(); let same = 0, last = '';
  for (let i = 0; i < 365; i++) { const ids = pickFor(dayOf(new Date(2027, 0, 1 + i))).map(q => q.id); ids.forEach(id => seen.add(id)); if (ids.join() === last) same++; last = ids.join(); }
  assert.equal(seen.size, Object.values(QUESTS).flat().length); assert.ok(same < 10, `${same} Tage wie der Vortag`);
});
test('Kennungen sind eindeutig, jede Aufgabe kann zählen', () => {
  const all = Object.values(QUESTS).flat();
  assert.equal(new Set(all.map(q => q.id)).size, all.length);
  for (const q of all) { assert.ok(q.goal > 0 && q.text(q.goal)); assert.ok(!!q.add !== !!q.finish, q.id); }
});
test('Zählt nur eigene Kills und meldet das Ziel genau einmal', () => {
  const log = questLog(null, dayWith('kills')), q = of(log, 'kills');
  log.event({ type: 'kill', who: 1, by: 2, weapon: 0 }, 0); log.event({ type: 'kill', who: 0, by: 0, weapon: 0 }, 0);
  assert.equal(of(log, 'kills').have, 0);
  let done = 0; for (let i = 0; i < q.goal + 3; i++) done += log.event({ type: 'kill', who: 1, by: 0, weapon: 0 }, 0).filter(d => d.id === 'kills').length;
  assert.equal(done, 1); assert.equal(of(log, 'kills').have, q.goal); assert.ok(of(log, 'kills').done);
});
test('Nah- und Fernkampf werden getrennt, Kills ohne Waffe zählen für beides nicht', () => {
  const melee = indexOf('axe'), ranged = indexOf('pistol');
  for (const [id, yes, no] of [['melee', melee, ranged], ['ranged', ranged, melee]]) {
    const log = questLog(null, dayWith(id));
    for (const weapon of [no, 'fall', undefined]) log.event({ type: 'kill', who: 1, by: 0, weapon }, 0);
    assert.equal(of(log, id).have, 0, id);
    log.event({ type: 'kill', who: 1, by: 0, weapon: yes }, 0); assert.equal(of(log, id).have, 1, id);
  }
  assert.equal(WEAPONS[melee].atk.kind, 'melee');
});
test('Arena- und Inselaufgaben zählen nur in ihrem Modus', () => {
  const a = questLog(null, dayWith('arena-kills')), r = questLog(null, dayWith('chests'));
  a.event({ type: 'kill', who: 1, by: 0 }, 0, true); assert.equal(of(a, 'arena-kills').have, 0);
  a.event({ type: 'kill', who: 1, by: 0 }, 0, false); assert.equal(of(a, 'arena-kills').have, 1);
  r.event({ type: 'chest', who: 0 }, 0, false); r.event({ type: 'chest', who: 1 }, 0, true); assert.equal(of(r, 'chests').have, 0);
  r.event({ type: 'chest', who: 0 }, 0, true); assert.equal(of(r, 'chests').have, 1);
});
test('Rundenende zählt Siege und Plätze', () => {
  const win = questLog(null, dayWith('arena-win')), top = questLog(null, dayWith('royale-top'));
  win.finish({ won: false, place: 2 }); assert.ok(!of(win, 'arena-win').done);
  assert.deepEqual(win.finish({ won: true, place: 1 }).map(q => [q.id, q.pay]).filter(([id]) => id === 'arena-win'), [['arena-win', PAY.arena]]);
  top.finish({ won: false, place: 11 }, true); assert.ok(!of(top, 'royale-top').done);
  top.finish({ won: false, place: 10 }, true); assert.ok(of(top, 'royale-top').done);
});
test('Stand übersteht Neuladen, Brüche bleiben erhalten, geschafft zahlt nicht noch einmal', () => {
  const now = dayWith('damage'), log = questLog(null, now);
  log.event({ type: 'hit', who: 1, by: 0, dmg: 10.6 }, 0); log.event({ type: 'hit', who: 1, by: 0, dmg: 10.6 }, 0);
  const again = questLog(JSON.parse(JSON.stringify(log.save)), now); assert.equal(of(again, 'damage').have, 21);
  assert.equal(again.event({ type: 'hit', who: 1, by: 0, dmg: 9999 }, 0).length, 1);
  assert.equal(questLog(again.save, now).event({ type: 'hit', who: 1, by: 0, dmg: 9999 }, 0).length, 0);
});
test('Neuer Tag bringt neue Aufgaben, aber erst zwischen zwei Runden', () => {
  let now = at(22, 23); const log = questLog(null, () => now()), first = log.day; log.event({ type: 'dodge', who: 0 }, 0);
  assert.equal(log.refresh(), false); now = at(23, 0); assert.equal(log.day, first);
  assert.equal(log.refresh(), true); assert.equal(log.day, '2026-12-23'); assert.ok(log.list.every(q => q.have === 0));
  assert.ok(questLog({ day: first, have: { kills: 99 } }, now).list.every(q => q.have === 0));
});
test('Kaputte Daten stören nicht', () => {
  const now = at(22), day = dayOf(now());
  for (const bad of [5, 'x', [], { day }, { day, have: 7 }, { day, have: Object.fromEntries(Object.values(QUESTS).flat().map(q => [q.id, 'quatsch'])) }, { day, have: Object.fromEntries(Object.values(QUESTS).flat().map(q => [q.id, -4])) }])
    assert.ok(questLog(bad, now).list.every(q => q.have === 0));
  assert.equal(minutesLeft(new Date(2026, 11, 22, 23, 30)), 30); assert.equal(minutesLeft(new Date(2026, 11, 22, 23, 59, 59)), 1);
});
