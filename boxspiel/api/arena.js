import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { createArena } from '../server/brawl.js';

const server = createServer((req,res) => res.writeHead(426).end('WebSocket erforderlich'));
const sockets = new WebSocketServer({
  server, maxPayload: 1024, perMessageDeflate: false,
  verifyClient({origin,req}) {
    return !origin || origin === 'https://' + req.headers.host;
  },
});
const arena = createArena(sockets);
server.on('close', () => arena.stop());
export default server;
