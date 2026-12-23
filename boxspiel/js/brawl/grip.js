// Lokale Achsen des Kämpfers: +Y oben, +Z vorwärts. Die Modellachsen der
// Vorschau bleiben unangetastet. Hand, zweite Pfote und Mündung gehören
// auch bei einem Handwechsel immer zum selben lokalen Koordinatensystem.
import { V, clamp, lerp } from '../art.js';

const Y = V(0, 1, 0), Z = V(0, 0, 1), offset = V(), side = V(), cross = V();
const ease = x => x * x * (3 - 2 * x);
export const OVERHEAD = new Set(['axe', 'hammer', 'hook', 'wood', 'pan', 'goose', 'moon', 'cactus', 'magnet', 'zombie', 'cuckoo', 'paint']);
export const THRUST = new Set(['lance', 'plunger', 'shark', 'trident', 'jack', 'roo']); // werden nach vorne gestoßen
export const LONG = new Set(['axe', 'wood', 'hammer']);
const grips = {
  wood:   { palm: [0, .2, 0], brace: [0, -.115, 0] },
  axe:    { palm: [0, .2, 0], brace: [0, -.12, 0] },
  hammer: { palm: [0, .2, 0], brace: [0, -.12, 0] },
  saw:    { palm: [0, -.015, -.18], brace: [.184, .055, .21], tip: [0, 0, 1.37] },
  flame:  { palm: [0, -.19, -.09], brace: [0, -.15, .28], tip: [0, .04, .97] },
  laser:  { palm: [0, -.17, .18], brace: [0, -.063, .48], tip: [0, .15, .69] },
  duck:   { palm: [0, -.07, .17], tip: [0, .26, .63] },
  bone:   { palm: [0, -.175, -.02], brace: [0, -.085, .4], tip: [0, .035, .92] },
  pistol: { palm: [0, -.1, -.01], tip: [0, .08, .5] },
  nailer: { palm: [0, -.14, .02], brace: [0, -.14, .3], tip: [0, .05, .76] },
  bees:   { palm: [0, -.16, 0], brace: [0, -.13, .32], tip: [0, .09, .5] },
  guitar: { palm: [0, -.045, .04], brace: [0, .015, .47], tip: [0, .055, 1.065] },
  tesla:  { palm: [0, 0, -.035], tip: [0, 0, 1.04] },
  gnome:  { palm: [0, -.19, .08], brace: [0, -.14, .49], tip: [0, .05, .74] },
  lance:  { palm: [0, 0, 0], tip: [0, 0, 1.45] },
  plunger: { palm: [0, 0, .06], tip: [0, 0, .98] },
  trident: { palm: [0, 0, .01], tip: [0, 0, 1.36] },
  shark:   { palm: [0, .02, -.1], brace: [.07, -.13, .5], tip: [0, 0, 1.2] },
  stapler: { palm: [0, -.1, .07], tip: [0, .03, .72] },
  bowling: { palm: [-.14, -.135, .19], brace: [.14, -.135, .31], tip: [0, .1, .52] },
  voodoo:  { palm: [0, -.06, .13], brace: [.2, .1, .06], tip: [0, .16, .22] },
  mower:   { palm: [0, 0, 0], brace: [.2, 0, 0], tip: [0, -.56, 1.36] },
  goose:   { palm: [0, -.05, .01] },
  moon:    { palm: [0, .144, 0], brace: [0, -.128, 0] },
  baguette: { palm: [0, .02, 0] },
  cactus:  { palm: [0, .02, 0] },
  magnet:  { palm: [0, -.02, 0] },
  zombie:  { palm: [0, .12, 0] },
  mirror:  { palm: [0, .12, 0] },
  blowgun: { palm: [0, -.05, .2], brace: [0, -.06, .5], tip: [0, 0, 1.02] },
  jack:    { palm: [0, -.24, .015], brace: [.18, -.16, .26], tip: [0, 0, .8] },
  roo:     { palm: [0, -.16, -.1], brace: [.14, -.22, .16], tip: [0, .11, .7] },
  snow:    { palm: [0, -.2, .02], brace: [0, -.15, .42], tip: [0, .02, .7] },
  icecream: { palm: [0, -.18, .055], brace: [0, -.18, .54], tip: [0, .08, .82] },
  scythe:  { palm: [.02, .3, 0], brace: [0, -.16, 0] },
  giraffe: { palm: [0, -.15, -.09], brace: [0, -.15, .3], tip: [0, .03, 1.19] },
  pogo:    { palm: [0, .02, 0], bar: [.2, -.04, 0] }, // bar: beide Enden des Lenkers
  piggy:   { palm: [0, .02, 0] },
  cement:  { palm: [0, -.19, -.07], brace: [0, -.21, .38], tip: [0, .1, .6] },
  washer:  { palm: [-.16, -.19, .1], brace: [.16, -.19, .22], tip: [0, .02, .42] },
  bungee:  { palm: [0, .02, 0] },
  paint:   { palm: [0, .02, 0] },
  plane:   { palm: [0, 0, 0], tip: [0, .16, .62] },
  remote:  { palm: [0, -.09, .01], tip: [0, .035, .37] },
  cuckoo:  { palm: [0, 0, 0] },
};
export const GUNS = new Set(Object.keys(grips).filter(id => grips[id].tip));
export const braced = id => !!grips[id]?.brace;

