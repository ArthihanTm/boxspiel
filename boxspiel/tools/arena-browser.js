// Spielt die Arena in echtem Chrome durch: Tastatur, Verletzungen, Ergebnis, Online-Raum, Touch.
// CHROME_PATH zeigt auf Chrome oder Chromium, SHOTS=Ordner speichert Bilder, GPU=1 nutzt die Grafikkarte.
import { createHmac } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { WebSocketServer } from 'ws';
import { chromium } from 'playwright-core';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { arenaServer } from '../server.js';
import { WEAPONS, gunList } from '../js/brawl/weapons.js';
import { PERKS, perkText } from '../js/brawl/perks.js';
import { dayOf, pickFor } from '../js/brawl/quests.js';
import { BOXERS } from '../js/roster.js';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findPostgres, startPostgres } from './pg.js';
import { ROYALE } from '../js/royale/rules.js';
import { openDb, migrate } from '../server/db.js';
import { createAccounts, settings } from '../server/accounts.js';

const server = arenaServer({ royaleWait: 4000 });
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: process.env.GPU ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--enable-unsafe-swiftshader'] });
const errors = [];
const page = async (o = {}) => {
  const context = await browser.newContext({ viewport: { width: 1000, height: 640 }, ...o }), p = await context.newPage();
  // Die Tagesaufgaben gelten als geschafft, sonst hängt das verdiente Geld vom Datum ab
  await context.addInitScript(([day, have]) => localStorage.setItem('box-quests', JSON.stringify({ day, have })), [dayOf(), Object.fromEntries(pickFor(dayOf()).map(q => [q.id, q.goal]))]);
  p.on('pageerror', e => errors.push(e.stack)); p.on('console', m => { if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text()); });
  await p.goto(url); await p.waitForFunction(() => window.arena && document.getElementById('loading').hidden); return p;
};
// Auf dem Handy steckt das Spiel in einem Rahmen (turn.js)
const handheld = async viewport => {
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true }), p = await context.newPage();
  p.on('pageerror', e => errors.push(e.stack)); p.on('console', m => { if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text()); });
  await context.addInitScript(owned => localStorage.setItem('box-arena-wallet', JSON.stringify({ money: 0, owned })), WEAPONS.map(d => d.id));
  await p.goto(url); const frame = await (await p.waitForSelector('iframe')).contentFrame();
  await frame.waitForFunction(() => window.arena && document.getElementById('loading').hidden); return { page: p, frame };
};
// Belohnungen, Shop, Aufträge, Waffentest, Steuerung und Einstellungen liegen im Menü hinter einem Knopf
const unfold = l => l.evaluate(el => { if (el.closest('#more')?.hidden) document.getElementById('moreButton').click(); });
const click = async (p, id) => { const l = p.locator('#' + id); await unfold(l); await l.click({ timeout: 9000 }); };
// Perk und Skin einer Waffe stehen in ihren Einzelheiten
const gear = async (p, id, press = l => l.click()) => { await press(p.locator('#inspectWeapon')); await press(p.locator('#' + id)); assert(await p.locator('#details').isHidden(), 'die Einzelheiten machen Platz'); };
const shot = (p, name) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) : null;
const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 40000 });
const fight = p => until(p, () => window.arena.match?.phase === 'fight');
const me = (p, key) => p.evaluate(k => { const f = arena.match.fighters[arena.me]; return k ? f[k] : { x: f.x, y: f.y, z: f.z, yaw: f.yaw }; }, key);
const calm = p => p.evaluate(() => { arena.setBots(arena.match.fighters.map((f, i) => i ? () => ({ move: [0, 0], yaw: f.yaw, pitch: 0 }) : null)); });

// Zielfernrohr des Giraffengewehrs: gehalten mit Maus oder Taste, auf Touch ein Schalter, die Rolle beendet es
async function checkScope(touch) {
  const held = touch && await handheld({ width: 844, height: 390 }), p = held ? held.frame : await page(), screen = held ? held.page : p, on = () => p.locator('#scope').isVisible();
  await click(p, 'practice'); await p.waitForTimeout(400); await p.evaluate(async () => { const { indexOf } = await import('/js/brawl/weapons.js'); arena.match.fighters[0].weapon = indexOf('giraffe'); arena.tick(.3); });
  const tick = s => p.evaluate(s => arena.tick(s), s), mouse = (type, button) => p.locator('#c').dispatchEvent(type, { button });
  if (touch) {
    assert.equal(await p.locator('#touchAbility span').textContent(), 'Scope'); await p.locator('#touchAbility').tap(); await tick(.4); assert(await on()); assert.equal(await p.locator('#touchAbility').getAttribute('aria-pressed'), 'true'); await shot(screen, 'scope-touch');
    await p.locator('#touchAbility').tap(); await tick(.3); assert(!await on(), 'zweites Tippen beendet es');
    await p.locator('#touchAbility').tap(); await tick(.3); await p.locator('#touch [data-do=roll]').tap(); await tick(1.2); assert(!await on(), 'die Rolle beendet es'); await p.locator('#touchAbility').tap(); await tick(.3); assert(await on(), 'ein Tippen genügt danach');
  } else {
    assert.match(await p.locator('#hintLine').textContent(), /scope|capture/i); await mouse('mousedown', 2); await tick(.4); assert(await on()); assert(await p.evaluate(() => arena.view.zoom > 1.8 && arena.view.cam.fov < 45)); await shot(p, 'scope'); await p.evaluate(() => dispatchEvent(new MouseEvent('mouseup', { button: 2 }))); await tick(.4); assert(!await on());
    await screen.keyboard.down('k'); await tick(.3); assert(await on()); await screen.keyboard.press('q'); await tick(1.2); assert(!await on(), 'die Rolle beendet es'); await screen.keyboard.up('k'); await tick(.1); await screen.keyboard.down('c'); await tick(.3); assert(await on()); await screen.keyboard.up('c'); await tick(.3); assert(!await on());
  }
  await p.evaluate(() => document.getElementById('pauseKey').click()); await p.waitForSelector('#pause[open]'); await p.waitForTimeout(300); // sonst baut das Spiel die Pause erst beim Schließen, und Chrome meldet deren Bilder als Fehler
  await screen.context().close(); console.log('Zielfernrohr bestanden' + (touch ? ' (Touch)' : ''));
}

