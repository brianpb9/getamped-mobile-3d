// =========================================================================
// BRAWLKUY / GETAMPED-V2 — 3D ARENA DEFINITIONS, DECOR & FLOOR TEXTURES
// =========================================================================

// Deterministic PRNG for crisp, repeatable procedural textures & decor placement
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// =========================================================================
// 6 SPACIOUS GETAMPED-STYLE 3D ARENAS
// =========================================================================
export const STAGES = {
  colosseum: {
    id: 'colosseum',
    name: 'Sky Colosseum',
    short: 'Sky',
    badge: 'CLASSIC',
    desc: 'Arena marmer melayang di atas awan dengan Royal Dais, gerbang emas & 4 pilar obor untuk Wall-Bounce.',
    trim: '#f59e0b',
    side: '#64748b',
    sideDark: '#475569',
    ringOutY: -195,
    theme: 'sky',
    previewColor: '#38bdf8',
    platforms: [
      { x: 0, y: 0, z: 0, w: 860, h: 46, d: 680, isMain: true, isPillar: false },
      { x: 0, y: 44, z: -195, w: 230, h: 44, d: 124, isMain: false, isPillar: false },
      { x: -295, y: 68, z: -205, w: 66, h: 68, d: 66, isMain: false, isPillar: true },
      { x: 295, y: 68, z: -205, w: 66, h: 68, d: 66, isMain: false, isPillar: true },
      { x: -295, y: 68, z: 200, w: 66, h: 68, d: 66, isMain: false, isPillar: true },
      { x: 295, y: 68, z: 200, w: 66, h: 68, d: 66, isMain: false, isPillar: true }
    ]
  },

  rooftop: {
    id: 'rooftop',
    name: 'Cyber Rooftop',
    short: 'Cyber',
    badge: 'NEON',
    desc: 'Helipad pencakar langit cyberpunk dengan 3 dek neon bertingkat, menara kota & billboard holografik.',
    trim: '#06b6d4',
    side: '#0f172a',
    sideDark: '#020617',
    ringOutY: -195,
    theme: 'cyber',
    previewColor: '#06b6d4',
    platforms: [
      { x: 0, y: 0, z: 0, w: 880, h: 50, d: 640, isMain: true, isPillar: false },
      { x: -315, y: 50, z: -45, w: 156, h: 50, d: 184, isMain: false, isPillar: false },
      { x: 315, y: 50, z: 45, w: 156, h: 50, d: 184, isMain: false, isPillar: false },
      { x: 0, y: 54, z: -215, w: 260, h: 54, d: 112, isMain: false, isPillar: false }
    ]
  },

  magma: {
    id: 'magma',
    name: 'Magma Bunker',
    short: 'Magma',
    badge: 'RING-OUT',
    desc: 'Bunker industri vulkanik berlapis baja di atas sungai lava membara dengan pilar hazard, catwalk besi & jurang mematikan.',
    trim: '#f97316',
    side: '#292524',
    sideDark: '#141110',
    ringOutY: -185,
    theme: 'lava',
    previewColor: '#f97316',
    platforms: [
      { x: 0, y: 0, z: 0, w: 500, h: 48, d: 520, isMain: true, isPillar: false },
      { x: -375, y: 0, z: 0, w: 250, h: 48, d: 350, isMain: true, isPillar: false },
      { x: 375, y: 0, z: 0, w: 250, h: 48, d: 350, isMain: true, isPillar: false },
      { x: 0, y: 50, z: -175, w: 196, h: 50, d: 112, isMain: false, isPillar: false },
      { x: -385, y: 64, z: -100, w: 58, h: 64, d: 58, isMain: false, isPillar: true },
      { x: 385, y: 64, z: -100, w: 58, h: 64, d: 58, isMain: false, isPillar: true }
    ]
  },

  dojo: {
    id: 'dojo',
    name: 'Sakura Dojo',
    short: 'Dojo',
    badge: 'SAKURA',
    desc: 'Halaman dojo tatami hangat di puncak gunung senja dengan panggung kuil kayu & 4 pilar torii merah.',
    trim: '#e11d48',
    side: '#78350f',
    sideDark: '#451a03',
    ringOutY: -195,
    theme: 'dojo',
    previewColor: '#f472b6',
    platforms: [
      { x: 0, y: 0, z: 0, w: 860, h: 46, d: 660, isMain: true, isPillar: false },
      { x: 0, y: 46, z: -215, w: 260, h: 46, d: 132, isMain: false, isPillar: false },
      { x: -295, y: 70, z: -195, w: 62, h: 70, d: 62, isMain: false, isPillar: true },
      { x: 295, y: 70, z: -195, w: 62, h: 70, d: 62, isMain: false, isPillar: true },
      { x: -295, y: 70, z: 195, w: 62, h: 70, d: 62, isMain: false, isPillar: true },
      { x: 295, y: 70, z: 195, w: 62, h: 70, d: 62, isMain: false, isPillar: true }
    ]
  },

  harbor: {
    id: 'harbor',
    name: 'Pirate Ship Deck',
    short: 'Pirate',
    badge: 'OCEAN',
    desc: 'Dek kapal galleon bajak laut luas dengan dek kapten di buritan, 2 tiang layar wall-bounce & samudra tropis.',
    trim: '#d97706',
    side: '#7c2d12',
    sideDark: '#431407',
    ringOutY: -185,
    theme: 'harbor',
    previewColor: '#0ea5e9',
    platforms: [
      { x: 0, y: 0, z: 0, w: 920, h: 52, d: 560, isMain: true, isPillar: false },
      { x: 350, y: 48, z: 0, w: 200, h: 48, d: 440, isMain: false, isPillar: false },
      { x: -380, y: 34, z: 0, w: 140, h: 34, d: 340, isMain: false, isPillar: false },
      { x: -115, y: 78, z: 0, w: 58, h: 78, d: 58, isMain: false, isPillar: true },
      { x: 115, y: 78, z: 0, w: 58, h: 78, d: 58, isMain: false, isPillar: true }
    ]
  },

  station: {
    id: 'station',
    name: 'Orbital Station',
    short: 'Space',
    badge: 'ORBITAL',
    desc: 'Stasiun luar angkasa salib-oktagon dengan inti reaktor tinggi, 4 pilon energi & planet bercincin.',
    trim: '#818cf8',
    side: '#1e293b',
    sideDark: '#0f172a',
    ringOutY: -205,
    theme: 'space',
    previewColor: '#818cf8',
    platforms: [
      { x: 0, y: 0, z: 0, w: 560, h: 48, d: 560, isMain: true, isPillar: false },
      { x: 0, y: 0, z: -350, w: 340, h: 48, d: 140, isMain: true, isPillar: false },
      { x: 0, y: 0, z: 350, w: 340, h: 48, d: 140, isMain: true, isPillar: false },
      { x: -350, y: 0, z: 0, w: 140, h: 48, d: 340, isMain: true, isPillar: false },
      { x: 350, y: 0, z: 0, w: 140, h: 48, d: 340, isMain: true, isPillar: false },
      { x: 0, y: 44, z: -145, w: 184, h: 44, d: 128, isMain: false, isPillar: false },
      { x: -242, y: 74, z: -242, w: 58, h: 74, d: 58, isMain: false, isPillar: true },
      { x: 242, y: 74, z: -242, w: 58, h: 74, d: 58, isMain: false, isPillar: true },
      { x: -242, y: 74, z: 242, w: 58, h: 74, d: 58, isMain: false, isPillar: true },
      { x: 242, y: 74, z: 242, w: 58, h: 74, d: 58, isMain: false, isPillar: true }
    ]
  }
};

export const STAGE_LIST = [
  STAGES.colosseum,
  STAGES.rooftop,
  STAGES.magma,
  STAGES.dojo,
  STAGES.harbor,
  STAGES.station
];

