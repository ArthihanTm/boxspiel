import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,step} from '../js/game.js';
import {wallet,buyOrEquip,ITEMS,popPart} from '../js/arsenal.js';
import {otherView} from '../js/net.js';

function simulate(m,n,a={},b={}) {
  const events=[];
  for (let i=0;i<n;i++) events.push(...step(m,[i?{}:a,b],1/60));
  return events;
}
test('Boxhandschuhe zuerst, kaufen nur mit genügend Münzen und nur einmal bezahlen',()=>{
  const w=wallet({item:3,coins:1});
  assert.equal(w.item,-1);
  assert.equal(buyOrEquip(w,0),false);
  w.coins=ITEMS[0].cost;
  assert.ok(buyOrEquip(w,0));
  assert.ok(buyOrEquip(w,-1)); assert.ok(buyOrEquip(w,0));
  assert.deepEqual(wallet(w),{coins:0,owned:[0],item:0});
});
test('Nur ungeblockte Treffer verlieren eine Kampf-Münze, niemals mehr als vorhanden',()=>{
  const m=createMatch(); m.phase='fight'; const f=m.fighters[1]; f.earned=1;
  simulate(m,40,{punch:'jab'},{block:true}); assert.equal(f.earned,1);
  for(const lost of [1,0]) {
    const ev=simulate(m,40,{punch:'jab'});
    assert.equal(ev.find(e=>e.type==='hit').lost,lost);
    assert.equal(f.earned,0);
  }
  assert.equal(f.lost,1);
});
test('Spezialaktion respektiert Ladung, klassischen Modus und Block',()=>{
  for (const chaos of [false,true]) {
    const m=createMatch({chaos}); m.phase='fight';
    simulate(m,1,{punch:'special',special:true});
    assert.equal(m.fighters[0].act,null);
    m.fighters[0].charge=100;
    simulate(m,90,{special:true},{block:true});
    assert.equal(m.debris.length,0);
    assert.equal(m.fighters[0].specials,Number(chaos));
    if (!chaos) continue;
    m.fighters[0].charge=100;
    simulate(m,40,{special:true});
    assert.ok(m.fighters[1].injury);
    assert.equal(m.debris.length,1);
    simulate(m,510);
    assert.equal(m.fighters[1].injury,null);
    m.clock=.001; simulate(m,2);
    assert.equal(m.debris.length,1);
    assert.equal(otherView(m).debris[0].who,0);
    assert.deepEqual(createMatch().debris,[]);
  }
});
test('Abgefallene Arme können nicht schlagen, bei einem Bein kostet Ausweichen mehr',()=>{
  const m=createMatch({chaos:true}); m.phase='fight';
  m.effectsRng=()=>0;
  popPart(m,0,()=>{});
  simulate(m,1,{punch:'jab'}); assert.equal(m.fighters[0].act,null);
  simulate(m,1,{punch:'cross'}); assert.equal(m.fighters[0].act.name,'cross');
  m.effectsRng=()=>.45;
  popPart(m,1,()=>{});
  simulate(m,1,{},{dodge:'back'}); assert.equal(m.fighters[1].st,88);
});
