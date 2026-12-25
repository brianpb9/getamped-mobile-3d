// =========================================================================
// BRAWLKUY / GETAMPED V2 — ANIME-INSPIRED SKINS & 3D HEADGEAR BUILDER
// Copyright-safe original shonen homage skins + modular 3D chibi sculpts.
// Zero external imports: pass `THREE` into `buildAnimeHeadgear(...)`.
// =========================================================================

/**
 * 24 distinct anime, pop-culture & Valhalla legend skins (ALL UNLOCKED BY DEFAULT).
 * Matches `main.js` / `scene3d.js` palette schema (`id, name, main, sub, trim, skin, hair`)
 * plus rich shop & 3D visual metadata (`headGearOverride, attachment, capeColor, auraColor,
 * chestEmblem, eyeGlow, price, currency, rarity, desc, iconTag, starter, unlocked`).
 */
export const ANIME_SKINS = [
  // ── CLASSIC FIGHTER SKINS (4) ───────────────────────────────────────────
  {
    id: 'crimson',
    name: 'Crimson Striker',
    main: '#ef4444',
    sub: '#1e293b',
    trim: '#fbbf24',
    skin: '#fdd5b1',
    hair: '#1e1b2e',
    headGearOverride: null,
    attachment: null,
    capeColor: null,
    auraColor: null,
    price: 0,
    currency: 'coins',
    rarity: 'Common',
    desc: 'Gi bela diri merah klasik dengan sabuk emas dan rambut gelap runcing.',
    iconTag: '🔥',
    collection: 'classic',
    starter: true,
    unlocked: true
  },
  {
    id: 'cobalt',
    name: 'Cobalt Pulse',
    main: '#3b82f6',
    sub: '#0f172a',
    trim: '#38bdf8',
    skin: '#f5cfa8',
    hair: '#1e1b4b',
    headGearOverride: null,
    attachment: null,
    capeColor: null,
    auraColor: null,
    price: 0,
    currency: 'coins',
    rarity: 'Common',
    desc: 'Jaket tempur biru elektrik dengan aksen garis sian berkilau.',
    iconTag: '⚡',
    collection: 'classic',
    starter: true,
    unlocked: true
  },
  {
    id: 'emerald',
    name: 'Emerald Gale',
    main: '#10b981',
    sub: '#1e293b',
    trim: '#bef264',
    skin: '#fed7aa',
    hair: '#14532d',
    headGearOverride: null,
    attachment: null,
    capeColor: null,
    auraColor: null,
    price: 0,
    currency: 'coins',
    rarity: 'Common',
    desc: 'Setelan ninja angin giok dengan aksen hijau limau lincah.',
    iconTag: '🌪️',
    collection: 'classic',
    starter: true,
    unlocked: true
  },
  {
    id: 'amber',
    name: 'Amber Titan',
    main: '#f59e0b',
    sub: '#292524',
    trim: '#fef08a',
    skin: '#f6c89f',
    hair: '#451a03',
    headGearOverride: null,
    attachment: null,
    capeColor: null,
    auraColor: null,
    price: 0,
    currency: 'coins',
    rarity: 'Common',
    desc: 'Zirah ksatria keemasan tangguh berbalut trim kuning cerah.',
    iconTag: '🛡️',
    collection: 'classic',
    starter: true,
    unlocked: true
  },

  // ── ANIME HOMAGE COLLECTION (8) ─────────────────────────────────────────
  {
    id: 'shinobi',
    name: 'Orange Shinobi',
    main: '#f97316',
    sub: '#0f172a',
    trim: '#38bdf8',
    hair: '#facc15',
    skin: '#fdd5b1',
    headGearOverride: 'shinobi',
    attachment: 'shinobi',
    capeColor: null,
    auraColor: null,
    price: 0,
    currency: 'coins',
    rarity: 'Epic',
    desc: 'Rambut emas runcing, ikat kepala pelat besi shinobi & jumpsuit oranye-hitam!',
    iconTag: '🌀',
    collection: 'anime',
    starter: true,
    unlocked: true
  },
  {
    id: 'pirate',
    name: 'Straw Captain',
    main: '#dc2626',
    sub: '#2563eb',
    trim: '#facc15',
    hair: '#111827',
    skin: '#f6c89f',
    headGearOverride: 'strawhat',
    attachment: 'strawhat',
    capeColor: null,
    auraColor: null,
    price: 0,
    currency: 'coins',
    rarity: 'Epic',
    desc: 'Topi jerami emas lebar berpita merah ikonik, rompi merah & sabuk kuning!',
    iconTag: '👒',
    collection: 'anime',
    starter: true,
    unlocked: true
  },
  {
    id: 'saiyan',
    name: 'Turtle Master Gi',
    main: '#ea580c',
    sub: '#1d4ed8',
    trim: '#38bdf8',
    hair: '#fde047',
    skin: '#f5cfa8',
    headGearOverride: 'superspikes',
    attachment: 'superspikes',
    capeColor: null,
    auraColor: '#fde047',
    price: 0,
    currency: 'coins',
    rarity: 'Legendary',
    desc: 'Rambut super runcing keemasan menyala, aura ki emas, gi oranye & sabuk biru!',
    iconTag: '💥',
    collection: 'anime',
    starter: true,
    unlocked: true
  },
  {
    id: 'onepunch',
    name: 'Caped Baldy',
    main: '#facc15',
    sub: '#dc2626',
    trim: '#ffffff',
    hair: '#fdd5b1',
    skin: '#fdd5b1',
    headGearOverride: 'bald',
    attachment: 'bald',
    capeColor: '#f8fafc',
    auraColor: null,
    price: 0,
    currency: 'coins',
    rarity: 'Legendary',
    desc: 'Kepala botak chibi berkilau, kostum pahlawan kuning, sarung merah & jubah putih berkibar!',
    iconTag: '🥊',
    collection: 'anime',
    starter: true,
    unlocked: true
  },
  {
    id: 'reaper',
    name: 'Hollow Blade',
    main: '#0f172a',
    sub: '#f8fafc',
    trim: '#ef4444',
    hair: '#f97316',
    skin: '#fde2c4',
    headGearOverride: 'spiky',
    attachment: 'spiky',
    capeColor: null,
    auraColor: null,
    price: 0,
    currency: 'coins',
    rarity: 'Epic',
    desc: 'Rambut runcing oranye menyala dengan haori hitam-putih & selempang merah!',
    iconTag: '⚔️',
    collection: 'anime',
    starter: true,
    unlocked: true
  },
  {
    id: 'slayer',
    name: 'Checkered Demon',
    main: '#10b981',
    sub: '#0f172a',
    trim: '#f43f5e',
    hair: '#7f1d1d',
    skin: '#fdd5b1',
    headGearOverride: 'headband',
    attachment: 'headband',
    capeColor: null,
    auraColor: null,
    price: 0,
    currency: 'coins',
    rarity: 'Epic',
    desc: 'Haori petarung zamrud-hitam dengan rambut merah tua & ikat kepala tempur!',
    iconTag: '🌊',
    collection: 'anime',
    starter: true,
    unlocked: true
  },
  {
    id: 'sakura',
    name: 'Sakura Striker',
    main: '#f472b6',
    sub: '#1e1b4b',
    trim: '#fef08a',
    hair: '#f9a8d4',
    skin: '#fde2c4',
    headGearOverride: null,
    attachment: null,
    capeColor: null,
    auraColor: null,
    price: 0,
    currency: 'coins',
    rarity: 'Epic',
    desc: 'Kostum petarung kelopak sakura merah muda dengan trim emas lembut!',
    iconTag: '🌸',
    collection: 'anime',
    starter: true,
    unlocked: true
  },
  {
    id: 'goldking',
    name: 'Golden Champion',
    main: '#facc15',
    sub: '#1e1b4b',
    trim: '#ffffff',
    hair: '#fef08a',
    skin: '#f5cfa8',
    headGearOverride: null,
    attachment: null,
    capeColor: '#f59e0b',
    auraColor: '#fde047',
    price: 0,
    currency: 'coins',
    rarity: 'Legendary',
    desc: 'Zirah juara emas eksklusif berhiaskan jubah raja & aura keemasan menyala!',
    iconTag: '👑',
    collection: 'anime',
    starter: true,
    unlocked: true
  },

  // ── POP-CULTURE HERO & ANIME EXPANSION (8 NEW SKINS) ────────────────────
  {
    id: 'ironmech',
    name: 'Iron Reactor',
    main: '#b91c1c',
    sub: '#991b1b',
    trim: '#facc15',
    skin: '#facc15',
    hair: '#b91c1c',
    headGearOverride: 'reactor',
    attachment: 'reactor',
    capeColor: null,
    auraColor: '#22d3ee',
    chestEmblem: { type: 'reactor', color: '#22d3ee', ringColor: '#e0f2fe' },
    eyeGlow: '#38bdf8',
    metallic: true,
    price: 0,
    currency: 'coins',
    rarity: 'Legendary',
    desc: 'Zirah merah metalik, topeng emas, inti reaktor dada sian menyala & thruster jet!',
    iconTag: '🤖',
    collection: 'hero',
    starter: true,
    unlocked: true
  },
  {
    id: 'nightbat',
    name: 'Dark Vigilante',
    main: '#18181b',
    sub: '#09090b',
    trim: '#eab308',
    skin: '#f5cfa8',
    hair: '#09090b',
    headGearOverride: 'batcowl',
    attachment: 'batcowl',
    capeColor: '#111827',
    auraColor: null,
    chestEmblem: { type: 'bat', color: '#eab308', bgColor: '#09090b' },
    eyeGlow: '#f8fafc',
    price: 0,
    currency: 'coins',
    rarity: 'Legendary',
    desc: 'Zirah obsidian gelap, topeng telinga kelelawar, sabuk emas & jubah malam dramatis!',
    iconTag: '🦇',
    collection: 'hero',
    starter: true,
    unlocked: true
  },
  {
    id: 'solarknight',
    name: 'Solar Paragon',
    main: '#1d4ed8',
    sub: '#dc2626',
    trim: '#facc15',
    skin: '#fdd5b1',
    hair: '#0f172a',
    headGearOverride: 'solarcrest',
    attachment: 'solarcrest',
    capeColor: '#dc2626',
    auraColor: '#fbbf24',
    chestEmblem: { type: 'diamond', color: '#facc15', borderColor: '#dc2626' },
    eyeGlow: '#ef4444',
    price: 0,
    currency: 'coins',
    rarity: 'Legendary',
    desc: 'Setelan biru royal, sepatu & jubah merah berkibar, lambang berlian emas & mata menyala!',
    iconTag: '☀️',
    collection: 'hero',
    starter: true,
    unlocked: true
  },
  {
    id: 'spiderred',
    name: 'Web Acrobat',
    main: '#ef4444',
    sub: '#1e3a8a',
    trim: '#f8fafc',
    skin: '#ef4444',
    hair: '#dc2626',
    headGearOverride: 'weblens',
    attachment: 'weblens',
    capeColor: null,
    auraColor: null,
    chestEmblem: { type: 'web', color: '#0f172a', accentColor: '#f8fafc' },
    eyeGlow: '#ffffff',
    price: 0,
    currency: 'coins',
    rarity: 'Epic',
    desc: 'Kostum taktis merah-biru akrobatik, lensa topeng putih tajam & pola jaring atletis!',
    iconTag: '🕸️',
    collection: 'hero',
    starter: true,
    unlocked: true
  },
  {
    id: 'lightningclan',
    name: 'Storm Prodigy',
    main: '#1e1b4b',
    sub: '#312e81',
    trim: '#22d3ee',
    skin: '#fde2c4',
    hair: '#0f172a',
    headGearOverride: 'stormaura',
    attachment: 'stormaura',
    capeColor: '#1e1b4b',
    auraColor: '#22d3ee',
    chestEmblem: { type: 'bolt', color: '#22d3ee' },
    eyeGlow: '#ef4444',
    price: 0,
    currency: 'coins',
    rarity: 'Legendary',
    desc: 'Jubah indigo malam, rambut gelap runcing & kerah aura petir sian menyala!',
    iconTag: '⚡',
    collection: 'anime',
    starter: true,
    unlocked: true
  },
  {
    id: 'cursedeyes',
    name: 'Limitless Sorcerer',
    main: '#0f172a',
    sub: '#1e293b',
    trim: '#a855f7',
    skin: '#fef2e4',
    hair: '#f8fafc',
    headGearOverride: 'blindfold',
    attachment: 'blindfold',
    capeColor: null,
    auraColor: '#818cf8',
    chestEmblem: { type: 'infinity', color: '#38bdf8', secondaryColor: '#a855f7' },
    eyeGlow: '#38bdf8',
    price: 0,
    currency: 'coins',
    rarity: 'Legendary',
    desc: 'Seragam gelap ramping, rambut putih salju runcing, penutup mata hitam & aura tak terbatas!',
    iconTag: '♾️',
    collection: 'anime',
    starter: true,
    unlocked: true
  },
  {
    id: 'surveyblade',
    name: 'Titan Scout',
    main: '#15803d',
    sub: '#a16207',
    trim: '#e2e8f0',
    skin: '#f6c89f',
    hair: '#292524',
    headGearOverride: 'scoutcloak',
    attachment: 'scoutcloak',
    capeColor: '#15803d',
    auraColor: null,
    chestEmblem: { type: 'wings_crest', color: '#f8fafc', secondaryColor: '#38bdf8' },
    price: 0,
    currency: 'coins',
    rarity: 'Epic',
    desc: 'Jubah pengintai zamrud bertudung, jaket kulit cokelat muda & tali harness ganda!',
    iconTag: '🗡️',
    collection: 'anime',
    starter: true,
    unlocked: true
  },
  {
    id: 'cyberpunk',
    name: 'Neon Runner',
    main: '#facc15',
    sub: '#111827',
    trim: '#06b6d4',
    skin: '#f5cfa8',
    hair: '#1e293b',
    headGearOverride: 'cybervisor',
    attachment: 'cybervisor',
    capeColor: null,
    auraColor: '#06b6d4',
    chestEmblem: { type: 'cyber', color: '#06b6d4', accentColor: '#facc15' },
    eyeGlow: '#22d3ee',
    price: 0,
    currency: 'coins',
    rarity: 'Epic',
    desc: 'Jaket siber kuning elektrik, setelan tekno hitam matte & kacamata visor sian menyala!',
    iconTag: '🕶️',
    collection: 'pop',
    starter: true,
    unlocked: true
  },

  // ── BRAWLHALLA-INSPIRED VALHALLA LEGENDS (4 NEW SKINS) ──────────────────
  {
    id: 'valkyrie',
    name: 'Sky Valkyrie',
    main: '#e2e8f0',
    sub: '#1d4ed8',
    trim: '#fbbf24',
    skin: '#fde2c4',
    hair: '#fef08a',
    headGearOverride: 'valkyriehelm',
    attachment: 'valkyriehelm',
    capeColor: '#1d4ed8',
    auraColor: '#38bdf8',
    chestEmblem: { type: 'valkyrie', color: '#fbbf24', accentColor: '#38bdf8' },
    eyeGlow: '#38bdf8',
    metallic: true,
    price: 0,
    currency: 'coins',
    rarity: 'Legendary',
    desc: 'Zirah perak-putih & safir kerajaan, helm bersayap Nordik, trim emas & aura surgawi sian!',
    iconTag: '🪽',
    collection: 'valhalla',
    starter: true,
    unlocked: true
  },
  {
    id: 'vikingking',
    name: 'Bear Berserker',
    main: '#b45309',
    sub: '#991b1b',
    trim: '#f59e0b',
    skin: '#f5cfa8',
    hair: '#451a03',
    headGearOverride: 'vikinghorns',
    attachment: 'vikinghorns',
    capeColor: '#7f1d1d',
    auraColor: '#f59e0b',
    chestEmblem: { type: 'rune', color: '#f59e0b', accentColor: '#7f1d1d' },
    price: 0,
    currency: 'coins',
    rarity: 'Legendary',
    desc: 'Zirah perang perunggu-besi & merah tua, helm bertanduk melengkung, kerah bulu & aura rune amber!',
    iconTag: '🪓',
    collection: 'valhalla',
    starter: true,
    unlocked: true
  },
  {
    id: 'scythelord',
    name: 'Spectral Reaper',
    main: '#1e1b4b',
    sub: '#0f172a',
    trim: '#22d3ee',
    skin: '#0f172a',
    hair: '#0f172a',
    headGearOverride: 'reaperhood',
    attachment: 'reaperhood',
    capeColor: '#0f172a',
    auraColor: '#22d3ee',
    chestEmblem: { type: 'reaper', color: '#22d3ee', accentColor: '#0e7490' },
    eyeGlow: '#22d3ee',
    price: 0,
    currency: 'coins',
    rarity: 'Legendary',
    desc: 'Jubah malam indigo bertudung runcing, topeng spektral bermata sian menyala & aura arwah!',
    iconTag: '🌙',
    collection: 'valhalla',
    starter: true,
    unlocked: true
  },
  {
    id: 'kitsuneblade',
    name: 'Kitsune Ronin',
    main: '#dc2626',
    sub: '#f8fafc',
    trim: '#fbbf24',
    skin: '#fde2c4',
    hair: '#f8fafc',
    headGearOverride: 'kitsunemask',
    attachment: 'kitsunemask',
    capeColor: '#991b1b',
    auraColor: '#fbbf24',
    chestEmblem: { type: 'kitsune', color: '#fbbf24', accentColor: '#dc2626' },
    eyeGlow: '#fbbf24',
    price: 0,
    currency: 'coins',
    rarity: 'Legendary',
    desc: 'Haori samurai merah-putih berhias emas, topeng rubah roh kitsune di dahi & lingkaran api roh emas!',
    iconTag: '🦊',
    collection: 'valhalla',
    starter: true,
    unlocked: true
  }
];

