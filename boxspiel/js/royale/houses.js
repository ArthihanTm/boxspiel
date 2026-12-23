// Häuser zeichnen: Wände mit echten Öffnungen, Böden, Treppen, Dächer, Schilder
import { T, C } from '../art.js';

const Q = Math.PI / 2, WALL = .3;
const LOOKS = {
  suburb: { wall: [0xfff1d6, 0xbfe6f5, 0xffd3c9, 0xd9f0c4, 0xffe39a, 0xe3d4f7], roof: [0xe8604c, 0x4f77c9, 0x9364dc, 0xe8604c, 0x3f9f97, 0x5b6bb5], trim: 0xfffaff, floor: 0xd9a066, room: [0xffe9c9, 0xd6ecf2, 0xf7dcd3] },
  farm: { wall: [0xfffaff, 0xffe9b8, 0xd5e8f7], roof: [0xc5463d, 0x4f6f9f, 0x7a5638], trim: 0xe8604c, floor: 0xc98d58, room: [0xffeecb, 0xe3efd0] },
  tower: { wall: [0xaebbe6, 0xffd9a8, 0xe8e3f5, 0xf2a58c, 0x9fd9dc, 0xf7c95c], roof: [0x8a88a6], trim: 0xf4f1ff, floor: 0xb9b4cf, room: [0xe9e6f7, 0xffeed8, 0xd9eef2] },
  shop: { wall: [0xffb48c, 0x86d9d0, 0xffd45e, 0xff9db8, 0xa7c4f7, 0xc9e88c], roof: [0x8a88a6], trim: 0xfff6e3, floor: 0xe8dcc8, room: [0xfff2dc, 0xe4f4f2] },
  brick: { wall: [0xd9694f, 0xc9594a, 0xe08a5c, 0xb8574f], roof: [0x77708f], trim: 0xffe9cf, floor: 0xb98a63, room: [0xf3dfc8, 0xdfe6ee] },
  neon: { wall: [0x6b4bb8, 0x3d4a94, 0x8a3f92], roof: [0x3b356b], trim: 0xff84ad, floor: 0x54487f, room: [0x8d78cf, 0x6f8fd6] },
  hotel: { wall: [0xffc4d6], roof: [0xe88fae], trim: 0xffffff, floor: 0xf0d9b8, room: [0xfff0e0, 0xd8f3f0, 0xffe0ea] },
  hut: { wall: [0xe0a867, 0xd1965a, 0xe8b878, 0x9a8a5a], roof: [0xe9c765, 0xdcb552, 0xf0d27d, 0x7f8f4a], trim: 0x8f5c38, floor: 0xb67f4c, room: [0xeabf85] },
  western: { wall: [0xc98552, 0xb87548, 0xd99f68, 0xa9674a, 0xcf9c74, 0xbf7a5a], roof: [0x94694c], trim: 0xffe6b8, floor: 0xa9744a, room: [0xe3b27f, 0xd6a375] },
  warehouse: { wall: [0x6fa3dd, 0xe88a5a, 0x62b9a5], roof: [0x5a6fa6, 0x9a5b52, 0x4b8a80], trim: 0xffd45e, floor: 0xb5b3c4, room: [0xc9d3e6] },
  factory: { wall: [0x9d90b8, 0x8a7fa3, 0xb59bb0, 0x7f86ad], roof: [0x5c5478], trim: 0xff9a4a, floor: 0x9d99ad, room: [0xc7bfd6] },
  chalet: { wall: [0xb8754a, 0xa8653f, 0xc78a5b], roof: [0xf4f9ff], trim: 0x6f4229, floor: 0xc4895a, room: [0xe6bd8b, 0xf0d9b5] },
  barn: { wall: [0xd6483f, 0xc93f3a], roof: [0x6b4a57], trim: 0xfffaff, floor: 0xc09a63, room: [0xd8a470] },
  cabin: { wall: [0xa56a42, 0x97603d, 0xb57c4e], roof: [0x3f7d58, 0x8a3f3a, 0x4c6a8f], trim: 0xf0cf98, floor: 0xb67f4c, room: [0xd9a873] },
};
// Bilder an der Wand und Plakate draußen: ein Rahmen, eine Farbe, ein einfaches Zeichen. Alles ist flach, niemand bleibt daran hängen.
const PAPER = [0xffe39a, 0xbfe6f5, 0xffc4d6, 0xd9f0c4, 0xe3d4f7], SIGNAL = [C.red, C.purple, C.blue, C.coral, C.plum], dice = (...n) => { let h = 7; for (const v of n) h = Math.imul(h ^ Math.round(v * 97), 1540483477) ^ h >>> 13; return (h >>> 0) / 4294967296; };
function poster(p, x, y, z, w, h, r, frame) {
  const c = of(SIGNAL, Math.floor(r * 50)), q = p.at(x, y, z), s = Math.min(w, h), dot = (a, b, k) => q.cyl(c, a * s, b * s, .035, k * s, .02, 0, { rx: Q, n: 8 }); q.box(frame, 0, 0, 0, w, h, .05, 1.1).box(of(PAPER, Math.floor(r * 90)), 0, 0, .02, w - .12, h - .12, .03);
  if (r < .34) { dot(0, -.1, .17); for (const [a, b] of [[-.24, .08], [-.09, .21], [.09, .21], [.24, .08]]) dot(a, b, .075); } // Pfote
  else if (r < .67) { q.box(c, 0, -h * .22, .035, w - .14, h * .26, .02); q.gem(of(PAPER, Math.floor(r * 90) + 2), -w * .1, h * .02, .035, s * .24, s * .24, .02); dot(w * .2 / s, .2, .08); } // Berge
  else { for (let i = 0; i < 3; i++) q.box(c, 0, h * (.24 - i * .22), .035, w * (.62 - i * .12), h * .1, .02); } // Schrift
}
const of = (list, i) => list[((i ?? 0) % list.length + list.length) % list.length];

