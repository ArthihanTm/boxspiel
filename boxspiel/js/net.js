import { $, showDialog, storage } from './menu.js';

// Die Anzeige erwartet den eigenen Boxer auf Platz 0. Die Regeln laufen immer
// in der ursprünglichen Reihenfolge auf dem Server bzw. im geteilten Duell.
const reverse = n => n===0?1:n===1?0:n;
export const otherEvent = e => {
  const swapped={...e};
  for (const key of ['by','target','who','winner']) if (key in e) swapped[key]=reverse(e[key]);
  if (e.card) swapped.card=[...e.card].reverse();
  return swapped;
};
export function otherView(m) {
  return {...m, fighters:[m.fighters[1],m.fighters[0]],
    down:m.down?{...m.down,who:reverse(m.down.who)}:null,
    result:m.result?{...m.result,winner:reverse(m.result.winner)}:null,
    cards:m.cards.map(([a,b])=>[b,a]),
    debris:m.debris.map(d=>({...d,who:reverse(d.who)})),
  };
}

// Nur visuell zwischen den Paketen weiterlaufen. Keine Treffer vorhersagen.
export function animateState(m,elapsed) {
  const dt = Math.min(.065,Math.max(0,elapsed));
  if (m.phase==='down') return {...m,down:{...m.down,t:m.down.t+dt}};
  if (m.phase!=='fight') return m;
  return {...m,fighters:m.fighters.map(g=>{
    const f={...g,x:g.x+g.vx*dt,z:g.z+g.vz*dt}, a=f.act;
    if (!a) return f;
    const t=a.type==='punch'&&!a.done ? Math.min(a.windup,a.t+dt) : a.t+dt;
    return {...f,act:{...a,t}};
  })};
}

const errors = {
  missing:'Dieser Raum ist voll oder der Code stimmt nicht mehr.',
  full:'Die Arena ist voll. Bitte versuche es später erneut.',
  expired:'Die Rückkehrfrist ist abgelaufen.',
  offline:'Der Spielserver ist nicht erreichbar. Online-Duelle brauchen den Node-Server. Am selben PC könnt ihr direkt spielen.',
  timeout:'Die Suche ist abgelaufen. Du kannst sie erneut starten.',
  left:'Dein Gegenüber hat den Ring verlassen.',
};
const remember = value => storage.set('session',value,'sessionStorage');

export function network(actions) {
  let socket=null, token=null, seat=0, active=false, retry=0, deadline=0, timeout=0, waiting=false;
  let code=null;
  function send(msg) {
    if (socket?.readyState===WebSocket.OPEN) socket.send(JSON.stringify(msg));
  }
  function stop(leave=true) {
    clearTimeout(retry);
    clearTimeout(timeout);
    if (leave) send({type:'leave'});
    const ws=socket; socket=null;
    if (ws && ws.readyState<2) ws.close();
    deadline=0; token=null; active=false; waiting=false;
    remember(null);
  }
  function lobby(joinCode='') {
    $('matchmaking').hidden=false; $('waiting').hidden=true;
    $('code').value=joinCode;
    $('netError').hidden=true;
    showDialog('versus');
    if (joinCode) $('join').querySelector('button').focus();
  }
  function fail(reason) {
    const wasActive=active;
    stop(false);
    if (wasActive) actions.failure(errors[reason]??errors.offline);
    else {
      lobby(code??'');
      $('netError').textContent=errors[reason]??errors.offline;
      $('netError').hidden=false;
    }
  }
  function reconnect() {
    if (!deadline) deadline=Date.now()+15000;
    const ms=deadline-Date.now();
    if (ms<=0) { fail('expired'); return; }
    actions.hold(ms,true);
    retry=setTimeout(()=>connect({type:'resume',token}),Math.min(780,ms));
  }
  function receive(msg) {
    switch(msg.type) {
      case 'seat':
        token=msg.token; seat=msg.seat; code=msg.code;
        if (active) return;
        $('waitingText').textContent=code?'Gib den Raumcode deinem Gegenüber.':'Suche läuft · '+(msg.chaos?'Chaosmodus':'Klassisch');
        $('roomCode').textContent=code??'';
        $('invitation').hidden=!code;
        $('linkHint').textContent=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
          ? 'Dieser Link gilt auf diesem PC. Für weitere Geräte öffne das Spiel über die gemeinsame Serveradresse.'
          : 'Öffnet den Link auf dem zweiten Gerät oder gebt den Code ein.';
        break;
      case 'start':
        active=true; waiting=false; deadline=0;
        remember(token);
        actions.start(seat===1?otherView(msg.state):msg.state,!!msg.resumed);
        break;
      case 'state':
        actions.state(seat===1?otherView(msg.match):msg.match, seat===1?msg.events.map(otherEvent):msg.events);
        break;
      case 'hold': actions.hold(msg.ms,false); break;
      case 'back': actions.back(); break;
      case 'votes': actions.votes(msg.votes[seat],msg.votes[1-seat]); break;
      case 'closed':
        if (active) { stop(false); actions.closed(); }
        else fail(msg.reason);
        break;
      case 'error': fail(msg.reason); break;
    }
  }
  function connect(request) {
    const url=new URL('/api/ring',location.href);
    url.protocol=location.protocol==='https:'?'wss:':'ws:';
    const ws=socket=new WebSocket(url);
    timeout=setTimeout(()=>{ if (socket===ws && ws.readyState===0) ws.close(); },4200);
    ws.onopen=()=>{ if (socket===ws) { clearTimeout(timeout); send(request); } };
    ws.onmessage=e=>{
      if (socket!==ws) return;
      receive(JSON.parse(e.data));
    };
    ws.onclose=()=>{
      if (socket!==ws) return;
      socket=null; clearTimeout(timeout);
      if (active&&token) reconnect();
      else if (waiting) fail('offline');
    };
  }
  function queue(type) {
    stop();
    code=$('code').value.trim().toUpperCase();
    if (type==='join' && !/^[A-Z2-9]{5}$/.test(code)) { fail('missing'); return; }
    waiting=true;
    $('matchmaking').hidden=true; $('waiting').hidden=false; $('invitation').hidden=true;
    $('waitingText').textContent='Verbinde mit der Arena …';
    $('copyFallback').hidden=true;
    $('copy').querySelector('span').textContent='Einladungslink kopieren';
    connect({type,code,...actions.profile()});
  }
  $('host').onclick=()=>queue('create');
  $('search').onclick=()=>queue('search');
  $('join').onsubmit=e=>{ e.preventDefault(); queue('join'); };
  $('cancel').onclick=()=>{ stop(); lobby(); };
  $('versus').addEventListener('close',()=>{ if (waiting&&!active) stop(); });
  $('copy').onclick=async()=>{
    const link=new URL(location.href);
    link.hash='raum='+code;
    try {
      await navigator.clipboard.writeText(link.href);
      $('copy').querySelector('span').textContent='Link kopiert';
    } catch {
      $('copyFallback').hidden=false;
      $('copyFallback').value=link.href; $('copyFallback').select();
    }
  };
  function restore() {
    const room=location.hash.match(/^#raum=([A-Z2-9]{5})$/i);
    if (room) {
      history.replaceState(null,'',location.pathname+location.search);
      lobby(room[1].toUpperCase()); return;
    }
    token=storage.get('session',null,'sessionStorage');
    if (token) { active=true; reconnect(); }
  }
  return { lobby, restore, stop, vote:()=>send({type:'vote'}), input:input=>send({type:'input',...input}) };
}
