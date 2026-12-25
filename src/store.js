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

import { ANIME_SKINS, ALL_SKIN_IDS } from './skins.js';

export { ALL_SKIN_IDS };

// =========================================================================
// ALL UNLOCKED MASTER ID LISTS (FREE BETA — ZERO PAYWALLS)
// =========================================================================
export const ALL_STYLE_IDS = Object.freeze(['fighter', 'spy', 'esper', 'armor']);

export const ALL_ACCESSORY_IDS = Object.freeze([
  'blaze',
  'katana',
  'cannon',
  'wings',
  'frost',
  'giant',
  'shadow',
  'dragon',
  'chidori',
  'rasengan',
  'bunshin',
  'repulsor',
  'batarang',
  'heatvision',
  'scythe',
  'boots'
]);

const CLASSIC_SKIN_IDS = new Set(['crimson', 'cobalt', 'emerald', 'amber']);

// =========================================================================
// EXCLUSIVE SHOWCASE PALETTES (All 20 Anime, Hero & Valhalla Skins — Unlocked!)
// =========================================================================
export const EXTRA_PALETTES = ANIME_SKINS.filter((s) => !CLASSIC_SKIN_IDS.has(s.id));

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

export const ALL_TRAIL_IDS = Object.freeze(Object.keys(TRAILS));

// =========================================================================
// KO EFFECTS (All Unlocked By Default)
// =========================================================================
export const KO_EFFECTS = {
  burst: {
    id: 'burst',
    name: 'Starburst Impact',
    color: '#facc15',
    accent: '#ffffff',
    icon: '💥',
    desc: 'Ledakan bintang emas klasik saat menjatuhkan lawan.',
    rarity: 'common'
  },
  lightning: {
    id: 'lightning',
    name: 'Thunder Pillar',
    color: '#22d3ee',
    accent: '#fde047',
    icon: '⚡',
    desc: 'Pilar petir sian menyambar langit saat KO!',
    rarity: 'epic'
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Storm',
    color: '#f472b6',
    accent: '#fdf2f8',
    icon: '🌸',
    desc: 'Badai kelopak sakura berhamburan dramatis saat lawan KO.',
    rarity: 'epic'
  },
  inferno: {
    id: 'inferno',
    name: 'Supernova Flame',
    color: '#ef4444',
    accent: '#f97316',
    icon: '🔥',
    desc: 'Kobaran supernova membara menggetarkan seluruh arena!',
    rarity: 'legendary'
  },
  void: {
    id: 'void',
    name: 'Infinity Shatter',
    color: '#818cf8',
    accent: '#38bdf8',
    icon: '♾️',
    desc: 'Retakan dimensi ungu-sian meledak saat KO telak.',
    rarity: 'legendary'
  },
  comic: {
    id: 'comic',
    name: 'Comic POW!',
    color: '#fb923c',
    accent: '#fef08a',
    icon: '💢',
    desc: 'Efek letupan komik aksi penuh warna saat lawan terlempar!',
    rarity: 'rare'
  }
};

export const ALL_KO_EFFECT_IDS = Object.freeze(Object.keys(KO_EFFECTS));

// =========================================================================
// EMOTES (All Unlocked By Default)
// =========================================================================
export const EMOTES = {
  gg: {
    id: 'gg',
    name: 'GG!',
    label: 'GG!',
    icon: '👍',
    color: '#22c55e',
    desc: 'Salam sportivitas juara usai bertarung.',
    rarity: 'common'
  },
  taunt: {
    id: 'taunt',
    name: 'Come On!',
    label: 'SINI MAJU!',
    icon: '😤',
    color: '#ef4444',
    desc: 'Pose menantang lawan maju ke tengah arena!',
    rarity: 'rare'
  },
  flex: {
    id: 'flex',
    name: 'Power Flex',
    label: 'FULL POWER!',
    icon: '💪',
    color: '#f59e0b',
    desc: 'Pamer kekuatan penuh dengan aura berkobar!',
    rarity: 'epic'
  },
  laugh: {
    id: 'laugh',
    name: 'Haha!',
    label: 'HAHAHA!',
    icon: '😂',
    color: '#38bdf8',
    desc: 'Tawa santai setelah menghindar atau ring-out lawan.',
    rarity: 'common'
  },
  bow: {
    id: 'bow',
    name: 'Respect Bow',
    label: 'RESPECT!',
    icon: '🙇',
    color: '#a855f7',
    desc: 'Hormat bela diri khas petarung sejati.',
    rarity: 'rare'
  },
  fire: {
    id: 'fire',
    name: 'On Fire!',
    label: 'ON FIRE!',
    icon: '🔥',
    color: '#f97316',
    desc: 'Semangat membara siap menyapu bersih arena!',
    rarity: 'legendary'
  }
};

export const ALL_EMOTE_IDS = Object.freeze(Object.keys(EMOTES));

export const ALL_TITLE_IDS = Object.freeze([
  'Rookie Brawler',
  'Ring-Out King',
  'Combo Master',
  'Arena Legend'
]);

// =========================================================================
// SHOP CATALOG (Organized by category — ALL UNLOCKED / FREE BETA!)
// =========================================================================
export const SHOP_CATEGORIES = [
  { id: 'featured',    label: 'Featured',    icon: '' },
  { id: 'skins',       label: 'Skins (24)',  icon: '' },
  { id: 'accessories', label: 'Jurus (16)',  icon: '' },
  { id: 'trails',      label: 'Slash VFX',   icon: '' },
  { id: 'koEffects',   label: 'KO Effects',  icon: '' },
  { id: 'emotes',      label: 'Emotes',      icon: '' },
  { id: 'titles',      label: 'Title',       icon: '' },
  { id: 'bundles',     label: 'Free Packs',  icon: '' }
];

const FEATURED_SKIN_IDS = new Set([
  'valkyrie', 'vikingking', 'scythelord', 'kitsuneblade',
  'ironmech', 'nightbat', 'solarknight', 'cursedeyes',
  'lightningclan', 'shinobi', 'pirate', 'saiyan', 'onepunch', 'goldking'
]);

const SHOP_SKINS = ANIME_SKINS.map((s) => ({
  id: 'skin_' + s.id,
  kind: 'palette',
  grantKind: 'palette',
  grantId: s.id,
  targetId: s.id,
  category: 'skins',
  featured: FEATURED_SKIN_IDS.has(s.id),
  name: s.name,
  desc: s.desc,
  rarity: s.rarity || 'Epic',
  currency: 'coins',
  price: 0,
  badge: 'FREE BETA',
  statusLabel: 'UNLOCKED / FREE BETA',
  unlockedByDefault: true,
  previewColor: s.main,
  preview: { main: s.main, sub: s.sub, trim: s.trim }
}));

