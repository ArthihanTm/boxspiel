// Arenaansicht: Kamera in den Augen des eigenen Kämpfers, Geschosse, Flächen und Effekte.
import { T, V, C, add, oval, band, group, bake, clamp, lerp, res, outdoor } from '../art.js';
import { photos, fitIcon } from '../props.js';
import { makeHead } from '../boxers.js';
import { BOXERS } from '../roster.js';
import { makeWorld } from './world.js';
import { makeGore, stains, FIRE, DUST, SMOKE } from './gore.js';
import { gladiator } from './gladiator.js';
import { prepare, weapon, iconModel, hungWeapon, hungHead, crown, meteor, sawblade, boneShot, giantDuck, ammo } from './models.js';
import { OVERHEAD } from './grip.js';
import { makeHands } from './hands.js';
import { steadySprint } from './steady.js';
import { makeStage } from './stage.js';
import { WEAPONS, SORTED, indexOf } from './weapons.js';
import { arsenalView } from './arsenal-view.js';
import { larderView } from './larder-view.js';
import { circusView } from './circus-view.js';
import { lift } from './circus-skills.js';
import { gadgetView } from './gadget-view.js';
import { perkView } from './perk-view.js';
import { PERKS } from './perks.js';
import { SKINS, coatOf } from './economy.js';
import { perkModel } from './perk-icons.js';
import { BLOCKS, R, SEATS, attackOf, rollWay, size } from './sim.js';
import { muzzle } from './skills.js';
import { distant } from './distant.js';
import { here } from './place.js';

const TAU = Math.PI * 2, Y = V(0, 1, 0), rand = (a = 1) => (Math.random() - .5) * 2 * a;
const flat = (color, opacity = 1, o = {}) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide, ...o });
export const TEAM = ['#35d0c8', '#ff5a6e'];
export const SEAT = ['#35d0c8', '#ff6b76', '#ffc93d', '#b98bff'];

function portrait(spec, id) {
  return scene => {
    const h = makeHead(scene, id, spec);
    h.pivot.position.set(0, 0, 0); h.pivot.rotation.set(.08, -.3, 0);
    h.surprised.visible = false;
    for (const e of h.eyes) { e.cross.visible = false; e.brow.rotation.z = e.k * .3; }
    fitIcon(h.pivot, .035);
  };
}

