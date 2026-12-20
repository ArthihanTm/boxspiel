// Eigenschaften der vier Figuren, in der Reihenfolge von roster.js. 1 ist normal, hp ist ein Faktor auf 100 Leben.
// jump ist die Sprunghöhe, push der Rückstoß, den man abbekommt, finish der Schaden an fast Toten, dodge der Preis der Rolle.
const PLAIN = { hp: 1, speed: 1, jump: 1, dmg: 1, ult: 1, push: 1, finish: 1, dodge: 1 };
export const LOW = .35; // ab hier gilt jemand als fast tot
export const BASE = 200; // Grundleben, jede Figur hat ihr Vielfaches davon
export const FIGHTERS = [
  { ...PLAIN, ult: 1.2, kind: 'All-rounder', trait: 'Ultimate charges 20% faster' },
  { ...PLAIN, hp: 1.12, speed: .86, jump: .85, push: .7, kind: 'Tank', trait: 'Knocked back 30% less' },
  { ...PLAIN, hp: .9, speed: 1.05, dmg: 1.06, finish: 1.1, kind: 'Hunter', trait: '10% more damage to enemies below 35% health' },
  { ...PLAIN, hp: .96, speed: 1.12, jump: 1.35, dodge: .7, kind: 'Acrobat', trait: 'Dodge rolls cost 30% less stamina' },
];
export const stats = f => f.dummy ? PLAIN : FIGHTERS[f.skin] ?? PLAIN;

// Balken im Menü: die Mitte ist normal, gain spreizt die kleinen Unterschiede
const BARS = [['Health', 'hp', 3], ['Speed', 'speed', 2.8], ['Jump', 'jump', 1.1], ['Damage', 'dmg', 6]];
export const bars = skin => BARS.map(([name, key, gain]) => [name, Math.max(.12, Math.min(1, .5 + (FIGHTERS[skin][key] - 1) * gain)), FIGHTERS[skin][key]]);
