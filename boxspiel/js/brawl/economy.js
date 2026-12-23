// Preise, Belohnungen und Skins. Alle Zahlen dazu stehen nur hier, Browser und Server laden dieselbe Datei.
import { WEAPONS, SORTED, RARITY, STARTERS, indexOf } from './weapons.js';
import { PERKS, LEVELS, perkIndex } from './perks.js';
import { FIGHTERS } from './fighters.js';
import { BOXERS } from '../roster.js';
import { makeRng } from '../rng.js';

export const DOUBLE_WEAPON = 50; // Münzen für eine Waffe oder Figur, die man schon hat
// Nur auf der Trophäenstraße: nicht im Automaten, nicht im Shop
export const EXCLUSIVE = ['piggy', 'bungee', 'giraffe', 'cuckoo'];
export const exclusive = i => EXCLUSIVE.includes(WEAPONS[i].id);

// --- Trophäen, nur in schnellen Online-Kämpfen ---
export const TROPHIES = {
  royale: [[1, 30], [3, 20], [10, 10], [15, 0], [25, -5]], // bis zu diesem Platz
  arena: { first: 12, second: 5, middle: 0, last: -4 },
};
// Bei Gleichstand an der Spitze gewinnt niemand, das zählt wie Platz zwei
export function trophyChange(royale, { won, place, of }) {
  const spot = won ? 1 : Math.max(2, place), { first, second, middle, last } = TROPHIES.arena;
  if (royale) return (TROPHIES.royale.find(([to]) => spot <= to) ?? TROPHIES.royale.at(-1))[1];
  return won ? first : place >= of && of > 1 ? last : spot === 2 ? second : middle;
}

// Was ein Kampf an Trophäen bringt. open: schneller Kampf, nur dort gibt es welche. Wer geht, wird Letzter.
// Wer spät einen Bot übernimmt, kann nichts verlieren und in der Arena auch nichts gewinnen: dort reicht sonst ein guter Platz des Bots in den letzten Sekunden.
export const LATE = 20; // Sekunden: wer später dazukommt, bekommt in der Arena keinen Lohn für den Platz
export function trophiesFor({ open, royale, late, ranked, left, spot }) {
  if (!open || !ranked && !royale) return 0;
  const n = trophyChange(!!royale, left ? { won: false, place: spot.of, of: spot.of } : spot);
  return late ? Math.max(0, n) : n;
}

// --- Trophäenstraße ---
export const ROAD = [
  { at: 50, coins: 100 }, { at: 100, perk: 'quick' }, { at: 150, fighter: 'axel' }, { at: 200, gems: 10 }, { at: 300, weapon: 'piggy' },
  { at: 400, coins: 200 }, { at: 500, fighter: 'nutmeg' }, { at: 600, perk: 'adrenaline' }, { at: 700, gems: 20 }, { at: 800, weapon: 'bungee' },
  { at: 900, coins: 300 }, { at: 1000, fighter: 'rico' }, { at: 1100, perk: 'meat' }, { at: 1200, gems: 30 }, { at: 1300, weapon: 'giraffe' },
  { at: 1400, coins: 500 }, { at: 1500, perk: 'encore' }, { at: 1650, gems: 50 }, { at: 1800, fighter: 'puff' }, { at: 2000, weapon: 'cuckoo' },
];

// --- Tagesgeschenk: sieben Tage, dann von vorn. Ein verpasster Tag setzt nichts zurück. ---
export const DAILY = [{ coins: 25 }, { gems: 5 }, { coins: 50 }, { perk: true }, { gems: 10 }, { coins: 100 }, { weapon: true }]; // true: zufällig wie im Automaten

// --- Figuren ---
export const fighterId = i => BOXERS[i].name.toLowerCase();
export const fighterOf = id => BOXERS.findIndex(b => b.name.toLowerCase() === id);
export const LOCKED = [...FIGHTERS.keys()].filter(i => FIGHTERS[i].road).map(fighterId);

// --- Skins: nur Farbe und Muster. Jeder gehört zu einer Waffe. ---
export const SKINS = [
  { id: 'leopard', weapon: 'pistol', name: 'Pink Leopard', price: 80 },
  { id: 'picnic', weapon: 'pan', name: 'Picnic Time', price: 80 },
  { id: 'candy', weapon: 'baguette', name: 'Candy Cane', price: 100 },
  { id: 'melon', weapon: 'hammer', name: 'Melon Smasher', price: 100 },
  { id: 'hotrod', weapon: 'saw', name: 'Hot Rod', price: 140 },
  { id: 'galaxy', weapon: 'bowling', name: 'Pocket Galaxy', price: 140 },
  { id: 'zebra', weapon: 'guitar', name: 'Zebra Crossing', price: 160 },
  { id: 'molten', weapon: 'scythe', name: 'Molten Core', price: 200 },
];
export const skinIndex = id => SKINS.findIndex(s => s.id === id);
const PAINTED = SKINS.map(s => indexOf(s.weapon));
export const skinsFor = weapon => SKINS.filter((_, n) => PAINTED[n] === weapon);
// coats: Nummern der angelegten Skins. Zurück kommt der Skin für diese Waffe oder -1.
export const coatOf = (coats, weapon) => coats?.find(n => PAINTED[n] === weapon) ?? -1;

