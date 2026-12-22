// Fotografiert die Insel an sechs festen Stellen in zwei Himmeln und misst Bildzeit, Zeichenaufrufe und Dreiecke.
// CHROME_PATH=... node tools/royale-shots.js Ordner [Qualität]. SIZE=844x390 ändert die Größe, ONLY=city,snow die Auswahl.
// Immer auf der Grafikkarte, sonst sagen die Zeiten nichts.
import { chromium } from 'playwright-core';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { arenaServer } from '../server.js';

const out = process.argv[2] ?? 'shots', quality = process.argv[3], [w, h] = (process.env.SIZE ?? '1920x1080').split('x').map(Number); mkdirSync(out, { recursive: true });
// Ort: Stelle, Blickrichtung (Ziel) und Neigung
export const SPOTS = {
  city: [22, 50, -6, -20, .06], forest: [60, -100, 95, -125, .03], beach: [52, 224, 6, 236, -.06],
  desert: [122, 106, 172, 132, .02], snow: [-38, -128, -64, -176, .03], volcano: [190, -97, 176, -168, .16],
};
const SKIES = { day: 1, night: 28 };
const server = arenaServer(); server.listen(0, '127.0.0.1'); await once(server, 'listening');
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const context = await browser.newContext({ viewport: { width: w, height: h } }), p = await context.newPage(); p.on('pageerror', e => console.error(e.stack)); p.on('console', m => { if (m.type() === 'error') console.error(m.text()); });
if (quality) await context.addInitScript(q => localStorage.setItem('box-quality', JSON.stringify(q)), quality);
await p.goto(`http://127.0.0.1:${server.address().port}/`); await p.waitForFunction(() => window.arena && document.getElementById('loading').hidden);
await p.locator('#royale').click(); await p.locator('#royaleBots').click(); await p.waitForFunction(() => arena.match?.royale, null, { timeout: 60000 });
const table = {};
for (const [sky, roll] of Object.entries(SKIES)) for (const [name, spot] of Object.entries(SPOTS)) if (!process.env.ONLY || process.env.ONLY.split(',').includes(name)) {
  table[`${name} ${sky}`] = await p.evaluate(async ({ spot: [x, z, u, v, tilt], roll }) => {
    const { ROYALE_PLACE: P } = await import('/js/royale/place.js'), m = arena.match, r = arena.view.renderer, gl = r.getContext(), px = new Uint8Array(4);
    m.roll = roll; m.wait = 999; m.t = 60; m.storm.r = 900; m.storm.to = null; arena.setBots(m.fighters.map((o, i) => i ? () => ({ move: [0, 0] }) : null));
    const yaw = Math.atan2(u - x, v - z), put = (o, a, b) => { const q = P.clamp(a, b, 1, P.base(a, b)); Object.assign(o, { x: q.x, z: q.z, y: P.base(q.x, q.z), chute: false, air: false, vx: 0, vy: 0, vz: 0, safe: 0, act: null, alive: true, hp: 200 }); };
    m.fighters.forEach((o, i) => put(o, i ? -290 : x, i ? 0 : z)); [[7, -.28], [11, .22], [17, -.12], [26, .3], [38, -.3], [60, .05]].forEach(([d, a], i) => { put(m.fighters[i + 1], x + Math.sin(yaw + a) * d, z + Math.cos(yaw + a) * d); m.fighters[i + 1].yaw = yaw + 2.4 + i; });
    const f = m.fighters[0]; f.weapon = f.bag[0] = 11; arena.input.face(yaw); arena.input.fix = null; const now = arena.input.aim(f).pitch; dispatchEvent(new MouseEvent('mousemove', { movementX: 0, movementY: (now - tilt) / .0023 }));
    document.getElementById('game').style.visibility = 'hidden'; document.getElementById('c').style.visibility = 'visible';
    for (let i = 0; i < 90; i++) arena.tick(1 / 60);
    r.info.autoReset = false; const times = [], sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); let calls = 0, triangles = 0; sync();
    for (let i = 0; i < 120; i++) { r.info.reset(); const t = performance.now(); arena.tick(1 / 60); sync(); times.push(performance.now() - t); calls = r.info.render.calls; triangles = r.info.render.triangles; }
    // Echte Bildrate ohne Begrenzung: hier arbeiten Prozessor und Grafikkarte gleichzeitig
    const fps = await new Promise(done => { let n = 0; const t = performance.now(), go = () => { arena.tick(1 / 60); const d = performance.now() - t; if (++n && d > 1500) done(Math.round(n / d * 1000)); else requestAnimationFrame(go); }; requestAnimationFrame(go); });
    r.info.autoReset = true; times.sort((a, b) => a - b); return { fps, ms: Number(times[60].toFixed(2)), slow: Number(times[114].toFixed(2)), calls, triangles };
  }, { spot, roll });
  await p.screenshot({ path: `${out}/${name}-${sky}.png` });
}
console.table(table); writeFileSync(`${out}/speed.json`, JSON.stringify({ quality: quality ?? 'auto', size: [w, h], table }, null, 1));
await browser.close(); server.close(); process.exit(0);
