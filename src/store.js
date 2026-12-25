// =========================================================================
// BRAWLKUY / GETAMPED V2 — SHOP, PROFILE, COSMETICS & PROGRESSION STORE
// Persisted in localStorage (`brawlkuy_profile_v1`) with safe fallback.
// =========================================================================

const STORAGE_KEY = 'brawlkuy_profile_v1';

// In-memory fallback when localStorage is unavailable (SSR / private mode / Node check)
let memoryFallback = null;

function safeReadStorage(key) {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch (_) {}
  return memoryFallback;
}

function safeWriteStorage(key, value) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
      return true;
    }
  } catch (_) {}
  memoryFallback = value;
  return false;
}

function getTodayDateString() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function generatePlayerId() {
  let hex = '';
  try {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const bytes = new Uint8Array(4);
      crypto.getRandomValues(bytes);
      hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    }
  } catch (_) {}
  if (!hex) {
    hex = Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0').toUpperCase();
  }
  return `BK-${hex}`;
}

function createDailyQuests(dateStr = getTodayDateString()) {
  return {
    date: dateStr,
    quests: [
      { id: 'play2', title: 'Main 2 Match', target: 2, progress: 0, reward: 150, claimed: false },
      { id: 'ko3',   title: 'Cetak 3 KO', target: 3, progress: 0, reward: 200, claimed: false },
      { id: 'ro1',   title: '1× Ring-Out Musuh', target: 1, progress: 0, reward: 250, claimed: false }
    ]
  };
}

import { ANIME_SKINS } from './skins.js';

// =========================================================================
// EXCLUSIVE SHOP PALETTES (All non-starter Anime-inspired skins!)
// =========================================================================
export const EXTRA_PALETTES = ANIME_SKINS.filter((s) => !s.starter);

// =========================================================================
// HIT TRAILS / SLASH VFX
// =========================================================================
export const TRAILS = {
  gold: {
    id: 'gold',
    name: 'Classic Gold',
    color: '#fbbf24',
    glow: '#fde047',
    core: '#ffffff',
    desc: 'Kilau tebasan emas klasik arena.',
    rarity: 'common'
  },
  cyber: {
    id: 'cyber',
    name: 'Cyber Cyan',
    color: '#38bdf8',
    glow: '#06b6d4',
    core: '#e0f2fe',
    desc: 'Jejak slash neon siber biru elektrik.',
    rarity: 'rare'
  },
  inferno: {
    id: 'inferno',
    name: 'Inferno Crimson',
    color: '#ff5722',
    glow: '#ef4444',
    core: '#fef08a',
    desc: 'Kobaran api membara di setiap hantaman.',
    rarity: 'rare'
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Slash',
    color: '#f472b6',
    glow: '#ec4899',
    core: '#fdf2f8',
    desc: 'Tebasan kelopak sakura dengan kilau pink.',
    rarity: 'epic'
  },
  lightning: {
    id: 'lightning',
    name: 'Volt Gold',
    color: '#fde047',
    glow: '#f59e0b',
    core: '#ffffff',
    desc: 'Sambaran petir emas bertegangan tinggi.',
    rarity: 'legendary'
  }
};

// =========================================================================
// SHOP CATALOG (Organized by category)
// =========================================================================
export const SHOP_CATEGORIES = [
  { id: 'featured',    label: 'Featured',    icon: '' },
  { id: 'skins',       label: 'Anime Skins', icon: '' },
  { id: 'accessories', label: 'Aksesoris',   icon: '' },
  { id: 'trails',      label: 'Slash VFX',   icon: '' },
  { id: 'titles',      label: 'Title',       icon: '' },
  { id: 'bundles',     label: 'Bundles',     icon: '' }
];

const SHOP_SKINS = ANIME_SKINS.filter((s) => !s.starter).map((s) => ({
  id: 'skin_' + s.id,
  kind: 'palette',
  grantKind: 'palette',
  grantId: s.id,
  targetId: s.id,
  category: 'skins',
  featured: ['shinobi', 'pirate', 'saiyan', 'onepunch', 'goldking'].includes(s.id),
  name: s.name,
  desc: s.desc,
  rarity: s.rarity || 'Epic',
  currency: s.currency || 'coins',
  price: s.price || 300,
  badge: s.rarity === 'Legendary' ? 'LEGEND' : 'ANIME',
  previewColor: s.main,
  preview: { main: s.main, sub: s.sub, trim: s.trim }
}));

const SHOP_ACCESSORIES = [
  // ── 4 NEW UNLOCKABLE GETAMPED ACCESSORIES ───────────────────────────────
  {
    id: 'acc_frost',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'frost',
    targetId: 'frost',
    category: 'accessories',
    featured: true,
    name: 'Frost Gauntlets',
    desc: 'Skill Blizzard Nova: ledakan es kristal AoE yang membekukan & melempar musuh!',
    rarity: 'Epic',
    currency: 'coins',
    price: 400,
    badge: 'NEW',
    icon: '❄️',
    previewColor: '#38bdf8',
    preview: { color: '#38bdf8', accent: '#bae6fd', icon: '❄️' }
  },
  {
    id: 'acc_giant',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'giant',
    targetId: 'giant',
    category: 'accessories',
    featured: true,
    name: 'Giant Crusher',
    desc: 'Skill Seismic Slam: hantaman raksasa dengan gelombang kejut super knockback!',
    rarity: 'Epic',
    currency: 'coins',
    price: 450,
    badge: 'POWER',
    icon: '🔨',
    previewColor: '#f97316',
    preview: { color: '#f97316', accent: '#fed7aa', icon: '🔨' }
  },
  {
    id: 'acc_shadow',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'shadow',
    targetId: 'shadow',
    category: 'accessories',
    featured: true,
    name: 'Shadow Claws',
    desc: 'Skill Phantom Blink: teleportasi bayangan & kombo cakar gelap mematikan!',
    rarity: 'Epic',
    currency: 'coins',
    price: 500,
    badge: 'STEALTH',
    icon: '🌑',
    previewColor: '#8b5cf6',
    preview: { color: '#8b5cf6', accent: '#ddd6fe', icon: '🌑' }
  },
  {
    id: 'acc_dragon',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'dragon',
    targetId: 'dragon',
    category: 'accessories',
    featured: true,
    name: 'Dragon Fang',
    desc: 'Skill Dragon Ascent: naga api legendaris menerjang ke langit & menghancurkan lawan!',
    rarity: 'Legendary',
    currency: 'gems',
    price: 45,
    badge: 'LEGEND',
    icon: '🐉',
    previewColor: '#ef4444',
    preview: { color: '#ef4444', accent: '#facc15', icon: '🐉' }
  },

  // ── 4 STARTER ACCESSORIES (Unlocked by default) ─────────────────────────
  {
    id: 'acc_blaze',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'blaze',
    targetId: 'blaze',
    category: 'accessories',
    featured: false,
    name: 'Blaze Gauntlets',
    desc: 'Starter Gear — Inferno Cyclone spin api pendorong ring-out.',
    rarity: 'Common',
    currency: 'coins',
    price: 0,
    badge: 'STARTER',
    icon: '🔥',
    previewColor: '#ff5722',
    preview: { color: '#ff5722', accent: '#fde047', icon: '🔥' }
  },
  {
    id: 'acc_katana',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'katana',
    targetId: 'katana',
    category: 'accessories',
    featured: false,
    name: 'Volt Katana',
    desc: 'Starter Gear — Thunder Iaido dash tebasan petir menembus musuh!',
    rarity: 'Common',
    currency: 'coins',
    price: 0,
    badge: 'STARTER',
    icon: '⚡',
    previewColor: '#38bdf8',
    preview: { color: '#38bdf8', accent: '#e0f2fe', icon: '⚡' }
  },
  {
    id: 'acc_cannon',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'cannon',
    targetId: 'cannon',
    category: 'accessories',
    featured: false,
    name: 'Gravity Cannon',
    desc: 'Starter Gear — Nova Buster meriam bola plasma raksasa berdaya ledak!',
    rarity: 'Common',
    currency: 'coins',
    price: 0,
    badge: 'STARTER',
    icon: '🟣',
    previewColor: '#a855f7',
    preview: { color: '#a855f7', accent: '#f472b6', icon: '🟣' }
  },
  {
    id: 'acc_wings',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'wings',
    targetId: 'wings',
    category: 'accessories',
    featured: false,
    name: 'Wind Wings',
    desc: 'Starter Gear — Tempest Upper tornado penyelamat ring-out.',
    rarity: 'Common',
    currency: 'coins',
    price: 0,
    badge: 'STARTER',
    icon: '🪽',
    previewColor: '#10b981',
    preview: { color: '#10b981', accent: '#a7f3d0', icon: '🪽' }
  }
];

