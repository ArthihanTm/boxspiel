// Die Stange im Menü. Waffen und Köpfe hängen daran und lassen sich durchscrollen: wischen, ziehen, Mausrad oder Pfeiltasten.
// Den Ort bestimmt allein die Scrollposition des Browsers. Hier kommen Größe und Pendelphysik dazu.
const SMALL = .63, REST = 90; // REST: Ruhezeit in ms, dann zählt das Stück in der Mitte
const STEP = 1 / 120, GRAVITY = 38; // Pendel in Bildhöhen
const soft = v => 4 * Math.tanh(v / 4), clamp = v => Math.max(-.6, Math.min(.6, v)), deg = r => (r * 57.3).toFixed(2) + 'deg';

// Ein Stück ist eine Kette: Der Haken schwingt an der Stange, Waffe oder Kopf wackelt als Ganzes am Haken nach. Ganz unten hängt das Schild.
const HANG = [.04, .1825], turn = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; // HANG: von der Stange zur Hakenspitze
function sway(b, i) {
  const [root] = b.children, body = root.querySelector('i'), heavy = 1 + .14 * Math.sin(i * 2.4); // jedes in seinem eigenen Takt
  const s = { a: 0, va: 0, d: 0, vd: 0, y: 0, vy: 0 };
  s.push = (v, y = 0) => { s.va += v; s.vd -= v * .9; s.vy += y; };
  s.stop = () => { s.a = s.va = s.d = s.vd = s.y = s.vy = 0; };
  // kick: Geschwindigkeitsänderung der Aufhängung in diesem Schritt
  s.step = (dt, kick, drag = 2.1) => {
    const before = s.va; s.va += (-GRAVITY * heavy * Math.sin(s.a) - drag * s.va) * dt - kick * 2 * Math.cos(s.a); s.a += s.va * dt;
    s.vd += (-150 * s.d - 5.5 * s.vd) * dt - (s.va - before) * .7; s.d += s.vd * dt;
    s.vy += (-420 * s.y - 15 * s.vy) * dt; s.y += s.vy * dt;
  };
  s.calm = () => Math.abs(s.a) + Math.abs(s.d) + Math.abs(s.y) * 4 < .004 && Math.abs(s.va) + Math.abs(s.vy) + Math.abs(s.vd) < .06;
  // Wohin das untere Ende ausschwingt, in Bildhöhen. long: so weit hängt das Schild unter der Stange
  s.end = long => { const [a, b] = turn(HANG, s.a), [c, d] = turn([0, long - HANG[1]], s.a + s.d); return [a + c - HANG[0], b + d - long + s.y]; };
  s.show = k => {
    root.style.transform = `translateY(${(s.y * 100).toFixed(2)}%) rotate(${deg(s.a)}) scale(${k.toFixed(3)})`; body.style.transform = `rotate(${deg(s.d)})`;
  };
  return s;
}

// Bis wohin ein Stück auf seinem Bild reicht, 0 oben, 1 unten
const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), lows = new Map(); probe.canvas.width = 24; probe.canvas.height = 64;
function low(img) {
  if (!img?.complete || !img.naturalWidth || img.src.startsWith('data:image/svg')) return 1;
  if (!lows.has(img.src)) {
    probe.clearRect(0, 0, 24, 64); probe.drawImage(img, 0, 0, 24, 64); const { data } = probe.getImageData(0, 0, 24, 64); let i = data.length - 1; while (i > 0 && data[i] < 120) i -= 4; lows.set(img.src, i > 0 ? Math.ceil((i + 1) / 96) / 64 : 1);
  }
  return lows.get(img.src);
}

