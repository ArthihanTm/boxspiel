// Die Battle-Royale-Welt im Browser: Map, Himmel, Truhen, Beute, Zone und Event-Gebiete.
// Sie hat dieselben Aufrufe wie die Arena-Welt, damit die Ansicht sie einfach einhängen kann.
import { T, V, C, clamp, lerp, mood, sun } from '../art.js';
import { weather, LOOK } from '../brawl/world.js';
import { WEAPONS, RARITY } from '../brawl/weapons.js';
import { weapon } from '../brawl/models.js';
import { Batch, Pen } from './pen.js';
import { MAP } from './map.js';
import { heightAt } from './land.js';
import { missing, skyOf } from './rules.js';
import { buildMap, skyDome, SUN } from './look.js';

// Leuchtfarbe und Größe von Heilung und Schild. Die Modelle heißen wie die Beute.
const ITEM = { snack: [C.pink, .95], feast: [C.red, 1], shard: [C.blue, .95], plate: [C.teal, .95] };
const ORDER = Object.keys(RARITY);
const POP = .55, SHOW = 70; // Sekunden für den Sprung aus der Truhe, Sichtweite in Metern

export function makeRoyaleStage(scene) {
  const root = new T.Group(); root.visible = false; scene.add(root);
  const map = buildMap({ quality: 'high' }); root.add(map.group);
  const dome = skyDome(); root.add(dome.mesh);
  dome.mesh.onBeforeRender = (_, __, cam) => { sun.value.copy(SUN).transformDirection(cam.matrixWorldInverse); };
  const fall = weather(scene);

  // Truhen: Modell je Stufe, Deckel klappt auf
  const chests = MAP.chests.map(c => { const o = map.chestModel(c.tier); o.position.set(c.x, c.y, c.z); o.rotation.y = c.rot ?? (c.x * 7 + c.z * 3) % (Math.PI * 2); root.add(o); return { o, open: 0 }; });

  // Beute schwebt und dreht sich als echtes Modell. Darunter ein Schein und ein Lichtstrahl in der Farbe der Stufe.
  const pool = [], born = new Map(), glowTex = fade((g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, '#fffc'); r.addColorStop(.55, '#fff6'); r.addColorStop(1, '#fff0'); return r; }), beamTex = fade((g, s) => { const r = g.createLinearGradient(0, s, 0, 0); r.addColorStop(0, '#fffc'); r.addColorStop(.35, '#fff5'); r.addColorStop(1, '#fff0'); return r; });
  function fade(paint) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; g.fillStyle = paint(g, 64); g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }
  const disc = new T.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), halo = new T.RingGeometry(.52, .6, 32).rotateX(-Math.PI / 2), column = new T.CylinderGeometry(.16, .3, 1, 14, 1, true).translate(0, .5, 0);
  const goods = new Map();
  function good(kind) {
    if (!goods.has(kind)) { const b = new Batch(); new Pen(b).sculpt(kind); goods.set(kind, b.build()); }
    const g = new T.Group(), m = goods.get(kind); g.add(m.fill.clone(), m.ink.clone()); g.scale.setScalar(ITEM[kind][1]); return g;
  }
  function gun(id) { // auf gleiche Größe gebracht und um die eigene Mitte drehbar
    const g = new T.Group(), w = weapon(g, id), box = new T.Box3().setFromObject(w), size = box.getSize(V()), k = 1.25 / Math.max(size.x, size.y, size.z);
    w.position.copy(box.getCenter(V())).multiplyScalar(-k); w.scale.setScalar(k);
    const tip = new T.Group(); tip.add(g); g.rotation.z = size.y > Math.max(size.x, size.z) ? -.5 : .18; return tip;
  }
  function item() {
    const g = new T.Group(), body = new T.Group(), look = {}; root.add(g); g.add(body);
    const light = (geo, map, o) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: T.DoubleSide, ...o })); g.add(m); return m; };
    return { g, body, look, glow: light(disc, glowTex), ring: light(halo, null, { opacity: .9 }), beam: light(column, beamTex, { blending: T.AdditiveBlending }) };
  }
  // Aus welcher Truhe sprang die Beute? Nur frisch geöffnete zählen.
  const source = l => { const c = chests.find(c => c.open < .9 && Math.hypot(c.o.position.x - l.x, c.o.position.z - l.z) < 4 && Math.abs(c.o.position.y - l.y) < 2); return c?.o.position ?? null; };

  // Zone: eine leuchtende Wand, dazu der nächste Kreis am Boden
  const wallMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uTime: { value: 0 }, uFade: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uTime, uFade; varying vec2 vUv; void main(){ float s=.5+.5*sin(vUv.x*180.+uTime*3.+vUv.y*20.); float a=.46*pow(1.-vUv.y,1.6)*(.6+.4*s)*uFade; gl_FragColor=vec4(.78,.22,.95,a); }' });
  const wall = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 128, 1, true), wallMat); wall.position.y = 70; wall.scale.y = 160; root.add(wall);
  // Kreis als niedriges Leuchtband, das den Hügeln folgt
  const SEG = 200;
  const ring = color => {
    const g = new T.BufferGeometry(), p = new Float32Array((SEG + 1) * 6), index = []; for (let i = 0; i < SEG; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(index);
    const r = new T.Mesh(g, new T.MeshBasicMaterial({ color, transparent: true, opacity: .8, depthWrite: false, side: T.DoubleSide })); r.frustumCulled = false; root.add(r); let last = '';
    r.lay = (x, z, radius) => { const key = [x, z, radius].map(v => v.toFixed(1)).join(); if (key === last) return; last = key; for (let i = 0; i <= SEG; i++) { const a = i / SEG * Math.PI * 2, u = x + Math.cos(a) * radius, v = z + Math.sin(a) * radius, y = Math.max(2, heightAt(u, v)); p.set([u, y - .2, v, u, y + .55, v], i * 6); } g.attributes.position.needsUpdate = true; };
    return r;
  };
  const next = ring(0xffffff), area = ring(0xff4060);

  // Himmel je Runde: oben, Mitte, Dunst am Horizont, Tönung der Welt
  const SKIES = { day: [0x3885f2, 0x66bdff, 0xbae6ff, [1, 1, 1]], sunset: [0x5b3fa8, 0xf0708a, 0xffc48f, [1.06, .9, .84]], toxic: [0x2c7f7a, 0x5fcf9a, 0xd4f7a0, [.95, 1.04, .88]], night: [0x171a4d, 0x33408f, 0x6d79c9, [.66, .72, 1]], candy: [0x7a5be0, 0xff94cf, 0xffd3ec, [1.03, .95, 1.04]] };
  const shade = c => { const k = new T.Color(c).convertLinearToSRGB(); return V(k.r, k.g, k.b); };
  let roll = 0, gone = new Set(), base = [1, 1, 1];
  function fresh(m) { born.clear(); roll = m.roll; gone = missing(roll); const [a, b, c, t] = SKIES[skyOf(roll)], u = dome.material.uniforms; u.uTop.value.copy(shade(a)); u.uMid.value.copy(shade(b)); u.uNight.value = skyOf(roll) === 'night' ? 1 : 0; mood.air.value.copy(shade(c)); base = t; mood.tint.value.fromArray(t); }

  let match = null, flash = 0, hype = 0;
  const tint = V(1, 1, 1);
  return {
    root,
    cheer(x) { hype = Math.max(hype, x); },
    flash(x) { flash = Math.max(flash, x); },
    openGate() {},
    air(on) { mood.haze.value = on ? .72 : 0; }, // Dunst gilt nur, solange die Insel zu sehen ist
    sync(m) { match = m; if (m.roll && m.roll !== roll) fresh(m); },
    update(dt, time, kind, dir, intro, eye, calm) {
      flash *= Math.exp(-7 * dt); hype *= Math.exp(-.55 * dt);
      tint.fromArray(LOOK[kind] ?? base);
      mood.tint.value.lerp(tint, 1 - Math.exp(-2.5 * dt));
      if (flash > .02 && !calm) mood.tint.value.addScalar(flash * .12);
      mood.dim.value = lerp(mood.dim.value, kind === 'dark' ? 1 : 0, 1 - Math.exp(-3 * dt));
      fall(kind, dir, dt, eye);
      dome.mesh.position.set(eye.x, 0, eye.z); dome.material.uniforms.uTime.value = time;
      map.update(dt, time, eye);
      wallMat.uniforms.uTime.value = time;
      const m = match; if (!m) return;
      const opened = new Set(m.opened ?? []);
      chests.forEach((c, i) => { c.open = clamp(c.open + (opened.has(i) ? 3 : -3) * dt); c.o.visible = !gone.has(i) && Math.hypot(c.o.position.x - eye.x, c.o.position.z - eye.z) < 110; c.o.userData.lid.rotation.x = -c.open * 1.9; });
      let n = 0; const seen = new Set();
      for (const l of m.loot ?? []) {
        seen.add(l.id); if (!born.has(l.id)) born.set(l.id, { at: time, from: source(l) });
        const far = Math.hypot(l.x - eye.x, l.z - eye.z); if (far > SHOW) continue;
        const it = pool[n] ?? (pool[n] = item()), isGun = l.kind === 'gun', key = isGun ? l.weapon : l.kind, tier = isGun ? RARITY[WEAPONS[l.weapon].rarity] : null; n++;
        if (it.key !== key) { // jedes Modell nur einmal je Platz bauen
          if (it.look[it.key]) it.look[it.key].visible = false;
          it.look[key] ??= it.body.add(isGun ? gun(l.weapon) : good(l.kind)).children.at(-1); it.look[key].visible = true; it.key = key;
          const color = tier ? tier.color : ITEM[l.kind][0]; for (const o of [it.glow, it.ring, it.beam]) o.material.color.set(color);
          it.height = isGun ? 1.1 + ORDER.indexOf(WEAPONS[l.weapon].rarity) * .55 : 0;
        }
        const b = born.get(l.id), t = clamp((time - b.at) / POP), ease = 1 - (1 - t) ** 3, p = b.from ?? l;
        it.g.visible = true; it.g.position.set(lerp(p.x, l.x, ease), lerp(p.y ?? l.y, l.y, ease), lerp(p.z, l.z, ease));
        it.body.position.y = .8 + Math.sin(time * 2.2 + l.id) * .08 + (calm || !b.from ? 0 : Math.sin(t * Math.PI) * 1.3);
        it.body.rotation.y = calm ? .6 : time * 1.1 + l.id; it.body.scale.setScalar(.45 + .55 * ease);
        it.glow.position.y = .05; it.ring.position.y = .07; it.glow.material.opacity = ease; it.ring.visible = far < 30;
        it.beam.visible = it.height > 0; it.beam.scale.set(1, it.height * ease + .01, 1); it.beam.material.opacity = .75 * ease * clamp((far - 1.5) / 5); // aus der Nähe nicht blenden
      }
      for (let i = n; i < pool.length; i++) pool[i].g.visible = false;
      if (born.size > seen.size + 60) for (const id of born.keys()) if (!seen.has(id)) born.delete(id);
      const s = m.storm;
      wallMat.uniforms.uFade.value = clamp((MAP.size * .55 - s.r) / 25 + .12); // am Anfang liegt sie draußen im Meer
      wall.visible = s.r > 0; wall.position.set(s.x, 70, s.z); wall.scale.set(Math.max(.1, s.r), 160, Math.max(.1, s.r));
      next.visible = !!s.to && s.to.r < s.r - .5; if (next.visible) next.lay(s.to.x, s.to.z, Math.max(.5, s.to.r));
      const e = m.event; area.visible = !!e?.area; if (area.visible) { area.lay(e.area.x, e.area.z, e.area.r); area.material.opacity = e.t < 0 ? .5 + .4 * Math.sin(time * 10) : .7; }
    },
    minimap: map.minimap,
  };
}
