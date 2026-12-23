// Fenster „Rewards“: Trophäenstraße und Tagesgeschenk, dazu die Trophäen am Rundenende. Abgerechnet wird auf dem Server.
import { $, showDialog } from '../menu.js';
import { DAILY, ROAD } from './economy.js';
import { icon, number, until } from './goods.js';

const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };
const WHY = { early: 'You don’t have enough trophies for that yet.', again: 'You already claimed that.', slow: 'Too many tries. Wait a minute.' };

export function rewardMenu({ state, goods, call, sound, online }) {
  let tab = 'road', busy = false;
  const track = $('roadTrack'), days = $('giftDays');
  const cards = ROAD.map(r => {
    const li = el('li', '', track), d = goods.describe(r);
    li.append(goods.picture(r)); el('strong', '', li).textContent = d.name; el('small', '', li).textContent = d.kind === d.name ? '' : d.kind;
    const b = el('button', 'btn yellow', li); b.type = 'button'; b.textContent = 'Claim'; b.setAttribute('aria-label', `Claim ${d.name}`); b.onclick = () => take('claim', { step: r.at });
    const mark = el('span', 'roadState', li), at = el('b', 'roadAt', li); at.innerHTML = icon('trophy') + number(r.at);
    return { li, b, mark, r };
  });
  const fill = el('i', '', el('div', 'roadLine', track));
  const tiles = DAILY.map((what, i) => { const li = el('li', '', days); el('small', '', li).textContent = 'Day ' + (i + 1); li.append(goods.picture(what)); el('strong', '', li).textContent = goods.describe(what).name; return li; });
  const ready = () => ROAD.filter(r => r.at <= state.trophies && !state.road.includes(r.at));
  const next = () => ROAD.find(r => r.at > state.trophies);
  // Wie weit man auf der Straße ist. Die Belohnungen stehen in gleichen Abständen, die Trophäen dazwischen nicht.
  function reach(t) { const i = ROAD.findLastIndex(r => r.at <= t), a = ROAD[i]?.at ?? 0, b = ROAD[i + 1]?.at; return i + (b ? (t - a) / (b - a) : 0); }

  async function take(name, body) {
    if (busy) return;
    busy = true; $('rewards').classList.add('busy'); say('');
    try { const { result } = await call(name, body); sound('select'); say(goods.got(result)); }
    catch (e) { say(WHY[e.reason] ?? 'The server can’t be reached right now. Try again later.', true); }
    finally { busy = false; $('rewards').classList.remove('busy'); show(); }
  }
  const say = (text, bad = false) => { $('rewardNote').textContent = text; $('rewardNote').classList.toggle('bad', bad); };
  function show() {
    const list = ready(), gift = online() && state.gift.ready, n = next();
    $('openRewards').hidden = online() === null; $('trophyCount').textContent = number(state.trophies);
    $('openRewards').classList.toggle('ready', !!list.length || gift);
    $('openRewards').setAttribute('aria-label', `Rewards, ${state.trophies} trophies${list.length || gift ? ', something to claim' : ''}`);
    if (!$('rewards').open) return;
    for (const b of $('rewardTabs').children) { const on = b.dataset.tab === tab; b.setAttribute('aria-pressed', on); $(b.dataset.tab + 'Tab').hidden = !on; b.classList.toggle('dot', b.dataset.tab === 'road' ? !!list.length : gift); }
    $('roadNow').innerHTML = `${icon('trophy')}<b>${number(state.trophies)}</b>`;
    $('roadNext').textContent = list.length ? `${list.length === 1 ? 'A reward is' : list.length + ' rewards are'} waiting for you!` : n ? `Next: ${goods.describe(n).name} in ${number(n.at - state.trophies)}` : 'You reached the end of the road!';
    for (const { li, b, mark, r } of cards) {
      const got = state.road.includes(r.at), can = list.includes(r); li.className = got ? 'got' : can ? 'can' : r === n ? 'next' : '';
      b.hidden = !can; mark.hidden = can; mark.innerHTML = got ? icon('check') + 'Claimed' : icon('lock') + (r === n ? 'Next' : 'Locked');
    }
    fill.style.transform = `scaleX(${Math.max(.008, Math.min(1, (reach(state.trophies) + .5) / ROAD.length)).toFixed(4)})`;
    const { count, ready: open, ends } = state.gift, day = count % DAILY.length;
    tiles.forEach((li, i) => { li.className = i < day || !open && !day && count ? 'got' : i === day ? open ? 'can' : 'next' : ''; li.toggleAttribute('aria-current', i === day); });
    $('claimGift').hidden = !open; $('giftTime').textContent = open ? 'Miss a day? You simply carry on where you stopped.' : `Next gift in ${until(ends)}. Miss a day and you simply carry on.`;
  }
  function open(which) {
    tab = which ?? (state.gift.ready && !ready().length ? 'gift' : 'road'); say(online() ? '' : 'The server can’t be reached right now. Try again later.', !online());
    showDialog('rewards'); show(); aim();
  }
  // Die Straße beginnt bei der ersten Belohnung, die es zu holen oder zu erreichen gibt
  function aim() { const at = cards.find(c => c.r === (ready()[0] ?? next()))?.li ?? cards.at(-1).li; track.parentNode.scrollLeft = at.offsetLeft - (track.parentNode.clientWidth - at.offsetWidth) / 2; }
  for (const b of $('rewardTabs').children) b.onclick = () => { tab = b.dataset.tab; say(''); sound('select'); show(); if (tab === 'road') aim(); };
  track.parentNode.addEventListener('wheel', e => { if (!e.deltaX) { track.parentNode.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  $('claimGift').onclick = () => take('gift'); $('openRewards').onclick = () => open();
  return {
    show, open,
    // Trophäen nach einem schnellen Online-Kampf. change ist null, wenn es keine gab.
    end(change) {
      const box = $('endRoad'); box.hidden = change == null; if (box.hidden) return;
      const n = next(), last = ROAD.findLast(r => r.at <= state.trophies)?.at ?? 0, some = ready().length;
      box.classList.toggle('minus', change < 0); $('endTrophies').textContent = `${change > 0 ? '+' : change < 0 ? '−' : '±'}${Math.abs(change)}`;
      $('endRoadText').textContent = `You have ${number(state.trophies)}. ${some ? `${some === 1 ? 'A reward is' : some + ' rewards are'} waiting in Rewards!` : n ? `${number(n.at - state.trophies)} more for ${goods.describe(n).name}.` : ''}`;
      $('endRoadBar').style.transform = `scaleX(${n ? (state.trophies - last) / (n.at - last) : 1})`;
    },
  };
}
