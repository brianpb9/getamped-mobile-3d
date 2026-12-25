/**
 * Brawl Amped: 3D Arena — Studio-Painted Combat Art & UI Icon Library
 * Full-bleed Wild Rift-grade painted WebP combat icons with instant crisp inline SVG
 * fallbacks (never blank), SVG Ranked Elo Tier crests, arena art helpers, and UI icons.
 */

const COMBAT_SVG = (body, cls = '') =>
  `<svg viewBox="0 0 48 48" class="tac-fallback-svg${cls ? ' ' + cls : ''}" fill="none" aria-hidden="true">${body}</svg>`;

/**
 * Crisp high-contrast inline SVG fallback art for every combat button state & weapon.
 * Rendered directly behind the full-bleed WebP art so buttons NEVER display a blank circle
 * during first-frame decode or if an image fails to load.
 */
const COMBAT_FALLBACK_SVGS = Object.freeze({
  punch: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#0f2942" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="2"/>',
      '<path d="M15 24v-6.5a2.8 2.8 0 0 1 5.6 0V21m0-4.5a2.8 2.8 0 0 1 5.6 0V21m0-3.5a2.8 2.8 0 0 1 5.6 0v6m0-2.5a2.8 2.8 0 0 1 5.2 1.2V28a10 10 0 0 1-10 10h-3a9.5 9.5 0 0 1-9.5-9.5V25.5A2.5 2.5 0 0 1 15 24z" fill="#38bdf8" fill-opacity="0.28" stroke="#bae6fd" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M10 14l4 2M36 12l-3 3M24 7v4" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>',
    ].join('')
  ),
  pickup: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#063324" stroke="#4ade80" stroke-opacity="0.65" stroke-width="2"/>',
      '<circle cx="27.5" cy="17.5" r="5.5" fill="#fde047" stroke="#fef9c3" stroke-width="1.8"/>',
      '<path d="M27.5 10v-2.2M34.5 17.5h2.2M32.8 12.2l1.6-1.6" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/>',
      '<path d="M12.5 34.5l4.2-6.5c1.1-1.7 2.8-2.4 4.7-2.2l3.8.4c1.6.2 2.9 1.4 2.9 3 0 1.5-1.2 2.7-2.8 2.7h-4.5" stroke="#86efac" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M15.5 28.5l2.2-7.8a2.2 2.2 0 0 1 4.2 1.1l-1.2 4.6" stroke="#4ade80" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M26.8 31.8l5.6-2.4a2.2 2.2 0 0 1 2.9 1.1c.5 1.1 0 2.4-1.1 2.9l-8.4 3.8a8.5 8.5 0 0 1-5.8.4l-6.2-1.8" fill="#22c55e" fill-opacity="0.28" stroke="#bbf7d0" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>',
    ].join('')
  ),
  grab: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#3a2006" stroke="#facc15" stroke-opacity="0.65" stroke-width="2"/>',
      '<path d="M12 20c2.2-4 5.8-6 10-6h4c4.2 0 7.8 2 10 6" stroke="#fde047" stroke-width="2.6" stroke-linecap="round"/>',
      '<path d="M13 28c2.4 4 6 6 11 6s8.6-2 11-6" stroke="#fb923c" stroke-width="2.6" stroke-linecap="round"/>',
      '<path d="M17 19l5 5-5 5M31 19l-5 5 5 5" stroke="#fef9c3" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
    ].join('')
  ),
  smash: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#3b1117" stroke="#f97316" stroke-opacity="0.65" stroke-width="2"/>',
      '<path d="M24 8l3.5 9.2L37 14l-5.8 8.2L40 28l-10.2 1.2L31 39l-7-6.8L17 39l1.2-9.8L8 28l8.8-5.8L11 14l9.5 3.2L24 8z" fill="#f97316" fill-opacity="0.38" stroke="#fde047" stroke-width="2.1" stroke-linejoin="round"/>',
      '<circle cx="24" cy="24" r="5" fill="#fef08a"/>',
    ].join('')
  ),
  jump: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#2e2408" stroke="#facc15" stroke-opacity="0.6" stroke-width="2"/>',
      '<path d="M14 23l10-10 10 10" stroke="#fef08a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M16 33l8-8 8 8" stroke="#facc15" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M24 14v22" stroke="#fde047" stroke-opacity="0.65" stroke-width="2.2" stroke-linecap="round"/>',
    ].join('')
  ),
  roll: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#0d2a1f" stroke="#4ade80" stroke-opacity="0.6" stroke-width="2"/>',
      '<path d="M33 24a9 9 0 1 1-3-6.7L34 21" stroke="#86efac" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M34 14v7h-7" stroke="#fef08a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M9 18h5M8 24h4M10 30h5" stroke="#4ade80" stroke-width="2" stroke-linecap="round"/>',
    ].join('')
  ),
  bottle: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#092d1e" stroke="#4ade80" stroke-opacity="0.65" stroke-width="2"/>',
      '<rect x="20.5" y="9" width="7" height="4.5" rx="1.4" fill="#fde047" stroke="#fef9c3" stroke-width="1.4"/>',
      '<path d="M21 13.5h6v4l5.5 6.8a5 5 0 0 1 1.1 3.1v5.1A4.5 4.5 0 0 1 29.1 37H18.9a4.5 4.5 0 0 1-4.5-4.5v-5.1a5 5 0 0 1 1.1-3.1l5.5-6.8v-4z" fill="#22c55e" fill-opacity="0.38" stroke="#bbf7d0" stroke-width="2.2" stroke-linejoin="round"/>',
      '<path d="M24 22.5v8M20 26.5h8" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>',
    ].join('')
  ),
  bottle_throw: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#1b263b" stroke="#7dd3fc" stroke-opacity="0.65" stroke-width="2"/>',
      '<path d="M29 12l7 7-13 13a4.8 4.8 0 0 1-6.8 0l-1.2-1.2a4.8 4.8 0 0 1 0-6.8L29 12z" fill="#38bdf8" fill-opacity="0.3" stroke="#e0f2fe" stroke-width="2.2" stroke-linejoin="round"/>',
      '<path d="M10 14c4-3 9-3 13 0M11 35l5-3" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>',
    ].join('')
  ),
  throw: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#1e293b" stroke="#facc15" stroke-opacity="0.65" stroke-width="2"/>',
      '<path d="M12 32c3-10 10-16 21-17" stroke="#fde047" stroke-width="2.8" stroke-linecap="round"/>',
      '<path d="M27 10l8 5-6 7" stroke="#fef9c3" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
      '<circle cx="13" cy="32" r="3.2" fill="#38bdf8"/>',
    ].join('')
  ),
  bat: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#2b1e10" stroke="#f59e0b" stroke-opacity="0.6" stroke-width="2"/>',
      '<path d="M33 11c2 2 2.4 5.2.8 7.2L19.5 32.5l-4-4L29.8 14.2c1.4-1.6 1.6-2.4 3.2-3.2z" fill="#f59e0b" fill-opacity="0.45" stroke="#fef08a" stroke-width="2.2" stroke-linejoin="round"/>',
      '<path d="M15.5 28.5l-4.2 4.2M13.5 34.5l-2-2" stroke="#fde68a" stroke-width="2.8" stroke-linecap="round"/>',
    ].join('')
  ),
  hammer: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#2c1610" stroke="#fb923c" stroke-opacity="0.65" stroke-width="2"/>',
      '<rect x="17" y="10" width="18" height="10" rx="2.5" transform="rotate(35 26 15)" fill="#fb923c" fill-opacity="0.48" stroke="#fef08a" stroke-width="2.2"/>',
      '<path d="M24 22L12 36" stroke="#fde68a" stroke-width="3.6" stroke-linecap="round"/>',
    ].join('')
  ),
  pistol: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#0f2338" stroke="#38bdf8" stroke-opacity="0.65" stroke-width="2"/>',
      '<path d="M12 18h22v7H23l-3 10h-5l2-10h-5v-7z" fill="#38bdf8" fill-opacity="0.38" stroke="#e0f2fe" stroke-width="2.2" stroke-linejoin="round"/>',
      '<path d="M36 21h4M37 16l3-2M37 26l3 2" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>',
    ].join('')
  ),
  bomb: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#2d1212" stroke="#ef4444" stroke-opacity="0.65" stroke-width="2"/>',
      '<circle cx="22" cy="27" r="9.5" fill="#1e293b" stroke="#fca5a5" stroke-width="2.2"/>',
      '<path d="M27 19l3-3c1.8-1.8 4-1.8 5.5-.5" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/>',
      '<circle cx="36" cy="15" r="2.6" fill="#fef08a"/>',
    ].join('')
  ),
  iceOrb: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#0b2840" stroke="#38bdf8" stroke-opacity="0.75" stroke-width="2"/>',
      '<circle cx="24" cy="24" r="11" fill="#0ea5e9" fill-opacity="0.35" stroke="#bae6fd" stroke-width="2.2"/>',
      '<path d="M24 13v22M13 24h22M16.2 16.2l15.6 15.6M31.8 16.2L16.2 31.8" stroke="#e0f2fe" stroke-width="2" stroke-linecap="round"/>',
      '<circle cx="24" cy="24" r="3.2" fill="#ffffff"/>',
    ].join('')
  ),
  rocket: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#32140c" stroke="#f97316" stroke-opacity="0.65" stroke-width="2"/>',
      '<path d="M35 13c-5 0-10.5 2.5-14 6l-5 5 9 9 5-5c3.5-3.5 6-9 6-14l-1-1z" fill="#f97316" fill-opacity="0.45" stroke="#fef08a" stroke-width="2.1" stroke-linejoin="round"/>',
      '<circle cx="27" cy="21" r="2.6" fill="#e0f2fe"/>',
      '<path d="M12 36l4-4" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>',
    ].join('')
  ),
  shield: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#0f2544" stroke="#60a5fa" stroke-opacity="0.7" stroke-width="2"/>',
      '<path d="M24 9l12 4.5v9.8c0 7.4-5 13-12 15.7-7-2.7-12-8.3-12-15.7v-9.8L24 9z" fill="#2563eb" fill-opacity="0.42" stroke="#bfdbfe" stroke-width="2.2" stroke-linejoin="round"/>',
      '<path d="M24 16l2.1 4.4 4.8.7-3.5 3.4.8 4.8-4.2-2.2-4.2 2.2.8-4.8-3.5-3.4 4.8-.7L24 16z" fill="#fef08a"/>',
    ].join('')
  ),
  mjolnir: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#102542" stroke="#38bdf8" stroke-opacity="0.7" stroke-width="2"/>',
      '<rect x="13" y="11" width="22" height="12" rx="2.5" fill="#64748b" stroke="#e0f2fe" stroke-width="2.2"/>',
      '<path d="M24 23v14" stroke="#fde047" stroke-width="3.6" stroke-linecap="round"/>',
      '<path d="M10 14l4 3-3 3M38 14l-4 3 3 3" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    ].join('')
  ),
  skill: COMBAT_SVG(
    [
      '<circle cx="24" cy="24" r="20" fill="#132240" stroke="#38bdf8" stroke-opacity="0.7" stroke-width="2"/>',
      '<path d="M26 8L12 26h10l-2 14 16-20H26l0-12z" fill="#38bdf8" fill-opacity="0.4" stroke="#fef08a" stroke-width="2.2" stroke-linejoin="round"/>',
    ].join('')
  ),
});

