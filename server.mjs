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
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

// =========================================================================
// LIVE GLOBAL LEADERBOARD (In-Memory + /tmp/brawl_amped_lb.json Persistence)
// Zero external DB dependencies for instant single-instance Cloud Run!
// =========================================================================
const LEADERBOARD_FILE = '/tmp/brawl_amped_lb.json';
const LEADERBOARD_MAX_ENTRIES = 200;
const LEADERBOARD_TOP_LIMIT = 30;
const LEADERBOARD_MAX_BODY_BYTES = 8 * 1024;

const SEED_CHAMPIONS = [
  {
    id: 'BK-9F4A2C11',
    name: 'KuyRajaRingOut',
    rankPoints: 2640,
    wins: 118,
    kos: 386,
    skin: 'goldking',
    style: 'fighter',
    acc: 'dragon',
    title: 'Arena Legend',
    country: 'ID',
    flag: '🇮🇩',
    isSeed: true,
    updatedAt: 1735000000000,
  },
  {
    id: 'BK-7E18B0D4',
    name: 'KazumaJP',
    rankPoints: 2210,
    wins: 96,
    kos: 312,
    skin: 'reaper',
    style: 'spy',
    acc: 'katana',
    title: 'Combo Master',
    country: 'JP',
    flag: '🇯🇵',
    isSeed: true,
    updatedAt: 1735000000000,
  },
  {
    id: 'BK-4C82D39A',
    name: 'SundaBlitz',
    rankPoints: 1850,
    wins: 78,
    kos: 254,
    skin: 'shinobi',
    style: 'esper',
    acc: 'shadow',
    title: 'Ring-Out King',
    country: 'ID',
    flag: '🇮🇩',
    isSeed: true,
    updatedAt: 1735000000000,
  },
  {
    id: 'BK-1A95F62E',
    name: 'SeoulStriker',
    rankPoints: 1460,
    wins: 61,
    kos: 198,
    skin: 'saiyan',
    style: 'fighter',
    acc: 'blaze',
    title: 'Combo Master',
    country: 'KR',
    flag: '🇰🇷',
    isSeed: true,
    updatedAt: 1735000000000,
  },
  {
    id: 'BK-6B04E81C',
    name: 'GarudaVolt',
    rankPoints: 980,
    wins: 42,
    kos: 134,
    skin: 'pirate',
    style: 'armor',
    acc: 'giant',
    title: 'Ring-Out King',
    country: 'ID',
    flag: '🇮🇩',
    isSeed: true,
    updatedAt: 1735000000000,
  },
  {
    id: 'BK-8D31A57F',
    name: 'MerlionAce',
    rankPoints: 540,
    wins: 22,
    kos: 71,
    skin: 'slayer',
    style: 'esper',
    acc: 'frost',
    title: 'Rookie Brawler',
    country: 'SG',
    flag: '🇸🇬',
    isSeed: true,
    updatedAt: 1735000000000,
  },
];

/** @type {Map<string, object>} playerId -> LeaderboardEntry */
const leaderboard = new Map();
let lbSaveTimer = null;
let lbSaving = false;
let lbDirty = false;

function clampInt(val, min = 0, max = 999_999, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function sanitizeLbId(raw) {
  const s = String(raw ?? '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 36);
  return s.length >= 3 ? s : '';
}

function sanitizeLbText(raw, maxLen, fallback = '') {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeLbSlug(raw, maxLen = 24, fallback = '') {
  const cleaned = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, maxLen);
  return cleaned || fallback;
}

function normalizeLeaderboardEntry(raw, { isSeed = false } = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const id = sanitizeLbId(raw.id);
  const name = sanitizeLbText(raw.name ?? raw.nickname, 18, '');
  if (!id || !name) return null;

  const country = String(raw.country ?? 'ID')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 2) || 'ID';
  const flag = sanitizeLbText(raw.flag, 8, country === 'ID' ? '🇮🇩' : '🌐');

  return {
    id,
    name,
    rankPoints: clampInt(raw.rankPoints, 0, 999_999, 0),
    wins: clampInt(raw.wins, 0, 999_999, 0),
    kos: clampInt(raw.kos, 0, 999_999, 0),
    skin: sanitizeLbSlug(raw.skin ?? raw.palette, 24, 'crimson'),
    style: sanitizeLbSlug(raw.style, 24, 'fighter'),
    acc: sanitizeLbSlug(raw.acc ?? raw.accessory, 24, 'blaze'),
    title: sanitizeLbText(raw.title, 32, 'Rookie Brawler'),
    country,
    flag,
    isSeed: Boolean(isSeed || raw.isSeed),
    updatedAt: clampInt(raw.updatedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
  };
}

function getSortedLeaderboardEntries() {
  return Array.from(leaderboard.values()).sort((a, b) => {
    if (b.rankPoints !== a.rankPoints) return b.rankPoints - a.rankPoints;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.kos !== a.kos) return b.kos - a.kos;
    if (a.isSeed !== b.isSeed) return a.isSeed ? 1 : -1;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });
}

function trimLeaderboard() {
  if (leaderboard.size <= LEADERBOARD_MAX_ENTRIES) return;
  const sorted = getSortedLeaderboardEntries();
  const keep = sorted.slice(0, LEADERBOARD_MAX_ENTRIES);
  leaderboard.clear();
  for (const entry of keep) {
    leaderboard.set(entry.id, entry);
  }
}

function getTopLeaderboard(limit = LEADERBOARD_TOP_LIMIT) {
  return getSortedLeaderboardEntries()
    .slice(0, limit)
    .map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));
}

function persistLeaderboardNow() {
  if (lbSaving) {
    lbDirty = true;
    return;
  }
  lbSaving = true;
  lbDirty = false;
  const payload = JSON.stringify({
    version: 1,
    updatedAt: Date.now(),
    entries: getSortedLeaderboardEntries().slice(0, LEADERBOARD_MAX_ENTRIES),
  });
  const tmpFile = `${LEADERBOARD_FILE}.tmp`;
  fs.promises
    .writeFile(tmpFile, payload, 'utf8')
    .then(() => fs.promises.rename(tmpFile, LEADERBOARD_FILE))
    .catch(() => fs.promises.writeFile(LEADERBOARD_FILE, payload, 'utf8').catch(() => {}))
    .finally(() => {
      lbSaving = false;
      if (lbDirty) persistLeaderboardNow();
    });
}

function scheduleLeaderboardSave() {
  lbDirty = true;
  if (lbSaveTimer) return;
  lbSaveTimer = setTimeout(() => {
    lbSaveTimer = null;
    persistLeaderboardNow();
  }, 120);
  lbSaveTimer.unref?.();
}

function initLeaderboard() {
  // Always seed day-1 rival champions first so the board is never empty
  for (const seed of SEED_CHAMPIONS) {
    const clean = normalizeLeaderboardEntry(seed, { isSeed: true });
    if (clean) leaderboard.set(clean.id, clean);
  }

  // Merge any persisted real players from /tmp/brawl_amped_lb.json
  try {
    if (fs.existsSync(LEADERBOARD_FILE)) {
      const raw = fs.readFileSync(LEADERBOARD_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.entries) ? parsed.entries : [];
      for (const item of list) {
        const clean = normalizeLeaderboardEntry(item);
        if (clean) leaderboard.set(clean.id, clean);
      }
      trimLeaderboard();
    } else {
      scheduleLeaderboardSave();
    }
  } catch {
    // Ignore corrupt temp file and rewrite clean seeded state on next save
    scheduleLeaderboardSave();
  }
}

initLeaderboard();

// =========================================================================
// PERSISTENT CLOUD PROFILE SYNC (/tmp/brawl_amped_profiles.json)
// Cross-device rank, stats & loadout backup with recovery codes (AMP-XXX)
// =========================================================================
const PROFILES_FILE = '/tmp/brawl_amped_profiles.json';
const PROFILES_MAX_ENTRIES = 2000;
const PROFILES_MAX_BODY_BYTES = 16 * 1024;
const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** @type {Map<string, object>} playerId -> CloudProfile */
const profilesById = new Map();
/** @type {Map<string, object>} recoveryCode -> CloudProfile */
const profilesByCode = new Map();
let profileSaveTimer = null;
let profileSaving = false;
let profileDirty = false;

function normalizeRecoveryCode(raw) {
  const cleaned = String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  const stripped = cleaned.replace(/-/g, '');
  if (stripped.length === 6) {
    return `${stripped.slice(0, 3)}-${stripped.slice(3)}`;
  }
  if (cleaned.length >= 4 && cleaned.length <= 16) {
    return cleaned;
  }
  return '';
}