const SHOP_TRAILS = [
  {
    id: 'trail_gold',
    kind: 'trail',
    grantKind: 'trail',
    grantId: 'gold',
    targetId: 'gold',
    category: 'trails',
    featured: false,
    name: 'Classic Gold',
    desc: TRAILS.gold.desc,
    rarity: 'Common',
    currency: 'coins',
    price: 0,
    badge: 'DEFAULT',
    icon: '✨',
    previewColor: TRAILS.gold.color,
    preview: { color: TRAILS.gold.color, glow: TRAILS.gold.glow, icon: '✨' }
  },
  {
    id: 'trail_cyber',
    kind: 'trail',
    grantKind: 'trail',
    grantId: 'cyber',
    targetId: 'cyber',
    category: 'trails',
    featured: false,
    name: 'Cyber Cyan',
    desc: TRAILS.cyber.desc,
    rarity: 'Rare',
    currency: 'coins',
    price: 250,
    badge: null,
    icon: '💠',
    previewColor: TRAILS.cyber.color,
    preview: { color: TRAILS.cyber.color, glow: TRAILS.cyber.glow, icon: '💠' }
  },
  {
    id: 'trail_inferno',
    kind: 'trail',
    grantKind: 'trail',
    grantId: 'inferno',
    targetId: 'inferno',
    category: 'trails',
    featured: false,
    name: 'Inferno Crimson',
    desc: TRAILS.inferno.desc,
    rarity: 'Rare',
    currency: 'coins',
    price: 300,
    badge: null,
    icon: '🔥',
    previewColor: TRAILS.inferno.color,
    preview: { color: TRAILS.inferno.color, glow: TRAILS.inferno.glow, icon: '🔥' }
  },
  {
    id: 'trail_sakura',
    kind: 'trail',
    grantKind: 'trail',
    grantId: 'sakura',
    targetId: 'sakura',
    category: 'trails',
    featured: false,
    name: 'Sakura Slash',
    desc: TRAILS.sakura.desc,
    rarity: 'Epic',
    currency: 'coins',
    price: 350,
    badge: 'NEW',
    icon: '🌸',
    previewColor: TRAILS.sakura.color,
    preview: { color: TRAILS.sakura.color, glow: TRAILS.sakura.glow, icon: '🌸' }
  },
  {
    id: 'trail_lightning',
    kind: 'trail',
    grantKind: 'trail',
    grantId: 'lightning',
    targetId: 'lightning',
    category: 'trails',
    featured: true,
    name: 'Volt Gold',
    desc: TRAILS.lightning.desc,
    rarity: 'Legendary',
    currency: 'gems',
    price: 25,
    badge: 'VIP',
    icon: '⚡',
    previewColor: TRAILS.lightning.color,
    preview: { color: TRAILS.lightning.color, glow: TRAILS.lightning.glow, icon: '⚡' }
  }
];

const SHOP_TITLES = [
  {
    id: 'title_rookie',
    kind: 'title',
    grantKind: 'title',
    grantId: 'Rookie Brawler',
    targetId: 'Rookie Brawler',
    category: 'titles',
    featured: false,
    name: 'Rookie Brawler',
    desc: 'Gelar awal bagi petarung baru di arena.',
    rarity: 'Common',
    currency: 'coins',
    price: 0,
    badge: 'FREE',
    icon: '🥊',
    previewColor: '#94a3b8',
    preview: { color: '#94a3b8', icon: '🥊' }
  },
  {
    id: 'title_ringout',
    kind: 'title',
    grantKind: 'title',
    grantId: 'Ring-Out King',
    targetId: 'Ring-Out King',
    category: 'titles',
    featured: false,
    name: 'Ring-Out King',
    desc: 'Pamerkan keahlianmu melempar lawan keluar arena.',
    rarity: 'Rare',
    currency: 'coins',
    price: 200,
    badge: null,
    icon: '🌊',
    previewColor: '#38bdf8',
    preview: { color: '#38bdf8', icon: '🌊' }
  },
  {
    id: 'title_combo',
    kind: 'title',
    grantKind: 'title',
    grantId: 'Combo Master',
    targetId: 'Combo Master',
    category: 'titles',
    featured: false,
    name: 'Combo Master',
    desc: 'Gelar bergengsi bagi ahli kombo udara tanpa henti.',
    rarity: 'Epic',
    currency: 'coins',
    price: 300,
    badge: 'HOT',
    icon: '🔥',
    previewColor: '#f97316',
    preview: { color: '#f97316', icon: '🔥' }
  },
  {
    id: 'title_legend',
    kind: 'title',
    grantKind: 'title',
    grantId: 'Arena Legend',
    targetId: 'Arena Legend',
    category: 'titles',
    featured: true,
    name: 'Arena Legend',
    desc: 'Gelar legendaris eksklusif bertabur aura emas.',
    rarity: 'Legendary',
    currency: 'gems',
    price: 20,
    badge: 'PRESTIGE',
    icon: '👑',
    previewColor: '#facc15',
    preview: { color: '#facc15', icon: '👑' }
  }
];