// Konten im Browser: Gast, Umzug des alten Stands, Automat, Bot-Kampf, Anmelden, zweites Gerät, Löschen und Ausfall der Datenbank
async function checkAccounts() {
  if (!findPostgres()) { console.log('Konten übersprungen: kein PostgreSQL gefunden'); return; }
  const folder = await mkdtemp(join(tmpdir(), 'rampaws-')), own = await startPostgres(folder), db = openDb(own.url); await migrate(db);
  const codes = new Map(), accounts = createAccounts({ ...settings({}), url: own.url, mail: async (to, code) => { codes.set(to, code); }, log() {} }), srv = arenaServer({ accounts }); srv.listen(0, '127.0.0.1'); await once(srv, 'listening');
  const at = 'http://127.0.0.1:' + srv.address().port + '/', contexts = [];
  const visit = async (o = {}, wallet = null) => {
    const context = await browser.newContext({ viewport: { width: 1300, height: 800 }, ...o }), p = await context.newPage(); contexts.push(context); p.on('pageerror', e => errors.push(e.stack));
    if (wallet) await context.addInitScript(w => { if (!localStorage.getItem('box-arena-wallet')) localStorage.setItem('box-arena-wallet', JSON.stringify(w)); }, wallet);
    await p.goto(at); const f = o.isMobile ? await (await p.waitForSelector('iframe')).contentFrame() : p;
    await f.waitForFunction(() => window.arena && document.getElementById('loading').hidden); await f.waitForFunction(() => localStorage.getItem('box-account'), null, { timeout: 6000 }); return { p: f, page: p, context };
  };
  const money = p => p.locator('#money').textContent(), openIt = async p => { await p.evaluate(() => document.getElementById('settings').click()); await p.locator('#openAccount').click(); await p.waitForSelector('#accountBox[open]'); };
  const signIn = async (p, mail) => { await p.locator('#accountEmail').fill(mail); await p.locator('#accountMail button').click(); await p.waitForSelector('#accountCode:not([hidden])'); await p.locator('#accountOtp').fill(codes.get(mail)); await p.locator('#accountCode .yellow').click(); await p.waitForFunction(m => document.getElementById('accountState').textContent.includes(m), mail); };
  try {
    const { p, page } = await visit({}, { money: 5000, owned: ['saw'], perks: { sharp: 2 }, worn: { saw: 'sharp' } });
    await until(p, () => document.getElementById('money').textContent === '2000'); assert.match(await p.locator('#movedNote').textContent(), /2,000 coins moved.*the most/); await shot(page, 'account-moved'); await p.locator('#movedNote button').click();
    await p.locator('#openSlots').click(); await p.locator('#spin').click(); await p.locator('#skipSpin').click(); await p.waitForSelector('#useWeapon:not([hidden])'); assert.equal(await money(p), '1950'); await p.keyboard.press('Escape');
    await p.reload(); await p.waitForFunction(() => window.arena && document.getElementById('loading').hidden); await p.waitForTimeout(500); assert.equal(await money(p), '1950', 'Neuladen ändert nichts'); assert(await p.locator('#movedNote').isHidden());
    // Bot-Kampf gewinnen: der Lohn kommt vom Server
    await p.locator('#solo').click(); await p.locator('#start').click(); await until(p, () => arena.match && document.body.dataset.mode === 'play');
    await p.evaluate(() => { const m = arena.match; m.phase = 'fight'; m.fighters[0].kills = m.goal ?? 15; m.fighters[0].score = m.goal ?? 15; m.clock = .05; arena.setBots(m.fighters.map(() => () => ({ move: [0, 0] }))); arena.tick(.2); });
    for (let i = 0; i < 40 && !await p.evaluate(() => document.getElementById('end').open); i++) { await p.evaluate(() => { document.getElementById('replaySkip')?.click(); arena.tick(.5); }); await p.waitForTimeout(100); }
    await p.waitForFunction(() => document.getElementById('end').open && /You now have/.test(document.getElementById('prizeNote').textContent), null, { timeout: 8000 }); await shot(page, 'account-prize');
    const earned = Number(await p.locator('#prizeSum').textContent()); assert(earned > 0); await p.locator('#toMenu').click(); assert(Number(await money(p)) >= 1950 + earned);
    const { rows } = await db.query("select reason, offline from ledger where reason = 'bots'"); assert.deepEqual(rows, [{ reason: 'bots', offline: true }]);
    // Anmelden, zweites Gerät am Handy, dann löschen
    const total = await money(p); await openIt(p); await shot(page, 'account-guest'); await signIn(p, 'spieler@example.com'); await shot(page, 'account-linked');
    const phone = await visit({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); await openIt(phone.p); await shot(phone.page, 'account-touch'); await signIn(phone.p, 'spieler@example.com'); assert.equal(await money(phone.p), total, 'derselbe Stand auf dem zweiten Gerät');
    await phone.p.locator('#accountDelete').tap(); await shot(phone.page, 'account-delete'); await phone.p.locator('#accountGone').tap(); await phone.p.waitForFunction(() => /deleted/.test(document.getElementById('accountNote').textContent)); assert.equal(await money(phone.p), '0');
    // Datenbank weg: das Spiel sagt es und läuft weiter
    await own.stop(); const off = await visit().catch(() => null); assert.equal(off, null, 'ohne Datenbank gibt es kein Konto zum Merken'); const q = contexts.at(-1).pages()[0]; await q.waitForSelector('#saveNote:not([hidden])'); await shot(q, 'account-down');
    await q.locator('#solo').click(); await q.locator('#start').click(); await until(q, () => arena.match && document.body.dataset.mode === 'play');
    console.log('Konten bestanden');
  } finally { for (const c of contexts) await c.close(); srv.closeAllConnections(); srv.close(); await db.end(); await accounts.stop(); await own.stop(); await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

// Zwei Fremde in schnellen Kämpfen, einer am Rechner, einer am Handy: vom Beitritt bis zu Lohn und Trophäen.
// Damit eine Runde nicht zehn Minuten dauert, spult der Test den Kampf auf dem Server vor.
async function checkFinals() {
  if (!findPostgres()) { console.log('Rundenende übersprungen: kein PostgreSQL gefunden'); return; }
  let hall; const upgrade = WebSocketServer.prototype.handleUpgrade; WebSocketServer.prototype.handleUpgrade = function (...a) { hall = this; return upgrade.apply(this, a); };
  const folder = await mkdtemp(join(tmpdir(), 'rampaws-')), own = await startPostgres(folder), db = openDb(own.url); await migrate(db);
  const accounts = createAccounts({ ...settings({}), url: own.url, mail: async () => {}, log() {} }), srv = arenaServer({ accounts, wait: 3000, royaleWait: 3000, after: 30000 }); srv.listen(0, '127.0.0.1'); await once(srv, 'listening');
  const contexts = [await browser.newContext({ viewport: { width: 1366, height: 768 } }), await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })], screens = [], p = [];
  for (const c of contexts) { const s = await c.newPage(); screens.push(s); s.on('pageerror', e => errors.push(e.stack)); await s.goto('http://127.0.0.1:' + srv.address().port); const f = c === contexts[1] ? await (await s.waitForSelector('iframe')).contentFrame() : s; p.push(f); await f.waitForFunction(() => window.arena && document.getElementById('loading').hidden && !document.getElementById('openShop').hidden); }
  const room = () => [...hall.clients].find(c => c.player)?.player.room, both = (f, arg) => Promise.all(p.map(x => x.waitForFunction(f, arg, { timeout: 30000 }))), seats = () => Promise.all(p.map(x => x.evaluate(() => arena.me))), press = (i, id) => i ? p[1].locator('#' + id).tap() : p[0].locator('#' + id).click();
  const push = async () => { await p[0].evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' }))); await screens[0].waitForTimeout(1500); await p[0].evaluate(() => dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' }))); };
  const finals = async name => { for (const i of [0, 1]) { await p[i].waitForSelector('#end[open]', { timeout: 25000 }).catch(() => {}); await screens[i].waitForTimeout(700); await shot(screens[i], `finals-${name}-${i ? 'touch' : 'desktop'}`); } return Promise.all(p.map(x => x.evaluate(() => [document.getElementById('endRoad').hidden, document.getElementById('endTrophies').textContent, document.getElementById('endRoadText').textContent]))); };
  try {
    for (const i of [0, 1]) { await press(i, 'multi'); await press(i, 'quick'); }
    for (let n = 0; n < 100 && [...hall.clients].filter(c => c.player).length < 2; n++) await screens[0].waitForTimeout(50); Object.assign(room().options, { mode: 'ffa', end: 'goal', goal: 50 });
    await both(() => arena.match && arena.mode === 'play'); let [a, b] = await seats(); assert.notEqual(a, b); await screens[0].waitForTimeout(4500); await push();
    let m = room().match; m.fighters.forEach(f => { f.score = 0; }); m.fighters[b].score = m.goal - 1; m.fighters[a].score = m.goal; let end = await finals('arena');
    assert.deepEqual(end.map(e => e.slice(0, 2)), [[false, '+12'], [false, '+5']]); assert.match(end[0][2], /You have 12\. 38 more for 100 coins/); console.log('Arena online bis zum Ergebnis bestanden');
    for (const x of p) await x.evaluate(() => document.getElementById('toMenu').click()); await both(() => arena.mode === 'menu'); await both(() => /^(12|5)$/.test(document.getElementById('trophyCount').textContent));
    for (const i of [0, 1]) { await press(i, 'royale'); await press(i, 'royaleOnline'); }
    await both(() => arena.match?.royale); [a, b] = await seats(); m = room().match; await screens[0].waitForTimeout(3000); await push(); assert.equal(room().match, m);
    m.t = ROYALE.reload + 1; const gone = (i, at) => Object.assign(m.fighters[i], { out: true, alive: false, hp: 0, outAt: at }); m.fighters.forEach((f, i) => { if (i !== a && i !== b) gone(i, m.t); }); gone(b, m.t + 1); end = await finals('royale');
    assert.deepEqual(end.map(e => e.slice(0, 2)), [[false, '+30'], [false, '+20']]); console.log('Battle Royale online bis zum Ergebnis bestanden');
    assert.deepEqual((await db.query('select trophies from player order by trophies')).rows.map(r => r.trophies), [25, 42]);
  } finally { WebSocketServer.prototype.handleUpgrade = upgrade; for (const c of contexts) await c.close(); srv.closeAllConnections(); srv.close(); await db.end(); await accounts.stop(); await own.stop(); await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

// Trophäenstraße, Tagesgeschenk, Shop, Skins, Startwaffe und Kauf mit nachgestelltem Stripe, am Rechner und am Handy
async function checkRewards(touch) {
  if (!findPostgres()) { console.log('Belohnungen übersprungen: kein PostgreSQL gefunden'); return; }
  const folder = await mkdtemp(join(tmpdir(), 'rampaws-')), own = await startPostgres(folder), db = openDb(own.url); await migrate(db);
  const hook = 'whsec_nur_fuer_den_test', orders = [], name = touch ? 'rewards-touch-' : 'rewards-'; let home = '';
  const stripe = async (_, o) => { const f = new URLSearchParams(o.body); orders.push(f); return new Response(JSON.stringify({ url: 'https://checkout.stripe.com/c/pay/test' })); };
  const accounts = createAccounts({ ...settings({}), url: own.url, mail: async () => {}, log() {}, pay: { mode: 'test', key: 'x', hook, fetch: stripe } }), srv = arenaServer({ accounts, wait: 1500, royaleWait: 1500, after: 1500 }); srv.listen(0, '127.0.0.1'); await once(srv, 'listening'); home = 'http://127.0.0.1:' + srv.address().port + '/';
  const context = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1366, height: 768 } }), screen = await context.newPage();
  screen.on('pageerror', e => errors.push(e.stack)); screen.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  if (touch) await context.addInitScript(() => { localStorage.setItem('box-blood', 'false'); localStorage.setItem('box-shake', 'false'); }); // Konfetti und ruhige Kamera
  await screen.route('https://checkout.stripe.com/**', r => r.fulfill({ contentType: 'text/html', body: '<title>Stripe</title>Bezahlseite' }));
  const load = async (path = '') => { await screen.goto(home + path); const f = touch ? await (await screen.waitForSelector('iframe')).contentFrame() : screen; await f.waitForFunction(() => window.arena && document.getElementById('loading').hidden); await f.waitForFunction(() => !document.getElementById('openShop').hidden && localStorage.getItem('box-account')); return f; };
  const press = async l => { await unfold(l); await (touch ? l.tap() : l.click()); }, text = l => l.textContent(), note = async (p, id, r) => { await p.waitForFunction(([id, r]) => new RegExp(r).test(document.getElementById(id).textContent), [id, r], { timeout: 8000 }); };
  const fits = async (p, id) => assert.deepEqual(await p.evaluate(id => { const d = document.getElementById(id), r = d.getBoundingClientRect(); return [r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, d.scrollWidth <= d.clientWidth + 1]; }, id), [true, true], id + ' passt auf den Bildschirm');
  try {
    let p = await load(); const { rows: [{ id }] } = await db.query('select id from player'), give = (currency, n) => accounts.db.tx(c => accounts.progress.book(c, id, currency, n, 'test', currency + n + Math.random()));
    await give('trophies', 330); await give('gems', 900); await give('coins', 5000); await db.query("insert into player_weapon (player, weapon) values ($1,'bowling'), ($1,'saw')", [id]); await db.query("insert into player_skin (player, skin) values ($1,'galaxy')", [id]); p = await load();
    await until(p, () => document.getElementById('trophyCount').textContent === '330'); assert.deepEqual([await text(p.locator('#trophyCount')), await text(p.locator('#gemCount'))], ['330', '900']); await screen.waitForTimeout(600); await shot(screen, name + 'menu');
    // Geschenk zuerst, dann die Straße
    await press(p.locator('#openRewards')); await fits(p, 'rewards'); await screen.waitForTimeout(400); await shot(screen, name + 'road'); assert.equal(await p.locator('#roadTrack .can').count(), 5);
    await press(p.locator('#roadTrack .can .btn').first()); await note(p, 'rewardNote', 'You got 100 coins!'); await press(p.locator('#roadTrack .can .btn').first()); await note(p, 'rewardNote', 'Quick Hands, level 1'); await press(p.locator('#roadTrack .can .btn').first()); await note(p, 'rewardNote', 'You got Axel!');
    assert.equal(await p.locator('#roadTrack .got').count(), 3); await press(p.locator('#rewardTabs [data-tab=gift]')); await shot(screen, name + 'gift'); await press(p.locator('#claimGift')); await note(p, 'rewardNote', 'You got 25 coins!'); assert(await p.locator('#claimGift').isHidden());
    if (!touch) { await press(p.locator('#rewardTabs [data-tab=road]')); await p.locator('#roadTrack button.goodsPic').first().focus(); await p.keyboard.press('Enter'); await p.waitForSelector('#details[open]'); await p.keyboard.press('Escape'); } // Vorschau mit der Tastatur
    await press(p.locator('#rewards [data-close]')); assert.equal(await p.locator('#choices .locked').count(), 3, 'Axel ist frei');
    // Shop: nachfragen, kaufen, gekauft
    await press(p.locator('#openShop')); await p.waitForFunction(() => document.querySelectorAll('#offers li').length === 6); await fits(p, 'shop'); await screen.waitForTimeout(300); await shot(screen, name + 'shop');
    const buy = p.locator('#offers .btn:not([disabled])').first(), before = await text(p.locator('#shopCoins')); await press(buy); assert.match(await text(buy), /Buy\?/); assert.equal(await text(p.locator('#shopCoins')), before, 'ein Klick kauft noch nichts'); await press(buy); await note(p, 'shopNote', 'You got'); assert.equal(await p.locator('#offers .bought').count(), 1); assert.notEqual(await text(p.locator('#shopCoins')), before);
    await press(p.locator('#shopTabs [data-tab=weekly]')); await shot(screen, name + 'weekly'); await press(p.locator('#shopTabs [data-tab=fighters]')); assert.equal(await p.locator('#offers li').count(), 3); await shot(screen, name + 'fighters');
    // Edelsteine: erst mit Konto, dann Bezahlseite, dann nur nach der Nachricht von Stripe
    await press(p.locator('#shopTabs [data-tab=gems]')); assert(await p.locator('#gemTest').isVisible()); await shot(screen, name + 'gems'); await press(p.locator('#gemPacks .btn').nth(1)); await p.waitForSelector('#payBox[open]'); assert(await p.locator('#payGo').isHidden()); await press(p.locator('[data-legal=terms]')); assert.match(await text(p.locator('#legalText')), /PLACEHOLDER/); await press(p.locator('#legalBox [data-close]')); await press(p.locator('#payBox [data-close]')); await press(p.locator('#shop [data-close]'));
    await db.query('update "user" set "isAnonymous" = false, email = $1', ['kauf@example.com']); p = await load(); await press(p.locator('#openShop')); await press(p.locator('#shopTabs [data-tab=gems]')); await press(p.locator('#gemPacks .btn').nth(1)); await p.waitForSelector('#payGo:not([hidden])'); await shot(screen, name + 'pay'); await press(p.locator('#payGo')); await screen.waitForURL(/checkout\.stripe\.com/);
    p = await load('?gems=thanks'); await note(p, 'shopNote', 'as soon as the payment is confirmed'); assert.equal(await text(p.locator('#gemCount')), await p.evaluate(() => String(JSON.parse(localStorage.getItem('box-account')).gems))); const had = Number(await text(p.locator('#gemCount')));
    const order = orders.at(-1).get('metadata[order]'), raw = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed', created: Math.floor(Date.now() / 1000), livemode: false, data: { object: { metadata: { order }, payment_intent: 'pi_1', payment_status: 'paid', amount_total: 500, currency: 'chf' } } }), at = Math.floor(Date.now() / 1000);
    const res = await fetch(home + 'api/pay/stripe', { method: 'POST', headers: { 'Stripe-Signature': `t=${at},v1=${createHmac('sha256', hook).update(at + '.' + raw).digest('hex')}` }, body: raw }); assert.equal(res.status, 200); await note(p, 'shopNote', 'Your 500 gems arrived'); assert.equal(Number((await text(p.locator('#gemCount'))).replace(',', '')), had + 500);
    await press(p.locator('#payHistory')); await p.waitForSelector('#historyBox[open]'); assert.match(await text(p.locator('#historyList')), /500 gems.*CHF 5.*Test · Paid/); await shot(screen, name + 'history'); await press(p.locator('#historyBox [data-close]')); await press(p.locator('#shop [data-close]'));
    // Skin anlegen, Startwaffe wählen, Battle Royale
    await p.evaluate(() => document.querySelector('#weapons button[aria-label^="Bowling Ball"]').click()); await gear(p, 'skinSlot', press); await fits(p, 'skinBox'); await shot(screen, name + 'skin'); await press(p.locator('#skinPut')); assert.equal(await text(p.locator('#skinPut')), 'Take it off'); await press(p.locator('#skinBox [data-close]')); await screen.waitForTimeout(700); await shot(screen, name + 'skin-menu');
    await press(p.locator('#royale')); await fits(p, 'royaleBox'); await press(p.locator('#startGrid [aria-label="Bowling Ball"]')); assert.equal(await text(p.locator('#startName')), 'Bowling Ball'); await shot(screen, name + 'start'); await screen.waitForTimeout(400);
    await press(p.locator('#royaleOnline')); await p.waitForFunction(() => window.arena.match?.royale, null, { timeout: 25000 }); const me = await p.evaluate(() => { const f = arena.match.fighters[arena.me]; return [f.weapon, f.coats, f.bag[0]]; }); assert.deepEqual(me, [WEAPONS.findIndex(w => w.id === 'bowling'), [5], WEAPONS.findIndex(w => w.id === 'bowling')]); await screen.waitForTimeout(2500); await shot(screen, name + 'royale');
    await p.evaluate(() => document.getElementById('quit').click()); await p.waitForFunction(() => document.getElementById('trophyCount').textContent === '325', null, { timeout: 8000 }); // wer geht, verliert fünf
    console.log(`Belohnungen, Shop und Kauf bestanden (${touch ? 'Touch' : 'Maus'})`);
  } finally { await context.close(); srv.closeAllConnections(); srv.close(); await db.end(); await accounts.stop(); await own.stop(); await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

// Shop, Belohnungen, Skins und Trophäen ohne Konten: alles geht, und der Browser merkt es sich
async function checkPocket(touch) {
  const srv = arenaServer({ wait: 1200, royaleWait: 1200, after: 1500 }), name = touch ? 'pocket-touch-' : 'pocket-'; srv.listen(0, '127.0.0.1'); await once(srv, 'listening');
  const context = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1366, height: 768 } }), screen = await context.newPage(); let won = false;
  screen.on('pageerror', e => errors.push(e.stack)); screen.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  if (touch) await context.addInitScript(() => { localStorage.setItem('box-blood', 'false'); localStorage.setItem('box-shake', 'false'); });
  // Mit won endet der nächste Kampf mit einem Sieg, statt Minuten zu dauern
  let seat = 0; await context.routeWebSocket(/api\/arena/, ws => { const up = ws.connectToServer(); up.onMessage(m => { const d = JSON.parse(m); if (d.type === 'seat') seat = d.seat; if (won && d.type === 'state' && d.state.phase === 'fight') { d.state.phase = 'end'; d.state.result = { winners: [seat], how: 'time' }; m = JSON.stringify(d); } ws.send(m); }); });
  const load = async () => { await screen.goto('http://127.0.0.1:' + srv.address().port); const f = touch ? await (await screen.waitForSelector('iframe')).contentFrame() : screen; await f.waitForFunction(() => window.arena && document.getElementById('loading').hidden); return f; };
  const press = async l => { await unfold(l); await (touch ? l.tap() : l.click()); }, text = l => l.textContent(), note = (p, id, r) => p.waitForFunction(([id, r]) => new RegExp(r).test(document.getElementById(id).textContent), [id, r], { timeout: 8000 }), saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('box-arena-wallet')));
  const trophies = (p, n) => p.waitForFunction(n => document.getElementById('trophyCount').textContent === n, n, { timeout: 8000 });
  try {
    // Ganz neu: Shop und Belohnungen sind da, das Geschenk wartet, kaufen kann man noch nichts
    let p = await load(); await press(p.locator('#moreButton')); assert(await p.locator('#openShop').isVisible() && await p.locator('#openRewards').isVisible()); assert(await p.locator('#openAccount').isHidden()); await shot(screen, name + 'menu');
    await press(p.locator('#openRewards')); await press(p.locator('#rewardTabs [data-tab=gift]')); await press(p.locator('#claimGift')); await note(p, 'rewardNote', 'You got 25 coins!'); assert(await p.locator('#claimGift').isHidden()); await press(p.locator('#rewards [data-close]'));
    await press(p.locator('#openShop')); await p.waitForFunction(() => document.querySelectorAll('#offers li').length === 6); await press(p.locator('#offers .btn').first()); await note(p, 'shopNote', 'You need'); assert.equal((await saved(p)).gifts, 1);
    await p.evaluate(() => { const w = JSON.parse(localStorage.getItem('box-arena-wallet')); localStorage.setItem('box-arena-wallet', JSON.stringify({ ...w, money: 5000, gems: 900, trophies: 330, owned: ['bowling'], skins: ['galaxy'] })); localStorage.setItem('box-name', '"Tester"'); });
    p = await load(); await trophies(p, '330'); assert.equal(await text(p.locator('#gemCount')), '900');
    // Straße: drei Belohnungen, darunter Axel, und nach dem Neuladen bleibt alles
    await press(p.locator('#openRewards')); assert.equal(await p.locator('#roadTrack .can').count(), 5); for (const r of ['You got 100 coins!', 'Quick Hands, level 1', 'You got Axel!']) { await press(p.locator('#roadTrack .can .btn').first()); await note(p, 'rewardNote', r); } await shot(screen, name + 'road'); await press(p.locator('#rewards [data-close]'));
    assert.equal(await p.locator('#choices .locked').count(), 3, 'Axel ist frei');
    // Shop: ein Angebot am Tag, ein Skin, eine Figur
    await press(p.locator('#openShop')); await p.waitForFunction(() => document.querySelectorAll('#offers li').length === 6); const buy = async tab => { await press(p.locator(`#shopTabs [data-tab=${tab}]`)); const b = p.locator('#offers .btn:not([disabled])').first(); await press(b); assert.match(await text(b), /Buy\?/); await press(b); await note(p, 'shopNote', 'You got'); };
    await buy('daily'); await shot(screen, name + 'shop'); await buy('fighters'); assert.equal(await p.locator('#offers li').count(), 2); await press(p.locator('#shopTabs [data-tab=gems]')); assert(await p.locator('#gemPacks').isHidden() && await p.locator('#payHistory').isHidden()); assert.match(await text(p.locator('#gemText')), /for free/); await press(p.locator('#shop [data-close]'));
    // Skin anlegen und Startwaffe wählen
    await p.evaluate(() => document.querySelector('#weapons button[aria-label^="Bowling Ball"]').click()); await gear(p, 'skinSlot', press); await press(p.locator('#skinPut')); assert.equal(await text(p.locator('#skinPut')), 'Take it off'); await press(p.locator('#skinBox [data-close]')); await press(p.locator('#royale')); await press(p.locator('#startGrid [aria-label="Bowling Ball"]')); await press(p.locator('#royaleBox [data-close]'));
    const before = await saved(p); p = await load(); await trophies(p, '330'); assert.deepEqual(await saved(p), before); assert.equal(await p.locator('#choices .locked').count(), 2); assert.deepEqual([before.road, before.coats, before.fighters.length], [[50, 100, 150], ['galaxy'], 2]);
    await press(p.locator('#openShop')); await p.waitForFunction(() => document.querySelectorAll('#offers .bought').length === 1); await press(p.locator('#shop [data-close]'));
    // Battle Royale mit Skin: wer geht, verliert fünf Trophäen
    await press(p.locator('#royale')); await press(p.locator('#royaleOnline')); await p.waitForFunction(() => window.arena.match?.royale, null, { timeout: 25000 }); const mine = await p.evaluate(() => { const f = arena.match.fighters[arena.me]; return [f.weapon, f.coats]; }); assert.deepEqual(mine, [WEAPONS.findIndex(w => w.id === 'bowling'), [5]]);
    await p.evaluate(() => document.getElementById('quit').click()); await trophies(p, '325');
    // Arena: ein Sieg bringt zwölf, auch wenn man mittendrin neu lädt
    await press(p.locator('#multi')); await press(p.locator('#quick')); await until(p, () => window.arena.match?.phase === 'fight'); p = await load(); await until(p, () => window.arena.match?.phase === 'fight'); won = true; await p.waitForSelector('#end[open]', { timeout: 20000 }); won = false;
    assert.equal(await text(p.locator('#endTrophies')), '+12'); await shot(screen, name + 'end'); assert.equal((await saved(p)).trophies, 337); await p.evaluate(() => document.getElementById('toMenu').click()); await trophies(p, '337');
    // Private Räume geben keine Trophäen
    await press(p.locator('#multi')); await press(p.locator('#host')); await press(p.locator('#beginRoom')); await until(p, () => window.arena.match?.phase === 'fight'); await p.evaluate(() => document.getElementById('quit').click()); await p.waitForTimeout(300); assert.equal((await saved(p)).trophies, 337);
    console.log(`Shop und Belohnungen ohne Konto bestanden (${touch ? 'Touch' : 'Maus'})`);
  } finally { await context.close(); srv.closeAllConnections(); srv.close(); }
}

