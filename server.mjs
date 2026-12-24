import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT) || 8080;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

// =========================================================================
// HTTP STATIC FILE SERVER (dist/)
// =========================================================================
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, clients: wss.clients.size }));
    return;
  }

  let relPath = '/';
  try {
    relPath = decodeURIComponent(urlPath === '/' ? '/index.html' : urlPath);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const safePath = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
  let filePath = path.join(DIST_DIR, safePath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const isAsset = urlPath.startsWith('/assets/');
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  fs.createReadStream(filePath).pipe(res);
});

// =========================================================================
// MULTIPLAYER WEBSOCKET SERVER (/ws)
// =========================================================================
const VALID_STAGES = new Set(['colosseum', 'rooftop', 'magma']);
const VALID_MODES = new Set(['ffa', '1v1', '2v2']);
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_DIGITS = '23456789';
const HEARTBEAT_MS = 20_000;

/** @type {Map<string, object>} roomId -> Room */
const rooms = new Map();
/** @type {Map<string, object>} roomCode -> Room */
const roomsByCode = new Map();

let clientSeq = 0;

function generatePlayerId() {
  clientSeq += 1;
  return `p_${clientSeq.toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function generateRoomId() {
  return `r_${crypto.randomBytes(4).toString('hex')}`;
}

function generateRoomCode() {
  for (let attempt = 0; attempt < 64; attempt++) {
    let code = '';
    for (let i = 0; i < 3; i++) code += CODE_LETTERS[crypto.randomInt(CODE_LETTERS.length)];
    for (let i = 0; i < 3; i++) code += CODE_DIGITS[crypto.randomInt(CODE_DIGITS.length)];
    if (!roomsByCode.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function sanitizeName(name, fallback = 'Fighter') {
  const s = String(name ?? '').trim().replace(/\s+/g, ' ').slice(0, 18);
  return s || fallback;
}

function sanitizeLoadout(loadout) {
  const src = loadout && typeof loadout === 'object' ? loadout : {};
  return {
    style: typeof src.style === 'string' ? src.style.slice(0, 24) : 'fighter',
    accessory: typeof src.accessory === 'string' ? src.accessory.slice(0, 24) : 'blaze',
    palette: typeof src.palette === 'string' ? src.palette.slice(0, 24) : 'crimson',
  };
}

function sanitizeStage(stage) {
  return VALID_STAGES.has(stage) ? stage : 'colosseum';
}

function sanitizeMode(mode) {
  return VALID_MODES.has(mode) ? mode : 'ffa';
}

function maxPlayersForMode(mode) {
  return mode === '1v1' ? 2 : 4;
}

function sendJson(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room, payload, excludePlayerId = null) {
  if (!room || room.players.length === 0) return;
  const raw = JSON.stringify(payload);
  for (let i = 0; i < room.players.length; i++) {
    const p = room.players[i];
    if (excludePlayerId && p.id === excludePlayerId) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(raw);
    }
  }
}

function serializeRoom(room) {
  const host = room.players.find((p) => p.id === room.hostId) || room.players[0];
  return {
    id: room.id,
    code: room.code,
    hostId: room.hostId,
    hostName: host ? host.name : 'Host',
    stage: room.stage,
    mode: room.mode,
    isPublic: room.isPublic,
    status: room.status,
    maxPlayers: room.maxPlayers,
    playersCount: room.players.length,
    seed: room.seed,
    players: room.players.map((p, idx) => ({
      id: p.id,
      name: p.name,
      loadout: p.loadout,
      ready: p.ready,
      isHost: p.id === room.hostId,
      spawnIndex: p.spawnIndex !== undefined ? p.spawnIndex : idx,
      team: p.team !== undefined ? p.team : (room.mode === '2v2' ? idx % 2 : idx),
    })),
  };
}

function serializeRoomSummary(room) {
  const host = room.players.find((p) => p.id === room.hostId) || room.players[0];
  return {
    id: room.id,
    code: room.code,
    hostName: host ? host.name : 'Host',
    stage: room.stage,
    mode: room.mode,
    playersCount: room.players.length,
    maxPlayers: room.maxPlayers,
    status: room.status,
  };
}

function createRoomForClient(client, opts = {}) {
  leaveCurrentRoom(client, false);

  const mode = sanitizeMode(opts.mode);
  const stage = sanitizeStage(opts.stage);
  const isPublic = opts.isPublic !== undefined ? Boolean(opts.isPublic) : true;
  const code = generateRoomCode();
  const id = generateRoomId();

  const player = {
    id: client.playerId,
    ws: client.ws,
    name: sanitizeName(opts.name, `Fighter ${client.playerId.slice(-3).toUpperCase()}`),
    loadout: sanitizeLoadout(opts.loadout),
    ready: false,
    spawnIndex: 0,
    team: 0,
  };

  const room = {
    id,
    code,
    hostId: client.playerId,
    stage,
    mode,
    isPublic,
    status: 'waiting',
    maxPlayers: maxPlayersForMode(mode),
    seed: 0,
    createdAt: Date.now(),
    players: [player],
  };

  rooms.set(id, room);
  roomsByCode.set(code, room);
  client.roomId = id;

  const snap = serializeRoom(room);
  sendJson(client.ws, { type: 'room_joined', room: snap });
  broadcastRoom(room, { type: 'room_update', room: snap });
  return room;
}

function joinRoomForClient(client, room, opts = {}) {
  if (!room) {
    sendJson(client.ws, { type: 'error', message: 'Room not found.' });
    return false;
  }
  if (room.status !== 'waiting') {
    sendJson(client.ws, { type: 'error', message: 'Match already in progress.' });
    return false;
  }

  // Already in this room -> just sync state
  if (client.roomId === room.id) {
    const existing = room.players.find((p) => p.id === client.playerId);
    if (existing) {
      if (opts.name !== undefined) existing.name = sanitizeName(opts.name, existing.name);
      if (opts.loadout !== undefined) existing.loadout = sanitizeLoadout(opts.loadout);
      const snap = serializeRoom(room);
      sendJson(client.ws, { type: 'room_joined', room: snap });
      broadcastRoom(room, { type: 'room_update', room: snap });
      return true;
    }
  }

  if (room.players.length >= room.maxPlayers) {
    sendJson(client.ws, { type: 'error', message: 'Room is full.' });
    return false;
  }

  leaveCurrentRoom(client, false);

  const idx = room.players.length;
  const player = {
    id: client.playerId,
    ws: client.ws,
    name: sanitizeName(opts.name, `Fighter ${client.playerId.slice(-3).toUpperCase()}`),
    loadout: sanitizeLoadout(opts.loadout),
    ready: false,
    spawnIndex: idx,
    team: room.mode === '2v2' ? idx % 2 : idx,
  };

  room.players.push(player);
  client.roomId = room.id;

  const snap = serializeRoom(room);
  sendJson(client.ws, { type: 'room_joined', room: snap });
  broadcastRoom(room, { type: 'room_update', room: snap });
  return true;
}

function leaveCurrentRoom(client, notifySelf = true) {
  if (!client.roomId) return;
  const room = rooms.get(client.roomId);
  const oldRoomId = client.roomId;
  client.roomId = null;

  if (!room) return;

  const idx = room.players.findIndex((p) => p.id === client.playerId);
  if (idx === -1) return;

  const [removed] = room.players.splice(idx, 1);

  if (notifySelf) {
    sendJson(client.ws, { type: 'room_left', roomId: oldRoomId });
  }

  if (room.players.length === 0) {
    rooms.delete(room.id);
    roomsByCode.delete(room.code);
    return;
  }

  if (room.hostId === client.playerId) {
    room.hostId = room.players[0].id;
  }

  if (room.status === 'waiting') {
    room.players.forEach((p, i) => {
      p.spawnIndex = i;
      p.team = room.mode === '2v2' ? i % 2 : i;
    });
  }

  const snap = serializeRoom(room);
  broadcastRoom(room, { type: 'room_update', room: snap });
  if (room.status === 'playing') {
    broadcastRoom(room, {
      type: 'player_left',
      playerId: removed.id,
      name: removed.name,
      room: snap,
    });
  }
}

function getClientRoomAndPlayer(client) {
  if (!client.roomId) return { room: null, player: null };
  const room = rooms.get(client.roomId);
  if (!room) {
    client.roomId = null;
    return { room: null, player: null };
  }
  const player = room.players.find((p) => p.id === client.playerId) || null;
  return { room, player };
}

function handleMessage(client, msg) {
  if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

  switch (msg.type) {
    case 'ping': {
      sendJson(client.ws, { type: 'pong', t: msg.t ?? Date.now(), serverTime: Date.now() });
      return;
    }

    case 'list_rooms': {
      const publicRooms = [];
      for (const room of rooms.values()) {
        if (room.isPublic && room.status === 'waiting' && room.players.length > 0) {
          publicRooms.push(serializeRoomSummary(room));
        }
      }
      publicRooms.sort((a, b) => {
        const aOpen = a.playersCount < a.maxPlayers ? 1 : 0;
        const bOpen = b.playersCount < b.maxPlayers ? 1 : 0;
        if (aOpen !== bOpen) return bOpen - aOpen;
        return b.playersCount - a.playersCount;
      });
      sendJson(client.ws, { type: 'rooms_list', rooms: publicRooms });
      return;
    }

    case 'create_room': {
      createRoomForClient(client, msg);
      return;
    }

    case 'join_room': {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = roomsByCode.get(code) || rooms.get(String(msg.code || '').trim());
      joinRoomForClient(client, room, msg);
      return;
    }

    case 'quick_match': {
      const wantedMode = msg.mode ? sanitizeMode(msg.mode) : null;
      const wantedStage = msg.stage ? sanitizeStage(msg.stage) : null;

      let exactMatch = null;
      let modeMatch = null;
      let anyMatch = null;

      for (const room of rooms.values()) {
        if (!room.isPublic || room.status !== 'waiting') continue;
        if (room.players.length >= room.maxPlayers) continue;
        if (room.id === client.roomId) continue;

        if (!anyMatch) anyMatch = room;
        if (wantedMode && room.mode === wantedMode) {
          if (!modeMatch) modeMatch = room;
          if (wantedStage && room.stage === wantedStage && !exactMatch) {
            exactMatch = room;
            break;
          }
        }
      }

      const target = exactMatch || modeMatch || (!wantedMode ? anyMatch : null);
      if (target) {
        joinRoomForClient(client, target, msg);
      } else {
        createRoomForClient(client, {
          name: msg.name,
          loadout: msg.loadout,
          stage: wantedStage || 'colosseum',
          mode: wantedMode || 'ffa',
          isPublic: true,
        });
      }
      return;
    }

    case 'update_loadout': {
      const { room, player } = getClientRoomAndPlayer(client);
      if (!room || !player) {
        sendJson(client.ws, { type: 'error', message: 'Not in a room.' });
        return;
      }
      if (msg.name !== undefined) player.name = sanitizeName(msg.name, player.name);
      if (msg.loadout !== undefined) player.loadout = sanitizeLoadout(msg.loadout);
      broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
      return;
    }

    case 'toggle_ready': {
      const { room, player } = getClientRoomAndPlayer(client);
      if (!room || !player) {
        sendJson(client.ws, { type: 'error', message: 'Not in a room.' });
        return;
      }
      player.ready = typeof msg.ready === 'boolean' ? msg.ready : !player.ready;
      broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
      return;
    }

    case 'update_room_settings': {
      const { room } = getClientRoomAndPlayer(client);
      if (!room) {
        sendJson(client.ws, { type: 'error', message: 'Not in a room.' });
        return;
      }
      if (room.hostId !== client.playerId) {
        sendJson(client.ws, { type: 'error', message: 'Only the host can update room settings.' });
        return;
      }
      if (room.status !== 'waiting') {
        sendJson(client.ws, { type: 'error', message: 'Cannot change settings during a match.' });
        return;
      }

      if (msg.mode !== undefined) {
        const nextMode = sanitizeMode(msg.mode);
        const nextMax = maxPlayersForMode(nextMode);
        if (room.players.length > nextMax) {
          sendJson(client.ws, {
            type: 'error',
            message: `Cannot switch to ${nextMode} with ${room.players.length} players in room.`,
          });
          return;
        }
        room.mode = nextMode;
        room.maxPlayers = nextMax;
        room.players.forEach((p, idx) => {
          p.team = room.mode === '2v2' ? idx % 2 : idx;
        });
      }
      if (msg.stage !== undefined) {
        room.stage = sanitizeStage(msg.stage);
      }
      if (msg.isPublic !== undefined) {
        room.isPublic = Boolean(msg.isPublic);
      }

      broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
      return;
    }

    case 'chat': {
      const { room, player } = getClientRoomAndPlayer(client);
      if (!room || !player) return;
      const text = String(msg.text ?? '').trim().slice(0, 240);
      if (!text) return;
      broadcastRoom(room, {
        type: 'chat',
        from: client.playerId,
        name: player.name,
        text,
        ts: Date.now(),
      });
      return;
    }

    case 'start_match': {
      const { room } = getClientRoomAndPlayer(client);
      if (!room) {
        sendJson(client.ws, { type: 'error', message: 'Not in a room.' });
        return;
      }
      if (room.hostId !== client.playerId) {
        sendJson(client.ws, { type: 'error', message: 'Only the host can start the match.' });
        return;
      }
      if (room.status !== 'waiting') {
        sendJson(client.ws, { type: 'error', message: 'Match already started.' });
        return;
      }

      room.status = 'playing';
      room.seed = crypto.randomInt(1, 2_147_483_647);
      room.players.forEach((p, idx) => {
        p.spawnIndex = idx;
        p.team = room.mode === '2v2' ? idx % 2 : idx;
      });

      const fillBots = msg.fillBots !== undefined ? Boolean(msg.fillBots) : true;
      const snap = serializeRoom(room);
      broadcastRoom(room, {
        type: 'match_start',
        room: snap,
        fillBots,
        seed: room.seed,
      });
      return;
    }

    case 'leave_room': {
      leaveCurrentRoom(client, true);
      return;
    }

    case 'return_waiting': {
      const { room } = getClientRoomAndPlayer(client);
      if (!room) return;
      if (room.status !== 'waiting') {
        room.status = 'waiting';
        room.players.forEach((p, idx) => {
          p.ready = false;
          p.spawnIndex = idx;
          p.team = room.mode === '2v2' ? idx % 2 : idx;
        });
        broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
      } else {
        sendJson(client.ws, { type: 'room_update', room: serializeRoom(room) });
      }
      return;
    }

    // -----------------------------------------------------------------------
    // ULTRA-LOW LATENCY IN-MATCH RELAY
    // -----------------------------------------------------------------------
    case 'p_state': {
      const room = client.roomId ? rooms.get(client.roomId) : null;
      if (!room || room.status !== 'playing' || room.players.length < 2) return;

      let data = msg.data;
      if (!data || typeof data !== 'object') {
        const { type: _t, ...rest } = msg;
        data = rest;
      }

      broadcastRoom(
        room,
        { type: 'p_state', playerId: client.playerId, data },
        client.playerId
      );
      return;
    }

    case 'p_hit': {
      const room = client.roomId ? rooms.get(client.roomId) : null;
      if (!room || room.status !== 'playing' || room.players.length < 2) return;

      const src = msg.hit && typeof msg.hit === 'object' ? msg.hit : msg;
      const { type: _t, fromId: _f, ...fields } = src;
      broadcastRoom(
        room,
        { type: 'p_hit', fromId: client.playerId, ...fields },
        client.playerId
      );
      return;
    }

    case 'p_event': {
      const room = client.roomId ? rooms.get(client.roomId) : null;
      if (!room || room.status !== 'playing' || room.players.length < 2) return;

      const { type: _t, fromId: _f, playerId: _p, ...fields } = msg;
      broadcastRoom(
        room,
        { type: 'p_event', fromId: client.playerId, playerId: client.playerId, ...fields },
        client.playerId
      );
      return;
    }

    default:
      sendJson(client.ws, { type: 'error', message: `Unknown message type: ${msg.type}` });
  }
}

const wss = new WebSocketServer({
  server,
  path: '/ws',
  perMessageDeflate: false,
  maxPayload: 64 * 1024,
});

wss.on('connection', (ws) => {
  const client = {
    playerId: generatePlayerId(),
    ws,
    roomId: null,
    cleaned: false,
  };

  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  sendJson(ws, {
    type: 'welcome',
    playerId: client.playerId,
    serverTime: Date.now(),
  });

  ws.on('message', (raw) => {
    ws.isAlive = true;
    let msg;
    try {
      msg = JSON.parse(raw.toString('utf8'));
    } catch {
      return;
    }
    handleMessage(client, msg);
  });

  const cleanup = () => {
    if (client.cleaned) return;
    client.cleaned = true;
    leaveCurrentRoom(client, false);
  };

  ws.on('close', cleanup);
  ws.on('error', cleanup);
});

const heartbeatTimer = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    try {
      ws.ping();
    } catch {
      ws.terminate();
    }
  }
}, HEARTBEAT_MS);

heartbeatTimer.unref?.();

wss.on('close', () => {
  clearInterval(heartbeatTimer);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`GetAmped Mobile 3D listening on http://0.0.0.0:${PORT} (WS at /ws)`);
});
