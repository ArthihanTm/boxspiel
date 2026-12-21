// Zeichnet sehr viele kleine Teile direkt in gemeinsame Geometrien. Eine Insel mit tausenden
// Kisten, Balken und Blättern baut sich so ohne Umweg über einzelne Szenenobjekte auf.
import { T, batched } from '../art.js';

const rgb = new Map(), color = c => { if (!rgb.has(c)) { const k = new T.Color(c).convertLinearToSRGB(); rgb.set(c, [k.r, k.g, k.b]); } return rgb.get(c); };
const shapes = new Map(), shape = (id, make) => { if (!shapes.has(id)) shapes.set(id, prepare(make())); return shapes.get(id); };

// Konturen brauchen an jeder Ecke eine gemeinsame Richtung, sonst reißen sie auf
function prepare(g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, count = p.length / 3, sum = new Map(), key = i => Math.round(p[i] * 1e3) + '/' + Math.round(p[i + 1] * 1e3) + '/' + Math.round(p[i + 2] * 1e3), edge = new Float32Array(n.length);
  for (let i = 0; i < p.length; i += 3) { const k = key(i), s = sum.get(k) ?? [0, 0, 0]; s[0] += n[i]; s[1] += n[i + 1]; s[2] += n[i + 2]; sum.set(k, s); }
  for (let i = 0; i < p.length; i += 3) { const s = sum.get(key(i)), l = Math.hypot(...s) || 1; edge[i] = s[0] / l; edge[i + 1] = s[1] / l; edge[i + 2] = s[2] / l; }
  return { p, n, edge, count, index: g.index ? g.index.array : Uint32Array.from({ length: count }, (_, i) => i) };
}

