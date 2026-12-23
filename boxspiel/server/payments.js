// Edelsteine kaufen über die Bezahlseite von Stripe. Der Browser nennt nur das Paket, Karten sieht das Spiel nie.
// Gutgeschrieben wird ausschließlich nach einer Nachricht von Stripe mit gültiger Unterschrift.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { CURRENCY, PACKS } from '../js/brawl/economy.js';
import { missingTexts } from '../js/brawl/legal.js';
import { Refused } from './progress.js';

const API = 'https://api.stripe.com/v1/checkout/sessions', VERSION = '2026-12-16.endive';
const FRESH = 300; // Sekunden: älter darf eine Unterschrift nicht sein

// PAYMENTS_MODE: off, test oder live. live braucht zusätzlich PAYMENTS_LIVE=yes, echte Schlüssel und fertige Texte.
export function paymentSettings(env = process.env, texts = missingTexts) {
  const mode = env.PAYMENTS_MODE || 'off', key = env.STRIPE_SECRET_KEY ?? '', hook = env.STRIPE_WEBHOOK_SECRET ?? '', production = env.VERCEL_ENV === 'production';
  if (!['off', 'test', 'live'].includes(mode)) throw new Error('PAYMENTS_MODE muss off, test oder live sein');
  if (mode === 'off') return { mode, production };
  if (!new RegExp(`^(?:sk|rk)_${mode}_`).test(key)) throw new Error(`PAYMENTS_MODE=${mode} braucht einen STRIPE_SECRET_KEY für ${mode}`); // der Schlüssel selbst steht nie in der Meldung
  if (!hook.startsWith('whsec_')) throw new Error('STRIPE_WEBHOOK_SECRET fehlt');
  if (mode === 'test' && production) throw new Error('Testkäufe laufen nicht auf der echten Seite');
  if (mode === 'live') {
    if (env.PAYMENTS_LIVE !== 'yes') throw new Error('Echte Käufe brauchen zusätzlich PAYMENTS_LIVE=yes');
    if (texts.length) throw new Error('Es fehlen noch Texte: ' + texts.join(', '));
  }
  return { mode, key, hook, production };
}

export function signed(raw, header, secret, now) {
  const parts = String(header ?? '').split(',').map(p => p.split('=')), at = Number(parts.find(p => p[0] === 't')?.[1]);
  if (!Number.isInteger(at) || Math.abs(now / 1000 - at) > FRESH) return false;
  const want = createHmac('sha256', secret).update(at + '.').update(raw).digest();
  return parts.some(([k, v]) => { const got = Buffer.from(k === 'v1' ? v ?? '' : '', 'hex'); return got.length === want.length && timingSafeEqual(got, want); });
}

