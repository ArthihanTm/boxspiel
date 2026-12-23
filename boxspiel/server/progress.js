// Spielstand auf dem Server: Guthaben, Automaten, Aufgaben und Lohn. Der Browser zeigt nur an, was hier steht.
// Jede Änderung läuft in einer Transaktion, die zuerst die Zeile des Spielers sperrt.
import { randomInt } from 'node:crypto';
import { WEAPONS, STARTERS, indexOf } from '../js/brawl/weapons.js';
import { PERKS, PERK_COST, LEVELS, REFUND, drawPerk, perkIndex } from '../js/brawl/perks.js';
import { collection, draw, fitsOf, loadout, owns, reward, roll, rollPerk, COST } from '../js/brawl/collection.js';
import { pickFor, dayOf, zoned, ZONE } from '../js/brawl/quests.js';
import { DAILY, DOUBLE_WEAPON, EXCLUSIVE, LOCKED, ROAD, SKINS, fighterOf, offerId, pickDaily, pickFighters, pickWeekly, skinIndex } from '../js/brawl/economy.js';
import { canStart } from '../js/royale/arms.js';

export const BOT_CAP = 600; // Münzen pro Tag aus Kämpfen, die nur im Browser liefen
export const IMPORT_CAP = 2000;
const LIMITS = { kills: 200, seats: 25 };
const luck = () => randomInt(2 ** 32) / 2 ** 32;
const whole = (n, max) => Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0;
const ID = /^[\w-]{8,64}$/;
export class Refused extends Error { constructor(reason, status = 400) { super(reason); this.reason = reason; this.status = status; } }

