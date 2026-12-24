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

// =========================================================================
// EXCLUSIVE SHOP PALETTES (Compatible with main.js PALETTES & scene3d.js)
// =========================================================================
export const EXTRA_PALETTES = [
  {
    id: 'obsidian',
    name: 'Shadow King',
    main: '#0f172a',
    sub: '#1e1b2e',
    trim: '#f43f5e',
    skin: '#f3d1b0',
    hair: '#020617'
  },
  {
    id: 'sakura',
    name: 'Sakura Striker',
    main: '#f472b6',
    sub: '#3b0764',
    trim: '#fef08a',
    skin: '#fde2c4',
    hair: '#831843'
  },
  {
    id: 'goldking',
    name: 'Golden Champion',
    main: '#facc15',
    sub: '#1e1b4b',
    trim: '#fef08a',
    skin: '#f6c89f',
    hair: '#78350f'
  }
];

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
  { id: 'featured',    label: 'Featured',    icon: '⭐' },
  { id: 'skins',       label: 'Skins',       icon: '🎨' },
  { id: 'accessories', label: 'Aksesoris',   icon: '⚔️' },
  { id: 'trails',      label: 'Slash VFX',   icon: '✨' },
  { id: 'titles',      label: 'Title',       icon: '🏷️' },
  { id: 'bundles',     label: 'Bundles',     icon: '🎁' }
];

const SHOP_SKINS = [
  {
    id: 'skin_violet',
    kind: 'palette',
    targetId: 'violet',
    category: 'skins',
    featured: false,
    name: 'Cyber Neon',
    desc: 'Balutan armor ungu neon dengan aksen magenta futuristik.',
    rarity: 'rare',
    currency: 'coins',
    price: 250,
    badge: null,
    preview: { main: '#8b5cf6', sub: '#1e1b4b', trim: '#f472b6' }
  },
  {
    id: 'skin_arctic',
    kind: 'palette',
    targetId: 'arctic',
    category: 'skins',
    featured: false,
    name: 'Frost Samurai',
    desc: 'Kostum putih salju bersih dengan trim oranye samurai.',
    rarity: 'rare',
    currency: 'coins',
    price: 300,
    badge: null,
    preview: { main: '#f1f5f9', sub: '#334155', trim: '#f97316' }
  },
  {
    id: 'skin_sakura',
    kind: 'palette',
    targetId: 'sakura',
    category: 'skins',
    featured: true,
    name: 'Sakura Striker',
    desc: 'Skin eksklusif kelopak sakura dengan aksen emas lembut.',
    rarity: 'epic',
    currency: 'coins',
    price: 400,
    badge: 'NEW',
    preview: { main: '#f472b6', sub: '#3b0764', trim: '#fef08a' }
  },
  {
    id: 'skin_obsidian',
    kind: 'palette',
    targetId: 'obsidian',
    category: 'skins',
    featured: true,
    name: 'Shadow King',
    desc: 'Armor hitam obsidian dengan aura crimson mengintimidasi.',
    rarity: 'epic',
    currency: 'coins',
    price: 450,
    badge: 'HOT',
    preview: { main: '#0f172a', sub: '#1e1b2e', trim: '#f43f5e' }
  },
  {
    id: 'skin_goldking',
    kind: 'palette',
    targetId: 'goldking',
    category: 'skins',
    featured: true,
    name: 'Golden Champion',
    desc: 'Kostum juara emas berkilau khusus petarung papan atas.',
    rarity: 'legendary',
    currency: 'gems',
    price: 30,
    badge: 'EXCLUSIVE',
    preview: { main: '#facc15', sub: '#1e1b4b', trim: '#fef08a' }
  }
];

