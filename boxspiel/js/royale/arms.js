// Waffen im Battle Royale. Dieselben Waffen wie in der Arena, aber für eine Insel statt für einen Ring:
// Schusswaffen reichen weit und werden auf Entfernung schwächer, Nahkämpfer springen beim Schlag nach vorn,
// und ein paar Hausgeräte werden geworfen statt geschwungen.
import { WEAPONS } from '../brawl/weapons.js';

// atk ersetzt einzelne Werte aus weapons.js. toss: der Angriff wirft ein Geschoss.
// near: Abstand, den Bots suchen.
const CHANGES = {
  pistol:  { near: 14, atk: { range: 46, time: .36 } },
  nailer:  { near: 11, atk: { range: 32, spread: .045 } },
  stapler: { near: 10, atk: { range: 28 } },
  laser:   { near: 20, atk: { range: 72, wind: .22, time: .95, dmg: 52 } },
  tesla:   { near: 12, atk: { range: 30 } },
  flame:   { near: 5, atk: { range: 9 } },
  bone:    { near: 6, atk: { range: 14 } },
  pizza:   { near: 11, atk: { range: 24 } },
  duck:    { near: 12, atk: { range: 24 } },
  gnome:   { near: 13, atk: { range: 26 } },
  guitar:  { near: 11, atk: { range: 26 } },
  bees:    { near: 12, atk: { range: 24 } },
  bowling: { near: 9, atk: { range: 22 } },
  snow:    { near: 15, atk: { range: 34 } },
  blowgun: { near: 14, atk: { range: 34 } },
  icecream:{ near: 10, atk: { range: 24 } },
  giraffe: { near: 26, atk: { range: 150, time: 3, dmg: 120, spread: .2, close: 70 / 120, peak: 60, zoom: 5 } },
  cement:  { near: 13, atk: { range: 27 } },
  washer:  { near: 13, atk: { range: 30 } },
  bungee:  { near: 4.3, atk: { range: 5.4 } },
  cuckoo:  { near: 2.7, atk: { range: 4.6, time: .48 } },
  plane:   { near: 24, atk: { range: 70 } },
  remote:  { near: 14, atk: { range: 36 } },
  // Schwere Nahkampfwaffen: auf offenem Feld zählt, ob man überhaupt trifft. Mehr Reichweite, schneller ausgeholt,
  // und weniger Rückstoß, damit der Gegner nicht aus der eigenen Reichweite fliegt
  moon:    { near: 3.1, atk: { range: 5.2, wind: .14, time: .5, knock: 2 } },
  scythe:  { near: 2.8, atk: { range: 4.5, wind: .18 } },
  trident: { near: 3.2, atk: { range: 4.9 } },
  lance:   { near: 3.2, atk: { range: 5.2, wind: .12, time: .44, knock: 2 } },
  shark:   { near: 2.7, atk: { range: 4.2 } },
  jack:    { near: 3, atk: { range: 5.1, wind: .1, time: .42, knock: 3 } },
  axe:     { near: 2.4, atk: { range: 4, wind: .14, knock: 3 } },
  paint:   { near: 2.2, atk: { range: 3.8 } },
  mower:   { near: 1.7, atk: { range: 3 } },
  saw:     { near: 1.8, atk: { range: 3 } },
  // Im Ring schlägt man damit zu, auf der Insel fliegt etwas
  pan:     { near: 9, toss: { shot: 'egg', speed: 22, up: 2.4, grav: 11, life: 1.7, boom: 2.2, r: .35, burn: 1.2 }, atk: { kind: 'shot', shot: 'egg', wind: .16, time: .75, dmg: 25, range: 20, gore: .3 } },
  plunger: { near: 9, toss: { shot: 'plunger', speed: 32, life: .8, r: .34 }, atk: { kind: 'shot', shot: 'plunger', wind: .12, time: .55, dmg: 28, range: 24, gore: .4 } },
  shield:  { near: 7, toss: { shot: 'shield', speed: 25, life: 1.4, back: 30, pierce: true, r: .5 }, atk: { kind: 'shot', shot: 'shield', wind: .16, time: .85, dmg: 38, range: 16, gore: .5 } },
  cactus:  { near: 7, toss: { shot: 'needle', speed: 34, life: .55, r: .26, count: 3, fan: .07 }, atk: { kind: 'shot', shot: 'needle', wind: .1, time: .5, dmg: 11, range: 17, gore: .4 } },
  magnet:  { near: 9, toss: { shot: 'meat', speed: 28, up: 1, grav: 5, life: 1, r: .34 }, atk: { kind: 'shot', shot: 'meat', wind: .14, time: .5, dmg: 34, range: 22, gore: 1.2 } },
};
// Stärke auf der Insel, getrennt von der Arena und aus vollen Runden mit 25 Bots eingestellt.
// Was fehlt, hat die Stärke aus weapons.js.
const POWER = {
  wood: 1, // die Startaxt soll schwächer sein als alles aus einer Truhe
  saw: 1.5, axe: 1.7, machete: 1.6, hammer: 1.18, hook: 1.55, flame: 2.35, laser: 0.8, pizza: 1.82,
  duck: 2.1, bone: 2.1, pistol: 0.42, shield: 0.63, pan: 1, nailer: 0.64, bees: 1.18, guitar: 1.3,
  tesla: 1.2, gnome: 1.32, lance: 2.2, plunger: 1.39, stapler: 0.69, mower: 1.8, bowling: 1, shark: 1.7,
  trident: 1.65, scythe: 2.1, moon: 2.3, cactus: 1.58, blowgun: 1.25, jack: 2.28, snow: 1.5, magnet: 1.34,
  icecream: 1.85,
  giraffe: .5,
  pogo: 1.9, cement: 1.12, washer: 1.75, bungee: 2.5, paint: 2.62, plane: .79, remote: 1.38, cuckoo: 2.42, // im Takt trifft sie doppelt: mehr als 2.49 wäre ein Tod mit einem Schlag
};
const melee = w => ({ near: w.near + .3, atk: { range: w.atk.range + .5 } });