const SHOP_ACCESSORIES = [
  // ── 2 NEW BRAWLHALLA-INSPIRED LEGENDARY WEAPONS (Unlocked!) ────────────
  {
    id: 'acc_scythe',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'scythe',
    targetId: 'scythe',
    category: 'accessories',
    featured: true,
    name: 'Soul Scythe',
    desc: 'Jurus Soul Reap Hook: sabit arwah melengkung yang mengait & melempar musuh ke tepi Ring-Out!',
    rarity: 'Legendary',
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
    icon: '🌙',
    previewColor: '#22d3ee',
    preview: { color: '#22d3ee', accent: '#0e7490', icon: '🌙' }
  },
  {
    id: 'acc_boots',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'boots',
    targetId: 'boots',
    category: 'accessories',
    featured: true,
    name: 'Battle Boots',
    desc: 'Jurus Cyclone Kick Rush: kombo 4 tendangan putar secepat kilat berakhiran hempasan meteor!',
    rarity: 'Legendary',
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
    icon: '🥾',
    previewColor: '#f59e0b',
    preview: { color: '#f59e0b', accent: '#38bdf8', icon: '🥾' }
  },

  // ── 6 NEW POP-CULTURE & SHINOBI JURUS ACCESSORIES (Unlocked!) ──────────
  {
    id: 'acc_chidori',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'chidori',
    targetId: 'chidori',
    category: 'accessories',
    featured: true,
    name: 'Thunder Fang (Chidori)',
    desc: 'Jurus Chidori Surge: tusukan kilat berkecepatan tinggi dengan ribuan petir biru!',
    rarity: 'Legendary',
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
    icon: '⚡',
    previewColor: '#22d3ee',
    preview: { color: '#22d3ee', accent: '#e0f2fe', icon: '⚡' }
  },
  {
    id: 'acc_rasengan',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'rasengan',
    targetId: 'rasengan',
    category: 'accessories',
    featured: true,
    name: 'Spiral Orb (Rasengan)',
    desc: 'Jurus Spiral Vortex: bola pusaran angin chakra yang menghantam & melontarkan lawan!',
    rarity: 'Legendary',
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
    icon: '🌀',
    previewColor: '#38bdf8',
    preview: { color: '#38bdf8', accent: '#bae6fd', icon: '🌀' }
  },
  {
    id: 'acc_bunshin',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'bunshin',
    targetId: 'bunshin',
    category: 'accessories',
    featured: true,
    name: 'Shadow Clone (Bunshin)',
    desc: 'Jurus Kage Bunshin: memanggil bayangan klon shinobi untuk kombo keroyokan!',
    rarity: 'Epic',
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
    icon: '👥',
    previewColor: '#f97316',
    preview: { color: '#f97316', accent: '#fde047', icon: '👥' }
  },
  {
    id: 'acc_repulsor',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'repulsor',
    targetId: 'repulsor',
    category: 'accessories',
    featured: true,
    name: 'Arc Repulsor',
    desc: 'Jurus Unibeam Repulsor: tembakan sinar energi reaktor dada berdaya dorong tinggi!',
    rarity: 'Legendary',
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
    icon: '🤖',
    previewColor: '#06b6d4',
    preview: { color: '#06b6d4', accent: '#facc15', icon: '🤖' }
  },
  {
    id: 'acc_batarang',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'batarang',
    targetId: 'batarang',
    category: 'accessories',
    featured: true,
    name: 'Night Batarang',
    desc: 'Jurus Triple Batarang: lemparan bumerang malam tajam & stun taktis jarak jauh!',
    rarity: 'Epic',
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
    icon: '🦇',
    previewColor: '#eab308',
    preview: { color: '#eab308', accent: '#18181b', icon: '🦇' }
  },
  {
    id: 'acc_heatvision',
    kind: 'accessory',
    grantKind: 'accessory',
    grantId: 'heatvision',
    targetId: 'heatvision',
    category: 'accessories',
    featured: true,
    name: 'Solar Heat Vision',
    desc: 'Jurus Solar Laser: pancaran sinar panas merah membara menyapu musuh di depan!',
    rarity: 'Legendary',
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
    icon: '☀️',
    previewColor: '#ef4444',
    preview: { color: '#ef4444', accent: '#facc15', icon: '☀️' }
  },

  // ── 4 SPECIAL GETAMPED ACCESSORIES (Unlocked!) ─────────────────────────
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
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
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
    featured: false,
    name: 'Giant Crusher',
    desc: 'Skill Seismic Slam: hantaman raksasa dengan gelombang kejut super knockback!',
    rarity: 'Epic',
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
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
    featured: false,
    name: 'Shadow Claws',
    desc: 'Skill Phantom Blink: teleportasi bayangan & kombo cakar gelap mematikan!',
    rarity: 'Epic',
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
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
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
    icon: '🐉',
    previewColor: '#ef4444',
    preview: { color: '#ef4444', accent: '#facc15', icon: '🐉' }
  },

  // ── 4 CLASSIC STARTER ACCESSORIES (Unlocked!) ──────────────────────────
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
    badge: 'UNLOCKED',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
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
    badge: 'UNLOCKED',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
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
    badge: 'UNLOCKED',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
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
    badge: 'UNLOCKED',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
    icon: '🪽',
    previewColor: '#10b981',
    preview: { color: '#10b981', accent: '#a7f3d0', icon: '🪽' }
  }
];

const SHOP_TRAILS = Object.values(TRAILS).map((tr) => ({
  id: 'trail_' + tr.id,
  kind: 'trail',
  grantKind: 'trail',
  grantId: tr.id,
  targetId: tr.id,
  category: 'trails',
  featured: tr.id === 'lightning' || tr.id === 'sakura',
  name: tr.name,
  desc: tr.desc,
  rarity: tr.rarity.charAt(0).toUpperCase() + tr.rarity.slice(1),
  currency: 'coins',
  price: 0,
  badge: 'FREE BETA',
  statusLabel: 'UNLOCKED / FREE BETA',
  unlockedByDefault: true,
  icon: tr.id === 'gold' ? '✨' : (tr.id === 'cyber' ? '💠' : (tr.id === 'inferno' ? '🔥' : (tr.id === 'sakura' ? '🌸' : '⚡'))),
  previewColor: tr.color,
  preview: { color: tr.color, glow: tr.glow }
}));

const SHOP_KO_EFFECTS = Object.values(KO_EFFECTS).map((ko) => ({
  id: 'ko_' + ko.id,
  kind: 'koEffect',
  grantKind: 'koEffect',
  grantId: ko.id,
  targetId: ko.id,
  category: 'koEffects',
  featured: ko.id === 'void' || ko.id === 'inferno',
  name: ko.name,
  desc: ko.desc,
  rarity: ko.rarity.charAt(0).toUpperCase() + ko.rarity.slice(1),
  currency: 'coins',
  price: 0,
  badge: 'FREE BETA',
  statusLabel: 'UNLOCKED / FREE BETA',
  unlockedByDefault: true,
  icon: ko.icon,
  previewColor: ko.color,
  preview: { color: ko.color, accent: ko.accent, icon: ko.icon }
}));