const SHOP_ACCESSORIES = [
  {
    id: 'acc_katana',
    kind: 'accessory',
    targetId: 'katana',
    category: 'accessories',
    featured: true,
    name: 'Volt Katana',
    desc: 'Skill Thunder Iaido: dash tebasan petir menembus musuh!',
    rarity: 'epic',
    currency: 'coins',
    price: 350,
    badge: 'POPULAR',
    preview: { color: '#38bdf8', accent: '#e0f2fe', icon: '⚡' }
  },
  {
    id: 'acc_cannon',
    kind: 'accessory',
    targetId: 'cannon',
    category: 'accessories',
    featured: true,
    name: 'Gravity Cannon',
    desc: 'Skill Nova Buster: meriam bola plasma raksasa berdaya ledak!',
    rarity: 'epic',
    currency: 'coins',
    price: 400,
    badge: 'POWER',
    preview: { color: '#a855f7', accent: '#f472b6', icon: '🟣' }
  },
  {
    id: 'acc_blaze',
    kind: 'accessory',
    targetId: 'blaze',
    category: 'accessories',
    featured: false,
    name: 'Blaze Gauntlets',
    desc: 'Starter Gear — Inferno Cyclone spin api pendorong ring-out.',
    rarity: 'common',
    currency: 'coins',
    price: 0,
    badge: 'STARTER',
    preview: { color: '#ff5722', accent: '#fde047', icon: '🔥' }
  },
  {
    id: 'acc_wings',
    kind: 'accessory',
    targetId: 'wings',
    category: 'accessories',
    featured: false,
    name: 'Wind Wings',
    desc: 'Starter Gear — Tempest Upper tornado penyelamat ring-out.',
    rarity: 'common',
    currency: 'coins',
    price: 0,
    badge: 'STARTER',
    preview: { color: '#10b981', accent: '#a7f3d0', icon: '🪽' }
  }
];

const SHOP_TRAILS = [
  {
    id: 'trail_gold',
    kind: 'trail',
    targetId: 'gold',
    category: 'trails',
    featured: false,
    name: 'Classic Gold',
    desc: TRAILS.gold.desc,
    rarity: 'common',
    currency: 'coins',
    price: 0,
    badge: 'DEFAULT',
    preview: { color: TRAILS.gold.color, glow: TRAILS.gold.glow, icon: '✨' }
  },
  {
    id: 'trail_cyber',
    kind: 'trail',
    targetId: 'cyber',
    category: 'trails',
    featured: false,
    name: 'Cyber Cyan',
    desc: TRAILS.cyber.desc,
    rarity: 'rare',
    currency: 'coins',
    price: 250,
    badge: null,
    preview: { color: TRAILS.cyber.color, glow: TRAILS.cyber.glow, icon: '💠' }
  },
  {
    id: 'trail_inferno',
    kind: 'trail',
    targetId: 'inferno',
    category: 'trails',
    featured: false,
    name: 'Inferno Crimson',
    desc: TRAILS.inferno.desc,
    rarity: 'rare',
    currency: 'coins',
    price: 300,
    badge: null,
    preview: { color: TRAILS.inferno.color, glow: TRAILS.inferno.glow, icon: '🔥' }
  },
  {
    id: 'trail_sakura',
    kind: 'trail',
    targetId: 'sakura',
    category: 'trails',
    featured: false,
    name: 'Sakura Slash',
    desc: TRAILS.sakura.desc,
    rarity: 'epic',
    currency: 'coins',
    price: 350,
    badge: 'NEW',
    preview: { color: TRAILS.sakura.color, glow: TRAILS.sakura.glow, icon: '🌸' }
  },
  {
    id: 'trail_lightning',
    kind: 'trail',
    targetId: 'lightning',
    category: 'trails',
    featured: true,
    name: 'Volt Gold',
    desc: TRAILS.lightning.desc,
    rarity: 'legendary',
    currency: 'gems',
    price: 25,
    badge: 'VIP',
    preview: { color: TRAILS.lightning.color, glow: TRAILS.lightning.glow, icon: '⚡' }
  }
];

