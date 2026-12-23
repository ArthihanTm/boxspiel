// Shop, Trophäenstraße und Tagesgeschenk ohne Konto. Alles liegt nur in diesem Browser.
// Die Antworten sehen aus wie die vom Server, damit die Menüs keinen Unterschied kennen. Edelsteine für Geld gibt es hier nicht.
import { DAILY, LOCKED, ROAD, SKINS, fighterId, fighterOf, skinIndex, tidyCoats } from './economy.js';
import { offersFor, outcome } from './market.js';
import { dayOf } from './quests.js';

const MAX = 999999, whole = n => Number.isSafeInteger(n) ? Math.min(MAX, Math.max(0, n)) : 0, list = v => Array.isArray(v) ? [...new Set(v)] : [];
const refuse = reason => { throw Object.assign(new Error(reason), { reason }); };

// Macht aus gespeicherten oder kaputten Daten den Teil des Stands, den es früher nur mit Konto gab
export function pouch(d) {
  return {
    trophies: whole(d?.trophies), gems: whole(d?.gems), fighters: list(d?.fighters).filter(id => LOCKED.includes(id)).map(fighterOf), skins: list(d?.skins).filter(id => typeof id === 'string' && skinIndex(id) >= 0),
    coats: tidyCoats(list(d?.coats).map(skinIndex)), road: list(d?.road).filter(at => ROAD.some(r => r.at === at)),
    gifts: whole(d?.gifts), gifted: typeof d?.gifted === 'string' ? d.gifted : null, bought: list(d?.bought).filter(id => typeof id === 'string').slice(-60),
  };
}
export const packed = s => ({ trophies: s.trophies, gems: s.gems, fighters: s.fighters.map(fighterId), skins: s.skins, coats: s.coats.map(n => SKINS[n].id), road: s.road, gifts: s.gifts, gifted: s.gifted, bought: s.bought });

// s ist der Stand im Menü und wird direkt geändert
export function pocket(s, { now = () => new Date(), rng = Math.random } = {}) {
  const later = days => { const d = now(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days); }, today = () => dayOf(now());
  const monday = () => (now().getDay() + 6) % 7; // Tage seit Montag
  const ids = () => ({ ...s, fighters: s.fighters.map(fighterId) });
  function take(what) {
    const r = outcome(ids(), what, rng);
    s.money += r.coins ?? 0; s.gems += r.gems ?? 0; if (r.double) return r;
    if (r.perk) s.perks[r.perk] = r.level;
    if (r.weapon) s.owned.push(r.weapon);
    if (r.fighter) s.fighters.push(fighterOf(r.fighter));
    if (r.skin) s.skins.push(r.skin);
    return r;
  }
  function shop() {
    const { daily, weekly, fighters } = offersFor(ids(), new Set(s.bought), today(), dayOf(later(-monday())));
    return { daily: { ends: later(1).toISOString(), list: daily }, weekly: { ends: later(7 - monday()).toISOString(), list: weekly }, fighters: { list: fighters } };
  }
  const ways = {
    claim({ step }) {
      const what = ROAD.find(r => r.at === step); if (!what) refuse('bad');
      if (s.trophies < step) refuse('early');
      if (s.road.includes(step)) refuse('again');
      s.road.push(step); return { result: take(what) };
    },
    gift() {
      if (!gift().ready) refuse('again');
      const day = s.gifts % DAILY.length; s.gifts++; s.gifted = today(); return { result: { ...take(DAILY[day]), day: day + 1 } };
    },
    shop: () => ({ shop: shop() }),
    buy({ offer: id }) {
      const { daily, weekly, fighters } = shop(), offer = [...daily.list, ...weekly.list, ...fighters.list].find(o => o.id === id), purse = offer?.currency === 'gems' ? 'gems' : 'money';
      if (!offer) refuse('ended');
      if (offer.bought) refuse('again');
      if (s[purse] < offer.price) refuse('money');
      s[purse] -= offer.price; s.bought.push(id); return { result: take(offer), shop: shop() };
    },
  };
  const gift = () => ({ count: s.gifts, ready: s.gifted !== today(), ends: later(1).toISOString() });
  return {
    gift, call: (name, body = {}) => Object.hasOwn(ways, name) ? ways[name](body) : refuse('off'),
    // Trophäen aus einem schnellen Online-Kampf, nie unter null
    cups(n) { const change = Math.max(-s.trophies, n); s.trophies += change; return change; },
  };
}