// Grundhaltung auf dem Podest. Griffhöhe und Abstand sind in Körperkoordinaten,
// alle Kontaktpunkte bleiben im lokalen Raum der jeweiligen Waffe.
//                        Seite  Höhe  Vorne  Größe  Drehung um den Stiel
const upright = {
  wood:    [.29, 1.25, .545, 1.09, -.51],
  axe:     [.37, 1.18, .65, .91, -.24],
  hammer:  [.328, 1.15, .62, .975, -.29],
  scythe:  [.277, 1.25, .54, .94, 0],
  moon:    [.342, 1.15, .59, .91, .49],
  shield:  [.38, 1.02, .49, 1, .17],
  pizza:   [.49, .86, .4, 1, .24],
  hook:    [.47, 1.03, .39, 1.03, -.38],
  goose:   [.52, .98, .39, .9, -.17],
  machete: [.505, 1.065, .41, 1, .21],
  pan:     [.475, 1.08, .39, 1.04, .3],
  cactus:  [.55, 1.04, .39, .94, .24],
  mirror:  [.51, 1.02, .39, .99, .32],
  pogo:    [.53, .98, .39, .96, .3],
  piggy:   [.53, 1.02, .39, 1, .3],
  bungee:  [.5, 1, .39, 1, .2],
  paint:   [.55, 1, .39, 1, .25],
  cuckoo:  [.54, 1, .39, 1, .3],
};
// Zweihändig vor der Brust oder mit dem Lauf nach oben neben der Schulter.
//                     Seite  Höhe  Vorne  Größe  Richtung (horizontal, vertikal)
const carry = {
  pistol:  [.425, 1.15, .45, 1.13, -.35, .46],
  stapler: [.42, 1.04, .34, .98, -.16, .27],
  plunger: [.39, 1.04, .34, .94, -.16, 1.16],
  lance:   [.44, .93, .36, .92, .025, 1.47],
  trident: [.42, .94, .36, .94, .025, 1.43],
  tesla:   [.41, 1.05, .34, .97, -.14, 1.17],
  duck:    [.5, .93, .41, 1, -.09, .04],
  bowling: [.19, .94, .45, 1, .26, .03],
  voodoo:  [.204, .94, .47, 1.09, .15, .01],
  shark:   [.31, .98, .39, .93, 1.07, .2],
  jack:    [.25, .89, .4, .9, .78, .05],
  roo:     [.22, .78, .47, .82, .8, 0],
  icecream:[.104, .739, .525, .736, 1.54, -.01],
  blowgun: [.31, 1.06, .42, 1, 1.55, .52],
  guitar:  [.32, .94, .43, 1.02, 1.48, .59],
  laser:   [.3, .86, .45, .94, 1.23, .08],
  snow:    [.31, .88, .44, .96, 1.19, .1],
  bees:    [.27, .879, .46, .99, 1.15, .08],
  gnome:   [.3, .91, .43, .98, 1.02, .1],
  flame:   [.31, .93, .43, 1, 1.23, .19],
  saw:     [.32, .94, .41, .9, .83, .5],
  giraffe: [.3, .92, .43, .92, 1.15, .22],
  cement:  [.3, .95, .46, .95, 1.1, .1],
  washer:  [.19, .97, .43, 1, .3, .03],
  plane:   [.46, 1.12, .42, 1.05, -.2, .25],
  remote:  [.43, 1.12, .43, 1.2, -.3, .42],
};
export function restingAngle(id) {
  if (id === 'mower') return .69;
  if (id === 'scythe') return -.36;
  if (id === 'voodoo' || id === 'bowling' || id === 'washer') return .18;
  if (id === 'axe' || id === 'hammer' || id === 'moon') return -.75;
  if (GUNS.has(id) && braced(id)) return id === 'saw' ? .22 : .38;
  if (id === 'shield' || id === 'pizza') return -.44;
  return -.59;
}