// pen steht im Hausmittelpunkt mit y = 0. near bekommt Teile, die nur aus der Nähe zählen.
export function drawHouse(pen, near, b, signs) {
  pen = pen.crisp(); // Wände und Böden stoßen lückenlos aneinander
  const L = LOOKS[b.style] ?? LOOKS.suburb, wall = of(L.wall, b.tone), roof = of(L.roof, b.tone), H = b.stock, half = [b.d / 2, b.w / 2, b.d / 2, b.w / 2], top = b.base + b.floors * H;
  // Sockel und Böden
  pen.box(0x9a93b0, 0, b.y - .55, 0, b.w + .3, 1.3, b.d + .3, 0);
  const cosy = pen.lit(.85), warm = near.lit(.85);
  for (const s of b.slabs) (s.top > top - .1 ? pen : cosy).box(s.top > top - .1 ? (b.roof === 'gable' ? L.floor : roof) : L.floor, s.x, s.top - s.thick / 2, s.z, s.w - .02, s.thick, s.d - .02, 0);
  for (const s of b.slabs) if (s.top > top - .1) cosy.box(of(L.room, b.tone), s.x, s.top - s.thick - .012, s.z, s.w - WALL * 2, .02, s.d - WALL * 2); // helle Decke unter dem Dach
  for (const o of b.walls) {
    const y0 = b.base + o.k * H, off = half[o.s] - WALL / 2, front = o.s % 2 === 0, flip = o.s === 1 || o.s === 2 ? -1 : 1, x = o.s === 1 ? off : o.s === 3 ? -off : 0, z = o.s === 0 ? off : o.s === 2 ? -off : 0, ry = [0, Q, Math.PI, -Q][o.s], w = o.L / 2 + (front ? 0 : .01);
    const holes = o.opens.map(p => ({ ...p, a: p.a * flip })).sort((p, q) => p.a - q.a), shape = new T.Shape(); shape.moveTo(-w, 0);
    for (const p of holes) if (!p.low) { shape.lineTo(p.a - p.w / 2, 0); shape.lineTo(p.a - p.w / 2, p.high); shape.lineTo(p.a + p.w / 2, p.high); shape.lineTo(p.a + p.w / 2, 0); }
    shape.lineTo(w, 0); shape.lineTo(w, H); shape.lineTo(-w, H); shape.closePath();
    for (const p of holes) if (p.low) { const h = new T.Path(); h.moveTo(p.a - p.w / 2, p.low); h.lineTo(p.a - p.w / 2, p.high); h.lineTo(p.a + p.w / 2, p.high); h.lineTo(p.a + p.w / 2, p.low); h.closePath(); shape.holes.push(h); }
    const g = new T.ExtrudeGeometry(shape, { depth: WALL, bevelEnabled: false, steps: 1 }); g.translate(0, 0, -WALL / 2);
    const face = pen.at(x, y0, z, ry), trim = near.at(x, y0, z, ry); face.lit(.85).form(g, wall, 0, 0, 0, 0, front ? 2.4 : 0, of(L.room, b.tone + o.k));
    // Innen: Fußleiste, Fensterrahmen, Bilder. Außen: Plakate auf leeren Wänden und eine Lampe an der Tür.
    const room = warm.at(x, y0, z, ry), zi = -WALL / 2, ends = w - WALL - .05, gaps = [];
    { let from = -ends; for (const p of [...holes, { a: ends + 1, w: 2 }]) { const to = Math.min(ends, p.a - p.w / 2); if (to - from > .25) gaps.push([from, to]); from = p.a + p.w / 2; } let low = -ends; for (const p of [...holes.filter(p => !p.low), { a: ends + 1, w: 2 }]) { const to = Math.min(ends, p.a - p.w / 2 - .1); if (to - low > .2) room.box(L.trim, (low + to) / 2, .13, zi - .02, to - low, .2, .05); low = p.a + p.w / 2 + .1; } }
    for (const p of holes) if (p.type !== 'gate') { const h = p.high - p.low, m = (p.low + p.high) / 2; for (const s of [-1, 1]) room.box(L.trim, p.a + s * (p.w / 2 + .05), m, zi - .02, .1, h, .05); room.box(L.trim, p.a, p.high + .05, zi - .02, p.w + .2, .1, .05); if (p.low) room.box(L.trim, p.a, p.low - .04, zi - .06, p.w + .24, .07, .14, 1); }
    const split = o.s % 2 ? [] : (b.inner ?? []).map(i => i.x * flip);
    gaps.forEach(([from, to], i) => {
      const r = dice(b.x, b.z, o.s, o.k, i), r2 = dice(b.z, b.x, o.k, i, o.s), wide = to - from, at = from + wide * (.35 + .3 * r2); if (wide < 1.3) return;
      if (r < .62 && !split.some(s => Math.abs(s - at) < .8)) poster(room.at(0, 0, 0, Math.PI), -at, 1.75, -zi + .03, r2 < .5 ? .72 : 1.05, r2 < .5 ? .95 : .72, r2, L.trim);
      if (o.k === 0 && wide > 1.7 && r2 < .55 && ['shop', 'brick', 'neon', 'tower', 'warehouse', 'factory'].includes(b.style)) poster(trim, at, 1.75, WALL / 2 + .03, .95, 1.3, r, 0xfffaff);
      if (o.k > 0 && wide > 1.5 && r > .8 && ['tower', 'brick', 'hotel'].includes(b.style)) { trim.box(0xe4e6f2, at, 1.1, WALL / 2 + .22, .9, .6, .42, 1.6).cyl(0x6b6a85, at, 1.1, WALL / 2 + .44, .22, .02, 0, { rx: Q, n: 8 }); } // Klimagerät
    });
    for (const p of holes) if (p.type === 'door' && !o.k) { const s = p.a + p.w / 2 + .5 < w ? 1 : -1; trim.box(C.ink, p.a + s * (p.w / 2 + .38), p.high - .1, WALL / 2 + .06, .12, .3, .12).lit(2.5).orb(C.yellow, p.a + s * (p.w / 2 + .38), p.high - .3, WALL / 2 + .14, .12, .15, .12, 1.2); }
    // Bänder und Rahmen
    if (['barn', 'cabin', 'hut', 'western', 'chalet'].includes(b.style)) for (let h = .55; h < H - .2; h += .62) { let from = -w; for (const p of [...holes, { a: w + 1, w: 2, low: 0, high: 99 }]) { const l = p.a - p.w / 2; const gap = h > p.low - .1 && h < p.high + .1; if (gap || p.a > w) { if (l - from > .1) trim.box(C.ink, (from + l) / 2, h, WALL / 2 + .005, l - from, .035, .01); from = p.a + p.w / 2; } } }
    if (o.k > 0) face.box(L.trim, 0, .02, WALL / 2 + .03, 2 * w, .2, .1, 0);
    for (const p of holes) {
      const t = p.type === 'gate' ? .24 : .13, zf = WALL / 2 + .02, m = (p.low + p.high) / 2, h = p.high - p.low;
      face.box(L.trim, p.a - p.w / 2 - t / 2, m, zf, t, h, .1).box(L.trim, p.a + p.w / 2 + t / 2, m, zf, t, h, .1).box(L.trim, p.a, p.high + t / 2, zf, p.w + t * 2, t, .12);
      if (p.type === 'window') {
        face.box(L.trim, p.a, p.low - .06, zf + .06, p.w + .4, .12, .26, 1.4);
        if (b.style === 'chalet' || b.style === 'suburb' || b.style === 'farm') for (const s of [-1, 1]) trim.box(b.style === 'chalet' ? 0x3f8f6a : roof, p.a + s * (p.w / 2 + .42), m, zf, .5, h, .07, 1.3);
        if (b.style === 'chalet' && o.k) { trim.box(0x8f5c38, p.a, p.low - .2, zf + .25, p.w, .25, .3, 1.2); for (let i = -1; i < 2; i++) trim.orb(i ? C.pink : C.red, p.a + i * .5, p.low, zf + .25, .17); }
        if (b.style === 'hotel') trim.box(C.white, p.a, p.low + .1, zf + .5, 1.9, .08, .06, 1).box(C.white, p.a, -.1 + .1, zf + .3, 2, .1, .6, 1.2);
      } else if (p.type === 'door') {
        trim.box(b.style === 'neon' ? C.pink : C.coral, p.a, .02, zf + .7, 1.5, .03, .9);
        if (b.style === 'shop' || b.style === 'brick' || b.style === 'neon') for (let i = 0; i < 6; i++) face.box(i % 2 ? C.white : of([C.red, C.teal, C.purple, C.blue], b.tone), p.a - 1.15 + i * .46, p.high + .28, zf + .5, .46, .07, 1.15, 0, 0, .3);
        else face.box(roof, p.a, p.high + .3, zf + .45, 2.4, .1, 1, 1.6, 0, .18);
      }
    }
    if (o.s === 0 && o.k === 0 && b.style === 'western') { face.box(0x8f5c38, 0, H - .5, 1.35, 2 * w + .3, .14, 2.5, 2, 0, .08); for (const s of [-1, 1]) face.box(0x7a4a2e, s * (w - .1), H / 2 - .25, 2.4, .16, H - .5, .16, 1.4); }
  }
  for (const i of b.inner ?? []) { const m = (i.y0 + i.y1) / 2, h = i.y1 - i.y0, a = -b.d / 2 + WALL, c = i.hole - i.g, e = i.hole + i.g, z = b.d / 2 - WALL, col = of(L.room, b.tone + 1); warm.box(col, i.x, m, (a + c) / 2, .2, h, c - a).box(col, i.x, m, (e + z) / 2, .2, h, z - e).box(col, i.x, i.y0 + (2.7 + h) / 2, i.hole, .2, h - 2.7, i.g * 2); }
  for (const s of b.stairs ?? []) { const n = 11; for (let i = 0; i < n; i++) { const t = (i + 1) / n, y = s.y0 + (s.y1 - s.y0) * t, z = s.z + (s.flip ? -1 : 1) * ((i + .5) / n - .5) * s.d; cosy.box(i % 2 ? 0xc98d58 : 0xb97c4b, s.x, (s.y0 + y) / 2, z, s.w, y - s.y0, s.d / n + .01, 0); } }
  // Teppich und Deckenlampe, wo der Boden trägt und keine Treppe im Weg ist
  for (let k = 0; k < b.floors; k++) {
    const y = b.base + k * H, r = dice(b.x, b.z, k), wide = Math.min(3.4, b.w * .32), deep = Math.min(2.6, b.d * .3), cut = (b.inner ?? []).map(i => i.x);
    for (const x of cut.length ? [(cut[0] - b.w / 2) / 2, (cut.at(-1) + b.w / 2) / 2] : b.w > 13 ? [-b.w / 4, b.w / 4] : [0]) {
      const over = (s, top) => Math.abs(s.top - top) < .12 && Math.abs(x - s.x) < s.w / 2 - .4 && Math.abs(s.z) < s.d / 2 - .4;
      const flat = b.slabs.some(s => Math.abs(s.top - y) < .12 && Math.abs(x - s.x) + wide / 2 < s.w / 2 && Math.abs(s.z) + deep / 2 < s.d / 2), steps = (b.stairs ?? []).some(s => Math.abs(s.x - x) < (s.w + wide) / 2 && Math.abs(s.z) < (s.d + deep) / 2);
      if (!['warehouse', 'factory', 'barn'].includes(b.style) && flat && !steps) { const c = of(SIGNAL, Math.floor(r * 40)); warm.box(c, x, y + .015, 0, wide, .03, deep).box(of(PAPER, Math.floor(r * 40)), x, y + .022, 0, wide - .3, .03, deep - .3).box(c, x, y + .029, 0, wide - .7, .03, deep - .7); }
      const above = b.slabs.find(s => over(s, y + H)); if (above) { const c = above.top - above.thick; near.lit(2.5).cyl(C.yellow, x, c - .22, 0, .26, .08, 0, { n: 10 }); near.box(C.ink, x, c - .06, 0, .05, .14, .05).cyl(L.trim, x, c - .15, 0, .36, .12, 1.2, { n: 10, top: .5 }); }
    }
  }
  // Dach
  if (b.roof === 'gable') {
    const run = (b.w + .6) / 2, a = Math.atan2(b.pitch, run), len = Math.hypot(run, b.pitch), thick = b.style === 'chalet' ? .4 : .24;
    for (const s of [-1, 1]) {
      pen.box(roof, s * (run / 2 - Math.sin(a) * .0), top + b.pitch / 2 - .03, 0, len + .35, thick, b.d + 1, 2.4, 0, 0, -s * a);
      if (b.style !== 'chalet' && b.style !== 'hut') for (let i = 1; i < 5; i++) { const t = i / 5; near.box(C.ink, s * run * t, top + b.pitch * (1 - t) + thick / 2 / Math.cos(a) - .025, 0, .05, .02, b.d + 1, 0, 0, 0, -s * a); }
      if (b.style === 'hut') for (let i = 0; i < 7; i++) near.cone(0xd1a243, s * (run + .1), top - .25, (i / 6 - .5) * b.d, .4, .8, 0, 5);
      const tri = new T.Shape(); tri.moveTo(-b.w / 2, 0); tri.lineTo(b.w / 2, 0); tri.lineTo(0, b.pitch * b.w / (b.w + .6)); tri.closePath(); const g = new T.ExtrudeGeometry(tri, { depth: .2, bevelEnabled: false }); g.translate(0, 0, -.1);
      pen.form(g, wall, 0, top, s * (b.d / 2 - .12), s > 0 ? 0 : Math.PI, 0); pen.cyl(L.trim, 0, top + b.pitch * .42, s * (b.d / 2 + .02), Math.min(.6, b.pitch * .17), .1, 1.4, { rx: Q });
    }
    pen.box(b.style === 'chalet' ? 0xffffff : L.trim, 0, top + b.pitch + .1, 0, .5, .2, b.d + 1.1, 1.6);
    if (['suburb', 'chalet', 'farm', 'cabin'].includes(b.style)) pen.box(0xb5574a, b.w * .27, top + b.pitch * .8, b.d * .24, .9, 2, .9, 2).box(0x7a3f3a, b.w * .27, top + b.pitch * .8 + 1.05, b.d * .24, 1.1, .2, 1.1, 1.2);
  } else {
    const rail = (x, z, w, d) => pen.box(b.top ? wall : L.trim, x, top + .36, z, w, .92, d, 0);
    if (!b.top) { rail(0, b.d / 2 - .15, b.w + .1, .34); rail(0, -b.d / 2 + .15, b.w + .1, .34); rail(b.w / 2 - .15, 0, .34, b.d); rail(-b.w / 2 + .15, 0, .34, b.d); pen.box(roof, 0, top + .02, 0, b.w - .7, .03, b.d - .7); }
    if (b.style === 'western') pen.box(wall, 0, top + 1.2, b.d / 2 + .02, b.w * .72, 2.2, .24, 2.4).box(L.trim, 0, top + 2.35, b.d / 2 + .02, b.w * .8, .22, .4, 1.6);
    if (b.top) {
      const up = b.y + b.top, w = b.w - 1.6, d = b.d - 1.6; pen.box(wall, 0, (top + up) / 2, 0, w, up - top, d, 2.8);
      for (let y = top + 1; y < up - 2.6; y += 3.4) { pen.lit(2).box(0x5d8fe0, 0, y + 1.1, 0, w + .12, 2, d - 1.6).box(0x5d8fe0, 0, y + 1.1, 0, w - 1.6, 2, d + .12); pen.box(L.trim, 0, y - .1, 0, w + .2, .22, d + .2); }
      for (const a of [-1, 0, 1]) pen.box(L.trim, a * w * .28, (top + up) / 2, 0, .35, up - top, d + .3).box(L.trim, 0, (top + up) / 2, a * d * .28, w + .3, up - top, .35);
      pen.box(C.purple, 0, up + 1.2, 0, w * .7, 2.4, d * .7, 2.4).box(L.trim, 0, up + .1, 0, w + .7, .5, d + .7, 2.2).cyl(C.cream, 0, up + 7, 0, .3, 9, 1.6, { top: .3 }).orb(C.red, 0, up + 11.8, 0, .7, .7, .7, 2);
      // Pfote auf dem Dach
      const paw = pen.at(0, up + 5.4, d * .22); paw.orb(C.yellow, 0, 0, 0, 2.5, 2.1, .7, 2.4); for (const [px, py] of [[-2.5, 1.9], [-.95, 3], [.95, 3], [2.5, 1.9]]) paw.orb(C.yellow, px, py, 0, .85, 1.05, .6, 2.2);
    }
  }
  if (b.sign) {
    const w = Math.min(b.w * .74, 1.1 + b.sign.length * .82), h = 1.25, y = b.style === 'western' ? top + 1.2 : b.roof === 'gable' ? b.base + H + .1 : b.floors === 1 || b.style === 'neon' || b.style === 'shop' ? top + .9 : b.base + H + .05, z = b.d / 2 + (b.style === 'western' ? .2 : .22);
    pen.box(b.style === 'western' ? 0x7a4a2e : of([C.purple, C.coral, C.teal, C.blue, C.plum], b.tone + b.sign.length), 0, y, z, w + .3, h + .24, .16, 2.4);
    signs.push({ text: b.sign, m: pen.at(0, y, z + .1).m, w, h, west: b.style === 'western' });
  }
}