export function createProgress(db, { now = () => new Date(), rng = luck } = {}) {
  const today = () => dayOf(zoned(now()));
  const midnight = `(date_trunc('day', $2::timestamptz at time zone '${ZONE}') at time zone '${ZONE}')`;

  // Die einzige Stelle, an der sich Guthaben ändern. false: diese Buchung gab es schon.
  async function book(c, player, currency, amount, reason, reference, offline = false) {
    if (!amount) return false;
    const { rowCount } = await c.query('insert into ledger (player, currency, amount, reason, reference, offline, at) values ($1,$2,$3,$4,$5,$6,$7) on conflict (player, currency, reason, reference) do nothing',
      [player, currency, amount, reason, reference, offline, now()]);
    if (!rowCount) return false;
    await c.query(`update player set ${{ coins: 'coins = coins', gems: 'gems = gems', trophies: 'trophies = trophies' }[currency]} + $2 where id = $1`, [player, amount]);
    return true;
  }
  const give = (c, player, list) => c.query('insert into player_weapon (player, weapon) select $1, unnest($2::text[]) on conflict do nothing', [player, list]);
  async function lock(c, user) {
    const fresh = await c.query('insert into player (user_id) values ($1) on conflict (user_id) do nothing returning id', [user]);
    if (fresh.rowCount) await give(c, fresh.rows[0].id, STARTERS);
    return (await c.query('select * from player where user_id = $1 for update', [user])).rows[0];
  }
  async function read(c, row) {
    const list = (table, field) => `array(select ${field} from ${table} where player = p.id order by at, ${field})`;
    const r = (await c.query(`select p.*, to_char(gift_day, 'YYYY-MM-DD') as gifted, ${list('player_weapon', 'weapon')} as owned, ${list('player_fighter', 'fighter')} as fighters, ${list('player_skin', 'skin')} as skins, ${list('player_road', 'step')} as road,
      (select coalesce(jsonb_object_agg(perk, level), '{}') from player_perk where player = p.id) as perks from player p where id = $1`, [row.id])).rows[0];
    const s = collection({ money: r.coins, owned: r.owned, perks: r.perks, worn: r.worn }), skins = r.skins.filter(id => skinIndex(id) >= 0);
    return { ...s, trophies: r.trophies, gems: r.gems, kit: r.loadout, fighters: r.fighters.filter(id => LOCKED.includes(id)), skins, road: r.road, gifts: r.gifts, gifted: r.gifted,
      coats: cleanCoats(r.coats, { ...s, skins }), start: cleanStart(r.start_weapon, s) };
  }
  // Je Waffe höchstens ein Skin, und nur auf Waffen, die man hat
  const cleanCoats = (list, s) => (Array.isArray(list) ? list : []).filter((id, n) => typeof id === 'string' && s.skins.includes(id) && s.owned.includes(SKINS[skinIndex(id)].weapon) && !list.slice(0, n).some(o => SKINS[skinIndex(o)]?.weapon === SKINS[skinIndex(id)].weapon));
  const cleanStart = (id, s) => { const i = indexOf(id); return i >= 0 && s.owned.includes(id) && canStart(i) ? id : 'wood'; };
  const questsOf = async (c, id, day) => Object.fromEntries((await c.query('select quest, have from player_quest where player = $1 and day = $2', [id, day])).rows.map(r => [r.quest, r.have]));
  const earnedOffline = async (c, id) => Number((await c.query(`select coalesce(sum(amount), 0) as n from ledger where player = $1 and offline and at >= ${midnight}`, [id, now()])).rows[0].n);
  async function view(c, row) {
    const s = await read(c, row), day = today();
    return { money: s.money, owned: s.owned, perks: s.perks, worn: s.worn, trophies: s.trophies, gems: s.gems, fighters: s.fighters, skins: s.skins, coats: s.coats, start: s.start, road: s.road,
      gift: { count: s.gifts, ready: !s.gifted || s.gifted < day, ends: await nextDay(c) }, loadout: loadout(s, s.kit).map(i => WEAPONS[i].id),
      quests: { day, have: await questsOf(c, row.id, day) }, imported: !!(await c.query('select imported_at from player where id = $1', [row.id])).rows[0].imported_at };
  }
  const nextDay = async (c, days = 1) => (await c.query(`select ((date_trunc('day', $1::timestamptz at time zone '${ZONE}') + make_interval(days => $2)) at time zone '${ZONE}') as at`, [now(), days])).rows[0].at.toISOString();
  // Gibt genau eine Sache und sagt, was daraus wurde. true steht für etwas Zufälliges wie im Automaten.
  async function grant(c, id, s, what, reason, reference) {
    for (const currency of ['coins', 'gems']) if (what[currency]) { await book(c, id, currency, what[currency], reason, reference); return { [currency]: what[currency] }; }
    const pay = async (out, n) => { await book(c, id, 'coins', n, reason, reference); return { ...out, coins: n, double: true }; };
    if (what.perk) {
      const p = what.perk === true ? drawPerk(rng) : perkIndex(what.perk), perk = PERKS[p].id, level = s.perks[perk] ?? 0;
      if (level >= LEVELS) return pay({ perk, level }, REFUND);
      await c.query('insert into player_perk (player, perk, level) values ($1,$2,1) on conflict (player, perk) do update set level = player_perk.level + 1', [id, perk]);
      return { perk, level: level + 1 };
    }
    if (what.weapon) {
      const i = what.weapon === true ? draw(rng) : indexOf(what.weapon), weapon = WEAPONS[i].id;
      if (owns(s, i)) return pay({ weapon }, DOUBLE_WEAPON);
      await give(c, id, [weapon]); return { weapon };
    }
    const [table, field, has] = what.fighter ? ['player_fighter', 'fighter', s.fighters] : ['player_skin', 'skin', s.skins];
    if (has.includes(what[field])) return pay({ [field]: what[field] }, DOUBLE_WEAPON);
    await c.query(`insert into ${table} (player, ${field}) values ($1,$2)`, [id, what[field]]);
    return { [field]: what[field] };
  }
  // Angebote von heute. Was man daraus schon gekauft hat, bleibt als gekauft stehen und rückt nicht nach.
  async function offers(c, row, s) {
    const day = today(), { week, ends } = (await c.query(`select to_char(date_trunc('week', $1::date), 'YYYY-MM-DD') as week, ((date_trunc('week', $1::date) + interval '7 days') at time zone '${ZONE}') as ends`, [day])).rows[0];
    const bought = new Set((await c.query("select reference from ledger where player = $1 and reason = 'shop' and at >= $2::timestamptz - interval '9 days'", [row.id, now()])).rows.map(r => r.reference));
    const before = period => { // Besitz ohne die Käufe aus diesem Zeitraum
      const got = [...bought].filter(id => id.startsWith(period + ':')).map(id => id.slice(period.length + 1)), kinds = { weapon: s.owned, skin: s.skins }, out = { ...s, perks: { ...s.perks } };
      for (const [kind, list] of Object.entries(kinds)) out[kind === 'weapon' ? 'owned' : 'skins'] = list.filter(id => !got.includes(kind + '.' + id));
      for (const id of got) if (id.startsWith('perk.') && out.perks[id.slice(5)]) out.perks[id.slice(5)]--;
      return out;
    };
    const mark = (period, list) => list.map(o => { const id = offerId(period, o); return { ...o, id, bought: bought.has(id) }; });
    return { daily: { ends: await nextDay(c), list: mark(day, pickDaily(day, before(day))) }, weekly: { ends: ends.toISOString(), list: mark('w' + week, pickWeekly(week, before('w' + week))) }, fighters: { list: mark('fighters', pickFighters(s)) } };
  }
  const work = (user, fn) => db.tx(async c => { const row = await lock(c, user), out = await fn(c, row); return { ...out, state: await view(c, row) }; });

  // Zählt Aufgaben weiter und bezahlt, was dabei fertig wird. pay sagt, wie viel davon gebucht werden darf.
  async function count(c, id, day, adds, offline, room = Infinity) {
    const done = [], have = await questsOf(c, id, day);
    for (const q of pickFor(day)) {
      const old = have[q.id] ?? 0, n = Number(adds?.[q.id]);
      if (!(n > 0) || old >= q.goal) continue;
      const next = Math.min(q.goal, old + n);
      await c.query('insert into player_quest (player, day, quest, have) values ($1,$2,$3,$4) on conflict (player, day, quest) do update set have = excluded.have', [id, day, q.id, next]);
      if (next < q.goal) continue;
      const pay = Math.min(q.pay, room); room -= pay;
      await book(c, id, 'coins', pay, 'quest', `${day}:${q.id}`, offline);
      done.push({ id: q.id, text: q.text(q.goal), pay });
    }
    return { done, room };
  }
  async function once(c, id, key) {
    await c.query("delete from settled where player = $1 and at < $2::timestamptz - interval '30 days'", [id, now()]);
    return !!(await c.query('insert into settled (player, match, at) values ($1,$2,$3) on conflict do nothing', [id, key, now()])).rowCount;
  }

  return {
    today, book,
    // Stand holen. old sind Daten aus der Zeit vor den Konten: fälschbar, deshalb nur einmal und mit Obergrenze.
    start: (user, old) => work(user, async (c, row) => {
      if (!old || typeof old !== 'object' || row.imported_at) return {};
      const was = collection(old.wallet), coins = Math.min(IMPORT_CAP, was.money), had = Object.entries(was.perks);
      await give(c, row.id, was.owned.filter(id => !EXCLUSIVE.includes(id))); // die gab es im Browser nie zu holen
      for (const [perk, level] of had) await c.query('insert into player_perk (player, perk, level) values ($1,$2,$3) on conflict (player, perk) do update set level = greatest(player_perk.level, excluded.level)', [row.id, perk, level]);
      const s = await read(c, row), kit = loadout(s, Array.isArray(old.loadout) ? old.loadout : []);
      await c.query('update player set worn = $2, loadout = $3, imported_at = $4 where id = $1', [row.id, JSON.stringify(collection({ ...s, worn: was.worn }).worn), kit.map(i => WEAPONS[i].id), now()]);
      await book(c, row.id, 'coins', coins, 'import', 'browser');
      if (old.quests?.day === today()) for (const q of pickFor(today())) { // heute schon bezahlte Aufgaben zahlen kein zweites Mal
        const n = Math.min(q.goal, Number(old.quests.have?.[q.id])); if (!(n > 0)) continue;
        await c.query('insert into player_quest (player, day, quest, have) values ($1,$2,$3,$4) on conflict (player, day, quest) do update set have = greatest(player_quest.have, excluded.have)', [row.id, today(), q.id, n]);
      }
      return { imported: { coins, lost: was.money - coins } };
    }),
    // Ein Dreh. id kommt vom Browser: dieselbe Anfrage noch einmal kostet nichts und dreht nicht noch einmal.
    spin: (user, kind, id) => {
      if (!['weapon', 'perk'].includes(kind) || typeof id !== 'string' || !ID.test(id)) throw new Refused('bad');
      return work(user, async (c, row) => {
        const s = await read(c, row), cost = kind === 'perk' ? PERK_COST : COST;
        if (s.money < cost) throw new Refused('money', 409);
        if (!await book(c, row.id, 'coins', -cost, 'spin', id)) throw new Refused('again', 409);
        const r = kind === 'perk' ? rollPerk(s, rng) : roll(s, rng);
        if (kind === 'weapon') await give(c, row.id, [WEAPONS[r.weapon].id]);
        else if (r.refund) await book(c, row.id, 'coins', r.refund, 'refund', id);
        else await c.query('insert into player_perk (player, perk, level) values ($1,$2,1) on conflict (player, perk) do update set level = least(3, player_perk.level + 1)', [row.id, PERKS[r.perk].id]);
        return { result: r };
      });
    },
    // Auswahl der drei Waffen und welcher Perk worauf steckt. Was einem nicht gehört, fällt heraus.
    gear: (user, { loadout: ids, worn, coats, start } = {}) => work(user, async (c, row) => {
      const s = await read(c, row), kit = loadout(s, Array.isArray(ids) ? ids.slice(0, 3) : s.kit);
      await c.query('update player set loadout = $2, worn = $3, coats = $4, start_weapon = $5 where id = $1', [row.id, kit.map(i => WEAPONS[i].id), JSON.stringify(worn && typeof worn === 'object' ? collection({ ...s, worn }).worn : s.worn),
        coats === undefined ? s.coats : cleanCoats(coats, s), start === undefined ? s.start : cleanStart(start, s)]);
      return {};
    }),
    // Belohnung der Trophäenstraße abholen, jede einmal
    claim: (user, step) => {
      const what = ROAD.find(r => r.at === step); if (!what) throw new Refused('bad');
      return work(user, async (c, row) => {
        if (row.trophies < step) throw new Refused('early', 409);
        const s = await read(c, row);
        if (!(await c.query('insert into player_road (player, step, at) values ($1,$2,$3) on conflict do nothing', [row.id, step, now()])).rowCount) throw new Refused('again', 409);
        return { result: await grant(c, row.id, s, what, 'road', String(step)) };
      });
    },
    // Tagesgeschenk: eines je Kalendertag in Zürich. Wer Tage auslässt, macht beim nächsten Geschenk weiter.
    gift: user => work(user, async (c, row) => {
      const s = await read(c, row), day = today();
      if (s.gifted && s.gifted >= day) throw new Refused('again', 409);
      await c.query('update player set gifts = gifts + 1, gift_day = $2 where id = $1', [row.id, day]);
      return { result: { ...await grant(c, row.id, s, DAILY[row.gifts % DAILY.length], 'gift', String(row.gifts + 1)), day: row.gifts % DAILY.length + 1 } };
    }),
    shop: user => work(user, async (c, row) => ({ shop: await offers(c, row, await read(c, row)) })),
    // Kauf gegen Münzen oder Edelsteine. Der Browser nennt nur das Angebot, den Preis kennt der Server.
    buy: (user, id) => {
      if (typeof id !== 'string' || id.length > 80) throw new Refused('bad');
      return work(user, async (c, row) => {
        const s = await read(c, row), shop = await offers(c, row, s), offer = [...shop.daily.list, ...shop.weekly.list, ...shop.fighters.list].find(o => o.id === id);
        if (!offer) throw new Refused('ended', 409);
        if (offer.bought) throw new Refused('again', 409);
        if ((offer.currency === 'gems' ? s.gems : s.money) < offer.price) throw new Refused('money', 409);
        if (!await book(c, row.id, offer.currency, -offer.price, 'shop', id)) throw new Refused('again', 409);
        const result = await grant(c, row.id, s, offer, 'bought', id);
        return { result, shop: await offers(c, row, await read(c, row)) };
      });
    },
    // Kampf gegen Bots, vom Browser gemeldet und deshalb fälschbar: nur Münzen und Aufgaben, mit Tageslimit
    bots: (user, r) => {
      if (!r || typeof r.id !== 'string' || !ID.test(r.id)) throw new Refused('bad');
      return work(user, async (c, row) => {
        if (!await once(c, row.id, 'bots:' + r.id)) return { prize: null, done: [] };
        let room = Math.max(0, BOT_CAP - await earnedOffline(c, row.id)), prize = null;
        if (!r.left) {
          const of = Math.max(2, whole(r.of, LIMITS.seats)), place = Math.max(1, Math.min(of, whole(r.place, of))), level = ['leicht', 'mittel', 'schwer'].includes(r.level) ? r.level : 'leicht';
          const p = reward({ money: 0 }, level, { won: r.won === true, place, of, kills: whole(r.kills, LIMITS.kills) }, null, Math.min(r.royale === true ? 2 : 1, Math.max(0, Number(r.share) || 0)));
          const total = Math.min(room, p.total); room -= total;
          await book(c, row.id, 'coins', total, 'bots', r.id, true);
          prize = { ...p, total };
        }
        // Eine Runde über Mitternacht zählt noch für den Tag, an dem sie begann
        const day = r.day === dayOf(zoned(new Date(now().getTime() - 3600e3))) ? r.day : today(), q = await count(c, row.id, day, r.quests, true, room);
        return { prize, done: q.done, capped: q.room <= 0 };
      });
    },
    // Online-Kampf, vom Spielserver selbst gezählt
    online: (player, key, { won, place, of, kills, share, ranked, day, quests, trophies = 0 }) => db.tx(async c => {
      const row = (await c.query('select * from player where id = $1 for update', [player])).rows[0];
      if (!row || !await once(c, row.id, 'online:' + key)) return null;
      const prize = reward({ money: 0 }, 'online', ranked ? { won, place, of, kills } : { won: false, place: of, of, kills }, null, share); // ohne Wertung zählen nur eigene Kills
      await book(c, row.id, 'coins', prize.total, 'match', key);
      const { done } = await count(c, row.id, day, quests, false), change = Math.max(-row.trophies, trophies); // nie unter null
      await book(c, row.id, 'trophies', change, 'match', key);
      return { prize, done, trophies: change, state: await view(c, row) };
    }),
    // Was jemand in einen Kampf mitnehmen darf
    async profile(user) {
      const row = (await db.query('select * from player where user_id = $1', [user])).rows[0]; if (!row) return null;
      const s = await read(db, row);
      return { id: row.id, owned: s.owned.map(indexOf), fits: fitsOf(s), kit: loadout(s, s.kit), fighters: s.fighters.map(fighterOf), coats: s.coats.map(skinIndex), start: indexOf(s.start) };
    },
    // Gast meldet sich zum ersten Mal an: sein Stand zieht um. Gibt es dort schon einen, bleibt der.
    link: (guest, user) => db.tx(async c => {
      if (guest === user) return false;
      await c.query('select 1 from "user" where id = any($1) order by id for update', [[guest, user]]);
      const has = await c.query('select 1 from player where user_id = $1', [user]);
      if (has.rowCount) return false;
      return !!(await c.query('update player set user_id = $2 where user_id = $1', [guest, user])).rowCount;
    }),
    async dump(user) {
      const who = (await db.query('select email, "isAnonymous" as guest, "createdAt" as created from "user" where id = $1', [user])).rows[0];
      const row = (await db.query('select * from player where user_id = $1', [user])).rows[0], all = async (sql, id) => (await db.query(sql, [id])).rows;
      return {
        account: { email: who?.guest ? null : who?.email ?? null, guest: !!who?.guest, created: who?.created, signIn: (await all('select "providerId" as provider, "createdAt" as since from account where "userId" = $1', user)) },
        progress: row && { coins: row.coins, gems: row.gems, trophies: row.trophies, loadout: row.loadout, perksOnWeapons: row.worn, created: row.created_at, imported: row.imported_at,
          startWeapon: row.start_weapon, skinsInUse: row.coats, giftsClaimed: row.gifts, lastGift: row.gift_day && dayOf(row.gift_day),
          road: await all('select step as trophies, at from player_road where player = $1 order by step', row.id), fighters: await all('select fighter, at from player_fighter where player = $1 order by at', row.id), skins: await all('select skin, at from player_skin where player = $1 order by at', row.id),
          purchases: await all('select id, at, pack, gems, price, currency, mode, state from purchase where player = $1 order by at', row.id),
          weapons: await all('select weapon, at from player_weapon where player = $1 order by at', row.id), perks: await all('select perk, level from player_perk where player = $1', row.id),
          quests: await all("select to_char(day, 'YYYY-MM-DD') as day, quest, have from player_quest where player = $1 order by day", row.id),
          ledger: await all('select at, currency, amount, reason, reference from ledger where player = $1 order by id', row.id) },
      };
    },
    // Löscht alles: Spielstand, Sitzungen und Anmeldungen hängen am Nutzer
    remove: user => db.tx(async c => {
      const { rows } = await c.query('delete from "user" where id = $1 returning email', [user]);
      if (rows[0]) await c.query('delete from verification where identifier = $1', ['sign-in-otp-' + rows[0].email]);
      return !!rows.length;
    }),
    // true, solange key in diesem Zeitfenster höchstens max mal kam
    async allow(key, max, seconds) {
      const slot = Math.floor(now().getTime() / 1000 / seconds);
      if (randomInt(200) === 0) await db.query('delete from request_count where until < $1', [now()]);
      const { rows } = await db.query('insert into request_count (key, slot, n, until) values ($1,$2,1,$3) on conflict (key, slot) do update set n = request_count.n + 1 returning n', [key, slot, new Date((slot + 1) * seconds * 1000)]);
      return rows[0].n <= max;
    },
  };
}