const ready = V(), aim = V();
export function present(g, id, k, a, time) {
  if (id === 'mower') return;
  const gun = GUNS.has(id), both = braced(id);
  const [x, y, z, scale, turn, lift] = gun
    ? carry[id] ?? [.28, .96, .42, 1, 1.22, .2]
    : upright[id] ?? [.475, 1.07, .4, 1.03, .15];
  const taunt = a?.kind === 'taunt' ? ease(clamp(Math.min(a.t, a.time - a.t) / .28)) : 0;
  const attack = swinging(a), wave = taunt * Math.sin(time * 11);
  ready.set(k * x, y, z);
  if (gun) {
    aim.set(-k * turn, lift, 1);
    if (id === 'icecream' || id === 'voodoo' || id === 'roo' || id === 'duck') {
      ready.x -= k * .11 * taunt;
      ready.y += wave * .04;
      aim.y += wave * .19;
    } else if (both) {
      ready.y += taunt * .09 + wave * .047;
      aim.y += taunt * .26 + wave * .14;
    } else {
      ready.x += k * .09 * taunt;
      ready.y += .2 * taunt;
      aim.y += taunt * 1.24 + wave * .3;
    }
    if (id === 'trident' || id === 'tesla') g.tilt = -k * .55 * (1 - attack);
    // Die Puppe blickt auf dem Podest ins Publikum, im Kampf zum Besitzer.
    if (id === 'voodoo') { g.turn = Math.PI; g.flipped = true; g.jab ??= 0; }
  } else {
    const long = LONG.has(id) || both, guard = id === 'shield';
    const rise = long ? .14 : guard || id === 'pizza' ? .17 : .15;
    ready.y += taunt * rise + wave * .04;
    ready.z += guard ? taunt * .1 + wave * .07 : 0;
    const sway = guard ? 0 : long ? .042 : .072;
    aim.set(k * ((long || guard ? 0 : .055) + wave * sway), 1, 0);
    g.turn = -k * turn * (1 - attack);
    if (id === 'scythe' && g.twist) g.twist *= .34;
    if (id === 'moon') g.twist = k * attack * .19;
  }
  // Beim Wechsel kurz anheben und am Ende etwas nachfedern. Beide Pfoten
  // folgen dem Griff, auch während sich die Figur auf dem Podest dreht.
  if (a?.kind === 'equip') {
    const t = clamp(a.t / a.time), lift = (1 - t) ** 2 * (1 - 5 * t);
    ready.y -= lift * .17;
    ready.z += lift * .035;
    if (gun) aim.y -= lift * .23;
  }
  // Auch beim Jubeln bleiben beide Hände am Griff. Vor dem Treffer gleitet
  // das Modell in die Kampfpose und nach dem Durchziehen wieder zurück.
  g.both = both;
  g.cheer = taunt * (id === 'pistol' ? .28 : .425);
  g.hand.lerp(ready, 1 - attack);
  if (id === 'icecream' || id === 'roo') g.hand.y = ready.y + .046 * attack;
  const point = id === 'blowgun' ? .64 : 1;
  g.dir.normalize().lerp(aim.normalize(), 1 - attack * point);
  g.scale = scale;
}