const COMBAT_ART_NAMES = new Set();

const COMBAT_ART = (name, extraCls = '', fallbackKey = name) => {
  COMBAT_ART_NAMES.add(name);
  const fb =
    COMBAT_FALLBACK_SVGS[fallbackKey] ||
    (String(fallbackKey).startsWith('skill_') ? COMBAT_FALLBACK_SVGS.skill : COMBAT_FALLBACK_SVGS.punch);
  return (
    `<span class="tac-art-wrap${extraCls ? ' ' + extraCls : ''}">` +
      fb +
      `<img src="/art/icons/${name}.webp" class="tac-art-img${extraCls ? ' ' + extraCls : ''}" alt="" draggable="false" decoding="sync" onerror="this.style.display='none'" />` +
    `</span>`
  );
};

const UI_SVG = (body) =>
  `<svg viewBox="0 0 24 24" width="1em" height="1em" class="ui-ico" style="display:inline-block;vertical-align:-0.16em;flex-shrink:0" fill="none" aria-hidden="true">${body}</svg>`;

export const LOGO_ART_URL = '/art/logo.webp';
export const DASHBOARD_BG_URL = '/art/dashboard_bg.webp';
export const HOME_SKY_BG_URL = '/art/home_sky_bg.webp';
export const PATCH_ACTION_URL = '/art/patch_action.webp';
export const PATCH_LEGENDS_URL = '/art/patch_legends.webp';
export const WAITING_BG_URL = '/art/waiting_bg.webp';