/**
 * All 24 skin IDs in display order.
 */
export const ALL_SKIN_IDS = Object.freeze(ANIME_SKINS.map((s) => s.id));

/**
 * Returns all unlocked skins (all 24 skins are unlocked by default).
 */
export function getUnlockedSkins() {
  return ANIME_SKINS.filter((s) => s.unlocked !== false);
}

/**
 * Lookup map of all anime & pop-culture skins keyed by `id`.
 */
export const ANIME_SKIN_MAP = Object.freeze(
  ANIME_SKINS.reduce((acc, skin) => {
    acc[skin.id] = skin;
    return acc;
  }, {})
);

// =========================================================================
// 3D ANIME HEADGEAR, HERO CAPE & ENERGY AURA BUILDER
// =========================================================================

/**
 * Adds a standard chibi hair cap if one is not already present in `headGroup`.
 */
function ensureHairTop(THREE, headGroup, hairMat, height = 5.2, y = 7.2) {
  if (headGroup.children.length > 1) return;
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(18.6, height, 17.6), hairMat);
  hairTop.position.set(0, y, -0.5);
  hairTop.castShadow = true;
  hairTop.name = 'anime_hair_top';
  headGroup.add(hairTop);
}

/**
 * Builds the Orange Shinobi spiky golden hair + metallic forehead-plate headband.
 */
function buildShinobiHeadgear(THREE, headGroup, pal, hairMat, toon, glossy) {
  ensureHairTop(THREE, headGroup, hairMat, 4.8, 7.1);

  const g = new THREE.Group();
  g.name = 'anime_shinobi_headband';

  // Multi-directional golden shinobi hair spikes
  const crownSpikes = [
    { pos: [0, 12.1, 0.8],     rot: [-0.15, 0, 0],     r: 4.0, h: 9.6 },
    { pos: [-5.4, 11.4, 0.4],  rot: [-0.12, 0, 0.34],  r: 3.6, h: 8.8 },
    { pos: [5.4, 11.4, 0.4],   rot: [-0.12, 0, -0.34], r: 3.6, h: 8.8 },
    { pos: [-8.0, 8.8, -0.6],  rot: [-0.1, 0, 0.72],   r: 3.0, h: 7.4 },
    { pos: [8.0, 8.8, -0.6],   rot: [-0.1, 0, -0.72],  r: 3.0, h: 7.4 },
    { pos: [-4.4, 10.6, -5.0], rot: [-0.48, 0, 0.22],  r: 3.5, h: 8.4 },
    { pos: [4.4, 10.6, -5.0],  rot: [-0.48, 0, -0.22], r: 3.5, h: 8.4 },
    { pos: [0, 10.2, -6.4],    rot: [-0.62, 0, 0],     r: 3.9, h: 8.6 }
  ];
  for (const s of crownSpikes) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(s.r, s.h, 7), hairMat);
    spike.position.set(s.pos[0], s.pos[1], s.pos[2]);
    spike.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
    spike.castShadow = true;
    g.add(spike);
  }

  // Cheek-framing golden side bangs peeking beneath the headband
  for (const side of [-1, 1]) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(2.2, 6.2, 6), hairMat);
    bang.position.set(side * 8.4, 2.2, 5.8);
    bang.rotation.set(0.18, 0, side * -2.85);
    bang.castShadow = true;
    g.add(bang);
  }

  // Navy/black shinobi cloth headband + brushed-steel forehead plate (preserved with Blender SpikyHair!)
  const bandGroup = new THREE.Group();
  bandGroup.name = 'anime_shinobi_plate_band';
  bandGroup.userData.keepWithBlenderHeadgear = true;

  const clothMat = toon(pal.sub || '#0f172a');
  const band = new THREE.Mesh(new THREE.TorusGeometry(11.65, 1.55, 10, 28), clothMat);
  band.rotation.x = Math.PI / 2;
  band.scale.set(1.04, 1.02, 1.04);
  band.position.set(0, 4.6, 0);
  band.castShadow = true;
  bandGroup.add(band);

  // Gleaming brushed-steel metal forehead plate curving proudly in front of headband
  const plateMat = glossy('#cbd5e1', 0.85, 0.18);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(10.8, 3.1, 1.3), plateMat);
  plate.position.set(0, 4.6, 12.15);
  plate.castShadow = true;
  bandGroup.add(plate);

  // Rivets & etched stylized village crest bar on the metal plate
  const darkMetal = glossy('#334155', 0.75, 0.25);
  for (const rx of [-4.2, 4.2]) {
    for (const ry of [5.3, 3.9]) {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), darkMetal);
      rivet.position.set(rx, ry, 12.85);
      bandGroup.add(rivet);
    }
  }
  const crestRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.22, 6, 14), darkMetal);
  crestRing.position.set(0, 4.6, 12.88);
  bandGroup.add(crestRing);
  const crestSlash = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.34, 0.2), darkMetal);
  crestSlash.position.set(0.35, 4.6, 12.92);
  crestSlash.rotation.z = 0.25;
  bandGroup.add(crestSlash);

  // Trailing twin headband ties (pivoted at back knot so scene3d can flutter `ribbon.rotation.x`)
  const ribbon = new THREE.Group();
  ribbon.position.set(0, 4.2, -12.3);
  ribbon.name = 'anime_shinobi_ribbon';
  ribbon.userData.keepWithBlenderHeadgear = true;
  const knot = new THREE.Mesh(new THREE.SphereGeometry(1.85, 10, 8), clothMat);
  ribbon.add(knot);
  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 10.5), clothMat);
    tail.position.set(side * 1.9, -1.2, -5.0);
    tail.rotation.set(-0.22, side * 0.22, 0);
    tail.castShadow = true;
    ribbon.add(tail);
  }
  headGroup.add(g, bandGroup, ribbon);
  return ribbon;
}