// Atmospheric lighting, Sky Dome gradient & Horizon Backdrop presets for all 6 themes
export const ARENA_THEME_LIGHTING = {
  sky: {
    skyCols: [0x1d4ed8, 0x38bdf8, 0xfde68a],
    backdropTint: 0xfff7ed, backdropBlend: 0.16,
    dangerColor: 0xfbbf24, dangerColor2: 0xf97316,
    fogColor: 0x93c5fd, fogNear: 1050, fogFar: 2550,
    hemiSky: 0xe0f2fe, hemiGround: 0xb45309,
    sunColor: 0xfff7ed, sunIntensity: 1.48,
    rimColor: 0xfde68a, accentColor: 0xf59e0b, accentIntensity: 0.25
  },
  cyber: {
    skyCols: [0x020617, 0x1e1b4b, 0x581c87],
    backdropTint: 0xa5f3fc, backdropBlend: 0.14,
    dangerColor: 0x22d3ee, dangerColor2: 0xf472b6,
    fogColor: 0x1e1b4b, fogNear: 1000, fogFar: 2450,
    hemiSky: 0x38bdf8, hemiGround: 0x701a75,
    sunColor: 0xe0f2fe, sunIntensity: 1.35,
    rimColor: 0xf472b6, accentColor: 0x06b6d4, accentIntensity: 1.45
  },
  lava: {
    skyCols: [0x180707, 0x7c1d12, 0xea580c],
    backdropTint: 0xffedd5, backdropBlend: 0.18,
    dangerColor: 0xfacc15, dangerColor2: 0xf97316,
    fogColor: 0x450a0a, fogNear: 980, fogFar: 2350,
    hemiSky: 0xfdba74, hemiGround: 0xea580c,
    sunColor: 0xffedd5, sunIntensity: 1.42,
    rimColor: 0xf97316, accentColor: 0xf97316, accentIntensity: 2.25
  },
  dojo: {
    skyCols: [0x3b1249, 0xd97706, 0xfda4af],
    backdropTint: 0xffe4e6, backdropBlend: 0.16,
    dangerColor: 0xf43f5e, dangerColor2: 0xfbbf24,
    fogColor: 0x9a3412, fogNear: 1020, fogFar: 2450,
    hemiSky: 0xffedd5, hemiGround: 0x7c2d12,
    sunColor: 0xfde68a, sunIntensity: 1.50,
    rimColor: 0xf9a8d4, accentColor: 0xfb7185, accentIntensity: 1.05
  },
  harbor: {
    skyCols: [0x0369a1, 0x38bdf8, 0xe0f2fe],
    backdropTint: 0xe0f2fe, backdropBlend: 0.14,
    dangerColor: 0xf59e0b, dangerColor2: 0xfef08a,
    fogColor: 0x38bdf8, fogNear: 1050, fogFar: 2500,
    hemiSky: 0xe0f2fe, hemiGround: 0x0e7490,
    sunColor: 0xfffbeb, sunIntensity: 1.54,
    rimColor: 0x67e8f9, accentColor: 0x0ea5e9, accentIntensity: 0.55
  },
  space: {
    skyCols: [0x020617, 0x0f172a, 0x312e81],
    backdropTint: 0xc7d2fe, backdropBlend: 0.14,
    dangerColor: 0x38bdf8, dangerColor2: 0x818cf8,
    fogColor: 0x090d1f, fogNear: 1120, fogFar: 2650,
    hemiSky: 0x818cf8, hemiGround: 0x1e1b4b,
    sunColor: 0xe0e7ff, sunIntensity: 1.38,
    rimColor: 0x38bdf8, accentColor: 0x818cf8, accentIntensity: 1.75
  }
};

// =========================================================================
// PROCEDURAL CANVAS HELPERS FOR DECOR TEXTURES & FLOOR EXTRAS
// =========================================================================
function drawHazardBorderScaled(ctx, outerPad, thickness, colA, colB, stripeW = 36) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(outerPad, outerPad, 1024 - outerPad * 2, 1024 - outerPad * 2);
  const inner = outerPad + thickness;
  ctx.rect(inner, inner, 1024 - inner * 2, 1024 - inner * 2);
  ctx.clip('evenodd');

  ctx.fillStyle = colA;
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.fillStyle = colB;
  for (let i = -1024; i < 2048; i += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + stripeW, 0);
    ctx.lineTo(i + stripeW - 1024, 1024);
    ctx.lineTo(i - 1024, 1024);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Canvas floor texture helper for the 3 new arena themes ('dojo', 'harbor', 'space').
