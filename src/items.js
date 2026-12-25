// GetAmped-style Arena Item & Weapon Definitions + 3D Mesh Builders

/**
 * 10 iconic GetAmped & Pop-Culture arena items & weapons.
 * - `bottle` heals HP/MP when used with PUNCH, then turns into `emptyBottle`
 * - `emptyBottle` is non-spawnable; throwing it deals crisp knockback and shatters on impact
 * - `bat` & `hammer` are high-impact melee weapons (`hammer` adds groundBounce)
 * - `pistol` fires rapid high-velocity plasma beams
 * - `bomb` & `iceOrb` are held overhead and thrown for explosive / freeze blasts
 * - `rocket` (Micro Rocket Pod) fires fiery explosive micro-rockets with splash blast
 * - `shield` (Vibranium Disc) throwing star-shield that ricochets off foes/edges and boomerangs back
 * - `mjolnir` (Thunder Hammer) mythic warhammer calling down a sky lightning pillar AoE stun
 */
export const ITEM_DEFS = [
  {
    type: 'bottle',
    name: 'Botol Darah',
    ammo: 1,
    uses: 1,
    color: '#22c55e',
    healHp: 48,
    healMp: 35,
    becomesOnUse: 'emptyBottle',
    desc: 'Ambil → PUNCH minum (+HP/MP) → PUNCH lempar botol kosong!',
    category: 'consumable',
    holdSlot: 'hand',
    spawnable: true,
    weight: 24,
    icon: '🧪',
    iconKey: 'bottle',
    punchLabel: 'MINUM!',
    smashLabel: 'LEMPAR!',
    throwDmg: 14,
    throwKb: 260,
    throwKbY: 160,
    healColor: '#4ade80'
  },
  {
    type: 'emptyBottle',
    name: 'Botol Kosong',
    ammo: 1,
    uses: 1,
    color: '#bae6fd',
    throwDmg: 20,
    throwKb: 380,
    throwKbY: 220,
    shatter: true,
    spawnable: false,
    desc: 'Lempar botol kaca kosong untuk damage & efek pecah berkeping!',
    category: 'throwable',
    holdSlot: 'hand',
    weight: 0,
    icon: '🍾',
    iconKey: 'bottle',
    punchLabel: 'LEMPAR!',
    smashLabel: 'LEMPAR!',
    throwSpeed: 420,
    throwVy: 165,
    shatterColor: '#e0f2fe'
  },
  {
    type: 'bat',
    name: 'Bat',
    ammo: 4,
    uses: 4,
    color: '#d97706',
    dmg: 20,
    heavyDmg: 31,
    kb: 360,
    heavyKb: 580,
    desc: 'Pukul musuh terbang jauh dengan ayunan Homerun!',
    category: 'melee',
    holdSlot: 'hand',
    spawnable: true,
    weight: 10,
    icon: '🏏',
    iconKey: 'bat',
    punchLabel: 'BAT',
    smashLabel: 'HOMERUN!',
    reach: 56,
    radius: 44,
    kbY: 205,
    heavyKbY: 335,
    throwDmg: 18,
    throwKb: 340,
    throwKbY: 180,
    breakText: 'Bat Patah!'
  },
  {
    type: 'hammer',
    name: 'Palu Raksasa',
    ammo: 3,
    uses: 3,
    color: '#ef4444',
    dmg: 26,
    heavyDmg: 38,
    kb: 440,
    heavyKb: 640,
    groundBounce: true,
    desc: 'Palu raksasa berdamage berat yang memantulkan musuh dari lantai!',
    category: 'melee',
    holdSlot: 'hand',
    spawnable: true,
    weight: 9,
    icon: '🔨',
    iconKey: 'hammer',
    punchLabel: 'PALU',
    smashLabel: 'GEPREK!',
    reach: 62,
    radius: 52,
    kbY: 240,
    heavyKbY: 380,
    throwDmg: 24,
    throwKb: 420,
    throwKbY: 240,
    breakText: 'Palu Hancur!'
  },
  {
    type: 'pistol',
    name: 'Beam Pistol',
    ammo: 4,
    uses: 4,
    color: '#06b6d4',
    dmg: 16,
    projSpeed: 680,
    desc: 'Tembakkan sinar plasma super cepat dari jarak jauh!',
    category: 'ranged',
    holdSlot: 'hand',
    spawnable: true,
    weight: 10,
    icon: '🔫',
    iconKey: 'pistol',
    punchLabel: 'TEMBAK',
    smashLabel: 'TEMBAK!',
    kb: 240,
    kbY: 130,
    throwDmg: 15,
    throwKb: 300,
    throwKbY: 150
  },
  {
    type: 'bomb',
    name: 'Bom',
    ammo: 1,
    uses: 1,
    color: '#f97316',
    blastRadius: 120,
    dmg: 32,
    desc: 'Angkat di atas kepala lalu lempar untuk ledakan area besar!',
    category: 'explosive',
    holdSlot: 'head',
    spawnable: true,
    weight: 9,
    icon: '💣',
    iconKey: 'bomb',
    punchLabel: 'LEMPAR!',
    smashLabel: 'LEMPAR!',
    kb: 540,
    kbY: 320,
    throwSpeed: 360,
    throwVy: 220,
    fuseTime: 1.8
  },
  {
    type: 'iceOrb',
    name: 'Bom Es',
    ammo: 1,
    uses: 1,
    color: '#38bdf8',
    blastRadius: 110,
    dmg: 24,
    freeze: true,
    desc: 'Ledakan kristal es yang membekukan lawan di sekitar!',
    category: 'explosive',
    holdSlot: 'head',
    spawnable: true,
    weight: 8,
    icon: '❄️',
    iconKey: 'bomb',
    punchLabel: 'LEMPAR!',
    smashLabel: 'LEMPAR!',
    kb: 320,
    kbY: 190,
    freezeDur: 2.2,
    throwSpeed: 375,
    throwVy: 215,
    fuseTime: 1.7
  },
  {
    type: 'rocket',
    name: 'Micro Rocket Pod',
    ammo: 3,
    uses: 3,
    color: '#ef4444',
    accent: '#fb923c',
    dmg: 28,
    blastRadius: 105,
    projSpeed: 540,
    splash: true,
    explosive: true,
    desc: 'Tembakkan mikro-roket berapi dengan ledakan area dahsyat!',
    category: 'ranged',
    holdSlot: 'hand',
    spawnable: true,
    weight: 10,
    icon: '🚀',
    iconKey: 'rocket',
    punchLabel: 'ROKET!',
    smashLabel: 'ROKET!',
    kb: 470,
    kbY: 280,
    throwDmg: 22,
    throwKb: 360,
    throwKbY: 190,
    breakText: 'Roket Habis!'
  },
  {
    type: 'shield',
    name: 'Vibranium Disc',
    ammo: 4,
    uses: 4,
    color: '#38bdf8',
    accent: '#ef4444',
    dmg: 22,
    heavyDmg: 28,
    projSpeed: 640,
    maxBounces: 3,
    ricochet: true,
    boomerang: true,
    desc: 'Perisai bintang lempar yang memantul antar musuh & tepi lalu kembali seperti bumerang!',
    category: 'throwable',
    holdSlot: 'hand',
    spawnable: true,
    weight: 10,
    icon: '🛡️',
    iconKey: 'shield',
    punchLabel: 'LEMPAR!',
    smashLabel: 'PANTUL!',
    kb: 380,
    kbY: 220,
    throwDmg: 22,
    throwKb: 390,
    throwKbY: 225,
    throwSpeed: 640,
    breakText: 'Perisai Hancur!'
  },
  {
    type: 'mjolnir',
    name: 'Thunder Hammer',
    ammo: 4,
    uses: 4,
    color: '#a855f7',
    accent: '#38bdf8',
    dmg: 30,
    heavyDmg: 42,
    kb: 520,
    heavyKb: 680,
    kbY: 270,
    heavyKbY: 410,
    lightningAoe: true,
    lightningRadius: 118,
    stunDur: 1.25,
    groundBounce: true,
    desc: 'Palu petir mitos yang memanggil sambaran halilintar langit untuk stun area & lemparan masif!',
    category: 'melee',
    holdSlot: 'hand',
    spawnable: true,
    weight: 10,
    icon: '⚡',
    iconKey: 'mjolnir',
    punchLabel: 'PETIR!',
    smashLabel: 'HALILINTAR!',
    reach: 66,
    radius: 58,
    throwDmg: 30,
    throwKb: 490,
    throwKbY: 260,
    breakText: 'Palu Petir Pudar!'
  }
];

