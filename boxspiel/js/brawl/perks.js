// Perks: kleine Extras, die auf einer Waffe stecken. Hier stehen nur Werte und Texte,
// die Wirkung steht in perk-rules.js. at sind die Werte für Stufe 1 bis 3.
import { WEAPONS, RARITY } from './weapons.js';

export const PERKS = [
  { id: 'sharp', rarity: 'common', name: 'Sharpened', at: [5, 6, 7], text: n => `${n}% more damage` },
  { id: 'light', rarity: 'common', name: 'Light Grip', at: [5, 6, 7], text: n => `Move ${n}% faster while holding this weapon` },
  { id: 'quick', rarity: 'common', name: 'Quick Hands', at: [12, 14, 16], text: n => `Ability recharges ${n}% faster` },

  { id: 'vampire', rarity: 'uncommon', name: 'Vampire', at: [10, 12, 14], text: n => `Heal ${n}% of the damage you deal` },
  { id: 'heavy', rarity: 'uncommon', name: 'Heavy Hitter', at: [40, 50, 60], text: n => `Hits push enemies back ${n}% further` },
  { id: 'bonesaw', rarity: 'uncommon', name: 'Bone Saw', at: [50, 65, 80], text: n => `Tears off body parts ${n}% more often` },
  { id: 'slip', rarity: 'uncommon', name: 'Slip Hazard', at: [5, 6, 7], text: n => `Enemies slide around in the blood you spill. Puddles last ${n} s` },

  { id: 'sauce', rarity: 'rare', name: 'Hot Sauce', at: [2, 2.4, 2.8], text: n => `Every fifth hit sets the enemy on fire for ${n} s` },
  { id: 'adrenaline', rarity: 'rare', name: 'Adrenaline', at: [25, 30, 35], text: n => `Move ${n}% faster for 3 s after a kill` },
  { id: 'hype', rarity: 'rare', name: 'Hype Man', at: [15, 18, 21], text: n => `A taunt charges your ultimate by ${n}% instead of 5%` },
  { id: 'parts', rarity: 'rare', name: 'Spare Parts', at: [15, 18, 21], text: n => `Walk over a torn-off arm or leg to attach it and heal ${n}` },
  { id: 'sender', rarity: 'rare', name: 'Return to Sender', at: [20, 24, 28], text: n => `When you lose an arm, it slaps whoever cut it off for ${n} damage` },
  { id: 'chicken', rarity: 'rare', name: 'Chicken Out', at: [4, 4.5, 5], text: n => `Below 20% health you shrink and run faster for ${n} s, once per life` },
  { id: 'loan', rarity: 'rare', name: 'Loan Shark', at: [45, 48, 51], text: n => `Start each life with a full ultimate, but only ${n}% health` },

  { id: 'corpse', rarity: 'epic', name: 'Corpse Bomb', at: [30, 35, 40], text: n => `Enemies you kill explode for up to ${n} damage` },
  { id: 'meat', rarity: 'epic', name: 'Meat Shield', at: [40, 48, 56], text: n => `Losing an arm or leg gives you back ${n} health` },
  { id: 'grudge', rarity: 'epic', name: 'Grudge', at: [20, 24, 28], text: n => `${n}% more damage to the last enemy who killed you` },
  { id: 'pinata', rarity: 'epic', name: 'Piñata', at: [16, 20, 24], text: n => `Enemies you kill drop three sweets. Anyone can grab one and heal ${n}` },
  { id: 'rope', rarity: 'epic', name: 'Gut Rope', at: [10, 12, 14], text: n => `Your kill’s guts stay on the floor as a tripwire for ${n} s` },
  { id: 'crowd', rarity: 'epic', name: 'Crowd Favorite', at: [40, 50, 60], text: n => `After a double kill, the crowd throws you ${n * 2} health, ${n}% ultimate charge or a live grenade` },
  { id: 'potato', rarity: 'epic', name: 'Hot Potato', at: [45, 50, 55], text: n => `Your hits stick a bomb to an enemy for ${n} damage. Touching someone passes it on, even to you` },

  { id: 'laugh', rarity: 'legendary', name: 'Last Laugh', at: [50, 56, 62], text: n => `When you die, you drop a live grenade for ${n} damage` },
  { id: 'encore', rarity: 'legendary', name: 'Encore', at: [30, 35, 40], text: n => `After an ultimate, you keep ${n}% of the charge` },

  { id: 'nine', rarity: 'mythic', name: 'Nine Lives', at: [1, 20, 40], text: n => `Once per match, you survive a deadly hit with ${n} health` },
  { id: 'headless', rarity: 'mythic', name: 'Headless Chicken', at: [2, 2.3, 2.6], text: n => `After dying, you keep fighting for ${n} s without a head, at a quarter of your damage` },
  { id: 'final', rarity: 'mythic', name: 'Final Form', at: [8, 9, 10], text: n => `Once per match, after three deaths in a row without a kill, you return as a giant for ${n} s` },
];
export const LEVELS = 3, PERK_COST = 75, REFUND = 25; // REFUND: Trostgeld, wenn der Perk schon voll ist
export const perkIndex = id => PERKS.findIndex(p => p.id === id);
export const perkText = (i, level = 1) => PERKS[i].text(PERKS[i].at[level - 1]);
// Was in der Todesmeldung steht, wenn ein Perk getötet hat
export const PERK_KILL = { corpse: 'Corpse Bomb', laugh: 'Last Laugh', potato: 'Hot Potato', sender: 'Return to Sender', crowd: 'A gift from the crowd', rope: 'Gut Rope' };
// Liegt nur herum und tut Bots nichts, sie müssen nicht fliehen
export const HARMLESS = new Set(['door', 'blood', 'limb', 'candy', 'rope']);

// Erst die Stufe nach ihren Prozenten, dann jeder Perk der Stufe gleich wahrscheinlich
export function drawPerk(rng = Math.random) {
  let x = rng() * Object.values(RARITY).reduce((n, r) => n + r.odds, 0), tier = 'common';
  for (const [id, r] of Object.entries(RARITY)) { tier = id; if ((x -= r.odds) < 0) break; }
  const pool = [...PERKS.keys()].filter(i => PERKS[i].rarity === tier);
  return pool[Math.floor(rng() * pool.length)];
}

// Ausrüstung eines Spielers als Liste [Waffe, Perk, Stufe]. Kaputtes fliegt raus, jede Waffe hat höchstens einen Perk.
export function cleanFits(list) {
  const out = {}, used = new Set();
  if (Array.isArray(list)) for (const row of list.slice(0, PERKS.length)) {
    if (!Array.isArray(row)) continue;
    const [w, p, level] = row;
    if (!Number.isInteger(w) || !WEAPONS[w] || !Number.isInteger(p) || !PERKS[p] || ![1, 2, 3].includes(level) || out[w] || used.has(p)) continue;
    out[w] = [p, level]; used.add(p);
  }
  return out;
}
// Dieselbe Liste, geprüft, zum Aufheben auf dem Server
export const tidyFits = list => Object.entries(cleanFits(list)).map(([w, [p, level]]) => [Number(w), p, level]);
// Bots bekommen nur dann einen zufälligen Perk, wenn auch ein Mensch einen dabeihat
export function armBots(players, rng = Math.random) {
  if (!players.some(p => !p.bot && p.perks?.length)) return players;
  return players.map(p => p.bot && !p.perks?.length ? { ...p, perks: [[p.weapon, drawPerk(rng), 1]] } : p);
}
