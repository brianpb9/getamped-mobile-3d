// =========================================================================
// GETAMPED MOBILE 3D — MULTIPLAYER WEBSOCKET CLIENT
// =========================================================================

const WS_OPEN = 1;
const WS_CONNECTING = 0;
const PROFILE_STORAGE_KEY = 'brawlkuy_profile_v1';
const SESSION_STORAGE_KEY = 'brawlamped_mp_session_v1';
const STATE_HISTORY_MAX = 64;
const SNAPSHOT_BUFFER_MAX = 32;

function lerpNum(a, b, t) {
  return a + (b - a) * t;
}

function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function safeStorageGet(key) {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeStorageSet(key, value) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // ignore (private mode / quota)
  }
}

function safeSessionGet(key) {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSessionSet(key, value) {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

/**
 * Per-remote-player snapshot buffer rendered ~interpDelayMs in the past (entity interpolation).
 * Falls back to short velocity extrapolation when packets are late, then holds position.
 */
class SnapshotBuffer {
  constructor() {
    /** @type {Array<{t:number, x:number, y:number, z:number, facing:number}>} */
    this.snaps = [];
    this.lastArrival = 0;
    this.avgInterval = 50;
  }

  push(t, data) {
    const snap = {
      t,
      x: Number(data.x) || 0,
      y: Number(data.y) || 0,
      z: Number(data.z) || 0,
      facing: Number(data.facing) || 0,
    };
    const last = this.snaps[this.snaps.length - 1];
    if (last && t <= last.t) snap.t = last.t + 1; // keep strictly increasing
    // Large jump (respawn / correction) -> snap instead of sliding across the arena
    if (last && Math.hypot(snap.x - last.x, snap.z - last.z) > 260) this.snaps.length = 0;
    this.snaps.push(snap);
    if (this.snaps.length > SNAPSHOT_BUFFER_MAX) this.snaps.shift();
    const now = Date.now();
    if (this.lastArrival) {
      const iv = Math.min(500, now - this.lastArrival);
      this.avgInterval = this.avgInterval * 0.9 + iv * 0.1;
    }
    this.lastArrival = now;
  }

  sample(renderT) {
    const s = this.snaps;
    if (s.length === 0) return null;
    if (s.length === 1 || renderT <= s[0].t) return s[0];
    for (let i = s.length - 1; i > 0; i--) {
      const a = s[i - 1];
      const b = s[i];
      if (renderT >= a.t && renderT <= b.t) {
        const k = (renderT - a.t) / Math.max(1, b.t - a.t);
        return {
          x: lerpNum(a.x, b.x, k),
          y: lerpNum(a.y, b.y, k),
          z: lerpNum(a.z, b.z, k),
          facing: lerpAngle(a.facing, b.facing, k),
        };
      }
    }
    // Buffer underrun: extrapolate up to 120ms from the last two snapshots, then hold
    const b = s[s.length - 1];
    const a = s[s.length - 2];
    const ahead = Math.min(120, renderT - b.t);
    const span = Math.max(1, b.t - a.t);
    const k = ahead / span;
    return {
      x: b.x + (b.x - a.x) * k,
      y: b.y + (b.y - a.y) * k,
      z: b.z + (b.z - a.z) * k,
      facing: b.facing,
    };
  }
}

export class MultiplayerClient {
  /**
   * @param {object} [options]
   * @param {string} [options.url] Custom WebSocket URL (defaults to ws(s)://${location.host}/ws)
   * @param {boolean} [options.autoConnect=true] Automatically connect in browser environments
   * @param {boolean} [options.autoReconnect=true] Automatically reconnect on unexpected close
   * @param {number} [options.reconnectBaseMs=1000] Initial reconnect backoff in ms
   * @param {number} [options.reconnectMaxMs=15000] Maximum reconnect backoff in ms
   * @param {number} [options.pingIntervalMs=5000] Live ping & keep-alive interval in ms
   * @param {number} [options.maxMissedPongs=2] Missed pong threshold before forcing reconnect
   */
  constructor(options = {}) {
    this.url = options.url || null;
    this.autoReconnect = options.autoReconnect !== undefined ? Boolean(options.autoReconnect) : true;
    this.reconnectBaseMs = options.reconnectBaseMs || 1000;
    this.reconnectMaxMs = options.reconnectMaxMs || 15000;
    this.pingIntervalMs = options.pingIntervalMs || 2500;
    this.maxMissedPongs = options.maxMissedPongs || 3;
    /** Remote entity interpolation delay (ms). */
    this.interpDelayMs = options.interpDelayMs || 100;
    /** Show the tiny live ping badge while in a room. */
    this.showPingBadge = options.showPingBadge !== undefined ? Boolean(options.showPingBadge) : true;

    /** @type {WebSocket | null} */
    this.ws = null;
    /** @type {string | null} */
    this.playerId = null;
    /** @type {object | null} */
    this.room = null;
    /** @type {Array<object>} */
    this.rooms = [];
    /** @type {boolean} */
    this.connected = false;
    /** @type {boolean} */
    this.reconnecting = false;
    /** @type {number} */
    this.reconnectAttempt = 0;
    /** @type {number} */
    this.pingMs = 0;
    /** @type {number} */
    this.lastPongAt = 0;
    /** Smoothed round-trip time (ms). */
    this.rttMs = 0;
    /** RTT jitter estimate (ms). */
    this.jitterMs = 0;
    /** serverTime - localTime (ms), estimated from ping/pong (NTP-style). */
    this.serverTimeOffset = 0;
    /** Session resume credentials issued by the server. */
    this.resumeToken = null;
    this.resumeGraceMs = 20000;
    /** Last ranked MMR update received for this player. */
    this.lastMmrUpdate = null;
    this.stateSeq = 0;
    this.lastAckSeq = 0;
    this.lastCorrection = null;
    this._stateHistory = [];
    /** @type {Map<string, SnapshotBuffer>} */
    this._snapshots = new Map();
    this._resumePending = false;
    this._resumeInfo = null;
    this._pingBadge = null;
    this._restoreSession();

    this._manualClose = false;
    this._reconnectAttempts = 0;
    this._reconnectTimer = null;
    this._pingTimer = null;
    this._pendingPingAt = 0;
    this._missedPongs = 0;
    this._queue = [];
    this._connectPromise = null;
    this._connectResolve = null;

    /** @type {Map<string, Set<Function>>} */
    this._listeners = new Map();

    // Mobile/browser network recovery: immediately retry when network returns or tab wakes
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      this._onOnline = () => {
        if (!this._manualClose && this.autoReconnect && !this.connected) {
          this._reconnectAttempts = 0;
          this.reconnectAttempt = 0;
          this._clearReconnectTimer();
          this.connect();
        }
      };
      this._onVisibilityChange = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
          if (this.connected) {
            this.ping();
          } else if (!this._manualClose && this.autoReconnect) {
            this._clearReconnectTimer();
            this.connect();
          }
        }
      };
      window.addEventListener('online', this._onOnline);
      // Persist resume credentials on reload/app-switch so the seat can be reclaimed
      this._onPageHide = () => {
        if (this.room && this.playerId && this.resumeToken) {
          this._resumeInfo = { playerId: this.playerId, token: this.resumeToken, room: this.room, at: Date.now() };
          this._persistSession();
          this._resumeInfo = null;
        }
      };
      window.addEventListener('pagehide', this._onPageHide);
      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('visibilitychange', this._onVisibilityChange);
      }
    }

    const shouldAutoConnect = options.autoConnect !== undefined ? Boolean(options.autoConnect) : true;
    if (shouldAutoConnect && typeof window !== 'undefined' && typeof WebSocket !== 'undefined') {
      this.connect();
    }
  }

  get inRoom() {
    return Boolean(this.room);
  }

  get isHost() {
    return Boolean(this.room && this.playerId && this.room.hostId === this.playerId);
  }

  get selfPlayer() {
    if (!this.room || !this.playerId || !Array.isArray(this.room.players)) return null;
    return this.room.players.find((p) => p.id === this.playerId) || null;
  }

  get voicePeers() {
    return Array.isArray(this.room?.voicePeers) ? this.room.voicePeers : [];
  }

  get pingQuality() {
    if (!this.connected) return 'offline';
    if (this.pingMs <= 0) return 'good';
    if (this.pingMs <= 80) return 'good';
    if (this.pingMs <= 160) return 'fair';
    return 'poor';
  }

  _resolveUrl(customUrl) {
    if (customUrl) return customUrl;
    if (this.url) return this.url;
    if (typeof location !== 'undefined' && location.host) {
      const isNativeShell =
        typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
      if (isNativeShell || (location.hostname && location.hostname.endsWith('.vercel.app'))) {
        return 'wss://getamped-mobile-3d-816019241839.asia-southeast1.run.app/ws';
      }
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${proto}//${location.host}/ws`;
    }
    return 'ws://localhost:8080/ws';
  }

  /**
   * Open WebSocket connection (idempotent). Resolves once connected & welcomed.
   * @param {string} [customUrl]
   * @returns {Promise<{ playerId: string | null }>}
   */
  connect(customUrl) {
    if (customUrl) this.url = customUrl;
    this._manualClose = false;

    if (this.ws && this.ws.readyState === WS_OPEN && this.playerId) {
      return Promise.resolve({ playerId: this.playerId });
    }
    if (this._connectPromise && this.ws && (this.ws.readyState === WS_CONNECTING || this.ws.readyState === WS_OPEN)) {
      return this._connectPromise;
    }

    this._clearReconnectTimer();

    if (typeof WebSocket === 'undefined') {
      return Promise.reject(new Error('WebSocket is not available in this environment.'));
    }

    const targetUrl = this._resolveUrl(customUrl);

    this._connectPromise = new Promise((resolve) => {
      this._connectResolve = resolve;
    });

    let ws;
    try {
      ws = new WebSocket(targetUrl);
    } catch (err) {
      this._emit('error', { type: 'error', message: err?.message || 'Failed to create WebSocket.' });
      this._scheduleReconnect();
      return this._connectPromise;
    }

    this.ws = ws;

    ws.addEventListener('open', () => {
      if (this.ws !== ws) return;
      this.connected = true;
      this.reconnecting = false;
      this._reconnectAttempts = 0;
      this.reconnectAttempt = 0;
      this._missedPongs = 0;
      this._pendingPingAt = 0;
      this._startPing();
      this._emit('status', {
        connected: true,
        reconnecting: false,
        attempt: 0,
        pingMs: this.pingMs,
        quality: this.pingQuality,
        playerId: this.playerId,
      });
    });

    ws.addEventListener('message', (event) => {
      if (this.ws !== ws) return;
      let msg;
      try {
        msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
      } catch {
        return;
      }
      this._handleMessage(msg);
    });

    ws.addEventListener('close', (event) => {
      if (this.ws !== ws) return;
      const wasConnected = this.connected;
      if (this.playerId && this.resumeToken && this.room) {
        this._resumeInfo = {
          playerId: this.playerId,
          token: this.resumeToken,
          room: this.room,
          at: Date.now(),
        };
        this._persistSession();
      }
      this._resumePending = false;
      this.ws = null;
      this.connected = false;
      this.room = null;
      this.pingMs = 0;
      this._pendingPingAt = 0;
      this._missedPongs = 0;
      this._stopPing();
      this._connectPromise = null;
      this._connectResolve = null;

      const willReconnect = !this._manualClose && this.autoReconnect;
      this.reconnecting = willReconnect;

      this._emit('disconnected', {
        code: event?.code ?? 1006,
        reason: event?.reason ?? '',
        wasConnected,
        reconnecting: willReconnect,
      });
      this._emit('status', {
        connected: false,
        reconnecting: willReconnect,
        attempt: this._reconnectAttempts,
        pingMs: 0,
        quality: 'offline',
        playerId: this.playerId,
      });
      this._updatePingBadge();

      if (willReconnect) {
        this._scheduleReconnect();
      }
    });

    ws.addEventListener('error', () => {
      if (this.ws !== ws) return;
      this._emit('socket_error', { connected: this.connected });
    });

    return this._connectPromise;
  }

  /**
   * Close connection and stop auto-reconnect.
   */
  disconnect() {
    this._manualClose = true;
    this.reconnecting = false;
    this._reconnectAttempts = 0;
    this.reconnectAttempt = 0;
    this._clearReconnectTimer();
    this._stopPing();
    this._queue.length = 0;
    this.room = null;
    this.connected = false;
    this.pingMs = 0;
    this._resumeInfo = null;
    this._persistSession();
    this._updatePingBadge();
    if (this.ws) {
      try {
        this.ws.close(1000, 'Client disconnect');
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }

  _scheduleReconnect() {
    if (this._reconnectTimer || this._manualClose || !this.autoReconnect) return;
    const expDelay = Math.round(this.reconnectBaseMs * Math.pow(2, this._reconnectAttempts));
    const delay = Math.min(this.reconnectMaxMs, expDelay);
    const jitter = Math.floor(Math.random() * 300);
    this._reconnectAttempts += 1;
    this.reconnectAttempt = this._reconnectAttempts;
    this.reconnecting = true;
    const totalDelay = delay + jitter;

    this._emit('reconnecting', {
      attempt: this._reconnectAttempts,
      delayMs: totalDelay,
    });

    this._reconnectTimer = setTimeout(() => {
      this._reconnectTimer = null;
      if (!this._manualClose) {
        this.connect();
      }
    }, totalDelay);
  }

  _clearReconnectTimer() {
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
  }

  /**
   * Send a lightweight latency probe immediately to refresh `mp.pingMs`.
   */
  ping() {
    if (!this.ws || this.ws.readyState !== WS_OPEN) return false;
    const now = Date.now();
    this._pendingPingAt = now;
    return this._sendRaw({ type: 'ping', t: now, rtt: this.rttMs || undefined }, false);
  }

  _startPing() {
    this._stopPing();
    // Immediate probe on connect so `mp.pingMs` populates right away
    this.ping();
    this._pingTimer = setInterval(() => {
      if (!this.ws || this.ws.readyState !== WS_OPEN) return;
      if (this._pendingPingAt > 0) {
        this._missedPongs += 1;
        if (this._missedPongs >= this.maxMissedPongs) {
          // Force-close silent/zombie mobile socket so auto-reconnect recovers immediately
          try {
            this.ws.close(4000, 'Ping timeout');
          } catch {
            // ignore
          }
          return;
        }
      }
      this.ping();
    }, this.pingIntervalMs);
  }

  _stopPing() {
    if (this._pingTimer) {
      clearInterval(this._pingTimer);
      this._pingTimer = null;
    }
  }

  _flushQueue() {
    if (!this.ws || this.ws.readyState !== WS_OPEN) return;
    while (this._queue.length > 0) {
      const payload = this._queue.shift();
      try {
        this.ws.send(payload);
      } catch {
        break;
      }
    }
  }

  _sendRaw(payload, queueIfConnecting = true) {
    const encoded = JSON.stringify(payload);
    if (this.ws && this.ws.readyState === WS_OPEN) {
      try {
        this.ws.send(encoded);
        return true;
      } catch {
        return false;
      }
    }
    if (!queueIfConnecting) return false;

    if (this._queue.length >= 32) {
      this._queue.shift();
    }
    this._queue.push(encoded);
    if (!this.ws && !this._manualClose) {
      this.connect();
    }
    return false;
  }

  _handleMessage(msg) {
    if (!msg || typeof msg.type !== 'string') return;

    switch (msg.type) {
      case 'welcome': {
        this.connected = true;
        this.reconnecting = false;
        if (typeof msg.serverTime === 'number') {
          this.serverTimeOffset = msg.serverTime - Date.now();
        }
        if (typeof msg.resumeGraceMs === 'number') this.resumeGraceMs = msg.resumeGraceMs;
        const resume = this._resumeInfo;
        const canResume =
          resume &&
          resume.playerId &&
          resume.token &&
          Date.now() - resume.at < this.resumeGraceMs - 500;
        this.playerId = msg.playerId || null;
        this.resumeToken = msg.resumeToken || null;
        if (canResume) {
          // Try to re-attach to the previous seat before releasing queued messages
          this._resumePending = true;
          this._sendRaw({ type: 'resume', playerId: resume.playerId, token: resume.token }, false);
          this._emit('resuming', { playerId: resume.playerId, roomCode: resume.room?.code });
          return;
        }
        this._resumeInfo = null;
        this._persistSession();
        this._finishHandshake(msg);
        return;
      }

      case 'resumed': {
        const fromReload = Boolean(this._resumeInfo?.fromReload);
        this._resumePending = false;
        this._resumeInfo = null;
        this.playerId = msg.playerId || this.playerId;
        this.resumeToken = msg.resumeToken || this.resumeToken;
        if (msg.room) this.room = msg.room;
        if (typeof msg.lastSeq === 'number') this.lastAckSeq = msg.lastSeq;
        this._persistSession();
        this._finishHandshake(msg);
        this._emit('resumed', { ...msg, fromReload });
        if (msg.room && fromReload) {
          if (msg.room.status === 'waiting') {
            // Page was reloaded: re-open the waiting room UI for the restored seat
            this._emit('room_joined', { type: 'room_joined', room: msg.room, resumed: true });
          } else {
            // Live match state is gone after a reload -> free the seat cleanly
            this.leaveRoom();
            this._emit('resume_failed', { type: 'resume_failed', reason: 'match_in_progress', roomCode: msg.room.code });
          }
        } else if (msg.room) {
          this._emit('room_update', { type: 'room_update', room: msg.room, resumed: true });
        }
        this._updatePingBadge();
        return;
      }

      case 'resume_failed': {
        const lost = this._resumeInfo;
        this._resumePending = false;
        this._resumeInfo = null;
        this._persistSession();
        this._finishHandshake({ type: 'welcome', playerId: this.playerId });
        this._emit('resume_failed', { ...msg, roomCode: lost?.room?.code ?? null });
        if (lost?.room) this._emit('room_left', { type: 'room_left', roomId: lost.room.id, reason: 'resume_failed' });
        return;
      }

      case 'pong': {
        const now = Date.now();
        this._missedPongs = 0;
        this._pendingPingAt = 0;
        this.lastPongAt = now;
        if (typeof msg.t === 'number') {
          const sample = Math.max(1, now - msg.t);
          this.pingMs = sample;
          const prevRtt = this.rttMs || sample;
          this.jitterMs = Math.round(this.jitterMs * 0.75 + Math.abs(sample - prevRtt) * 0.25);
          this.rttMs = Math.round(this.rttMs ? this.rttMs * 0.7 + sample * 0.3 : sample);
          if (typeof msg.serverTime === 'number') {
            // NTP-style: server stamped roughly halfway through the round trip
            const offset = msg.serverTime - (msg.t + sample / 2);
            this.serverTimeOffset = this.serverTimeOffset
              ? Math.round(this.serverTimeOffset * 0.8 + offset * 0.2)
              : Math.round(offset);
          }
        }
        if (typeof msg.lastSeq === 'number') this.lastAckSeq = msg.lastSeq;
        const quality = this.pingQuality;
        this._emit('pong', { ...msg, pingMs: this.pingMs, rttMs: this.rttMs, jitterMs: this.jitterMs, quality });
        this._emit('ping', {
          pingMs: this.pingMs,
          rttMs: this.rttMs,
          jitterMs: this.jitterMs,
          quality,
          serverTime: msg.serverTime || now,
        });
        this._updatePingBadge();
        return;
      }

      case 'p_state': {
        // Feed the interpolation buffer; hand main.js a live view whose x/y/z/facing
        // are sampled ~interpDelayMs in the past (smooth remote movement under jitter).
        if (msg.playerId && msg.data && typeof msg.data === 'object') {
          const t = typeof msg.ts === 'number' ? msg.ts : this.serverNow();
          let buf = this._snapshots.get(msg.playerId);
          if (!buf) {
            buf = new SnapshotBuffer();
            this._snapshots.set(msg.playerId, buf);
          }
          buf.push(t, msg.data);
          msg.raw = msg.data;
          msg.data = this._makeInterpolatedView(msg.playerId, msg.data);
        }
        this._emit('p_state', msg);
        return;
      }

      case 'p_correct': {
        // Server reconciliation: shift our predicted position by the error at the acked seq
        const hist = typeof msg.seq === 'number' ? this._stateHistory.find((h) => h.seq === msg.seq) : null;
        const ref = hist || this._stateHistory[this._stateHistory.length - 1] || null;
        const dx = ref ? (Number(msg.x) || 0) - ref.x : 0;
        const dy = ref ? (Number(msg.y) || 0) - ref.y : 0;
        const dz = ref ? (Number(msg.z) || 0) - ref.z : 0;
        // Re-base remaining unacked history so later corrections don't double-apply
        if (ref) {
          for (const h of this._stateHistory) {
            if (h.seq >= ref.seq) {
              h.x += dx;
              h.y += dy;
              h.z += dz;
            }
          }
        }
        this.lastCorrection = { ...msg, dx, dy, dz, at: Date.now() };
        this._emit('p_correct', this.lastCorrection);
        return;
      }

      case 'mmr_update': {
        const mine = Array.isArray(msg.results) ? msg.results.find((r) => r.playerId === this.playerId) : null;
        this.lastMmrUpdate = { ...msg, mine: mine || null };
        this._emit('mmr_update', this.lastMmrUpdate);
        return;
      }

      case 'rooms_list':
        this.rooms = Array.isArray(msg.rooms) ? msg.rooms : [];
        this._emit('rooms_list', msg);
        return;

      case 'room_joined':
        this.room = msg.room || null;
        this._emit('room_joined', msg);
        this._updatePingBadge();
        return;

      case 'room_update':
        this.room = msg.room || this.room;
        this._emit('room_update', msg);
        return;

      case 'room_left':
        this.room = null;
        this._resumeInfo = null;
        this._persistSession();
        this._emit('room_left', msg);
        this._updatePingBadge();
        return;

      case 'match_start':
        if (msg.room) this.room = msg.room;
        this._snapshots.clear();
        this._stateHistory.length = 0;
        this.lastCorrection = null;
        this._emit('match_start', msg);
        return;

      case 'voice_peer_joined':
      case 'voice_peer_left':
        if (msg.room) {
          this.room = msg.room;
        } else if (this.room && Array.isArray(msg.voicePeers)) {
          this.room = { ...this.room, voicePeers: msg.voicePeers };
        }
        this._emit(msg.type, msg);
        return;

      case 'voice_state':
        if (this.room && Array.isArray(msg.voicePeers)) {
          this.room = { ...this.room, voicePeers: msg.voicePeers };
        }
        this._emit('voice_state', msg);
        return;

      case 'voice_note':
      case 'rtc_offer':
      case 'rtc_answer':
      case 'rtc_ice':
        this._emit(msg.type, msg);
        return;

      default:
        this._emit(msg.type, msg);
    }
  }

  _finishHandshake(msg) {
    this._flushQueue();
    if (this._connectResolve) {
      const resolve = this._connectResolve;
      this._connectResolve = null;
      resolve({ playerId: this.playerId });
    }
    if (msg?.type === 'welcome') this._emit('welcome', msg);
    this._emit('connected', { playerId: this.playerId, serverTime: msg?.serverTime });
    this._updatePingBadge();
  }

  /** Estimated current server clock (ms). */
  serverNow() {
    return Date.now() + this.serverTimeOffset;
  }

  /**
   * Interpolated transform of a remote player at (serverNow - interpDelayMs).
   * @param {string} playerId
   * @returns {{x:number,y:number,z:number,facing:number} | null}
   */
  getRemoteState(playerId) {
    const buf = this._snapshots.get(playerId);
    if (!buf) return null;
    // Widen the delay automatically on jittery links (never below the configured ~100ms)
    const delay = Math.min(250, Math.max(this.interpDelayMs, buf.avgInterval * 2 + this.jitterMs));
    return buf.sample(this.serverNow() - delay);
  }

  _makeInterpolatedView(playerId, data) {
    const view = { ...data };
    const self = this;
    for (const key of ['x', 'y', 'z', 'facing']) {
      const fallback = data[key];
      Object.defineProperty(view, key, {
        enumerable: true,
        configurable: true,
        get() {
          const st = self.getRemoteState(playerId);
          return st ? st[key] : fallback;
        },
      });
    }
    return view;
  }

  get profileId() {
    if (this._profileIdOverride) return this._profileIdOverride;
    const raw = safeStorageGet(PROFILE_STORAGE_KEY);
    if (!raw) return undefined;
    try {
      const prof = JSON.parse(raw);
      return typeof prof?.id === 'string' ? prof.id : undefined;
    } catch {
      return undefined;
    }
  }

  set profileId(id) {
    this._profileIdOverride = typeof id === 'string' && id ? id : null;
  }

  _persistSession() {
    if (this._resumeInfo) {
      safeSessionSet(
        SESSION_STORAGE_KEY,
        JSON.stringify({
          playerId: this._resumeInfo.playerId,
          token: this._resumeInfo.token,
          at: this._resumeInfo.at,
          room: this._resumeInfo.room ? { id: this._resumeInfo.room.id, code: this._resumeInfo.room.code } : null,
        })
      );
    } else {
      safeSessionSet(SESSION_STORAGE_KEY, null);
    }
  }

  _restoreSession() {
    // Allows resuming after a quick page reload / app switch within the grace window
    const raw = safeSessionGet(SESSION_STORAGE_KEY);
    if (!raw) return;
    try {
      const info = JSON.parse(raw);
      if (info?.playerId && info?.token && Date.now() - Number(info.at) < this.resumeGraceMs) {
        this._resumeInfo = {
          playerId: info.playerId,
          token: info.token,
          at: Number(info.at),
          room: info.room || null,
          fromReload: true,
        };
      } else {
        safeSessionSet(SESSION_STORAGE_KEY, null);
      }
    } catch {
      safeSessionSet(SESSION_STORAGE_KEY, null);
    }
  }

  _updatePingBadge() {
    if (typeof document === 'undefined' || !document.body) return;
    const hidden = !this.showPingBadge || safeStorageGet('ba_hide_ping') === '1';
    const inRoom = Boolean(this.room) || (this.reconnecting && Boolean(this._resumeInfo));
    if (hidden || !inRoom) {
      if (this._pingBadge) this._pingBadge.style.display = 'none';
      return;
    }
    if (!this._pingBadge) {
      const el = document.createElement('div');
      el.id = 'mpPingBadge';
      el.setAttribute('aria-live', 'polite');
      el.style.cssText = [
        'position:fixed',
        'top:calc(env(safe-area-inset-top, 0px) + 2px)',
        'right:calc(env(safe-area-inset-right, 0px) + 6px)',
        'z-index:9999',
        'padding:1px 6px',
        'border-radius:8px',
        'font:700 10px/1.4 system-ui,sans-serif',
        'background:rgba(2,6,23,0.55)',
        'pointer-events:none',
        'letter-spacing:0.02em',
      ].join(';');
      document.body.appendChild(el);
      this._pingBadge = el;
    }
    const el = this._pingBadge;
    el.style.display = 'block';
    if (!this.connected) {
      el.style.color = '#fbbf24';
      el.textContent = this.reconnecting ? 'RECONNECTING…' : 'OFFLINE';
      return;
    }
    const q = this.pingQuality;
    el.style.color = q === 'good' ? '#4ade80' : q === 'fair' ? '#facc15' : '#f87171';
    el.textContent = `${Math.max(1, this.rttMs || this.pingMs || 0)} ms`;
  }

  // -------------------------------------------------------------------------
  // EVENT LISTENER API
  // -------------------------------------------------------------------------

  /**
   * Subscribe to a server/client event type (or '*' for all events).
   * Returns an unsubscribe function.
   * @param {string} type
   * @param {Function} fn
   * @returns {() => void}
   */
  on(type, fn) {
    if (typeof fn !== 'function') return () => {};
    let set = this._listeners.get(type);
    if (!set) {
      set = new Set();
      this._listeners.set(type, set);
    }
    set.add(fn);
    return () => this.off(type, fn);
  }

  /**
   * Subscribe once to an event type.
   * @param {string} type
   * @param {Function} fn
   * @returns {() => void}
   */
  once(type, fn) {
    if (typeof fn !== 'function') return () => {};
    const wrapper = (payload) => {
      this.off(type, wrapper);
      fn(payload);
    };
    return this.on(type, wrapper);
  }

  /**
   * Unsubscribe a listener.
   * @param {string} type
   * @param {Function} fn
   */
  off(type, fn) {
    const set = this._listeners.get(type);
    if (!set) return;
    set.delete(fn);
    if (set.size === 0) {
      this._listeners.delete(type);
    }
  }

  _emit(type, payload) {
    const direct = this._listeners.get(type);
    if (direct) {
      for (const fn of [...direct]) {
        try {
          fn(payload);
        } catch (err) {
          console.error(`[MultiplayerClient] listener error (${type}):`, err);
        }
      }
    }
    const wild = this._listeners.get('*');
    if (wild) {
      for (const fn of [...wild]) {
        try {
          fn(type, payload);
        } catch (err) {
          console.error('[MultiplayerClient] wildcard listener error:', err);
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // ROOM & LOBBY METHODS
  // -------------------------------------------------------------------------

  listRooms() {
    return this._sendRaw({ type: 'list_rooms' }, true);
  }

  createRoom(opts = {}) {
    return this._sendRaw(
      {
        type: 'create_room',
        profileId: opts.profileId ?? this.profileId,
        name: opts.name,
        loadout: opts.loadout,
        stage: opts.stage,
        mode: opts.mode,
        isPublic: opts.isPublic !== undefined ? Boolean(opts.isPublic) : true,
      },
      true
    );
  }

  joinRoom(code, name, loadout) {
    if (code && typeof code === 'object') {
      return this._sendRaw(
        {
          type: 'join_room',
          code: code.code,
          name: code.name,
          loadout: code.loadout,
          profileId: code.profileId ?? this.profileId,
        },
        true
      );
    }
    return this._sendRaw({ type: 'join_room', code, name, loadout, profileId: this.profileId }, true);
  }

  /**
   * 1-Tap Smart Quick-Match Auto-Queue.
   * Accepts either a player `profile` object or `{ profile, name, loadout, stage, mode, timeoutMs }`.
   * Sends `{ type: 'quick_match', profile, ... }` and resolves with `{ room }` upon `room_joined`.
   * @param {object} [profileOrOpts]
   * @param {object} [extraOpts]
   * @returns {Promise<{ room: object }>}
   */
  quickMatch(profileOrOpts = {}, extraOpts = {}) {
    const input = profileOrOpts && typeof profileOrOpts === 'object' ? profileOrOpts : {};
    const opts = extraOpts && typeof extraOpts === 'object' ? extraOpts : {};
    const isDirectProfile = Boolean(
      input.nickname !== undefined ||
      input.equipped !== undefined ||
      (typeof input.id === 'string' && input.id.startsWith('BK-'))
    );

    const rawProfile = input.profile && typeof input.profile === 'object'
      ? input.profile
      : (isDirectProfile ? input : null);

    const name = input.name ?? rawProfile?.nickname ?? rawProfile?.name;
    const loadout = input.loadout ?? rawProfile?.loadout ?? (rawProfile?.equipped
      ? {
          style: rawProfile.equipped.style,
          accessory: rawProfile.equipped.accessory,
          palette: rawProfile.equipped.palette,
          trail: rawProfile.equipped.trail,
          title: rawProfile.equipped.title ?? rawProfile.title,
        }
      : undefined);

    const profilePayload = rawProfile
      ? {
          id: rawProfile.id,
          nickname: rawProfile.nickname ?? name,
          title: rawProfile.title ?? rawProfile.equipped?.title,
          rankPoints: rawProfile.rankPoints,
          equipped: rawProfile.equipped ?? loadout,
        }
      : {
          nickname: name,
          equipped: loadout,
        };

    const payload = {
      type: 'quick_match',
      profile: profilePayload,
      profileId: profilePayload.id ?? this.profileId,
      ...(name !== undefined ? { name } : {}),
      ...(loadout !== undefined ? { loadout } : {}),
      ...((input.stage ?? opts.stage) !== undefined ? { stage: input.stage ?? opts.stage } : {}),
      ...((input.mode ?? opts.mode) !== undefined ? { mode: input.mode ?? opts.mode } : {}),
    };

    const timeoutMs = Number(input.timeoutMs ?? opts.timeoutMs) || 10000;

    return new Promise((resolve, reject) => {
      let settled = false;
      let timer = null;
      let offJoined = () => {};
      let offError = () => {};
      let offDisc = () => {};

      const cleanup = () => {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        offJoined();
        offError();
        offDisc();
      };

      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        cleanup();
        fn(value);
      };

      offJoined = this.once('room_joined', (msg) => {
        finish(resolve, {
          ...msg,
          room: msg?.room || this.room,
        });
      });

      offError = this.once('error', (msg) => {
        finish(reject, new Error(msg?.message || 'Quick match failed.'));
      });

      offDisc = this.once('disconnected', () => {
        finish(reject, new Error('Disconnected before quick match completed.'));
      });

      timer = setTimeout(() => {
        finish(reject, new Error('Quick match timed out.'));
      }, timeoutMs);

      this._sendRaw(payload, true);
    });
  }

  toggleReady(ready) {
    const payload = { type: 'toggle_ready' };
    if (typeof ready === 'boolean') payload.ready = ready;
    return this._sendRaw(payload, true);
  }

  updateLoadout(name, loadout) {
    if (name && typeof name === 'object' && loadout === undefined) {
      return this._sendRaw(
        {
          type: 'update_loadout',
          name: name.name,
          loadout: name.loadout,
        },
        true
      );
    }
    return this._sendRaw({ type: 'update_loadout', name, loadout }, true);
  }

  updateSettings(opts = {}) {
    const payload = { type: 'update_room_settings' };
    if (opts.stage !== undefined) payload.stage = opts.stage;
    if (opts.mode !== undefined) payload.mode = opts.mode;
    if (opts.isPublic !== undefined) payload.isPublic = Boolean(opts.isPublic);
    if (opts.botDifficulty !== undefined) payload.botDifficulty = opts.botDifficulty;
    return this._sendRaw(payload, true);
  }

  addBot(opts = {}) {
    const payload = { type: 'add_bot' };
    if (opts.difficulty) payload.difficulty = opts.difficulty;
    if (opts.style) payload.style = opts.style;
    if (opts.accessory) payload.accessory = opts.accessory;
    if (opts.palette) payload.palette = opts.palette;
    if (opts.name) payload.name = opts.name;
    return this._sendRaw(payload, true);
  }

  removeBot(botId) {
    const payload = { type: 'remove_bot' };
    if (botId) payload.botId = botId;
    return this._sendRaw(payload, true);
  }

  setBotDiff(difficulty) {
    return this._sendRaw({ type: 'set_bot_diff', difficulty }, true);
  }

  sendChat(text) {
    const clean = String(text ?? '').trim();
    if (!clean) return false;
    return this._sendRaw({ type: 'chat', text: clean }, true);
  }

  // -------------------------------------------------------------------------
  // ROOM VOICE NOTES & WEBRTC VOICE CALL SIGNALING
  // -------------------------------------------------------------------------

  /**
   * Send a room voice note (supports either `(audio, mimeType, durationMs)` or `({ audio, mimeType, durationMs })`).
   * @param {string | { audio: string, mimeType?: string, durationMs?: number }} audioOrOpts
   * @param {string} [mimeType]
   * @param {number} [durationMs]
   */
  sendVoiceNote(audioOrOpts, mimeType, durationMs) {
    let audio = audioOrOpts;
    let mime = mimeType;
    let dur = durationMs;
    if (audioOrOpts && typeof audioOrOpts === 'object') {
      audio = audioOrOpts.audio;
      mime = audioOrOpts.mimeType;
      dur = audioOrOpts.durationMs;
    }
    if (typeof audio !== 'string' || !audio.trim()) return false;
    const numDur = Number(dur);
    if (!Number.isFinite(numDur)) return false;
    return this._sendRaw(
      {
        type: 'voice_note',
        audio: audio.trim(),
        mimeType: typeof mime === 'string' && mime.trim() ? mime.trim().slice(0, 64) : 'audio/webm',
        durationMs: Math.round(numDur),
      },
      false
    );
  }

  joinVoiceCall(opts = {}) {
    const payload = { type: 'voice_join' };
    if (opts && typeof opts === 'object') {
      if (opts.muted !== undefined) payload.muted = Boolean(opts.muted);
      if (opts.speaking !== undefined) payload.speaking = Boolean(opts.speaking);
    }
    return this._sendRaw(payload, false);
  }

  leaveVoiceCall() {
    return this._sendRaw({ type: 'voice_leave' }, false);
  }

  setVoiceState(state = {}) {
    if (!state || typeof state !== 'object') return false;
    const payload = { type: 'voice_state' };
    if (state.muted !== undefined) payload.muted = Boolean(state.muted);
    if (state.speaking !== undefined) payload.speaking = Boolean(state.speaking);
    return this._sendRaw(payload, false);
  }

  /**
   * Send a targeted WebRTC signaling message ('rtc_offer' | 'rtc_answer' | 'rtc_ice') to a peer in the same room.
   * @param {'rtc_offer' | 'rtc_answer' | 'rtc_ice'} type
   * @param {string} targetId
   * @param {any} payload
   */
  sendRtcSignal(type, targetId, payload) {
    if (type !== 'rtc_offer' && type !== 'rtc_answer' && type !== 'rtc_ice') return false;
    if (typeof targetId !== 'string' || !targetId.trim()) return false;
    return this._sendRaw(
      {
        type,
        targetId: targetId.trim(),
        payload: payload ?? null,
      },
      false
    );
  }

  startMatch(fillBots = true) {
    return this._sendRaw({ type: 'start_match', fillBots: Boolean(fillBots) }, true);
  }

  leaveRoom() {
    this.room = null;
    return this._sendRaw({ type: 'leave_room' }, true);
  }

  returnWaiting() {
    return this._sendRaw({ type: 'return_waiting' }, true);
  }

  // -------------------------------------------------------------------------
  // REAL-TIME IN-MATCH RELAY METHODS (non-queued for zero stale lag)
  // -------------------------------------------------------------------------

  /**
   * Send the local player's transform (client-side prediction: we simulate locally and stream
   * sequenced states; the server validates & may answer with `p_correct` for reconciliation).
   */
  sendState(state) {
    if (!state || typeof state !== 'object') return false;
    if (this._resumePending) return false;
    this.stateSeq += 1;
    const seq = this.stateSeq;
    this._stateHistory.push({
      seq,
      x: Number(state.x) || 0,
      y: Number(state.y) || 0,
      z: Number(state.z) || 0,
      t: Date.now(),
    });
    if (this._stateHistory.length > STATE_HISTORY_MAX) this._stateHistory.shift();
    return this._sendRaw({ type: 'p_state', data: { ...state, seq } }, false);
  }

  sendHit(hit) {
    if (!hit || typeof hit !== 'object') return false;
    return this._sendRaw({ type: 'p_hit', ...hit }, false);
  }

  sendEvent(evt, data) {
    if (typeof evt === 'string') {
      const extra = data && typeof data === 'object' ? data : (data !== undefined ? { data } : {});
      return this._sendRaw({ type: 'p_event', event: evt, ...extra }, false);
    }
    if (evt && typeof evt === 'object') {
      // Structured events like `{ type: 'special_vfx', ... }` are wrapped so their own `type`
      // doesn't clobber the wire type (receivers read `msg.event.type`).
      if (typeof evt.type === 'string' && evt.type !== 'p_event') {
        return this._sendRaw({ type: 'p_event', event: { ...evt } }, false);
      }
      return this._sendRaw({ ...evt, type: 'p_event' }, false);
    }
    return false;
  }

  /**
   * Report the locally observed match outcome. The server cross-checks it against its own
   * tracked lives/elimination order before applying ranked MMR (Elo) changes.
   * @param {{ winnerId?: string, winnerTeam?: number }} result
   */
  reportMatchResult(result = {}) {
    if (!this.room) return false;
    return this._sendRaw(
      {
        type: 'match_result',
        winnerId: typeof result.winnerId === 'string' ? result.winnerId : undefined,
        winnerTeam: Number.isFinite(Number(result.winnerTeam)) ? Number(result.winnerTeam) : undefined,
      },
      false
    );
  }
}

export const multiplayer = new MultiplayerClient();
export const mp = multiplayer;
export default multiplayer;