// Schildstoß und Lanzenstich beschleunigen bis zum Treffer, statt von
// einem Bild zum nächsten aus der Deckung nach vorne zu springen.
export function thrust(a, back, reach) {
  if (a?.kind !== 'atk') return 0;
  const t = a.t / a.wind;
  if (t < .45) return -back * ease(clamp(t / .45));
  if (t < 1) return lerp(-back, reach, ease((t - .45) / .55));
  return reach * (1 - ease(clamp((a.t - a.wind) / (a.time - a.wind))));
}

export function recoil(a) {
  if (a?.kind !== 'atk' || a.t < a.wind) return 0;
  const t = a.t - a.wind;
  return (1 - Math.exp(-95 * t)) * Math.exp(-12 * t) * 1.5 * clamp((a.time - a.t) * 12);
}

// Der Rasenmäher rollt: aus der Höhe der Hände folgt die Neigung, bei der
// seine Räder den Boden berühren. Werte aus dem Modell, Griff im Ursprung.
const DECK = Math.hypot(.74, .98), SLOPE = Math.atan2(.74, .98);
export const rolling = height => Math.asin(clamp(height / DECK, -1, 1)) - SLOPE;

// Die Kugel schwingt von unten nach vorne und verlässt die Hand bei act.wind.
export const bowl = (a, hand) => {
  const q = a?.kind === 'cast' ? .3 * (1 - ease(clamp(a.t / a.time))) : thrust(a, .16, .3);
  hand.z += q; hand.y -= .9 * Math.max(0, .16 - Math.abs(q + .02)) * (a ? clamp(Math.min(a.t, a.time - a.t) * 14) : 0);
};

// Die freie Pfote sticht die Nadel in die Puppe, Treffer bei act.wind.
export const prick = (a, ch, time) => ch === 'ritual' ? .5 + .5 * Math.sin(time * Math.PI * 5)
  : a?.kind === 'cast' ? Math.sin(clamp(a.t / a.time) * Math.PI)
  : a?.kind !== 'atk' ? 0 : a.t < a.wind ? ease(a.t / a.wind) : 1 - ease(clamp((a.t - a.wind) / (a.time - a.wind) * 1.6));

// 0 in Ruhe, 1 während des Schlags. Weich an beiden Enden.
export const swinging = a => a?.kind !== 'atk' && a?.kind !== 'cast' ? 0
  : ease(clamp(a.t / Math.min(.1, a.time * .3))) * ease(clamp((a.time - a.t) / (a.time * .35)));

// Die Sense mäht immer in Schneidenrichtung. In Ruhe zeigt das Blatt schräg
// nach vorne, im Schwung liegt es flach und eilt dem Stiel voraus.
export const mow = (k, angle, on, out, rest = -.35) => out.set(-k * (lerp(rest, Math.cos(angle), on) + 2.4 * on * (1 - on)), 0, lerp(.8, k * Math.sin(angle), on));

