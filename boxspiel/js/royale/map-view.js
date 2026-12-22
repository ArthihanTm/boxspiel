// Rampage Island im Bild. Alles steht an den Stellen aus map-data.js, hier wird nur gezeichnet.
import { T, C, mood, outdoor, AIR } from '../art.js';
import { casts, STILL, MOVING } from './light.js';
import { SIZE, HALF, WATER, VOLCANO, ROADS, RIVER, heightAt, roadGap } from './land.js';
import { MAP, VIEW } from './map-data.js';
import { Batch, Pen } from './pen.js';
import { terrain, water, minimap } from './ground.js';
import { drawHouse, signBoards } from './houses.js';
import { DRAW, SMALL, plant, rock, tuft } from './things.js';
import { spinner } from './wonders.js';
import { chestModel } from './chest.js';

const LEAF = 0x5fb545, AREA = 50, COUNT = SIZE / AREA; // Gebiete, die einzeln ein- und ausgeblendet werden
const INK = 130, NEAR = 72; // Sichtweite für Konturen und Kleinkram in Metern. Beides läuft vorher sanft aus.
const LINES = [86, INK], FINE = [32, 50];
// Wahrzeichen behalten ihre Kontur auf jede Entfernung, daran erkennt man, wo man ist
const LANDMARK = new Set(['mast', 'light', 'cooling', 'chimney', 'blimp', 'crane', 'statue', 'silo', 'tank', 'donut', 'burger', 'pizza', 'duck', 'ham', 'tooth', 'skull', 'axe', 'ufo', 'mesa', 'temple', 'coaster', 'tent']);

const board = tex => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uMap: { value: tex }, uTint: mood.tint, uDim: mood.dim, uHaze: mood.haze, uAir: mood.air, uNight: outdoor.uNight },
  vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vD=length(p.xyz); gl_Position=projectionMatrix*p; }',
  fragmentShader: `uniform sampler2D uMap; uniform vec3 uTint; uniform float uDim,uNight; varying vec2 vUv; varying float vD; ${AIR} void main(){ vec4 c=texture2D(uMap,vUv); if(c.a<.02) discard; gl_FragColor=vec4(hazy(c.rgb/max(c.a,.01)*mix(uTint,vec3(1.),uNight*.7)*(1.-uDim*.97*smoothstep(5.,13.,vD)),vD),c.a); }` });

