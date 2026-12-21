// Die Battle-Royale-Welt im Browser: Map, Himmel, Truhen, Beute, Zone und Event-Gebiete.
// Sie hat dieselben Aufrufe wie die Arena-Welt, damit die Ansicht sie einfach einhängen kann.
import { T, V, C, add, ball, canvasTex, clamp, lerp, mood } from '../art.js';
import { sky, weather, LOOK, surface } from '../brawl/world.js';
import { WEAPONS, RARITY } from '../brawl/weapons.js';
import { MAP } from './map.js';
import { buildMap } from './look.js';

const ITEM = { snack: [C.pink, .28], feast: [C.coral, .4], shard: [C.blue, .26], plate: [C.teal, .38] };

export function makeRoyaleStage(scene, { weaponIcon }) {
  const root = new T.Group(); root.visible = false; scene.add(root);
  const map = buildMap({ quality: 'high' }); root.add(map.group);
  const dome = new T.Mesh(new T.SphereGeometry(420, 32, 20), surface(canvasTex(2048, 1024, sky), T.BackSide, 0)); root.add(dome);
  const fall = weather(scene);

  // Truhen: Modell je Stufe, Deckel klappt auf
  const chests = MAP.chests.map(c => { const o = map.chestModel(c.tier); o.position.set(c.x, c.y, c.z); o.rotation.y = (c.x * 7 + c.z * 3) % (Math.PI * 2); root.add(o); return { o, open: 0 }; });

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
  const wallMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ float s=.5+.5*sin(vUv.x*180.+uTime*3.+vUv.y*20.); float a=mix(.5,.08,vUv.y)*(.6+.4*s); gl_FragColor=vec4(.78,.22,.95,a); }' });
  const wall = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 128, 1, true), wallMat); wall.position.y = 40; wall.scale.y = 120; root.add(wall);
  const ring = (color) => { const r = new T.Mesh(new T.RingGeometry(.985, 1, 128), new T.MeshBasicMaterial({ color, transparent: true, opacity: .85, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = .08; root.add(r); return r; };
  const next = ring(0xffffff), area = ring(0xff4060);

  let match = null, flash = 0, hype = 0;
  const tint = V(1, 1, 1);
  return {
    root,
    cheer(x) { hype = Math.max(hype, x); },
    flash(x) { flash = Math.max(flash, x); },
    openGate() {},
    sync(m) { match = m; },
    update(dt, time, kind, dir, intro, eye, calm) {
      flash *= Math.exp(-7 * dt); hype *= Math.exp(-.55 * dt);
      tint.fromArray(LOOK[kind] ?? [1, 1, 1]);
      mood.tint.value.lerp(tint, 1 - Math.exp(-2.5 * dt));
      if (flash > .02 && !calm) mood.tint.value.addScalar(flash * .12);
      mood.dim.value = lerp(mood.dim.value, kind === 'dark' ? 1 : 0, 1 - Math.exp(-3 * dt));
      fall(kind, dir, dt, eye);
      dome.position.set(eye.x, 0, eye.z);
      map.update(dt, time);
      wallMat.uniforms.uTime.value = time;
      const m = match; if (!m) return;
      const opened = new Set(m.opened ?? []);
      chests.forEach((c, i) => { c.open = clamp(c.open + (opened.has(i) ? 3 : -3) * dt); c.o.userData.lid.rotation.x = -c.open * 1.9; });
      let n = 0;
      for (const l of m.loot ?? []) {
        if (Math.hypot(l.x - eye.x, l.z - eye.z) > 60) continue;
        const it = pool[n] ?? (pool[n] = item()); n++;
        it.g.visible = true; it.g.position.set(l.x, l.y + .7 + Math.sin(time * 2.4 + l.id) * .12, l.z);
        const gun = l.kind === 'gun', color = gun ? RARITY[WEAPONS[l.weapon].rarity].color : ITEM[l.kind][0];
        it.sprite.visible = gun; for (const [k, o] of Object.entries(it.orbs)) { o.visible = k === l.kind; o.rotation.y = time * 2; }
        if (gun) { const map = icon(l.weapon); if (it.sprite.material.map !== map) { it.sprite.material.map = map; it.sprite.material.needsUpdate = true; } }
        it.glow.material.color.set(color); it.glow.position.y = -.62; it.glow.rotation.z = time;
      }
      for (let i = n; i < pool.length; i++) pool[i].g.visible = false;
      const s = m.storm;
      wall.visible = s.r > 0; wall.position.set(s.x, 40, s.z); wall.scale.set(Math.max(.1, s.r), 120, Math.max(.1, s.r));
      next.visible = !!s.to && s.to.r < s.r - .5; if (next.visible) { next.position.set(s.to.x, .08, s.to.z); next.scale.setScalar(Math.max(.1, s.to.r)); }
      const e = m.event; area.visible = !!e?.area; if (area.visible) { area.position.set(e.area.x, .1, e.area.z); area.scale.setScalar(e.area.r); area.material.opacity = e.t < 0 ? .5 + .4 * Math.sin(time * 10) : .7; }
    },
    // Farbe der Heil- und Schildkugeln
    paint(kind) { return ITEM[kind]?.[0]; },
    minimap: map.minimap,
  };
}