// Sensenschwung des ganzen Kämpfers. u läuft vom Ausholen (0) bis zum Ende des Hiebs (1).
// Beide Pfoten bleiben auf ihrer Seite vor dem Bauch, den Rest des Bogens macht der Oberkörper.
export function reap(k, u, hand, dir, on) {
  const angle = lerp(1.5, .45, u), z = lerp(.47, .63, u), x = k * Math.sin(angle), f = Math.cos(angle);
  hand.lerp(offset.set(x * .25, 1.1, z + f * .25), on); hand.z += .4 * on * (1 - on); // im Bogen um den Bauch herum
  dir.normalize().lerp(offset.set(x, .1, f), on);
  return { angle: k * angle, twist: k * lerp(.45, -.95, u) * on };
}

// Pogostab in der Luft: Lenker vor der Brust, der Stab zeigt nach unten. ride läuft von 0 (am Boden) bis 1.
export function riding(ride, hand, dir, x, y, z) {
  hand.lerp(offset.set(x, y, z), ride); dir.normalize().lerp(offset.set(0, -1, .07), ride); if (dir.lengthSq() < .04) dir.z += .3;
}
// Das Sparschwein wächst mit jedem Treffer
export const stuffed = f => 1 + .055 * (f.pig ?? 0);

// Die Fläche am Hammer und beide Axtschneiden sind entlang +X modelliert.
// Erst um den Stiel drehen, dann mit dem Stiel durch den Schlagbogen führen.
export function hold(model, id, hand, dir, scale, tilt = 0, turn = 0, edge = null, paw = -1) {
  const gun = GUNS.has(id), palm = grips[id]?.palm;
  model.scale.setScalar(scale);
  model.quaternion.setFromUnitVectors(gun ? Z : Y, dir.normalize());
  if (LONG.has(id)) model.rotateY(-Math.PI / 2);
  if (edge) { // das Blatt (+X) dreht sich um den Stiel zur Schneidenrichtung
    side.set(1, 0, 0).applyQuaternion(model.quaternion);
    turn = Math.atan2(cross.crossVectors(side, edge).dot(dir), side.dot(edge));
  }
  if (turn) model.rotateY(turn);
  if (tilt) model.rotateZ(tilt);
  model.position.copy(hand);
  if (palm) {
    offset.fromArray(palm);
    if (id === 'bowling') offset.x *= -paw;
    model.position.sub(offset.multiplyScalar(scale).applyQuaternion(model.quaternion));
  }
}

export function support(model, id, out, side) {
  out.fromArray(grips[id].bar ?? grips[id].brace);
  out.x *= side;
  return out.multiply(model.scale).applyQuaternion(model.quaternion).add(model.position);
}

export function muzzlePoint(model, id, out) {
  const tip = grips[id]?.tip;
  return model.localToWorld(tip ? out.fromArray(tip) : out.set(0, .85, 0));
}

// Ausholen, Kontakt genau bei act.wind, Nachschwung und Rückkehr.
// Keine sprunghafte Änderung der Handposition am Anfang/Ende des Schlags.
export function chop(a, k, hand, dir, first) {
  const wind = a.kind === 'atk' ? a.wind : Math.min(.12, a.time * .6);
  const t = a.t / wind, after = clamp((a.t - wind) / (a.time - wind));
  const load = ease(clamp(t / .47)), hit = ease(clamp((t - .47) / .53));
  const follow = ease(clamp(after / .24)), back = ease(clamp((after - .18) / .82));
  const pull = load * (1 - hit), drive = hit * (1 - back);
  const angle = -.5 * pull + (1.46 + .42 * follow) * drive;
  if (first) {
    hand.x = lerp(hand.x, k * .14, drive);
    hand.y += .24 * pull + (.13 - .14 * follow) * drive;
    hand.z += -.1 * pull + .13 * drive;
  } else {
    hand.x += k * (.13 * pull - .18 * drive);
    hand.y += .39 * pull + (.03 - .13 * follow) * drive;
    hand.z += -.12 * pull + .24 * drive;
  }
  dir.set(0, Math.cos(angle), Math.sin(angle));
}
