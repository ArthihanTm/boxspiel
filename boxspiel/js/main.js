import { createMatch, step, hitPause, RULES, skipBreak, NO_INPUT } from './game.js';
import { createBot, LEVELS } from './bot.js';
import { BOXERS } from './roster.js';
import { createView } from './view.js';
import { startAudio, pauseAudio, quietCrowd, soundFor } from './sound.js';
import { $, setupMenu, storage, showDialog, closeAll } from './menu.js';
import { controls } from './controls.js';
import { network, otherEvent, otherView, animateState } from './net.js';
import { makeBoard, cardTable, training } from './hud.js';

await Promise.all([document.fonts.load('32px Titan'),document.fonts.load('650 24px Fredoka')]).catch(()=>{});
const DT=1/60, view=createView($('c')), boards=[makeBoard(0),makeBoard(1)];
let match=createMatch(), mode='menu', kind='menu', bot=null, setup=null, tutorial=null;
let acc=0, freeze=0, endDelay=0, last=0, stamp=0, settled=false, left=false, waitingUntil=0, ownHold=false;
const split=()=>kind==='couch', online=()=>kind==='online';
const input=controls({
  online, send:msg=>{if(online())net.input(msg);}, pause,
  aim:(x,y)=>view.aim(x,y),
  down:()=>match.phase==='down'&&match.down.who===0,
});
const menu=setupMenu(view,{
  start, versus:()=>net.lobby(),
  taunt:()=>{ match.fighters[1].taunt=2.5; soundFor({type:'taunt',skin:menu.skin}); },
  touch:on=>input.configure(split(),on),
});

function screen(next) {
  closeAll();
  mode=next; document.body.dataset.mode=next;
  document.body.classList.toggle('split',split());
  $('menu').hidden=next!=='menu';
  $('game').hidden=next==='menu';
  $('lesson').hidden=!tutorial||next!=='play';
  $('pauseKey').hidden=next!=='play';
  if (next==='menu') menu.resize();
  else if (next==='play') document.activeElement?.blur();
  else showDialog(next==='hold'?'connection':next);
}

function deposit() {
  if (settled || kind==='menu') return;
  settled=true;
  if (online()&&match.id) {
    if (storage.get('paid',null,'sessionStorage')===match.id) return;
    storage.set('paid',match.id,'sessionStorage');
  }
  menu.deposit(match.fighters[0].earned+(split()?match.fighters[1].earned:0));
}
function home() {
  deposit(); if (online()||mode==='hold') net.stop();
  kind='menu'; match=createMatch(); tutorial=bot=null;
  acc=freeze=endDelay=0;
  quietCrowd(); view.reset(); input.reset(); screen('menu');
}
function start(config) {
  setup=config;
  kind=config.kind;
  const practice=kind==='practice', ai=kind==='solo', seed=Date.now()>>>0;
  const skins=[menu.skin,config.foe];
  match=createMatch({
    skins, names:skins.map(i=>BOXERS[i].name), practice, chaos:config.chaos, seed,
    profiles:[{item:menu.item},{item:menu.item}],
    tempo:[1,ai?LEVELS[config.level].tempo:1],
  });
  bot=ai?createBot(config.level,seed+1):null;
  tutorial=practice?training():null;
  if (practice) match.phase='fight';
  begin(false);
}
function begin(resumed) {
  acc=freeze=endDelay=0; left=settled=false;
  $('again').disabled=false; $('again').textContent='Revanche'; $('endNote').textContent='';
  $('skip').disabled=false; $('skip').textContent='Weiter';
  startAudio(); view.reset(split()); input.configure(split(),menu.prefs.touch);
  const foe=match.fighters[1].name+(kind==='solo'?' · '+LEVELS[setup.level].label:'');
  for (const board of boards) {
    board.reset(kind,foe,menu.prefs.touch);
    if (!resumed && !tutorial) board.say('Runde 1',1.6,'big');
  }
  stamp=last=performance.now();
  screen('play');
  if (match.result) showEnd();
}

function pause() {
  if (mode!=='play'||match.result) return;
  input.reset();
  $('pauseNote').hidden=!online(); $('quit').textContent=online()?'Duell aufgeben':'Zum Menü';
  if (!online()) pauseAudio();
  screen('pause');
}
function resume() {
  startAudio(); input.reset(); screen('play'); last=performance.now();
}
function handle(events) {
  for (const e of events) {
    view.onEvent(e); boards[0].onEvent(e); soundFor(e);
    if (split()) {
      const inverted=otherEvent(e);
      view.onEvent(inverted,1); boards[1].onEvent(inverted);
    }
    tutorial?.onEvent(e);
    if (e.type==='end') {
      endDelay=e.how==='left'?.08:e.how==='points'?1.28:2.15;
      deposit();
    }
    if (e.type==='roundEnd') { $('skip').disabled=false; $('skip').textContent='Weiter'; }
    if (e.type==='intro'||e.type==='down') input.reset();
  }
  freeze=Math.max(freeze,hitPause(events));
}
function showEnd() {
  deposit(); endDelay=0;
  const {winner,how,round}=match.result;
  $('endTitle').textContent=winner<0?'Unentschieden':split()?`Spieler ${winner+1} gewinnt!`:winner===0?'Gewonnen!':'Verloren';
  $('endText').textContent=how==='points'?'Entscheidung nach Punkten':how==='left'?'Dein Gegenüber hat den Ring verlassen.':
    `${how==='ko'?'K. o.':'Technischer K. o.'} in Runde ${round}`;
  $('endCards').innerHTML=how==='points'?cardTable(match,split()):'';
  $('endStats').innerHTML=`<table><tr><th></th><th>${split()?'Spieler 1':'Du'}</th><th>${split()?'Spieler 2':'Gegner'}</th></tr>${[
    ['Treffer',f=>f.landed+' / '+f.thrown],['Beste Serie',f=>f.best+'×'],['Verlorene Teile',f=>f.losses],['Münzen',f=>'+'+f.earned],
  ].map(([label,stat])=>`<tr><td>${label}</td>${match.fighters.map(f=>`<td>${stat(f)}</td>`).join('')}</tr>`).join('')}</table>`;
  $('again').hidden=left;
  quietCrowd(); screen('end');
}

