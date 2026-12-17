import http from 'node:http';
import { WebSocketServer } from 'ws';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { censorProfanity } from './censor.js';
import { gate, isAuthed } from './siteGate.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8787);
const DIST = path.resolve(__dirname, '../dist');

/** @typedef {{ id: string, name: string, seat: number|null, ws: import('ws').WebSocket, isHost: boolean }} Client */
/** @typedef {{ code: string, hostId: string, clients: Map<string, Client>, started: boolean }} Room */

/** @type {Map<string, Room>} */
const rooms = new Map();

function makeCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = randomBytes(6);
  for (let i = 0; i < 6; i++) code += alphabet[bytes[i] % alphabet.length];
  return code;
}

function send(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function lobbySnapshot(room) {
  const seats = [null, null, null, null];
  for (const c of room.clients.values()) {
    if (c.seat != null) {
      seats[c.seat] = {
        id: c.id,
        name: c.name,
        isHost: c.id === room.hostId,
      };
    }
  }
  return {
    type: 'lobby',
    code: room.code,
    hostId: room.hostId,
    started: room.started,
    seats,
    players: [...room.clients.values()].map((c) => ({
      id: c.id,
      name: c.name,
      seat: c.seat,
      isHost: c.id === room.hostId,
    })),
  };
}

function broadcastLobby(room) {
  const snap = lobbySnapshot(room);
  for (const c of room.clients.values()) send(c.ws, snap);
}

function assignSeat(room, client) {
  for (let i = 0; i < 4; i++) {
    const taken = [...room.clients.values()].some((c) => c.seat === i);
    if (!taken) {
      client.seat = i;
      return true;
    }
  }
  return false;
}

function removeClient(room, clientId) {
  const client = room.clients.get(clientId);
  if (!client) return;
  room.clients.delete(clientId);
  if (room.clients.size === 0) {
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === clientId) {
    const next = room.clients.values().next().value;
    room.hostId = next.id;
    next.isHost = true;
  }
  broadcastLobby(room);
}

const AVATAR_KEYS = [
  'gender',
  'skin',
  'hairColor',
  'hairStyle',
  'eyeColor',
  'glasses',
  'facial',
  'accessory',
  'shirt',
  'makeup',
];

/** İstemciden gelen karakter: yalnız bilinen alanlar, kısa kimlik değerleri. */
function sanitizeAvatar(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  for (const k of AVATAR_KEYS) {
    const v = raw[k];
    if (typeof v === 'string' && /^[a-z0-9-]{1,16}$/i.test(v)) out[k] = v;
  }
  return Object.keys(out).length ? out : null;
}

function createRoom(ws, name, ctx, avatar) {
  let code = makeCode();
  while (rooms.has(code)) code = makeCode();
  const id = randomBytes(8).toString('hex');
  /** @type {Client} */
  const client = {
    id,
    name: name.slice(0, 16) || 'Oyuncu',
    seat: 0,
    ws,
    isHost: true,
    avatar: sanitizeAvatar(avatar),
  };
  /** @type {Room} */
  const room = {
    code,
    hostId: id,
    clients: new Map([[id, client]]),
    started: false,
  };
  rooms.set(code, room);
  ctx.roomCode = code;
  ctx.playerId = id;
  send(ws, { type: 'welcome', playerId: id, code, isHost: true, seat: 0 });
  broadcastLobby(room);
}

function joinRoom(ws, code, name, ctx, avatar) {
  const room = rooms.get(String(code || '').toUpperCase());
  if (!room) {
    send(ws, { type: 'error', message: 'Oda bulunamadı.' });
    return;
  }
  if (room.started) {
    send(ws, { type: 'error', message: 'Oyun başlamış — katılamazsın.' });
    return;
  }
  if (room.clients.size >= 4) {
    send(ws, { type: 'error', message: 'Masa dolu (4/4).' });
    return;
  }
  const id = randomBytes(8).toString('hex');
  /** @type {Client} */
  const client = {
    id,
    name: name.slice(0, 16) || 'Oyuncu',
    seat: null,
    ws,
    isHost: false,
    avatar: sanitizeAvatar(avatar),
  };
  if (!assignSeat(room, client)) {
    send(ws, { type: 'error', message: 'Boş koltuk yok.' });
    return;
  }
  room.clients.set(id, client);
  ctx.roomCode = room.code;
  ctx.playerId = id;
  send(ws, {
    type: 'welcome',
    playerId: id,
    code: room.code,
    isHost: false,
    seat: client.seat,
  });
  broadcastLobby(room);
}

function handleMessage(ws, raw, ctx) {
  let msg;
  try {
    msg = JSON.parse(String(raw));
  } catch {
    return;
  }

  if (msg.type === 'create') {
    createRoom(ws, msg.name || 'Ev Sahibi', ctx, msg.avatar);
    return;
  }

  if (msg.type === 'join') {
    joinRoom(ws, msg.code, msg.name || 'Oyuncu', ctx, msg.avatar);
    return;
  }

  if (!ctx.roomCode || !ctx.playerId) return;
  const room = rooms.get(ctx.roomCode);
  if (!room) return;
  const client = room.clients.get(ctx.playerId);
  if (!client) return;

  if (msg.type === 'rename') {
    client.name = String(msg.name || client.name).slice(0, 16);
    broadcastLobby(room);
    return;
  }

  if (msg.type === 'start') {
    if (client.id !== room.hostId) {
      send(ws, { type: 'error', message: 'Sadece ev sahibi başlatabilir.' });
      return;
    }
    if (room.clients.size < 2) {
      send(ws, { type: 'error', message: 'En az 2 oyuncu gerekir.' });
      return;
    }
    room.started = true;
    const roster = [0, 1, 2, 3].map((seat) => {
      const seated = [...room.clients.values()].find((c) => c.seat === seat);
      if (seated) {
        return {
          seat,
          playerId: seated.id,
          name: seated.name,
          isHuman: true,
          avatar: seated.avatar ?? null,
        };
      }
      const bots = ['Ayşe', 'Mehmet', 'Zeynep', 'Can'];
      return {
        seat,
        playerId: null,
        name: bots[seat],
        isHuman: false,
      };
    });
    send(client.ws, { type: 'you_are_host' });
    for (const c of room.clients.values()) {
      send(c.ws, {
        type: 'game_start',
        roster,
        yourSeat: c.seat,
        yourPlayerId: c.id,
        hostId: room.hostId,
      });
    }
    broadcastLobby(room);
    return;
  }

  // Host ↔ peers relay for game sync
  if (msg.type === 'host_state') {
    if (client.id !== room.hostId) return;
    const targetId = msg.to;
    const payload = msg.state;
    if (targetId) {
      const t = room.clients.get(targetId);
      if (t) send(t.ws, { type: 'state', state: payload, secondsLeft: msg.secondsLeft });
    } else {
      for (const c of room.clients.values()) {
        if (c.id === room.hostId) continue;
        send(c.ws, {
          type: 'state',
          state: msg.views?.[c.id] ?? payload,
          secondsLeft: msg.secondsLeft,
        });
      }
    }
    return;
  }

  if (msg.type === 'action') {
    // Forward to host
    const host = room.clients.get(room.hostId);
    if (!host) return;
    send(host.ws, {
      type: 'peer_action',
      from: client.id,
      seat: client.seat,
      action: msg.action,
    });
    return;
  }

  if (msg.type === 'reaction') {
    for (const c of room.clients.values()) {
      if (c.id === client.id) continue;
      send(c.ws, {
        type: 'reaction',
        from: client.id,
        seat: client.seat,
        emoji: msg.emoji,
      });
    }
    return;
  }

  if (msg.type === 'throw') {
    const itemId = String(msg.itemId || '').slice(0, 24);
    const toSeat = Number(msg.toSeat);
    if (!/^[a-z0-9_-]+$/i.test(itemId)) return;
    if (!Number.isInteger(toSeat) || toSeat < 0 || toSeat > 3) return;
    if (toSeat === client.seat) return;
    for (const c of room.clients.values()) {
      if (c.id === client.id) continue;
      send(c.ws, {
        type: 'throw',
        fromSeat: client.seat,
        toSeat,
        itemId,
      });
    }
    return;
  }

  if (msg.type === 'drink') {
    const drinkId = String(msg.drinkId || '').slice(0, 24);
    const toSeat = Number(msg.toSeat);
    if (!/^[a-z0-9_-]+$/i.test(drinkId)) return;
    if (!Number.isInteger(toSeat) || toSeat < 0 || toSeat > 3) return;
    for (const c of room.clients.values()) {
      if (c.id === client.id) continue;
      send(c.ws, {
        type: 'drink',
        fromSeat: client.seat,
        toSeat,
        drinkId,
      });
    }
    return;
  }

  if (msg.type === 'chat') {
    const raw = String(msg.text || '').slice(0, 160).trim();
    if (!raw) return;
    const text = censorProfanity(raw);
    const payload = {
      type: 'chat',
      from: client.id,
      seat: client.seat,
      name: client.name,
      text,
      at: Date.now(),
    };
    for (const c of room.clients.values()) {
      send(c.ws, payload);
    }
    return;
  }

  if (msg.type === 'watch_ad') {
    // Host → herkese veya hedef koltuğa reklam sinyali
    if (client.id !== room.hostId) return;
    const payload = {
      type: 'watch_ad',
      seat: msg.seat,
      reason: msg.reason === 'cheat_caught' ? 'cheat_caught' : 'false_report',
      seconds: Number(msg.seconds) || 3,
    };
    for (const c of room.clients.values()) {
      send(c.ws, payload);
    }
    return;
  }

  if (msg.type === 'ping') {
    send(ws, { type: 'pong' });
  }
}

function serveStatic(req, res) {
  if (!fs.existsSync(DIST)) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(
      'Okey 101 sunucusu çalışıyor. Önce "npm run build" yapın, sonra web için dist servis edilir.\nWS: /ws',
    );
    return;
  }

  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  // SPA: oda linkleri
  if (!path.extname(urlPath) && urlPath !== '/index.html') {
    urlPath = '/index.html';
  }
  const file = path.normalize(path.join(DIST, urlPath));
  if (!file.startsWith(DIST)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      fs.readFile(path.join(DIST, 'index.html'), (err2, html) => {
        if (err2) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
      });
      return;
    }
    const ext = path.extname(file);
    const types = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.ico': 'image/x-icon',
      '.json': 'application/json',
      '.woff2': 'font/woff2',
    };
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  if (req.url?.startsWith('/health')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  if (gate(req, res)) return;
  serveStatic(req, res);
});

const wss = new WebSocketServer({ server, path: '/ws', verifyClient: ({ req }) => isAuthed(req) });

wss.on('connection', (ws) => {
  /** @type {{ roomCode?: string, playerId?: string }} */
  const ctx = {};

  ws.on('message', (raw) => {
    try {
      handleMessage(ws, raw, ctx);
    } catch (e) {
      console.error(e);
      send(ws, { type: 'error', message: 'Sunucu hatası.' });
    }
  });

  ws.on('close', () => {
    if (ctx.roomCode && ctx.playerId) {
      const room = rooms.get(ctx.roomCode);
      if (room) removeClient(room, ctx.playerId);
    }
  });
});

server.listen(PORT, () => {
  console.log(`Okey 101 web+WS → http://localhost:${PORT}  (ws path /ws)`);
});