export const ARMS = WEAPONS.map(w => { const c = CHANGES[w.id] ?? (w.atk.kind === 'melee' ? melee(w) : {}); return { power: POWER[w.id] ?? w.power, near: c.near ?? w.near, toss: c.toss, atk: { ...w.atk, ...c.atk } }; });

// Geschosse fliegen schneller und länger als im Ring. Mehr als 36 m/s ginge durch dünne Wände.
const FASTER = { splat: [1.65, 1.2], sock: [1.6, 1.3], suds: [1.5, 1.2], duck: [1.7, 1.5], note: [1.55, 1.45], gnome: [1.6, 1.3], pizza: [1.6, 1.15], bee: [1.6, 1.3], bone: [1.15, 1.35], scoop: [1.6, 1.2], snow: [2, 1.1], dart: [1.1, 1.75], ball: [1.6, 1.5], axe: [1.4, 1], hook: [1.15, 1.35], egg: [1.4, 1], nail: [1.25, 1.2], staple: [1.25, 1.2], plunger: [1.4, 1.2] };
export function sling(kind, s) {
  const k = FASTER[kind]; if (!k) return s;
  return { ...s, speed: Math.min(36, s.speed * k[0]), life: s.life * k[1], ...(s.home ? { home: Math.min(20, s.home * k[0]) } : {}), ...(s.back ? { back: s.back * k[0] } : {}) };
}

// Schaden eines Strahls nach Entfernung: bis zur halben Reichweite voll, am Ende noch die Hälfte
export const falloff = (d, range) => 1 - .5 * Math.max(0, Math.min(1, (d / range - .5) / .5));
export const CROWD = 24;  // Ultimates, die im Ring alle treffen, treffen hier alle in diesem Umkreis
export const LUNGE = 5.5; // Sprung nach vorn beim Nahkampfschlag
export const STRIDE = 1.26, TOUGH = .48; // auf offenem Feld laufen Nahkämpfer schneller an und stecken Beschuss besser weg als im Ring

// Nicht in Truhen: die Startwaffe und was nur im Ring Sinn ergibt.
// Voodoo Doll trifft von selbst durch jede Wand, die anderen brauchen eine Menge auf engem Raum.
const UNFIT = new Set(['wood', 'voodoo', 'baguette', 'goose', 'roo', 'mirror', 'zombie']);
export const inChests = i => !UNFIT.has(WEAPONS[i].id);
// Womit man selbst starten darf: höchstens Rare und nichts, was nicht auch in Truhen liegt. Die Holzaxt geht immer.
const EARLY = new Set(['common', 'uncommon', 'rare']);
export const canStart = i => WEAPONS[i]?.id === 'wood' || !!WEAPONS[i] && EARLY.has(WEAPONS[i].rarity) && inChests(i);