// Die vier Figuren der Trophy Road: gesperrt im Menü, im Waffentest spielbar, Segeln, Nachwachsen, Stacheln und Ricos Gespür
async function checkFighters(touch) {
  const held = touch && await handheld({ width: 844, height: 390 }), p = held ? held.frame : await page({ viewport: { width: 1300, height: 800 } }), screen = held ? held.page : p, name = touch ? 'fighter-touch-' : 'fighter-', face = i => p.locator('#choices button').nth(i), tick = s => p.evaluate(s => arena.tick(s), s);
  assert.equal(await p.locator('#choices button').count(), 8); assert.equal(await p.locator('#choices .locked').count(), 4); await (touch ? p.locator('#showFighters').tap() : click(p, 'showFighters'));
  if (touch) { await p.evaluate(() => { document.getElementById('blood').click(); document.getElementById('shake').click(); }); } // Konfetti und ruhige Kamera
  for (const [i, text] of [[4, '150'], [5, '500'], [6, '1,000'], [7, '1,800']]) {
    if (touch) await face(i).tap(); else if (i === 4) { await face(3).click(); await p.locator('#choices').hover(); await screen.mouse.wheel(0, 100); await until(p, () => document.querySelector('#choices .mid')?.dataset.i === '4' && !document.querySelector('#bio.off')); } else await face(i).click();
    assert.equal(await p.locator('#fighterLock span').textContent(), `Trophy road: ${text} trophies`); assert.equal(await p.locator('#fighterName').textContent(), BOXERS[i].name);
  }
  assert.equal(await p.evaluate(() => localStorage.getItem('box-skin')), touch ? null : '3', 'gesperrte Figuren werden nicht gespeichert');
  const enter = async i => { if (touch) await face(i).tap(); else await face(i).click(); await click(p, 'practice'); await p.waitForTimeout(300); assert.equal(await me(p, 'skin'), i); await tick(.2); };
  const out = async () => { await p.evaluate(() => document.getElementById('pauseKey').click()); await p.waitForSelector('#pause[open]'); await p.locator('#quit').click(); await p.waitForFunction(() => document.body.dataset.mode === 'menu'); assert(await p.locator('#fighterLock').isHidden(), 'zurück im Menü steht die eigene Figur'); };
  await enter(5); // Nutmeg
  await p.evaluate(() => { const f = arena.match.fighters[0]; Object.assign(f, { x: 0, z: 9, y: 9, vy: 0, air: true, st: 100 }); });
  const jump = p.locator('#touch [data-do=jump]'); if (touch) { await jump.evaluate(b => { b.setPointerCapture = () => {}; }); await jump.dispatchEvent('pointerdown', { pointerId: 7, clientX: 700, clientY: 300, bubbles: true }); } else await screen.keyboard.down('Space');
  await tick(.9); assert.equal(await me(p, 'glide'), 1); assert(await me(p, 'st') < 95); await p.waitForTimeout(120); await tick(.02); await shot(screen, name + 'glide');
  if (touch) await jump.dispatchEvent('pointerup', { pointerId: 7, bubbles: true }); else await screen.keyboard.up('Space');
  await tick(.1); assert.notEqual(await me(p, 'glide'), 1, 'losgelassen klappt sie zu'); await out();
  await enter(4); await p.evaluate(() => { Object.assign(arena.match.fighters[0], { lost: 3, regrow: 7.8, hp: 60 }); }); await tick(.1); await shot(screen, name + 'armless'); await tick(.3); assert.equal(await me(p, 'lost'), 2); assert.match(await p.locator('#say').textContent(), /grew back/); await out();
  await enter(7); await p.evaluate(async () => { const { hurt } = await import('/js/brawl/sim.js'); arena.match.fighters[0].safe = 0; hurt(arena.match, arena.match.fighters[0], 20, 1, { weapon: 0, gore: 0 }, () => {}); }); await tick(.4); assert(await me(p, 'puff') > 2); await shot(screen, name + 'puff'); await out();
  if (!touch) { // Rico auf der Insel: gegen Bots, mit untergeschobener Figur
    await click(p, 'royale'); await click(p, 'royaleBots'); await until(p, () => window.arena.match?.royale && document.body.dataset.mode === 'play');
    await p.evaluate(async () => { const { MAP } = await import('/js/royale/map.js'), { missing } = await import('/js/royale/rules.js'), m = arena.match, f = m.fighters[0], gone = missing(m.roll); m.phase = 'fight'; arena.setBots(m.fighters.map(() => () => ({ move: [0, 0] })));
      const near = c => MAP.chests.filter((o, i) => !gone.has(i) && Math.hypot(o.x - c.x, o.z - c.z) < 22).length, best = MAP.chests.map(c => [near(c), c]).sort((a, b) => b[0] - a[0])[0][1];
      Object.assign(f, { skin: 6, chute: false, x: best.x + 5, z: best.z + 12, y: 60, vy: 0, yaw: Math.PI + .3 }); const { ROYALE_PLACE } = await import('/js/royale/place.js'); f.y = ROYALE_PLACE.base(f.x, f.z); f.air = false; arena.input.face(f.yaw); });
    await tick(.4); assert(await p.evaluate(async () => { const { sensed } = await import('/js/brawl/traits.js'), { MAP } = await import('/js/royale/map.js'); return sensed(arena.match.fighters[0], MAP.chests, () => true).length; }) > 1); await shot(p, name + 'sense');
  }
  await screen.context().close(); console.log('Neue Figuren bestanden' + (touch ? ' (Touch)' : ''));
}

