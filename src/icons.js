/**
 * GetAmped v2 — Studio-Grade Vector Combat & UI Icon Library
 * Pure inline SVG vectors (viewBox="0 0 24 24"), crisp highlights,
 * zero bitmaps, zero emojis, zero duplicate gradient IDs.
 */

const COMBAT_SVG = (cls, body) =>
  `<svg viewBox="0 0 24 24" width="24" height="24" class="${cls}" fill="none" aria-hidden="true">${body}</svg>`;

const UI_SVG = (body) =>
  `<svg viewBox="0 0 24 24" width="1em" height="1em" class="ui-ico" style="display:inline-block;vertical-align:-0.16em;flex-shrink:0" fill="none" aria-hidden="true">${body}</svg>`;

/**
 * Dynamic combat HUD icons for smoked-glass tactical battle buttons.
 */
export const COMBAT_ICONS = Object.freeze({
  /** Wild Rift-inspired glowing fighting fist ("icon tangan") inside dual melee target arcs */
  fist: COMBAT_SVG(
    'tac-ico tac-ico-xl',
    [
      // Signature Wild Rift double-arc melee crosshair reticle behind fist
      '<path d="M5.4 5.8A8.9 8.9 0 0 1 18.6 5.8" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="1.8" stroke-linecap="round"/>',
      '<path d="M18.6 18.2A8.9 8.9 0 0 1 5.4 18.2" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="1.8" stroke-linecap="round"/>',
      // Sharp kinetic impact slashes
      '<path d="M18.4 4.2L21.6 2.2M19.8 8.4L22.5 7.6" stroke="#7dd3fc" stroke-width="1.8" stroke-linecap="round"/>',
      // Sculpted armored martial-arts punching fist (luminous cyan-white core)
      '<path d="M4.6 11.4c0-1.5 1.1-2.5 2.5-2.5.2-1.4 1.3-2.3 2.7-2.3.9 0 1.6.4 2.1 1 .5-.7 1.3-1.1 2.2-1.1 1.5 0 2.6 1.1 2.6 2.6v1.1c1 .3 1.7 1.2 1.7 2.4v2.1c0 2.6-1.8 4.5-4.4 4.8H9.5c-2.8 0-4.9-2.1-4.9-5v-3.1z" fill="#67e8f9" stroke="#ffffff" stroke-width="1.25" stroke-linejoin="round"/>',
      // Deep sculpted knuckle lines & clenched thumb fold
      '<path d="M7.5 8.9v3.5M10.6 7.5v4.6M13.7 7.6v4.5" stroke="#083344" stroke-opacity="0.72" stroke-width="1.4" stroke-linecap="round"/>',
      '<path d="M5.7 14.1c1.2-1.1 3.1-1.5 5.4-1.3 1.2.1 1.9.9 1.7 1.9-.2.9-1 1.4-2.1 1.4H7.9" fill="#0891b2" stroke="#083344" stroke-opacity="0.78" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>',
      // Specular white knuckle highlights & gold championship wrist cuff
      '<path d="M8.3 8.4h1.3M11.4 8.1h1.3M14.4 8.6h1" stroke="#ffffff" stroke-width="1.25" stroke-linecap="round"/>',
      '<rect x="7.6" y="19.1" width="7.4" height="2.6" rx="1.1" fill="#fbbf24" stroke="#78350f" stroke-width="0.9"/>',
    ].join('')
  ),

  /** Open grasping hand with pickup sparkle lines (when near an arena item) */
  pickup: COMBAT_SVG(
    'tac-ico tac-ico-xl',
    [
      // Pickup sparkles & grab arcs
      '<path d="M4.2 5.2l.8-2 .8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="#fef08a"/>',
      '<path d="M19.4 4.2l.6-1.4.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="#ffffff"/>',
      '<path d="M7.6 3.6c2.6-1.3 5.8-1.3 8.4 0" stroke="#fef08a" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="2.5 2.5"/>',
      // Open reaching hand
      '<path d="M6.4 13.8V8.8a1.3 1.3 0 0 1 2.6 0v3.3V6.9a1.3 1.3 0 0 1 2.6 0v4.9V6.5a1.3 1.3 0 0 1 2.6 0v5.5V8.4a1.3 1.3 0 0 1 2.6 0v6.2c0 3.7-2.6 6.4-6.3 6.4h-.8c-3.1 0-5.4-2.1-6.1-5.1l-.9-3.1a1.35 1.35 0 0 1 2.5-.9l1.2 1.9z" fill="#86efac" stroke="#052e16" stroke-width="1.15" stroke-linejoin="round"/>',
      // Palm contour highlight
      '<path d="M9.6 14.4c1.3-.6 3-.6 4.2.2M8.8 17.4c1.5.7 3.2.7 4.6-.1" stroke="#052e16" stroke-opacity="0.42" stroke-width="1.25" stroke-linecap="round"/>',
      '<path d="M11.6 7.4v3.4M14.2 7.2v3.6" stroke="#ffffff" stroke-opacity="0.7" stroke-width="0.95" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Stylized two-hand grappling / suplex lock icon for contextual BANTING throw */
  grab: COMBAT_SVG(
    'tac-ico tac-ico-lg',
    [
      // Dynamic overhead suplex throw arc & kinetic arrowhead
      '<path d="M4.6 8.2C7.4 3.4 14.8 2.6 18.8 6.4" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>',
      '<path d="M16.2 6.8l3.2.2-.4-3.2" stroke="#fde047" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M19.4 17.6c-2.6 3.2-7.8 4-11.8 2.2" stroke="#fbbf24" stroke-opacity="0.72" stroke-width="1.45" stroke-linecap="round" stroke-dasharray="2.4 2.2"/>',
      // Left armored grappling gauntlet locking inward
      '<path d="M2.6 12.2l4.2-3.2c1.1-.8 2.6-.7 3.5.3l2 2.1c.7.7.6 1.9-.2 2.5l-1.9 1.4-2.6-2.1-2.4 2.2a1.6 1.6 0 0 1-2.6-1.2v-2z" fill="#fbbf24" stroke="#ffffff" stroke-width="1.15" stroke-linejoin="round"/>',
      // Right armored grappling gauntlet locking counter-grip
      '<path d="M21.4 12.6l-4.2 3.2c-1.1.8-2.6.7-3.5-.3l-2-2.1c-.7-.7-.6-1.9.2-2.5l1.9-1.4 2.6 2.1 2.4-2.2a1.6 1.6 0 0 1 2.6 1.2v2z" fill="#f59e0b" stroke="#ffffff" stroke-width="1.15" stroke-linejoin="round"/>',
      // Interlocked finger tension ridges
      '<path d="M10.1 10.8l1.6 1.7M12.2 12.1l1.7 1.6" stroke="#451a03" stroke-width="1.25" stroke-linecap="round"/>',
      // Central white-hot grapple lock burst spark
      '<path d="M12 9.4l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8.8-1.9z" fill="#ffffff"/>',
    ].join('')
  ),

  /** Curved glass potion bottle with liquid level & '+' healing cross */
  bottleFull: COMBAT_SVG(
    'tac-ico tac-ico-xl',
    [
      // Cork stopper & glass neck rim
      '<rect x="9.6" y="2.2" width="4.8" height="2.6" rx="0.9" fill="#d97706" stroke="#fef3c7" stroke-width="0.8"/>',
      '<rect x="8.8" y="4.6" width="6.4" height="1.8" rx="0.9" fill="#e2e8f0"/>',
      // Translucent glass flask body
      '<path d="M10 6.4h4v2.1c2.9 1.1 4.8 3.6 4.8 6.8 0 3.6-2.9 6.5-6.8 6.5s-6.8-2.9-6.8-6.5c0-3.2 1.9-5.7 4.8-6.8V6.4z" fill="#e2e8f0" fill-opacity="0.22" stroke="#f8fafc" stroke-width="1.5" stroke-linejoin="round"/>',
      // Emerald healing liquid fill with curved meniscus
      '<path d="M6.2 13.8c1.9-.9 3.8-.9 5.8 0 1.9.9 3.9.9 5.8 0 .2.5.3 1 .3 1.6 0 3.1-2.6 5.6-6.1 5.6s-6.1-2.5-6.1-5.6c0-.6.1-1.1.3-1.6z" fill="#22c55e"/>',
      '<path d="M6.4 13.8c1.8-.8 3.7-.8 5.6 0 1.9.8 3.8.8 5.6 0" stroke="#86efac" stroke-width="1.35" stroke-linecap="round"/>',
      // Crisp '+' healing cross
      '<path d="M12 14.7v4.6M9.7 17h4.6" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round"/>',
      // Glass specular highlight arc
      '<path d="M8.3 10.6c-.8.9-1.2 2-1.2 3.2" stroke="#ffffff" stroke-opacity="0.8" stroke-width="1.35" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Tilted throwing glass bottle with aerodynamic motion arcs */
  bottleEmpty: COMBAT_SVG(
    'tac-ico tac-ico-xl',
    [
      // Throwing motion arcs (trailing bottom-left)
      '<path d="M3.2 12.2c-.8 2.9-.1 6 2.1 8.1" stroke="#7dd3fc" stroke-width="1.65" stroke-linecap="round"/>',
      '<path d="M5.4 7.4C7 5.2 9.4 3.8 12.1 3.4" stroke="#ffffff" stroke-opacity="0.82" stroke-width="1.5" stroke-linecap="round"/>',
      '<path d="M16.4 19.6c1.9-1.1 3.3-2.9 3.9-5" stroke="#7dd3fc" stroke-opacity="0.72" stroke-width="1.4" stroke-linecap="round"/>',
      // Tilted empty bottle (angled toward top-right)
      '<g transform="rotate(38 12.5 12.5)">',
      '<rect x="10.1" y="3.2" width="4.8" height="1.6" rx="0.7" fill="#e2e8f0"/>',
      '<path d="M10.7 4.8h3.6v2.6c2.1.8 3.5 2.7 3.5 5.2v5.4c0 1.6-1.3 2.9-2.9 2.9h-4.8c-1.6 0-2.9-1.3-2.9-2.9v-5.4c0-2.5 1.4-4.4 3.5-5.2V4.8z" fill="#cbd5e1" fill-opacity="0.22" stroke="#f8fafc" stroke-width="1.55" stroke-linejoin="round"/>',
      // Glass shine & hollow interior rim
      '<path d="M9.6 10.8v6.2" stroke="#ffffff" stroke-opacity="0.85" stroke-width="1.35" stroke-linecap="round"/>',
      '<path d="M9.5 18.6h6" stroke="#94a3b8" stroke-opacity="0.55" stroke-width="1.2" stroke-linecap="round"/>',
      '</g>',
    ].join('')
  ),

  /** Diagonal slugger baseball bat with motion swoosh */
  bat: COMBAT_SVG(
    'tac-ico tac-ico-xl',
    [
      // Kinetic swing swoosh arc
      '<path d="M3.4 9.6C6.4 4.8 12.2 2.4 18.2 3.2" stroke="#fef08a" stroke-width="1.8" stroke-linecap="round"/>',
      '<path d="M4.8 12.8c1.5-2.6 4.1-4.6 7.1-5.4" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.25" stroke-linecap="round"/>',
      // Slugger bat silhouette (bottom-left knob to heavy top-right barrel)
      '<path d="M4.2 19.2l1.6-1.6 3.5-4.4 5.9-7.2c1.2-1.4 3.2-1.7 4.5-.4s1 3.3-.4 4.5l-7.2 5.9-4.4 3.5-1.6 1.6a1.35 1.35 0 0 1-1.9-1.9z" fill="#f59e0b" stroke="#451a03" stroke-width="1.15" stroke-linejoin="round"/>',
      // Handle grip tape & knob
      '<path d="M4.4 19l2.4-2.4 1.8 1.8-2.4 2.4a1.2 1.2 0 0 1-1.8-1.8z" fill="#334155"/>',
      '<path d="M6.8 16.5l1.9 1.9M8.3 15l1.8 1.8" stroke="#e2e8f0" stroke-width="1.15" stroke-linecap="round"/>',
      // Barrel specular wood highlight & strike glint
      '<path d="M12.6 10.6l5.4-4.5" stroke="#fef9c3" stroke-width="1.6" stroke-linecap="round"/>',
      '<path d="M20.4 9.6l.6-1.5.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" fill="#ffffff"/>',
    ].join('')
  ),

  /** Giant arcade mallet with impact star */
  hammer: COMBAT_SVG(
    'tac-ico tac-ico-xl',
    [
      // Impact burst star at strike side
      '<path d="M18.8 14.5l1-2.3 1 2.3 2.3 1-2.3 1-1 2.3-1-2.3-2.3-1 2.3-1z" fill="#fde047"/>',
      '<path d="M19.8 10.6l2-1.2M15.2 19.6l1.3 1.9" stroke="#ffffff" stroke-opacity="0.85" stroke-width="1.4" stroke-linecap="round"/>',
      // Sturdy diagonal handle
      '<path d="M3.6 19.4l8.8-8.8 2 2-8.8 8.8a1.4 1.4 0 0 1-2-2z" fill="#d97706" stroke="#451a03" stroke-width="1.1" stroke-linejoin="round"/>',
      '<path d="M4.4 18.6l2.4-2.4 1.5 1.5-2.4 2.4z" fill="#334155"/>',
      // Giant crimson-gold arcade mallet head
      '<g transform="rotate(45 14 9.2)">',
      '<rect x="7.8" y="4.8" width="12.4" height="8.4" rx="2.1" fill="#ef4444" stroke="#450a0a" stroke-width="1.2"/>',
      '<rect x="7.8" y="4.8" width="2.4" height="8.4" rx="1" fill="#fbbf24"/>',
      '<rect x="17.8" y="4.8" width="2.4" height="8.4" rx="1" fill="#fbbf24"/>',
      '<path d="M11.2 6.8h5.6" stroke="#fecaca" stroke-width="1.5" stroke-linecap="round"/>',
      '</g>',
    ].join('')
  ),

  /** Sleek sci-fi beam blaster */
  pistol: COMBAT_SVG(
    'tac-ico tac-ico-xl',
    [
      // Energy beam muzzle flash rays
      '<path d="M20.2 9.4h2.6M19.8 6.8l2-1.3M19.8 12l2 1.3" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/>',
      '<circle cx="19.6" cy="9.4" r="1.2" fill="#ffffff"/>',
      // Ergonomic grip & trigger guard
      '<path d="M6.4 12.6h4.2l-1.5 7.4a1.4 1.4 0 0 1-1.4 1.1H5.5a1.2 1.2 0 0 1-1.2-1.4l1.3-5.8.8-1.3z" fill="#475569" stroke="#0f172a" stroke-width="1.15" stroke-linejoin="round"/>',
      '<path d="M10.4 13.4h2.8a1.4 1.4 0 0 1 1.3 1.8l-.5 1.4H9.6" stroke="#94a3b8" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
      // Sleek sci-fi upper receiver & barrel
      '<path d="M3.2 8.2c0-1.4 1.1-2.5 2.5-2.5h11.6l1.7 1.7v4l-1.7 1.6H5.2c-1.1 0-2-.9-2-2V8.2z" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.15" stroke-linejoin="round"/>',
      // Glowing cyan plasma rail core
      '<rect x="6.2" y="7.8" width="9.8" height="2.4" rx="1.2" fill="#0ea5e9"/>',
      '<path d="M7.4 9h7.2" stroke="#e0f2fe" stroke-width="1.15" stroke-linecap="round"/>',
      // Top rear iron sight
      '<path d="M4.8 5.7l1.6-1.5h2.4v1.5" fill="#94a3b8"/>',
    ].join('')
  ),

  /** Round arcade bomb with lit spark fuse */
  bomb: COMBAT_SVG(
    'tac-ico tac-ico-xl',
    [
      // Fuse cord & blazing spark star
      '<path d="M14.4 7.6c1.2-1.8 2.8-2.6 4.4-2.6" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round"/>',
      '<path d="M19.2 4.9l.9-2.5.9 2.5 2.5.9-2.5.9-.9 2.5-.9-2.5-2.5-.9 2.5-.9z" fill="#fde047"/>',
      '<circle cx="20.1" cy="5.8" r="1.2" fill="#ffffff"/>',
      // Iron fuse cap collar
      '<path d="M11.6 7.5l2.5-1.5 2.4 2.4-1.5 2.5z" fill="#94a3b8" stroke="#0f172a" stroke-width="1"/>',
      // Glossy iron sphere body
      '<circle cx="10.2" cy="14.4" r="7.2" fill="#1e293b" stroke="#cbd5e1" stroke-width="1.5"/>',
      // Specular metallic highlight crescent & rim reflection
      '<path d="M6.4 12.6a4.4 4.4 0 0 1 3.6-3.4" stroke="#ffffff" stroke-opacity="0.88" stroke-width="1.9" stroke-linecap="round"/>',
      '<circle cx="6.2" cy="15.2" r="0.9" fill="#ffffff" fill-opacity="0.55"/>',
      '<path d="M14.6 17.6a5.4 5.4 0 0 1-5 2.2" stroke="#ef4444" stroke-opacity="0.7" stroke-width="1.25" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Blazing golden cross-slash counter emblem (after Just Guard) */
  counter: COMBAT_SVG(
    'tac-ico tac-ico-xl',
    [
      // Outer shock glints
      '<path d="M12 2.2v3.1M12 18.7v3.1M2.2 12h3.1M18.7 12h3.1" stroke="#fef08a" stroke-width="1.7" stroke-linecap="round"/>',
      // Tapered razor X cross-slashes
      '<path d="M3.2 4.2l8.8 6.4 8.8-6.4-6.4 7.8 6.4 7.8-8.8-6.4-8.8 6.4 6.4-7.8-6.4-7.8z" fill="#facc15" stroke="#ffffff" stroke-width="1.15" stroke-linejoin="round"/>',
      // Inner white-hot counter diamond core
      '<path d="M12 6.8L14.4 12 12 17.2 9.6 12 12 6.8z" fill="#ffffff"/>',
      '<path d="M6.8 12L12 9.6 17.2 12 12 14.4 6.8 12z" fill="#ffffff"/>',
    ].join('')
  ),

  /** Wild Rift-inspired fiery Heavy Smash Fist + shockwave starburst */
  smash: COMBAT_SVG(
    'tac-ico tac-ico-lg',
    [
      // Fiery comic impact starburst
      '<path d="M12 1.8l2.1 4.1 4.7-1.6-1.3 4.5 4.5 2-4.2 2.6 2 4.3-4.8-1.1L12 21.8l-3-5-4.8 1.1 2-4.3-4.2-2.6 4.5-2-1.3-4.5 4.7 1.6L12 1.8z" fill="#dc2626" fill-opacity="0.48" stroke="#f97316" stroke-width="1.3" stroke-linejoin="round"/>',
      // Glowing molten knuckle fist
      '<rect x="7.4" y="8.2" width="9.2" height="7.6" rx="2.4" fill="#fb923c" stroke="#fef08a" stroke-width="1.15"/>',
      '<path d="M9.7 8.4v3.2M12 8.4v3.2M14.3 8.4v3.2" stroke="#7c2d12" stroke-width="1.3" stroke-linecap="round"/>',
      // Specular knuckle flash
      '<path d="M8.8 13.6h6.4" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Swirling flame cyclone emblem (Blaze accessory) */
  skill_blaze: COMBAT_SVG(
    'tac-ico tac-ico-lg',
    [
      // Outer flame cyclone body
      '<path d="M12.6 2.2c3.2 2.6 5.4 5.7 5.4 9.5 0 4.3-2.9 7.6-6.6 8.3-3.6.7-6.4-1.8-6.4-5.4 0-2.6 1.5-4.7 3.2-6.4-.2 1.6.4 2.7 1.4 3.1-.5-3.4.9-6.6 3-9.1z" fill="#f97316" stroke="#fef08a" stroke-width="1.1" stroke-linejoin="round"/>',
      // Inner golden swirl core
      '<path d="M12.4 7.8c1.9 1.9 2.9 4 2.6 6.4-.3 2.1-1.8 3.6-3.7 3.6-1.8 0-3-1.4-2.8-3.3.2-1.4 1.1-2.5 2.1-3.3-.1 1 .3 1.7 1 1.9-.2-2 .1-3.8.8-5.3z" fill="#facc15"/>',
      '<path d="M11.8 12.2c1 1.1 1.3 2.5.7 3.5-.5.8-1.6.9-2.2.2-.6-.7-.4-1.9.6-2.8.3-.3.6-.6.9-.9z" fill="#ffffff"/>',
      // Cyclone base wind rings
      '<path d="M4.2 19.6c2.5 1.8 5.9 2.3 9.4 1.7 2.4-.4 4.5-1.3 6.2-2.6" stroke="#fde047" stroke-width="1.5" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Electric diagonal katana slash emblem (Katana accessory) */
  skill_katana: COMBAT_SVG(
    'tac-ico tac-ico-lg',
    [
      // Electric crescent slash wave
      '<path d="M4.2 6.8C9.2 3.2 16 3.6 20.6 7.8" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>',
      '<path d="M17.2 12.4l3.2 1.4-2.4 1.8 2.8 1.6" stroke="#7dd3fc" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>',
      // Razor curved katana blade
      '<path d="M7.6 16.4L19.6 3.6c1.2-.8 2 .1 1.3 1.4L9.4 18.2l-1.8-1.8z" fill="#f8fafc" stroke="#0ea5e9" stroke-width="1.05" stroke-linejoin="round"/>',
      // Tsuba guard & wrapped hilt
      '<path d="M6 14.4l3.8 3.8" stroke="#fde047" stroke-width="2.1" stroke-linecap="round"/>',
      '<path d="M3.4 20.6l3.8-3.8" stroke="#a855f7" stroke-width="2.4" stroke-linecap="round"/>',
      // Electric flash glint on blade edge
      '<path d="M13.5 8.5l.6-1.5.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" fill="#ffffff"/>',
    ].join('')
  ),

  /** Plasma energy cannon core emblem (Cannon accessory) */
  skill_cannon: COMBAT_SVG(
    'tac-ico tac-ico-lg',
    [
      // Outer emitter aperture arcs
      '<circle cx="12" cy="12" r="8.6" stroke="#c084fc" stroke-width="1.6" stroke-dasharray="8 3.5"/>',
      // 4 inward plasma focusing prongs
      '<path d="M12 2.2v4.1M12 17.7v4.1M2.2 12h4.1M17.7 12h4.1" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>',
      // Supercharged plasma core rings
      '<circle cx="12" cy="12" r="5" fill="#a855f7" fill-opacity="0.5" stroke="#e9d5ff" stroke-width="1.35"/>',
      '<circle cx="12" cy="12" r="2.7" fill="#38bdf8"/>',
      '<circle cx="12" cy="12" r="1.4" fill="#ffffff"/>',
    ].join('')
  ),

  /** Dual wind-wing tornado emblem (Wings accessory) */
  skill_wings: COMBAT_SVG(
    'tac-ico tac-ico-lg',
    [
      // Left & right sleek aero wings
      '<path d="M11.3 13.2L4.2 5.4c-.6-.7-.1-1.7.8-1.4l5.4 2.1c1 .4 1.6 1.3 1.6 2.4v4.7h-.7z" fill="#67e8f9" stroke="#ffffff" stroke-width="1" stroke-linejoin="round"/>',
      '<path d="M12.7 13.2l7.1-7.8c.6-.7.1-1.7-.8-1.4l-5.4 2.1c-1 .4-1.6 1.3-1.6 2.4v4.7h.7z" fill="#67e8f9" stroke="#ffffff" stroke-width="1" stroke-linejoin="round"/>',
      // Secondary lower feathers
      '<path d="M10.4 13.4L3 10.2c-.5-.2-.4-1 .2-1.1l6.2 1.2M13.6 13.4l7.4-3.2c.5-.2.4-1-.2-1.1L14.6 10.3" stroke="#e0f2fe" stroke-width="1.5" stroke-linecap="round"/>',
      // Swirling upward tornado funnel
      '<path d="M7.6 16.1c2.8 1 6 1 8.8 0M8.8 18.8c2 .7 4.4.7 6.4 0M10.4 21.3c1 .4 2.2.4 3.2 0" stroke="#ffffff" stroke-width="1.75" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Crystalline glacial ice spikes + frost starburst (Frost accessory) */
  skill_frost: COMBAT_SVG(
    'tac-ico tac-ico-lg',
    [
      // Glacial frost halo & outer crystal shards
      '<path d="M12 2.2L15.4 12 12 21.8 8.6 12 12 2.2z" fill="#0891b2" fill-opacity="0.34" stroke="#67e8f9" stroke-width="1.2" stroke-linejoin="round"/>',
      // Twin flanking glacial ice spikes erupting diagonally
      '<path d="M3.2 17.8l4.4-9.8 2.9 4.2-2.6 7.1-4.7-1.5z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.05" stroke-linejoin="round"/>',
      '<path d="M20.8 17.8l-4.4-9.8-2.9 4.2 2.6 7.1 4.7-1.5z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.05" stroke-linejoin="round"/>',
      // Primary razor central glacial icicle spire
      '<path d="M12 2.4l3.5 9.2L12 21.4l-3.5-9.8L12 2.4z" fill="#67e8f9" stroke="#ffffff" stroke-width="1.25" stroke-linejoin="round"/>',
      '<path d="M12 2.8v18.2" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.15" stroke-linecap="round"/>',
      // Crisp 6-point frost starburst crest across center
      '<path d="M4.2 12h15.6M6.8 6.8l10.4 10.4M17.2 6.8L6.8 17.2" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round"/>',
      '<path d="M12 8.7l1.3 2 2 1.3-2 1.3-1.3 2-1.3-2-2-1.3 2-1.3 1.3-2z" fill="#ffffff"/>',
      // Floating frost micro-crystals
      '<circle cx="4.8" cy="5.8" r="1.05" fill="#e0f2fe"/>',
      '<circle cx="19.2" cy="5.8" r="1.05" fill="#e0f2fe"/>',
    ].join('')
  ),

  /** Colossal seismic titan fist shattering earth (Giant accessory) */
  skill_giant: COMBAT_SVG(
    'tac-ico tac-ico-lg',
    [
      // Downward seismic slam motion streaks
      '<path d="M4.2 3.4v4.4M19.8 3.4v4.4" stroke="#fde047" stroke-width="1.6" stroke-linecap="round"/>',
      // Shattered earth shockwave fissures & flying rock slabs
      '<path d="M2.2 19.6l4.4-2.8 2.4 2 3-2.6 3 2.6 2.4-2 4.4 2.8" stroke="#fde047" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M3.6 15.2l2.1-1.9 1.3 2.3-3.4-.4zM20.4 15.2l-2.1-1.9-1.3 2.3 3.4-.4z" fill="#f59e0b" stroke="#fef08a" stroke-width="0.9" stroke-linejoin="round"/>',
      // Colossal armored titan gauntlet slamming downward
      '<path d="M6.4 5.4c0-1.3 1-2.2 2.3-2.2h6.6c1.3 0 2.3.9 2.3 2.2v6.2c0 2.7-1.9 4.8-4.7 5.2h-1.8c-2.8-.4-4.7-2.5-4.7-5.2V5.4z" fill="#f59e0b" stroke="#fde047" stroke-width="1.35" stroke-linejoin="round"/>',
      // Heavy titan wrist armor plate & knuckle segments
      '<rect x="7.8" y="3.2" width="8.4" height="2.9" rx="1" fill="#b45309" stroke="#fde047" stroke-width="0.95"/>',
      '<path d="M9.4 11.4v5.1M12 11.2v5.4M14.6 11.4v5.1" stroke="#451a03" stroke-width="1.45" stroke-linecap="round"/>',
      '<path d="M7.2 11.2h9.6" stroke="#fef08a" stroke-width="1.35" stroke-linecap="round"/>',
      // White-hot ground impact epicenter glint
      '<path d="M12 16.4l1.1 2.2 2.3.6-2.3.7L12 22l-1.1-2.1-2.3-.7 2.3-.6 1.1-2.2z" fill="#ffffff"/>',
    ].join('')
  ),

  /** Twin crossed shadow kunai + violet teleport crescent (Shadow accessory) */
  skill_shadow: COMBAT_SVG(
    'tac-ico tac-ico-lg',
    [
      // Violet shadow-step teleportation crescent portal
      '<path d="M17.8 4.4A8.8 8.8 0 1 0 19.4 17.6a6.8 6.8 0 1 1-1.6-13.2z" fill="#7c3aed" fill-opacity="0.58" stroke="#a78bfa" stroke-width="1.25" stroke-linejoin="round"/>',
      '<path d="M4.2 8.8A8.6 8.6 0 0 1 11.2 3.2" stroke="#e0e7ff" stroke-width="1.45" stroke-linecap="round"/>',
      // First diagonal shadow kunai (bottom-left ring to top-right razor tip)
      '<path d="M9.4 11.8L19.8 3.6l-2.6 10.8-5.2 2.4-2.6-5z" fill="#a78bfa" stroke="#e0e7ff" stroke-width="1.15" stroke-linejoin="round"/>',
      '<path d="M19.2 4.2L10.8 13.2" stroke="#ffffff" stroke-width="1.15" stroke-linecap="round"/>',
      '<path d="M6.4 17.6l3.2-3.2" stroke="#4c1d95" stroke-width="2.3" stroke-linecap="round"/>',
      '<circle cx="4.8" cy="19.2" r="1.9" stroke="#e0e7ff" stroke-width="1.45"/>',
      // Second crossed shadow kunai (bottom-right ring to top-left razor tip)
      '<path d="M14.6 11.8L4.2 3.6l2.6 10.8 5.2 2.4 2.6-5z" fill="#6d28d9" stroke="#e0e7ff" stroke-width="1.15" stroke-linejoin="round"/>',
      '<path d="M4.8 4.2l8.4 9" stroke="#e0e7ff" stroke-width="1.1" stroke-linecap="round"/>',
      '<path d="M17.6 17.6l-3.2-3.2" stroke="#4c1d95" stroke-width="2.3" stroke-linecap="round"/>',
      '<circle cx="19.2" cy="19.2" r="1.9" stroke="#e0e7ff" stroke-width="1.45"/>',
      // Spectral blink flash at blade intersection
      '<path d="M12 9.2l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z" fill="#ffffff"/>',
    ].join('')
  ),

  /** Blazing golden-cyan Dragon Spirit energy beam crest (Dragon accessory) */
  skill_dragon: COMBAT_SVG(
    'tac-ico tac-ico-lg',
    [
      // Twin sweeping golden dragon horns & energy mane wings
      '<path d="M3.2 6.8C5.4 3.4 9.2 2.6 12 4.6c2.8-2 6.6-1.2 8.8 2.2-1.8 1.6-3.7 2.5-5.6 2.8l-3.2-1.9-3.2 1.9C6.9 9.3 5 8.4 3.2 6.8z" fill="#facc15" stroke="#fef08a" stroke-width="1.1" stroke-linejoin="round"/>',
      // Radiant cyan spirit aura arcs flaring outward
      '<path d="M2.6 12.2c2.2-1.4 4.5-1.6 6.8-.6M21.4 12.2c-2.2-1.4-4.5-1.6-6.8-.6" stroke="#38bdf8" stroke-width="1.9" stroke-linecap="round"/>',
      // Stylized fierce golden dragon spirit crest head
      '<path d="M6.4 10.2L12 6.4l5.6 3.8-1.4 5.4-4.2 3.2-4.2-3.2-1.4-5.4z" fill="#f59e0b" stroke="#facc15" stroke-width="1.25" stroke-linejoin="round"/>',
      // Fierce glowing cyan dragon eyes
      '<path d="M8.6 11.4l2.1.9-1.7 1.1-.4-2zM15.4 11.4l-2.1.9 1.7 1.1.4-2z" fill="#ffffff"/>',
      // Blazing cyan-white Dragon Spirit energy beam core surging downward/forward
      '<path d="M12 13.4l3.4 4.2L12 22l-3.4-4.4 3.4-4.2z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.2" stroke-linejoin="round"/>',
      '<path d="M12 14.8l1.6 2.6L12 20l-1.6-2.6 1.6-2.6z" fill="#ffffff"/>',
      // Dragon energy beam shockwave ticks
      '<path d="M5.4 18.8l2.2-1.4M18.6 18.8l-2.2-1.4" stroke="#facc15" stroke-width="1.5" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Wild Rift Flash-inspired Dynamic Leaping Hero Silhouette with Golden/Emerald Wind Burst! */
  jump: COMBAT_SVG(
    'tac-ico tac-ico-lg',
    [
      // Radiant upward leap wind burst & shockwave ring below feet
      '<ellipse cx="11.5" cy="20.4" rx="7.2" ry="1.8" fill="#fde047" fill-opacity="0.28" stroke="#fde047" stroke-width="1.2"/>',
      '<path d="M4.2 17.4L7.2 13.6M18.6 15.8l2.2-3.4M6.4 9.2l2-2.6" stroke="#fde047" stroke-width="1.5" stroke-linecap="round"/>',
      // Motion afterimage ghost trail (bottom-left)
      '<path d="M6.2 18.8l2.5-3.4 2.1 1.4-2.2 3.1z" fill="#facc15" fill-opacity="0.45"/>',
      // Dynamic soaring fighter silhouette leaping up-right!
      '<circle cx="14.6" cy="5.2" r="2.2" fill="#fef08a" stroke="#ffffff" stroke-width="0.9"/>',
      '<path d="M13.2 7.8l3.6 2.1c.6.4.8 1.1.4 1.7-.4.6-1.1.7-1.7.4l-2.1-1.2-1.2 2.4 3.4 2.2c.6.4.8 1.2.4 1.8l-1.7 2.4c-.4.5-1.1.6-1.6.3-.5-.4-.6-1.1-.3-1.6l1.1-1.6-3.1-1.9-2.2 2.6c-.4.5-1.2.6-1.7.1-.5-.4-.6-1.2-.1-1.7l3.2-3.8 1.3-2.9-2.4.7c-.6.2-1.3-.2-1.4-.8-.2-.6.2-1.3.8-1.4l4.1-1.2c.6-.2 1.2-.1 1.6.2z" fill="#fde047" stroke="#ffffff" stroke-width="0.85" stroke-linejoin="round"/>',
      // Upward double-jump spark glint
      '<path d="M18.8 4.4l.7-1.8.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="#ffffff"/>',
    ].join('')
  ),

  /** Wild Rift Boot/Sprint + Guard Shield hybrid icon (Tap = Dash Roll, Hold = Guard!) */
  shield: COMBAT_SVG(
    'tac-ico tac-ico-lg',
    [
      // Luminous emerald-cyan speed aura beneath dash boot
      '<path d="M3.2 19.6c4.2 1.2 11.4 1.2 17.6-.6" stroke="#4ade80" stroke-width="2" stroke-linecap="round"/>',
      '<path d="M2.2 11.2h4.2M1.8 14.4h3.6" stroke="#86efac" stroke-width="1.6" stroke-linecap="round"/>',
      // Stylized winged martial-arts sprint/dodge boot
      '<path d="M8.6 5.2h5.2l-.7 5.8 4.6 1.8c1.5.6 2.3 1.7 2.3 3.2v1.6H6.2v-3.2l2.1-2.8.3-6.4z" fill="#b45309" stroke="#fef08a" stroke-width="1.25" stroke-linejoin="round"/>',
      // Boot collar cuff, sole highlight & golden buckle
      '<path d="M8.4 5.2h5.6v2.2H8.4z" fill="#f59e0b"/>',
      '<circle cx="12.8" cy="13.8" r="1.15" fill="#fde047"/>',
      '<path d="M6.4 16.4h13.4" stroke="#4ade80" stroke-width="1.35" stroke-linecap="round"/>',
      // Crisp winged speed feather on heel
      '<path d="M8.2 9.4L4.2 7.2l2.6 3.5-2.2.8 3.6.7" fill="#67e8f9" stroke="#ffffff" stroke-width="0.85" stroke-linejoin="round"/>',
    ].join('')
  ),
});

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
      // Left & right cup handles
      '<path d="M6.4 5.5H3.6v2.8c0 2.1 1.4 3.7 3.4 4M17.6 5.5h2.8v2.8c0 2.1-1.4 3.7-3.4 4" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
      // Cup bowl
      '<path d="M6.4 3.6h11.2v5.8c0 3.3-2.4 5.8-5.6 5.8s-5.6-2.5-5.6-5.8V3.6z" fill="#f59e0b" stroke="#fef08a" stroke-width="1.3" stroke-linejoin="round"/>',
      // Stem & pedestal base
      '<path d="M12 15.2v3.6M8.2 18.8h7.6l1.1 2.2H7.1l1.1-2.2z" fill="#d97706" stroke="#fef08a" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>',
      // Specular highlight & star crest
      '<path d="M8.6 5.8v3.6" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.4" stroke-linecap="round"/>',
      '<path d="M12 6.8l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7.7-1.6z" fill="#fef9c3"/>',
    ].join('')
  ),

  /** Diagonal arena battle blade */
  sword: UI_SVG(
    [
      // Two-tone steel blade
      '<path d="M20.4 3.6l-1.2 5.4-8.8 8.8-4.2-4.2 8.8-8.8 5.4-1.2z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.15" stroke-linejoin="round"/>',
      '<path d="M20.1 3.9L9.8 14.2" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>',
      // Golden crossguard, grip & pommel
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
      // Box body & lid
      '<rect x="4.2" y="11" width="15.6" height="9.8" rx="1.6" fill="#ec4899" stroke="#fbcfe8" stroke-width="1.25"/>',
      '<rect x="3" y="7.4" width="18" height="3.8" rx="1.2" fill="#f472b6" stroke="#fbcfe8" stroke-width="1.25"/>',
      // Gold vertical & horizontal ribbons
      '<rect x="10.4" y="7.4" width="3.2" height="13.4" fill="#fbbf24"/>',
      // Twin ribbon bow loops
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
      // Twin arena spotlight beams
      '<path d="M4.2 3.2L9.4 13M19.8 3.2L14.6 13" stroke="#fde047" stroke-opacity="0.85" stroke-width="1.65" stroke-linecap="round"/>',
      '<circle cx="4.2" cy="3.2" r="1.2" fill="#fef08a"/>',
      '<circle cx="19.8" cy="3.2" r="1.2" fill="#fef08a"/>',
      // Elevated octagonal battle deck
      '<polygon points="5.5,12.8 18.5,12.8 21.8,16.8 2.2,16.8" fill="#38bdf8" fill-opacity="0.34" stroke="#7dd3fc" stroke-width="1.5" stroke-linejoin="round"/>',
      // Under-deck structural pedestal
      '<path d="M3.2 16.8h17.6l-1.8 3.6H5l-1.8-3.6z" fill="#1e293b" stroke="#94a3b8" stroke-width="1.35" stroke-linejoin="round"/>',
      '<path d="M9 14.8h6" stroke="#ffffff" stroke-opacity="0.8" stroke-width="1.3" stroke-linecap="round"/>',
    ].join('')
  ),

  /** Dual fighter/user silhouettes */
  users: UI_SVG(
    [
      // Primary foreground user
      '<circle cx="9.2" cy="8.2" r="3.4" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.85"/>',
      '<path d="M2.8 19.6c0-3.2 2.7-5.4 6.4-5.4s6.4 2.2 6.4 5.4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>',
      // Secondary companion user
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
  bat: COMBAT_ICONS.bat,
  baseballBat: COMBAT_ICONS.bat,
  hammer: COMBAT_ICONS.hammer,
  mallet: COMBAT_ICONS.hammer,
  pistol: COMBAT_ICONS.pistol,
  blaster: COMBAT_ICONS.pistol,
  gun: COMBAT_ICONS.pistol,
  bomb: COMBAT_ICONS.bomb,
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
});

/**
 * Returns the exact inline SVG string for the dynamic PUNCH button based on live combat state.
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
 * Convenience helper returning the matching skill emblem SVG for an accessory ID.
 * Handles all 8 accessories: blaze, katana, cannon, wings, frost, giant, shadow, dragon.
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