/** Map lookup of item definitions keyed by `type`. */
export const ITEM_MAP = Object.freeze(
  Object.fromEntries(ITEM_DEFS.map((def) => [def.type, def]))
);

/** Lookup helper returning an item definition by `type` (or `null`). */
export function getItemDef(type) {
  return ITEM_MAP[type] || null;
}

/**
 * All arena-spawnable items with weighted drop chance.
 * Total weight = 100 (`bottle` = 24%, `bat` = 10%, `pistol` = 10%, `rocket` = 10%,
 * `shield` = 10%, `mjolnir` = 10%, `hammer` = 9%, `bomb` = 9%, `iceOrb` = 8%).
 */
export const SPAWNABLE_ITEMS = ITEM_DEFS.filter((def) => def.spawnable !== false && def.weight > 0);

const TOTAL_SPAWN_WEIGHT = SPAWNABLE_ITEMS.reduce((sum, def) => sum + def.weight, 0);

/**
 * Picks a random spawnable item definition using weighted probabilities
 * (~24% chance for Health Potion Bottle).
 */
export function pickRandomItemDef(rng = Math.random) {
  let roll = rng() * TOTAL_SPAWN_WEIGHT;
  for (const def of SPAWNABLE_ITEMS) {
    roll -= def.weight;
    if (roll <= 0) return def;
  }
  return SPAWNABLE_ITEMS[0];
}

// ---------------------------------------------------------------------------
// Blender 4.0 Sculpted Weapon Geometry Registry (`/models/weapons.glb`)
// ---------------------------------------------------------------------------

let BLENDER_WEAPON_GEOMS = null;
let BLENDER_TOON_GRAD = null;
let BLENDER_OUTLINE_MAT = null;

const WEAPON_TYPE_TO_GLB_NODE = Object.freeze({
  rocket: 'RocketPod',
  shield: 'Shield',
  mjolnir: 'Mjolnir',
  bat: 'Bat',
  hammer: 'Hammer',
  bottle: 'Bottle',
  emptyBottle: 'Bottle',
  scythe: 'Scythe',
  katana: 'Katana'
});

/**
 * Registers sculpted Blender `BufferGeometry` objects loaded from `/models/weapons.glb`
 * along with the shared cel-shading gradient map and comic outline material.
 */
export function registerBlenderWeaponGeoms(geoms, toonGradient = null, outlineMat = null) {
  if (!geoms || typeof geoms !== 'object') return;
  BLENDER_WEAPON_GEOMS = { ...(BLENDER_WEAPON_GEOMS || {}), ...geoms };
  if (toonGradient) BLENDER_TOON_GRAD = toonGradient;
  if (outlineMat) BLENDER_OUTLINE_MAT = outlineMat;
}

/** Returns the currently registered Blender weapon geometry map (or `null`). */
export function getBlenderWeaponGeoms() {
  return BLENDER_WEAPON_GEOMS;
}

function _getWeaponOutlineMat(THREE) {
  if (BLENDER_OUTLINE_MAT) return BLENDER_OUTLINE_MAT;
  BLENDER_OUTLINE_MAT = new THREE.MeshBasicMaterial({
    color: 0x090d1a,
    side: THREE.BackSide
  });
  return BLENDER_OUTLINE_MAT;
}

/**
 * Builds a cel-shaded, comic-outlined 3D weapon group from a sculpted Blender `.glb` mesh
 * (preserving baked `COLOR_0` multi-tone vertex colors). Returns `null` if not loaded yet.
 */
