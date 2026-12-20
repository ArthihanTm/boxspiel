// Lokale Achsen des Kämpfers: +Y oben, +Z vorwärts. Die Modellachsen der
// Vorschau bleiben unangetastet. Hand, zweite Pfote und Mündung gehören
// auch bei einem Handwechsel immer zum selben lokalen Koordinatensystem.
import { V, clamp, lerp } from '../art.js';

const Y = V(0, 1, 0), Z = V(0, 0, 1), offset = V(), side = V(), cross = V();
const ease = x => x * x * (3 - 2 * x);
export const OVERHEAD = new Set(['axe', 'hammer', 'hook', 'wood', 'pan', 'goose', 'moon', 'cactus', 'magnet', 'zombie']);
export const THRUST = new Set(['lance', 'plunger', 'shark', 'trident', 'jack', 'roo']); // werden nach vorne gestoßen
export const LONG = new Set(['axe', 'wood', 'hammer']);
const grips = {
  wood:   { palm: [0, .2, 0], brace: [0, -.115, 0] },
  axe:    { palm: [0, .2, 0], brace: [0, -.12, 0] },
  hammer: { palm: [0, .2, 0], brace: [0, -.12, 0] },
  saw:    { palm: [0, -.015, -.18], brace: [.184, .055, .21], tip: [0, 0, 1.37] },
  flame:  { palm: [0, -.19, -.09], brace: [0, -.15, .28], tip: [0, .04, .97] },
  laser:  { palm: [0, -.145, .18], brace: [0, .01, .45], tip: [0, .15, .69] },
  duck:   { palm: [0, -.07, .17], tip: [0, .26, .63] },
  bone:   { palm: [0, -.15, -.02], brace: [0, -.045, .35], tip: [0, .035, .92] },
  pistol: { palm: [0, -.1, -.01], tip: [0, .08, .5] },
  nailer: { palm: [0, -.14, .02], brace: [0, -.14, .3], tip: [0, .05, .76] },
  bees:   { palm: [0, -.14, 0], brace: [0, -.065, .32], tip: [0, .09, .5] },
  guitar: { palm: [0, -.045, .04], brace: [0, .015, .47], tip: [0, .055, 1.065] },
  tesla:  { palm: [0, 0, -.035], tip: [0, 0, 1.04] },
  gnome:  { palm: [0, -.16, .08], brace: [0, -.085, .51], tip: [0, .05, .74] },
  lance:  { palm: [0, 0, 0], tip: [0, 0, 1.45] },
  plunger: { palm: [0, 0, .06], tip: [0, 0, .98] },
  trident: { palm: [0, 0, .01], tip: [0, 0, 1.36] },
  shark:   { palm: [0, .02, -.1], brace: [.07, -.13, .5], tip: [0, 0, 1.2] },
  stapler: { palm: [0, -.1, .07], tip: [0, .03, .72] },
  bowling: { palm: [0, -.14, .17], brace: [.21, -.03, .3], tip: [0, .1, .52] },
  voodoo:  { palm: [0, -.06, .13], brace: [.2, .1, .06], tip: [0, .16, .22] },
  mower:   { palm: [0, 0, 0], brace: [.2, 0, 0], tip: [0, -.56, 1.36] },
  goose:   { palm: [0, -.05, .01] },
  moon:    { palm: [0, .11, 0], brace: [0, -.09, 0] },
  baguette: { palm: [0, .02, 0] },
  cactus:  { palm: [0, .02, 0] },
  magnet:  { palm: [0, -.02, 0] },
  zombie:  { palm: [0, .12, 0] },
  mirror:  { palm: [0, .12, 0] },
  blowgun: { palm: [0, -.05, .2], brace: [0, -.06, .5], tip: [0, 0, 1.02] },
  jack:    { palm: [0, -.19, .08], brace: [.2, -.08, .16], tip: [0, 0, .8] },
  roo:     { palm: [0, -.14, -.1], brace: [.14, -.22, .06], tip: [0, .11, .7] },
  snow:    { palm: [0, -.2, .02], brace: [0, -.15, .42], tip: [0, .02, .7] },
  icecream: { palm: [0, -.16, .12], brace: [0, -.16, .48], tip: [0, .08, .82] },
  scythe:  { palm: [.02, .3, 0], brace: [0, -.16, 0] },
};
export const GUNS = new Set(Object.keys(grips).filter(id => grips[id].tip));
export const braced = id => !!grips[id]?.brace;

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

// Die Fläche am Hammer und beide Axtschneiden sind entlang +X modelliert.
// Erst um den Stiel drehen, dann mit dem Stiel durch den Schlagbogen führen.
export function hold(model, id, hand, dir, scale, tilt = 0, turn = 0, edge = null) {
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
  if (palm) model.position.sub(offset.fromArray(palm).multiplyScalar(scale).applyQuaternion(model.quaternion));
}

export function support(model, id, out, side) {
  out.fromArray(grips[id].brace);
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
