// Eigene Pfoten und Waffe in der Ego-Perspektive. Eigene Szene über dem Bild, damit nichts in Wänden steckt.
// Koordinaten wie beim Kämpfer: Auge im Ursprung, +z nach vorne, k = 1 ist die eigene linke Seite (+x).
import { T, V, C, group, add, oval, band, bake, clamp, lerp } from '../art.js';
import { BOXERS } from '../roster.js';
import { CREATURES, flap } from '../creatures.js';
import { weapon, paw, stump } from './models.js';
import { GUNS, LONG, OVERHEAD, THRUST, hold, chop, braced, support, muzzlePoint, thrust, recoil, bowl, prick, mow, riding, stuffed, swinging } from './grip.js';
import { WEAPONS } from './weapons.js';
import { coatOf } from './economy.js';
import { rollWay } from './sim.js';
import { here } from './place.js';

const Y = V(0, 1, 0), Z = V(0, 0, 1), ease = x => x * x * (3 - 2 * x);
const FACING = new Set(['pizza', 'pan', 'baguette', 'cactus', 'moon', 'zombie', 'mirror', 'piggy', 'paint', 'cuckoo']);
// Breite Köpfe und weit nach hinten ragende Teile im Hochformat einpassen.
const COMPACT = { axe: .84, shield: .79, cactus: .8, mirror: .78, magnet: .81, pizza: .77, moon: .84, pan: .92, voodoo: .88,
  jack: .87, hammer: .93, icecream: .77, laser: .82, guitar: .82, roo: .89, lance: .81, snow: .9, duck: .83, cement: .84, washer: .84, paint: .84, remote: .72 };
const WIDE = new Set(['shield', 'pizza', 'pan', 'magnet', 'mirror']);
// Große Waffen kleiner zeigen, sonst verdecken sie die Gegner
const SIZE = { axe: .57, wood: .59, hammer: .52, pan: .49, machete: .47, hook: .47, pizza: .53, shield: .49, laser: .48, duck: .51, gnome: .53, bees: .55, bone: .6, saw: .51, flame: .58, lance: .62, guitar: .56, tesla: .64, nailer: .68,
  plunger: .62, stapler: .64, goose: .5, mower: .7, bowling: .6, shark: .48, trident: .6, voodoo: .68, scythe: .46, moon: .46,
  baguette: .43, cactus: .48, blowgun: .6, jack: .56, snow: .58, roo: .56, magnet: .48, icecream: .42, zombie: .48, mirror: .47,
  giraffe: .56, pogo: .5, piggy: .5, cement: .42, washer: .45, bungee: .47, paint: .42, plane: .62, remote: .8, cuckoo: .42 };

// Ohne Arme steckt der Griff im eigenen Maul. Von oben sieht man davon nur die Schnauze.
function snout(parent, skin, spec) {
  const g = group(parent); g.name = 'snout'; g.visible = false;
  if (CREATURES[skin]) CREATURES[skin].nose(g, spec.fur);
  else if (skin === 0) { // Schnabel
    oval(g, 0xffb32a, [0, .012, -.03], [.092, .04, .115], 2.5, 28); oval(g, 0xff8e25, [0, -.035, -.04], [.075, .035, .09], 2, 24);
    for (const k of [-1, 1]) oval(g, 0xba521d, [k * .044, .042, -.03], [.01, .007, .018], 0, 10);
    oval(g, 0xffed90, [-.05, .03, -.075], [.011, .007, .024], 0, 10);
  } else if (skin === 1) {
    oval(g, 0xffd099, [0, .005, -.06], [.125, .056, .11], 2.5, 28); oval(g, C.ink, [0, .056, -.012], [.05, .027, .032], 1, 18); oval(g, 0x80799d, [-.016, .078, -.02], [.016, .005, .009], 0, 10);
    for (const k of [-1, 1]) for (const j of [0, 1]) oval(g, 0x80452f, [k * (.078 + j * .02), .042 - j * .012, -.055 + j * .02], [.007, .005, .007], 0, 8);
  } else {
    oval(g, spec.fur, [0, .005, -.06], [skin === 3 ? .16 : .135, .055, .12], 2.5, 28); oval(g, skin === 3 ? 0xff8493 : C.cream, [0, -.03, -.045], [.12, .04, .11], 1.5, 24);
    for (const k of [-1, 1]) oval(g, skin === 3 ? 0x366439 : 0x28529a, [k * .062, .05, -.03], [.011, .008, .019], 0, 10);
  }
  return bake(g);
}

