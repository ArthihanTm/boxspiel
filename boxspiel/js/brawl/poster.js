// Das Plakat hinter der Figur: ein Bogen in ihrer Farbe, ein Raster im helleren Ton, der Name über die ganze Breite.
// Gedruckt wird nur bei einer neuen Figur, Größe oder Blut-Einstellung. Danach liegt ein fertiges Bild da und kostet nichts.
import { $ } from '../menu.js';
import { BOXERS } from '../roster.js';

const GOOD = [7, 18, 26, 31, 34, 44];
// Je Figur ein eigener Spritzer auf dem Namen: Fleck, Ort als Anteil des Namens, Größe. Immer auf einem Buchstaben, nie im Loch.
const HIT = [[34, .83, .3, .2], [31, .955, .4, .19], [26, .66, .35, .2], [44, .72, .3, .2], [18, .92, .3, .21], [7, .8, .42, .19], [26, .92, .35, .2], [31, .86, .28, .2]];
const PRESS = '#2a1157', PAPER = [255, 246, 227], BLOOD = ['#e5173f', '#d3122f'], TOYS = ['#ff7a59', '#35d0c8', '#ffd45e', '#b98bff'];
const lighter = (hex, k) => `rgb(${PAPER.map((p, i) => { const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16); return Math.round(c + (p - c) * k); })})`;
const calm = () => document.body.classList.contains('calm');

// Fester Zufall: nur Flecken, die auch nach Fleck aussehen
const rng = a => () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Runder Kern, Strahlen mit Tropfen am Ende, Läufer nach unten
function splat(g, x, y, r, seed, drips) {
  const rnd = rng(seed), dot = (cx, cy, s) => { g.moveTo(cx + s, cy); g.arc(cx, cy, s, 0, 7); }; g.beginPath();
  for (let i = 0; i < 9; i++) { const a = i * .698 + rnd() * .5, d = r * (.12 + .3 * rnd()); dot(x + Math.cos(a) * d, y + Math.sin(a) * d * .9, r * (.3 + .2 * rnd())); }
  g.fill();
  for (let i = 0; i < 15; i++) {
    const a = i * .419 + (rnd() - .5) * .3, l = r * (.75 + rnd() * rnd() * 1.1), w = r * (.05 + .1 * rnd()), c = Math.cos(a), s = Math.sin(a), e = w * (.7 + .7 * rnd());
    g.beginPath(); g.moveTo(x + c * r * .35 - s * w * 1.9, y + s * r * .35 + c * w * 1.9); g.quadraticCurveTo(x + c * l * .7 - s * w * .4, y + s * l * .7 + c * w * .4, x + c * l, y + s * l);
    g.quadraticCurveTo(x + c * l * .7 + s * w * .4, y + s * l * .7 - c * w * .4, x + c * r * .35 + s * w * 1.9, y + s * r * .35 - c * w * 1.9); g.fill();
    g.beginPath(); dot(x + c * l, y + s * l, e); if (rnd() < .55) dot(x + c * l * 1.28, y + s * l * 1.28, e * .55); g.fill();
  }
  for (let i = 0; i < drips; i++) { const dx = x + (i / Math.max(1, drips - 1) - .5) * r * 1.05, l = r * (.35 + 1.9 * rnd()), w = r * (.045 + .05 * rnd()); g.beginPath(); g.rect(dx - w, y, w * 2, l); dot(dx, y + l, w * 1.7); g.fill(); }
}