const SHOP_BUNDLES = [
  {
    id: 'bundle_cyber_samurai',
    kind: 'bundle',
    targetId: null,
    category: 'bundles',
    featured: true,
    name: 'Shadow Blade Bundle',
    desc: 'Shadow Claws + Skin Hollow Blade + Trail Cyber Cyan (Hemat 250 Coins!)',
    rarity: 'Epic',
    currency: 'coins',
    price: 800,
    originalPrice: 1050,
    badge: 'HEMAT 24%',
    icon: '⚔️',
    previewColor: '#8b5cf6',
    grants: {
      accessories: ['shadow'],
      palettes: ['reaper'],
      trails: ['cyber']
    },
    preview: { color: '#38bdf8', accent: '#8b5cf6', icon: '⚔️' }
  },
  {
    id: 'bundle_royal_champion',
    kind: 'bundle',
    targetId: null,
    category: 'bundles',
    featured: true,
    name: 'Royal Champion Pack',
    desc: 'Skin Golden Champion + Trail Volt Gold + Title Arena Legend!',
    rarity: 'Legendary',
    currency: 'gems',
    price: 50,
    originalPrice: 75,
    badge: 'BEST VALUE',
    icon: '👑',
    previewColor: '#facc15',
    grants: {
      palettes: ['goldking'],
      trails: ['lightning'],
      titles: ['Arena Legend']
    },
    preview: { color: '#facc15', accent: '#1e1b4b', icon: '👑' }
  },
  {
    id: 'iap_starter_pack',
    kind: 'iap',
    iap: true,
    targetId: null,
    category: 'bundles',
    featured: true,
    name: 'Starter Brawler Pack',
    desc: '1.200 Coins + 80 Gems + Skin Turtle Master Gi Eksklusif',
    rarity: 'Epic',
    currency: 'iap',
    price: 0,
    iapPrice: 'Rp 15.000',
    priceLabel: 'Rp 15.000',
    iapBadge: 'Coming Soon',
    badge: '3× VALUE',
    icon: '💎',
    previewColor: '#f43f5e',
    grants: {
      coins: 1200,
      gems: 80,
      palettes: ['saiyan']
    },
    preview: { color: '#f43f5e', accent: '#0f172a', icon: '💎' }
  },
  {
    id: 'iap_gem_pouch',
    kind: 'iap',
    iap: true,
    targetId: null,
    category: 'bundles',
    featured: false,
    name: 'Pouch of 150 Gems',
    desc: '150 Gems + Bonus 300 Coins untuk koleksi skin & VFX premium.',
    rarity: 'Rare',
    currency: 'iap',
    price: 0,
    iapPrice: 'Rp 29.000',
    priceLabel: 'Rp 29.000',
    iapBadge: 'Coming Soon',
    badge: 'PLAY STORE',
    icon: '💠',
    previewColor: '#38bdf8',
    grants: {
      gems: 150,
      coins: 300
    },
    preview: { color: '#38bdf8', accent: '#0ea5e9', icon: '💠' }
  },
  {
    id: 'iap_legend_vault',
    kind: 'iap',
    iap: true,
    targetId: null,
    category: 'bundles',
    featured: false,
    name: 'Legend Vault 500 Gems',
    desc: '500 Gems + 2.500 Coins + Bonus Title Arena Legend.',
    rarity: 'Legendary',
    currency: 'iap',
    price: 0,
    iapPrice: 'Rp 79.000',
    priceLabel: 'Rp 79.000',
    iapBadge: 'Coming Soon',
    badge: 'MEGA PACK',
    icon: '🏆',
    previewColor: '#facc15',
    grants: {
      gems: 500,
      coins: 2500,
      titles: ['Arena Legend']
    },
    preview: { color: '#facc15', accent: '#f59e0b', icon: '🏆' }
  }
];

const ALL_CATALOG_ITEMS = [
  ...SHOP_SKINS,
  ...SHOP_ACCESSORIES,
  ...SHOP_TRAILS,
  ...SHOP_TITLES,
  ...SHOP_BUNDLES
];

export const SHOP_CATALOG = {
  featured: ALL_CATALOG_ITEMS.filter((item) => item.featured),
  skins: SHOP_SKINS,
  accessories: SHOP_ACCESSORIES,
  acc: SHOP_ACCESSORIES,
  trails: SHOP_TRAILS,
  titles: SHOP_TITLES,
  bundles: SHOP_BUNDLES
};

export const SHOP_ITEMS = ALL_CATALOG_ITEMS;

export function getShopItem(itemId) {
  return ALL_CATALOG_ITEMS.find((item) => item.id === itemId) || null;
}

// =========================================================================
// RANK TIERS & XP LEVEL PROGRESSION
// =========================================================================
export const RANK_TIERS = [
  { id: 'bronze',   name: 'Bronze',   minRp: 0,    color: '#cd7f32', bg: '#431407', icon: '🥉' },
  { id: 'silver',   name: 'Silver',   minRp: 300,  color: '#cbd5e1', bg: '#1e293b', icon: '🥈' },
  { id: 'gold',     name: 'Gold',     minRp: 700,  color: '#facc15', bg: '#422006', icon: '🥇' },
  { id: 'platinum', name: 'Platinum', minRp: 1200, color: '#22d3ee', bg: '#083344', icon: '💎' },
  { id: 'diamond',  name: 'Diamond',  minRp: 1800, color: '#818cf8', bg: '#1e1b4b', icon: '💠' },
  { id: 'legend',   name: 'Legend',   minRp: 2600, color: '#f43f5e', bg: '#4c0519', icon: '👑' }
];

export function getRankInfo(rankPoints = 0) {
  const rp = Math.max(0, Math.floor(Number(rankPoints) || 0));
  let idx = 0;
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (rp >= RANK_TIERS[i].minRp) {
      idx = i;
      break;
    }
  }
  const current = RANK_TIERS[idx];
  const next = RANK_TIERS[idx + 1] || null;
  const span = next ? next.minRp - current.minRp : 1;
  const progress = next ? Math.min(1, Math.max(0, (rp - current.minRp) / span)) : 1;

  return {
    id: current.id,
    tier: current.name,
    name: current.name,
    rankPoints: rp,
    color: current.color,
    bg: current.bg,
    icon: current.icon,
    minRp: current.minRp,
    nextTier: next ? next.name : null,
    nextTierRp: next ? next.minRp : null,
    rpToNext: next ? Math.max(0, next.minRp - rp) : 0,
    progress,
    progressPct: Math.round(progress * 100)
  };
}

export function getLevelInfo(totalXp = 0) {
  const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
  let level = 1;
  let spent = 0;
  let req = 100;
  while (xp >= spent + req) {
    spent += req;
    level += 1;
    req = 100 + (level - 1) * 50;
  }
  const currentLevelXp = xp - spent;
  const progress = Math.min(1, Math.max(0, currentLevelXp / req));
  return {
    level,
    xp,
    currentLevelXp,
    nextLevelXp: req,
    progress,
    progressPct: Math.round(progress * 100)
  };
}