export function makeHands() {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1.5, .03, 12), rig = group(scene);
  rig.rotation.y = Math.PI;
  const skins = new Map(), arms = new Map(), muzzle = V(), hand = V(), dir = V();
  let held, last = -1, raise = 0, phase = 0, sway = 0, nod = 0, yaw = 0, pitch = 0, jolt = 0, fall = 0, dip = 0, drop = 0, since = 9, panel = null, low = 0, sail = 0, bloat = 0;
  // Stützpunkte einer Waffe, um zu sehen, ob sie hinter einer Karte am Bildrand steckt
  const samples = new Map(), spot = V();
  function points(id) {
    if (samples.has(id)) return samples.get(id); const w = held, list = [], back = w.matrixWorld.clone().invert();
    w.traverse(o => { const p = o.isMesh && o.geometry.attributes.position; if (p) for (let i = 0, n = Math.max(1, Math.floor(p.count / 500)); i < p.count; i += n) list.push(V().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(back)); });
    samples.set(id, list); return list;
  }

  function limbs(skin) {
    if (!skins.has(skin)) {
      const spec = BOXERS[skin], root = group(rig);
      const list = [-1, 1].map(k => {
        const arm = group(root), tube = add(arm, band(.095, 1, .04), spec.fur), end = paw(arm, spec, k), gone = stump(root, .12);
        gone.position.set(k * .5, -.5, .42); gone.rotation.set(-.5, k * -.5, 0);
        return { k, arm, tube, end, gone };
      });
      // Nutmegs Flughaut spannt sich beim Segeln an beiden Bildrändern, Puffs Unterarme bekommen Stacheln
      const wings = skin === 5 ? [-1, 1].map(k => { const w = group(root); flap(w, -k); bake(w); w.visible = false; return { k, w }; }) : [];
      if (skin === 7) for (const q of list) { q.quills = group(q.arm); for (let i = 0; i < 9; i++) { const a = i * 2.4, o = add(q.quills, new T.ConeGeometry(.02, .1, 6), 0xfff2c4, [Math.cos(a) * .1, .12 + i * .035, Math.sin(a) * .1], undefined, 1); o.quaternion.setFromUnitVectors(Y, V(Math.cos(a), 0, Math.sin(a))); } bake(q.quills); q.quills.visible = false; }
      skins.set(skin, { root, list, wings, nose: snout(rig, skin, spec) });
    }
    for (const [id, s] of skins) { s.root.visible = id === skin; s.nose.visible = false; }
    return skins.get(skin);
  }

  // Setzt hand und dir, meldet ob beide Pfoten zupacken und wie stark die Waffe wackelt
  function pose(f, k, time) {
    const w = WEAPONS[f.weapon], id = w.id, a = f.act, ch = f.ch?.kind;
    if (id === 'mower') { // Griff quer vor dem Bauch, das Gerät rollt unten ins Bild
      const busy = !!f.ch || a?.kind === 'atk', rev = a?.kind === 'taunt' ? Math.abs(Math.sin(time * 9)) * .16 : 0;
      hand.set(0, -.37 + Math.sin(time * 90) * (busy ? .008 : .003), .74 + (busy ? .06 : 0)); dir.set(0, .3 + rev, 1);
      return { both: true, bar: true };
    }
    if (THRUST.has(id)) {
      const q = ch === 'rush' ? .3 : ch === 'clog' ? .16 + .2 * Math.sin(f.ch.t * 15) : thrust(a, .22, .5);
      if (id === 'jack' || id === 'roo') { hand.set(k * .28, -.28, .62 + q * (id === 'roo' ? .6 : .2)); dir.set(k * -.16, .1, 1); return { both: true }; }
      if (id === 'shark') { hand.set(k * .3, -.29, .56 + q * .7); dir.set(k * -.2, .1 + .03 * Math.sin(time * 5), 1); return { both: true }; }
      hand.set(k * .32, -.24, .74 + q); dir.set(k * -.14, .12, 1);
      return {};
    }
    if (id === 'washer') { hand.set(k * .26, -.31, .66 - .1 * recoil(a)); dir.set(k * -.05, .05 + .3 * recoil(a), 1); return { both: true }; }
    if (id === 'bowling') {
      hand.set(k * .24, -.3, .66); dir.set(0, .04, 1); bowl(a, hand);
      return { both: true };
    }
    if (id === 'voodoo') { // zeigt dem Besitzer ihr Gesicht
      const jab = prick(a, ch, time);
      hand.set(k * .22, -.25, .66 - .05 * jab); dir.set(k * -.1, .1, 1);
      return { both: true, jab, tilt: a?.kind === 'cast' ? k * .7 * jab : 0 };
    }
    if (id === 'blowgun') { hand.set(k * .1, -.2, .5 - recoil(a) * .04); dir.set(k * -.08, .12, 1); return { both: true }; }
    if (GUNS.has(id)) {
      const loop = w.atk.loop, on = a?.kind === 'atk', saw = id === 'saw', busy = saw && (on || !!ch);
      const kick = !on ? 0 : loop ? .012 * Math.sin(90 * time) : .13 * recoil(a);
      const buzz = saw ? Math.sin(time * 90) * (busy ? .008 : .003) : 0;
      hand.set(k * .33 + buzz, (id === 'pistol' ? -.27 : -.266) + buzz, .69 - kick * .6 + (busy ? .16 : 0) + jolt * .05);
      dir.set(k * -.2, .065 + kick * 1.3, 1);
      if (saw && !busy) dir.set(k * -.17, .4, 1);
      if (ch === 'spin' || ch === 'staples') { hand.set(k * .1 + Math.sin(time * 19) * .4, -.3, .62); dir.set(Math.sin(time * 19) * 1.2, .05, 1); }
      if (id === 'guitar') { hand.y += .04; dir.y += .12; }
      return { both: braced(id), tilt: id === 'guitar' ? k * .93 + (ch || on ? Math.sin(time * 30) * .12 : 0) : 0 };
    }
    if (id === 'shield') {
      const q = thrust(a, .12, .34), up = ch === 'guard';
      hand.set(k * (up ? .08 : .42), (up ? -.21 : -.27) + q * .33, .65 + q); dir.set(0, 1, 0);
      return {};
    }
    const large = id === 'hammer' || id === 'axe' || id === 'moon' || id === 'scythe', scythe = id === 'scythe';
    hand.set(k * (large ? .35 : .41), LONG.has(id) || large ? -.24 : -.305, large ? .81 : .72); dir.set(0, 1, 0);
    if (ch === 'whirl' || ch === 'blades') { const s = Math.sin(time * 17); hand.set(s * .4, -.3, .62); dir.set(s * 1.3, .2, 1); return {}; }
    if (ch === 'leap') { hand.set(k * .12, -.02, .6); dir.set(0, 1, -.2); return { both: true }; }
    if (ch === 'rush') { hand.set(k * .22, -.28, .7); dir.set(-k * .5, .2, 1); return {}; }
    if (OVERHEAD.has(id) || id === 'pizza') {
      if (a?.kind === 'atk' || a?.kind === 'cast') chop(a, k, hand, dir, true);
      if (id === 'goose') dir.y += .4 * swinging(a); // Kopf bleibt über der Pfote sichtbar
      // Die Gans schaut in Ruhe zur Seite und beißt nach vorne zu
      return { both: braced(id) && !f.unarmed, turn: id === 'goose' ? -k * 1.25 * (1 - swinging(a)) : 0 };
    }
    const both = scythe, edge = scythe ? mow(k, 0, 0, V(), .6) : null;
    if (ch === 'harvest') { const s = Math.sin(time * 14); hand.set(s * .34, -.26, .66); dir.set(s * 1.1, .2, 1); return { both, edge: mow(k, s * .83, 1, edge) }; }
    if (a?.kind !== 'atk' && a?.kind !== 'cast') return { both, edge };
    // ausholen, durchziehen, zurück
    const wind = a.kind === 'atk' ? a.wind : .12, q = a.t / wind;
    const t = q < 1 ? -ease(clamp(q / .62)) + 2 * Math.pow(clamp((q - .62) / .38), 1.5) : 1;
    if (scythe) { // der Stiel bleibt auf der eigenen Seite, sonst überkreuzen sich die Arme
      const on = swinging(a), u = (t + 1) / 2, angle = k * lerp(1.4, .2, u);
      hand.lerp(V(k * lerp(.42, -.34, u), -.24, lerp(.5, .7, u)), on);
      dir.normalize().lerp(V(Math.sin(angle), .28, Math.cos(angle)), on);
      return { both, edge: mow(k, angle, on, edge, .6) };
    }
    const on = swinging(a), s = (a.n ? k : -k) * (1 - 2 * ease(clamp((q - .38) / .84))) * 1.25;
    hand.lerp(V(Math.sin(s) * .42, -.24, .38 + Math.cos(s) * .3), on);
    dir.normalize().lerp(V(Math.sin(s * 1.15), .28, Math.cos(s * 1.15)), on);
    return {};
  }

  let ride = 0, fill = 1;
  let free = 0; // wie weit der freie Arm im Bild ist
  function update(f, dt, time, aspect) {
    const id = WEAPONS[f.weapon].id, gun = GUNS.has(id), a = f.act;
    if (last !== f.weapon) {
      last = f.weapon; raise = 1;
      held?.removeFromParent();
      const coat = coatOf(f.coats, last), gun = coat < 0 ? last : last + '/' + coat;
      if (!arms.has(gun)) arms.set(gun, weapon(rig, last, coat));
      held = arms.get(gun);
      if (!held.parent) rig.add(held);
    }
    raise *= Math.exp(-9 * dt);
    // Auf der Insel fällt man tief: Aufkommen drückt die Waffe kurz nach unten
    if (here.arena) dip = 0; else if (drop < -3 && !f.air) { dip = clamp(-drop * .011, .03, .16); since = 0; } drop = f.air ? f.vy : 0; since += dt; const sink = dip * Math.sin(Math.PI * Math.sqrt(clamp(since / .34)));
    held.visible = !f.unarmed;
    const teeth = (f.lost & 3) === 3, k = f.lost & 2 ? 1 : -1;

    // Schritte, Mausbewegung und Sturz bewegen die Arme leicht nach
    const v = f.air ? 0 : Math.hypot(f.vx, f.vz), per = Math.max(dt, .004), soft = 1 - Math.exp(-10 * dt);
    const turn = Math.atan2(Math.sin(f.yaw - yaw), Math.cos(f.yaw - yaw));
    phase += v * dt * 1.75;
    sway += (clamp(turn / per * .016, -.12, .12) - sway) * soft;
    nod += (clamp((f.pitch - pitch) / per * .012, -.08, .08) - nod) * soft;
    fall += ((f.air ? clamp(f.vy * .012, -.12, .09) : 0) - fall) * soft;
    yaw = f.yaw; pitch = f.pitch; jolt *= Math.exp(-13 * dt);
    const walk = clamp(v / 6);

    let { both = false, bar = false, tilt = 0, turn: spin = 0, edge = null, jab } = pose(f, k, time);
    if (a?.kind === 'taunt' && !bar) {
      const up = ease(clamp(Math.min(a.t, a.time - a.t) / .24));
      hand.y += up * (.154 + .03 * Math.sin(time * 10));
      hand.x += up * k * .045;
      if (gun) dir.y += up * (both ? .24 : .54);
      else dir.x += k * up * .13 * Math.sin(time * 10);
    }
    if (a?.kind === 'dodge') { const way = rollWay(a, f.yaw); hand.x += way.x * .12; hand.y -= .1; hand.z -= way.z * .1; } // vorwärts eng an den Körper, rückwärts nach vorn
    const thin = clamp(aspect / 1.44, .24, 1), narrow = clamp((1.14 - aspect) / .68), compact = clamp((.95 - aspect) / .49);
    const ready = !teeth && !f.ch ? 1 - swinging(a) : 0;
    if (id === 'wood') spin -= k * .29 * ready;
    if (id === 'hammer') spin -= k * .32 * ready;
    if (id === 'blowgun') hand.x += k * .08;
    if (id === 'saw') dir.y -= .074 * ready;
    if (WIDE.has(id)) {
      spin -= k * .51 * ready * narrow;
      if (id === 'shield' || id === 'pizza') hand.x *= .945 - .113 * narrow;
    }
    if (id === 'axe' || id === 'moon' || id === 'scythe') hand.x += k * .055 * narrow * ready;
    if (id === 'voodoo') {
      hand.x *= 1 - .375 * compact;
      hand.z += .104 * narrow;
      hand.y -= .033 * narrow;
      tilt -= k * .243 * narrow * ready;
    }
    if (id === 'laser' || id === 'duck') hand.x *= .89;
    if (id === 'cactus') { spin -= k * .438 * narrow; hand.z += .031 * narrow; }
    if (gun) dir.x *= 1 - compact * ready * .63;
    if (edge) edge.x *= 1 - narrow * .82 * ready;
    hand.x *= thin;
    if (!WIDE.has(id)) hand.z -= narrow * .055;
    hand.y += narrow * (gun ? .008 : .063);
    if (id === 'pizza' || id === 'moon') hand.y -= compact * .039;
    ride = id === 'pogo' && !teeth ? ride + ((f.air ? 1 : 0) - ride) * (1 - Math.exp(-14 * dt)) : 0;
    if (ride > .02) { riding(ride, hand, dir, 0, -.38, .64); bar = ride > .5; }
    fill = id === 'piggy' ? fill + (stuffed(f) - fill) * (1 - Math.exp(-9 * dt)) : 1;
    if (teeth) {
      const bite = a?.kind === 'atk' ? clamp(a.t / a.time) : 0;
      both = bar = false; hand.set(0, -.27, .52);
      if (gun) dir.set(0, .04, 1); else dir.set(1, .04 + .5 * Math.sin(bite * Math.PI * 2), .3 + 2 * Math.sin(bite * Math.PI));
    }
    hand.x += (Math.sin(phase) * .022 * walk + sway) * thin;
    if (!here.arena && !teeth) { hand.x += k * raise * .16; dir.y += raise * (gun ? .95 : .2); if (!gun) dir.x += k * raise * .9; dir.y += sink * 1.2; } // Ziehen beim Waffenwechsel
    hand.y += Math.abs(Math.cos(phase)) * .03 * walk + Math.sin(time * 1.9) * .006 - sink - raise * .7 - fall + nod - (f.stun ? .1 + .03 * Math.sin(time * 14) : 0);
    const s = (SIZE[id] ?? .8) * (1 - .24 * narrow) * lerp(1, COMPACT[id] ?? 1, compact) * fill;
    if (FACING.has(id)) spin += Math.PI;
    if (!panel) low = 0; hand.y -= low;
    hold(held, id, hand, dir, s, tilt, spin, teeth ? null : edge, k);

    // Der freie Arm fährt herein und heraus, statt zu erscheinen und zu verschwinden
    free += (Number(!!f.ch || a?.kind === 'cast' || !!f.sprint) - free) * (1 - Math.exp(-15 * dt));
    // Angenähte Arme kommen aus dem Satz der anderen Figur
    const others = [1, 2].map(b => f.graft?.[b]), sets = others.map(s => s === undefined || s === f.skin ? null : limbs(s)), { list, nose, wings } = limbs(f.skin);
    sail += ((f.glide === 1 ? 1 : 0) - sail) * (1 - Math.exp(-12 * dt)); bloat += ((f.puff ? 1 : 0) - bloat) * (1 - Math.exp(-16 * dt));
    for (const { k: j, w } of wings) { w.visible = sail > .03; w.position.set(j * (thin + .4 * (1 - sail)), -.95 + Math.sin(time * 21 + j) * .012 * sail, .95); w.scale.setScalar(.7); w.rotation.set(-.2, j * -.25, 0); }
    for (const s of sets) if (s) { s.root.visible = true; for (const q of s.list) q.arm.visible = q.gone.visible = false; }
    nose.visible = teeth; nose.position.copy(hand);
    for (const own of list) {
      const j = own.k, swap = sets[j === 1 ? 0 : 1]?.list.find(q => q.k === j); if (swap) own.arm.visible = own.gone.visible = false;
      const { arm, tube, end, gone } = swap ?? own;
      const off = !!(f.lost & (j === 1 ? 1 : 2)), idle = j !== k && !both;
      gone.visible = off; arm.visible = !off && (!idle || free > .03);
      if (!arm.visible) continue;
      const at = hand.clone();
      if (bar) support(held, id, at, j);
      else if (j !== k) {
        if (both) { support(held, id, at, j); if (jab !== undefined) at.x += j * .09 * (1 - jab); }
        else at.set(j * .34 * thin, -.43 + Math.sin(phase) * .05 - (1 - free) * .5, .55 + Math.sin(phase) * .12);
      }
      const from = V(j * .46 * thin, -.78, .02), d = at.clone().sub(from), len = d.length();
      d.normalize();
      const size = .83 - narrow * .26;
      tube.position.copy(from).addScaledVector(d, len / 2 - .06); tube.scale.set(size, len, size); tube.quaternion.setFromUnitVectors(Y, d);
      end.scale.setScalar(size);
      if (own.quills && !swap) { own.quills.visible = bloat > .05; own.quills.position.copy(from).addScaledVector(d, len - .52); own.quills.quaternion.setFromUnitVectors(Y, d); own.quills.scale.set(.4 + .6 * bloat, 1, .4 + .6 * bloat); }
      end.position.copy(at); end.quaternion.setFromUnitVectors(Z, d);
    }
    held.updateWorldMatrix(true, false);
    muzzlePoint(held, id, muzzle);
    cam.aspect = aspect; cam.fov = 58 + narrow * 14; cam.updateProjectionMatrix();
    if (panel && ready > .99 && raise < .05) { // Ruhelage: so weit absenken, dass die Karte frei bleibt
      let over = 0; for (const p of points(last)) { spot.copy(p).applyMatrix4(held.matrixWorld); const deep = -spot.z; spot.applyMatrix4(cam.projectionMatrix); if (spot.x > panel.left && spot.x < panel.right) over = Math.max(over, (spot.y - panel.bottom) * deep / cam.projectionMatrix.elements[5]); }
      low += (clamp(low + over + (over ? .045 : -.004), 0, .34) - low) * (1 - Math.exp(-7 * dt));
    }
  }
  return {
    // Karte am Bildrand in Bildkoordinaten von -1 bis 1, oder nichts
    setPanel(p) { panel = p; },
    scene, update, jolt() { jolt = 1; }, reset() { last = -1; sway = nod = jolt = fall = free = 0; },
    worldMuzzle(camera, out) {
      const ratio = cam.projectionMatrix.elements[5] / camera.projectionMatrix.elements[5];
      return out.set(muzzle.x * ratio, muzzle.y * ratio, muzzle.z).applyMatrix4(camera.matrixWorld);
    },
    render(renderer) { const auto = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, cam); renderer.autoClear = auto; },
  };
}
