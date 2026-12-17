// Geld und Waffensammlung der Arena. Neue Waffen gibt es nur am Automaten, Geld nur für Kämpfe.
import { WEAPONS, RARITY, STARTERS, SORTED, indexOf } from './weapons.js';

export const COST = 50;
export const PRIZE = { leicht: 60, mittel: 100, schwer: 150, online: 150 }; // für den Sieg
export const PLACES = { 2: 20, 3: 10 }; // kleiner Trost, der letzte Platz geht leer aus
export const PER_KILL = 1;

// Macht aus gespeicherten oder kaputten Daten einen gültigen Stand
export function collection(data) {
  const money = Number.isSafeInteger(data?.money) ? Math.min(999999, Math.max(0, data.money)) : 0;
  const known = Array.isArray(data?.owned) ? data.owned.filter(id => indexOf(id) >= 0) : [];
  return { money, owned: [...new Set([...STARTERS, ...known])], paid: typeof data?.paid === 'string' ? data.paid : null };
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

// Erst die Stufe nach ihren Prozenten, dann jede Waffe der Stufe gleich wahrscheinlich
export function draw(rng = Math.random) {
  let x = rng() * Object.values(RARITY).reduce((n, r) => n + r.odds, 0), tier = 'common';
  for (const [id, r] of Object.entries(RARITY)) { tier = id; if ((x -= r.odds) < 0) break; }
  const pool = SORTED.filter(i => WEAPONS[i].rarity === tier);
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
  const forKills = kills * PER_KILL, forPlace = Math.round(share * (won ? PRIZE[kind] ?? PRIZE.mittel : place < of ? PLACES[Math.max(2, place)] ?? 0 : 0));
  state.money += forKills + forPlace;
  if (key) state.paid = key;
  return { kills: forKills, place: forPlace, total: forKills + forPlace };
}