// =========================================================================
// PERSISTENT USER SETTINGS
// =========================================================================
export const DEFAULT_SETTINGS = Object.freeze({
  bgmVol: 0.75,
  sfxVol: 0.85,
  hudScale: 'normal', // 'sm' | 'normal' | 'lg'
  camShake: true,
  gfxQuality: 'high'  // 'fast' | 'high' | 'ultra'
});

const VALID_HUD_SCALES = new Set(['sm', 'normal', 'lg']);
const VALID_GFX_QUALITIES = new Set(['fast', 'high', 'ultra']);

function clampUnit(val, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.max(0, Math.min(1, n)) * 100) / 100;
}

function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    bgmVol: clampUnit(src.bgmVol, DEFAULT_SETTINGS.bgmVol),
    sfxVol: clampUnit(src.sfxVol, DEFAULT_SETTINGS.sfxVol),
    hudScale: VALID_HUD_SCALES.has(src.hudScale) ? src.hudScale : DEFAULT_SETTINGS.hudScale,
    camShake: src.camShake !== undefined ? Boolean(src.camShake) : DEFAULT_SETTINGS.camShake,
    gfxQuality: VALID_GFX_QUALITIES.has(src.gfxQuality) ? src.gfxQuality : DEFAULT_SETTINGS.gfxQuality
  };
}

// =========================================================================
// ACHIEVEMENTS / MILESTONES
// =========================================================================
export const ACHIEVEMENTS = Object.freeze([
  {
    id: 'first_ko',
    title: 'First Blood',
    desc: 'Cetak 1 KO pertama di arena.',
    icon: '💥',
    target: 1,
    reward: { coins: 100, gems: 5 }
  },
  {
    id: 'combo_10',
    title: 'Combo God',
    desc: 'Capai 10× hit combo dalam satu pertarungan.',
    icon: '🔥',
    target: 10,
    reward: { coins: 250, gems: 10 }
  },
  {
    id: 'bottle_shatter',
    title: 'Barroom Brawler',
    desc: 'Pecahkan 5 botol kaca ke lawan di arena.',
    icon: '🍾',
    target: 5,
    reward: { coins: 200, gems: 10 }
  },
  {
    id: 'ring_out_master',
    title: 'Ring-Out Master',
    desc: 'Lempar 10 lawan keluar batas arena (Ring-Out).',
    icon: '🌊',
    target: 10,
    reward: { coins: 350, gems: 15 }
  },
  {
    id: 'anime_collector',
    title: 'Anime Collector',
    desc: 'Miliki 3 Anime Skin eksklusif dari Shop.',
    icon: '🎭',
    target: 3,
    reward: { coins: 400, gems: 20 }
  },
  {
    id: 'online_brawler',
    title: 'Online Brawler',
    desc: 'Selesaikan 3 match Online Multiplayer.',
    icon: '🌐',
    target: 3,
    reward: { coins: 300, gems: 15 }
  }
]);

const NON_STARTER_ANIME_IDS = new Set(ANIME_SKINS.filter((s) => !s.starter).map((s) => s.id));

function computeAchievementMetric(id, stats, owned) {
  switch (id) {
    case 'first_ko':
      return stats.kos || 0;
    case 'combo_10':
      return stats.maxCombo || 0;
    case 'bottle_shatter':
      return stats.bottlesShattered || 0;
    case 'ring_out_master':
      return stats.ringOuts || 0;
    case 'anime_collector':
      return (owned.palettes || []).filter((pid) => NON_STARTER_ANIME_IDS.has(pid)).length;
    case 'online_brawler':
      return stats.onlineMatches || 0;
    default:
      return 0;
  }
}

function createDefaultAchievements() {
  const map = {};
  for (const def of ACHIEVEMENTS) {
    map[def.id] = {
      progress: 0,
      unlocked: false,
      claimed: false,
      unlockedAt: null,
      claimedAt: null
    };
  }
  return map;
}

function normalizeAchievements(rawMap, stats, owned) {
  const src = rawMap && typeof rawMap === 'object' ? rawMap : {};
  const result = {};
  const newlyUnlocked = [];
  const now = Date.now();

  for (const def of ACHIEVEMENTS) {
    const prev = src[def.id] && typeof src[def.id] === 'object' ? src[def.id] : {};
    const statVal = computeAchievementMetric(def.id, stats, owned);
    const prevProgress = Math.max(0, Math.floor(Number(prev.progress) || 0));
    const progress = Math.min(def.target, Math.max(prevProgress, statVal));
    const wasUnlocked = Boolean(prev.unlocked);
    const unlocked = wasUnlocked || progress >= def.target;
    const claimed = unlocked && Boolean(prev.claimed);

    if (!wasUnlocked && unlocked) {
      newlyUnlocked.push(def.id);
    }

    result[def.id] = {
      progress,
      unlocked,
      claimed,
      unlockedAt: unlocked ? (Number(prev.unlockedAt) || now) : null,
      claimedAt: claimed ? (Number(prev.claimedAt) || now) : null
    };
  }

  return { map: result, newlyUnlocked };
}

// =========================================================================
// PROFILE DEFAULTS, MIGRATION, LOAD & SAVE
// =========================================================================
const KIND_TO_OWNED_KEY = {
  style: 'styles',
  styles: 'styles',
  palette: 'palettes',
  palettes: 'palettes',
  skin: 'palettes',
  skins: 'palettes',
  accessory: 'accessories',
  accessories: 'accessories',
  acc: 'accessories',
  trail: 'trails',
  trails: 'trails',
  title: 'titles',
  titles: 'titles'
};

const KIND_TO_EQUIP_KEY = {
  style: 'style',
  styles: 'style',
  palette: 'palette',
  palettes: 'palette',
  skin: 'palette',
  skins: 'palette',
  accessory: 'accessory',
  accessories: 'accessory',
  acc: 'accessory',
  trail: 'trail',
  trails: 'trail',
  title: 'title',
  titles: 'title'
};

function uniqueArray(arr, fallback) {
  const src = Array.isArray(arr) ? arr : fallback;
  const merged = [...fallback, ...src];
  return Array.from(new Set(merged.filter((v) => typeof v === 'string' && v.length > 0)));
}

function createDefaultProfile() {
  return {
    id: generatePlayerId(),
    nickname: 'Fighter',
    coins: 500,
    gems: 50,
    xp: 0,
    level: 1,
    rankPoints: 100,
    stats: {
      matches: 0,
      wins: 0,
      kos: 0,
      ringOuts: 0,
      maxCombo: 0,
      bottlesShattered: 0,
      onlineMatches: 0
    },
    history: [],
    daily: createDailyQuests(),
    achievements: createDefaultAchievements(),
    settings: { ...DEFAULT_SETTINGS },
    owned: {
      styles: ['fighter', 'spy', 'esper', 'armor'],
      palettes: ['crimson', 'cobalt', 'emerald', 'amber'],
      accessories: ['blaze', 'katana', 'cannon', 'wings'],
      trails: ['gold'],
      titles: ['Rookie Brawler']
    },
    equipped: {
      style: 'fighter',
      palette: 'crimson',
      accessory: 'blaze',
      trail: 'gold',
      title: 'Rookie Brawler'
    }
  };
}

