// CHROME_PATH kann auf eine lokale Chrome- oder Chromium-Installation zeigen.
import { chromium } from 'playwright-core';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { arenaServer } from '../server.js';

const server=arenaServer();
server.listen(0,'127.0.0.1');
await once(server,'listening');
const url=process.env.GAME_URL||'http://127.0.0.1:'+server.address().port+'/boxen.html';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--enable-unsafe-swiftshader']});
const errors=[];
const page=async()=>{
  const p=await browser.newPage({viewport:{width:800,height:540}});
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);
  await p.waitForSelector('#menu:not([hidden])');
  return p;
};
const click=(p,id)=>p.locator('#'+id).click({timeout:9000});
try {
  const a=await page();
  await click(a,'next');
  assert.equal(await a.locator('#fighterName').innerText(),'BRUNO');
  if (!process.env.GAME_URL) {
    await click(a,'training');
    await a.keyboard.press('j');
    await a.waitForFunction(()=>window.box.match.fighters[0].landed>0);
    await a.evaluate(()=>{ window.box.match.fighters[0].earned=12; });
    await a.keyboard.press('Escape');
    await click(a,'quit');
    await click(a,'locker');
    await a.locator('#shelf button').nth(1).click();
    await a.reload();
    await a.waitForSelector('#menu:not([hidden])');
    assert.deepEqual(await a.evaluate(()=>JSON.parse(localStorage.getItem('box-wallet'))),{coins:0,owned:[0],item:0});
    await click(a,'solo'); await click(a,'start');
    await a.waitForFunction(()=>window.box.match.phase==='fight');
    await a.evaluate(()=>{window.box.match.fighters[0].charge=100;});
    await a.keyboard.press('r');
    await a.waitForFunction(()=>window.box.match.fighters[0].specials>0);
    await a.keyboard.press('Escape'); await click(a,'quit');
    console.log('Training, Kauf, Neuladen und Spezialaktion bestanden');
  }
  const b=await page();
  await click(a,'multi'); await click(a,'host');
  await a.waitForSelector('#invitation:not([hidden])',{timeout:13000});
  const code=await a.locator('#roomCode').textContent();
  await click(b,'multi'); await b.fill('#code',code);
  await b.locator('#join button').click();
  for (const p of [a,b]) await p.waitForSelector('#game:not([hidden])',{timeout:13000});
  await a.waitForSelector('.charge:not([hidden])',{timeout:13000});
  await a.keyboard.press('j');
  await a.waitForFunction(()=>document.querySelector('.purse b').textContent==='2',null,{timeout:8500});
  await b.keyboard.press('k');
  await a.waitForFunction(()=>document.querySelector('.purse b').textContent==='1',null,{timeout:8500});
  console.log('Online-Duell und Münzverlust bestanden');
  await b.reload();
  await b.waitForSelector('#game:not([hidden])');
  await b.waitForSelector('.charge:not([hidden])',{timeout:14000});
  await b.keyboard.press('Escape'); await click(b,'quit');
  await a.waitForSelector('#end[open]',{timeout:11000});
  assert.match(await a.locator('#endTitle').innerText(),/Gewonnen/);
  assert.deepEqual(errors,[]);
  console.log('Wiederverbinden und Abbruch bestanden');
} finally {
  await browser.close(); server.close();
}
