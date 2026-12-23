// Tagesaufgaben: jeden Tag drei neue, für alle dieselben. Eine geht überall, eine in der Arena,
// eine im Battle Royale. Gezählt wird mit den Ereignissen des Kampfs, bezahlt sofort.
import { WEAPONS } from './weapons.js';
import { makeRng } from '../rng.js';

const mineHit = (e, me) => e.by === me && e.who !== me, kind = e => WEAPONS[e.weapon]?.atk.kind;
// add sagt, wie viel ein Ereignis zählt. finish zählt am Ende der Runde: { won, place }
export const QUESTS = {
  any: [
    { id: 'kills', goal: 8, text: n => `Get ${n} kills`, add: (e, me) => e.type === 'kill' && mineHit(e, me) },
    { id: 'damage', goal: 1500, text: n => `Deal ${n} damage`, add: (e, me) => e.type === 'hit' && mineHit(e, me) ? e.dmg : 0 },
    { id: 'ults', goal: 5, text: n => `Use your Ultimate ${n} times`, add: (e, me) => e.type === 'ult' && e.who === me },
    { id: 'melee', goal: 5, text: n => `Get ${n} kills with melee weapons`, add: (e, me) => e.type === 'kill' && mineHit(e, me) && kind(e) === 'melee' },
    { id: 'ranged', goal: 5, text: n => `Get ${n} kills with ranged weapons`, add: (e, me) => e.type === 'kill' && mineHit(e, me) && !!kind(e) && kind(e) !== 'melee' },
    { id: 'rolls', goal: 25, text: n => `Roll ${n} times`, add: (e, me) => e.type === 'dodge' && e.who === me },
  ],
  arena: [
    { id: 'arena-play', goal: 3, text: n => `Finish ${n} arena matches`, finish: () => 1 },
    { id: 'arena-win', goal: 1, text: () => 'Win an arena match', finish: r => r.won },
    { id: 'arena-top', goal: 2, text: n => `Finish first or second ${n} times`, finish: r => r.won || r.place <= 2 },
    { id: 'arena-kills', goal: 12, text: n => `Get ${n} kills in the arena`, add: (e, me) => e.type === 'kill' && mineHit(e, me) },
  ],
  royale: [
    { id: 'chests', goal: 8, text: n => `Open ${n} chests`, add: (e, me) => e.type === 'chest' && e.who === me },
    { id: 'drops', goal: 2, text: n => `Open ${n} supply drops`, add: (e, me) => e.type === 'crate' && e.who === me },
    { id: 'heals', goal: 6, text: n => `Use ${n} snacks or shields`, add: (e, me) => e.type === 'healed' && e.who === me },
    { id: 'royale-kills', goal: 4, text: n => `Get ${n} kills on the island`, add: (e, me) => e.type === 'kill' && mineHit(e, me) },
    { id: 'royale-top', goal: 1, text: () => 'Reach the top 10', finish: r => r.won || r.place <= 10 },
    { id: 'bounces', goal: 5, text: n => `Jump on ${n} bounce pads`, add: (e, me) => e.type === 'bounce' && e.who === me },
  ],
};
export const PLACES = { any: 'Anywhere', arena: 'Arena', royale: 'Battle Royale' };
export const PAY = { any: 40, arena: 50, royale: 60 };

const two = n => String(n).padStart(2, '0');
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
// Mit Konto gilt für alle derselbe Tag. Das Ergebnis zeigt als Ortszeit die Uhrzeit in dieser Zone.
export const ZONE = 'Europe/Zurich';
export const zoned = (d = new Date()) => new Date(d.toLocaleString('en-US', { timeZone: ZONE }));
// Minuten bis Mitternacht, auch am Tag der Zeitumstellung richtig
export const minutesLeft = (d = new Date()) => Math.max(1, Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 60000));

export function pickFor(day) {
  const rng = makeRng([...day].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261));
  return Object.entries(QUESTS).map(([place, list]) => ({ ...list[Math.floor(rng() * list.length)], place, pay: PAY[place] }));
}

// saved ist der gespeicherte Stand { day, have }. Ein anderer Tag oder kaputte Daten fangen neu an.
export function questLog(saved, now = () => new Date()) {
  let day = '', list = [];
  function load(old) {
    day = dayOf(now());
    const have = old?.day === day && old.have && typeof old.have === 'object' ? old.have : {};
    list = pickFor(day).map(q => ({ ...q, have: Math.min(q.goal, Math.max(0, Number(have[q.id]) || 0)) }));
  }
  load(saved);
  const log = {
    get day() { return day; },
    get list() { return list.map(q => ({ id: q.id, place: q.place, pay: q.pay, goal: q.goal, have: Math.floor(q.have), done: q.have >= q.goal, text: q.text(q.goal) })); },
    get save() { return { day, have: Object.fromEntries(list.map(q => [q.id, q.have])) }; },
    set(old) { load(old); }, // Stand vom Server
    left: () => minutesLeft(now()),
    // Nur zwischen zwei Runden aufrufen, damit Mitternacht keine laufende Runde entwertet
    refresh() { if (dayOf(now()) === day) return false; load(null); return true; },
    // Beide geben die eben geschafften Aufgaben zurück
    event: (e, me, royale) => count(royale, q => q.add?.(e, me)),
    finish: (result, royale) => count(royale, q => q.finish?.(result)),
  };
  function count(royale, by) {
    const done = [];
    for (const q of list) {
      if (q.have >= q.goal || q.place !== 'any' && (q.place === 'royale') !== !!royale) continue;
      const n = Number(by(q)) || 0; if (n <= 0) continue;
      q.have = Math.min(q.goal, q.have + n);
      if (q.have >= q.goal) done.push(log.list.find(o => o.id === q.id));
    }
    return done;
  }
  return log;
}
