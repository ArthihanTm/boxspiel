// Eine eigene kleine Postgres-Instanz für Tests und zum Entwickeln, ohne Passwort und nur auf diesem Rechner.
// Eine schon laufende Datenbank bleibt unberührt.
import { execFile, spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join, delimiter } from 'node:path';
import { promisify } from 'node:util';
import pg from 'pg';

const run = promisify(execFile), exe = process.platform === 'win32' ? '.exe' : '';
export function findPostgres() {
  const roots = ['C:/Program Files/PostgreSQL', '/usr/lib/postgresql'].filter(existsSync).flatMap(r => readdirSync(r).sort((a, b) => parseFloat(b) - parseFloat(a)).map(v => join(r, v, 'bin')));
  return [process.env.PG_BIN, ...(process.env.PATH ?? '').split(delimiter), '/opt/homebrew/opt/postgresql@17/bin', ...roots].find(d => d && existsSync(join(d, 'initdb' + exe)) && existsSync(join(d, 'postgres' + exe))) ?? null;
}
const freePort = () => new Promise((ok, no) => { const s = createServer(); s.on('error', no); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });

export async function startPostgres(folder, port) {
  const bin = findPostgres(); if (!bin) throw new Error('PostgreSQL not found. Install it or set PG_BIN to its bin folder.');
  if (!existsSync(join(folder, 'PG_VERSION'))) await run(join(bin, 'initdb' + exe), ['-D', folder, '-U', 'game', '-A', 'trust', '-E', 'UTF8', '--no-locale']);
  const address = p => `postgres://game@127.0.0.1:${p}/postgres`, stop = child => run(join(bin, 'pg_ctl' + exe), ['-D', folder, '-m', 'fast', '-w', 'stop']).catch(() => child?.kill());
  // Läuft sie noch von einem hart beendeten Start, wird sie einfach weiter benutzt
  if (await run(join(bin, 'pg_ctl' + exe), ['-D', folder, 'status']).then(() => true, () => false)) return { url: address((await readFile(join(folder, 'postmaster.pid'), 'utf8')).split('\n')[3].trim()), stop: () => stop() };
  port ??= await freePort(); const url = address(port);
  const child = spawn(join(bin, 'postgres' + exe), ['-D', folder, '-p', String(port), '-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories='], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  let said = ''; child.stderr.on('data', d => { said = (said + d).slice(-600); });
  for (let i = 0; ; i++) {
    if (child.exitCode !== null) throw new Error('PostgreSQL did not start. If an earlier run was killed, end its leftover postgres processes or restart the computer.\n' + said);
    const c = new pg.Client({ connectionString: url, connectionTimeoutMillis: 1000 });
    try { await c.connect(); await c.end(); break; } catch (e) { if (i > 80) { child.kill(); throw e; } await new Promise(r => setTimeout(r, 150)); }
  }
  // Geordnet beenden. Unter Windows gibt es kein Signal dafür, deshalb pg_ctl.
  return { url, stop: () => stop(child) };
}
