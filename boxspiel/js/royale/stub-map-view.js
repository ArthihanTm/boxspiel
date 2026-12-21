// Einfache Optik für die Platzhalter-Map. Gleiche Schnittstelle wie js/royale/map-view.js der richtigen Map.
import { T, C, add, rbox, ball, tube, bake, canvasTex } from '../art.js';
import { MAP } from './stub-map.js';

const HOUSE = [0xffb38a, 0x9fd7ff, 0xffe08a, 0xc6a8ff, 0xa8f0c8, 0xff9fb8];
const TIER = { 1: 0xc98a4b, 2: 0x508dff, 3: 0xffc93d };

function ground(group) {
  const shape = new T.Shape(MAP.bounds.map(([x, z]) => new T.Vector2(x, -z)));
  const land = add(group, new T.ShapeGeometry(shape, 8), 0x8fd16a, [0, 0, 0], null, 0);
  land.rotation.x = -Math.PI / 2;
  const beach = add(group, new T.ShapeGeometry(new T.Shape(MAP.bounds.map(([x, z]) => new T.Vector2(x * 1.06, -z * 1.06))), 8), 0xf2d39a, [0, -.06, 0], null, 0);
  beach.rotation.x = -Math.PI / 2;
  for (const p of MAP.pois) { // Plätze als helle Flecken
    const disc = add(group, new T.CircleGeometry(p.r * .8, 40), p.tier > 1 ? 0xd7c3a0 : 0xb8e08f, [p.x, .02, p.z], null, 0);
    disc.rotation.x = -Math.PI / 2;
  }
}
function houses(root) {
  MAP.boxes.forEach((b, i) => {
    const color = b.kind === 'crate' ? 0xb7834e : HOUSE[i % HOUSE.length];
    const box = add(root, rbox(b.w, b.h, b.d, b.kind === 'crate' ? .12 : .25), color, [b.x, b.h / 2, b.z], null, b.kind === 'crate' ? 2 : 3.2);
    box.rotation.y = b.rot ?? 0;
    if (b.kind === 'house') { // Dachkante und Tür
      const rim = add(root, rbox(b.w + .3, .35, b.d + .3, .12), C.plum, [b.x, b.h - .1, b.z], null, 2.6); rim.rotation.y = b.rot ?? 0;
    }
  });
  for (const r of MAP.ramps) {
    const len = Math.hypot(r.d, r.h), tilt = Math.atan2(r.h, r.d), g = new T.Group(); root.add(g);
    g.position.set(r.x, r.h / 2, r.z); g.rotation.y = r.rot ?? 0;
    const slab = add(g, rbox(r.w, .3, len, .1), 0xe9d6b4, [0, 0, 0], null, 2.4); slab.rotation.x = -tilt;
  }
}
function nature(group) {
  for (const c of MAP.cylinders) {
    if (c.kind === 'tree') {
      add(group, tube(c.r * .6, c.h * .55, c.r * .8, 8), 0x8a5a3c, [c.x, c.h * .27, c.z], null, 2.4);
      add(group, ball(1, 12), 0x5fbf5a, [c.x, c.h * .7, c.z], [c.r * 3.4, c.h * .38, c.r * 3.4], 3);
    } else add(group, ball(1, 10), 0xa9b0c8, [c.x, c.h * .4, c.z], [c.r, c.h, c.r * .9], 3);
  }
}

export function chestModel(tier = 1) {
  const g = new T.Group(), color = TIER[tier] ?? TIER[1];
  add(g, rbox(1.1, .62, .72, .1), color, [0, .31, 0], null, 2.6);
  const lid = new T.Group(); lid.position.set(0, .62, -.36); g.add(lid);
  add(lid, rbox(1.14, .26, .76, .1), color, [0, .13, .38], null, 2.6);
  add(g, rbox(.2, .26, .08, .04), C.yellow, [0, .5, .38], null, 2);
  g.userData.lid = lid;
  return g;
}

export function minimap(w, h) {
  return canvasTex(w, h, (g) => {
    const s = Math.min(w, h) / (MAP.size * 1.02), at = ([x, z]) => [w / 2 + x * s, h / 2 + z * s];
    g.fillStyle = '#5aa7d6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8fd16a'; g.strokeStyle = '#f2d39a'; g.lineWidth = 4;
    g.beginPath(); MAP.bounds.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p))); g.closePath(); g.stroke(); g.fill();
    g.fillStyle = '#d7c3a0'; for (const p of MAP.pois) { g.beginPath(); g.arc(...at([p.x, p.z]), p.r * .8 * s, 0, Math.PI * 2); g.fill(); }
    for (const b of MAP.boxes) { g.save(); g.translate(...at([b.x, b.z])); g.rotate(-(b.rot ?? 0)); g.fillStyle = b.kind === 'crate' ? '#b7834e' : '#f6efe2'; g.fillRect(-b.w * s / 2, -b.d * s / 2, b.w * s, b.d * s); g.restore(); }
    g.fillStyle = '#3f8a3c'; for (const c of MAP.cylinders) if (c.kind === 'tree') { g.beginPath(); g.arc(...at([c.x, c.z]), 1.6 * s, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#1b1f3b'; g.font = `bold ${Math.round(w / 34)}px sans-serif`; g.textAlign = 'center';
    for (const p of MAP.pois) g.fillText(p.name, ...at([p.x, p.z - p.r * .2]));
  }).image;
}

export function buildMap() {
  const loose = new T.Group();
  ground(loose); houses(loose); nature(loose);
  const group = new T.Group();
  group.add(bake(loose));
  const water = new T.Mesh(new T.CircleGeometry(MAP.size * 2.2, 48), new T.MeshBasicMaterial({ color: 0x5aa7d6 }));
  water.rotation.x = -Math.PI / 2; water.position.y = -.35; group.add(water);
  return { group, update() {}, chestModel, minimap, dispose() { group.traverse(o => { o.geometry?.dispose(); }); } };
}