// Draws cleanly at any square canvas `size` (defaults to 1024). Returns true if handled.
export function drawArenaFloorExtra(ctx, theme, size = 1024) {
  if (theme !== 'dojo' && theme !== 'harbor' && theme !== 'space') return false;

  const scale = size / 1024;
  ctx.save();
  ctx.scale(scale, scale);

  if (theme === 'dojo') {
    const rng = mulberry32(404);

    // 1. Warm Cedar Wood Veranda Base
    ctx.fillStyle = '#7c3a1d';
    ctx.fillRect(0, 0, 1024, 1024);

    // Horizontal polished veranda wood planks around perimeter
    const plankH = 32;
    for (let y = 0; y < 1024; y += plankH) {
      ctx.fillStyle = (y / plankH) % 2 === 0 ? '#8c4422' : '#78381b';
      ctx.fillRect(0, y, 1024, plankH - 2);
      ctx.fillStyle = 'rgba(41, 16, 6, 0.45)';
      ctx.fillRect(0, y + plankH - 2, 1024, 2);
    }

    // 2. Inner Woven Tatami Mat Grid (inset inside wood veranda)
    const pad = 82;
    const inner = 1024 - pad * 2;
    const cols = 4;
    const rows = 8;
    const tw = inner / cols;
    const th = inner / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = pad + c * tw;
        const py = pad + r * th;
        const alt = (r + c) % 2 === 0;
        ctx.fillStyle = alt ? '#e4d49e' : '#d8c589';
        ctx.fillRect(px, py, tw, th);

        // Subtle woven rush straw texture lines
        ctx.strokeStyle = alt ? 'rgba(146, 118, 56, 0.24)' : 'rgba(120, 95, 42, 0.24)';
        ctx.lineWidth = 1.5;
        for (let wy = py + 5; wy < py + th - 4; wy += 6) {
          ctx.beginPath();
          ctx.moveTo(px + 6, wy);
          ctx.lineTo(px + tw - 6, wy);
          ctx.stroke();
        }

        // Traditional dark-emerald brocade tatami cloth borders (heri)
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 8;
        ctx.strokeRect(px + 4, py + 4, tw - 8, th - 8);

        // Delicate gold inner brocade thread
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 9, py + 9, tw - 18, th - 18);
      }
    }

    // 3. Ring-Out Crimson & Gold Dojo Tournament Warning Border
    drawHazardBorderScaled(ctx, 10, 36, '#991b1b', '#fbbf24', 32);
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 9;
    ctx.strokeRect(10, 10, 1004, 1004);
    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 8;
    ctx.strokeRect(56, 56, 912, 912);
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 3;
    ctx.strokeRect(72, 72, 880, 880);

    // 4. Ornate Central Sakura-Dojo Martial Crest
    ctx.save();
    ctx.translate(512, 512);
    ctx.fillStyle = 'rgba(153, 27, 27, 0.14)';
    ctx.beginPath();
    ctx.arc(0, 0, 212, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#be123c';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(0, 0, 210, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 184, 0, Math.PI * 2);
    ctx.stroke();

    // 5-Petal Stylized Crimson & Sakura Crest in Center
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 5 - Math.PI / 2);
      ctx.fillStyle = '#e11d48';
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.bezierCurveTo(-52, -55, -58, -135, -12, -158);
      ctx.lineTo(0, -134);
      ctx.lineTo(12, -158);
      ctx.bezierCurveTo(58, -135, 52, -55, 0, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Soft pink inner petal accent
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.ellipse(0, -96, 15, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Golden Sun Core
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 5. Delicate Fallen Pink Sakura Petals around courtyard edges
    for (let i = 0; i < 42; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = 240 + rng() * 215;
      const px = 512 + Math.cos(ang) * dist;
      const py = 512 + Math.sin(ang) * dist;
      if (px < 75 || px > 949 || py < 75 || py > 949) continue;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rng() * Math.PI * 2);
      ctx.fillStyle = i % 3 === 0 ? '#fbcfe8' : '#f9a8d4';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (theme === 'harbor') {
    const rng = mulberry32(505);

    // 1. Rich Galleon Oak Timber Planks
    ctx.fillStyle = '#5c2d13';
    ctx.fillRect(0, 0, 1024, 1024);

    const plankRows = 16;
    const ph = 1024 / plankRows;
    const tones = ['#9a5b2b', '#874c22', '#a66432', '#7e441e'];

    for (let r = 0; r < plankRows; r++) {
      const py = r * ph;
      const stagger = (r % 3) * 180 + 90;
      const joints = [0, stagger, stagger + 340, stagger + 680, 1024];

      for (let j = 0; j < joints.length - 1; j++) {
        const x0 = Math.max(0, joints[j]);
        const x1 = Math.min(1024, joints[j + 1]);
        if (x1 <= x0) continue;

        ctx.fillStyle = tones[(r * 3 + j) % tones.length];
        ctx.fillRect(x0 + 2, py + 3, x1 - x0 - 4, ph - 6);

        // Top plank bevel highlight & bottom shadow
        ctx.fillStyle = 'rgba(254, 243, 199, 0.14)';
        ctx.fillRect(x0 + 2, py + 3, x1 - x0 - 4, 4);
        ctx.fillStyle = 'rgba(30, 12, 4, 0.34)';
        ctx.fillRect(x0 + 2, py + ph - 7, x1 - x0 - 4, 4);

        // Subtle curved wood grain strokes
        ctx.strokeStyle = 'rgba(56, 24, 9, 0.22)';
        ctx.lineWidth = 2;
        for (let g = 0; g < 3; g++) {
          const gy = py + 14 + g * 16 + (rng() - 0.5) * 4;
          ctx.beginPath();
          ctx.moveTo(x0 + 8, gy);
          ctx.quadraticCurveTo((x0 + x1) * 0.5, gy + (rng() - 0.5) * 10, x1 - 8, gy);
          ctx.stroke();
        }

        // Iron treenails / deck bolts at plank ends
        ctx.fillStyle = '#29150a';
        for (const nx of [x0 + 14, x1 - 14]) {
          if (nx > 10 && nx < 1014) {
            ctx.beginPath();
            ctx.arc(nx, py + 16, 3.5, 0, Math.PI * 2);
            ctx.arc(nx, py + ph - 16, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Dark tar caulk seam line
      ctx.fillStyle = '#241107';
      ctx.fillRect(0, py, 1024, 3);
    }

    // 2. Nautical Brass & Dark-Oak Ring-Out Warning Border
    drawHazardBorderScaled(ctx, 12, 38, '#29150a', '#f59e0b', 34);
    ctx.strokeStyle = '#431407';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 1004, 1004);

    // Braided nautical rope border line
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 7;
    ctx.setLineDash([22, 12]);
    ctx.strokeRect(62, 62, 900, 900);
    ctx.setLineDash([]);

    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 4;
    ctx.strokeRect(76, 76, 872, 872);

    // 3. Grand Nautical Brass Compass Rose Medallion in Center
    ctx.save();
    ctx.translate(512, 512);
    ctx.fillStyle = 'rgba(28, 14, 6, 0.34)';
    ctx.beginPath();
    ctx.arc(0, 0, 214, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(0, 0, 206, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 174, 0, Math.PI * 2);
    ctx.stroke();

    // 8-Point Two-Tone Compass Star
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const outerR = i % 2 === 0 ? 168 : 118;
      const sideR = 34;

      // Bright gold half
      ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
      ctx.lineTo(Math.cos(a + 0.36) * sideR, Math.sin(a + 0.36) * sideR);
      ctx.closePath();
      ctx.fill();

      // Burnished bronze shadow half
      ctx.fillStyle = i % 2 === 0 ? '#b45309' : '#78350f';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
      ctx.lineTo(Math.cos(a - 0.36) * sideR, Math.sin(a - 0.36) * sideR);
      ctx.closePath();
      ctx.fill();
    }

    // Center Brass Hub
    ctx.fillStyle = '#0ea5e9';
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (theme === 'space') {
    // 1. Deep Orbital Alloy Base & Chamfered Sci-Fi Deck Tiles
    ctx.fillStyle = '#090f1f';
    ctx.fillRect(0, 0, 1024, 1024);

    const n = 8;
    const sz = 1024 / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const px = x * sz;
        const py = y * sz;
        ctx.fillStyle = (x + y) % 2 === 0 ? '#1e293b' : '#172235';
        ctx.fillRect(px + 5, py + 5, sz - 10, sz - 10);

        // Sci-fi chamfered inner panel plate
        ctx.strokeStyle = 'rgba(129, 140, 248, 0.25)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(px + 12, py + 12, sz - 24, sz - 24);

        // Specular top-left highlight & dark recessed shadow
        ctx.strokeStyle = 'rgba(224, 231, 255, 0.18)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px + 7, py + sz - 7);
        ctx.lineTo(px + 7, py + 7);
        ctx.lineTo(px + sz - 7, py + 7);
        ctx.stroke();

        // Corner LED status pins
        ctx.fillStyle = (x + y) % 2 === 0 ? '#38bdf8' : '#818cf8';
        ctx.fillRect(px + 16, py + 16, 5, 5);
        ctx.fillRect(px + sz - 21, py + sz - 21, 5, 5);
      }
    }

    // 2. Glowing Cardinal Power Conduits radiating toward docking arms
    ctx.save();
    for (const [x0, y0, x1, y1] of [
      [512, 68, 512, 956],
      [68, 512, 956, 512],
      [140, 140, 884, 884],
      [884, 140, 140, 884]
    ]) {
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.35)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Orbital Airlock Ring-Out Caution Border
    drawHazardBorderScaled(ctx, 12, 36, '#0f172a', '#38bdf8', 30);
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 1004, 1004);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.setLineDash([36, 20]);
    ctx.strokeRect(58, 58, 908, 908);
    ctx.setLineDash([]);

    // 4. Central Glowing Orbital Reactor Octagon Crest
    ctx.save();
    ctx.translate(512, 512);

    // Outer Octagon Frame
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 16;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const px = Math.cos(a) * 228;
      const py = Math.sin(a) * 228;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dashed Cyan Energy Calibration Ring
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 10;
    ctx.setLineDash([34, 16]);
    ctx.beginPath();
    ctx.arc(0, 0, 174, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner Glowing Reactor Ring + Core
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 114, 0, Math.PI * 2);
    ctx.stroke();

    const coreGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, 96);
    coreGrad.addColorStop(0, '#e0f2fe');
    coreGrad.addColorStop(0.35, '#38bdf8');
    coreGrad.addColorStop(0.7, 'rgba(129, 140, 248, 0.45)');
    coreGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 96, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sculpted micro-grit & subtle outer AO depth vignette for dojo, harbor, and space floors
  const gritRng = mulberry32(theme === 'dojo' ? 801 : theme === 'harbor' ? 802 : 803);
  for (let i = 0; i < 650; i++) {
    const gx = gritRng() * 1024;
    const gy = gritRng() * 1024;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(15, 23, 42, 0.075)' : 'rgba(255, 255, 255, 0.065)';
    ctx.fillRect(gx, gy, 1.5 + gritRng() * 3.0, 1.5 + gritRng() * 2.2);
  }
  const edgeAO = ctx.createRadialGradient(512, 512, 260, 512, 512, 700);
  edgeAO.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
  edgeAO.addColorStop(0.72, 'rgba(15, 23, 42, 0.02)');
  edgeAO.addColorStop(1, 'rgba(15, 23, 42, 0.30)');
  ctx.fillStyle = edgeAO;
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.restore();
  return true;
}

// =========================================================================
// PROCEDURAL DECOR TEXTURES (SAIL BANNER, PLANET, LAVA RIVER & HAZARD STRIPES)
// =========================================================================
function makePirateSailTexture(THREE) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Warm cream canvas cloth with vertical stitched panels
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(146, 64, 14, 0.22)';
  ctx.lineWidth = 4;
  for (let x = 64; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Bold Crimson & Gold Top/Bottom Stripes
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 512, 56);
  ctx.fillRect(0, 456, 512, 56);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 56, 512, 14);
  ctx.fillRect(0, 442, 512, 14);

  // Stylized Anime Pirate Emblem (Crossed Sabers + Crowned Skull Silhouette)
  ctx.save();
  ctx.translate(256, 260);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 24;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-135, -95);
  ctx.lineTo(135, 95);
  ctx.moveTo(135, -95);
  ctx.lineTo(-135, 95);
  ctx.stroke();

  // Golden Emblem Circle
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Stylized Skull Face
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(0, -10, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-26, 20, 52, 26);

  // Eye Sockets
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(-18, -10, 12, 0, Math.PI * 2);
  ctx.arc(18, -10, 12, 0, Math.PI * 2);
  ctx.fill();

  // Bandana Strip
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-46, -42, 92, 16);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGasPlanetTexture(THREE) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  const bands = [
    '#1e1b4b', '#312e81', '#4338ca', '#0ea5e9', '#38bdf8',
    '#6366f1', '#1e1b4b', '#818cf8', '#38bdf8', '#312e81', '#0f172a'
  ];
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  bands.forEach((col, i) => grad.addColorStop(i / (bands.length - 1), col));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Luminous atmospheric storm swirls
  ctx.fillStyle = 'rgba(224, 242, 254, 0.22)';
  ctx.beginPath();
  ctx.ellipse(190, 118, 66, 18, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
  ctx.beginPath();
  ctx.ellipse(360, 152, 48, 12, 0.08, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLavaRiverTexture(THREE) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rng = mulberry32(9911);

  // Deep crimson-orange molten magma base
  ctx.fillStyle = '#9a1c0a';
  ctx.fillRect(0, 0, 512, 512);

  // Flowing glowing molten orange & white-yellow magma rivers
  for (let i = 0; i < 24; i++) {
    const y0 = (i / 24) * 512;
    const g = ctx.createLinearGradient(0, y0 - 24, 0, y0 + 24);
    g.addColorStop(0, 'rgba(154, 28, 10, 0)');
    g.addColorStop(0.5, i % 3 === 0 ? 'rgba(254, 240, 138, 0.78)' : 'rgba(249, 115, 22, 0.85)');
    g.addColorStop(1, 'rgba(154, 28, 10, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 18 + (i % 3) * 10;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      const yy = y0 + Math.sin((x / 512) * Math.PI * 2 + i * 0.7) * 18;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Dark cooled volcanic crust rafts floating in magma
  for (let i = 0; i < 42; i++) {
    const rx = rng() * 512;
    const ry = rng() * 512;
    const rw = 18 + rng() * 44;
    const rh = 10 + rng() * 24;
    ctx.fillStyle = 'rgba(28, 18, 14, 0.78)';
    ctx.beginPath();
    ctx.ellipse(rx, ry, rw, rh, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Bright magma hot-spot bubbles
  for (let i = 0; i < 28; i++) {
    const bx = rng() * 512;
    const by = rng() * 512;
    const br = 8 + rng() * 22;
    const bg = ctx.createRadialGradient(bx, by, 1, bx, by, br);
    bg.addColorStop(0, '#fef9c3');
    bg.addColorStop(0.45, '#fb923c');
    bg.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function makeHazardStripeTexture(THREE) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#facc15';
  for (let i = -64; i < 320; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 22, 0);
    ctx.lineTo(i - 6, 64);
    ctx.lineTo(i - 28, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

// =========================================================================
// 3D NON-COLLIDING ATMOSPHERIC ARENA DECOR BUILDER
// Adds rich landmarks for 'lava' (Magma Bunker), 'dojo', 'harbor', and 'space' themes.
// Returns an array of optional animation descriptors compatible with Scene3D.
// =========================================================================
export function buildArenaDecor(THREE, stage, envGroup, stageGroup) {
  const animated = [];
  if (!THREE || !stage || !envGroup) return animated;
  const targetStageGroup = stageGroup || envGroup;
  const theme = stage.theme;

  // -----------------------------------------------------------------------
  // 0. MAGMA BUNKER — Armored Industrial Bunker, Steel Catwalks, Hazard Pillars & Molten Lava River
  // -----------------------------------------------------------------------
  if (theme === 'lava') {
    const steelDark = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.48, metalness: 0.68 });
    const steelMid = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.42, metalness: 0.58 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.78, metalness: 0.18 });
    const rustIron = new THREE.MeshStandardMaterial({ color: 0x3f2e28, roughness: 0.65, metalness: 0.55 });
    const basaltMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.92, flatShading: true });
    const hazardTex = makeHazardStripeTexture(THREE);
    const hazardMat = new THREE.MeshStandardMaterial({
      map: hazardTex || null,
      color: hazardTex ? 0xffffff : 0xfacc15,
      roughness: 0.45,
      metalness: 0.25
    });
    const magmaGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.78, 0.14) });
    const amberBeaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.45, 0.18) });
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    });

    // 1. GLOWING FLOWING MOLTEN LAVA RIVER BENEATH THE BUNKER
    const lavaTex = makeLavaRiverTexture(THREE);
    const lavaMat = new THREE.MeshBasicMaterial({
      map: lavaTex || null,
      color: lavaTex ? 0xffffff : 0xea580c
    });
    const lavaPlane = new THREE.Mesh(new THREE.PlaneGeometry(2800, 2800), lavaMat);
    lavaPlane.rotation.x = -Math.PI / 2;
    lavaPlane.position.y = -205;
    envGroup.add(lavaPlane);
    if (lavaTex) {
      animated.push({ type: 'uvScroll', tex: lavaTex, sx: 0.045, sy: 0.022 });
    }

    // Glowing magma river surface light-glow channels beneath the two side chasms!
    const chasmGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    for (const cx of [-250, 250]) {
      const riverGlow = new THREE.Mesh(new THREE.PlaneGeometry(115, 760), chasmGlowMat);
      riverGlow.rotation.x = -Math.PI / 2;
      riverGlow.position.set(cx, -198, 0);
      envGroup.add(riverGlow);
      animated.push({ type: 'pulse', mesh: riverGlow, phase: cx * 0.01 });
    }

    // 2. INDUSTRIAL STEEL I-BEAM SUPPORT TRUSSES DESCENDING INTO THE LAVA
    const supportCoords = [
      [-210, -210], [210, -210], [-210, 210], [210, 210],
      [-460, -135], [-290, -135], [-460, 135], [-290, 135],
      [290, -135], [460, -135], [290, 135], [460, 135]
    ];
    for (const [sx, sz] of supportCoords) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(20, 175, 20), steelDark);
      leg.position.set(sx, -128, sz);
      const collar = new THREE.Mesh(new THREE.BoxGeometry(26, 16, 26), hazardMat);
      collar.position.set(sx, -56, sz);
      const magmaRing = new THREE.Mesh(new THREE.TorusGeometry(18, 3.2, 6, 16), magmaGlow);
      magmaRing.rotation.x = Math.PI / 2;
      magmaRing.position.set(sx, -198, sz);
      targetStageGroup.add(leg, collar, magmaRing);
    }

    // Heavy horizontal steel under-truss girders visually linking the islands BELOW deck (y = -34, zero collision change!)
    for (const gx of [-250, 250]) {
      for (const gz of [-95, 95]) {
        const girder = new THREE.Mesh(new THREE.BoxGeometry(118, 12, 16), rustIron);
        girder.position.set(gx, -36, gz);
        targetStageGroup.add(girder);
      }
      // Industrial steam pipe spanning under the chasm
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 120, 10), steelMid);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(gx, -46, 0);
      targetStageGroup.add(pipe);
    }

    // 3. ARMORED INDUSTRIAL BUNKER COMMAND FORTRESS BEHIND NORTH DECK (z = -286, outside playable slab!)
    const bunker = new THREE.Group();
    bunker.position.set(0, 0, -286);

    const bBase = new THREE.Mesh(new THREE.BoxGeometry(270, 96, 98), concreteMat);
    bBase.position.set(0, 48, 0);
    const bTop = new THREE.Mesh(new THREE.BoxGeometry(210, 68, 86), steelMid);
    bTop.position.set(0, 124, -4);
    const bRoofTrim = new THREE.Mesh(new THREE.BoxGeometry(224, 12, 96), steelDark);
    bRoofTrim.position.set(0, 160, -4);
    const bHazardBand = new THREE.Mesh(new THREE.BoxGeometry(274, 14, 102), hazardMat);
    bHazardBand.position.set(0, 92, 0);

    // Armored Blast Door facing arena
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(74, 62, 12), steelDark);
    doorFrame.position.set(0, 38, 48);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(58, 50, 14), steelMid);
    doorLeaf.position.set(0, 38, 49);
    const doorLight = new THREE.Mesh(new THREE.BoxGeometry(44, 6, 16), amberBeaconMat);
    doorLight.position.set(0, 74, 49);

    // Upper Bunker Blast Windows (glowing amber control room slits!)
    for (const wx of [-48, 0, 48]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(30, 14, 10), amberBeaconMat);
      win.position.set(wx, 128, 38);
      bunker.add(win);
    }

    // Twin Industrial Roof Exhaust Vents + Pulsing Amber Warning Beacons + Radar Dish
    for (const sx of [-88, 88]) {
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(16, 18, 22, 12), steelDark);
      vent.rotation.z = Math.PI / 2;
      vent.position.set(sx * 1.28, 124, 4);
      const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(8, 11, 10, 10), steelDark);
      beaconBase.position.set(sx, 170, 26);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(9, 10, 8), amberBeaconMat);
      beacon.position.set(sx, 180, 26);
      bunker.add(vent, beaconBase, beacon);
      animated.push({ type: 'pulse', mesh: beacon, phase: sx });

      // Animated rising bunker exhaust steam puff
      const steam = new THREE.Mesh(new THREE.SphereGeometry(18, 10, 8), steamMat);
      steam.position.set(sx * 1.55, 134, 4);
      bunker.add(steam);
      animated.push({ type: 'bob', mesh: steam, baseY: 134, amp: 14, speed: 2.2, phase: sx });
    }

    // Spinning Bunker Roof Radar Dish
    const dishGroup = new THREE.Group();
    dishGroup.position.set(0, 178, -6);
    const dishStem = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 24, 8), steelDark);
    const dishBowl = new THREE.Mesh(new THREE.ConeGeometry(24, 12, 12, 1, true), steelMid);
    dishBowl.rotation.x = Math.PI * 0.72;
    dishBowl.position.set(0, 16, 6);
    dishGroup.add(dishStem, dishBowl);
    bunker.add(dishGroup);
    animated.push({ type: 'spinY', mesh: dishGroup, speed: 0.9 });

    bunker.add(bBase, bTop, bRoofTrim, bHazardBand, doorFrame, doorLeaf, doorLight);
    targetStageGroup.add(bunker);

    // 4. INDUSTRIAL STEEL CATWALK SAFETY RAILS ALONG BACK EDGES OF SIDE ISLANDS (non-colliding!)
    for (const side of [-1, 1]) {
      const rx = side * 375;
      const rz = -181;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(246, 5, 5), steelMid);
      topBar.position.set(rx, 24, rz);
      const midBar = new THREE.Mesh(new THREE.BoxGeometry(246, 4, 4), hazardMat);
      midBar.position.set(rx, 13, rz);
      targetStageGroup.add(topBar, midBar);
      for (let px = rx - 115; px <= rx + 115; px += 57.5) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(6, 26, 6), steelDark);
        post.position.set(px, 13, rz);
        targetStageGroup.add(post);
      }
      // Corner industrial heat radiator lamps on outer flanks
      const lampPost = new THREE.Mesh(new THREE.BoxGeometry(14, 46, 14), steelDark);
      lampPost.position.set(side * 498, 22, -162);
      const lampCore = new THREE.Mesh(new THREE.BoxGeometry(10, 14, 16), amberBeaconMat);
      lampCore.position.set(side * 498, 38, -162);
      targetStageGroup.add(lampPost, lampCore);
      animated.push({ type: 'pulse', mesh: lampCore, phase: side * 2.1 });
    }

    // 5. OVERHEAD INDUSTRIAL GANTRY CRANE BEAMS & GIANT HANGING CHAINS + VOLCANIC LAVA WATERFALLS
    const gantryBeam = new THREE.Mesh(new THREE.BoxGeometry(1180, 22, 24), rustIron);
    gantryBeam.position.set(0, 310, -450);
    const gantryHazard = new THREE.Mesh(new THREE.BoxGeometry(1180, 10, 26), hazardMat);
    gantryHazard.position.set(0, 296, -450);
    envGroup.add(gantryBeam, gantryHazard);

    for (const gx of [-520, 520]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(34, 540, 34), rustIron);
      col.position.set(gx, 55, -450);
      envGroup.add(col);
    }

    // Giant hanging industrial iron chains flanking background
    for (const [cx, cz] of [[-380, -445], [380, -445], [-610, -180], [610, -180]]) {
      const chainGrp = new THREE.Group();
      chainGrp.position.set(cx, 295, cz);
      for (let k = 0; k < 9; k++) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(10, 3.0, 6, 12), steelDark);
        link.position.y = -k * 18;
        link.rotation.y = (k % 2) * (Math.PI / 2);
        chainGrp.add(link);
      }
      envGroup.add(chainGrp);
      animated.push({ type: 'banner', mesh: chainGrp, phase: cx * 0.01 });
    }

    // Jagged Volcanic Basalt Spires & Twin Molten Lava Waterfalls in distant cavern
    const spireAngles = [-2.55, -2.15, -1.6, -1.05, -0.58, 0.52, 2.62];
    for (let i = 0; i < spireAngles.length; i++) {
      const a = spireAngles[i];
      const r = 640 + (i % 3) * 95;
      const sh = 260 + (i % 3) * 105;
      const sg = new THREE.Group();
      const spire = new THREE.Mesh(new THREE.ConeGeometry(52 + (i % 2) * 20, sh, 6), basaltMat);
      spire.position.y = sh * 0.5 - 205;
      spire.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
      const baseRing = new THREE.Mesh(new THREE.TorusGeometry(58 + (i % 2) * 18, 6.0, 8, 20), magmaGlow);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = -197;
      sg.add(spire, baseRing);
      sg.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      envGroup.add(sg);
    }

    // Twin Molten Lava Waterfalls pouring into the lava river from high cliffs
    const wfMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.1, 0.88, 0.18),
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide
    });
    for (const wx of [-460, 460]) {
      const wf = new THREE.Mesh(new THREE.PlaneGeometry(58, 340), wfMat);
      wf.position.set(wx, -35, -720);
      wf.rotation.y = wx < 0 ? 0.25 : -0.25;
      const splash = new THREE.Mesh(new THREE.TorusGeometry(42, 8, 8, 20), magmaGlow);
      splash.rotation.x = Math.PI / 2;
      splash.position.set(wx, -198, -715);
      envGroup.add(wf, splash);
      animated.push({ type: 'pulse', mesh: splash, phase: wx * 0.01 });
    }
  }

  // -----------------------------------------------------------------------
  // 1. SAKURA DOJO — Sunset Mountain Sky, Torii Arch, Sakura Trees & Petals
  // -----------------------------------------------------------------------
  else if (theme === 'dojo') {
    const rng = mulberry32(1404);

    // Huge Glowing Crimson-Gold Setting Sun behind North Horizon
    const sunsetSun = new THREE.Mesh(
      new THREE.SphereGeometry(92, 20, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.1, 0.85, 0.35), fog: false })
    );
    sunsetSun.position.set(-140, 210, -1080);
    envGroup.add(sunsetSun);

    // Distant Layered Sunset Mountains + Snow-Capped Mt. Fuji Landmark
    const mtnFarMat = new THREE.MeshStandardMaterial({ color: 0x3b1d4a, roughness: 0.92, flatShading: true });
    const mtnNearMat = new THREE.MeshStandardMaterial({ color: 0x581c4f, roughness: 0.88, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xfff1f2, roughness: 0.55, flatShading: true });

    // Iconic Fuji Peak directly north-right
    const fuji = new THREE.Group();
    const fujiBody = new THREE.Mesh(new THREE.ConeGeometry(340, 420, 9), mtnFarMat);
    fujiBody.position.y = 40;
    const fujiSnow = new THREE.Mesh(new THREE.ConeGeometry(118, 146, 9), snowMat);
    fujiSnow.position.y = 178;
    fuji.add(fujiBody, fujiSnow);
    fuji.position.set(220, -120, -1120);
    envGroup.add(fuji);

    // Horizon Mountain Ring (keeping south clear for camera)
    const mtnAngles = [-2.75, -2.35, -1.95, -1.55, -1.1, -0.7, -0.35, 0.25, 2.85];
    mtnAngles.forEach((a, i) => {
      const r = 1040 + (i % 3) * 120;
      const h = 230 + (i % 4) * 75;
      const w = 190 + (i % 3) * 55;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(w, h, 7), i % 2 === 0 ? mtnNearMat : mtnFarMat);
      peak.position.set(Math.cos(a) * r, h * 0.35 - 190, Math.sin(a) * r);
      envGroup.add(peak);
    });

    // LANDMARK 1: Grand Crimson Japanese Torii Gate Archway behind North Edge
    const vermilion = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.12 });
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.72 });
    const lanternGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.35, 0.55) });

    const torii = new THREE.Group();
    torii.position.set(0, 0, -372);
    for (const sx of [-155, 155]) {
      const stoneBase = new THREE.Mesh(new THREE.CylinderGeometry(20, 25, 34, 10), darkWood);
      stoneBase.position.set(sx, 14, 0);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 16, 250, 14), vermilion);
      col.position.set(sx, 142, 0);
      col.rotation.z = sx < 0 ? -0.045 : 0.045;
      torii.add(stoneBase, col);
    }
    // Lower tie beam (nuki) & Upper curved beam (kasagi) + dark roof cap
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(380, 18, 22), vermilion);
    nuki.position.set(0, 212, 0);
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(430, 24, 34), vermilion);
    kasagi.position.set(0, 258, 0);
    const kasagiCap = new THREE.Mesh(new THREE.BoxGeometry(444, 12, 40), darkWood);
    kasagiCap.position.set(0, 274, 0);
    // Upturned end wings on Torii top
    for (const sx of [-216, 216]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(42, 14, 38), darkWood);
      wing.position.set(sx, 281, 0);
      wing.rotation.z = sx < 0 ? -0.34 : 0.34;
      torii.add(wing);
    }
    // Center shrine plaque (gaku)
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(36, 44, 16), darkWood);
    plaque.position.set(0, 236, 4);
    const plaqueGold = new THREE.Mesh(new THREE.BoxGeometry(24, 32, 18), goldMat);
    plaqueGold.position.set(0, 236, 4);
    torii.add(nuki, kasagi, kasagiCap, plaque, plaqueGold);

    // Hanging glowing shrine lanterns under Torii beam
    for (const lx of [-95, 95]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 22, 6), darkWood);
      cord.position.set(lx, 195, 0);
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(15, 12, 10), lanternGlow);
      lantern.scale.set(0.88, 1.28, 0.88);
      lantern.position.set(lx, 172, 0);
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(11, 13, 6, 10), darkWood);
      capTop.position.set(lx, 188, 0);
      const capBot = new THREE.Mesh(new THREE.CylinderGeometry(11, 9, 5, 10), darkWood);
      capBot.position.set(lx, 154, 0);
      torii.add(cord, lantern, capTop, capBot);
      animated.push({ type: 'bob', mesh: lantern, baseY: 172, amp: 2.5, speed: 2.1, phase: lx });
    }
    envGroup.add(torii);

    // LANDMARK 2: 4 Blooming 3D Sakura Cherry Blossom Trees perched around outer corners
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
    const petalMats = [
      new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.65 }),
      new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.65 }),
      new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.6 })
    ];
    const isletStone = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.88 });
    const isletMoss = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });

    const treeCoords = [
      { x: -510, y: -6, z: -260, s: 1.15 },
      { x: 510, y: -6, z: -260, s: 1.15 },
      { x: -535, y: -18, z: 135, s: 0.95 },
      { x: 535, y: -18, z: 135, s: 0.95 }
    ];
    treeCoords.forEach((tc, ti) => {
      const tg = new THREE.Group();
      // Floating garden stone mound
      const rock = new THREE.Mesh(new THREE.ConeGeometry(62, 84, 7), isletStone);
      rock.rotation.x = Math.PI;
      rock.position.y = -48;
      const grass = new THREE.Mesh(new THREE.CylinderGeometry(62, 56, 14, 7), isletMoss);
      grass.position.y = -4;
      tg.add(rock, grass);

      // Leaning cedar trunk & branches
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(10, 18, 128, 10), trunkMat);
      trunk.position.set(0, 62, 0);
      trunk.rotation.z = tc.x < 0 ? -0.14 : 0.14;
      tg.add(trunk);

      const branchOffsets = [
        { x: 0, y: 138, z: 0, r: 52 },
        { x: -38, y: 122, z: 18, r: 42 },
        { x: 40, y: 126, z: -14, r: 44 },
        { x: 14, y: 158, z: 22, r: 38 },
        { x: -22, y: 152, z: -26, r: 36 }
      ];
      branchOffsets.forEach((bo, bi) => {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(bo.r, 1), petalMats[(ti + bi) % petalMats.length]);
        puff.position.set(bo.x + (tc.x < 0 ? 12 : -12), bo.y, bo.z);
        puff.scale.set(1.22, 0.78, 1.15);
        tg.add(puff);
      });

      tg.position.set(tc.x, tc.y, tc.z);
      tg.scale.setScalar(tc.s);
      envGroup.add(tg);
      animated.push({ type: 'bob', mesh: tg, baseY: tc.y, amp: 5, speed: 1.0, phase: ti * 1.4 });
    });

    // Decorative Crimson Torii Top Beams atop the 4 Arena Corner Pillars (non-colliding!)
    for (const p of stage.platforms) {
      if (!p.isPillar) continue;
      const pg = new THREE.Group();
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(p.w * 0.44, p.w * 0.46, p.h - 14, 14), vermilion);
      collar.position.set(p.x, p.y - p.h * 0.5, p.z);
      const miniBar = new THREE.Mesh(new THREE.BoxGeometry(p.w + 26, 8, 16), vermilion);
      miniBar.position.set(p.x, p.y + 4, p.z);
      const miniCap = new THREE.Mesh(new THREE.BoxGeometry(p.w + 32, 6, 20), darkWood);
      miniCap.position.set(p.x, p.y + 10, p.z);
      pg.add(collar, miniBar, miniCap);
      targetStageGroup.add(pg);
    }

    // Floating Drifting Pink Sakura Petals across the arena sky
    const petalGeo = new THREE.PlaneGeometry(11, 7);
    const petalDriftMat = new THREE.MeshBasicMaterial({
      color: 0xfbcfe8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9
    });
    for (let i = 0; i < 64; i++) {
      const pm = new THREE.Mesh(petalGeo, petalDriftMat);
      const py = 35 + rng() * 230;
      pm.position.set((rng() - 0.5) * 1150, py, (rng() - 0.5) * 900);
      pm.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      envGroup.add(pm);
      animated.push({
        type: 'bob',
        mesh: pm,
        baseY: py,
        amp: 12 + rng() * 14,
        speed: 1.1 + rng() * 1.3,
        phase: rng() * Math.PI * 2
      });
    }
  }

  // -----------------------------------------------------------------------
  // 2. PIRATE SHIP DECK — Sparkling Tropical Ocean, Railings, Masts & Sails
  // -----------------------------------------------------------------------
  else if (theme === 'harbor') {
    const rng = mulberry32(1505);

    // Bright Tropical Sun Orb
    const tropSun = new THREE.Mesh(
      new THREE.SphereGeometry(68, 18, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.55, 0.85), fog: false })
    );
    tropSun.position.set(360, 410, -820);
    envGroup.add(tropSun);

    // LANDMARK 1: Sparkling Tropical Ocean Plane below the Ship
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.25
    });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(3400, 3400), oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -142;
    envGroup.add(ocean);

    // Shimmering Sea Foam Wake Rings & Sunlit Ocean Sparkle Strips around Galleon Hull
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide
    });
    for (let i = 0; i < 3; i++) {
      const wake = new THREE.Mesh(new THREE.RingGeometry(460 + i * 52, 474 + i * 52, 40), foamMat);
      wake.rotation.x = -Math.PI / 2;
      wake.scale.set(1.25, 0.72, 1);
      wake.position.y = -139 + i * 0.5;
      envGroup.add(wake);
      animated.push({ type: 'pulse', mesh: wake, phase: i * 1.9 });
    }

    // Distant Tropical Volcanic Palm Islands on the Ocean Horizon
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.85 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9, flatShading: true });
    const islandSpecs = [
      { x: -780, z: -690, s: 1.3 },
      { x: 820, z: -640, s: 1.45 },
      { x: 110, z: -960, s: 1.1 }
    ];
    for (const isl of islandSpecs) {
      const ig = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(110, 155, 38, 10), sandMat);
      base.position.y = -130;
      const hill = new THREE.Mesh(new THREE.ConeGeometry(88, 145, 7), rockMat);
      hill.position.set(15, -52, -10);
      const foliage = new THREE.Mesh(new THREE.SphereGeometry(52, 10, 8), palmLeafMat);
      foliage.scale.set(1.5, 0.55, 1.3);
      foliage.position.set(-36, -98, 22);
      ig.add(base, hill, foliage);
      ig.position.set(isl.x, 0, isl.z);
      ig.scale.setScalar(isl.s);
      envGroup.add(ig);
    }

    // LANDMARK 2: Pirate Galleon Hull Trim, Bowsprit, Stern Cabin, Railings & Cannons
    const oakDark = new THREE.MeshStandardMaterial({ color: 0x5c260d, roughness: 0.72 });
    const oakWarm = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.62 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.75 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.75 });
    const cabinGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.45, 0.45) });

    // Sweeping Ship Hull Side Flanks below the deck (visual hull silhouette)
    const hullBelly = new THREE.Mesh(new THREE.BoxGeometry(910, 82, 540), oakDark);
    hullBelly.position.set(0, -86, 0);
    targetStageGroup.add(hullBelly);

    // Ornate North Railings (Bulwark along back edge z = -286, with open midship Ring-Out gap!)
    for (const seg of [
      { x: -330, w: 250 },
      { x: 330, w: 250 }
    ]) {
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(seg.w, 10, 12), oakWarm);
      topRail.position.set(seg.x, 28, -286);
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(seg.w, 6, 8), brassMat);
      midRail.position.set(seg.x, 14, -286);
      targetStageGroup.add(topRail, midRail);
      for (let px = seg.x - seg.w * 0.45; px <= seg.x + seg.w * 0.45; px += 48) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(8, 30, 10), oakDark);
        post.position.set(px, 14, -286);
        targetStageGroup.add(post);
      }
    }

    // Broadside Iron Cannons perched outside the north rail
    for (const cx of [-345, -245, 245, 345]) {
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 10.5, 36, 12), ironMat);
      cannon.rotation.x = Math.PI / 2;
      cannon.position.set(cx, 12, -296);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(9, 2.2, 8, 16), brassMat);
      ring.position.set(cx, 12, -310);
      targetStageGroup.add(cannon, ring);
    }

    // Bowsprit Spar & Golden Figurehead jutting off the Western Bow (x < -465)
    const bowGroup = new THREE.Group();
    bowGroup.position.set(-462, 12, 0);
    const bowProw = new THREE.Mesh(new THREE.ConeGeometry(165, 170, 4), oakDark);
    bowProw.rotation.z = Math.PI / 2;
    bowProw.rotation.x = Math.PI / 4;
    bowProw.scale.set(0.55, 1, 1.35);
    bowProw.position.set(-54, -44, 0);
    const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 13, 210, 10), oakWarm);
    bowsprit.rotation.z = Math.PI / 2 + 0.24;
    bowsprit.position.set(-105, 42, 0);
    const figurehead = new THREE.Mesh(new THREE.OctahedronGeometry(22, 0), brassMat);
    figurehead.position.set(-108, -2, 0);
    bowGroup.add(bowProw, bowsprit, figurehead);
    targetStageGroup.add(bowGroup);

    // Stern Captain's Cabin Backboard, Lanterns & Ship Steering Wheel at Eastern Stern (x = 468)
    const sternGroup = new THREE.Group();
    sternGroup.position.set(468, 48, 0);
    const sternWall = new THREE.Mesh(new THREE.BoxGeometry(16, 62, 440), oakDark);
    sternWall.position.set(0, 26, 0);
    const sternTrim = new THREE.Mesh(new THREE.BoxGeometry(22, 10, 452), brassMat);
    sternTrim.position.set(0, 58, 0);
    sternGroup.add(sternWall, sternTrim);

    // Glowing Stern Lantern Windows along outer stern
    for (const wz of [-130, -45, 45, 130]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(20, 26, 38), cabinGlow);
      win.position.set(2, -18, wz);
      sternGroup.add(win);
    }
    // Twin Tall Brass Stern Lanterns
    for (const lz of [-185, 185]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.5, 46, 8), ironMat);
      post.position.set(0, 82, lz);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(11, 10, 8), cabinGlow);
      lamp.position.set(0, 108, lz);
      sternGroup.add(post, lamp);
    }
    // Captain's Helm Steering Wheel (non-colliding, nestled right at stern rail)
    const wheel = new THREE.Group();
    wheel.position.set(-16, 26, 0);
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(22, 3.2, 8, 20), oakWarm);
    wheelRim.rotation.y = Math.PI / 2;
    wheel.add(wheelRim);
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 54, 6), brassMat);
      spoke.rotation.x = (s * Math.PI) / 4;
      wheel.add(spoke);
    }
    sternGroup.add(wheel);
    targetStageGroup.add(sternGroup);

    // LANDMARK 3: Towering Ship Masts, Crow's Nests & Billowing Pirate Sail Banners
    const sailTex = makePirateSailTexture(THREE);
    const sailMat = new THREE.MeshStandardMaterial({
      map: sailTex || null,
      color: sailTex ? 0xffffff : 0xfef3c7,
      roughness: 0.72,
      side: THREE.DoubleSide
    });
    const pennantMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });

    // Extend tall upper masts high above the 2 sturdy midship mast pillars (y >= 78 so zero fight obstruction!)
    for (const mx of [-115, 115]) {
      const mastGrp = new THREE.Group();
      mastGrp.position.set(mx, 78, 0);

      // Tapered upper timber mast pole
      const upperMast = new THREE.Mesh(new THREE.CylinderGeometry(8, 15, 225, 12), oakWarm);
      upperMast.position.y = 112;
      // Crow's nest lookout basket high above camera fighter plane
      const nest = new THREE.Mesh(new THREE.CylinderGeometry(28, 20, 20, 12), oakDark);
      nest.position.y = 148;
      const nestRim = new THREE.Mesh(new THREE.TorusGeometry(28, 3, 8, 18), brassMat);
      nestRim.rotation.x = Math.PI / 2;
      nestRim.position.y = 158;
      // Horizontal yardarm spar
      const yard = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 148, 10), oakDark);
      yard.rotation.z = Math.PI / 2;
      yard.position.y = 132;
      // Compact furled canvas sail rolled neatly under yardarm (keeps deck visibility 100% clear!)
      const furled = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 134, 10), sailMat);
      furled.rotation.z = Math.PI / 2;
      furled.position.set(0, 122, -6);
      // Fluttering crimson pirate pennant at masthead
      const pennant = new THREE.Mesh(new THREE.ConeGeometry(12, 48, 3), pennantMat);
      pennant.rotation.z = -Math.PI / 2;
      pennant.position.set(26, 218, 0);

      mastGrp.add(upperMast, nest, nestRim, yard, furled, pennant);
      targetStageGroup.add(mastGrp);
      animated.push({ type: 'bob', mesh: pennant, baseY: 218, amp: 3, speed: 3.4, phase: mx });
    }

    // Heroic Billowing Jolly Roger Main Sail Banner framing the Back (North) Horizon!
    const bannerRig = new THREE.Group();
    bannerRig.position.set(0, 155, -328);
    const backSpar = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 270, 10), oakDark);
    backSpar.rotation.z = Math.PI / 2;
    backSpar.position.y = 95;
    const sailPlane = new THREE.Mesh(new THREE.PlaneGeometry(235, 185, 8, 6), sailMat);
    // Gentle wind-filled sail billow curve
    const pos = sailPlane.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const billow = Math.cos((vx / 235) * Math.PI) * Math.cos((vy / 185) * Math.PI) * 26;
      pos.setZ(i, billow);
    }
    sailPlane.geometry.computeVertexNormals();
    bannerRig.add(backSpar, sailPlane);
    envGroup.add(bannerRig);
    animated.push({ type: 'bob', mesh: bannerRig, baseY: 155, amp: 4, speed: 1.5, phase: 0.4 });

    // Fluffy Sea Clouds drifting across the tropical sky
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 8; i++) {
      const cg = new THREE.Group();
      for (let k = 0; k < 3; k++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(30 + (k === 1 ? 15 : 0), 10, 8), cloudMat);
        puff.position.set((k - 1) * 28, k === 1 ? 10 : 0, (k % 2) * 8);
        puff.scale.set(1.45, 0.62, 1.0);
        cg.add(puff);
      }
      const cy = 110 + (i % 3) * 85;
      cg.position.set(-760 + i * 215, cy, -620 - (i % 3) * 140);
      envGroup.add(cg);
      animated.push({ type: 'bob', mesh: cg, baseY: cy, amp: 6, speed: 0.8 + (i % 3) * 0.25, phase: rng() * 6 });
    }
  }

  // -----------------------------------------------------------------------
  // 3. ORBITAL STATION — Starfield, Glowing Ringed Planet & Energy Pylons
  // -----------------------------------------------------------------------
  else if (theme === 'space') {
    const rng = mulberry32(1606);

    // LANDMARK 1: 3D Multi-Color Starfield (540 stars across deep space dome)
    const starCount = 540;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starPalette = [
      new THREE.Color(1.4, 1.4, 1.6),
      new THREE.Color(0.5, 1.5, 2.0),
      new THREE.Color(1.7, 1.5, 0.8),
      new THREE.Color(1.2, 0.8, 1.9)
    ];
    for (let i = 0; i < starCount; i++) {
      const u = rng();
      const v = rng();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = 1080 + rng() * 540;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const col = starPalette[i % starPalette.length];
      starColors[i * 3] = col.r;
      starColors[i * 3 + 1] = col.g;
      starColors[i * 3 + 2] = col.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ size: 6.5, vertexColors: true, transparent: true, opacity: 0.95, fog: false })
    );
    envGroup.add(starField);

    // LANDMARK 2: Giant Glowing Ringed Planet + Orbiting Moon in Deep Space Vista
    const planetGroup = new THREE.Group();
    planetGroup.position.set(420, 235, -1040);

    const planetTex = makeGasPlanetTexture(THREE);
    const planetBody = new THREE.Mesh(
      new THREE.SphereGeometry(195, 32, 24),
      new THREE.MeshStandardMaterial({
        map: planetTex || null,
        color: planetTex ? 0xffffff : 0x4f46e5,
        emissive: 0x312e81,
        emissiveIntensity: 0.45,
        roughness: 0.55,
        fog: false
      })
    );
    // Atmospheric Rim Halo
    const atmoHalo = new THREE.Mesh(
      new THREE.SphereGeometry(208, 28, 20),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.16,
        side: THREE.BackSide,
        fog: false
      })
    );
    // Glowing Double Planetary Rings
    const ringOuter = new THREE.Mesh(
      new THREE.RingGeometry(248, 355, 64),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.75, 1.15, 1.85),
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
        fog: false
      })
    );
    ringOuter.rotation.x = Math.PI * 0.41;
    ringOuter.rotation.y = 0.24;

    const ringInner = new THREE.Mesh(
      new THREE.TorusGeometry(278, 5, 10, 64),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.75, 2.2), fog: false })
    );
    ringInner.rotation.x = Math.PI * 0.41;
    ringInner.rotation.y = 0.24;

    planetGroup.add(planetBody, atmoHalo, ringOuter, ringInner);
    envGroup.add(planetGroup);
    animated.push({ type: 'spinY', mesh: planetBody, speed: 0.08 });

    // Orbiting Cratered Moon off North-West Vista
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(52, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85, fog: false })
    );
    moon.position.set(-480, 290, -960);
    envGroup.add(moon);
    animated.push({ type: 'bob', mesh: moon, baseY: 290, amp: 10, speed: 0.6, phase: 1.1 });

    // LANDMARK 3: Hovering Holographic Plasma Core above Central Raised Reactor Deck
    const cyanGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.75, 2.3) });
    const indigoGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.75, 2.2) });
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, 142, -145);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(22, 0), cyanGlow);
    const gyro1 = new THREE.Mesh(new THREE.TorusGeometry(42, 3.2, 8, 30), indigoGlow);
    const gyro2 = new THREE.Mesh(new THREE.TorusGeometry(32, 2.6, 8, 28), cyanGlow);
    gyro2.rotation.x = Math.PI / 2;
    coreGroup.add(crystal, gyro1, gyro2);
    targetStageGroup.add(coreGroup);
    animated.push({ type: 'bob', mesh: coreGroup, baseY: 142, amp: 7, speed: 1.8, phase: 0 });
    animated.push({ type: 'spinY', mesh: crystal, speed: 1.3 });
    animated.push({ type: 'spinZ', mesh: gyro1, speed: 0.9 });
    animated.push({ type: 'spinY', mesh: gyro2, speed: -1.1 });

    // Glowing Energy Pylon Coils & Floating Halo Rings atop the 4 Space Pylons
    const alloyMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.26 });
    for (const p of stage.platforms) {
      if (!p.isPillar) continue;
      const pg = new THREE.Group();
      pg.position.set(p.x, p.y, p.z);

      const emitter = new THREE.Mesh(new THREE.CylinderGeometry(11, 15, 22, 12), alloyMat);
      emitter.position.y = 11;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(11, 0), cyanGlow);
      orb.position.y = 34;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(20, 2.4, 8, 22), indigoGlow);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 26;

      pg.add(emitter, orb, halo);
      targetStageGroup.add(pg);
      animated.push({ type: 'spinY', mesh: orb, speed: 1.6 });
      animated.push({ type: 'pulse', mesh: halo, phase: p.x + p.z });
    }

    // Distant Floating Orbital Solar-Wing Satellites flanking the Station
    const solarMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x1e3a8a,
      emissiveIntensity: 0.55,
      metalness: 0.7,
      roughness: 0.25
    });
    const satCoords = [
      { x: -640, y: 45, z: -310, ry: 0.45 },
      { x: 640, y: 65, z: -310, ry: -0.45 },
      { x: -620, y: -35, z: 240, ry: 1.1 },
      { x: 620, y: -25, z: 240, ry: -1.1 }
    ];
    satCoords.forEach((sc, idx) => {
      const sg = new THREE.Group();
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 56, 12), alloyMat);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(110, 4, 38), solarMat);
      wingL.position.x = -72;
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(110, 4, 38), solarMat);
      wingR.position.x = 72;
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(6, 10, 8), cyanGlow);
      beacon.position.y = 34;
      sg.add(pod, wingL, wingR, beacon);
      sg.position.set(sc.x, sc.y, sc.z);
      sg.rotation.y = sc.ry;
      envGroup.add(sg);
      animated.push({ type: 'bob', mesh: sg, baseY: sc.y, amp: 9, speed: 0.9 + idx * 0.15, phase: idx * 1.7 });
    });

    // Under-Deck Ion Thruster Cones beneath the 4 Docking Wings
    const thrusterGlow = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.35, 1.5, 2.3),
      transparent: true,
      opacity: 0.72
    });
    for (const [tx, tz] of [
      [0, -350],
      [0, 350],
      [-350, 0],
      [350, 0]
    ]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(28, 62, 14), thrusterGlow);
      cone.rotation.x = Math.PI;
      cone.position.set(tx, -78, tz);
      targetStageGroup.add(cone);
      animated.push({ type: 'pulse', mesh: cone, phase: tx + tz });
    }
  }

  // Also mount sculpted Blender arena landmarks immediately if arena_props.glb is already loaded
  const propAnims = buildBlenderStageProps(THREE, stage, envGroup, targetStageGroup);
  if (propAnims.length) animated.push(...propAnims);

  return animated;
}

