import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { createLobby } from '../server/lobby.js';

const server = createServer((req,res) => res.writeHead(426).end('WebSocket erforderlich'));
const sockets = new WebSocketServer({
  server, maxPayload: 1024, perMessageDeflate: false,
  verifyClient({origin,req}) {
    return !origin || origin === 'https://' + req.headers.host;
  },
});
const lobby = createLobby(sockets);
server.on('close', () => lobby.stop());
export default server;
