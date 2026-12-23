// Die Battle-Royale-Welt im Browser: Map, Himmel, Truhen, Beute, Zone und Event-Gebiete.
// Sie hat dieselben Aufrufe wie die Arena-Welt, damit die Ansicht sie einfach einhängen kann.
import { T, V, C, clamp, lerp, mood, sun, outdoor, goOutside, NOISE } from '../art.js';
import { casts, makeLight, MOVING } from './light.js';
import { weather, LOOK } from '../brawl/world.js';
import { WEAPONS, RARITY } from '../brawl/weapons.js';
import { RICO } from '../brawl/fighters.js';
import { weapon } from '../brawl/models.js';
import { Batch, Pen } from './pen.js';
import { MAP } from './map.js';
import { heightAt } from './land.js';
import { missing, skyOf, SUPPLY } from './rules.js';
import { buildMap, skyDome, SUN } from './look.js';
import { meadow } from './meadow.js';
import { makeSparks } from './sparks.js';

// Leuchtfarbe und Größe von Heilung und Schild. Die Modelle heißen wie die Beute.
const ITEM = { snack: [C.pink, .95], feast: [C.red, 1], shard: [C.blue, .95], plate: [C.teal, .95] };
const ORDER = Object.keys(RARITY);
const POP = .55, SHOW = 70; // Sekunden für den Sprung aus der Truhe, Sichtweite in Metern

// Grafikstufen: echte Schatten, Größe der Schattenkarten, Gras in Metern, Dichte, Wolkenschatten
const LEVELS = { low: { shade: false, map: 1024, grass: 0, thick: 1, clouds: 0 }, medium: { shade: true, map: 2048, grass: 28, thick: 1.35, clouds: 1 }, high: { shade: true, map: 4096, grass: 42, thick: 2, clouds: 1 } };

const goods = new Map();
export function goodModel(kind) { // Heilung, Schild, Kiste oder Ballon als Blender-Modell
  if (!goods.has(kind)) { const b = new Batch(); new Pen(b).sculpt(kind); goods.set(kind, b.build()); }
  const g = new T.Group(), m = goods.get(kind); g.add(m.fill.clone(), m.ink.clone()); g.scale.setScalar(ITEM[kind]?.[1] ?? 1); return g;
}