function generateRecoveryCode() {
  for (let attempt = 0; attempt < 64; attempt++) {
    let suffix = '';
    for (let i = 0; i < 3; i++) {
      suffix += RECOVERY_ALPHABET[crypto.randomInt(RECOVERY_ALPHABET.length)];
    }
    const code = `AMP-${suffix}`;
    if (!profilesByCode.has(code)) return code;
  }
  for (let attempt = 0; attempt < 64; attempt++) {
    let left = '';
    let right = '';
    for (let i = 0; i < 3; i++) {
      left += RECOVERY_ALPHABET[crypto.randomInt(RECOVERY_ALPHABET.length)];
      right += RECOVERY_ALPHABET[crypto.randomInt(RECOVERY_ALPHABET.length)];
    }
    const code = `${left}-${right}`;
    if (!profilesByCode.has(code)) return code;
  }
  const hex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${hex.slice(0, 3)}-${hex.slice(3)}`;
}

function sanitizeCloudEquipped(raw, existing = null) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const prev = existing && typeof existing === 'object' ? existing : {};
  return {
    style: sanitizeLbSlug(src.style, 24, prev.style || 'fighter'),
    palette: sanitizeLbSlug(src.palette ?? src.skin, 24, prev.palette || 'crimson'),
    accessory: sanitizeLbSlug(src.accessory ?? src.acc, 24, prev.accessory || 'blaze'),
    trail: sanitizeLbSlug(src.trail, 24, prev.trail || 'gold'),
    koEffect: sanitizeLbSlug(src.koEffect, 24, prev.koEffect || 'burst'),
    emote: sanitizeLbSlug(src.emote, 24, prev.emote || 'gg'),
    title: sanitizeLbText(src.title, 32, prev.title || 'Rookie Brawler'),
  };
}

function normalizeCloudProfile(raw, existing = null, { preserveTimestamp = false } = {}) {
  if (!raw || typeof raw !== 'object') return null;

  const prev = existing && typeof existing === 'object' ? existing : null;
  const id =
    sanitizeLbId(raw.id) ||
    prev?.id ||
    `BK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  const requestedCode = normalizeRecoveryCode(raw.recoveryCode);
  let recoveryCode = '';
  if (requestedCode) {
    const owner = profilesByCode.get(requestedCode);
    if (!owner || owner.id === id) {
      recoveryCode = requestedCode;
    }
  }
  if (!recoveryCode) {
    recoveryCode = prev?.recoveryCode || generateRecoveryCode();
  }

  const rawStats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  const equipped = sanitizeCloudEquipped(raw.equipped, prev?.equipped);
  const title = sanitizeLbText(
    raw.title ?? raw.equipped?.title,
    32,
    equipped.title || prev?.title || 'Rookie Brawler'
  );
  equipped.title = title;

  const pickStat = (key, max = 999_999) => {
    if (raw[key] !== undefined) return clampInt(raw[key], 0, max, prev?.[key] ?? 0);
    if (rawStats[key] !== undefined) return clampInt(rawStats[key], 0, max, prev?.[key] ?? 0);
    return prev?.[key] ?? 0;
  };

  return {
    id,
    recoveryCode,
    nickname: sanitizeLbText(raw.nickname ?? raw.name, 18, prev?.nickname || 'Fighter'),
    title,
    rankPoints:
      raw.rankPoints !== undefined
        ? clampInt(raw.rankPoints, 0, 999_999, prev?.rankPoints ?? 100)
        : (prev?.rankPoints ?? 100),
    wins: pickStat('wins'),
    matches: pickStat('matches'),
    kos: pickStat('kos'),
    ringOuts: pickStat('ringOuts'),
    maxCombo: pickStat('maxCombo'),
    bottlesShattered: pickStat('bottlesShattered'),
    onlineMatches: pickStat('onlineMatches'),
    coins:
      raw.coins !== undefined
        ? clampInt(raw.coins, 0, 99_999_999, prev?.coins ?? 500)
        : (prev?.coins ?? 500),
    gems:
      raw.gems !== undefined
        ? clampInt(raw.gems, 0, 9_999_999, prev?.gems ?? 50)
        : (prev?.gems ?? 50),
    xp:
      raw.xp !== undefined
        ? clampInt(raw.xp, 0, 99_999_999, prev?.xp ?? 0)
        : (prev?.xp ?? 0),
    level:
      raw.level !== undefined
        ? clampInt(raw.level, 1, 999, prev?.level ?? 1)
        : (prev?.level ?? 1),
    equipped,
    tutorialDone: Boolean(prev?.tutorialDone || raw.tutorialDone),
    updatedAt: preserveTimestamp
      ? clampInt(raw.updatedAt, 0, Number.MAX_SAFE_INTEGER, Date.now())
      : Date.now(),
  };
}

function trimCloudProfiles() {
  if (profilesById.size <= PROFILES_MAX_ENTRIES) return;
  const sorted = Array.from(profilesById.values()).sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
  );
  const keep = sorted.slice(0, PROFILES_MAX_ENTRIES);
  profilesById.clear();
  profilesByCode.clear();
  for (const prof of keep) {
    profilesById.set(prof.id, prof);
    if (prof.recoveryCode) profilesByCode.set(prof.recoveryCode, prof);
  }
}

function upsertCloudProfile(profile) {
  const prev = profilesById.get(profile.id);
  if (prev && prev.recoveryCode && prev.recoveryCode !== profile.recoveryCode) {
    if (profilesByCode.get(prev.recoveryCode)?.id === prev.id) {
      profilesByCode.delete(prev.recoveryCode);
    }
  }
  profilesById.set(profile.id, profile);
  if (profile.recoveryCode) {
    profilesByCode.set(profile.recoveryCode, profile);
  }
  trimCloudProfiles();
}

function persistProfilesNow() {
  if (profileSaving) {
    profileDirty = true;
    return;
  }
  profileSaving = true;
  profileDirty = false;
  const list = Array.from(profilesById.values())
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, PROFILES_MAX_ENTRIES);
  const payload = JSON.stringify({
    version: 1,
    updatedAt: Date.now(),
    profiles: list,
  });
  const tmpFile = `${PROFILES_FILE}.tmp`;
  fs.promises
    .writeFile(tmpFile, payload, 'utf8')
    .then(() => fs.promises.rename(tmpFile, PROFILES_FILE))
    .catch(() => fs.promises.writeFile(PROFILES_FILE, payload, 'utf8').catch(() => {}))
    .finally(() => {
      profileSaving = false;
      if (profileDirty) persistProfilesNow();
    });
}

function scheduleProfilesSave() {
  profileDirty = true;
  if (profileSaveTimer) return;
  profileSaveTimer = setTimeout(() => {
    profileSaveTimer = null;
    persistProfilesNow();
  }, 120);
  profileSaveTimer.unref?.();
}

function initCloudProfiles() {
  try {
    if (fs.existsSync(PROFILES_FILE)) {
      const raw = fs.readFileSync(PROFILES_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.profiles)
          ? parsed.profiles
          : [];
      for (const item of list) {
        const clean = normalizeCloudProfile(item, null, { preserveTimestamp: true });
        if (clean) upsertCloudProfile(clean);
      }
      trimCloudProfiles();
    }
  } catch {
    // Ignore corrupt temp file and rewrite clean state on next save
  }
}

initCloudProfiles();

// =========================================================================
// RANKED MMR (Elo) — server-authoritative, persisted to /tmp/brawl_amped_mmr.json
// Clients can never write MMR directly; it only changes via validated online
// match results computed on the server (see finalizeRankedMatch()).
// =========================================================================
const MMR_FILE = '/tmp/brawl_amped_mmr.json';
const MMR_DEFAULT = 1000;
const MMR_FLOOR = 100;
const MMR_CEIL = 4000;
const MMR_K_NEW = 40; // first 10 ranked games (placement)
const MMR_K = 24;
const MMR_MAX_ENTRIES = 5000;
const SERVER_STARTED_AT = Date.now();

/** @type {Map<string, {mmr:number, peak:number, ranked:number, rankedWins:number, updatedAt:number}>} */
const ratingsById = new Map();
let mmrSaveTimer = null;

function getRating(id) {
  const clean = sanitizeLbId(id);
  if (!clean) return null;
  return ratingsById.get(clean) || null;
}

function getMmr(id) {
  return getRating(id)?.mmr ?? MMR_DEFAULT;
}

function ensureRating(id) {
  const clean = sanitizeLbId(id);
  if (!clean) return null;
  let r = ratingsById.get(clean);
  if (!r) {
    r = { mmr: MMR_DEFAULT, peak: MMR_DEFAULT, ranked: 0, rankedWins: 0, updatedAt: Date.now() };
    ratingsById.set(clean, r);
  }
  return r;
}

function persistMmrNow() {
  const list = Array.from(ratingsById.entries())
    .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0))
    .slice(0, MMR_MAX_ENTRIES)
    .map(([id, r]) => ({ id, ...r }));
  const payload = JSON.stringify({ version: 1, updatedAt: Date.now(), ratings: list });
  const tmpFile = `${MMR_FILE}.tmp`;
  fs.promises
    .writeFile(tmpFile, payload, 'utf8')
    .then(() => fs.promises.rename(tmpFile, MMR_FILE))
    .catch(() => fs.promises.writeFile(MMR_FILE, payload, 'utf8').catch(() => {}));
}

function scheduleMmrSave() {
  if (mmrSaveTimer) return;
  mmrSaveTimer = setTimeout(() => {
    mmrSaveTimer = null;
    persistMmrNow();
  }, 200);
  mmrSaveTimer.unref?.();
}

function initMmr() {
  try {
    if (!fs.existsSync(MMR_FILE)) return;
    const parsed = JSON.parse(fs.readFileSync(MMR_FILE, 'utf8'));
    const list = Array.isArray(parsed?.ratings) ? parsed.ratings : [];
    for (const item of list) {
      const id = sanitizeLbId(item?.id);
      if (!id) continue;
      ratingsById.set(id, {
        mmr: clampInt(item.mmr, MMR_FLOOR, MMR_CEIL, MMR_DEFAULT),
        peak: clampInt(item.peak, MMR_FLOOR, MMR_CEIL, MMR_DEFAULT),
        ranked: clampInt(item.ranked, 0, 999_999, 0),
        rankedWins: clampInt(item.rankedWins, 0, 999_999, 0),
        updatedAt: clampInt(item.updatedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
      });
    }
  } catch {
    // corrupt file -> start fresh
  }
}

initMmr();

function mmrTier(mmr) {
  if (mmr >= 2200) return 'Legend';
  if (mmr >= 1800) return 'Diamond';
  if (mmr >= 1500) return 'Platinum';
  if (mmr >= 1250) return 'Gold';
  if (mmr >= 1050) return 'Silver';
  return 'Bronze';
}

function withMmr(entry) {
  const r = getRating(entry.id);
  const seedMmr = entry.isSeed ? Math.min(MMR_CEIL, MMR_DEFAULT + Math.round((entry.rankPoints || 0) * 0.4)) : MMR_DEFAULT;
  const mmr = r?.mmr ?? seedMmr;
  return {
    ...entry,
    mmr,
    mmrPeak: r?.peak ?? mmr,
    mmrTier: mmrTier(mmr),
    rankedMatches: r?.ranked ?? 0,
    rankedWins: r?.rankedWins ?? 0,
  };
}

/**
 * Apply pairwise Elo for a finished match.
 * @param {Array<{profileId:string, placement:number, team:number}>} results lower placement = better
 * @param {boolean} teamMode when true, compare team-average ratings (2v2)
 * @returns {Array<{profileId:string, before:number, after:number, delta:number}>}
 */
function applyEloResults(results, teamMode = false) {
  const rated = results.filter((r) => sanitizeLbId(r.profileId));
  // De-dupe: one profile cannot be rated twice in the same match (multi-tab abuse)
  const seen = new Set();
  const uniq = [];
  for (const r of rated) {
    if (seen.has(r.profileId)) continue;
    seen.add(r.profileId);
    uniq.push(r);
  }
  if (uniq.length < 2) return [];

  const before = new Map(uniq.map((r) => [r.profileId, getMmr(r.profileId)]));
  const teamAvg = new Map();
  if (teamMode) {
    const sums = new Map();
    for (const r of uniq) {
      const s = sums.get(r.team) || { t: 0, n: 0 };
      s.t += before.get(r.profileId);
      s.n += 1;
      sums.set(r.team, s);
    }
    for (const [team, s] of sums) teamAvg.set(team, s.t / s.n);
  }

  const deltas = new Map(uniq.map((r) => [r.profileId, 0]));
  for (let i = 0; i < uniq.length; i++) {
    const a = uniq[i];
    const rA = teamMode ? teamAvg.get(a.team) : before.get(a.profileId);
    const recA = getRating(a.profileId);
    const k = (recA && recA.ranked >= 10 ? MMR_K : MMR_K_NEW) / Math.max(1, uniq.length - 1);
    for (let j = 0; j < uniq.length; j++) {
      if (i === j) continue;
      const b = uniq[j];
      if (teamMode && a.team === b.team) continue;
      const rB = teamMode ? teamAvg.get(b.team) : before.get(b.profileId);
      const expected = 1 / (1 + Math.pow(10, (rB - rA) / 400));
      const score = a.placement < b.placement ? 1 : a.placement > b.placement ? 0 : 0.5;
      deltas.set(a.profileId, deltas.get(a.profileId) + k * (score - expected));
    }
  }

  const out = [];
  const bestPlacement = Math.min(...uniq.map((r) => r.placement));
  for (const r of uniq) {
    const rec = ensureRating(r.profileId);
    const prev = rec.mmr;
    const delta = Math.round(deltas.get(r.profileId));
    rec.mmr = Math.max(MMR_FLOOR, Math.min(MMR_CEIL, prev + delta));
    rec.peak = Math.max(rec.peak, rec.mmr);
    rec.ranked += 1;
    if (r.placement === bestPlacement) rec.rankedWins += 1;
    rec.updatedAt = Date.now();
    out.push({ profileId: r.profileId, before: prev, after: rec.mmr, delta: rec.mmr - prev });
  }
  scheduleMmrSave();
  return out;
}

function sendApiJson(res, statusCode, body) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(body));
}