export function buildMap({ quality = 'high' } = {}) {
  const low = quality === 'low', group = new T.Group(); group.name = MAP.name;
  const land = terrain(quality), sea = water(); group.add(land.mesh, sea.mesh);
  const areas = Array.from({ length: COUNT * COUNT }, (_, i) => ({ x: (i % COUNT + .5) * AREA - HALF, z: (Math.floor(i / COUNT) + .5) * AREA - HALF, main: new Batch(), near: new Batch(), tall: new Batch() }));
  const cap = v => Math.max(0, Math.min(COUNT - 1, Math.floor((v + HALF) / AREA))), area = (x, z) => areas[cap(z) * COUNT + cap(x)];
  const pen = (x, y, z, rot = 0, kind = 'main', s = 1) => new Pen(area(x, z)[kind]).at(x, y, z, rot, s);

  const signs = [];
  for (const b of VIEW.buildings) drawHouse(pen(b.x, 0, b.z, b.rot, b.top ? 'tall' : 'main'), pen(b.x, 0, b.z, b.rot, 'near'), b, signs);
  // Was im Haus steht, bekommt nachts das Licht des Zimmers
  const indoors = o => VIEW.buildings.some(b => { const x = o.x - b.x, z = o.z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot); return Math.abs(x * c - z * s) < b.w / 2 - .2 && Math.abs(x * s + z * c) < b.d / 2 - .2 && o.y < b.base + b.floors * b.stock - .5; });
  for (const o of VIEW.props) DRAW[o.kind]?.(pen(o.x, o.y, o.z, o.rot, SMALL.has(o.kind) || o.y > heightAt(o.x, o.z) + 2.5 && o.kind === 'crate' ? 'near' : LANDMARK.has(o.kind) ? 'tall' : 'main').lit(indoors(o) ? .85 : 0), o);
  for (const o of VIEW.plants) if (o.kind === 'tuft') { if (!low) tuft(pen(o.x, o.y, o.z, o.rot, 'near', o.size), o); } else if (o.kind === 'rock') rock(pen(o.x, o.y, o.z, o.rot), o); else plant(pen(o.x, o.y, o.z, o.rot, 'main', o.size), o, low);

  // Brücken und Steg
  for (const b of VIEW.bridges) {
    const p = pen(b.x, b.h, b.z, b.rot), n = Math.round(b.d / .8); p.box(0x8f5c38, 0, -.3, 0, b.w, .36, b.d, 2.2);
    for (let i = 0; i < n; i++) p.box(i % 2 ? 0xc98d58 : 0xb97c4b, 0, -.06, ((i + .5) / n - .5) * b.d, b.w, .12, b.d / n - .05, 0);
    if (b.kind === 'pier') for (const s of [-1, 1]) p.cyl(0x7a4a2e, s * b.w / 2, -1.2, b.d * .4, .2, 4.4, 1.6);
    else for (const s of [-1, 1]) { p.box(C.coral, s * (b.w / 2 - .15), .9, 0, .3, .22, b.d, 2); for (let i = 0; i <= 8; i++) p.box(C.cream, s * (b.w / 2 - .15), .3, (i / 8 - .5) * (b.d - .4), .26, 1.2, .26, 1.4); for (const z of [-.28, .28]) p.box(0x9a93b0, s * (b.w / 2 - .5), -3, z * b.d, .9, 5.4, 1.2, 2); }
  }
  // Gehwege folgen den krummen Stadtstraßen
  for (const r of ROADS) if (r.city) for (let i = 0; i < r.pts.length - 1; i++) {
    const [x, z] = r.pts[i], [u, v] = r.pts[i + 1], l = Math.hypot(u - x, v - z); if (l < .5) continue;
    for (const s of [-1, 1]) { const d = r.w / 2 + .95, a = (x + u) / 2 + s * (v - z) / l * d, b = (z + v) / 2 - s * (u - x) / l * d; if (roadGap(a, b) < .8) continue; const y = heightAt(a, b); pen(a, y, b, Math.atan2(u - x, v - z)).crisp().box(i % 2 ? 0xd3cfe2 : 0xc6c1da, 0, -.12, 0, 1.7, .36, l + .25, 0); }
  }
  // Landstraßen
  for (const r of ROADS) if (!r.dirt) for (let i = 1; i < r.pts.length - 1; i += 2) {
    const [x, z] = r.pts[i], [u, v] = r.pts[i + 1], l = Math.hypot(u - x, v - z) || 1; if (RIVER.some(q => Math.hypot(q[0] - x, q[1] - z) < 17)) continue;
    const a = heightAt(x - (u - x) / l * .9, z - (v - z) / l * .9), b = heightAt(x + (u - x) / l * .9, z + (v - z) / l * .9); pen(x, 0, z).at(0, (a + b) / 2 + .02, 0, Math.atan2(u - x, v - z), 1, -Math.atan2(b - a, 1.8)).box(C.yellow, 0, 0, 0, .2, .05, 1.8);
  }
  // Felder
  for (const f of VIEW.streets) if (f.field) { const c = Math.cos(f.rot), s = Math.sin(f.rot); for (let i = 0; i < 11; i++) for (let j = 0; j < 9; j++) { const a = (i / 10 - .5) * (f.w - 3), b = (j / 8 - .5) * (f.d - 3), x = f.x + a * c + b * s, z = f.z - a * s + b * c, p = pen(x, heightAt(x, z), z, i + j, 'near'); if (f.x > -120) { p.cyl(0x5fae42, 0, .6, 0, .06, 1.2); for (let k = 0; k < 3; k++) p.leaf(0x6fbf4a, 0, .12 + k * .22, 0, .85 - k * .14, .5, 1.2, k * 2.1, -.75); p.orb(C.yellow, .07, 1.12, .05, .11, .25, .11, 1.2); } else p.orb(0xf2863a, 0, .28, 0, .42, .32, .42, 1.6).cyl(LEAF, 0, .62, 0, .06, .16); } }

  // Drehende Räder
  const spinners = VIEW.props.filter(o => o.kind === 'wheel').map(o => { const b = new Batch(); spinner(new Pen(b)); const m = b.build(), hub = new T.Group(), turn = new T.Group(); hub.position.set(o.x, o.y + 12.6, o.z); hub.rotation.y = o.rot; turn.add(casts(m.fill, MOVING), m.ink); hub.add(turn); group.add(hub); return turn; });

  // Rauch über dem Vulkan, von überall zu sehen
  const smoke = Array.from({ length: 9 }, (_, i) => { const m = new T.Mesh(new T.IcosahedronGeometry(1, 3), new T.ShaderMaterial({ uniforms: { uTint: mood.tint, uAir: mood.air, uFar: { value: 0 } }, vertexShader: 'varying float vUp; void main(){ vUp=dot(normal,vec3(-.5,.74,.46)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 uTint,uAir; uniform float uFar; varying float vUp; void main(){ vec3 c=mix(vec3(.43,.36,.47),vec3(.60,.52,.62),step(.18,vUp)); gl_FragColor=vec4(mix(c*uTint,uAir,uFar),1.); }' })); m.renderOrder = 1; group.add(m); return Object.assign(m, { k: i / 9 }); });
  const plates = signBoards(signs, board); plates.mesh.renderOrder = 1; group.add(plates.mesh);
  for (const a of areas) {
    a.solid = a.main.build(LINES); a.extra = a.near.build(FINE, true); a.mark = a.tall.build(); a.main = a.near = a.tall = null; a.lines = [];
    for (const p of [a.solid, a.extra, a.mark]) if (p) { group.add(casts(p.fill, STILL)); if (p.ink) { p.ink.renderOrder = 1; group.add(p.ink); if (p !== a.mark) a.lines.push({ mesh: p.ink, close: p === a.extra }); } }
  }
  // Von vorn nach hinten: Dinge, Konturen, Boden, Wasser, Himmel. So malt die Grafikkarte kaum etwas doppelt.
  land.mesh.renderOrder = 2; sea.mesh.renderOrder = 3;
  group.traverse(o => { if (o.isMesh && !smoke.includes(o)) o.matrixAutoUpdate = false; });
  return {
    group, chestModel,
    // eye: Kamera. Weit weg fallen erst Kleinkram, dann Konturen weg.
    update(dt, time, eye, fighters = []) {
      land.material.uniforms.uTime.value = sea.material.uniforms.uTime.value = time; for (const o of spinners) o.rotation.z = time * .22;
      for (const m of smoke) { const t = (m.k + time * .018) % 1, r = (6 + 15 * t) * Math.min(1, t * 9) * Math.min(1, (1 - t) * 3.2) ** .6 + .01; m.position.set(VOLCANO.x + 38 * t * t + Math.sin(m.k * 40) * 3, 26 + 62 * t, VOLCANO.z - 24 * t * t + Math.cos(m.k * 40) * 3); m.scale.set(r, r * .8, r); m.rotation.y = m.k * 9; m.material.uniforms.uFar.value = .18 + .5 * t; }
      if (!eye) return;
      const wet = sea.material.uniforms.uWet.value; let n = 0; // Wer steht im Wasser?
      for (const f of fighters) if (n < wet.length && f.alive && f.y < WATER && Math.hypot(f.x - eye.x, f.z - eye.z) < 60 && heightAt(f.x, f.z) < WATER - .08) wet[n++].set(f.x, f.z, .35 + .6 * Math.min(1, Math.hypot(f.vx ?? 0, f.vz ?? 0) / 4), f.id ?? 0);
      for (; n < wet.length; n++) wet[n].z = 0;
      for (const a of areas) {
        const dx = Math.max(0, Math.abs(eye.x - a.x) - AREA / 2), dz = Math.max(0, Math.abs(eye.z - a.z) - AREA / 2), d = Math.hypot(dx, dz, Math.max(0, eye.y - 30));
        if (a.extra) a.extra.fill.visible = d < NEAR; for (const l of a.lines) l.mesh.visible = d < (l.close ? FINE[1] : INK);
      }
    },
    minimap,
    dispose() { group.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); for (const m of [land, sea]) m.material.dispose(); land.tex.dispose(); land.foot.dispose(); plates.tex.dispose(); plates.mesh.material.dispose(); },
  };
}
