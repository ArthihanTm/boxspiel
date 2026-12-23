// Verbindung zum Konto. Der Server führt Münzen, Waffen, Perks und Aufgaben, hier liegt nur die letzte Anzeige.
// mode: local (Server ohne Konten, alles bleibt im Browser), server, down (nicht erreichbar, nichts wird gespeichert)
import { storage } from '../menu.js';

export const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(n => n.toString(16).padStart(2, '0')).join('');

export function account({ apply, changed }) {
  const cache = storage.get('account'), me = { mode: cache ? 'server' : 'local', ready: false, get saving() { return me.mode === 'server'; }, info: { linked: false }, offers: {}, moved: null };
  let line = Promise.resolve(), waiting = 0, opening = null;
  // Eine Anfrage nach der anderen, damit nie eine ältere Antwort eine neuere überschreibt
  function call(name, body = {}, keepalive = false) {
    waiting++;
    const job = line.then(() => ask(name, body, keepalive)).finally(() => { waiting--; });
    line = job.catch(() => {});
    return job;
  }
  async function ask(name, body, keepalive) {
    let res, data;
    try {
      res = await fetch('/api/game/' + name, { method: 'POST', credentials: 'same-origin', keepalive, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: keepalive ? undefined : AbortSignal.timeout(12000) });
      data = await res.json();
    } catch { data = { error: 'down' }; }
    if (data.error) {
      if (name !== 'start' && ['down', 'session'].includes(data.error)) become('down');
      throw Object.assign(new Error(data.error), { reason: data.error, status: res?.status });
    }
    if (data.state && waiting <= 1) take(data.state);
    return data;
  }
  function take(state) { storage.set('account', state); apply(state); }
  function become(mode) { if (me.mode !== mode) { me.mode = mode; changed(me); } }

  // Zwei gleichzeitig geöffnete Tabs sollen nicht zwei Gastkonten anlegen
  const alone = work => navigator.locks ? navigator.locks.request('rampaws-account', work) : work();
  function open() {
    return opening ??= alone(async () => {
      const wallet = storage.get('arena-wallet'), old = wallet && !storage.get('moved') ? { wallet, loadout: storage.get('loadout'), quests: storage.get('quests') } : undefined;
      try {
        const data = await call('start', { old });
        if (!data.accounts) { // zurück zum alten Stand im Browser, statt ihn mit der Kopie vom Konto zu mischen
          if (cache) { storage.set('account', null); location.reload(); }
          me.mode = 'local'; return;
        }
        Object.assign(me, { mode: 'server', info: data.account, offers: data.offers, pay: data.pay });
        if (old) storage.set('moved', true); // der alte Stand bleibt liegen, wird aber nie noch einmal geschickt
        if (data.imported) me.moved = data.imported;
      } catch (e) {
        // Ein Server ganz ohne diese Adresse kennt keine Konten. Wer schon eins hat, soll trotzdem erfahren, dass nichts gespeichert wird.
        me.mode = [404, 405, 501].includes(e.status) && !cache ? 'local' : 'down';
      }
    }).finally(() => { opening = null; me.ready = true; changed(me); });
  }
  const auth = async (path, body) => {
    const res = await fetch('/api/auth/' + path, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), data = await res.json().catch(() => null);
    if (!res.ok) throw Object.assign(new Error(data?.message ?? 'failed'), { status: res.status, code: data?.code });
    return data;
  };
  return Object.assign(me, {
    cache, open, call, auth,
    forget() { for (const k of ['account', 'arena-wallet', 'loadout', 'weapon', 'quests']) storage.set(k, null); },
  });
}