// Die Anzeigen der sieben Waffen aus gadget-skills.js und works-skills.js: Flug, Schweben, Takt, Schaum, Tarnung, Stummschaltung, Mauer
async function checkGadgets(touch) {
  const held = touch && await handheld({ width: 844, height: 390 }), p = held ? held.frame : await page(), screen = held ? held.page : p, name = touch ? 'gadget-touch-' : 'gadget-';
  await click(p, 'practice'); await p.waitForTimeout(400); const tick = s => p.evaluate(s => arena.tick(s), s), seen = id => p.locator('#' + id).isVisible(), text = id => p.locator('#' + id).textContent();
  const take = id => p.evaluate(async id => { const { indexOf } = await import('/js/brawl/weapons.js'), { swap } = await import('/js/brawl/practice.js'), m = arena.match; swap(m, indexOf(id)); m.zones = []; m.shots = []; Object.assign(m.fighters[0], { x: 0, z: -9, y: 0, ult: 100, cd: 0, act: null, ch: null }); Object.assign(m.fighters[1], { x: 0, z: -3 }); arena.input.face(0); arena.tick(.2); }, id);
  const press = async (sel, key) => touch ? p.locator(sel).tap() : screen.keyboard.press(key), ability = () => press('#touchAbility', 'c'), ult = () => press('#touchUlt', 'f'), jump = () => press('#touch [data-do=jump]', 'Space');
  // Auf Touch zählt der Druck aufs Glas, mit der Maus der Knopf. tick treibt die Uhr, also reicht je ein Ereignis.
  const fire = async () => { if (touch) { await p.locator('#touch [data-do=attack]').dispatchEvent('pointerdown', { pointerId: 7, clientX: 700, clientY: 300 }); await tick(.25); await p.locator('#touch [data-do=attack]').dispatchEvent('pointerup', { pointerId: 7 }); } else { await screen.keyboard.down('j'); await tick(.25); await screen.keyboard.up('j'); } await tick(.05); };
  if (touch) await p.evaluate(() => { Element.prototype.setPointerCapture = () => {}; }); // den gestellten Finger kennt Chrome nicht
  await take('plane'); await p.evaluate(() => { arena.match.fighters[1].x = 9; }); await fire(); assert(await seen('flight'), 'Flug'); assert.match(await text('hintLine'), /hover/i); assert.match(await text('flightBody'), /Your body/); await p.evaluate(() => { const a = arena.view.eye, f = arena.match.fighters[0]; if (Math.hypot(a.x - f.x, a.z - f.z) < .5) throw Error('Kamera sitzt nicht im Flugzeug'); });
  await ability(); await tick(.2); assert.match(await text('flightTime'), /Hovering/); await shot(screen, name + 'plane'); await jump(); await tick(.2); assert(!await seen('flight'), 'zurück im Körper');
  await take('plane'); await ult(); await tick(.2); assert(await seen('flight')); assert.match(await text('hintLine'), /drop them/); await jump(); await tick(.3);
  await take('cuckoo'); assert(await seen('beat')); await ult(); await tick(.2); assert.match(await text('beatText'), /10|9/); await take('washer'); assert(!await seen('beat')); assert.match(await text('weaponName'), /6\/6/); await fire(); assert.match(await text('weaponName'), /5\/6/);
  await ult(); await tick(1); assert(await seen('foam')); assert.equal(await p.locator('#tags .tag:not([hidden])').count(), 0, 'kein Name im Schaum'); await shot(screen, name + 'foam');
  await take('paint'); assert(!await seen('foam')); await ability(); await tick(1); assert(await p.locator('#camo.on').isVisible(), 'getarnt'); await p.evaluate(() => { arena.match.fighters[0].mute = 5; }); await tick(.1); assert(await p.locator('#abi.muted').count(), 'stumm');
  await take('cement'); await p.evaluate(() => { arena.match.fighters[0].mute = undefined; }); await tick(.1); await ability(); await tick(.4); assert.equal(await p.evaluate(() => arena.match.walls?.length), 1); assert.equal(await p.locator('#tags .tag:not([hidden])').count(), 0, 'kein Name hinter der Mauer'); await shot(screen, name + 'wall');
  await p.evaluate(() => document.getElementById('pauseKey').click()); await p.waitForSelector('#pause[open]'); await p.waitForTimeout(300); await screen.context().close(); console.log('Neue Waffen: Anzeigen bestanden' + (touch ? ' (Touch)' : ''));
}