function _makeBlenderWeaponGroup(THREE, type) {
  const nodeName = WEAPON_TYPE_TO_GLB_NODE[type];
  if (!nodeName || !BLENDER_WEAPON_GEOMS || !BLENDER_WEAPON_GEOMS[nodeName]) return null;

  const geo = BLENDER_WEAPON_GEOMS[nodeName];
  const hasVC = Boolean(geo.attributes && geo.attributes.color);
  const g = new THREE.Group();

  const isEmptyBottle = type === 'emptyBottle';
  const isFilledBottle = type === 'bottle';

  const matOpts = {
    color: isEmptyBottle ? 0xbae6fd : 0xffffff,
    vertexColors: !isEmptyBottle && hasVC
  };
  if (BLENDER_TOON_GRAD) matOpts.gradientMap = BLENDER_TOON_GRAD;
  if (isEmptyBottle) {
    matOpts.transparent = true;
    matOpts.opacity = 0.62;
  } else if (isFilledBottle) {
    matOpts.emissive = new THREE.Color(0x0a3d1e);
    matOpts.emissiveIntensity = 0.45;
  }

  const mesh = new THREE.Mesh(geo, new THREE.MeshToonMaterial(matOpts));
  mesh.castShadow = !isEmptyBottle;
  mesh.receiveShadow = true;

  // Bold comic ink BackSide outline matching Blender fighter cel-shading
  const outlineScale = (type === 'shield' || type === 'katana' || type === 'scythe') ? 1.042 : 1.052;
  const outline = new THREE.Mesh(geo, _getWeaponOutlineMat(THREE));
  outline.scale.setScalar(outlineScale);
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.userData.noShadow = true;
  outline.userData.isOutline = true;
  mesh.add(outline);
  mesh.userData.outlineMesh = outline;

  // Exact alignment with procedural coordinate conventions (pivots & axes)
  if (type === 'bat') {
    // weapons.glb Bat extends along +Z (-4.8..+24.3); rotate to +Y (-14.5..+14.5) to match _makeBatMesh
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = -9.75;
  } else if (isFilledBottle || isEmptyBottle) {
    // weapons.glb Bottle spans Y [-4.35..+8.95]; scale & center to match _makeBottleMesh
    mesh.scale.setScalar(1.22);
    mesh.position.y = -1.8;
  } else if (type === 'hammer') {
    mesh.position.y = -2.2;
    mesh.scale.setScalar(0.96);
  } else if (type === 'mjolnir') {
    mesh.scale.setScalar(1.0);
  }

  g.add(mesh);

  // Preserve lightweight accent / VFX hooks expected by scene3d.js
  if (type === 'rocket') {
    const muzzleRef = new THREE.Group();
    muzzleRef.position.set(0, 0.8, 14.0);
    g.add(muzzleRef);
    g.userData.muzzle = muzzleRef;
  } else if (type === 'shield') {
    const edgeRim = new THREE.Mesh(
      new THREE.TorusGeometry(11.0, 0.42, 8, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.95, 2.65) })
    );
    edgeRim.rotation.x = Math.PI / 2;
    edgeRim.position.y = 0.6;
    edgeRim.userData.noShadow = true;
    g.add(edgeRim);
    g.userData.orbitRing = edgeRim;
  } else if (type === 'mjolnir') {
    const stormHalo = new THREE.Mesh(
      new THREE.TorusGeometry(9.6, 0.42, 8, 24),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 0.65, 2.75) })
    );
    stormHalo.position.y = 9.4;
    stormHalo.rotation.set(0.35, 0.25, 0.4);
    stormHalo.userData.noShadow = true;
    g.add(stormHalo);
    g.userData.orbitRing = stormHalo;
  } else if (isFilledBottle) {
    const glowCore = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 10, 8),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.38, 2.1, 0.72),
        transparent: true,
        opacity: 0.42,
        depthWrite: false
      })
    );
    glowCore.position.y = -2.0;
    glowCore.userData.noShadow = true;
    g.add(glowCore);
  } else if (type === 'scythe') {
    const soulGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(2.1, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 2.3, 2.65) })
    );
    soulGem.position.set(0, 1.6, 26.2);
    soulGem.userData.noShadow = true;
    g.add(soulGem);
    g.userData.soulGem = soulGem;
  }

  g.userData.isBlenderWeapon = true;
  g.userData.weaponMesh = mesh;
  return _enableShadows(g);
}

// ---------------------------------------------------------------------------
// Internal 3D Geometry Builders (shared across Arena Pickups & Held Weapons)
// ---------------------------------------------------------------------------

function _enableShadows(group, cast = true) {
  group.traverse((obj) => {
    if (obj.isMesh && !obj.userData.noShadow) {
      obj.castShadow = cast;
    }
  });
  return group;
}

function _makeBottleMesh(THREE, { filled = true } = {}) {
  const g = new THREE.Group();

  // Curved alchemy potion flask profile (centered around y = 0, height ~16.5)
  const outerProfile = [
    new THREE.Vector2(0.0, -7.6),
    new THREE.Vector2(3.8, -7.6),
    new THREE.Vector2(5.4, -6.4),
    new THREE.Vector2(6.5, -3.6),
    new THREE.Vector2(6.4, -0.4),
    new THREE.Vector2(5.1, 2.2),
    new THREE.Vector2(2.6, 4.1),
    new THREE.Vector2(2.3, 4.8),
    new THREE.Vector2(2.3, 7.2),
    new THREE.Vector2(3.2, 7.9),
    new THREE.Vector2(3.1, 8.7),
    new THREE.Vector2(2.1, 8.7),
    new THREE.Vector2(1.85, 7.3)
  ];
  const glassGeo = new THREE.LatheGeometry(outerProfile, 18);
  const glassMat = new THREE.MeshStandardMaterial({
    color: filled ? 0xdcfce7 : 0xbae6fd,
    roughness: 0.08,
    metalness: filled ? 0.14 : 0.25,
    transparent: true,
    opacity: filled ? 0.42 : 0.52,
    depthWrite: false
  });
  const glassShell = new THREE.Mesh(glassGeo, glassMat);
  glassShell.userData.noShadow = true;
  g.add(glassShell);

  // Subtle solid glass base disc so empty & full bottles read clearly against any floor
  const baseDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(4.0, 3.8, 1.1, 16),
    new THREE.MeshStandardMaterial({
      color: filled ? 0x86efac : 0x7dd3fc,
      roughness: 0.14,
      metalness: 0.2,
      transparent: true,
      opacity: filled ? 0.55 : 0.68
    })
  );
  baseDisc.position.y = -7.0;
  g.add(baseDisc);

  // Crisp glass lip highlight ring
  const lipRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.65, 0.42, 8, 16),
    new THREE.MeshStandardMaterial({
      color: filled ? 0xecfdf5 : 0xe0f2fe,
      roughness: 0.1,
      metalness: 0.3
    })
  );
  lipRing.rotation.x = Math.PI / 2;
  lipRing.position.y = 8.25;
  g.add(lipRing);

  if (filled) {
    // Glowing green healing liquid nestled inside the belly
    const liquidProfile = [
      new THREE.Vector2(0.0, -6.8),
      new THREE.Vector2(3.4, -6.8),
      new THREE.Vector2(4.9, -5.6),
      new THREE.Vector2(5.75, -3.2),
      new THREE.Vector2(5.6, -0.5),
      new THREE.Vector2(4.5, 1.6),
      new THREE.Vector2(0.0, 1.6)
    ];
    const liquidMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: new THREE.Color(0.22, 1.45, 0.45),
      emissiveIntensity: 1.0,
      roughness: 0.18,
      metalness: 0.08
    });
    const liquid = new THREE.Mesh(new THREE.LatheGeometry(liquidProfile, 16), liquidMat);
    g.add(liquid);

    // Bright blooming inner core & potion bubbles for unmistakable glow
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 2.25, 0.75) });
    const meniscus = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.3, 0.45, 16), glowMat);
    meniscus.position.y = 1.65;
    meniscus.userData.noShadow = true;
    g.add(meniscus);

    const bubblePositions = [
      [-1.8, -3.2, 2.0, 0.85],
      [2.1, -1.6, 1.6, 0.65],
      [0.4, -4.6, -1.8, 0.7]
    ];
    for (const [bx, by, bz, br] of bubblePositions) {
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(br, 8, 8), glowMat);
      bubble.position.set(bx, by, bz);
      bubble.userData.noShadow = true;
      g.add(bubble);
    }

    // Gold neck collar ring + warm wooden cork stopper
    const neckCollar = new THREE.Mesh(
      new THREE.TorusGeometry(2.55, 0.48, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.72, roughness: 0.24 })
    );
    neckCollar.rotation.x = Math.PI / 2;
    neckCollar.position.y = 5.1;
    g.add(neckCollar);

    const cork = new THREE.Mesh(
      new THREE.CylinderGeometry(2.25, 1.75, 3.6, 12),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.88, metalness: 0.02 })
    );
    cork.position.y = 9.5;
    g.add(cork);

    // Front & back glowing "+" health cross badge on the bottle belly
    const crossMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.4, 1.6) });
    for (const side of [-1, 1]) {
      const crossGroup = new THREE.Group();
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.6, 0.5), crossMat);
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.15, 0.5), crossMat);
      vBar.userData.noShadow = true;
      hBar.userData.noShadow = true;
      crossGroup.add(vBar, hBar);
      crossGroup.position.set(0, -2.0, side * 6.35);
      g.add(crossGroup);
    }

    g.userData.liquid = liquid;
  } else {
    // Empty glass bottle: crisp specular reflection band + open rim (no cork, no liquid)
    const glintMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.7
    });
    const glint = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 0.45), glintMat);
    glint.position.set(4.5, -2.2, 3.8);
    glint.rotation.y = Math.PI / 4;
    glint.userData.noShadow = true;
    g.add(glint);

    // Subtle open-neck dark opening cue
    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.7, 0.4, 12),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.55 })
    );
    hole.position.y = 8.4;
    hole.userData.noShadow = true;
    g.add(hole);
  }

  return _enableShadows(g);
}