function normalizeProfile(raw) {
  const def = createDefaultProfile();
  if (!raw || typeof raw !== 'object') return def;

  const today = getTodayDateString();
  const rawStats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  const rawOwned = raw.owned && typeof raw.owned === 'object' ? raw.owned : {};
  const rawEquipped = raw.equipped && typeof raw.equipped === 'object' ? raw.equipped : {};

  const xp = Math.max(0, Math.floor(Number(raw.xp) || 0));
  const levelInfo = getLevelInfo(xp);

  const owned = {
    styles: uniqueArray(rawOwned.styles, def.owned.styles),
    palettes: uniqueArray(rawOwned.palettes, def.owned.palettes),
    accessories: uniqueArray(rawOwned.accessories, def.owned.accessories),
    trails: uniqueArray(rawOwned.trails, def.owned.trails),
    titles: uniqueArray(rawOwned.titles, def.owned.titles)
  };

  const equipped = {
    style: owned.styles.includes(rawEquipped.style) ? rawEquipped.style : def.equipped.style,
    palette: owned.palettes.includes(rawEquipped.palette) ? rawEquipped.palette : def.equipped.palette,
    accessory: owned.accessories.includes(rawEquipped.accessory) ? rawEquipped.accessory : def.equipped.accessory,
    trail: owned.trails.includes(rawEquipped.trail) ? rawEquipped.trail : def.equipped.trail,
    title: owned.titles.includes(rawEquipped.title) ? rawEquipped.title : def.equipped.title
  };

  let daily;
  if (raw.daily && raw.daily.date === today && Array.isArray(raw.daily.quests) && raw.daily.quests.length > 0) {
    const freshTemplate = createDailyQuests(today).quests;
    daily = {
      date: today,
      quests: freshTemplate.map((tpl) => {
        const existing = raw.daily.quests.find((q) => q && q.id === tpl.id);
        if (!existing) return tpl;
        return {
          ...tpl,
          progress: Math.min(tpl.target, Math.max(0, Math.floor(Number(existing.progress) || 0))),
          claimed: Boolean(existing.claimed)
        };
      })
    };
  } else {
    daily = createDailyQuests(today);
  }

  const stats = {
    matches: Math.max(0, Math.floor(Number(rawStats.matches) || 0)),
    wins: Math.max(0, Math.floor(Number(rawStats.wins) || 0)),
    kos: Math.max(0, Math.floor(Number(rawStats.kos) || 0)),
    ringOuts: Math.max(0, Math.floor(Number(rawStats.ringOuts) || 0)),
    maxCombo: Math.max(0, Math.floor(Number(rawStats.maxCombo) || 0)),
    bottlesShattered: Math.max(0, Math.floor(Number(rawStats.bottlesShattered) || 0)),
    onlineMatches: Math.max(0, Math.floor(Number(rawStats.onlineMatches) || 0))
  };

  const { map: achievements } = normalizeAchievements(raw.achievements, stats, owned);
  const settings = normalizeSettings(raw.settings);

  const cleanNick = typeof raw.nickname === 'string' && raw.nickname.trim().length > 0
    ? raw.nickname.trim().slice(0, 18)
    : def.nickname;

  return {
    id: typeof raw.id === 'string' && /^BK-[A-F0-9]{8}$/.test(raw.id) ? raw.id : def.id,
    nickname: cleanNick,
    coins: Math.max(0, Math.floor(Number.isFinite(Number(raw.coins)) ? Number(raw.coins) : def.coins)),
    gems: Math.max(0, Math.floor(Number.isFinite(Number(raw.gems)) ? Number(raw.gems) : def.gems)),
    xp,
    level: levelInfo.level,
    rankPoints: Math.max(0, Math.floor(Number.isFinite(Number(raw.rankPoints)) ? Number(raw.rankPoints) : def.rankPoints)),
    stats,
    history: Array.isArray(raw.history) ? raw.history.slice(0, 10) : [],
    daily,
    achievements,
    settings,
    owned,
    equipped
  };
}

export function loadProfile() {
  const rawStr = safeReadStorage(STORAGE_KEY);
  let parsed = null;
  if (rawStr) {
    try {
      parsed = JSON.parse(rawStr);
    } catch (_) {
      parsed = null;
    }
  }
  const profile = normalizeProfile(parsed);
  if (
    !parsed ||
    !parsed.daily ||
    parsed.daily.date !== profile.daily.date ||
    parsed.id !== profile.id ||
    !parsed.settings ||
    !parsed.achievements
  ) {
    saveProfile(profile);
  }
  return profile;
}

export function saveProfile(profile) {
  const clean = normalizeProfile(profile);
  safeWriteStorage(STORAGE_KEY, JSON.stringify(clean));
  return clean;
}

export function setNickname(nickname) {
  const p = loadProfile();
  const cleaned = String(nickname || '').trim().slice(0, 18);
  if (!cleaned) {
    return { ok: false, reason: 'empty', message: 'Nickname tidak boleh kosong!', profile: p };
  }
  p.nickname = cleaned;
  const saved = saveProfile(p);
  return { ok: true, profile: saved };
}

export function getSettings(profile = null) {
  const p = profile || loadProfile();
  return { ...normalizeSettings(p.settings) };
}

export function updateSettings(patch = {}) {
  const p = loadProfile();
  const next = normalizeSettings({
    ...(p.settings || DEFAULT_SETTINGS),
    ...(patch && typeof patch === 'object' ? patch : {})
  });
  p.settings = next;
  const saved = saveProfile(p);
  return { ...saved.settings };
}

// =========================================================================
// OWNERSHIP, PURCHASING & EQUIPPING
// =========================================================================
export function isOwned(kind, id, profile = null) {
  const p = profile || loadProfile();
  const key = KIND_TO_OWNED_KEY[String(kind || '').toLowerCase()];
  if (!key || !p.owned || !Array.isArray(p.owned[key])) return false;
  return p.owned[key].includes(id);
}

function isBundleFullyOwned(item, profile) {
  if (!item || !item.grants) return false;
  const g = item.grants;
  if (g.coins || g.gems) return false;
  const categories = ['styles', 'palettes', 'accessories', 'trails', 'titles'];
  let hasAnyCosmetic = false;
  for (const cat of categories) {
    if (Array.isArray(g[cat]) && g[cat].length > 0) {
      hasAnyCosmetic = true;
      for (const targetId of g[cat]) {
        if (!profile.owned[cat].includes(targetId)) return false;
      }
    }
  }
  return hasAnyCosmetic;
}