/**
 * Builds the iconic wide golden Straw Hat with red band + dark messy hair bangs.
 */
function buildStrawHatHeadgear(THREE, headGroup, pal, hairMat, toon) {
  const g = new THREE.Group();
  g.name = 'anime_strawhat';

  // Clean dark hair base tucked neatly under the hat
  const hairBase = new THREE.Mesh(new THREE.SphereGeometry(10.4, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), hairMat);
  hairBase.position.set(0, 1.4, -0.4);
  hairBase.castShadow = true;
  g.add(hairBase);

  // Messy black anime bangs peeking out below the straw brim
  const bangs = [
    { pos: [-5.2, 5.2, 8.6], rot: [0.22, 0, -2.95], r: 2.0, h: 4.4 },
    { pos: [-1.4, 5.0, 8.8], rot: [0.25, 0, -3.10], r: 2.1, h: 4.8 },
    { pos: [2.6, 5.1, 8.8],  rot: [0.24, 0, 2.98],  r: 2.0, h: 4.6 },
    { pos: [6.0, 5.3, 8.5],  rot: [0.20, 0, 2.84],  r: 1.9, h: 4.2 }
  ];
  for (const b of bangs) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(b.r, b.h, 6), hairMat);
    tuft.position.set(b.pos[0], b.pos[1], b.pos[2]);
    tuft.rotation.set(b.rot[0], b.rot[1], b.rot[2]);
    g.add(tuft);
  }
  // Nape hair tufts at back
  for (const sx of [-5.2, 0, 5.2]) {
    const backTuft = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.5, 6), hairMat);
    backTuft.position.set(sx, 2.2, -8.5);
    backTuft.rotation.set(-2.75, 0, sx * 0.04);
    g.add(backTuft);
  }

  // Straw Hat assembly (tilted back heroically so chibi anime eyes shine clearly!)
  const hat = new THREE.Group();
  hat.position.set(0, 8.4, -0.8);
  hat.rotation.x = -0.18;

  const strawMat = toon('#facc15');
  const strawWarmMat = toon('#eab308');
  const strawBrightMat = toon('#fde047');
  const redBandMat = toon('#dc2626');

  // Wide woven circular brim
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(18.0, 19.2, 1.4, 28), strawMat);
  brim.position.y = 0;
  brim.castShadow = true;
  brim.receiveShadow = true;
  hat.add(brim);

  // Thick woven outer edge torus ring
  const brimRim = new THREE.Mesh(new THREE.TorusGeometry(18.6, 0.72, 8, 28), strawWarmMat);
  brimRim.rotation.x = Math.PI / 2;
  brimRim.position.y = -0.15;
  hat.add(brimRim);

  // Cylindrical lower crown + rounded dome top
  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(10.0, 10.8, 4.2, 24), strawBrightMat);
  crownBase.position.y = 2.4;
  crownBase.castShadow = true;
  hat.add(crownBase);

  const crownDome = new THREE.Mesh(
    new THREE.SphereGeometry(10.0, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
    strawBrightMat
  );
  crownDome.position.y = 4.2;
  crownDome.scale.set(1.0, 0.62, 1.0);
  crownDome.castShadow = true;
  hat.add(crownDome);

  // Subtle dark woven top stitch ring
  const topStitch = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.25, 6, 20), strawWarmMat);
  topStitch.rotation.x = Math.PI / 2;
  topStitch.position.y = 8.4;
  hat.add(topStitch);

  // Iconic bold crimson ribbon band around the crown base
  const redBand = new THREE.Mesh(new THREE.CylinderGeometry(10.55, 11.05, 2.5, 24), redBandMat);
  redBand.position.y = 1.65;
  redBand.castShadow = true;
  hat.add(redBand);

  g.add(hat);
  headGroup.add(g);
  return null;
}

/**
 * Builds blazing golden upward-swept Super Spiky Hair (`superspikes` — Turtle Master Gi).
 */
function buildSuperSpikesHeadgear(THREE, headGroup, pal, hairMat) {
  const g = new THREE.Group();
  g.name = 'anime_superspikes';

  // Luminous golden super-hair material (subtle warm emissive pop without over-blooming)
  const superHairMat = new THREE.MeshToonMaterial({
    color: pal.hair || '#fde047',
    emissive: new THREE.Color('#f59e0b'),
    emissiveIntensity: 0.28,
    gradientMap: hairMat ? hairMat.gradientMap : null
  });

  // Sculpted golden hair crown base
  const baseCap = new THREE.Mesh(new THREE.SphereGeometry(10.6, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), superHairMat);
  baseCap.position.set(0, 1.2, -0.4);
  baseCap.castShadow = true;
  g.add(baseCap);

  // Towering flared golden anime hair spikes
  const spikes = [
    // Tallest central hero flame spike
    { pos: [0, 15.6, -0.8],    rot: [-0.14, 0, 0],     r: 4.3, h: 15.2 },
    // Flanking upper crown spikes
    { pos: [-5.2, 14.2, -0.2], rot: [-0.12, 0, 0.34],  r: 3.9, h: 13.4 },
    { pos: [5.2, 14.2, -0.2],  rot: [-0.12, 0, -0.34], r: 3.9, h: 13.4 },
    // Outer wide side spikes
    { pos: [-8.8, 10.6, -0.8], rot: [-0.10, 0, 0.70],  r: 3.3, h: 10.8 },
    { pos: [8.8, 10.6, -0.8],  rot: [-0.10, 0, -0.70], r: 3.3, h: 10.8 },
    // Rear upper fan spikes
    { pos: [-4.8, 11.8, -5.8], rot: [-0.52, 0, 0.28],  r: 3.5, h: 11.4 },
    { pos: [4.8, 11.8, -5.8],  rot: [-0.52, 0, -0.28], r: 3.5, h: 11.4 },
    { pos: [0, 11.6, -7.0],    rot: [-0.66, 0, 0],     r: 4.0, h: 11.6 },
    // Lower back swept spikes
    { pos: [-6.6, 7.6, -7.2],  rot: [-0.85, 0, 0.48],  r: 2.8, h: 8.6 },
    { pos: [6.6, 7.6, -7.2],   rot: [-0.85, 0, -0.48], r: 2.8, h: 8.6 }
  ];
  for (const s of spikes) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(s.r, s.h, 7), superHairMat);
    m.position.set(s.pos[0], s.pos[1], s.pos[2]);
    m.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
    m.castShadow = true;
    g.add(m);
  }

  // Iconic sharp golden bangs sweeping down across the brow
  const bangs = [
    { pos: [0, 6.2, 8.6],    rot: [0.22, 0, Math.PI],       r: 2.0, h: 5.8 },
    { pos: [-4.4, 7.4, 8.3], rot: [0.18, 0, Math.PI - 0.3], r: 2.1, h: 5.2 },
    { pos: [4.4, 7.4, 8.3],  rot: [0.18, 0, Math.PI + 0.3], r: 2.1, h: 5.2 }
  ];
  for (const b of bangs) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(b.r, b.h, 6), superHairMat);
    m.position.set(b.pos[0], b.pos[1], b.pos[2]);
    m.rotation.set(b.rot[0], b.rot[1], b.rot[2]);
    g.add(m);
  }

  headGroup.add(g);
  return null;
}

/**
 * Builds the gleaming bald chibi cranium dome + specular comic shine (`bald` — Caped Baldy).
 */
function buildBaldHeadgear(THREE, headGroup, pal, glossy) {
  const g = new THREE.Group();
  g.name = 'anime_bald_dome';

  // Smooth polished bald cranium cap sitting cleanly atop headBox
  const domeMat = glossy(pal.skin || '#fdd5b1', 0.14, 0.20);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(9.6, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    domeMat
  );
  dome.position.set(0, 6.6, 0);
  dome.scale.set(0.95, 0.58, 0.90);
  dome.castShadow = true;
  dome.receiveShadow = true;
  g.add(dome);

  // Iconic bright white anime specular shine glint on the upper temple!
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mainGlint = new THREE.Mesh(new THREE.SphereGeometry(1.75, 12, 10), glintMat);
  mainGlint.position.set(3.8, 10.6, 3.8);
  mainGlint.scale.set(1.35, 0.32, 0.72);
  mainGlint.rotation.set(0.45, -0.35, -0.45);
  g.add(mainGlint);

  const dotGlint = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8), glintMat);
  dotGlint.position.set(5.7, 9.3, 5.1);
  dotGlint.scale.set(1.0, 0.35, 0.8);
  dotGlint.rotation.set(0.5, -0.4, -0.5);
  g.add(dotGlint);

  headGroup.add(g);
  return null;
}

/**
 * Builds wild flame-orange layered anime spikes (`spiky` — Hollow Blade).
 */
