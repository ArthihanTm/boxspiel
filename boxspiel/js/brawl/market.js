// Regeln für Belohnungen und Shop, für Server und Browser dieselben. Hier wird nur entschieden, gespeichert wird woanders:
// mit Konto in server/progress.js, ohne Konto in pocket.js.
import { indexOf, WEAPONS } from './weapons.js';
import { PERKS, LEVELS, REFUND, drawPerk, perkIndex } from './perks.js';
import { draw, owns } from './collection.js';
import { DOUBLE_WEAPON, offerId, pickDaily, pickFighters, pickWeekly } from './economy.js';

// Was aus einer Belohnung oder einem Kauf wird. s: Stand mit owned, perks, fighters und skins (Kennungen).
// what: { coins | gems | weapon | perk | fighter | skin }, true steht für etwas Zufälliges wie im Automaten.
// double: das hat man schon, dafür gibt es Münzen.
export function outcome(s, what, rng) {
  for (const currency of ['coins', 'gems']) if (what[currency]) return { [currency]: what[currency] };
  if (what.perk) {
    const perk = PERKS[what.perk === true ? drawPerk(rng) : perkIndex(what.perk)].id, level = s.perks[perk] ?? 0;
    return level >= LEVELS ? { perk, level, coins: REFUND, double: true } : { perk, level: level + 1 };
  }
  if (what.weapon) {
    const i = what.weapon === true ? draw(rng) : indexOf(what.weapon), weapon = WEAPONS[i].id;
    return owns(s, i) ? { weapon, coins: DOUBLE_WEAPON, double: true } : { weapon };
  }
  const [field, has] = what.fighter ? ['fighter', s.fighters] : ['skin', s.skins];
  return { [field]: what[field], ...(has.includes(what[field]) && { coins: DOUBLE_WEAPON, double: true }) };
}

// Angebote für einen Tag und eine Woche. Was man daraus schon gekauft hat, bleibt als gekauft stehen und rückt nicht nach.
// bought: Kennungen der Käufe aus der letzten Zeit
export function offersFor(s, bought, day, week) {
  const before = period => { // Besitz ohne die Käufe aus diesem Zeitraum
    const got = [...bought].filter(id => id.startsWith(period + ':')).map(id => id.slice(period.length + 1)), out = { ...s, perks: { ...s.perks } };
    out.owned = s.owned.filter(id => !got.includes('weapon.' + id)); out.skins = s.skins.filter(id => !got.includes('skin.' + id));
    for (const id of got) if (id.startsWith('perk.') && out.perks[id.slice(5)]) out.perks[id.slice(5)]--;
    return out;
  };
  const mark = (period, list) => list.map(o => { const id = offerId(period, o); return { ...o, id, bought: bought.has(id) }; });
  return { daily: mark(day, pickDaily(day, before(day))), weekly: mark('w' + week, pickWeekly(week, before('w' + week))), fighters: mark('fighters', pickFighters(s)) };
}