const SHOP_EMOTES = Object.values(EMOTES).map((em) => ({
  id: 'emote_' + em.id,
  kind: 'emote',
  grantKind: 'emote',
  grantId: em.id,
  targetId: em.id,
  category: 'emotes',
  featured: em.id === 'fire' || em.id === 'flex',
  name: em.name,
  desc: em.desc,
  rarity: em.rarity.charAt(0).toUpperCase() + em.rarity.slice(1),
  currency: 'coins',
  price: 0,
  badge: 'FREE BETA',
  statusLabel: 'UNLOCKED / FREE BETA',
  unlockedByDefault: true,
  icon: em.icon,
  previewColor: em.color,
  preview: { color: em.color, icon: em.icon }
}));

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
    badge: 'UNLOCKED',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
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
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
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
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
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
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
    icon: '👑',
    previewColor: '#facc15',
    preview: { color: '#facc15', icon: '👑' }
  }
];

const SHOP_BUNDLES = [
  {
    id: 'bundle_free_beta_all',
    kind: 'bundle',
    grantKind: 'palette',
    grantId: 'ironmech',
    targetId: 'ironmech',
    category: 'bundles',
    featured: true,
    name: 'All-Access Free Beta Pack',
    desc: 'Semua 24 Skin + 16 Jurus + Trails + KO Effects + Emotes sudah UNLOCKED GRATIS!',
    rarity: 'Legendary',
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
    icon: '🎁',
    previewColor: '#facc15',
    grants: {
      palettes: [...ALL_SKIN_IDS],
      accessories: [...ALL_ACCESSORY_IDS],
      trails: [...ALL_TRAIL_IDS],
      koEffects: [...ALL_KO_EFFECT_IDS],
      emotes: [...ALL_EMOTE_IDS],
      titles: [...ALL_TITLE_IDS]
    },
    preview: { color: '#facc15', accent: '#22d3ee', icon: '🎁' }
  },
  {
    id: 'bundle_cyber_samurai',
    kind: 'bundle',
    grantKind: 'palette',
    grantId: 'reaper',
    targetId: 'reaper',
    category: 'bundles',
    featured: false,
    name: 'Shadow Blade Bundle',
    desc: 'Shadow Claws + Skin Hollow Blade + Trail Cyber Cyan (Unlocked Free Beta!)',
    rarity: 'Epic',
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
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
    grantKind: 'palette',
    grantId: 'goldking',
    targetId: 'goldking',
    category: 'bundles',
    featured: false,
    name: 'Royal Champion Pack',
    desc: 'Skin Golden Champion + Trail Volt Gold + Title Arena Legend (Unlocked Free Beta!)',
    rarity: 'Legendary',
    currency: 'coins',
    price: 0,
    badge: 'FREE BETA',
    statusLabel: 'UNLOCKED / FREE BETA',
    unlockedByDefault: true,
    icon: '👑',
    previewColor: '#facc15',
    grants: {
      palettes: ['goldking'],
      trails: ['lightning'],
      titles: ['Arena Legend']
    },
    preview: { color: '#facc15', accent: '#1e1b4b', icon: '👑' }
  }
];

const ALL_CATALOG_ITEMS = [
  ...SHOP_SKINS,
  ...SHOP_ACCESSORIES,
  ...SHOP_TRAILS,
  ...SHOP_KO_EFFECTS,
  ...SHOP_EMOTES,
  ...SHOP_TITLES,
  ...SHOP_BUNDLES
];