// first: Waffen, deren Bilder zuerst gebraucht werden
const PLAIN = 50; // Meter, ab hier zeigt die Insel die einfache Figur: klein gezeichnet ist sie besser zu erkennen als die ausführliche
export function createView(canvas, first = []) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  const builders = [
    ...WEAPONS.map((_, i) => s => iconModel(s, i)),
    ...BOXERS.map(portrait),
    ...PERKS.map(p => s => perkModel(s, p.id)),
    ...SKINS.map((k, n) => s => iconModel(s, indexOf(k.weapon), n)),
    // Ab hier größer und für die Stange im Menü: Waffen, Köpfe mit und ohne Blut, Skins
    ...WEAPONS.map((_, i) => s => hungWeapon(s, i)),
    ...[true, false].flatMap(blood => BOXERS.map((_, i) => s => hungHead(s, i, blood))),
    ...SKINS.map((k, n) => s => hungWeapon(s, indexOf(k.weapon), n)),
  ];
  const PERK = WEAPONS.length + BOXERS.length, SKIN = PERK + PERKS.length, HUNG = SKIN + SKINS.length, HEADS = HUNG + WEAPONS.length;
  // Das Menü wartet nicht auf die 70 Vorschaubilder. Bis eines fertig ist, steht
  // ein leeres Bild mit eigener Nummer an seiner Stelle und wird dann ersetzt.
  const images = builders.map((_, i) => `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E#${i}`);
  const faces = BOXERS.map((_, i) => WEAPONS.length + i);
  const order = [...new Set([...first, ...faces, ...SORTED, ...Array(HUNG).keys()])], asked = new Set(), big = Math.min(innerWidth, innerHeight) < 500 ? 320 : 512;
  const taken = (i, url) => {
    for (const img of document.querySelectorAll(`img[src="${images[i]}"]`)) img.src = url;
    images[i] = url;
  };
  const icons = list => !list.length ? [] : photos(renderer, builders, list, taken), hung = list => !list.length ? [] : photos(renderer, builders, list, taken, 2, big, (2.2 + innerHeight * .0033) * big / innerHeight / .31); // Raster so grob wie auf der großen Figur
  // Zuerst, was man sofort sieht, dann die Nachbarn an der Stange. Skins und die Köpfe ohne Blut erst, wenn sie jemand braucht.
  const line = [...new Set([...first, ...SORTED])].map(i => HUNG + i);
  const missing = i => images[i].startsWith('data:image/svg');
  // Was gerade jemand braucht, kommt vor allem anderen dran
  function* wanted() { while (asked.size) { const list = [...asked].filter(missing); asked.clear(); yield* icons(list.filter(i => i < HUNG)); yield* hung(list.filter(i => i >= HUNG)); } }
  function* album() {
    yield* icons(order.slice(0, 16)); yield* wanted(); yield* hung(line.slice(0, 12)); yield* wanted(); yield* hung(BOXERS.map((_, i) => HEADS + (blood ? 0 : BOXERS.length) + i));
    // Danach zuerst, was dem Stück in der Mitte am nächsten hängt
    for (const rest = line.slice(12); rest.length;) { rest.sort((a, b) => Math.abs(line.indexOf(a) - middle) - Math.abs(line.indexOf(b) - middle)); yield* hung(rest.splice(0, 4)); yield* wanted(); }
    yield* icons(order.slice(16).filter(missing));
  }
  let shots = album(), blood = true, middle = 0;
  const ask = i => { if (missing(i)) asked.add(i); return images[i]; }, hang = i => i >= HEADS ? ask(i) : images[i];
  // Je Bild ein kleiner Schritt, auf schnellen Geräten mehrere
  function develop(budget = 5) {
    const end = performance.now() + budget;
    if (!shots && asked.size) shots = wanted(); if (!shots) return; const sunny = [outdoor.uShade.value.x, outdoor.uCloudy.value, outdoor.uNight.value]; outdoor.uShade.value.x = outdoor.uCloudy.value = outdoor.uNight.value = 0; // Bilder ohne Schatten und Nacht der Insel
    while (shots && performance.now() < end) if (shots.next().done) shots = null;
    [outdoor.uShade.value.x, outdoor.uCloudy.value, outdoor.uNight.value] = sunny;
  }
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(62, 1.5, .08, 150), target = stains();
  // Die Arena ist der Standard. Ein anderer Ort (Battle Royale) bringt eine eigene Welt mit
  // denselben Aufrufen mit, die Effekte sprechen immer mit world.
  const arena = makeWorld(scene, target.texture), gore = makeGore(scene, target);
  let stage3d = arena, far = 150;
  const world = { cheer: x => stage3d.cheer(x), flash: x => stage3d.flash(x), openGate: yaw => stage3d.openGate?.(yaw), update: (...a) => stage3d.update(...a) };
  const actors = Array.from({ length: SEATS }, () => gladiator(scene)), corpses = [];
  const hands = makeHands();
  const stage = makeStage();
  let width = 0, height = 0, sharp = 1.6, calm = false, time = 0, shake = 0, fov = 62, kick = 0, own = -1, bob = 0, roll = 0, mag = 1, rise = 0; // mag: Vergrößerung des Zielfernrohrs, rise: Höhe über dem Körper mit langem Hals
  const eye = V(0, 3, 8), look = V(0, 1, 0), tmp = V(), tmp2 = V(), right = V(), shade = new T.Color();

  // Schatten und farbiger Ring unter jedem Kämpfer
  const mark = () => {
    const g = group(scene), s = new T.Mesh(new T.CircleGeometry(.62, 24), flat(0x2a1840, .42)), ring = new T.Mesh(new T.RingGeometry(.6, .72, 32), flat(0xffffff, .85));
    for (const m of [s, ring]) { m.rotation.x = -Math.PI / 2; g.add(m); } ring.position.y = .004;
    return { g, ring };
  };
  const marks = actors.map(mark), dolls = actors.map(() => null);
  // Mehr Kämpfer als Plätze in der Arena: Figuren erst bei Bedarf bauen
  function enough(n) { while (actors.length < n) { actors.push(gladiator(scene)); dolls.push(null); marks.push(mark()); } }
  const prize = crown(scene); prize.visible = false;

  // Wiederverwendbare Objekte je Art
  const pools = new Map();
  function pooled(kind, make) {
    if (!pools.has(kind)) pools.set(kind, { make, list: [], used: 0 });
    const p = pools.get(kind);
    if (p.used === p.list.length) p.list.push(p.make());
    const o = p.list[p.used++]; o.visible = true; return o;
  }
  const models = {
    pizza: () => weapon(scene, indexOf('pizza')), duck: () => weapon(scene, indexOf('duck')), axe: () => weapon(scene, indexOf('axe')), hook: () => weapon(scene, indexOf('hook')), bone: () => boneShot(scene), shield: () => weapon(scene, indexOf('shield')),
    ...Object.fromEntries(Object.entries(ammo).map(([k, make]) => [k, () => make(scene)])),
    blade: () => { const g = group(scene); for (let i = 0; i < 3; i++) add(g, new T.ConeGeometry(.12, .62, 4), 0xffb14d, [Math.sin(i / 3 * TAU) * .26, 0, Math.cos(i / 3 * TAU) * .26], [1, 1, .3], 2).rotation.set(Math.PI / 2, 0, -i / 3 * TAU); return bake(g); },
  };
  const disc = () => {
    const g = group(scene), fill = new T.Mesh(new T.CircleGeometry(1, 40), flat(0xff2d45, .3)), ring = new T.Mesh(new T.RingGeometry(.93, 1, 48), flat(0xffffff, .95)), grow = new T.Mesh(new T.CircleGeometry(1, 40), flat(0xff2d45, .45));
    [fill, grow, ring].forEach((m, i) => { m.rotation.x = -Math.PI / 2; m.position.y = .03 + i * .008; g.add(m); });
    return Object.assign(g, { fill, ring, grow });
  };
  const hole = () => {
    const g = group(scene); const core = new T.Mesh(new T.SphereGeometry(.75, 24, 16), new T.MeshBasicMaterial({ color: 0x120a2c })); g.add(core);
    const arms = [0, 1, 2, 3].map(i => { const m = new T.Mesh(new T.RingGeometry(1 + i * .62, 1.18 + i * .62, 40, 1, i, 4.3), flat([0xff81ad, 0xb98bff, 0x7b4be0, 0x432a86][i], .9 - i * .12)); m.rotation.x = -Math.PI / 2; g.add(m); return m; });
    return Object.assign(g, { core, arms });
  };
  const chain = () => { const m = new T.Mesh(new T.CylinderGeometry(.035, .035, 1, 6), new T.MeshBasicMaterial({ color: 0x8a95bd })); scene.add(m); return m; };
  const BEAM = { giraffe: 0xffd98a, remote: 0xb7b4ff, laser: 0x35f0e4, pistol: 0xffc24a, nailer: 0xffe07a, tesla: 0x6ea8ff };
  const beam = (color = 0x35f0e4) => {
    const g = group(scene), a = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 12, 1, true), flat(color, .5, { blending: T.AdditiveBlending })), b = new T.Mesh(new T.CylinderGeometry(.45, .45, 1, 10, 1, true), flat(0xffffff, .95));
    g.add(a, b); return Object.assign(g, { glow: a });
  };
  function between(o, a, b, r) {
    tmp2.subVectors(b, a); const d = tmp2.length(); o.position.copy(a).lerp(b, .5); o.scale.set(r, Math.max(.01, d), r); o.quaternion.setFromUnitVectors(Y, tmp2.normalize());
  }

  // Kurze Effekte: Ringe, Schnitte, Blitze, Strahlen
  const fx = [];
  function effect(life, make, step) { const o = make(); fx.push({ o, t: 0, life, step }); return o; }
  function ringWave(x, y, z, r, color, life = .45) {
    effect(life, () => { const m = new T.Mesh(new T.RingGeometry(.72, 1, 56), flat(color, .9)); m.rotation.x = -Math.PI / 2; m.position.set(x, y + .07, z); scene.add(m); return m; },
      (m, k) => { m.scale.setScalar(r * (1 - (1 - k) ** 3)); m.material.opacity = .9 * (1 - k); });
  }
  function slash(f, color, vertical, n) {
    const r = attackRange(f) * .92;
    effect(.16, () => {
      const m = new T.Mesh(new T.RingGeometry(r * .55, r, 24, 1, Math.PI / 2 - 1.15, 2.3), flat(color, .85)), g = group(scene);
      g.add(m); m.rotation.set(-Math.PI / 2, 0, 0); m.scale.y = -1; g.position.set(f.x, f.y + 1.15 * size(f), f.z); g.rotation.set(0, f.yaw, 0); if (vertical) m.rotation.set(-Math.PI / 2, Math.PI / 2, 0); else g.rotateZ(n ? .22 : -.22);
      return Object.assign(g, { m });
    }, (g, k) => { g.m.material.opacity = .85 * (1 - k); g.scale.setScalar(.82 + .22 * k); });
  }
  const attackRange = f => attackOf(f).range * size(f);
  function lightning(x, z, y = 0) {
    effect(.28, () => {
      const g = group(scene), pts = []; let px = x + rand(3), pz = z + rand(3);
      for (let i = 0; i <= 9; i++) { const k = i / 9; pts.push(V(lerp(px, x, k) + (i && i < 9 ? rand(.7) : 0), y + 24 * (1 - k), lerp(pz, z, k) + (i && i < 9 ? rand(.7) : 0))); }
      const path = new T.CatmullRomCurve3(pts, false, 'catmullrom', .05);
      g.add(new T.Mesh(new T.TubeGeometry(path, 40, .28, 5), flat(0x9fd4ff, .6)), new T.Mesh(new T.TubeGeometry(path, 40, .11, 5), flat(0xffffff)));
      return g;
    }, (g, k) => { g.visible = k < .35 || (k > .5 && k < .8); });
  }

  function zap(a, b) { // gezackter Blitz zwischen zwei Punkten
    const p = a.clone(), q = b.clone(), n = Math.max(3, Math.round(p.distanceTo(q) / .6));
    effect(.2, () => {
      const g = group(scene), points = Array.from({ length: n + 1 }, (_, i) => { const v = p.clone().lerp(q, i / n); return i && i < n ? v.add(V(rand(.28), rand(.28), rand(.28))) : v; });
      const path = new T.CatmullRomCurve3(points, false, 'catmullrom', .05);
      g.add(new T.Mesh(new T.TubeGeometry(path, n * 4, .07, 5), flat(0x7ab8ff, .55)), new T.Mesh(new T.TubeGeometry(path, n * 4, .025, 5), flat(0xffffff)));
      return g;
    }, (g, k) => { g.visible = k < .4 || k > .6; });
  }
  const chestOf = i => actors[i]?.chest ?? tmp;
  const near = p => clamp(1 - eye.distanceTo(p) / 26);
  const bump = (x, p) => { if (!calm) shake = Math.min(1.1, shake + x * (p ? near(p) : 1)); };

  const extra = arsenalView({ scene, gore, world, actors, pooled, effect, ringWave, bump, between }), larder = larderView({ scene, gore, world, actors, pooled, effect, ringWave, bump, between }), circus = circusView({ scene, gore, actors, pooled, ringWave, bump, between, disc, rest, eye }), gadget = gadgetView({ scene, gore, actors, pooled, effect, ringWave, bump, between, eye }), perks = perkView({ scene, gore, world, actors, pooled, ringWave, bump });

  // Ein anderer Ort kann eigene Effekte mitbringen, die Insel tut das
  const sparks = () => (stage3d.sparks ??= stage3d.effects?.({ scene, gore, actors, pooled, effect, ringWave, between }) ?? null);
  function onEvent(e, m, me) {
    sparks()?.event(e, m, own);
    if (larder.event(e, m, me) || extra.event(e, m, me) || circus.event(e, m, me) || gadget.event(e, m, me) || perks.event(e, m, me)) return;
    const f = m.fighters[e.who], at = f ? chestOf(e.who) : tmp.set(e.x ?? 0, e.y ?? 0, e.z ?? 0);
    switch (e.type) {
      case 'entrance':
        world.cheer(1);
        for (const k of [-1, 1]) gore.puff(tmp2.set(f.x * .78 + k * Math.cos(f.yaw) * 1.6, .2, f.z * .78 - k * Math.sin(f.yaw) * 1.6), 26, { ramp: [C.yellow, C.pink, C.teal], speed: 1.8, y: 9, size: .1, life: 1.6, rise: -6, drag: .8, grow: false });
        break;
      case 'start': world.cheer(1); bump(.2); break;
      case 'attack': {
        const w = WEAPONS[f.weapon]; if (!w.atk.loop && w.atk.kind === 'melee' && w.id !== 'jack' && w.id !== 'roo') gore.later(attackOf(f).wind * .75, () => slash(f, w.color, OVERHEAD.has(w.id), f.act?.n));
        if (e.who === me && w.atk.kind !== 'melee' && !w.atk.loop) hands.jolt();
        if (w.id === 'giraffe') { const p = actors[e.who].muzzle; gore.later(w.atk.wind, () => gore.puff(p, 8, { ramp: FIRE.slice(0, 4), speed: 2.4, size: e.who === me ? .1 : .26, life: .15 })); if (e.who === me) kick = here.arena ? .8 : 1.3; }
        else if (w.id === 'pistol' || w.id === 'nailer') { gore.puff(actors[e.who].muzzle, 2, { ramp: FIRE.slice(0, 3), speed: 1, size: e.who === me ? .06 : .16, life: .07 }); if (e.who === me) kick = Math.max(kick, w.id === 'pistol' ? .35 : .08); }
        else if (w.id === 'bone') { const p = actors[e.who].muzzle.clone(); gore.later(w.atk.wind, () => gore.puff(p, 7, { ramp: FIRE.slice(0, 4), speed: 2, size: .22, life: .16 })); if (e.who === me) kick = .5; }
        break;
      }
      case 'ability': case 'ult':
        if (e.type === 'ult') { world.cheer(.9); ringWave(f.x, f.y, f.z, 3, WEAPONS[f.weapon].color, .5); gore.puff(at, 22, { ramp: [0xffffff, WEAPONS[f.weapon].color, C.yellow], speed: 6, size: .2, life: .5, drag: 4 }); bump(.35, at); }
        if (['laser', 'hammer'].includes(WEAPONS[f.weapon].id)) bump(.35, at);
        break;
      case 'ray': { const a = actors[e.who], p = lift(f) > 1 && e.who !== own ? V(f.x + e.x * .8, f.y + muzzle(f) - .1, f.z + e.z * .8) : a.muzzle.clone(), [ox, oy, oz] = e.from ?? [f.x, f.y + muzzle(f), f.z], q = V(ox + e.x * e.d, oy + e.y * e.d, oz + e.z * e.d); const id = WEAPONS[f.weapon].id, c = BEAM[id] ?? 0x35f0e4, wide = here.arena ? 0 : Math.min(.07, .0007 * Math.max(eye.distanceTo(p), eye.distanceTo(q))), r = Math.max({ laser: .13, tesla: .06 }[id] ?? .03, wide); if (dolls[e.who]?.on) gore.puff(p, 3, { ramp: FIRE.slice(0, 3), speed: 1.5, size: .45, life: .12 }); if (id === 'tesla') zap(p, q); effect(id === 'laser' ? .16 : wide > .03 ? .14 : .09, () => beam(c), (g, k) => between(g, p, q, r * (1 - k))); gore.puff(q, id === 'laser' ? 5 : 2, { ramp: [0xffffff, c, c], speed: 2.5, size: .14, life: .2 }); break; }
      case 'arc': zap(actors[e.from].chest, actors[e.to].chest); break;
      case 'block': { const p = at.clone().add(tmp2.set(Math.sin(f.yaw) * .9, .1, Math.cos(f.yaw) * .9)); gore.puff(p, 10, { ramp: [0xffffff, 0xffec9c, 0x5b9bff], speed: 4, size: .08, life: .3, grow: false }); if (e.who === me) bump(.25); break; }
      case 'dodge': case 'land': gore.puff(tmp2.set(f.x, f.y + .1, f.z), 6, { ramp: DUST, speed: 1.6, flat: .2, size: .2, life: .4 }); break;
      case 'hit': {
        const a = m.fighters[e.by], k = clamp(e.dmg / 45, .12, 1.5), dx = a ? f.x - a.x : rand(), dz = a ? f.z - a.z : rand(), d = Math.hypot(dx, dz) || 1;
        gore.spray(at, Math.ceil(5 + k * 34), 2.6 + k * 2.4, { x: dx / d * .9, z: dz / d * .9, y: .5, spread: .65 });
        if (gore.on && e.dmg > 24 && Math.random() < .4) gore.chunk('meat', -1, at, 2, { x: dx / d * 3, z: dz / d * 3, y: 4 });
        if (e.who === me) bump(.12 + k * .4); else if (e.by === me) bump(k * .16);
        break;
      }
      case 'sever': {
        const p = actors[e.who].wound(e.part, V()), kind = e.part & 3 ? 'arm' : e.part & 12 ? 'leg' : 'eyeball';
        gore.chunk(kind, kind === 'eyeball' ? -1 : f.skin, p, 2.6, { y: 6.5 }); gore.spray(p, 70, 5, { y: .8 }); world.cheer(.55); bump(.25, p); break;
      }
      case 'kill': {
        const a = m.fighters[e.by], push = V(a ? f.x - a.x : rand(), 0, a ? f.z - a.z : rand()).setLength(3.2);
        if (e.how !== 'boom' && e.how !== 'half' && e.how !== 'melt') corpses[e.who] = { how: e.how, t: 0, lost: e.lost, f: { ...f }, gush: 0 };
        gore.burst(f, at.clone(), { how: e.how, lost: e.lost, dir: push });
        world.cheer(.6 + .1 * (e.multi ?? 0)); bump(e.by === me || e.who === me ? .75 : .5, at); break;
      }
      case 'spawn': world.openGate(e.yaw); gore.puff(tmp2.set(f.x, .4, f.z), 14, { ramp: DUST, speed: 2.4, flat: .4, size: .35, life: .6 }); break;
      case 'boom': {
        const p = V(e.x, e.y, e.z), bang = (ramp, n) => gore.puff(p.clone().setY(e.y + .5), n, { ramp, speed: e.r * 2.3, size: e.r * .22, life: .55, drag: 4.5, rise: 1.5 });
        if (e.kind === 'bolt') { lightning(e.x, e.z, e.y); world.flash(1); bang([0xffffff, 0xbfe3ff, 0x6ea8ff], 16); gore.stamp(e.x, e.z, 2.6, 'burn'); bump(.7, p); }
        else if (e.kind === 'hole') { bang([0x7b4be0, 0xff81ad, 0x2a1660], 26); bump(.5, p); }
        else if (e.kind === 'wave' || e.kind === 'quake') { gore.puff(p.clone().setY(e.y + .15), e.kind === 'quake' ? 46 : 22, { ramp: DUST, speed: e.r * 1.9, flat: .25, size: .42, life: .6, drag: 3, rise: 1 }); if (e.kind === 'quake') gore.stamp(e.x, e.z, 5, 'burn'); bump(e.kind === 'quake' ? 1 : .5, p); }
        else { bang(FIRE, 30); gore.puff(p, 12, { ramp: [0x3b3150, 0x54476b, 0x2a2340], speed: 3, size: .6, life: 1.2, rise: 2 }); gore.stamp(e.x, e.z, e.r * 1.25, 'burn'); bump(e.r > 4 ? 1.1 : .6, p); }
        ringWave(e.x, e.y, e.z, e.r, { bolt: 0xbfe3ff, hole: 0xb98bff, wave: 0xfff6e3, quake: 0xffd45e }[e.kind] ?? 0xff9a3c); break;
      }
      case 'event': case 'crown': world.cheer(.7); break;
      case 'taunt': world.cheer(.45); break;
      case 'regrow': { const y = e.part & 48 ? 1.6 : e.part & 12 ? .4 : 1.15; gore.puff(tmp2.set(f.x, f.y + y, f.z), 16, { ramp: [0xffffff, 0xffb3d1, 0x8ff0c8], speed: 1.8, size: .2, life: .6, rise: 1.2 }); break; }
      case 'puff': gore.puff(tmp2.set(f.x, f.y + 1.2, f.z), 12, { ramp: [0xffffff, 0xfff2c4, 0xffd257], speed: 3.2, size: .22, life: .35 }); break;
      case 'sting': gore.puff(tmp2.set(f.x, f.y + 1.15, f.z), 7, { ramp: [0xffffff, 0xfff2c4, 0xff9d3c], speed: 2.4, size: .13, life: .3 }); break;
      case 'glide': gore.puff(tmp2.set(f.x, f.y + .9, f.z), 5, { ramp: DUST, speed: 1.2, size: .18, life: .35 }); break;
      case 'steal': { const v = m.fighters[e.from]; if (v) gore.puff(tmp2.set((f.x + v.x) / 2, f.y + 1.1, (f.z + v.z) / 2), 7, { ramp: [0xffffff, 0x8ff0ff, 0x44dcff], speed: 1.6, size: .13, life: .4, rise: .8 }); break; }
      case 'end': world.cheer(1);
    }
  }

  // Flache Scheibe auf den Boden legen. Am Hang folgt sie der Neigung.
  const up = V(0, 1, 0), slope = V();
  function rest(o, at, lift) {
    const y = at.y ?? 0; o.position.set(at.x, y + lift, at.z); if (here.arena) { o.quaternion.identity(); return; }
    const land = Math.abs(y - here.base(at.x, at.z)) < .06; o.position.y += land ? .05 : .02;
    o.quaternion.setFromUnitVectors(up, land ? slope.fromArray(here.normal(at.x, at.z)) : up);
  }
  // Dauerhafte Effekte aus dem Zustand
  function drawWorld(m, dt) {
    for (const p of pools.values()) p.used = 0;
    const out = new Set(), rate = n => Math.random() < n * dt;
    gadget.walls(m, rate);
    for (const s of m.shots) {
      if (s.by === own && s.t < .06) { if (['axe', 'hook', 'shield', 'ball', 'bigball', 'plunger'].includes(s.kind)) out.add(s.by); continue; } // nicht direkt vor der Nase auftauchen
      if (s.kind === 'plunger' || (s.kind === 'ball' || s.kind === 'bigball') && s.t < .55) out.add(s.by);
      if (gadget.shot(s, time, rate, own, m) || extra.shot(s, time, rate, m.fighters[s.by]?.coats) || larder.shot(s, time, rate) || perks.shot(s, time, rate)) continue;
      const o = pooled(s.kind, models[s.kind]), spin = time * 17 + s.id; o.position.set(s.x, s.y, s.z); const yaw = Math.atan2(s.vx, s.vz);
      if (s.kind === 'pizza') { o.position.y -= .25; o.rotation.set(.35, spin, 0); if (rate(20)) gore.puff(o.position, 1, { ramp: [0xffe9a0, 0xffc139, 0xff8b4d], speed: .4, size: .09, life: .3 }); }
      else if (s.kind === 'axe') { o.rotation.set(0, yaw, 0); o.rotateX(spin * 1.2); o.rotateY(-Math.PI / 2); out.add(s.by); }
      else if (s.kind === 'hook') { o.rotation.set(0, yaw, 0); o.rotateX(1.4); out.add(s.by); between(pooled('chain', chain), actors[s.by].chest, o.position, 1); }
      else if (s.kind === 'duck') { o.rotation.set(Math.sin(spin) * .3, yaw, 0, 'YXZ'); if (rate(22)) gore.puff(o.position, 1, { ramp: SMOKE, speed: .3, size: .12, life: .35 }); }
      else if (s.kind === 'shield') { o.rotation.set(Math.PI / 2, 0, spin * 1.3); out.add(s.by); }
      else if (s.kind === 'gnome') { o.scale.setScalar(1); o.rotation.set(s.home ? .25 : spin * .5, yaw, s.home ? Math.sin(time * 22 + s.id) * .25 : 0); if (rate(14)) gore.puff(o.position, 1, { ramp: SMOKE, speed: .3, size: .12, life: .35 }); }
      else if (s.kind === 'bee') { o.rotation.set(0, yaw, Math.sin(time * 40 + s.id) * .3); o.position.y += Math.sin(time * 18 + s.id) * .08; }
      else if (s.kind === 'nail') o.rotation.set(-Math.atan2(s.vy, Math.hypot(s.vx, s.vz)), yaw, 0);
      else if (s.kind === 'note') { o.rotation.set(0, yaw, Math.sin(spin) * .3); o.scale.setScalar(1 + s.t * 1.2); if (rate(24)) gore.puff(o.position, 1, { ramp: [0xffffff, 0xff81ad, 0xff3d8b], speed: .6, size: .1, life: .3 }); }
      else if (s.kind === 'egg') { o.rotation.set(spin * .6, yaw, 0); if (rate(24)) gore.puff(o.position, 1, { ramp: FIRE, speed: .4, size: .14, life: .3 }); }
      else if (s.kind === 'orb') { o.rotation.set(time * 5, time * 7, 0); o.scale.setScalar(1 + .08 * Math.sin(time * 30)); if (rate(16)) zap(o.position, tmp2.set(s.x + rand(1.3), s.y + rand(), s.z + rand(1.3))); }
      else if (s.kind === 'blade') o.rotation.set(0, spin * 1.6, 0); else o.rotation.set(spin, yaw, 0);
    }
    for (const s of m.strikes) {
      extra.strike(s, time); larder.strike(s, time);
      const o = pooled('disc', disc), k = clamp(s.t / s.time), c = s.kind === 'bolt' ? 0x58a6ff : s.kind === 'duck' ? 0xffc21f : 0xff2d45; rest(o, s, .02); o.scale.setScalar(s.r); o.scale.y = 1;
      o.fill.material.color.set(c); o.grow.material.color.set(c); o.grow.scale.setScalar(Math.max(.01, k)); o.ring.material.opacity = .6 + .4 * Math.sin(time * (8 + k * 22));
      if (s.kind === 'meteor' || s.kind === 'duck') {
        const b = pooled('fall' + s.kind, () => s.kind === 'duck' ? giantDuck(scene) : meteor(scene)), left = s.time - s.t, h = left * 24; b.position.set(s.x + (s.kind === 'duck' ? 0 : left * 8), (s.y ?? 0) + h + .4, s.z + (s.kind === 'duck' ? 0 : left * 4));
        if (s.kind === 'meteor') { b.scale.setScalar(1.3); b.rotation.set(time * 5, time * 3, 0); gore.puff(b.position, 1, { ramp: FIRE, speed: .5, size: .6, life: .45, rise: 1 }); } else b.rotation.y = time * 2;
      }
    }
    for (const s of m.saws) { const o = pooled('saw', () => sawblade(scene)); o.position.set(s.x, (s.y ?? 0) + .5, s.z); o.rotation.set(0, Math.atan2(-s.vz, s.vx), 0); o.rotateZ(-time * 14); if (rate(30)) gore.puff(tmp.set(s.x, (s.y ?? 0) + .1, s.z), 1, { ramp: [0xfff3a0, 0xffd45e, 0xffffff], x: -s.vx * .3, z: -s.vz * .3, y: 2.5, speed: 1.5, size: .07, life: .35, rise: -8, grow: false }); }
    for (const z of m.zones) {
      if (extra.zone(z, time, rate) || larder.zone(z, time, rate) || circus.zone(z, time, rate) || gadget.zone(z, time, rate, own) || perks.zone(z, time, rate, m.fighters[own])) continue;
      if (z.kind === 'fire') {
        const o = pooled('fire', disc); rest(o, z, .01); o.scale.set(z.r, 1, z.r); o.fill.material.color.set(0xff7a1f); o.grow.material.color.set(0xffc22e); o.grow.scale.setScalar(.7 + .08 * Math.sin(time * 14 + z.id)); o.ring.material.opacity = 0;
        const n = z.r * 22 * dt; for (let i = 0; i < n || Math.random() < n - i; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * z.r; gore.puff(tmp.set(z.x + Math.sin(a) * d, (z.y ?? 0) + .1, z.z + Math.cos(a) * d), 1, { ramp: FIRE, speed: .4, y: 2.2, size: .34, life: .5, rise: 2 }); if (i > 6) break; }
        if (rate(1)) gore.stamp(z.x, z.z, z.r * 2, 'burn');
      } else if (z.kind === 'honey') {
        const o = pooled('honey', disc), k = Math.max(.01, clamp(Math.min(z.t * 5, (z.time - z.t) * 3)));
        rest(o, z, .012); o.scale.set(z.r * k, 1, z.r * k); o.fill.material.color.set(0xffb300); o.fill.material.opacity = .75; o.grow.material.color.set(0xffd45e); o.grow.material.opacity = .6; o.grow.scale.setScalar(.6 + .06 * Math.sin(time * 3)); o.ring.material.color.set(0xd97f00);
        if (rate(9)) { const a = Math.random() * TAU, d = Math.random() * z.r; gore.puff(tmp.set(z.x + Math.sin(a) * d, (z.y ?? 0) + .1, z.z + Math.cos(a) * d), 1, { ramp: [0xffe07a, 0xffb300, 0xd97f00], speed: .2, y: .8, size: .14, life: .6 }); }
      } else if (z.kind === 'mine') {
        const o = pooled('gnome', models.gnome); o.position.set(z.x, (z.y ?? 0) + .33, z.z); o.rotation.set(0, z.id * 2.1, z.t > .7 ? Math.sin(time * 9 + z.id) * .06 : 0); o.scale.setScalar(Math.max(.01, clamp(z.t * 5)));
      } else {
        const o = pooled('hole', hole); o.position.set(z.x, (z.y ?? 0) + 1, z.z); const k = clamp(Math.min(z.t * 5, (z.time - z.t) * 6)); o.scale.setScalar(k * (1 + .05 * Math.sin(time * 30))); o.arms.forEach((a, i) => { a.rotation.z = time * (9 - i * 1.7); a.position.y = -i * .2; });
        if (rate(45)) { const a = Math.random() * TAU; gore.puff(tmp.set(z.x + Math.sin(a) * 4.6, (z.y ?? 0) + .4, z.z + Math.cos(a) * 4.6), 1, { ramp: [0xb98bff, 0xff81ad, 0x7b4be0], x: -Math.sin(a) * 9, z: -Math.cos(a) * 9, speed: .5, size: .13, life: .5, drag: 0, grow: false }); }
      }
    }
    m.fighters.forEach((f, i) => {
      const a = actors[i], w = WEAPONS[f.weapon].id, s = Math.sin(f.yaw), c = Math.cos(f.yaw);
      const veil = f.alive && own >= 0 ? gadget.veil(m, own, f) : '';
      if (f.alive) gadget.fighter(f, i, own, time, rate, m, veil);
      if (f.alive && !veil) circus.fighter(f, i, own, time, rate, dt, !!dolls[i]?.on);
      if (!f.alive || veil || dolls[i]?.on && f.ch?.kind !== 'beam') return; // Kleinkram sieht man aus der Ferne nicht
      extra.fighter(f, i, own, time, rate, m); larder.fighter(f, i, own, time, rate); perks.fighter(f, i, own, time, rate);
      const mine = i === own;
      if (w === 'flame' && f.act?.kind === 'atk') for (let k = 0; k < (dt > .012 ? 3 : 2); k++) gore.puff(a.muzzle, 1, { ramp: FIRE, x: s * 10 + rand(1.8), z: c * 10 + rand(1.8), y: Math.sin(f.pitch ?? 0) * 7 + .4, speed: .6, size: mine ? .3 : .5, life: .52, rise: 2.4, drag: 1 });
      if (w === 'saw' && (f.act?.kind === 'atk' || f.ch) && rate(22)) gore.puff(a.muzzle, 1, { ramp: [0xfff3a0, 0xffd45e, 0xffffff], speed: 3, size: .05, life: .25, rise: -9, grow: false });
      if (f.burn > 0 && !mine && rate(26)) gore.puff(tmp.set(f.x + rand(.25), f.y + .5 + Math.random(), f.z + rand(.25)), 1, { ramp: FIRE, speed: .4, y: 1.6, size: .3, life: .45, rise: 2 });
      if (f.bleed > 0) for (let bit = 1; bit <= 32; bit *= 2) if ((f.lost & bit) && rate(26)) gore.spray(a.wound(bit, tmp), 2, 2.2 + Math.abs(Math.sin(time * 8)) * 2, { y: .7, spread: .5 });
      if (f.lost & 15 && rate(5)) gore.spray(a.wound(f.lost & 3 || f.lost & 12, tmp), 1, .7);
      if (f.hp < .35 * (f.max ?? 100) && !mine && rate(3)) gore.spray(a.chest, 1, .6);
      if (f.sprint && !f.air && rate(9)) gore.puff(tmp.set(f.x, f.y + .06, f.z), 1, { ramp: DUST, speed: .6, flat: .3, size: .16, life: .4 });
      if (f.ch?.kind === 'beam' && f.ch.d) {
        const d = f.ch, q = tmp.set(f.x + d.x * d.d, f.y + muzzle(f) + d.y * d.d, f.z + d.z * d.d).clone(); const ray = pooled('beam', () => beam()); ray.glow.material.color.copy(d.rainbow ? shade.setHSL(time * 1.6 % 1, 1, .6) : shade.set(0x35f0e4)); between(ray, a.muzzle, q, (mine ? .16 : .34) + .05 * Math.sin(time * 50)); gore.puff(q, 1, { ramp: d.rainbow ? [0xffffff, 0xff81ad, 0xffe94a] : [0xffffff, 0x8ffff5, C.teal], speed: 4, size: .24, life: .25 }); if (rate(8)) gore.stamp(q.x, q.z, 1, 'burn');
      }
      if ((f.ch?.kind === 'spin' || f.ch?.kind === 'whirl') && rate(30)) { const q = Math.random() * TAU; gore.puff(tmp.set(f.x + Math.sin(q) * 2.5, f.y + 1, f.z + Math.cos(q) * 2.5), 1, { ramp: f.ch.kind === 'spin' ? DUST : [0xff4058, 0xd3122f, 0xffa0a8], x: Math.cos(q) * 6, z: -Math.sin(q) * 6, speed: .4, size: .2, life: .3, drag: 3 }); }
    });
    sparks()?.shots(m.shots, own);
    for (const p of pools.values()) for (let i = p.used; i < p.list.length; i++) p.list[i].visible = false;
    return out;
  }

  function corpse(i, dt) {
    const c = corpses[i]; if (!c) return null; c.t += dt;
    const neck = tmp.set(c.f.x, c.f.y + 1.4, c.f.z);
    if (c.how === 'head' && c.t < 1.4 && (c.gush += dt * (1.5 - c.t) * 190) > 1) { const n = Math.floor(c.gush); c.gush -= n; gore.spray(neck, n, 5.2 + 2.5 * Math.abs(Math.sin(c.t * 13)), { y: 1.1, spread: .22 }); }
    if (gore.on && c.how !== 'squash' && c.t > 1.2 && c.t < 2 && Math.random() < dt * 14) gore.stamp(c.f.x + rand(.9), c.f.z + rand(.9), 1.3);
    if (c.t > 2.3) { gore.remains(c.f, c.how, c.lost, V(c.f.x, c.f.y + .4, c.f.z)); corpses[i] = null; }
    return c;
  }

  let cabin = null; // das Flugzeug, in dem der Betrachter gerade sitzt
  let run = false; const steady = steadySprint();
  // Ego-Perspektive: Auge, Schrittwippen und Neigung
  function inside(f, aim, dt) {
    const k = size(f), v = f.air ? 0 : Math.hypot(f.vx, f.vz), legs = (f.lost & 4 ? 1 : 0) + (f.lost & 8 ? 1 : 0), soft = calm ? 0 : 1, act = f.act;
    const sy = Math.sin(aim.yaw), cy = Math.cos(aim.yaw), cp = Math.cos(aim.pitch), side = clamp((-f.vx * cy + f.vz * sy) / 8, -1, 1);
    bob += v * dt * 1.75;
    eye.set(f.x + sy * .12, f.y + (legs === 2 ? .75 : 1.62) * k + Math.abs(Math.cos(bob)) * .045 * clamp(v / 5) * soft * (legs === 1 ? 2.5 : 1), f.z + cy * .12);
    if (cabin) eye.set(cabin.x, cabin.y + (cabin.kind === 'jumbo' ? .5 : .12), cabin.z); // am Steuer sitzt das Auge im Flugzeug
    rise += (lift(f) - rise) * (1 - Math.exp(-12 * dt)); eye.y += rise; mag += ((f.scope ? attackOf(f).zoom : 1) - mag) * (1 - Math.exp(-16 * dt));
    look.set(eye.x + sy * cp, eye.y + Math.sin(aim.pitch), eye.z + cy * cp);
    // Rolle: seitwärts kippt das Bild, vor und zurück nickt es, dabei geht der Kopf kurz tiefer
    const way = act?.kind === 'dodge' ? rollWay(act, aim.yaw) : null, tuck = way ? Math.sin(clamp(act.t / act.time) * Math.PI) : 0;
    if (way && act.to !== undefined) { eye.y -= .3 * tuck * soft; look.y -= (.3 + way.z * .26) * tuck * soft; }
    const lean = side * -.025 + (way ? way.x * .3 * tuck : 0) + (f.stun ? Math.sin(time * 9) * .09 : 0);
    roll = lerp(roll, lean * soft, 1 - Math.exp(-16 * dt));
    fov = lerp(fov, (run ? 80 : 72) + (f.ch?.kind === 'rush' ? 12 : 0), 1 - Math.exp(-8 * dt));
  }
  const clear = (x, y, z) => here.open(x, y, z);
  // Wiederholung: schräg hinter dem Sieger, sein Opfer im Blick
  let film = 0;
  function shoot(m, c, dt, snap) {
    const f = m.fighters[c.who], dx = c.at.x - f.x, dz = c.at.z - f.z, gap = Math.hypot(dx, dz), ease = k => snap ? 1 : 1 - Math.exp(-k * dt);
    const want = gap > .5 ? Math.atan2(dx, dz) : film; film = snap ? want : film + Math.atan2(Math.sin(want - film), Math.cos(want - film)) * ease(3.5);
    const far = c.slow ? 2.9 : 3.9, top = f.y + 1.5 * size(f);
    let best = null;
    for (const side of [.6, -.6, 1.1, -1.1, 0]) { // freie Seite suchen, rechts bevorzugt
      const a = film + Math.PI + side; let d = .8; while (d < far && clear(f.x + Math.sin(a) * (d + .1), top + d * .16, f.z + Math.cos(a) * (d + .1))) d += .1;
      if (!best || d > best.d + .7) best = { a, d };
    }
    tmp.set(f.x + Math.sin(best.a) * best.d, top + best.d * .16, f.z + Math.cos(best.a) * best.d); eye.lerp(tmp, ease(c.slow ? 7 : 5));
    const k = Math.min(.5, 2.2 / Math.max(.1, gap)); tmp.set(f.x + dx * k, f.y + 1.15 + ((c.at.y ?? 0) - f.y) * k, f.z + dz * k); look.lerp(tmp, ease(8));
    fov = snap ? 60 : lerp(fov, c.slow ? 48 : 60, ease(5)); roll = 0;
  }
  // Nach dem eigenen Tod schaut man von außen zu, hinter Säulen und Wänden rückt die Kamera heran
  function follow(m, me, aim, dt, o) {
    const f = m.fighters[me], k = 1, dist = 4.1, side = .72;
    if (f.alive) { inside(f, aim, dt); return; }
    const sy = Math.sin(aim.yaw), cy = Math.cos(aim.yaw), cp = Math.cos(aim.pitch), sp = Math.sin(aim.pitch);
    const head = tmp.set(f.x, f.y + 1.75 * k, f.z).clone();
    right.set(-cy, 0, sy);
    const at = head.clone().addScaledVector(right, side); let d = .9;
    const open = q => clear(at.x - sy * cp * q, at.y - sp * q + .25, at.z - cy * cp * q);
    while (d < dist && open(d + .12)) d += .12; // von der Figur aus nach hinten tasten
    tmp2.set(at.x - sy * cp * d, Math.max(here.arena ? .3 : here.base(at.x - sy * cp * d, at.z - cy * cp * d) + .3, at.y - sp * d + .25), at.z - cy * cp * d);
    if (!here.inside(tmp2.x, tmp2.z, .2)) { const q = here.clamp(tmp2.x, tmp2.z, .2); tmp2.x = q.x; tmp2.z = q.z; }
    eye.lerp(tmp2, 1 - Math.exp(-5 * dt));
    look.set(eye.x + sy * cp, eye.y + sp, eye.z + cy * cp);
    if (m.fighters[o.killer]?.alive) { const e = m.fighters[o.killer]; look.copy(eye).add(tmp.set(e.x, e.y + 1.1, e.z).sub(eye).setLength(1).lerp(tmp2.set(sy * cp, sp, cy * cp), .45)); }
    fov = lerp(fov, 62, 1 - Math.exp(-8 * dt));
  }

  let lobby = false, density = 0;
  const needsResize = () => density !== devicePixelRatio || width !== canvas.clientWidth || height !== canvas.clientHeight;
  const pixelLimit = menu => Math.sqrt((menu ? 3600000 : 3200000) / Math.max(1, width * height));
  function resize(menu = false) {
    lobby = menu; density = devicePixelRatio;
    width = canvas.clientWidth; height = canvas.clientHeight;
    // Die Vorschau bekommt ihre eigene Auflösung, auch nach einer langsamen Runde.
    const ratio = menu ? clamp(density, 1.35, 2) : Math.min(sharp, density);
    const scale = Math.min(ratio, pixelLimit(menu));
    renderer.setDrawingBufferSize(width, height, scale);
    res.value.set(width, height); cam.aspect = width / Math.max(1, height);
  }
  function present(dt, kind, dir, intro, first = false) {
    shake *= Math.exp(-6 * dt); kick *= Math.exp(-14 * dt);
    cam.position.copy(eye); cam.lookAt(look);
    if (shake > .005) { cam.position.x += rand(.11) * shake; cam.position.y += rand(.11) * shake; cam.rotateZ(rand(.035) * shake); }
    if (first && Math.abs(roll) > .001) cam.rotateZ(roll);
    if (kick > .01) cam.rotateX(kick * .04);
    cam.fov = cam.aspect < 1 ? fov + (first ? 10 : 16) : fov; if (mag > 1.001) cam.fov = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) / mag) * 180 / Math.PI; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (first) hands.worldMuzzle(cam, actors[own].muzzle);
    for (let i = fx.length; i--;) { const e = fx[i]; e.t += dt; const k = e.t / e.life; if (k >= 1) { scene.remove(e.o); e.o.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); }); fx.splice(i, 1); } else e.step(e.o, k); }
    if (here.arena) for (const b of BLOCKS) if (b.h > 2 && Math.random() < dt * 22) gore.puff(tmp.set(b.x + rand(.3), b.h + .4, b.z + rand(.3)), 1, { ramp: FIRE, speed: .3, y: 1.6, size: .42, life: .6, rise: 2 });
    world.update(dt, time, kind, dir, intro, eye, calm); sparks()?.update(dt, eye, !!stage3d.outside, calm); gore.update(dt); gore.flush(renderer, dt);
    stage3d.shadows?.(renderer, eye, actors.filter((a, i) => (a.holder.visible || i === own) && a.holder.position.distanceTo(eye) < 48).map(a => a.holder));
    renderer.render(scene, cam); scene.matrixWorldAutoUpdate = true; if (first) { outdoor.uHand.value.x = here.arena ? 0 : 1; if (mag < 1.25) hands.render(renderer); /* am Auge verdeckt das Fernrohr die eigenen Pfoten */ outdoor.uHand.value.x = 0; } prepare();
  }

  function draw(m, dt, me, aim, o = {}) {
    if (lobby || needsResize()) resize();
    time += dt;
    const ended = m.phase === 'end', first = !o.film && !ended && m.fighters[me].alive; own = first ? me : -1; if (!first) { mag = 1; rise = 0; }
    enough(m.fighters.length); run = steady(m.fighters[me].alive && m.fighters[me].sprint, dt);
    cabin = first ? gadget.seat(m, m.fighters[me], dt) : null;
    const thrown = drawWorld(m, dt);
    actors.forEach((a, i) => {
      let f = m.fighters[i]; const k = marks[i]; if (!f) { a.holder.visible = k.g.visible = false; dolls[i]?.hide(); return; }
      const veil = first ? gadget.veil(m, me, f) : '', mate = m.mode === 'team' && f.team === m.fighters[me].team; if (f.mask && i !== me) f = { ...f, skin: f.mask.skin };
      // Weit weg genügt die einfache Figur, vor allem übers Netz, wo dort nur das Nötigste ankommt
      const gap = here.arena || i === me ? 0 : Math.hypot(f.x - eye.x, f.y - eye.y, f.z - eye.z), on = i !== me && (f.far || gap > (dolls[i]?.on ? PLAIN - 4 : PLAIN));
      if (on) {
        const doll = dolls[i] ??= distant(scene), dead = corpses[i]; doll.on = true; a.holder.visible = k.g.visible = false;
        if (f.alive) corpses[i] = null; else if (dead && (dead.t += dt) > 2.3) corpses[i] = null;
        if (!f.alive && !corpses[i]) doll.hide(); else doll.update(f.alive ? f : { ...f, ...dead.f, alive: false }, dt, f.alive ? null : dead, a.muzzle, a.chest);
        if (veil) doll.hide();
        return;
      }
      if (dolls[i]?.on) { dolls[i].on = false; dolls[i].hide(); }
      const c = f.alive ? (corpses[i] && gore.remains(corpses[i].f, corpses[i].how, corpses[i].lost, V(corpses[i].f.x, here.arena ? .4 : corpses[i].f.y + .4, corpses[i].f.z)), corpses[i] = null) : corpse(i, dt);
      const cheer = ended && m.result?.winners.includes(i);
      a.update(i === me && f.alive && !cabin ? { ...f, yaw: aim.face ?? f.yaw, pitch: aim.pitch, cheer } : { ...f, cheer }, dt, time, { exact: i === me, blink: true, corpse: c, unarmed: f.dummy || thrown.has(i) }); if (veil || i === own && rise < 2.5 && !cabin || f.alive && (f.ch?.kind === 'pouch' || f.ch?.truck)) a.holder.visible = false;
      k.g.visible = f.alive; k.g.position.set(f.x, (f.ground ?? 0) + .02, f.z);
      const under = here.ground(f.x, f.z, f.y); k.g.position.y = under + .02; if (!here.arena) rest(k.g, { x: f.x, y: under, z: f.z }, .02);
      k.g.scale.setScalar(size(f) * clamp(1.1 - (f.y - under) * .16, .5, 1)); k.ring.material.color.set(m.mode === 'team' ? TEAM[f.team] : SEAT[i % SEAT.length]); k.ring.visible = i !== me; if (veil) k.g.visible = false; if (f.mask && i !== me && !mate) k.ring.material.color.set(0xffffff); // die Farbe verriete sonst, wer es ist
    });
    prize.visible = !!m.crown && m.phase !== 'intro';
    if (prize.visible) {
      const king = m.fighters[m.crown.by]; if (king?.alive) actors[king.id].headTop(prize.position).y += .12; else prize.position.set(m.crown.x, 1.5 + .15 * Math.sin(time * 3), m.crown.z);
      if (king && king.id === own) prize.visible = false; prize.rotation.y = time * 2; prize.scale.setScalar(king?.alive ? 1 : 1.8);
      if (prize.visible && Math.random() < dt * 12) gore.puff(prize.position, 1, { ramp: [C.yellow, 0xffffff, 0xffec9c], speed: 1, size: .06, life: .6, grow: false });
    }
    if (ended) { const w = m.fighters[m.result.winners[0] ?? me], a = time * .35, s = Math.sin(a), c = Math.cos(a); let d = 4.6, h = 2.5;
      if (!here.arena) { // Hügel und Häuser: vom Sieger aus nach außen tasten und über dem Boden bleiben
        d = .9; while (d < 4.6 && clear(w.x + s * (d + .2), w.y + 1.9, w.z + c * (d + .2))) d += .2;
        h = Math.max(w.y + 1.9, here.base(w.x + s * d, w.z + c * d) + .8);
      }
      tmp.set(w.x + s * d, h, w.z + c * d); if (!here.inside(tmp.x, tmp.z, .3)) { const q = here.clamp(tmp.x, tmp.z, .3); tmp.x = q.x; tmp.z = q.z; } eye.lerp(tmp, 1 - Math.exp(-3 * dt)); look.lerp(tmp2.set(w.x, w.y + 1.2, w.z), 1 - Math.exp(-6 * dt)); fov = lerp(fov, 55, .05); }
    else if (o.film) shoot(m, o.film, dt, o.snap);
    else follow(m, me, aim, dt, o);
    if (first) {
      hands.update({ ...m.fighters[me], sprint: run, yaw: aim.yaw, pitch: aim.pitch, unarmed: thrown.has(me) }, dt, time, cam.aspect);
    }
    const e = m.event, felt = e?.t >= 0 && (!e.area || Math.hypot(eye.x - e.area.x, eye.z - e.area.z) < e.area.r); // Battle Royale: Events haben ein Gebiet
    present(dt, felt ? e.kind : null, e?.dir ?? 0, m.phase === 'intro', first && !cabin);
  }

  let still = null;
  function menu(dt, pick, pose) {
    if (!lobby || needsResize()) { resize(true); still = null; }
    prepare();
    // Bei reduzierter Bewegung bleibt die Bühne zwischen zwei Eingaben stehen.
    if (calm && still && still.skin === pick.skin && still.weapon === pick.weapon && String(still.coats) === String(pick.coats) &&
        still.turn === pose.turn && still.x === pose.x && still.y === pose.y && still.w === pose.w && still.h === pose.h) return;
    still = stage.draw(renderer, dt, pick, { ...pose, cell: (2.2 + height * .0033) * renderer.getPixelRatio() }, cam.aspect, calm) ? { ...pick, ...pose } : null;
  }

  // Grafikstufe der Insel. Auto beginnt am Rechner mit mittel und auf Touchgeräten mit niedrig.
  let wish = 'auto', level = 'medium', touch = false;
  function applyQuality(next = wish === 'auto' ? (touch ? 'low' : 'medium') : wish) { level = next; stage3d.quality?.(level); }
  let mean = 1 / 60, slow = 0, fast = 0, full = null;
  function watchSpeed(dt) { // anhaltend niedrige Bildraten senken die Auflösung
    mean += (dt - mean) * .05; slow = mean > .023 ? slow + dt : 0; fast = mean < .0178 ? fast + dt : 0; const r = renderer.getPixelRatio();
    if (slow > 1.6 && r <= 1.01 && wish === 'auto' && level !== 'low' && stage3d.quality) { slow = 0; applyQuality('low'); return; } // erst einfachere Grafik, dann weniger Auflösung
    if (slow > 1.6 && r > .7 && full?.fixed !== true) {
      full ??= { mean, r }; slow = 0;
      // Handys im Stromsparmodus zeichnen fest mit 30 Bildern. Hilft weniger
      // Auflösung nicht, kommt die scharfe Darstellung zurück.
      full.fixed = r <= 1.01 && mean > full.mean * .93;
      sharp = full.fixed ? full.r : Math.max(.7, r - .2); resize();
    }
    if (fast > 8) full = null;
    if (fast > 8 && r < Math.min(density, 1.6, pixelLimit(false))) { sharp = Math.min(1.6, r + .15); fast = 0; resize(); }
  }
  const screen = V();
  return {
    draw, menu, develop, needsResize, onEvent, watchSpeed, renderer, eye, cam, scene, gore,
    // Anderer Ort: eigene Welt zeigen und weiter sehen. Ohne Angabe wieder die Arena.
    setStage(other = null, distance = 150) {
      const next = other ?? arena; if (next === stage3d) return;
      stage3d.root.visible = false; next.root.visible = true; stage3d = next;
      far = distance; cam.far = far; cam.updateProjectionMatrix(); stage3d.quality?.(level);
    },
    taunt() { still = null; stage.taunt(); }, swing(i) { middle = line.indexOf(HUNG + i); stage.swing(i, calm); }, whenHit: stage.whenHit,
    setPanel: hands.setPanel, setQuality(v, onTouch = touch) { wish = v; touch = onTouch; applyQuality(); }, get level() { return level; }, get zoom() { return mag; },
    reset() { stage3d.sparks?.clear(); hands.reset(); circus.reset(); gadget.reset(); mag = 1; rise = 0; gore.clear(); corpses.length = 0; for (const e of fx) scene.remove(e.o); fx.length = 0; shake = 0; },
    tag(i) { actors[i].headTop(screen); return project(screen); }, chest: i => project(screen.copy(actors[i].chest)), project: (x, y, z) => project(screen.set(x, y, z)),
    // coats: angelegte Skins, damit das Bild zur Waffe in der Hand passt
    weapon(id, coats) { const n = coatOf(coats, id); return images[n < 0 ? id : SKIN + n]; },
    skin: n => images[SKIN + n],
    hang(id, coats) { const n = coatOf(coats, id); return hang(n < 0 ? HUNG + id : HEADS + BOXERS.length * 2 + n); },
    head: id => hang(HEADS + (blood ? 0 : BOXERS.length) + id),
    face: id => images[WEAPONS.length + id],
    perk: (i, now) => now ? ask(PERK + i) : images[PERK + i],
    veiled: (m, me, i) => !!gadget.veil(m, me, m.fighters[i]), soaked: m => gadget.soaked(m),
    setShake(on) { calm = !on; }, setBlood(on) { blood = on; gore.set(on); stage.setBlood(on); },
  };
  function project(p) {
    const d = eye.distanceTo(p); p.project(cam);
    return { x: (p.x + 1) / 2 * width, y: (1 - p.y) / 2 * height, d, ok: p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 };
  }
}