export function buyShopItem(itemId) {
  const item = getShopItem(itemId);
  const profile = loadProfile();

  if (!item) {
    return { ok: false, reason: 'not_found', message: 'Item tidak ditemukan.', profile };
  }

  if (item.currency === 'iap' || item.kind === 'iap') {
    return {
      ok: false,
      reason: 'coming_soon',
      iap: true,
      message: `${item.name} (${item.iapPrice || 'Play Store'}) — Segera hadir di Google Play!`,
      item,
      profile
    };
  }

  if (item.kind === 'bundle') {
    if (isBundleFullyOwned(item, profile)) {
      return { ok: false, reason: 'already_owned', message: 'Semua isi bundle sudah kamu miliki!', item, profile };
    }
  } else if (isOwned(item.kind, item.targetId, profile)) {
    return { ok: false, reason: 'already_owned', message: 'Item sudah kamu miliki!', item, profile };
  }

  const currencyKey = item.currency === 'gems' ? 'gems' : 'coins';
  const balance = profile[currencyKey];
  if (balance < item.price) {
    const label = currencyKey === 'gems' ? 'Gems' : 'Coins';
    return {
      ok: false,
      reason: 'insufficient_funds',
      currency: currencyKey,
      needed: item.price - balance,
      message: `${label} tidak cukup! Butuh ${item.price - balance} ${label} lagi.`,
      item,
      profile
    };
  }

  profile[currencyKey] -= item.price;
  const unlocked = [];

  if (item.kind === 'bundle' && item.grants) {
    if (item.grants.coins) profile.coins += item.grants.coins;
    if (item.grants.gems) profile.gems += item.grants.gems;
    for (const cat of ['styles', 'palettes', 'accessories', 'trails', 'titles']) {
      if (Array.isArray(item.grants[cat])) {
        for (const id of item.grants[cat]) {
          if (!profile.owned[cat].includes(id)) {
            profile.owned[cat].push(id);
            unlocked.push({ kind: cat, id });
          }
        }
      }
    }
  } else {
    const ownedKey = KIND_TO_OWNED_KEY[item.kind];
    if (ownedKey && item.targetId && !profile.owned[ownedKey].includes(item.targetId)) {
      profile.owned[ownedKey].push(item.targetId);
      unlocked.push({ kind: ownedKey, id: item.targetId });
    }
  }

  const achSync = normalizeAchievements(profile.achievements, profile.stats, profile.owned);
  profile.achievements = achSync.map;

  const saved = saveProfile(profile);
  return {
    ok: true,
    item,
    unlocked,
    newlyUnlockedAchievements: achSync.newlyUnlocked,
    message: `Berhasil membeli ${item.name}!`,
    profile: saved
  };
}

export function equipItem(kind, id) {
  const profile = loadProfile();
  const equipKey = KIND_TO_EQUIP_KEY[String(kind || '').toLowerCase()];
  if (!equipKey) {
    return { ok: false, reason: 'invalid_kind', message: 'Kategori item tidak valid.', profile };
  }
  if (!isOwned(equipKey, id, profile)) {
    return { ok: false, reason: 'not_owned', message: 'Item belum dimiliki! Beli dulu di Shop.', profile };
  }
  profile.equipped[equipKey] = id;
  const saved = saveProfile(profile);
  return { ok: true, equipped: saved.equipped, profile: saved };
}

// =========================================================================
// DAILY QUESTS, ACHIEVEMENTS & MATCH PROGRESSION
// =========================================================================
export function claimQuest(questId) {
  const profile = loadProfile();
  const quest = profile.daily.quests.find((q) => q.id === questId);

  if (!quest) {
    return { ok: false, reason: 'not_found', message: 'Quest tidak ditemukan.', profile };
  }
  if (quest.claimed) {
    return { ok: false, reason: 'already_claimed', message: 'Hadiah quest sudah diklaim.', quest, profile };
  }
  if (quest.progress < quest.target) {
    return {
      ok: false,
      reason: 'incomplete',
      message: `Quest belum selesai (${quest.progress}/${quest.target}).`,
      quest,
      profile
    };
  }

  quest.claimed = true;
  profile.coins += quest.reward;
  const saved = saveProfile(profile);

  return {
    ok: true,
    reward: quest.reward,
    quest,
    message: `Klaim berhasil! +${quest.reward} Coins`,
    profile: saved
  };
}

export function getAchievements(profile = null) {
  const p = profile || loadProfile();
  const { map } = normalizeAchievements(p.achievements, p.stats, p.owned);
  return ACHIEVEMENTS.map((def) => {
    const state = map[def.id];
    const pct = Math.min(100, Math.round((state.progress / def.target) * 100));
    return {
      ...def,
      progress: state.progress,
      pct,
      unlocked: state.unlocked,
      claimed: state.claimed,
      claimable: state.unlocked && !state.claimed,
      rewardCoins: def.reward.coins || 0,
      rewardGems: def.reward.gems || 0,
      unlockedAt: state.unlockedAt,
      claimedAt: state.claimedAt
    };
  });
}

export function recordAchievementProgress(achievementId, amount = 1, { mode = 'add' } = {}) {
  const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
  const profile = loadProfile();
  if (!def) {
    return { ok: false, reason: 'not_found', message: 'Achievement tidak ditemukan.', profile };
  }

  const delta = Math.max(0, Math.floor(Number(amount) || 0));
  const current = profile.achievements[def.id] || {
    progress: 0,
    unlocked: false,
    claimed: false,
    unlockedAt: null,
    claimedAt: null
  };

  if (achievementId === 'bottle_shatter') {
    profile.stats.bottlesShattered = mode === 'set'
      ? Math.max(profile.stats.bottlesShattered, delta)
      : profile.stats.bottlesShattered + delta;
  } else if (achievementId === 'online_brawler') {
    profile.stats.onlineMatches = mode === 'set'
      ? Math.max(profile.stats.onlineMatches, delta)
      : profile.stats.onlineMatches + delta;
  } else if (achievementId === 'combo_10') {
    profile.stats.maxCombo = Math.max(profile.stats.maxCombo, delta);
  }

  const nextVal = mode === 'max' || mode === 'set'
    ? Math.max(current.progress, delta)
    : current.progress + delta;

  profile.achievements[def.id] = {
    ...current,
    progress: Math.min(def.target, nextVal)
  };

  const achSync = normalizeAchievements(profile.achievements, profile.stats, profile.owned);
  profile.achievements = achSync.map;
  const saved = saveProfile(profile);

  const enriched = getAchievements(saved).find((a) => a.id === def.id);
  return {
    ok: true,
    newlyUnlocked: achSync.newlyUnlocked.includes(def.id),
    newlyUnlockedAchievements: achSync.newlyUnlocked,
    achievement: enriched,
    profile: saved
  };
}