function _makeBatMesh(THREE) {
  const g = new THREE.Group();

  // Classic GetAmped wooden slugger bat built from pommel (y = -13) to dome tip (y = +14.5)
  const batProfile = [
    new THREE.Vector2(0.0, -13.2),
    new THREE.Vector2(2.15, -13.0),
    new THREE.Vector2(2.15, -12.0),
    new THREE.Vector2(1.3, -11.4),
    new THREE.Vector2(1.38, -4.5),
    new THREE.Vector2(2.15, 1.8),
    new THREE.Vector2(3.1, 7.6),
    new THREE.Vector2(3.35, 11.8),
    new THREE.Vector2(2.95, 13.7),
    new THREE.Vector2(1.8, 14.5),
    new THREE.Vector2(0.0, 14.8)
  ];
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.34,
    metalness: 0.08
  });
  const body = new THREE.Mesh(new THREE.LatheGeometry(batProfile, 16), woodMat);
  g.add(body);

  // Dark matte grip tape around the handle with wrapped rib rings
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.88,
    metalness: 0.05
  });
  const gripSleeve = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.44, 7.6, 12), gripMat);
  gripSleeve.position.y = -7.8;
  g.add(gripSleeve);

  const tapeBandMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.78
  });
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.22, 6, 14), tapeBandMat);
    ring.rotation.x = Math.PI / 2 + 0.24;
    ring.position.y = -10.5 + i * 1.85;
    g.add(ring);
  }

  // Bright red & cream slugger accent stripes on the barrel sweet spot
  const stripeRed = new THREE.Mesh(
    new THREE.CylinderGeometry(3.26, 3.16, 2.2, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.12 })
  );
  stripeRed.position.y = 8.4;
  const stripeGold = new THREE.Mesh(
    new THREE.CylinderGeometry(3.05, 2.94, 1.1, 16),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.28, metalness: 0.25 })
  );
  stripeGold.position.y = 6.3;
  g.add(stripeRed, stripeGold);

  return _enableShadows(g);
}

function _makeHammerMesh(THREE) {
  const g = new THREE.Group();

  // Sturdy handle from bottom pommel (y = -12) up into the giant head (y = +11)
  const shaftMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.45,
    metalness: 0.1
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.55, 22.5, 12), shaftMat);
  shaft.position.y = -1.2;
  g.add(shaft);

  // Dark grip wrap + gold pommel cap at bottom of handle
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(1.8, 1.72, 7.2, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
  );
  grip.position.y = -8.2;
  const pommel = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.72, roughness: 0.24 })
  );
  pommel.position.y = -12.3;
  g.add(grip, pommel);

  // Chunky metallic collar where handle meets hammer head
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.76,
    roughness: 0.22
  });
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.4, 3.2, 12), goldMat);
  collar.position.y = 4.6;
  g.add(collar);

  // Giant Toy Hammer Head: axis along Z so when tilted x = +PI/2 in hand, striking faces hit along Y!
  const headGroup = new THREE.Group();
  headGroup.position.y = 10.6;

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.22,
    metalness: 0.18
  });
  const headDrum = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 16.5, 18), headMat);
  headDrum.rotation.x = Math.PI / 2;
  headGroup.add(headDrum);

  // Center yellow stripe band around the middle of the red hammer barrel
  const centerBand = new THREE.Mesh(
    new THREE.CylinderGeometry(7.05, 7.05, 3.0, 18),
    goldMat
  );
  centerBand.rotation.x = Math.PI / 2;
  headGroup.add(centerBand);

  // Gold rings + bright toy-yellow impact faces on both ends
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    roughness: 0.26,
    metalness: 0.2
  });
  const studMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.55, 0.25) });

  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6.85, 0.92, 10, 20), goldMat);
    ring.position.z = side * 7.6;
    headGroup.add(ring);

    const face = new THREE.Mesh(new THREE.CylinderGeometry(6.1, 6.3, 1.2, 18), faceMat);
    face.rotation.x = Math.PI / 2;
    face.position.z = side * 8.45;
    headGroup.add(face);

    const stud = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), studMat);
    stud.scale.set(1, 1, 0.45);
    stud.position.z = side * 9.15;
    stud.userData.noShadow = true;
    headGroup.add(stud);
  }

  g.add(headGroup);
  return _enableShadows(g);
}

