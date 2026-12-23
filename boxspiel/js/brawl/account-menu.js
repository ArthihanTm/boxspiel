// Fenster „Account“: anmelden, Daten herunterladen, abmelden, löschen. Dazu der Hinweis im Menü, wenn nichts gespeichert wird.
import { $, showDialog } from '../menu.js';

const FAULTS = { 429: 'Too many tries. Wait a minute and try again.', 503: 'The server can’t be reached right now. Try again later.' };

export function accountMenu(me, sound) {
  let mail = '', busy = false;
  const say = (text, bad = false) => { $('accountNote').textContent = text; $('accountNote').classList.toggle('bad', bad); };
  // Ein Klick, eine Anfrage, und jede Panne bekommt einen Satz
  async function run(work) {
    if (busy) return;
    busy = true; $('accountBox').classList.add('busy'); say('');
    try { await work(); } catch (e) {
      say(FAULTS[e.status] ?? (e.reason === 'down' ? FAULTS[503] : /OTP/i.test(e.code ?? '') ? 'That code is wrong or too old.' : 'That didn’t work. Try again.'), true);
    } finally { busy = false; $('accountBox').classList.remove('busy'); }
  }
  function show() {
    const { linked, email } = me.info, on = me.mode === 'server';
    $('saveNote').hidden = me.mode !== 'down';
    $('openAccount').hidden = me.mode === 'local';
    $('openAccount').querySelector('small').textContent = !on ? 'Not connected' : linked ? `Signed in as ${email}` : 'Guest, saved for this browser only';
    $('accountState').textContent = !on ? 'The server can’t be reached. You can play against bots, but progress isn’t being saved.'
      : linked ? `Signed in as ${email}. Your progress is saved and works on every device.` : 'You play as a guest. Sign in to keep your progress when you clear this browser or switch devices.';
    const canLink = on && !linked && (me.offers.google || me.offers.email);
    $('accountLink').hidden = !canLink; $('accountGoogle').hidden = !me.offers.google; $('accountMail').hidden = !me.offers.email || !!mail; $('accountCode').hidden = !mail;
    $('accountTools').hidden = !on; $('accountOut').hidden = !linked; $('accountSure').hidden = true; $('accountDelete').hidden = false;
  }
  $('openAccount').onclick = () => { mail = ''; say(''); show(); showDialog('accountBox'); };
  $('accountGoogle').onclick = () => run(async () => { const { url } = await me.auth('sign-in/social', { provider: 'google', callbackURL: '/', errorCallbackURL: '/' }); (window.top ?? window).location.href = url; }); // auf dem Handy steckt das Spiel in einem Rahmen
  $('accountMail').onsubmit = e => { e.preventDefault(); run(async () => {
    const email = $('accountEmail').value.trim();
    await me.auth('email-otp/send-verification-otp', { email, type: 'sign-in' });
    mail = email; show(); say(`We sent a code to ${email}. It works for 10 minutes.`); $('accountOtp').value = ''; $('accountOtp').focus();
  }); };
  $('accountCode').onsubmit = e => { e.preventDefault(); run(async () => {
    await me.auth('sign-in/email-otp', { email: mail, otp: $('accountOtp').value.replace(/\s/g, '') });
    mail = ''; await me.open(); sound('select'); show(); say('Signed in.');
  }); };
  $('accountBack').onclick = () => { mail = ''; say(''); show(); };
  $('accountExport').onclick = () => run(async () => {
    const data = await me.call('export'), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.download = 'rampaws-account.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('Your data has been downloaded.');
  });
  $('accountOut').onclick = () => run(async () => { await me.auth('sign-out', {}); await me.open(); show(); say('Signed out. You now play as a new guest.'); });
  $('accountDelete').onclick = () => { $('accountSure').hidden = false; $('accountDelete').hidden = true; $('accountKeep').focus(); };
  $('accountKeep').onclick = show;
  $('accountGone').onclick = () => run(async () => { await me.call('delete', { confirm: true }); me.forget(); await me.open(); show(); say('Your account and all its data are deleted. You now play as a new guest.'); });
  show();
  return { show, moved(m) { $('movedNote').hidden = false; $('movedText').textContent = `Your weapons, perks, characters, skins and ${m.coins.toLocaleString('en-US')} ${m.coins === 1 ? 'coin' : 'coins'} moved to your new account.${m.lost ? ` That is the most that can be carried over.` : ''}${m.fresh ? ' Trophies, gems and trophy road weapons start fresh.' : ''}`; } };
}
