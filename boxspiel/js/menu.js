import { BOXERS, skinId, otherSkin } from './roster.js';
import { ITEMS, wallet, itemName, buyOrEquip } from './arsenal.js';
import { setSound, uiSound } from './sound.js';

export const $ = id => document.getElementById(id);
export const showDialog = id => { if (!$(id).open) $(id).showModal(); };
export const closeAll = () => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); };
export const storage = {
  get(k, fallback, scope='localStorage') {
    try { return JSON.parse(window[scope].getItem('box-'+k)) ?? fallback; }
    catch { return fallback; }
  },
  set(k,v,scope='localStorage') {
    try { window[scope].setItem('box-'+k, JSON.stringify(v)); } catch { /* Die Sitzung funktioniert auch ohne Speicher. */ }
  },
};

export function setupMenu(view,actions) {
  let skin = skinId(storage.get('skin',0));
  let cash = wallet(storage.get('wallet',{}));
  let level;
  try { level = localStorage.getItem('box-level'); } catch { /* optional */ }
  const saved = [...document.querySelectorAll('[name=level]')].find(r=>r.value===level);
  if (saved) saved.checked=true;
  let kind = 'solo';
  const prefs = {};
  let pose = null, drag = null;

  function setting(selector,key,def,apply) {
    const elements = [...document.querySelectorAll(selector)];
    const change = value => {
      prefs[key] = value;
      for (const el of elements) el.setAttribute('aria-pressed',value);
      apply?.(value);
    };
    const stored = storage.get(key,def);
    change(!!stored);
    for (const el of elements) el.addEventListener('click',()=>{
      change(!prefs[key]);
      storage.set(key,prefs[key]);
      uiSound('toggle');
    });
  }
  setting('.audio','sound',true,v=>{
    setSound(v);
    $('sound').querySelector('use').setAttribute('href','assets/icons.svg#'+(v?'sound':'mute'));
  });
  setting('#shake','shake',!matchMedia('(prefers-reduced-motion: reduce)').matches,v=>{
    view.setShake(v); document.body.classList.toggle('calm',!v);
  });
  setting('#blood','blood',true,v=>{
    view.setBlood(v); document.body.classList.toggle('noBlood',!v);
  });
  setting('#touchMode','touch',matchMedia('(pointer: coarse)').matches,v=>{
    document.body.classList.toggle('touch',v);
    actions.touch(v);
  });
  setting('.chaos','chaos',true);
  function resize() {
    const r = $('stage').getBoundingClientRect();
    if (!r.height) return;
    pose = { x:(r.x+r.width*.5-innerWidth*.5)*2.24/r.height,
      y:(.5*innerHeight-r.y-.5*r.height)*2.24/r.height, h:r.height/innerHeight, turn:0 };
  }
  const choiceDots = BOXERS.map(()=> $('choices').appendChild(document.createElement('i')));
  function display() {
    $('fighterName').textContent=BOXERS[skin].name;
    $('progress').textContent=cash.coins;
    $('locker').title=`${cash.coins} Münzen · ${itemName(cash.item)} ausgerüstet`;
    choiceDots.forEach((el,i)=>el.classList.toggle('selected',i===skin));
  }
  function choose(dir) {
    skin = (skin+dir+BOXERS.length)%BOXERS.length;
    storage.set('skin',skin);
    display(); uiSound('select');
  }

  function save() { storage.set('wallet',cash); display(); }
  function refresh() { cash=wallet(storage.get('wallet',cash)); display(); }
  function deposit(value) {
    if (value<1) return;
    refresh(); cash.coins+=value; save();
  }
  function shop() {
    $('wallet').innerHTML = `<svg aria-hidden="true"><use href="assets/icons.svg#coin"/></svg>${cash.coins} Münzen`;
    const list = $('shelf');
    if (!list.childElementCount) {
      for (let id=-1;id<ITEMS.length;id++) {
        const b = document.createElement('button');
        b.style.setProperty('--item',ITEMS[id]?.color??'#ffbd8c');
        b.innerHTML = `<img alt="" src="${view.preview('item',id)}"><span>${itemName(id)}<small></small></span><strong></strong>`;
        b.onclick=()=>{
          refresh();
          const owned = id===-1 || cash.owned.includes(id);
          if (buyOrEquip(cash,id)) {
            save();
            uiSound(owned?'select':'buy');
          }
          shop();
        };
        list.appendChild(b);
      }
    }
    [...list.children].forEach((b,i)=>{
      const id=i-1, item=ITEMS[id], active=cash.item===id, owned=id===-1 || cash.owned.includes(id);
      b.setAttribute('aria-pressed',active);
      b.disabled=!owned && cash.coins<item.cost;
      b.querySelector('strong').textContent=active?'Aktiv':owned?'Ausrüsten':b.disabled?item.cost+' Münzen':'Kaufen · '+item.cost;
      b.querySelector('small').textContent=b.disabled?'Noch '+(item.cost-cash.coins)+' Münzen':item?.tag??'Deine Startausrüstung';
    });
  }
  addEventListener('storage',e=>{
    if (e.key!=='box-wallet') return;
    refresh(); if ($('collection').open) shop();
  });

  function setup(local) {
    kind=local?'couch':'solo';
    $('setupTitle').textContent=local?'Am selben PC':'Solo spielen';
    $('difficulty').hidden=local;
    $('opLabel').textContent=local?'Boxer für Spieler 2':'Gegner';
    $('localHelp').hidden=!local;
    const selected=otherSkin(skin);
    $('opponents').innerHTML=BOXERS.map((b,i)=>`<label>
      <input type="radio" name="foe" value="${i}" ${i===selected?'checked':''}>
      <img width="42" height="42" alt="" src="${view.preview('boxer',i)}"><span>${b.name}</span>
    </label>`).join('');
    showDialog('setup');
  }
  $('localHelp').append($('duoKeys').firstElementChild.cloneNode(true));
  $('couch').onclick=()=>{ $('versus').close(); setup(true); };
  $('solo').onclick=()=>setup(false);
  $('start').onclick=()=>{
    level=document.querySelector('[name=level]:checked').value;
    try { localStorage.setItem('box-level',level); } catch { /* optional */ }
    actions.start({ kind, level, foe:Number(document.querySelector('[name=foe]:checked').value), chaos:prefs.chaos });
  };
  $('training').onclick=()=>actions.start({kind:'practice',foe:otherSkin(skin),chaos:false});
  $('multi').onclick=()=>actions.versus();
  $('locker').onclick=()=>{ refresh(); shop(); showDialog('collection'); };
  $('settings').onclick=$('pauseSettings').onclick=()=>showDialog('options');
  $('controls').onclick=()=>help(prefs.touch?'tips':'keys');
  $('pauseControls').onclick=()=>help(document.body.classList.contains('split')?'duo':'keys');
  function help(page) {
    for (const tab of document.querySelectorAll('[data-page]')) {
      tab.classList.toggle('active',tab.dataset.page===page);
      tab.setAttribute('aria-pressed',tab.dataset.page===page);
    }
    for (const sheet of document.querySelectorAll('[data-sheet]')) sheet.hidden=sheet.dataset.sheet!==page;
    showDialog('help');
  }
  for (const tab of document.querySelectorAll('[data-page]')) tab.onclick=()=>help(tab.dataset.page);
  for (const b of document.querySelectorAll('[data-close]')) b.onclick=()=>b.closest('dialog').close();
  for (const d of document.querySelectorAll('dialog:has([data-close])')) {
    d.addEventListener('click',e=>{
      if (e.target!==d) return;
      const r=d.getBoundingClientRect();
      if (e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom) d.close();
    });
  }
  document.addEventListener('click',e=>{
    if (e.target.closest('.btn:not(.audio),label')) uiSound('click');
  });
  $('prev').onclick=()=>choose(-1);
  $('next').onclick=()=>choose(1);
  $('stage').onpointerdown=e=>{
    drag={x:e.clientX, id:e.pointerId};
    $('stage').setPointerCapture(e.pointerId);
  };
  $('stage').onpointermove=e=>{
    if (drag?.id===e.pointerId && pose) pose.turn=(e.clientX-drag.x)/120;
  };
  $('stage').onpointerup=e=>{
    if (drag?.id!==e.pointerId) return;
    const dx=e.clientX-drag.x;
    if (Math.abs(dx)>46) choose(dx>0?-1:1);
    else if (Math.abs(dx)<8) actions.taunt();
    drag=null;
  };
  $('stage').onpointercancel=()=>{ drag=null; };
  addEventListener('keydown',e=>{
    if ($('menu').hidden || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    if (e.code==='ArrowLeft'||e.code==='ArrowRight') { e.preventDefault(); choose(e.code==='ArrowLeft'?-1:1); }
  });
  addEventListener('resize',resize);
  display();
  return {
    get skin(){return skin;}, get item(){return cash.item;}, prefs, deposit, resize,
    pose(dt) { if (!drag && pose) pose.turn*=Math.exp(-10*dt); return pose; },
  };
}
