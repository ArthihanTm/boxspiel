// Der Effekt läuft nur während eines Drehs und dessen Ausklang.
// Die Teilchen bewegen sich in CSS-Pixeln, unabhängig von der Bildrate.
export function slotEffects(canvas) {
  const ctx = canvas.getContext('2d'), parts = [], tau = Math.PI * 2;
  const colors = ['#ff508a', '#8dfbff', '#ffda48', '#ffa435', '#d7a4ff', '#64ffd4', '#fff8d4'];
  const pick = () => colors[Math.floor(Math.random() * colors.length)];
  const star = new Path2D();
  for (let k = 0; k < 10; k++) {
    const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? .5 : 1;
    star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  let frame = 0, last = 0, scale = 1;
  function fit() {
    const { clientWidth: w, clientHeight: h } = canvas;
    scale = Math.min(1.5, devicePixelRatio, Math.sqrt(2100000 / (w * h || 1)));
    canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  function clear() {
    cancelAnimationFrame(frame); frame = 0; parts.length = 0;
    ctx.clearRect(0, 0, canvas.width / scale, canvas.height / scale);
    window.removeEventListener('resize', fit);
  }
  function draw(t) {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    ctx.clearRect(0, 0, canvas.width / scale, canvas.height / scale);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      if (p.t < 0) continue;
      if (p.t > p.life) { parts.splice(i, 1); continue; }
      p.x += p.dx * dt; p.y += p.dy * dt;
      p.dx *= Math.exp(-dt * 1.3); p.dy += p.gravity * dt; p.angle += p.spin * dt;
      const size = p.size * Math.min(1, (p.life - p.t) * 4);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
      ctx.scale(size, size * (p.star ? 1 : .65 + .35 * Math.cos(p.t * 16)));
      ctx.fillStyle = p.color;
      if (p.star) {
        ctx.lineJoin = 'round'; ctx.lineWidth = .2; ctx.strokeStyle = '#28154c'; ctx.stroke(star); ctx.fill(star);
      } else ctx.fillRect(-.85, -.39, 1.7, .78);
      ctx.restore();
    }
    if (parts.length) frame = requestAnimationFrame(draw);
    else clear();
  }
  function burst(el, count, color, force, duration, delay, side) {
    if (!frame) {
      fit(); window.addEventListener('resize', fit);
      last = performance.now(); frame = requestAnimationFrame(draw);
    }
    const r = el.getBoundingClientRect(), area = canvas.getBoundingClientRect();
    const x = r.left + r.width * (.5 + side * .41) - area.left, y = r.top + r.height * .38 - area.top;
    const unit = Math.min(1.3, Math.max(.64, area.width / 1040), area.height / 560);
    for (let i = 0; i < count; i++) {
      const angle = side * .53 + (Math.random() - .5) * (side ? 2.65 : tau);
      const speed = force * (.5 + Math.random() * .64) * unit;
      const star = i % 5 === 0;
      parts.push({
        x, y, dx: Math.sin(angle) * speed, dy: -Math.cos(angle) * speed, gravity: unit * force * .85,
        size: unit * (star ? 11 + Math.random() * 14 : 4 + Math.random() * 7),
        angle, spin: 12 * (Math.random() - .5), star, color: i % 3 || !color ? pick() : color,
        t: -Math.random() * delay, life: duration * (.68 + Math.random() * .52),
      });
    }
  }
  return {
    clear,
    start: el => burst(el, 43, null, 440, .92, .54, 0),
    bounce: (el, color) => burst(el, 17, color, 410, .68, .06, 0),
    celebrate(el, color, fresh) {
      for (const k of [-1, 1]) burst(el, fresh ? 74 : 35, color, 720, 2.2, .26, k);
      burst(el, 28, color, 610, 1.45, .16, 0);
    },
  };
}