// Nur gültige Nummern und je Waffe höchstens ein Skin
export const tidyCoats = list => (Array.isArray(list) ? list : []).filter((n, i, all) => Number.isInteger(n) && n >= 0 && n < SKINS.length && !all.slice(0, i).some(o => SKINS[o]?.weapon === SKINS[n].weapon)).slice(0, SKINS.length);

// --- Shop ---
export const PRICES = { // [Waffe, Perk] in Edelsteinen
  common: [40, 30], uncommon: [60, 50], rare: [120, 90], epic: [250, 180], legendary: [500, 350], mythic: [800, 600],
};
export const COINS_PER_GEM = 5; // Angebote gegen Münzen kosten so viel mal den Preis in Edelsteinen
export const FIGHTER_PRICE = 400;
export const DAILY_OFFERS = { coins: 3, gems: 3 }, WEEKLY_OFFERS = 3;
export const PACKS = [ // price in Rappen
  { id: 'small', gems: 80, price: 100 }, { id: 'medium', gems: 500, price: 500 }, { id: 'large', gems: 1200, price: 1000 },
];
export const CURRENCY = 'chf';
export const francs = price => 'CHF ' + (price % 100 ? (price / 100).toFixed(2) : price / 100);

export function priceOf(offer) {
  if (offer.fighter) return FIGHTER_PRICE;
  if (offer.skin) return SKINS[skinIndex(offer.skin)].price;
  const [weapon, perk] = PRICES[offer.weapon ? WEAPONS[indexOf(offer.weapon)].rarity : PERKS[perkIndex(offer.perk)].rarity], gems = offer.weapon ? weapon : perk;
  return offer.currency === 'coins' ? gems * COINS_PER_GEM : gems;
}
export const offerId = (period, o) => [period, ...['weapon', 'perk', 'skin', 'fighter'].filter(k => o[k]).map(k => k + '.' + o[k])].join(':');

const hash = text => makeRng([...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261));
// Mischt eine Liste nach Gewicht: Seltenes steht öfter weiter hinten
function shuffle(list, weight, rng) {
  return list.map(o => [-Math.log(1 - rng()) / weight(o), o]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
}
const SLOTS = SORTED.filter(i => !exclusive(i) && !STARTERS.includes(WEAPONS[i].id));
// Die Reihe der Angebote ist für alle gleich. Jeder sieht die ersten, die er noch nicht hat.
// Die Währung gehört zum Angebot und hängt nicht vom Spieler ab.
export function dailyRow(day) {
  const rng = hash('shop ' + day), odds = o => Math.sqrt(RARITY[o.rarity].odds); // die Wurzel holt Seltenes öfter nach vorn als der Automat
  const guns = shuffle(SLOTS.map(i => WEAPONS[i]), odds, rng), perks = shuffle(PERKS, odds, rng);
  const row = Array.from({ length: Math.max(guns.length, perks.length) }, (_, n) => [guns[n] && { weapon: guns[n].id, currency: n % 2 ? 'gems' : 'coins' }, perks[n] && { perk: perks[n].id, currency: n % 2 ? 'coins' : 'gems' }]).flat().filter(Boolean);
  return row.map(o => ({ ...o, price: priceOf(o) }));
}
export const weeklyRow = week => shuffle(SKINS, () => 1, hash('week ' + week)).map(s => ({ skin: s.id, currency: 'gems', price: s.price }));
// has: Stand des Spielers mit owned, perks, skins und fighters
export function lacks(has, o) {
  if (o.weapon) return !has.owned.includes(o.weapon);
  if (o.perk) return (has.perks[o.perk] ?? 0) < LEVELS;
  if (o.skin) return !has.skins.includes(o.skin);
  return !has.fighters.includes(o.fighter);
}
export function pickDaily(day, has) {
  const row = dailyRow(day).filter(o => lacks(has, o)), out = [];
  for (const [currency, n] of Object.entries(DAILY_OFFERS)) out.push(...row.filter(o => o.currency === currency).slice(0, n));
  const all = Object.values(DAILY_OFFERS).reduce((a, b) => a + b);
  return [...out, ...row.filter(o => !out.includes(o))].slice(0, all); // fehlt eine Sorte, rückt die andere nach
}
export const pickWeekly = (week, has) => weeklyRow(week).filter(o => lacks(has, o)).slice(0, WEEKLY_OFFERS);
export const pickFighters = has => LOCKED.map(fighter => ({ fighter, currency: 'gems', price: FIGHTER_PRICE })).filter(o => lacks(has, o));
