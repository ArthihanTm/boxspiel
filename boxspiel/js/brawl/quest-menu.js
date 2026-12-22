// Knopf, Fenster und Rundenende der Tagesaufgaben. Die Regeln stehen in quests.js.
import { $, showDialog } from '../menu.js';
import { PLACES, minutesLeft } from './quests.js';

const icon = id => `<svg><use href="assets/icons.svg#${id}"/></svg>`;
const count = n => n.toLocaleString('en-US');
const left = (m = minutesLeft()) => m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;

export function questMenu(log) {
  let before = new Map();
  function row(q) {
    const li = document.createElement('li'), part = q.have / q.goal;
    li.className = q.done ? 'done' : ''; li.dataset.place = q.place;
    li.innerHTML = `<span class="questWhere">${PLACES[q.place]}</span><strong></strong>`
      + `<span class="questPay">${icon(q.done ? 'check' : 'coin')}<b>${q.done ? 'Paid' : '+' + q.pay}</b></span>`
      + `<div class="questBar" role="progressbar" aria-valuemin="0" aria-valuemax="${q.goal}" aria-valuenow="${q.have}"><i></i></div><small>${count(q.have)} / ${count(q.goal)}</small>`;
    li.children[1].textContent = q.text;
    const bar = li.querySelector('.questBar'); bar.setAttribute('aria-label', q.text); bar.firstChild.style.transform = `scaleX(${part})`;
    return li;
  }
  function show() {
    const list = log.list, done = list.filter(q => q.done).length;
    $('questCount').textContent = `${done}/${list.length}`;
    $('openQuests').classList.toggle('ready', done === list.length);
    $('openQuests').setAttribute('aria-label', `Daily quests, ${done} of ${list.length} done`);
    $('questList').replaceChildren(...list.map(row));
    $('questTime').textContent = `${done === list.length ? 'All done! ' : ''}New quests in ${left()}`;
  }
  $('openQuests').onclick = () => { log.refresh(); show(); showDialog('quests'); };
  show();
  return {
    show,
    // Merkt sich den Stand zu Beginn der Runde, das Ende zeigt nur, was sich bewegt hat
    begin() { before = new Map(log.list.map(q => [q.id, q.have])); },
    end() {
      const moved = log.list.filter(q => q.have > (before.get(q.id) ?? 0));
      $('endQuests').hidden = !moved.length;
      $('endQuests').replaceChildren(...moved.map(q => {
        const li = document.createElement('li'); li.className = q.done ? 'done' : '';
        li.innerHTML = `${icon(q.done ? 'check' : 'quest')}<span></span><b>${q.done ? '+' + q.pay : `${count(q.have)}/${count(q.goal)}`}</b>`;
        li.children[1].textContent = q.text; return li;
      }));
    },
  };
}