export const SHOP_CATALOG = {
  featured: ALL_CATALOG_ITEMS.filter((item) => item.featured),
  skins: SHOP_SKINS,
  accessories: SHOP_ACCESSORIES,
  acc: SHOP_ACCESSORIES,
  trails: SHOP_TRAILS,
  koEffects: SHOP_KO_EFFECTS,
  ko: SHOP_KO_EFFECTS,
  emotes: SHOP_EMOTES,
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

export const MMR_DEFAULT = 1000;
export const MMR_TIERS = [
  { id: 'bronze',   name: 'Bronze',   minMmr: 0,    color: '#e5994b', bg: '#431407' },
  { id: 'silver',   name: 'Silver',   minMmr: 1050, color: '#cbd5e1', bg: '#1e293b' },
  { id: 'gold',     name: 'Gold',     minMmr: 1250, color: '#facc15', bg: '#422006' },
  { id: 'platinum', name: 'Platinum', minMmr: 1500, color: '#22d3ee', bg: '#083344' },
  { id: 'diamond',  name: 'Diamond',  minMmr: 1800, color: '#818cf8', bg: '#1e1b4b' },
  { id: 'legend',   name: 'Legend',   minMmr: 2200, color: '#fb7185', bg: '#4c0519' }
];

export function getMmrTierInfo(rawMmr = MMR_DEFAULT) {
  const num = Number(rawMmr);
  const mmr = Number.isFinite(num) ? Math.max(100, Math.min(4000, Math.round(num))) : MMR_DEFAULT;
  let idx = 0;
  for (let i = MMR_TIERS.length - 1; i >= 0; i--) {
    if (mmr >= MMR_TIERS[i].minMmr) {
      idx = i;
      break;
    }
  }
  const current = MMR_TIERS[idx];
  const next = MMR_TIERS[idx + 1] || null;
  const floor = idx === 0 ? 800 : current.minMmr;
  const span = next ? Math.max(1, next.minMmr - floor) : 1;
  const progress = next ? Math.min(1, Math.max(0, (mmr - floor) / span)) : 1;

  return {
    id: current.id,
    tier: current.name,
    name: current.name,
    mmr,
    color: current.color,
    bg: current.bg,
    minMmr: current.minMmr,
    nextTier: next ? next.name : null,
    nextTierMmr: next ? next.minMmr : null,
    mmrToNext: next ? Math.max(0, next.minMmr - mmr) : 0,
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
export const VALID_BGM_TRACKS = Object.freeze([
  'shonen',
  'cyber',
  'arcade',
  'boss',
  'chill',
  'off'
]);

export const DEFAULT_SETTINGS = Object.freeze({
  bgmVol: 0.75,
  sfxVol: 0.85,
  hudScale: 'normal', // 'sm' | 'normal' | 'lg'
  camShake: true,
  gfxQuality: 'high', // 'fast' | 'high' | 'ultra'
  hapticsEnabled: true,
  bgmTrack: 'shonen'
});

const VALID_HUD_SCALES = new Set(['sm', 'normal', 'lg']);
const VALID_GFX_QUALITIES = new Set(['fast', 'high', 'ultra']);

function clampUnit(val, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.max(0, Math.min(1, n)) * 100) / 100;
}

function normalizeBgmTrack(val, fallback = DEFAULT_SETTINGS.bgmTrack) {
  if (typeof val === 'string' && val.trim().length > 0) {
    return val.trim().slice(0, 32);
  }
  return fallback;
}

function normalizeSettings(raw, topLevelFallback = null) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const fb = topLevelFallback && typeof topLevelFallback === 'object' ? topLevelFallback : {};
  const rawHaptics = src.hapticsEnabled !== undefined ? src.hapticsEnabled : fb.hapticsEnabled;
  const rawTrack = src.bgmTrack !== undefined ? src.bgmTrack : fb.bgmTrack;
  return {
    bgmVol: clampUnit(src.bgmVol, DEFAULT_SETTINGS.bgmVol),
    sfxVol: clampUnit(src.sfxVol, DEFAULT_SETTINGS.sfxVol),
    hudScale: VALID_HUD_SCALES.has(src.hudScale) ? src.hudScale : DEFAULT_SETTINGS.hudScale,
    camShake: src.camShake !== undefined ? Boolean(src.camShake) : DEFAULT_SETTINGS.camShake,
    gfxQuality: VALID_GFX_QUALITIES.has(src.gfxQuality) ? src.gfxQuality : DEFAULT_SETTINGS.gfxQuality,
    hapticsEnabled: rawHaptics !== undefined ? Boolean(rawHaptics) : DEFAULT_SETTINGS.hapticsEnabled,
    bgmTrack: normalizeBgmTrack(rawTrack, DEFAULT_SETTINGS.bgmTrack)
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
    desc: 'Miliki 3 Anime Skin eksklusif di koleksi.',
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

const NON_STARTER_ANIME_IDS = new Set(ANIME_SKINS.filter((s) => !CLASSIC_SKIN_IDS.has(s.id)).map((s) => s.id));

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
  jurus: 'accessories',
  trail: 'trails',
  trails: 'trails',
  koeffect: 'koEffects',
  koeffects: 'koEffects',
  ko_effect: 'koEffects',
  ko: 'koEffects',
  emote: 'emotes',
  emotes: 'emotes',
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
  jurus: 'accessory',
  trail: 'trail',
  trails: 'trail',
  koeffect: 'koEffect',
  koeffects: 'koEffect',
  ko_effect: 'koEffect',
  ko: 'koEffect',
  emote: 'emote',
  emotes: 'emote',
  title: 'title',
  titles: 'title'
};

function uniqueArray(arr, fallback) {
  const src = Array.isArray(arr) ? arr : fallback;
  const merged = [...fallback, ...src];
  return Array.from(new Set(merged.filter((v) => typeof v === 'string' && v.length > 0)));
}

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

function createDefaultProfile() {
  return {
    id: generatePlayerId(),
    recoveryCode: '',
    tutorialDone: false,
    nickname: 'Fighter',
    coins: 500,
    gems: 50,
    xp: 0,
    level: 1,
    rankPoints: 100,
    mmr: MMR_DEFAULT,
    mmrPeak: MMR_DEFAULT,
    mmrTier: getMmrTierInfo(MMR_DEFAULT).name,
    rankedMatches: 0,
    rankedWins: 0,
    hapticsEnabled: DEFAULT_SETTINGS.hapticsEnabled,
    bgmTrack: DEFAULT_SETTINGS.bgmTrack,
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
      styles: [...ALL_STYLE_IDS],
      palettes: [...ALL_SKIN_IDS],
      accessories: [...ALL_ACCESSORY_IDS],
      trails: [...ALL_TRAIL_IDS],
      koEffects: [...ALL_KO_EFFECT_IDS],
      emotes: [...ALL_EMOTE_IDS],
      titles: [...ALL_TITLE_IDS]
    },
    equipped: {
      style: 'fighter',
      palette: 'crimson',
      accessory: 'blaze',
      trail: 'gold',
      koEffect: 'burst',
      emote: 'gg',
      title: 'Rookie Brawler'
    }
  };
}

/**
 * Frozen reference template of the default all-unlocked profile.
 */
export const DEFAULT_PROFILE = Object.freeze({
  recoveryCode: '',
  tutorialDone: false,
  nickname: 'Fighter',
  coins: 500,
  gems: 50,
  xp: 0,
  level: 1,
  rankPoints: 100,
  mmr: MMR_DEFAULT,
  mmrPeak: MMR_DEFAULT,
  mmrTier: 'Bronze',
  rankedMatches: 0,
  rankedWins: 0,
  hapticsEnabled: DEFAULT_SETTINGS.hapticsEnabled,
  bgmTrack: DEFAULT_SETTINGS.bgmTrack,
  settings: DEFAULT_SETTINGS,
  owned: Object.freeze({
    styles: ALL_STYLE_IDS,
    palettes: ALL_SKIN_IDS,
    accessories: ALL_ACCESSORY_IDS,
    trails: ALL_TRAIL_IDS,
    koEffects: ALL_KO_EFFECT_IDS,
    emotes: ALL_EMOTE_IDS,
    titles: ALL_TITLE_IDS
  }),
  equipped: Object.freeze({
    style: 'fighter',
    palette: 'crimson',
    accessory: 'blaze',
    trail: 'gold',
    koEffect: 'burst',
    emote: 'gg',
    title: 'Rookie Brawler'
  })
});

function normalizeProfile(raw) {
  const def = createDefaultProfile();
  if (!raw || typeof raw !== 'object') return def;

  const today = getTodayDateString();
  const rawStats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  const rawOwned = raw.owned && typeof raw.owned === 'object' ? raw.owned : {};
  const rawEquipped = raw.equipped && typeof raw.equipped === 'object' ? raw.equipped : {};

  const xp = Math.max(0, Math.floor(Number(raw.xp) || 0));
  const levelInfo = getLevelInfo(xp);

  // Merge ALL unlocked skins (24), accessories (16), trails (5), KO effects (6), emotes (6), titles (4)
  // into both new and previously saved localStorage profiles!
  const owned = {
    styles: uniqueArray(rawOwned.styles, def.owned.styles),
    palettes: uniqueArray(rawOwned.palettes, def.owned.palettes),
    accessories: uniqueArray(rawOwned.accessories, def.owned.accessories),
    trails: uniqueArray(rawOwned.trails, def.owned.trails),
    koEffects: uniqueArray(rawOwned.koEffects, def.owned.koEffects),
    emotes: uniqueArray(rawOwned.emotes, def.owned.emotes),
    titles: uniqueArray(rawOwned.titles, def.owned.titles)
  };

  const equipped = {
    style: owned.styles.includes(rawEquipped.style) ? rawEquipped.style : def.equipped.style,
    palette: owned.palettes.includes(rawEquipped.palette) ? rawEquipped.palette : def.equipped.palette,
    accessory: owned.accessories.includes(rawEquipped.accessory) ? rawEquipped.accessory : def.equipped.accessory,
    trail: owned.trails.includes(rawEquipped.trail) ? rawEquipped.trail : def.equipped.trail,
    koEffect: owned.koEffects.includes(rawEquipped.koEffect) ? rawEquipped.koEffect : def.equipped.koEffect,
    emote: owned.emotes.includes(rawEquipped.emote) ? rawEquipped.emote : def.equipped.emote,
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
  const settings = normalizeSettings(raw.settings, raw);

  const cleanNick = typeof raw.nickname === 'string' && raw.nickname.trim().length > 0
    ? raw.nickname.trim().slice(0, 18)
    : def.nickname;

  const cleanId =
    typeof raw.id === 'string' && /^BK-[A-Za-z0-9_-]{3,32}$/.test(raw.id.trim())
      ? raw.id.trim()
      : def.id;

  const rawMmr = Number(raw.mmr);
  const mmr = Number.isFinite(rawMmr) ? Math.max(100, Math.min(4000, Math.round(rawMmr))) : def.mmr;
  const rawPeak = Number(raw.mmrPeak);
  const mmrPeak = Math.max(mmr, Number.isFinite(rawPeak) ? Math.max(100, Math.min(4000, Math.round(rawPeak))) : mmr);
  const mmrTier = getMmrTierInfo(mmr).name;
  const rankedMatches = Math.max(0, Math.floor(Number(raw.rankedMatches) || 0));
  const rankedWins = Math.max(0, Math.min(rankedMatches || 999999, Math.floor(Number(raw.rankedWins) || 0)));

  return {
    id: cleanId,
    recoveryCode: normalizeRecoveryCode(raw.recoveryCode),
    tutorialDone: Boolean(raw.tutorialDone),
    nickname: cleanNick,
    coins: Math.max(0, Math.floor(Number.isFinite(Number(raw.coins)) ? Number(raw.coins) : def.coins)),
    gems: Math.max(0, Math.floor(Number.isFinite(Number(raw.gems)) ? Number(raw.gems) : def.gems)),
    xp,
    level: levelInfo.level,
    rankPoints: Math.max(0, Math.floor(Number.isFinite(Number(raw.rankPoints)) ? Number(raw.rankPoints) : def.rankPoints)),
    mmr,
    mmrPeak,
    mmrTier,
    rankedMatches,
    rankedWins,
    hapticsEnabled: settings.hapticsEnabled,
    bgmTrack: settings.bgmTrack,
    stats,
    history: Array.isArray(raw.history) ? raw.history.slice(0, 10) : [],
    daily,
    achievements,
    settings,
    owned,
    equipped
  };
}

function needsUnlockMigration(parsed, profile) {
  if (!parsed || !parsed.owned || !parsed.settings || !parsed.equipped) return true;
  if (parsed.tutorialDone === undefined || parsed.recoveryCode === undefined) return true;
  const parsedPalettes = Array.isArray(parsed.owned.palettes) ? parsed.owned.palettes : [];
  const parsedAccessories = Array.isArray(parsed.owned.accessories) ? parsed.owned.accessories : [];
  if (parsedPalettes.length < profile.owned.palettes.length) return true;
  if (parsedAccessories.length < profile.owned.accessories.length) return true;
  if (!ALL_SKIN_IDS.every((id) => parsedPalettes.includes(id))) return true;
  if (!ALL_ACCESSORY_IDS.every((id) => parsedAccessories.includes(id))) return true;
  if ((parsed.owned.trails || []).length < profile.owned.trails.length) return true;
  if ((parsed.owned.koEffects || []).length < profile.owned.koEffects.length) return true;
  if ((parsed.owned.emotes || []).length < profile.owned.emotes.length) return true;
  if ((parsed.owned.titles || []).length < profile.owned.titles.length) return true;
  if (parsed.settings.hapticsEnabled === undefined || !parsed.settings.bgmTrack) return true;
  if (!parsed.equipped.koEffect || !parsed.equipped.emote) return true;
  return false;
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
    !parsed.achievements ||
    needsUnlockMigration(parsed, profile)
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
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    syncProfileToCloud(saved).catch(() => {});
  }
  return { ok: true, profile: saved };
}

export function markTutorialDone(opts = {}) {
  const p = loadProfile();
  if (p.tutorialDone) {
    return {
      ok: true,
      alreadyDone: true,
      bonusCoins: 0,
      message: 'Tutorial sudah selesai sebelumnya.',
      profile: p
    };
  }
  p.tutorialDone = true;
  p.coins += 500;
  const saved = saveProfile(p);
  if (opts.sync !== false && typeof window !== 'undefined' && typeof fetch === 'function') {
    syncProfileToCloud(saved).catch(() => {});
  }
  return {
    ok: true,
    alreadyDone: false,
    bonusCoins: 500,
    message: 'Tutorial selesai! +500 Bonus Coins!',
    profile: saved
  };
}

export function getSettings(profile = null) {
  const p = profile || loadProfile();
  return { ...normalizeSettings(p.settings, p) };
}

export function updateSettings(patch = {}) {
  const p = loadProfile();
  const next = normalizeSettings({
    ...(p.settings || DEFAULT_SETTINGS),
    ...(patch && typeof patch === 'object' ? patch : {})
  }, p);
  p.settings = next;
  p.hapticsEnabled = next.hapticsEnabled;
  p.bgmTrack = next.bgmTrack;
  const saved = saveProfile(p);
  return { ...saved.settings };
}

export function getHapticsEnabled(profile = null) {
  return getSettings(profile).hapticsEnabled;
}

export function setHapticsEnabled(enabled) {
  return updateSettings({ hapticsEnabled: Boolean(enabled) }).hapticsEnabled;
}

export function getBgmTrack(profile = null) {
  return getSettings(profile).bgmTrack;
}

export function setBgmTrack(track) {
  return updateSettings({ bgmTrack: normalizeBgmTrack(track) }).bgmTrack;
}

// =========================================================================
// OWNERSHIP, PURCHASING & EQUIPPING
// =========================================================================
export function getUnlockedSkins(profile = null) {
  const p = profile || loadProfile();
  const ownedSet = new Set((p.owned && p.owned.palettes) || ALL_SKIN_IDS);
  return ANIME_SKINS.filter((s) => ownedSet.has(s.id));
}

export function isOwned(kind, id, profile = null) {
  const p = profile || loadProfile();
  const key = KIND_TO_OWNED_KEY[String(kind || '').toLowerCase()];
  if (!key || !p.owned || !Array.isArray(p.owned[key])) return false;
  return p.owned[key].includes(id);
}

const COSMETIC_OWNED_CATEGORIES = ['styles', 'palettes', 'accessories', 'trails', 'koEffects', 'emotes', 'titles'];

function isBundleFullyOwned(item, profile) {
  if (!item || !item.grants) return false;
  const g = item.grants;
  if (g.coins || g.gems) return false;
  let hasAnyCosmetic = false;
  for (const cat of COSMETIC_OWNED_CATEGORIES) {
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
    for (const cat of COSMETIC_OWNED_CATEGORIES) {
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
    const ownedKey = KIND_TO_OWNED_KEY[String(item.kind || '').toLowerCase()];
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

  // Fire-and-forget cloud leaderboard & cloud profile sync in browser environments
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    syncGlobalLeaderboard(saved).catch(() => {});
    syncProfileToCloud(saved).catch(() => {});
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
// LIVE + OFFLINE FALLBACK GLOBAL LEADERBOARD & CLOUD PROFILE SYNC
// =========================================================================
const CLOUD_RUN_API_ORIGIN = 'https://getamped-mobile-3d-816019241839.asia-southeast1.run.app';

function shouldUseCloudRunOrigin() {
  if (typeof window !== 'undefined') {
    if (window.Capacitor?.isNativePlatform?.()) return true;
    if (typeof location !== 'undefined') {
      if (location.protocol === 'capacitor:') return true;
      if (location.hostname === 'localhost' && Boolean(window.Capacitor)) return true;
    }
  }
  if (typeof location !== 'undefined' && location.hostname && location.hostname.endsWith('.vercel.app')) {
    return true;
  }
  return false;
}

export function getApiOrigin() {
  return shouldUseCloudRunOrigin() ? CLOUD_RUN_API_ORIGIN : '';
}

function getLeaderboardEndpoint() {
  return `${getApiOrigin()}/api/leaderboard`;
}

function getProfileEndpoint() {
  return `${getApiOrigin()}/api/profile`;
}

let cachedGlobalLeaderboard = null;
let cachedGlobalLeaderboardMmr = null;

const GLOBAL_LEADERBOARD_SEEDS = [
  { id: 'BK-9F4A2C11', name: 'KuyRajaRingOut', nickname: 'KuyRajaRingOut', country: 'ID', flag: '🇮🇩', rankPoints: 2640, wins: 118, kos: 386, skin: 'goldking', style: 'fighter', acc: 'dragon', title: 'Arena Legend', isSeed: true },
  { id: 'BK-7E18B0D4', name: 'KazumaJP',       nickname: 'KazumaJP',       country: 'JP', flag: '🇯🇵', rankPoints: 2210, wins: 96,  kos: 312, skin: 'reaper',   style: 'spy',     acc: 'katana', title: 'Combo Master', isSeed: true },
  { id: 'BK-4C82D39A', name: 'SundaBlitz',     nickname: 'SundaBlitz',     country: 'ID', flag: '🇮🇩', rankPoints: 1850, wins: 78,  kos: 254, skin: 'shinobi',  style: 'esper',   acc: 'shadow', title: 'Ring-Out King', isSeed: true },
  { id: 'BK-1A95F62E', name: 'SeoulStriker',   nickname: 'SeoulStriker',   country: 'KR', flag: '🇰🇷', rankPoints: 1460, wins: 61,  kos: 198, skin: 'saiyan',   style: 'fighter', acc: 'blaze',  title: 'Combo Master', isSeed: true },
  { id: 'BK-6B04E81C', name: 'GarudaVolt',     nickname: 'GarudaVolt',     country: 'ID', flag: '🇮🇩', rankPoints: 980,  wins: 42,  kos: 134, skin: 'pirate',   style: 'armor',   acc: 'giant',  title: 'Ring-Out King', isSeed: true },
  { id: 'BK-8D31A57F', name: 'MerlionAce',     nickname: 'MerlionAce',     country: 'SG', flag: '🇸🇬', rankPoints: 540,  wins: 22,  kos: 71,  skin: 'slayer',   style: 'esper',   acc: 'frost',  title: 'Rookie Brawler', isSeed: true }
];

function buildPlayerLbEntry(p) {
  const mmr = Number.isFinite(Number(p.mmr)) ? Math.round(Number(p.mmr)) : MMR_DEFAULT;
  const mmrPeak = Math.max(mmr, Number.isFinite(Number(p.mmrPeak)) ? Math.round(Number(p.mmrPeak)) : mmr);
  return {
    id: p.id,
    name: p.nickname,
    nickname: p.nickname,
    country: 'ID',
    flag: '🇮🇩',
    rankPoints: p.rankPoints,
    mmr,
    mmrPeak,
    mmrTier: getMmrTierInfo(mmr).name,
    rankedMatches: p.rankedMatches || 0,
    rankedWins: p.rankedWins || 0,
    wins: p.stats.wins,
    kos: p.stats.kos,
    skin: p.equipped.palette,
    style: p.equipped.style,
    acc: p.equipped.accessory,
    title: p.equipped.title,
    isPlayer: true
  };
}

function hydrateLeaderboardEntries(rawEntries, profile, sortBy = 'points') {
  const p = profile || loadProfile();
  const list = Array.isArray(rawEntries) ? rawEntries : [];
  const hydrated = list.map((e) => {
    const cleanName = String(e.name || e.nickname || 'Fighter');
    const rp = Math.max(0, Math.floor(Number(e.rankPoints) || 0));
    const isSeed = Boolean(e.isSeed);
    const fallbackMmr = isSeed ? Math.min(4000, MMR_DEFAULT + Math.round(rp * 0.4)) : MMR_DEFAULT;
    const rawMmr = Number(e.mmr);
    const mmr = Number.isFinite(rawMmr) ? Math.max(100, Math.min(4000, Math.round(rawMmr))) : fallbackMmr;
    const rawPeak = Number(e.mmrPeak);
    const mmrPeak = Math.max(mmr, Number.isFinite(rawPeak) ? Math.max(100, Math.min(4000, Math.round(rawPeak))) : mmr);
    const mmrInfo = getMmrTierInfo(mmr);
    return {
      id: String(e.id || ''),
      name: cleanName,
      nickname: cleanName,
      country: e.country || 'ID',
      flag: e.flag || '🇮🇩',
      rankPoints: rp,
      mmr,
      mmrPeak,
      mmrTier: e.mmrTier || mmrInfo.name,
      mmrInfo,
      rankedMatches: Math.max(0, Math.floor(Number(e.rankedMatches) || 0)),
      rankedWins: Math.max(0, Math.floor(Number(e.rankedWins) || 0)),
      wins: Math.max(0, Math.floor(Number(e.wins) || 0)),
      kos: Math.max(0, Math.floor(Number(e.kos) || 0)),
      skin: e.skin || 'crimson',
      style: e.style || 'fighter',
      acc: e.acc || 'blaze',
      title: e.title || 'Rookie Brawler',
      isSeed,
      isPlayer: e.id === p.id
    };
  });

  if (!hydrated.some((e) => e.id === p.id)) {
    const me = buildPlayerLbEntry(p);
    hydrated.push({ ...me, mmrInfo: getMmrTierInfo(me.mmr) });
  }

  hydrated.sort((a, b) => {
    if (sortBy === 'mmr') {
      if (b.mmr !== a.mmr) return b.mmr - a.mmr;
      if (b.rankPoints !== a.rankPoints) return b.rankPoints - a.rankPoints;
    } else {
      if (b.rankPoints !== a.rankPoints) return b.rankPoints - a.rankPoints;
      if (b.mmr !== a.mmr) return b.mmr - a.mmr;
    }
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.kos !== a.kos) return b.kos - a.kos;
    return a.isPlayer ? -1 : b.isPlayer ? 1 : 0;
  });

  return hydrated.slice(0, 30).map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
    rankInfo: getRankInfo(entry.rankPoints),
    mmrInfo: entry.mmrInfo || getMmrTierInfo(entry.mmr)
  }));
}

