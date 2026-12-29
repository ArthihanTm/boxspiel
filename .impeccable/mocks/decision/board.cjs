// Tafel je Richtung: Computer oben, Handy unten mit zwei Figuren. node board.cjs [Ordner mit Einzelbildern]
const { chromium } = require('playwright'), fs = require('fs'), src = process.argv[2], uri = f => `data:image/png;base64,${fs.readFileSync(`${src}/${f}`).toString('base64')}`;
const boards = { before: ['desk-1440.png', ['phone-844.png']], a: ['a-desktop.png', ['a-phone.png', 'a-phone-x.png']], b: ['b-desktop.png', ['b-phone.png', 'b-phone-x.png']], c: ['c-desktop.png', ['c-phone.png', 'c-phone-x.png']], d: ['d-desktop.png', ['d-phone.png', 'd-phone-x.png']], e: ['e-desktop.png', ['e-phone.png', 'e-phone-b.png', 'e-desktop-m.png', 'e-desktop-r.png']] };
(async () => { const b = await chromium.launch();
  for (const [n, [d, ph]] of Object.entries(boards).filter(([n]) => !process.argv[3] || process.argv[3] === n)) { const p = await b.newPage({ viewport: { width: 1440, height: 400 }, deviceScaleFactor: 1.6 });
    await p.setContent(`<style>body{margin:0;background:#0e0e12;display:grid;gap:16px;padding:16px;box-sizing:border-box}img{display:block;width:100%;border-radius:6px}div{display:grid;grid-template-columns:1fr 1fr;gap:16px}</style><img src="${uri(d)}"><div>${ph.map(x => `<img src="${uri(x)}">`).join('')}</div>`);
    await p.evaluate(() => Promise.all([...document.images].map(i => i.decode()))); await p.screenshot({ path: `${__dirname}/shots/${n}.jpg`, type: 'jpeg', quality: 88, fullPage: true }); }
  await b.close(); })();
