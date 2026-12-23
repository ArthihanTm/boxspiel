import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { createArena } from '../server/brawl.js';
import { createAccounts } from '../server/accounts.js';

const server = createServer((req,res) => res.writeHead(426).end('WebSocket required'));
const sockets = new WebSocketServer({
  server, maxPayload: 1024, perMessageDeflate: false,
  verifyClient({origin,req}) {
    return !origin || origin === 'https://' + req.headers.host;
  },
});
const arena = createArena(sockets, { accounts: createAccounts() });
server.on('close', () => arena.stop());
export default server;