// settle(knopf) meldet, was nach einer Bewegung von Hand in der Mitte hängt. tag ist das Pappschild dazu, moving(an) hebt es ab.
export function makeRail(el, { tag, settle, moving }) {
  let list = [], step = 1, tall = 1, at = 0, speed = 0, still = 0, clock = 0, running = false, hand = false, finger = false, drag = null, wheel = 0, target = -1, current = 0, moved = false, way = 1;
  const card = { a: 0, v: 0, x: 0, y: 0, vx: 0, long: .95, lift: 0 }, calm = () => document.body.classList.contains('calm');
  const nearest = () => Math.max(0, Math.min(list.length - 1, Math.round(el.scrollLeft / step)));

  function paint() {
    const pos = el.scrollLeft / step;
    for (let i = 0; i < list.length; i++) {
      const d = Math.abs(i - pos), b = list[i], near = d < 2.8;
      if (b.near !== near) { b.near = near; b.classList.toggle('near', near); if (!near) { b.classList.remove('mid'); b.sway?.stop(); } }
      if (!near) continue;
      b.classList.toggle('mid', d < .5); (b.sway ??= sway(b, i)).show(SMALL + (1 - SMALL) * Math.max(0, 1 - d));
    }
    tag.style.rotate = deg(card.a - .028); tag.style.translate = `calc(-50% + ${(card.x * tall).toFixed(1)}px) ${(card.y * tall + card.lift).toFixed(1)}px`;
  }
  function frame(now) {
    const dt = Math.min(.05, Math.max(.004, (now - clock) / 1000)), x = el.scrollLeft; clock = now;
    const v = soft((x - at) / tall / dt), before = speed; speed += (v - speed) * .6; if (Math.abs(v) > .2) way = Math.sign(v);
    still = x === at && !drag && !finger ? still + dt * 1000 : 0; at = x;
    const hung = list.filter(b => b.near && b.sway), n = Math.ceil(dt / STEP), h = dt / n, kick = (before - speed) / n;
    if (calm()) { for (const b of hung) b.sway.stop(); card.a = card.v = card.x = card.y = card.vx = 0; }
    else {
      const own = list[nearest()]?.sway;
      for (let i = 0; i < n; i++) {
        for (const b of hung) b.sway.step(h, kick * .62, b.sway === own && !moved ? 3.3 : 2.1); // das Schild bremst sein Stück
        // Der Nagel folgt dem Ende des Stücks, das Schild schwingt daran nach
        const [x, y] = own?.end(card.long) ?? [0, 0], vx = (x - card.x) / h; card.v += clamp(moved ? 0 : vx - card.vx) * .6; card.x = x; card.y = y; card.vx = vx;
        card.v += (-70 * card.a - 4.6 * card.v) * h; card.a += card.v * h;
      }
    }
    // Auf langsamen Geräten läuft das weiche Scrollen verspätet los. Bis dahin ist Stillstand noch kein Ende.
    paint(); if (moved && still > (target < 0 || Math.abs(x - target * step) < 2 ? REST : 600)) stop();
    if (still > REST && Math.abs(speed) < .01 && Math.abs(card.a) < .002 && Math.abs(card.v) < .04 && hung.every(b => b.sway.calm())) { for (const b of hung) b.sway.stop(); card.a = card.v = speed = 0; paint(); running = false; return; }
    requestAnimationFrame(frame);
  }
  const wake = () => { if (running) return; running = true; clock = performance.now(); at = el.scrollLeft; requestAnimationFrame(frame); };
  function start() { if (!moved) { moved = true; moving(true); } still = 0; wake(); }
  // Das Schild wird an das neue Stück gehängt: Es schwingt aus und zieht kurz am Haken
  function stop() {
    moved = false; target = -1; current = nearest(); const b = list[current]; if (hand && b) { hand = false; settle(b); }
    card.v += way * .8; b?.sway?.push(way * .5, .9); reach(); moving(false);
  }
  // Das Schild wächst von unten nach oben. Reicht es nicht bis ans Stück, rückt es nach, damit der Nagel immer etwas trifft.
  function reach() {
    if (!tag.offsetHeight || step <= 1) return; const top = tag.offsetTop - el.offsetTop - 4, end = low(list[nearest()]?.querySelector('img')) * tall - 3;
    card.lift = Math.min(0, end - top); card.long = (top + card.lift) / tall - .04;
  }
  const refit = () => { if (moved) return; reach(); paint(); };
  const nudge = (b, v = 2.6) => { if (!b?.near || !b.sway || calm()) return; b.sway.push(Math.random() < .5 ? v : -v); wake(); };
  function go(i) {
    if (!list.length) return; current = target = Math.max(0, Math.min(list.length - 1, i)); const left = target * step;
    if (Math.abs(left - el.scrollLeft) < 1) { paint(); return; }
    el.scrollTo({ left, behavior: calm() ? 'instant' : 'smooth' }); start();
  }
  el.addEventListener('scroll', () => { if (step > 1) start(); }, { passive: true });
  el.addEventListener('pointerdown', () => { hand = true; });
  el.addEventListener('touchstart', () => { hand = finger = true; target = -1; }, { passive: true });
  for (const type of ['touchend', 'touchcancel']) el.addEventListener(type, e => { finger = e.touches.length > 0; still = 0; }, { passive: true });
  el.addEventListener('pointerover', e => { const b = e.target.closest?.('button'); if (e.pointerType === 'mouse' && b && !b.contains(e.relatedTarget)) nudge(b, 1.3); });
  // Ein Rasten des Mausrads ist ein Stück weiter. Seitliches Wischen auf dem Trackpad scrollt der Browser selbst.
  el.addEventListener('wheel', e => {
    hand = true; if (Math.abs(e.deltaX) >= Math.abs(e.deltaY) || e.ctrlKey) return;
    e.preventDefault(); wheel += e.deltaMode ? e.deltaY * 34 : e.deltaY; if (Math.abs(wheel) < 50) return;
    go((target < 0 ? nearest() : target) + Math.sign(wheel)); wheel = 0;
  }, { passive: false });
  el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) drag = { x: e.clientX, left: el.scrollLeft, far: false }; });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerType !== 'mouse') return; const dx = e.clientX - drag.x;
    if (!drag.far && Math.abs(dx) > 6) { drag.far = true; el.classList.add('drag'); }
    if (drag.far) el.scrollLeft = drag.left - dx;
  });
  const drop = () => { if (!drag) return; const far = drag.far; drag = null; if (!far) return; go(nearest()); setTimeout(() => el.classList.remove('drag'), 320); };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  // Nach dem Ziehen ist das Loslassen kein Klick
  el.addEventListener('click', e => { if (el.classList.contains('drag')) { e.stopPropagation(); e.preventDefault(); } }, true);
  el.addEventListener('focusin', e => { const i = list.indexOf(e.target.closest('button')); if (i >= 0 && e.target.matches(':focus-visible')) { hand = true; go(i); } });
  new ResizeObserver(() => measure()).observe(el); new ResizeObserver(refit).observe(tag);
  el.addEventListener('load', e => { if (list[nearest()]?.contains(e.target)) refit(); }, true); // Bilder kommen nach und nach
  function measure() {
    if (!el.clientWidth || !list.length) { step = 1; return; }
    step = parseFloat(getComputedStyle(list[0]).width) || 1; tall = list[0].offsetHeight || 1; el.scrollTo({ left: current * step, behavior: 'instant' }); at = el.scrollLeft; reach(); paint();
  }
  return {
    // Nur sichtbare Stücke hängen an der Stange, etwa nach einer Suche
    fill(keep) { list = [...el.children].filter(b => !b.hidden); current = Math.max(0, list.indexOf(keep)); target = -1; measure(); return list[current]; },
    // Holt ein Stück in die Mitte. Wer gerade selbst scrollt, wird nicht gestört, außer er hat es angetippt.
    to(b, tapped) { const i = list.indexOf(b), busy = hand && (moved || finger || drag || Math.abs(el.scrollLeft - current * step) > 1); if (i < 0 || busy && !tapped) return; hand = false; if (step <= 1) { current = i; return; } if (tapped && i === nearest() && !moved) nudge(b, 3.6); go(i); },
    // Waffen und Köpfe tauschen die Plätze: Alles fällt frisch an die Stange und klappert aus
    hangUp() { measure(); if (calm() || step <= 1) return; for (const b of list) if (b.near) { b.sway.stop(); b.sway.y = -.16; b.sway.push((Math.random() < .5 ? -1 : 1) * (1.2 + Math.random() * 1.6)); } card.v = 2; wake(); },
  };
}