const SHOP_TITLES = [
  {
    id: 'title_rookie',
    kind: 'title',
    targetId: 'Rookie Brawler',
    category: 'titles',
    featured: false,
    name: 'Rookie Brawler',
    desc: 'Gelar awal bagi petarung baru di arena.',
    rarity: 'common',
    currency: 'coins',
    price: 0,
    badge: 'FREE',
    preview: { color: '#94a3b8', icon: '🥊' }
  },
  {
    id: 'title_ringout',
    kind: 'title',
    targetId: 'Ring-Out King',
    category: 'titles',
    featured: false,
    name: 'Ring-Out King',
    desc: 'Pamerkan keahlianmu melempar lawan keluar arena.',
    rarity: 'rare',
    currency: 'coins',
    price: 200,
    badge: null,
    preview: { color: '#38bdf8', icon: '🌊' }
  },
  {
    id: 'title_combo',
    kind: 'title',
    targetId: 'Combo Master',
    category: 'titles',
    featured: false,
    name: 'Combo Master',
    desc: 'Gelar bergengsi bagi ahli kombo udara tanpa henti.',
    rarity: 'epic',
    currency: 'coins',
    price: 300,
    badge: 'HOT',
    preview: { color: '#f97316', icon: '🔥' }
  },
  {
    id: 'title_legend',
    kind: 'title',
    targetId: 'Arena Legend',
    category: 'titles',
    featured: true,
    name: 'Arena Legend',
    desc: 'Gelar legendaris eksklusif bertabur aura emas.',
    rarity: 'legendary',
    currency: 'gems',
    price: 20,
    badge: 'PRESTIGE',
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
    name: 'Cyber Samurai Bundle',
    desc: 'Volt Katana + Skin Cyber Neon + Trail Cyber Cyan (Hemat 200 Coins!)',
    rarity: 'epic',
    currency: 'coins',
    price: 650,
    originalPrice: 850,
    badge: 'HEMAT 24%',
    grants: {
      accessories: ['katana'],
      palettes: ['violet'],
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
    rarity: 'legendary',
    currency: 'gems',
    price: 50,
    originalPrice: 75,
    badge: 'BEST VALUE',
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
    targetId: null,
    category: 'bundles',
    featured: true,
    name: 'Starter Brawler Pack',
    desc: '1.200 Coins + 80 Gems + Skin Shadow King Eksklusif',
    rarity: 'epic',
    currency: 'iap',
    price: 0,
    iapPrice: 'Rp 15.000',
    iapBadge: 'Coming Soon',
    badge: '3× VALUE',
    grants: {
      coins: 1200,
      gems: 80,
      palettes: ['obsidian']
    },
    preview: { color: '#f43f5e', accent: '#0f172a', icon: '💎' }
  },
  {
    id: 'iap_gem_pouch',
    kind: 'iap',
    targetId: null,
    category: 'bundles',
    featured: false,
    name: 'Pouch of 150 Gems',
    desc: '150 Gems + Bonus 300 Coins untuk koleksi skin & VFX premium.',
    rarity: 'rare',
    currency: 'iap',
    price: 0,
    iapPrice: 'Rp 29.000',
    iapBadge: 'Coming Soon',
    badge: 'PLAY STORE',
    grants: {
      gems: 150,
      coins: 300
    },
    preview: { color: '#38bdf8', accent: '#0ea5e9', icon: '💠' }
  },
  {
    id: 'iap_legend_vault',
    kind: 'iap',
    targetId: null,
    category: 'bundles',
    featured: false,
    name: 'Legend Vault 500 Gems',
    desc: '500 Gems + 2.500 Coins + Bonus Title Arena Legend.',
    rarity: 'legendary',
    currency: 'iap',
    price: 0,
    iapPrice: 'Rp 79.000',
    iapBadge: 'Coming Soon',
    badge: 'MEGA PACK',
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
      maxCombo: 0
    },
    history: [],
    daily: createDailyQuests(),
    owned: {
      styles: ['fighter', 'spy', 'esper', 'armor'],
      palettes: ['crimson', 'cobalt', 'emerald', 'amber'],
      accessories: ['blaze', 'wings'],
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
    stats: {
      matches: Math.max(0, Math.floor(Number(rawStats.matches) || 0)),
      wins: Math.max(0, Math.floor(Number(rawStats.wins) || 0)),
      kos: Math.max(0, Math.floor(Number(rawStats.kos) || 0)),
      ringOuts: Math.max(0, Math.floor(Number(rawStats.ringOuts) || 0)),
      maxCombo: Math.max(0, Math.floor(Number(rawStats.maxCombo) || 0))
    },
    history: Array.isArray(raw.history) ? raw.history.slice(0, 10) : [],
    daily,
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
  if (!parsed || !parsed.daily || parsed.daily.date !== profile.daily.date || parsed.id !== profile.id) {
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

  const saved = saveProfile(profile);
  return {
    ok: true,
    item,
    unlocked,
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
// DAILY QUESTS & MATCH PROGRESSION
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

export function recordMatchResult({
  mode = 'ffa',
  stage = 'colosseum',
  won = false,
  kos = 0,
  ringOuts = 0,
  maxCombo = 0
} = {}) {
  const profile = loadProfile();
  const cleanKos = Math.max(0, Math.floor(Number(kos) || 0));
  const cleanRo = Math.max(0, Math.floor(Number(ringOuts) || 0));
  const cleanCombo = Math.max(0, Math.floor(Number(maxCombo) || 0));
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

  // Push match history (last 10)
  const record = {
    mode: String(mode || 'ffa'),
    stage: String(stage || 'colosseum'),
    won: isWin,
    kos: cleanKos,
    ringOuts: cleanRo,
    coinsEarned,
    ts: Date.now()
  };
  profile.history = [record, ...profile.history].slice(0, 10);

  const saved = saveProfile(profile);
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
    record,
    profile: saved
  };
}

// =========================================================================
// MOCK + REAL GLOBAL LEADERBOARD
// =========================================================================
const GLOBAL_LEADERBOARD_SEEDS = [
  { id: 'BK-9F4A2C11', nickname: 'KuyRajaRingOut', country: 'ID', flag: '🇮🇩', rankPoints: 2940, wins: 142, style: 'fighter', title: 'Arena Legend' },
  { id: 'BK-7E18B0D4', nickname: 'KazumaJP',       country: 'JP', flag: '🇯🇵', rankPoints: 2710, wins: 128, style: 'spy',     title: 'Combo Master' },
  { id: 'BK-4C82D39A', nickname: 'SundaBlitz',     country: 'ID', flag: '🇮🇩', rankPoints: 2420, wins: 109, style: 'esper',   title: 'Ring-Out King' },
  { id: 'BK-1A95F62E', nickname: 'SeoulStriker',   country: 'KR', flag: '🇰🇷', rankPoints: 2150, wins: 97,  style: 'spy',     title: 'Arena Legend' },
  { id: 'BK-6B04E81C', nickname: 'BangJago99',     country: 'ID', flag: '🇮🇩', rankPoints: 1860, wins: 84,  style: 'armor',   title: 'Ring-Out King' },
  { id: 'BK-8D31A57F', nickname: 'MerlionAce',     country: 'SG', flag: '🇸🇬', rankPoints: 1520, wins: 68,  style: 'fighter', title: 'Combo Master' },
  { id: 'BK-2F70C94B', nickname: 'GarudaVolt',     country: 'ID', flag: '🇮🇩', rankPoints: 1240, wins: 54,  style: 'esper',   title: 'Combo Master' },
  { id: 'BK-5E19D40A', nickname: 'KualaBrawler',   country: 'MY', flag: '🇲🇾', rankPoints: 960,  wins: 41,  style: 'armor',   title: 'Ring-Out King' },
  { id: 'BK-3C62B18D', nickname: 'NusantaraKO',    country: 'ID', flag: '🇮🇩', rankPoints: 720,  wins: 30,  style: 'fighter', title: 'Ring-Out King' },
  { id: 'BK-0A47E35C', nickname: 'ManilaDash',     country: 'PH', flag: '🇵🇭', rankPoints: 480,  wins: 19,  style: 'spy',     title: 'Rookie Brawler' },
  { id: 'BK-B284F109', nickname: 'BaksoSlam',      country: 'ID', flag: '🇮🇩', rankPoints: 240,  wins: 9,   style: 'armor',   title: 'Rookie Brawler' },
  { id: 'BK-D513A87E', nickname: 'CendolPunch',    country: 'ID', flag: '🇮🇩', rankPoints: 120,  wins: 4,   style: 'fighter', title: 'Rookie Brawler' }
];

export function getLeaderboard(profile = null) {
  const p = profile || loadProfile();
  const playerEntry = {
    id: p.id,
    nickname: p.nickname,
    country: 'ID',
    flag: '🇮🇩',
    rankPoints: p.rankPoints,
    wins: p.stats.wins,
    style: p.equipped.style,
    title: p.equipped.title,
    isPlayer: true
  };

  const combined = [
    ...GLOBAL_LEADERBOARD_SEEDS.map((e) => ({ ...e, isPlayer: false })),
    playerEntry
  ];

  combined.sort((a, b) => {
    if (b.rankPoints !== a.rankPoints) return b.rankPoints - a.rankPoints;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.isPlayer ? -1 : b.isPlayer ? 1 : 0;
  });

  return combined.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
    rankInfo: getRankInfo(entry.rankPoints)
  }));
}
