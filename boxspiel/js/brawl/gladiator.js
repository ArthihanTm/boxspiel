// Ein Kämpfer in der Szene: Laufen, Schlagen, Rollen, Kriechen, fehlende Teile.
import { V, group, clamp, lerp } from '../art.js';
import { makeBoxer, limb } from '../boxers.js';
import { BOXERS } from '../roster.js';
import { weapon, paw, stump } from './models.js';
import { GUNS, OVERHEAD, THRUST, hold, chop, braced, support, muzzlePoint, thrust, recoil, rolling, bowl, prick, mow, reap, riding, stuffed, swinging, present } from './grip.js';
import { size, rollWay } from './sim.js';
import { WEAPONS } from './weapons.js';
import { coatOf } from './economy.js';

const Y = V(0, 1, 0), Z = V(0, 0, 1), axis = V(), ease = x => x * x * (3 - 2 * x);
const ARM = { '1': 1, '-1': 2 }, LEG = { '1': 4, '-1': 8 }, EYE = { '1': 16, '-1': 32 }; // k = 1 ist die eigene linke Seite

export function gladiator(scene) {
  const holder = group(scene), actors = new Map(), arms = new Map();
  let actor, held, phase = 0, speed = 0, hurt = 0, yaw = null, lean = 0, side = 0, big = 1, crouch = 0, lastHp = 100, ride = 0, fill = 1, sail = 0, bloat = 0, wag = 0;
  const muzzle = V(), chest = V();

  function outfit(skin, w, coats) {
    const coat = coatOf(coats, w), gun = coat < 0 ? w : w + '/' + coat;
    if (actor && actor === actors.get(skin) && held === arms.get(gun)) return;
    if (!actors.has(skin)) {
      const a = makeBoxer(holder, skin, paw);
      a.stumps = {};
      for (const k of [-1, 1]) {
        const arm = stump(a.body, .11), leg = stump(a.body, .1), eye = stump(a.head, .085);
        arm.position.set(k * .3, 1.25, .03); arm.rotation.y = k * 1.4;
        leg.position.set(k * .14, .53, .02); leg.rotation.x = Math.PI / 2;
        const e = a.eyes.find(e => e.k === k).eye; eye.position.copy(e.position); eye.rotation.copy(e.rotation);
        a.stumps[k] = { arm, leg, eye };
      }
      actors.set(skin, a);
    }
    // Nur die aktive Figur und ihre Waffe brauchen pro Frame Weltmatrizen.
    held?.removeFromParent();
    actor?.root.removeFromParent();
    actor = actors.get(skin);
    if (!actor.root.parent) holder.add(actor.root);
    if (!arms.has(gun)) arms.set(gun, weapon(holder, w, coat));
    held = arms.get(gun);
    actor.body.add(held);
  }

  // Angenähter Arm einer anderen Figur
  function graft(skin, j) {
    const all = actor.grafts ??= {}, key = skin + '/' + j, { body } = actor, spec = BOXERS[skin];
    return all[key] ??= { up: limb(body, .113, .092, spec.fur), fo: limb(body, .094, .082, spec.fur), g: paw(body, spec, j) };
  }
  function legs(f, dt, time, preview) {
    const gone = [1, -1].filter(k => f.lost & LEG[k]).length, air = f.air && gone < 2;
    phase += speed * dt * (gone === 1 ? 1.5 : 1.75);
    const stride = clamp(speed / 5) * .34, hop = gone === 1 ? Math.abs(Math.sin(phase)) * .16 * clamp(speed / 2) : 0;
    for (const { k, boot, shin } of actor.legs) {
      boot.visible = shin.visible = !(f.lost & LEG[k]);
      actor.stumps[k].leg.visible = !!(f.lost & LEG[k]);
      const s = Math.sin(phase + (k > 0 ? 0 : Math.PI)), c = Math.cos(phase + (k > 0 ? 0 : Math.PI));
      const lift = air ? .2 + k * .06 : Math.max(0, c) * stride * .7 + hop;
      const foot = V(k * .2 + side * s * .1, .215 + lift, (air ? -.12 + k * .16 : s * stride * 1.3) + k * .04);
      if (sail > .02) { foot.z -= sail * .42; foot.x += k * sail * .12; } // beim Segeln schleppen die Beine nach
      if (preview && !air) { foot.x += k * .049; foot.z += k * .055; }
      boot.position.set(foot.x, lift, foot.z);
      boot.rotation.set(air ? .4 + sail * .7 : -s * stride * .9, k * (preview ? .29 : .16), 0);
      const knee = V(k * .17, .56 + hop, foot.z * .4 + .05);
      shin.position.copy(foot).lerp(knee, .5);
      shin.scale.y = knee.distanceTo(foot) / .271;
      shin.quaternion.setFromUnitVectors(Y, knee.sub(foot).normalize());
    }
    crouch = lerp(crouch, gone === 2 ? 1 : 0, 1 - Math.exp(-9 * dt));
    return hop + Math.abs(Math.sin(phase)) * .05 * clamp(speed / 4) + Math.sin(time * 3) * .008;
  }

  // Lage der Waffe in Körperkoordinaten: Hand und Richtung
  function grip(f, k, time, preview) {
    const id = WEAPONS[f.weapon].id, a = f.act, gun = GUNS.has(id), ch = f.ch?.kind;
    if (id === 'mower') { // Räder bleiben am Boden, egal wie sich der Körper neigt
      const tip = actor.body.rotation.x, busy = a?.kind === 'atk' || ch, shake = Math.sin(time * 90) * (busy ? .008 : .003);
      const rev = a?.kind === 'taunt' || f.cheer ? .07 * Math.abs(Math.sin(time * 9)) : 0; // Männchen machen
      const scale = preview ? .78 : 1;
      const hand = V(0, (preview ? .79 : .94) + shake, (preview ? .24 : .4) + (busy ? .05 : 0));
      const pitch = rolling((actor.body.position.y + hand.y * Math.cos(tip) - hand.z * Math.sin(tip)) / scale) - tip - rev * 2;
      return { hand, dir: V(0, -Math.sin(pitch), Math.cos(pitch)), scale, both: true, bar: true };
    }
    if (a?.kind === 'taunt' || f.cheer) {
      const up = f.cheer ? 1 : ease(clamp(Math.min(a.t / .2, (a.time - a.t) / .2)));
      // Bei Einhandwaffen bleibt die zweite Pfote auf ihrer Körperseite.
      if (id === 'pistol') {
        const tilt = up * (1.05 + Math.sin(time * 11) * .12);
        return { hand: V(k * (.35 + .17 * up), 1.12 + .27 * up, .53 - .14 * up),
          dir: V(-k * .06, Math.sin(tilt), Math.cos(tilt)), cheer: up * .25 };
      }
      if (id === 'shield') {
        return { hand: V(k * (.36 + .06 * up), 1.02 + .11 * up, .51 + up * (.1 + .08 * Math.sin(time * 13))),
          dir: V(0, 1, -.1 * up), cheer: up * .57 };
      }
      const wave = k * .12 * Math.sin(time * 11); // die Puppe bleibt aufrecht
      return { hand: V(k * .5, lerp(1.2, 1.84, up), .26), dir: id === 'voodoo' ? V(wave * 3, .05, 1) : V(wave, 1, .14), cheer: up, edge: id === 'scythe' ? mow(k, 0, 0, V()) : null };
    }
    if (OVERHEAD.has(id) || id === 'pizza') {
      const both = braced(id);
      const hand = both ? V(k * .32, 1.22, id === 'axe' ? .67 : .55) : V(k * .49, id === 'pizza' ? .84 : 1.1, .4), dir = V(0, 1, 0);
      if (ch === 'whirl') return { hand: V(k * .5, 1.2, .35), dir: V(k * 1.1, .05, .9) };
      if (ch === 'leap') return { hand: V(k * .42, 1.8, .38), dir: V(0, .8, -.6), both };
      if (a?.kind === 'atk' || a?.kind === 'cast') chop(a, k, hand, dir, false);
      return { hand, dir, both };
    }
    if (id === 'shield' || THRUST.has(id)) { // stoßen nach vorne
      const q = a?.kind === 'atk' ? thrust(a, .072, .28) : ch === 'guard' || ch === 'rush' ? .14 : ch === 'clog' ? .12 + .16 * Math.sin(f.ch.t * 15) : 0;
      if (id === 'shield') return { hand: V(k * (ch === 'guard' ? .13 : .36), (ch === 'guard' ? 1.25 : 1.02) + q * .42, .51 + q), dir: V(0, 1, 0) };
      const aim = .06 + clamp(f.pitch ?? 0, -.8, .8);
      if (id === 'jack' || id === 'roo') return { hand: V(k * .24, id === 'jack' ? .96 : 1, .3 + q * (id === 'roo' ? 1 : .35)), dir: V(-k * .1, aim, 1), both: true };
      if (id === 'shark') return { hand: V(k * .24, .98, .2 + q * .8), dir: V(-k * .12, aim + .05 * Math.sin(time * 5), 1), both: true };
      return { hand: V(k * .38, 1.02, .28 + q), dir: V(0, aim, 1) };
    }
    if (id === 'bowling') {
      const hand = V(k * .2, .98, .4); bowl(a, hand);
      return { hand, dir: V(0, clamp(f.pitch ?? 0, -.8, .8) * .5, 1), both: true };
    }
    if (id === 'voodoo') { // vor der Brust, die andere Pfote führt die Nadel
      const jab = prick(a, ch, time);
      return { hand: V(k * .25, 1.06 + (ch ? .12 : 0), .5), dir: V(-k * .12, .05, 1), both: true, jab, tilt: a?.kind === 'cast' ? k * .7 * jab : 0 };
    }
    if (id === 'blowgun') { // am Mund
      const puff = recoil(a) * .05; return { hand: V(k * .05, 1.5, .62 - puff), dir: V(-k * .03, clamp(f.pitch ?? 0, -.8, .8), 1), both: true };
    }
    if (gun) {
      const kick = recoil(a) * (WEAPONS[f.weapon].atk.loop ? .04 : .21);
      const buzz = id === 'saw' ? Math.sin(time * 90) * .012 : 0;
      const poke = id === 'saw' && (a?.kind === 'atk' || ch) ? .16 : 0;
      const both = braced(id), pitch = clamp(f.pitch ?? 0, -.8, .8) + kick * .8;
      return { hand: V(k * (both ? .25 : .35) + buzz, (both ? .98 : 1.12) + buzz, (both ? .31 : .53) - kick * .5 + poke),
        dir: V(both ? -k * .23 : -k * .06, pitch + (id === 'saw' && !poke ? .22 : 0), 1), both };
    }
    const scythe = id === 'scythe', both = scythe, edge = scythe ? mow(k, 0, 0, V()) : null;
    const hand = scythe ? V(k * .34, 1.2, .46) : V(k * .48, 1.11, .34), dir = scythe ? V(k * .06, 1, .05) : V(k * .13, 1, .13);
    if (ch === 'harvest') return { hand, dir, both, edge: mow(k, reap(k, .72, hand, dir, 1).angle, 1, edge) };
    if (ch === 'blades') return { hand: V(k * .5, 1.2, .35), dir: V(k * 1.1, .05, .9) };
    if (a?.kind === 'atk' || a?.kind === 'cast') {
      const wind = a.kind === 'atk' ? a.wind : .12, q = a.t / wind;
      if (scythe) {
        const t = q < 1 ? -ease(clamp(q / .62)) + 2 * Math.pow(clamp((q - .62) / .38), 1.5) : 1;
        const on = swinging(a), { angle, twist } = reap(k, (t + 1) / 2, hand, dir, on);
        mow(k, angle, on, edge);
        return { hand, dir, both, edge, twist };
      }
      // Die Klinge beschreibt den weiten Bogen. Das Handgelenk bleibt
      // vor der eigenen Schulter, damit der Unterarm die Deckung nicht kreuzt.
      const on = swinging(a), u = ease(clamp((q - .38) / .84));
      const arc = (a.n ? k : -k) * (1 - 2 * u);
      hand.lerp(V(k * .245 + arc * .22, 1.18 - .11 * u, .71 - arc * arc * .23), on);
      dir.normalize().lerp(V(Math.sin(arc * 1.22), .22, Math.cos(arc * 1.22)), on);
      return { hand, dir, twist: arc * .32 * on };
    }
    if (ch === 'rush') return { hand: V(k * .3, 1.15, .5), dir: V(0, .1, 1) };
    return { hand, dir, both, edge };
  }

  function update(f, dt, time, o = {}) {
    const dead = !f.alive && o.corpse;
    holder.visible = f.alive || !!dead;
    if (!holder.visible) { yaw = null; return; }
    if (dead) f = { ...f, ...dead.f, vx: 0, vz: 0, air: false, act: null, ch: null, stun: 0, alive: true, safe: 0, lost: dead.lost };
    outfit(f.skin, f.weapon, f.coats);
    const { root, body, head, pivot, eyes, smile, surprised } = actor;
    if (f.hp < lastHp - 2) hurt = 1;
    lastHp = f.hp; hurt *= Math.exp(-5 * dt);
    yaw = yaw === null || o.exact ? f.yaw : yaw + Math.atan2(Math.sin(f.yaw - yaw), Math.cos(f.yaw - yaw)) * (1 - Math.exp(-18 * dt));
    big = lerp(big, size(f), 1 - Math.exp(-8 * dt));
    holder.position.set(f.x, f.y, f.z); holder.rotation.y = yaw; holder.scale.setScalar(big);
    const s = Math.sin(yaw), c = Math.cos(yaw), v = Math.hypot(f.vx, f.vz), k6 = 1 - Math.exp(-10 * dt);
    speed += ((f.air ? 0 : v) - speed) * k6;
    lean += (clamp((f.vx * s + f.vz * c) / 8, -1, 1) - lean) * k6;
    side += (clamp((-f.vx * c + f.vz * s) / 8, -1, 1) - side) * k6;
    const bob = legs(f, dt, time, o.preview), act = f.act, ch = f.ch?.kind, k0 = f.lost & 2 ? 1 : -1;

    // Rolle um die Körpermitte, quer zur Bewegung: seitwärts, vorwärts, rückwärts oder schräg
    if (act?.kind === 'dodge') {
      const way = rollWay(act, yaw), roll = ease(clamp(act.t / act.time)) * Math.PI * 2, back = -.85 * Math.sin(roll);
      root.quaternion.setFromAxisAngle(axis.set(way.z, 0, -way.x).normalize(), roll);
      root.position.set(way.x * back, .85 - .85 * Math.cos(roll), way.z * back);
    } else { root.rotation.set(0, 0, 0); root.position.set(0, 0, 0); }
    const swirl = ch === 'spin' || ch === 'whirl' || ch === 'blades' || ch === 'staples' ? time * 19 : ch === 'harvest' ? -k0 * time * 14 : 0;
    body.rotation.set(lean * .24 + crouch * 1.2 + (f.ch ? .12 : 0), swirl, side * .16 + (f.stun ? Math.sin(time * 14) * .16 : 0) + hurt * Math.sin(time * 40) * .1);
    body.position.set(0, bob - crouch * .42, -crouch * .7);
    const wild = hurt * .5 + (f.stun ? .5 : 0);
    pivot.position.set(0, 1.627, .013);
    pivot.rotation.set(-crouch * .95 - (f.pitch ?? 0) * .4 - hurt * .35, Math.sin(time * 1.7) * .04, Math.sin(time * 13) * wild * .3);
    if (o.preview) {
      pivot.rotation.y -= Math.sin(yaw) * .7; pivot.rotation.x -= .09;
      if (o.gaze) { pivot.rotation.y += o.gaze.x * .28; pivot.rotation.x += o.gaze.y * .16; }
      // Atmen und Gewicht verlagern
      body.position.y += Math.sin(time * 2.6) * .014; body.rotation.y += Math.sin(time * 1.1) * .045; body.rotation.z += Math.sin(time * 1.3 + 1) * .016;
    }
    head.scale.set(1 + hurt * .12, 1 - hurt * .16, 1);
    // Eigenarten: Nutmegs Flughaut, Puffs Stacheln, Schwänze
    const ease1 = r => o.exact && !dt ? 1 : 1 - Math.exp(-r * dt);
    sail += ((f.glide === 1 ? 1 : 0) - sail) * ease1(13); bloat += ((f.puff ? 1 : 0) - bloat) * ease1(16); wag += dt * (3 + speed * 1.6);
    if (actor.tail) actor.tail.rotation.set(sail * .5 - lean * .15, Math.sin(wag) * (.16 + clamp(speed / 6) * .12), 0);
    if (actor.flaps) actor.flaps.forEach((g, i) => { const j = i ? 1 : -1; g.visible = sail > .05; g.scale.set(Math.max(.05, sail), 1, 1); g.rotation.set(-.1 + Math.sin(time * 23 + i) * .05 * sail, j * .12, 0); });
    if (sail > .02) { body.rotation.x += sail * .5; body.position.z -= sail * .32; pivot.rotation.x -= sail * .42; }
    if (actor.quills) {
      const puffed = bloat * (1 + .025 * Math.sin(time * 9)); // nur die Figur, die Trefferfläche bleibt gleich
      actor.top.scale.set(1 + .42 * puffed, 1 + .16 * puffed, 1 + .5 * puffed); actor.top.position.y = -1.08 * .16 * puffed;
      head.scale.multiplyScalar(1 + .2 * puffed); pivot.position.y += .1 * puffed;
      for (const q of actor.quills) { q.visible = bloat > .04; q.scale.setScalar(.72 + .28 * bloat); }
      actor.quills[1].position.y = 1.09 * .28 * (1 - bloat);
    }
    const mad = !!(f.act?.kind === 'atk' || f.ch || f.cheer);
    smile.visible = !mad && wild < .3; surprised.visible = !smile.visible; surprised.scale.y = .9 + .25 * Math.sin(time * 20);
    for (const { k, eye, eyeball, cross, brow, pupil } of eyes) {
      const gone = !!(f.lost & EYE[k]);
      eye.visible = !gone; actor.stumps[k].eye.visible = gone;
      eyeball.visible = !f.stun; cross.visible = !!f.stun;
      if (o.preview) eyeball.scale.y = 1 - .92 * (o.lids ?? 0);
      pupil.scale.setScalar(mad ? .72 : 1); brow.rotation.z = k * .33; brow.position.y = .08;
    }

    // Arme und Waffe
    const teeth = (f.lost & 3) === 3, k = k0, g = grip(f, k, time, o.preview), id = WEAPONS[f.weapon].id;
    ride = id === 'pogo' && !o.preview ? ride + ((f.air ? 1 : 0) - ride) * (o.exact && !dt ? 1 : 1 - Math.exp(-16 * dt)) : 0;
    if (ride > .02) { riding(ride, g.hand, g.dir, 0, 1.12, .43); g.bar = ride > .5; }
    if (id === 'piggy') { fill += (stuffed(f) - fill) * (1 - Math.exp(-9 * dt)); g.scale = 1.1 * fill; }
    if (o.preview) present(g, id, k, act, time);
    if (o.sway) { // im Menü: neue Waffe in der Hand, ihr Gewicht reißt erst die Pfote, dann den Körper und zuletzt den Kopf mit
      g.dir.applyAxisAngle(Z, o.sway); g.edge?.applyAxisAngle(Z, o.sway); g.hand.y -= Math.abs(o.sway) * .16; g.hand.x -= o.sway * .1;
      body.rotation.z += o.sway * .22; pivot.rotation.z -= o.sway * .5;
    }
    if (o.pop) g.scale = (g.scale ?? (GUNS.has(id) ? 1 : 1.1)) * o.pop;
    if (g.twist && !teeth) { body.rotation.y += g.twist; pivot.rotation.y -= g.twist * .85; } // der Blick bleibt vorne
    if (teeth) { // ohne Arme im Maul, geschlagen wird mit dem ganzen Körper
      held.scale.setScalar(1); held.position.set(0, 1.52, .42); held.rotation.set(0, 0, Math.PI / 2 * .96);
      if (GUNS.has(id)) held.rotation.set(id === 'mower' ? rolling(1.52) : -(f.pitch ?? 0), 0, 0);
      if (act?.kind === 'atk') body.rotation.y += Math.sin(clamp(act.t / act.time) * Math.PI * 2) * (GUNS.has(id) ? .12 : 1.3);
    } else {
      hold(held, id, g.hand, g.dir, g.scale ?? (GUNS.has(id) ? 1 : 1.1), id === 'guitar' ? -k * 1.1 : g.tilt, g.turn, g.edge, k);
    }
    for (const a of Object.values(actor.grafts ?? {})) a.up.root.visible = a.fo.root.visible = a.g.visible = false;
    for (const own of actor.arms) {
      const { k: j } = own, other = f.graft?.[ARM[j]], { up, fo, g: hand } = other !== undefined && !(f.lost & ARM[j]) ? graft(other, j) : own;
      own.up.root.visible = own.fo.root.visible = own.g.visible = false;
      const gone = !!(f.lost & ARM[j]);
      up.root.visible = fo.root.visible = hand.visible = !gone;
      actor.stumps[j].arm.visible = gone;
      if (gone) continue;
      let at = g.hand.clone();
      if (o.undead) at.set(j * .2, 1.3 + .08 * Math.sin(time * 5 + j), .62); // greift nach vorne
      else if (g.bar && !o.unarmed) support(held, id, at, j);
      else if (j !== k) {
        if (g.both && !o.unarmed) {
          support(held, id, at, g.flipped ? -j : j);
          if (g.jab !== undefined) at.x += j * .13 * (1 - g.jab);
        }
        else if (o.preview) at.set(j * .36, 1.14 + g.cheer * .73 + Math.sin(time * 2.6) * .014, .345);
        else at.set(j * (.4 + sail * .3), 1.04 + sail * .22 + (g.cheer ?? 0) * .78 + Math.sin(phase) * .05 * j, .28 + Math.sin(phase) * .2 * clamp(speed / 5));
      }
      const shoulder = V(j * .284, 1.265, .039), d = Math.min(.74, shoulder.distanceTo(at)), axis = at.clone().sub(shoulder).normalize();
      const out = V(j * .66, -1, -.24); out.addScaledVector(axis, -out.dot(axis)).normalize();
      const elbow = shoulder.clone().lerp(at, .5).addScaledVector(out, Math.sqrt(Math.max(.003, .142 - d * d / 4)));
      up(shoulder, elbow); fo(elbow, at);
      hand.position.copy(at); hand.quaternion.setFromUnitVectors(Z, at.clone().sub(elbow).normalize());
    }
    pivot.visible = dead?.how !== 'head' && !f.headless; held.visible = !dead && !o.unarmed;
    if (dead?.how === 'squash') { holder.scale.set(1.7, .07, 1.7); }
    else if (dead) { // kurz stehen bleiben, dann nach hinten umfallen
      const fall = Math.min(1, Math.max(0, dead.t - (dead.how === 'head' ? .75 : .1)) / .5); root.rotation.x = -Math.PI / 2 * fall * fall; root.position.y = .2 * fall;
      if (fall < 1) body.rotation.z += Math.sin(time * 22) * .12;
    }
    holder.updateMatrixWorld(true);
    muzzlePoint(held, id, muzzle);
    chest.set(f.x, f.y + 1.1 * big, f.z);
    // Blinken, solange der neue Körper geschützt ist
    root.visible = !(f.safe > 0 && o.blink && Math.sin(time * 30) > .55);
  }
  // Weltposition eines Stumpfes, dort spritzt es heraus
  function wound(bit, out) {
    const k = bit & 21 ? 1 : -1, kind = bit & 3 ? 'arm' : bit & 12 ? 'leg' : 'eye';
    return actor ? actor.stumps[k][kind].getWorldPosition(out) : out.copy(chest);
  }
  return { holder, update, wound, muzzle, chest, headTop: out => out.set(holder.position.x, holder.position.y + 2.15 * big, holder.position.z), get crownSpot() { return actor?.head; } };
}
