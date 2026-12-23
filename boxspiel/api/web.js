// Konten und Spielstand auf Vercel. vercel.json leitet /api/auth/*, /api/game/* und /api/pay/* hierher.
import { createServer } from 'node:http';
import { createAccounts, originalUrl } from '../server/accounts.js';

const accounts = createAccounts();
export default createServer((req, res) => { req.url = originalUrl(req.url); return accounts.handle(req, res); });
