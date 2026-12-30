// Prime Cut: die 13 Orte, Truhen, Deckung und letzten Kreise. Ohne Three.js, läuft auch auf dem Server.
// Rohbau: große Formen stimmen, Einzelheiten kommen Ort für Ort. Das Gelände steht in land.js, der Baukasten in build.js.
import { ROADS, HOOK, HEART, BUCKLE, EYE, STATION, GLOVE, NOSTRILS, WATER, canyon, heightAt, coast, body, shoal, roadGap, cutAt, terrace, noise, inside } from './prime-land.js';
import { MAP, VIEW, rings, PI, Q, TAU, rng, pick, spin, calm, box, cylinder, node, chest, poi, prop, block, drum, mound, deck, slope, tube, pad, plaza, taken, feet, homes, house, site, apart, corners, level, late, wished, bodies, solid, finish } from './prime-build.js';
export { MAP, VIEW, groundAt, ceiling, pushOut, solid, blocked } from './prime-build.js';

const STEEL = 0xc3cdeb, DARK = 0x8a97c4, BONE = 0xfff0d2, GOLD = 0xffc845, RED = 0xcf1b38, WOOD = 0xb67f4c, PAPER = 0xfff6e3, INK = 0x2a1157, FLESH = 0xe85a78, FAT = 0xfff4dc;
const OFFICE = ['desk', 'desk', 'shelf', 'sofa'], SHOP = ['counter', 'shelf', 'shelf', 'crate'], HALL = ['crate', 'machine', 'barrel', 'crate', 'shelf'], HOME = ['table', 'sofa', 'shelf', 'bed', 'fridge'], WARD = ['bed', 'bed', 'shelf', 'desk'];
const flat = { roof: 'flat', shift: 0 }, look = (x, z, [a, b]) => Math.atan2(a - x, b - z), roofOf = b => b.base + b.floors * b.stock;
const local = (b, x, z) => { const c = Math.cos(b.rot), s = Math.sin(b.rot), u = x - b.x, v = z - b.z; return [u * c - v * s, u * s + v * c]; };
// Planke zwischen zwei Dächern, hinten, wo keine Treppe hochkommt. Beide Häuser brauchen dort bare.
function gangway(a, b, w = 2.2) {
  const end = (o, p) => { const s = local(o, p.x, p.z)[0] > 0 ? 1 : -1, k = -o.d / 2 + 1.7; node(...spin(o, s * (o.w / 2 - 1), k), roofOf(o)); node(...spin(o, 0, k), roofOf(o)); return spin(o, s * (o.w / 2 - .25), k); };
  const [x, z] = end(a, b), [u, v] = end(b, a), y = roofOf(a); if (Math.abs(y - roofOf(b)) > .05) return slope(x, z, y, u, v, roofOf(b), w);
  deck((x + u) / 2, (z + v) / 2, w, Math.hypot(u - x, v - z), y + .04, Math.atan2(u - x, v - z), WOOD, { rails: [1, 3], thick: .24 }); for (const t of [.05, .35, .65, .95]) node(x + (u - x) * t, z + (v - z) * t, y + .04);
}
// Hohler Klotz mit Eingang: Goldzahn, Waggon. open: Seiten mit Durchgang
function hollow(x, z, w, d, h, rot, c, { open = [2], y = heightAt(x, z), tier = 0, mat = 'stone', gap = 2 } = {}) {
  const o = { x, z, rot }, T = .45, side = (s, a, len) => { const front = s % 2 === 0, k = s < 2 ? 1 : -1, off = (front ? d : w) / 2 - T / 2; block(...spin(o, front ? a : k * off, front ? k * off : a), front ? len : T, front ? T : len, h, c, { rot, y, mat }); };
  for (let s = 0; s < 4; s++) { const L = s % 2 === 0 ? w : d - 2 * T; if (!open.includes(s)) side(s, 0, L); else { const len = (L - gap) / 2; if (len > .1) for (const k of [-1, 1]) side(s, k * (gap + len) / 2, len); const front = s % 2 === 0, k = s < 2 ? 1 : -1, off = front ? d / 2 : w / 2; for (const e of [-1.2, 1.4]) node(...spin(o, front ? 0 : k * (off + e), front ? k * (off + e) : 0), e < 0 ? y : null); } }
  deck(x, z, w, d, y + h + .3, rot, c, { thick: .3, mat }); node(x, z, y); if (tier) chest(...spin(o, open.includes(1) || open.includes(3) ? 0 : 0, open.includes(0) ? -d / 2 + 1.2 : d / 2 - 1.2), tier, y, rot);
}
// Boxring: Podest, vier Pfosten, drei Seile je Seite. In zwei Ecken ist offen.
function boxring(x, z, s, rot, y) {
  const o = { x, z, rot }, top = y + 1.2; block(x, z, s, s, 1.2, 0x5a3a8a, { rot, y, mat: 'wood' }); feet.push([x, z, s + 5, s + 5, rot, y, 6]); rings.push([x, z, s, rot, y]);
  for (const [a, b, c] of [[-1, -1, RED], [1, 1, 0x4f8fe0], [-1, 1, PAPER], [1, -1, PAPER]]) drum(...spin(o, a * (s / 2 - .5), b * (s / 2 - .5)), .28, 3.1, c, { y: top, mat: 'metal' });
  for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) { const cut = k % 2 ? 2.8 : 0, len = s - 1.4 - cut, a = (k < 2 ? -1 : 1) * cut / 2, front = k % 2 === 0, off = (k < 2 ? 1 : -1) * (s / 2 - .5), [u, v] = spin(o, front ? a : off, front ? off : a); box(u, v, front ? len : .14, front ? .14 : len, top + .55 + i * .75, top + .69 + i * .75, rot); VIEW.props.push({ kind: 'rope', x: u, z: v, y: top + .55 + i * .75, rot: rot + (front ? 0 : Q), w: len, d: .14, h: .14, c: [RED, PAPER, 0x4f8fe0][i], mat: 'grass', tone: 0 }); }
  for (const k of [-1, 1]) { const [u, v] = spin(o, k * (s / 2 + 3.3), k * (s / 2 - 2.1)), [p, q] = spin(o, k * (s / 2 - .1), k * (s / 2 - 2.1)); slope(u, v, y, p, q, top, 2.1); node(...spin(o, k * (s / 2 - 2), k * (s / 2 - 2.1)), top); }
  node(x, z, top); taken.push([x, z, s * .8]); return top;
}
// Wachturm: Rampe aufs erste Deck, zweite aufs Dach
function tower(x, z, rot) {
  const e = plaza(x, z, 12, 16, rot), o = { x, z, rot }, y1 = e + 3.4, y2 = e + 6.8; taken.push([x, z, 9]); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(...spin(o, a * 2.7, c * 2.7), .4, .4, e - .5, y2, rot);
  box(x, z, 6, 6, y1 - .25, y1, rot, true); box(...spin(o, 1.1, 0), 3.8, 6, y2 - .25, y2, rot, true); box(...spin(o, -1.7, 2.4), 2.6, 1.2, y2 - .25, y2, rot, true);
  const r = (lx, lz, w, d, y, h, t) => MAP.ramps.push({ x: spin(o, lx, lz)[0], z: spin(o, lx, lz)[1], w, d, y, h, rot: rot + t }); r(1.6, 5.7, 2.4, 5.4, e, y1, PI); r(-1.9, -.4, 1.8, 4.8, y1, y2, 0); VIEW.props.push({ kind: 'watch', x, z, y: e, rot, w: 6, d: 6, h: 6.8, tone: 0 });
  for (const [a, b, y] of [[1.6, 9.4, null], [1.6, 2.2, y1], [.6, -2, y1], [-1.5, -2.6, y1], [-1.9, 2.5, y2], [.6, 2, y2], [1.4, 0, y2]]) node(...spin(o, a, b), y); chest(...spin(o, 1.6, -1.6), 2, y2, rot); chest(...spin(o, 1.9, -.2), 1, y1, rot);
}
const camp = (x, z, tier = 1) => { prop('fire', x, z); prop('logs', x + 4, z + 3, { rot: .8, size: [4.4, 1.2, 1.2] }); prop('crate', x - 4, z + 2.4, { size: [2.2, 2.2, 1.8] }); prop('barrel', x - 3, z - 3.6); chest(x + 2.4, z - 3, tier); taken.push([x, z, 5]); };

