// Die Battle-Royale-Welt im Browser: Map, Himmel, Truhen, Beute, Zone und Event-Gebiete.
// Sie hat dieselben Aufrufe wie die Arena-Welt, damit die Ansicht sie einfach einhängen kann.
import { T, V, C, add, ball, clamp, lerp, mood, sun } from '../art.js';
import { weather, LOOK } from '../brawl/world.js';
import { WEAPONS, RARITY } from '../brawl/weapons.js';
import { MAP } from './map.js';
import { heightAt } from './land.js';
import { missing, skyOf } from './rules.js';
import { buildMap, skyDome, SUN } from './look.js';

const ITEM = { snack: [C.pink, .28], feast: [C.coral, .4], shard: [C.blue, .26], plate: [C.teal, .38] };

export function makeRoyaleStage(scene, { weaponIcon }) {
  const root = new T.Group(); root.visible = false; scene.add(root);
  const map = buildMap({ quality: 'high' }); root.add(map.group);
  const dome = skyDome(); root.add(dome.mesh);
  dome.mesh.onBeforeRender = (_, __, cam) => { sun.value.copy(SUN).transformDirection(cam.matrixWorldInverse); };
  const fall = weather(scene);

  // Truhen: Modell je Stufe, Deckel klappt auf
  const chests = MAP.chests.map(c => { const o = map.chestModel(c.tier); o.position.set(c.x, c.y, c.z); o.rotation.y = c.rot ?? (c.x * 7 + c.z * 3) % (Math.PI * 2); root.add(o); return { o, open: 0 }; });

  // Beute schwebt und dreht sich. Waffen zeigen ihr Bild, Heilung und Schild sind Kugeln.
  const icons = new Map(), pool = [];
  const icon = w => { if (!icons.has(w)) { const tex = new T.TextureLoader().load(weaponIcon(w)); tex.colorSpace = T.SRGBColorSpace; icons.set(w, tex); } return icons.get(w); };
  function item() {
    const g = new T.Group(); root.add(g);
    const sprite = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false })); sprite.scale.setScalar(.9); g.add(sprite);
    const glow = new T.Mesh(new T.RingGeometry(.35, .5, 24), new T.MeshBasicMaterial({ transparent: true, opacity: .8, depthWrite: false, side: T.DoubleSide })); glow.rotation.x = -Math.PI / 2; g.add(glow);
    const orbs = Object.fromEntries(Object.entries(ITEM).map(([k, [color, r]]) => [k, add(g, ball(1, 16), color, [0, 0, 0], [r, r, r], 2.4)]));
    return { g, sprite, glow, orbs };
  }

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
  function fresh(m) { roll = m.roll; gone = missing(roll); const [a, b, c, t] = SKIES[skyOf(roll)], u = dome.material.uniforms; u.uTop.value.copy(shade(a)); u.uMid.value.copy(shade(b)); u.uNight.value = skyOf(roll) === 'night' ? 1 : 0; mood.air.value.copy(shade(c)); base = t; mood.tint.value.fromArray(t); }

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
      let n = 0;
      for (const l of m.loot ?? []) {
        if (Math.hypot(l.x - eye.x, l.z - eye.z) > 70) continue;
        const it = pool[n] ?? (pool[n] = item()); n++;
        it.g.visible = true; it.g.position.set(l.x, l.y + .7 + Math.sin(time * 2.4 + l.id) * .12, l.z);
        const gun = l.kind === 'gun', color = gun ? RARITY[WEAPONS[l.weapon].rarity].color : ITEM[l.kind][0];
        it.sprite.visible = gun; for (const [k, o] of Object.entries(it.orbs)) { o.visible = k === l.kind; o.rotation.y = time * 2; }
        if (gun) { const map = icon(l.weapon); if (it.sprite.material.map !== map) { it.sprite.material.map = map; it.sprite.material.needsUpdate = true; } }
        it.glow.material.color.set(color); it.glow.position.y = -.62; it.glow.rotation.z = time;
      }
      for (let i = n; i < pool.length; i++) pool[i].g.visible = false;
      const s = m.storm;
      wallMat.uniforms.uFade.value = clamp((MAP.size * .55 - s.r) / 25 + .12); // am Anfang liegt sie draußen im Meer
      wall.visible = s.r > 0; wall.position.set(s.x, 70, s.z); wall.scale.set(Math.max(.1, s.r), 160, Math.max(.1, s.r));
      next.visible = !!s.to && s.to.r < s.r - .5; if (next.visible) next.lay(s.to.x, s.to.z, Math.max(.5, s.to.r));
      const e = m.event; area.visible = !!e?.area; if (area.visible) { area.lay(e.area.x, e.area.z, e.area.r); area.material.opacity = e.t < 0 ? .5 + .4 * Math.sin(time * 10) : .7; }
    },
    // Farbe der Heil- und Schildkugeln
    paint(kind) { return ITEM[kind]?.[0]; },
    minimap: map.minimap,
  };
}
