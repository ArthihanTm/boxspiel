// Kleine Geometrie für Battle Royale: Umriss der Map, Drehung von Körpern, Raster zum schnellen Suchen.

// Liegt (x, z) im Polygon? Gerade-Ungerade-Regel, Richtung egal.
export function inPolygon(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// Nächster Punkt auf dem Rand und Abstand dorthin
export function nearestEdge(poly, x, z) {
  let best = { d: Infinity, x: 0, z: 0, nx: 0, nz: 0 };
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i], ex = bx - ax, ez = bz - az, l = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l)), px = ax + ex * t, pz = az + ez * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) { const n = Math.sqrt(l); best = { d, x: px, z: pz, nx: -ez / n, nz: ex / n }; }
  }
  // Normale nach innen drehen: ein Stück daneben muss im Polygon liegen
  if (!inPolygon(poly, best.x + best.nx * .05, best.z + best.nz * .05)) { best.nx = -best.nx; best.nz = -best.nz; }
  return best;
}

// Punkt in den Umriss zurückholen, mindestens margin vom Rand entfernt
export function clampPolygon(poly, x, z, margin = 0) {
  const inside = inPolygon(poly, x, z), e = nearestEdge(poly, x, z);
  if (inside && e.d >= margin) return { x, z };
  return { x: e.x + e.nx * margin, z: e.z + e.nz * margin };
}

// Drehung um y: lokal +z zeigt nach (sin rot, cos rot), lokal +x nach (cos rot, -sin rot)
export const toLocal = (b, x, z) => {
  const dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot ?? 0), s = Math.sin(b.rot ?? 0);
  return [dx * c - dz * s, dx * s + dz * c];
};
export const toWorld = (b, lx, lz) => {
  const c = Math.cos(b.rot ?? 0), s = Math.sin(b.rot ?? 0);
  return [b.x + lx * c + lz * s, b.z - lx * s + lz * c];
};
// Umgebendes Rechteck eines gedrehten Quaders in Weltkoordinaten
export function extent(b) {
  if (b.r !== undefined) return [b.x - b.r, b.z - b.r, b.x + b.r, b.z + b.r];
  const hw = b.w / 2, hd = b.d / 2, c = Math.abs(Math.cos(b.rot ?? 0)), s = Math.abs(Math.sin(b.rot ?? 0)), ex = hw * c + hd * s, ez = hw * s + hd * c;
  return [b.x - ex, b.z - ez, b.x + ex, b.z + ez];
}

// Raster: jede Zelle kennt die Körper, die sie berühren
export function spatialGrid(size, cell, items) {
  const n = Math.ceil(size / cell), half = n * cell / 2, cells = Array.from({ length: n * n }, () => []);
  const index = v => Math.max(0, Math.min(n - 1, Math.floor((v + half) / cell)));
  items.forEach((it, k) => {
    const [x0, z0, x1, z1] = extent(it);
    for (let i = index(x0); i <= index(x1); i++) for (let j = index(z0); j <= index(z1); j++) cells[j * n + i].push(k);
  });
  const empty = [];
  return {
    at: (x, z) => (Math.abs(x) < half && Math.abs(z) < half ? cells[index(z) * n + index(x)] : empty),
    // Alle Körper im Umkreis r, jeder höchstens einmal
    near(x, z, r, out = new Set()) {
      out.clear();
      for (let i = index(x - r); i <= index(x + r); i++) for (let j = index(z - r); j <= index(z + r); j++) for (const k of cells[j * n + i]) out.add(k);
      return out;
    },
  };
}
