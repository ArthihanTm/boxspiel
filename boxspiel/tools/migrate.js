// Bringt die Datenbank aus DATABASE_URL auf den neuesten Stand
import { openDb, migrate } from '../server/db.js';

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) { console.error('Set DATABASE_URL first. See .env.example.'); process.exit(1); }
const db = openDb(url);
try { const done = await migrate(db); console.log(done.length ? 'Applied: ' + done.join(', ') : 'Database is up to date.'); }
catch (e) { console.error('Migration failed:', e.message); process.exitCode = 1; }
finally { await db.end(); }