export const SKIN_ART_URLS = Object.freeze({
  crimson: '/art/skins/crimson.webp',
  cobalt: '/art/skins/cobalt.webp',
  emerald: '/art/skins/emerald.webp',
  amber: '/art/skins/amber.webp',
  shinobi: '/art/skins/shinobi.webp',
  pirate: '/art/skins/pirate.webp',
  saiyan: '/art/skins/saiyan.webp',
  onepunch: '/art/skins/onepunch.webp',
  reaper: '/art/skins/reaper.webp',
  slayer: '/art/skins/slayer.webp',
  sakura: '/art/skins/sakura.webp',
  goldking: '/art/skins/goldking.webp',
  ironmech: '/art/skins/ironmech.webp',
  nightbat: '/art/skins/nightbat.webp',
  solarknight: '/art/skins/solarknight.webp',
  spiderred: '/art/skins/spiderred.webp',
  lightningclan: '/art/skins/lightningclan.webp',
  cursedeyes: '/art/skins/cursedeyes.webp',
  surveyblade: '/art/skins/surveyblade.webp',
  cyberpunk: '/art/skins/cyberpunk.webp',
  valkyrie: '/art/skins/valkyrie.webp',
  vikingking: '/art/skins/vikingking.webp',
  scythelord: '/art/skins/scythelord.webp',
  kitsuneblade: '/art/skins/kitsuneblade.webp',
});

export const SKILL_ICON_URLS = Object.freeze({
  blaze: '/art/icons/skill_blaze.webp',
  katana: '/art/icons/skill_katana.webp',
  cannon: '/art/icons/skill_cannon.webp',
  wings: '/art/icons/skill_wings.webp',
  frost: '/art/icons/skill_frost.webp',
  giant: '/art/icons/skill_giant.webp',
  shadow: '/art/icons/skill_shadow.webp',
  dragon: '/art/icons/skill_dragon.webp',
  chidori: '/art/icons/skill_chidori.webp',
  rasengan: '/art/icons/skill_rasengan.webp',
  bunshin: '/art/icons/skill_bunshin.webp',
  repulsor: '/art/icons/skill_repulsor.webp',
  batarang: '/art/icons/skill_batarang.webp',
  heatvision: '/art/icons/skill_heatvision.webp',
  scythe: '/art/icons/skill_scythe.webp',
  boots: '/art/icons/skill_boots.webp',
});

export const ARENA_ART_URLS = Object.freeze({
  colosseum: '/art/arenas/colosseum.webp',
  rooftop: '/art/arenas/rooftop.webp',
  magma: '/art/arenas/magma.webp',
  dojo: '/art/arenas/dojo.webp',
  harbor: '/art/arenas/harbor.webp',
  station: '/art/arenas/station.webp',
});

/**
 * Dynamic full-bleed painted combat HUD icons for tactical battle buttons.
 * Every entry includes a layered inline SVG fallback underneath the WebP image.
 */
export const COMBAT_ICONS = Object.freeze({
  fist: COMBAT_ART('punch', '', 'punch'),
  punch: COMBAT_ART('punch', '', 'punch'),
  pickup: COMBAT_ART('pickup', 'tac-art-pickup', 'pickup'),
  grab: COMBAT_ART('grab', '', 'grab'),
  throw: COMBAT_ART('bottle_throw', '', 'throw'),
  bottleFull: COMBAT_ART('bottle', '', 'bottle'),
  bottleEmpty: COMBAT_ART('bottle_throw', '', 'bottle_throw'),
  bat: COMBAT_ART('bat', '', 'bat'),
  hammer: COMBAT_ART('hammer', '', 'hammer'),
  pistol: COMBAT_ART('pistol', '', 'pistol'),
  bomb: COMBAT_ART('bomb', '', 'bomb'),
  iceOrb: COMBAT_ART('skill_frost', 'tac-art-ice', 'iceOrb'),
  rocket: COMBAT_ART('rocket', '', 'rocket'),
  mjolnir: COMBAT_ART('mjolnir', '', 'mjolnir'),
  counter: COMBAT_ART('punch', 'tac-art-counter', 'punch'),
  smash: COMBAT_ART('smash', '', 'smash'),
  jump: COMBAT_ART('jump', '', 'jump'),
  roll: COMBAT_ART('roll', '', 'roll'),
  shield: COMBAT_ART('shield', '', 'shield'),
  skill_blaze: COMBAT_ART('skill_blaze', '', 'skill'),
  skill_katana: COMBAT_ART('skill_katana', '', 'skill'),
  skill_cannon: COMBAT_ART('skill_cannon', '', 'skill'),
  skill_wings: COMBAT_ART('skill_wings', '', 'skill'),
  skill_frost: COMBAT_ART('skill_frost', '', 'iceOrb'),
  skill_giant: COMBAT_ART('skill_giant', '', 'hammer'),
  skill_shadow: COMBAT_ART('skill_shadow', '', 'skill'),
  skill_dragon: COMBAT_ART('skill_dragon', '', 'skill'),
  skill_chidori: COMBAT_ART('skill_chidori', '', 'skill'),
  skill_rasengan: COMBAT_ART('skill_rasengan', '', 'skill'),
  skill_bunshin: COMBAT_ART('skill_bunshin', '', 'skill'),
  skill_repulsor: COMBAT_ART('skill_repulsor', '', 'pistol'),
  skill_batarang: COMBAT_ART('skill_batarang', '', 'throw'),
  skill_heatvision: COMBAT_ART('skill_heatvision', '', 'skill'),
  skill_scythe: COMBAT_ART('skill_scythe', '', 'skill'),
  skill_boots: COMBAT_ART('skill_boots', '', 'roll'),
});

// Preload all combat WebP icons into memory & hide any broken <img> cleanly
const _preloadedCombatImgs = [];
export function preloadCombatIcons() {
  if (typeof Image === 'undefined' || _preloadedCombatImgs.length > 0) return;
  for (const name of COMBAT_ART_NAMES) {
    const img = new Image();
    img.decoding = 'async';
    img.src = `/art/icons/${name}.webp`;
    _preloadedCombatImgs.push(img);
  }
}

if (typeof document !== 'undefined') {
  // Capture-phase fallback in case inline onerror is ever blocked by strict CSP
  document.addEventListener(
    'error',
    (ev) => {
      const target = ev?.target;
      if (target && target.tagName === 'IMG' && target.classList?.contains('tac-art-img')) {
        target.style.display = 'none';
      }
    },
    true
  );
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', preloadCombatIcons, { once: true });
  } else {
    preloadCombatIcons();
  }
}

/**
 * Crisp SVG Ranked Elo Tier Crests (Bronze / Silver / Gold / Platinum / Diamond / Legend).
 */
