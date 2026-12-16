import { RULES, totals, riseMarker } from './game.js';
import { ITEMS, PARTS } from './arsenal.js';
import { EVENTS, WARNING } from './chaos.js';
import { $ } from './menu.js';

function text(node,value) {
  const str=String(value);
  if (node.textContent!==str) node.textContent=str;
}
function fill(node,pct) {
  const transform='scaleX('+Math.max(0,Math.min(1,pct/100)).toFixed(4)+')';
  if (node.style.transform!==transform) node.style.transform=transform;
}
const icon = { tomato:'tomato', rush:'bolt', giant:'solo', mirror:'mirror' };
const shouts = ['Kikeriki!', 'Brumm!', 'Blubb!', 'Quaaak!'];
const recovery = {
  arm: 'Eine Faust fehlt',
  leg: 'Ausweichen verkürzt',
  eye: 'Eingeschränkte Sicht',
};
const calm = () => document.body.classList.contains('calm');
const blood = () => !document.body.classList.contains('noBlood');

export function cardTable(m,duo) {
  const total=totals(m);
  return `<table><thead><tr><th>Runde</th><th>${duo?'Spieler 1':'Du'}</th><th>${duo?'Spieler 2':'Gegner'}</th></tr></thead><tbody>
    ${m.cards.map((c,i)=>`<tr><td>${i+1}</td><td>${c[0]}</td><td>${c[1]}</td></tr>`).join('')}
    <tr class="sum"><td>Gesamt</td><td>${total[0]}</td><td>${total[1]}</td></tr></tbody></table>`;
}

function fighterMeter(node) {
  const $c = cls=>node.querySelector(cls);
  const label=$c('b'), hp=$c('.hp'), st=$c('.st'), lag=$c('.lag'), max=$c('.max');
  const dots=Array.from({length:RULES.tkoDowns},()=>$c('.label span').appendChild(document.createElement('i')));
  let trail=100;
  return (f,name,dt)=>{
    text(label,name);
    trail=Math.max(f.hp,trail+(f.hp-trail)*(1-Math.exp(-3*dt)));
    fill(hp,f.hp); fill(lag,trail); fill(st,f.st); fill(max,100-f.stMax);
    dots.forEach((d,i)=>d.classList.toggle('filled',i<f.downsRound));
    node.classList.toggle('low',f.st<25);
    node.setAttribute('aria-label',`${name}, ${Math.ceil(f.hp)} Lebenspunkte, ${Math.ceil(f.st)} Ausdauer, ${f.downsRound} Niederschläge`);
  };
}