function readJsonBody(req, maxBytes = LEADERBOARD_MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    let settled = false;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        fail(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(Object.assign(new Error('Invalid JSON payload'), { statusCode: 400 }));
      }
    });

    req.on('error', () => fail(Object.assign(new Error('Stream error'), { statusCode: 400 })));
  });
}

// =========================================================================
// HTTP STATIC FILE SERVER (dist/) + API ROUTES
// =========================================================================
const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const method = (req.method || 'GET').toUpperCase();

  if (urlPath === '/health' || urlPath === '/api/health' || urlPath === '/healthz') {
    let players = 0;
    let disconnected = 0;
    let playing = 0;
    for (const room of rooms.values()) {
      players += room.players.length;
      if (room.status === 'playing') playing += 1;
      for (const p of room.players) if (p.disconnected) disconnected += 1;
    }
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
    });
    if (method === 'HEAD') {
      res.end();
      return;
    }
    res.end(
      JSON.stringify({
        ok: true,
        rooms: rooms.size,
        roomsPlaying: playing,
        players,
        playersReconnecting: disconnected,
        clients: wss.clients.size,
        profiles: profilesById.size,
        leaderboard: leaderboard.size,
        rated: ratingsById.size,
        uptime: Math.round((Date.now() - SERVER_STARTED_AT) / 1000),
        serverTime: Date.now(),
      })
    );
    return;
  }

  if (urlPath === '/api/profile') {
    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
      });
      res.end();
      return;
    }

    if (method === 'GET') {
      let query;
      try {
        query = new URL(req.url || '/api/profile', 'http://localhost').searchParams;
      } catch {
        sendApiJson(res, 400, { ok: false, error: 'Invalid query string.' });
        return;
      }

      const rawCode = query.get('code');
      const rawId = query.get('id');
      const normCode = rawCode ? normalizeRecoveryCode(rawCode) : '';
      const cleanId = rawId ? sanitizeLbId(rawId) : '';

      if (!normCode && !cleanId) {
        sendApiJson(res, 400, {
          ok: false,
          error: 'Query parameter code or id is required.',
        });
        return;
      }

      const found = (normCode && profilesByCode.get(normCode)) || (cleanId && profilesById.get(cleanId)) || null;
      if (!found) {
        sendApiJson(res, 404, { ok: false, error: 'Profile not found.' });
        return;
      }

      sendApiJson(res, 200, {
        ok: true,
        recoveryCode: found.recoveryCode,
        profile: withMmr(found),
        mmr: getMmr(found.id),
      });
      return;
    }

    if (method === 'POST') {
      let body;
      try {
        body = await readJsonBody(req, PROFILES_MAX_BODY_BYTES);
      } catch (err) {
        sendApiJson(res, err.statusCode || 400, { ok: false, error: err.message || 'Bad Request' });
        return;
      }

      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        sendApiJson(res, 400, { ok: false, error: 'Invalid profile payload.' });
        return;
      }

      const incomingId = sanitizeLbId(body.id);
      const incomingCode = normalizeRecoveryCode(body.recoveryCode);
      const existing =
        (incomingId && profilesById.get(incomingId)) ||
        (incomingCode && profilesByCode.get(incomingCode)) ||
        null;

      const profile = normalizeCloudProfile(body, existing);
      if (!profile) {
        sendApiJson(res, 400, { ok: false, error: 'Invalid profile payload.' });
        return;
      }

      upsertCloudProfile(profile);
      scheduleProfilesSave();

      sendApiJson(res, 200, {
        ok: true,
        recoveryCode: profile.recoveryCode,
        profile: withMmr(profile),
        mmr: getMmr(profile.id),
      });
      return;
    }

    sendApiJson(res, 405, { ok: false, error: 'Method Not Allowed' });
    return;
  }

  if (urlPath === '/api/leaderboard') {
    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
      });
      res.end();
      return;
    }

    if (method === 'GET') {
      let sortBy = 'points';
      try {
        const q = new URL(req.url || '/api/leaderboard', 'http://localhost').searchParams;
        if (q.get('sort') === 'mmr') sortBy = 'mmr';
      } catch {
        // ignore bad query, default sort
      }
      let entries;
      if (sortBy === 'mmr') {
        entries = getSortedLeaderboardEntries()
          .map(withMmr)
          .sort((a, b) => (b.mmr - a.mmr) || (b.rankPoints - a.rankPoints))
          .slice(0, LEADERBOARD_TOP_LIMIT)
          .map((e, idx) => ({ ...e, rank: idx + 1 }));
      } else {
        entries = getTopLeaderboard(LEADERBOARD_TOP_LIMIT).map(withMmr);
      }
      sendApiJson(res, 200, {
        ok: true,
        sort: sortBy,
        entries,
        total: leaderboard.size,
        updatedAt: Date.now(),
      });
      return;
    }

    if (method === 'POST') {
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        sendApiJson(res, err.statusCode || 400, { ok: false, error: err.message || 'Bad Request' });
        return;
      }

      const entry = normalizeLeaderboardEntry(
        { ...body, isSeed: false, updatedAt: Date.now() },
        { isSeed: false }
      );
      if (!entry) {
        sendApiJson(res, 400, {
          ok: false,
          error: 'Invalid leaderboard payload: valid id (>=3 chars) and name are required.',
        });
        return;
      }

      leaderboard.set(entry.id, entry);
      trimLeaderboard();
      scheduleLeaderboardSave();

      const sorted = getSortedLeaderboardEntries();
      const rankIdx = sorted.findIndex((e) => e.id === entry.id);
      const topEntries = sorted.slice(0, LEADERBOARD_TOP_LIMIT).map((e, idx) => ({
        ...withMmr(e),
        rank: idx + 1,
      }));

      sendApiJson(res, 200, {
        ok: true,
        entry: { ...withMmr(entry), rank: rankIdx >= 0 ? rankIdx + 1 : null },
        rank: rankIdx >= 0 ? rankIdx + 1 : null,
        entries: topEntries,
        total: leaderboard.size,
        updatedAt: Date.now(),
      });
      return;
    }

    sendApiJson(res, 405, { ok: false, error: 'Method Not Allowed' });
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
  let fellBackToIndex = false;
  const isWellKnown = urlPath.startsWith('/.well-known/');

  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const isFile = (fp) => {
    try {
      return fs.statSync(fp).isFile();
    } catch {
      return false;
    }
  };

  if (!isFile(filePath)) {
    // Pretty URLs: /privacy -> /privacy.html, /terms -> /terms.html, /dir/ -> /dir/index.html
    const htmlCandidate = `${filePath.replace(/[\\/]+$/, '')}.html`;
    const indexCandidate = path.join(filePath, 'index.html');
    if (!path.extname(filePath) && isFile(htmlCandidate)) {
      filePath = htmlCandidate;
    } else if (isFile(indexCandidate)) {
      filePath = indexCandidate;
    } else if (isWellKnown || urlPath.startsWith('/api/') || urlPath.startsWith('/assets/')) {
      // Never SPA-fallback for Digital Asset Links / API / hashed assets (TWA verification needs real 404s)
      if (urlPath.startsWith('/api/')) {
        sendApiJson(res, 404, { ok: false, error: 'Not Found' });
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end('Not Found');
      }
      return;
    } else {
      filePath = path.join(DIST_DIR, 'index.html');
      fellBackToIndex = true;
    }
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const isNoCachePwa =
    urlPath === '/manifest.json' ||
    urlPath === '/manifest.webmanifest' ||
    urlPath === '/sw.js';
  const isAsset =
    !fellBackToIndex &&
    !isNoCachePwa &&
    (urlPath.startsWith('/assets/') ||
      urlPath.startsWith('/art/') ||
      urlPath.startsWith('/audio/') ||
      urlPath.startsWith('/icons/') ||
      (urlPath.startsWith('/models/') && (ext === '.glb' || ext === '.gltf')));
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  };
  if (isWellKnown) {
    headers['Access-Control-Allow-Origin'] = '*';
    headers['Cache-Control'] = 'public, max-age=300';
  }
  res.writeHead(200, headers);
  if (method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
});

