// Konten und Spielstand auf Vercel. vercel.json leitet /api/auth/* und /api/game/* hierher.
import { createServer } from 'node:http';
import { createAccounts } from '../server/accounts.js';

export default createServer(createAccounts().handle);