export function getLeaderboard(profile = null, opts = {}) {
  const p = profile || loadProfile();
  const sortBy = opts?.sort === 'mmr' ? 'mmr' : 'points';
  const cache = sortBy === 'mmr'
    ? (cachedGlobalLeaderboardMmr || cachedGlobalLeaderboard)
    : cachedGlobalLeaderboard;
  if (Array.isArray(cache) && cache.length > 0) {
    const withoutMe = cache.filter((e) => e.id !== p.id);
    return hydrateLeaderboardEntries([...withoutMe, buildPlayerLbEntry(p)], p, sortBy);
  }
  return hydrateLeaderboardEntries(GLOBAL_LEADERBOARD_SEEDS, p, sortBy);
}

/**
 * Persist server-authoritative Ranked Elo MMR snapshot into localStorage cleanly.
 * Accepts `/api/profile` responses, `cloudProfile` objects, or `mmr_update` player rows.
 */
export function applyMmrSnapshot(snapshot = {}) {
  if (!snapshot || typeof snapshot !== 'object') return loadProfile();
  const local = loadProfile();
  const rawMmr = snapshot.mmr ?? snapshot.after;
  if (rawMmr === undefined || rawMmr === null || !Number.isFinite(Number(rawMmr))) {
    return local;
  }
  const mmr = Math.max(100, Math.min(4000, Math.round(Number(rawMmr))));
  const rawPeak = snapshot.mmrPeak ?? snapshot.peak;
  const mmrPeak = Math.max(
    mmr,
    local.mmrPeak || MMR_DEFAULT,
    Number.isFinite(Number(rawPeak)) ? Math.max(100, Math.min(4000, Math.round(Number(rawPeak)))) : mmr
  );
  const rankedMatches = snapshot.rankedMatches !== undefined
    ? Math.max(0, Math.floor(Number(snapshot.rankedMatches) || 0))
    : (snapshot.incrementRanked ? (local.rankedMatches || 0) + 1 : (local.rankedMatches || 0));
  const rankedWins = snapshot.rankedWins !== undefined
    ? Math.max(0, Math.floor(Number(snapshot.rankedWins) || 0))
    : (snapshot.incrementWin ? (local.rankedWins || 0) + 1 : (local.rankedWins || 0));

  return saveProfile({
    ...local,
    mmr,
    mmrPeak,
    mmrTier: getMmrTierInfo(mmr).name,
    rankedMatches,
    rankedWins
  });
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
  const endpoint = opts.endpoint || getLeaderboardEndpoint();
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
    if (data?.entry && typeof data.entry.mmr === 'number') {
      applyMmrSnapshot(data.entry);
    }
    const latestP = loadProfile();
    const entries = hydrateLeaderboardEntries(data?.entries || [], latestP, 'points');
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
    const fallback = getLeaderboard(p, { sort: 'points' });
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
  const sortBy = opts?.sort === 'mmr' ? 'mmr' : 'points';
  const baseEndpoint = opts.endpoint || getLeaderboardEndpoint();
  const endpoint = sortBy === 'mmr'
    ? `${baseEndpoint}${baseEndpoint.includes('?') ? '&' : '?'}sort=mmr`
    : baseEndpoint;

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
    const serverMe = Array.isArray(data?.entries) ? data.entries.find((e) => e && e.id === p.id) : null;
    if (serverMe && typeof serverMe.mmr === 'number') {
      applyMmrSnapshot(serverMe);
    }
    const latestP = loadProfile();
    const entries = hydrateLeaderboardEntries(data?.entries || [], latestP, sortBy);
    if (sortBy === 'mmr') cachedGlobalLeaderboardMmr = entries;
    else cachedGlobalLeaderboard = entries;
    return {
      ok: true,
      online: true,
      offline: false,
      sort: sortBy,
      entries,
      total: data?.total ?? entries.length,
      updatedAt: data?.updatedAt ?? Date.now()
    };
  } catch (err) {
    const fallback = getLeaderboard(p, { sort: sortBy });
    return {
      ok: false,
      online: false,
      offline: true,
      sort: sortBy,
      entries: fallback,
      total: fallback.length,
      error: err?.message || 'offline'
    };
  }
}