// --- 1. Chop Town: Marktstadt am Fleischerhaken ---
{
  poi('chop', 'Chop Town', ...HOOK, 54, 3); const [X, Z] = HOOK, P = plaza(X, Z, 40, 40, 0, 22.5, 12), G = 20; plaza(X, Z, 3, 3, 0, P + 9.2, 13); // der Haken zieht das Fleisch zu einem Buckel hoch: höchster Punkt der Insel
  // Der Haken steckt im Buckel: Spitze und Schaft versperren die Mitte
  const h = (lx, y, lz) => { const [a, b] = spin({ x: X, z: Z, rot: .5 }, lx, lz); return [a, P + y, b]; }; let steel = t => (t < .1 ? .25 + t * 20 : 2.35);
  tube(STEEL, [[-13, 13, 0], [-15.5, 5.5, 0], [-11, -3, 0], [-2, -6.5, 0], [7.5, -3, 0], [11, 6, 0], [8, 17, 0], [1.5, 27, 0], [0, 38, 0], [0, 54, 0]].map(a => h(...a)), steel, { line: 3.4, mat: 'metal' });
  VIEW.props.push({ kind: 'chain', x: X, z: Z, y: P, rot: .5, w: 0, d: 0, h: 60, tone: 0 }); taken.push([X, Z, 13]);
  const ring = [[34, 'CHOP SHOP', 'shop'], [62, 'BUTCHER', 'brick'], [95, 'OFFAL GOOD', 'western'], [146, 'PRIME INN', 'tower'], [205, 'BEEF & CO', 'shop'], [232, 'TENDER', 'brick'], [262, 'NICE CUTS', 'shop'], [292, 'SALOIN', 'western'], [345, 'BONE BANK', 'brick']].map(([deg, sign, style], i) => {
    const a = deg / 180 * PI, R = 41, x = X + Math.cos(a) * R, z = Z + Math.sin(a) * R, lone = [146, 205, 345].includes(deg), w = [13, 13, 13, 12, 14, 13, 13, 13, 13][i], d = [11, 11, 11, 12, 11, 11, 11, 11, 11][i], rot = look(x, z, HOOK); terrace(x, z, w + 1.5, d + 1.5, rot, G, 9);
    return house({ x, z, rot, w, d, y: G, ...flat, floors: lone ? 1 + i % 3 : 2, climb: true, style, sign, tone: i, bare: lone ? [] : [1, 3], wide: i % 3 ? [] : [0], stuff: i % 2 ? SHOP : HALL, tier: 2, loot: 1, ...(sign === 'PRIME INN' ? { floors: 3, climb: false, top: 24, stuff: HOME } : {}) });
  });
  gangway(ring[0], ring[1]); gangway(ring[1], ring[2]); gangway(ring[5], ring[6]); gangway(ring[6], ring[7]);
  // Marktstände rund um den Haken
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .15, R = 19.5 + i % 2 * 3; if ([.02, 1, 2.05, 3.1, 5.6].some(q => Math.abs(q - a) < .16)) continue; const x = X + Math.cos(a) * R, z = Z + Math.sin(a) * R; if (i % 3) prop('stand', x, z, { y: P, rot: -a + Q, size: [3.4, 2, 2.6] }); else block(x, z, 3.6, 1.8, 1.25, 0xc98a54, { y: P, rot: -a + Q, mat: 'wood' }); }
  for (const [a, t] of [[.6, 3], [2.5, 2], [4.2, 3]]) chest(X + Math.cos(a) * 15, Z + Math.sin(a) * 15, t, P);
  for (const [x, z, w, d, style, floors, sign, y] of [[-152, -36, 11, 10, 'western', 1, undefined, 13], [-150, -92, 12, 10, 'shop', 2, 'LEFTOVERS', 14], [-140, -17, 10, 10, 'shop', 1]]) house({ x, z, w, d, ...(y ? { y: terrace(x, z, w + 1.5, d + 1.5, look(x, z, HOOK), y) } : {}), ...flat, style, floors, sign, climb: floors > 1, rot: look(x, z, HOOK), stuff: pick([HOME, SHOP]), loot: 1 });
  // Hackbeil im Klotz
  { const x = -122, z = -88, y = plaza(x, z, 6, 6); drum(x, z, 3.4, 1.9, 0xc98a54, { y, mat: 'wood' }); prop('cleaver', x, z, { y: y + 1.9, rot: .5, size: [9, .8, 8] }); chest(x + 5, z + 3, 2); }
}
// --- 2. The Rib Cage: Gefängnis in der Schlucht unter den Rippen ---
{
  poi('ribs', 'The Rib Cage', 28, canyon(28), 56, 3); const F = 4.6;
  for (let i = 0; i < 9; i++) { const x = -42 + i * 17.5, c = canyon(x), R = 24 - Math.abs(i - 4) * .8; tube(BONE, Array.from({ length: 13 }, (_, k) => { const a = -.2 + k / 12 * (PI + .4); return [x + Math.sin(a) * 3.5, 7 + Math.sin(a) * R * .9, c + Math.cos(a) * R]; }), t => 1.3 + .7 * Math.sin(t * PI), { line: 3 }); }
  // Zellen abwechselnd in beiden Wänden
  [['HOLE', -30, 1], ['CELL 13', -12, -1], [null, 14, 1], ['WARDEN', 26, -1], ['PAROLE', 48, 1], [null, 58, -1], ['YARD', 80, 1], [null, 92, -1]].forEach(([sign, x, s], i) => { const z = canyon(x) + s * 13.5; terrace(x, z, 11.5, 9, 0, F, 8); house({ x, z, w: 11, d: 8, y: F, ...flat, style: 'factory', sign, rot: s > 0 ? PI : 0, doors: [0, i % 2 ? 1 : 3], stuff: ['bed', 'stool', 'shelf'], tier: sign === 'HOLE' ? 3 : 2, tone: i, glass: .7 }); });
  // Quermauern: keine Schusslinie reicht weiter als bis zur nächsten
  for (let i = 0; i < 9; i++) { const x = -38 + i * 16, c = canyon(x), k = i % 2 ? 1 : -1; block(x, c + k * 3.6, .7, 6.4, 3.6, 0x7f86ad, { y: F, mat: 'metal' }); if (i % 2) prop('crate', x + 5, c - k * 5.4, { y: F, size: [2.4, 2.4, 1.9], rot: i }); else prop('container', x + 6, c - k * 4, { y: F, rot: .5 * k + Q, tone: i % 5 }); }
  for (const [x, t] of [[-22, 1], [34, 3], [66, 2], [104, 1]]) chest(x, canyon(x) - 2, t, F);
  // Laufstege von Rand zu Rand
  for (const x of [3, 68]) { const c = canyon(x), y = 13, L = 46; for (const s of [-1, 1]) { plaza(x, c + s * (L / 2 + 2), 5, 3, 0, y, 7); node(x, c + s * (L / 2 + 2.5), null); } deck(x, c, 3, L, y + .06, 0, DARK, { rails: [1, 3], mat: 'metal' }); for (let k = -4; k <= 4; k++) node(x, c + k * (L / 8 - .1), y + .06); chest(x, c, 2, y + .06, Q); }
  // Tore an beiden Enden
  for (const x of [-56, 112]) { const c = canyon(x); for (const s of [-1, 1]) block(x, c + s * 9.5, 4, 4, 13, 0x6d74a6, { y: heightAt(x, c), mat: 'metal' }); prop('block', x, c, { y: heightAt(x, c) + 9.6, size: [1.6, 23, 3], c: 0x3a3158, mat: 'metal' }); }
  tower(34, 3, 0);
}
// --- 3. Heartbreak Hotel: Grube mit dem schlagenden Herz ---
{
  poi('heart', 'Heartbreak Hotel', ...HEART, 48, 3); const [X, Z] = HEART, P = plaza(X, Z, 26, 26, 0, 6.2, 8), o = { x: X, z: Z, rot: .35 }; taken.push([X, Z, 9]);
  cylinder(X, Z, 6, P - 1, P + 5); for (const s of [-1, 1]) cylinder(...spin(o, s * 5.2, 0), 7.6, P + 5, P + 21); cylinder(X, Z, 8.4, P + 3.6, P + 16); VIEW.props.push({ kind: 'heart', x: X, z: Z, y: P, rot: .35, w: 14, d: 8, h: 22, tone: 0, round: true });
  // Ringbalkon um das Herz, Adern führen vom Grubenrand hinauf
  const R = 14.6, top = P + 5.8, W = 2 * R * Math.tan(PI / 8) + .2; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; deck(X + Math.sin(a) * R, Z + Math.cos(a) * R, W, 3.4, top + (i % 2) * .01, a, 0xb84a6a, { rails: [1, 4, 6].includes(i) ? [0] : [], mat: 'wood' }); node(X + Math.sin(a) * R, Z + Math.cos(a) * R, top); const b = a + PI / 8; node(X + Math.sin(b) * R, Z + Math.cos(b) * R, top); drum(X + Math.sin(b) * (R + 1), Z + Math.cos(b) * (R + 1), .3, 5.6, 0x7a2a4a, { y: P, mat: 'wood' }); }
  [[0, 0x4f8fe0], [3, 0xff6a7a], [5, 0xff6a7a]].forEach(([i, c]) => { const a = i / 8 * TAU, s = Math.sin(a), k = Math.cos(a), r1 = 34, x = X + s * r1, z = Z + k * r1, y = plaza(x, z, 3, 3, a, heightAt(x, z), 5); slope(x, z, y, X + s * (R + 1.5), Z + k * (R + 1.5), top, 3.2, c, 'stone'); });
  chest(X + Math.sin(2 * TAU / 8) * R, Z, 3, top); chest(X, Z - R, 3, top); chest(X + Math.sin(7 * TAU / 8) * R, Z + Math.cos(7 * TAU / 8) * R, 2, top);
  for (const [a, R, w, floors, sign] of [[-4, 44, 13, 3, 'HEARTBREAK'], [66, 45, 13, 2, null], [92, 44, 14, 3, 'HOTEL'], [118, 45, 13, 2, null], [146, 41, 11, 2, 'BYPASS']]) { const x = X + Math.cos(a / 180 * PI) * R, z = Z + Math.sin(a / 180 * PI) * R; house({ x, z, rot: look(x, z, HEART), w, d: 10, ...(sign === 'HEARTBREAK' ? { y: terrace(x, z, 14.5, 11.5, look(x, z, HEART), 10) } : {}), ...flat, floors, climb: true, split: floors > 2, style: 'hotel', sign, stuff: HOME, tier: 2, loot: 1 }); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .6; block(X + Math.cos(a) * 21, Z + Math.sin(a) * 21, 3.4, 1.1, 1.3, 0xff9ccb, { y: P, rot: -a + Q, mat: 'grass' }); } chest(X + 19, Z + 5, 2, P); chest(X - 17, Z - 8, 1, P);
}
// --- 4. Molar Marina: Hafen im offenen Maul ---
{
  poi('molar', 'Molar Marina', -212, -12, 40, 2);
  for (const [x, z, a, s] of [[-203, -22, 1, 1], [-215, -9, 1, 1.05], [-238, 13, 1, .9], [-222, -35, -.6, 1.1], [-237, -29, -.6, 1], [-251, -21, -.7, .95], [-264, -11, -.7, .8]]) prop('molar', x, z, { rot: a, size: [7 * s, 6 * s, 8 * s], y: Math.max(1.2, heightAt(x, z) - .4), mat: 'stone' });
  hollow(-226, 3, 7, 6.4, 6.4, 1, GOLD, { open: [2], y: plaza(-226, 3, 6, 5, 1), tier: 3, mat: 'metal' });
  slope(-270, 9, 1.6, -211, -21, 7, 9, 0xff5f7e, 'grass'); chest(-240, -6, 2, 4.5);
  house({ x: -169, z: -28, rot: -1.2, w: 13, d: 11, ...flat, floors: 2, climb: true, style: 'shop', sign: 'FLOSS & BOSS', stuff: SHOP, tier: 2, loot: 3 }); house({ x: -205, z: -48, rot: -.5, w: 11, d: 9.5, ...flat, style: 'warehouse', stuff: HALL, tier: 2, wide: [0] }); house({ x: -231, z: 22, rot: 2.4, w: 9.5, d: 8, style: 'hut', stuff: ['crate', 'barrel'], sign: 'BAIT', pitch: 2.6 });
  for (const [x, z, a] of [[-258, 6, 2], [-244, -10, 1.2], [-216, 24, 1]]) if (inside(x, z)) prop('boat', x, z, { y: Math.max(1.4, heightAt(x, z)), rot: a, size: [2.4, 6, 1.4] });
  chest(-212, 14, 2); chest(-196, -34, 1); chest(-190, -14, 1); chest(-226, -20, 2); chest(-247, 20, 1); chest(-180, -38, 1); chest(-206, -36, 2); block(-210, 6, 4.4, 1.6, 1.9, WOOD, { rot: 1, mat: 'wood' });
}
// --- 5. Snout Spa: heiße Quellen in den Nasenlöchern ---
{
  poi('spa', 'Snout Spa', -260, -52, 38, 2);
  for (const [x, z, r] of NOSTRILS) { pad(x, z, 1.8, 21, 'geyser'); VIEW.props.push({ kind: 'pool', x, z, y: heightAt(x, z), rot: 0, w: r, d: r, h: .1, tone: 0, round: true }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + r; if (i % 3 === 1) continue; mound(x + Math.cos(a) * (r + 2.6), z + Math.sin(a) * (r + 2.6), 1.7, 1.5 + i % 2, 0xc9607a); } chest(x + r * .7, z - 2, 2); }
  house({ x: -243, z: -84, rot: -.5, w: 15, d: 11, ...flat, floors: 2, climb: true, style: 'hotel', sign: 'SNOUT SPA', stuff: ['sofa', 'sofa', 'table', 'shelf'], tier: 2, loot: 2 }); house({ x: -251, z: -31, rot: 2.6, w: 10, d: 9.5, style: 'cabin', sign: 'SAUNA', stuff: ['bench', 'logs', 'barrel'], pitch: 3 }); house({ x: -276, z: -22, rot: 1.1, w: 9.5, d: 8.5, style: 'hut', stuff: ['table', 'sofa'], pitch: 2.8 });
  tube(GOLD, Array.from({ length: 17 }, (_, i) => { const a = i / 16 * TAU, y = heightAt(-280, -38); return [-283 + Math.sin(a) * 3.4, y + 3 + Math.cos(a) * 8.4, -38 + Math.sin(a) * 7.6]; }), 1.25, { mat: 'metal' }); chest(-281, -31, 2); for (const [x, z, t] of [[-236, -66, 1], [-262, -72, 2], [-266, -26, 1], [-230, -42, 2], [-282, -14, 1], [-228, -92, 1]]) chest(x, z, t);
}
// Auge, Hörner und Stirn
{
  prop('eye', EYE[0], EYE[1], { size: [7.5, 4.2], y: heightAt(...EYE), rot: .2, mat: 'grass' }); chest(EYE[0] + 9.6, EYE[1] + 3, 2); chest(EYE[0] - 7, EYE[1] - 7, 1);
  for (const [b, m, e] of [[[-204, 5, -110], [-240, 26, -146], [-214, 52, -196]], [[-178, 5, -112], [-166, 28, -158], [-120, 46, -190]]]) tube(0xf0e2c4, [b, m, e], t => 8.5 * (1 - t) ** .8 + .5, { line: 3.2 });
  house({ x: -172, z: -88, rot: .5, w: 12, d: 10, floors: 2, split: true, style: 'suburb', stuff: HOME, loot: 1 }); house({ x: -200, z: -78, rot: 2.8, w: 10, d: 9.5, style: 'cabin', stuff: HOME }); camp(-228, -104); 
}
// --- 6. Left Hook: der Boxhandschuh ---
{
  const [X, Z] = GLOVE; poi('glove', 'Left Hook', X, Z, 44, 2); const y = plaza(X, Z, 36, 22, .5, 6.6, 9);
  const t = boxring(X - 2, Z - 1, 15, .5, y); chest(X - 2, Z + 2, 3, t); { const a = plaza(-234, 176, 11, 11, .5, heightAt(-234, 176), 7), k = boxring(-234, 176, 9, .5, a); chest(-234, 176, 2, k); }
  house({ x: -190, z: 180, rot: PI + .4, w: 13, d: 10, ...flat, floors: 1, climb: true, style: 'brick', sign: 'LOCKERS', stuff: ['shelf', 'bench', 'shelf'], tier: 2, tone: 0 }); house({ x: -226, z: 143, rot: .7, w: 12, d: 10, ...flat, floors: 2, climb: true, style: 'neon', sign: 'K.O. BAR', stuff: ['counter', 'table', 'barrel'], tier: 2 });
  house({ x: -186, z: 146, rot: -.9, w: 11, d: 10, ...flat, floors: 2, style: 'shop', sign: 'TOWELS', stuff: SHOP });
  for (const [x, z] of [[-198, 170], [-222, 160], [-200, 146], [-190, 164], [-212, 142]]) { drum(x, z, 1, 2.6, RED, { mat: 'grass' }); drum(x + 2.2, z + 1.4, 1, 2.6, 0xe2364a, { mat: 'grass' }); } chest(-190, 124, 1); for (const [x, z, t] of [[-244, 158, 2], [-232, 170, 1], [-196, 190, 2], [-176, 172, 2], [-168, 158, 1], [-212, 134, 1], [-176, 118, 2], [-150, 100, 1], [-122, 110, 1], [-236, 148, 1]]) chest(x, z, t);
  // Bandage: Gym und Saftbar am Handgelenk
  house({ x: -130, z: 125, rot: -2.4, w: 13, d: 11, ...flat, floors: 2, climb: true, style: 'brick', sign: 'GYM', stuff: ['bench', 'machine', 'shelf'], tier: 2 }); house({ x: -146, z: 82, rot: 1.6, w: 11, d: 9.5, ...flat, style: 'shop', sign: 'JAB BAR', stuff: SHOP }); house({ x: -112, z: 92, rot: -1.7, w: 10, d: 9.5, style: 'suburb', stuff: HOME }); camp(-160, 112);
}
// --- 7. St. Shank's: Krankenhaus im Gipsbein ---
{
  poi('shank', "St. Shank's", -44, 142, 48, 2);
  house({ x: -59, z: 116, rot: Q, w: 25, d: 14, ...flat, floors: 3, climb: true, split: true, style: 'hotel', sign: "ST. SHANK'S", stuff: WARD, tier: 2, loot: 2, tone: 1, doors: [0, 1, 2, 3] }); house({ x: -24, z: 118, rot: -Q, w: 13, d: 11, ...flat, floors: 2, climb: true, style: 'brick', sign: 'MORGUE', stuff: ['tomb', 'shelf', 'bed'], tier: 2 });
  house({ x: -26, z: 156, rot: -Q, w: 12, d: 10, ...flat, style: 'shop', sign: 'STITCHES', stuff: SHOP, climb: true }); house({ x: -67, z: 161, rot: Q, w: 12, d: 10, ...flat, floors: 2, style: 'brick', sign: 'X-RAY', stuff: WARD, tone: 2 }); house({ x: -74, z: 188, rot: 1.9, w: 11, d: 10, ...flat, floors: 1, style: 'shop', sign: 'CASTS', stuff: HALL, tier: 2, tone: 4 }); house({ x: -36, z: 184, rot: -2.4, w: 10, d: 9.5, ...flat, floors: 2, climb: true, style: 'tower', stuff: WARD });
  for (const [x, z, r] of [[-46, 96, .3], [-35, 172, 1.4], [-52, 172, -.5]]) prop('truck', x, z, { rot: r, tone: 0 }); for (const s of [-1, 1]) tube(WOOD, [[-52 + s * 5, 3, 199], [-52 + s * 5, 12, 194], [-52 + s * 5, 22, 189]], .75, { mat: 'wood' });
  chest(-42, 106, 1); chest(-46, 164, 2); chest(-56, 196, 2); chest(-20, 92, 1);
}
// --- 8. The Buckle: Casino auf der Gürtelschnalle ---
{
  const [X, Z] = BUCKLE; poi('buckle', 'The Buckle', X, Z, 42, 3); const P = plaza(X, Z, 42, 42, 0, 9.6, 8);
  house({ x: X, z: Z, rot: 0, w: 20, d: 16, y: P, ...flat, floors: 3, climb: true, split: true, style: 'neon', sign: 'CASINO', wide: [0], doors: [1, 2, 3], stuff: ['table', 'counter', 'machine', 'sofa'], tier: 3, loot: 2, tone: 0 });
  // Goldener Rand mit vier Lücken, dazwischen Chipstapel
  for (let i = 0; i < 24; i++) { if ([1, 7, 13, 19].includes(i)) continue; const a = i / 24 * TAU; block(X + Math.sin(a) * 28.5, Z + Math.cos(a) * 28.5, 7.6, 1.6, 1.35, GOLD, { y: P, rot: a, mat: 'metal' }); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .3, R = 17.5 + i % 3 * 2.6; drum(X + Math.sin(a) * R, Z + Math.cos(a) * R, 1.7, 1.3 + i % 3 * .7, [RED, 0x2a9d8f, INK][i % 3], { y: P, mat: 'stone' }); }
  for (const [a, t] of [[.9, 3], [2.4, 2], [4, 3], [5.5, 2]]) chest(X + Math.sin(a) * 25, Z + Math.cos(a) * 25, t, P);
  for (const [x, z, w, d, style, floors, sign, rot] of [[22, 40, 11, 10, 'neon', 2, 'PAWN', 1.2], [-6, 40, 11, 10, 'brick', 2, 'LOANS', .4], [40, 30, 10, 9.5, 'shop', 1, 'BETS', .9], [102, 28, 11, 10, 'tower', 3, null, -.6]]) house({ x, z, w, d, ...flat, style, floors, sign, rot, climb: floors > 1, stuff: pick([OFFICE, SHOP]), tier: 2 }); camp(4, 78); chest(30, 84, 1);
}
// --- 9. Low Blow: Budenstadt in den Falten der Boxershorts ---
{
  poi('shorts', 'Low Blow', 178, 28, 46, 2);
  for (const [x, z, w, d, floors, style, sign, rot] of [[136, 4, 10, 9.5, 1, 'hut', null, .3], [158, 2, 11, 10, 2, 'western', 'KNICKERS', .2], [182, 8, 10, 9.5, 1, 'cabin', null, -.3], [228, 14, 11, 10, 2, 'western', 'SEWING', -1.2], [138, 40, 11, 10, 2, 'cabin', null, 2.9], [160, 40, 10, 9.5, 1, 'hut', 'BUTTONS', PI], [184, 46, 12, 10, 2, 'western', 'LOW BLOW', 2.8], [226, 44, 10, 9.5, 1, 'hut', null, -1.6], [150, 76, 10, 9.5, 1, 'cabin', null, .3]]) house({ x, z, w, d, floors, style, sign, rot, roof: style === 'western' ? 'flat' : 'gable', climb: style === 'western', shift: 0, stuff: pick([HOME, HALL]), tier: floors, loot: 1, pitch: 2.8 });
  // Stoffdächer über den Gräben
  for (const [x, z, r] of [[172, 24, .2], [196, 14, -.2], [148, 22, .1]]) { const y = heightAt(x, z) + 4.4; prop('block', x, z, { y: y, size: [9, 6, .25], c: 0x4f8fe0, rot: r, mat: 'grass' }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const [u, v] = spin({ x, z, rot: r }, a * 4.1, b * 2.7), g = heightAt(u, v); drum(u, v, .2, y - g, WOOD, { y: g, mat: 'wood' }); } chest(x, z + 1.4, x === 172 ? 3 : 1); }
  chest(212, 36, 2); chest(196, 58, 1); chest(168, 62, 1);
}
// --- 10. Fat Chance: Skipiste aus Speck ---
{
  poi('fat', 'Fat Chance', 26, -80, 46, 2); const chalet = { style: 'chalet', stuff: HOME, pitch: 4 };
  house({ x: 22, z: -68, rot: PI, w: 15, d: 11, floors: 2, ...chalet, split: true, loot: 2, tier: 2, sign: 'FAT CHANCE', shift: 0 }); house({ x: -16, z: -69, rot: PI - .2, w: 11, d: 10, floors: 2, ...chalet }); house({ x: 60, z: -69, rot: PI + .3, w: 11, d: 10, floors: 2, ...chalet, tier: 2 }); house({ x: -36, z: -105, rot: -.1, w: 10, d: 9.5, ...chalet }); house({ x: 96, z: -68, rot: PI + .2, w: 10.5, d: 10, ...chalet, sign: 'SKI HIRE' });
  // Schanze: Anlauf nach Osten, unten steht ein Trampolin
  { const x = 64, z = -95, y = plaza(x - 4, z, 6, 5, Q, heightAt(x - 4, z), 6); slope(x - 2, z, y, x + 12, z, y + 5, 4, STEEL, 'snow'); node(x + 11, z, y + 4.7); chest(x + 10.6, z, 3, y + 4.55); }
  pad(2, -80, 1.8, 18, 'trampoline'); pad(78, -80, 1.8, 18, 'trampoline'); camp(4, -66); chest(84, -101, 1); chest(40, -72, 1); chest(-30, -92, 1); chest(-22, -100, 1); chest(8, -98, 1); chest(108, -92, 2); chest(74, -60, 1);
}
// --- 11. Rump Station: Güterbahnhof ---
{
  const [X, Z] = STATION; poi('rump', 'Rump Station', X, Z - 4, 52, 3); const P = plaza(X - 4, Z, 78, 42, 0, 17, 10); taken.push([X, Z, 6]);
  house({ x: 158, z: -90, rot: 0, w: 27, d: 12, y: terrace(158, -90, 29, 14, 0, P, 9), ...flat, floors: 2, climb: true, split: true, wide: [0], doors: [1, 2, 3], style: 'brick', sign: 'RUMP STATION', stuff: ['bench', 'counter', 'shelf', 'bench'], tier: 2, loot: 2 });
  house({ x: 198, z: -86, rot: -.2, w: 13, d: 15, stock: 5, wide: [0, 2], doors: [1], style: 'warehouse', roof: 'gable', pitch: 2.6, stuff: HALL, tier: 2, loot: 3 }); house({ x: 130, z: -86, rot: .4, w: 11, d: 10, ...flat, floors: 2, climb: true, style: 'factory', sign: 'SIGNALS', stuff: OFFICE }); house({ x: 226, z: -34, rot: -1.2, w: 11, d: 10, ...flat, style: 'factory', stuff: HALL, tier: 2 }); house({ x: 148, z: -22, rot: .2, w: 11, d: 10, ...flat, floors: 2, style: 'brick', sign: 'FREIGHT', stuff: HALL });
  // Drei Züge. Jeder dritte Wagen ist offen, dort kommt man durch.
  [[-70, 0], [-56, 1], [-41, 2]].forEach(([z, k]) => { VIEW.props.push({ kind: 'track', x: X, z, y: P, rot: 0, w: 82, d: 2.6, h: .1, tone: 0 }); for (let i = 0; i < 9; i++) { const x = X - 36 + i * 9 + k * 2; if ((i + k) % 4 === 3) continue; if ((i + k * 2) % 4 === 1) hollow(x, z, 8, 3.6, 2.8, 0, [0xe8604c, 0x43b3a0, 0x9364dc][k], { open: [0, 2], y: P, mat: 'metal', gap: 2.4 }); else prop('container', x, z, { y: P, rot: Q, size: [2.8, 7.6, 2.9], tone: (i + k) % 5 }); } });
  for (const [x, z, t] of [[150, -63, 2], [186, -63, 3], [204, -49, 2], [160, -48, 2], [186, -33, 1], [214, -62, 1]]) chest(x, z, t); prop('crane', 218, -56, { y: P });
}
// --- 12. Medium Rare: Hinterbein auf dem Grill ---
{
  poi('grill', 'Medium Rare', 232, 124, 48, 3); const o = { x: 230, z: 124, rot: .443 }, T = 6.7, S = 5.6; taken.push([222, 106, 8], [238, 140, 8]);
  // Rost über der Glut: vier Bahnen längs, drei Stege quer. Durch die Lücken fällt man in die Kohle.
  for (let i = 0; i < 4; i++) { const u = (i - 1.5) * S; deck(...spin(o, u, 0), 4, 46, T, o.rot, 0x55507a, { mat: 'metal', rails: i === 0 ? [3] : i === 3 ? [1] : [] }); for (let k = -4; k <= 4; k++) node(...spin(o, u, k * 5.4), T); }
  for (const v of [-15, 0, 15]) for (let i = 0; i < 3; i++) { deck(...spin(o, (i - 1) * S, v), 2, 2.4, T + .01, o.rot, 0x55507a, { mat: 'metal' }); node(...spin(o, (i - 1) * S, v), T); }
  for (const [u, k] of [[-S / 2, -1], [S / 2, 1], [S * 1.5, -1], [-S * 1.5, 1]]) { const [x, z] = spin(o, u, k * 29), y = plaza(x, z, 5, 3, o.rot, 5.4, 6), [a, b] = spin(o, u, k * 22.9); slope(x, z, y, a, b, T, 3.6, 0x55507a, 'metal'); node(...spin(o, u, k * 31), null); }
  for (const [a, b] of [[-1.5, -20], [1.5, -20], [-1.5, 20], [1.5, 20], [0, -10], [0, 10], [-1.5, 0], [1.5, 0]]) drum(...spin(o, a * S, b), .55, T - .3, 0x3a2030, { y: 0, mat: 'metal' });
  for (const [a, b, r] of [[-1.2, -14, 1.9], [1, -6, 2.2], [-.6, 4, 2], [1.3, 12, 1.8], [-1.4, 15, 1.7], [.2, 17, 1.4]]) prop('coal', ...spin(o, a * S, b), { size: [r, 1.3 + r * .2], mat: 'stone' });
  chest(...spin(o, 0, -2), 3); chest(...spin(o, -4, 11), 3); chest(...spin(o, -1.5 * S, -7), 3, T); chest(...spin(o, 1.5 * S, 9), 2, T); chest(...spin(o, .5 * S, 19), 2, T);
  house({ x: 256, z: 98, rot: -1.2, w: 12, d: 10, ...flat, floors: 2, climb: true, style: 'brick', sign: 'WELL DONE', stuff: SHOP, tier: 2, tone: 1 }); house({ x: 192, z: 86, rot: 1, w: 11, d: 10, ...flat, floors: 2, climb: true, style: 'factory', sign: 'SAUCE', stuff: HALL, tier: 2 }); house({ x: 265, z: 131, rot: -1.2, w: 10, d: 9.5, ...flat, style: 'factory', stuff: HALL }); house({ x: 229, z: 173, rot: 2.6, w: 11, d: 10, ...flat, floors: 2, climb: true, style: 'brick', sign: 'RARE BAR', stuff: SHOP, tone: 0 }); house({ x: 236, z: 74, rot: -.6, w: 10, d: 9.5, ...flat, style: 'shop', stuff: SHOP });
  for (const [x, z, t] of [[218, 88, 2], [250, 114, 2], [262, 152, 2], [240, 166, 1], [222, 160, 2], [202, 100, 1], [270, 122, 1], [250, 84, 1]]) chest(x, z, t);
  for (const [x, z, c] of [[214, 146, RED], [272, 116, GOLD], [210, 128, 0x8a3a1a]]) { drum(x, z, 2.3, 8, c, { mat: 'stone' }); prop('drum', x, z, { y: heightAt(x, z) + 8, size: [1, 2.6], c: PAPER, mat: 'stone' }); }
}
// --- 13. Best Before: Schimmelwald im abgelaufenen Bein ---
{
  poi('mould', 'Best Before', 116, 148, 48, 2);
  for (const [x, z, w, d, floors, style, sign, rot] of [[100, 122, 11, 10, 1, 'cabin', 'BEST BEFORE', 1.4], [140, 132, 10.5, 10, 2, 'cabin', null, -1.6], [101, 154, 10, 9.5, 2, 'cabin', null, 1.2], [132, 170, 10, 9.5, 1, 'hut', 'CHEESE', -1.9], [92, 190, 10, 9.5, 1, 'hut', null, .6], [148, 100, 10.5, 9.5, 1, 'cabin', null, -.9]]) house({ x, z, w, d, floors, style, sign, rot, stuff: ['crate', 'shelf', 'table', 'barrel'], tier: 2, loot: 1, pitch: 3 });
  for (const [x, z, h, r, c] of [[110, 140, 13, 6, 0x5fae9a], [128, 152, 10, 5, 0x9364dc], [106, 172, 12, 5.5, 0xd9dc7a], [134, 114, 11, 5, 0x7fc06a], [126, 188, 9, 4.6, 0x5fae9a]]) { const y = heightAt(x, z); cylinder(x, z, 1.1, y - 1, y + h); cylinder(x, z, r * .9, y + h - 2.6, y + h + .6); VIEW.props.push({ kind: 'toadstool', x, z, y, rot: 0, w: r, d: r, h, c, tone: 0, round: true, mat: 'grass' }); taken.push([x, z, 2.5]); }
  for (const [x, z] of [[118, 124], [102, 140], [122, 164], [104, 188], [138, 148]]) pad(x, z, 1.5, 16 + rng() * 4); for (const [x, z, t] of [[112, 132, 2], [128, 142, 1], [114, 176, 3], [118, 196, 2], [90, 172, 1], [130, 94, 1], [144, 150, 1], [104, 128, 1], [84, 184, 2], [136, 180, 1], [122, 106, 1]]) chest(x, z, t);
  { const x = 84, z = 134, y = heightAt(x, z); prop('block', x, z, { size: [6, 6, 11], c: PAPER, rot: .4, mat: 'wood', y }); prop('block', x, z, { size: [6.1, 6.1, 2.4], c: 0x4f8fe0, rot: .4, y: y + 5, mat: 'wood' }); }
}
// --- Wege übers Wasser ---
// Steg von a nach b, unten steht man im flachen Wasser
function pier(x0, z0, x1, z1, w = 3.6, kind = WOOD) {
  const l = Math.hypot(x1 - x0, z1 - z0), rot = Math.atan2(x1 - x0, z1 - z0), y = 3.5, o = { x: x0, z: z0, rot }, n = Math.round(l / 8); for (const [x, z] of [[x0, z0], [x1, z1]]) plaza(x, z, 3, 3, rot, y - .05, 5);
  for (let i = 0; i < n; i++) { const m = (i + .5) / n * l; deck(...spin(o, 0, m), w, l / n + .05, y, rot, kind, { rails: i % 2 ? [1] : [3] }); if (i) for (const s of [-1, 1]) drum(...spin(o, s * (w / 2 - .3), m - l / n / 2), .28, 4, 0x7a4a2e, { y: -.6, mat: 'wood' }); }
  for (let m = 0; m <= l; m += 4) node(...spin(o, 0, Math.min(l, m)), y); node(...spin(o, 0, -3), null); node(...spin(o, 0, l + 3), null); return m => spin(o, 0, m);
}
{ // Sausage Bridge zwischen Handgelenk und Gipsbein, Saucenboot in der großen Bucht, Kohlesteg, Schwanzsteg
  pier(-124, 143, -73, 150, 3.6, 0xc9603f); for (const [x, z, r] of [[-108, 133, .5], [-96, 160, 1.3], [-88, 138, 2.2], [-110, 156, .1], [-94, 112, 1.2]]) prop('sausage', x, z, { size: [7, 2.2, 2.6], rot: r, mat: 'grass' }); chest(-99, 125, 2); chest(-104, 162, 1);
  pier(-9, 118, 24, 118); pier(56, 118, 87, 118); const y = 3.5, x = 40, z = 118; deck(x, z, 32.5, 9, y, 0, PAPER, { mat: 'wood' }); for (const s of [-1, 1]) { block(x, z + s * 4.7, 31, .8, 4.2, 0xf6f7fb, { y: .9, mat: 'stone' }); block(x + s * 15.9, z + 3.4, .8, 3.4, 4.2, 0xf6f7fb, { y: .9, mat: 'stone' }); block(x + s * 15.9, z - 3.4, .8, 3.4, 4.2, 0xf6f7fb, { y: .9, mat: 'stone' }); }
  for (const a of [-12, -6, 0, 6, 12]) node(x + a, z + (a % 4 ? 2 : -2), y); node(x - 15, z, y); node(x + 15, z, y); chest(x - 9, z - 2.6, 2, y); chest(x + 8, z + 2.6, 3, y); prop('crate', x + 2, z + 1.8, { y, size: [2.4, 2.4, 1.9], rot: .3 }); prop('crate', x - 5, z + 2, { y, size: [2, 2, 1.6] });
  for (const [a, b, r] of [[6, 104, .6], [18, 128, 1.9], [62, 104, 2.6], [72, 130, .4], [30, 104, 1.5], [50, 132, 1.4]]) prop('sausage', a, b, { size: [7, 2.2, 2.6], rot: r, mat: 'grass' });
  pier(151, 116, 200, 122, 3.6, 0x55507a); for (const [a, b, r] of [[166, 104, .5], [180, 136, 2], [166, 132, 1.1], [186, 108, 2.4]]) mound(a, b, 2.4, 2.8, 0x5a3a44); chest(172, 146, 2); chest(170, 98, 1);
  pier(236, -42, 275, -44, 3.4, DARK); house({ x: 269, z: 22, rot: 2.9, w: 9.5, d: 8, style: 'hut', stuff: ['crate', 'table'], sign: 'TAIL END', tier: 2, pitch: 2.6 }); chest(261, 32, 3); chest(290, -62, 1); chest(284, -92, 2); chest(250, -98, 1); for (const [a, b] of [[256, -56], [252, -24], [262, -66]]) mound(a, b, 2, 2.6, 0xd9a07a); prop('hairball', 266, 37, { size: [3.6, 7], rot: 0, mat: 'grass' });
}
// --- Kleine Orte unterwegs ---
house({ x: -146, z: 28, rot: 1.4, w: 11, d: 10, floors: 2, style: 'cabin', stuff: HOME, split: true }); house({ x: -139, z: 57, rot: 1.4, w: 10.5, d: 10, style: 'suburb', stuff: HOME }); house({ x: 60, z: 21, rot: .2, w: 11, d: 10, ...flat, floors: 2, climb: true, style: 'shop', sign: 'RIB TIPS', stuff: SHOP });
// Sprungpilze am Fuß der Kanten: schnell wieder hoch
pad(-47, -14, 1.6, 21); pad(-84, 97, 1.5, 17); pad(150, -78, 1.5, 18);
// Beute am Ufer: der Rücken und der Schwanz sind sonst nur Rand
for (const [x, z, t] of [[-112, -126, 2], [-93, -127, 1], [-70, -124, 2], [-187, -107, 1], [-168, -113, 2], [-131, -111, 1], [-49, -105, 1], [112, -106, 1], [131, -111, 2], [150, -112, 1], [170, -112, 2], [193, -105, 1], [214, -100, 2], [229, -93, 1], [111, -73, 1], [-149, 35, 1], [-148, 50, 1], [272, -26, 2], [270, 7, 1], [-230, 190, 1], [-287, -28, 1], [270, -104, 2], [289, -83, 1]]) chest(x, z, t);
camp(118, 52); camp(206, -6); camp(114, 0); chest(-86, 82, 1); chest(56, 18, 1); chest(-26, 52, 1); chest(222, -14, 1); chest(-60, -84, 1); chest(120, -60, 1);

