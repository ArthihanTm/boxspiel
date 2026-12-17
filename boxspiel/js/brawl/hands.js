// Eigene Pfoten und Waffe in der Ego-Perspektive. Eigene Szene über dem Bild, damit nichts in Wänden steckt.
// Koordinaten wie beim Kämpfer: Auge im Ursprung, +z nach vorne, k = 1 ist die eigene linke Seite (+x).
import { T, V, group, add, band, clamp, lerp } from '../art.js';
import { BOXERS } from '../roster.js';
import { weapon, paw, stump, GUNS, OVERHEAD, TOOTH } from './models.js';
import { WEAPONS } from './weapons.js';
import { NEW_SIZE, THRUST } from './arsenal-models.js';

const Y = V(0, 1, 0), Z = V(0, 0, 1), ease = x => x * x * (3 - 2 * x);
// Große Waffen kleiner zeigen, sonst verdecken sie die Gegner
const SIZE = { axe: .54, wood: .64, hammer: .52, pan: .58, machete: .56, hook: .68, pizza: .46, shield: .56, laser: .5, duck: .5, gnome: .58, bees: .6, bone: .62, saw: .7, flame: .72, lance: .74, ...NEW_SIZE };
// Stoß nach vorne: kurz zurück, dann vor und langsam wieder her
const thrust = (a, back, far) => a?.kind !== 'atk' ? 0 : a.t < a.wind ? -back * ease(a.t / a.wind) : far * (1 - ease(clamp((a.t - a.wind) / (a.time - a.wind))));