function buildSpikyHeadgear(THREE, headGroup, body, pal, hairMat, toon) {
  ensureHairTop(THREE, headGroup, hairMat, 4.8, 7.2);

  const g = new THREE.Group();
  g.name = 'anime_spiky_hair';

  const spikes = [
    { pos: [-4.6, 12.0, 1.4],  rot: [-0.22, 0, 0.30],  r: 3.8, h: 10.4 },
    { pos: [0.4, 12.6, 1.0],   rot: [-0.18, 0, -0.06], r: 4.1, h: 11.2 },
    { pos: [5.2, 11.8, 1.2],   rot: [-0.20, 0, -0.36], r: 3.7, h: 10.0 },
    { pos: [-7.6, 9.2, 0.4],   rot: [-0.14, 0, 0.72],  r: 3.0, h: 8.2 },
    { pos: [7.6, 9.2, 0.4],    rot: [-0.14, 0, -0.72], r: 3.0, h: 8.2 },
    { pos: [-3.8, 10.6, -5.2], rot: [-0.55, 0, 0.22],  r: 3.6, h: 9.2 },
    { pos: [3.8, 10.6, -5.2],  rot: [-0.55, 0, -0.22], r: 3.6, h: 9.2 },
    { pos: [0, 9.8, -6.8],     rot: [-0.72, 0, 0],     r: 3.9, h: 9.4 }
  ];
  for (const s of spikes) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(s.r, s.h, 7), hairMat);
    m.position.set(s.pos[0], s.pos[1], s.pos[2]);
    m.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
    m.castShadow = true;
    g.add(m);
  }

  // Sharp forward jagged bangs & edgy cheek sideburns
  for (const bx of [-4.2, -0.4, 3.8]) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(2.0, 5.6, 6), hairMat);
    bang.position.set(bx, 5.4, 8.6);
    bang.rotation.set(0.24, 0, Math.PI + bx * 0.05);
    g.add(bang);
  }
  for (const side of [-1, 1]) {
    const sideburn = new THREE.Mesh(new THREE.ConeGeometry(2.0, 6.8, 6), hairMat);
    sideburn.position.set(side * 8.6, 1.8, 5.2);
    sideburn.rotation.set(0.14, 0, side * -2.92);
    g.add(sideburn);
  }

  headGroup.add(g);

  // Subtle spirit-reaper high collar & crimson diagonal sash accent on torso
  if (body) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 9.4, 3.4, 14), toon(pal.sub || '#f8fafc'));
    collar.position.set(0, 9.4, 0);
    collar.name = 'anime_reaper_collar';
    body.add(collar);
  }
  return null;
}

/**
 * Builds metallic armored crimson helm + gold faceplate + glowing cyan arc reactor chest core & back thrusters (`reactor` — Iron Reactor).
 */
function buildReactorHeadgear(THREE, headGroup, body, pal, glossy) {
  const g = new THREE.Group();
  g.name = 'anime_iron_reactor';

  const crimsonArmor = glossy(pal.main || '#b91c1c', 0.85, 0.22);
  const goldPlate = glossy(pal.trim || '#facc15', 0.82, 0.24);
  const cyanGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.85, 2.2) });

  // Metallic crimson helmet crown & jaw guard
  const helmDome = new THREE.Mesh(
    new THREE.SphereGeometry(10.6, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    crimsonArmor
  );
  helmDome.position.set(0, 1.4, -0.2);
  helmDome.castShadow = true;
  g.add(helmDome);

  const browRidge = new THREE.Mesh(new THREE.BoxGeometry(19.6, 4.4, 18.6), crimsonArmor);
  browRidge.position.set(0, 5.4, 0);
  browRidge.castShadow = true;
  g.add(browRidge);

  // Gold sculpted faceplate & brow vents
  const faceplate = new THREE.Mesh(new THREE.BoxGeometry(14.2, 11.4, 1.8), goldPlate);
  faceplate.position.set(0, 0.4, 8.9);
  faceplate.castShadow = true;
  g.add(faceplate);

  // Glowing cyan armored visor eye slits
  for (const side of [-1, 1]) {
    const eyeSlit = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.45, 0.8), cyanGlow);
    eyeSlit.position.set(side * 3.4, 2.2, 9.85);
    eyeSlit.rotation.z = side * 0.10;
    g.add(eyeSlit);
  }
  headGroup.add(g);

  // Glowing cyan chest arc reactor + dual back thruster pods on torso
  if (body) {
    const chestGroup = new THREE.Group();
    chestGroup.name = 'anime_reactor_chest';
    const reactorRing = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.72, 10, 20), goldPlate);
    reactorRing.position.set(0, 3.2, 7.6);
    chestGroup.add(reactorRing);

    const reactorCore = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 1.1, 18), cyanGlow);
    reactorCore.rotation.x = Math.PI / 2;
    reactorCore.position.set(0, 3.2, 7.6);
    chestGroup.add(reactorCore);

    // Back thruster pods
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 5.8, 12), crimsonArmor);
      pod.position.set(side * 4.4, 3.0, -7.2);
      pod.rotation.x = 0.25;
      chestGroup.add(pod);

      const jet = new THREE.Mesh(new THREE.ConeGeometry(1.7, 4.5, 10), cyanGlow);
      jet.position.set(side * 4.4, -1.6, -8.4);
      jet.rotation.x = Math.PI + 0.25;
      chestGroup.add(jet);
    }
    body.add(chestGroup);
  }
  return null;
}

/**
 * Builds obsidian bat-cowl ears + glowing white eye slits + golden utility belt & bat chest emblem (`batcowl` — Dark Vigilante).
 */
function buildBatCowlHeadgear(THREE, headGroup, body, pal, toon, glossy) {
  const g = new THREE.Group();
  g.name = 'anime_bat_cowl';

  const cowlMat = toon(pal.sub || '#09090b');
  const goldMat = glossy(pal.trim || '#eab308', 0.72, 0.28);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  // Matte obsidian cowl top & brow cowl
  const cowlCap = new THREE.Mesh(new THREE.BoxGeometry(19.4, 7.4, 18.6), cowlMat);
  cowlCap.position.set(0, 5.4, -0.2);
  cowlCap.castShadow = true;
  g.add(cowlCap);

  // Twin tall pointed vigilante cowl ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(2.8, 12.2, 5), cowlMat);
    ear.position.set(side * 7.2, 13.8, -0.4);
    ear.rotation.z = side * -0.08;
    ear.castShadow = true;
    g.add(ear);

    // Narrow glowing white tactical eye slits
    const eye = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.3, 0.7), eyeMat);
    eye.position.set(side * 3.6, 2.4, 9.4);
    eye.rotation.z = side * -0.14;
    g.add(eye);
  }
  headGroup.add(g);

  // Golden utility belt + emblem crest on torso
  if (body) {
    const torsoGroup = new THREE.Group();
    torsoGroup.name = 'anime_bat_gear';
    const belt = new THREE.Mesh(new THREE.BoxGeometry(17.8, 2.8, 13.8), goldMat);
    belt.position.set(0, -6.2, 0);
    torsoGroup.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 1.4), goldMat);
    buckle.position.set(0, -6.2, 7.2);
    torsoGroup.add(buckle);

    // Oval gold & obsidian bat emblem on chest
    const oval = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 0.8, 16), goldMat);
    oval.rotation.x = Math.PI / 2;
    oval.scale.set(1.25, 0.72, 1);
    oval.position.set(0, 3.2, 7.3);
    torsoGroup.add(oval);

    const wingBar = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.8, 1.0), cowlMat);
    wingBar.position.set(0, 3.2, 7.55);
    torsoGroup.add(wingBar);

    body.add(torsoGroup);
  }
  return null;
}

/**
 * Builds slicked heroic hair with iconic forelock curl + crimson solar eyes + golden diamond chest crest (`solarcrest` — Solar Paragon).
 */
function buildSolarCrestHeadgear(THREE, headGroup, body, pal, hairMat, toon, glossy) {
  ensureHairTop(THREE, headGroup, hairMat, 5.4, 7.4);

  const g = new THREE.Group();
  g.name = 'anime_solar_paragon';

  // Sculpted hero forelock curl on brow
  const curl = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.85, 8, 14, Math.PI * 1.35), hairMat);
  curl.position.set(-1.2, 5.2, 9.0);
  curl.rotation.z = 0.65;
  g.add(curl);

  // Glowing crimson solar eye gleam (preserved cleanly with Blender SpikyHair!)
  const eyeGroup = new THREE.Group();
  eyeGroup.name = 'anime_solar_eyes';
  eyeGroup.userData.keepWithBlenderHeadgear = true;
  const eyeGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.25, 0.25) });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), eyeGlow);
    eye.position.set(side * 3.5, 1.4, 10.35);
    eye.scale.set(1.25, 0.60, 0.45);
    eyeGroup.add(eye);
  }
  headGroup.add(g, eyeGroup);

  // Golden diamond chest crest with crimson border + crimson belt
  if (body) {
    const crestGroup = new THREE.Group();
    crestGroup.name = 'anime_solar_crest';

    const borderMat = toon(pal.sub || '#dc2626');
    const goldMat = glossy(pal.trim || '#facc15', 0.7, 0.25);

    const outerDiamond = new THREE.Mesh(new THREE.BoxGeometry(6.4, 6.4, 0.9), borderMat);
    outerDiamond.rotation.z = Math.PI / 4;
    outerDiamond.position.set(0, 3.2, 7.25);
    crestGroup.add(outerDiamond);

    const innerDiamond = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.8, 1.05), goldMat);
    innerDiamond.rotation.z = Math.PI / 4;
    innerDiamond.position.set(0, 3.2, 7.4);
    crestGroup.add(innerDiamond);

    const sBar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.15, 1.2), borderMat);
    sBar.rotation.z = -0.35;
    sBar.position.set(0, 3.2, 7.55);
    crestGroup.add(sBar);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(17.4, 2.4, 13.4), goldMat);
    belt.position.set(0, -6.2, 0);
    crestGroup.add(belt);

    body.add(crestGroup);
  }
  return null;
}

/**
 * Builds vibrant red full tactical mask + angular white web-acrobat lenses + spider-web chest emblem (`weblens` — Web Acrobat).
 */