// =========================================================================
// SCULPTED BLENDER 4.0 ARENA LANDMARK REGISTRY (`/models/arena_props.glb`)
// =========================================================================
let BLENDER_ARENA_PROPS = null;
let BLENDER_PROP_TOON_GRAD = null;
let BLENDER_PROP_OUTLINE_MAT = null;

/**
 * Registers sculpted Blender arena landmark BufferGeometries loaded from `/models/arena_props.glb`
 * (`ColosseumPillar`, `ToriiGate`, `StoneLantern`, `MagmaTurbine`, `ShipCannon`, `SciFiPylon`, `CyberBillboard`).
 */
export function registerBlenderArenaProps(propGeoms, toonGradient = null, outlineMat = null) {
  if (!propGeoms || typeof propGeoms !== 'object') return;
  BLENDER_ARENA_PROPS = { ...(BLENDER_ARENA_PROPS || {}), ...propGeoms };
  if (toonGradient) BLENDER_PROP_TOON_GRAD = toonGradient;
  if (outlineMat) BLENDER_PROP_OUTLINE_MAT = outlineMat;
}

export function getBlenderArenaProps() {
  return BLENDER_ARENA_PROPS;
}

function _makeBlenderPropMesh(THREE, geomName, opts = {}) {
  const geo = BLENDER_ARENA_PROPS?.[geomName];
  if (!geo) return null;

  const hasVertexColors = Boolean(geo.attributes && geo.attributes.color);
  const metallic = Boolean(opts.metallic);
  const mat = metallic
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: hasVertexColors,
        metalness: opts.metalness ?? 0.58,
        roughness: opts.roughness ?? 0.28
      })
    : new THREE.MeshToonMaterial({
        color: 0xffffff,
        vertexColors: hasVertexColors,
        gradientMap: BLENDER_PROP_TOON_GRAD || null
      });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  // Bold comic ink BackSide outline matching fighter & weapon art style
  const outlineMat = BLENDER_PROP_OUTLINE_MAT || new THREE.MeshBasicMaterial({
    color: 0x090d1a,
    side: THREE.BackSide
  });
  const outline = new THREE.Mesh(geo, outlineMat);
  outline.scale.setScalar(opts.outlineScale ?? 1.032);
  outline.userData.isOutline = true;
  mesh.add(outline);
  return mesh;
}