export function claimAchievement(achievementId) {
  const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
  const profile = loadProfile();

  if (!def) {
    return { ok: false, reason: 'not_found', message: 'Achievement tidak ditemukan.', profile };
  }

  const achSync = normalizeAchievements(profile.achievements, profile.stats, profile.owned);
  profile.achievements = achSync.map;
  const state = profile.achievements[def.id];

  if (state.claimed) {
    return { ok: false, reason: 'already_claimed', message: 'Hadiah achievement sudah diklaim.', profile };
  }
  if (!state.unlocked || state.progress < def.target) {
    return {
      ok: false,
      reason: 'incomplete',
      message: `Milestone belum tercapai (${state.progress}/${def.target}).`,
      profile
    };
  }

  const coins = def.reward.coins || 0;
  const gems = def.reward.gems || 0;
  state.claimed = true;
  state.claimedAt = Date.now();
  profile.coins += coins;
  profile.gems += gems;

  const saved = saveProfile(profile);
  const parts = [];
  if (coins > 0) parts.push(`+${coins} Coins`);
  if (gems > 0) parts.push(`+${gems} Gems`);

  return {
    ok: true,
    reward: { coins, gems },
    achievement: getAchievements(saved).find((a) => a.id === def.id),
    message: `Milestone ${def.title} diklaim! ${parts.join(' & ')}`,
    profile: saved
  };
}

export function hasClaimableRewards(profile = null) {
  const p = profile || loadProfile();
  const hasQuest = (p.daily?.quests || []).some((q) => !q.claimed && q.progress >= q.target);
  const hasAch = getAchievements(p).some((a) => a.claimable);
  return hasQuest || hasAch;
}

export function recordMatchResult({
  mode = 'ffa',
  stage = 'colosseum',
  won = false,
  kos = 0,
  ringOuts = 0,
  maxCombo = 0,
  bottlesShattered = 0,
  isOnline = false
} = {}) {
  const profile = loadProfile();
  const cleanKos = Math.max(0, Math.floor(Number(kos) || 0));
  const cleanRo = Math.max(0, Math.floor(Number(ringOuts) || 0));
  const cleanCombo = Math.max(0, Math.floor(Number(maxCombo) || 0));
  const cleanBottles = Math.max(0, Math.floor(Number(bottlesShattered) || 0));
  const isWin = Boolean(won);

  // Rewards calculation
  const coinsEarned = 30
    + (isWin ? 60 : 0)
    + cleanKos * 15
    + cleanRo * 25
    + (cleanCombo >= 5 ? 15 : 0);

  const xpEarned = 35
    + (isWin ? 45 : 0)
    + cleanKos * 12
    + cleanRo * 18;

  const rpDelta = isWin
    ? 25 + Math.min(20, cleanKos * 4 + cleanRo * 6)
    : Math.max(-15, -12 + cleanKos * 3 + cleanRo * 4);

  const oldLevel = profile.level;

  profile.coins += coinsEarned;
  profile.xp += xpEarned;
  profile.rankPoints = Math.max(0, profile.rankPoints + rpDelta);

  const newLevelInfo = getLevelInfo(profile.xp);
  profile.level = newLevelInfo.level;

  const levelsGained = Math.max(0, newLevelInfo.level - oldLevel);
  const levelUpBonus = levelsGained > 0
    ? { coins: levelsGained * 100, gems: levelsGained * 5 }
    : null;

  if (levelUpBonus) {
    profile.coins += levelUpBonus.coins;
    profile.gems += levelUpBonus.gems;
  }

  // Update career stats
  profile.stats.matches += 1;
  if (isWin) profile.stats.wins += 1;
  profile.stats.kos += cleanKos;
  profile.stats.ringOuts += cleanRo;
  if (cleanCombo > profile.stats.maxCombo) {
    profile.stats.maxCombo = cleanCombo;
  }
  if (cleanBottles > 0) {
    profile.stats.bottlesShattered += cleanBottles;
  }
  if (isOnline) {
    profile.stats.onlineMatches += 1;
  }

  // Update daily quests progress
  const newlyClaimableQuests = [];
  for (const q of profile.daily.quests) {
    if (q.claimed) continue;
    const prev = q.progress;
    if (q.id === 'play2') {
      q.progress = Math.min(q.target, q.progress + 1);
    } else if (q.id === 'ko3') {
      q.progress = Math.min(q.target, q.progress + cleanKos);
    } else if (q.id === 'ro1') {
      q.progress = Math.min(q.target, q.progress + cleanRo);
    }
    if (prev < q.target && q.progress >= q.target) {
      newlyClaimableQuests.push(q.id);
    }
  }

  // Update achievements progress
  const achSync = normalizeAchievements(profile.achievements, profile.stats, profile.owned);
  profile.achievements = achSync.map;

  // Push match history (last 10)
  const record = {
    mode: String(mode || 'ffa'),
    stage: String(stage || 'colosseum'),
    won: isWin,
    kos: cleanKos,
    ringOuts: cleanRo,
    coinsEarned,
    isOnline: Boolean(isOnline),
    ts: Date.now()
  };
  profile.history = [record, ...profile.history].slice(0, 10);

  const saved = saveProfile(profile);

  // Fire-and-forget cloud leaderboard sync in browser environments
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    syncGlobalLeaderboard(saved).catch(() => {});
  }

  return {
    coinsEarned,
    xpEarned,
    rpDelta,
    levelUp: levelsGained > 0,
    oldLevel,
    newLevel: saved.level,
    levelUpBonus,
    rankInfo: getRankInfo(saved.rankPoints),
    levelInfo: newLevelInfo,
    newlyClaimableQuests,
    newlyUnlockedAchievements: achSync.newlyUnlocked,
    record,
    profile: saved
  };
}

// =========================================================================
// LIVE + OFFLINE FALLBACK GLOBAL LEADERBOARD
// =========================================================================
const LEADERBOARD_ENDPOINT = (typeof location !== 'undefined' && location.hostname && location.hostname.endsWith('.vercel.app'))
  ? 'https://getamped-mobile-3d-816019241839.asia-southeast1.run.app/api/leaderboard'
  : '/api/leaderboard';
let cachedGlobalLeaderboard = null;

