// Geld, Waffen und Perks der Arena. Neues gibt es nur an den Automaten, Geld nur für Kämpfe.
import { WEAPONS, RARITY, STARTERS, SORTED, indexOf } from './weapons.js';
import { exclusive } from './economy.js';
import { PERKS, LEVELS, PERK_COST, REFUND, perkIndex, drawPerk } from './perks.js';

export const COST = 50;
export const PRIZE = { leicht: 60, mittel: 100, schwer: 150, online: 150 }; // für den Sieg
export const PLACES = { 2: 20, 3: 10 }; // kleiner Trost, der letzte Platz geht leer aus
const crowdPrize = p => PLACES[p] ?? (p <= 5 ? 8 : p <= 10 ? 5 : 0); // unter vielen lohnt sich auch ein Platz in den besten zehn
export const PER_KILL = 1;

// Macht aus gespeicherten oder kaputten Daten einen gültigen Stand
export function collection(data) {
  const money = Number.isSafeInteger(data?.money) ? Math.min(999999, Math.max(0, data.money)) : 0;
  const known = Array.isArray(data?.owned) ? data.owned.filter(id => indexOf(id) >= 0) : [];
  // perks: Stufe je Perk. worn: welcher Perk auf welcher Waffe steckt, jeder nur einmal
  const perks = {}, worn = {};
  for (const { id } of PERKS) { const n = data?.perks?.[id]; if (Number.isInteger(n) && n > 0) perks[id] = Math.min(LEVELS, n); }
  for (const w of WEAPONS) { const id = data?.worn?.[w.id]; if (typeof id === 'string' && Object.hasOwn(perks, id) && !Object.values(worn).includes(id)) worn[w.id] = id; }
  return { money, owned: [...new Set([...STARTERS, ...known])], perks, worn, paid: typeof data?.paid === 'string' ? data.paid : null };
}
export const perkLevel = (state, p) => state.perks[PERKS[p].id] ?? 0;
export const perkOn = (state, weapon) => perkIndex(state.worn[WEAPONS[weapon].id]);
// Steckt einen Perk um, -1 nimmt ihn ab. Er verlässt dabei die Waffe, auf der er bisher saß.
export function wear(state, weapon, p) {
  if (p >= 0 && !perkLevel(state, p)) return false;
  const id = p >= 0 ? PERKS[p].id : null;
  for (const [w, old] of Object.entries(state.worn)) if (old === id || w === WEAPONS[weapon].id) delete state.worn[w];
  if (id) state.worn[WEAPONS[weapon].id] = id;
  return true;
}
// Für den Kampf: [Waffe, Perk, Stufe]
export const fitsOf = state => Object.entries(state.worn).map(([w, id]) => [indexOf(w), perkIndex(id), state.perks[id]]);
// Doppelte machen den Perk stärker, ist er schon voll, gibt es etwas Geld zurück
export function rollPerk(state, rng = Math.random) {
  if (state.money < PERK_COST) return null;
  state.money -= PERK_COST;
  const perk = drawPerk(rng), { id } = PERKS[perk], had = state.perks[id] ?? 0, refund = had >= LEVELS ? REFUND : 0;
  if (refund) state.money += refund; else state.perks[id] = had + 1;
  return { perk, fresh: !had, level: state.perks[id], refund };
}
export const owns = (state, i) => state.owned.includes(WEAPONS[i].id);
export const ownedList = state => SORTED.filter(i => owns(state, i));
// Drei verschiedene eigene Waffen kommen mit in den Kampf, die erste ist die Startwaffe.
// saved sind gespeicherte Kennungen, first die Waffe aus der Zeit vor der Auswahl.
export const KIT = 3;
export function loadout(state, saved, first = -1) {
  const old = Array.isArray(saved) ? saved.map(indexOf) : [first];
  return [...new Set([...old.filter(i => i >= 0 && i < WEAPONS.length && owns(state, i)), ...ownedList(state)])].slice(0, KIT);
}

export const SLOTS = SORTED.filter(i => !exclusive(i)); // was der Automat hergibt
// Erst die Stufe nach ihren Prozenten, dann jede Waffe der Stufe gleich wahrscheinlich
export function draw(rng = Math.random) {
  let x = rng() * Object.values(RARITY).reduce((n, r) => n + r.odds, 0), tier = 'common';
  for (const [id, r] of Object.entries(RARITY)) { tier = id; if ((x -= r.odds) < 0) break; }
  const pool = SLOTS.filter(i => WEAPONS[i].rarity === tier);
  return pool[Math.floor(rng() * pool.length)];
}
export function roll(state, rng = Math.random) {
  if (state.money < COST) return null;
  state.money -= COST;
  const weapon = draw(rng), fresh = !owns(state, weapon);
  if (fresh) state.owned.push(WEAPONS[weapon].id);
  return { weapon, fresh };
}
// result: { won, place, of, kills }. Zurück kommt die Aufteilung für die Anzeige.
// key kennzeichnet einen Online-Kampf, damit Neuladen den Sieg nicht zweimal auszahlt
export function reward(state, kind, { won, place, of, kills }, key = null, share = 1) {
  if (key && state.paid === key) return null;
  const forKills = kills * PER_KILL, forPlace = Math.round(share * (won ? PRIZE[kind] ?? PRIZE.mittel : place >= of ? 0 : of > 4 ? crowdPrize(Math.max(2, place)) : PLACES[Math.max(2, place)] ?? 0));
  state.money += forKills + forPlace;
  if (key) state.paid = key;
  return { kills: forKills, place: forPlace, total: forKills + forPlace };
}