export function makeRoyaleStage(scene) {
  const root = new T.Group(); root.visible = false; scene.add(root);
  const light = makeLight(), map = buildMap({ quality: 'high' }); root.add(map.group);
  const grass = meadow(); root.add(grass.group);
  const dome = skyDome(); root.add(dome.mesh);
  dome.mesh.onBeforeRender = (_, __, cam) => { sun.value.copy(SUN).transformDirection(cam.matrixWorldInverse); };
  const fall = weather(scene);

  // Truhen: Modell je Stufe, Deckel klappt auf
  const chests = MAP.chests.map(c => { const o = map.chestModel(c.tier); o.position.set(c.x, c.y, c.z); o.rotation.y = c.rot ?? (c.x * 7 + c.z * 3) % (Math.PI * 2); root.add(casts(o, MOVING)); return { o, open: 0 }; });

  // Beute schwebt und dreht sich als echtes Modell. Darunter ein Schein und ein Lichtstrahl in der Farbe der Stufe.
  const pool = [], born = new Map(), glowTex = fade((g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, '#fffc'); r.addColorStop(.55, '#fff6'); r.addColorStop(1, '#fff0'); return r; }), beamTex = fade((g, s) => { const r = g.createLinearGradient(0, s, 0, 0); r.addColorStop(0, '#fffc'); r.addColorStop(.35, '#fff5'); r.addColorStop(1, '#fff0'); return r; });
  function fade(paint) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; g.fillStyle = paint(g, 64); g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }
  const disc = new T.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), halo = new T.RingGeometry(.52, .6, 32).rotateX(-Math.PI / 2), column = new T.CylinderGeometry(.16, .3, 1, 14, 1, true).translate(0, .5, 0);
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
  const source = l => { const c = chests.find(c => c.open < .9 && Math.hypot(c.o.position.x - l.x, c.o.position.z - l.z) < 4 && Math.abs(c.o.position.y - l.y) < 2); return c?.o.position ?? [...supplies.values()].find(d => d.empty && Math.hypot(d.g.position.x - l.x, d.g.position.z - l.z) < 4)?.g.position ?? null; };

  // Supply Drops: Kiste am Ballon, von weitem an der Lichtsäule zu sehen. Am Boden fliegt der Ballon allein davon.
  const supplies = new Map(), pillar = new T.CylinderGeometry(.9, .9, 1, 20, 1, true).translate(0, .5, 0), spot = new T.CircleGeometry(SUPPLY.crush, 32).rotateX(-Math.PI / 2);
  function supply(d) {
    const g = new T.Group(), crate = casts(goodModel('supply'), MOVING), balloon = goodModel('balloon'), glow = (geo, map, color, o) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, side: T.DoubleSide, ...o })); g.add(m); return m; };
    g.position.set(d.x, d.y, d.z); g.add(crate, balloon); root.add(g);
    return { g, crate, balloon, high: d.left * SUPPLY.speed, up: d.left ? 0 : 99, empty: 0, beam: glow(pillar, beamTex, 0xffc23d, { blending: T.AdditiveBlending }), mark: glow(spot, null, 0xff4060, { opacity: .5 }) };
  }
  function showSupplies(list, dt, time, eye, calm) {
    for (const d of list) if (!supplies.has(d.id)) supplies.set(d.id, supply(d));
    for (const [id, s] of supplies) {
      const d = list.find(o => o.id === id), far = Math.hypot(s.g.position.x - eye.x, s.g.position.z - eye.z);
      if (!d) { s.empty += dt; if (s.empty > 1.2) { root.remove(s.g); for (const o of [s.beam, s.mark]) o.material.dispose(); supplies.delete(id); continue; } }
      s.high = lerp(s.high, d ? d.left * SUPPLY.speed : 0, 1 - Math.exp(-12 * dt)); const air = !!d?.left, sway = air && !calm ? Math.sin(time * 1.3 + id) : 0;
      if (!air) s.up += dt; // ab hier steigt der leere Ballon
      const k = clamp(s.empty / .25), bump = air ? 0 : Math.max(0, .3 - s.up) / .3; // Aufprall staucht, beim Öffnen springt sie auseinander
      s.crate.position.y = s.high; s.crate.rotation.set(sway * .07, id, sway * .05); s.crate.scale.set(1 + bump * .25 + k * .35, Math.max(.01, (1 - bump * .4) * (1 - k)), 1 + bump * .25 + k * .35); s.crate.visible = k < 1;
      s.balloon.visible = s.up < 7; s.balloon.position.y = s.high + 1.75 + (air ? 0 : s.up * s.up * 1.6 + s.up); s.balloon.rotation.set(sway * .05, id + time * .12, 0); s.balloon.scale.setScalar(1 - clamp((s.up - 5) / 2));
      s.beam.scale.set(1, 95, 1); s.beam.material.opacity = (1 - k) * .55 * clamp((far - 5) / 14); s.beam.visible = k < 1;
      s.mark.visible = air; s.mark.position.y = .12; s.mark.material.opacity = .28 + (calm ? .1 : .2 * Math.sin(time * 9));
    }
  }
  // Was jemand gerade isst oder trinkt, sieht man vor ihm
  const snacks = [];
  function showSnacks(fighters, time, eye) {
    let n = 0;
    for (const f of fighters) {
      if (!f.alive || !f.sip || Math.hypot(f.x - eye.x, f.z - eye.z) > 40) continue;
      const s = snacks[n] ?? (snacks[n] = root.add(new T.Group()).children.at(-1)); n++;
      if (s.userData.kind !== f.sip.kind) { s.clear(); s.add(goodModel(f.sip.kind)); s.userData.kind = f.sip.kind; }
      const k = f.sip.t / f.sip.time, own = Math.hypot(f.x - eye.x, f.z - eye.z) < .6; // aus den eigenen Augen kleiner und links
      s.visible = true; s.scale.setScalar((own ? .2 : .42) * (1 - .45 * k)); s.rotation.set(0, f.yaw + Math.PI, Math.sin(time * 16) * .18);
      s.position.set(f.x + Math.sin(f.yaw) * .62 + (own ? Math.cos(f.yaw) * .24 : 0), f.y + (own ? 1.3 : 1.18) + .12 * k + Math.abs(Math.sin(time * 8)) * .05, f.z + Math.cos(f.yaw) * .62 - (own ? Math.sin(f.yaw) * .24 : 0));
    }
    for (let i = n; i < snacks.length; i++) snacks[i].visible = false;
  }

  const shade = c => { const k = new T.Color(c).convertLinearToSRGB(); return V(k.r, k.g, k.b); };
  // Zone: eine leuchtende Wand, dazu der nächste Kreis am Boden
  const wallMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uTime: { value: 0 }, uFade: { value: 1 }, uRound: { value: 1 }, uCalm: { value: 0 }, uNoise: outdoor.uNoise },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    // Zwei Schichten Wolken ziehen gegeneinander die Wand hoch, unten glüht sie, ab und zu zuckt ein Blitz
    fragmentShader: `uniform float uTime,uFade,uRound,uCalm; varying vec2 vUv; varying vec3 vP; ${NOISE}
      void main(){
        float h=max(0.,vP.y-2.)/62., n=floor(uRound/6.)*6., x=vUv.x*n, t=uTime*(1.-.7*uCalm);
        vec2 p=vec2(x,h*11.); float a=vn(p*vec2(1.,.8)+vec2(t*.35,-t*.9)), b=vn(p*vec2(2.7,2.1)+vec2(-t*.6,-t*1.7)+40.), c=a*.65+b*.35;
        float edge=1.-smoothstep(.12,.95,h+(c-.5)*.55), band=smoothstep(.44,.47,c)*.5+smoothstep(.60,.63,c)*.5;
        vec3 col=mix(vec3(.33,.10,.60),vec3(.62,.24,.92),band); col=mix(col,vec3(.96,.62,1.),smoothstep(.70,.73,c)); col=mix(col,vec3(1.,.72,1.),1.-smoothstep(0.,.045,h));
        float strike=step(.965,vn(vec2(floor(t*7.)*3.1,floor(x/3.)*7.7)))*(1.-uCalm), bolt=1.-smoothstep(.02,.05,abs(fract(x/3.)-.5+(vn(vec2(h*26.,floor(x/3.)+floor(t*7.)))-.5)*.55)); col=mix(col,vec3(1.,.95,1.),strike*bolt*step(h,.7));
        gl_FragColor=vec4(col,clamp(edge*(.56+.3*band)+strike*bolt*edge,0.,.9)*uFade);
      }` });
  const wall = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 128, 1, true), wallMat); wall.position.y = 70; wall.scale.y = 160; root.add(wall);
  // Kreis als niedriges Leuchtband, das den Hügeln folgt. Nach oben läuft es aus. Die nächste Zone ist wie auf der Karte gestrichelt.
  const SEG = 300;
  const ring = (color, dashed) => {
    const g = new T.BufferGeometry(), p = new Float32Array((SEG + 1) * 6), along = new Float32Array((SEG + 1) * 4), index = []; for (let i = 0; i < SEG; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', new T.BufferAttribute(along, 2)); g.setIndex(index);
    const r = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uColor: { value: shade(color) }, uAlpha: { value: .85 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 uColor; uniform float uAlpha; varying vec2 vUv; void main(){ float w=max(fwidth(vUv.x),.01), t=abs(fract(vUv.x)-.5), dash=${dashed ? 'mix(1.-smoothstep(.29-w,.29+w,t),.58,smoothstep(.25,.7,w))' : '1.'}; float a=uAlpha*dash*(1.-vUv.y)*(1.-vUv.y); if(a<.01) discard; gl_FragColor=vec4(uColor,a); }` })); r.frustumCulled = false; root.add(r); let last = '';
    r.lay = (x, z, radius) => { const key = [x, z, radius].map(v => v.toFixed(1)).join(); if (key === last) return; last = key; const dashes = Math.max(8, Math.round(radius * Math.PI * 2 / 3.6)); for (let i = 0; i <= SEG; i++) { const a = i / SEG * Math.PI * 2, u = x + Math.cos(a) * radius, v = z + Math.sin(a) * radius, y = Math.max(2, heightAt(u, v)); p.set([u, y - .1, v, u, y + .5, v], i * 6); along.set([i / SEG * dashes, 0, i / SEG * dashes, 1], i * 4); } g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true; };
    return r;
  };
  const next = ring(0xffffff, true), area = ring(0xff4060);

  // Himmel je Runde: oben, Mitte, Dunst am Horizont, Tönung der Welt
  const SKIES = { day: [0x3885f2, 0x66bdff, 0xbae6ff, [1, 1, 1]], sunset: [0x5b3fa8, 0xf0708a, 0xffc48f, [1.06, .9, .84]], toxic: [0x2c7f7a, 0x5fcf9a, 0xd4f7a0, [.95, 1.04, .88]], night: [0x171a4d, 0x33408f, 0x6d79c9, [.66, .72, 1]], candy: [0x7a5be0, 0xff94cf, 0xffd3ec, [1.03, .95, 1.04]] };
  let roll = 0, gone = new Set(), base = [1, 1, 1];
  function fresh(m) { born.clear(); for (const s of supplies.values()) root.remove(s.g); supplies.clear(); roll = m.roll; gone = missing(roll); const [a, b, c, t] = SKIES[skyOf(roll)], u = dome.material.uniforms; u.uTop.value.copy(shade(a)); u.uMid.value.copy(shade(b)); u.uNight.value = skyOf(roll) === 'night' ? 1 : 0; light.refresh(); sky.copy(shade(c)); mood.air.value.copy(sky); base = t; mood.tint.value.fromArray(t); }

  // Ricos Gespür: Truhen in der Nähe leuchten als Zeichen durch Wände
  const nose = [], chestTex = fade((g, s) => { const box = (x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = c; g.fill(); g.lineWidth = 4; g.strokeStyle = '#2a1c33'; g.stroke(); }; box(9, 13, 46, 19, 9, '#ffcf4d'); box(9, 29, 46, 23, 4, '#e88a2e'); box(27, 25, 10, 13, 3, '#fff6e3'); return '#0000'; });
  function sense(list) {
    list.forEach(([i, d], n) => {
      const s = nose[n] ??= (() => { const o = new T.Sprite(new T.SpriteMaterial({ map: chestTex, transparent: true, depthTest: false, depthWrite: false })); o.renderOrder = 30; root.add(o); return o; })(), c = MAP.chests[i];
      s.visible = true; s.position.set(c.x, c.y + 1.15, c.z); s.scale.setScalar(.34 + d * .034); s.material.opacity = clamp((d - 1.5) / 2) * clamp((RICO.sense - d) / 3 + .25) * .95;
    });
    for (let i = list.length; i < nose.length; i++) nose[i].visible = false;
  }

  let level = LEVELS.medium, match = null, flash = 0, hype = 0;
  const tint = V(1, 1, 1), sky = V(1, 1, 1), BRUISE = V(.92, .72, 1.06), FOG = shade(0x7a35c9); let murk = 0;
  return {
    root, sense, // [Nummer, Abstand] der gespürten Truhen
    cheer(x) { hype = Math.max(hype, x); },
    flash(x) { flash = Math.max(flash, x); },
    openGate() {},
    air(on) { mood.haze.value = on ? .72 : 0; goOutside(on); light.refresh(); }, // Dunst gilt nur, solange die Insel zu sehen ist
    // Direkt vor dem Bild: Schattenkarten. figures: Kämpfer in der Nähe
    shadows(renderer, eye, figures) { light.render(renderer, scene, eye, level.shade, figures); },
    prime: light.prime,
    effects: makeSparks,
    outside: false, // steht die Kamera außerhalb der Zone?
    quality(name) { level = LEVELS[name] ?? LEVELS.medium; light.size(level.map); grass.set(level.grass, level.thick); outdoor.uCloudy.value = level.clouds; },
    sync(m) { match = m; if (m.roll && m.roll !== roll) fresh(m); },
    update(dt, time, kind, dir, intro, eye, calm) {
      flash *= Math.exp(-7 * dt); hype *= Math.exp(-.55 * dt);
      tint.fromArray(LOOK[kind] ?? base);
      // Draußen in der Zone wird alles violett und der Dunst rückt heran
      const st = match?.storm; this.outside = !!st && Math.hypot(eye.x - st.x, eye.z - st.z) > st.r; if (this.outside) tint.multiply(BRUISE);
      murk = lerp(murk, this.outside ? 1 : 0, 1 - Math.exp(-3 * dt)); mood.air.value.copy(sky).lerp(FOG, murk * .7);
      mood.tint.value.lerp(tint, 1 - Math.exp(-2.5 * dt));
      if (flash > .02 && !calm) mood.tint.value.addScalar(flash * .12);
      mood.dim.value = lerp(mood.dim.value, kind === 'dark' ? 1 : 0, 1 - Math.exp(-3 * dt));
      fall(kind, dir, dt, eye);
      dome.mesh.position.set(eye.x, 0, eye.z); dome.material.uniforms.uTime.value = outdoor.uClock.value = time;
      map.update(dt, time, eye, match?.fighters);
      grass.wind(calm); if (match) grass.update(eye, match.fighters);
      wallMat.uniforms.uTime.value = time;
      const m = match; if (!m) return;
      const opened = new Set(m.opened ?? []);
      chests.forEach((c, i) => { c.open = clamp(c.open + (opened.has(i) ? 3 : -3) * dt); c.o.visible = !gone.has(i) && Math.hypot(c.o.position.x - eye.x, c.o.position.z - eye.z) < 110; c.o.userData.lid.rotation.x = -c.open * 1.9; });
      showSupplies(m.drops ?? [], dt, time, eye, calm); showSnacks(m.fighters, time, eye);
      let n = 0; const seen = new Set();
      for (const l of m.loot ?? []) {
        seen.add(l.id); if (!born.has(l.id)) born.set(l.id, { at: time, from: source(l) });
        const far = Math.hypot(l.x - eye.x, l.z - eye.z); if (far > SHOW) continue;
        const it = pool[n] ?? (pool[n] = item()), isGun = l.kind === 'gun', key = isGun ? l.weapon : l.kind, tier = isGun ? RARITY[WEAPONS[l.weapon].rarity] : null; n++;
        if (it.key !== key) { // jedes Modell nur einmal je Platz bauen
          if (it.look[it.key]) it.look[it.key].visible = false;
          it.look[key] ??= casts(it.body.add(isGun ? gun(l.weapon) : goodModel(l.kind)).children.at(-1), MOVING); it.look[key].visible = true; it.key = key;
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
      wallMat.uniforms.uRound.value = Math.max(24, s.r * 1.2); wallMat.uniforms.uCalm.value = calm ? 1 : 0;
      wall.visible = s.r > 0; wall.position.set(s.x, 70, s.z); wall.scale.set(Math.max(.1, s.r), 160, Math.max(.1, s.r));
      next.visible = !!s.to && s.to.r < s.r - .5; if (next.visible) next.lay(s.to.x, s.to.z, Math.max(.5, s.to.r));
      const e = m.event; area.visible = !!e?.area; if (area.visible) { area.lay(e.area.x, e.area.z, e.area.r); area.material.uniforms.uAlpha.value = e.t < 0 ? .5 + .4 * Math.sin(time * 10) : .7; }
    },
    minimap: map.minimap,
  };
}