// =========================================================================
// PERSISTENT CLOUD PROFILE SYNC & RECOVERY CODE RESTORE
// =========================================================================
let _profileSyncTimer = null;
let _profileSyncResolvers = [];
let _profileSyncLatestArgs = null;

function buildCloudProfilePayload(p) {
  return {
    id: p.id,
    recoveryCode: p.recoveryCode || '',
    nickname: p.nickname,
    title: p.equipped?.title || 'Rookie Brawler',
    rankPoints: p.rankPoints,
    wins: p.stats?.wins || 0,
    matches: p.stats?.matches || 0,
    kos: p.stats?.kos || 0,
    ringOuts: p.stats?.ringOuts || 0,
    maxCombo: p.stats?.maxCombo || 0,
    bottlesShattered: p.stats?.bottlesShattered || 0,
    onlineMatches: p.stats?.onlineMatches || 0,
    coins: p.coins,
    gems: p.gems,
    xp: p.xp,
    level: p.level,
    equipped: { ...p.equipped },
    tutorialDone: Boolean(p.tutorialDone)
  };
}

async function performProfileCloudSync(profile = null, opts = {}) {
  const p = profile ? normalizeProfile(profile) : loadProfile();
  const endpoint = opts.endpoint || getProfileEndpoint();
  const payload = buildCloudProfilePayload(p);

  try {
    const res = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      },
      opts.timeoutMs || 5000
    );
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    const returnedCode = normalizeRecoveryCode(data?.recoveryCode || data?.profile?.recoveryCode);
    const cloudProf = data?.profile && typeof data.profile === 'object' ? data.profile : null;

    // Persist newly issued recovery code + server-authoritative Ranked MMR into localStorage cleanly
    let localProfile = loadProfile();
    const patch = {};
    if (returnedCode && localProfile.id === p.id && localProfile.recoveryCode !== returnedCode) {
      patch.recoveryCode = returnedCode;
    } else if (returnedCode && !localProfile.recoveryCode) {
      patch.recoveryCode = returnedCode;
    }
    const serverMmr = cloudProf?.mmr ?? data?.mmr;
    if (typeof serverMmr === 'number' && Number.isFinite(serverMmr) && localProfile.id === p.id) {
      patch.mmr = serverMmr;
      if (typeof cloudProf?.mmrPeak === 'number') patch.mmrPeak = cloudProf.mmrPeak;
      if (typeof cloudProf?.rankedMatches === 'number') patch.rankedMatches = cloudProf.rankedMatches;
      if (typeof cloudProf?.rankedWins === 'number') patch.rankedWins = cloudProf.rankedWins;
    }
    if (Object.keys(patch).length > 0) {
      localProfile = saveProfile({
        ...localProfile,
        ...patch
      });
    }

    return {
      ok: true,
      online: true,
      offline: false,
      recoveryCode: returnedCode || localProfile.recoveryCode,
      cloudProfile: cloudProf,
      mmr: localProfile.mmr,
      profile: localProfile
    };
  } catch (err) {
    return {
      ok: false,
      online: false,
      offline: true,
      recoveryCode: p.recoveryCode || '',
      profile: p,
      error: err?.message || 'offline'
    };
  }
}