// Battle Royale gegen Bots: Truhe, Waffenplatz, Karte, Treffer von der Seite, ausscheiden, zuschauen, gehen
async function checkRoyale(touch) {
  const held = touch && await handheld({ width: 844, height: 390 }), p = held ? held.frame : await page(), screen = held ? held.page : p, name = touch ? 'royale-touch' : 'royale';
  const press = (sel, key) => touch ? p.locator(sel).tap() : screen.keyboard.press(key), tick = s => p.evaluate(s => arena.tick(s), s);
  const coins = () => p.evaluate(() => JSON.parse(localStorage.getItem('box-arena-wallet') ?? '{}').money ?? 0), before = await coins();
  await p.evaluate(() => { document.getElementById('royale').click(); document.getElementById('royaleBots').click(); }); await until(p, () => arena.match?.royale); assert.equal(await p.locator('#rBig').count(), 1, 'auch bei schnellen Klicks nur eine Anzeige');
  await p.evaluate(async () => {
    const { ROYALE_PLACE: P } = await import('/js/royale/place.js'), m = arena.match, f = m.fighters[0]; m.wait = 999; arena.tick(.2);
    arena.setBots(m.fighters.map((o, i) => i ? () => ({ move: [0, 0] }) : null));
    const c = P.map.chests.find((c, i) => !m.opened.includes(i) && Math.abs(c.y - P.base(c.x, c.z)) < .1);
    Object.assign(f, { x: c.x, z: c.z + 1.2, y: c.y, chute: false, air: false, vx: 0, vy: 0, vz: 0, safe: 0 }); arena.input.face(Math.PI); arena.tick(.3); window.openedBefore = m.opened.length;
  });
  await press('#rPrompt', 'e'); await tick(.5); assert.equal(await p.evaluate(() => arena.match.opened.length - openedBefore), 1, 'Truhe offen');
  await p.evaluate(() => { arena.match.fighters[0].bag[2] = 11; }); await tick(1);
  await press('#rSlots div:nth-child(3)', '3'); await tick(.2); assert.equal(await me(p, 'slot'), 2);
  await press('#rMap', 'm'); await tick(.2); assert(await p.locator('#rBig').isVisible()); await shot(screen, name + '-map'); await press('#rBig', 'm'); assert(!await p.locator('#rBig').isVisible());
  // Rollen: Q in Laufrichtung, mit Touch ohne Stick nach hinten. Danach dreht die Kamera, die Bahn nicht.
  if (!touch) { await screen.keyboard.down('w'); await screen.keyboard.down('d'); }
  await press('#touch [data-do=roll]', 'q'); await tick(1 / 30);
  const rolled = await p.evaluate(() => { const f = arena.match.fighters[0], a = f.act; return a?.kind === 'dodge' && Math.atan2(Math.sin(a.to - f.yaw), Math.cos(a.to - f.yaw)); });
  if (touch) assert(Math.abs(Math.abs(rolled) - Math.PI) < .02, 'nach hinten: ' + rolled); else assert(Math.abs(rolled + Math.PI / 4) < .02, 'schräg vorwärts: ' + rolled);
  await tick(.15); await shot(screen, name + '-roll'); if (!touch) { await screen.keyboard.up('w'); await screen.keyboard.up('d'); } await tick(.8);
  // Freie Sicht: ein Schuss auf 70 m trifft unter dem Fadenkreuz, auf 80 bis 165 m sind Kämpfer noch zu sehen
  const aimed = await p.evaluate(async () => {
    const { ROYALE_PLACE: P } = await import('/js/royale/place.js'), m = arena.match, [f, g] = m.fighters, tau = Math.PI * 2, put = (o, x, z) => Object.assign(o, { x, z, y: P.base(x, z), chute: false, air: false, vx: 0, vy: 0, vz: 0, safe: 0, act: null });
    const free = (a, b) => P.inside(b.x, b.z, 1) && !P.hidden({ ...a, y: P.base(a.x, a.z) }, { ...b, y: P.base(b.x, b.z) }), D = [70, 85, 105, 125, 145, 165];
    let best = null; for (const n of P.map.nav.nodes) { if (Math.abs(n[2] - P.base(n[0], n[1])) > .1) continue; const at = { x: n[0], z: n[1] }; for (let a = 0; a < tau; a += .13) { const seen = D.filter((d, i) => free(at, { x: at.x + Math.sin(a + (i ? (i % 2 ? .05 : -.05) * i : 0)) * d, z: at.z + Math.cos(a + (i ? (i % 2 ? .05 : -.05) * i : 0)) * d })).length; if (!best || seen > best.seen) best = { at, a, seen }; } if (best?.seen === D.length) break; }
    const { at, a } = best; put(f, at.x, at.z); f.y = Math.max(f.y, P.base(at.x, at.z)); D.forEach((d, i) => { const b = a + (i ? (i % 2 ? .05 : -.05) * i : 0); put(m.fighters[i + 1], at.x + Math.sin(b) * d, at.z + Math.cos(b) * d); m.fighters[i + 1].yaw = b + Math.PI; m.fighters[i + 1].skin = i % 4; m.fighters[i + 1].weapon = [6, 11, 1, 33, 3, 6][i]; });
    m.storm.r = 900; f.bag[1] = 6; f.slot = 1; f.weapon = 6; arena.input.face(a); const eye = f.y + 1.62, dist = Math.hypot(g.x - f.x, g.z - f.z) - .12, want = Math.atan2(g.y + 1 - eye, dist);
    return { seen: best.seen, want, hp: g.hp };
  });
  assert(aimed.seen >= 5, 'freie Sicht'); await tick(.3); await shot(screen, name + '-far');
  const landed = await p.evaluate(({ want }) => { // Blick über eine echte Mausbewegung auf die Brust des Ziels senken
    const m = arena.match, [f, g] = m.fighters, input = arena.input, k = .0023, step = () => { const now = input.aim(f).pitch; dispatchEvent(new MouseEvent('mousemove', { movementX: 0, movementY: (now - want) / k })); };
    if (!input.touch) step(); const ok = Math.abs(input.aim(f).pitch - want) < .002; return { ok, tilt: input.aim(f).tilt, pitch: input.aim(f).pitch };
  }, aimed);
  assert.equal(landed.tilt, landed.pitch, 'Schuss und Blick sind eins');
  if (!touch) { assert(landed.ok); await p.locator('#c').dispatchEvent('mousedown', { button: 0 }); await tick(.27); await shot(screen, name + '-shot'); await p.evaluate(() => dispatchEvent(new MouseEvent('mouseup', { button: 0 }))); await tick(.2); assert(await p.evaluate(hp => arena.match.fighters[1].hp < hp, aimed.hp), 'Treffer auf 70 m'); }
  await tick(1);
  // Wer von rechts schießt, dessen Pfeil steht rechts. Ferne Ultimates bleiben still.
  await p.evaluate(() => {
    const m = arena.match, [f, g] = m.fighters, yaw = arena.input.aim(f).yaw; Object.assign(g, { x: f.x - Math.cos(yaw) * 5, z: f.z + Math.sin(yaw) * 5, y: f.y + 9, chute: false, safe: 99, vx: 0, vy: 0, vz: 0 });
    m.shots.push({ id: 9e5, kind: 'nail', by: 1, weapon: 14, x: f.x, y: f.y + 1, z: f.z, vx: .1, vy: 0, vz: 0, t: 0, life: 1, r: .5, dmg: 20, hit: {} }); arena.tick(.05);
  });
  const arrow = await p.evaluate(() => [...document.querySelectorAll('#hitDir > div:not([hidden])')].map(n => Number(n.style.transform.match(/rotate\((.+?)rad/)[1])));
  assert.equal(arrow.length, 1); assert(Math.abs(Math.atan2(Math.sin(arrow[0] - Math.PI / 2), Math.cos(arrow[0] - Math.PI / 2))) < .35, 'Pfeil zeigt nach rechts: ' + arrow[0]); await shot(screen, name + '-hit');
  await p.evaluate(() => { const m = arena.match, f = m.fighters[0]; for (let i = 8; i < 25; i++) Object.assign(m.fighters[i], { out: true, alive: false, outAt: 390 }); m.t = 400; m.loot = []; Object.assign(f, { kills: 3, safe: 0, armor: 0, hp: .5, bleed: 2 }); arena.tick(.6); });
  assert.match(await p.locator('#say').textContent(), /^You placed #8! \+13 coins$/); await shot(screen, name + '-out'); const paid = await coins(); assert(paid - before >= 13, 'Lohn sofort, Tagesaufgaben kommen dazu');
  const watched = () => p.locator('#rWatch b').textContent(), first = await watched();
  if (touch) await screen.touchscreen.tap(560, 90); else await p.locator('#c').dispatchEvent('mousedown', { button: 0 });
  await tick(.3); assert.notEqual(await watched(), first, 'nächster Kämpfer');
  if (touch) await p.locator('#pauseKey').tap(); else await screen.keyboard.press('p');
  await p.waitForSelector('#pause[open]'); await click(p, 'quit'); assert.equal(await coins(), paid, 'Lohn genau einmal');
  console.log(`Battle Royale ${touch ? 'mit Touch ' : ''}bestanden`); await screen.context().close();
}

// Grafik der Insel: Stufen, Schadenszahlen, Trefferzeichen, Zone und Platz für Meldungen
async function checkIsland() {
  const p = await page({ viewport: { width: 1000, height: 600 } }), tick = s => p.evaluate(s => arena.tick(s), s);
  await click(p, 'royale'); await click(p, 'royaleBots'); await until(p, () => arena.match?.royale);
  await p.evaluate(async () => {
    const { ROYALE_PLACE: P } = await import('/js/royale/place.js'), m = arena.match, put = (f, x, z) => Object.assign(f, { x, z, y: P.base(x, z), chute: false, air: false, vx: 0, vy: 0, vz: 0, safe: 0, hp: 200, armor: 0 });
    m.wait = 999; m.t = 60; arena.setBots(m.fighters.map((o, i) => i ? () => ({ move: [0, 0] }) : null)); m.fighters.forEach((f, i) => put(f, i ? -290 : 60, i ? 0 : -100)); const a = Math.atan2(35, -25); put(m.fighters[1], 60 + Math.sin(a) * 7, -100 + Math.cos(a) * 7);
    m.fighters[0].bag[0] = m.fighters[0].weapon = 11; m.fighters[0].slot = 0; arena.input.face(a); arena.tick(1);
  });
  // Große Meldungen bleiben bei jeder Fenstergröße neben Karte und Zonenanzeige
  for (const [width, height] of [[1000, 600], [820, 560], [1366, 768], [1920, 1080], [700, 900], [2560, 1080]]) {
    await p.setViewportSize({ width, height }); await tick(.1);
    const hits = await p.evaluate(() => { const s = document.getElementById('say'), r = e => document.querySelector(e).getBoundingClientRect(), out = []; for (const text of ['Hotspot: Rampage Downtown!', 'Supply drop incoming!', 'Triple butchery!']) { s.textContent = text; s.className = 'big'; s.getAnimations().forEach(a => a.cancel()); const a = r('#say'); for (const e of ['#rMap', '#rZone', '#timer']) { const b = r(e); if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) out.push(text + ' ' + e); } if (a.left < 0 || a.right > innerWidth) out.push(text + ' Rand'); } s.textContent = ''; return out; });
    assert.deepEqual(hits, [], `Meldung bei ${width}x${height}`);
  }
  await p.setViewportSize({ width: 1000, height: 600 });
  await p.evaluate(() => { document.getElementById('c').dispatchEvent(new MouseEvent('mousedown', { button: 0 })); arena.tick(.15); }); assert(await p.locator('#cross.hit').count() && !await p.locator('#cross.kill').count(), 'Trefferzeichen');
  assert(await p.evaluate(() => [...document.querySelectorAll('.dmg')].some(d => Number(d.style.opacity) > 0 && getComputedStyle(d).display !== 'none')), 'Schadenszahl'); await shot(p, 'island-hit');
  await p.evaluate(() => { arena.match.fighters[1].hp = 1; arena.tick(.5); }); assert(await p.locator('#cross.kill').count(), 'Zeichen für den Abschuss'); await shot(p, 'island-kill');
  await p.evaluate(() => { dispatchEvent(new MouseEvent('mouseup', { button: 0 })); const m = arena.match; Object.assign(m.storm, { x: 200, z: -100, r: 60, to: null }); arena.tick(1.2); });
  assert(await p.locator('#rStorm.on').count(), 'außerhalb der Zone'); await shot(p, 'island-storm');
  // Einstellungen wirken sofort und bleiben gespeichert
  await p.keyboard.press('p'); await p.waitForSelector('#pause[open]');
  for (const q of ['low', 'high', 'medium', 'auto']) { await p.evaluate(q => { const s = document.getElementById('quality'); s.value = q; s.dispatchEvent(new Event('change')); arena.view.draw(arena.match, 1 / 60, arena.me, { yaw: 0, pitch: 0 }); }, q); assert.equal(await p.evaluate(() => arena.view.level), q === 'auto' ? 'medium' : q); assert.equal(await p.evaluate(() => localStorage.getItem('box-quality')), JSON.stringify(q)); }
  await p.evaluate(() => document.getElementById('numbers').click()); assert(await p.evaluate(() => getComputedStyle(document.querySelector('.dmg')).display === 'none'), 'Zahlen aus');
  await click(p, 'quit'); console.log('Inselgrafik bestanden'); await p.context().close();
}

// Zwei Browser in derselben Online-Runde: beide landen, einer rollt, der andere sieht ihn
async function checkRoyaleOnline() {
  const both = [await page(), await page()];
  for (const p of both) { await click(p, 'royale'); await click(p, 'royaleOnline'); }
  for (const p of both) await until(p, () => arena.match?.royale && arena.match.fighters.length === 25);
  const [a, b] = both, seat = await a.evaluate(() => arena.me), other = await b.evaluate(() => arena.me); assert.notEqual(seat, other);
  await a.bringToFront(); await a.keyboard.down('Shift'); await a.keyboard.down('w');
  await until(a, () => { const f = arena.match.fighters[arena.me]; return f.alive && !f.chute && !f.air; });
  await a.keyboard.up('Shift'); await a.keyboard.up('w'); await a.waitForTimeout(500);
  await a.evaluate(() => { window.rolls = []; const t = setInterval(() => { const f = arena.match?.fighters[arena.me]; if (f?.act?.kind === 'dodge') { rolls.push(Math.atan2(Math.sin(f.act.to - f.yaw), Math.cos(f.act.to - f.yaw))); clearInterval(t); } }, 8); });
  await b.evaluate(i => { window.seenRoll = false; const t = setInterval(() => { if (arena.match?.fighters[i]?.act?.kind === 'dodge') { seenRoll = true; clearInterval(t); } }, 8); }, seat);
  await a.keyboard.down('a'); await a.waitForTimeout(150); await a.keyboard.press('q'); await until(a, () => rolls.length); await a.keyboard.up('a');
  const way = await a.evaluate(() => rolls[0]); assert(Math.abs(way - Math.PI / 2) < .1, 'online nach links: ' + way);
  await until(b, () => seenRoll); await shot(a, 'royale-online-a'); await shot(b, 'royale-online-b');
  const [ma, mb] = await Promise.all(both.map(p => p.evaluate(i => { const m = arena.match; return { near: m.fighters.filter(f => !f.far).length, far: m.fighters.filter(f => f.far && f.alive).length, x: m.fighters[i].x, z: m.fighters[i].z, opened: m.opened.length }; }, seat)));
  assert(Math.hypot(ma.x - mb.x, ma.z - mb.z) < 2.5, 'beide sehen ihn am selben Ort'); assert(ma.far > 0 && ma.opened > 10);
  console.log('Battle Royale online bestanden'); for (const p of both) await p.context().close();
}

async function checkLobby(p) {
  // Die Vorschaubilder entstehen nach und nach, während das Menü schon läuft
  await until(p, () => !document.querySelector('img[src^="data:image/svg"]'));
  const atlas = await p.evaluate(async () => {
    const tiles = [...document.querySelectorAll('#weapons img,#choices img,#perkGrid img')];
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
    const bad = [];
    for (const img of tiles) {
      await img.decode();
      const n = canvas.width = canvas.height = img.naturalWidth;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, n, n).data;
      let edge = n;
      for (let i = 0; i < n * n; i++) if (data[i * 4 + 3]) {
        const x = i % n, y = Math.floor(i / n);
        edge = Math.min(edge, x, y, n - x - 1, n - y - 1);
      }
      if (n < 128 || edge < 3 || edge > n * .2) bad.push(img.closest('button').getAttribute('aria-label'));
    }
    return { bad, count: new Set(tiles.map(i => i.src)).size };
  });
  assert.deepEqual(atlas, { bad: [], count: WEAPONS.length + BOXERS.length + PERKS.length });
  await click(p, 'controls'); assert(await p.locator('#keysGuide').isVisible());
  await p.locator('[aria-controls="tipsGuide"]').click(); assert(await p.locator('#tipsGuide').isVisible());
  await p.keyboard.press('Escape');
  const visible = p.locator('#weapons button:visible');
  const filter = id => p.locator(`#weaponTypes [data-filter="${id}"]`).click();
  await click(p, 'toggleSearch'); await filter('owned'); assert.equal(await visible.count(), 3);
  await filter('melee'); const melee = await visible.count(); assert.ok(melee > 0 && melee < WEAPONS.length);
  await filter('ranged'); assert.equal(await visible.count(), WEAPONS.length - melee);
  await filter('all'); await click(p, 'toggleSearch');
  const kit = () => p.locator('#kit button').evaluateAll(items => items.map(b => b.title));
  const before = await kit();
  await visible.first().focus(); await p.keyboard.press('End');
  await until(p, () => document.getElementById('weapons').scrollLeft > 0);
  await p.keyboard.press('/'); await p.fill('#weaponSearch', 'zzzz');
  assert(await p.locator('#noWeapons').isVisible());
  await p.fill('#weaponSearch', 'the moon'); await p.keyboard.press('ArrowDown');
  await p.keyboard.press('ArrowUp'); assert(await p.locator('#weaponSearch:focus').count());
  await p.keyboard.press('Enter'); assert.equal(await p.textContent('#cardName'), 'The Moon');
  await p.keyboard.press('Escape'); assert(await p.locator('#weaponSearch').isHidden());
  assert(await p.locator('#weapons').evaluate(el => el.scrollLeft > 0));
  await click(p, 'inspectWeapon'); assert(await p.locator('#detailsTry').isVisible());
  await p.keyboard.press('Escape'); await click(p, 'showFighters'); await click(p, 'fighterBio');
  assert(await p.locator('#detailsTry').isHidden()); await p.keyboard.press('Escape'); await click(p, 'showWeapons');
  assert.deepEqual(await kit(), before, 'Vorschau verändert das Loadout nicht');
  await visible.first().click(); await gear(p, 'perkSlot');
  assert(await p.locator('#perkPut').isHidden());
  await p.locator('#perkGrid button').first().focus(); await p.keyboard.press('End'); await p.keyboard.press('Enter');
  assert.equal(await p.textContent('#perkName'), PERKS.at(-1).name);
  await p.keyboard.press('Escape');
  const s = await p.locator('#stage').boundingBox();
  await p.mouse.move(s.x + s.width / 2, s.y + s.height / 2);
  await p.mouse.down(); await p.mouse.move(s.x + s.width * .8, s.y + s.height / 2, { steps: 5 }); await p.mouse.up();
  await click(p, 'stage'); await p.keyboard.press('ArrowRight');
  console.log('Vorschaubilder, Filter, Suche, Vorschau und Perks bestanden');
}