export function makePoster() {
  const box = $('poster'), head = $('headline'), sheets = [...box.querySelectorAll('canvas')], stains = [...$('stains').children];
  let skin = -1, blood = true, size = '', top = 0, next = 0;

  function draw(canvas) {
    const W = innerWidth, H = innerHeight, k = Math.min(2, devicePixelRatio), g = canvas.getContext('2d'), { name, color } = BOXERS[skin], n = head.getBoundingClientRect(), s = $('stage').getBoundingClientRect();
    canvas.width = W * k; canvas.height = H * k; g.scale(k, k); g.fillStyle = color; g.fillRect(0, 0, W, H);
    const step = 6.5 + H * .0117, cx = s.x + s.width / 2, cy = Math.min(H, s.y + s.height) * .62; g.fillStyle = lighter(color, .42); g.beginPath();
    for (let y = -step, odd = 0; y < H + step; y += step * .87, odd ^= 1) for (let x = odd * step / 2 - step; x < W + step; x += step) {
      const r = Math.min(.72, (1 - Math.hypot((x - cx) / 1.15, y - cy) / (H * .62)) * .6) * step; if (r > .6) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); }
    }
    g.fill();
    // Wie Holzlettern: Jeder Name füllt denselben Kasten, egal wie lang er ist
    g.save(); g.font = '400 200px Titan'; const m = g.measureText(name.toUpperCase()), wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    g.translate(n.x, n.y); g.scale(n.width / wide, n.height / tall); g.fillStyle = PRESS; g.fillText(name.toUpperCase(), m.actualBoundingBoxLeft, m.actualBoundingBoxAscent); g.restore();
    // Fehlstellen in der Druckfarbe, durch sie scheint der Bogen
    const rnd = rng(skin + 5); g.fillStyle = lighter(color, .12); g.beginPath();
    for (let i = 0; i < 260; i++) { const x = n.x + rnd() * n.width, y = n.y + rnd() * n.height, r = n.height * (.0025 + rnd() * rnd() * .0065); g.moveTo(x + r, y); g.ellipse(x, y, r * (1 + rnd() * 1.4), r, rnd() * 3, 0, 7); }
    g.fill();
    if (blood) { const [seed, x, y, r] = HIT[skin]; g.fillStyle = BLOOD[0]; splat(g, n.x + n.width * x, n.y + n.height * y, Math.min(n.height, n.width * .3) * r, seed, 5); }
  }
  function print(fresh) {
    if (skin < 0 || !head.clientWidth) return;
    size = [innerWidth, innerHeight, devicePixelRatio].join(); const old = sheets[top], now = sheets[top ^= 1];
    draw(now); now.style.zIndex = 1; old.style.zIndex = 0; document.body.style.setProperty('--sheet', BOXERS[skin].color);
    for (const a of [...now.getAnimations(), ...old.getAnimations()]) a.cancel();
    const clear = () => { old.width = old.height = 0; }; // zwei volle Bogen im Speicher nur während des Drucks
    if (!fresh || calm()) { clear(); return; }
    for (const s of stains) for (const a of s.getAnimations()) a.cancel();
    now.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 460, easing: 'cubic-bezier(.16,1,.3,1)' }).finished.then(clear, () => {});
  }
  new ResizeObserver(() => { if (head.clientWidth && size !== [innerWidth, innerHeight, devicePixelRatio].join()) print(false); }).observe(head);
  return {
    show(i) { if (i === skin) return; const first = skin < 0; skin = i; print(!first); },
    setBlood(on) { if (on === blood) return; blood = on; for (const s of stains) for (const a of s.getAnimations()) a.cancel(); print(false); },
    // Was die Figur zerschlägt, klatscht aufs Plakat und trocknet dort weg. x und y als Anteil des Bildschirms.
    stain(x, y) {
      if (!$('solo').offsetWidth) return;
      const c = stains[next = (next + 1) % stains.length], r = Math.min(innerWidth, innerHeight) * (.055 + Math.random() * .035), side = Math.ceil(r * 5.2), k = Math.min(2, devicePixelRatio), g = c.getContext('2d');
      c.width = c.height = side * k; g.scale(k, k); g.fillStyle = (blood ? BLOOD : TOYS)[Math.floor(Math.random() * (blood ? BLOOD : TOYS).length)]; splat(g, side / 2, side * .4, r, GOOD[Math.floor(Math.random() * GOOD.length)], blood ? 4 : 0);
      Object.assign(c.style, { width: side + 'px', height: side + 'px', left: x * innerWidth - side / 2 + 'px', top: Math.min(y * innerHeight, $('solo').getBoundingClientRect().top - r * 1.6) - side * .4 + 'px' }); // Die Spielknöpfe bleiben sauber
      for (const a of c.getAnimations()) a.cancel();
      c.animate([{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration: 11000 });
    },
  };
}
