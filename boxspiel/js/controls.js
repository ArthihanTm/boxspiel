import { $ } from './menu.js';
import { gap, PUNCHES } from './game.js';

const walk = { forward:[0,1], backward:[0,-1], strafeL:[-1,0], strafeR:[1,0] };
const solo = {
  KeyW:'forward', KeyA:'strafeL', KeyS:'backward', KeyD:'strafeR',
  KeyQ:'left', KeyE:'right', ArrowLeft:'left', ArrowDown:'back', ArrowRight:'right',
  KeyJ:'jab', KeyK:'cross', KeyU:'hook', KeyI:'uppercut',
  KeyR:'special', KeyG:'taunt', Space:'block', KeyF:'body',
};
const duo = [{
  KeyW:'forward', KeyA:'strafeL', KeyS:'backward', KeyD:'strafeR', KeyQ:'left', KeyE:'right',
  KeyR:'jab', KeyT:'cross', KeyF:'hook', KeyG:'uppercut',
  KeyV:'special', KeyX:'taunt', Space:'block', KeyC:'body',
},{
  ArrowUp:'forward', ArrowLeft:'strafeL', ArrowDown:'backward', ArrowRight:'strafeR', KeyN:'left', KeyM:'right',
  KeyU:'jab', KeyI:'cross', KeyO:'hook', KeyP:'uppercut',
  KeyL:'special', KeyK:'taunt', Enter:'block', KeyJ:'body',
}];

export function controls(actions) {
  const held = [new Set(),new Set()];
  const queued = [{},{}];
  const pointers = new Map();
  const bodyButton = document.querySelector('[data-action=body]');
  const stick = $('stick');
  let split = false, touch = false, low = false, mouse = null, target = null, push = [0,0], stickId = null;
  const running = () => document.body.dataset.mode==='play' && !document.querySelector('dialog[open]');
  const aimsLow = i => held[i].has('body') || (!split && (touch ? low : !!target?.body));
  const moving = i => {
    const sum = i ? [0,0] : [...push];
    for (const a of held[i]) if (walk[a]) { sum[0]+=walk[a][0]; sum[1]+=walk[a][1]; }
    return sum;
  };
  const state = () => ({block:held[0].has('block'),move:moving(0)});
  const track = () => { target = actions.aim(mouse?.x,mouse?.y); };

  function reset() {
    pointers.clear(); held.forEach(h=>h.clear()); queued[0]={}; queued[1]={};
    low = false; mouse = null; track(); tilt(0,0); stickId = null;
    for (const b of document.querySelectorAll('.pressed')) b.classList.remove('pressed');
    bodyButton.setAttribute('aria-pressed','false'); bodyButton.textContent='Kopf';
    $('aim').hidden=true;
    actions.send?.(state());
  }
  function press(i,a,touchTap=false) {
    if (!a || !running()) return;
    if (walk[a]) { if (actions.online()) actions.send(state()); return; }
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
      default: track(); msg.punch=a; msg.body=aimsLow(i);
    }
    if (actions.online()) actions.send({...msg,...state()});
    else Object.assign(queued[i],msg);
  }
  function release(i,action) {
    held[i].delete(action);
    if ((action==='block'||walk[action]) && actions.online()) actions.send(state());
  }
  // Steuerknüppel: halbe Schritte genügen und halten die Nachrichtenzahl klein.
  function tilt(x,y) {
    const next = [Math.round(x*2)/2,Math.round(-y*2)/2];
    stick.firstElementChild.style.transform = `translate(${x*26}px,${y*26}px)`;
    if (next[0]===push[0] && next[1]===push[1]) return;
    push = next;
    if (actions.online()) actions.send(state());
  }
  function drag(e) {
    const b = stick.getBoundingClientRect();
    const x = (e.clientX-b.left)/b.width*2-1, y = (e.clientY-b.top)/b.height*2-1, n = Math.max(1,Math.hypot(x,y));
    tilt(x/n,y/n);
  }
  const key = code => {
    if (!split) return [0,solo[code]];
    const i = duo[1][code]?1:0;
    return [i,duo[i][code]];
  };

  addEventListener('keydown',e=>{
    if (e.ctrlKey||e.metaKey||e.altKey||!running()) return;
    // Laufen geht weiter, wenn die Taste schon vor dem Gong gedrückt war.
    if (e.repeat) {
      const [i,action] = key(e.code);
      if (action) e.preventDefault();
      if (walk[action] && !held[i].has(action)) { held[i].add(action); press(i,action); }
      return;
    }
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
    if (!touch) mouse={x:e.clientX,y:e.clientY};
    if (e.button===0) press(0,actions.down()?'tap':e.shiftKey?'hook':'jab');
    if (e.button===2) press(0,e.shiftKey?'uppercut':'cross');
  });
  $('c').addEventListener('contextmenu',e=>{ if (running()) e.preventDefault(); });
  addEventListener('mousemove',e=>{
    if (!running()||split||touch) return;
    mouse={x:e.clientX,y:e.clientY};
    $('aim').style.transform=`translate3d(${e.clientX}px,${e.clientY}px,0)`;
    $('aim').classList.toggle('flip',e.clientX>innerWidth-86);
  });
  stick.addEventListener('pointerdown',e=>{
    if (!running() || stickId!==null) return;
    e.preventDefault(); stickId=e.pointerId; stick.setPointerCapture(stickId); drag(e);
  });
  stick.addEventListener('pointermove',e=>{ if (e.pointerId===stickId) drag(e); });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) stick.addEventListener(event,e=>{
    if (e.pointerId===stickId) { stickId=null; tilt(0,0); }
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
    input.move=moving(i);
    queued[i]={};
    return input;
  }
  function display(m) {
    const fight=m.phase==='fight';
    $('aim').hidden=!fight||!mouse||split||touch;
    track();
    if (!$('aim').hidden) {
      const aim=aimsLow(0);
      $('aim').classList.toggle('low',aim);
      $('aim').classList.toggle('far',gap(m)>PUNCHES.jab.range);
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
