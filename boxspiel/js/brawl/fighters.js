// Eigenschaften der Figuren, in der Reihenfolge von roster.js. 1 ist normal, hp ist ein Faktor auf 100 Leben.
// jump ist die Sprunghöhe, push der Rückstoß, den man abbekommt, finish der Schaden an fast Toten, dodge der Preis der Rolle.
// gift ist eine Eigenart mit eigener Regel (traits.js), road der Trophäenstand, der die Figur freischaltet.
const PLAIN = { hp: 1, speed: 1, jump: 1, dmg: 1, ult: 1, push: 1, finish: 1, dodge: 1 };
export const LOW = .35; // ab hier gilt jemand als fast tot
export const BASE = 200; // Grundleben, jede Figur hat ihr Vielfaches davon
export const FIGHTERS = [
  { ...PLAIN, ult: 1.2, kind: 'All-rounder', trait: 'Ultimate charges 20% faster' },
  { ...PLAIN, hp: 1.12, speed: .86, jump: .85, push: .7, kind: 'Tank', trait: 'Knocked back 30% less' },
  { ...PLAIN, hp: .9, speed: 1.05, dmg: 1.06, finish: 1.1, kind: 'Hunter', trait: '10% more damage to enemies below 35% health' },
  { ...PLAIN, hp: .96, speed: 1.12, jump: 1.35, dodge: .7, kind: 'Acrobat', trait: 'Dodge rolls cost 30% less stamina' },
  { ...PLAIN, hp: 1.04, gift: 'regrow', road: 150, kind: 'Regrower', trait: 'Grows back one lost limb every 8 seconds' },
  { ...PLAIN, hp: .98, speed: 1.05, jump: 1.2, gift: 'glide', road: 500, kind: 'Glider', trait: 'Hold jump in the air to glide. Costs stamina' },
  { ...PLAIN, hp: .97, speed: 1.06, gift: 'thief', road: 1000, kind: 'Thief', trait: 'Melee hits steal 12 stamina. Senses chests within 25 m' },
  { ...PLAIN, hp: 1.04, speed: .94, gift: 'puff', road: 1800, kind: 'Spike ball', trait: 'Puffs up when hit. Melee attackers take 12% back' },
];
export const REGROW = { every: 8 }; // Sekunden je Körperteil
export const GLIDE = { fall: 2.4, speed: 7.4, grip: 4.5, cost: 20, open: 8 }; // sinken, vorwärts, lenken, Ausdauer pro Sekunde, Mindestausdauer zum Öffnen
export const RICO = { steal: 12, every: .5, sense: 25 }; // every: Pause zwischen zwei Diebstählen, sonst leert eine Kettensäge jeden sofort
export const PUFF = { time: 3, back: .12 };
// Gesperrte Figuren sind im Menü zu sehen und im Waffentest spielbar. Trophäen gibt es erst mit der Trophy Road, bis dahin sind es 0.
export const unlocked = (skin, trophies = 0) => !FIGHTERS[skin].road || trophies >= FIGHTERS[skin].road;
export const stats = f => f.dummy ? PLAIN : FIGHTERS[f.skin] ?? PLAIN;

// Balken im Menü: die Mitte ist normal, gain spreizt die kleinen Unterschiede
const BARS = [['Health', 'hp', 3], ['Speed', 'speed', 2.8], ['Jump', 'jump', 1.1], ['Damage', 'dmg', 6]];
export const bars = skin => BARS.map(([name, key, gain]) => [name, Math.max(.12, Math.min(1, .5 + (FIGHTERS[skin][key] - 1) * gain)), FIGHTERS[skin][key]]);
