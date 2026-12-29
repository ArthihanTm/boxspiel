// Misst, wie viel Arbeit das Hauptmenü und zum Vergleich ein Kampf auf einem Handy macht.
// Vor und nach einem Umbau laufen lassen: node tools/menu-speed.js [Ausgabe.json]
// CHROME_PATH zeigt auf Chrome oder Chromium. Ohne Grafikkarte zählen die Zeichenaufrufe, Dreiecke und
// die Zeit des Hauptthreads, nicht die Bilder pro Sekunde.
import { chromium } from 'playwright-core';
import { once } from 'node:events';
import { writeFile } from 'node:fs/promises';
import { arenaServer } from '../server.js';

const RUNS = 3, SECONDS = 5, server = arenaServer(); server.listen(0, '127.0.0.1'); await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--enable-unsafe-swiftshader'] });
const median = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)], round = (v, n = 2) => +v.toFixed(n);

async function open(phone) {
  const context = await browser.newContext(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
  const page = await context.newPage(), cdp = await context.newCDPSession(page); await cdp.send('Network.enable'); await cdp.send('Performance.enable');
  let bytes = 0, requests = 0; cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; requests++; });
  const from = Date.now(); await page.goto(url);
  const game = phone ? await (await page.waitForSelector('iframe')).contentFrame() : page;
  await game.waitForFunction(() => window.arena && document.getElementById('loading').hidden, null, { timeout: 60000 });
  const ready = Date.now() - from; await game.waitForFunction(() => !document.querySelector('img[src^="data:image/svg"]'), null, { timeout: 90000 }); const pictures = Date.now() - from; await page.waitForTimeout(500); // erst sind alle Vorschaubilder fertig
  return { context, game, cdp, load: { readyMs: ready, picturesMs: pictures, requests, kB: Math.round(bytes / 1024) } };
}
// change: jede Sekunde ein anderer Kämpfer, sonst steht das Menü still
async function measure({ game, cdp }, change = false) {
  const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const a = await read();
  const seen = await game.evaluate(([seconds, change]) => new Promise(done => {
    if (change) for (let i = 1; i < seconds; i++) setTimeout(() => document.querySelectorAll('#choices button')[i % 4].click(), i * 1000 - 700);
    const r = arena.view.renderer, info = r.info, gaps = [], calls = [], triangles = []; info.autoReset = false; info.reset();
    let last = performance.now(); const end = last + seconds * 1000;
    requestAnimationFrame(function step(now) {
      gaps.push(now - last); last = now; calls.push(info.render.calls); triangles.push(info.render.triangles); info.reset();
      if (now < end) requestAnimationFrame(step); else { info.autoReset = true; done({ gaps: gaps.slice(2), calls: calls.slice(2), triangles: triangles.slice(2), textures: info.memory.textures, geometries: info.memory.geometries, scale: r.getPixelRatio(), nodes: document.querySelectorAll('*').length }); }
    });
  }), [SECONDS, change]);
  const b = await read(), n = seen.gaps.length, per = k => round((b[k] - a[k]) * 1000 / n);
  return { frames: n, drawCalls: median(seen.calls), triangles: median(seen.triangles), scriptMsPerFrame: per('ScriptDuration'), styleMsPerFrame: per('RecalcStyleDuration'), layoutMsPerFrame: per('LayoutDuration'), layouts: b.LayoutCount - a.LayoutCount, frameMs: round(median(seen.gaps), 1), textures: seen.textures, geometries: seen.geometries, pixelRatio: seen.scale, nodes: seen.nodes };
}
const middle = list => Object.fromEntries(Object.keys(list[0]).map(k => [k, median(list.map(x => x[k]))]));

const out = {};
for (const [name, phone] of [['phoneMenu', true], ['desktopMenu', false]]) {
  const runs = [], loads = [], fights = [], swaps = [];
  for (let i = 0; i < RUNS; i++) {
    const o = await open(phone); loads.push(o.load); runs.push(await measure(o));
    await o.game.evaluate(() => document.getElementById('showFighters')?.click()); swaps.push(await measure(o, true));
    if (phone) { await o.game.evaluate(() => { document.getElementById('solo').click(); document.getElementById('start').click(); }); await o.game.waitForFunction(() => arena.match?.phase === 'fight', null, { timeout: 40000 }); fights.push(await measure(o)); }
    await o.context.close();
  }
  out[name] = { ...middle(loads), ...middle(runs) }; out[name + 'Switching'] = middle(swaps); if (fights.length) out.phoneFight = middle(fights);
}
console.table(out); if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(out, null, 2) + '\n');
await browser.close(); server.close(); process.exit(0);