/**
 * Debounced, safe non-blocking POST to `/api/profile` (bridged to Cloud Run on Capacitor & `*.vercel.app`).
 * Pass `{ immediate: true }` or an explicit `{ endpoint }` to bypass debounce.
 * @param {object | null} [profile]
 * @param {object} [opts]
 */
export function syncProfileToCloud(profile = null, opts = {}) {
  const options = opts && typeof opts === 'object' ? opts : {};
  const debounceMs = options.immediate || options.endpoint
    ? 0
    : Math.max(0, Number(options.debounceMs ?? 500) || 0);

  if (debounceMs === 0) {
    return performProfileCloudSync(profile, options);
  }

  _profileSyncLatestArgs = { profile, opts: options };
  return new Promise((resolve) => {
    _profileSyncResolvers.push(resolve);
    if (_profileSyncTimer) {
      clearTimeout(_profileSyncTimer);
    }
    _profileSyncTimer = setTimeout(async () => {
      _profileSyncTimer = null;
      const args = _profileSyncLatestArgs;
      const resolvers = _profileSyncResolvers;
      _profileSyncLatestArgs = null;
      _profileSyncResolvers = [];

      const result = await performProfileCloudSync(args?.profile || null, args?.opts || {});
      for (const fn of resolvers) {
        try {
          fn(result);
        } catch (_) {}
      }
    }, debounceMs);
  });
}

