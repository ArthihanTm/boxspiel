// Startet das Spiel mit Konten auf diesem Rechner: eigene Datenbank in .data, Migrationen, Server.
import { mkdirSync } from 'node:fs';
import { startPostgres } from './pg.js';
import { openDb, migrate } from '../server/db.js';

let own = null;
if (!process.env.DATABASE_URL) {
  mkdirSync('.data', { recursive: true });
  own = await startPostgres('.data/pg', Number(process.env.PG_PORT) || undefined);
  process.env.DATABASE_URL = own.url;
}
const db = openDb(process.env.DATABASE_URL); await migrate(db); await db.end();
const { arenaServer } = await import('../server.js'), { createAccounts } = await import('../server/accounts.js');
const port = Number(process.env.PORT || 8770), accounts = createAccounts(), server = arenaServer({ accounts });
server.on('error', async e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Stop the other game server or set PORT.` : e.message); await own?.stop(); process.exit(1); });
server.listen(port, '127.0.0.1', () => console.log(`Rampaws with accounts  http://localhost:${port}/\nDatabase               ${process.env.DATABASE_URL.replace(/:[^:@/]+@/, ':***@')}`));
let ending = false;
for (const sign of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sign, async () => { if (ending) return; ending = true; await own?.stop(); process.exit(0); });