// =========================================================================
// MULTIPLAYER WEBSOCKET SERVER (/ws)
// =========================================================================
const VALID_STAGES = new Set(['colosseum', 'rooftop', 'magma', 'dojo', 'harbor', 'station']);
const VALID_MODES = new Set(['ffa', '1v1', '2v2']);
const VALID_BOT_DIFFS = new Set(['easy', 'normal', 'hard']);
const VALID_STYLES = new Set(['fighter', 'spy', 'esper', 'armor']);
const VALID_ACCESSORIES = new Set([
  'blaze', 'katana', 'cannon', 'wings', 'frost', 'giant', 'shadow', 'dragon',
  'chidori', 'rasengan', 'bunshin', 'repulsor', 'batarang', 'heatvision',
  'scythe', 'boots',
]);
const VALID_PALETTES = new Set([
  'crimson', 'cobalt', 'emerald', 'amber',
  'shinobi', 'pirate', 'saiyan', 'onepunch', 'reaper', 'slayer', 'sakura', 'goldking',
  'ironmech', 'nightbat', 'solarknight', 'spiderred', 'lightningclan', 'cursedeyes', 'surveyblade', 'cyberpunk',
  'valkyrie', 'vikingking', 'scythelord', 'kitsuneblade',
]);
const BOT_ROSTER = [
  { name: 'BOT Brynn', style: 'fighter', accessory: 'wings', palette: 'valkyrie' },
  { name: 'BOT Bodvar', style: 'armor', accessory: 'giant', palette: 'vikingking' },
  { name: 'BOT Mordex', style: 'spy', accessory: 'scythe', palette: 'scythelord' },
  { name: 'BOT Yumiko', style: 'esper', accessory: 'boots', palette: 'kitsuneblade' },
  { name: 'BOT Stark', style: 'armor', accessory: 'repulsor', palette: 'ironmech' },
  { name: 'BOT Sasuke', style: 'spy', accessory: 'chidori', palette: 'lightningclan' },
  { name: 'BOT Bruce', style: 'spy', accessory: 'batarang', palette: 'nightbat' },
  { name: 'BOT Clark', style: 'armor', accessory: 'heatvision', palette: 'solarknight' },
  { name: 'BOT Gojo', style: 'esper', accessory: 'rasengan', palette: 'cursedeyes' },
  { name: 'BOT Peter', style: 'spy', accessory: 'bunshin', palette: 'spiderred' },
  { name: 'BOT Levi', style: 'spy', accessory: 'katana', palette: 'surveyblade' },
  { name: 'BOT V', style: 'esper', accessory: 'cannon', palette: 'cyberpunk' },
  { name: 'BOT Naruto', style: 'fighter', accessory: 'rasengan', palette: 'shinobi' },
  { name: 'BOT Kage', style: 'spy', accessory: 'bunshin', palette: 'reaper' },
  { name: 'BOT Ryo', style: 'fighter', accessory: 'blaze', palette: 'saiyan' },
  { name: 'BOT Sora', style: 'esper', accessory: 'wings', palette: 'sakura' },
  { name: 'BOT Kai', style: 'fighter', accessory: 'dragon', palette: 'goldking' },
  { name: 'BOT Jin', style: 'armor', accessory: 'giant', palette: 'pirate' },
  { name: 'BOT Yuki', style: 'esper', accessory: 'frost', palette: 'slayer' },
  { name: 'BOT Blitz', style: 'armor', accessory: 'cannon', palette: 'onepunch' },
];
const VOICE_NOTE_MAX_BYTES = 220_000;
const VOICE_NOTE_MIN_DURATION_MS = 200;
const VOICE_NOTE_MAX_DURATION_MS = 10_000;
const VOICE_NOTE_COOLDOWN_MS = 1500;
const PRIORITY_COMBAT_EVENTS = new Set([
  'grab_suplex',
  'special_vfx',
  'ko_slowmo',
  'ko',
  'ringout',
  'bottle_shatter',
  'pickup',
  'throw',
  'amp_burst',
  'emote',
  'respawn',
]);
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_DIGITS = '23456789';
const HEARTBEAT_MS = 20_000;

/** @type {Map<string, object>} roomId -> Room */
const rooms = new Map();
/** @type {Map<string, object>} roomCode -> Room */
const roomsByCode = new Map();

let clientSeq = 0;
let quickMatchSeq = 0;

function extractPlayerOptsFromMsg(msg) {
  const src = msg && typeof msg === 'object' ? msg : {};
  const prof = src.profile && typeof src.profile === 'object' ? src.profile : null;
  const name = src.name !== undefined ? src.name : (prof?.nickname ?? prof?.name);
  const rawLoadout =
    src.loadout !== undefined
      ? src.loadout
      : (prof?.loadout ??
        (prof?.equipped && typeof prof.equipped === 'object'
          ? {
              style: prof.equipped.style,
              accessory: prof.equipped.accessory,
              palette: prof.equipped.palette,
              trail: prof.equipped.trail,
              title: prof.equipped.title ?? prof.title,
            }
          : undefined));
  return { name, loadout: rawLoadout, profileId: src.profileId ?? prof?.id };
}

function resolveProfileId(client, opts = {}) {
  const raw = opts.profileId ?? opts.profile?.id;
  const clean = raw !== undefined ? sanitizeLbId(raw) : '';
  if (clean) client.profileId = clean;
  return client.profileId || '';
}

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
    trail: typeof src.trail === 'string' ? src.trail.slice(0, 24) : 'gold',
    title: typeof src.title === 'string' ? src.title.slice(0, 32) : 'Rookie Brawler',
  };
}

function sanitizeStage(stage) {
  return VALID_STAGES.has(stage) ? stage : 'colosseum';
}

function sanitizeMode(mode) {
  return VALID_MODES.has(mode) ? mode : 'ffa';
}

function sanitizeBotDifficulty(diff, fallback = 'normal') {
  const clean = typeof diff === 'string' ? diff.trim().toLowerCase() : '';
  return VALID_BOT_DIFFS.has(clean) ? clean : fallback;
}

function maxPlayersForMode(mode) {
  return mode === '1v1' ? 2 : 4;
}

function syncRoomSeats(room) {
  room.players.forEach((p, idx) => {
    p.spawnIndex = idx;
    p.team = room.mode === '2v2' ? idx % 2 : idx;
  });
  const baseIdx = room.players.length;
  room.bots.forEach((b, bIdx) => {
    const seatIdx = baseIdx + bIdx;
    b.spawnIndex = seatIdx;
    b.team = room.mode === '2v2' ? seatIdx % 2 : seatIdx;
  });
}