/**
 * Restore a saved cloud profile by recovery code (e.g. `AMP-7K2`) and merge it into localStorage,
 * preserving Unlock-All (all 24 skins, 16 accessories, trails, KO effects, emotes, titles).
 * @param {string} code
 * @param {object} [opts]
 */
export async function restoreProfileByCode(code, opts = {}) {
  const options = opts && typeof opts === 'object' ? opts : {};
  const cleanCode = normalizeRecoveryCode(code);
  if (!cleanCode) {
    return {
      ok: false,
      reason: 'invalid_code',
      message: 'Kode recovery tidak valid. Contoh: AMP-7K2',
      profile: loadProfile()
    };
  }

  const endpoint = options.endpoint || getProfileEndpoint();
  const separator = endpoint.includes('?') ? '&' : '?';
  const url = `${endpoint}${separator}code=${encodeURIComponent(cleanCode)}`;

  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      },
      options.timeoutMs || 5000
    );

    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = null;
    }

    if (res.status === 404 || !data?.ok || !data?.profile) {
      return {
        ok: false,
        reason: res.status === 404 ? 'not_found' : 'server_error',
        message: data?.error || 'Kode recovery tidak ditemukan di server.',
        profile: loadProfile()
      };
    }

    const cloud = data.profile;
    const local = loadProfile();

    const mergedRaw = {
      ...local,
      id: typeof cloud.id === 'string' && cloud.id.trim() ? cloud.id.trim() : local.id,
      recoveryCode: normalizeRecoveryCode(data.recoveryCode || cloud.recoveryCode || cleanCode),
      nickname: cloud.nickname || local.nickname,
      rankPoints: cloud.rankPoints !== undefined ? cloud.rankPoints : local.rankPoints,
      mmr: cloud.mmr !== undefined ? cloud.mmr : (data.mmr !== undefined ? data.mmr : local.mmr),
      mmrPeak: cloud.mmrPeak !== undefined ? cloud.mmrPeak : local.mmrPeak,
      rankedMatches: cloud.rankedMatches !== undefined ? cloud.rankedMatches : local.rankedMatches,
      rankedWins: cloud.rankedWins !== undefined ? cloud.rankedWins : local.rankedWins,
      coins: cloud.coins !== undefined ? cloud.coins : local.coins,
      gems: cloud.gems !== undefined ? cloud.gems : local.gems,
      xp: cloud.xp !== undefined ? cloud.xp : local.xp,
      level: cloud.level !== undefined ? cloud.level : local.level,
      tutorialDone: Boolean(cloud.tutorialDone),
      stats: {
        ...local.stats,
        matches: cloud.matches !== undefined ? cloud.matches : local.stats.matches,
        wins: cloud.wins !== undefined ? cloud.wins : local.stats.wins,
        kos: cloud.kos !== undefined ? cloud.kos : local.stats.kos,
        ringOuts: cloud.ringOuts !== undefined ? cloud.ringOuts : local.stats.ringOuts,
        maxCombo: cloud.maxCombo !== undefined ? cloud.maxCombo : local.stats.maxCombo,
        bottlesShattered: cloud.bottlesShattered !== undefined ? cloud.bottlesShattered : local.stats.bottlesShattered,
        onlineMatches: cloud.onlineMatches !== undefined ? cloud.onlineMatches : local.stats.onlineMatches
      },
      equipped: {
        ...local.equipped,
        ...(cloud.equipped && typeof cloud.equipped === 'object' ? cloud.equipped : {}),
        ...(cloud.title ? { title: cloud.title } : {})
      },
      // Preserve Unlock-All across every cosmetic category
      owned: {
        styles: [...ALL_STYLE_IDS],
        palettes: [...ALL_SKIN_IDS],
        accessories: [...ALL_ACCESSORY_IDS],
        trails: [...ALL_TRAIL_IDS],
        koEffects: [...ALL_KO_EFFECT_IDS],
        emotes: [...ALL_EMOTE_IDS],
        titles: [...ALL_TITLE_IDS]
      }
    };

    const saved = saveProfile(mergedRaw);
    return {
      ok: true,
      online: true,
      recoveryCode: saved.recoveryCode,
      profile: saved,
      message: `Profil ${saved.nickname} (${saved.recoveryCode}) berhasil dipulihkan!`
    };
  } catch (err) {
    return {
      ok: false,
      online: false,
      offline: true,
      reason: 'network_error',
      message: 'Gagal menghubungi server Cloud Sync. Cek koneksimu!',
      error: err?.message || 'offline',
      profile: loadProfile()
    };
  }
}

// =========================================================================
// UNIFIED PROFILE STORE FACADE
// =========================================================================
export const ProfileStore = {
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  VALID_BGM_TRACKS,
  ALL_STYLE_IDS,
  ALL_SKIN_IDS,
  ALL_ACCESSORY_IDS,
  ALL_TRAIL_IDS,
  ALL_KO_EFFECT_IDS,
  ALL_EMOTE_IDS,
  ALL_TITLE_IDS,
  ACHIEVEMENTS,
  SHOP_CATEGORIES,
  SHOP_CATALOG,
  SHOP_ITEMS,
  RANK_TIERS,
  MMR_DEFAULT,
  MMR_TIERS,
  TRAILS,
  KO_EFFECTS,
  EMOTES,
  getApiOrigin,
  load: loadProfile,
  save: saveProfile,
  loadProfile,
  saveProfile,
  setNickname,
  markTutorialDone,
  applyMmrSnapshot,
  syncProfileToCloud,
  restoreProfileByCode,
  getSettings,
  updateSettings,
  getHapticsEnabled,
  setHapticsEnabled,
  getBgmTrack,
  setBgmTrack,
  getUnlockedSkins,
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
  getMmrTierInfo,
  getLevelInfo,
  getLeaderboard,
  syncGlobalLeaderboard,
  fetchGlobalLeaderboard
};

export default ProfileStore;