// Alle Gewinntexte im echten Automaten prüfen, unabhängig vom zufälligen Dreh.
async function checkPerkRewards(p) {
  const texts = PERKS.map(({ name }, i) => [name, perkText(i, 3)]);
  for (const [width, height] of [[320, 568], [568, 320], [390, 844], [500, 500], [940, 540], [1000, 640]]) {
    await p.setViewportSize({ width, height });
    const overflow = await p.evaluate(items => {
      const el = id => document.getElementById(id);
      const ids = ['slotName', 'slotNote', 'slotTier', 'slotMoney'];
      const original = ids.map(id => el(id).textContent);
      const slots = el('slots'), buttons = el('slotButtons');
      el('slotMoney').textContent = '1234';
      el('slotTier').textContent = 'Legendary · Max level · +25 coins';
      const bad = [];
      for (const [name, text] of items) {
        el('slotName').textContent = name;
        el('slotNote').textContent = text;
        if (slots.scrollHeight > slots.clientHeight + 1 || buttons.scrollWidth > buttons.clientWidth + 1
          || el('purse').getBoundingClientRect().right > innerWidth) bad.push(name);
      }
      ids.forEach((id, n) => { el(id).textContent = original[n]; });
      return bad;
    }, texts);
    assert.deepEqual(overflow, [], `Perk-Belohnungen bei ${width} × ${height}`);
  }
}
// Ein ganzes Battle Royale gegen Bots, mit 20 Bildern je Sekunde gezeichnet, bis zum Ergebnis. Auch die eigene Figur steuert ein Bot. Dauert ein paar Minuten.
async function checkFull(touch) {
  const held = touch && await handheld({ width: 844, height: 390 }), p = held ? held.frame : await page(), screen = held ? held.page : p, name = touch ? 'full-touch' : 'full';
  await p.evaluate(touch => { localStorage.setItem('box-arena-wallet', JSON.stringify({ money: 0, owned: ['wood', 'pistol', 'shield', 'bowling'], perks: { corpse: 3, slip: 2 }, worn: { bowling: 'corpse', wood: 'slip' } })); localStorage.setItem('box-start', JSON.stringify('bowling')); if (touch) { localStorage.setItem('box-blood', 'false'); localStorage.setItem('box-shake', 'false'); } }, touch);
  await screen.reload(); const q = held ? await (await screen.waitForSelector('iframe')).contentFrame() : p; await q.waitForFunction(() => window.arena && document.getElementById('loading').hidden);
  await click(q, 'royale'); await q.evaluate(() => document.getElementById('royaleBots').click()); await until(q, () => arena.match?.royale); assert.equal(await q.evaluate(() => arena.match.fighters[0].weapon), WEAPONS.findIndex(w => w.id === 'bowling'), 'Startwaffe');
  await q.evaluate(async () => { const { createRoyaleBot } = await import('/js/royale/bots.js'); arena.setBots(arena.match.fighters.map((_, i) => createRoyaleBot(i ? 'mittel' : 'schwer', 40 + i))); });
  let next = 0, now = 0, open = false;
  for (let i = 0; i < 400; i++) {
    const s = await q.evaluate(() => { arena.tick(3, .05); const m = arena.match, f = m?.fighters[0]; return m && { t: m.t, end: m.phase === 'end', out: f.out, ok: [f.x, f.y, f.z, f.hp].every(Number.isFinite), left: m.fighters.filter(o => !o.out).length, place: document.getElementById('end').open }; });
    if (open = s?.place) break; if (s.end) continue; /* nach dem Sieg läuft noch die Wiederholung */ now = s.t; assert(s.ok); if (now > next) { await shot(screen, `${name}-${Math.round(next / 60)}min`); next += 120; }
  }
  assert(open, 'Ergebnis'); await screen.waitForTimeout(600); await shot(screen, name + '-end');
  console.log(`Ganze Runde gegen Bots bestanden (${touch ? 'Touch' : 'Maus'}), Ergebnis nach ${Math.round(now)} s Spielzeit: ${await q.locator('#endTitle').textContent()}`); await screen.context().close();
}