const TIER_CREST_BODIES = Object.freeze({
  bronze:
    '<path d="M12 2.2l7.6 3.2v6.2c0 5-3.2 8.7-7.6 10.4-4.4-1.7-7.6-5.4-7.6-10.4V5.4L12 2.2z" fill="#92400e" stroke="#f59e0b" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<path d="M12 4.4l5.4 2.3v4.7c0 3.7-2.2 6.4-5.4 7.8-3.2-1.4-5.4-4.1-5.4-7.8V6.7L12 4.4z" fill="#b45309"/>' +
    '<path d="M8.6 10.6L12 13.8l3.4-3.2M9.6 14.3L12 16.5l2.4-2.2" stroke="#fed7aa" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>',

  silver:
    '<path d="M12 2l8 3.2v6.4c0 5.1-3.4 8.9-8 10.6-4.6-1.7-8-5.5-8-10.6V5.2L12 2z" fill="#475569" stroke="#e2e8f0" stroke-width="1.55" stroke-linejoin="round"/>' +
    '<path d="M12 4.3l5.7 2.3v4.8c0 3.8-2.4 6.6-5.7 8-3.3-1.4-5.7-4.2-5.7-8V6.6L12 4.3z" fill="#94a3b8"/>' +
    '<path d="M12 4.3v15.1" stroke="#f8fafc" stroke-opacity="0.45" stroke-width="1"/>' +
    '<polygon points="12,7.2 13.5,10.3 16.8,10.8 14.4,13.1 15,16.4 12,14.8 9,16.4 9.6,13.1 7.2,10.8 10.5,10.3" fill="#f8fafc" stroke="#334155" stroke-width="0.6" stroke-linejoin="round"/>',

  gold:
    '<path d="M12 1.8l8.2 3.3v6.5c0 5.3-3.5 9.1-8.2 10.8-4.7-1.7-8.2-5.5-8.2-10.8V5.1L12 1.8z" fill="#b45309" stroke="#fef08a" stroke-width="1.55" stroke-linejoin="round"/>' +
    '<path d="M12 4l5.8 2.4v5c0 3.9-2.4 6.7-5.8 8.2-3.4-1.5-5.8-4.3-5.8-8.2v-5L12 4z" fill="#f59e0b"/>' +
    '<path d="M7.6 14.8l-.6-5.2 2.8 2.2L12 7.8l2.2 4 2.8-2.2-.6 5.2H7.6z" fill="#fef9c3" stroke="#92400e" stroke-width="0.7" stroke-linejoin="round"/>',

  platinum:
    '<path d="M4.2 7.2L12 2l7.8 5.2-1.2 6.8c-.7 3.8-3 6.8-6.6 8.3-3.6-1.5-5.9-4.5-6.6-8.3L4.2 7.2z" fill="#0e7490" stroke="#a5f3fc" stroke-width="1.55" stroke-linejoin="round"/>' +
    '<polygon points="12,4.4 17.6,8.2 16.4,14.2 12,19.4 7.6,14.2 6.4,8.2" fill="#22d3ee"/>' +
    '<polygon points="12,6.8 15.2,11.6 12,16.8 8.8,11.6" fill="#ecfeff" stroke="#0891b2" stroke-width="0.7"/>' +
    '<path d="M2.2 9.2l2.4 1.6M21.8 9.2l-2.4 1.6" stroke="#67e8f9" stroke-width="1.6" stroke-linecap="round"/>',

  diamond:
    '<polygon points="7,3 17,3 21.8,9.2 12,21.6 2.2,9.2" fill="#1d4ed8" stroke="#bfdbfe" stroke-width="1.55" stroke-linejoin="round"/>' +
    '<polygon points="7.5,3.8 16.5,3.8 14.8,9.2 9.2,9.2" fill="#93c5fd"/>' +
    '<polygon points="9.2,9.2 14.8,9.2 12,20.4" fill="#60a5fa"/>' +
    '<polygon points="7.5,3.8 9.2,9.2 3.4,9.2" fill="#e0f2fe" fill-opacity="0.85"/>' +
    '<polygon points="16.5,3.8 20.6,9.2 14.8,9.2" fill="#818cf8" fill-opacity="0.75"/>' +
    '<path d="M12 6.4l1.1 2.4 2.4 1.1-2.4 1.1-1.1 2.4-1.1-2.4-2.4-1.1 2.4-1.1L12 6.4z" fill="#ffffff"/>',

  legend:
    '<path d="M2.4 8.2l3.8-1.8 1.4 3.4L12 2.2l4.4 7.6 1.4-3.4 3.8 1.8-2.2 6.8c-1.1 3.4-3.6 5.8-7.4 7.2-3.8-1.4-6.3-3.8-7.4-7.2L2.4 8.2z" fill="#991b1b" stroke="#fde047" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<path d="M12 4.8l5 6.4-1.3 4.4c-.7 2.2-2 3.6-3.7 4.5-1.7-.9-3-2.3-3.7-4.5L7 11.2l5-6.4z" fill="#ef4444" stroke="#fef08a" stroke-width="0.9" stroke-linejoin="round"/>' +
    '<polygon points="12,8.4 14.8,12.5 12,17 9.2,12.5" fill="#fef08a" stroke="#ffffff" stroke-width="0.7"/>' +
    '<circle cx="12" cy="2.6" r="1.3" fill="#fef9c3"/>',
});

export const RANK_TIER_BADGES = Object.freeze({
  bronze: TIER_CREST_BODIES.bronze,
  silver: TIER_CREST_BODIES.silver,
  gold: TIER_CREST_BODIES.gold,
  platinum: TIER_CREST_BODIES.platinum,
  diamond: TIER_CREST_BODIES.diamond,
  legend: TIER_CREST_BODIES.legend,
});

function resolveTierKey(tierOrMmr) {
  if (typeof tierOrMmr === 'number' && Number.isFinite(tierOrMmr)) {
    if (tierOrMmr >= 2200) return 'legend';
    if (tierOrMmr >= 1800) return 'diamond';
    if (tierOrMmr >= 1500) return 'platinum';
    if (tierOrMmr >= 1250) return 'gold';
    if (tierOrMmr >= 1050) return 'silver';
    return 'bronze';
  }
  const s = String(tierOrMmr || 'bronze').trim().toLowerCase();
  if (s.includes('legend') || s.includes('grandmaster')) return 'legend';
  if (s.includes('diamond')) return 'diamond';
  if (s.includes('plat')) return 'platinum';
  if (s.includes('gold')) return 'gold';
  if (s.includes('silver')) return 'silver';
  return 'bronze';
}