// --- Letzte Kreise: offene, ebene Plätze, weit voneinander ---
for (const [x, z] of [[-177, -59], [-113, 15], [-19, 68], [36, -87], [129, -51], [193, -24], [121, 84], [253, 160], [-46, 140], [-157, 140], [-238, -50]]) MAP.finals.push([x, z, terrace(x, z, 11, 11, 0, calm({ x, z, w: 20, d: 20, rot: 0 }, heightAt(x, z)), 6)]);
level();

// --- Streudeckung: überall, wo man sonst zu weit ohne Schutz läuft ---
// Je Teilstück: Abstand in Metern und Formen [Art, Breite, Tiefe, Höhe, Farbe] oder [Art, Radius, Höhe, Farbe]
const COVER = {
  chuck: [9.5, ['crate', 2.6, 2.4, 1.9], ['block', 4.6, 1.5, 1.35, 0xc98a54, 'wood'], ['block', 4.2, 1.2, 2.3, BONE, 'stone'], ['stand', 3.4, 2, 2.6]], brisket: [9, ['mound', 2.5, 2.4, FLESH], ['block', 5, 1.4, 1.4, 0xc93a5a, 'grass'], ['block', 4.4, 1.3, 2.3, BONE, 'stone']],
  head: [8.5, ['mound', 2.2, 2.2, 0xe0708a], ['block', 4.6, 1.4, 1.4, 0xc9607a, 'grass'], ['mound', 1.7, 1.4, 0xff9ab0]], spa: [9, ['mound', 2, 2.2, 0xe0708a], ['block', 4.4, 1.4, 1.4, 0xf4fdff, 'stone']], glove: [9, ['block', 4.8, 1.3, 1.4, 0xa8142c, 'grass'], ['drum', 1, 2.6, RED, 'grass'], ['crate', 2.2, 2.2, 1.8]],
  wraps: [9, ['drum', 1.7, 2.2, PAPER, 'grass'], ['block', 4.6, 1.3, 1.4, 0xe0cda8, 'wood'], ['crate', 2.4, 2.4, 1.9]], cast: [7.5, ['drum', 1.6, 2.3, 0xf6f7fb, 'stone'], ['block', 4.8, 1.2, 1.4, 0xb9cdea, 'stone'], ['block', 4, 1.6, 2.4, 0xdfe6f5, 'stone']], mould: [8.5, ['mound', 2.4, 2.4, 0x5f9f7a], ['mound', 1.6, 1.5, 0x8fc79a], ['block', 4.4, 1.6, 2, 0xf0c95a, 'wood']],
  grill: [9, ['coal', 2, 1.6], ['coal', 2.5, 2.4], ['block', 4.6, 1.3, 1.4, 0x86483c, 'stone']], fat: [10, ['mound', 2.7, 2.5, FAT], ['mound', 2, 1.5, 0xfffaf0], ['block', 5, 1.4, 1.4, 0xf2a0a0, 'snow']], ribs: [8.5, ['crate', 2.4, 2.4, 1.9], ['block', 4.6, 1.2, 2.3, BONE, 'stone'], ['mound', 2.2, 2, 0xc93a4e]], belt: [9.5, ['drum', 1.7, 1.4, RED, 'stone'], ['drum', 1.8, 2.3, INK, 'stone'], ['block', 4.8, 1.3, 1.4, 0xb6452c, 'wood']],
  rump: [9, ['container', 2.6, 6.4, 2.7], ['crate', 2.6, 2.4, 1.9], ['block', 4.6, 1.4, 1.4, 0x6b4a8a, 'wood']], shorts: [9.5, ['drum', 1.9, 1.4, PAPER, 'wood'], ['block', 4.8, 1.3, 2.2, 0x2f5fb8, 'grass'], ['crate', 2.4, 2.2, 1.9], ['hay', 3, 1.4, 1.4]], shoal: [10.5, ['sausage', 6.4, 2.2, 2.6], ['mound', 2.2, 2.6, 0xd9a07a]],
};
{
  const spots = []; for (const b of [...MAP.boxes, ...MAP.cylinders, ...MAP.ramps]) { const y = heightAt(b.x, b.z); if (b.slab || b.h < y + 1.15 || b.y > y + 1.2) continue; const long = b.r ? 0 : Math.max(b.w, b.d), n = Math.max(1, Math.round(long / 3)); for (let i = 0; i < n; i++) { const t = ((i + .5) / n - .5) * long, [x, z] = b.r ? [b.x, b.z] : b.w >= b.d ? spin(b, t, 0) : spin(b, 0, t); spots.push([x, z, b.r ?? Math.min(b.w, b.d) / 2]); } }
  // Zuerst links und rechts der Wege, dann die Flächen
  const verge = ROADS.flatMap(r => { const out = []; let run = 0, side = 1; for (let i = 1; i < r.pts.length; i++) { const [a, b] = r.pts[i - 1], [x, z] = r.pts[i], d = Math.hypot(x - a, z - b) || 1; if ((run += d) < 5) continue; run = 0; side = -side; for (const s of [side, -side]) for (const off of [2.4, 3.4]) out.push([x + s * (z - b) / d * (r.w / 2 + off), z - s * (x - a) / d * (r.w / 2 + off), true]); } return out; });
  for (const [x, z] of MAP.finals) for (let i = 0; i < 12; i++) for (const r of [11.5, 13]) verge.push([x + Math.sin(i / 12 * TAU) * r, z + Math.cos(i / 12 * TAU) * r, true]); // Rand der letzten Kreise
  for (let i = 0; i < 32000; i++) {
    const [x, z, near] = verge[i] ?? [(rng() - .5) * 610, -138 + rng() * 353]; if (!inside(x, z) || coast(x, z) < 4) continue; const wade = body(x, z) < 2, q = wade ? 'shoal' : cutAt(x, z), [gap, ...forms] = COVER[q], f = pick(forms), round = typeof f[2] === 'number' && f.length < 6 && ['mound', 'drum', 'coal'].includes(f[0]), size = round ? [f[1], f[2]] : [f[1], f[2], f[3]], wide = round ? f[1] : Math.hypot(f[1], f[2]) / 2, rot = rng() * TAU;
    if (heightAt(x, z) < WATER && !wade || roadGap(x, z) < (near ? .9 : wide * .7 + .6) || spots.some(([a, b, r]) => Math.hypot(a - x, b - z) < (near ? 5 : gap) * (.72 + .28 * rng()) + r * .5) || MAP.finals.some(([a, b]) => Math.hypot(a - x, b - z) < 9.9 + wide) || MAP.chests.some(c => Math.hypot(c.x - x, c.z - z) < wide + 1.4) || taken.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] + wide) || wished(x, z, wide + 1.2) || !homes.every(h => apart({ x, z, w: wide * 2, d: wide * 2, rot }, h, 2.2))) continue;
    if (MAP.ramps.some(p => apart({ x, z, w: wide * 2, d: wide * 2, rot }, p, 2) === false) || MAP.boxes.some(p => p.slab && Math.hypot(p.x - x, p.z - z) < 40 && p.y < heightAt(x, z) + 4 && !apart({ x, z, w: wide * 2, d: wide * 2, rot }, p, .3))) continue;
    const c = round ? f[3] : f[4], mat = round ? f[4] : f[5]; late(f[0], x, z, { size, rot, c, mat }); spots.push([x, z, wide * .8]);
  }
}
// Absprung: die Fluglinie folgt dem Rücken vom Kopf zum Schwanz, jede Runde etwas gedreht und versetzt
// pull: der erste Kreis geht deutlich in Richtung des letzten, so wird jede Runde ein anderes Stück Bulle wichtig
MAP.drop = { turn: Q, swing: .5, long: 470, side: 90, x: 0, z: 40, pull: 1.7, gap: 36, hot: 11 };
finish();