/**
 * Builds & mounts sculpted Blender arena landmarks onto outer corners/background pedestals
 * for any of the 6 stages (never blocking combat paths!). Idempotent: replaces existing
 * `__blender_arena_props__` container on hot-load so props never duplicate.
 */
export function buildBlenderStageProps(THREE, stage, envGroup, stageGroup) {
  const animated = [];
  if (!THREE || !stage || !envGroup || !BLENDER_ARENA_PROPS) return animated;

  const containerName = '__blender_arena_props__';
  const prev = envGroup.getObjectByName(containerName);
  if (prev) envGroup.remove(prev);

  const root = new THREE.Group();
  root.name = containerName;
  root.userData.stageId = stage.id;

  const stageId = stage.id || '';
  const theme = stage.theme || '';

  const addPedestal = (x, topY, z, w, h, d, col = 0x334155, metalness = 0.35, roughness = 0.55) => {
    const ped = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: col, metalness, roughness })
    );
    ped.position.set(x, topY - h * 0.5, z);
    ped.castShadow = true;
    ped.receiveShadow = true;
    root.add(ped);
    return ped;
  };

  const placeProp = (geomName, x, y, z, scale = 1, ry = 0, opts = {}) => {
    const m = _makeBlenderPropMesh(THREE, geomName, opts);
    if (!m) return null;
    m.position.set(x, y, z);
    m.rotation.y = ry;
    if (typeof scale === 'number') m.scale.setScalar(scale);
    else if (Array.isArray(scale)) m.scale.set(scale[0], scale[1], scale[2]);
    root.add(m);
    return m;
  };

  if (stageId === 'colosseum' || theme === 'sky') {
    // 4 Grand Sculpted Colosseum Marble Columns on outer corner pedestals framing the arena
    const spots = [
      { x: -468, y: -6, z: -332, s: 2.35, ry: 0.35 },
      { x:  468, y: -6, z: -332, s: 2.35, ry: -0.35 },
      { x: -474, y: -12, z: 120, s: 2.05, ry: 0.2 },
      { x:  474, y: -12, z: 120, s: 2.05, ry: -0.2 }
    ];
    for (const sp of spots) {
      addPedestal(sp.x, sp.y, sp.z, 54, 48, 54, 0xe7dfd0, 0.14, 0.45);
      placeProp('ColosseumPillar', sp.x, sp.y, sp.z, sp.s, sp.ry, { metallic: false, outlineScale: 1.03 });
    }
  } else if (stageId === 'dojo' || theme === 'dojo') {
    // Heroic Sculpted Torii Gate framing the north mountain vista + 4 Sculpted Stone Lanterns on outer perimeter corners
    addPedestal(0, -4, -384, 240, 44, 52, 0x57534e, 0.12, 0.72);
    placeProp('ToriiGate', 0, -4, -384, 2.35, 0, { metallic: false, outlineScale: 1.025 });

    const lanternSpots = [
      { x: -458, y: -4, z: -318, ry: 0.42 },
      { x:  458, y: -4, z: -318, ry: -0.42 },
      { x: -458, y: -4, z:  280, ry: -0.35 },
      { x:  458, y: -4, z:  280, ry:  0.35 }
    ];
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.55, 0.45) });
    for (const sp of lanternSpots) {
      addPedestal(sp.x, sp.y, sp.z, 38, 40, 38, 0x6b7280, 0.1, 0.8);
      const ln = placeProp('StoneLantern', sp.x, sp.y, sp.z, 1.55, sp.ry, { metallic: false, outlineScale: 1.035 });
      if (ln) {
        const flame = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 6), glowMat);
        flame.position.set(0, 29.5, 0);
        ln.add(flame);
        animated.push({ type: 'pulse', mesh: flame, phase: sp.x * 0.02 + sp.z * 0.01 });
      }
    }
  } else if (stageId === 'magma' || theme === 'lava') {
    // 4 Sculpted Armored Magma Turbines flanking the volcanic bunker chasms on steel gantry pedestals
    const spots = [
      { x: -278, y: -8, z: -302, s: 2.25, ry: 0.35 },
      { x:  278, y: -8, z: -302, s: 2.25, ry: -0.35 },
      { x: -535, y: -12, z: -158, s: 2.05, ry: 0.75 },
      { x:  535, y: -12, z: -158, s: 2.05, ry: -0.75 }
    ];
    for (const sp of spots) {
      addPedestal(sp.x, sp.y, sp.z, 68, 92, 68, 0x27272a, 0.72, 0.38);
      const tb = placeProp('MagmaTurbine', sp.x, sp.y, sp.z, sp.s, sp.ry, { metallic: true, metalness: 0.65, roughness: 0.3, outlineScale: 1.03 });
      if (tb) {
        animated.push({ type: 'spinY', mesh: tb, speed: (sp.x < 0 ? 0.32 : -0.32) });
      }
    }
  } else if (stageId === 'harbor' || theme === 'harbor') {
    // 4 Sculpted Pirate Ship Cannons mounted on outer wooden gunwale sponsons pointing over the ocean
    const spots = [
      { x: -215, y: 0, z: -292, ry: Math.PI },
      { x:  175, y: 0, z: -292, ry: Math.PI },
      { x: -215, y: 0, z:  292, ry: 0 },
      { x:  175, y: 0, z:  292, ry: 0 }
    ];
    for (const sp of spots) {
      addPedestal(sp.x, sp.y, sp.z, 54, 42, 64, 0x7c2d12, 0.16, 0.72);
      placeProp('ShipCannon', sp.x, sp.y, sp.z, 1.48, sp.ry, { metallic: true, metalness: 0.62, roughness: 0.34, outlineScale: 1.035 });
    }
  } else if (stageId === 'station' || theme === 'space') {
    // 4 Sculpted Sci-Fi Energy Pylons mounted on outer diagonal orbital pods outside the cross-deck
    const spots = [
      { x: -365, y: -10, z: -365, ry:  Math.PI * 0.25 },
      { x:  365, y: -10, z: -365, ry: -Math.PI * 0.25 },
      { x: -365, y: -10, z:  365, ry:  Math.PI * 0.75 },
      { x:  365, y: -10, z:  365, ry: -Math.PI * 0.75 }
    ];
    for (const sp of spots) {
      addPedestal(sp.x, sp.y, sp.z, 62, 54, 62, 0x1e293b, 0.78, 0.26);
      placeProp('SciFiPylon', sp.x, sp.y, sp.z, 2.25, sp.ry, { metallic: true, metalness: 0.68, roughness: 0.24, outlineScale: 1.03 });
    }
  } else if (stageId === 'rooftop' || theme === 'cyber') {
    // 4 Sculpted Neon Cyber Billboards anchored on outer rooftop outrigger pylons
    const spots = [
      { x: -482, y: -8, z: -290, s: 2.25, ry:  0.48 },
      { x:  482, y: -8, z: -290, s: 2.25, ry: -0.48 },
      { x: -488, y: -10, z:  125, s: 1.95, ry:  1.18 },
      { x:  488, y: -10, z:  125, s: 1.95, ry: -1.18 }
    ];
    for (const sp of spots) {
      addPedestal(sp.x, sp.y, sp.z, 78, 64, 40, 0x0f172a, 0.72, 0.3);
      const bb = placeProp('CyberBillboard', sp.x, sp.y, sp.z, sp.s, sp.ry, { metallic: true, metalness: 0.56, roughness: 0.26, outlineScale: 1.03 });
      if (bb) {
        animated.push({ type: 'bob', mesh: bb, baseY: sp.y, amp: 3.5, speed: 1.4, phase: sp.x * 0.01 });
      }
    }
  }

  if (root.children.length > 0) {
    envGroup.add(root);
  }
  return animated;
}