function _makePistolMesh(THREE) {
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x0891b2,
    metalness: 0.68,
    roughness: 0.22
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.55,
    roughness: 0.28
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.55,
    roughness: 0.42
  });
  const cyanGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.28, 1.95, 2.6)
  });

  // Angled ergonomic pistol grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(3.4, 7.6, 4.4), darkMat);
  grip.position.set(0, -4.4, -3.4);
  grip.rotation.x = 0.28;
  g.add(grip);

  const gripCap = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.3, 4.9), bodyMat);
  gripCap.position.set(0, -8.1, -4.4);
  gripCap.rotation.x = 0.28;
  g.add(gripCap);

  // Trigger guard
  const guard = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 4.2), darkMat);
  guard.position.set(0, -3.5, 0.4);
  g.add(guard);

  // Main sci-fi receiver chassis (pointing along +Z)
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(4.6, 5.2, 12.6), bodyMat);
  receiver.position.set(0, 0.6, 0.8);
  g.add(receiver);

  // Sleek white armor cheek plates
  for (const s of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.6, 9.2), plateMat);
    plate.position.set(s * 2.45, 0.9, 1.2);
    g.add(plate);

    // Blooming cyan energy coil strips on sides
    const coil = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.2, 6.2), cyanGlowMat);
    coil.position.set(s * 2.65, 1.2, 2.0);
    coil.userData.noShadow = true;
    g.add(coil);
  }

  // Top holo-sight rail + glowing cyan power cell
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 8.4), darkMat);
  topRail.position.set(0, 3.7, 0.5);
  const topCore = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 5.6), cyanGlowMat);
  topCore.position.set(0, 4.4, 0.8);
  topCore.userData.noShadow = true;
  g.add(topRail, topCore);

  // Extended futuristic cyan plasma barrel + dark shroud
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.05, 8.6, 14), bodyMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.9, 10.6);
  g.add(barrel);

  const shroud = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 6.2), darkMat);
  shroud.position.set(0, -0.7, 9.6);
  g.add(shroud);

  // Muzzle collar & blooming plasma emitter tip
  const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.45, 8, 16), plateMat);
  muzzleRing.position.set(0, 0.9, 14.5);
  const muzzleCore = new THREE.Mesh(new THREE.SphereGeometry(1.45, 10, 10), cyanGlowMat);
  muzzleCore.position.set(0, 0.9, 14.9);
  muzzleCore.userData.noShadow = true;
  g.add(muzzleRing, muzzleCore);

  g.userData.muzzle = muzzleCore;
  return _enableShadows(g);
}

function _makeBombMesh(THREE) {
  const g = new THREE.Group();

  // Glossy dark cast-iron sphere
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.68,
    roughness: 0.25
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(8.5, 18, 16), ironMat);
  g.add(sphere);

  // High-visibility orange hazard belt & glowing warning rivets
  const hazardRing = new THREE.Mesh(
    new THREE.TorusGeometry(8.45, 0.72, 8, 24),
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.65,
      roughness: 0.3
    })
  );
  hazardRing.rotation.x = Math.PI / 2;
  g.add(hazardRing);

  const capMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.75,
    roughness: 0.28
  });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.7, 2.8, 12), capMat);
  cap.position.y = 8.4;
  g.add(cap);

  // Curved braided rope fuse arching out from top cap
  const fuseCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 9.6, 0),
    new THREE.Vector3(2.8, 14.2, 1.2),
    new THREE.Vector3(6.2, 13.0, 2.0)
  );
  const fuseGeo = new THREE.TubeGeometry(fuseCurve, 12, 0.72, 8, false);
  const fuseMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.9 });
  const fuse = new THREE.Mesh(fuseGeo, fuseMat);
  g.add(fuse);

  // Blooming animated-ready spark cluster at fuse tip
  const sparkGroup = new THREE.Group();
  sparkGroup.position.set(6.2, 13.0, 2.0);
  const innerSpark = new THREE.Mesh(
    new THREE.SphereGeometry(2.0, 10, 10),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 2.25, 0.65) })
  );
  innerSpark.userData.noShadow = true;
  const outerSparkMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.5, 0.75, 0.15)
  });
  const star1 = new THREE.Mesh(new THREE.OctahedronGeometry(3.1, 0), outerSparkMat);
  star1.scale.set(1.35, 0.55, 0.55);
  star1.userData.noShadow = true;
  const star2 = new THREE.Mesh(new THREE.OctahedronGeometry(3.1, 0), outerSparkMat);
  star2.scale.set(0.55, 1.35, 0.55);
  star2.userData.noShadow = true;
  const star3 = new THREE.Mesh(new THREE.OctahedronGeometry(3.1, 0), outerSparkMat);
  star3.scale.set(0.55, 0.55, 1.35);
  star3.userData.noShadow = true;
  sparkGroup.add(innerSpark, star1, star2, star3);
  g.add(sparkGroup);

  g.userData.fuseSpark = sparkGroup;
  return _enableShadows(g);
}

function _makeIceOrbMesh(THREE) {
  const g = new THREE.Group();

  // Faceted translucent frost crystal outer shell
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.1,
    metalness: 0.28,
    transparent: true,
    opacity: 0.78
  });
  const outerCrystal = new THREE.Mesh(new THREE.IcosahedronGeometry(7.8, 0), crystalMat);
  g.add(outerCrystal);

  // Blooming icy core nucleus inside
  const coreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.55, 2.05, 2.8)
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(4.4, 0), coreMat);
  core.userData.noShadow = true;
  g.add(core);

  // Jagged crystalline frost spikes protruding around the orb for instant silhouette readability
  const spikeMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.35
  });
  const spikeDirs = [
    [0, 1, 0],
    [0, -1, 0],
    [1, 0.2, 0],
    [-1, 0.2, 0],
    [0, -0.15, 1],
    [0, -0.15, -1]
  ];
  const up = new THREE.Vector3(0, 1, 0);
  for (const [dx, dy, dz] of spikeDirs) {
    const dir = new THREE.Vector3(dx, dy, dz).normalize();
    const spike = new THREE.Mesh(new THREE.ConeGeometry(2.15, 5.8, 5), spikeMat);
    spike.position.copy(dir).multiplyScalar(8.6);
    spike.quaternion.setFromUnitVectors(up, dir);
    g.add(spike);
  }

  // Tilted blooming frost halo ring encircling the orb
  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(10.2, 0.62, 8, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.75, 2.5) })
  );
  orbitRing.rotation.set(Math.PI / 2.6, 0.35, 0.2);
  orbitRing.userData.noShadow = true;
  g.add(orbitRing);

  g.userData.frostCore = core;
  g.userData.orbitRing = orbitRing;
  return _enableShadows(g);
}

function _makeRocketMesh(THREE) {
  const g = new THREE.Group();

  const redArmorMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    metalness: 0.62,
    roughness: 0.24
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.34
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.78,
    roughness: 0.22
  });
  const warheadGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.6, 0.95, 0.2)
  });

  // Ergonomic handle underneath the launcher pod
  const grip = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6.8, 3.8), gunmetalMat);
  grip.position.set(0, -5.8, -1.8);
  grip.rotation.x = 0.2;
  g.add(grip);

  // Armored crimson quad-tube pod casing (aims along +Z)
  const podBody = new THREE.Mesh(new THREE.BoxGeometry(9.6, 8.8, 14.5), redArmorMat);
  podBody.position.set(0, 0.8, 1.5);
  g.add(podBody);

  // Dark metallic front & rear reinforcement collars
  for (const zPos of [-5.6, 8.5]) {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(10.3, 9.5, 1.8), gunmetalMat);
    collar.position.set(0, 0.8, zPos);
    g.add(collar);
  }

  // Gold armor trim rails on left/right sides + top sight bar
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.4, 11.2), goldMat);
    rail.position.set(s * 5.05, 0.8, 1.5);
    g.add(rail);
  }
  const topSight = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 6.4), gunmetalMat);
  topSight.position.set(0, 6.0, 2.2);
  g.add(topSight);

  // 2x2 quad micro-rocket launch tubes with glowing fiery warhead tips
  const offsets = [
    [-2.2, 2.6],
    [2.2, 2.6],
    [-2.2, -1.0],
    [2.2, -1.0]
  ];
  for (const [ox, oy] of offsets) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 3.2, 12), gunmetalMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(ox, oy, 9.8);
    g.add(tube);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(1.35, 3.2, 10), warheadGlowMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(ox, oy, 11.6);
    tip.userData.noShadow = true;
    g.add(tip);
  }

  // Glowing rear exhaust core
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.2, 1.2, 12), warheadGlowMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0, 0.8, -6.6);
  exhaust.userData.noShadow = true;
  g.add(exhaust);

  const muzzleRef = new THREE.Group();
  muzzleRef.position.set(0, 0.8, 12.2);
  g.add(muzzleRef);
  g.userData.muzzle = muzzleRef;
  return _enableShadows(g);
}