function buildWebLensHeadgear(THREE, headGroup, body, pal, toon) {
  const g = new THREE.Group();
  g.name = 'anime_web_acrobat';

  const maskRed = toon(pal.main || '#ef4444');
  const darkRim = toon('#0f172a');
  const lensWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Sleek full red mask hood dome
  const hood = new THREE.Mesh(
    new THREE.SphereGeometry(10.3, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    maskRed
  );
  hood.position.set(0, 2.2, -0.1);
  hood.castShadow = true;
  g.add(hood);

  // Subtle dark web grid crown lines
  for (const rz of [-0.55, 0, 0.55]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(10.35, 0.22, 6, 18, Math.PI), darkRim);
    arc.position.set(0, 2.2, -0.1);
    arc.rotation.y = rz;
    g.add(arc);
  }

  // Bold angular white mask eye lenses framed in black
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.6, 0.9), darkRim);
    rim.position.set(side * 3.8, 2.2, 9.15);
    rim.rotation.z = side * 0.24;
    g.add(rim);

    const lens = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.35, 1.05), lensWhite);
    lens.position.set(side * 3.8, 2.2, 9.28);
    lens.rotation.z = side * 0.24;
    g.add(lens);
  }
  headGroup.add(g);

  // Tactical web emblem on chest
  if (body) {
    const chest = new THREE.Group();
    chest.name = 'anime_web_emblem';
    const core = new THREE.Mesh(new THREE.SphereGeometry(2.1, 10, 8), darkRim);
    core.scale.set(0.85, 1.25, 0.45);
    core.position.set(0, 3.2, 7.45);
    chest.add(core);
    for (const ang of [-0.65, 0.65, -0.25, 0.25]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.55, 0.55), darkRim);
      leg.position.set(0, 3.2, 7.4);
      leg.rotation.z = ang;
      chest.add(leg);
    }
    body.add(chest);
  }
  return null;
}

/**
 * Builds spiky dark storm-clan hair + midnight indigo high collar with glowing cyan lightning arcs (`stormaura` — Storm Prodigy).
 */
function buildStormAuraHeadgear(THREE, headGroup, body, pal, hairMat, toon) {
  ensureHairTop(THREE, headGroup, hairMat, 5.0, 7.2);

  const g = new THREE.Group();
  g.name = 'anime_storm_prodigy';

  // Swept-back dark anime ducktail spikes
  const backSpikes = [
    { pos: [0, 12.2, -4.5],    rot: [-0.68, 0, 0],     r: 4.2, h: 11.4 },
    { pos: [-5.6, 11.4, -3.6], rot: [-0.54, 0, 0.36],  r: 3.6, h: 10.2 },
    { pos: [5.6, 11.4, -3.6],  rot: [-0.54, 0, -0.36], r: 3.6, h: 10.2 },
    { pos: [-7.8, 7.6, -4.8],  rot: [-0.72, 0, 0.76],  r: 3.0, h: 8.6 },
    { pos: [7.8, 7.6, -4.8],   rot: [-0.72, 0, -0.76], r: 3.0, h: 8.6 }
  ];
  for (const s of backSpikes) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(s.r, s.h, 7), hairMat);
    spike.position.set(s.pos[0], s.pos[1], s.pos[2]);
    spike.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
    spike.castShadow = true;
    g.add(spike);
  }
  // Sharp framing bangs on both cheeks
  for (const side of [-1, 1]) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(2.1, 7.2, 6), hairMat);
    bang.position.set(side * 7.8, 2.2, 6.2);
    bang.rotation.set(0.20, 0, side * -2.86);
    g.add(bang);
  }
  headGroup.add(g);

  // High midnight indigo collar + crackling cyan lightning halo ring
  if (body) {
    const collarGroup = new THREE.Group();
    collarGroup.name = 'anime_storm_collar';

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.8, 4.6, 14), toon(pal.main || '#1e1b4b'));
    collar.position.set(0, 9.4, 0);
    collarGroup.add(collar);

    const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.85, 2.2) });
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.48, 8, 24), boltMat);
    collarRing.rotation.x = Math.PI / 2;
    collarRing.position.set(0, 11.4, 0);
    collarGroup.add(collarRing);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const spark = new THREE.Mesh(new THREE.ConeGeometry(1.1, 6.4, 4), boltMat);
      spark.position.set(Math.cos(a) * 10.2, 11.6, Math.sin(a) * 10.2);
      spark.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
      collarGroup.add(spark);
    }
    body.add(collarGroup);
  }
  return null;
}

/**
 * Builds towering snow-white spiky hair + matte black blindfold + high dark sorcerer collar (`blindfold` — Limitless Sorcerer).
 */
function buildBlindfoldHeadgear(THREE, headGroup, body, pal, hairMat, toon) {
  const g = new THREE.Group();
  g.name = 'anime_limitless_blindfold';

  const whiteHairMat = toon(pal.hair || '#f8fafc');
  const blindfoldMat = toon('#09090b');

  // Sleek curved matte-black blindfold wrapping tightly around eyes (preserved with Blender SpikyHair!)
  const blindfold = new THREE.Mesh(new THREE.CylinderGeometry(11.95, 11.75, 4.7, 28), blindfoldMat);
  blindfold.position.set(0, 2.0, 0.1);
  blindfold.scale.set(1.03, 1.0, 1.01);
  blindfold.castShadow = true;
  blindfold.name = 'anime_limitless_band';
  blindfold.userData.keepWithBlenderHeadgear = true;
  headGroup.add(blindfold);

  // Towering spiky snow-white anime hair rising above the blindfold
  const hairCap = new THREE.Mesh(new THREE.BoxGeometry(18.6, 4.8, 17.6), whiteHairMat);
  hairCap.position.set(0, 7.2, -0.4);
  hairCap.castShadow = true;
  g.add(hairCap);

  const spikes = [
    { pos: [0, 14.8, 0.4],     rot: [-0.12, 0, 0],     r: 4.2, h: 12.6 },
    { pos: [-5.2, 13.8, 0.6],  rot: [-0.14, 0, 0.28],  r: 3.7, h: 11.4 },
    { pos: [5.2, 13.8, 0.6],   rot: [-0.14, 0, -0.28], r: 3.7, h: 11.4 },
    { pos: [-8.2, 10.8, -0.4], rot: [-0.10, 0, 0.62],  r: 3.1, h: 9.2 },
    { pos: [8.2, 10.8, -0.4],  rot: [-0.10, 0, -0.62], r: 3.1, h: 9.2 },
    { pos: [-4.0, 12.4, -5.2], rot: [-0.46, 0, 0.22],  r: 3.5, h: 10.2 },
    { pos: [4.0, 12.4, -5.2],  rot: [-0.46, 0, -0.22], r: 3.5, h: 10.2 },
    { pos: [0, 12.0, -6.4],    rot: [-0.58, 0, 0],     r: 3.8, h: 10.4 }
  ];
  for (const s of spikes) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(s.r, s.h, 7), whiteHairMat);
    m.position.set(s.pos[0], s.pos[1], s.pos[2]);
    m.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
    m.castShadow = true;
    g.add(m);
  }
  headGroup.add(g);

  // Sleek dark high collar + violet-cyan infinity ring accent
  if (body) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 9.5, 4.4, 14), toon(pal.main || '#0f172a'));
    collar.position.set(0, 9.2, 0);
    collar.name = 'anime_sorcerer_collar';
    body.add(collar);
  }
  return null;
}

/**
 * Builds emerald scout hood drape + cropped tan jacket dual-strap harness (`scoutcloak` — Titan Scout).
 */
function buildScoutCloakHeadgear(THREE, headGroup, body, pal, hairMat, toon) {
  ensureHairTop(THREE, headGroup, hairMat, 5.0, 7.2);

  const g = new THREE.Group();
  g.name = 'anime_titan_scout';

  const hoodMat = toon(pal.main || '#15803d');
  // Draped emerald scout hood framing top & back of head
  const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(20.2, 12.2, 11.4), hoodMat);
  hoodBack.position.set(0, 4.4, -4.4);
  hoodBack.castShadow = true;
  g.add(hoodBack);

  const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(20.4, 3.6, 18.4), hoodMat);
  hoodTop.position.set(0, 9.6, -0.6);
  hoodTop.castShadow = true;
  g.add(hoodTop);
  headGroup.add(g);

  // Dual-strap silver-white harness crossed over tan cropped scout jacket
  if (body) {
    const harness = new THREE.Group();
    harness.name = 'anime_scout_harness';
    const strapMat = toon(pal.trim || '#e2e8f0');
    const leatherMat = toon(pal.sub || '#a16207');

    // Cropped tan jacket waist band
    const jacket = new THREE.Mesh(new THREE.BoxGeometry(17.6, 8.6, 13.4), leatherMat);
    jacket.position.set(0, 2.4, 0);
    harness.add(jacket);

    // Crossed harness straps on front & waist belt
    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(2.1, 14.2, 1.0), strapMat);
      strap.position.set(side * 3.8, 1.8, 7.05);
      strap.rotation.z = side * 0.16;
      harness.add(strap);
    }
    const waistStrap = new THREE.Mesh(new THREE.BoxGeometry(18.0, 2.2, 13.8), strapMat);
    waistStrap.position.set(0, -5.6, 0);
    harness.add(waistStrap);

    body.add(harness);
  }
  return null;
}

/**
 * Builds electric-yellow cyber runner hair + glowing cyan wrap-around visor goggles + popped neon collar (`cybervisor` — Neon Runner).
 */
function buildCyberVisorHeadgear(THREE, headGroup, body, pal, hairMat, toon, glossy) {
  ensureHairTop(THREE, headGroup, hairMat, 4.8, 7.2);

  const g = new THREE.Group();
  g.name = 'anime_cyber_visor';

  // Swept cyber hair crest
  for (const sx of [-3.6, 0, 3.6]) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(3.4, 8.6, 6), hairMat);
    tuft.position.set(sx, 11.4, 0.8);
    tuft.rotation.set(-0.28, 0, sx * -0.09);
    tuft.castShadow = true;
    g.add(tuft);
  }

  // Wrap-around glowing cyan visor goggles + matte black tech frame
  const frameMat = glossy('#0f172a', 0.65, 0.25);
  const neonCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.9, 2.2) });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(19.6, 4.6, 11.4), frameMat);
  frame.position.set(0, 2.2, 4.6);
  g.add(frame);

  const visorLens = new THREE.Mesh(new THREE.BoxGeometry(16.8, 3.2, 1.4), neonCyan);
  visorLens.position.set(0, 2.2, 9.8);
  g.add(visorLens);
  headGroup.add(g);

  // High popped electric-yellow cyber collar with cyan glow strip
  if (body) {
    const jacketGroup = new THREE.Group();
    jacketGroup.name = 'anime_cyber_collar';

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(9.4, 10.2, 5.2, 14), toon(pal.main || '#facc15'));
    collar.position.set(0, 9.2, -0.4);
    jacketGroup.add(collar);

    const glowRim = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.45, 8, 22), neonCyan);
    glowRim.rotation.x = Math.PI / 2;
    glowRim.position.set(0, 11.6, -0.4);
    jacketGroup.add(glowRim);

    body.add(jacketGroup);
  }
  return null;
}

/**
 * Builds a winged Nordic silver-white & gold helm with soaring crest + sapphire-gold pauldrons (`valkyriehelm` — Sky Valkyrie).
 */