function createRoomBot(room, opts = {}) {
  room.botSeq = (room.botSeq || 0) + 1;
  const id = `bot_${room.botSeq}`;

  const usedNames = new Set(room.bots.map((b) => b.name));
  const usedPalettes = new Set([
    ...room.bots.map((b) => b.palette),
    ...room.players.map((p) => p.loadout?.palette).filter(Boolean),
  ]);

  let pool = BOT_ROSTER.filter((preset) => !usedNames.has(preset.name) && !usedPalettes.has(preset.palette));
  if (pool.length === 0) {
    pool = BOT_ROSTER.filter((preset) => !usedNames.has(preset.name));
  }
  if (pool.length === 0) {
    pool = BOT_ROSTER;
  }

  const picked = pool[crypto.randomInt(pool.length)];
  const rawStyle = typeof opts.style === 'string' ? opts.style.trim().toLowerCase() : '';
  const rawAcc = typeof opts.accessory === 'string' ? opts.accessory.trim().toLowerCase() : '';
  const rawPalette = typeof opts.palette === 'string' ? opts.palette.trim().toLowerCase() : '';

  const style = VALID_STYLES.has(rawStyle) ? rawStyle : picked.style;
  const accessory = VALID_ACCESSORIES.has(rawAcc) ? rawAcc : picked.accessory;
  const palette = VALID_PALETTES.has(rawPalette) ? rawPalette : picked.palette;
  const difficulty = sanitizeBotDifficulty(opts.difficulty, room.botDifficulty || 'normal');
  const fallbackName = usedNames.has(picked.name) ? `${picked.name} #${room.botSeq}` : picked.name;
  const name = opts.name !== undefined ? sanitizeName(opts.name, fallbackName) : fallbackName;

  const seatIdx = room.players.length + room.bots.length;
  return {
    id,
    name,
    style,
    accessory,
    palette,
    difficulty,
    ready: true,
    spawnIndex: seatIdx,
    team: room.mode === '2v2' ? seatIdx % 2 : seatIdx,
  };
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

function sanitizeVoiceMimeType(raw) {
  const cleaned = String(raw ?? '').trim().slice(0, 64);
  if (/^(?:audio|video)\/[a-z0-9.+-]+(?:;\s*[a-z0-9=._+"-]+)*$/i.test(cleaned)) {
    return cleaned;
  }
  return 'audio/webm';
}

function isValidVoiceAudioPayload(audio) {
  if (typeof audio !== 'string') return false;
  const trimmed = audio.trim();
  if (!trimmed) return false;
  if (Buffer.byteLength(trimmed, 'utf8') > VOICE_NOTE_MAX_BYTES) return false;
  if (trimmed.startsWith('data:')) {
    return /^data:(?:audio|video)\/[a-z0-9.+-]+(?:;\s*[a-z0-9=._+"-]+)*;base64,[A-Za-z0-9+/]+={0,2}$/i.test(trimmed);
  }
  return /^[A-Za-z0-9+/]+={0,2}$/.test(trimmed);
}

function serializeVoicePeers(room) {
  if (!(room.voicePeers instanceof Map) || room.voicePeers.size === 0) return [];
  const peers = [];
  for (const [playerId, state] of room.voicePeers.entries()) {
    const p = room.players.find((pl) => pl.id === playerId);
    if (!p) continue;
    peers.push({
      playerId,
      id: playerId,
      name: p.name,
      muted: Boolean(state?.muted),
      speaking: Boolean(state?.speaking),
    });
  }
  return peers;
}

function serializeRoom(room) {
  const host = room.players.find((p) => p.id === room.hostId) || room.players[0];
  const bots = Array.isArray(room.bots) ? room.bots : [];
  const botDifficulty = sanitizeBotDifficulty(room.botDifficulty, 'normal');
  const displayName = room.roomName || `Room ${room.code}`;
  return {
    id: room.id,
    code: room.code,
    name: displayName,
    roomName: displayName,
    hostId: room.hostId,
    hostName: host ? host.name : 'Host',
    stage: room.stage,
    mode: room.mode,
    isPublic: room.isPublic,
    status: room.status,
    maxPlayers: room.maxPlayers,
    playersCount: room.players.length,
    botsCount: bots.length,
    botDifficulty,
    autoFillInSec: room.autoFillInSec ?? null,
    seed: room.seed,
    voicePeers: serializeVoicePeers(room),
    players: room.players.map((p, idx) => ({
      id: p.id,
      name: p.name,
      loadout: p.loadout,
      ready: p.ready,
      isHost: p.id === room.hostId,
      disconnected: Boolean(p.disconnected),
      ping: p.client?.rttMs ?? null,
      mmr: p.profileId ? getMmr(p.profileId) : null,
      spawnIndex: p.spawnIndex !== undefined ? p.spawnIndex : idx,
      team: p.team !== undefined ? p.team : (room.mode === '2v2' ? idx % 2 : idx),
    })),
    bots: bots.map((b, bIdx) => {
      const seatIdx = room.players.length + bIdx;
      return {
        id: b.id,
        name: b.name,
        style: b.style,
        accessory: b.accessory,
        palette: b.palette,
        difficulty: sanitizeBotDifficulty(b.difficulty, botDifficulty),
        ready: b.ready !== undefined ? Boolean(b.ready) : true,
        spawnIndex: b.spawnIndex !== undefined ? b.spawnIndex : seatIdx,
        team: b.team !== undefined ? b.team : (room.mode === '2v2' ? seatIdx % 2 : seatIdx),
      };
    }),
  };
}

function serializeRoomSummary(room) {
  const host = room.players.find((p) => p.id === room.hostId) || room.players[0];
  const botsCount = Array.isArray(room.bots) ? room.bots.length : 0;
  const displayName = room.roomName || `Room ${room.code}`;
  return {
    id: room.id,
    code: room.code,
    name: displayName,
    roomName: displayName,
    hostName: host ? host.name : 'Host',
    stage: room.stage,
    mode: room.mode,
    playersCount: room.players.length,
    botsCount,
    maxPlayers: room.maxPlayers,
    autoFillInSec: room.autoFillInSec ?? null,
    status: room.status,
  };
}

function createRoomForClient(client, opts = {}) {
  leaveCurrentRoom(client, false);

  const mode = sanitizeMode(opts.mode);
  const stage = sanitizeStage(opts.stage);
  const isPublic = opts.isPublic !== undefined ? Boolean(opts.isPublic) : true;
  const botDifficulty = sanitizeBotDifficulty(opts.botDifficulty, 'normal');
  const code = generateRoomCode();
  const id = generateRoomId();
  const roomName = opts.roomName ? sanitizeLbText(opts.roomName, 36, '') : '';
  const autoFillInSec =
    opts.autoFillInSec !== undefined && opts.autoFillInSec !== null && Number.isFinite(Number(opts.autoFillInSec))
      ? Math.max(0, Math.floor(Number(opts.autoFillInSec)))
      : null;

  const player = {
    id: client.playerId,
    ws: client.ws,
    client,
    profileId: resolveProfileId(client, opts),
    disconnected: false,
    name: sanitizeName(opts.name, `Fighter ${client.playerId.slice(-3).toUpperCase()}`),
    loadout: sanitizeLoadout(opts.loadout),
    ready: false,
    spawnIndex: 0,
    team: 0,
  };

  const room = {
    id,
    code,
    roomName,
    hostId: client.playerId,
    stage,
    mode,
    isPublic,
    botDifficulty,
    autoFillInSec,
    status: 'waiting',
    maxPlayers: maxPlayersForMode(mode),
    seed: 0,
    createdAt: Date.now(),
    botSeq: 0,
    players: [player],
    bots: [],
    voicePeers: new Map(),
  };

  const initialBots = Math.max(0, Math.min(Math.floor(Number(opts.initialBots) || 0), Math.max(0, room.maxPlayers - 1)));
  for (let i = 0; i < initialBots; i++) {
    room.bots.push(createRoomBot(room));
  }
  syncRoomSeats(room);

  rooms.set(id, room);
  roomsByCode.set(code, room);
  client.roomId = id;

  const snap = serializeRoom(room);
  const joinedPayload = {
    type: 'room_joined',
    room: snap,
    ...(opts.quickMatch ? { quickMatch: true, createdNew: true } : {}),
    ...(autoFillInSec !== null ? { autoFillInSec } : {}),
  };
  sendJson(client.ws, joinedPayload);
  broadcastRoom(room, {
    type: 'room_update',
    room: snap,
    ...(autoFillInSec !== null ? { autoFillInSec } : {}),
  });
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
      const pid = resolveProfileId(client, opts);
      if (pid) existing.profileId = pid;
      if (opts.name !== undefined) existing.name = sanitizeName(opts.name, existing.name);
      if (opts.loadout !== undefined) existing.loadout = sanitizeLoadout(opts.loadout);
      const snap = serializeRoom(room);
      sendJson(client.ws, {
        type: 'room_joined',
        room: snap,
        ...(opts.quickMatch ? { quickMatch: true, joinedExisting: true } : {}),
        ...(room.autoFillInSec !== null && room.autoFillInSec !== undefined
          ? { autoFillInSec: room.autoFillInSec }
          : {}),
      });
      broadcastRoom(room, { type: 'room_update', room: snap });
      return true;
    }
  }

  if (room.players.length >= room.maxPlayers) {
    sendJson(client.ws, { type: 'error', message: 'Room is full.' });
    return false;
  }

  leaveCurrentRoom(client, false);

  // If bots occupy remaining slots, displace the last bot so a joining human takes the seat
  while (room.bots.length > 0 && room.players.length + room.bots.length >= room.maxPlayers) {
    room.bots.pop();
  }

  const idx = room.players.length;
  const player = {
    id: client.playerId,
    ws: client.ws,
    client,
    profileId: resolveProfileId(client, opts),
    disconnected: false,
    name: sanitizeName(opts.name, `Fighter ${client.playerId.slice(-3).toUpperCase()}`),
    loadout: sanitizeLoadout(opts.loadout),
    ready: false,
    spawnIndex: idx,
    team: room.mode === '2v2' ? idx % 2 : idx,
  };

  room.players.push(player);
  syncRoomSeats(room);
  client.roomId = room.id;

  const snap = serializeRoom(room);
  sendJson(client.ws, {
    type: 'room_joined',
    room: snap,
    ...(opts.quickMatch ? { quickMatch: true, joinedExisting: true } : {}),
    ...(room.autoFillInSec !== null && room.autoFillInSec !== undefined
      ? { autoFillInSec: room.autoFillInSec }
      : {}),
  });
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
  if (room.status === 'playing') markMatchLeaver(room, removed.id);
  const wasInVoice = room.voicePeers instanceof Map && room.voicePeers.delete(removed.id);

  if (notifySelf) {
    sendJson(client.ws, { type: 'room_left', roomId: oldRoomId });
  }

  if (room.players.length === 0) {
    if (room.match?.finalizeTimer) clearTimeout(room.match.finalizeTimer);
    rooms.delete(room.id);
    roomsByCode.delete(room.code);
    return;
  }

  if (room.hostId === client.playerId) {
    room.hostId = (room.players.find((p) => !p.disconnected) || room.players[0]).id;
  }
  if (room.status === 'playing' && room.match && !room.match.finalized) {
    // Remaining humans may now be decisive (e.g. opponent rage-quit)
    checkMatchDecisive(room);
  }

  if (room.status === 'waiting') {
    syncRoomSeats(room);
  }

  const snap = serializeRoom(room);
  if (wasInVoice) {
    broadcastRoom(room, {
      type: 'voice_peer_left',
      playerId: removed.id,
      name: removed.name,
      voicePeers: snap.voicePeers,
      room: snap,
      ts: Date.now(),
    });
  }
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

// =========================================================================
// NETCODE HARDENING: rate limits, state/hit validation, sessions & ranked tracking
// =========================================================================
const RESUME_GRACE_MS = 20_000;
const NET_LIMITS = {
  WORLD_XZ: 3000,
  WORLD_Y_MIN: -3000,
  WORLD_Y_MAX: 4000,
  MAX_SPEED: 4000, // units/s (covers sudden-death 240% launch knockback on light styles + dash)
  SPEED_SLACK: 160, // units of tolerance per update (jitter / batching)
  MAX_HP: 400,
  MAX_RESOURCE: 300,
  MAX_LIVES: 9,
  MAX_DMG: 90, // single-hit damage cap (clamped)
  REJECT_DMG: 250, // anything above is treated as forged & dropped
  MAX_KB: 2400,
  MAX_HIT_RANGE: 900, // generous: covers beams / projectiles across the arena
  STATE_FRESH_MS: 1500,
  MAX_EVENT_BYTES: 2048,
  MAX_STATE_KEYS: 40,
  CORRECTION_COOLDOWN_MS: 250,
  ABUSE_STRIKES: 60, // dropped messages within ABUSE_WINDOW_MS before kicking
  ABUSE_WINDOW_MS: 10_000,
  RANKED_MIN_MS: Number(process.env.RANKED_MIN_MS) || 20_000,
};
// token-bucket rates: [refill per second, burst]
const RATE_LIMITS = {
  any: [90, 140],
  state: [40, 60],
  hit: [16, 24],
  event: [24, 40],
  chat: [2, 5],
  lobby: [8, 16],
  ping: [4, 8],
  signal: [40, 80],
};
const LOBBY_TYPES = new Set([
  'list_rooms', 'create_room', 'join_room', 'quick_match', 'update_loadout', 'toggle_ready',
  'update_room_settings', 'add_bot', 'remove_bot', 'set_bot_diff', 'start_match', 'leave_room',
  'return_waiting', 'resume', 'match_result',
]);

/** @type {Map<string, {token: string, client: object, timer: any}>} playerId -> session */
const sessions = new Map();

function takeToken(client, kind) {
  const [rate, burst] = RATE_LIMITS[kind] || RATE_LIMITS.any;
  if (!client.buckets) client.buckets = {};
  const now = Date.now();
  let b = client.buckets[kind];
  if (!b) {
    b = { tokens: burst, last: now };
    client.buckets[kind] = b;
  }
  b.tokens = Math.min(burst, b.tokens + ((now - b.last) / 1000) * rate);
  b.last = now;
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
}

function rateKindFor(type) {
  if (type === 'p_state') return 'state';
  if (type === 'p_hit') return 'hit';
  if (type === 'p_event') return 'event';
  if (type === 'chat' || type === 'voice_note') return 'chat';
  if (type === 'ping') return 'ping';
  if (type.startsWith('rtc_') || type.startsWith('voice_')) return 'signal';
  if (LOBBY_TYPES.has(type)) return 'lobby';
  return 'any';
}

/** Returns false (and records a strike) when the message must be dropped. */
function allowMessage(client, type) {
  const okAny = takeToken(client, 'any');
  const okKind = okAny && takeToken(client, rateKindFor(type));
  if (okAny && okKind) return true;
  const now = Date.now();
  if (now - (client.strikeWindowStart || 0) > NET_LIMITS.ABUSE_WINDOW_MS) {
    client.strikeWindowStart = now;
    client.strikes = 0;
  }
  client.strikes = (client.strikes || 0) + 1;
  if (client.strikes === 1 || client.strikes % 20 === 0) {
    sendJson(client.ws, { type: 'rate_limited', kind: rateKindFor(type), msgType: type, serverTime: now });
  }
  if (client.strikes > NET_LIMITS.ABUSE_STRIKES) {
    try {
      client.ws.close(4008, 'Rate limit exceeded');
    } catch {
      // ignore
    }
  }
  return false;
}

function finiteOr(val, fallback) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function clampNum(val, min, max, fallback) {
  const n = finiteOr(val, fallback);
  return Math.max(min, Math.min(max, n));
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Validate & clamp an incoming p_state payload. Applies a server-side speed check against the
 * last accepted position; impossible moves are clamped and the sender gets a `p_correct`.
 * @returns {{ data: object, corrected: boolean } | null}
 */
function validateNetState(client, room, raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const now = Date.now();
  const prev = client.netState || null;
  const L = NET_LIMITS;

  // Pass through unknown primitive fields (forward compatible), drop nested objects / huge strings.
  const data = {};
  let keys = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (keys >= L.MAX_STATE_KEYS) break;
    if (typeof k !== 'string' || k.length > 24) continue;
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) continue;
      data[k] = v;
    } else if (typeof v === 'boolean' || v === null) {
      data[k] = v;
    } else if (typeof v === 'string') {
      data[k] = v.slice(0, 32);
    } else {
      continue;
    }
    keys += 1;
  }

  let x = clampNum(raw.x, -L.WORLD_XZ, L.WORLD_XZ, prev?.x ?? 0);
  let y = clampNum(raw.y, L.WORLD_Y_MIN, L.WORLD_Y_MAX, prev?.y ?? 0);
  let z = clampNum(raw.z, -L.WORLD_XZ, L.WORLD_XZ, prev?.z ?? 0);
  const lives = Math.round(clampNum(raw.lives, 0, L.MAX_LIVES, prev?.lives ?? 3));
  const state = typeof raw.state === 'string' ? raw.state.slice(0, 24) : 'idle';

  let corrected = false;
  if (prev && prev.t) {
    const dt = Math.min(1, Math.max(0.016, (now - prev.t) / 1000));
    const livesChanged = lives !== prev.lives;
    const teleportAllowed =
      livesChanged ||
      client.allowTeleportUntil > now ||
      prev.y < -120 || // falling out of the ring -> respawn teleport is legit
      state === 'dead' ||
      prev.state === 'dead' ||
      state === 'respawn';
    if (!teleportAllowed) {
      const dx = x - prev.x;
      const dz = z - prev.z;
      const dy = y - prev.y;
      const horiz = Math.hypot(dx, dz);
      const maxHoriz = L.MAX_SPEED * dt + L.SPEED_SLACK;
      if (horiz > maxHoriz) {
        const s = maxHoriz / horiz;
        x = prev.x + dx * s;
        z = prev.z + dz * s;
        corrected = true;
      }
      const maxVert = L.MAX_SPEED * 1.2 * dt + L.SPEED_SLACK;
      if (Math.abs(dy) > maxVert) {
        y = prev.y + Math.sign(dy) * maxVert;
        corrected = true;
      }
    }
  }

  data.x = Math.round(x);
  data.y = Math.round(y);
  data.z = Math.round(z);
  data.facing = round2(clampNum(raw.facing, -Math.PI * 4, Math.PI * 4, prev?.facing ?? 0));
  data.state = state;
  if (raw.attackType !== undefined) data.attackType = typeof raw.attackType === 'string' ? raw.attackType.slice(0, 24) : null;
  data.attackDur = round2(clampNum(raw.attackDur, 0, 5, 0.3));
  data.hp = Math.round(clampNum(raw.hp, 0, L.MAX_HP, prev?.hp ?? 100));
  if (raw.mp !== undefined) data.mp = Math.round(clampNum(raw.mp, 0, L.MAX_RESOURCE, 0));
  if (raw.amp !== undefined) data.amp = Math.round(clampNum(raw.amp, 0, L.MAX_RESOURCE, 0));
  if (raw.ampedTimer !== undefined) data.ampedTimer = round2(clampNum(raw.ampedTimer, 0, 30, 0));
  if (raw.chargingSmash !== undefined) data.chargingSmash = round2(clampNum(raw.chargingSmash, 0, 5, 0));
  data.lives = lives;
  if (raw.onGround !== undefined) data.onGround = Boolean(raw.onGround);
  const seq = Math.floor(finiteOr(raw.seq, 0));
  if (seq > 0) data.seq = seq;

  if (corrected) {
    client.netViolations = (client.netViolations || 0) + 1;
    if (now - (client.lastCorrectionAt || 0) >= L.CORRECTION_COOLDOWN_MS) {
      client.lastCorrectionAt = now;
      sendJson(client.ws, {
        type: 'p_correct',
        reason: 'speed',
        seq: seq || null,
        x: data.x,
        y: data.y,
        z: data.z,
        serverTime: now,
      });
    }
  }

  client.netState = { x: data.x, y: data.y, z: data.z, facing: data.facing, state, lives, hp: data.hp, t: now };
  if (seq > 0) client.lastSeq = seq;
  trackMatchState(room, client.playerId, lives, now);
  return { data, corrected };
}

/** Validate a p_hit. Returns sanitized fields or { reject: reason }. */
function validateNetHit(client, room, src) {
  const L = NET_LIMITS;
  const now = Date.now();
  const targetId = typeof src.targetId === 'string' ? src.targetId.trim().slice(0, 40) : '';
  if (!targetId) return { reject: 'no_target' };
  if (targetId === client.playerId) return { reject: 'self_hit' };
  const target = room.players.find((p) => p.id === targetId);
  // Only human targets receive p_hit (bots are simulated locally on every client)
  if (!target) return { reject: 'unknown_target', silent: true };
  if (target.disconnected) return { reject: 'target_offline', silent: true };

  const atk = client.netState;
  if (atk && (atk.state === 'dead' || atk.lives <= 0)) return { reject: 'attacker_dead' };
  const tgtClient = target.client;
  const tgt = tgtClient?.netState;
  if (tgt && tgt.lives <= 0) return { reject: 'target_eliminated', silent: true };
  if (atk && tgt && now - atk.t < L.STATE_FRESH_MS && now - tgt.t < L.STATE_FRESH_MS) {
    const dist = Math.hypot(atk.x - tgt.x, atk.y - tgt.y, atk.z - tgt.z);
    if (dist > L.MAX_HIT_RANGE) return { reject: 'out_of_range' };
  }

  const rawDmg = finiteOr(src.dmg, 12);
  if (rawDmg < 0 || rawDmg > L.REJECT_DMG) return { reject: 'impossible_damage' };
  const fields = {
    targetId,
    dmg: round2(Math.min(L.MAX_DMG, rawDmg)),
    kbX: Math.round(clampNum(src.kbX, -L.MAX_KB, L.MAX_KB, 0)),
    kbZ: Math.round(clampNum(src.kbZ, -L.MAX_KB, L.MAX_KB, 0)),
    kbY: Math.round(clampNum(src.kbY, -L.MAX_KB, L.MAX_KB, 140)),
    isHeavy: Boolean(src.isHeavy),
    gb: Boolean(src.gb),
    groundBounce: Boolean(src.groundBounce),
    color: typeof src.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(src.color) ? src.color : '#fbbf24',
  };
  // Pass through extra primitive fields (forward compatibility with new skills)
  for (const [k, v] of Object.entries(src)) {
    if (k in fields || k === 'type' || k === 'fromId' || k === 'hit' || k.length > 24) continue;
    if (typeof v === 'number' && Number.isFinite(v)) fields[k] = v;
    else if (typeof v === 'boolean') fields[k] = v;
    else if (typeof v === 'string') fields[k] = v.slice(0, 32);
  }

  const stats = room.match?.stats.get(client.playerId);
  if (stats) stats.dmg += fields.dmg;
  return { fields };
}

// ---------------------------------------------------------------- ranked match tracking
function beginMatchTracking(room) {
  const stats = new Map();
  for (const p of room.players) {
    stats.set(p.id, {
      playerId: p.id,
      profileId: p.profileId || '',
      name: p.name,
      team: p.team,
      lives: null,
      dmg: 0,
      eliminatedAt: 0,
      left: false,
    });
    if (p.client) p.client.netState = null;
  }
  room.match = {
    id: `m_${crypto.randomBytes(4).toString('hex')}`,
    startedAt: Date.now(),
    stats,
    reports: new Map(),
    finalized: false,
    finalizeTimer: null,
  };
}

function trackMatchState(room, playerId, lives, now = Date.now()) {
  const m = room?.match;
  if (!m || m.finalized) return;
  const s = m.stats.get(playerId);
  if (!s) return;
  s.lives = lives;
  if (lives <= 0 && !s.eliminatedAt) s.eliminatedAt = now;
  if (lives > 0) s.eliminatedAt = 0;
  checkMatchDecisive(room);
}

function checkMatchDecisive(room) {
  const m = room?.match;
  if (!m || m.finalized) return;
  // Decisive when at most one human team is still alive
  const aliveTeams = new Set();
  for (const st of m.stats.values()) {
    if (!st.left && (st.lives === null || st.lives > 0)) aliveTeams.add(st.team);
  }
  if (m.stats.size >= 2 && aliveTeams.size <= 1) scheduleFinalize(room, 1500);
}

function markMatchLeaver(room, playerId) {
  const s = room?.match?.stats.get(playerId);
  if (!s || room.match.finalized) return;
  s.left = true;
  s.lives = 0;
  if (!s.eliminatedAt) s.eliminatedAt = Date.now();
}

function scheduleFinalize(room, delayMs) {
  const m = room.match;
  if (!m || m.finalized || m.finalizeTimer) return;
  m.finalizeTimer = setTimeout(() => {
    m.finalizeTimer = null;
    finalizeRankedMatch(room, 'auto');
  }, delayMs);
  m.finalizeTimer.unref?.();
}

function finalizeRankedMatch(room, reason = 'auto') {
  const m = room?.match;
  if (!m || m.finalized) return null;
  m.finalized = true;
  if (m.finalizeTimer) {
    clearTimeout(m.finalizeTimer);
    m.finalizeTimer = null;
  }
  const duration = Date.now() - m.startedAt;
  const list = Array.from(m.stats.values());

  // Consensus winner from client reports (tie-break only; server tracking is authoritative)
  const votes = new Map();
  for (const rep of m.reports.values()) {
    if (rep.winnerId) votes.set(rep.winnerId, (votes.get(rep.winnerId) || 0) + 1);
  }
  let consensus = null;
  for (const [id, n] of votes) {
    if (n > m.reports.size / 2) consensus = id;
  }

  list.sort((a, b) => {
    const la = a.left ? -1 : (a.lives ?? 0);
    const lb = b.left ? -1 : (b.lives ?? 0);
    const aliveA = la > 0 ? 1 : 0;
    const aliveB = lb > 0 ? 1 : 0;
    if (aliveA !== aliveB) return aliveB - aliveA;
    if (aliveA && la !== lb) return lb - la;
    if (!aliveA && a.eliminatedAt !== b.eliminatedAt) return (b.eliminatedAt || 0) - (a.eliminatedAt || 0);
    if (consensus && (a.playerId === consensus || b.playerId === consensus)) {
      return a.playerId === consensus ? -1 : 1;
    }
    return b.dmg - a.dmg;
  });

  const winningTeam = list[0]?.team;
  const placements = list.map((st, idx) => ({
    ...st,
    placement: room.mode === '2v2' ? (st.team === winningTeam ? 1 : 2) : idx + 1,
  }));

  const ranked = duration >= NET_LIMITS.RANKED_MIN_MS;
  const elo = ranked
    ? applyEloResults(
        placements.map((p) => ({ profileId: p.profileId, placement: p.placement, team: p.team })),
        room.mode === '2v2'
      )
    : [];
  const eloById = new Map(elo.map((e) => [e.profileId, e]));
  const results = placements.map((p) => {
    const e = p.profileId ? eloById.get(p.profileId) : null;
    return {
      playerId: p.playerId,
      profileId: p.profileId || null,
      name: p.name,
      team: p.team,
      placement: p.placement,
      left: p.left,
      mmrBefore: e ? e.before : null,
      mmr: e ? e.after : (p.profileId ? getMmr(p.profileId) : null),
      mmrDelta: e ? e.delta : 0,
    };
  });
  const payload = {
    type: 'mmr_update',
    matchId: m.id,
    rated: elo.length > 0,
    reason,
    durationMs: duration,
    results,
    serverTime: Date.now(),
  };
  broadcastRoom(room, payload);
  return payload;
}

function sessionResumeFor(client, msg) {
  const oldId = typeof msg.playerId === 'string' ? msg.playerId.trim().slice(0, 40) : '';
  const token = typeof msg.token === 'string' ? msg.token.trim().slice(0, 64) : '';
  if (!oldId || !token || oldId === client.playerId) {
    sendJson(client.ws, { type: 'resume_failed', reason: 'bad_request' });
    return;
  }
  const sess = sessions.get(oldId);
  const a = Buffer.from(token);
  const b = Buffer.from(sess?.token || '');
  if (!sess || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    sendJson(client.ws, { type: 'resume_failed', reason: 'expired' });
    return;
  }
  const old = sess.client;
  if (old && old !== client && old.ws.readyState === WebSocket.OPEN) {
    // Old socket is still alive (e.g. duplicate tab) -> take over, closing the stale one silently
    old.cleaned = true;
    old.resumedAway = true;
    try {
      old.ws.close(4001, 'Session resumed elsewhere');
    } catch {
      // ignore
    }
  }
  if (sess.timer) {
    clearTimeout(sess.timer);
    sess.timer = null;
  }

  // Drop the temporary identity issued at welcome; adopt the old one.
  sessions.delete(client.playerId);
  client.playerId = oldId;
  client.roomId = old?.roomId || null;
  client.profileId = old?.profileId || client.profileId || '';
  client.netState = old?.netState || null;
  client.allowTeleportUntil = Date.now() + 2000;
  client.resumeToken = crypto.randomBytes(16).toString('hex');
  sessions.set(oldId, { token: client.resumeToken, client, timer: null });
  if (old) old.cleaned = true;

  const { room, player } = getClientRoomAndPlayer(client);
  if (player) {
    player.ws = client.ws;
    player.client = client;
    player.disconnected = false;
    player.disconnectedAt = 0;
  }
  const snap = room ? serializeRoom(room) : null;
  sendJson(client.ws, {
    type: 'resumed',
    playerId: oldId,
    resumeToken: client.resumeToken,
    resumeGraceMs: RESUME_GRACE_MS,
    room: snap,
    status: room?.status || null,
    lastSeq: client.lastSeq || 0,
    serverTime: Date.now(),
  });
  if (room && player) {
    broadcastRoom(room, { type: 'player_reconnected', playerId: oldId, name: player.name, room: snap }, oldId);
    broadcastRoom(room, { type: 'room_update', room: snap });
  }
}

function handleClientDisconnect(client) {
  if (client.cleaned) return;
  client.cleaned = true;
  const { room, player } = getClientRoomAndPlayer(client);
  const sess = sessions.get(client.playerId);
  if (!room || !player || !sess || sess.client !== client) {
    leaveCurrentRoom(client, false);
    if (sess && sess.client === client) sessions.delete(client.playerId);
    return;
  }
  // Keep the seat warm for RESUME_GRACE_MS so flaky mobile networks can resume the session.
  player.disconnected = true;
  player.disconnectedAt = Date.now();
  if (room.hostId === player.id) {
    const nextHost = room.players.find((p) => !p.disconnected);
    if (nextHost) room.hostId = nextHost.id;
  }
  const snap = serializeRoom(room);
  broadcastRoom(room, {
    type: 'player_disconnected',
    playerId: player.id,
    name: player.name,
    graceMs: RESUME_GRACE_MS,
    room: snap,
  });
  broadcastRoom(room, { type: 'room_update', room: snap });
  sess.timer = setTimeout(() => {
    const cur = sessions.get(client.playerId);
    if (cur !== sess || cur.client !== client) return;
    sessions.delete(client.playerId);
    leaveCurrentRoom(client, false);
  }, RESUME_GRACE_MS);
  sess.timer.unref?.();
}

function handleMessage(client, msg) {
  if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;
  if (msg.type.length > 40) return;
  if (!allowMessage(client, msg.type)) return;

  switch (msg.type) {
    case 'ping': {
      const rtt = Number(msg.rtt);
      if (Number.isFinite(rtt) && rtt >= 0 && rtt < 10_000) {
        client.rttMs = Math.round(client.rttMs ? client.rttMs * 0.7 + rtt * 0.3 : rtt);
      }
      sendJson(client.ws, {
        type: 'pong',
        t: msg.t ?? Date.now(),
        serverTime: Date.now(),
        rtt: client.rttMs ?? null,
        lastSeq: client.lastSeq || 0,
      });
      return;
    }

    case 'resume': {
      sessionResumeFor(client, msg);
      return;
    }

    case 'match_result': {
      const { room, player } = getClientRoomAndPlayer(client);
      if (!room || !player || !room.match || room.match.finalized) return;
      const winnerId = typeof msg.winnerId === 'string' ? msg.winnerId.slice(0, 40) : '';
      room.match.reports.set(client.playerId, {
        winnerId: room.match.stats.has(winnerId) ? winnerId : '',
        winnerTeam: Number.isFinite(Number(msg.winnerTeam)) ? Number(msg.winnerTeam) : null,
        at: Date.now(),
      });
      const connected = room.players.filter((p) => !p.disconnected).length;
      if (room.match.reports.size >= connected) {
        finalizeRankedMatch(room, 'reports');
      } else {
        scheduleFinalize(room, 4000);
      }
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
      const playerOpts = extractPlayerOptsFromMsg(msg);
      const wantedMode = msg.mode ? sanitizeMode(msg.mode) : null;
      const wantedStage = msg.stage ? sanitizeStage(msg.stage) : null;

      let exactMatch = null;
      let modeMatch = null;
      let anyMatch = null;

      for (const room of rooms.values()) {
        if (!room.isPublic || room.status !== 'waiting') continue;
        const totalOccupants = room.players.length + room.bots.length;
        if (totalOccupants >= Math.min(4, room.maxPlayers)) continue;
        if (room.players.length >= room.maxPlayers) continue;
        if (room.id === client.roomId) continue;

        if (!anyMatch || room.players.length > anyMatch.players.length) {
          anyMatch = room;
        }
        if (wantedMode && room.mode === wantedMode) {
          if (!modeMatch || room.players.length > modeMatch.players.length) {
            modeMatch = room;
          }
          if (wantedStage && room.stage === wantedStage) {
            if (!exactMatch || room.players.length > exactMatch.players.length) {
              exactMatch = room;
            }
          }
        }
      }

      const target = exactMatch || modeMatch || (!wantedMode ? anyMatch : null);
      if (target) {
        joinRoomForClient(client, target, {
          ...playerOpts,
          quickMatch: true,
        });
      } else {
        quickMatchSeq += 1;
        createRoomForClient(client, {
          ...playerOpts,
          roomName: `Arena Cepat #${quickMatchSeq}`,
          stage: wantedStage || 'colosseum',
          mode: wantedMode || 'ffa',
          isPublic: true,
          initialBots: 1,
          autoFillInSec: 12,
          quickMatch: true,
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
        if (room.players.length + room.bots.length > nextMax) {
          room.bots.length = Math.max(0, nextMax - room.players.length);
        }
        syncRoomSeats(room);
      }
      if (msg.stage !== undefined) {
        room.stage = sanitizeStage(msg.stage);
      }
      if (msg.isPublic !== undefined) {
        room.isPublic = Boolean(msg.isPublic);
      }
      if (msg.botDifficulty !== undefined) {
        const nextDiff = sanitizeBotDifficulty(msg.botDifficulty, room.botDifficulty);
        room.botDifficulty = nextDiff;
        room.bots.forEach((b) => {
          b.difficulty = nextDiff;
        });
      }

      broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
      return;
    }

    case 'add_bot': {
      const { room } = getClientRoomAndPlayer(client);
      if (!room) {
        sendJson(client.ws, { type: 'error', message: 'Not in a room.' });
        return;
      }
      if (room.hostId !== client.playerId) {
        sendJson(client.ws, { type: 'error', message: 'Only the host can add bots.' });
        return;
      }
      if (room.status !== 'waiting') {
        sendJson(client.ws, { type: 'error', message: 'Cannot add bots during a match.' });
        return;
      }
      if (room.players.length + room.bots.length >= room.maxPlayers) {
        sendJson(client.ws, { type: 'error', message: 'Room is full.' });
        return;
      }

      const bot = createRoomBot(room, msg);
      room.bots.push(bot);
      syncRoomSeats(room);
      broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
      return;
    }

    case 'remove_bot': {
      const { room } = getClientRoomAndPlayer(client);
      if (!room) {
        sendJson(client.ws, { type: 'error', message: 'Not in a room.' });
        return;
      }
      if (room.hostId !== client.playerId) {
        sendJson(client.ws, { type: 'error', message: 'Only the host can remove bots.' });
        return;
      }
      if (room.status !== 'waiting') {
        sendJson(client.ws, { type: 'error', message: 'Cannot remove bots during a match.' });
        return;
      }

      if (room.bots.length > 0) {
        const targetId = typeof msg.botId === 'string' && msg.botId.trim()
          ? msg.botId.trim()
          : (typeof msg.id === 'string' && msg.id.trim() ? msg.id.trim() : '');
        if (targetId) {
          const idx = room.bots.findIndex((b) => b.id === targetId);
          if (idx !== -1) room.bots.splice(idx, 1);
        } else {
          room.bots.pop();
        }
        syncRoomSeats(room);
      }

      broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
      return;
    }

    case 'set_bot_diff': {
      const { room } = getClientRoomAndPlayer(client);
      if (!room) {
        sendJson(client.ws, { type: 'error', message: 'Not in a room.' });
        return;
      }
      if (room.hostId !== client.playerId) {
        sendJson(client.ws, { type: 'error', message: 'Only the host can change bot difficulty.' });
        return;
      }
      if (room.status !== 'waiting') {
        sendJson(client.ws, { type: 'error', message: 'Cannot change bot difficulty during a match.' });
        return;
      }

      const rawDiff = msg.difficulty !== undefined ? msg.difficulty : msg.botDifficulty;
      const nextDiff = sanitizeBotDifficulty(rawDiff, room.botDifficulty);
      room.botDifficulty = nextDiff;
      room.bots.forEach((b) => {
        b.difficulty = nextDiff;
      });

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

    // -----------------------------------------------------------------------
    // ROOM VOICE NOTE RELAY & WEBRTC VOICE CALL SIGNALING
    // -----------------------------------------------------------------------
    case 'voice_note': {
      const { room, player } = getClientRoomAndPlayer(client);
      if (!room || !player) {
        sendJson(client.ws, { type: 'error', message: 'Not in a room.' });
        return;
      }

      const now = Date.now();
      if (now - (client.lastVoiceNoteAt || 0) < VOICE_NOTE_COOLDOWN_MS) {
        sendJson(client.ws, { type: 'error', message: 'Voice note rate limit exceeded. Please wait a moment.' });
        return;
      }

      const audio = typeof msg.audio === 'string' ? msg.audio.trim() : '';
      if (!isValidVoiceAudioPayload(audio)) {
        sendJson(client.ws, {
          type: 'error',
          message: `Invalid voice note audio (must be valid base64/data-url <= ${VOICE_NOTE_MAX_BYTES} bytes).`,
        });
        return;
      }

      const durationMs = Number(msg.durationMs);
      if (
        !Number.isFinite(durationMs) ||
        durationMs < VOICE_NOTE_MIN_DURATION_MS ||
        durationMs > VOICE_NOTE_MAX_DURATION_MS
      ) {
        sendJson(client.ws, {
          type: 'error',
          message: `Invalid voice note duration (must be ${VOICE_NOTE_MIN_DURATION_MS}..${VOICE_NOTE_MAX_DURATION_MS} ms).`,
        });
        return;
      }

      const mimeType = sanitizeVoiceMimeType(msg.mimeType);
      client.lastVoiceNoteAt = now;

      broadcastRoom(room, {
        type: 'voice_note',
        fromId: client.playerId,
        fromName: player.name,
        audio,
        mimeType,
        durationMs: Math.round(durationMs),
        ts: now,
      });
      return;
    }

    case 'voice_join': {
      const { room, player } = getClientRoomAndPlayer(client);
      if (!room || !player) {
        sendJson(client.ws, { type: 'error', message: 'Not in a room.' });
        return;
      }

      if (!(room.voicePeers instanceof Map)) {
        room.voicePeers = new Map();
      }
      const muted = Boolean(msg.muted);
      const speaking = muted ? false : Boolean(msg.speaking);
      room.voicePeers.set(client.playerId, { muted, speaking });

      const snap = serializeRoom(room);
      broadcastRoom(room, {
        type: 'voice_peer_joined',
        playerId: client.playerId,
        name: player.name,
        muted,
        speaking,
        voicePeers: snap.voicePeers,
        room: snap,
        ts: Date.now(),
      });
      broadcastRoom(room, { type: 'room_update', room: snap });
      return;
    }

    case 'voice_leave': {
      const { room, player } = getClientRoomAndPlayer(client);
      if (!room || !player) return;

      if (!(room.voicePeers instanceof Map)) {
        room.voicePeers = new Map();
      }
      const hadPeer = room.voicePeers.delete(client.playerId);
      if (!hadPeer) return;

      const snap = serializeRoom(room);
      broadcastRoom(room, {
        type: 'voice_peer_left',
        playerId: client.playerId,
        name: player.name,
        voicePeers: snap.voicePeers,
        room: snap,
        ts: Date.now(),
      });
      broadcastRoom(room, { type: 'room_update', room: snap });
      return;
    }

    case 'voice_state': {
      const { room, player } = getClientRoomAndPlayer(client);
      if (!room || !player) return;

      if (!(room.voicePeers instanceof Map)) return;
      const prev = room.voicePeers.get(client.playerId);
      if (!prev) return;

      const muted = msg.muted !== undefined ? Boolean(msg.muted) : prev.muted;
      const speaking = muted ? false : (msg.speaking !== undefined ? Boolean(msg.speaking) : prev.speaking);
      room.voicePeers.set(client.playerId, { muted, speaking });

      const snap = serializeRoom(room);
      broadcastRoom(room, {
        type: 'voice_state',
        playerId: client.playerId,
        name: player.name,
        muted,
        speaking,
        voicePeers: snap.voicePeers,
        ts: Date.now(),
      });
      return;
    }

    case 'rtc_offer':
    case 'rtc_answer':
    case 'rtc_ice': {
      const { room, player } = getClientRoomAndPlayer(client);
      if (!room || !player) {
        sendJson(client.ws, { type: 'error', message: 'Not in a room.' });
        return;
      }

      const targetId = typeof msg.targetId === 'string' ? msg.targetId.trim() : '';
      if (!targetId || targetId === client.playerId) return;

      const target = room.players.find((p) => p.id === targetId);
      if (!target) {
        sendJson(client.ws, { type: 'error', message: 'RTC target player is not in this room.' });
        return;
      }

      const { type: signalType, targetId: _tid, fromId: _fid, fromName: _fn, ...rest } = msg;
      const payload = rest.payload !== undefined
        ? rest.payload
        : (rest.sdp !== undefined ? rest.sdp : (rest.candidate !== undefined ? rest.candidate : rest));

      sendJson(target.ws, {
        ...rest,
        type: signalType,
        fromId: client.playerId,
        fromName: player.name,
        targetId,
        payload,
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
      syncRoomSeats(room);
      beginMatchTracking(room);

      const fillBots = msg.fillBots !== undefined ? Boolean(msg.fillBots) : true;
      const snap = serializeRoom(room);
      broadcastRoom(room, {
        type: 'match_start',
        room: snap,
        bots: snap.bots,
        botDifficulty: room.botDifficulty,
        fillBots,
        seed: room.seed,
        matchId: room.match?.id,
        serverTime: room.match?.startedAt || Date.now(),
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
        if (room.match && !room.match.finalized) finalizeRankedMatch(room, 'return_waiting');
        room.status = 'waiting';
        room.players.forEach((p) => {
          p.ready = false;
        });
        syncRoomSeats(room);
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

      let raw = msg.data;
      if (!raw || typeof raw !== 'object') {
        const { type: _t, ...rest } = msg;
        raw = rest;
      }
      const checked = validateNetState(client, room, raw);
      if (!checked) return;

      broadcastRoom(
        room,
        {
          type: 'p_state',
          playerId: client.playerId,
          data: checked.data,
          ts: Date.now(),
          seq: checked.data.seq ?? null,
          ping: client.rttMs ?? null,
        },
        client.playerId
      );
      return;
    }

    case 'p_hit': {
      const room = client.roomId ? rooms.get(client.roomId) : null;
      if (!room || room.status !== 'playing' || room.players.length < 2) return;

      const src = msg.hit && typeof msg.hit === 'object' ? msg.hit : msg;
      const verdict = validateNetHit(client, room, src);
      if (verdict.reject) {
        client.rejectedHits = (client.rejectedHits || 0) + 1;
        if (!verdict.silent) {
          sendJson(client.ws, { type: 'p_hit_rejected', reason: verdict.reject, targetId: src.targetId ?? null });
        }
        return;
      }
      // Relay to the room (only the victim's client applies it; others use it for VFX parity)
      broadcastRoom(
        room,
        { ...verdict.fields, type: 'p_hit', fromId: client.playerId, ts: Date.now() },
        client.playerId
      );
      return;
    }

    case 'p_event': {
      const room = client.roomId ? rooms.get(client.roomId) : null;
      if (!room || room.status !== 'playing' || room.players.length < 2) return;

      let rawSize = 0;
      try {
        rawSize = JSON.stringify(msg).length;
      } catch {
        return;
      }
      if (rawSize > NET_LIMITS.MAX_EVENT_BYTES) return;
      const { type: _t, fromId: _f, playerId: _p, ...fields } = msg;
      // `event` may be a string name or a structured object `{ type: 'special_vfx', ... }`
      const rawEvent =
        fields.event && typeof fields.event === 'object'
          ? fields.event.type ?? fields.event.event
          : (fields.event ?? fields.kind ?? fields.name);
      const eventName = typeof rawEvent === 'string'
        ? sanitizeLbSlug(rawEvent, 40, '')
        : '';
      if (eventName === 'respawn') client.allowTeleportUntil = Date.now() + 1500;
      const payload = {
        ...fields,
        type: 'p_event',
        fromId: client.playerId,
        playerId: client.playerId,
        ts: Date.now(),
      };
      if (eventName) {
        if (typeof payload.event !== 'object' || payload.event === null) payload.event = eventName;
        payload.eventName = eventName;
        if (PRIORITY_COMBAT_EVENTS.has(eventName)) {
          payload.priority = true;
        }
      }
      broadcastRoom(room, payload, client.playerId);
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
  maxPayload: 320 * 1024,
});

wss.on('connection', (ws) => {
  const client = {
    playerId: generatePlayerId(),
    ws,
    roomId: null,
    cleaned: false,
    lastVoiceNoteAt: 0,
    profileId: '',
    resumeToken: crypto.randomBytes(16).toString('hex'),
    rttMs: null,
    netState: null,
    lastSeq: 0,
    allowTeleportUntil: 0,
    buckets: {},
  };
  sessions.set(client.playerId, { token: client.resumeToken, client, timer: null });

  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  sendJson(ws, {
    type: 'welcome',
    playerId: client.playerId,
    serverTime: Date.now(),
    resumeToken: client.resumeToken,
    resumeGraceMs: RESUME_GRACE_MS,
    protocol: 2,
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
    if (client.resumedAway) return;
    handleClientDisconnect(client);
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