export class Batch {
  constructor() { this.parts = []; this.count = 0; this.total = 0; }
  push(s, m, c, width, inner) { this.parts.push([s, m, c, width, inner]); this.count += s.count; this.total += s.index.length; }
  // Farbfläche und Kontur als zwei Netze
  build() {
    if (!this.count) return null;
    const n = this.count, pos = new Float32Array(n * 3), normal = new Float32Array(n * 3), edge = new Float32Array(n * 3), tint = new Float32Array(n * 3), width = new Float32Array(n), index = new Uint32Array(this.total), lines = new Uint32Array(this.total);
    let v = 0, k = 0, used = 0;
    for (const [s, m, c, w, inner] of this.parts) {
      // m: a b c / d e f / g h i als Spalten, dann Verschiebung. Normalen brauchen die Kehrwerte der Skalierung.
      const sx = m[0] * m[0] + m[1] * m[1] + m[2] * m[2] || 1, sy = m[3] * m[3] + m[4] * m[4] + m[5] * m[5] || 1, sz = m[6] * m[6] + m[7] * m[7] + m[8] * m[8] || 1, col = color(c), other = inner === undefined ? null : color(inner);
      for (let i = 0; i < s.count; i++) {
        const j = i * 3, o = (v + i) * 3, x = s.p[j], y = s.p[j + 1], z = s.p[j + 2];
        pos[o] = m[0] * x + m[3] * y + m[6] * z + m[9]; pos[o + 1] = m[1] * x + m[4] * y + m[7] * z + m[10]; pos[o + 2] = m[2] * x + m[5] * y + m[8] * z + m[11];
        for (const [from, to] of [[s.n, normal], [s.edge, edge]]) {
          const a = from[j] / sx, b = from[j + 1] / sy, e = from[j + 2] / sz, X = m[0] * a + m[3] * b + m[6] * e, Y = m[1] * a + m[4] * b + m[7] * e, Z = m[2] * a + m[5] * b + m[8] * e, l = Math.sqrt(X * X + Y * Y + Z * Z) || 1;
          to[o] = X / l; to[o + 1] = Y / l; to[o + 2] = Z / l;
        }
        const q = other && s.n[j + 2] < -.5 ? other : col; tint[o] = q[0]; tint[o + 1] = q[1]; tint[o + 2] = q[2]; width[v + i] = w;
      }
      for (let i = 0; i < s.index.length; i++) { index[k++] = v + s.index[i]; if (w) lines[used++] = v + s.index[i]; }
      v += s.count;
    }
    const geo = (nrm, idx) => { const g = new T.BufferGeometry(); g.setAttribute('position', at); g.setAttribute('normal', new T.BufferAttribute(nrm, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); return g; };
    const at = new T.BufferAttribute(pos, 3), fill = geo(normal, index); fill.setAttribute('tint', new T.BufferAttribute(tint, 3));
    const out = { fill: new T.Mesh(fill, batched.paint()), ink: null };
    if (used) { const g = geo(edge, lines.slice(0, used)); g.setAttribute('lineWidth', new T.BufferAttribute(width, 1)); out.ink = new T.Mesh(g, batched.ink()); }
    this.parts.length = 0; return out;
  }
}

// Stift mit eigenem Koordinatensystem. m sind drei Achsen und die Verschiebung.
export class Pen {
  constructor(batch, m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]) { this.batch = batch; this.m = m; }
  into(batch) { return new Pen(batch, this.m); }
  place(x, y, z, rx, ry, rz, sx, sy, sz) { // erst skalieren, dann um x, z, y drehen, dann verschieben
    const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz), m = this.m;
    // R = Ry * Rz * Rx
    const r = [c * e, f, -d * e, -c * f * a + d * b, e * a, d * f * a + c * b, c * f * b + d * a, -e * b, -d * f * b + c * a], s = [sx, sy, sz], out = new Array(12);
    for (let k = 0; k < 3; k++) { const X = r[k * 3] * s[k], Y = r[k * 3 + 1] * s[k], Z = r[k * 3 + 2] * s[k]; for (let i = 0; i < 3; i++) out[k * 3 + i] = m[i] * X + m[3 + i] * Y + m[6 + i] * Z; }
    for (let i = 0; i < 3; i++) out[9 + i] = m[i] * x + m[3 + i] * y + m[6 + i] * z + m[9 + i];
    return out;
  }
  at(x, y, z, ry = 0, s = 1, rx = 0, rz = 0) { return new Pen(this.batch, this.place(x, y, z, rx, ry, rz, s, s, s)); }
  // Alle Teile nennen ihre Mitte. w, h, d sind volle Maße.
  box(c, x, y, z, w, h, d, line = 0, ry = 0, rx = 0, rz = 0) { this.batch.push(shape('box', () => new T.BoxGeometry(1, 1, 1)), this.place(x, y, z, rx, ry, rz, w, h, d), c, line); return this; }
  // Kasten von Unterkante bis Oberkante
  slab(c, x, z, w, d, y0, y1, line = 0) { return this.box(c, x, (y0 + y1) / 2, z, w, y1 - y0, d, line); }
  cyl(c, x, y, z, r, h, line = 0, o = {}) { const n = o.n ?? 10, k = o.top ?? 1; this.batch.push(shape('cyl' + n + '/' + k, () => new T.CylinderGeometry(k, 1, 1, n)), this.place(x, y, z, o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, r, h, o.rd ?? r), c, line); return this; }
  cone(c, x, y, z, r, h, line = 0, n = 8, ry = 0) { this.batch.push(shape('cone' + n, () => new T.ConeGeometry(1, 1, n)), this.place(x, y, z, 0, ry, 0, r, h, r), c, line); return this; }
  orb(c, x, y, z, w, h = w, d = w, line = 0, ry = 0) { this.batch.push(shape('orb', () => new T.SphereGeometry(1, 9, 6)), this.place(x, y, z, 0, ry, 0, w, h, d), c, line); return this; }
  gem(c, x, y, z, w, h = w, d = w, line = 0, ry = 0, rx = 0) { this.batch.push(shape('gem', () => new T.IcosahedronGeometry(1, 0)), this.place(x, y, z, rx, ry, 0, w, h, d), c, line); return this; }
  ring(c, x, y, z, r, t, line = 0, rx = 0, ry = 0) { this.batch.push(shape('ring' + Math.round(t / r * 50), () => new T.TorusGeometry(1, t / r, 6, 20)), this.place(x, y, z, rx, ry, 0, r, r, r), c, line); return this; }
  rod(c, a, b, r, line = 0, n = 6) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], flat = Math.hypot(dx, dz), l = Math.hypot(flat, dy);
    this.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(dx, dz), 1, Math.atan2(flat, dy)).cyl(c, 0, 0, 0, r, l, line, { n }); return this;
  }
  // Eigene Form, einmalig. inner: andere Farbe für die Rückseite (Tapete)
  form(geometry, c, x = 0, y = 0, z = 0, ry = 0, line = 0, inner) { this.batch.push(prepare(geometry), this.place(x, y, z, 0, ry, 0, 1, 1, 1), c, line, inner); return this; }
  // Flächen aus Eckpunkten, gegen den Uhrzeigersinn von außen gesehen
  faces(c, list, line = 0) {
    const a = []; for (const f of list) for (let i = 2; i < f.length; i++) a.push(...f[0], ...f[i - 1], ...f[i]);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return this.form(g, c, 0, 0, 0, 0, line);
  }
}
