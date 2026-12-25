// =========================================================================
// GETAMPED MOBILE 3D — MULTIPLAYER WEBSOCKET CLIENT
// =========================================================================

const WS_OPEN = 1;
const WS_CONNECTING = 0;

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
    this.pingIntervalMs = options.pingIntervalMs || 5000;
    this.maxMissedPongs = options.maxMissedPongs || 2;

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
      if (location.hostname && location.hostname.endsWith('.vercel.app')) {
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
      this._flushQueue();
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
    return this._sendRaw({ type: 'ping', t: now }, false);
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
      case 'welcome':
        this.playerId = msg.playerId || null;
        this.connected = true;
        this.reconnecting = false;
        if (this._connectResolve) {
          const resolve = this._connectResolve;
          this._connectResolve = null;
          resolve({ playerId: this.playerId });
        }
        this._emit('welcome', msg);
        this._emit('connected', { playerId: this.playerId, serverTime: msg.serverTime });
        return;

      case 'pong': {
        const now = Date.now();
        this._missedPongs = 0;
        this._pendingPingAt = 0;
        this.lastPongAt = now;
        if (typeof msg.t === 'number') {
          this.pingMs = Math.max(1, now - msg.t);
        }
        const quality = this.pingQuality;
        this._emit('pong', { ...msg, pingMs: this.pingMs, quality });
        this._emit('ping', { pingMs: this.pingMs, quality, serverTime: msg.serverTime || now });
        return;
      }

      case 'rooms_list':
        this.rooms = Array.isArray(msg.rooms) ? msg.rooms : [];
        this._emit('rooms_list', msg);
        return;

      case 'room_joined':
        this.room = msg.room || null;
        this._emit('room_joined', msg);
        return;

      case 'room_update':
        this.room = msg.room || this.room;
        this._emit('room_update', msg);
        return;

      case 'room_left':
        this.room = null;
        this._emit('room_left', msg);
        return;

      case 'match_start':
        if (msg.room) this.room = msg.room;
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
        },
        true
      );
    }
    return this._sendRaw({ type: 'join_room', code, name, loadout }, true);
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

  sendState(state) {
    if (!state || typeof state !== 'object') return false;
    return this._sendRaw({ type: 'p_state', data: state }, false);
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
      return this._sendRaw({ type: 'p_event', ...evt }, false);
    }
    return false;
  }
}

export const multiplayer = new MultiplayerClient();
export const mp = multiplayer;
export default multiplayer;
