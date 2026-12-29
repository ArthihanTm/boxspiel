// Bilder der Entwürfe: node shoot.cjs a b c [Ordner]. Erwartet serve.js auf Port 8791.
const { chromium } = require('playwright');
const names = process.argv.slice(2).filter(s => /^[a-e]$/.test(s)), out = process.argv.slice(2).find(s => s.includes('/')) ?? __dirname + '/shots', dpr = +(process.env.DPR || 1), extra = process.env.Q || '';
(async () => {
  require('fs').mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  await Promise.all(names.flatMap(n => [[1440, 900, 'desktop'], [844, 390, 'phone']].map(async ([width, height, kind]) => {
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: dpr }); p.on('pageerror', e => console.log(n, kind, 'ERR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log(n, kind, m.text()); });
    await p.goto(`http://127.0.0.1:8791/${n}.html?${extra}`); await p.waitForFunction(() => window.ready, null, { timeout: 60000 }); await p.waitForTimeout(300);
    await p.screenshot({ path: `${out}/${n}-${kind}${process.env.TAG || ''}.png` }); console.log(n, kind, JSON.stringify(await p.evaluate(() => window.cost ?? null)));
  }))); await b.close();
})();