function _makeShieldMesh(THREE) {
  const g = new THREE.Group();

  const redMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    metalness: 0.72,
    roughness: 0.2
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.82,
    roughness: 0.16
  });
  const blueMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    metalness: 0.74,
    roughness: 0.2
  });
  const rimGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.35, 1.95, 2.65)
  });

  // Concentric curved vibranium disc layers (flat in XZ, face along +Y / -Y for frisbee flight)
  const outerRed = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 10.6, 1.35, 28), redMat);
  g.add(outerRed);

  const silverRing = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.6, 1.65, 28), silverMat);
  silverRing.position.y = 0.08;
  g.add(silverRing);

  const innerRed = new THREE.Mesh(new THREE.CylinderGeometry(6.3, 6.4, 1.95, 28), redMat);
  innerRed.position.y = 0.16;
  g.add(innerRed);

  const centerBlue = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.2, 2.25, 24), blueMat);
  centerBlue.position.y = 0.24;
  g.add(centerBlue);

  // Glowing vibranium star emblem on both faces
  for (const side of [-1, 1]) {
    const starA = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), rimGlowMat);
    starA.scale.set(1.0, 0.24, 1.0);
    starA.position.y = side * 1.32;
    starA.userData.noShadow = true;
    const starB = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), rimGlowMat);
    starB.scale.set(1.0, 0.24, 1.0);
    starB.rotation.y = Math.PI / 4;
    starB.position.y = side * 1.32;
    starB.userData.noShadow = true;
    g.add(starA, starB);
  }

  // Luminous cyan energy edge rim so ricochets read unmistakably in flight
  const edgeRim = new THREE.Mesh(new THREE.TorusGeometry(10.85, 0.48, 8, 32), rimGlowMat);
  edgeRim.rotation.x = Math.PI / 2;
  edgeRim.userData.noShadow = true;
  g.add(edgeRim);

  g.userData.orbitRing = edgeRim;
  return _enableShadows(g);
}

function _makeMjolnirMesh(THREE) {
  const g = new THREE.Group();

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.76,
    metalness: 0.12
  });
  const uruMetalMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.86,
    roughness: 0.2
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.78,
    roughness: 0.28
  });
  const violetGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.45, 0.65, 2.75)
  });
  const boltGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.55, 2.05, 2.9)
  });

  // Short stout mythic handle with leather rings & metallic pommel
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.45, 17.5, 12), leatherMat);
  shaft.position.y = -2.0;
  g.add(shaft);

  for (let i = 0; i < 4; i++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.24, 6, 14), darkMetalMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = -8.2 + i * 3.1;
    g.add(band);
  }

  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 1.85, 2.4, 12), uruMetalMat);
  pommel.position.y = -11.4;
  g.add(pommel);

  // Wrist leather loop at bottom of pommel
  const strap = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.42, 6, 14), leatherMat);
  strap.position.y = -14.1;
  g.add(strap);

  // Heavy beveled mythic warhammer head (striking faces along Z so swinging in hand slams cleanly)
  const headGroup = new THREE.Group();
  headGroup.position.y = 9.4;

  const coreBlock = new THREE.Mesh(new THREE.BoxGeometry(9.6, 9.2, 15.6), uruMetalMat);
  headGroup.add(coreBlock);

  // Chamfered top/bottom & side armor plates
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.2, 13.8), darkMetalMat);
  topCap.position.y = 5.0;
  const botCap = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.2, 13.8), darkMetalMat);
  botCap.position.y = -5.0;
  headGroup.add(topCap, botCap);

  // Glowing violet-cyan lightning rune bands & end plates
  for (const s of [-1, 1]) {
    const facePlate = new THREE.Mesh(new THREE.BoxGeometry(8.0, 7.6, 1.2), darkMetalMat);
    facePlate.position.z = s * 8.15;
    headGroup.add(facePlate);

    const runeFrame = new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.8, 0.55), violetGlowMat);
    runeFrame.position.z = s * 8.65;
    runeFrame.userData.noShadow = true;
    headGroup.add(runeFrame);

    const sideRune = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.2, 10.6), boltGlowMat);
    sideRune.position.x = s * 4.95;
    sideRune.userData.noShadow = true;
    headGroup.add(sideRune);
  }

  // Crackling storm halo ring around the hammer head
  const stormHalo = new THREE.Mesh(new THREE.TorusGeometry(9.8, 0.45, 8, 24), violetGlowMat);
  stormHalo.rotation.set(0.35, 0.25, 0.4);
  stormHalo.userData.noShadow = true;
  headGroup.add(stormHalo);

  g.add(headGroup);
  g.userData.orbitRing = stormHalo;
  return _enableShadows(g);
}

/**
 * Builds the bare 3D Three.js model for any item `type` (without floor halo ring).
 * Prefers sculpted Blender `.glb` weapon geometry (with baked vertex colors + toon cel-shading +
 * comic outline) once loaded via `registerBlenderWeaponGeoms`, falling back instantaneously to
 * procedural meshes while loading.
 */
export function buildItemModel(THREE, type) {
  const blenderMesh = _makeBlenderWeaponGroup(THREE, type);
  if (blenderMesh) return blenderMesh;

  switch (type) {
    case 'bottle':
      return _makeBottleMesh(THREE, { filled: true });
    case 'emptyBottle':
      return _makeBottleMesh(THREE, { filled: false });
    case 'bat':
      return _makeBatMesh(THREE);
    case 'hammer':
      return _makeHammerMesh(THREE);
    case 'pistol':
      return _makePistolMesh(THREE);
    case 'bomb':
      return _makeBombMesh(THREE);
    case 'iceOrb':
      return _makeIceOrbMesh(THREE);
    case 'rocket':
      return _makeRocketMesh(THREE);
    case 'shield':
      return _makeShieldMesh(THREE);
    case 'mjolnir':
      return _makeMjolnirMesh(THREE);
    default:
      return _makeBottleMesh(THREE, { filled: true });
  }
}