// Alle Schilder in einem Netz mit einer Schriftkarte
export function signBoards(list, material) {
  const rows = 32, canvas = document.createElement('canvas'), g = canvas.getContext('2d'); canvas.width = 512; canvas.height = rows * 64;
  g.font = '700 50px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; g.lineJoin = 'round';
  const pos = [], uv = [], index = [];
  list.slice(0, rows).forEach((s, i) => {
    g.strokeStyle = '#1b1f3b'; g.fillStyle = s.west ? '#ffe6b8' : '#fffaff'; g.strokeText(s.text, 256, i * 64 + 34, 490); g.fillText(s.text, 256, i * 64 + 34, 490);
    const m = s.m, W = Math.min(1, (g.measureText(s.text).width + 24) / 512), n = pos.length / 3, hw = Math.min(s.w, s.h * W * 8) / 2, hh = Math.min(s.h, s.w / (W * 8)) / 2;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...[0, 1, 2].map(c => m[9 + c] + m[c] * a * hw + m[3 + c] * b * hh + m[6 + c] * .01)); uv.push(.5 + a * W / 2, 1 - (i + (b > 0 ? 0 : 1)) / rows); }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const geo = new T.BufferGeometry(), tex = new T.CanvasTexture(canvas); tex.anisotropy = 4; geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(index);
  return { mesh: new T.Mesh(geo, material(tex)), tex };
}