// Seite und Spielserver unter zwei Adressen, wie mit GAME_SERVER online: Beitritt, Abbruch, Rückkehr und Lohn, am Rechner und am Handy
async function checkSplit() {
  if (!findPostgres()) { console.log('Getrennter Spielserver übersprungen: kein PostgreSQL gefunden'); return; }
  const folder = await mkdtemp(join(tmpdir(), 'rampaws-')), own = await startPostgres(join(folder, 'pg')), db = openDb(own.url); await migrate(db);
  const books = [0, 1].map(() => createAccounts({ ...settings({}), url: own.url, mail: async () => {}, log() {} })), site = arenaServer({ accounts: books[0] }); site.listen(0, '127.0.0.1'); await once(site, 'listening');
  const at = 'http://127.0.0.1:' + site.address().port, game = arenaServer({ accounts: books[1], sites: [at] }); game.listen(0, '127.0.0.1'); await once(game, 'listening');
  const joined = [[], []]; [site, game].forEach((s, i) => s.on('upgrade', (req, socket) => joined[i].push(socket)));
  const contexts = [], visit = async (o, wallet) => {
    const context = await browser.newContext(o), s = await context.newPage(); contexts.push(context); s.on('pageerror', e => errors.push(e.stack));
    await context.addInitScript(w => { if (!localStorage.getItem('box-arena-wallet')) localStorage.setItem('box-arena-wallet', JSON.stringify(w)); }, wallet);
    await s.goto(at);
    const f = o.isMobile ? await (await s.waitForSelector('iframe')).contentFrame() : s; await f.waitForFunction(() => window.arena && document.getElementById('loading').hidden); return { s, f };
  };
  try {
    execFileSync(process.execPath, ['tools/build.js', join(folder, 'dist')], { env: { ...process.env, GAME_SERVER: 'http://127.0.0.1:' + game.address().port } });
    const built = await readFile(join(folder, 'dist/index.html')), [rest] = site.listeners('request'); site.removeAllListeners('request'); site.on('request', (req, res) => req.url.split('?')[0] === '/' ? res.writeHead(200, { 'Content-Type': 'text/html' }).end(built) : rest(req, res));
    const a = await visit({ viewport: { width: 1000, height: 640 } }, { money: 0, owned: ['saw'] }), b = await visit({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, { money: 0, owned: [] });
    await until(a.f, () => document.querySelector('#weapons button[data-name="Chainsaw"]:not(.locked)')); await a.f.locator('#weapons button[data-name="Chainsaw"]').click();
    await click(a.f, 'multi'); await click(a.f, 'host'); await a.f.waitForSelector('#room:not([hidden]) #roomCode:not(:empty)'); const code = await a.f.locator('#roomCode').textContent();
    await b.f.locator('#multi').tap(); await b.f.fill('#code', code); await b.f.locator('#join button').tap();
    await b.f.waitForSelector('#room:not([hidden]) #roomCode:not(:empty)'); await click(a.f, 'beginRoom'); for (const p of [a, b]) await fight(p.f);
    assert.deepEqual(joined.map(l => l.length), [0, 2], 'beide sind auf dem Spielserver, keiner bei der Seite'); assert.equal(WEAPONS[await me(a.f, 'weapon')].id, 'saw', 'die Waffe aus dem Konto kommt mit');
    // Leitung weg: das Spiel meldet es, holt sich eine neue Karte und bringt einen auf den eigenen Platz zurück
    const seat = await a.f.evaluate(() => arena.me); joined[1][0].destroy(); await a.f.waitForSelector('#connection[open]'); await a.f.waitForFunction(() => !document.getElementById('connection').open, null, { timeout: 9000 });
    assert.equal(await a.f.evaluate(() => arena.me), seat); assert.equal(joined[1].length, 3); await shot(a.s, 'split');
    await b.f.evaluate(() => document.getElementById('quit').click()); await a.f.evaluate(() => document.getElementById('quit').click());
    let rows; for (let i = 0; i < 100 && (rows = (await db.query('select match from settled')).rows).length < 2; i++) await a.s.waitForTimeout(50);
    assert.equal(rows.length, 2, 'der Spielserver rechnet beide Konten ab'); console.log('Getrennter Spielserver bestanden');
  } finally { for (const c of contexts) await c.close(); for (const s of [site, game]) { s.closeAllConnections(); s.close(); } await db.end(); for (const x of books) await x.stop(); await own.stop(); await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

// Mit PART=main|weapons|accounts|split|pocket|royale läuft nur ein Teil. So lassen sich die Teile gleichzeitig starten.
const part = process.env.PART, parts = {
  async weapons() { await checkScope(false); await checkScope(true); await checkGadgets(false); await checkGadgets(true); await checkFighters(false); await checkFighters(true); },
  async pocket() { await checkPocket(false); await checkPocket(true); },
  async accounts() { await checkAccounts(); await checkRewards(false); await checkRewards(true); await checkFinals(); },
  async split() { await checkSplit(); },
  async royale() { await checkRoyale(false); await checkRoyale(true); await checkRoyaleOnline(); await checkIsland(); },
  async full() { await checkFull(false); }, async fulltouch() { await checkFull(true); }, // nur einzeln, weil sie lange dauern
};
if (parts[part]) {
  try { await parts[part](); assert.deepEqual(errors, []); console.log('Teil bestanden: ' + part); }
  catch (e) { console.error(errors.join('\n')); throw e; }
  finally { await browser.close(); server.close(); server.closeAllConnections?.(); }
  process.exit(0);
}

try {
  const a = await page();
  await a.waitForTimeout(500); await shot(a, 'menu');
  // Am Anfang gibt es nur drei Waffen, gesperrte lassen sich ansehen, aber nicht nehmen
  const index = id => WEAPONS.findIndex(w => w.id === id);
  assert.equal(await a.locator('#weapons button:not(.locked)').count(), 3);
  await checkLobby(a);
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
  const frozen = () => a.evaluate(() => [arena.match.clock, arena.view.renderer.info.render.frame]);
  const t0 = await frozen(); await a.waitForTimeout(400); assert.deepEqual(await frozen(), t0);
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
  assert.deepEqual(await g.locator('#soloOptions fieldset', { hasText: 'Goal (weapons)' }).locator('label').allTextContents().then(l => l.map(t => t.trim())), ['10', '20', '30', '40', '50']);
  await g.locator('#soloOptions label', { hasText: /^\s*20\s*$/ }).click(); await shot(g, 'setup-gungame'); await click(g, 'start'); await fight(g); await calm(g);
  assert.equal(await me(g, 'weapon'), index('wood')); assert.equal(await g.locator('#goalText').textContent(), 'Weapon 1 of 20');
  for (let i = 0; i < 12 && !await me(g, 'kills'); i++) { await g.evaluate(() => { const [f, o] = arena.match.fighters; f.safe = o.safe = 0; o.x = f.x + Math.sin(f.yaw) * 1.9; o.z = f.z + Math.cos(f.yaw) * 1.9; o.y = f.y; arena.input.face(f.yaw); }); await g.keyboard.down('j'); await g.waitForTimeout(350); await g.keyboard.up('j'); await g.waitForTimeout(250); }
  assert.equal(await me(g, 'weapon'), gunList(20)[1]); await shot(g, 'gungame');
  await g.evaluate(() => { const f = arena.match.fighters; f[1].score = 20; f[2].score = 5; }); await g.waitForSelector('#end[open]'); await g.waitForTimeout(400); await shot(g, 'gungame-end');
  assert.equal(await g.evaluate(() => JSON.parse(localStorage['box-arena-wallet']).money), 10 + await me(g, 'kills')); await g.context().close();
  // Vor dem Kampf drei Waffen aussuchen, danach gibt es nur diese drei
  const w = await page(), tap = name => w.locator(`#weapons button[data-name="${name}"]`).click(), kit = () => w.evaluate(() => [...document.querySelectorAll('#kit button')].map(b => b.title));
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
  await t.keyboard.press('p'); await t.waitForSelector('#trials:not([hidden])'); assert.equal(await t.locator('#trials button').count(), WEAPONS.length);
  await t.waitForTimeout(220); await shot(t, 'practice-pick');
  await t.locator('#trials button[aria-label="Pistol"]').click();
  assert(await t.locator('#pause[open]').isVisible());
  assert(await t.locator('#trialMoves').evaluate(el => el.scrollWidth === el.clientWidth && el.clientHeight < 65));
  await t.locator('#perkTrials button[aria-label="Sharpened"]').click();
  await click(t, 'resume'); await until(t, () => arena.match.fighters[0].perk === 'sharp');
  assert.equal(await me(t, 'weapon'), index('pistol'));
  await t.keyboard.down('j'); await until(t, () => arena.match.fighters[1].hp < 950); await t.keyboard.up('j'); await t.waitForTimeout(150); await shot(t, 'practice-hit'); const shown = Number(await t.locator('#clock').textContent()); assert.ok(shown > 40 && Math.abs(shown - (1000 - await dummy('hp'))) < 2, 'Schaden ' + shown);
  await t.keyboard.press('f'); await t.waitForTimeout(500); assert.equal(await me(t, 'hp'), 200); await until(t, () => arena.match.fighters[1].hp === 1000); assert.ok(await dummy('alive'));
  await t.keyboard.press('p'); await click(t, 'quit'); await t.waitForSelector('#menu:not([hidden])'); assert.deepEqual(await t.evaluate(() => JSON.parse(localStorage['box-arena-wallet'] ?? '{"owned":[]}').owned.length <= 3), true);
  await t.locator('#weapons button[aria-label^="The Moon"]').click(); await click(t, 'inspectWeapon'); await click(t, 'detailsTry'); await t.waitForTimeout(300); assert.equal(await me(t, 'weapon'), index('moon')); await t.context().close();
  console.log('Übungsplatz bestanden');
  // Perks: drehen, auf eine Waffe stecken, im Kampf dabeihaben
  const s = await page(), wallet = () => s.evaluate(() => JSON.parse(localStorage['box-arena-wallet']));
  await s.evaluate(() => localStorage.setItem('box-arena-wallet', JSON.stringify({ money: 160, owned: [], perks: { corpse: 1, sharp: 2 } }))); await s.reload(); await s.waitForSelector('#menu:not([hidden])');
  await click(s, 'openSlots'); await s.locator('#slotTabs [data-kind=perk]').click(); assert.equal(await s.locator('#price').textContent(), '75'); await shot(s, 'perk-slots');
  await click(s, 'spin'); await s.waitForSelector('#useWeapon:not([hidden])'); assert((await wallet()).money >= 85); assert(await s.evaluate(() => { const d = document.getElementById('slots'); return d.scrollHeight <= d.clientHeight + 1; }), 'Perk-Automat passt ins Bild'); await shot(s, 'perk-won');
  await s.waitForTimeout(500); await checkPerkRewards(s);
  await click(s, 'slotInfo'); await s.waitForTimeout(250); await shot(s, 'perk-odds'); await s.locator('#slotOdds .close').click(); await click(s, 'useWeapon'); await s.waitForSelector('#perkBox[open]'); await s.waitForTimeout(300);
  await s.locator('#perkGrid [aria-label^="Final Form"]').click(); const got = await s.locator('#perkGrid button:not(.locked)').count(); assert([2, 3].includes(got)); await s.locator('#perkGrid [aria-label^="Corpse Bomb"]').click(); await shot(s, 'perk-box'); await click(s, 'perkPut'); await s.waitForSelector('#perkBox:not([open])', { state: 'attached' });
  assert.deepEqual((await wallet()).worn, { wood: 'corpse' }); await shot(s, 'perk-menu'); await s.reload(); await s.waitForSelector('#menu:not([hidden])'); await s.locator('#kit .badge:visible').first().waitFor(); assert.equal(await s.locator('#kit .badge:visible').count(), 1);
  await click(s, 'solo'); await s.locator('#chaos').evaluate(e => { if (e.getAttribute('aria-pressed') === 'true') e.click(); }); await click(s, 'start'); await fight(s); await calm(s); await s.waitForTimeout(200);
  assert.equal(await me(s, 'perk'), 'corpse'); assert(await s.evaluate(() => arena.match.fighters.slice(1).every(f => f.perk && f.lv === 1)), 'Bots haben auch Perks'); assert(await s.locator('#perkImg').isVisible()); await shot(s, 'perk-fight');
  await s.keyboard.press('p'); await click(s, 'quit'); await click(s, 'practice'); await s.waitForTimeout(400); await s.keyboard.press('p'); await s.waitForSelector('#perkTrials:not([hidden])'); await s.locator('#perkTrials button[aria-label="Sharpened"]').click(); await s.locator('#perkTrials').scrollIntoViewIfNeeded(); await shot(s, 'perk-trials');
  await click(s, 'resume'); await until(s, () => arena.match.fighters[0].perk === 'sharp'); await s.keyboard.press('b'); await s.waitForTimeout(200); assert.equal(await me(s, 'perk'), 'sharp');
  // Online nimmt man sie mit, der Gastgeber kann sie abschalten
  await s.keyboard.press('p'); await click(s, 'quit'); await click(s, 'multi'); await click(s, 'host'); await s.waitForSelector('#roomCode:not(:empty)'); await click(s, 'beginRoom'); await fight(s); await s.waitForTimeout(300); assert.equal(await me(s, 'perk'), 'corpse');
  await s.keyboard.press('p'); await click(s, 'quit'); await click(s, 'multi'); await click(s, 'host'); await s.waitForSelector('#roomCode:not(:empty)'); await s.locator('#roomOptions fieldset', { has: s.locator('legend', { hasText: 'Perks' }) }).locator('label', { hasText: 'Off' }).click(); await s.waitForTimeout(200);
  await click(s, 'beginRoom'); await fight(s); await s.waitForTimeout(300); assert.equal(await me(s, 'perk'), undefined); await s.context().close();
  console.log('Perks bestanden');
  if (!part) { await parts.weapons(); await parts.accounts(); await parts.split(); }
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
  await click(y, 'multi'); await click(y, 'quick'); await until(y, () => /starts in \d+ s/.test(document.getElementById('roomText').textContent)); await shot(y, 'quick');
  // Gastgeber stellt alles selbst ein, der Gast sieht es nur
  const h = await page(), v = await page(); await click(h, 'multi'); await click(h, 'host'); await h.waitForSelector('#roomCode:not(:empty)');
  for (const [width, height] of [[390, 844], [568, 320], [1000, 640]]) {
    await h.setViewportSize({ width, height });
    assert(await h.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      const body = rect('#room .setupBody');
      return rect('#invite').bottom <= body.top && rect('#beginRoom').top >= body.bottom
        && rect('#leaveRoom').bottom <= innerHeight && body.height > 110;
    }), 'Raumsteuerung verdeckt keine Regeln');
  }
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

  // Schmales Fenster am Computer: Auch mit sichtbarer Browserleiste sind Waffe, Schild und Spielknopf zu sehen, und die ganze Sammlung ist erreichbar
  const slim = await page({ viewport: { width: 390, height: 780 } });
  for (const height of [780, 664, 553]) {
    await slim.setViewportSize({ width: 390, height }); await slim.waitForTimeout(300);
    assert.deepEqual(await slim.evaluate(() => ['#weapons .mid', '#card', '#solo', '#multi', '#royale', '#kit', '#moreButton'].filter(id => { const r = document.querySelector(id).getBoundingClientRect(); if (id === '#solo') return r.width < innerWidth - 1 || r.top < 0; return !r.width || r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; })), [], 'alles im Bild bei ' + height);
    assert(await slim.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), 'die Seite selbst scrollt nicht');
  }
  await slim.locator('#weapons button').first().focus(); await slim.keyboard.press('End'); await until(slim, n => document.querySelector('#weapons .mid') === document.querySelector('#weapons').lastElementChild && document.querySelectorAll('#weapons button').length === n, WEAPONS.length);
  await slim.context().close();
  // Handy, hochkant gehalten: Das Spiel läuft trotzdem quer, in einem gedrehten Rahmen
  const { page: held, frame: c } = await handheld({ width: 390, height: 780 });
  const wide = () => c.evaluate(() => [innerWidth, innerHeight].join('x'));
  assert.equal(await wide(), '780x390', 'Hochkant gehalten liegt das Spiel quer');
  await held.setViewportSize({ width: 780, height: 390 }); await until(c, () => innerWidth === 780 && innerHeight === 390);
  await held.waitForFunction(() => !document.querySelector('iframe').style.transform.includes('rotate')); // quer gehalten dreht sich nichts mehr; die Maße allein sind vorher schon gleich
  await held.setViewportSize({ width: 390, height: 780 }); await held.waitForFunction(() => document.querySelector('iframe').style.transform.includes('rotate')); await c.waitForTimeout(300);
  await c.locator('#moreButton').tap(); await c.locator('#controls').tap(); await c.locator('#help [aria-controls=touchGuide]').tap(); assert(await c.locator('#touchGuide').isVisible()); await c.locator('#help .close').tap();
  await shot(held, 'touch-menu'); await click(c, 'openSlots'); await c.waitForTimeout(400); await shot(held, 'touch-slots'); await c.locator('#slots [data-close]').click(); await click(c, 'solo'); await click(c, 'start'); await fight(c); await c.waitForTimeout(900); await shot(held, 'touch');
  assert(await c.locator('#stick').isVisible(), 'Touch-Knöpfe sichtbar');
  assert(await c.locator('#touchWeapon').evaluate(img => img.naturalWidth >= 128));
  await calm(c); await until(c, () => document.getElementById('touchWeapon').src.startsWith('data:image/png'));
  // Echte Finger: Stick unter dem Daumen, mit dem Angriffsknopf zielen, beides gleichzeitig.
  // Gerechnet wird im Spiel, getippt auf dem hochkant gehaltenen Bildschirm.
  const cdp = await held.context().newCDPSession(held), touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([id, x, y]) => ({ id, x: 390 - y, y: x })) });
  const middle = q => c.locator(q).evaluate(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  const state = () => c.evaluate(() => { const f = arena.match.fighters[arena.me]; return { x: f.x, z: f.z, yaw: arena.input.aim(f).yaw }; });
  const [ax, ay] = await middle('#touch .main'), from = await state();
  await touch('touchStart', [1, 90, 280]); await touch('touchMove', [1, 90, 225]); await c.waitForTimeout(500);
  const moved = await state(); assert(Math.hypot(moved.x - from.x, moved.z - from.z) > .8, 'Der Stick greift überall links');
  assert(Math.abs((await middle('#stick'))[0] - 90) < 6, 'Der Stick sitzt unter dem Daumen');
  await touch('touchStart', [1, 90, 225], [2, ax, ay]);
  for (let i = 1; i <= 6; i++) await touch('touchMove', [1, 90, 225], [2, ax - i * 20, ay]);
  assert(await c.evaluate(() => arena.input.read(arena.input.aim(arena.match.fighters[0]), 0).b & 1), 'Angriff bleibt beim Ziehen gedrückt');
  assert((await state()).yaw - moved.yaw > .3, 'Ziehen auf Angriff dreht den Blick');
  await touch('touchEnd'); assert.equal(await c.locator('#touch .pressed').count(), 0);
  await touch('touchStart', [3, 90, 280]); await touch('touchMove', [3, 40, 280]);
  await touch('touchStart', [3, 40, 280], [4, ...await middle('#touch [data-do=roll]')]);
  await until(c, () => arena.match.fighters[0].act?.kind === 'dodge' && arena.match.fighters[0].act.dir === -1); await touch('touchEnd');
  // Zurück pausiert, statt das Spiel zu verlassen
  await c.evaluate(() => history.back()); await c.waitForSelector('#pause[open]'); assert.equal(await c.evaluate(() => arena.mode), 'pause');
  await c.locator('#resume').tap(); await until(c, () => arena.mode === 'play');
  await c.locator('#touchLock').tap(); await until(c, () => arena.input.target !== null);
  await c.locator('#pauseKey').tap(); await c.waitForSelector('#pause[open]'); await c.locator('#resume').tap();
  // Tot eine Waffe antippen, auch wenn darunter die Fläche zum Umsehen liegt
  await c.evaluate(() => Object.assign(arena.match.fighters[0], { alive: false, hp: 0, wait: 9 })); const last = c.locator('#picks button:not([hidden])').last(), title = await last.getAttribute('title');
  await last.click({ timeout: 5000 }); await c.waitForTimeout(200); assert.equal(await c.locator('#pickName').textContent(), 'Next weapon: ' + title); await shot(held, 'picks-touch');
  const overflow = await c.evaluate(() => document.documentElement.scrollWidth > innerWidth); assert(!overflow, 'Nichts ragt über den Rand');
  await held.context().close();
  console.log('Touch bestanden');
  if (!part) await parts.royale();
  assert.deepEqual(errors, []);
} catch (e) { console.error(errors.join('\n')); throw e; }
finally { await browser.close(); server.close(); server.closeAllConnections?.(); }
process.exit(0);