/** Applies the heroic floating arena pickup orientation & scale for any item `type`. */
export function applyArenaItemPose(model, type) {
  if (!model) return model;
  if (type === 'bat') {
    model.rotation.z = 0.55;
    model.position.y = 2.5;
  } else if (type === 'hammer') {
    model.rotation.z = 0.42;
    model.rotation.y = 0.35;
    model.position.y = 1.5;
    model.scale.setScalar(0.95);
  } else if (type === 'pistol') {
    model.rotation.x = -0.22;
    model.rotation.y = 0.35;
    model.position.y = 2.5;
    model.scale.setScalar(1.08);
  } else if (type === 'bottle' || type === 'emptyBottle') {
    model.rotation.z = 0.14;
    model.position.y = 1.5;
    model.scale.setScalar(1.08);
  } else if (type === 'bomb') {
    model.position.y = 1.0;
  } else if (type === 'iceOrb') {
    model.position.y = 2.0;
  } else if (type === 'rocket') {
    model.rotation.x = -0.2;
    model.rotation.y = 0.3;
    model.position.y = 2.5;
    model.scale.setScalar(1.0);
  } else if (type === 'shield') {
    model.rotation.x = 0.95;
    model.rotation.z = 0.25;
    model.position.y = 3.0;
    model.scale.setScalar(1.02);
  } else if (type === 'mjolnir') {
    model.rotation.z = 0.44;
    model.rotation.y = 0.35;
    model.position.y = 2.0;
    model.scale.setScalar(1.0);
  }
  return model;
}

// ---------------------------------------------------------------------------
// Exported Arena Pickup & Fighter-Mounted Weapon Mesh Builders
// ---------------------------------------------------------------------------

/**
 * Builds a complete floating arena pickup `THREE.Group` for `scene3d.js`.
 * - `group.children[0]` is the rotating 3D item sub-group (compatible with `g.children[0].rotation.y = it.rot`)
 * - `group.children[1]` is the inner glowing floor halo ring colored by `item.color`
 * - Also includes a tall floating glowing beacon pillar & a pulsing 2-tile outer pickup ring
 *   so grabbable bottles and weapons read unmistakably from across the entire arena.
 */
export function buildArenaItemMesh(THREE, item) {
  const type = typeof item === 'string' ? item : (item && item.type) || 'bottle';
  const def = ITEM_MAP[type] || ITEM_MAP.bottle;
  const color = (item && item.color) || def.color;

  const baseColor = new THREE.Color(color);
  const brightColor = baseColor.clone().lerp(new THREE.Color(0xffffff), 0.52);
  const additive = THREE.AdditiveBlending;

  const root = new THREE.Group();
  const spinGroup = new THREE.Group();
  const model = applyArenaItemPose(buildItemModel(THREE, def.type), def.type);

  spinGroup.add(model);

  // 1. Inner glowing floor halo ring (kept at root.children[1] for full compatibility)
  const haloGeo = new THREE.RingGeometry(12.5, 17.2, 36);
  haloGeo.rotateX(-Math.PI / 2);
  const haloMat = new THREE.MeshBasicMaterial({
    color: baseColor.clone(),
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: additive
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.position.y = -10;
  halo.castShadow = false;
  halo.receiveShadow = false;
  halo.userData.noShadow = true;

  // 2. Pulsing 2-tile outer pickup ring (clearly telegraphs the ~2-tile grab range)
  const outerRingGroup = new THREE.Group();
  outerRingGroup.position.y = -9.8;

  const outerRingGeo = new THREE.RingGeometry(46, 52.5, 48);
  outerRingGeo.rotateX(-Math.PI / 2);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: baseColor.clone(),
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: additive
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRing.castShadow = false;
  outerRing.receiveShadow = false;
  outerRing.userData.noShadow = true;

  const echoRingGeo = new THREE.RingGeometry(31, 34.5, 40);
  echoRingGeo.rotateX(-Math.PI / 2);
  const echoRingMat = new THREE.MeshBasicMaterial({
    color: brightColor.clone(),
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: additive
  });
  const echoRing = new THREE.Mesh(echoRingGeo, echoRingMat);
  echoRing.position.y = 0.15;
  echoRing.castShadow = false;
  echoRing.receiveShadow = false;
  echoRing.userData.noShadow = true;

  outerRingGroup.add(outerRing, echoRing);

  // 3. Floating glowing vertical beacon pillar (instant visibility across the whole arena)
  const beaconGroup = new THREE.Group();
  beaconGroup.position.y = -10;

  const floorGlowGeo = new THREE.CircleGeometry(16, 28);
  floorGlowGeo.rotateX(-Math.PI / 2);
  const floorGlowMat = new THREE.MeshBasicMaterial({
    color: baseColor.clone(),
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: additive
  });
  const floorGlow = new THREE.Mesh(floorGlowGeo, floorGlowMat);
  floorGlow.position.y = -0.1;
  floorGlow.castShadow = false;
  floorGlow.receiveShadow = false;
  floorGlow.userData.noShadow = true;

  const beaconOuterMat = new THREE.MeshBasicMaterial({
    color: baseColor.clone(),
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: additive
  });
  const beaconOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(6.2, 13.8, 86, 18, 1, true),
    beaconOuterMat
  );
  beaconOuter.position.y = 43;
  beaconOuter.castShadow = false;
  beaconOuter.receiveShadow = false;
  beaconOuter.userData.noShadow = true;

  const beaconCoreMat = new THREE.MeshBasicMaterial({
    color: brightColor.clone(),
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: additive
  });
  const beaconCore = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 5.0, 94, 14, 1, true),
    beaconCoreMat
  );
  beaconCore.position.y = 47;
  beaconCore.castShadow = false;
  beaconCore.receiveShadow = false;
  beaconCore.userData.noShadow = true;

  const beaconRingGeo = new THREE.RingGeometry(9.2, 11.8, 28);
  beaconRingGeo.rotateX(-Math.PI / 2);
  const beaconRingMat = new THREE.MeshBasicMaterial({
    color: brightColor.clone(),
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: additive
  });
  const beaconRing = new THREE.Mesh(beaconRingGeo, beaconRingMat);
  beaconRing.position.y = 34;
  beaconRing.castShadow = false;
  beaconRing.receiveShadow = false;
  beaconRing.userData.noShadow = true;

  beaconGroup.add(floorGlow, beaconOuter, beaconCore, beaconRing);

  // Smooth pulse animation (self-driven on render and also callable via userData.updatePickupVisual)
  const pulsePhase = Math.random() * Math.PI * 2;
  let lastUpdateSec = -1;
  const updatePickupVisual = (timeSec) => {
    const t = typeof timeSec === 'number'
      ? timeSec
      : (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
    if (Math.abs(t - lastUpdateSec) < 0.004) return;
    lastUpdateSec = t;

    const wave = 0.5 + 0.5 * Math.sin(t * 3.8 + pulsePhase);
    const echoCycle = ((t * 0.85 + pulsePhase) % 1 + 1) % 1;

    // Outer 2-tile ring gently breathes in scale and brightness
    const outerScale = 0.9 + wave * 0.18;
    outerRing.scale.set(outerScale, 1, outerScale);
    outerRingMat.opacity = 0.28 + wave * 0.38;

    // Inner echo ring ripples outward from item center toward the 2-tile perimeter
    const echoScale = 0.55 + echoCycle * 0.95;
    echoRing.scale.set(echoScale, 1, echoScale);
    echoRingMat.opacity = (1 - echoCycle) * 0.48;

    // Beacon pillar & rising accent ring shimmer softly
    const beamBreath = 0.92 + wave * 0.16;
    beaconOuter.scale.set(beamBreath, 1, beamBreath);
    beaconOuterMat.opacity = 0.14 + wave * 0.14;
    beaconCoreMat.opacity = 0.24 + wave * 0.2;
    haloMat.opacity = 0.68 + wave * 0.28;

    beaconRing.position.y = 14 + echoCycle * 52;
    const ringScale = 1.0 - echoCycle * 0.36;
    beaconRing.scale.set(ringScale, 1, ringScale);
    beaconRingMat.opacity = Math.sin(echoCycle * Math.PI) * 0.62;
  };

  outerRing.onBeforeRender = () => {
    updatePickupVisual();
  };

  root.add(spinGroup, halo, outerRingGroup, beaconGroup);
  root.userData = {
    type: def.type,
    model: spinGroup,
    innerModel: model,
    halo,
    outerRing,
    outerRingGroup,
    echoRing,
    beacon: beaconGroup,
    beaconOuter,
    beaconCore,
    beaconRing,
    updatePickupVisual,
    fuseSpark: model.userData.fuseSpark || null,
    orbitRing: model.userData.orbitRing || null
  };

  return root;
}