function buildValkyrieHelmHeadgear(THREE, headGroup, body, pal, hairMat, toon, glossy) {
  const g = new THREE.Group();
  g.name = 'anime_valkyrie_helm';

  const silverMetal = glossy(pal.main || '#e2e8f0', 0.85, 0.20);
  const goldTrim = glossy(pal.trim || '#fbbf24', 0.82, 0.22);
  const sapphireMat = glossy(pal.sub || '#1d4ed8', 0.65, 0.28);
  const wingFeatherMat = toon('#f8fafc');
  const celestialGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 1.85, 2.35) });

  // Flowing golden-blonde hair peeking beneath the rear of the Nordic helm
  for (const sx of [-5.2, 0, 5.2]) {
    const hairLock = new THREE.Mesh(new THREE.ConeGeometry(2.8, 7.6, 6), hairMat);
    hairLock.position.set(sx, 0.4, -8.8);
    hairLock.rotation.set(-2.78, 0, sx * 0.04);
    hairLock.castShadow = true;
    g.add(hairLock);
  }

  // Polished silver-white Nordic helmet dome
  const helmDome = new THREE.Mesh(
    new THREE.SphereGeometry(10.6, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    silverMetal
  );
  helmDome.position.set(0, 2.0, -0.2);
  helmDome.castShadow = true;
  g.add(helmDome);

  // Sculpted golden brow crown band & central nasal guard
  const browBand = new THREE.Mesh(new THREE.BoxGeometry(19.8, 3.0, 18.8), goldTrim);
  browBand.position.set(0, 5.2, 0.1);
  browBand.castShadow = true;
  g.add(browBand);

  const nasalGuard = new THREE.Mesh(new THREE.BoxGeometry(2.4, 5.8, 1.6), goldTrim);
  nasalGuard.position.set(0, 2.8, 9.5);
  g.add(nasalGuard);

  // Glowing cyan celestial forehead gem
  const browGem = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), celestialGlow);
  browGem.position.set(0, 5.4, 9.75);
  browGem.scale.set(0.85, 1.25, 0.65);
  g.add(browGem);

  // Central golden Nordic helm ridge & soaring crest plume
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.4, 17.4), goldTrim);
  ridge.position.set(0, 11.4, -0.6);
  ridge.castShadow = true;
  g.add(ridge);

  const crestPlume = new THREE.Mesh(new THREE.ConeGeometry(3.2, 11.8, 7), sapphireMat);
  crestPlume.position.set(0, 15.8, -3.6);
  crestPlume.rotation.x = -0.58;
  crestPlume.castShadow = true;
  g.add(crestPlume);

  // Twin majestic swept-back Nordic Valkyrie wings on left & right temples
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 10.2, 6.4, 0.4);
    wing.rotation.set(0.18, side * -0.34, side * -0.22);

    const clasp = new THREE.Mesh(new THREE.SphereGeometry(1.9, 10, 8), goldTrim);
    wing.add(clasp);

    // 3 layered sweeping feathers per wing
    const feathers = [
      { pos: [side * 4.4, 4.6, -2.6],  rot: [-0.28, 0, side * -0.55], size: [1.6, 11.4, 3.6] },
      { pos: [side * 5.6, 1.4, -4.6],  rot: [-0.40, 0, side * -0.82], size: [1.5, 9.6, 3.1] },
      { pos: [side * 4.8, -1.6, -5.8], rot: [-0.52, 0, side * -1.08], size: [1.4, 7.6, 2.6] }
    ];
    for (const f of feathers) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(f.size[0], f.size[1], f.size[2]), wingFeatherMat);
      blade.position.set(f.pos[0], f.pos[1], f.pos[2]);
      blade.rotation.set(f.rot[0], f.rot[1], f.rot[2]);
      blade.castShadow = true;
      wing.add(blade);
    }

    // Golden wing spine accent + celestial tip glow
    const spine = new THREE.Mesh(new THREE.BoxGeometry(1.1, 10.8, 1.3), goldTrim);
    spine.position.set(side * 3.6, 4.4, -1.4);
    spine.rotation.set(-0.22, 0, side * -0.48);
    wing.add(spine);

    const tipGlow = new THREE.Mesh(new THREE.ConeGeometry(1.2, 4.2, 6), celestialGlow);
    tipGlow.position.set(side * 6.8, 8.8, -4.4);
    tipGlow.rotation.set(-0.32, 0, side * -0.55);
    wing.add(tipGlow);

    g.add(wing);
  }
  headGroup.add(g);

  // Royal sapphire-and-gold chest emblem + shoulder pauldrons on torso
  if (body) {
    const armorGroup = new THREE.Group();
    armorGroup.name = 'anime_valkyrie_armor';

    const breastplate = new THREE.Mesh(new THREE.BoxGeometry(10.6, 6.4, 1.3), goldTrim);
    breastplate.position.set(0, 3.4, 7.25);
    armorGroup.add(breastplate);

    const coreGem = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 1.5), celestialGlow);
    coreGem.rotation.z = Math.PI / 4;
    coreGem.position.set(0, 3.4, 7.45);
    armorGroup.add(coreGem);

    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(4.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), silverMetal);
      pauldron.position.set(side * 9.8, 7.4, 0);
      pauldron.rotation.z = side * -0.35;
      pauldron.castShadow = true;
      armorGroup.add(pauldron);
    }

    body.add(armorGroup);
  }
  return null;
}

/**
 * Builds a forged bronze horned Viking helm with curved ivory horns + thick fur collar (`vikinghorns` — Bear Berserker).
 */
function buildVikingHornsHeadgear(THREE, headGroup, body, pal, hairMat, toon, glossy) {
  const g = new THREE.Group();
  g.name = 'anime_viking_horns';

  const bronzeMat = glossy(pal.main || '#b45309', 0.78, 0.30);
  const ironBandMat = glossy('#44403c', 0.72, 0.36);
  const hornMat = toon('#fef3c7');
  const hornTipMat = toon('#78350f');
  const amberRuneGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.35, 0.18) });

  // Heavy bronze-iron Viking helmet dome
  const helmDome = new THREE.Mesh(
    new THREE.SphereGeometry(10.8, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    bronzeMat
  );
  helmDome.position.set(0, 2.2, -0.2);
  helmDome.castShadow = true;
  g.add(helmDome);

  // Riveted iron brow rim & vertical reinforcing helm strips
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(10.9, 11.2, 3.2, 20), ironBandMat);
  rim.position.set(0, 5.2, -0.1);
  rim.castShadow = true;
  g.add(rim);

  const centerStrip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 7.6, 19.8), ironBandMat);
  centerStrip.position.set(0, 8.8, -0.2);
  g.add(centerStrip);

  const nosePlate = new THREE.Mesh(new THREE.BoxGeometry(3.0, 5.2, 1.6), bronzeMat);
  nosePlate.position.set(0, 2.8, 9.6);
  g.add(nosePlate);

  // Studded iron rivets along the brow band
  for (const rx of [-6.8, -3.4, 3.4, 6.8]) {
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 6), bronzeMat);
    rivet.position.set(rx, 5.3, 9.8);
    g.add(rivet);
  }

  // Twin curved Nordic Viking horns sweeping outward and upward
  for (const side of [-1, 1]) {
    const hornGroup = new THREE.Group();
    hornGroup.position.set(side * 10.2, 6.4, 0.2);

    // Bronze horn socket ring
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 3.0, 2.2, 12), ironBandMat);
    socket.rotation.z = side * (Math.PI / 2);
    hornGroup.add(socket);

    // Lower outward-sweeping ivory horn segment
    const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.6, 6.4, 12), hornMat);
    seg1.position.set(side * 3.4, 1.2, 0.5);
    seg1.rotation.z = side * -1.20;
    seg1.rotation.y = side * 0.16;
    seg1.castShadow = true;
    hornGroup.add(seg1);

    // Mid upward-curving horn segment
    const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.1, 6.0, 12), hornMat);
    seg2.position.set(side * 7.4, 5.2, 1.2);
    seg2.rotation.z = side * -0.52;
    seg2.rotation.x = 0.15;
    seg2.castShadow = true;
    hornGroup.add(seg2);

    // Tapered dark-tipped curved horn apex
    const tip = new THREE.Mesh(new THREE.ConeGeometry(1.4, 5.8, 10), hornTipMat);
    tip.position.set(side * 8.6, 10.2, 1.8);
    tip.rotation.z = side * 0.12;
    tip.rotation.x = 0.22;
    tip.castShadow = true;
    hornGroup.add(tip);

    g.add(hornGroup);
  }

  // Wild berserker beard/braid sideburns framing jaw
  for (const side of [-1, 1]) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(2.4, 6.4, 6), hairMat);
    tuft.position.set(side * 8.6, -1.6, 4.2);
    tuft.rotation.set(0.15, 0, side * -2.92);
    g.add(tuft);
  }
  headGroup.add(g);

  // Thick Nordic bear-fur shoulder collar + glowing amber war-rune chest badge on torso
  if (body) {
    const furGroup = new THREE.Group();
    furGroup.name = 'anime_viking_fur_collar';

    const furDark = toon('#57331a');
    const furLight = toon('#92623a');
    const tuftCount = 12;
    for (let i = 0; i < tuftCount; i++) {
      const ang = (i / tuftCount) * Math.PI * 2;
      const tuft = new THREE.Mesh(
        new THREE.SphereGeometry(i % 2 === 0 ? 3.5 : 3.0, 10, 8),
        i % 2 === 0 ? furDark : furLight
      );
      tuft.position.set(Math.cos(ang) * 9.8, 9.2 + (i % 2) * 0.6, Math.sin(ang) * 7.6);
      tuft.scale.set(1.15, 0.92, 1.05);
      tuft.castShadow = true;
      furGroup.add(tuft);
    }

    // Glowing amber berserker rune sigil on chest plate
    const runePlate = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.9, 6), ironBandMat);
    runePlate.rotation.x = Math.PI / 2;
    runePlate.position.set(0, 3.0, 7.35);
    furGroup.add(runePlate);

    const runeBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.6, 1.15), amberRuneGlow);
    runeBar.position.set(0, 3.0, 7.5);
    furGroup.add(runeBar);

    const runeCross = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 1.15), amberRuneGlow);
    runeCross.rotation.z = 0.55;
    runeCross.position.set(0, 3.3, 7.5);
    furGroup.add(runeCross);

    body.add(furGroup);
  }
  return null;
}

/**
 * Builds an angled midnight-indigo phantom hood + shadowed faceplate + glowing cyan spectral mask eyes (`reaperhood` — Spectral Reaper).
 */