export function makeBoard(index) {
  const node=$('boards').appendChild($('board').content.firstElementChild.cloneNode(true));
  const get = selector=>node.querySelector(selector);
  const meters = [...node.querySelectorAll('.fighter')].map(fighterMeter);
  const clock=get('.time b'),round=get('.time small'),sayEl=get('.say'),delta=get('.purse em'),coins=get('.purse b'),award=get('.award');
  const streak=get('.streak'),rise=get('.rise'),zone=get('.zone'),mark=get('.mark'),dots=get('.dots'),tap=get('.rise p');
  const charge=get('.charge'),action=get('.charge span'),hotkey=get('.charge kbd'),energy=get('.charge i'),hint=get('.hintLine');
  const impairment=get('.impair'),blind=get('.blind'),splat=get('.splat'),hurt=get('.hurt');
  const event=get('.event'),eventIcon=get('.event use'),title=get('.event span'),info=get('.event small'),eventBar=get('.event i');
  let sayTime=0,deltaTime=0,awardTime=0,duo=false,opponent='',touch=false,mode='';
  let pop, flash;
  function say(label,seconds=1,kind='') {
    text(sayEl,label);
    sayEl.className='say '+kind;
    sayTime=seconds;
    pop?.cancel();
    if (!calm() && label) pop=sayEl.animate([{scale:'.92',opacity:0},{scale:'1.04',opacity:1},{scale:'1',opacity:1}],{duration:200,easing:'cubic-bezier(.23,1,.32,1)'});
  }
  function onEvent(e) {
    const mine=e.by===0;
    switch (e.type) {
      case 'hit': {
        if (!mine&&!e.blocked) {
          flash?.cancel();
          flash=hurt.animate([{opacity:calm()?.36:.79},{opacity:0}],{duration:320,easing:'ease-out'});
        }
        if (!e.blocked && (mine||e.lost)) {
          text(delta,mine?'+'+e.reward:'−'+e.lost);
          delta.classList.toggle('debit',!mine);
          deltaTime=.73;
        }
        if (e.broken) say(mine?'Deckung offen!':'Deckung gebrochen!',.85,mine?'good':'bad');
        else if (e.counter&&!e.blocked) say(mine?'Konter!':'Gekontert!',.62,mine?'good':'bad');
        else if (e.name==='special'&&!e.blocked) say('BÄMM!',.46,mine?'good':'bad');
        break;
      }
      case 'punch':
        if (e.name==='special' && e.who!==0) say('Achtung!',.43,'bad');
        break;
      case 'miss':
        if (mine&&e.short) say('Zu weit weg!',.5);
        if (!mine&&e.counterReady) say('Jetzt kontern!',.63,'good'); break;
      case 'pop':
        say(e.who===0 ? PARTS[e.part]+' weg!' : ['Autsch!','Plopp!','Abflug!'][e.index%3],.77,e.who===0?'bad':'good');
        break;
      case 'recover':
        if (e.who===0) { text(award,PARTS[e.part]+' ist zurück!'); awardTime=1; }
        break;
      case 'tomato':
        if (e.who===0) say(e.saved?'Daneben!':'Matsch!',.55,e.saved?'good':'bad');
        break;
      case 'taunt': say(shouts[e.skin],.76); break;
      case 'down': say(e.who===0?'Du bist unten!':'Niederschlag!',1.2,e.who===0?'bad':'good'); break;
      case 'count': say(String(e.n),.93,'count'); break;
      case 'up': say(e.who===0?'Wieder da!':'Gegner steht!',1.05,'good'); break;
      case 'bell': say(e.start?'Box!':'Rundenende',e.start?.64:1.3,'big'); break;
      case 'intro': say('Runde '+e.round,1.54,'big'); break;
      case 'end': say(({ko:'K. o.!',tko:'T. K. O.!',points:'Schluss!',left:'Abbruch'})[e.how],1.7,'big'); break;
    }
  }
  function reset(kind,name,isTouch) {
    duo=kind==='couch'; opponent=name; touch=isTouch&&!duo; mode=kind;
    node.hidden=index===1&&!duo;
    say('',0);
    deltaTime=awardTime=0; text(delta,''); award.hidden=true; flash?.cancel();
    text(tap,touch?'Tippen, wenn der Strich im grünen Feld ist!':`Aufstehen! ${duo&&index===1?'Enter':'Leertaste'} im grünen Feld drücken.`);
    text(hotkey,touch?'Tippen':duo?index===1?'L':'V':'R');
  }
  function draw(m,dt) {
    const [f,b]=m.fighters, c=m.chaos, other=duo?'Spieler '+(2-index):opponent;
    const self=duo?'Spieler '+(index+1)+' · '+f.name:'Du · '+f.name;
    meters[0](f,self,dt);
    meters[1](b,m.practice?'Sandsack':other,dt);
    const secs=Math.ceil(m.clock);
    text(clock,m.practice?'∞':Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0'));
    text(round,m.practice?'Training':'Runde '+m.round+'/'+RULES.rounds);
    clock.parentElement.classList.toggle('last',secs<=10);
    text(coins,f.earned);
    if (deltaTime>0 && (deltaTime-=dt)<=0) text(delta,'');
    if (sayTime>0 && (sayTime-=dt)<=0) text(sayEl,'');
    award.hidden=(awardTime-=dt)<=0;
    const fight=m.phase==='fight';
    const down=m.phase==='down'&&m.down.who===0?m.down:null;
    rise.hidden=!down;
    if (down) {
      zone.style.left=(down.zone-down.width/2)*100+'%';
      zone.style.width=down.width*100+'%';
      mark.style.left=riseMarker(down)*100+'%';
      text(dots,'●'.repeat(down.got)+'○'.repeat(down.need-down.got));
    }
    event.hidden=!fight||!c?.kind;
    if (!event.hidden) {
      const effect=EVENTS[c.kind],warning=c.t<0;
      event.classList.toggle('warning',warning);
      const href='assets/icons.svg#'+icon[c.kind];
      if (eventIcon.getAttribute('href')!==href) eventIcon.setAttribute('href',href);
      text(title,effect.name+(warning?' in '+Math.ceil(-c.t)+' …':''));
      text(info,effect.hint);
      fill(eventBar,100*(warning ? 1+c.t/WARNING : 1-c.t/effect.duration));
    }
    charge.hidden=!fight||!m.specials;
    if (!charge.hidden) {
      const ready=f.charge>=100;
      charge.classList.toggle('ready',ready);
      text(action,(ITEMS[f.item]?.name??'Randale')+(ready?'!':' '+Math.floor(f.charge)+' %'));
      fill(energy,f.charge);
    }
    text(streak,f.combo>=2&&fight?f.combo+'×':'');
    const injury=f.injury;
    impairment.hidden=!injury||!fight;
    if (!impairment.hidden) {
      const hint=injury.part==='arm'?(injury.side<0?'Nur rechte Faust':'Nur linke Faust'):recovery[injury.part];
      text(impairment,hint+' · '+Math.ceil(injury.remaining)+' s');
    }
    blind.classList.toggle('shut',injury?.part==='eye'&&fight);
    blind.classList.toggle('right',injury?.side===1);
    blind.classList.toggle('bloody',blood());
    splat.style.opacity=String(Math.min(1,f.splat*2).toFixed(2));
    const tips=mode==='online'&&m.specials?'Leertaste blockt · R für Randale':'WASD laufen · Q / E ausweichen · Maus zielt und schlägt · Leertaste blockt';
    text(hint,!m.practice&&!touch&&!duo&&fight&&m.round===1&&m.clock>81?tips:'');
  }
  return {reset,onEvent,draw,say};
}

const lessons = [
  ['Laufen', 'Lauf mit WASD um den Sandsack', 'Schiebe den Steuerknüppel', null],
  ['Jab', 'Linksklick oder J', 'Tippe auf Jab', e=>e.type==='hit'&&e.name==='jab'],
  ['Cross', 'Rechtsklick oder K', 'Tippe auf Cross', e=>e.type==='hit'&&e.name==='cross'],
  ['Haken', 'Umschalt + Linksklick oder U', 'Tippe auf Haken', e=>e.type==='hit'&&e.name==='hook'],
  ['Uppercut', 'Umschalt + Rechtsklick oder I', 'Tippe auf Uppercut', e=>e.type==='hit'&&e.name==='uppercut'],
  ['Körpertreffer', 'Ziele mit der Maus tief und schlage', 'Schalte Kopf auf Körper und triff', e=>e.type==='hit'&&e.body],
  ['Ausweichen', 'Drücke Q oder E', 'Tippe auf einen Pfeil', e=>e.type==='dodgeStart'],
  ['Randale', 'Bei voller Leiste R drücken', 'Bei voller Leiste auf Randale tippen', e=>e.type==='hit'&&e.name==='special'],
];
export function training() {
  let stage=0, walked=0;
  const [title,detail,stats]=$('lesson').children;
  return {
    onEvent(e){ if (lessons[stage]?.[3]?.(e)) stage++; },
    draw(f,touch,dt) {
      if (stage===0 && (walked+=Math.hypot(f.vx,f.vz)*dt)>1.2) stage++;
      const l=lessons[stage];
      text(title,l ? (stage+1)+'/'+lessons.length+' · '+l[0] : 'Freies Training');
      text(detail,l ? l[touch?2:1] : touch?'Zum Beenden auf Pause tippen':'Mit Esc zurück ins Menü');
      text(stats,`${f.landed} Treffer · Beste Serie ${f.best}×`);
    },
  };
}