export function createPayments(db, book, { mode = 'off', key, hook, production = false, now = () => new Date(), fetch: request = fetch, log = console.error } = {}) {
  const LIVE = "select 1 from fact where key = 'database' and value = 'live'";
  let marked = null; // Die Datenbank der echten Seite merkt sich das. Dort schreibt kein Testkauf etwas gut.
  const mark = () => production || mode === 'live' ? marked ??= db.query("insert into fact (key, value) values ('database', 'live') on conflict do nothing").catch(e => { marked = null; throw e; }) : null;

  // Rechnet nach, wie viele Edelsteine ein Kauf gerade wert ist, und bucht nur den Unterschied.
  async function settle(c, id) {
    const p = (await c.query('select * from purchase where id = $1 for update', [id])).rows[0];
    const claims = p.payment ? (await c.query('select kind, amount from purchase_claim where payment = $1 and active', [p.payment])).rows : [];
    const back = Math.min(p.price, claims.reduce((n, r) => n + (r.kind === 'dispute' ? p.price : r.amount), 0));
    const want = p.state === 'paid' ? Math.floor(p.gems * (p.price - back) / p.price) : 0, diff = want - p.credited;
    if (!p.player) return; // Konto gelöscht
    const row = (await c.query('select gems from player where id = $1 for update', [p.player])).rows[0], move = Math.max(diff, -row.gems); // nie unter null
    if (move) {
      await book(c, p.player, 'gems', move, move > 0 ? 'purchase' : 'purchase back', `${p.id}:${p.moves}`);
      await c.query('update purchase set credited = credited + $2, moves = moves + 1 where id = $1', [id, move]);
    }
    const owed = p.credited + move - want; // schon ausgegeben
    await c.query('update purchase set problem = $2 where id = $1 and problem is distinct from \'amount\'', [id, owed > 0 ? 'spent ' + owed : null]);
    await c.query("update player set pay_block = exists (select 1 from purchase where player = $1 and problem like 'spent %') where id = $1", [p.player]);
  }

  const handlers = {
    async session(c, o, type) {
      const id = o.metadata?.order; if (!/^[0-9a-f-]{36}$/.test(id ?? '')) return;
      const p = (await c.query('select * from purchase where id = $1 for update', [id])).rows[0]; if (!p || p.mode !== mode || p.state === 'paid') return;
      const state = { 'checkout.session.async_payment_failed': 'failed', 'checkout.session.expired': 'cancelled' }[type] ?? (o.payment_status === 'paid' ? 'paid' : 'waiting');
      if (state === 'waiting' && p.state !== 'open') return; // eine ältere Nachricht ändert nichts mehr
      if (state === 'paid' && (o.amount_total !== p.price || o.currency !== p.currency)) { await c.query("update purchase set problem = 'amount' where id = $1", [id]); return log('Kauf: Betrag passt nicht', id); }
      await c.query('update purchase set state = $2, payment = coalesce($3, payment) where id = $1', [id, state, typeof o.payment_intent === 'string' ? o.payment_intent : null]);
      if (state === 'paid') await settle(c, id);
    },
    async claim(c, o, type, said) {
      const payment = o.payment_intent; if (typeof payment !== 'string') return;
      const dispute = type.startsWith('charge.dispute.');
      // Eine Voranfrage (warning) hat noch kein Geld zurückgeholt
      const active = dispute ? o.status !== 'won' && !o.status.startsWith('warning') : !['failed', 'canceled'].includes(o.status), final = dispute ? ['won', 'lost', 'warning_closed'].includes(o.status) : !active;
      await c.query(`insert into purchase_claim (id, payment, kind, amount, active, final, said) values ($1,$2,$3,$4,$5,$6,$7) on conflict (id) do update set amount = excluded.amount, active = excluded.active, final = excluded.final, said = excluded.said
        where excluded.final or not purchase_claim.final and excluded.said >= purchase_claim.said`, [o.id, payment, dispute ? 'dispute' : 'refund', o.amount, active, final, said]);
      const p = (await c.query('select id from purchase where payment = $1 and mode = $2', [payment, mode])).rows[0];
      if (p) await settle(c, p.id); // sonst kommt die Zahlung erst noch
    },
  };
  const kindOf = type => type.startsWith('checkout.session.') ? 'session' : /^(?:refund\.(?:created|updated|failed)|charge\.dispute\.)/.test(type) ? 'claim' : null;

  return {
    mode, mark,
    // Legt den Kauf an und holt die Adresse der Bezahlseite
    async checkout(user, linked, packId, site) {
      if (mode === 'off') throw new Refused('off', 409);
      if (!linked) throw new Refused('link', 403);
      const pack = PACKS.find(p => p.id === packId); if (!pack) throw new Refused('bad');
      await mark();
      if (mode === 'test' && (await db.query(LIVE)).rowCount) throw new Refused('off', 409);
      const row = (await db.query('select id, pay_block from player where user_id = $1', [user])).rows[0];
      if (!row) throw new Refused('session', 401);
      if (row.pay_block) throw new Refused('blocked', 403);
      const order = (await db.query('insert into purchase (player, pack, gems, price, currency, mode, at) values ($1,$2,$3,$4,$5,$6,$7) returning id', [row.id, pack.id, pack.gems, pack.price, CURRENCY, mode, now()])).rows[0].id;
      const form = new URLSearchParams({
        mode: 'payment', client_reference_id: order, 'metadata[order]': order, 'payment_intent_data[metadata][order]': order, 'adaptive_pricing[enabled]': 'false',
        'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': CURRENCY, 'line_items[0][price_data][unit_amount]': String(pack.price), 'line_items[0][price_data][product_data][name]': `${pack.gems} gems for Rampaws${mode === 'test' ? ' (TEST)' : ''}`,
        success_url: `${site}/?gems=thanks`, cancel_url: `${site}/?gems=cancelled`,
      });
      try {
        const res = await request(API, { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': VERSION, 'Idempotency-Key': order }, body: form.toString(), signal: AbortSignal.timeout(15000) });
        const out = await res.json();
        if (!res.ok || !/^https:\/\/checkout\.stripe\.com\//.test(out.url ?? '')) throw new Error(`Stripe ${res.status} ${out.error?.type ?? ''} ${out.error?.code ?? ''}`);
        return { url: out.url };
      } catch (e) {
        await db.query("update purchase set state = 'failed' where id = $1 and state = 'open'", [order]);
        log('Kauf:', e.message); throw new Refused('stripe', 502);
      }
    },
    // Nachricht von Stripe. Jede zählt einmal, auch wenn sie doppelt oder in falscher Reihenfolge kommt.
    async webhook(raw, header) {
      if (mode === 'off') throw new Refused('off', 503); // Stripe versucht es später wieder
      if (!signed(raw, header, hook, now().getTime())) throw new Refused('signature', 400);
      let e; try { e = JSON.parse(raw); } catch { throw new Refused('bad'); }
      const o = e?.data?.object;
      if (typeof e?.id !== 'string' || typeof e.type !== 'string' || !o) throw new Refused('bad');
      if (e.livemode !== (mode === 'live')) throw new Refused('mode', 400);
      const kind = kindOf(e.type); if (!kind) return { ok: true };
      await mark();
      return db.tx(async c => {
        await c.query('select pg_advisory_xact_lock(7201)'); // eine nach der anderen, sonst könnten Zahlung und Rückzahlung aneinander vorbeilaufen
        if (mode === 'test' && (await c.query(LIVE)).rowCount) return { ok: true, ignored: true };
        if (!(await c.query('insert into payment_event (id, type, at) values ($1,$2,$3) on conflict do nothing', [e.id, e.type, now()])).rowCount) return { ok: true, again: true };
        await handlers[kind](c, o, e.type, new Date((e.created || 0) * 1000));
        return { ok: true };
      });
    },
    history: async user => ({ list: (await db.query('select b.id, b.at, b.gems, b.price, b.mode, b.state, b.credited, exists (select 1 from purchase_claim k where k.payment = b.payment and k.active) as back from purchase b join player p on p.id = b.player where p.user_id = $1 order by b.at desc limit 50', [user])).rows }),
  };
}