function buildReaperHoodHeadgear(THREE, headGroup, body, pal, toon, glossy) {
  const g = new THREE.Group();
  g.name = 'anime_reaper_hood';

  const hoodMat = toon(pal.main || '#1e1b4b');
  const shadowMat = toon('#020617');
  const trimMat = glossy(pal.trim || '#22d3ee', 0.65, 0.25);
  const spectralCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 2.05, 2.4) });

  // Deep shadowy inner mask faceplate concealing face beneath the hood
  const shadowFace = new THREE.Mesh(new THREE.BoxGeometry(16.4, 14.2, 2.0), shadowMat);
  shadowFace.position.set(0, 0.6, 8.3);
  g.add(shadowFace);

  // Overhanging angled phantom cowl hood framing top, sides & back
  const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(20.6, 17.6, 13.8), hoodMat);
  hoodBack.position.set(0, 2.2, -3.2);
  hoodBack.castShadow = true;
  g.add(hoodBack);

  const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(21.2, 4.8, 21.4), hoodMat);
  hoodTop.position.set(0, 9.6, 0.6);
  hoodTop.rotation.x = 0.14;
  hoodTop.castShadow = true;
  g.add(hoodTop);

  // Angled overhanging hood side cowls
  for (const side of [-1, 1]) {
    const cowlSide = new THREE.Mesh(new THREE.BoxGeometry(3.4, 16.4, 18.8), hoodMat);
    cowlSide.position.set(side * 9.4, 1.4, 1.0);
    cowlSide.rotation.z = side * 0.08;
    cowlSide.castShadow = true;
    g.add(cowlSide);
  }

  // Swept-back pointed reaper hood peak
  const hoodPeak = new THREE.Mesh(new THREE.ConeGeometry(8.8, 15.6, 6), hoodMat);
  hoodPeak.position.set(0, 10.6, -10.8);
  hoodPeak.rotation.x = -1.18;
  hoodPeak.castShadow = true;
  g.add(hoodPeak);

  // Spectral cyan glowing hood-edge trim bar
  const browTrim = new THREE.Mesh(new THREE.BoxGeometry(19.6, 1.0, 1.2), trimMat);
  browTrim.position.set(0, 7.6, 10.5);
  g.add(browTrim);

  // Piercing angled glowing cyan spectral mask eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.75, 0.9), spectralCyan);
    eye.position.set(side * 3.8, 2.1, 9.55);
    eye.rotation.z = side * -0.24;
    g.add(eye);
  }

  // Subtle glowing spectral diamond sigil on mask brow
  const sigil = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 0.8), spectralCyan);
  sigil.rotation.z = Math.PI / 4;
  sigil.position.set(0, 4.9, 9.55);
  g.add(sigil);

  headGroup.add(g);

  // Spectral dark high-collar shroud & hovering ghostly cyan shoulder wisps on torso
  if (body) {
    const shroudGroup = new THREE.Group();
    shroudGroup.name = 'anime_reaper_shroud';

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(10.0, 10.8, 5.2, 12), hoodMat);
    collar.position.set(0, 9.0, -0.4);
    shroudGroup.add(collar);

    for (const side of [-1, 1]) {
      const wisp = new THREE.Mesh(new THREE.ConeGeometry(1.8, 6.8, 6), spectralCyan);
      wisp.position.set(side * 11.4, 10.8, -1.6);
      wisp.rotation.z = side * -0.28;
      shroudGroup.add(wisp);
    }

    body.add(shroudGroup);
  }
  return null;
}

/**
 * Builds snow-white ronin hair + ornate white-red Kitsune spirit fox mask tilted on forehead + golden spirit wisp halo (`kitsunemask` — Kitsune Ronin).
 */
function buildKitsuneMaskHeadgear(THREE, headGroup, body, pal, hairMat, toon, glossy) {
  ensureHairTop(THREE, headGroup, hairMat, 5.0, 7.2);

  const g = new THREE.Group();
  g.name = 'anime_kitsune_mask';

  const maskWhite = toon('#f8fafc');
  const crimsonMark = toon(pal.main || '#dc2626');
  const goldMat = glossy(pal.trim || '#fbbf24', 0.78, 0.24);
  const darkSlit = toon('#0f172a');
  const wispGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.25, 1.68, 0.25) });

  // Swept white-silver ronin side bangs & tied back hair ponytail
  for (const side of [-1, 1]) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(2.1, 6.4, 6), hairMat);
    bang.position.set(side * 8.4, 2.2, 5.6);
    bang.rotation.set(0.18, 0, side * -2.86);
    g.add(bang);
  }
  const ponytail = new THREE.Mesh(new THREE.ConeGeometry(3.8, 12.0, 7), hairMat);
  ponytail.position.set(0, 3.6, -11.4);
  ponytail.rotation.x = -2.25;
  ponytail.castShadow = true;
  g.add(ponytail);

  // Braided crimson-gold forehead mask cord
  const cord = new THREE.Mesh(new THREE.BoxGeometry(19.4, 1.6, 18.4), crimsonMark);
  cord.position.set(0, 6.2, -0.2);
  g.add(cord);

  // Ornate Spirit Fox Mask tilted jauntily on the upper forehead
  const maskGroup = new THREE.Group();
  maskGroup.position.set(1.8, 9.6, 7.8);
  maskGroup.rotation.set(-0.42, 0.16, -0.18);

  // Sculpted white porcelain fox face & tapered snout
  const maskBase = new THREE.Mesh(new THREE.BoxGeometry(11.6, 9.2, 2.4), maskWhite);
  maskBase.castShadow = true;
  maskGroup.add(maskBase);

  const snout = new THREE.Mesh(new THREE.ConeGeometry(3.4, 5.4, 4), maskWhite);
  snout.position.set(0, -3.6, 1.6);
  snout.rotation.set(Math.PI * 0.72, Math.PI / 4, 0);
  maskGroup.add(snout);

  // Crimson forehead crest & twin slanted fox eye-slits + whisker markings
  const crestMark = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 0.7), crimsonMark);
  crestMark.rotation.z = Math.PI / 4;
  crestMark.position.set(0, 2.8, 1.25);
  maskGroup.add(crestMark);

  for (const side of [-1, 1]) {
    const eyeSlit = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 0.75), darkSlit);
    eyeSlit.position.set(side * 2.8, 0.4, 1.25);
    eyeSlit.rotation.z = side * 0.28;
    maskGroup.add(eyeSlit);

    const cheekStripe = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 0.7), crimsonMark);
    cheekStripe.position.set(side * 3.4, -1.6, 1.25);
    cheekStripe.rotation.z = side * -0.20;
    maskGroup.add(cheekStripe);

    // Tall pointed Kitsune fox ears with crimson inner ear
    const earOuter = new THREE.Mesh(new THREE.ConeGeometry(2.7, 7.8, 5), maskWhite);
    earOuter.position.set(side * 4.2, 7.6, -0.1);
    earOuter.rotation.z = side * -0.18;
    earOuter.castShadow = true;
    maskGroup.add(earOuter);

    const earInner = new THREE.Mesh(new THREE.ConeGeometry(1.5, 5.2, 4), crimsonMark);
    earInner.position.set(side * 4.2, 7.2, 0.75);
    earInner.rotation.z = side * -0.18;
    maskGroup.add(earInner);
  }

  g.add(maskGroup);

  // Glowing golden Kitsune Spirit Wisp Halo floating behind head
  const haloGroup = new THREE.Group();
  haloGroup.position.set(0, 8.2, -9.6);
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(11.6, 0.42, 8, 28),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.0, 1.48, 0.25),
      transparent: true,
      opacity: 0.65
    })
  );
  haloGroup.add(haloRing);

  const wispCount = 5;
  for (let i = 0; i < wispCount; i++) {
    const a = (i / wispCount) * Math.PI * 2 + Math.PI / 10;
    const wx = Math.cos(a) * 11.6;
    const wy = Math.sin(a) * 11.6;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.55, 10, 8), wispGlow);
    orb.position.set(wx, wy, 0);
    haloGroup.add(orb);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(1.3, 4.2, 6), wispGlow);
    flame.position.set(wx, wy + 2.4, 0);
    haloGroup.add(flame);
  }
  g.add(haloGroup);
  headGroup.add(g);

  // Crimson-white samurai haori collar & golden obi sash on torso
  if (body) {
    const haoriGroup = new THREE.Group();
    haoriGroup.name = 'anime_kitsune_haori';

    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 13.4, 1.2), maskWhite);
      lapel.position.set(side * 3.0, 2.2, 7.15);
      lapel.rotation.z = side * -0.22;
      haoriGroup.add(lapel);
    }

    const obi = new THREE.Mesh(new THREE.BoxGeometry(17.8, 3.2, 13.8), goldMat);
    obi.position.set(0, -5.8, 0);
    haoriGroup.add(obi);

    body.add(haoriGroup);
  }
  return null;
}

/**
 * Builds a flowing shoulder-mounted 3D Hero Cape attached to `body` (e.g., Caped Baldy, Golden Champion, Dark Vigilante, Solar Paragon, Storm Prodigy, Titan Scout, Valhalla Legends).
 */
function buildHeroCape(THREE, body, pal, toon, glossy) {
  if (!body || !pal || !pal.capeColor) return null;

  const capeGroup = new THREE.Group();
  // Anchored cleanly at back of shoulders so rotating `capeGroup.rotation.x` billows naturally
  capeGroup.position.set(0, 9.0, -6.0);
  capeGroup.name = 'anime_hero_cape';

  const capeMat = toon(pal.capeColor, { side: THREE.DoubleSide });
  const claspMat = glossy(pal.id === 'onepunch' ? '#1e293b' : (pal.trim || '#fde047'), 0.65, 0.25);

  // Shoulder mantle wrap across upper collar
  const mantle = new THREE.Mesh(new THREE.BoxGeometry(17.8, 2.4, 12.6), capeMat);
  mantle.position.set(0, 0.4, 5.6);
  mantle.castShadow = true;
  capeGroup.add(mantle);

  // Twin circular hero cape clasps at front collarbone
  for (const side of [-1, 1]) {
    const clasp = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 1.0, 12), claspMat);
    clasp.rotation.x = Math.PI / 2;
    clasp.position.set(side * 5.8, 0.6, 11.8);
    capeGroup.add(clasp);
  }

  // Upper flowing drape panel
  const upperDrape = new THREE.Mesh(new THREE.BoxGeometry(17.2, 11.5, 1.3), capeMat);
  upperDrape.position.set(0, -5.4, -1.6);
  upperDrape.rotation.x = 0.20;
  upperDrape.castShadow = true;
  capeGroup.add(upperDrape);

  // Lower flared billowing cape hem
  const lowerDrape = new THREE.Mesh(new THREE.BoxGeometry(21.4, 12.5, 1.1), capeMat);
  lowerDrape.position.set(0, -16.2, -4.4);
  lowerDrape.rotation.x = 0.30;
  lowerDrape.castShadow = true;
  capeGroup.add(lowerDrape);

  // Optional decorative trim bar at bottom hem (for royal / storm / valhalla legend capes)
  if (
    pal.trim &&
    pal.trim.toLowerCase() !== pal.capeColor.toLowerCase() &&
    (
      pal.id === 'goldking' ||
      pal.id === 'lightningclan' ||
      pal.id === 'valkyrie' ||
      pal.id === 'vikingking' ||
      pal.id === 'scythelord' ||
      pal.id === 'kitsuneblade'
    )
  ) {
    const hemTrim = new THREE.Mesh(new THREE.BoxGeometry(21.6, 2.0, 1.3), glossy(pal.trim, 0.5, 0.25));
    hemTrim.position.set(0, -21.8, -6.1);
    hemTrim.rotation.x = 0.30;
    capeGroup.add(hemTrim);
  }

  body.add(capeGroup);
  return capeGroup;
}

