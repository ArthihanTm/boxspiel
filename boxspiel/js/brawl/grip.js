// Lokale Achsen des Kämpfers: +Y oben, +Z vorwärts. Die Modellachsen der
// Vorschau bleiben unangetastet. Hand, zweite Pfote und Mündung gehören
// auch bei einem Handwechsel immer zum selben lokalen Koordinatensystem.
import { V, clamp, lerp } from '../art.js';

const Y = V(0, 1, 0), Z = V(0, 0, 1), offset = V();
const ease = x => x * x * (3 - 2 * x);
export const OVERHEAD = new Set(['axe', 'hammer', 'hook', 'wood', 'pan']);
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

// Die Fläche am Hammer und beide Axtschneiden sind entlang +X modelliert.
// Erst um den Stiel drehen, dann mit dem Stiel durch den Schlagbogen führen.
export function hold(model, id, hand, dir, scale, tilt = 0) {
  const gun = GUNS.has(id), palm = grips[id]?.palm;
  model.scale.setScalar(scale);
  model.quaternion.setFromUnitVectors(gun ? Z : Y, dir.normalize());
  if (LONG.has(id)) model.rotateY(-Math.PI / 2);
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
