// Datenbank: Verbindung, Transaktionen und Migrationen. Ohne DATABASE_URL läuft das Spiel ohne Konten.
import pg from 'pg';
import { readdir, readFile } from 'node:fs/promises';

export function openDb(url) {
  // query_timeout statt statement_timeout: der Verbindungspool von Neon lehnt Startparameter ab
  const pool = new pg.Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 5000, idleTimeoutMillis: 10000, query_timeout: 8000, allowExitOnIdle: true });
  pool.on('error', () => {}); // eine abgerissene ruhende Verbindung darf den Server nicht beenden
  return {
    pool, end: () => pool.end(),
    query: (text, values) => pool.query(text, values),
    // Alles oder nichts
    async tx(work) {
      const c = await pool.connect();
      let broken;
      try {
        await c.query('begin');
        const out = await work(c);
        await c.query('commit');
        return out;
      } catch (e) {
        await c.query('rollback').catch(err => { broken = err; });
        throw e;
      } finally { c.release(broken); }
    },
  };
}

// Spielt jede Datei aus migrations/ genau einmal ein, in der Reihenfolge ihrer Namen
export async function migrate(db, folder = new URL('../migrations/', import.meta.url)) {
  const files = (await readdir(folder)).filter(f => f.endsWith('.sql')).sort();
  return db.tx(async c => {
    await c.query('select pg_advisory_xact_lock(770001)'); // zwei gleichzeitige Aufrufe stören sich nicht
    await c.query('create table if not exists migration (name text primary key, at timestamptz not null default now())');
    const done = new Set((await c.query('select name from migration')).rows.map(r => r.name)), fresh = files.filter(f => !done.has(f));
    for (const f of fresh) {
      await c.query(await readFile(new URL(f, folder), 'utf8'));
      await c.query('insert into migration (name) values ($1)', [f]);
    }
    return fresh;
  });
}
