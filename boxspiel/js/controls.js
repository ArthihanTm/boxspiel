import { $ } from './menu.js';

const solo = {
  KeyQ:'hook', KeyE:'uppercut', KeyJ:'jab', KeyK:'cross', KeyU:'hook', KeyI:'uppercut',
  KeyA:'left', KeyS:'back', KeyD:'right', ArrowLeft:'left', ArrowDown:'back', ArrowRight:'right',
  KeyR:'special', KeyG:'taunt', Space:'block', KeyF:'body',
};
const duo = [{
  KeyQ:'jab', KeyW:'cross', KeyE:'hook', KeyR:'uppercut', KeyA:'left', KeyS:'back', KeyD:'right',
  KeyT:'special', KeyG:'taunt', Space:'block', KeyF:'body',
},{
  KeyU:'jab', KeyI:'cross', KeyO:'hook', KeyP:'uppercut', ArrowLeft:'left', ArrowDown:'back', ArrowRight:'right',
  KeyL:'special', KeyK:'taunt', Enter:'block', KeyJ:'body',
}];

export function controls(actions) {
  const held = [new Set(),new Set()];
  const queued = [{},{}];
  const pointers = new Map();
  const bodyButton = document.querySelector('[data-action=body]');
  let split = false, touch = false, mouseLow = false, low = false, seen = false;
  const running = () => document.body.dataset.mode==='play' && !document.querySelector('dialog[open]');
  const aimsLow = i => held[i].has('body') || (!split && (touch ? low : mouseLow));

  function reset() {
    pointers.clear(); held.forEach(h=>h.clear()); queued[0]={}; queued[1]={};
    mouseLow = low = seen = false;
    for (const b of document.querySelectorAll('.pressed')) b.classList.remove('pressed');
    bodyButton.setAttribute('aria-pressed','false'); bodyButton.textContent='Kopf';
    $('aim').hidden=true;
    actions.send?.({block:false});
  }
  function press(i,a,touchTap=false) {
    if (!a || !running()) return;
    const msg = {};
    switch (a) {
      case 'block': msg.tap=true; break;
      case 'left': case 'right': case 'back': msg.dodge=a; break;
      case 'taunt': case 'special': msg[a]=true; break;
      case 'tap': msg.tap=true; break;
      case 'body':
        if (touchTap) {
          low=!low;
          bodyButton.setAttribute('aria-pressed',low);
          bodyButton.textContent=low?'Körper':'Kopf';
        }
        return;
      default: msg.punch=a; msg.body=aimsLow(i);
    }
    if (actions.online()) actions.send({...msg,block:held[i].has('block')});
    else Object.assign(queued[i],msg);
  }
  function release(i,action) {
    held[i].delete(action);
    if (action==='block' && actions.online()) actions.send({block:false});
  }
  const key = code => {
    if (!split) return [0,solo[code]];
    const i = duo[1][code]?1:0;
    return [i,duo[i][code]];
  };

  addEventListener('keydown',e=>{
    if (e.ctrlKey||e.metaKey||e.altKey||e.repeat||!running()) return;
    if (e.code==='Escape'||(!split && e.code==='KeyP')) {
      e.preventDefault(); actions.pause(); return;
    }
    const [i,action] = key(e.code);
    if (!action) return;
    e.preventDefault();
    held[i].add(action);
    press(i,action);
  });
  addEventListener('keyup',e=>{
    const [i,a] = key(e.code);
    if (a) release(i,a);
  });
  $('c').addEventListener('pointerdown',e=>{
    if (!running() || split || (touch && e.pointerType==='touch')) return;
    if (e.button===0) press(0,actions.down()?'tap':'jab');
    if (e.button===2) press(0,'cross');
  });
  $('c').addEventListener('contextmenu',e=>{ if (running()) e.preventDefault(); });
  addEventListener('mousemove',e=>{
    if (!running()||split||touch) return;
    seen=true;
    mouseLow=e.clientY>innerHeight*.58;
    $('aim').style.transform=`translate3d(${e.clientX}px,${e.clientY}px,0)`;
    $('aim').classList.toggle('flip',e.clientX>innerWidth-86);
  });
  $('touch').addEventListener('pointerdown',e=>{
    const b=e.target.closest('[data-action]');
    if (!b || !running()) return;
    e.preventDefault();
    const a=b.dataset.action;
    b.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,b);
    b.classList.add('pressed');
    if (a==='block') held[0].add(a);
    press(0,a,true);
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) $('touch').addEventListener(event,e=>{
    const b=pointers.get(e.pointerId);
    if (!b) return;
    pointers.delete(e.pointerId);
    if ([...pointers.values()].includes(b)) return;
    b.classList.remove('pressed');
    release(0,b.dataset.action);
  });
  $('boards').addEventListener('pointerdown',e=>{
    const board=e.target.closest('.board');
    if (board && e.target.closest('.rise')) press(board=== $('boards').firstElementChild?0:1,'tap');
  });
  function read(i=0) {
    const input=queued[i];
    input.block=held[i].has('block');
    queued[i]={};
    return input;
  }
  function display(m) {
    const fight=m.phase==='fight';
    $('aim').hidden=!fight||!seen||split||touch;
    if (!$('aim').hidden) {
      const aim=aimsLow(0);
      $('aim').classList.toggle('low',aim);
      $('aim').classList.toggle('counter',m.fighters[0].counter>0);
      const label=aim?'Körper':'Kopf';
      if ($('aim').firstChild.textContent!==label) $('aim').firstChild.textContent=label;
    }
    $('touch').hidden= !touch || split || !fight;
    if (!$('touch').hidden) {
      const special=$('touch').querySelector('[data-action=special]');
      special.hidden=!m.specials;
      special.disabled=m.fighters[0].charge<100;
    }
  }
  return {read,reset,display,configure(dual,isTouch){split=dual; touch=isTouch; reset();}};
}
