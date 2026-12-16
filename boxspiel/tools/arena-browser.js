// Spielt die Arena in echtem Chrome durch: Tastatur, Verletzungen, Ergebnis, Online-Raum, Touch.
// CHROME_PATH zeigt auf Chrome oder Chromium, SHOTS=Ordner speichert Bilder, GPU=1 nutzt die Grafikkarte.
import { chromium } from 'playwright-core';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { arenaServer } from '../server.js';

const server = arenaServer();
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: process.env.GPU ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--enable-unsafe-swiftshader'] });
const errors = [];
const page = async (o = {}) => {
  const context = await browser.newContext({ viewport: { width: 1000, height: 640 }, ...o }), p = await context.newPage();
  p.on('pageerror', e => errors.push(e.stack)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(url); await p.waitForSelector('#menu:not([hidden])'); return p;
};
const click = (p, id) => p.locator('#' + id).click({ timeout: 9000 });
const shot = (p, name) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) : null;
const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 40000 });
const fight = p => until(p, () => window.arena.match?.phase === 'fight');
const me = (p, key) => p.evaluate(k => { const f = arena.match.fighters[arena.me]; return k ? f[k] : { x: f.x, y: f.y, z: f.z, yaw: f.yaw }; }, key);
const calm = p => p.evaluate(() => { arena.setBots(arena.match.fighters.map((f, i) => i ? () => ({ move: [0, 0], yaw: f.yaw, pitch: 0 }) : null)); });
try {
  const a = await page();
  await shot(a, 'menu');
  await a.locator('#weapons button').nth(1).click();
  await click(a, 'solo'); await shot(a, 'setup'); await a.locator('#chaos').evaluate(e => { if (e.getAttribute('aria-pressed') === 'true') e.click(); }); await click(a, 'start');
  await fight(a); await calm(a);

  // Laufen, Sprinten, Springen, Ausweichen
  const p0 = await me(a); await a.keyboard.down('w'); await a.waitForTimeout(500); await a.keyboard.up('w');
  const p1 = await me(a); assert(Math.hypot(p1.x - p0.x, p1.z - p0.z) > .8, 'W läuft');
  await a.keyboard.down('Shift'); await a.keyboard.down('w'); await until(a, () => arena.match.fighters[0].sprint); await a.keyboard.up('w'); await a.keyboard.up('Shift');
  await a.keyboard.press('Space'); await until(a, () => arena.match.fighters[0].y > .4);
  await until(a, () => !arena.match.fighters[0].air); await a.keyboard.press('e'); await until(a, () => arena.match.fighters[0].act?.kind === 'dodge');
  await until(a, () => !arena.match.fighters[0].act);

  // Zuschlagen, bis etwas fällt, dann Fähigkeit und Ultimate
  const face = () => a.evaluate(() => { const [f, o] = arena.match.fighters; f.safe = o.safe = 0; o.x = f.x + Math.sin(f.yaw) * 1.9; o.z = f.z + Math.cos(f.yaw) * 1.9; o.y = f.y; arena.input.face(f.yaw); });
  for (let i = 0; i < 12 && !await me(a, 'kills'); i++) { await face(); await a.mouse.move(500, 320); await a.mouse.down(); await a.waitForTimeout(350); await a.mouse.up(); await a.waitForTimeout(250); }
  assert(await me(a, 'kills') > 0, 'Mit der Waffe töten'); await shot(a, 'kill');
  await a.keyboard.press('c'); await until(a, () => arena.match.fighters[0].cd > 0);
  await a.evaluate(() => { arena.match.fighters[0].ult = 100; }); await a.waitForTimeout(600);
  await a.keyboard.press('f'); await until(a, () => arena.match.fighters[0].ult < 50);
  await a.keyboard.press('3'); assert.equal(await me(a, 'pick'), 2);

  // Pause hält an, danach geht es weiter bis zum Ergebnis
  await a.waitForTimeout(300); await a.keyboard.press('p'); await a.waitForSelector('#pause[open]'); await shot(a, 'pause');
  const t0 = await a.evaluate(() => arena.match.clock); await a.waitForTimeout(400); assert.equal(await a.evaluate(() => arena.match.clock), t0);
  await click(a, 'resume'); await a.evaluate(() => { arena.match.clock = .5; });
  await a.waitForSelector('#end[open]', { timeout: 30000 }); await a.waitForTimeout(500); await shot(a, 'end');
  await click(a, 'again'); await fight(a); await a.keyboard.press('p'); await click(a, 'quit'); await a.waitForSelector('#menu:not([hidden])');
  console.log('Bot-Kampf, Steuerung, Waffen, Pause und Ergebnis bestanden');

  // Privater Raum mit zwei Menschen, Bots füllen auf
  const b = await page();
  await click(a, 'multi'); await click(a, 'host'); await a.waitForSelector('#room:not([hidden]) #roomCode:not(:empty)');
  const code = await a.locator('#roomCode').textContent();
  await click(b, 'multi'); await b.fill('#code', code); await b.locator('#join button').click();
  await until(a, () => document.querySelectorAll('#seats > div:not(.empty)').length === 2); await shot(a, 'room');
  await click(a, 'beginRoom'); for (const p of [a, b]) await fight(p);
  assert.equal(await b.evaluate(() => arena.match.fighters.length), 4); assert.notEqual(await a.evaluate(() => arena.me), await b.evaluate(() => arena.me));
  await until(b, () => arena.match.fighters[arena.me].alive);
  const seat = await b.evaluate(() => arena.me), q0 = await a.evaluate(i => ({ ...arena.match.fighters[i] }), seat);
  await b.keyboard.down('w'); await until(a, ([i, x, z]) => Math.hypot(arena.match.fighters[i].x - x, arena.match.fighters[i].z - z) > 1.2, [seat, q0.x, q0.z]); await b.keyboard.up('w');
  await a.waitForTimeout(4000); await shot(a, 'online-a'); await shot(b, 'online-b');
  await b.reload(); await b.waitForSelector('#game:not([hidden])', { timeout: 20000 }); assert.equal(await b.evaluate(() => arena.me), seat);
  console.log('Online-Raum, Bewegung beim anderen und Rückkehr bestanden');
  await a.context().close(); await b.context().close();

  // Hochformat mit Touch
  const c = await page({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  await shot(c, 'touch-menu'); await click(c, 'solo'); await click(c, 'start'); await fight(c); await c.waitForTimeout(900); await shot(c, 'touch');
  assert(await c.locator('#stick').isVisible(), 'Touch-Knöpfe sichtbar');
  const overflow = await c.evaluate(() => document.documentElement.scrollWidth > innerWidth); assert(!overflow, 'Nichts ragt über den Rand');
  console.log('Touch bestanden');
  assert.deepEqual(errors, []);
} catch (e) { console.error(errors.join('\n')); throw e; }
finally { await browser.close(); server.close(); server.closeAllConnections?.(); }
process.exit(0);