const GLOBAL_LEADERBOARD_SEEDS = [
  { id: 'BK-9F4A2C11', name: 'KuyRajaRingOut', nickname: 'KuyRajaRingOut', country: 'ID', flag: '🇮🇩', rankPoints: 2640, wins: 118, kos: 386, skin: 'goldking', style: 'fighter', acc: 'dragon', title: 'Arena Legend' },
  { id: 'BK-7E18B0D4', name: 'KazumaJP',       nickname: 'KazumaJP',       country: 'JP', flag: '🇯🇵', rankPoints: 2210, wins: 96,  kos: 312, skin: 'reaper',   style: 'spy',     acc: 'katana', title: 'Combo Master' },
  { id: 'BK-4C82D39A', name: 'SundaBlitz',     nickname: 'SundaBlitz',     country: 'ID', flag: '🇮🇩', rankPoints: 1850, wins: 78,  kos: 254, skin: 'shinobi',  style: 'esper',   acc: 'shadow', title: 'Ring-Out King' },
  { id: 'BK-1A95F62E', name: 'SeoulStriker',   nickname: 'SeoulStriker',   country: 'KR', flag: '🇰🇷', rankPoints: 1460, wins: 61,  kos: 198, skin: 'saiyan',   style: 'fighter', acc: 'blaze',  title: 'Combo Master' },
  { id: 'BK-6B04E81C', name: 'GarudaVolt',     nickname: 'GarudaVolt',     country: 'ID', flag: '🇮🇩', rankPoints: 980,  wins: 42,  kos: 134, skin: 'pirate',   style: 'armor',   acc: 'giant',  title: 'Ring-Out King' },
  { id: 'BK-8D31A57F', name: 'MerlionAce',     nickname: 'MerlionAce',     country: 'SG', flag: '🇸🇬', rankPoints: 540,  wins: 22,  kos: 71,  skin: 'slayer',   style: 'esper',   acc: 'frost',  title: 'Rookie Brawler' }
];

function buildPlayerLbEntry(p) {
  return {
    id: p.id,
    name: p.nickname,
    nickname: p.nickname,
    country: 'ID',
    flag: '🇮🇩',
    rankPoints: p.rankPoints,
    wins: p.stats.wins,
    kos: p.stats.kos,
    skin: p.equipped.palette,
    style: p.equipped.style,
    acc: p.equipped.accessory,
    title: p.equipped.title,
    isPlayer: true
  };
}

function hydrateLeaderboardEntries(rawEntries, profile) {
  const p = profile || loadProfile();
  const list = Array.isArray(rawEntries) ? rawEntries : [];
  const hydrated = list.map((e) => {
    const cleanName = String(e.name || e.nickname || 'Fighter');
    const rp = Math.max(0, Math.floor(Number(e.rankPoints) || 0));
    return {
      id: String(e.id || ''),
      name: cleanName,
      nickname: cleanName,
      country: e.country || 'ID',
      flag: e.flag || '🇮🇩',
      rankPoints: rp,
      wins: Math.max(0, Math.floor(Number(e.wins) || 0)),
      kos: Math.max(0, Math.floor(Number(e.kos) || 0)),
      skin: e.skin || 'crimson',
      style: e.style || 'fighter',
      acc: e.acc || 'blaze',
      title: e.title || 'Rookie Brawler',
      isSeed: Boolean(e.isSeed),
      isPlayer: e.id === p.id
    };
  });

  if (!hydrated.some((e) => e.id === p.id)) {
    hydrated.push(buildPlayerLbEntry(p));
  }

  hydrated.sort((a, b) => {
    if (b.rankPoints !== a.rankPoints) return b.rankPoints - a.rankPoints;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.kos !== a.kos) return b.kos - a.kos;
    return a.isPlayer ? -1 : b.isPlayer ? 1 : 0;
  });

  return hydrated.slice(0, 30).map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
    rankInfo: getRankInfo(entry.rankPoints)
  }));
}

export function getLeaderboard(profile = null) {
  const p = profile || loadProfile();
  if (Array.isArray(cachedGlobalLeaderboard) && cachedGlobalLeaderboard.length > 0) {
    const withoutMe = cachedGlobalLeaderboard.filter((e) => e.id !== p.id);
    return hydrateLeaderboardEntries([...withoutMe, buildPlayerLbEntry(p)], p);
  }
  return hydrateLeaderboardEntries(GLOBAL_LEADERBOARD_SEEDS, p);
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 4500) {
  if (typeof fetch !== 'function') {
    throw new Error('fetch unavailable');
  }
  let controller = null;
  let timer = null;
  if (typeof AbortController !== 'undefined') {
    controller = new AbortController();
    timer = setTimeout(() => controller.abort(), timeoutMs);
  }
  try {
    return await fetch(url, {
      ...options,
      ...(controller ? { signal: controller.signal } : {})
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function syncGlobalLeaderboard(profile = null, opts = {}) {
  const p = profile || loadProfile();
  const endpoint = opts.endpoint || LEADERBOARD_ENDPOINT;
  const payload = {
    id: p.id,
    name: p.nickname,
    rankPoints: p.rankPoints,
    wins: p.stats.wins,
    kos: p.stats.kos,
    skin: p.equipped.palette,
    style: p.equipped.style,
    acc: p.equipped.accessory,
    title: p.equipped.title
  };

  try {
    const res = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      },
      opts.timeoutMs || 4500
    );
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    const entries = hydrateLeaderboardEntries(data?.entries || [], p);
    cachedGlobalLeaderboard = entries;
    return {
      ok: true,
      online: true,
      offline: false,
      rank: data?.rank ?? entries.find((e) => e.isPlayer)?.rank ?? null,
      entry: data?.entry || null,
      entries,
      total: data?.total ?? entries.length,
      updatedAt: data?.updatedAt ?? Date.now()
    };
  } catch (err) {
    const fallback = getLeaderboard(p);
    return {
      ok: false,
      online: false,
      offline: true,
      rank: fallback.find((e) => e.isPlayer)?.rank ?? null,
      entries: fallback,
      total: fallback.length,
      error: err?.message || 'offline'
    };
  }
}

export async function fetchGlobalLeaderboard(profile = null, opts = {}) {
  const p = profile || loadProfile();
  const endpoint = opts.endpoint || LEADERBOARD_ENDPOINT;

  try {
    const res = await fetchWithTimeout(
      endpoint,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      },
      opts.timeoutMs || 4500
    );
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    const entries = hydrateLeaderboardEntries(data?.entries || [], p);
    cachedGlobalLeaderboard = entries;
    return {
      ok: true,
      online: true,
      offline: false,
      entries,
      total: data?.total ?? entries.length,
      updatedAt: data?.updatedAt ?? Date.now()
    };
  } catch (err) {
    const fallback = getLeaderboard(p);
    return {
      ok: false,
      online: false,
      offline: true,
      entries: fallback,
      total: fallback.length,
      error: err?.message || 'offline'
    };
  }
}

// =========================================================================
// UNIFIED PROFILE STORE FACADE
// =========================================================================
export const ProfileStore = {
  DEFAULT_SETTINGS,
  ACHIEVEMENTS,
  SHOP_CATEGORIES,
  SHOP_CATALOG,
  SHOP_ITEMS,
  RANK_TIERS,
  TRAILS,
  load: loadProfile,
  save: saveProfile,
  loadProfile,
  saveProfile,
  setNickname,
  getSettings,
  updateSettings,
  isOwned,
  getShopItem,
  buyShopItem,
  equipItem,
  claimQuest,
  getAchievements,
  claimAchievement,
  recordAchievementProgress,
  hasClaimableRewards,
  recordMatchResult,
  getRankInfo,
  getLevelInfo,
  getLeaderboard,
  syncGlobalLeaderboard,
  fetchGlobalLeaderboard
};

export default ProfileStore;

