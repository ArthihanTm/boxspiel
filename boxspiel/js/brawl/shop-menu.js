// Shop: Tages- und Wochenangebote, Figuren und Edelsteine. Angebote und Preise nennt der Server.
import { $, showDialog } from '../menu.js';
import { PACKS, francs } from './economy.js';
import { icon, number, plural, until } from './goods.js';
import { LEGAL, PLACEHOLDER } from './legal.js';

const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };
const DOWN = 'The server can’t be reached right now. Try again later.';
const WHY = { money: 'You don’t have enough for that.', ended: 'That offer has ended.', again: 'You already bought that.', slow: 'Too many tries. Wait a minute.', link: 'Sign in first.', blocked: 'Purchases are blocked for this account because gems from a refunded payment were already spent.', off: 'Gem packs aren’t on sale right now.', stripe: 'The payment page couldn’t be opened. You haven’t been charged.' };
const STATES = { open: 'Not finished', waiting: 'Waiting for payment', paid: 'Paid', failed: 'Failed', cancelled: 'Cancelled' };

export function shopMenu({ state, goods, account, sound }) {
  let tab = 'daily', shop = null, busy = false, pack = null, sure = null;
  const say = (text, bad = false) => { $('shopNote').textContent = text; $('shopNote').classList.toggle('bad', bad); };
  const offline = () => account.mode !== 'server';
  async function run(work) {
    if (busy) return;
    busy = true; $('shop').classList.add('busy'); say('');
    try { await work(); } catch (e) { say(WHY[e.reason] ?? DOWN, true); if (e.reason === 'ended') await load().catch(() => {}); }
    finally { busy = false; $('shop').classList.remove('busy'); }
  }
  const load = async () => { shop = (await account.call('shop')).shop; draw(); };
  const price = (o, text) => icon(o.currency === 'gems' ? 'gem' : 'coin') + (text ?? number(o.price));
  function card(o) {
    const li = el('li', o.bought ? 'bought' : ''), d = goods.describe(o); li.append(goods.picture(o)); const text = el('div', '', li);
    el('strong', '', text).textContent = d.name; el('small', '', text).textContent = d.kind; if (d.note && !o.bought) el('small', 'goodsNote', text).textContent = d.note;
    const b = el('button', 'btn ' + (o.currency === 'gems' ? 'gemBtn' : 'yellow'), li), money = plural(o.price, o.currency === 'gems' ? 'gem' : 'coin'); b.type = 'button';
    const plain = () => { b.innerHTML = o.bought ? icon('check') + 'Bought' : price(o); b.disabled = !!o.bought; b.setAttribute('aria-label', o.bought ? `${d.name}, bought` : `Buy ${d.name} for ${money}`); b.classList.remove('sure'); };
    plain();
    // Der erste Klick fragt nach, der zweite kauft
    b.onclick = () => {
      const have = o.currency === 'gems' ? state.gems : state.money;
      if (have < o.price) { say(`You need ${plural(o.price - have, o.currency === 'gems' ? 'more gem' : 'more coin')} for that.`, true); return; }
      if (sure !== o.id) { sure = o.id; b.innerHTML = price(o, 'Buy?'); b.classList.add('sure'); b.setAttribute('aria-label', `Confirm: buy ${d.name} for ${money}`); return; }
      sure = null; run(async () => { const out = await account.call('buy', { offer: o.id }); shop = out.shop; sound('select'); draw(); say(goods.got(out.result)); });
    };
    b.onblur = () => { if (sure === o.id) sure = null; plain(); };
    return li;
  }
  function drawGems() {
    const mode = account.pay ?? 'off', body = $('gemPacks'); body.hidden = mode === 'off';
    $('gemTest').hidden = mode !== 'test'; $('gemText').textContent = mode === 'off' ? 'Gem packs aren’t on sale yet. You get gems for free on the trophy road and from daily gifts.' : 'You also get gems for free on the trophy road and from daily gifts. Nothing that affects a fight is only for sale.';
    body.replaceChildren(...PACKS.map(p => { const li = el('li'); el('div', 'goodsPic', li).innerHTML = icon('gem'); el('strong', '', el('div', '', li)).textContent = plural(p.gems, 'gem'); const b = el('button', 'btn yellow', li); b.type = 'button'; b.textContent = francs(p.price); b.setAttribute('aria-label', `${p.gems} gems for ${francs(p.price)}`); b.onclick = () => ask(p); return li; }));
    $('payHistory').hidden = mode === 'off';
  }
  function draw() {
    sure = null; $('shopCoins').textContent = number(state.money); $('shopGems').textContent = number(state.gems);
    for (const b of $('shopTabs').children) b.setAttribute('aria-pressed', b.dataset.tab === tab);
    const gems = tab === 'gems', part = shop?.[tab]; $('offers').hidden = gems; $('gemTab').hidden = !gems;
    if (gems) { drawGems(); $('shopTime').textContent = ''; return; }
    $('offers').replaceChildren(...(part?.list ?? []).map(card));
    $('shopTime').textContent = !shop ? '' : tab === 'fighters' ? part.list.length ? 'You can also get every fighter for free on the trophy road.' : 'You have every fighter.' : !part.list.length ? 'You own everything this section can offer.' : `${tab === 'daily' ? 'New offers' : 'New skins'} in ${until(part.ends)}${tab === 'weekly' ? '. Skins only change how a weapon looks.' : ''}`;
  }
  function pick(which) { tab = which; say(''); draw(); $('shop').querySelector('.setupBody').scrollTop = 0; }
  function open(which = 'daily') {
    pick(which); showDialog('shop'); if (offline()) { say(DOWN, true); return; }
    run(load);
  }
  // Vor dem Bezahlen: was, wie viel, zu welchen Bedingungen
  function ask(p) {
    pack = p; const linked = account.info.linked; $('payTitle').textContent = plural(p.gems, 'gem'); $('payPrice').textContent = `${francs(p.price)}, paid once`; $('payTest').hidden = account.pay !== 'test';
    $('payText').textContent = linked ? 'You pay on a secure page from Stripe. The game never sees your card. Your gems arrive once the payment is confirmed.' : 'Buying gems needs an account, so you can’t lose them. Sign in first.';
    $('payGo').hidden = !linked; $('paySign').hidden = linked; $('payNote').textContent = ''; showDialog('payBox');
  }
  $('payGo').onclick = async () => {
    $('payGo').disabled = true; $('payNote').textContent = 'Opening the payment page …';
    try { const { url } = await account.call('checkout', { pack: pack.id }); (window.top ?? window).location.href = url; } // auf dem Handy steckt das Spiel in einem Rahmen
    catch (e) { $('payNote').textContent = WHY[e.reason] ?? DOWN; } finally { $('payGo').disabled = false; }
  };
  $('paySign').onclick = () => { $('payBox').close(); $('shop').close(); $('openAccount').click(); };
  for (const b of document.querySelectorAll('[data-legal]')) b.onclick = () => { const l = LEGAL[b.dataset.legal]; $('legalTitle').textContent = l.name; $('legalText').textContent = l.text ?? PLACEHOLDER; $('legalText').classList.toggle('missing', !l.text); showDialog('legalBox'); };
  $('payHistory').onclick = () => run(async () => {
    const { list } = await account.call('purchases'); $('historyNone').hidden = !!list.length;
    $('historyList').replaceChildren(...list.map(p => { const li = el('li'); el('span', '', li).textContent = new Date(p.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); el('strong', '', li).textContent = plural(p.gems, 'gem'); el('span', '', li).textContent = francs(p.price); el('small', '', li).textContent = (p.mode === 'test' ? 'Test · ' : '') + (p.back ? 'Refunded' : STATES[p.state]); return li; }));
    showDialog('historyBox');
  });
  for (const b of $('shopTabs').children) b.onclick = () => { sound('select'); pick(b.dataset.tab); };
  $('openShop').onclick = () => open();
  return {
    open,
    show() { $('openShop').hidden = account.mode === 'local'; $('gemCount').textContent = number(state.gems); $('openShop').setAttribute('aria-label', `Shop, ${plural(state.gems, 'gem')}`); if ($('shop').open) { $('shopCoins').textContent = number(state.money); $('shopGems').textContent = number(state.gems); } },
    // Zurück von der Bezahlseite. Die Seite selbst schreibt nichts gut, deshalb ein paarmal nachsehen.
    async back(how) {
      open('gems'); if (how !== 'thanks') { say('You cancelled. You haven’t been charged.'); return; }
      const before = state.gems; say('Thank you! Your gems arrive as soon as the payment is confirmed.');
      for (let i = 0; i < 8 && $('shop').open; i++) { await new Promise(r => setTimeout(r, 2500)); await account.open(); if (state.gems > before) { say(`Your ${plural(state.gems - before, 'gem')} arrived!`); sound('select'); return; } }
    },
  };
}