const net=network({
  profile:()=>{startAudio(false);return {skin:menu.skin,item:menu.item,chaos:menu.prefs.chaos};},
  start(m,resumed) { kind='online'; match=m; bot=tutorial=null; begin(resumed); },
  state(m,events) {
    match=m; stamp=performance.now();
    if (mode==='hold' && m.result) screen('play');
    handle(events);
  },
  votes(mine,theirs) {
    const rematch=match.phase==='end', button=$(rematch?'again':'skip');
    button.disabled=mine;
    button.textContent=mine?'Warte auf dein Gegenüber …':rematch?theirs?'Revanche annehmen':'Revanche':'Weiter';
  },
  hold(ms,own) {
    waitingUntil=Date.now()+ms; ownHold=own;
    input.reset(); pauseAudio(); screen('hold');
  },
  back() {
    if (mode==='hold') { if (match.result) showEnd(); else resume(); }
  },
  closed() {
    left=true; $('again').hidden=true;
    if (match.result && mode==='hold') showEnd();
    else if (!match.result) home();
    else if (mode==='end') $('endNote').textContent='Dein Gegenüber ist gegangen.';
  },
  failure(message) {
    home(); net.lobby(); $('netError').hidden=false; $('netError').textContent=message;
  },
});

$('resume').onclick=resume; $('quit').onclick=$('toMenu').onclick=$('exitNet').onclick=home;
$('pauseKey').onclick=pause;
$('skip').onclick=()=>online()?net.vote():skipBreak(match);
$('again').onclick=()=>online()?net.vote():start(setup);
for (const id of ['pause','break','end','connection']) $(id).oncancel=e=>{
  e.preventDefault();
  if (id==='pause') resume();
  else if (id==='end') home();
};
addEventListener('keydown',e=>{
  if (mode==='pause' && e.code==='KeyP' && !split() && !$('help').open && !$('options').open) resume();
});
function blur() {
  if (mode!=='play') return;
  if (online()) input.reset(); else pause();
}
addEventListener('blur',blur);
document.addEventListener('visibilitychange',()=>{if (document.hidden) blur(); last=performance.now();});

function simulate(dt) {
  for (acc+=dt;acc>=DT;acc-=DT) {
    if (freeze>0) { freeze-=DT; continue; }
    const a=input.read(), b=split()?input.read(1):bot?bot(match,1,DT):NO_INPUT;
    handle(step(match,[a,b],DT));
    if (match.phase==='end') { acc=0; break; }
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt=Math.min(.2,Math.max(0,(now-last)/1000));
  last=now;
  if (mode==='menu') {
    const [me,other]=match.fighters;
    me.skin=menu.skin; me.item=menu.item;
    other.taunt=Math.max(0,other.taunt-dt);
    view.render(match,dt,menu.pose(dt)); return;
  }
  if (mode==='hold') {
    $('reconnect').textContent=(ownHold?'Verbinde neu … ':'Warte auf dein Gegenüber … ')+Math.max(0,Math.ceil((waitingUntil-Date.now())/1000))+' s';
    return;
  }
  if (mode==='end' || (mode==='pause'&&!online())) return;
  if (online()) freeze=Math.max(0,freeze-dt);
  else if (match.phase!=='end') simulate(dt);
  if (endDelay>0 && (endDelay-=dt)<=0) { showEnd(); return; }
  const onBreak=match.phase==='break'&&match.timer<RULES.breakTime-1.5;
  if (onBreak && mode==='play') {
    input.reset();
    $('breakCards').innerHTML=cardTable(match,split());
    screen('break');
  }
  if (mode==='break') {
    if (!onBreak) screen('play');
    else $('breakTime').textContent='Weiter in '+Math.ceil(match.timer)+' s';
  }
  const state=online()?animateState(match,freeze>0?0:(now-stamp)/1000):match;
  const second=split()?otherView(match):null;
  view.watchSpeed(dt);
  view.render(state,freeze>0?dt*.1:dt,null,second);
  boards[0].draw(state,dt);
  if (second) boards[1].draw(second,dt);
  input.display(state);
  tutorial?.draw(match.fighters[0],menu.prefs.touch,dt);
}

$('loading').hidden=true;
screen('menu');
net.restore();
last=performance.now(); requestAnimationFrame(frame);
if (['localhost','127.0.0.1','[::1]'].includes(location.hostname)) {
  window.box={ get match(){return match;}, get mode(){return mode;}, view };
}