/**
 * Builds a persistent translucent anime energy aura around `body` (e.g., Turtle Master Gi, Golden Champion, Limitless Sorcerer, Storm Prodigy, Valhalla Legends).
 */
function buildEnergyAura(THREE, body, auraColor) {
  if (!body || !auraColor) return null;

  const auraGroup = new THREE.Group();
  auraGroup.position.set(0, -2, 0);
  auraGroup.name = 'anime_energy_aura';

  const baseCol = new THREE.Color(auraColor);
  const brightCol = baseCol.clone().multiplyScalar(1.4);

  // Ground energy halo ring
  const ringGeo = new THREE.RingGeometry(14.5, 20.5, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: brightCol,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const baseRing = new THREE.Mesh(ringGeo, ringMat);
  baseRing.position.y = -13.5;
  auraGroup.add(baseRing);

  // Translucent rising aura shell
  const shellMat = new THREE.MeshBasicMaterial({
    color: baseCol,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 16.5, 32, 16, 1, true), shellMat);
  shell.position.y = 3;
  auraGroup.add(shell);

  // 5 stylized rising anime ki flame shards surrounding the fighter
  const flameMat = new THREE.MeshBasicMaterial({
    color: brightCol,
    transparent: true,
    opacity: 0.32,
    depthWrite: false
  });
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(3.2, 22 + (i % 2) * 5, 5), flameMat);
    shard.position.set(Math.cos(ang) * 14.2, 1.5 + (i % 2) * 2.5, Math.sin(ang) * 14.2);
    shard.rotation.y = -ang;
    shard.rotation.z = Math.cos(ang) * -0.14;
    shard.rotation.x = Math.sin(ang) * 0.14;
    auraGroup.add(shard);
  }

  body.add(auraGroup);
  return auraGroup;
}

/**
 * Builds the 3D headgear, hair, optional flowing cape, and optional energy aura
 * for a chibi fighter rig in `scene3d.js`.
 *
 * Supports anime, hero & Valhalla overrides (`'shinobi'`, `'strawhat'`, `'superspikes'`, `'bald'`,
 * `'spiky'`, `'reactor'`, `'batcowl'`, `'solarcrest'`, `'weblens'`, `'stormaura'`, `'blindfold'`,
 * `'scoutcloak'`, `'cybervisor'`, `'valkyriehelm'`, `'vikinghorns'`, `'reaperhood'`,
 * `'kitsunemask'`) as well as all default combat style headgears
 * (`'headband'`, `'visor'`, `'helmet'`, `'scarf'`).
 *
 * @param {object} THREE - Three.js namespace
 * @param {object} headGroup - Fighter head THREE.Group (contains `headBox`)
 * @param {object} body - Fighter torso/body THREE.Group
 * @param {string} styleHeadGear - Default style headgear (`'headband'|'visor'|'helmet'|'scarf'`)
 * @param {object} pal - Skin / palette object from `ANIME_SKINS`
 * @param {object} hairMat - Three.js material for base hair
 * @param {Function} toon - Helper `(col, extra?) => THREE.MeshToonMaterial`
 * @param {Function} glossy - Helper `(col, metal?, rough?) => THREE.MeshStandardMaterial`
 * @returns {{ ribbon: object|null, cape: object|null, aura: object|null, effectiveGear: string }}
 */
export function buildAnimeHeadgear(THREE, headGroup, body, styleHeadGear, pal, hairMat, toon, glossy) {
  const safePal = pal || {};
  const effectiveGear = safePal.headGearOverride || safePal.attachment || styleHeadGear || 'headband';

  let ribbon = null;

  if (effectiveGear === 'shinobi') {
    ribbon = buildShinobiHeadgear(THREE, headGroup, safePal, hairMat, toon, glossy);
  } else if (effectiveGear === 'strawhat') {
    ribbon = buildStrawHatHeadgear(THREE, headGroup, safePal, hairMat, toon);
  } else if (effectiveGear === 'superspikes') {
    ribbon = buildSuperSpikesHeadgear(THREE, headGroup, safePal, hairMat);
  } else if (effectiveGear === 'bald') {
    ribbon = buildBaldHeadgear(THREE, headGroup, safePal, glossy);
  } else if (effectiveGear === 'spiky') {
    ribbon = buildSpikyHeadgear(THREE, headGroup, body, safePal, hairMat, toon);
  } else if (effectiveGear === 'reactor') {
    ribbon = buildReactorHeadgear(THREE, headGroup, body, safePal, glossy);
  } else if (effectiveGear === 'batcowl') {
    ribbon = buildBatCowlHeadgear(THREE, headGroup, body, safePal, toon, glossy);
  } else if (effectiveGear === 'solarcrest') {
    ribbon = buildSolarCrestHeadgear(THREE, headGroup, body, safePal, hairMat, toon, glossy);
  } else if (effectiveGear === 'weblens') {
    ribbon = buildWebLensHeadgear(THREE, headGroup, body, safePal, toon);
  } else if (effectiveGear === 'stormaura') {
    ribbon = buildStormAuraHeadgear(THREE, headGroup, body, safePal, hairMat, toon);
  } else if (effectiveGear === 'blindfold') {
    ribbon = buildBlindfoldHeadgear(THREE, headGroup, body, safePal, hairMat, toon);
  } else if (effectiveGear === 'scoutcloak') {
    ribbon = buildScoutCloakHeadgear(THREE, headGroup, body, safePal, hairMat, toon);
  } else if (effectiveGear === 'cybervisor') {
    ribbon = buildCyberVisorHeadgear(THREE, headGroup, body, safePal, hairMat, toon, glossy);
  } else if (effectiveGear === 'valkyriehelm') {
    ribbon = buildValkyrieHelmHeadgear(THREE, headGroup, body, safePal, hairMat, toon, glossy);
  } else if (effectiveGear === 'vikinghorns') {
    ribbon = buildVikingHornsHeadgear(THREE, headGroup, body, safePal, hairMat, toon, glossy);
  } else if (effectiveGear === 'reaperhood') {
    ribbon = buildReaperHoodHeadgear(THREE, headGroup, body, safePal, toon, glossy);
  } else if (effectiveGear === 'kitsunemask') {
    ribbon = buildKitsuneMaskHeadgear(THREE, headGroup, body, safePal, hairMat, toon, glossy);
  } else if (effectiveGear === 'headband') {
    ensureHairTop(THREE, headGroup, hairMat);
    const isSlayer = safePal.id === 'slayer';
    const bandColor = isSlayer ? (safePal.trim || '#f43f5e') : 0xef4444;
    for (const sx of [-5, 0, 5]) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(4.4, 9.5, 8), hairMat);
      spike.position.set(sx, 11.5, 1.5);
      spike.rotation.z = sx * -0.07;
      spike.rotation.x = -0.2;
      spike.castShadow = true;
      headGroup.add(spike);
    }
    // Checkered Demon extra crimson-tipped back spikes & signature ear-charm accents
    if (isSlayer) {
      const tipMat = toon(safePal.trim || '#f43f5e');
      for (const sx of [-4.2, 4.2]) {
        const backSpike = new THREE.Mesh(new THREE.ConeGeometry(3.4, 7.8, 7), tipMat);
        backSpike.position.set(sx, 10.0, -5.2);
        backSpike.rotation.set(-0.55, 0, sx * -0.06);
        headGroup.add(backSpike);
      }
    }
    const bandMat = toon(bandColor);
    const band = new THREE.Mesh(new THREE.TorusGeometry(11.65, 1.45, 10, 28), bandMat);
    band.rotation.x = Math.PI / 2;
    band.scale.set(1.04, 1.02, 1.04);
    band.position.set(0, 4.6, 0);
    band.userData.keepWithBlenderHeadgear = true;
    headGroup.add(band);
    ribbon = new THREE.Group();
    ribbon.position.set(0, 4.2, -12.3);
    ribbon.userData.keepWithBlenderHeadgear = true;
    const knot = new THREE.Mesh(new THREE.SphereGeometry(1.9, 10, 8), bandMat);
    ribbon.add(knot);
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.05, 10.2), bandMat);
      tail.position.set(side * 1.7, -1.1, -4.8);
      tail.rotation.set(-0.2, side * 0.22, 0);
      ribbon.add(tail);
    }
    headGroup.add(ribbon);
  } else if (effectiveGear === 'visor') {
    ensureHairTop(THREE, headGroup, hairMat);
    for (const s of [-1, 1]) {
      const hp = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 3.2, 14), glossy(0x0ea5e9, 0.7, 0.2));
      hp.rotation.z = Math.PI / 2;
      hp.position.set(s * 9.8, 0.5, 0);
      headGroup.add(hp);
    }
  } else if (effectiveGear === 'helmet') {
    ensureHairTop(THREE, headGroup, hairMat);
    const trimMat = glossy(safePal.trim || '#fbbf24', 0.5, 0.3);
    const helm = new THREE.Mesh(new THREE.BoxGeometry(19.6, 8.2, 18.8), glossy(safePal.main || '#ef4444', 0.6, 0.25));
    helm.position.set(0, 5.8, 0);
    helm.castShadow = true;
    headGroup.add(helm);
    const crest = new THREE.Mesh(new THREE.ConeGeometry(3.2, 10, 8), trimMat);
    crest.position.set(0, 12.2, 1);
    headGroup.add(crest);
    const vHorn = new THREE.Mesh(
      new THREE.BoxGeometry(12, 2.4, 2.6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 0.5) })
    );
    vHorn.position.set(0, 6.8, 9.5);
    headGroup.add(vHorn);
  } else if (effectiveGear === 'scarf') {
    ensureHairTop(THREE, headGroup, hairMat);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(6.5, 9.5, 8), hairMat);
    spike.position.set(0, 11, -3);
    spike.rotation.x = -0.5;
    headGroup.add(spike);
    const scarf = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 10.2, 4.6, 14), toon(0xf43f5e));
    scarf.position.set(0, -8.5, 0);
    headGroup.add(scarf);
    ribbon = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 13.5), toon(0xf43f5e));
    ribbon.position.set(-2.5, -10.5, -10.5);
    headGroup.add(ribbon);
  } else {
    ensureHairTop(THREE, headGroup, hairMat);
  }

  // Optional flowing 3D Hero Cape (`onepunch`, `goldking`, or any skin with `capeColor`)
  const cape = buildHeroCape(THREE, body, safePal, toon, glossy);

  // Optional persistent 3D Energy Aura (`saiyan`, `goldking`, or any skin with `auraColor`)
  const aura = buildEnergyAura(THREE, body, safePal.auraColor);

  return { ribbon, cape, aura, effectiveGear };
}