/**
 * Returns a crisp inline SVG Ranked Tier Crest badge for a tier name or numeric MMR.
 * @param {string | number} tierOrMmr
 * @param {number} [size=18]
 * @param {string} [extraCls='']
 * @returns {string}
 */
export function getRankTierBadgeSvg(tierOrMmr, size = 18, extraCls = '') {
  const key = resolveTierKey(tierOrMmr);
  const body = TIER_CREST_BODIES[key] || TIER_CREST_BODIES.bronze;
  const px = Math.max(10, Math.round(Number(size) || 18));
  return `<svg viewBox="0 0 24 24" width="${px}" height="${px}" class="mmr-tier-svg tier-${key}${extraCls ? ' ' + extraCls : ''}" style="display:inline-block;vertical-align:-0.18em;flex-shrink:0" fill="none" aria-hidden="true">${body}</svg>`;
}

/**
 * Crisp studio-grade UI icons replacing raw emojis across Shop, Profile,
 * Ranks, Waiting Room, and Arenas.
 */
export const UI_ICONS = Object.freeze({
  /** Gleaming gold arcade coin */
  coin: UI_SVG(
    [
      '<circle cx="12" cy="12" r="9.8" fill="#f59e0b" stroke="#fef08a" stroke-width="1.6"/>',
      '<circle cx="12" cy="12" r="7.1" fill="#fbbf24" stroke="#b45309" stroke-width="1"/>',
      '<path d="M12 7.2l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4L12 7.2z" fill="#fef9c3" stroke="#92400e" stroke-width="0.7" stroke-linejoin="round"/>',
      '<path d="M7.2 6.8a7.4 7.4 0 0 1 6.2-2.2" stroke="#ffffff" stroke-opacity="0.8" stroke-width="1.4" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Faceted cyan/sapphire diamond gem */
  gem: UI_SVG(
    [
      '<polygon points="7,3.2 17,3.2 21.5,9.2 12,21.2 2.5,9.2" fill="#0284c7" stroke="#bae6fd" stroke-width="1.4" stroke-linejoin="round"/>',
      '<polygon points="7,3.2 17,3.2 15.2,9.2 8.8,9.2" fill="#7dd3fc"/>',
      '<polygon points="8.8,9.2 15.2,9.2 12,21.2" fill="#38bdf8"/>',
      '<polygon points="7,3.2 8.8,9.2 2.5,9.2" fill="#e0f2fe" fill-opacity="0.75"/>',
      '<path d="M2.8 9.2h18.4" stroke="#e0f2fe" stroke-opacity="0.7" stroke-width="1.1"/>',
    ].join('')
  ),

  /** Royal 3-peak champion crown */
  crown: UI_SVG(
    [
      '<path d="M3.2 17.6L2.4 7.8l5.2 4.1L12 5.4l4.4 6.5 5.2-4.1-.8 9.8H3.2z" fill="#fbbf24" stroke="#fef08a" stroke-width="1.35" stroke-linejoin="round"/>',
      '<rect x="3.2" y="17.6" width="17.6" height="3.2" rx="1.2" fill="#d97706" stroke="#fef08a" stroke-width="1.1"/>',
      '<circle cx="12" cy="4.4" r="1.35" fill="#fef08a"/>',
      '<circle cx="2.5" cy="7" r="1.15" fill="#fef08a"/>',
      '<circle cx="21.5" cy="7" r="1.15" fill="#fef08a"/>',
      '<circle cx="12" cy="14.5" r="1.3" fill="#ef4444"/>',
      '<circle cx="7.6" cy="14.9" r="1" fill="#38bdf8"/>',
      '<circle cx="16.4" cy="14.9" r="1" fill="#38bdf8"/>',
    ].join('')
  ),

  /** Golden championship trophy cup */
  trophy: UI_SVG(
    [
      '<path d="M6.4 5.5H3.6v2.8c0 2.1 1.4 3.7 3.4 4M17.6 5.5h2.8v2.8c0 2.1-1.4 3.7-3.4 4" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M6.4 3.6h11.2v5.8c0 3.3-2.4 5.8-5.6 5.8s-5.6-2.5-5.6-5.8V3.6z" fill="#f59e0b" stroke="#fef08a" stroke-width="1.3" stroke-linejoin="round"/>',
      '<path d="M12 15.2v3.6M8.2 18.8h7.6l1.1 2.2H7.1l1.1-2.2z" fill="#d97706" stroke="#fef08a" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M8.6 5.8v3.6" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.4" stroke-linecap="round"/>',
      '<path d="M12 6.8l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7.7-1.6z" fill="#fef9c3"/>',
    ].join('')
  ),

  /** Diagonal arena battle blade */
  sword: UI_SVG(
    [
      '<path d="M20.4 3.6l-1.2 5.4-8.8 8.8-4.2-4.2 8.8-8.8 5.4-1.2z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.15" stroke-linejoin="round"/>',
      '<path d="M20.1 3.9L9.8 14.2" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>',
      '<path d="M6 12.2l5.8 5.8" stroke="#fbbf24" stroke-width="2.4" stroke-linecap="round"/>',
      '<path d="M4.2 19.8l3.6-3.6" stroke="#78350f" stroke-width="2.6" stroke-linecap="round"/>',
      '<circle cx="3.8" cy="20.2" r="1.4" fill="#fbbf24"/>',
    ].join('')
  ),

  /** Fighter armor / outfit skin icon */
  skin: UI_SVG(
    [
      '<path d="M8.5 3.8L4 6.4l-1.6 4.4 3.2 1.4 1.2-2.4v10.4h10.4V9.8l1.2 2.4 3.2-1.4L20 6.4l-4.5-2.6a3.6 3.6 0 0 1-7 0z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
      '<path d="M9.4 4.4L12 8.2l2.6-3.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M12 10.6l2 2.4-2 2.4-2-2.4 2-2.4z" fill="currentColor"/>',
    ].join('')
  ),

  /** Crisp 4-point primary star with twin micro-glints */
  sparkle: UI_SVG(
    [
      '<path d="M11 2.4l2.2 6.4 6.4 2.2-6.4 2.2L11 19.6l-2.2-6.4-6.4-2.2 6.4-2.2L11 2.4z" fill="#fde047" stroke="#ffffff" stroke-width="1" stroke-linejoin="round"/>',
      '<path d="M11 7.2L12.3 11 11 14.8 9.7 11 11 7.2z" fill="#ffffff"/>',
      '<path d="M19.2 3.2l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7.7-1.9z" fill="#bae6fd"/>',
      '<path d="M18.6 15.8l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6.6-1.5z" fill="#fef08a"/>',
    ].join('')
  ),

  /** Arcade reward gift box with ribbon bow */
  gift: UI_SVG(
    [
      '<rect x="4.2" y="11" width="15.6" height="9.8" rx="1.6" fill="#ec4899" stroke="#fbcfe8" stroke-width="1.25"/>',
      '<rect x="3" y="7.4" width="18" height="3.8" rx="1.2" fill="#f472b6" stroke="#fbcfe8" stroke-width="1.25"/>',
      '<rect x="10.4" y="7.4" width="3.2" height="13.4" fill="#fbbf24"/>',
      '<path d="M12 7.4C10.5 4.2 6.6 3.5 6.6 5.8c0 1.4 2.1 1.6 5.4 1.6zM12 7.4c1.5-3.2 5.4-3.9 5.4-1.6 0 1.4-2.1 1.6-5.4 1.6z" fill="#fde047" stroke="#f59e0b" stroke-width="1.1" stroke-linejoin="round"/>',
    ].join('')
  ),

  /** Clean tactical padlock */
  lock: UI_SVG(
    [
      '<path d="M7.8 10.6V7.6a4.2 4.2 0 0 1 8.4 0v3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
      '<rect x="5" y="10.6" width="14" height="10.4" rx="2.4" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.85"/>',
      '<circle cx="12" cy="15.1" r="1.5" fill="currentColor"/>',
      '<path d="M12 16.4v2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Crisp high-contrast checkmark */
  check: UI_SVG(
    '<path d="M4.5 12.6l5 5L19.8 6.8" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>'
  ),

  /** Stacked crisp copy sheets */
  copy: UI_SVG(
    [
      '<rect x="8.8" y="8.4" width="11.2" height="12.2" rx="2" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.85"/>',
      '<path d="M15.6 8.4V5.6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9.6a2 2 0 0 0 2 2h2.8" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Edit pencil icon for waiting room character switch */
  pencil: UI_SVG(
    [
      '<path d="M15.8 4.4l3.8 3.8L8.4 19.4l-4.6 1 1-4.6L15.8 4.4z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
      '<path d="M13.6 6.6l3.8 3.8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Sleek chat speech bubble */
  chat: UI_SVG(
    [
      '<path d="M4.2 5.2h15.6a1.8 1.8 0 0 1 1.8 1.8v9a1.8 1.8 0 0 1-1.8 1.8H10.4L5.8 21v-3.2H4.2a1.8 1.8 0 0 1-1.8-1.8V7a1.8 1.8 0 0 1 1.8-1.8z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>',
      '<path d="M7.6 10.2h8.8M7.6 13.6h5.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Elevated combat arena stage with spotlight beams */
  stage: UI_SVG(
    [
      '<path d="M4.2 3.2L9.4 13M19.8 3.2L14.6 13" stroke="#fde047" stroke-opacity="0.85" stroke-width="1.65" stroke-linecap="round"/>',
      '<circle cx="4.2" cy="3.2" r="1.2" fill="#fef08a"/>',
      '<circle cx="19.8" cy="3.2" r="1.2" fill="#fef08a"/>',
      '<polygon points="5.5,12.8 18.5,12.8 21.8,16.8 2.2,16.8" fill="#38bdf8" fill-opacity="0.34" stroke="#7dd3fc" stroke-width="1.5" stroke-linejoin="round"/>',
      '<path d="M3.2 16.8h17.6l-1.8 3.6H5l-1.8-3.6z" fill="#1e293b" stroke="#94a3b8" stroke-width="1.35" stroke-linejoin="round"/>',
      '<path d="M9 14.8h6" stroke="#ffffff" stroke-opacity="0.8" stroke-width="1.3" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Dual fighter/user silhouettes */
  users: UI_SVG(
    [
      '<circle cx="9.2" cy="8.2" r="3.4" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.85"/>',
      '<path d="M2.8 19.6c0-3.2 2.7-5.4 6.4-5.4s6.4 2.2 6.4 5.4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>',
      '<circle cx="16.8" cy="9.2" r="2.6" stroke="currentColor" stroke-width="1.75"/>',
      '<path d="M16.8 14.4c2.6.2 4.6 1.9 4.6 4.6" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Precision 8-tooth esports settings gear */
  settings: UI_SVG(
    [
      '<path d="M10.2 2.6h3.6l.6 2.3a7.4 7.4 0 0 1 1.8.8l2-1.2 2.5 2.5-1.2 2c.3.6.6 1.2.8 1.8l2.3.6v3.6l-2.3.6a7.4 7.4 0 0 1-.8 1.8l1.2 2-2.5 2.5-2-1.2a7.4 7.4 0 0 1-1.8.8l-.6 2.3h-3.6l-.6-2.3a7.4 7.4 0 0 1-1.8-.8l-2 1.2-2.5-2.5 1.2-2a7.4 7.4 0 0 1-.8-1.8l-2.3-.6v-3.6l2.3-.6a7.4 7.4 0 0 1 .8-1.8l-1.2-2 2.5-2.5 2 1.2a7.4 7.4 0 0 1 1.8-.8l.6-2.3z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/>',
      '<circle cx="12" cy="12" r="3.3" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.75"/>',
    ].join('')
  ),

  /** Crisp audio speaker with dual kinetic soundwaves */
  volume: UI_SVG(
    [
      '<path d="M11 5.2L6.2 9H3.2a1.2 1.2 0 0 0-1.2 1.2v3.6A1.2 1.2 0 0 0 3.2 15h3l4.8 3.8V5.2z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>',
      '<path d="M15.2 8.6a4.8 4.8 0 0 1 0 6.8M18.2 5.8a8.6 8.6 0 0 1 0 12.4" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Faceted championship 5-point gold star */
  star: UI_SVG(
    [
      '<path d="M12 2.4l2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.3l-5.9 3.2 1.2-6.6-4.8-4.6 6.6-.9L12 2.4z" fill="#fbbf24" stroke="#fef08a" stroke-width="1.3" stroke-linejoin="round"/>',
      '<path d="M12 5.4l1.4 3.2 3.3.5-2.4 2.3.5 3.2-2.8-1.5V5.4z" fill="#fef9c3" fill-opacity="0.55"/>',
    ].join('')
  ),

  /** High-voltage AMPED kinetic lightning bolt */
  bolt: UI_SVG(
    [
      '<path d="M13.6 2.2L4.4 13.4h6.3l-1.1 8.4 10-11.8h-6.4l.4-7.8z" fill="#facc15" stroke="#fef08a" stroke-width="1.25" stroke-linejoin="round"/>',
      '<path d="M12.6 5.6L7.4 12.2h4.2l-.6 5.4" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/>',
    ].join('')
  ),

  /** Global online matchmaking arena globe */
  globe: UI_SVG(
    [
      '<circle cx="12" cy="12" r="9.2" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.8"/>',
      '<ellipse cx="12" cy="12" rx="4.4" ry="9.2" stroke="currentColor" stroke-width="1.55"/>',
      '<path d="M3.2 12h17.6M4.8 7.6h14.4M4.8 16.4h14.4" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Blazing combo streak flame emblem */
  flame: UI_SVG(
    [
      '<path d="M12.8 2.2c3.1 2.7 5.6 5.9 5.6 10.1 0 4.2-3 7.7-6.6 8.3-3.6.5-6.4-2.1-6.4-5.7 0-2.6 1.4-4.8 3.2-6.6-.1 1.6.5 2.7 1.5 3.1-.5-3.4.7-6.6 2.7-9.2z" fill="#f97316" stroke="#fde047" stroke-width="1.25" stroke-linejoin="round"/>',
      '<path d="M12.4 9.2c1.6 1.8 2.3 3.7 1.9 5.7-.3 1.7-1.6 2.9-3.1 2.8-1.4-.1-2.4-1.3-2.1-2.8.2-1.1.9-2 1.8-2.7-.1.8.2 1.3.8 1.5-.1-1.6.1-3.1.7-4.5z" fill="#fde047"/>',
      '<circle cx="11.6" cy="15.4" r="1.2" fill="#ffffff"/>',
    ].join('')
  ),

  /** Sleek esports arcade controller / HUD gamepad */
  gamepad: UI_SVG(
    [
      '<path d="M6.4 7.2h11.2c2.2 0 3.9 1.6 4.2 3.8l.6 4.4c.3 2.1-1.4 3.8-3.4 3.4-1.1-.2-2-.9-2.7-1.9l-1-1.5H8.7l-1 1.5c-.7 1-1.6 1.7-2.7 1.9-2 .4-3.7-1.3-3.4-3.4l.6-4.4c.3-2.2 2-3.8 4.2-3.8z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>',
      '<path d="M7.6 10.2v3.6M5.8 12h3.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      '<circle cx="15.4" cy="11.1" r="1.05" fill="currentColor"/>',
      '<circle cx="17.8" cy="12.9" r="1.05" fill="currentColor"/>',
    ].join('')
  ),

  /** Studio microphone for live room voice call */
  mic: UI_SVG(
    [
      '<rect x="8.8" y="3.2" width="6.4" height="10.4" rx="3.2" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.85"/>',
      '<path d="M5.6 11.4a6.4 6.4 0 0 0 12.8 0M12 17.8v3M8.8 20.8h6.4" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>',
    ].join('')
  ),

  /** Muted studio microphone with crisp diagonal slash */
  micOff: UI_SVG(
    [
      '<path d="M9 6.2a3 3 0 0 1 6 0v4.4M14.7 13.6a3 3 0 0 1-5.7-1.3V9.6" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>',
      '<path d="M5.6 11.4a6.4 6.4 0 0 0 10.3 5M18.4 11.4a6.3 6.3 0 0 1-.5 2.4M12 17.8v3M8.8 20.8h6.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      '<path d="M3.6 3.6l16.8 16.8" stroke="#f87171" stroke-width="2.1" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Soundwave voice note badge */
  voiceNote: UI_SVG(
    [
      '<path d="M4 10.2v3.6M7.2 7.4v9.2M10.4 4.6v14.8M13.6 7.8v8.4M16.8 5.8v12.4M20 9.6v4.8" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Crisp media play triangle */
  play: UI_SVG(
    '<path d="M7.2 5.2L19.4 12 7.2 18.8V5.2z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>'
  ),

  /** Crisp media pause bars */
  pause: UI_SVG(
    '<rect x="6.2" y="4.8" width="4" height="14.4" rx="1.4" fill="currentColor"/><rect x="13.8" y="4.8" width="4" height="14.4" rx="1.4" fill="currentColor"/>'
  ),

  /** Mobile haptic vibration phone with pulse waves */
  vibrate: UI_SVG(
    [
      '<rect x="7.8" y="3.8" width="8.4" height="16.4" rx="2" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.8"/>',
      '<path d="M10.8 17.2h2.4M4.8 7.6l-1.6 2.2 1.6 2.2-1.6 2.2 1.6 2.2M19.2 7.6l1.6 2.2-1.6 2.2 1.6 2.2-1.6 2.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    ].join('')
  ),

  /** Beamed eighth music note for BGM track selector */
  music: UI_SVG(
    [
      '<path d="M9.5 17.4V6.2l10.2-2.2v11.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M9.5 9.8l10.2-2.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
      '<circle cx="6.8" cy="17.8" r="2.7" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.75"/>',
      '<circle cx="17" cy="15.6" r="2.7" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.75"/>',
    ].join('')
  ),

  /** Precision audio / quick gear sliders */
  sliders: UI_SVG(
    [
      '<path d="M4 6.5h16M4 12h16M4 17.5h16" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>',
      '<circle cx="9" cy="6.5" r="2.2" fill="#0f172a" stroke="currentColor" stroke-width="1.85"/>',
      '<circle cx="15.5" cy="12" r="2.2" fill="#0f172a" stroke="currentColor" stroke-width="1.85"/>',
      '<circle cx="10.5" cy="17.5" r="2.2" fill="#0f172a" stroke="currentColor" stroke-width="1.85"/>',
    ].join('')
  ),

  /** Fullscreen landscape / rotate-to-horizontal mobile icon */
  landscape: UI_SVG(
    [
      '<rect x="2.6" y="6.2" width="18.8" height="11.6" rx="2.2" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.85"/>',
      '<path d="M6.2 9.4V8.4h2.2M17.8 9.4V8.4h-2.2M6.2 14.6v1h2.2M17.8 14.6v1h-2.2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>',
      '<circle cx="19.1" cy="12" r="0.9" fill="currentColor"/>',
    ].join('')
  ),
});

const WEAPON_ICON_MAP = Object.freeze({
  bottleFull: COMBAT_ICONS.bottleFull,
  bottle_full: COMBAT_ICONS.bottleFull,
  healthBottle: COMBAT_ICONS.bottleFull,
  health_bottle: COMBAT_ICONS.bottleFull,
  potion: COMBAT_ICONS.bottleFull,
  heal: COMBAT_ICONS.bottleFull,
  bottle: COMBAT_ICONS.bottleFull,
  bottleEmpty: COMBAT_ICONS.bottleEmpty,
  bottle_empty: COMBAT_ICONS.bottleEmpty,
  emptyBottle: COMBAT_ICONS.bottleEmpty,
  empty_bottle: COMBAT_ICONS.bottleEmpty,
  throw: COMBAT_ICONS.throw,
  thrownWeapon: COMBAT_ICONS.throw,
  bat: COMBAT_ICONS.bat,
  baseballBat: COMBAT_ICONS.bat,
  hammer: COMBAT_ICONS.hammer,
  mallet: COMBAT_ICONS.hammer,
  pistol: COMBAT_ICONS.pistol,
  blaster: COMBAT_ICONS.pistol,
  gun: COMBAT_ICONS.pistol,
  bomb: COMBAT_ICONS.bomb,
  iceOrb: COMBAT_ICONS.iceOrb,
  iceorb: COMBAT_ICONS.iceOrb,
  ice_orb: COMBAT_ICONS.iceOrb,
  frostOrb: COMBAT_ICONS.iceOrb,
  frost_orb: COMBAT_ICONS.iceOrb,
  rocket: COMBAT_ICONS.rocket,
  bazooka: COMBAT_ICONS.rocket,
  launcher: COMBAT_ICONS.rocket,
  rocketLauncher: COMBAT_ICONS.rocket,
  shield: COMBAT_ICONS.shield,
  captainShield: COMBAT_ICONS.shield,
  vibraniumShield: COMBAT_ICONS.shield,
  mjolnir: COMBAT_ICONS.mjolnir,
  thorHammer: COMBAT_ICONS.mjolnir,
  thunderHammer: COMBAT_ICONS.mjolnir,
});

const SKILL_ICON_MAP = Object.freeze({
  blaze: COMBAT_ICONS.skill_blaze,
  skill_blaze: COMBAT_ICONS.skill_blaze,
  katana: COMBAT_ICONS.skill_katana,
  skill_katana: COMBAT_ICONS.skill_katana,
  cannon: COMBAT_ICONS.skill_cannon,
  skill_cannon: COMBAT_ICONS.skill_cannon,
  wings: COMBAT_ICONS.skill_wings,
  skill_wings: COMBAT_ICONS.skill_wings,
  frost: COMBAT_ICONS.skill_frost,
  skill_frost: COMBAT_ICONS.skill_frost,
  giant: COMBAT_ICONS.skill_giant,
  skill_giant: COMBAT_ICONS.skill_giant,
  shadow: COMBAT_ICONS.skill_shadow,
  skill_shadow: COMBAT_ICONS.skill_shadow,
  dragon: COMBAT_ICONS.skill_dragon,
  skill_dragon: COMBAT_ICONS.skill_dragon,
  chidori: COMBAT_ICONS.skill_chidori,
  skill_chidori: COMBAT_ICONS.skill_chidori,
  rasengan: COMBAT_ICONS.skill_rasengan,
  skill_rasengan: COMBAT_ICONS.skill_rasengan,
  bunshin: COMBAT_ICONS.skill_bunshin,
  skill_bunshin: COMBAT_ICONS.skill_bunshin,
  repulsor: COMBAT_ICONS.skill_repulsor,
  skill_repulsor: COMBAT_ICONS.skill_repulsor,
  batarang: COMBAT_ICONS.skill_batarang,
  skill_batarang: COMBAT_ICONS.skill_batarang,
  heatvision: COMBAT_ICONS.skill_heatvision,
  skill_heatvision: COMBAT_ICONS.skill_heatvision,
  scythe: COMBAT_ICONS.skill_scythe,
  skill_scythe: COMBAT_ICONS.skill_scythe,
  boots: COMBAT_ICONS.skill_boots,
  skill_boots: COMBAT_ICONS.skill_boots,
});

/**
 * Returns the painted combat icon markup (with instant inline SVG fallback) for the dynamic
 * PUNCH button based on live combat state.
 * Priority: nearby item pickup -> held weapon -> Just Guard counter window -> default martial fist.
 *
 * @param {{ nearItem?: boolean, weaponType?: string | null, counterReady?: boolean }} [state]
 * @returns {string}
 */
export function getPunchIconSvg(state = {}) {
  const { nearItem = false, weaponType = null, counterReady = false } = state || {};

  if (nearItem && !weaponType) {
    return COMBAT_ICONS.pickup;
  }

  if (weaponType) {
    const key = String(weaponType).trim();
    if (WEAPON_ICON_MAP[key]) {
      return WEAPON_ICON_MAP[key];
    }
    const lower = key.toLowerCase();
    if (WEAPON_ICON_MAP[lower]) {
      return WEAPON_ICON_MAP[lower];
    }
  }

  if (counterReady) {
    return COMBAT_ICONS.counter;
  }

  return COMBAT_ICONS.fist;
}

/**
 * Convenience helper returning the painted skill icon markup for an accessory ID.
 * Handles all 16 accessories: blaze, katana, cannon, wings, frost, giant, shadow, dragon,
 * chidori, rasengan, bunshin, repulsor, batarang, heatvision, scythe, boots.
 *
 * @param {string} accessoryId
 * @returns {string}
 */
export function getSkillIconSvg(accessoryId) {
  const raw = String(accessoryId || 'blaze').trim().toLowerCase();
  if (SKILL_ICON_MAP[raw]) {
    return SKILL_ICON_MAP[raw];
  }
  const key = `skill_${raw}`;
  return COMBAT_ICONS[key] || COMBAT_ICONS.skill_blaze;
}

/**
 * Returns the painted WebP URL for an accessory skill icon (for Shop, Character Select, Loading Screen).
 *
 * @param {string} accId
 * @returns {string}
 */
export function getSkillIconUrl(accId) {
  const raw = String(accId || 'blaze').trim().toLowerCase().replace(/^skill_/, '');
  return SKILL_ICON_URLS[raw] || SKILL_ICON_URLS.blaze;
}

/**
 * Returns the painted WebP URL for an arena stage preview artwork (for Arena Select & Loading Screen).
 *
 * @param {string} stageId
 * @returns {string}
 */
export function getArenaArtUrl(stageId) {
  const raw = String(stageId || 'colosseum').trim().toLowerCase();
  return ARENA_ART_URLS[raw] || ARENA_ART_URLS.colosseum;
}

/**
 * Returns the painted WebP hero portrait URL for a fighter skin ID (all 24 skins).
 *
 * @param {string} skinId
 * @returns {string}
 */
export function getSkinArtUrl(skinId) {
  const raw = String(skinId || 'crimson').trim().toLowerCase().replace(/^skin_/, '');
  return SKIN_ART_URLS[raw] || SKIN_ART_URLS.crimson;
}
