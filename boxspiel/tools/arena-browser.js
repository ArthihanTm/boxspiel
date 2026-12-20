// Spielt die Arena in echtem Chrome durch: Tastatur, Verletzungen, Ergebnis, Online-Raum, Touch.
// CHROME_PATH zeigt auf Chrome oder Chromium, SHOTS=Ordner speichert Bilder, GPU=1 nutzt die Grafikkarte.
import { chromium } from 'playwright-core';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { arenaServer } from '../server.js';
import { WEAPONS, gunList } from '../js/brawl/weapons.js';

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
  // Am Anfang gibt es nur drei Waffen, gesperrte lassen sich ansehen, aber nicht nehmen
  const index = id => WEAPONS.findIndex(w => w.id === id);
  assert.equal(await a.locator('#weapons button:not(.locked)').count(), 3);
  await a.locator('#weapons .locked').first().click(); assert(await a.locator('#cardLock').isVisible()); await shot(a, 'menu-locked');
  await a.locator('#weapons button').first().click(); assert(!await a.locator('#cardLock').isVisible());
  await click(a, 'openSlots'); assert(await a.locator('#spin').isDisabled(), 'Ohne Geld keine Runde'); await shot(a, 'slots-empty'); await a.keyboard.press('Escape');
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
  await a.keyboard.press('3'); assert.equal(await me(a, 'pick'), index('shield')); await a.keyboard.press('4'); assert.equal(await me(a, 'pick'), index('shield'));

  // Pause hält an, danach geht es weiter bis zum Ergebnis
  await a.waitForTimeout(300); await a.keyboard.press('p'); await a.waitForSelector('#pause[open]'); await shot(a, 'pause');
  const t0 = await a.evaluate(() => arena.match.clock); await a.waitForTimeout(400); assert.equal(await a.evaluate(() => arena.match.clock), t0);
  await click(a, 'resume'); await a.evaluate(() => { arena.match.clock = .5; });
  await a.waitForSelector('#replay:not([hidden])', { timeout: 30000 }); assert(!await a.locator('#scores').isVisible()); assert.match(await a.locator('#replayWhat').textContent(), /\w/);
  await a.waitForTimeout(2300); await shot(a, 'replay-1'); await a.waitForTimeout(900); await shot(a, 'replay-2'); await a.waitForSelector('#end[open]', { timeout: 15000 }); assert(await a.locator('#replay').isHidden()); await a.waitForTimeout(500); await shot(a, 'end');
  const stash = () => a.evaluate(() => JSON.parse(localStorage['box-arena-wallet'] ?? '{"money":0,"owned":[]}'));
  const gold = 100 + await me(a, 'kills'); assert.equal((await stash()).money, gold, 'Sieg und Kills bringen Geld'); assert(await a.locator('#prize').isVisible());
  await click(a, 'again'); await fight(a); await a.keyboard.press('p'); await click(a, 'quit'); await a.waitForSelector('#menu:not([hidden])');
  // Zwei Runden am Automaten, danach ist das Geld weg
  await click(a, 'openSlots');
  for (const left of [gold - 50, gold - 100]) {
    await click(a, 'spin'); await a.waitForTimeout(700); await shot(a, 'slots-spin'); assert.equal((await stash()).money, left); assert(await a.evaluate(() => { const d = document.getElementById('slots'); return d.scrollHeight <= d.clientHeight + 1; }), 'Automat passt ins Bild');
    await a.waitForSelector('#useWeapon:not([hidden])'); await shot(a, 'slots-' + (left >= 50 ? 50 : 0));
  }
  assert(await a.locator('#spin').isDisabled()); await click(a, 'useWeapon'); await a.waitForSelector('#slots:not([open])', { state: 'attached' });
  assert.equal(await a.locator('#weapons button:not(.locked)').count(), (await stash()).owned.length); await shot(a, 'menu-after');
  console.log('Bot-Kampf, Steuerung, Waffen, Automat, Pause und Ergebnis bestanden');

  // Auf Kills und ohne Maus: nur Tasten, Ziel sucht sich von selbst
  const k = await page(); await click(k, 'solo'); await k.locator('#soloOptions label', { hasText: 'By kills' }).click();
  assert.equal(await k.locator('#soloOptions legend', { hasText: /^Time$/ }).count(), 0); await k.locator('#setup .noMouse').click(); await k.locator('#chaos').click(); await shot(k, 'setup-kills');
  await k.locator('#start').focus(); await k.keyboard.press('Enter'); await fight(k); await calm(k); await k.waitForTimeout(500);
  assert.notEqual(await k.evaluate(() => arena.input.target), null); assert.equal(await k.evaluate(() => document.pointerLockElement), null);
  const first = await k.evaluate(() => arena.input.target); await k.keyboard.press('Tab'); assert.notEqual(await k.evaluate(() => arena.input.target), first, 'Tab wechselt');
  await k.waitForTimeout(400); await shot(k, 'keys'); assert.match(await k.locator('#goalText').textContent(), /Goal: \d+ kills/);
  await k.keyboard.down('w'); await k.keyboard.down('j'); await until(k, () => arena.match.fighters[0].kills > 0); await k.keyboard.up('w'); await k.keyboard.up('j');
  await k.keyboard.press('k'); await until(k, () => arena.match.fighters[0].cd > 0);
  await k.evaluate(() => { arena.match.fighters[0].ult = 100; }); await k.waitForTimeout(900); await k.keyboard.press('l'); await until(k, () => arena.match.fighters[0].ult < 60);
  await k.evaluate(() => { arena.match.fighters[0].score = arena.match.goal; }); await k.waitForSelector('#replay:not([hidden])'); await k.waitForTimeout(1200); await k.keyboard.press('Space'); await k.waitForSelector('#end[open]', { timeout: 1500 }); await k.context().close();
  // Gun Game: Axt, dann nächste Waffe, Geld auch ohne Sieg
  const g = await page(); await click(g, 'solo'); await g.locator('#soloOptions label', { hasText: 'Gun Game' }).click();
  assert.deepEqual(await g.locator('#soloOptions fieldset', { hasText: 'Goal (weapons)' }).locator('label').allTextContents().then(l => l.map(t => t.trim())), ['10', '20', '30', '40']);
  await g.locator('#soloOptions label', { hasText: /^\s*20\s*$/ }).click(); await shot(g, 'setup-gungame'); await click(g, 'start'); await fight(g); await calm(g);
  assert.equal(await me(g, 'weapon'), index('wood')); assert.equal(await g.locator('#goalText').textContent(), 'Weapon 1 of 20');
  for (let i = 0; i < 12 && !await me(g, 'kills'); i++) { await g.evaluate(() => { const [f, o] = arena.match.fighters; f.safe = o.safe = 0; o.x = f.x + Math.sin(f.yaw) * 1.9; o.z = f.z + Math.cos(f.yaw) * 1.9; o.y = f.y; arena.input.face(f.yaw); }); await g.keyboard.down('j'); await g.waitForTimeout(350); await g.keyboard.up('j'); await g.waitForTimeout(250); }
  assert.equal(await me(g, 'weapon'), gunList(20)[1]); await shot(g, 'gungame');
  await g.evaluate(() => { const f = arena.match.fighters; f[1].score = 20; f[2].score = 5; }); await g.waitForSelector('#end[open]'); await g.waitForTimeout(400); await shot(g, 'gungame-end');
  assert.equal(await g.evaluate(() => JSON.parse(localStorage['box-arena-wallet']).money), 10 + await me(g, 'kills')); await g.context().close();
  // Vor dem Kampf drei Waffen aussuchen, danach gibt es nur diese drei
  const w = await page(), tap = name => w.locator(`#weapons button[title="${name}"]`).click(), kit = () => w.evaluate(() => [...document.querySelectorAll('#kit button')].map(b => b.title));
  await w.evaluate(owned => localStorage.setItem('box-arena-wallet', JSON.stringify({ money: 0, owned })), WEAPONS.map(d => d.id)); await w.reload();
  for (const n of ['The Moon', 'Laser Salmon', 'Disco Axe']) await tap(n); assert.deepEqual(await kit(), ['The Moon', 'Laser Salmon', 'Disco Axe']);
  await tap('Laser Salmon'); assert.deepEqual(await kit(), ['The Moon', 'Laser Salmon', 'Disco Axe'], 'Nochmal antippen ändert nichts'); await tap('Voodoo Doll');
  const three = ['The Moon', 'Voodoo Doll', 'Disco Axe']; assert.deepEqual(await kit(), three, 'Der markierte Platz wird ersetzt'); await shot(w, 'kit'); await w.reload(); await w.waitForSelector('#menu:not([hidden])'); assert.deepEqual(await kit(), three, 'Auswahl bleibt gespeichert');
  await click(w, 'solo'); await click(w, 'start'); await fight(w); await calm(w); const named = async () => WEAPONS[await me(w, 'weapon')].name; assert.equal(await named(), three[0]);
  const next = () => w.locator('#pickName').textContent(), expect = async n => { await w.waitForTimeout(120); assert.equal(await next(), 'Next weapon: ' + three[(n + 9) % 3]); };
  await w.keyboard.down('d'); await w.evaluate(() => Object.assign(arena.match.fighters[0], { alive: false, hp: 0, wait: 9 })); await w.waitForTimeout(200);
  assert.deepEqual(await w.locator('#picks button:visible').evaluateAll(l => l.sort((a, b) => a.style.order - b.style.order).map(b => b.title)), three); assert(await w.locator('#pages').isHidden());
  await w.keyboard.down('d'); await w.waitForTimeout(150); await expect(0); await w.keyboard.up('d'); // Laufen blättert nicht
  for (let i = 1; i <= 4; i++) { await w.keyboard.press(i % 2 ? 'd' : 'ArrowRight'); await expect(i); }
  await shot(w, 'picks'); await w.mouse.wheel(0, 100); await w.waitForTimeout(200); await expect(5); await w.keyboard.press('a'); await expect(4);
  await w.keyboard.press('3'); await expect(2); await w.keyboard.press('4'); await expect(2); await w.keyboard.press('2'); await expect(1);
  await w.evaluate(() => { arena.match.fighters[0].wait = 0; }); await until(w, () => arena.match.fighters[0].alive); assert.equal(await named(), three[1]); await w.context().close();
  console.log('Waffenwahl nach dem Tod bestanden');
  // Übungsplatz: alle Waffen trotz leerer Sammlung, Puppe nimmt Schaden und kämpft nicht
  const t = await page(); await click(t, 'practice'); await t.waitForTimeout(700); const dummy = key => t.evaluate(k => arena.match.fighters[1][k], key); await shot(t, 'practice');
  assert.equal(await t.evaluate(() => arena.match.phase), 'fight'); const gun = await me(t, 'weapon'); await t.keyboard.press('b'); await t.waitForTimeout(150); assert.notEqual(await me(t, 'weapon'), gun); await t.keyboard.press('v'); await t.waitForTimeout(150); assert.equal(await me(t, 'weapon'), gun);
  await t.mouse.wheel(0, 100); await t.waitForTimeout(150); assert.notEqual(await me(t, 'weapon'), gun);
  await t.keyboard.press('p'); await t.waitForSelector('#trials:not([hidden])'); assert.equal(await t.locator('#trials button').count(), WEAPONS.length); await shot(t, 'practice-pick');
  await t.locator('#trials button[aria-label="Pistol"]').click(); await t.waitForTimeout(200); assert.equal(await me(t, 'weapon'), index('pistol'));
  await t.keyboard.down('j'); await until(t, () => arena.match.fighters[1].hp < 950); await t.keyboard.up('j'); await t.waitForTimeout(150); await shot(t, 'practice-hit'); const shown = Number(await t.locator('#clock').textContent()); assert.ok(shown > 40 && Math.abs(shown - (1000 - await dummy('hp'))) < 2, 'Schaden ' + shown);
  await t.keyboard.press('f'); await t.waitForTimeout(500); assert.equal(await me(t, 'hp'), 200); await until(t, () => arena.match.fighters[1].hp === 1000); assert.ok(await dummy('alive'));
  await t.keyboard.press('p'); await click(t, 'quit'); await t.waitForSelector('#menu:not([hidden])'); assert.deepEqual(await t.evaluate(() => JSON.parse(localStorage['box-arena-wallet'] ?? '{"owned":[]}').owned.length <= 3), true);
  await t.locator('#weapons button[aria-label^="The Moon"]').click(); await click(t, 'practice'); await t.waitForTimeout(300); assert.equal(await me(t, 'weapon'), index('moon')); await t.context().close();
  console.log('Übungsplatz bestanden');
  // Perks: drehen, auf eine Waffe stecken, im Kampf dabeihaben
  const s = await page(), wallet = () => s.evaluate(() => JSON.parse(localStorage['box-arena-wallet']));
  await s.evaluate(() => localStorage.setItem('box-arena-wallet', JSON.stringify({ money: 160, owned: [], perks: { corpse: 1, sharp: 2 } }))); await s.reload(); await s.waitForSelector('#menu:not([hidden])');
  await click(s, 'openSlots'); await s.locator('#slotTabs [data-kind=perk]').click(); assert.equal(await s.locator('#price').textContent(), '75'); await shot(s, 'perk-slots');
  await click(s, 'spin'); await s.waitForSelector('#useWeapon:not([hidden])'); assert((await wallet()).money >= 85); assert(await s.evaluate(() => { const d = document.getElementById('slots'); return d.scrollHeight <= d.clientHeight + 1; }), 'Perk-Automat passt ins Bild'); await shot(s, 'perk-won');
  await click(s, 'slotInfo'); await s.waitForTimeout(250); await shot(s, 'perk-odds'); await s.locator('#slotOdds .close').click(); await click(s, 'useWeapon'); await s.waitForSelector('#perkBox[open]'); await s.waitForTimeout(300);
  await s.locator('#perkGrid [aria-label^="Final Form"]').click(); const got = await s.locator('#perkGrid button:not(.locked)').count(); assert([2, 3].includes(got)); await s.locator('#perkGrid [aria-label^="Corpse Bomb"]').click(); await shot(s, 'perk-box'); await click(s, 'perkPut'); await s.waitForSelector('#perkBox:not([open])', { state: 'attached' });
  assert.deepEqual((await wallet()).worn, { wood: 'corpse' }); await shot(s, 'perk-menu'); await s.reload(); await s.waitForSelector('#menu:not([hidden])'); assert.equal(await s.locator('#kit .badge:visible').count(), 1);
  await click(s, 'solo'); await s.locator('#chaos').evaluate(e => { if (e.getAttribute('aria-pressed') === 'true') e.click(); }); await click(s, 'start'); await fight(s); await calm(s); await s.waitForTimeout(200);
  assert.equal(await me(s, 'perk'), 'corpse'); assert(await s.evaluate(() => arena.match.fighters.slice(1).every(f => f.perk && f.lv === 1)), 'Bots haben auch Perks'); assert(await s.locator('#perkImg').isVisible()); await shot(s, 'perk-fight');
  await s.keyboard.press('p'); await click(s, 'quit'); await click(s, 'practice'); await s.waitForTimeout(400); await s.keyboard.press('p'); await s.waitForSelector('#perkTrials:not([hidden])'); await s.locator('#perkTrials button[aria-label="Sharpened"]').click(); await s.locator('#perkTrials').scrollIntoViewIfNeeded(); await shot(s, 'perk-trials');
  await click(s, 'resume'); await s.waitForTimeout(200); assert.equal(await me(s, 'perk'), 'sharp'); await s.keyboard.press('b'); await s.waitForTimeout(200); assert.equal(await me(s, 'perk'), 'sharp');
  // Online nimmt man sie mit, der Gastgeber kann sie abschalten
  await s.keyboard.press('p'); await click(s, 'quit'); await click(s, 'multi'); await click(s, 'host'); await s.waitForSelector('#roomCode:not(:empty)'); await click(s, 'beginRoom'); await fight(s); await s.waitForTimeout(300); assert.equal(await me(s, 'perk'), 'corpse');
  await s.keyboard.press('p'); await click(s, 'quit'); await click(s, 'multi'); await click(s, 'host'); await s.waitForSelector('#roomCode:not(:empty)'); await s.locator('#roomOptions fieldset', { has: s.locator('legend', { hasText: 'Perks' }) }).locator('label', { hasText: 'Off' }).click(); await s.waitForTimeout(200);
  await click(s, 'beginRoom'); await fight(s); await s.waitForTimeout(300); assert.equal(await me(s, 'perk'), undefined); await s.context().close();
  console.log('Perks bestanden');
  // Pfeiltasten drehen die Kamera
  const r = await page(); await click(r, 'solo'); await shot(r, 'setup-zeit'); await click(r, 'start'); await fight(r); await calm(r);
  const turn = (await me(r)).yaw; await r.keyboard.down('ArrowRight'); await r.waitForTimeout(500); await r.keyboard.up('ArrowRight'); assert(Math.abs((await me(r)).yaw - turn) > .3, 'Pfeil dreht'); await r.context().close();
  console.log('Kampf auf Kills ohne Maus und Pfeiltasten bestanden');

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

  // Raum ohne Bots zu zweit, danach gibt einer auf
  const x = await page(), y = await page();
  await click(x, 'multi'); await click(x, 'host'); await x.waitForSelector('#room:not([hidden]) #roomCode:not(:empty)');
  await x.locator('#roomOptions label', { hasText: 'No bots' }).click(); await until(x, () => document.getElementById('beginRoom').disabled); await shot(x, 'nobots-alone');
  await click(y, 'multi'); await y.fill('#code', await x.locator('#roomCode').textContent()); await y.locator('#join button').click();
  await until(x, () => !document.getElementById('beginRoom').disabled); await shot(x, 'nobots-room'); await click(x, 'beginRoom'); for (const p of [x, y]) await fight(p);
  assert.equal(await y.evaluate(() => arena.match.fighters.filter(f => !f.bot).length + '/' + arena.match.fighters.length), '2/2'); await y.waitForTimeout(900); await shot(y, 'nobots');
  await y.keyboard.press('p'); await click(y, 'quit'); await x.waitForSelector('#end[open]', { timeout: 15000 }); assert.equal(await x.locator('#endTitle').textContent(), 'You win!'); await shot(x, 'nobots-end');
  await click(y, 'multi'); await click(y, 'quick'); await until(y, () => /Random mode: \w/.test(document.getElementById('roomText').textContent)); await shot(y, 'quick');
  // Gastgeber stellt alles selbst ein, der Gast sieht es nur
  const h = await page(), v = await page(); await click(h, 'multi'); await click(h, 'host'); await h.waitForSelector('#roomCode:not(:empty)');
  await click(v, 'multi'); await v.fill('#code', await h.locator('#roomCode').textContent()); await v.locator('#join button').click(); await until(h, () => document.querySelectorAll('#seats > div:not(.empty)').length === 2);
  const choose = async (title, text) => { await h.locator('#roomOptions fieldset', { has: h.locator('legend', { hasText: title }) }).locator('label', { hasText: text }).first().click(); await h.waitForTimeout(150); };
  const number = title => h.locator('#roomOptions fieldset', { has: h.locator('legend', { hasText: title }) }).locator('.own input');
  await number('Time').fill('7'); await number('Time').press('Enter'); await until(v, () => document.querySelector('#roomOptions .own.on input')?.value === '7'); assert(await v.locator('#roomOptions .own input').isDisabled());
  await choose('Match ends', 'By kills'); await number('Goal').fill('3'); await v.locator('#leaveRoom').click(); await until(h, () => document.querySelectorAll('#seats > div:not(.empty)').length === 1); assert.equal(await number('Goal').inputValue(), '3', 'Tippen bleibt erhalten'); await number('Goal').press('Enter'); await h.waitForTimeout(150);
  await choose('Fighters', '2'); await choose('Random events', 'Off'); await choose('Weapons', 'Random'); await choose('Health', '150%'); await choose('Respawn', 'Fast'); await choose('Ultimates', 'Fast'); await shot(h, 'room-rules');
  await click(h, 'beginRoom'); await fight(h); assert.deepEqual(await h.evaluate(() => { const m = arena.match; return [m.goal, m.events, m.random, m.fighters.length, m.fighters[0].max, m.back, m.fighters[0].rate]; }), [3, false, true, 2, 300, 1, 3]);
  assert.match(await h.locator('#goalText').textContent(), /Goal: 3 kills/); await shot(h, 'room-rules-fight'); await h.context().close(); await v.context().close();
  console.log('Eigene Regeln im Raum bestanden');
  console.log('Raum ohne Bots und schnelles Spiel bestanden'); await x.context().close(); await y.context().close();

  // Hochformat mit Touch
  const c = await page({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }); await c.evaluate(owned => localStorage.setItem('box-arena-wallet', JSON.stringify({ money: 0, owned })), WEAPONS.map(d => d.id)); await c.reload();
  await shot(c, 'touch-menu'); await click(c, 'openSlots'); await c.waitForTimeout(400); await shot(c, 'touch-slots'); await c.locator('#slots [data-close]').click(); await click(c, 'solo'); await click(c, 'start'); await fight(c); await c.waitForTimeout(900); await shot(c, 'touch');
  assert(await c.locator('#stick').isVisible(), 'Touch-Knöpfe sichtbar');
  // Tot eine Waffe antippen, auch wenn darunter die Fläche zum Umsehen liegt
  await c.evaluate(() => Object.assign(arena.match.fighters[0], { alive: false, hp: 0, wait: 9 })); const last = c.locator('#picks button:not([hidden])').last(), title = await last.getAttribute('title');
  await last.click({ timeout: 5000 }); await c.waitForTimeout(200); assert.equal(await c.locator('#pickName').textContent(), 'Next weapon: ' + title); await shot(c, 'picks-touch');
  const overflow = await c.evaluate(() => document.documentElement.scrollWidth > innerWidth); assert(!overflow, 'Nichts ragt über den Rand');
  console.log('Touch bestanden');
  assert.deepEqual(errors, []);
} catch (e) { console.error(errors.join('\n')); throw e; }
finally { await browser.close(); server.close(); server.closeAllConnections?.(); }
process.exit(0);