export function makeHands() {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1.5, .03, 12), rig = group(scene);
  rig.rotation.y = Math.PI;
  const skins = new Map(), arms = new Map(), muzzle = V(), hand = V(), dir = V();
  let last = -1, raise = 0, phase = 0, sway = 0, nod = 0, yaw = 0, pitch = 0, jolt = 0, fall = 0;
  const mouth = group(rig);
  for (const k of [-1, 1]) for (const j of [0, 1]) add(mouth, new T.ConeGeometry(.045 - j * .008, .13, 8), TOOTH, [k * (.05 + j * .085), .085 - j * .012, 0], undefined, 2).rotation.x = Math.PI;

  function limbs(skin) {
    if (!skins.has(skin)) {
      const spec = BOXERS[skin], root = group(rig);
      const list = [-1, 1].map(k => {
        const arm = group(root), tube = add(arm, band(.095, 1, .04), spec.fur), end = paw(arm, spec, k), gone = stump(root, .12);
        end.scale.setScalar(1.12);
        gone.position.set(k * .5, -.5, .42); gone.rotation.set(-.5, k * -.5, 0);
        return { k, arm, tube, end, gone };
      });
      skins.set(skin, { root, list });
    }
    for (const [id, s] of skins) s.root.visible = id === skin;
    return skins.get(skin).list;
  }

  // Setzt hand und dir, meldet ob beide Pfoten zupacken und wie stark die Waffe wackelt
  function pose(f, k, time) {
    const w = WEAPONS[f.weapon], id = w.id, a = f.act, ch = f.ch?.kind;
    if (a?.kind === 'taunt') {
      const up = ease(clamp(Math.min(a.t / .2, (a.time - a.t) / .2)));
      hand.set(k * lerp(.36, .2, up), lerp(-.4, -.08, up), .72); dir.set(k * .3 * Math.sin(time * 11), 1, .15);
      return { both: up > .5 };
    }
    if (THRUST.has(id)) {
      const q = ch === 'rush' ? .3 : thrust(a, .22, .5);
      hand.set(k * .3, -.36, .45 + q); dir.set(k * -.16, .12, 1);
      return { both: true };
    }
    if (id === 'mower') { // Griff quer vor dem Bauch, das Gerät schaut unten ins Bild
      const shake = f.ch || a?.kind === 'atk' ? .008 * Math.sin(time * 80) : .002 * Math.sin(time * 40);
      hand.set(0, -.37 + shake, .6 + (f.ch ? .06 : 0)); dir.set(0, .44, 1);
      return { both: true };
    }
    if (GUNS.has(id)) {
      const loop = w.atk.loop, on = a?.kind === 'atk', saw = id === 'saw', busy = saw && (on || !!ch);
      const kick = !on ? 0 : loop ? .012 * Math.random() : a.t >= a.wind ? .13 * Math.exp(-(a.t - a.wind) * 13) : 0;
      const buzz = saw ? Math.sin(time * 90) * (busy ? .008 : .003) : 0;
      hand.set(k * (saw ? .27 : .25) + buzz, -.31 + buzz, .54 - kick + (busy ? .16 : 0) + jolt * .1);
      dir.set(k * -.07, .05 + kick * 2.2, 1);
      if (saw && !busy) dir.set(k * -.12, .42, 1);
      if (ch === 'spin') { hand.set(k * .1 + Math.sin(time * 19) * .4, -.3, .62); dir.set(Math.sin(time * 19) * 1.2, .05, 1); }
      return { both: id !== 'pistol' || !!ch, tilt: id === 'guitar' && (ch || on) ? Math.sin(time * 30) * .12 : 0 };
    }
    if (id === 'shield') {
      const q = thrust(a, .12, .34), up = ch === 'guard';
      hand.set(k * (up ? .06 : .36), (up ? -.43 : -.42) + q * .5, .66 + q); dir.set(up ? 0 : k * .16, 1, 0);
      return { both: up };
    }
    hand.set(k * .4, -.44, .64); dir.set(k * .06, 1, .42);
    if (ch === 'whirl' || ch === 'blades') { const s = Math.sin(time * 17); hand.set(s * .4, -.3, .62); dir.set(s * 1.3, .2, 1); return {}; }
    if (ch === 'leap') { hand.set(k * .12, -.02, .6); dir.set(0, 1, -.2); return { both: true }; }
    if (ch === 'rush') { hand.set(k * .22, -.28, .7); dir.set(-k * .5, .2, 1); return {}; }
    if (a?.kind !== 'atk' && a?.kind !== 'cast') return {};
    // ausholen, durchziehen, zurück
    const wind = a.kind === 'atk' ? a.wind : .12, q = a.t / wind;
    const t = q < 1 ? -ease(clamp(q / .62)) + 2 * Math.pow(clamp((q - .62) / .38), 1.5) : 1;
    const back = q < 1 ? 0 : ease(clamp((a.t - wind) / (a.time - wind) * 1.5 - .5));
    if (OVERHEAD.has(id) || id === 'pizza') {
      const s = .95 - t * 1.15;
      hand.lerp(V(k * .16, -.3 + Math.sin(s) * .28, .42 + Math.cos(s) * .28), 1 - back);
      dir.normalize().lerp(V(-k * .1, Math.sin(s), Math.cos(s)), 1 - back);
      return { both: OVERHEAD.has(id) };
    }
    const s = k * (a.n ? -1 : 1) * -t * 1.25;
    hand.lerp(V(Math.sin(s) * .42, -.24, .38 + Math.cos(s) * .3), 1 - back);
    dir.normalize().lerp(V(Math.sin(s * 1.15), .28, Math.cos(s * 1.15)), 1 - back);
    return {};
  }

  function update(f, dt, time, aspect) {
    const id = WEAPONS[f.weapon].id, gun = GUNS.has(id), a = f.act;
    if (last !== f.weapon) { last = f.weapon; raise = 1; }
    raise *= Math.exp(-9 * dt);
    if (!arms.has(f.weapon)) arms.set(f.weapon, weapon(rig, f.weapon));
    for (const [i, o] of arms) o.visible = i === f.weapon && !f.unarmed;
    const held = arms.get(f.weapon), teeth = (f.lost & 3) === 3, k = f.lost & 2 ? 1 : -1;

    // Schritte, Mausbewegung und Sturz bewegen die Arme leicht nach
    const v = f.air ? 0 : Math.hypot(f.vx, f.vz), per = Math.max(dt, .004), soft = 1 - Math.exp(-10 * dt);
    const turn = Math.atan2(Math.sin(f.yaw - yaw), Math.cos(f.yaw - yaw));
    phase += v * dt * 1.75;
    sway += (clamp(turn / per * .016, -.12, .12) - sway) * soft;
    nod += (clamp((f.pitch - pitch) / per * .012, -.08, .08) - nod) * soft;
    fall += ((f.air ? clamp(f.vy * .012, -.12, .09) : 0) - fall) * soft;
    yaw = f.yaw; pitch = f.pitch; jolt *= Math.exp(-13 * dt);
    const walk = clamp(v / 6);

    let { both = false, tilt = 0 } = pose(f, k, time);
    if (a?.kind === 'dodge') { hand.x -= a.dir * .12; hand.y -= .1; }
    const thin = clamp(aspect - .5, .5, 1); // schmale Bilder brauchen die Waffe weiter innen
    hand.x *= thin;
    if (teeth) {
      const bite = a?.kind === 'atk' ? clamp(a.t / a.time) : 0;
      both = false; hand.set(0, -.27, .52);
      if (gun) dir.set(0, .04, 1); else dir.set(1, .04 + .5 * Math.sin(bite * Math.PI * 2), .3 + 2 * Math.sin(bite * Math.PI));
    }
    mouth.visible = teeth; mouth.position.set(0, -.245, .46); mouth.scale.setScalar(.6);
    hand.x += Math.sin(phase) * .022 * walk + sway;
    hand.y += Math.abs(Math.cos(phase)) * .03 * walk + Math.sin(time * 1.9) * .006 - raise * .7 - fall + nod - (f.stun ? .1 + .03 * Math.sin(time * 14) : 0);
    dir.normalize(); held.position.copy(hand); held.quaternion.setFromUnitVectors(gun ? Z : Y, dir);
    if (tilt) held.rotateZ(tilt);
    if (id === 'goose') held.rotateY(-k * 1.25); // sonst sieht man nur den Rücken
    const s = (SIZE[id] ?? .8) * (aspect < 1 ? .66 : 1); held.scale.setScalar(s);

    for (const { k: j, arm, tube, end, gone } of limbs(f.skin)) {
      const off = !!(f.lost & (j === 1 ? 1 : 2)), idle = j !== k && !both;
      gone.visible = off; arm.visible = !off && (!idle || !!f.ch || a?.kind === 'cast' || !!f.sprint);
      if (!arm.visible) continue;
      const at = hand.clone();
      if (id === 'mower' && both) at.add(V(j * .3, -.07, -.03));
      else if (j === k) { if (gun) at.y -= .03; }
      else if (gun && both) at.addScaledVector(dir, .36 * s).add(V(j * .03, -.05, 0));
      else if (id === 'shield' && both) at.x += j * .22;
      else if (both) at.addScaledVector(dir, -.17);
      else at.set(j * .34 * thin, -.43 + Math.sin(phase) * .05, .55 + Math.sin(phase) * .12);
      const from = V(j * .46 * thin, -.78, .02), d = at.clone().sub(from), len = d.length();
      d.normalize();
      tube.position.copy(from).addScaledVector(d, len / 2 - .06); tube.scale.set(1, len, 1); tube.quaternion.setFromUnitVectors(Y, d);
      end.position.copy(at); end.quaternion.setFromUnitVectors(Z, d);
    }
    held.updateWorldMatrix(true, false);
    held.localToWorld(muzzle.set(0, gun ? .03 : .8, gun ? .95 : 0));
    cam.aspect = aspect; cam.fov = aspect < 1 ? 72 : 58; cam.updateProjectionMatrix();
  }
  return {
    update, muzzle, jolt() { jolt = 1; }, reset() { last = -1; },
    render(renderer) { const auto = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, cam); renderer.autoClear = auto; },
  };
}