/**
 * Builds right-hand weapon meshes `{ bat, hammer, pistol, bottle, emptyBottle, rocket, shield, mjolnir }`
 * positioned & oriented to mount directly on `rArm` in `scene3d.js`.
 * All returned meshes start with `visible = false`.
 */
export function buildHeldItemMeshes(THREE) {
  // 1. Slugger Bat — grip seated in right fist (0.6, -11.2, 2.0), barrel extending along +Z
  const bat = new THREE.Group();
  const batModel = buildItemModel(THREE, 'bat');
  batModel.rotation.x = Math.PI / 2;
  batModel.position.set(0, 0, 11.2);
  bat.add(batModel);
  bat.position.set(0.6, -11.2, 2.2);
  bat.visible = false;

  // 2. Giant Toy Hammer — grip seated in right fist, red/gold drum head out front with vertical striking faces
  const hammer = new THREE.Group();
  const hammerModel = buildItemModel(THREE, 'hammer');
  hammerModel.rotation.x = Math.PI / 2;
  hammerModel.position.set(0, 0, 10.6);
  hammerModel.scale.setScalar(0.95);
  hammer.add(hammerModel);
  hammer.position.set(0.6, -11.2, 2.4);
  hammer.visible = false;

  // 3. Beam Pistol — grip seated in right fist, glowing cyan barrel aimed forward along +Z
  const pistol = new THREE.Group();
  const pistolModel = _makePistolMesh(THREE);
  pistolModel.position.set(0, 4.0, 5.2);
  pistolModel.scale.setScalar(0.92);
  pistol.add(pistolModel);
  pistol.position.set(0.6, -11.4, 2.2);
  pistol.visible = false;
  pistol.userData.muzzle = pistolModel.userData.muzzle;

  // 4. Health Potion Bottle — clutched upright in right hand, ready to drink or toss
  const bottle = new THREE.Group();
  const bottleModel = buildItemModel(THREE, 'bottle');
  bottleModel.scale.setScalar(0.8);
  bottleModel.rotation.x = 0.26;
  bottle.add(bottleModel);
  bottle.position.set(0.6, -10.8, 4.2);
  bottle.visible = false;

  // 5. Empty Glass Bottle — same grip placement as full bottle, ready to hurl & shatter
  const emptyBottle = new THREE.Group();
  const emptyBottleModel = buildItemModel(THREE, 'emptyBottle');
  emptyBottleModel.scale.setScalar(0.8);
  emptyBottleModel.rotation.x = 0.26;
  emptyBottle.add(emptyBottleModel);
  emptyBottle.position.set(0.6, -10.8, 4.2);
  emptyBottle.visible = false;

  // 6. Micro Rocket Pod — quad-tube crimson launcher aimed forward along +Z
  const rocket = new THREE.Group();
  const rocketModel = buildItemModel(THREE, 'rocket');
  rocketModel.position.set(0, 4.8, 5.4);
  rocketModel.scale.setScalar(0.86);
  rocket.add(rocketModel);
  rocket.position.set(0.6, -11.4, 2.2);
  rocket.visible = false;
  rocket.userData.muzzle = rocketModel.userData.muzzle;

  // 7. Vibranium Disc — strapped along right forearm/hand facing outward, ready to sling
  const shield = new THREE.Group();
  const shieldModel = buildItemModel(THREE, 'shield');
  shieldModel.rotation.z = Math.PI / 2;
  shieldModel.scale.setScalar(0.9);
  shield.add(shieldModel);
  shield.position.set(2.8, -9.2, 3.6);
  shield.visible = false;

  // 8. Thunder Hammer (Mjolnir) — grip seated in right fist, rune-etched warhammer head out front
  const mjolnir = new THREE.Group();
  const mjolnirModel = buildItemModel(THREE, 'mjolnir');
  mjolnirModel.rotation.x = Math.PI / 2;
  mjolnirModel.position.set(0, 0, 9.8);
  mjolnirModel.scale.setScalar(0.95);
  mjolnir.add(mjolnirModel);
  mjolnir.position.set(0.6, -11.2, 2.4);
  mjolnir.visible = false;

  return { bat, hammer, pistol, bottle, emptyBottle, rocket, shield, mjolnir };
}

/**
 * Builds the overhead held explosive mesh group for `bomb` (Mega Bomb) and `iceOrb` (Frost Bomb).
 * Mount on `body` at `(0, 34 * sc.h, 2)` in `scene3d.js`. Starts with `visible = false`.
 * Switch active explosive visual via `group.userData.setType('bomb' | 'iceOrb')`.
 */
export function buildHeldHeadBomb(THREE) {
  const root = new THREE.Group();
  root.position.set(0, 34, 2);
  root.visible = false;

  const bomb = _makeBombMesh(THREE);
  bomb.scale.setScalar(0.92);
  bomb.visible = true;

  const iceOrb = _makeIceOrbMesh(THREE);
  iceOrb.scale.setScalar(0.92);
  iceOrb.visible = false;

  root.add(bomb, iceOrb);

  const setType = (type) => {
    const isIce = type === 'iceOrb';
    bomb.visible = !isIce;
    iceOrb.visible = isIce;
  };

  root.userData = {
    bomb,
    iceOrb,
    fuseSpark: bomb.userData.fuseSpark || null,
    orbitRing: iceOrb.userData.orbitRing || null,
    setType
  };

  return root;
}
