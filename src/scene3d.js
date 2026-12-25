import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  getToonGradient,
  getFaceTexture,
  getTorsoTexture,
  getArenaFloorTexture,
  getPlatformSideTexture,
  getBannerTexture,
  getBillboardTexture,
  getCyberWetRoughnessTexture,
  getSciFiFloorGridTexture,
  getLightBeamTexture,
  getOceanWaveTexture,
  getLavaGlowVeinsTexture,
  getLobbyRingTexture
} from './textures.js';
import {
  buildArenaDecor,
  ARENA_THEME_LIGHTING,
  registerBlenderArenaProps,
  buildBlenderStageProps
} from './arenas.js';
import { buildAnimeHeadgear } from './skins.js';
import {
  buildArenaItemMesh,
  buildHeldItemMeshes,
  buildHeldHeadBomb,
  buildItemModel,
  registerBlenderWeaponGeoms,
  applyArenaItemPose
} from './items.js';
import {
  loadSkinnedFighter,
  isSkinnedFighterLoaded,
  createSkinnedInstance,
  fighterAnimState
} from './skinned.js';

// Shared Blender 4.0 Sculpted Asset Caches (non-blocking async load with instant procedural fallback)
const BLENDER_FIGHTER_GEOMS = {};
const BLENDER_WEAPON_GEOMS = {};
const BLENDER_HEADGEAR_GEOMS = {};
const BLENDER_ARENA_PROP_GEOMS = {};
const CUSTOM_SKIN_GLBS = new Map();
const CUSTOM_SKIN_MANIFEST = { loaded: false, skins: {} };

// 4 Sculpted Chibi Torso Armor Archetypes (exact Torso pivot (0,0,0) in /models/chibi_fighter.glb)
const TORSO_MECHA_SKINS = new Set(['ironmech', 'amber', 'cyberpunk']);
const TORSO_NINJA_SKINS = new Set(['shinobi', 'lightningclan', 'scythelord', 'reaper', 'slayer', 'sakura', 'cobalt', 'surveyblade']);
const TORSO_HERO_SKINS  = new Set(['solarknight', 'nightbat', 'valkyrie', 'vikingking', 'goldking', 'onepunch', 'spiderred']);

// Sculpted Blender Headgear & Wings Skin Mapping (/models/headgear.glb)
const BLENDER_HEADGEAR_SKIN_MAP = {
  ironmech:      { mesh: 'MechaHelm',      metallic: true,  hideFace: true,  hideEars: true },
  nightbat:      { mesh: 'BatCowl',        metallic: false, hideFace: false, hideEars: true },
  valkyrie:      { mesh: 'ValkyrieHelm',   metallic: true,  hideFace: false, hideEars: true, wings: 'ValkyrieWings' },
  vikingking:    { mesh: 'VikingHelm',     metallic: false, hideFace: false, hideEars: true },
  scythelord:    { mesh: 'ReaperHood',     metallic: false, hideFace: false, hideEars: true },
  kitsuneblade:  { mesh: 'KitsuneMask',    metallic: false, hideFace: false, hideEars: false },
  pirate:        { mesh: 'StrawHat',       metallic: false, hideFace: false, hideEars: false },
  cyberpunk:     { mesh: 'CyberVisor',     metallic: false, hideFace: false, hideEars: false },
  saiyan:        { mesh: 'SuperSpikyHair', metallic: false, hideFace: false, hideEars: false },
  shinobi:       { mesh: 'SpikyHair',      tintHair: true,  hideFace: false, hideEars: false },
  lightningclan: { mesh: 'SpikyHair',      tintHair: true,  hideFace: false, hideEars: false },
  cursedeyes:    { mesh: 'SpikyHair',      tintHair: true,  hideFace: false, hideEars: false },
  reaper:        { mesh: 'SpikyHair',      tintHair: true,  hideFace: false, hideEars: false },
  slayer:        { mesh: 'SpikyHair',      tintHair: true,  hideFace: false, hideEars: false },
  solarknight:   { mesh: 'SpikyHair',      tintHair: true,  hideFace: false, hideEars: false },
  crimson:       { mesh: 'SpikyHair',      tintHair: true,  hideFace: false, hideEars: false },
  cobalt:        { mesh: 'SpikyHair',      tintHair: true,  hideFace: false, hideEars: false },
  emerald:       { mesh: 'SpikyHair',      tintHair: true,  hideFace: false, hideEars: false },
  amber:         { mesh: 'SpikyHair',      tintHair: true,  hideFace: false, hideEars: false }
};

export class Scene3D {
  constructor(container) {
    this.container = container;
    this.qualityMode = 'high';
    this.highQuality = true;
    this.useComposer = false;
    this.width = Math.max(300, window.innerWidth);
    this.height = Math.max(300, window.innerHeight);
    this.isLandscape = (this.width / this.height) > 1.15;

    this.scene = new THREE.Scene();
    this._baseFov = this.isLandscape ? 42 : 52;
    this.camera = new THREE.PerspectiveCamera(this._baseFov, this.width / this.height, 10, 3400);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(this.width, this.height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // Studio PMREM Reflections via lightweight RoomEnvironment so metallic armor & sculpted weapons gleam!
    try {
      const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
      this.scene.environment = envRT.texture;
      if ('environmentIntensity' in this.scene) {
        this.scene.environmentIntensity = 0.55;
      }
      this._envRT = envRT;
      roomEnv.dispose?.();
      pmremGenerator.dispose();
    } catch (err) {
      console.warn('[Scene3D] RoomEnvironment PMREM setup skipped:', err?.message || err);
    }

    // Optional Post-processing with selective HDR UnrealBloom (ONLY active in 'ultra' mode! FAST & HIGH render directly for locked 60fps mobile perf!)
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.38, 0.36, 1.08);
    this.bloomPass.enabled = false;
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    // True Anime 4-Band Cel-Shading Gradient Map ([68, 138, 215, 255], NearestFilter for razor-crisp Brawlhalla/GetAmped shadow bands!)
    this.toonGradientMap = this._createToonGradientMap();

    // Studio-quality 3-point Warm Key + Cool Rim Anime Cel Lighting + Real-time Soft Shadows
    this.hemiLight = new THREE.HemisphereLight(0xc8ebff, 0x6b5642, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 1.56);
    this.sunLight.position.set(245, 505, 285);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 60;
    this.sunLight.shadow.camera.far = 1600;
    const d = 560;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Crisp Cool Rim Backlight for bold anime cel-shaded silhouette separation
    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.36);
    this.rimLight.position.set(-230, 260, -270);
    this.scene.add(this.rimLight);

    this.accentPoint = new THREE.PointLight(0xff7b00, 0, 560);
    this.accentPoint.position.set(0, 65, 0);
    this.scene.add(this.accentPoint);

    // Shared Cel-Shaded Anime Comic Ink Outline Material (BackSide shell with polygonOffset for zero interior scratches) & Pure White 2-Frame Hit-Flash Material
    this.outlineMat = new THREE.MeshBasicMaterial({
      color: 0x090d1a,
      side: THREE.BackSide,
      polygonOffset: true,
      polygonOffsetFactor: 1.5,
      polygonOffsetUnits: 1.5
    });
    this._hitFlashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff
    });
    this._contactShadowTex = null;

    // Loaders & Caches for Painted Arena Backdrops, Floating 3D Pickup Icon Badges, and Sculpted Blender GLBs
    this._textureLoader = new THREE.TextureLoader();
    this._gltfLoader = new GLTFLoader();
    this._backdropCache = new Map();
    this._itemIconCache = new Map();

    this.stageGroup = new THREE.Group();
    this.envGroup = new THREE.Group();
    this.entitiesGroup = new THREE.Group();
    this.vfxGroup = new THREE.Group();
    this.scene.add(this.envGroup, this.stageGroup, this.entitiesGroup, this.vfxGroup);

    this.fighterMeshes = new Map();
    this.cloneMeshes = new Map();
    this.itemMeshes = new Map();
    this.projMeshes = new Map();
    this.ringMeshes = [];
    this.dynamicVfx = [];
    this.torchFlames = [];
    this.clouds = [];
    this.animatedProps = [];
    this.dangerStrips = [];
    this.backdropMesh = null;
    this.currentStageId = null;
    this.currentStage = null;
    this._groundCrackTex = null;
    this._confettiCooldown = 0;

    // Reusable scratch objects & shared 3D VFX geometries for smooth 60fps mobile perf
    this._tmpVec = new THREE.Vector3();
    this._tmpVec2 = new THREE.Vector3();
    this._tmpColor = new THREE.Color();
    this._lastGameTime = 0;

    this._vfxGeo = {
      spike: new THREE.ConeGeometry(2.6, 22, 5),
      needle: new THREE.ConeGeometry(1.55, 32, 4),
      flareBlade: new THREE.OctahedronGeometry(1, 0),
      core: new THREE.OctahedronGeometry(8.5, 0),
      dome: new THREE.SphereGeometry(1, 20, 14),
      eqRing: new THREE.TorusGeometry(1, 0.085, 8, 32),
      dustRing: new THREE.RingGeometry(0.64, 1.0, 28),
      dustPuff: new THREE.SphereGeometry(7.2, 8, 6),
      trailStreak: new THREE.ConeGeometry(3.0, 26, 5),
      rock: new THREE.DodecahedronGeometry(6.5, 0),
      smoke: new THREE.SphereGeometry(11, 10, 8),
      iceSpike: new THREE.ConeGeometry(7.5, 42, 6),
      beamCore: new THREE.CylinderGeometry(8.5, 10.5, 1, 14, 1, true),
      beamOuter: new THREE.CylinderGeometry(16.5, 20.0, 1, 16, 1, true),
      beamRing: new THREE.TorusGeometry(22, 2.4, 8, 22),
      pickupOuter: new THREE.RingGeometry(118, 129, 48),
      pickupInner: new THREE.RingGeometry(94, 99, 36),
      slashOuter: this._createCrescentSlashGeometry(28, 86, Math.PI * 1.48, 36, 9),
      slashCore: this._createCrescentSlashGeometry(46, 74, Math.PI * 1.26, 32, 10),
      slashWave: this._createCrescentSlashGeometry(72, 96, Math.PI * 1.14, 28, 6),
      // Brawlhalla Afterimage Ghost, Gravity Cancel Hex Platform & K.O. Blast Beam shared geometries
      ghostTorso: new THREE.CapsuleGeometry(6.8, 9.2, 4, 8),
      ghostHead: new THREE.SphereGeometry(9.6, 10, 8),
      ghostLimb: new THREE.CapsuleGeometry(2.6, 9.5, 4, 6),
      gcHex: new THREE.CylinderGeometry(24, 24, 2.2, 6),
      gcHexRim: new THREE.TorusGeometry(24.8, 1.35, 6, 6),
      koCone: new THREE.CylinderGeometry(96, 16, 460, 18, 1, true),
      koCore: new THREE.CylinderGeometry(36, 8, 460, 14, 1, true)
    };
    this._vfxGeo.eqRing.rotateX(Math.PI / 2);
    this._vfxGeo.dustRing.rotateX(-Math.PI / 2);
    this._vfxGeo.trailStreak.rotateX(Math.PI / 2);
    this._vfxGeo.beamCore.rotateX(Math.PI / 2);
    this._vfxGeo.beamOuter.rotateX(Math.PI / 2);
    this._vfxGeo.pickupOuter.rotateX(-Math.PI / 2);
    this._vfxGeo.pickupInner.rotateX(-Math.PI / 2);
    this._vfxGeo.gcHexRim.rotateX(Math.PI / 2);
    this._vfxGeo.koCone.rotateX(Math.PI / 2);
    this._vfxGeo.koCone.translate(0, 0, 230);
    this._vfxGeo.koCore.rotateX(Math.PI / 2);
    this._vfxGeo.koCore.translate(0, 0, 230);

    // Reusable scratch Object3D for zero-allocation InstancedMesh updates
    this._instDummy = new THREE.Object3D();

    // Lobby 360° Turntable Rotation & Showcase Pose State
    this.lobbyYaw = 0;
    this.lobbyYawVel = 0;
    this.lobbyYawOverride = false;
    this.lobbyPoseTimer = 0;
    this.lobbyPoseDur = 0.68;
    this.lobbyPoseName = null;
    this.lobbyPoseIdx = 0;
    this._lobbyAutoFlourishTimer = 3.6;

    // Dramatic Camera Zoom (KO slow-mo zoom-in) & Victory Podium Orbit State
    this.dramaZoom = {
      active: false,
      x: 0,
      y: 20,
      z: 0,
      strength: 0,
      curStrength: 0,
      timer: 0
    };
    this.victoryOrbitAngle = 0;

    // Shared Floor Indicator Rings (Player / Lock-On / Charge)
    this.playerRing = this._makeGlowRing(24, 29, 0xfacc15, 0.9);
    this.lockRing = this._makeGlowRing(26, 32, 0xef4444, 0.9);
    this.chargeRing = this._makeGlowRing(22, 30, 0xf97316, 0.95);
    this.playerRing.visible = false;
    this.lockRing.visible = false;
    this.chargeRing.visible = false;
    this.vfxGroup.add(this.playerRing, this.lockRing, this.chargeRing);

    // Homepage / Lobby 3D Hero Showcase Podium, Rotating Energy Rings & Subtle Hero Spotlight
    this._initLobbyShowcase();

    // Non-blocking async load of sculpted Blender 4.0 GLB assets + Opsi 2 custom skin manifest
    this._initBlenderAssets();
  }

  // =========================================================================
  // 4-BAND ANIME CEL-SHADING GRADIENT & BLENDER 4.0 GLB ASSET PIPELINE
  // =========================================================================
  _createToonGradientMap() {
    // 4 crisp shading bands [68, 138, 215, 255] with subtle cool shadow tint for Brawlhalla/GetAmped contrast
    const data = new Uint8Array([
       68,  68,  76, 255,
      138, 138, 148, 255,
      215, 215, 222, 255,
      255, 255, 255, 255
    ]);
    const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  _initBlenderAssets() {
    if (!this._gltfLoader) return;

    // 1. Sculpted Blender Chibi Fighter parts (`/models/chibi_fighter.glb`)
    if (Object.keys(BLENDER_FIGHTER_GEOMS).length === 0) {
      this._gltfLoader.load(
        '/models/chibi_fighter.glb',
        (gltf) => {
          gltf.scene.traverse((child) => {
            if (child.isMesh && child.geometry) {
              const name = child.name || child.parent?.name;
              if (name) {
                if (!child.geometry.attributes.normal) child.geometry.computeVertexNormals();
                BLENDER_FIGHTER_GEOMS[name] = child.geometry;
              }
            }
          });
          this._upgradeAllFighterRigs();
        },
        undefined,
        (err) => {
          console.warn('[Scene3D] chibi_fighter.glb unavailable, keeping procedural fighter rig:', err?.message || err);
        }
      );
    }

    // 2. Sculpted Blender Multi-Tone Vertex-Color Weapons (`/models/weapons.glb`)
    if (Object.keys(BLENDER_WEAPON_GEOMS).length === 0) {
      this._gltfLoader.load(
        '/models/weapons.glb',
        (gltf) => {
          gltf.scene.traverse((child) => {
            if (child.isMesh && child.geometry) {
              const name = child.name || child.parent?.name;
              if (name) {
                if (!child.geometry.attributes.normal) child.geometry.computeVertexNormals();
                BLENDER_WEAPON_GEOMS[name] = child.geometry;
              }
            }
          });
          registerBlenderWeaponGeoms(BLENDER_WEAPON_GEOMS, this.toonGradientMap, this.outlineMat);
          this._upgradeAllWeaponMeshes();
        },
        undefined,
        (err) => {
          console.warn('[Scene3D] weapons.glb unavailable, keeping procedural weapons:', err?.message || err);
        }
      );
    } else {
      registerBlenderWeaponGeoms(BLENDER_WEAPON_GEOMS, this.toonGradientMap, this.outlineMat);
    }

    // 3. Sculpted Blender Multi-Tone Headgear & Valkyrie Wings (`/models/headgear.glb`)
    if (Object.keys(BLENDER_HEADGEAR_GEOMS).length === 0) {
      this._gltfLoader.load(
        '/models/headgear.glb',
        (gltf) => {
          gltf.scene.traverse((child) => {
            if (child.isMesh && child.geometry) {
              const name = child.name || child.parent?.name;
              if (name) {
                if (!child.geometry.attributes.normal) child.geometry.computeVertexNormals();
                BLENDER_HEADGEAR_GEOMS[name] = child.geometry;
              }
            }
          });
          this._upgradeAllFighterHeadgear();
        },
        undefined,
        (err) => {
          console.warn('[Scene3D] headgear.glb unavailable, keeping procedural headgear:', err?.message || err);
        }
      );
    }

    // 4. Sculpted Blender Arena Landmarks (`/models/arena_props.glb`)
    if (Object.keys(BLENDER_ARENA_PROP_GEOMS).length === 0) {
      this._gltfLoader.load(
        '/models/arena_props.glb',
        (gltf) => {
          gltf.scene.traverse((child) => {
            if (child.isMesh && child.geometry) {
              const name = child.name || child.parent?.name;
              if (name) {
                if (!child.geometry.attributes.normal) child.geometry.computeVertexNormals();
                BLENDER_ARENA_PROP_GEOMS[name] = child.geometry;
              }
            }
          });
          registerBlenderArenaProps(BLENDER_ARENA_PROP_GEOMS, this.toonGradientMap, this.outlineMat);
          this._upgradeActiveStageProps();
        },
        undefined,
        (err) => {
          console.warn('[Scene3D] arena_props.glb unavailable, keeping procedural arena props:', err?.message || err);
        }
      );
    } else {
      registerBlenderArenaProps(BLENDER_ARENA_PROP_GEOMS, this.toonGradientMap, this.outlineMat);
    }

    // 5. Opsi 2 Custom GLB Drop-In Manifest (`/models/custom_skins.json`) for Meshy / Tripo3D / Mixamo models
    if (!CUSTOM_SKIN_MANIFEST.loaded && typeof fetch === 'function') {
      CUSTOM_SKIN_MANIFEST.loaded = true;
      fetch('/models/custom_skins.json', { cache: 'no-cache' })
        .then((res) => (res.ok ? res.json() : null))
        .then((manifest) => {
          const skins = manifest && typeof manifest.skins === 'object' ? manifest.skins : {};
          CUSTOM_SKIN_MANIFEST.skins = skins;
          for (const [skinId, url] of Object.entries(skins)) {
            if (skinId && typeof url === 'string' && url.trim()) {
              this.loadCustomSkinGlb(skinId, url.trim());
            }
          }
        })
        .catch(() => {
          // Optional manifest — silent fallback when empty/unavailable
        });
    }

    // 6. REAL skinned chibi fighter (`/models/fighter_skinned.glb`, armature + 14 actions).
    //    Replaces the modular body for every fighter once loaded; modular rig remains the fallback.
    if (!isSkinnedFighterLoaded()) {
      loadSkinnedFighter(undefined, this._gltfLoader)
        .then(() => this._upgradeAllSkinnedFighters())
        .catch((err) => {
          console.warn('[Scene3D] fighter_skinned.glb unavailable, keeping modular fighter rig:', err?.message || err);
        });
    }
  }

  /**
   * Loads a custom Meshy.ai / Tripo3D / Mixamo `.glb` character model for a given `skinId`,
   * auto-normalizes its scale & ground alignment to match chibi fighter height (~48 units),
   * caches its `AnimationClip`s, and upgrades any active fighter rigs using that `skinId`.
   */
  async loadCustomSkinGlb(skinId, url) {
    if (!skinId || !url || !this._gltfLoader) return null;
    try {
      const gltf = await this._gltfLoader.loadAsync(url);
      const scene = gltf.scene;
      scene.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(scene);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const targetHeight = 48;
      const scale = targetHeight / Math.max(0.01, size.y);
      const offset = new THREE.Vector3(-center.x * scale, -box.min.y * scale, -center.z * scale);

      scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      const entry = {
        skinId,
        url,
        scene,
        animations: Array.isArray(gltf.animations) ? gltf.animations : [],
        scale,
        offset
      };
      CUSTOM_SKIN_GLBS.set(skinId, entry);
      this._applyCustomSkinToMatchingRigs(skinId);
      return entry;
    } catch (err) {
      console.warn(`[Scene3D] Failed to load custom skin GLB "${skinId}" from ${url}:`, err?.message || err);
      return null;
    }
  }

  _swapMeshGeometry(mesh, newGeo, outlineScale = null) {
    if (!mesh || !newGeo) return;
    mesh.geometry = newGeo;
    if (mesh.userData?.outlineMesh) {
      mesh.userData.outlineMesh.geometry = newGeo;
      if (outlineScale !== null) {
        mesh.userData.outlineMesh.scale.setScalar(1 + (outlineScale - 1) * 0.90);
      }
    }
    for (const child of mesh.children) {
      if (child.isMesh && (child.userData?.isOutline || child.material === this.outlineMat)) {
        child.geometry = newGeo;
        if (outlineScale !== null) {
          child.scale.setScalar(1 + (outlineScale - 1) * 0.90);
        }
      }
    }
  }

  _getTorsoArchetype(skinId) {
    if (TORSO_MECHA_SKINS.has(skinId)) return 'TorsoMecha';
    if (TORSO_NINJA_SKINS.has(skinId)) return 'TorsoNinja';
    if (TORSO_HERO_SKINS.has(skinId)) return 'TorsoHero';
    return 'Torso';
  }

  _applyBlenderGeomsToRig(rig) {
    if (!rig || !rig.parts || rig._blenderFighterApplied) return;
    const G = BLENDER_FIGHTER_GEOMS;
    if (!G.Head || !G.Torso) return;

    const p = rig.parts;
    const sc = p.sc || { w: 1, h: 1, d: 1 };

    // 1. Head & Ears (keeps headGroup.children[0..3] exact & faceDecal cleanly in front of +Z!)
    if (p.head && G.Head) {
      this._swapMeshGeometry(p.head, G.Head, 1.055);
      p.head.scale.set(1, 1, 1);
    }
    if (p.earL && G.EarL) {
      this._swapMeshGeometry(p.earL, G.EarL, 1.08);
      p.earL.scale.set(1, 1, 1);
    }
    if (p.earR && G.EarR) {
      this._swapMeshGeometry(p.earR, G.EarR, 1.08);
      p.earR.scale.set(1, 1, 1);
    }

    // 2. Sculpted Chibi Torso Armor Archetype (`TorsoMecha` / `TorsoNinja` / `TorsoHero` / `Torso`)
    const torsoKey = this._getTorsoArchetype(p.skinId);
    const torsoGeo = G[torsoKey] || G.Torso;
    if (p.torso && torsoGeo) {
      this._swapMeshGeometry(p.torso, torsoGeo, 1.058);
      p.torso.position.set(0, 1.8 * sc.h, 0);
      p.torso.scale.set(sc.w, sc.h, sc.d);
    }

    // 3. Sculpted Waist Belt (already upright Y-up with sculpted front buckle at +Z)
    if (p.belt && G.Belt) {
      this._swapMeshGeometry(p.belt, G.Belt, 1.06);
      p.belt.rotation.set(0, 0, 0);
      p.belt.position.set(0, -3.4 * sc.h, 0);
      p.belt.scale.set(sc.w, sc.h, sc.d);
      if (p.buckleOuter) p.buckleOuter.visible = false;
      if (p.buckleGem) {
        p.buckleGem.position.set(0, -3.4 * sc.h, 7.6 * sc.d);
        p.buckleGem.scale.set(0.75, 0.75, 0.65);
      }
    }

    // 4. Sculpted Arms (shoulder cap pivot (0,0,0), hangs -Y) & Forearms
    if (p.armL && G.ArmL) {
      this._swapMeshGeometry(p.armL, G.ArmL, 1.065);
      p.armL.position.set(0, 0, 0);
      p.armL.scale.set(1, 1, 1);
    }
    if (p.armR && G.ArmR) {
      this._swapMeshGeometry(p.armR, G.ArmR, 1.065);
      p.armR.position.set(0, 0, 0);
      p.armR.scale.set(1, 1, 1);
    }
    if (p.forearmL && G.ArmL) {
      this._swapMeshGeometry(p.forearmL, G.ArmL, 1.065);
      p.forearmL.position.set(0, -0.35, 0);
      p.forearmL.scale.set(0.92, 0.88, 0.92);
    }
    if (p.forearmR && G.ArmR) {
      this._swapMeshGeometry(p.forearmR, G.ArmR, 1.065);
      p.forearmR.position.set(0, -0.35, 0);
      p.forearmR.scale.set(0.92, 0.88, 0.92);
    }

    // 5. Sculpted Fists / Gloves (fist center pivot, knuckles +Z, thumb inward)
    if (p.gloveL && G.GloveL) {
      const gScale = p.accessoryId === 'blaze' ? 1.22 : 0.96;
      this._swapMeshGeometry(p.gloveL, G.GloveL, 1.06);
      p.gloveL.scale.setScalar(gScale);
      p.gloveL.position.set(0, p.accessoryId === 'blaze' ? -7.0 : -6.6, p.accessoryId === 'blaze' ? 1.3 : 0.95);
      if (p.gloveExtrasL) for (const ex of p.gloveExtrasL) ex.visible = false;
    }
    if (p.gloveR && G.GloveR) {
      const gScale = p.accessoryId === 'blaze' ? 1.22 : 0.96;
      this._swapMeshGeometry(p.gloveR, G.GloveR, 1.06);
      p.gloveR.scale.setScalar(gScale);
      p.gloveR.position.set(0, p.accessoryId === 'blaze' ? -7.0 : -6.6, p.accessoryId === 'blaze' ? 1.3 : 0.95);
      if (p.gloveExtrasR) for (const ex of p.gloveExtrasR) ex.visible = false;
    }

    // 6. Sculpted Legs (hip pivot (0,0,0), hangs -Y) & Shins
    if (p.legL && G.LegL) {
      this._swapMeshGeometry(p.legL, G.LegL, 1.065);
      p.legL.position.set(0, 0, 0);
      p.legL.scale.set(sc.w, 1, sc.d);
    }
    if (p.legR && G.LegR) {
      this._swapMeshGeometry(p.legR, G.LegR, 1.065);
      p.legR.position.set(0, 0, 0);
      p.legR.scale.set(sc.w, 1, sc.d);
    }
    if (p.shinL && G.LegL) {
      this._swapMeshGeometry(p.shinL, G.LegL, 1.065);
      p.shinL.position.set(0, -0.2, 0);
      p.shinL.scale.set(0.90 * sc.w, 0.86, 0.90 * sc.d);
    }
    if (p.shinR && G.LegR) {
      this._swapMeshGeometry(p.shinR, G.LegR, 1.065);
      p.shinR.position.set(0, -0.2, 0);
      p.shinR.scale.set(0.90 * sc.w, 0.86, 0.90 * sc.d);
    }

    // 7. Sculpted Boots (center pivot, toe +Z, sole sits right at ground y≈0!)
    if (p.bootL && G.BootL) {
      this._swapMeshGeometry(p.bootL, G.BootL, 1.06);
      p.bootL.rotation.set(0, 0, 0);
      p.bootL.position.set(0, -5.0, 1.1);
      p.bootL.scale.set(sc.w, 1.0, sc.d);
      if (p.bootExtrasL) for (const ex of p.bootExtrasL) ex.visible = false;
    }
    if (p.bootR && G.BootR) {
      this._swapMeshGeometry(p.bootR, G.BootR, 1.06);
      p.bootR.rotation.set(0, 0, 0);
      p.bootR.position.set(0, -5.0, 1.1);
      p.bootR.scale.set(sc.w, 1.0, sc.d);
      if (p.bootExtrasR) for (const ex of p.bootExtrasR) ex.visible = false;
    }

    // 8. Sculpted Hero Cape (shoulder hinge y≈0, drapes -Y/-Z, replaces flat box panels while preserving clasps/mantle!)
    if (rig.cape && G.Cape) {
      let capeMat = null;
      for (let i = rig.cape.children.length - 1; i >= 0; i--) {
        const ch = rig.cape.children[i];
        if (ch.isMesh && ch.position.z < 0) {
          if (!capeMat && ch.material) capeMat = ch.material;
          rig.cape.remove(ch);
        }
      }
      if (!capeMat) {
        capeMat = new THREE.MeshToonMaterial({
          color: p.capeColor || 0xdc2626,
          gradientMap: this.toonGradientMap,
          side: THREE.DoubleSide
        });
      } else {
        capeMat.side = THREE.DoubleSide;
      }
      const capeMesh = new THREE.Mesh(G.Cape, capeMat);
      capeMesh.position.set(0, 0.2, 0);
      capeMesh.castShadow = true;
      capeMesh.receiveShadow = true;
      this._addOutline(capeMesh, 1.035);
      rig.cape.add(capeMesh);
    }

    // Also upgrade Shadow accessory cloak main drape onto sculpted Blender Cape!
    if (rig.shadowCloak && G.Cape) {
      let cloakMat = null;
      for (let i = rig.shadowCloak.children.length - 1; i >= 0; i--) {
        const ch = rig.shadowCloak.children[i];
        if (ch.isMesh) {
          if (!cloakMat && ch.material) cloakMat = ch.material;
          rig.shadowCloak.remove(ch);
        }
      }
      const cMat = cloakMat || new THREE.MeshToonMaterial({ color: 0x111827, gradientMap: this.toonGradientMap, side: THREE.DoubleSide });
      cMat.side = THREE.DoubleSide;
      const scMesh = new THREE.Mesh(G.Cape, cMat);
      scMesh.scale.set(0.86 * sc.w, 0.88, 0.9);
      scMesh.castShadow = true;
      this._addOutline(scMesh, 1.04);
      rig.shadowCloak.add(scMesh);
    }

    rig._blenderFighterApplied = true;
  }

  _upgradeAllFighterRigs() {
    for (const rig of this.fighterMeshes.values()) this._applyBlenderGeomsToRig(rig);
    for (const rig of this.cloneMeshes.values()) this._applyBlenderGeomsToRig(rig);
  }

  _applyBlenderHeadgearToRig(rig) {
    if (!rig || !rig.parts || !rig.headGroup || rig._blenderHeadgearApplied) return;
    if (Object.keys(BLENDER_HEADGEAR_GEOMS).length === 0) return;

    const p = rig.parts;
    const cfg = BLENDER_HEADGEAR_SKIN_MAP[p.skinId];
    if (!cfg) {
      rig._blenderHeadgearApplied = true;
      return;
    }

    const geo = BLENDER_HEADGEAR_GEOMS[cfg.mesh];
    if (!geo) return;

    // Hide redundant procedural hair/helmet sub-meshes cleanly while keeping head[0], ears[1..2], faceDecal[3] & accessory eyes!
    for (let ci = 4; ci < rig.headGroup.children.length; ci++) {
      const ch = rig.headGroup.children[ci];
      if (!ch.userData?.isBlenderHeadgear && !ch.userData?.keepWithBlenderHeadgear) {
        ch.visible = false;
      }
    }

    if (p.earL) p.earL.visible = !cfg.hideEars;
    if (p.earR) p.earR.visible = !cfg.hideEars;
    // Keep faceDecal 100% visible for expressive faces, and unobstructed visor for MechaHelm!
    if (rig.faceDecal) {
      rig.faceDecal.visible = !cfg.hideFace;
    }

    const hasVertexColors = Boolean(geo.attributes && geo.attributes.color);
    let mat;
    if (cfg.metallic) {
      mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: hasVertexColors,
        metalness: 0.72,
        roughness: 0.22
      });
    } else {
      mat = new THREE.MeshToonMaterial({
        color: cfg.tintHair ? new THREE.Color(p.hairColor || '#1e1b2e') : 0xffffff,
        vertexColors: hasVertexColors,
        gradientMap: this.toonGradientMap
      });
    }

    if (rig.isClone) {
      mat.transparent = true;
      mat.opacity = 0.74;
      if (mat.emissive) {
        mat.emissive.setHex(0xf59e0b);
        mat.emissiveIntensity = 0.42;
      }
      if (rig._disposables) rig._disposables.push(mat);
    }

    const hgMesh = new THREE.Mesh(geo, mat);
    hgMesh.name = `blender_headgear_${cfg.mesh}`;
    hgMesh.userData.isBlenderHeadgear = true;
    hgMesh.castShadow = true;
    hgMesh.receiveShadow = true;
    this._addOutline(hgMesh, cfg.mesh === 'StrawHat' ? 1.032 : 1.045);
    rig.headGroup.add(hgMesh);
    rig.blenderHeadgear = hgMesh;

    // Mount sculpted ValkyrieWings at upper-back (0,0,0) pivot for valkyrie skin!
    if (cfg.wings && BLENDER_HEADGEAR_GEOMS[cfg.wings] && rig.body) {
      const wingGeo = BLENDER_HEADGEAR_GEOMS[cfg.wings];
      const wingHasVC = Boolean(wingGeo.attributes && wingGeo.attributes.color);
      const wingMat = new THREE.MeshToonMaterial({
        color: 0xffffff,
        vertexColors: wingHasVC,
        gradientMap: this.toonGradientMap,
        side: THREE.DoubleSide
      });
      if (rig.isClone) {
        wingMat.transparent = true;
        wingMat.opacity = 0.74;
        if (wingMat.emissive) {
          wingMat.emissive.setHex(0xf59e0b);
          wingMat.emissiveIntensity = 0.42;
        }
        if (rig._disposables) rig._disposables.push(wingMat);
      }
      const sc = p.sc || { w: 1, h: 1, d: 1 };
      const wingMesh = new THREE.Mesh(wingGeo, wingMat);
      wingMesh.name = 'blender_valkyrie_wings';
      wingMesh.userData.isBlenderHeadgear = true;
      wingMesh.position.set(0, 7.2 * sc.h, -6.2 * sc.d);
      wingMesh.scale.set(sc.w, sc.h, sc.d);
      wingMesh.castShadow = true;
      this._addOutline(wingMesh, 1.035);
      rig.body.add(wingMesh);
      if (rig.skinned) this._skinnedAdoptToChest(rig, wingMesh);
      rig.valkyrieWings = wingMesh;
    }

    rig._blenderHeadgearApplied = true;
  }

  _upgradeAllFighterHeadgear() {
    for (const rig of this.fighterMeshes.values()) this._applyBlenderHeadgearToRig(rig);
    for (const rig of this.cloneMeshes.values()) this._applyBlenderHeadgearToRig(rig);
  }

  _getArenaTextureHelpers() {
    return {
      getLightBeamTexture,
      getSciFiFloorGridTexture,
      getOceanWaveTexture,
      getLavaGlowVeinsTexture
    };
  }

  _upgradeActiveStageProps() {
    if (!this.currentStage || !this.envGroup) return;
    const propAnims = buildBlenderStageProps(THREE, this.currentStage, this.envGroup, this.stageGroup, {
      isFast: this.qualityMode === 'fast',
      textures: this._getArenaTextureHelpers()
    });
    if (Array.isArray(propAnims) && propAnims.length) {
      this.animatedProps.push(...propAnims);
    }
  }

  _upgradeRigWeaponMeshes(rig) {
    if (!rig || rig._blenderWeaponsApplied || Object.keys(BLENDER_WEAPON_GEOMS).length === 0) return;

    const swapGroupContent = (group, newModel, setupFn = null) => {
      if (!group || !newModel) return;
      while (group.children.length) group.remove(group.children[0]);
      if (setupFn) setupFn(newModel);
      group.add(newModel);
    };

    // 1. Equipped Character Accessory Weapons (`Katana` & `Scythe`)
    if (rig.accKatana && BLENDER_WEAPON_GEOMS.Katana) {
      const m = buildItemModel(THREE, 'katana');
      swapGroupContent(rig.accKatana, m);
    }
    if (rig.accScythe && BLENDER_WEAPON_GEOMS.Scythe) {
      const m = buildItemModel(THREE, 'scythe');
      swapGroupContent(rig.accScythe, m);
      if (m?.userData?.soulGem) rig.accScythe.userData.soulGem = m.userData.soulGem;
    }

    // 2. Right-Hand Held Arena Pickup Weapons (`bat`, `hammer`, `rocket`, `shield`, `mjolnir`, `bottle`, `emptyBottle`)
    const ud = rig.rArm?.userData;
    if (ud) {
      if (ud.bat && BLENDER_WEAPON_GEOMS.Bat) {
        const m = buildItemModel(THREE, 'bat');
        swapGroupContent(ud.bat, m, (bm) => {
          bm.rotation.x = Math.PI / 2;
          bm.position.set(0, 0, 9.8);
        });
      }
      if (ud.hammer && BLENDER_WEAPON_GEOMS.Hammer) {
        const m = buildItemModel(THREE, 'hammer');
        swapGroupContent(ud.hammer, m, (hm) => {
          hm.rotation.x = Math.PI / 2;
          hm.position.set(0, 0, 10.6);
          hm.scale.setScalar(0.95);
        });
      }
      if (ud.rocket && BLENDER_WEAPON_GEOMS.RocketPod) {
        const m = buildItemModel(THREE, 'rocket');
        swapGroupContent(ud.rocket, m, (rm) => {
          rm.position.set(0, 4.8, 5.4);
          rm.scale.setScalar(0.86);
        });
        if (m?.userData?.muzzle) ud.rocket.userData.muzzle = m.userData.muzzle;
      }
      if (ud.shield && BLENDER_WEAPON_GEOMS.Shield) {
        const m = buildItemModel(THREE, 'shield');
        swapGroupContent(ud.shield, m, (sm) => {
          sm.rotation.z = Math.PI / 2;
          sm.scale.setScalar(0.9);
        });
      }
      if (ud.mjolnir && BLENDER_WEAPON_GEOMS.Mjolnir) {
        const m = buildItemModel(THREE, 'mjolnir');
        swapGroupContent(ud.mjolnir, m, (mm) => {
          mm.rotation.x = Math.PI / 2;
          mm.position.set(0, 0, 9.8);
          mm.scale.setScalar(0.95);
        });
      }
      if (ud.bottle && BLENDER_WEAPON_GEOMS.Bottle) {
        const m = buildItemModel(THREE, 'bottle');
        swapGroupContent(ud.bottle, m, (bm) => {
          bm.scale.setScalar(0.76);
          bm.rotation.x = 0.26;
        });
      }
      if (ud.emptyBottle && BLENDER_WEAPON_GEOMS.Bottle) {
        const m = buildItemModel(THREE, 'emptyBottle');
        swapGroupContent(ud.emptyBottle, m, (bm) => {
          bm.scale.setScalar(0.76);
          bm.rotation.x = 0.26;
        });
      }
    }

    rig._blenderWeaponsApplied = true;
  }

  _upgradeAllWeaponMeshes() {
    for (const rig of this.fighterMeshes.values()) this._upgradeRigWeaponMeshes(rig);
    for (const rig of this.cloneMeshes.values()) this._upgradeRigWeaponMeshes(rig);

    // Hot-swap any arena floor pickups already spawned before weapons.glb finished loading
    for (const [it, g] of this.itemMeshes.entries()) {
      const spinner = g.userData?.spinner || g.userData?.model;
      if (!spinner) continue;
      const type = it.type || g.userData?.type;
      const upgraded = buildItemModel(THREE, type);
      if (upgraded && upgraded.userData?.isBlenderWeapon) {
        while (spinner.children.length) spinner.remove(spinner.children[0]);
        applyArenaItemPose(upgraded, type);
        spinner.add(upgraded);
        g.userData.innerModel = upgraded;
        g.userData.orbitRing = upgraded.userData.orbitRing || null;
      }
    }
  }

  _applyCustomSkinToRig(rig, skinId) {
    if (!rig || !skinId || !CUSTOM_SKIN_GLBS.has(skinId) || rig.customSkinId === skinId) return;
    const entry = CUSTOM_SKIN_GLBS.get(skinId);
    if (!entry) return;

    // Opsi 2 custom GLB skins take precedence over the built-in skinned fighter
    if (rig.skinned) this._removeSkinnedFromRig(rig);

    if (rig.customModel) {
      rig.root.remove(rig.customModel);
      rig.customModel = null;
      rig.mixer = null;
      rig.customActions = null;
    }

    const cloned = SkeletonUtils.clone(entry.scene);
    cloned.scale.setScalar(entry.scale);
    cloned.position.copy(entry.offset);

    const wrapper = new THREE.Group();
    wrapper.name = `custom_skin_${skinId}`;
    wrapper.add(cloned);
    rig.root.add(wrapper);

    // Hide chibi body rig while preserving shadow rings, guard sphere, slash arcs & root squash/stretch
    rig.body.visible = false;
    rig.customModel = wrapper;
    rig.customSkinId = skinId;

    if (entry.animations.length > 0) {
      const mixer = new THREE.AnimationMixer(cloned);
      const actions = {};
      const pick = (patterns) => {
        for (const pat of patterns) {
          const clip = entry.animations.find((c) => pat.test(c.name || ''));
          if (clip) return mixer.clipAction(clip);
        }
        return null;
      };
      const fallback = mixer.clipAction(entry.animations[0]);
      actions.idle = pick([/idle/i, /stand/i, /breath/i]) || fallback;
      actions.move = pick([/run/i, /walk/i, /sprint/i, /move/i]) || actions.idle;
      actions.attack = pick([/attack/i, /punch/i, /kick/i, /slash/i, /hit/i, /fight/i]) || actions.idle;
      actions.jump = pick([/jump/i, /air/i, /fall/i, /fly/i]) || actions.idle;
      actions.hurt = pick([/hurt/i, /damage/i, /knock/i, /stagger/i, /die/i]) || actions.idle;
      actions.victory = pick([/victory/i, /win/i, /dance/i, /cheer/i, /taunt/i]) || actions.idle;
      actions.idle.play();
      rig.mixer = mixer;
      rig.customActions = actions;
      rig.activeCustomAction = actions.idle;
    }
  }

  _applyCustomSkinToMatchingRigs(skinId) {
    for (const rig of this.fighterMeshes.values()) {
      if (rig.parts?.skinId === skinId) this._applyCustomSkinToRig(rig, skinId);
    }
    for (const rig of this.cloneMeshes.values()) {
      if (rig.parts?.skinId === skinId) this._applyCustomSkinToRig(rig, skinId);
    }
  }

  // =========================================================================
  // REAL SKINNED CHIBI FIGHTER (`/models/fighter_skinned.glb`)
  // Replaces the modular torso/limbs with one SkinnedMesh driven by an AnimationMixer.
  // The modular headGroup (expressive faceDecal, hair, ears, every skin's headgear)
  // rides the `head` bone, held weapons / accessory props ride the weapon-arm
  // `lowerarm` bone in the exact modular forearm frame, and body accessories
  // (capes, wings, scabbards, jetpacks...) ride the `chest` bone.
  // =========================================================================
  _applySkinnedFighterToRig(rig) {
    if (!rig || rig.skinned || rig.customModel || rig._skinnedFailed || !isSkinnedFighterLoaded()) return;
    const src = rig._skinnedSrc;
    if (!src) return;
    // Opsi 2 custom GLB declared for this skin (pending or loaded) wins over the built-in skinned body
    if (CUSTOM_SKIN_MANIFEST.skins && CUSTOM_SKIN_MANIFEST.skins[src.skinId]) return;

    let inst;
    try {
      inst = createSkinnedInstance(
        { skin: src.skin, body: src.main, accent: src.sub, hair: src.hair, metallic: src.metallic },
        {
          gradientMap: this.toonGradientMap,
          outlineColor: this.outlineMat?.color?.getHex?.() ?? 0x090d1a,
          clone: !!rig.isClone,
          bodyScale: src.sc
        }
      );
    } catch (err) {
      console.warn('[Scene3D] skinned fighter instance failed, keeping modular rig:', err?.message || err);
      rig._skinnedFailed = true;
      return;
    }

    const moved = [];
    const hidden = [];
    const reparent = (obj, newParent) => {
      if (!obj || !newParent || !obj.parent || obj.parent === newParent) return;
      moved.push({
        obj,
        parent: obj.parent,
        position: obj.position.clone(),
        quaternion: obj.quaternion.clone(),
        scale: obj.scale.clone()
      });
      newParent.add(obj); // anchor frames match the modular parent frames, so local transforms carry over
    };
    const hide = (obj) => {
      if (obj && obj.visible) {
        obj.visible = false;
        hidden.push(obj);
      }
    };

    const p = rig.parts || {};

    // 1. Head: modular headGroup rides the head bone; skinned Skin head replaces the head sphere 1:1
    if (inst.anchors.head && rig.headGroup) {
      reparent(rig.headGroup, inst.anchors.head);
      rig.headGroup.position.set(0, 0, 0);
      rig.headGroup.rotation.set(0, 0, 0);
      hide(p.head);
      inst.setPartVisible('Hair', false);
      inst.setPartVisible('Eyes', false);
    }

    // 2. Held pickup weapons + forearm accessory props -> weapon-arm forearm frame
    const fw = inst.anchors.forearmWeapon;
    if (fw) {
      const ud = rig.rArm?.userData || {};
      for (const k of ['bat', 'hammer', 'pistol', 'bottle', 'emptyBottle', 'rocket', 'shield', 'mjolnir']) {
        reparent(ud[k], fw);
      }
      for (const obj of [rig.accKatana, rig.accKunai, rig.chidoriOrb, rig.rasenganPalm, rig.accScythe]) {
        reparent(obj, fw);
      }
    }

    // 3. Body: hide replaced modular meshes, move accessories to the chest bone, keep VFX in `body`
    const body = rig.body;
    const replaced = new Set([p.torso, p.belt, p.buckleOuter, p.buckleGem, rig.lArm, rig.rArm, rig.lLeg, rig.rLeg]);
    if (body.children[0] === p.torso) {
      replaced.add(body.children[1]); // pelvis cap
      replaced.add(body.children[2]); // neck bridge
    }
    const stayInBody = new Set([rig.slashPivot, rig.heldBomb, rig.aura, rig.bunshinAura].filter(Boolean));
    for (const child of [...body.children]) {
      if (child === rig.headGroup || stayInBody.has(child)) continue;
      if (replaced.has(child)) {
        hide(child);
      } else if (inst.anchors.chest) {
        reparent(child, inst.anchors.chest);
      } else {
        hide(child);
      }
    }

    rig.root.add(inst.root);
    if (!rig.isClone) {
      rig.flashMaterials.push(...inst.toonMaterials);
    } else if (rig._disposables) {
      rig._disposables.push(...Object.values(inst.materials), inst.outlineMat);
    }
    rig.skinned = inst;
    rig._skinnedRestore = { moved, hidden };
  }

  /** Adopt an object added to `rig.body` after the skinned swap (e.g. late Blender headgear wings). */
  _skinnedAdoptToChest(rig, obj) {
    const chest = rig?.skinned?.anchors?.chest;
    if (!chest || !obj || !obj.parent) return;
    rig._skinnedRestore?.moved.push({
      obj,
      parent: obj.parent,
      position: obj.position.clone(),
      quaternion: obj.quaternion.clone(),
      scale: obj.scale.clone()
    });
    chest.add(obj);
  }

  /** Reverts a rig to its modular body (used when a custom GLB skin takes over). */
  _removeSkinnedFromRig(rig) {
    const inst = rig?.skinned;
    if (!inst) return;
    const r = rig._skinnedRestore || { moved: [], hidden: [] };
    for (let i = r.moved.length - 1; i >= 0; i--) {
      const m = r.moved[i];
      m.parent.add(m.obj);
      m.obj.position.copy(m.position);
      m.obj.quaternion.copy(m.quaternion);
      m.obj.scale.copy(m.scale);
    }
    for (const o of r.hidden) o.visible = true;
    const own = new Set(inst.toonMaterials);
    rig.flashMaterials = rig.flashMaterials.filter((m) => !own.has(m));
    inst.dispose();
    rig.skinned = null;
    rig._skinnedRestore = null;
  }

  _upgradeAllSkinnedFighters() {
    for (const rig of this.fighterMeshes.values()) this._applySkinnedFighterToRig(rig);
    for (const rig of this.cloneMeshes.values()) this._applySkinnedFighterToRig(rig);
  }

  /** Per-frame: drive the skinned instance from the fighter's existing state (read-only). */
  _animateSkinnedFighter(rig, f, dt, ctx) {
    const sk = rig.skinned;
    const a = rig.anim;
    const req = fighterAnimState(f, ctx);
    sk.playState(req.name, req);
    const knocked = f.state === 'knocked';
    sk.setOrientation(ctx.facingYaw, knocked ? a.bp : 0, knocked ? a.br * 0.5 : 0);
    const ls = Math.max(0.65, a.landSq || 1);
    const inv = 1 / Math.sqrt(ls);
    sk.pivot.scale.set(inv, ls, inv);
    sk.update(dt);
  }

  // Tapered 3D Curved Anime Crescent Slash Ribbon Geometry (2x wider, sweeping & razor-tipped!)
  _createCrescentSlashGeometry(innerR, outerR, arcAngle = Math.PI * 1.45, segs = 36, bowY = 8) {
    const positions = [];
    const uvs = [];
    const indices = [];
    const midR = (innerR + outerR) * 0.5;
    const halfW = (outerR - innerR) * 0.5;

    for (let i = 0; i <= segs; i++) {
      const t = i / segs; // 0 (trailing tail) -> 1 (leading tip)
      const ang = -arcAngle * 0.5 + t * arcAngle;
      // Asymmetric anime crescent taper: thin needle tail -> wide sweeping belly -> sharp leading tip!
      const taper = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const rIn = midR - halfW * taper * 1.05;
      const rOut = midR + halfW * (0.2 + taper * 0.95);
      const liftY = Math.sin(t * Math.PI) * bowY;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);

      positions.push(cosA * rIn, liftY * 0.45, sinA * rIn);
      uvs.push(t, 0);

      positions.push(cosA * rOut, liftY, sinA * rOut);
      uvs.push(t, 1);

      if (i < segs) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // =========================================================================
  // LOBBY 3D HERO SHOWCASE (Podium, Rotating Energy Rings, Hero Spotlight & Flourishes)
  // =========================================================================
  _initLobbyShowcase() {
    const grp = new THREE.Group();
    grp.name = 'lobby_hero_showcase';
    grp.visible = false;

    // 1. Sleek Low-Profile Beveled Podium Rim flush around (0, 0, 0) so fighter boots rest cleanly on stage center!
    const rimMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.28,
      metalness: 0.78
    });
    const goldAccentMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.32,
      roughness: 0.24,
      metalness: 0.82
    });
    const outerPlinth = new THREE.Mesh(new THREE.TorusGeometry(35.5, 2.4, 8, 48), rimMetalMat);
    outerPlinth.rotation.x = Math.PI / 2;
    outerPlinth.position.y = 0.8;
    outerPlinth.receiveShadow = true;

    const innerGoldTrim = new THREE.Mesh(new THREE.TorusGeometry(32.4, 0.95, 8, 48), goldAccentMat);
    innerGoldTrim.rotation.x = Math.PI / 2;
    innerGoldTrim.position.y = 1.15;

    // Subtle illuminated podium core disc (flush at y = 0.22, zero z-fighting via polygonOffset)
    const coreDiscMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const coreDisc = new THREE.Mesh(new THREE.CircleGeometry(31.5, 40), coreDiscMat);
    coreDisc.rotation.x = -Math.PI / 2;
    coreDisc.position.y = 0.22;

    // 2. Counter-Rotating Holographic Energy Rings Underfoot
    const outerRingMat = new THREE.MeshBasicMaterial({
      map: getLobbyRingTexture(),
      color: 0xffffff,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const outerEnergyRing = new THREE.Mesh(new THREE.PlaneGeometry(92, 92), outerRingMat);
    outerEnergyRing.rotation.x = -Math.PI / 2;
    outerEnergyRing.position.y = 0.55;

    const innerRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.45, 1.65, 2.2),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const innerEnergyRing = new THREE.Mesh(new THREE.TorusGeometry(25.5, 0.9, 8, 40), innerRingMat);
    innerEnergyRing.rotation.x = Math.PI / 2;
    innerEnergyRing.position.y = 1.45;

    // 3. Subtle Silky Fresnel-Feathered Vertical Volumetric Hero Spotlight Cone descending onto the showcased fighter
    const spotConeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(0xfff3d1) },
        uOpacity: { value: 0.22 }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          float fresnel = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.75);
          float vFade = smoothstep(1.0, 0.22, vUv.y) * smoothstep(0.0, 0.14, vUv.y);
          float alpha = fresnel * vFade * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `
    });
    const spotConeGeo = new THREE.CylinderGeometry(20, 48, 150, 28, 1, true);
    spotConeGeo.translate(0, 75, 0);
    const spotCone = new THREE.Mesh(spotConeGeo, spotConeMat);
    spotCone.position.y = 0.4;

    // 4. Subtle Rising Heroic Sparkle Motes orbiting the podium rim (8 tiny motes, hidden in fast mode)
    const motesGroup = new THREE.Group();
    const moteGeo = new THREE.OctahedronGeometry(1.35, 0);
    const moteMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.0, 1.85, 0.95),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const motes = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(moteGeo, moteMat);
      motesGroup.add(m);
      motes.push({ mesh: m, phase: (i / 8) * Math.PI * 2, speed: 0.34 + (i % 3) * 0.08, radius: 28 + (i % 2) * 8 });
    }

    grp.add(outerPlinth, innerGoldTrim, coreDisc, outerEnergyRing, innerEnergyRing, spotCone, motesGroup);
    this.scene.add(grp);

    this.lobbyShowcase = {
      group: grp,
      outerEnergyRing,
      innerEnergyRing,
      outerRingMat,
      innerRingMat,
      coreDiscMat,
      spotCone,
      spotConeMat,
      motesGroup,
      motes,
      pulseBoost: 0,
      wasLobby: false
    };
  }

  _updateLobbyShowcase(game, stage, playerRef, realDt) {
    const sc = this.lobbyShowcase;
    if (!sc) return;
    const isLobby = game.phase === 'lobby';
    sc.group.visible = isLobby;

    if (!isLobby) {
      if (sc.wasLobby) {
        // Restore active stage's accentPoint preset cleanly when entering battle
        const lt = ARENA_THEME_LIGHTING[stage?.theme] || ARENA_THEME_LIGHTING.sky;
        this.accentPoint.position.set(0, 65, 0);
        this.accentPoint.color.setHex(lt.accentColor || 0xf97316);
        this.accentPoint.intensity = lt.accentIntensity || 0;
        sc.wasLobby = false;
      }
      this._lobbyAutoFlourishTimer = 3.8;
      return;
    }
    sc.wasLobby = true;

    const isFast = this.qualityMode === 'fast';
    const px = playerRef ? playerRef.x : 0;
    const py = playerRef ? playerRef.y : 0;
    const pz = playerRef ? playerRef.z : 0;
    sc.group.position.set(px, py, pz);

    // Theme-matched hero energy accent tint
    const theme = stage?.theme || 'sky';
    const accentHex = theme === 'dojo'
      ? 0xfb7185
      : (theme === 'cyber' ? 0x22d3ee : (theme === 'lava' ? 0xf97316 : (theme === 'space' ? 0x818cf8 : (theme === 'harbor' ? 0x38bdf8 : 0xfacc15))));
    sc.coreDiscMat.color.setHex(accentHex);

    // Occasional heroic battle-stance flourish while idling in Lobby!
    if (this.lobbyPoseTimer <= 0 && Math.abs(this.lobbyYawVel) < 0.15) {
      this._lobbyAutoFlourishTimer -= realDt;
      if (this._lobbyAutoFlourishTimer <= 0) {
        const autoCycle = ['victory', 'uppercut', 'roundhouse', 'special'];
        const nextPose = autoCycle[this.lobbyPoseIdx % autoCycle.length];
        this.triggerLobbyPose(nextPose, true);
        this._lobbyAutoFlourishTimer = 5.6 + Math.random() * 2.4;
      }
    }

    // Flourish energy flare decays smoothly back to calm showcase glow
    const targetBoost = this.lobbyPoseTimer > 0 ? 1.0 : 0.0;
    sc.pulseBoost += (targetBoost - sc.pulseBoost) * Math.min(1, realDt * 7.5);

    const t = game.time || 0;
    const spinBoost = 1 + sc.pulseBoost * 1.85;
    sc.outerEnergyRing.rotation.z -= realDt * 0.55 * spinBoost;
    sc.innerEnergyRing.rotation.z += realDt * 1.05 * spinBoost;
    const ringScale = 1 + Math.sin(t * 2.6) * 0.025 + sc.pulseBoost * 0.09;
    sc.innerEnergyRing.scale.setScalar(ringScale);
    sc.outerRingMat.opacity = 0.78 + Math.sin(t * 2.2) * 0.10 + sc.pulseBoost * 0.14;
    sc.coreDiscMat.opacity = 0.12 + Math.sin(t * 2.4) * 0.04 + sc.pulseBoost * 0.14;

    // Subtle volumetric hero spotlight cone + reuse existing accentPoint as warm studio key-light (zero extra light shader cost!)
    sc.spotCone.visible = !isFast;
    if (sc.spotConeMat.uniforms?.uOpacity) {
      sc.spotConeMat.uniforms.uOpacity.value = 0.22 + Math.sin(t * 1.8) * 0.03 + sc.pulseBoost * 0.12;
    }
    this.accentPoint.position.set(px + 22, py + 92, pz + 68);
    this.accentPoint.color.setHex(0xfff5dc);
    this.accentPoint.intensity = isFast ? 0.5 : (1.55 + sc.pulseBoost * 0.65);

    // Spiraling showcase motes around podium rim
    sc.motesGroup.visible = !isFast;
    if (!isFast) {
      for (const m of sc.motes) {
        const cycle = (t * m.speed + m.phase / (Math.PI * 2)) % 1;
        const ang = t * 0.85 + m.phase;
        const r = m.radius + Math.sin(cycle * Math.PI) * 3.5;
        m.mesh.position.set(Math.cos(ang) * r, 3 + cycle * 54, Math.sin(ang) * r);
        const s = Math.sin(cycle * Math.PI) * (0.85 + sc.pulseBoost * 0.45);
        m.mesh.scale.setScalar(Math.max(0.01, s));
      }
    }
  }

  // =========================================================================
  // LOBBY 360° TURNTABLE & TAUNT POSE API
  // =========================================================================
  setLobbyYaw(yaw) {
    this.lobbyYaw = Number.isFinite(yaw) ? yaw : 0;
    this.lobbyYawVel = 0;
    this.lobbyYawOverride = true;
  }

  addLobbyYaw(delta) {
    if (!Number.isFinite(delta)) return;
    this.lobbyYaw += delta;
    this.lobbyYawVel = Math.max(-14, Math.min(14, delta * 14));
    this.lobbyYawOverride = true;
  }

  resetLobbyYaw() {
    this.lobbyYawOverride = false;
    this.lobbyYawVel = 0;
  }

  triggerLobbyPose(poseName = null, isAutoFlourish = false) {
    const cycle = ['uppercut', 'roundhouse', 'victory', 'special'];
    this.lobbyPoseName = poseName || cycle[this.lobbyPoseIdx % cycle.length];
    this.lobbyPoseIdx = (this.lobbyPoseIdx + 1) % cycle.length;
    this.lobbyPoseDur = this.lobbyPoseName === 'victory' ? 1.15 : 0.72;
    this.lobbyPoseTimer = this.lobbyPoseDur;
    if (!isAutoFlourish) {
      this._lobbyAutoFlourishTimer = 6.2;
      this.spawnImpactStarburst(0, 26, 12, this.lobbyPoseName === 'victory' ? '#fde047' : '#38bdf8', 0.95);
    }
  }

  // =========================================================================
  // DRAMATIC CAMERA ZOOM API (KO Slow-Mo / Finishers / Victory Orbit)
  // =========================================================================
  setDramaZoom(targetX, targetY, targetZ, strength = 0.75, duration = 0.9) {
    const clamped = Math.max(0, Math.min(1, Number(strength) || 0));
    if (clamped <= 0.001) {
      this.clearDramaZoom();
      return;
    }
    this.dramaZoom.active = true;
    this.dramaZoom.x = targetX;
    this.dramaZoom.y = targetY;
    this.dramaZoom.z = targetZ;
    this.dramaZoom.strength = clamped;
    this.dramaZoom.timer = Math.max(0.05, Number(duration) || 0.9);
  }

  clearDramaZoom() {
    this.dramaZoom.active = false;
    this.dramaZoom.strength = 0;
    this.dramaZoom.timer = 0;
  }

  _addOutline(mesh, scale = 1.055) {
    const out = new THREE.Mesh(mesh.geometry, this.outlineMat);
    const refined = 1 + (scale - 1) * 0.90;
    out.scale.setScalar(refined);
    out.castShadow = false;
    out.receiveShadow = false;
    out.userData.isOutline = true;
    out.userData.noShadow = true;
    mesh.add(out);
    mesh.userData.outlineMesh = out;
    return out;
  }

  _makeGlowRing(inner, outer, color, opacity) {
    const geo = new THREE.RingGeometry(inner, outer, 36);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false
    });
    return new THREE.Mesh(geo, mat);
  }

  _getContactShadowTexture() {
    if (this._contactShadowTex) return this._contactShadowTex;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(9, 13, 26, 0.72)');
    g.addColorStop(0.45, 'rgba(9, 13, 26, 0.44)');
    g.addColorStop(0.78, 'rgba(9, 13, 26, 0.14)');
    g.addColorStop(1.0, 'rgba(9, 13, 26, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    this._contactShadowTex = tex;
    return tex;
  }

  _getSurfaceBelow(stage, x, z, y) {
    if (!stage || !Array.isArray(stage.platforms)) return 0;
    let best = null;
    for (const p of stage.platforms) {
      if (Math.abs(x - p.x) <= p.w * 0.5 + 10 && Math.abs(z - p.z) <= p.d * 0.5 + 10) {
        if (p.y <= y + 14 && (best === null || p.y > best)) {
          best = p.y;
        }
      }
    }
    return best;
  }

  // Reusable Sculpted 3D Potion Bottle Mesh (full glowing emerald flask OR translucent empty glass flask)
  _createBottleMesh(isEmpty = false, scale = 1.0) {
    const g = new THREE.Group();

    const glassMat = new THREE.MeshStandardMaterial({
      color: isEmpty ? 0xe0f2fe : 0xd1fae5,
      roughness: 0.08,
      metalness: 0.22,
      transparent: true,
      opacity: isEmpty ? 0.50 : 0.42,
      depthWrite: false
    });

    // Curved glass belly
    const belly = new THREE.Mesh(new THREE.SphereGeometry(4.4, 16, 14), glassMat);
    belly.scale.set(1.0, 0.92, 1.0);
    g.add(belly);

    // Tapered narrow glass neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 2.25, 4.2, 14), glassMat);
    neck.position.y = 4.6;
    g.add(neck);

    // Flared glass lip rim
    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.42, 8, 16),
      new THREE.MeshStandardMaterial({
        color: isEmpty ? 0xbae6fd : 0xa7f3d0,
        roughness: 0.12,
        metalness: 0.35,
        transparent: true,
        opacity: 0.72
      })
    );
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 6.7;
    g.add(lip);

    // Crisp specular glass glint highlight arc on belly
    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, depthWrite: false })
    );
    glint.scale.set(0.55, 1.4, 0.35);
    glint.position.set(-2.1, 1.1, 3.1);
    g.add(glint);

    if (!isEmpty) {
      // Glowing HDR Emerald Healing Potion Liquid inside!
      const liquid = new THREE.Mesh(
        new THREE.SphereGeometry(3.55, 14, 12),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 1.85, 0.68) })
      );
      liquid.scale.set(1.0, 0.86, 1.0);
      liquid.position.y = -0.35;
      g.add(liquid);

      // Bright inner elixir core sparkle
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 10, 10),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 2.4, 1.25) })
      );
      core.position.y = -0.2;
      g.add(core);

      // Warm wooden cork stopper
      const cork = new THREE.Mesh(
        new THREE.CylinderGeometry(1.42, 1.22, 2.4, 12),
        new THREE.MeshToonMaterial({ color: 0xb45309, gradientMap: this.toonGradientMap })
      );
      cork.position.y = 7.45;
      this._addOutline(cork, 1.09);
      g.add(cork);
    } else {
      // Icy glass rim sheen inside empty bottle so it reads clearly mid-air & in-hand
      const innerRim = new THREE.Mesh(
        new THREE.TorusGeometry(3.2, 0.28, 8, 18),
        new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55, depthWrite: false })
      );
      innerRim.rotation.x = Math.PI / 2;
      innerRim.position.y = -0.4;
      g.add(innerRim);
    }

    g.scale.setScalar(scale);
    return g;
  }

  setQuality(val) {
    let mode = 'high';
    if (typeof val === 'string') {
      const s = val.toLowerCase();
      if (s === 'fast' || s === 'lite' || s === 'low') mode = 'fast';
      else if (s === 'ultra') mode = 'ultra';
      else mode = 'high';
    } else {
      mode = val ? 'high' : 'fast';
    }

    const wasFast = this.qualityMode === 'fast';
    this.qualityMode = mode;
    this.highQuality = mode !== 'fast';
    this.useComposer = mode === 'ultra';

    const dpr = window.devicePixelRatio || 1;
    const cap = mode === 'ultra' ? 1.75 : (mode === 'high' ? 1.5 : 1.0);
    this.renderer.setPixelRatio(Math.min(dpr, cap));
    this.bloomPass.enabled = this.useComposer;
    this.sunLight.castShadow = mode !== 'fast';
    this.renderer.shadowMap.enabled = mode !== 'fast';
    this.resize(window.innerWidth, window.innerHeight);

    // Refresh active stage decor budget if crossing fast <-> high/ultra threshold
    if (this.currentStage && wasFast !== (mode === 'fast')) {
      const prevStage = this.currentStage;
      this.currentStageId = null;
      this.buildStage(prevStage);
    }
  }

  resize(w, h) {
    this.width = Math.max(300, Math.floor(w));
    this.height = Math.max(300, Math.floor(h));
    const aspect = this.width / this.height;
    this.isLandscape = aspect > 1.15;
    this._baseFov = this.isLandscape ? 42 : 52;
    this.camera.fov = this._baseFov;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
    if (this.useComposer) {
      this.composer.setSize(this.width, this.height);
      this.bloomPass.resolution.set(this.width, this.height);
    }
  }

  _clearGroup(grp) {
    while (grp.children.length) grp.remove(grp.children[0]);
  }

  _getBackdropTexture(stageId) {
    if (this._backdropCache.has(stageId)) return this._backdropCache.get(stageId);
    const tex = this._textureLoader.load(`/art/arenas/${stageId}.webp`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.MirroredRepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(3, 1);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    this._backdropCache.set(stageId, tex);
    return tex;
  }

  _getItemIconTexture(iconKey) {
    const key = String(iconKey || 'bottle').trim().toLowerCase();
    const mapped = key === 'emptybottle' ? 'bottle_throw' : (key === 'iceorb' ? 'bomb' : key);
    if (this._itemIconCache.has(mapped)) return this._itemIconCache.get(mapped);
    const tex = this._textureLoader.load(`/art/icons/${mapped}.webp`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    this._itemIconCache.set(mapped, tex);
    return tex;
  }

  clearCloneMeshes() {
    for (const [k, rig] of this.cloneMeshes.entries()) {
      this.entitiesGroup.remove(rig.root);
      if (rig._disposables) {
        for (const d of rig._disposables) {
          try { d.dispose?.(); } catch (_) {}
        }
      }
      this.cloneMeshes.delete(k);
    }
  }

  buildStage(stage) {
    if (this.currentStageId === stage.id) return;
    this.currentStageId = stage.id;
    this.currentStage = stage;
    this._clearGroup(this.stageGroup);
    this._clearGroup(this.envGroup);
    this.clearCloneMeshes();
    this.torchFlames = [];
    this.clouds = [];
    this.animatedProps = [];
    this.dangerStrips = [];
    this.backdropMesh = null;

    const isFast = this.qualityMode === 'fast';
    const stageDecorOpts = { isFast, textures: this._getArenaTextureHelpers() };
    const lt = ARENA_THEME_LIGHTING[stage.theme] || ARENA_THEME_LIGHTING.sky;
    const skyCols = lt.skyCols || [0x1d4ed8, 0x38bdf8, 0xfde68a];

    // 1. RICH VERTICAL SKY DOME GRADIENT (unified across all 6 stages!)
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        cTop: { value: new THREE.Color(skyCols[0]) },
        cMid: { value: new THREE.Color(skyCols[1]) },
        cBot: { value: new THREE.Color(skyCols[2]) }
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 cTop;
        uniform vec3 cMid;
        uniform vec3 cBot;
        varying vec3 vPos;
        void main() {
          float h = clamp(vPos.y * 1.25 + 0.48, 0.0, 1.0);
          vec3 col = h < 0.5 ? mix(cBot, cMid, h * 2.0) : mix(cMid, cTop, (h - 0.5) * 2.0);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1900, 24, 16), skyMat);
    skyDome.renderOrder = -3;
    this.envGroup.add(skyDome);

    // 2. PAINTED 360° ATMOSPHERIC HORIZON BACKDROP CYLINDER (/art/arenas/${stage.id}.webp)
    const backdropTex = this._getBackdropTexture(stage.id);
    const backdropMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      transparent: true,
      fog: false,
      uniforms: {
        uMap: { value: backdropTex },
        uTint: { value: new THREE.Color(lt.backdropTint ?? 0xffffff) },
        uSkyMid: { value: new THREE.Color(skyCols[1]) },
        uTintMix: { value: lt.backdropBlend ?? 0.16 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uTint;
        uniform vec3 uSkyMid;
        uniform float uTintMix;
        varying vec2 vUv;
        void main() {
          // Sample 3x mirrored panoramic horizon wrap seamlessly around the 360° cylinder
          vec2 uv = vec2(vUv.x * 3.0, clamp(vUv.y * 0.88 + 0.10, 0.02, 0.98));
          vec4 tex = texture2D(uMap, uv);
          vec3 col = mix(tex.rgb * uTint, uSkyMid, uTintMix);
          // Smooth atmospheric feather at top & bottom into the vertical Sky Dome gradient
          float topFade = smoothstep(1.0, 0.72, vUv.y);
          float botFade = smoothstep(0.0, 0.20, vUv.y);
          float alpha = topFade * botFade * 0.92;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const backdropCyl = new THREE.Mesh(new THREE.CylinderGeometry(1350, 1350, 720, 32, 1, true), backdropMat);
    backdropCyl.position.y = 35;
    backdropCyl.renderOrder = -2;
    this.envGroup.add(backdropCyl);
    this.backdropMesh = backdropCyl;

    // 3. UNIFIED ATMOSPHERIC LIGHTING & FOG FROM ARENA PRESET
    this.scene.fog = new THREE.Fog(lt.fogColor, lt.fogNear, lt.fogFar);
    this.hemiLight.color.setHex(lt.hemiSky);
    this.hemiLight.groundColor.setHex(lt.hemiGround);
    this.sunLight.color.setHex(lt.sunColor);
    this.sunLight.intensity = lt.sunIntensity;
    this.rimLight.color.setHex(lt.rimColor);
    this.accentPoint.color.setHex(lt.accentColor || 0xf97316);
    this.accentPoint.intensity = lt.accentIntensity || 0;

    // 4. NON-COLLIDING 3D ARCHITECTURAL LANDMARKS PER STAGE THEME
    const isDecorModuleTheme = ['lava', 'dojo', 'harbor', 'space'].includes(stage.theme);
    if (isDecorModuleTheme) {
      const extraAnims = buildArenaDecor(THREE, stage, this.envGroup, this.stageGroup, stageDecorOpts);
      if (Array.isArray(extraAnims)) this.animatedProps.push(...extraAnims);
    } else if (stage.theme === 'sky') {
      // Glowing 3D Sun Orb + Soft Golden Solar Halo in sky
      const sunOrb = new THREE.Mesh(
        new THREE.SphereGeometry(58, 16, 16),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.48, 1.32, 0.68), fog: false })
      );
      sunOrb.position.set(340, 420, -680);
      const sunHalo = new THREE.Mesh(
        new THREE.RingGeometry(60, 118, 32),
        new THREE.MeshBasicMaterial({
          color: 0xfde68a,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
          fog: false
        })
      );
      sunHalo.position.copy(sunOrb.position);
      this.envGroup.add(sunOrb, sunHalo);

      // Soft Layered Stylized Anime Clouds (warm sunlit crown + subtle sky-tinted underside puffs!)
      const cloudTopMat = new THREE.MeshToonMaterial({ color: 0xfffdf5, gradientMap: getToonGradient(), transparent: true, opacity: 0.92 });
      const cloudBaseMat = new THREE.MeshToonMaterial({ color: 0xe0f2fe, gradientMap: getToonGradient(), transparent: true, opacity: 0.84 });
      const cloudPuffGeo = new THREE.SphereGeometry(1, 14, 10);
      const cloudLayout = [
        { x: -34, y: -3, z:  2, sx: 30, sy: 14, sz: 22, top: false },
        { x:  34, y: -2, z: -2, sx: 28, sy: 13, sz: 21, top: false },
        { x:   0, y: -6, z:  4, sx: 46, sy: 14, sz: 26, top: false },
        { x: -16, y:  9, z:  0, sx: 28, sy: 18, sz: 22, top: true  },
        { x:  18, y:  7, z:  3, sx: 25, sy: 16, sz: 20, top: true  },
        { x:   2, y: 15, z: -3, sx: 24, sy: 17, sz: 20, top: true  }
      ];
      for (let i = 0; i < 10; i++) {
        const cg = new THREE.Group();
        for (const p of cloudLayout) {
          const puff = new THREE.Mesh(cloudPuffGeo, p.top ? cloudTopMat : cloudBaseMat);
          puff.position.set(p.x, p.y, p.z);
          puff.scale.set(p.sx, p.sy, p.sz);
          cg.add(puff);
        }
        const s = 0.85 + (i % 3) * 0.22;
        cg.scale.setScalar(s);
        cg.position.set(-720 + i * 168, -75 + (i % 3) * 92, -490 - (i % 4) * 95);
        this.envGroup.add(cg);
        this.clouds.push({ mesh: cg, speed: 10 + (i % 3) * 5 });
      }

      // LANDMARK 1: Grand Golden Colosseum Archway + Fluttering Tournament Banners behind north edge (z = -385)
      const archGroup = new THREE.Group();
      archGroup.position.set(0, 0, -385);
      const archMarble = new THREE.MeshStandardMaterial({ color: 0xf5efe2, roughness: 0.38, metalness: 0.12 });
      const archGold = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.68 });
      const archGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.85, 1.45, 0.4) });

      for (const sx of [-135, 135]) {
        const ped = new THREE.Mesh(new THREE.BoxGeometry(54, 26, 54), archMarble);
        ped.position.set(sx, 13, 0);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(18, 22, 150, 16), archMarble);
        col.position.set(sx, 95, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(50, 16, 50), archGold);
        cap.position.set(sx, 174, 0);
        archGroup.add(ped, col, cap);

        // Hanging Tournament Banner
        const bannerMat = new THREE.MeshToonMaterial({
          map: getBannerTexture(sx < 0 ? '#dc2626' : '#2563eb', '#fbbf24'),
          gradientMap: getToonGradient(),
          side: THREE.DoubleSide
        });
        const bannerPivot = new THREE.Group();
        bannerPivot.position.set(sx, 164, 24);
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 42, 8), archGold);
        rod.rotation.z = Math.PI / 2;
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(34, 88), bannerMat);
        cloth.position.y = -46;
        bannerPivot.add(rod, cloth);
        archGroup.add(bannerPivot);
        this.animatedProps.push({ type: 'banner', mesh: bannerPivot, phase: sx });
      }

      // Curved Golden Arch Span + Sunburst Crest
      const archSpan = new THREE.Mesh(new THREE.TorusGeometry(135, 14, 12, 32, Math.PI), archGold);
      archSpan.position.set(0, 172, 0);
      const archInner = new THREE.Mesh(new THREE.TorusGeometry(122, 5, 8, 32, Math.PI), archMarble);
      archInner.position.set(0, 172, 0);
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(22, 0), archGlow);
      crest.position.set(0, 314, 0);
      const crestRing = new THREE.Mesh(new THREE.TorusGeometry(30, 4, 8, 24), archGold);
      crestRing.position.set(0, 314, 0);
      archGroup.add(archSpan, archInner, crest, crestRing);
      this.animatedProps.push({ type: 'spinY', mesh: crest, speed: 1.4 });
      this.envGroup.add(archGroup);

      // LANDMARK 2: Distant Floating Sky-Sanctuary Mini-Islands
      const rockMat = new THREE.MeshToonMaterial({ color: 0x64748b, gradientMap: getToonGradient() });
      const grassMat = new THREE.MeshToonMaterial({ color: 0x34d399, gradientMap: getToonGradient() });
      const islandCoords = [
        { x: -620, y: 60, z: -260, s: 1.1 },
        { x: 640, y: 90, z: -290, s: 1.25 },
        { x: -560, y: -30, z: 240, s: 0.85 },
        { x: 590, y: -15, z: 210, s: 0.9 }
      ];
      for (const ic of islandCoords) {
        const ig = new THREE.Group();
        const cone = new THREE.Mesh(new THREE.ConeGeometry(58, 95, 7), rockMat);
        cone.rotation.x = Math.PI;
        cone.position.y = -48;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(58, 54, 14, 7), grassMat);
        const ruin1 = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 44, 10), archMarble);
        ruin1.position.set(-16, 28, -8);
        const ruin2 = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 30, 10), archMarble);
        ruin2.position.set(16, 21, 10);
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(11, 0), archGlow);
        crystal.position.set(0, 42, 0);
        ig.add(cone, cap, ruin1, ruin2, crystal);
        ig.position.set(ic.x, ic.y, ic.z);
        ig.scale.setScalar(ic.s);
        this.envGroup.add(ig);
        this.animatedProps.push({ type: 'bob', mesh: ig, baseY: ic.y, amp: 8, speed: 1.1, phase: ic.x * 0.01 });
      }

      // Subtle sunlit golden floating dust motes (1 InstancedMesh draw call, skipped in fast mode)
      if (!isFast) {
        const moteCount = 30;
        const moteInst = new THREE.InstancedMesh(
          new THREE.OctahedronGeometry(2.1, 0),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(1.9, 1.7, 0.85),
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          }),
          moteCount
        );
        moteInst.frustumCulled = false;
        const motes = [];
        for (let i = 0; i < moteCount; i++) {
          motes.push({
            x: ((i * 197) % 1060) - 530,
            y: 25 + ((i * 83) % 190),
            z: ((i * 149) % 820) - 410,
            ampY: 10 + (i % 4) * 5,
            ampX: 16 + (i % 3) * 8,
            speed: 0.45 + (i % 5) * 0.14,
            phase: i * 1.17,
            scale: 0.55 + (i % 3) * 0.28
          });
        }
        this.envGroup.add(moteInst);
        this.animatedProps.push({ type: 'ambientMotes', mesh: moteInst, items: motes });
      }
    } else if (stage.theme === 'cyber') {
      // 3D Neon City Towers in background
      const bMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.52 });
      const nCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.28, 1.65, 2.05) });
      const nPink = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.95, 0.38, 1.25) });
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const r = 670 + (i % 3) * 95;
        const bh = 240 + (i * 53) % 260;
        const bw = 70 + (i % 3) * 18;
        const tower = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), bMat);
        tower.position.set(Math.cos(ang) * r, bh * 0.5 - 230, Math.sin(ang) * r);
        this.envGroup.add(tower);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(bw + 4, 8, bw + 4), i % 2 === 0 ? nCyan : nPink);
        strip.position.set(tower.position.x, tower.position.y + bh * 0.42, tower.position.z);
        this.envGroup.add(strip);
        const strip2 = new THREE.Mesh(new THREE.BoxGeometry(bw + 3, 5, bw + 3), i % 2 === 0 ? nPink : nCyan);
        strip2.position.set(tower.position.x, tower.position.y + bh * 0.14, tower.position.z);
        this.envGroup.add(strip2);
      }

      // LANDMARK 1: GLOWING NEON TRIM RAILS ON ELEVATED ROOFTOP DECKS & BACK FLANKS (non-colliding!)
      const railPostMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.34, metalness: 0.78 });
      const addNeonRailSegment = (x, y, z, len, alongZ, tubeMat) => {
        const rg = new THREE.Group();
        rg.position.set(x, y, z);
        if (alongZ) rg.rotation.y = Math.PI / 2;
        const topTube = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, len, 8), tubeMat);
        topTube.rotation.z = Math.PI / 2;
        topTube.position.y = 22;
        const midTube = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, len, 8), tubeMat === nCyan ? nPink : nCyan);
        midTube.rotation.z = Math.PI / 2;
        midTube.position.y = 12;
        rg.add(topTube, midTube);
        const postCount = Math.max(2, Math.round(len / 64) + 1);
        for (let k = 0; k < postCount; k++) {
          const px = -len * 0.5 + (k / (postCount - 1)) * len;
          const post = new THREE.Mesh(new THREE.BoxGeometry(4.5, 25, 4.5), railPostMat);
          post.position.set(px, 12.5, 0);
          rg.add(post);
        }
        this.stageGroup.add(rg);
      };
      // North raised deck back neon rail + Side raised decks outer flank neon rails + North helipad corner rails
      addNeonRailSegment(0, 54, -271, 252, false, nCyan);
      addNeonRailSegment(-394, 50, -45, 178, true, nPink);
      addNeonRailSegment(394, 50, 45, 178, true, nCyan);
      addNeonRailSegment(-290, 0, -323, 270, false, nCyan);
      addNeonRailSegment(290, 0, -323, 270, false, nPink);

      // LANDMARK 2: HOLOGRAPHIC CYBERPUNK SIGNAGE PANELS + PROJECTION EMITTERS
      const beamTex = getLightBeamTexture();
      const holoBeamCyan = new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const holoBeamPink = new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0xf472b6,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const billboardConfigs = [
        { x: 0, y: 185, z: -415, ry: 0, w: 228, h: 114, v: 0, accent: nCyan, beam: holoBeamCyan },
        { x: -520, y: 152, z: -225, ry: 0.62, w: 184, h: 92, v: 1, accent: nPink, beam: holoBeamPink },
        { x: 520, y: 152, z: -225, ry: -0.62, w: 184, h: 92, v: 2, accent: nCyan, beam: holoBeamCyan }
      ];
      for (const bc of billboardConfigs) {
        const bg = new THREE.Group();
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(bc.w + 14, bc.h + 14, 8),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.25 })
        );
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(bc.w + 22, 5.5, 10), bc.accent);
        topBar.position.y = bc.h * 0.5 + 9;
        const botBar = new THREE.Mesh(new THREE.BoxGeometry(bc.w + 22, 5.5, 10), bc.accent === nCyan ? nPink : nCyan);
        botBar.position.y = -bc.h * 0.5 - 9;
        const screenMat = new THREE.MeshBasicMaterial({
          map: getBillboardTexture(bc.v),
          transparent: true,
          opacity: 0.94,
          side: THREE.DoubleSide
        });
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(bc.w, bc.h), screenMat);
        screen.position.z = 5;
        const pylon = new THREE.Mesh(new THREE.CylinderGeometry(5, 8, 175, 10), bMat);
        pylon.position.y = -bc.h * 0.5 - 88;
        bg.add(frame, topBar, botBar, screen, pylon);
        if (!isFast) {
          const projCone = new THREE.Mesh(new THREE.CylinderGeometry(bc.w * 0.42, 10, 62, 12, 1, true), bc.beam);
          projCone.position.y = -bc.h * 0.5 - 32;
          bg.add(projCone);
        }
        bg.position.set(bc.x, bc.y, bc.z);
        bg.rotation.y = bc.ry;
        this.envGroup.add(bg);
        this.animatedProps.push({ type: 'bob', mesh: bg, baseY: bc.y, amp: 5, speed: 1.6, phase: bc.v * 2.1 });
      }

      // LANDMARK 3: SWEEPING VOLUMETRIC CYBERPUNK SKY SEARCHLIGHT BEAMS!
      const searchlightSpecs = [
        { x: -580, y: 12, z: -560, col: 0x38bdf8, speed: 0.55, phase: 0.0, ampZ: 0.34, ampX: 0.16 },
        { x:  580, y: 12, z: -560, col: 0xf472b6, speed: 0.48, phase: 1.7, ampZ: 0.34, ampX: 0.18 },
        { x: -240, y: -20, z: -690, col: 0xa78bfa, speed: 0.42, phase: 3.1, ampZ: 0.28, ampX: 0.14 },
        { x:  240, y: -20, z: -690, col: 0x22d3ee, speed: 0.52, phase: 4.5, ampZ: 0.28, ampX: 0.14 }
      ];
      const activeSearchlights = isFast ? searchlightSpecs.slice(0, 2) : searchlightSpecs;
      const slGeo = new THREE.CylinderGeometry(82, 10, 820, 14, 1, true);
      slGeo.translate(0, 410, 0);
      for (const sl of activeSearchlights) {
        const pivot = new THREE.Group();
        pivot.position.set(sl.x, sl.y, sl.z);
        const housing = new THREE.Mesh(new THREE.CylinderGeometry(13, 16, 18, 10), railPostMat);
        const slMat = new THREE.MeshBasicMaterial({
          map: beamTex,
          color: sl.col,
          transparent: true,
          opacity: isFast ? 0.22 : 0.28,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const beam = new THREE.Mesh(slGeo, slMat);
        pivot.add(housing, beam);
        this.envGroup.add(pivot);
        this.animatedProps.push({
          type: 'searchlight',
          mesh: pivot,
          speed: sl.speed,
          phase: sl.phase,
          ampZ: sl.ampZ,
          ampX: sl.ampX
        });
      }

      // LANDMARK 4: Rooftop Sci-Fi Communication Antennas & Radar Dishes off back corners
      const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.25 });
      for (const sx of [-475, 475]) {
        const ag = new THREE.Group();
        ag.position.set(sx, 0, -345);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(16, 24, 34, 10), metalMat);
        base.position.y = -15;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 8.5, 220, 10), metalMat);
        mast.position.y = 105;
        const dishRing = new THREE.Mesh(new THREE.TorusGeometry(26, 3.2, 8, 22), nCyan);
        dishRing.position.set(0, 145, 0);
        dishRing.rotation.x = Math.PI / 2;
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(8.5, 12, 10),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.35, 0.7) })
        );
        beacon.position.y = 220;
        ag.add(base, mast, dishRing, beacon);
        this.envGroup.add(ag);
        this.animatedProps.push({ type: 'pulse', mesh: beacon, phase: sx });
      }

      // Subtle floating neon city bokeh / wet-air sparkles (1 InstancedMesh draw call!)
      const cyberMoteCount = isFast ? 16 : 44;
      const cyberMoteInst = new THREE.InstancedMesh(
        new THREE.OctahedronGeometry(2.0, 0),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }),
        cyberMoteCount
      );
      cyberMoteInst.frustumCulled = false;
      const cyberCols = [new THREE.Color(0.35, 1.85, 2.2), new THREE.Color(2.1, 0.45, 1.35)];
      const cyberMotes = [];
      for (let i = 0; i < cyberMoteCount; i++) {
        cyberMotes.push({
          x: ((i * 211) % 1120) - 560,
          y: 22 + ((i * 71) % 210),
          z: ((i * 157) % 860) - 430,
          ampY: 12 + (i % 4) * 5,
          ampX: 14 + (i % 3) * 6,
          speed: 0.65 + (i % 5) * 0.16,
          phase: i * 1.31,
          scale: 0.55 + (i % 3) * 0.3
        });
        cyberMoteInst.setColorAt(i, cyberCols[i % 2]);
      }
      if (cyberMoteInst.instanceColor) cyberMoteInst.instanceColor.needsUpdate = true;
      this.envGroup.add(cyberMoteInst);
      this.animatedProps.push({ type: 'ambientMotes', mesh: cyberMoteInst, items: cyberMotes });
    }

    if (!isDecorModuleTheme) {
      const propAnims = buildBlenderStageProps(THREE, stage, this.envGroup, this.stageGroup, stageDecorOpts);
      if (Array.isArray(propAnims) && propAnims.length) this.animatedProps.push(...propAnims);
    }

    // 5. UPGRADED 3D STAGE SLABS: HD Sculpted Floors + Wet-Roof Specular Sheen + Architectural Side Walls + Thick Beveled Rim Trim + Animated Ring-Out Danger Edge Strips!
    const floorTex = getArenaFloorTexture(stage.theme);
    const sideTex = getPlatformSideTexture(stage.theme);
    const isCyberWet = stage.theme === 'cyber';
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughnessMap: isCyberWet ? getCyberWetRoughnessTexture() : null,
      roughness: isCyberWet ? 0.34 : (stage.theme === 'sky' ? 0.38 : (stage.theme === 'lava' ? 0.40 : 0.44)),
      metalness: isCyberWet ? 0.56 : (stage.theme === 'space' ? 0.40 : (stage.theme === 'lava' ? 0.30 : 0.08)),
      envMapIntensity: isCyberWet ? 1.55 : (stage.theme === 'space' ? 1.25 : 1.0)
    });
    const sideMat = new THREE.MeshStandardMaterial({
      map: sideTex,
      color: 0xffffff,
      roughness: 0.56,
      metalness: (stage.theme === 'cyber' || stage.theme === 'lava' || stage.theme === 'space') ? 0.42 : 0.16
    });
    const underMat = new THREE.MeshStandardMaterial({ color: stage.sideDark, roughness: 0.85, metalness: 0.15 });
    const trimMat = (stage.theme === 'sky' || stage.theme === 'harbor' || stage.theme === 'dojo')
      ? new THREE.MeshStandardMaterial({ color: stage.trim, roughness: 0.28, metalness: 0.65 })
      : new THREE.MeshStandardMaterial({ color: stage.trim, emissive: stage.trim, emissiveIntensity: 0.85, roughness: 0.24, metalness: 0.55 });
    const cornerMetalMat = new THREE.MeshStandardMaterial({
      color: (stage.theme === 'sky' || stage.theme === 'harbor') ? 0xd97706 : 0x1e293b,
      roughness: 0.32,
      metalness: 0.72
    });

    const dangerColA = new THREE.Color(lt.dangerColor ?? stage.trim);
    const dangerColB = new THREE.Color(lt.dangerColor2 ?? 0xffffff);

    // Helper: adds thick beveled perimeter rim frame + corner reinforcement caps + animated glowing Ring-Out danger strip
    const addBeveledRimAndDangerStrip = (p, includeDanger = true) => {
      const rimH = includeDanger ? 10 : 7;
      const rimThick = includeDanger ? 12 : 8;
      const rimY = p.y - rimH * 0.5 + 0.2;

      // 4 Thick Beveled Metallic/Stone Perimeter Frame Rails
      const railN = new THREE.Mesh(new THREE.BoxGeometry(p.w + rimThick * 2, rimH, rimThick), trimMat);
      railN.position.set(p.x, rimY, p.z - p.d * 0.5 - rimThick * 0.35);
      const railS = railN.clone();
      railS.position.z = p.z + p.d * 0.5 + rimThick * 0.35;

      const railW = new THREE.Mesh(new THREE.BoxGeometry(rimThick, rimH, p.d + rimThick * 0.8), trimMat);
      railW.position.set(p.x - p.w * 0.5 - rimThick * 0.35, rimY, p.z);
      const railE = railW.clone();
      railE.position.x = p.x + p.w * 0.5 + rimThick * 0.35;

      railN.receiveShadow = railS.receiveShadow = railW.receiveShadow = railE.receiveShadow = true;
      this.stageGroup.add(railN, railS, railW, railE);

      // 4 Heavy Chamfered Corner Bumper Caps
      const capSz = includeDanger ? 22 : 14;
      const capH = includeDanger ? 14 : 9;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const corner = new THREE.Mesh(new THREE.BoxGeometry(capSz, capH, capSz), cornerMetalMat);
          corner.position.set(
            p.x + sx * (p.w * 0.5 + rimThick * 0.2),
            p.y - capH * 0.5 + 1.4,
            p.z + sz * (p.d * 0.5 + rimThick * 0.2)
          );
          corner.castShadow = true;
          corner.receiveShadow = true;
          this.stageGroup.add(corner);
        }
      }

      // Glowing Animated Ring-Out Danger Edge Strip (crisp additive energy ribbon framing the cliff!)
      if (includeDanger) {
        const stripMat = new THREE.MeshBasicMaterial({
          color: dangerColA.clone(),
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const stripW = 5.5;
        const stripY = p.y + 0.65;
        const sN = new THREE.Mesh(new THREE.PlaneGeometry(p.w + 6, stripW), stripMat);
        sN.rotation.x = -Math.PI / 2;
        sN.position.set(p.x, stripY, p.z - p.d * 0.5 - 1.5);
        const sS = sN.clone();
        sS.position.z = p.z + p.d * 0.5 + 1.5;

        const sW = new THREE.Mesh(new THREE.PlaneGeometry(stripW, p.d + 6), stripMat);
        sW.rotation.x = -Math.PI / 2;
        sW.position.set(p.x - p.w * 0.5 - 1.5, stripY, p.z);
        const sE = sW.clone();
        sE.position.x = p.x + p.w * 0.5 + 1.5;

        this.stageGroup.add(sN, sS, sW, sE);
        this.dangerStrips.push({ mat: stripMat, colA: dangerColA, colB: dangerColB, phase: (p.x + p.z) * 0.01 });
      }
    };

    for (const p of stage.platforms) {
      if (p.isMain) {
        // Textured Deck Surface
        const top = new THREE.Mesh(new THREE.BoxGeometry(p.w, 6, p.d), [sideMat, sideMat, floorMat, sideMat, sideMat, sideMat]);
        top.position.set(p.x, p.y - 3, p.z);
        top.receiveShadow = true;
        this.stageGroup.add(top);

        // Thick Beveled Rim Frame + Corner Bumpers + Glowing Ring-Out Danger Edge Strip!
        addBeveledRimAndDangerStrip(p, true);

        // Main Sculpted Architectural Slab
        const slab = new THREE.Mesh(new THREE.BoxGeometry(p.w - 2, p.h - 8, p.d - 2), sideMat);
        slab.position.set(p.x, p.y - 8 - (p.h - 8) * 0.5, p.z);
        slab.receiveShadow = true;
        this.stageGroup.add(slab);

        // Lower Dark Bevel Lip around bottom of slab
        const botLip = new THREE.Mesh(new THREE.BoxGeometry(p.w + 6, 7, p.d + 6), underMat);
        botLip.position.set(p.x, p.y - p.h + 1, p.z);
        this.stageGroup.add(botLip);

        // Tapered Floating Island Underside (skipped on 'lava' which uses steel I-beam bunker columns!)
        if (stage.theme !== 'lava') {
          const under = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(p.w, p.d) * 0.46, Math.min(p.w, p.d) * 0.15, 76, 8), underMat);
          under.position.set(p.x, p.y - p.h - 36, p.z);
          under.scale.set(p.w / Math.min(p.w, p.d), 1, p.d / Math.min(p.w, p.d));
          this.stageGroup.add(under);
        }
      } else if (p.isPillar) {
        // Theme-Matched Sculpted Wall-Bounce Pillars!
        if (stage.theme === 'lava') {
          // Industrial Magma Bunker Armored Steel Pillar + Yellow-Black Hazard Collar + Amber Warning Beacon
          const steelMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.45, metalness: 0.65 });
          const darkSteel = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5, metalness: 0.72 });
          const amberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.35, 0.16) });
          const base = new THREE.Mesh(new THREE.BoxGeometry(p.w, 12, p.d), darkSteel);
          base.position.set(p.x, p.y - p.h + 6, p.z); base.castShadow = true; base.receiveShadow = true;
          const shaft = new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.84, p.h - 18, p.d * 0.84), steelMat);
          shaft.position.set(p.x, p.y - p.h * 0.5, p.z); shaft.castShadow = true; shaft.receiveShadow = true;
          const band = new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.94, 12, p.d * 0.94), sideMat);
          band.position.set(p.x, p.y - p.h * 0.35, p.z);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(p.w + 4, 10, p.d + 4), trimMat);
          cap.position.set(p.x, p.y - 5, p.z); cap.castShadow = true; cap.receiveShadow = true;
          const cage = new THREE.Mesh(new THREE.CylinderGeometry(12, 14, 10, 8), darkSteel);
          cage.position.set(p.x, p.y + 5, p.z);
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 10), amberMat);
          beacon.position.set(p.x, p.y + 15, p.z);
          this.stageGroup.add(base, shaft, band, cap, cage, beacon);
          this.animatedProps.push({ type: 'pulse', mesh: beacon, phase: p.x });
        } else if (stage.theme === 'cyber' || stage.theme === 'space') {
          // Sci-Fi Alloy Pylon + Glowing Neon Conduit Rings
          const alloy = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.76 });
          const neonCol = stage.theme === 'cyber' ? new THREE.Color(0.25, 1.9, 2.2) : new THREE.Color(0.45, 1.65, 2.4);
          const neonMat = new THREE.MeshBasicMaterial({ color: neonCol });
          const base = new THREE.Mesh(new THREE.BoxGeometry(p.w, 12, p.d), alloy);
          base.position.set(p.x, p.y - p.h + 6, p.z); base.castShadow = true; base.receiveShadow = true;
          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(p.w * 0.36, p.w * 0.42, p.h - 16, 8), alloy);
          shaft.position.set(p.x, p.y - p.h * 0.5, p.z); shaft.castShadow = true; shaft.receiveShadow = true;
          const ringA = new THREE.Mesh(new THREE.TorusGeometry(p.w * 0.42, 3.2, 8, 20), neonMat);
          ringA.rotation.x = Math.PI / 2;
          ringA.position.set(p.x, p.y - p.h * 0.32, p.z);
          const ringB = ringA.clone();
          ringB.position.y = p.y - p.h * 0.66;
          const cap = new THREE.Mesh(new THREE.BoxGeometry(p.w + 4, 9, p.d + 4), trimMat);
          cap.position.set(p.x, p.y - 4.5, p.z); cap.castShadow = true;
          this.stageGroup.add(base, shaft, ringA, ringB, cap);
        } else if (stage.theme === 'harbor') {
          // Sturdy Galleon Oak Ship Mast Base + Brass Ironbands
          const oak = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.68, metalness: 0.1 });
          const brass = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.76 });
          const base = new THREE.Mesh(new THREE.BoxGeometry(p.w, 12, p.d), oak);
          base.position.set(p.x, p.y - p.h + 6, p.z); base.castShadow = true; base.receiveShadow = true;
          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(p.w * 0.38, p.w * 0.44, p.h - 14, 14), oak);
          shaft.position.set(p.x, p.y - p.h * 0.5, p.z); shaft.castShadow = true; shaft.receiveShadow = true;
          const band1 = new THREE.Mesh(new THREE.TorusGeometry(p.w * 0.43, 3.2, 8, 18), brass);
          band1.rotation.x = Math.PI / 2;
          band1.position.set(p.x, p.y - p.h * 0.3, p.z);
          const band2 = band1.clone();
          band2.position.y = p.y - p.h * 0.7;
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(p.w * 0.46, p.w * 0.42, 8, 14), brass);
          cap.position.set(p.x, p.y - 4, p.z);
          this.stageGroup.add(base, shaft, band1, band2, cap);
        } else if (stage.theme === 'dojo') {
          // Traditional Vermilion Torii Shrine Pillar + Dark Lacquer Plinth + Warm Glowing Paper Lantern Top!
          const vermilion = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.36, metalness: 0.14 });
          const darkLacq = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.25 });
          const goldTrim = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.26, metalness: 0.74 });
          const paperGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.15, 0.42) });
          const haloMat = new THREE.MeshBasicMaterial({
            color: 0xffb347,
            transparent: true,
            opacity: 0.24,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });

          const base = new THREE.Mesh(new THREE.BoxGeometry(p.w, 13, p.d), darkLacq);
          base.position.set(p.x, p.y - p.h + 6.5, p.z); base.castShadow = true; base.receiveShadow = true;
          const baseCollar = new THREE.Mesh(new THREE.TorusGeometry(p.w * 0.43, 2.8, 8, 18), goldTrim);
          baseCollar.rotation.x = Math.PI / 2;
          baseCollar.position.set(p.x, p.y - p.h + 14, p.z);

          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(p.w * 0.37, p.w * 0.42, p.h - 20, 14), vermilion);
          shaft.position.set(p.x, p.y - p.h * 0.5, p.z); shaft.castShadow = true; shaft.receiveShadow = true;

          const capBeam = new THREE.Mesh(new THREE.BoxGeometry(p.w + 18, 8, p.d + 8), vermilion);
          capBeam.position.set(p.x, p.y - 6, p.z); capBeam.castShadow = true; capBeam.receiveShadow = true;
          const capRoof = new THREE.Mesh(new THREE.BoxGeometry(p.w + 24, 5, p.d + 14), darkLacq);
          capRoof.position.set(p.x, p.y - 0.5, p.z); capRoof.castShadow = true;

          // Warm glowing Japanese shrine lantern mounted cleanly atop the pillar cap!
          const lanGroup = new THREE.Group();
          lanGroup.position.set(p.x, p.y + 2, p.z);
          const lanPed = new THREE.Mesh(new THREE.CylinderGeometry(12, 14, 4, 8), darkLacq);
          lanPed.position.y = 2;
          const lanBody = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 18, 8), paperGlow);
          lanBody.position.y = 13;
          const lanRib = new THREE.Mesh(new THREE.TorusGeometry(11.3, 0.9, 6, 16), darkLacq);
          lanRib.rotation.x = Math.PI / 2;
          lanRib.position.y = 13;
          const lanEaves = new THREE.Mesh(new THREE.ConeGeometry(21, 11, 4), darkLacq);
          lanEaves.rotation.y = Math.PI / 4;
          lanEaves.position.y = 27;
          const lanFinial = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 6), goldTrim);
          lanFinial.position.y = 33.5;
          const lanHalo = new THREE.Mesh(new THREE.SphereGeometry(20, 10, 8), haloMat);
          lanHalo.position.y = 13;
          lanGroup.add(lanPed, lanBody, lanRib, lanEaves, lanFinial, lanHalo);

          this.stageGroup.add(base, baseCollar, shaft, capBeam, capRoof, lanGroup);
          this.animatedProps.push({ type: 'pulse', mesh: lanHalo, phase: p.x * 0.03 + p.z * 0.02 });
        } else {
          // Ornate Sculpted Colosseum Marble Pillar + Gold-Rimmed Brazier + Multi-Layered Animated Cel-Shaded Fire Flames!
          const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf1e8d6, roughness: 0.36, metalness: 0.10 });
          const goldTrim = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.24, metalness: 0.76 });
          const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x332b26, roughness: 0.34, metalness: 0.68 });

          const base = new THREE.Mesh(new THREE.BoxGeometry(p.w, 12, p.d), pillarMat);
          base.position.set(p.x, p.y - p.h + 6, p.z); base.castShadow = true; base.receiveShadow = true;
          const baseRing = new THREE.Mesh(new THREE.TorusGeometry(p.w * 0.43, 3.0, 8, 20), goldTrim);
          baseRing.rotation.x = Math.PI / 2;
          baseRing.position.set(p.x, p.y - p.h + 13, p.z);

          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(p.w * 0.37, p.w * 0.42, p.h - 20, 16), pillarMat);
          shaft.position.set(p.x, p.y - p.h * 0.5, p.z); shaft.castShadow = true; shaft.receiveShadow = true;

          const neckRing = new THREE.Mesh(new THREE.TorusGeometry(p.w * 0.40, 2.8, 8, 20), goldTrim);
          neckRing.rotation.x = Math.PI / 2;
          neckRing.position.set(p.x, p.y - 11, p.z);

          const cap = new THREE.Mesh(new THREE.BoxGeometry(p.w + 4, 10, p.d + 4), trimMat);
          cap.position.set(p.x, p.y - 5, p.z); cap.castShadow = true; cap.receiveShadow = true;

          // Sculpted Multi-Tiered Bronze & Gold Brazier Cauldron + Glowing Ember Bed
          const brazierGroup = new THREE.Group();
          brazierGroup.position.set(p.x, p.y, p.z);

          const brazierFoot = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 14.5, 4.5, 12), bronzeMat);
          brazierFoot.position.y = 2.25;
          brazierFoot.castShadow = true;

          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 10.5, 10.5, 14), bronzeMat);
          bowl.position.y = 8.8;
          bowl.castShadow = true;
          this._addOutline(bowl, 1.045);

          const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(18.2, 2.2, 8, 20), goldTrim);
          bowlRim.rotation.x = Math.PI / 2;
          bowlRim.position.y = 13.6;
          this._addOutline(bowlRim, 1.055);

          const emberBed = new THREE.Mesh(
            new THREE.CylinderGeometry(15.2, 13.0, 2.8, 14),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.52, 0.08) })
          );
          emberBed.position.y = 13.2;

          brazierGroup.add(brazierFoot, bowl, bowlRim, emberBed);

          // Animated Multi-Layered Cel-Shaded Anime Fire Assembly (NO bare single cone!)
          const flameRoot = new THREE.Group();
          flameRoot.position.set(0, 13.6, 0);

          const outerFireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.95, 0.36, 0.06) });
          const midFireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.35, 0.92, 0.14) });
          const coreFireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.35, 1.05) });

          // Smooth teardrop flame geometry built by tapering upper half of a sphere
          const makeFlameGeo = (r, h) => {
            const g = new THREE.SphereGeometry(r, 12, 10);
            const pos = g.attributes.position;
            for (let vi = 0; vi < pos.count; vi++) {
              const vy = pos.getY(vi);
              const t = Math.max(0, Math.min(1, (vy + r) / (2 * r))); // 0 bottom -> 1 top
              const pinch = t > 0.35 ? Math.pow(Math.max(0, 1 - (t - 0.35) / 0.65), 0.72) : 1.0;
              pos.setX(vi, pos.getX(vi) * pinch);
              pos.setZ(vi, pos.getZ(vi) * pinch);
              pos.setY(vi, t * h);
            }
            g.computeVertexNormals();
            return g;
          };

          const outerFlame = new THREE.Mesh(makeFlameGeo(11.5, 29), outerFireMat);
          this._addOutline(outerFlame, 1.06);

          const midFlame = new THREE.Mesh(makeFlameGeo(8.2, 22), midFireMat);
          midFlame.position.y = 1.0;

          const innerFlame = new THREE.Mesh(makeFlameGeo(4.8, 13.5), coreFireMat);
          innerFlame.position.y = 1.6;

          // 4 surrounding curling flame tongues + 3 rising glowing ember sparks
          const tongues = [];
          const tongueGeo = makeFlameGeo(5.2, 18.5);
          for (let ti = 0; ti < 4; ti++) {
            const ang = (ti * Math.PI) / 2 + 0.4;
            const tg = new THREE.Mesh(tongueGeo, ti % 2 === 0 ? outerFireMat : midFireMat);
            tg.position.set(Math.cos(ang) * 6.8, 0.6, Math.sin(ang) * 6.8);
            tg.rotation.set(Math.sin(ang) * 0.28, ang, -Math.cos(ang) * 0.28);
            flameRoot.add(tg);
            tongues.push({ mesh: tg, ang, idx: ti });
          }

          const sparks = [];
          const sparkGeo = new THREE.OctahedronGeometry(1.5, 0);
          for (let si = 0; si < 3; si++) {
            const sp = new THREE.Mesh(sparkGeo, coreFireMat);
            flameRoot.add(sp);
            sparks.push({ mesh: sp, phase: si * 2.1 + p.x * 0.03 });
          }

          flameRoot.add(outerFlame, midFlame, innerFlame);
          brazierGroup.add(flameRoot);

          this.stageGroup.add(base, baseRing, shaft, neckRing, cap, brazierGroup);
          this.torchFlames.push({
            outer: outerFlame,
            mid: midFlame,
            inner: innerFlame,
            tongues,
            sparks,
            baseY: p.y + 13.6,
            phase: p.x * 0.07 + p.z * 0.05
          });
        }
      } else {
        // Raised Platform Deck with Beveled Rim Frame & Corner Caps
        const deck = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), sideMat);
        deck.position.set(p.x, p.y - p.h * 0.5, p.z); deck.castShadow = true; deck.receiveShadow = true;
        const top = new THREE.Mesh(new THREE.BoxGeometry(p.w - 4, 2.5, p.d - 4), floorMat);
        top.position.set(p.x, p.y + 0.5, p.z); top.receiveShadow = true;
        this.stageGroup.add(deck, top);
        addBeveledRimAndDangerStrip(p, false);
      }
    }
  }

  // =========================================================================
  // NEXT-GEN 3D ANIME VFX SPAWNERS (Comic Hit-Spark Needles, Ground Dust Rings, Trails & Specials)
  // =========================================================================
  spawnImpactStarburst(x, y, z, color = '#fde047', scale = 1.0) {
    if (this.dynamicVfx.length > 96) return;
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const baseCol = new THREE.Color(color);
    const hdrCol = baseCol.clone().multiplyScalar(1.85);
    const spikeMat = new THREE.MeshBasicMaterial({
      color: hdrCol,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Blazing white-hot starburst core + razor anime X-flare cross beams!
    const core = new THREE.Mesh(this._vfxGeo.core, coreMat);
    g.add(core);

    const flareA = new THREE.Mesh(this._vfxGeo.flareBlade, coreMat);
    flareA.scale.set(3.4, 34, 3.4);
    const flareB = new THREE.Mesh(this._vfxGeo.flareBlade, spikeMat);
    flareB.scale.set(3.4, 30, 3.4);
    flareB.rotation.z = Math.PI / 2;
    g.add(flareA, flareB);

    // 12 crisp directional comic hit-spark needles bursting outward in 3D!
    const spikes = [];
    const dirs = [
      [1, 0.32, 0.15], [-1, 0.32, -0.15], [0.15, 1, 0.3], [-0.15, -0.88, 0.25],
      [0.72, 0.65, 0.65], [-0.72, 0.65, -0.65], [0.72, -0.45, -0.65], [-0.72, -0.45, 0.65],
      [0.35, 0.2, 0.92], [-0.35, 0.2, -0.92], [0.85, -0.15, 0.48], [-0.85, 0.45, -0.35]
    ];
    const up = this._tmpVec.set(0, 1, 0);
    for (let i = 0; i < dirs.length; i++) {
      const d = this._tmpVec2.set(dirs[i][0], dirs[i][1], dirs[i][2]).normalize();
      const isWhiteNeedle = i % 3 === 0;
      const sp = new THREE.Mesh(this._vfxGeo.needle, isWhiteNeedle ? coreMat : spikeMat);
      sp.quaternion.setFromUnitVectors(up, d);
      const lenMul = 0.85 + (i % 3) * 0.42;
      sp.scale.set(isWhiteNeedle ? 0.72 : 1.05, lenMul, isWhiteNeedle ? 0.72 : 1.05);
      sp.position.copy(d).multiplyScalar(8);
      sp.userData.dir = d.clone();
      sp.userData.spd = 36 + (i % 4) * 14;
      sp.userData.lenMul = lenMul;
      g.add(sp);
      spikes.push(sp);
    }

    g.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    g.scale.setScalar(scale * 0.65);
    this.vfxGroup.add(g);
    this.dynamicVfx.push({
      kind: 'starburst',
      group: g,
      spikes,
      flareA,
      flareB,
      mats: [spikeMat, coreMat],
      baseScale: scale,
      life: 0.30,
      maxLife: 0.30
    });

    // Pair every impact starburst with a crisp expanding translucent ground dust / shock ring!
    this._spawnDustRing(x, Math.max(1.6, y - 20), z, 36 + scale * 26, color, 0.56, 0.30);
  }

  _spawnDustRing(x, y, z, maxRadius = 42, color = '#f8fafc', opacity = 0.52, duration = 0.34) {
    if (this.dynamicVfx.length > 96) return;
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color),
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const ring = new THREE.Mesh(this._vfxGeo.dustRing, mat);
    ring.position.set(x, y, z);
    ring.scale.setScalar(8);
    this.vfxGroup.add(ring);
    this.dynamicVfx.push({
      kind: 'dustRing',
      group: ring,
      mats: [mat],
      maxRadius,
      baseOpacity: opacity,
      life: duration,
      maxLife: duration
    });
  }

  _spawnDustPuff(x, y, z, vx = 0, vy = 26, vz = 0, scale = 1.0, color = '#f1f5f9', opacity = 0.56, duration = 0.38) {
    if (this.dynamicVfx.length > 88) return;
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color),
      transparent: true,
      opacity,
      depthWrite: false
    });
    const puff = new THREE.Mesh(this._vfxGeo.dustPuff, mat);
    puff.position.set(x, y, z);
    puff.scale.setScalar(scale * 0.65);
    this.vfxGroup.add(puff);
    this.dynamicVfx.push({
      kind: 'dustPuff',
      group: puff,
      mats: [mat],
      vx, vy, vz,
      baseScale: scale,
      baseOpacity: opacity,
      life: duration,
      maxLife: duration
    });
  }

  _spawnKnockbackTrail(x, y, z, vx, vy, vz, isRingOutDanger = false) {
    if (this.dynamicVfx.length > 92) return;
    const g = new THREE.Group();
    g.position.set(x, y, z);

    // Billowing anime smoke cloud puff
    const smokeMat = new THREE.MeshBasicMaterial({
      color: isRingOutDanger ? 0xfed7aa : 0xe2e8f0,
      transparent: true,
      opacity: 0.64,
      depthWrite: false
    });
    const smoke = new THREE.Mesh(this._vfxGeo.dustPuff, smokeMat);
    smoke.scale.setScalar(1.35);
    g.add(smoke);

    // Blazing directional energy speed-streak aligned to knockback velocity
    const energyMat = new THREE.MeshBasicMaterial({
      color: isRingOutDanger ? 0xf97316 : 0x38bdf8,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const streak = new THREE.Mesh(this._vfxGeo.trailStreak, energyMat);
    const spd = Math.hypot(vx, vy, vz);
    if (spd > 5) {
      const dir = this._tmpVec.set(vx, vy, vz).normalize();
      streak.quaternion.setFromUnitVectors(this._tmpVec2.set(0, 0, 1), dir);
    }
    streak.scale.set(1.0, 1.0, 1.35);
    g.add(streak);

    this.vfxGroup.add(g);
    this.dynamicVfx.push({
      kind: 'kbTrail',
      group: g,
      smoke,
      streak,
      mats: [smokeMat, energyMat],
      vx: -vx * 0.08 + (Math.random() - 0.5) * 28,
      vy: 18 + Math.random() * 18,
      vz: -vz * 0.08 + (Math.random() - 0.5) * 28,
      life: 0.36,
      maxLife: 0.36
    });
  }

  spawnShockwaveDome(x, y, z, color = '#f97316', maxRadius = 78) {
    if (this.dynamicVfx.length > 96) return;
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const hdrCol = new THREE.Color(color).multiplyScalar(1.55);
    const domeMat = new THREE.MeshBasicMaterial({
      color: hdrCol,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const dome = new THREE.Mesh(this._vfxGeo.dome, domeMat);
    g.add(dome);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const eqRing = new THREE.Mesh(this._vfxGeo.eqRing, ringMat);
    g.add(eqRing);

    g.scale.setScalar(10);
    this.vfxGroup.add(g);
    this.dynamicVfx.push({
      kind: 'dome',
      group: g,
      mats: [domeMat, ringMat],
      maxRadius,
      life: 0.36,
      maxLife: 0.36
    });
  }

  spawnSpecialVfx(kind, x, y, z, facing = 0, color = null) {
    if (this.dynamicVfx.length > 96) return;
    const fx = Math.sin(facing);
    const fz = Math.cos(facing);

    if (kind === 'frost') {
      // FROST GLACIER ICE SPIKES: Ring + Forward Fan of erupting glowing crystal spires!
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const iceMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: new THREE.Color(0.28, 1.45, 2.25),
        emissiveIntensity: 0.9,
        roughness: 0.12,
        metalness: 0.28,
        transparent: true,
        opacity: 0.88
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.75, 2.25, 2.8),
        transparent: true,
        opacity: 0.92,
        depthWrite: false
      });

      const spires = [];
      for (let i = 0; i < 9; i++) {
        const isFront = i < 4;
        const ang = isFront
          ? (facing + (i - 1.5) * 0.42)
          : ((i - 4) / 5) * Math.PI * 2;
        const dist = isFront ? (42 + (i % 2) * 26) : 56;
        const hScale = isFront ? (1.2 + (i % 2) * 0.35) : 0.95;

        const spireGroup = new THREE.Group();
        const outer = new THREE.Mesh(this._vfxGeo.iceSpike, iceMat);
        outer.position.y = 18;
        const inner = new THREE.Mesh(this._vfxGeo.iceSpike, coreMat);
        inner.scale.set(0.48, 0.88, 0.48);
        inner.position.y = 17;
        spireGroup.add(outer, inner);

        spireGroup.position.set(Math.sin(ang) * dist, -4, Math.cos(ang) * dist);
        spireGroup.rotation.set(Math.cos(ang) * 0.24, ang, -Math.sin(ang) * 0.24);
        spireGroup.scale.set(0.95, 0.05, 0.95);
        spireGroup.userData.targetH = hScale;
        g.add(spireGroup);
        spires.push(spireGroup);
      }

      this.vfxGroup.add(g);
      this.dynamicVfx.push({
        kind: 'frost',
        group: g,
        spires,
        mats: [iceMat, coreMat],
        life: 0.72,
        maxLife: 0.72
      });
      this.spawnShockwaveDome(x, y + 12, z, color || '#38bdf8', 92);
    } else if (kind === 'dragon') {
      // DRAGON KAMEHAMEHA ENERGY BEAM CYLINDER!
      const g = new THREE.Group();
      g.position.set(x + fx * 22, y + 25, z + fz * 22);
      g.rotation.y = facing;

      const beamLen = 330;
      const coreMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.4, 2.5, 2.8),
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const outerMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.35, 1.75, 0.35),
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.55, 2.2, 2.7),
        transparent: true,
        opacity: 0.88,
        depthWrite: false
      });

      const beamCore = new THREE.Mesh(this._vfxGeo.beamCore, coreMat);
      beamCore.scale.set(1, 1, beamLen);
      beamCore.position.z = beamLen * 0.5;

      const beamOuter = new THREE.Mesh(this._vfxGeo.beamOuter, outerMat);
      beamOuter.scale.set(1, 1, beamLen);
      beamOuter.position.z = beamLen * 0.5;

      const muzzleOrb = new THREE.Mesh(this._vfxGeo.dome, coreMat);
      muzzleOrb.scale.setScalar(22);

      const rings = [];
      for (let i = 0; i < 6; i++) {
        const r = new THREE.Mesh(this._vfxGeo.beamRing, ringMat);
        r.position.z = 22 + i * 54;
        g.add(r);
        rings.push(r);
      }

      g.add(beamCore, beamOuter, muzzleOrb);
      this.vfxGroup.add(g);
      this.dynamicVfx.push({
        kind: 'dragon',
        group: g,
        beamCore,
        beamOuter,
        muzzleOrb,
        rings,
        mats: [coreMat, outerMat, ringMat],
        life: 0.62,
        maxLife: 0.62
      });
      this.spawnImpactStarburst(x + fx * 26, y + 25, z + fz * 26, '#fde047', 1.35);
    } else if (kind === 'shadow') {
      // SHADOW TELEPORT SMOKE RINGS & VIOLET SEAL BURST!
      const g = new THREE.Group();
      g.position.set(x, y + 16, z);

      const smokeMat = new THREE.MeshBasicMaterial({
        color: 0x1e1b4b,
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.75, 0.48, 2.55),
        transparent: true,
        opacity: 0.92,
        depthWrite: false
      });

      const puffs = [];
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const puff = new THREE.Mesh(this._vfxGeo.smoke, smokeMat);
        puff.position.set(Math.cos(ang) * 14, (i % 3 - 1) * 10, Math.sin(ang) * 14);
        puff.scale.setScalar(0.8 + (i % 3) * 0.32);
        puff.userData.vx = Math.cos(ang) * 125;
        puff.userData.vy = 28 + (i % 3) * 24;
        puff.userData.vz = Math.sin(ang) * 125;
        g.add(puff);
        puffs.push(puff);
      }

      const sealA = new THREE.Mesh(this._vfxGeo.eqRing, ringMat);
      sealA.scale.setScalar(20);
      const sealB = new THREE.Mesh(this._vfxGeo.eqRing, ringMat);
      sealB.rotation.z = Math.PI / 3;
      sealB.scale.setScalar(16);
      g.add(sealA, sealB);

      this.vfxGroup.add(g);
      this.dynamicVfx.push({
        kind: 'shadow',
        group: g,
        puffs,
        sealA,
        sealB,
        mats: [smokeMat, ringMat],
        life: 0.52,
        maxLife: 0.52
      });
    } else if (kind === 'giant') {
      // EARTHQUAKE SHOCK-RINGS & ERUPTING ROCK DEBRIS!
      const g = new THREE.Group();
      g.position.set(x, y + 2, z);

      const ringMatA = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.4, 1.55, 0.22),
        transparent: true,
        opacity: 0.94,
        depthWrite: false
      });
      const ringMatB = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.3, 0.45, 0.25),
        transparent: true,
        opacity: 0.86,
        depthWrite: false
      });
      const rockMat = new THREE.MeshToonMaterial({
        color: 0x57534e,
        gradientMap: getToonGradient(),
        transparent: true,
        opacity: 1
      });

      const rings = [];
      for (let i = 0; i < 3; i++) {
        const rm = new THREE.Mesh(this._vfxGeo.eqRing, i % 2 === 0 ? ringMatA : ringMatB);
        rm.position.y = 2 + i * 2.5;
        rm.scale.setScalar(12 + i * 8);
        rm.userData.delay = i * 0.08;
        rm.userData.maxR = 115 + i * 28;
        g.add(rm);
        rings.push(rm);
      }

      const rocks = [];
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + 0.2;
        const rk = new THREE.Mesh(this._vfxGeo.rock, rockMat);
        rk.position.set(Math.cos(ang) * 28, 4, Math.sin(ang) * 28);
        rk.scale.setScalar(0.75 + (i % 3) * 0.35);
        rk.userData.vx = Math.cos(ang) * (120 + (i % 2) * 55);
        rk.userData.vy = 210 + (i % 3) * 65;
        rk.userData.vz = Math.sin(ang) * (120 + (i % 2) * 55);
        g.add(rk);
        rocks.push(rk);
      }

      this.vfxGroup.add(g);
      this.dynamicVfx.push({
        kind: 'giant',
        group: g,
        rings,
        rocks,
        mats: [ringMatA, ringMatB, rockMat],
        life: 0.65,
        maxLife: 0.65
      });
      this.spawnShockwaveDome(x, y + 10, z, color || '#f59e0b', 112);
    } else if (kind === 'chidori') {
      // STORM CHIDORI: Crackling cyan-white electric aura + jagged forward lightning forks!
      this.spawnElectricBurst(x, y + 24, z, color || '#38bdf8', 1.25);
      for (let i = 0; i < 4; i++) {
        const spread = (i - 1.5) * 0.28;
        const ang = facing + spread;
        const dist = 65 + i * 24;
        this.spawnLightningArc(
          x + fx * 12, y + 24, z + fz * 12,
          x + Math.sin(ang) * dist, y + 16 + (i % 2) * 18, z + Math.cos(ang) * dist,
          i % 2 === 0 ? '#38bdf8' : '#e0f2fe',
          0.32
        );
      }
      this.spawnShockwaveDome(x + fx * 16, y + 22, z + fz * 16, '#38bdf8', 88);
    } else if (kind === 'rasengan') {
      // SPIRAL SPHERE DETONATION: Multi-ring spiraling cyan chakra vortex explosion!
      const g = new THREE.Group();
      g.position.set(x, y, z);

      const coreMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.85, 2.35, 2.8),
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const outerMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.18, 1.75, 2.45),
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.65, 2.2, 2.75),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const innerSphere = new THREE.Mesh(this._vfxGeo.dome, coreMat);
      innerSphere.scale.setScalar(14);
      const outerSphere = new THREE.Mesh(this._vfxGeo.dome, outerMat);
      outerSphere.scale.setScalar(22);
      g.add(innerSphere, outerSphere);

      const rings = [];
      for (let i = 0; i < 4; i++) {
        const rm = new THREE.Mesh(this._vfxGeo.eqRing, ringMat);
        rm.rotation.set(i * 0.62, i * 0.85, i * 0.48);
        rm.scale.setScalar(16 + i * 6);
        g.add(rm);
        rings.push(rm);
      }

      this.vfxGroup.add(g);
      this.dynamicVfx.push({
        kind: 'rasenganVortex',
        group: g,
        innerSphere,
        outerSphere,
        rings,
        maxRadius: 108,
        mats: [coreMat, outerMat, ringMat],
        life: 0.56,
        maxLife: 0.56
      });
      this.spawnImpactStarburst(x, y + 6, z, '#67e8f9', 1.55);
      this.spawnShockwaveDome(x, y, z, '#06b6d4', 108);
    } else if (kind === 'bunshin') {
      // SHADOW CLONES: Dramatic ninja smoke-poof burst with amber chakra seal!
      this.spawnSmokeBurst(x, y + 20, z, color || '#fef08a', 1.25);
    } else if (kind === 'repulsor') {
      // ARC REPULSOR: Bright cyan-white piercing 3D plasma Uni-Beam + hover jet ring!
      const g = new THREE.Group();
      g.position.set(x + fx * 18, y + 26, z + fz * 18);
      g.rotation.y = facing;

      const beamLen = 320;
      const coreMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.85, 2.55, 2.9),
        transparent: true,
        opacity: 0.98,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const outerMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.28, 1.85, 2.75),
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.4, 0.75, 0.3),
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const beamCore = new THREE.Mesh(this._vfxGeo.beamCore, coreMat);
      beamCore.scale.set(0.88, 0.88, beamLen);
      beamCore.position.z = beamLen * 0.5;

      const beamOuter = new THREE.Mesh(this._vfxGeo.beamOuter, outerMat);
      beamOuter.scale.set(0.92, 0.92, beamLen);
      beamOuter.position.z = beamLen * 0.5;

      const muzzleOrb = new THREE.Mesh(this._vfxGeo.dome, coreMat);
      muzzleOrb.scale.setScalar(18);

      const rings = [];
      for (let i = 0; i < 6; i++) {
        const r = new THREE.Mesh(this._vfxGeo.beamRing, ringMat);
        r.position.z = 18 + i * 52;
        g.add(r);
        rings.push(r);
      }

      g.add(beamCore, beamOuter, muzzleOrb);
      this.vfxGroup.add(g);
      this.dynamicVfx.push({
        kind: 'dragon',
        group: g,
        beamCore,
        beamOuter,
        muzzleOrb,
        rings,
        mats: [coreMat, outerMat, ringMat],
        life: 0.56,
        maxLife: 0.56
      });
      this._spawnDustRing(x, Math.max(2, y + 2), z, 68, '#38bdf8', 0.72, 0.38);
      this.spawnImpactStarburst(x + fx * 22, y + 26, z + fz * 22, '#38bdf8', 1.3);
    } else if (kind === 'batarang') {
      // NIGHT WINGARANG: Sharp golden-indigo slash starburst on fan throw!
      this.spawnImpactStarburst(x + fx * 20, y + 26, z + fz * 20, '#fbbf24', 1.1);
      this._spawnDustRing(x, Math.max(2, y + 2), z, 54, '#6366f1', 0.52, 0.28);
    } else if (kind === 'heatvision') {
      // SOLAR HEAT VISION: Twin sweeping crimson 3D eye-laser beams!
      const g = new THREE.Group();
      g.position.set(x, y + 38, z);
      const startYaw = facing - 0.425;
      g.rotation.y = startYaw;

      const beamLen = 330;
      const coreMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.9, 1.85, 0.85),
        transparent: true,
        opacity: 0.98,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const outerMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.6, 0.22, 0.35),
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const beams = [];
      for (const s of [-1, 1]) {
        const inner = new THREE.Mesh(this._vfxGeo.beamCore, coreMat);
        inner.scale.set(0.32, 0.32, beamLen);
        inner.position.set(s * 3.8, 0, beamLen * 0.5 + 8);

        const outer = new THREE.Mesh(this._vfxGeo.beamOuter, outerMat);
        outer.scale.set(0.46, 0.46, beamLen);
        outer.position.set(s * 3.8, 0, beamLen * 0.5 + 8);

        const eyeOrb = new THREE.Mesh(this._vfxGeo.dome, coreMat);
        eyeOrb.scale.setScalar(4.8);
        eyeOrb.position.set(s * 3.8, 0, 10);

        g.add(inner, outer, eyeOrb);
        beams.push(inner, outer);
      }

      const tipFlare = new THREE.Mesh(this._vfxGeo.dome, outerMat);
      tipFlare.scale.setScalar(16);
      tipFlare.position.set(0, 0, beamLen);
      g.add(tipFlare);

      this.vfxGroup.add(g);
      this.dynamicVfx.push({
        kind: 'heatvision',
        group: g,
        beams,
        tipFlare,
        startYaw,
        sweepArc: 0.85,
        mats: [coreMat, outerMat],
        life: 0.62,
        maxLife: 0.62
      });
      this.spawnImpactStarburst(x + fx * 18, y + 38, z + fz * 18, '#f43f5e', 1.15);
    } else if (kind === 'scythe') {
      // SOUL SCYTHE: Wide curved spectral-cyan crescent wave + swirling soul wisps!
      const g = new THREE.Group();
      g.position.set(x + fx * 28, y + 26, z + fz * 28);
      g.rotation.y = facing;

      const waveMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.22, 2.25, 2.55),
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.98,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const outerArc = new THREE.Mesh(this._vfxGeo.slashOuter, waveMat);
      outerArc.scale.set(2.15, 1.45, 2.15);
      const coreArc = new THREE.Mesh(this._vfxGeo.slashCore, coreMat);
      coreArc.scale.set(2.05, 1.35, 2.05);
      coreArc.position.y = 1.2;
      g.add(outerArc, coreArc);

      this.vfxGroup.add(g);
      this.dynamicVfx.push({
        kind: 'scytheVfx',
        group: g,
        outerArc,
        coreArc,
        mats: [waveMat, coreMat],
        life: 0.42,
        maxLife: 0.42
      });
      this.spawnImpactStarburst(x + fx * 54, y + 26, z + fz * 54, '#22d3ee', 1.38);
    } else if (kind === 'boots') {
      // BATTLE BOOTS: Rapid golden-cyan twin cyclone kick rings!
      const g = new THREE.Group();
      g.position.set(x + fx * 24, y + 20, z + fz * 24);
      g.rotation.y = facing;
      const goldMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.45, 1.55, 0.22),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const cyanMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.32, 2.05, 2.75),
        transparent: true,
        opacity: 0.90,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const rings = [];
      for (let i = 0; i < 3; i++) {
        const rm = new THREE.Mesh(this._vfxGeo.eqRing, i % 2 === 0 ? goldMat : cyanMat);
        rm.position.set(0, (i - 1) * 9, i * 18);
        rm.rotation.x = 0.25 * (i - 1);
        rm.scale.setScalar(26 + i * 10);
        g.add(rm);
        rings.push(rm);
      }
      this.vfxGroup.add(g);
      this.dynamicVfx.push({
        kind: 'bootsVfx',
        group: g,
        rings,
        vx: fx * 420,
        vz: fz * 420,
        mats: [goldMat, cyanMat],
        life: 0.44,
        maxLife: 0.44
      });
      this.spawnImpactStarburst(x + fx * 30, y + 22, z + fz * 30, '#f59e0b', 1.22);
    } else if (kind === 'recovery') {
      // AERIAL RECOVERY: Cyan-gold rising helical spiral vortex!
      const g = new THREE.Group();
      g.position.set(x, y + 12, z);
      const cyanMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.32, 2.15, 2.75),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const goldMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.45, 2.05, 0.35),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const rings = [];
      for (let i = 0; i < 4; i++) {
        const rm = new THREE.Mesh(this._vfxGeo.eqRing, i % 2 === 0 ? cyanMat : goldMat);
        rm.position.y = i * 16;
        rm.rotation.z = i * 0.4;
        rm.scale.setScalar(20 + i * 7);
        g.add(rm);
        rings.push(rm);
      }
      this.vfxGroup.add(g);
      this.dynamicVfx.push({
        kind: 'recoveryVfx',
        group: g,
        rings,
        mats: [cyanMat, goldMat],
        life: 0.46,
        maxLife: 0.46
      });
      this.spawnImpactStarburst(x, y + 24, z, '#38bdf8', 1.15);
    } else {
      // Fallback shockwave dome + starburst for blaze/katana/wings specials
      this.spawnShockwaveDome(x, y + 20, z, color || '#fde047', 92);
      this.spawnImpactStarburst(x, y + 24, z, color || '#fde047', 1.25);
    }
  }

  // Jagged 3D Lightning Arc Bolt between two world points (Chidori / Mjolnir / Electric Stun)
  spawnLightningArc(x1, y1, z1, x2, y2, z2, color = '#38bdf8', duration = 0.24) {
    if (this.dynamicVfx.length > 108) return;
    const g = new THREE.Group();
    const baseCol = new THREE.Color(color).multiplyScalar(1.9);
    const outerMat = new THREE.MeshBasicMaterial({
      color: baseCol,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const p1 = new THREE.Vector3(x1, y1, z1);
    const p2 = new THREE.Vector3(x2, y2, z2);
    const segs = 6;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const pt = new THREE.Vector3().lerpVectors(p1, p2, t);
      if (i > 0 && i < segs) {
        const jag = 13 * Math.sin(t * Math.PI);
        pt.x += (Math.random() - 0.5) * jag * 2;
        pt.y += (Math.random() - 0.5) * jag * 1.6;
        pt.z += (Math.random() - 0.5) * jag * 2;
      }
      pts.push(pt);
    }

    const up = new THREE.Vector3(0, 1, 0);
    const geos = [];
    for (let i = 0; i < segs; i++) {
      const a = pts[i], b = pts[i + 1];
      const delta = new THREE.Vector3().subVectors(b, a);
      const len = Math.max(0.5, delta.length());
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const dir = delta.clone().normalize();

      const outerGeo = new THREE.CylinderGeometry(1.75, 1.75, len, 5);
      const coreGeo = new THREE.CylinderGeometry(0.72, 0.72, len, 5);
      geos.push(outerGeo, coreGeo);

      const outerM = new THREE.Mesh(outerGeo, outerMat);
      outerM.position.copy(mid);
      outerM.quaternion.setFromUnitVectors(up, dir);

      const coreM = new THREE.Mesh(coreGeo, coreMat);
      coreM.position.copy(mid);
      coreM.quaternion.setFromUnitVectors(up, dir);

      g.add(outerM, coreM);
    }

    this.vfxGroup.add(g);
    this.dynamicVfx.push({
      kind: 'lightningArc',
      group: g,
      mats: [outerMat, coreMat],
      geos,
      life: duration,
      maxLife: duration
    });
  }

  // Crackling 3D Electric Aura Burst (Chidori ignition / zaps / Thunder impact)
  spawnElectricBurst(x, y, z, color = '#38bdf8', scale = 1.0) {
    if (this.dynamicVfx.length > 108) return;
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const hdrCol = new THREE.Color(color).multiplyScalar(2.0);
    const auraMat = new THREE.MeshBasicMaterial({
      color: hdrCol,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const core = new THREE.Mesh(this._vfxGeo.core, coreMat);
    core.scale.setScalar(1.15 * scale);
    g.add(core);

    const ringA = new THREE.Mesh(this._vfxGeo.eqRing, auraMat);
    ringA.scale.setScalar(16 * scale);
    const ringB = new THREE.Mesh(this._vfxGeo.eqRing, coreMat);
    ringB.rotation.z = Math.PI * 0.42;
    ringB.scale.setScalar(13 * scale);
    g.add(ringA, ringB);

    const forks = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
      const elev = (Math.random() - 0.45) * 1.1;
      const dir = new THREE.Vector3(Math.cos(ang) * Math.cos(elev), Math.sin(elev), Math.sin(ang) * Math.cos(elev)).normalize();
      const fork = new THREE.Mesh(this._vfxGeo.needle, i % 2 === 0 ? coreMat : auraMat);
      fork.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      fork.position.copy(dir).multiplyScalar(12 * scale);
      fork.scale.set(0.95 * scale, 1.35 * scale, 0.95 * scale);
      fork.userData.dir = dir;
      g.add(fork);
      forks.push(fork);
    }

    this.vfxGroup.add(g);
    this.dynamicVfx.push({
      kind: 'electricBurst',
      group: g,
      ringA,
      ringB,
      forks,
      baseScale: scale,
      mats: [auraMat, coreMat],
      life: 0.34,
      maxLife: 0.34
    });
  }

  // Dramatic Anime Ninja Smoke-Poof Burst (Shadow Clones summon & vanish!)
  spawnSmokeBurst(x, y, z, color = '#f8fafc', scale = 1.0) {
    if (this.dynamicVfx.length > 108) return;
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xf1f5f9,
      transparent: true,
      opacity: 0.88,
      depthWrite: false
    });
    const sealMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.75),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const puffs = [];
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const puff = new THREE.Mesh(this._vfxGeo.smoke, smokeMat);
      const r0 = (8 + (i % 3) * 6) * scale;
      puff.position.set(Math.cos(ang) * r0, ((i % 3) - 1) * 9 * scale, Math.sin(ang) * r0);
      puff.scale.setScalar((0.85 + (i % 3) * 0.34) * scale);
      puff.userData.vx = Math.cos(ang) * (115 + (i % 2) * 45) * scale;
      puff.userData.vy = (35 + (i % 3) * 28) * scale;
      puff.userData.vz = Math.sin(ang) * (115 + (i % 2) * 45) * scale;
      g.add(puff);
      puffs.push(puff);
    }

    const seal = new THREE.Mesh(this._vfxGeo.eqRing, sealMat);
    seal.scale.setScalar(18 * scale);
    g.add(seal);

    this.vfxGroup.add(g);
    this.dynamicVfx.push({
      kind: 'smokeBurst',
      group: g,
      puffs,
      seal,
      baseScale: scale,
      mats: [smokeMat, sealMat],
      life: 0.54,
      maxLife: 0.54
    });
  }

  // Golden Grapple-Line Visual connecting caster to pulled enemy (Night Wingarang!)
  spawnGrappleLine(x1, y1, z1, x2, y2, z2, color = '#fbbf24', duration = 0.36) {
    if (this.dynamicVfx.length > 108) return;
    const g = new THREE.Group();
    const p1 = new THREE.Vector3(x1, y1, z1);
    const p2 = new THREE.Vector3(x2, y2, z2);
    const delta = new THREE.Vector3().subVectors(p2, p1);
    const len = Math.max(4, delta.length());
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    const dir = delta.clone().normalize();

    const lineMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.9),
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const hookMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const cableGeo = new THREE.CylinderGeometry(1.4, 1.4, len, 6);
    const cable = new THREE.Mesh(cableGeo, lineMat);
    cable.position.copy(mid);
    cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    const hookRing = new THREE.Mesh(this._vfxGeo.eqRing, hookMat);
    hookRing.position.copy(p2);
    hookRing.scale.setScalar(16);

    g.add(cable, hookRing);
    this.vfxGroup.add(g);
    this.dynamicVfx.push({
      kind: 'grappleLine',
      group: g,
      hookRing,
      mats: [lineMat, hookMat],
      geos: [cableGeo],
      life: duration,
      maxLife: duration
    });
  }

  // Towering 3D Sky Lightning Pillar Bolt plunging down from the sky (Mjolnir Thunder Hammer!)
  spawnThunderPillar(x, y, z, radius = 118, color = '#a855f7') {
    if (this.dynamicVfx.length > 108) return;
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const pillarH = 380;
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.85, 2.55, 2.95),
      transparent: true,
      opacity: 0.98,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const outerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.95),
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.55, 2.25, 2.85),
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const coreGeo = new THREE.CylinderGeometry(11, 16, pillarH, 12, 1, true);
    const outerGeo = new THREE.CylinderGeometry(24, 34, pillarH, 14, 1, true);
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.y = pillarH * 0.5;
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    outerMesh.position.y = pillarH * 0.5;

    const shockRingA = new THREE.Mesh(this._vfxGeo.eqRing, ringMat);
    shockRingA.position.y = 4;
    shockRingA.scale.setScalar(18);

    const shockRingB = new THREE.Mesh(this._vfxGeo.eqRing, outerMat);
    shockRingB.position.y = 14;
    shockRingB.scale.setScalar(14);

    g.add(coreMesh, outerMesh, shockRingA, shockRingB);
    this.vfxGroup.add(g);
    this.dynamicVfx.push({
      kind: 'thunderPillar',
      group: g,
      coreMesh,
      outerMesh,
      shockRingA,
      shockRingB,
      maxRadius: radius,
      mats: [coreMat, outerMat, ringMat],
      geos: [coreGeo, outerGeo],
      life: 0.58,
      maxLife: 0.58
    });

    // Pair with jagged sky lightning forks & electric burst on the arena floor!
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.random() * 0.6;
      const topR = 26 + (i % 2) * 18;
      const botR = 14 + (i % 2) * 28;
      this.spawnLightningArc(
        x + Math.cos(ang) * topR, y + 320, z + Math.sin(ang) * topR,
        x + Math.cos(ang + 0.5) * botR, y + 6, z + Math.sin(ang + 0.5) * botR,
        i % 2 === 0 ? '#38bdf8' : '#c084fc',
        0.38
      );
    }
    this.spawnElectricBurst(x, y + 20, z, '#38bdf8', 1.45);
    this.spawnShockwaveDome(x, y + 10, z, color, radius);
  }

  // Brawlhalla Afterimage Ghost Silhouette (Chase Dodge / Dash / Signature speed trails — capped for 60fps mobile!)
  spawnAfterimage(fighter, color = '#38bdf8') {
    if (!fighter) return;
    let activeGhosts = 0;
    for (let i = 0; i < this.dynamicVfx.length; i++) {
      if (this.dynamicVfx[i].kind === 'afterimage') activeGhosts++;
    }
    if (activeGhosts >= 14 || this.dynamicVfx.length > 118) return;

    const g = new THREE.Group();
    g.position.set(fighter.x || 0, fighter.y || 0, fighter.z || 0);

    const bodyGrp = new THREE.Group();
    bodyGrp.position.y = 20 + (fighter.pose?.bob || 0);
    bodyGrp.rotation.set(fighter.pose?.bp || 0.25, fighter.facing || 0, fighter.pose?.br || 0, 'YXZ');

    const ghostMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.65),
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const torso = new THREE.Mesh(this._vfxGeo.ghostTorso, ghostMat);
    torso.position.y = 2;
    const head = new THREE.Mesh(this._vfxGeo.ghostHead, ghostMat);
    head.position.y = 18.8;
    const lArm = new THREE.Mesh(this._vfxGeo.ghostLimb, ghostMat);
    lArm.position.set(-10.2, 2.5, 0);
    lArm.rotation.x = fighter.pose?.lap || -0.4;
    const rArm = new THREE.Mesh(this._vfxGeo.ghostLimb, ghostMat);
    rArm.position.set(10.2, 2.5, 0);
    rArm.rotation.x = fighter.pose?.rap || -0.4;
    const lLeg = new THREE.Mesh(this._vfxGeo.ghostLimb, ghostMat);
    lLeg.position.set(-4.5, -10.5, 0);
    lLeg.rotation.x = fighter.pose?.llp || -0.35;
    const rLeg = new THREE.Mesh(this._vfxGeo.ghostLimb, ghostMat);
    rLeg.position.set(4.5, -10.5, 0);
    rLeg.rotation.x = fighter.pose?.rlp || 0.35;

    bodyGrp.add(torso, head, lArm, rArm, lLeg, rLeg);
    g.add(bodyGrp);
    this.vfxGroup.add(g);
    this.dynamicVfx.push({
      kind: 'afterimage',
      group: g,
      mats: [ghostMat],
      life: 0.24,
      maxLife: 0.24
    });
  }

  // Brawlhalla Gravity Cancel Glowing Holographic Hex Platform beneath fighter in mid-air!
  spawnGcPlatform(x, y, z) {
    if (this.dynamicVfx.length > 118) return;
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const fillMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.22, 1.85, 2.45),
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const rimMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.85, 2.45, 2.95),
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.35, 2.15, 2.85),
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const hexPad = new THREE.Mesh(this._vfxGeo.gcHex, fillMat);
    const hexRim = new THREE.Mesh(this._vfxGeo.gcHexRim, rimMat);
    hexRim.position.y = 0.6;
    const expRing = new THREE.Mesh(this._vfxGeo.eqRing, ringMat);
    expRing.scale.setScalar(22);

    g.add(hexPad, hexRim, expRing);
    this.vfxGroup.add(g);
    this.dynamicVfx.push({
      kind: 'gcPlatform',
      group: g,
      hexPad,
      hexRim,
      expRing,
      mats: [fillMat, rimMat, ringMat],
      life: 0.45,
      maxLife: 0.45
    });
  }

  // Brawlhalla Iconic Stadium K.O. Diagonal Blast Beam + 2 Expanding Shockwave Rings!
  spawnKoBlast(x, y, z, color = '#ef4444') {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    // Point diagonally inward toward arena center & slightly upward so it blasts dramatically across the camera!
    const aimX = Math.abs(x) < 25 && Math.abs(z) < 25 ? 0 : 0;
    const aimY = Math.max(85, y + 140);
    const aimZ = Math.abs(x) < 25 && Math.abs(z) < 25 ? 20 : 0;
    g.lookAt(aimX, aimY, aimZ);

    const col = new THREE.Color(color);
    const coneMat = new THREE.MeshBasicMaterial({
      color: col.clone().multiplyScalar(2.15),
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.5, 2.5, 2.5),
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: col.clone().lerp(new THREE.Color(0xffffff), 0.38).multiplyScalar(2.1),
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const coneMesh = new THREE.Mesh(this._vfxGeo.koCone, coneMat);
    const coreMesh = new THREE.Mesh(this._vfxGeo.koCore, coreMat);

    const ringA = new THREE.Mesh(this._vfxGeo.eqRing, ringMat);
    ringA.rotation.x = Math.PI / 2;
    ringA.position.z = 22;
    ringA.scale.setScalar(26);

    const ringB = new THREE.Mesh(this._vfxGeo.eqRing, ringMat);
    ringB.rotation.x = Math.PI / 2;
    ringB.position.z = 78;
    ringB.scale.setScalar(38);

    const flashOrb = new THREE.Mesh(this._vfxGeo.dome, coreMat);
    flashOrb.scale.setScalar(34);

    g.add(coneMesh, coreMesh, ringA, ringB, flashOrb);
    this.vfxGroup.add(g);
    this.dynamicVfx.push({
      kind: 'koBlast',
      group: g,
      coneMesh,
      coreMesh,
      ringA,
      ringB,
      flashOrb,
      mats: [coneMat, coreMat, ringMat],
      life: 0.65,
      maxLife: 0.65
    });
    this.spawnImpactStarburst(x, y + 12, z, color, 1.85);
  }

  _getGroundCrackTextures() {
    if (this._groundCrackTex && this._groundCrackGlowTex) {
      return { base: this._groundCrackTex, glow: this._groundCrackGlowTex };
    }
    if (typeof document === 'undefined') return { base: null, glow: null };

    const makeCrackCanvas = (isGlow) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');
      const cx = 256, cy = 256;

      // Soft scorch crater or glowing inner core
      const radGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, isGlow ? 215 : 225);
      if (isGlow) {
        radGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        radGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.48)');
        radGrad.addColorStop(0.68, 'rgba(255, 255, 255, 0.14)');
        radGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        radGrad.addColorStop(0, 'rgba(8, 12, 24, 0.88)');
        radGrad.addColorStop(0.32, 'rgba(15, 23, 42, 0.56)');
        radGrad.addColorStop(0.72, 'rgba(15, 23, 42, 0.18)');
        radGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      }
      ctx.fillStyle = radGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 230, 0, Math.PI * 2);
      ctx.fill();

      // Deterministic jagged radial shock-cracks + forked sub-cracks
      const rays = 14;
      for (let i = 0; i < rays; i++) {
        const baseAng = (i / rays) * Math.PI * 2 + ((i % 3) - 1) * 0.08;
        const maxR = 165 + ((i * 37) % 68);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        let curX = cx, curY = cy;
        const segs = 6;
        for (let s = 1; s <= segs; s++) {
          const frac = s / segs;
          const jitter = Math.sin(i * 5.7 + s * 3.1) * 0.14 * frac;
          const ang = baseAng + jitter;
          const r = maxR * frac;
          curX = cx + Math.cos(ang) * r;
          curY = cy + Math.sin(ang) * r;
          ctx.lineTo(curX, curY);

          // Fork branch at mid-crack
          if (s === 3 && i % 2 === 0) {
            ctx.moveTo(curX, curY);
            const fAng = ang + (i % 4 === 0 ? 0.45 : -0.45);
            ctx.lineTo(curX + Math.cos(fAng) * 44, curY + Math.sin(fAng) * 44);
            ctx.moveTo(curX, curY);
          }
        }
        ctx.strokeStyle = isGlow ? 'rgba(255, 255, 255, 0.96)' : 'rgba(6, 10, 20, 0.96)';
        ctx.lineWidth = isGlow ? (i % 2 === 0 ? 4.2 : 2.6) : (i % 2 === 0 ? 11.5 : 7.5);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      }

      // Concentric shattered earth fracture ring
      ctx.beginPath();
      for (let k = 0; k <= 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const r = 92 + Math.sin(k * 2.9) * 14;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = isGlow ? 'rgba(255, 255, 255, 0.85)' : 'rgba(6, 10, 20, 0.92)';
      ctx.lineWidth = isGlow ? 3.2 : 8.5;
      ctx.stroke();

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    this._groundCrackTex = makeCrackCanvas(false);
    this._groundCrackGlowTex = makeCrackCanvas(true);
    return { base: this._groundCrackTex, glow: this._groundCrackGlowTex };
  }

  /**
   * Spawns a crisp glowing radial cracked-earth shock decal hovering `y + 0.8` above the floor
   * that stays visible for `2.6s` then fades cleanly!
   */
  spawnGroundCrack(x, y, z, color = '#f97316', scale = 1) {
    if (this.dynamicVfx.length > 120) return;
    const { base, glow } = this._getGroundCrackTextures();
    if (!this._vfxGeo.groundCrackPlane) {
      this._vfxGeo.groundCrackPlane = new THREE.PlaneGeometry(148, 148);
      this._vfxGeo.groundCrackPlane.rotateX(-Math.PI / 2);
    }

    const g = new THREE.Group();
    g.position.set(x, y + 0.8, z);
    g.rotation.y = Math.random() * Math.PI * 2;

    const mats = [];
    const baseMat = new THREE.MeshBasicMaterial({
      map: base,
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3
    });
    const baseMesh = new THREE.Mesh(this._vfxGeo.groundCrackPlane, baseMat);
    g.add(baseMesh);
    mats.push(baseMat);

    const glowMat = new THREE.MeshBasicMaterial({
      map: glow,
      color: new THREE.Color(color).multiplyScalar(1.55),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4
    });
    const glowMesh = new THREE.Mesh(this._vfxGeo.groundCrackPlane, glowMat);
    glowMesh.position.y = 0.22;
    g.add(glowMesh);
    mats.push(glowMat);

    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.75),
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ringMesh = new THREE.Mesh(this._vfxGeo.dustRing, ringMat);
    ringMesh.position.y = 0.35;
    ringMesh.scale.setScalar(28 * scale);
    g.add(ringMesh);
    mats.push(ringMat);

    this.vfxGroup.add(g);
    this.dynamicVfx.push({
      kind: 'groundCrack',
      group: g,
      baseMesh,
      glowMesh,
      ringMesh,
      baseScale: Math.max(0.45, Number(scale) || 1),
      mats,
      life: 2.6,
      maxLife: 2.6
    });
  }

  /**
   * Spawns golden victory confetti fluttering down around the match winner!
   */
  spawnVictoryConfetti(x, y, z) {
    if (this.dynamicVfx.length > 130) return;
    if (!this._vfxGeo.confettiQuad) {
      this._vfxGeo.confettiQuad = new THREE.PlaneGeometry(5.2, 2.8);
    }
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const palette = [0xfde047, 0xf59e0b, 0xfef08a, 0x38bdf8, 0xfb7185, 0xffffff];
    const mats = [];
    const pieces = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.MeshBasicMaterial({
        color: palette[(Math.random() * palette.length) | 0],
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthWrite: false
      });
      const p = new THREE.Mesh(this._vfxGeo.confettiQuad, m);
      const ang = Math.random() * Math.PI * 2;
      const rad = 14 + Math.random() * 68;
      p.position.set(Math.cos(ang) * rad, 85 + Math.random() * 65, Math.sin(ang) * rad);
      p.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      p.userData = {
        vx: (Math.random() - 0.5) * 38,
        vy: -(36 + Math.random() * 34),
        vz: (Math.random() - 0.5) * 38,
        rx: (Math.random() - 0.5) * 11,
        ry: (Math.random() - 0.5) * 11,
        rz: (Math.random() - 0.5) * 9,
        swayPhase: Math.random() * Math.PI * 2
      };
      g.add(p);
      mats.push(m);
      pieces.push(p);
    }

    this.vfxGroup.add(g);
    this.dynamicVfx.push({
      kind: 'confetti',
      group: g,
      pieces,
      mats,
      life: 2.2,
      maxLife: 2.2
    });
  }

  _updateDynamicVfx(dt) {
    for (let i = this.dynamicVfx.length - 1; i >= 0; i--) {
      const fx = this.dynamicVfx[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        this.vfxGroup.remove(fx.group);
        for (const m of fx.mats) m.dispose();
        if (fx.geos) {
          for (const geo of fx.geos) geo.dispose();
        }
        this.dynamicVfx.splice(i, 1);
        continue;
      }
      const p = 1 - fx.life / fx.maxLife; // 0 -> 1
      const fade = Math.max(0, 1 - p);

      if (fx.kind === 'starburst') {
        const pop = Math.sin(Math.min(1, p * 2.4) * Math.PI * 0.5);
        fx.group.scale.setScalar(fx.baseScale * (0.65 + pop * 1.25));
        fx.group.rotation.z += dt * 6.5;
        if (fx.flareA && fx.flareB) {
          const flareFade = Math.max(0, 1 - p * 2.1);
          const fLen = 18 + pop * 34;
          fx.flareA.scale.set(2.8 * flareFade + 0.3, fLen, 2.8 * flareFade + 0.3);
          fx.flareB.scale.set(2.4 * flareFade + 0.3, fLen * 0.88, 2.4 * flareFade + 0.3);
        }
        for (const sp of fx.spikes) {
          const spd = sp.userData.spd || 38;
          const lm = sp.userData.lenMul || 1.0;
          sp.position.copy(sp.userData.dir).multiplyScalar(8 + p * spd);
          sp.scale.y = Math.max(0.18, lm * (1.35 - p * 0.85));
        }
        fx.mats[0].opacity = fade * 0.98;
        fx.mats[1].opacity = Math.max(0, 1 - p * 1.45);
      } else if (fx.kind === 'dustRing') {
        const ease = 1 - Math.pow(1 - p, 2.3);
        const r = 8 + (fx.maxRadius - 8) * ease;
        fx.group.scale.set(r, 1, r);
        fx.mats[0].opacity = fade * fx.baseOpacity;
      } else if (fx.kind === 'dustPuff') {
        fx.group.position.x += fx.vx * dt;
        fx.group.position.y += fx.vy * dt;
        fx.group.position.z += fx.vz * dt;
        fx.vx *= Math.pow(0.14, dt);
        fx.vz *= Math.pow(0.14, dt);
        fx.vy *= Math.pow(0.35, dt);
        fx.group.scale.setScalar(fx.baseScale * (0.65 + p * 1.35));
        fx.mats[0].opacity = fade * fx.baseOpacity;
      } else if (fx.kind === 'kbTrail') {
        fx.group.position.x += fx.vx * dt;
        fx.group.position.y += fx.vy * dt;
        fx.group.position.z += fx.vz * dt;
        fx.smoke.scale.setScalar(1.35 + p * 1.65);
        fx.streak.scale.z = Math.max(0.15, (1 - p) * 1.6);
        fx.mats[0].opacity = fade * 0.58;
        fx.mats[1].opacity = Math.max(0, 1 - p * 1.4) * 0.88;
      } else if (fx.kind === 'dome') {
        const ease = 1 - Math.pow(1 - p, 2.4);
        const r = 10 + (fx.maxRadius - 10) * ease;
        fx.group.scale.set(r, r * 0.85, r);
        fx.mats[0].opacity = fade * 0.44;
        fx.mats[1].opacity = fade * 0.88;
      } else if (fx.kind === 'frost') {
        const grow = Math.min(1, p * 4.5);
        const shrink = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
        for (const sp of fx.spires) {
          sp.scale.y = sp.userData.targetH * grow * (0.35 + 0.65 * shrink);
        }
        fx.mats[0].opacity = shrink * 0.88;
        fx.mats[1].opacity = shrink * 0.92;
      } else if (fx.kind === 'dragon') {
        const pulse = 1 + Math.sin(p * 38) * 0.14;
        const width = (p < 0.16 ? p / 0.16 : (p > 0.72 ? (1 - p) / 0.28 : 1)) * pulse;
        fx.beamCore.scale.x = Math.max(0.05, width);
        fx.beamCore.scale.y = Math.max(0.05, width);
        fx.beamOuter.scale.x = Math.max(0.05, width * 1.08);
        fx.beamOuter.scale.y = Math.max(0.05, width * 1.08);
        fx.muzzleOrb.scale.setScalar(18 * Math.max(0.1, width));
        for (let r = 0; r < fx.rings.length; r++) {
          const ring = fx.rings[r];
          ring.position.z = ((ring.position.z + dt * 560) % 325);
          ring.rotation.z += dt * 9;
          ring.scale.setScalar(Math.max(0.1, width * (0.85 + 0.25 * Math.sin(p * 18 + r))));
        }
        fx.mats[0].opacity = Math.min(1, fade * 2.2) * 0.96;
        fx.mats[1].opacity = Math.min(1, fade * 2.0) * 0.62;
        fx.mats[2].opacity = Math.min(1, fade * 2.0) * 0.86;
      } else if (fx.kind === 'shadow') {
        for (const puff of fx.puffs) {
          puff.position.x += puff.userData.vx * dt;
          puff.position.y += puff.userData.vy * dt;
          puff.position.z += puff.userData.vz * dt;
          puff.userData.vx *= Math.pow(0.18, dt);
          puff.userData.vz *= Math.pow(0.18, dt);
          puff.scale.multiplyScalar(1 + dt * 1.3);
        }
        fx.sealA.scale.setScalar(18 + p * 74);
        fx.sealB.scale.setScalar(14 + p * 66);
        fx.sealA.rotation.y += dt * 8;
        fx.sealB.rotation.x += dt * 7;
        fx.mats[0].opacity = fade * 0.75;
        fx.mats[1].opacity = fade * 0.92;
      } else if (fx.kind === 'giant') {
        for (const rm of fx.rings) {
          const lp = Math.max(0, Math.min(1, (p - rm.userData.delay) / Math.max(0.1, 1 - rm.userData.delay)));
          const r = 12 + (rm.userData.maxR - 12) * (1 - Math.pow(1 - lp, 2));
          rm.scale.set(r, 1.2 + lp * 1.8, r);
        }
        for (const rk of fx.rocks) {
          rk.userData.vy -= 720 * dt;
          rk.position.x += rk.userData.vx * dt;
          rk.position.y = Math.max(2, rk.position.y + rk.userData.vy * dt);
          rk.position.z += rk.userData.vz * dt;
          rk.rotation.x += dt * 7;
          rk.rotation.z += dt * 5.5;
        }
        fx.mats[0].opacity = fade * 0.94;
        fx.mats[1].opacity = fade * 0.86;
        fx.mats[2].opacity = Math.min(1, fade * 1.8);
      } else if (fx.kind === 'lightningArc') {
        const flicker = Math.sin(p * 68) > -0.35 ? 1 : 0.4;
        fx.mats[0].opacity = fade * 0.92 * flicker;
        fx.mats[1].opacity = fade * 0.98;
      } else if (fx.kind === 'electricBurst') {
        const ease = 1 - Math.pow(1 - p, 2.2);
        fx.ringA.scale.setScalar((16 + ease * 54) * fx.baseScale);
        fx.ringB.scale.setScalar((13 + ease * 44) * fx.baseScale);
        fx.ringA.rotation.y += dt * 14;
        fx.ringB.rotation.x -= dt * 12;
        for (const fk of fx.forks) {
          fk.position.copy(fk.userData.dir).multiplyScalar((12 + ease * 34) * fx.baseScale);
          fk.scale.y = Math.max(0.2, (1.45 - p * 0.9) * fx.baseScale);
        }
        fx.mats[0].opacity = fade * 0.72;
        fx.mats[1].opacity = Math.max(0, 1 - p * 1.25);
      } else if (fx.kind === 'smokeBurst') {
        for (const puff of fx.puffs) {
          puff.position.x += puff.userData.vx * dt;
          puff.position.y += puff.userData.vy * dt;
          puff.position.z += puff.userData.vz * dt;
          puff.userData.vx *= Math.pow(0.16, dt);
          puff.userData.vz *= Math.pow(0.16, dt);
          puff.userData.vy *= Math.pow(0.32, dt);
          puff.scale.multiplyScalar(1 + dt * 1.45);
        }
        fx.seal.scale.setScalar((18 + p * 68) * fx.baseScale);
        fx.seal.rotation.y += dt * 9;
        fx.mats[0].opacity = fade * 0.86;
        fx.mats[1].opacity = fade * 0.9;
      } else if (fx.kind === 'rasenganVortex') {
        const ease = 1 - Math.pow(1 - p, 2.3);
        const r = 18 + (fx.maxRadius - 18) * ease;
        fx.innerSphere.scale.setScalar(r * 0.45);
        fx.outerSphere.scale.setScalar(r * 0.85);
        for (let ri = 0; ri < fx.rings.length; ri++) {
          const rm = fx.rings[ri];
          rm.scale.setScalar(r * (0.68 + ri * 0.14));
          rm.rotation.y += dt * (12 + ri * 3.5);
          rm.rotation.x += dt * (8 - ri * 1.8);
        }
        fx.mats[0].opacity = fade * 0.94;
        fx.mats[1].opacity = fade * 0.44;
        fx.mats[2].opacity = fade * 0.9;
      } else if (fx.kind === 'grappleLine') {
        fx.hookRing.scale.setScalar(14 + p * 26);
        fx.hookRing.rotation.z += dt * 10;
        fx.mats[0].opacity = fade * 0.96;
        fx.mats[1].opacity = fade * 0.96;
      } else if (fx.kind === 'heatvision') {
        const sweepP = Math.min(1, p * 1.12);
        fx.group.rotation.y = fx.startYaw + sweepP * fx.sweepArc;
        const pulse = 1 + Math.sin(p * 48) * 0.16;
        const w = (p < 0.12 ? p / 0.12 : (p > 0.78 ? (1 - p) / 0.22 : 1)) * pulse;
        for (let bi = 0; bi < fx.beams.length; bi++) {
          const b = fx.beams[bi];
          const baseW = bi % 2 === 0 ? 0.34 : 0.48;
          b.scale.x = Math.max(0.05, baseW * w);
          b.scale.y = Math.max(0.05, baseW * w);
        }
        fx.tipFlare.scale.setScalar(Math.max(2, 16 * w));
        fx.mats[0].opacity = Math.min(1, fade * 2.4) * 0.98;
        fx.mats[1].opacity = Math.min(1, fade * 2.2) * 0.8;
      } else if (fx.kind === 'thunderPillar') {
        const pulse = 1 + Math.sin(p * 54) * 0.2;
        const w = (p < 0.12 ? 0.5 + (p / 0.12) * 0.85 : Math.max(0.06, 1 - (p - 0.12) / 0.88)) * pulse;
        fx.coreMesh.scale.set(w, 1, w);
        fx.outerMesh.scale.set(w * 1.15, 1, w * 1.15);
        const ease = 1 - Math.pow(1 - p, 2.2);
        fx.shockRingA.scale.setScalar(18 + (fx.maxRadius - 18) * ease);
        fx.shockRingB.scale.setScalar(14 + (fx.maxRadius * 1.15 - 14) * ease);
        fx.shockRingA.rotation.y += dt * 10;
        fx.mats[0].opacity = Math.min(1, fade * 2.2) * 0.98;
        fx.mats[1].opacity = Math.min(1, fade * 1.9) * 0.68;
        fx.mats[2].opacity = fade * 0.94;
      } else if (fx.kind === 'afterimage') {
        fx.mats[0].opacity = Math.pow(fade, 1.35) * 0.56;
        fx.group.scale.setScalar(1.0 + p * 0.10);
      } else if (fx.kind === 'gcPlatform') {
        const shimmer = 0.88 + Math.sin(p * 34) * 0.14;
        const pop = p < 0.16 ? (0.4 + (p / 0.16) * 0.65) : 1.05;
        fx.hexPad.scale.set(pop, 1, pop);
        fx.hexRim.scale.set(pop, pop, 1);
        fx.hexRim.rotation.y += dt * 3.8;
        fx.expRing.scale.setScalar(22 + p * 54);
        fx.mats[0].opacity = fade * 0.52 * shimmer;
        fx.mats[1].opacity = fade * 0.96 * shimmer;
        fx.mats[2].opacity = Math.max(0, 1 - p * 1.4) * 0.88;
      } else if (fx.kind === 'koBlast') {
        const snap = p < 0.14 ? (0.35 + (p / 0.14) * 0.95) : (1.3 - (p - 0.14) * 0.92);
        const w = Math.max(0.06, snap);
        fx.coneMesh.scale.set(w, w, 0.45 + Math.min(1, p * 4.5) * 0.85);
        fx.coreMesh.scale.set(w * 0.95, w * 0.95, 0.55 + Math.min(1, p * 5.2) * 0.85);
        const ease = 1 - Math.pow(1 - p, 2.3);
        fx.ringA.scale.setScalar(26 + ease * 135);
        fx.ringA.position.z = 22 + ease * 120;
        fx.ringB.scale.setScalar(38 + ease * 175);
        fx.ringB.position.z = 78 + ease * 195;
        fx.flashOrb.scale.setScalar(34 * Math.max(0.1, 1 - p * 1.3));
        fx.mats[0].opacity = Math.min(1, fade * 1.9) * 0.72;
        fx.mats[1].opacity = Math.min(1, fade * 2.2) * 0.96;
        fx.mats[2].opacity = fade * 0.94;
      } else if (fx.kind === 'scytheVfx') {
        const ease = 1 - Math.pow(1 - p, 2.4);
        fx.outerArc.rotation.y = -1.6 + ease * 4.2;
        fx.coreArc.rotation.y = -1.5 + ease * 4.2;
        const sc = 1.95 + ease * 0.62;
        fx.outerArc.scale.set(sc, 1.45, sc);
        fx.coreArc.scale.set(sc * 0.96, 1.35, sc * 0.96);
        fx.mats[0].opacity = Math.sin(p * Math.PI) * 0.94;
        fx.mats[1].opacity = Math.sin(p * Math.PI) * 0.98;
      } else if (fx.kind === 'bootsVfx') {
        fx.group.position.x += fx.vx * dt;
        fx.group.position.z += fx.vz * dt;
        fx.vx *= Math.pow(0.18, dt);
        fx.vz *= Math.pow(0.18, dt);
        for (let ri = 0; ri < fx.rings.length; ri++) {
          const rm = fx.rings[ri];
          rm.rotation.y += dt * (16 + ri * 4);
          rm.scale.setScalar((26 + ri * 10) * (1 + p * 0.85));
        }
        fx.mats[0].opacity = fade * 0.92;
        fx.mats[1].opacity = fade * 0.90;
      } else if (fx.kind === 'recoveryVfx') {
        fx.group.position.y += dt * 210;
        for (let ri = 0; ri < fx.rings.length; ri++) {
          const rm = fx.rings[ri];
          rm.rotation.y += dt * (14 + ri * 3);
          rm.scale.setScalar((20 + ri * 7) * (1 + p * 0.72));
        }
        fx.mats[0].opacity = fade * 0.92;
        fx.mats[1].opacity = fade * 0.92;
      } else if (fx.kind === 'groundCrack') {
        const pop = p < 0.06 ? (0.45 + (p / 0.06) * 0.55) : 1.0;
        const sc = fx.baseScale * pop;
        fx.baseMesh.scale.setScalar(sc);
        fx.glowMesh.scale.setScalar(sc);
        const ringP = Math.min(1, p * 4.5);
        fx.ringMesh.scale.setScalar((28 + ringP * 68) * fx.baseScale);
        // Stay crisp for ~1.8s then fade out smoothly over the final 0.8s!
        const crackAlpha = p < 0.70 ? 1.0 : Math.max(0, 1 - (p - 0.70) / 0.30);
        const glowPulse = 0.82 + Math.sin(p * 26) * 0.18;
        fx.mats[0].opacity = crackAlpha * 0.92;
        fx.mats[1].opacity = crackAlpha * (0.35 + (1 - p) * 0.65) * glowPulse;
        fx.mats[2].opacity = Math.max(0, 1 - ringP) * 0.88;
      } else if (fx.kind === 'confetti') {
        for (let pi = 0; pi < fx.pieces.length; pi++) {
          const pc = fx.pieces[pi];
          const u = pc.userData;
          pc.position.x += (u.vx + Math.sin(p * 14 + u.swayPhase) * 28) * dt;
          pc.position.y += u.vy * dt;
          pc.position.z += (u.vz + Math.cos(p * 12 + u.swayPhase) * 28) * dt;
          pc.rotation.x += u.rx * dt;
          pc.rotation.y += u.ry * dt;
          pc.rotation.z += u.rz * dt;
        }
        const cfFade = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
        for (const m of fx.mats) m.opacity = cfFade * 0.95;
      }
    }
  }

  // =========================================================================
  // MULTI-JOINT ARTICULATED 3D ANIME CHIBI FIGHTER RIG (14 Accessories & 20 Skins!)
  // =========================================================================
  _createFighterRig(f, opts = {}) {
    const isClone = !!opts.isClone;
    const grad = this.toonGradientMap || getToonGradient();
    const pal = f.palette;
    const sc = f.style.bodyScale;
    const isMetallicSkin = Boolean(pal.metallic || pal.id === 'ironmech' || pal.id === 'valkyrie' || pal.id === 'goldking');
    const toon = (col, extra = {}) => new THREE.MeshToonMaterial({ color: col, gradientMap: grad, ...extra });
    const glossy = (col, metal = 0.55, rough = 0.26, extra = {}) => new THREE.MeshStandardMaterial({ color: col, metalness: metal, roughness: rough, ...extra });

    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const torsoTex = getTorsoTexture(pal.main, pal.sub, pal.trim, f.style.id);
    const mainMat = isMetallicSkin ? glossy(pal.main, 0.76, 0.20) : toon(pal.main);
    const torsoMat = isMetallicSkin
      ? new THREE.MeshStandardMaterial({ map: torsoTex, metalness: 0.68, roughness: 0.24 })
      : new THREE.MeshToonMaterial({ map: torsoTex, gradientMap: grad });
    const subMat = isMetallicSkin ? glossy(pal.sub, 0.68, 0.24) : toon(pal.sub);
    const skinMat = toon(pal.skin);
    const trimMat = isMetallicSkin ? glossy(pal.trim, 0.78, 0.20) : toon(pal.trim);
    const hairMat = toon(pal.hair);
    const whiteMat = toon(0xf8fafc);

    // =========================================================================
    // 1. SCULPTED TAPERED CAPSULE CHEST + PELVIS + COLLAR + WAIST BELT + PAULDRONS
    // =========================================================================
    const tw = 16.5 * sc.w;
    const td = 12.6 * sc.d;

    // Smooth tapered chibi torso (rotated so UV u=0.5 faces +Z front cleanly!)
    const torsoGeo = new THREE.CapsuleGeometry(6.8 * sc.w, 6.4 * sc.h, 10, 20);
    torsoGeo.rotateY(-Math.PI / 2);
    const torso = new THREE.Mesh(torsoGeo, torsoMat);
    torso.position.y = 2.1;
    torso.scale.set(1.13, 1.02, 0.88 * (sc.d / sc.w));
    torso.castShadow = true;
    torso.receiveShadow = true;
    this._addOutline(torso, 1.065);
    body.add(torso);

    // Sculpted hip pelvis cap (eliminates hip seam gaps during high kicks & splits!)
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(6.2 * sc.w, 16, 12), subMat);
    pelvis.scale.set(1.06, 0.65, 0.84 * (sc.d / sc.w));
    pelvis.position.set(0, -4.6 * sc.h, 0);
    pelvis.castShadow = true;
    this._addOutline(pelvis, 1.06);
    body.add(pelvis);

    // Neck bridge (seamless head tilt during drink & uppercut!)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.1, 4.4, 12), skinMat);
    neck.position.set(0, 9.6 * sc.h, 0);
    body.add(neck);

    // Sculpted Waist Belt + Metallic Buckle
    const beltRing = new THREE.Mesh(new THREE.TorusGeometry(6.7 * sc.w, 1.48, 10, 24), trimMat);
    beltRing.rotation.x = Math.PI / 2;
    beltRing.scale.set(1.12, 0.90 * (sc.d / sc.w), 1.0);
    beltRing.position.y = -3.4 * sc.h;
    this._addOutline(beltRing, 1.07);
    body.add(beltRing);

    const buckleOuter = new THREE.Mesh(new THREE.BoxGeometry(4.9, 3.7, 2.2), glossy(0x1e293b, 0.72, 0.24));
    buckleOuter.position.set(0, -3.4 * sc.h, td * 0.52);
    const buckleGem = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.1, 2.5), glossy(0xfef08a, 0.82, 0.16));
    buckleGem.position.set(0, -3.4 * sc.h, td * 0.52);
    body.add(buckleOuter, buckleGem);

    // Style-specific Armored Chest, Collar/Scarf Accent & Shoulder Pauldrons
    if (f.style.id === 'armor') {
      const breastplate = new THREE.Mesh(new THREE.SphereGeometry(7.2 * sc.w, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), glossy(pal.main, 0.65, 0.22));
      breastplate.rotation.x = Math.PI / 2;
      breastplate.scale.set(1.06, 0.48, 0.82);
      breastplate.position.set(0, 4.2, td * 0.32);
      breastplate.castShadow = true;
      this._addOutline(breastplate, 1.06);
      body.add(breastplate);

      const coreBezel = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.65, 8, 18), trimMat);
      coreBezel.position.set(0, 4.2, td * 0.56);
      const core = new THREE.Mesh(new THREE.SphereGeometry(2.7, 14, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.95, 2.45) }));
      core.position.set(0, 4.2, td * 0.54);
      body.add(coreBezel, core);

      for (const s of [-1, 1]) {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(6.5, 16, 12), glossy(pal.main, 0.65, 0.24));
        pauldron.position.set(s * (tw * 0.5 + 2.4), 7.6, 0);
        pauldron.scale.set(1.12, 0.86, 1.10);
        pauldron.castShadow = true;
        this._addOutline(pauldron, 1.065);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.9, 8, 18), trimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(s * (tw * 0.5 + 2.4), 5.8, 0);
        body.add(pauldron, rim);
      }
    } else if (f.style.id === 'esper') {
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(6.8 * sc.w, 7.2 * sc.w, 4.6, 18, 1, true),
        toon(pal.sub, { side: THREE.DoubleSide })
      );
      collar.position.set(0, 9.2 * sc.h, -0.4);
      const collarGlow = new THREE.Mesh(new THREE.TorusGeometry(6.85 * sc.w, 0.55, 8, 22), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.85, 2.4) }));
      collarGlow.rotation.x = Math.PI / 2;
      collarGlow.position.set(0, 11.4 * sc.h, -0.4);
      body.add(collar, collarGlow);

      for (const s of [-1, 1]) {
        const pad = new THREE.Mesh(new THREE.SphereGeometry(4.5, 14, 10), glossy(pal.sub, 0.6, 0.25));
        pad.scale.set(1.15, 0.72, 1.05);
        pad.position.set(s * (tw * 0.5 + 1.4), 7.4, 0);
        this._addOutline(pad, 1.07);
        body.add(pad);
      }
    } else if (f.style.id === 'spy') {
      const neckWrap = new THREE.Mesh(new THREE.TorusGeometry(5.8 * sc.w, 1.35, 8, 20), subMat);
      neckWrap.rotation.x = Math.PI / 2;
      neckWrap.position.set(0, 8.6 * sc.h, 0.2);
      body.add(neckWrap);

      for (const s of [-1, 1]) {
        const guard = new THREE.Mesh(new THREE.SphereGeometry(4.4, 14, 10), subMat);
        guard.scale.set(1.1, 0.72, 1.0);
        guard.position.set(s * (tw * 0.5 + 1.2), 7.3, 0);
        this._addOutline(guard, 1.07);
        body.add(guard);
      }
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.2, 2.6), subMat);
      pouch.position.set(tw * 0.45, -3.2 * sc.h, 2.4);
      this._addOutline(pouch, 1.08);
      body.add(pouch);
    } else {
      const giCollar = new THREE.Mesh(new THREE.TorusGeometry(5.6 * sc.w, 1.28, 8, 20), trimMat);
      giCollar.rotation.x = Math.PI / 2 + 0.24;
      giCollar.position.set(0, 8.6 * sc.h, 0.8);
      body.add(giCollar);

      for (const s of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(4.3, 14, 10), mainMat);
        cap.scale.set(1.08, 0.82, 1.02);
        cap.position.set(s * (tw * 0.5 + 1.1), 7.0, 0);
        this._addOutline(cap, 1.07);
        body.add(cap);
      }
    }

    // Detailed Curved Katana Scabbard (Saya) mounted on left hip when katana is equipped
    if (f.accessory.id === 'katana') {
      const scabbardGroup = new THREE.Group();
      scabbardGroup.position.set(-tw * 0.54, -2.5, -1.5);
      scabbardGroup.rotation.set(0.52, -0.25, 0.35);

      const sheathMat = glossy(0x0f172a, 0.72, 0.2);
      const sheathA = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.25, 13, 12), sheathMat);
      sheathA.rotation.x = Math.PI / 2;
      sheathA.position.z = -4;
      this._addOutline(sheathA, 1.12);

      const sheathB = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 0.95, 11, 12), sheathMat);
      sheathB.rotation.x = Math.PI / 2 - 0.12;
      sheathB.position.set(0, 0.7, -15.2);
      this._addOutline(sheathB, 1.12);

      const collarRing = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.2, 12), glossy(0xfacc15, 0.85, 0.2));
      collarRing.rotation.x = Math.PI / 2;
      collarRing.position.z = 2.6;

      const cordWrap = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 3.0, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.8, 2.4) }));
      cordWrap.rotation.x = Math.PI / 2;
      cordWrap.position.z = -3.8;

      const endCap = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.85, 2.2, 12), glossy(0xfacc15, 0.85, 0.2));
      endCap.rotation.x = Math.PI / 2 - 0.12;
      endCap.position.set(0, 1.4, -21.0);

      scabbardGroup.add(sheathA, sheathB, collarRing, cordWrap, endCap);
      body.add(scabbardGroup);
    }

    // NEW ACCESSORY: SHADOW (Sleek Dark Ninja Cloak + Glowing Violet Kunai Holster!)
    let shadowCloak = null;
    if (f.accessory.id === 'shadow') {
      const cloakMat = toon(0x111827, { side: THREE.DoubleSide });
      const cloakInnerMat = toon(0x312e81, { side: THREE.DoubleSide });
      const violetGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 0.52, 2.55) });

      // High shadow shinobi collar wrap
      const cowl = new THREE.Mesh(new THREE.CylinderGeometry(7.6 * sc.w, 8.2 * sc.w, 4.4, 16, 1, true), cloakMat);
      cowl.position.set(0, 9.2 * sc.h, -0.4);
      const cowlTrim = new THREE.Mesh(new THREE.TorusGeometry(7.65 * sc.w, 0.45, 8, 20), violetGlow);
      cowlTrim.rotation.x = Math.PI / 2;
      cowlTrim.position.set(0, 11.2 * sc.h, -0.4);
      body.add(cowl, cowlTrim);

      // Flowing tattered ninja cloak behind shoulders
      shadowCloak = new THREE.Group();
      shadowCloak.position.set(0, 8.8 * sc.h, -td * 0.52);

      const mainPanel = new THREE.Mesh(new THREE.BoxGeometry(16.5 * sc.w, 16.5, 1.1), cloakMat);
      mainPanel.position.set(0, -8.0, -2.2);
      mainPanel.rotation.x = 0.22;
      mainPanel.castShadow = true;
      this._addOutline(mainPanel, 1.05);

      const innerLining = new THREE.Mesh(new THREE.PlaneGeometry(14.8 * sc.w, 14.8), cloakInnerMat);
      innerLining.position.set(0, -8.0, -1.55);
      innerLining.rotation.x = 0.22;

      const runeTrim = new THREE.Mesh(new THREE.BoxGeometry(16.8 * sc.w, 1.4, 1.35), violetGlow);
      runeTrim.position.set(0, -15.4, -3.9);
      runeTrim.rotation.x = 0.22;

      shadowCloak.add(mainPanel, innerLining, runeTrim);

      // 3 Tattered lower cloak tail fins
      for (const sx of [-5.2, 0, 5.2]) {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(3.2, 8.5, 4), cloakMat);
        fin.rotation.set(Math.PI + 0.32, 0, sx * 0.03);
        fin.scale.set(1.0, 1.0, 0.28);
        fin.position.set(sx * sc.w, -18.5, -5.0);
        shadowCloak.add(fin);
      }
      body.add(shadowCloak);

      // Hip Kunai Holster with 3 Glowing Violet Kunai Daggers
      const holster = new THREE.Group();
      holster.position.set(tw * 0.52, -3.2 * sc.h, 1.2);
      holster.rotation.set(0.25, 0.22, -0.25);
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(3.6, 5.6, 5.2), glossy(0x0f172a, 0.45, 0.4));
      this._addOutline(pouch, 1.08);
      holster.add(pouch);

      for (let k = -1; k <= 1; k++) {
        const kunai = new THREE.Group();
        kunai.position.set(0.6, 3.2, k * 1.45);
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.95, 5.4, 4), violetGlow);
        blade.position.y = 2.0;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.22, 6, 12), glossy(0xe2e8f0, 0.8, 0.2));
        ring.position.y = -1.6;
        kunai.add(blade, ring);
        holster.add(kunai);
      }
      body.add(holster);
    }

    // NEW ACCESSORY: DRAGON (Orbiting Golden-Cyan Dragon Spirit Energy Sphere behind shoulder!)
    let dragonSpirit = null;
    if (f.accessory.id === 'dragon') {
      dragonSpirit = new THREE.Group();
      dragonSpirit.position.set(tw * 0.65 + 7.5, 16.5 * sc.h, -10.5);

      const corePearl = new THREE.Mesh(
        new THREE.SphereGeometry(4.4, 16, 14),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.65, 2.25, 2.7) })
      );
      const goldShell = new THREE.Mesh(
        new THREE.SphereGeometry(6.3, 16, 14),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(2.35, 1.85, 0.35),
          transparent: true,
          opacity: 0.36,
          depthWrite: false
        })
      );

      // Twin intertwined serpentine Dragon Spirit orbit rings
      const orbitA = new THREE.Group();
      const ringA = new THREE.Mesh(
        new THREE.TorusGeometry(8.6, 0.72, 8, 28),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.85, 0.28) })
      );
      // Stylized miniature glowing dragon head crest riding orbitA
      const dHead = new THREE.Mesh(
        new THREE.ConeGeometry(2.1, 5.2, 5),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 2.15, 2.75) })
      );
      dHead.rotation.x = Math.PI / 2;
      dHead.position.set(8.6, 0, 0);
      const dHornL = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.8, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.0, 0.4) }));
      dHornL.position.set(8.2, 1.3, -1.6);
      dHornL.rotation.set(-0.6, 0, 0.35);
      const dHornR = dHornL.clone();
      dHornR.position.set(9.0, 1.3, -1.6);
      dHornR.rotation.set(-0.6, 0, -0.35);
      orbitA.add(ringA, dHead, dHornL, dHornR);
      orbitA.rotation.set(0.65, 0.3, 0.2);

      const orbitB = new THREE.Mesh(
        new THREE.TorusGeometry(7.4, 0.52, 8, 26),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 2.05, 2.65) })
      );
      orbitB.rotation.set(-0.78, 0.45, -0.35);

      dragonSpirit.add(corePearl, goldShell, orbitA, orbitB);
      dragonSpirit.userData = { orbitA, orbitB, corePearl, basePos: dragonSpirit.position.clone() };
      body.add(dragonSpirit);
    }

    // POP-CULTURE ACCESSORY: BUNSHIN (Diagonal Ninja Summon Scroll on Back + Glowing Amber Chakra Aura!)
    let bunshinAura = null;
    if (f.accessory.id === 'bunshin') {
      const scrollGroup = new THREE.Group();
      scrollGroup.position.set(0, 3.0, -td * 0.56);
      scrollGroup.rotation.z = 0.58;

      const scrollBody = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 21.5, 14), glossy(0xdc2626, 0.25, 0.42));
      this._addOutline(scrollBody, 1.07);
      const scrollBand = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.05, 4.4, 14), toon(0xfef08a));
      const goldCapMat = glossy(0xf59e0b, 0.78, 0.2);
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.15, 2.2, 12), goldCapMat);
      capTop.position.y = 11.4;
      const capBot = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.35, 2.2, 12), goldCapMat);
      capBot.position.y = -11.4;
      const rodTop = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 3.2, 8), glossy(0x1e293b, 0.6, 0.3));
      rodTop.position.y = 13.4;
      const rodBot = rodTop.clone();
      rodBot.position.y = -13.4;
      scrollGroup.add(scrollBody, scrollBand, capTop, capBot, rodTop, rodBot);
      body.add(scrollGroup);

      bunshinAura = new THREE.Group();
      bunshinAura.position.set(0, -1.5, 0);
      const amberMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.2, 1.45, 0.22),
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(13.2 * sc.w, 0.55, 8, 26), amberMat);
      ringA.rotation.x = Math.PI / 2;
      ringA.position.y = -3.8;
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(11.4 * sc.w, 0.42, 8, 22), amberMat);
      ringB.rotation.set(Math.PI / 2 + 0.32, 0.2, 0.25);
      ringB.position.y = 3.2;
      bunshinAura.add(ringA, ringB);
      body.add(bunshinAura);
    }

    // POP-CULTURE ACCESSORY: REPULSOR (Glowing Cyan Arc Reactor Chest Core & Back Jet Thrusters!)
    if (f.accessory.id === 'repulsor') {
      const arcGroup = new THREE.Group();
      const goldTrim = glossy(0xfacc15, 0.85, 0.18);
      const redPlate = glossy(0xb91c1c, 0.72, 0.22);
      const arcGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 2.25, 2.85) });

      const bezel = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.82, 10, 22), goldTrim);
      bezel.position.set(0, 3.4, td * 0.56);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 1.2, 18), arcGlow);
      core.rotation.x = Math.PI / 2;
      core.position.set(0, 3.4, td * 0.56);
      arcGroup.add(bezel, core);

      for (const s of [-1, 1]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.7, 6.2, 12), redPlate);
        pod.position.set(s * 4.6, 3.2, -td * 0.54);
        pod.rotation.x = 0.24;
        const jet = new THREE.Mesh(new THREE.ConeGeometry(1.75, 4.8, 10), arcGlow);
        jet.position.set(s * 4.6, -1.6, -td * 0.64);
        jet.rotation.x = Math.PI + 0.24;
        arcGroup.add(pod, jet);
      }
      body.add(arcGroup);
    }

    // POP-CULTURE ACCESSORY: BATARANG (Dark Wing Back Crest + Golden Belt Wingarang Blades!)
    if (f.accessory.id === 'batarang') {
      const batMat = glossy(0x111827, 0.65, 0.26);
      const goldMat = glossy(0xfbbf24, 0.84, 0.18);
      const indigoGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.65, 0.8, 2.35) });

      const wingCrest = new THREE.Group();
      wingCrest.position.set(0, 5.2, -td * 0.54);
      for (const s of [-1, 1]) {
        const wingMain = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.8, 1.2), batMat);
        wingMain.position.set(s * 6.8, 2.6, -1.0);
        wingMain.rotation.z = s * 0.34;
        wingMain.rotation.y = s * -0.25;
        this._addOutline(wingMain, 1.07);
        const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.85, 1.45), goldMat);
        wingEdge.position.set(s * 6.8, 4.8, -1.0);
        wingEdge.rotation.z = s * 0.34;
        wingEdge.rotation.y = s * -0.25;
        wingCrest.add(wingMain, wingEdge);
      }
      const centerEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), goldMat);
      centerEmblem.scale.set(1.2, 0.8, 0.5);
      centerEmblem.position.set(0, 1.6, -0.8);
      wingCrest.add(centerEmblem);
      body.add(wingCrest);

      // Twin holstered gold-edged crescent wingarangs on left & right hips
      for (const s of [-1, 1]) {
        const holster = new THREE.Group();
        holster.position.set(s * (tw * 0.54), -3.2 * sc.h, 1.4);
        holster.rotation.set(0.2, s * 0.25, s * -0.35);
        const blade = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.72, 6, 14, Math.PI * 1.15), goldMat);
        blade.rotation.y = Math.PI / 2;
        const inner = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.42, 6, 12, Math.PI * 1.05), indigoGlow);
        inner.rotation.y = Math.PI / 2;
        holster.add(blade, inner);
        body.add(holster);
      }
    }

    // POP-CULTURE ACCESSORY: HEATVISION (Crimson-Gold Solar Collar Crest on Body)
    if (f.accessory.id === 'heatvision') {
      const solarCollar = new THREE.Mesh(
        new THREE.TorusGeometry(6.6 * sc.w, 0.95, 8, 22),
        glossy(0xfacc15, 0.82, 0.2)
      );
      solarCollar.rotation.x = Math.PI / 2 + 0.2;
      solarCollar.position.set(0, 8.9 * sc.h, 0.4);
      const solarGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(2.4, 0),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.35, 0.42) })
      );
      solarGem.position.set(0, 5.4, td * 0.56);
      body.add(solarCollar, solarGem);
    }

    // =========================================================================
    // 2. MULTI-JOINT ARTICULATED LEGS (lLeg -> lKnee -> lShin + Chunky Sneaker)
    // =========================================================================
    const bootsJets = [];
    const makeLeg = (sx) => {
      const hip = new THREE.Group();
      hip.position.set(sx, -5.0, 0);

      // Upper Thigh
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(3.2 * sc.w, 2.6, 8, 14), subMat);
      thigh.position.y = -2.6;
      thigh.castShadow = true;
      this._addOutline(thigh, 1.07);
      hip.add(thigh);

      // Smooth Knee Joint Sphere (no seam gap when knee bends 90-140 deg!)
      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(3.0 * sc.w, 12, 10), subMat);
      kneeCap.position.y = -5.2;
      hip.add(kneeCap);

      // Knee Articulation Pivot -> Shin Group
      const knee = new THREE.Group();
      knee.position.set(0, -5.2, 0);
      const shin = new THREE.Group();
      knee.add(shin);

      const shinMesh = new THREE.Mesh(new THREE.CapsuleGeometry(2.85 * sc.w, 2.8, 8, 14), subMat);
      shinMesh.position.y = -2.5;
      shinMesh.castShadow = true;
      this._addOutline(shinMesh, 1.07);
      shin.add(shinMesh);

      // Stylized Fighting Sneaker Ankle Cuff
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(3.45 * sc.w, 0.95, 8, 16), trimMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -4.3, 0.4);

      // Rounded Chunky Fighting Sneaker Body
      const bootBody = new THREE.Mesh(new THREE.CapsuleGeometry(3.55 * sc.w, 3.6 * sc.d, 8, 14), mainMat);
      bootBody.rotation.x = Math.PI / 2;
      bootBody.scale.set(1.04, 1.0, 0.82);
      bootBody.position.set(0, -6.3, 1.65);
      bootBody.castShadow = true;
      this._addOutline(bootBody, 1.065);

      // Chunky Contoured White Sneaker Sole
      const sole = new THREE.Mesh(new THREE.CylinderGeometry(3.8 * sc.w, 4.18 * sc.w, 2.2, 14), whiteMat);
      sole.scale.set(1.03, 1.0, 1.40 * (sc.d / sc.w));
      sole.position.set(0, -8.35, 1.65);
      sole.castShadow = true;
      this._addOutline(sole, 1.06);

      // Stylized Toe Cap & Side Racing Stripe Accent
      const toeCap = new THREE.Mesh(new THREE.SphereGeometry(3.22 * sc.w, 12, 10), trimMat);
      toeCap.scale.set(1.0, 0.68, 0.9);
      toeCap.position.set(0, -6.7, 4.15 * sc.d);

      const tongue = new THREE.Mesh(new THREE.BoxGeometry(2.6 * sc.w, 2.2, 1.4), whiteMat);
      tongue.position.set(0, -5.0, 3.0 * sc.d);
      tongue.rotation.x = 0.35;

      shin.add(cuff, bootBody, sole, toeCap, tongue);

      // BRAWLHALLA LEGENDARY ACCESSORY: BATTLE BOOTS (Armored Golden-Amber & Electric-Cyan Jet Boots!)
      if (f.accessory.id === 'boots') {
        const goldArmorMat = glossy(0xf59e0b, 0.82, 0.20);
        const darkTrimMat = glossy(0x1e293b, 0.72, 0.28);
        const cyanJetMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 2.15, 2.85) });

        // Armored golden shin greave + knee guard
        const greave = new THREE.Mesh(new THREE.CylinderGeometry(4.1 * sc.w, 4.4 * sc.w, 6.2, 10), goldArmorMat);
        greave.position.set(0, -3.4, 0.6);
        greave.castShadow = true;
        this._addOutline(greave, 1.07);

        const kneePlate = new THREE.Mesh(new THREE.BoxGeometry(5.6 * sc.w, 3.4, 3.8), goldArmorMat);
        kneePlate.position.set(0, -0.4, 2.6);
        kneePlate.rotation.x = -0.25;
        this._addOutline(kneePlate, 1.08);

        // Reinforced metallic toe ram + glowing energy ankle bands
        const toeRam = new THREE.Mesh(new THREE.BoxGeometry(6.8 * sc.w, 3.6, 5.4 * sc.d), goldArmorMat);
        toeRam.position.set(0, -6.6, 3.4 * sc.d);
        this._addOutline(toeRam, 1.07);

        const jetBand = new THREE.Mesh(new THREE.TorusGeometry(4.5 * sc.w, 0.78, 8, 16), cyanJetMat);
        jetBand.rotation.x = Math.PI / 2;
        jetBand.position.set(0, -5.2, 0.8);

        // Rear heel jet nozzle + flickering electric-cyan exhaust flame!
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.6, 3.2, 10), darkTrimMat);
        nozzle.rotation.x = Math.PI / 2 + 0.25;
        nozzle.position.set(0, -6.4, -3.6);

        const flame = new THREE.Mesh(new THREE.ConeGeometry(2.0, 8.5, 8), cyanJetMat);
        flame.rotation.x = -Math.PI / 2 + 0.25;
        flame.position.set(0, -6.8, -7.8);
        bootsJets.push(flame);

        shin.add(greave, kneePlate, toeRam, jetBand, nozzle, flame);
      }

      hip.add(knee);
      body.add(hip);
      return { hip, knee, shin, thigh, shinMesh, bootBody, bootExtras: [cuff, sole, toeCap, tongue] };
    };
    const leftLegParts = makeLeg(-4.5 * sc.w);
    const rightLegParts = makeLeg(4.5 * sc.w);
    const lLeg = leftLegParts.hip, lKnee = leftLegParts.knee, lShin = leftLegParts.shin;
    const rLeg = rightLegParts.hip, rKnee = rightLegParts.knee, rShin = rightLegParts.shin;

    // =========================================================================
    // 3. MULTI-JOINT ARTICULATED ARMS (lArm/rArm -> lElbow/rElbow -> lForearm/rForearm)
    //    + OVERSIZED CEL-OUTLINED GLOVES + ALL 8 ACCESSORIES + HELD WEAPONS
    // =========================================================================
    const armX = tw * 0.5 + 4.1;
    const frostRings = [];
    let accKatana = null;
    let accKunai = null;
    let accScythe = null;
    let chidoriOrb = null;
    let rasenganPalm = null;

    const makeArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * armX, 6.4, 0);

      // Upper Arm
      const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(2.85, 3.2, 8, 14), mainMat);
      upperArm.position.y = -2.5;
      upperArm.castShadow = true;
      this._addOutline(upperArm, 1.07);
      shoulder.add(upperArm);

      // Smooth Elbow Joint Sphere (no seam when elbow flexes in guard/drink/uppercut!)
      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(2.75, 12, 10), mainMat);
      elbowCap.position.y = -5.2;
      shoulder.add(elbowCap);

      // Elbow Pivot -> Forearm Group
      const elbow = new THREE.Group();
      elbow.position.set(0, -5.2, 0);
      const forearm = new THREE.Group();
      elbow.add(forearm);

      const forearmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(2.68, 3.1, 8, 14), mainMat);
      forearmMesh.position.y = -2.4;
      forearmMesh.castShadow = true;
      this._addOutline(forearmMesh, 1.07);
      forearm.add(forearmMesh);

      // Wristband cuff
      const wrist = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.15, 2.2, 14), trimMat);
      wrist.position.y = -3.6;
      forearm.add(wrist);

      let gloveMesh = null;
      const gloveExtras = [];

      if (f.accessory.id === 'blaze') {
        // Oversized Sculpted Flaming Gauntlets + Glowing HDR Knuckle Gems!
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 3.9, 5.0, 14), glossy(0xb91c1c, 0.55, 0.25));
        cuff.position.set(0, -3.4, 0.3);
        this._addOutline(cuff, 1.06);

        const gauntlet = new THREE.Mesh(new THREE.SphereGeometry(6.3, 18, 14), glossy(0xff5722, 0.38, 0.24));
        gauntlet.scale.set(1.08, 0.96, 1.15);
        gauntlet.position.set(0, -7.0, 1.4);
        gauntlet.castShadow = true;
        this._addOutline(gauntlet, 1.06);

        const thumb = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 8), glossy(0xdc2626, 0.4, 0.28));
        thumb.position.set(-side * 4.4, -7.0, 3.8);
        this._addOutline(thumb, 1.08);
        gloveMesh = gauntlet;
        gloveExtras.push(thumb);

        const gemMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.5, 0.24) });
        for (const gx of [-2.4, 0, 2.4]) {
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.65, 0), gemMat);
          gem.position.set(gx, -6.8, 6.9);
          forearm.add(gem);
        }
        const flameRing = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.72, 8, 16), gemMat);
        flameRing.rotation.x = Math.PI / 2;
        flameRing.position.set(0, -1.4, 0.2);

        forearm.add(cuff, gauntlet, thumb, flameRing);
      } else if (f.accessory.id === 'frost') {
        // NEW ACCESSORY: FROST (Glowing Ice Crystal Claws on BOTH Forearms!)
        const bracer = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 3.6, 4.8, 8), glossy(0x0284c7, 0.55, 0.2));
        bracer.position.set(0, -3.5, 0.3);
        this._addOutline(bracer, 1.07);

        const iceFist = new THREE.Mesh(new THREE.IcosahedronGeometry(5.1, 0), glossy(0x38bdf8, 0.35, 0.16));
        iceFist.scale.set(1.02, 0.95, 1.15);
        iceFist.position.set(0, -6.9, 1.1);
        iceFist.castShadow = true;
        this._addOutline(iceFist, 1.06);

        const clawGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 2.15, 2.75) });
        const clawIceMat = glossy(0xe0f2fe, 0.4, 0.12);
        for (let ci = -1; ci <= 1; ci++) {
          const clawLen = ci === 0 ? 11.2 : 9.2;
          const claw = new THREE.Mesh(new THREE.ConeGeometry(1.35, clawLen, 5), clawGlowMat);
          claw.rotation.x = Math.PI / 2 + 0.14;
          claw.rotation.z = ci * -0.09;
          claw.position.set(ci * 2.35, -6.8 + Math.abs(ci) * 0.4, 6.2 + clawLen * 0.36);
          const clawBase = new THREE.Mesh(new THREE.OctahedronGeometry(1.65, 0), clawIceMat);
          clawBase.position.set(ci * 2.35, -6.8, 5.4);
          forearm.add(claw, clawBase);
        }

        // Orbiting frost energy crystal halo around wrist
        const frostHalo = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.48, 6, 18), clawGlowMat);
        frostHalo.rotation.x = Math.PI / 2;
        frostHalo.position.set(0, -2.2, 0.2);
        frostRings.push(frostHalo);

        forearm.add(bracer, iceFist, frostHalo);
      } else if (f.accessory.id === 'giant') {
        // NEW ACCESSORY: GIANT (Oversized Golden-Crimson Mechanical Titan Gauntlets!)
        const crimsonMetal = glossy(0xdc2626, 0.68, 0.22);
        const goldMetal = glossy(0xf59e0b, 0.82, 0.18);
        const darkPiston = glossy(0x1e293b, 0.78, 0.28);
        const ventGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.45, 1.58, 0.24) });

        // Armored forearm cuff + twin golden hydraulic pistons
        const armGuard = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 4.6, 5.6, 12), crimsonMetal);
        armGuard.position.set(0, -3.2, 0.4);
        this._addOutline(armGuard, 1.055);

        const collarGold = new THREE.Mesh(new THREE.TorusGeometry(5.3, 0.95, 8, 16), goldMetal);
        collarGold.rotation.x = Math.PI / 2;
        collarGold.position.set(0, -0.8, 0.4);

        // Massive Titan Mechanical Fist
        const titanFist = new THREE.Mesh(new THREE.BoxGeometry(10.8, 9.6, 11.4), crimsonMetal);
        titanFist.position.set(0, -7.8, 1.6);
        titanFist.castShadow = true;
        this._addOutline(titanFist, 1.055);

        // Heavy Golden Brass Knuckle Bumper & Glowing Amber Power Vents
        const knuckleBar = new THREE.Mesh(new THREE.BoxGeometry(11.4, 3.4, 3.0), goldMetal);
        knuckleBar.position.set(0, -7.6, 7.2);
        this._addOutline(knuckleBar, 1.06);

        for (const vx of [-3.2, 0, 3.2]) {
          const vent = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.2), ventGlow);
          vent.position.set(vx, -7.6, 8.6);
          forearm.add(vent);
        }

        const titanThumb = new THREE.Mesh(new THREE.BoxGeometry(3.8, 4.6, 4.6), goldMetal);
        titanThumb.position.set(-side * 6.2, -7.8, 4.2);
        this._addOutline(titanThumb, 1.07);

        // Twin Dorsal Hydraulic Exhaust Pipes
        for (const px of [-2.4, 2.4]) {
          const pipe = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 5.8, 10), darkPiston);
          pipe.position.set(px, -3.8, -4.4);
          pipe.rotation.x = -0.22;
          const capGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.8, 8), ventGlow);
          capGlow.position.set(px, -1.0, -5.0);
          forearm.add(pipe, capGlow);
        }

        forearm.add(armGuard, collarGold, titanFist, knuckleBar, titanThumb);
      } else if (side > 0 && f.accessory.id === 'cannon') {
        // Chunky Sci-Fi Twin-Rail Plasma Cannon mounted on Forearm!
        const housing = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 5.6, 13.5, 16), glossy(0x5b21b6, 0.72, 0.22));
        housing.rotation.x = Math.PI / 2;
        housing.position.set(0.5, -6.0, 5.2);
        housing.castShadow = true;
        this._addOutline(housing, 1.06);

        const railMat = glossy(0xe2e8f0, 0.82, 0.2);
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 18.5), railMat);
        topRail.position.set(0.5, -2.0, 8.8);
        this._addOutline(topRail, 1.08);
        const botRail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 18.5), railMat);
        botRail.position.set(0.5, -10.0, 8.8);
        this._addOutline(botRail, 1.08);

        const coreGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.55, 2.35) });
        const coreTube = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 15.5, 14), coreGlow);
        coreTube.rotation.x = Math.PI / 2;
        coreTube.position.set(0.5, -6.0, 9.6);

        const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.8, 8, 18), coreGlow);
        muzzleRing.position.set(0.5, -6.0, 16.5);

        const coreOrb = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.25, 2.5) }));
        coreOrb.position.set(0.5, -6.0, 17.2);

        forearm.add(housing, topRail, botRail, coreTube, muzzleRing, coreOrb);
      } else if (f.accessory.id === 'repulsor') {
        // POP-CULTURE ACCESSORY: REPULSOR (Crimson-Gold Cyber Gauntlets + Cyan Palm Repulsor Discs!)
        const redMetal = glossy(0xb91c1c, 0.78, 0.2);
        const goldMetal = glossy(0xfacc15, 0.85, 0.18);
        const repGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 2.35, 2.9) });

        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 3.8, 5.2, 12), redMetal);
        cuff.position.set(0, -3.4, 0.3);
        this._addOutline(cuff, 1.06);

        const goldBand = new THREE.Mesh(new THREE.TorusGeometry(4.35, 0.65, 8, 16), goldMetal);
        goldBand.rotation.x = Math.PI / 2;
        goldBand.position.set(0, -1.6, 0.3);

        const cyberFist = new THREE.Mesh(new THREE.BoxGeometry(8.2, 7.6, 8.6), redMetal);
        cyberFist.position.set(0, -6.9, 1.2);
        cyberFist.castShadow = true;
        this._addOutline(cyberFist, 1.06);

        const knuckleGold = new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.4, 2.2), goldMetal);
        knuckleGold.position.set(0, -6.8, 5.6);

        const emitter = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.9, 14), repGlow);
        emitter.rotation.x = Math.PI / 2;
        emitter.position.set(0, -6.8, 6.2);

        forearm.add(cuff, goldBand, cyberFist, knuckleGold, emitter);
      } else {
        // Oversized Cel-Outlined Stylized Anime Fighting Gauntlet/Glove!
        const isDragon = f.accessory.id === 'dragon';
        const gloveMat = isDragon
          ? glossy(0xf59e0b, 0.65, 0.22)
          : (f.style.id === 'armor' ? glossy(pal.trim, 0.65, 0.24) : toon(pal.trim));
        const glove = new THREE.Mesh(new THREE.SphereGeometry(4.75, 16, 14), gloveMat);
        glove.scale.set(1.05, 0.96, 1.14);
        glove.position.set(0, -6.6, 0.85);
        glove.castShadow = true;
        this._addOutline(glove, 1.065);

        const thumb = new THREE.Mesh(new THREE.SphereGeometry(2.1, 10, 8), gloveMat);
        thumb.position.set(-side * 3.2, -6.4, 2.85);
        this._addOutline(thumb, 1.09);

        const knuckle = new THREE.Mesh(
          new THREE.BoxGeometry(6.4, 1.9, 1.7),
          isDragon ? new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.1, 2.65) }) : glossy(pal.sub, 0.5, 0.3)
        );
        knuckle.position.set(0, -6.2, 5.25);

        forearm.add(glove, thumb, knuckle);
        gloveMesh = glove;
        gloveExtras.push(thumb, knuckle);

        if (isDragon) {
          const dragonCuff = new THREE.Mesh(
            new THREE.TorusGeometry(3.55, 0.55, 8, 18),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(2.35, 1.85, 0.35) })
          );
          dragonCuff.rotation.x = Math.PI / 2;
          dragonCuff.position.set(0, -3.4, 0.2);
          forearm.add(dragonCuff);
        }
      }

      // Volt Katana Held in Right Forearm (Curved Plasma-Edge Blade + Ornate Tsuba!)
      if (side > 0 && f.accessory.id === 'katana') {
        const katanaGroup = new THREE.Group();
        katanaGroup.position.set(0.6, -6.6, 3.8);

        const tsuka = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 7.5, 10), glossy(0x1e293b, 0.4, 0.4));
        tsuka.rotation.x = Math.PI / 2;
        tsuka.position.z = -3.2;
        tsuka.castShadow = true;

        const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 1.1, 16), glossy(0xfacc15, 0.85, 0.18));
        tsuba.rotation.x = Math.PI / 2;
        tsuba.position.z = 0.6;
        this._addOutline(tsuba, 1.09);

        const spine = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.4, 24.5), glossy(0xe2e8f0, 0.88, 0.16));
        spine.position.set(0, 0.7, 13.0);

        const plasmaEdge = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 2.0, 25.5),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 1.95, 2.65) })
        );
        plasmaEdge.position.set(0, -0.5, 13.6);

        const tip = new THREE.Mesh(
          new THREE.ConeGeometry(1.65, 5.2, 4),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 2.15, 2.7) })
        );
        tip.rotation.x = Math.PI / 2;
        tip.scale.set(0.38, 1.0, 1.0);
        tip.position.set(0, 0.0, 28.4);

        katanaGroup.add(tsuka, tsuba, spine, plasmaEdge, tip);
        forearm.add(katanaGroup);
        accKatana = katanaGroup;
      }

      // Shadow Reverse-Grip Glowing Violet Kunai in Right Forearm
      if (side > 0 && f.accessory.id === 'shadow') {
        const kunaiGroup = new THREE.Group();
        kunaiGroup.position.set(0.5, -6.5, 4.2);
        const kHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 5.2, 8), glossy(0x1e293b, 0.5, 0.4));
        kHandle.rotation.x = Math.PI / 2;
        const kRing = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.35, 6, 12), glossy(0xe2e8f0, 0.8, 0.2));
        kRing.position.z = -3.4;
        const kBlade = new THREE.Mesh(
          new THREE.ConeGeometry(1.9, 11.5, 4),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 0.48, 2.55) })
        );
        kBlade.rotation.x = Math.PI / 2;
        kBlade.scale.set(1.0, 1.0, 0.35);
        kBlade.position.z = 8.2;
        kunaiGroup.add(kHandle, kRing, kBlade);
        forearm.add(kunaiGroup);
        accKunai = kunaiGroup;
      }

      // POP-CULTURE ACCESSORY: CHIDORI (Crackling Cyan-White Lightning Palm Orb on Right Forearm!)
      if (side > 0 && f.accessory.id === 'chidori') {
        const chGroup = new THREE.Group();
        chGroup.position.set(0.4, -7.2, 5.6);
        const boltCore = new THREE.Mesh(
          new THREE.OctahedronGeometry(3.5, 0),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(1.85, 2.55, 2.95) })
        );
        const boltAura = new THREE.Mesh(
          new THREE.SphereGeometry(5.6, 12, 10),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(0.32, 1.95, 2.85),
            transparent: true,
            opacity: 0.38,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        const spikeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 2.35, 2.95) });
        for (let ci = 0; ci < 5; ci++) {
          const ang = (ci / 5) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.85, 7.6, 4), spikeMat);
          sp.position.set(Math.cos(ang) * 4.2, Math.sin(ang) * 4.2, (ci % 2) * 1.4);
          sp.rotation.z = ang - Math.PI / 2;
          chGroup.add(sp);
        }
        chGroup.add(boltCore, boltAura);
        forearm.add(chGroup);
        chidoriOrb = chGroup;
      }

      // POP-CULTURE ACCESSORY: RASENGAN (Swirling Blue-Cyan Wind Chakra Orb on Right Palm!)
      if (side > 0 && f.accessory.id === 'rasengan') {
        const rsGroup = new THREE.Group();
        rsGroup.position.set(0.4, -7.2, 6.4);
        const innerCore = new THREE.Mesh(
          new THREE.SphereGeometry(3.4, 14, 12),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.45, 2.9) })
        );
        const outerChakra = new THREE.Mesh(
          new THREE.SphereGeometry(5.6, 16, 12),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(0.18, 1.75, 2.5),
            transparent: true,
            opacity: 0.42,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        const windMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.65, 2.25, 2.85),
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const ring1 = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.55, 6, 22), windMat);
        ring1.rotation.set(0.65, 0.3, 0.2);
        const ring2 = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.48, 6, 22), windMat);
        ring2.rotation.set(-0.75, 0.45, -0.4);
        rsGroup.add(innerCore, outerChakra, ring1, ring2);
        rsGroup.userData = { ring1, ring2 };
        forearm.add(rsGroup);
        rasenganPalm = rsGroup;
      }

      // BRAWLHALLA LEGENDARY ACCESSORY: SOUL SCYTHE (Curved Midnight-Obsidian & Spectral-Cyan Crescent Scythe!)
      if (side > 0 && f.accessory.id === 'scythe') {
        const scGroup = new THREE.Group();
        scGroup.position.set(0.8, -6.4, 3.6);
        const obsMat = glossy(0x0f172a, 0.82, 0.22);
        const trimCyanMat = glossy(0x0e7490, 0.72, 0.24);
        const spectralGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 2.25, 2.55) });
        const spectralEdge = new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.45, 2.45, 2.85),
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide
        });

        // Long midnight-obsidian polearm shaft with glowing cyan grip wraps & spiked pommel
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 34, 10), obsMat);
        shaft.rotation.x = Math.PI / 2;
        shaft.position.z = 8.5;
        shaft.castShadow = true;
        this._addOutline(shaft, 1.08);

        const pommel = new THREE.Mesh(new THREE.ConeGeometry(2.0, 5.2, 6), trimCyanMat);
        pommel.rotation.x = -Math.PI / 2;
        pommel.position.z = -10.8;

        for (const gz of [-3.5, 1.2, 16.5]) {
          const wrap = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.38, 6, 12), spectralGlow);
          wrap.position.z = gz;
          scGroup.add(wrap);
        }

        // Ornate scythe neck collar + floating cyan soul gem
        const neck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.2, 4.8), obsMat);
        neck.position.set(0, 0.8, 25.2);
        this._addOutline(neck, 1.08);

        const soulGem = new THREE.Mesh(new THREE.OctahedronGeometry(2.2, 0), spectralGlow);
        soulGem.position.set(0, 1.6, 26.2);

        // Sweeping curved crescent scythe blade (obsidian outer spine + HDR cyan spectral inner crescent edge!)
        const bladeGrp = new THREE.Group();
        bladeGrp.position.set(0, 1.2, 25.5);

        const spineArc = new THREE.Mesh(new THREE.TorusGeometry(13.5, 1.45, 6, 18, Math.PI * 0.78), obsMat);
        spineArc.rotation.set(Math.PI / 2, 0, -Math.PI * 0.16);
        spineArc.position.set(11.5, 0, -4.5);
        this._addOutline(spineArc, 1.07);

        const glowEdge = new THREE.Mesh(new THREE.RingGeometry(9.6, 13.8, 20, 1, -Math.PI * 0.16, Math.PI * 0.80), spectralEdge);
        glowEdge.rotation.x = Math.PI / 2;
        glowEdge.position.set(11.5, 0, -4.5);

        const tipFang = new THREE.Mesh(new THREE.ConeGeometry(2.2, 7.6, 4), spectralGlow);
        tipFang.rotation.z = -Math.PI * 0.56;
        tipFang.rotation.x = 0.25;
        tipFang.position.set(21.5, 0, -14.2);

        bladeGrp.add(spineArc, glowEdge, tipFang);
        scGroup.add(shaft, pommel, neck, soulGem, bladeGrp);
        scGroup.userData = { soulGem };
        forearm.add(scGroup);
        accScythe = scGroup;
      }

      // Held Pickup Weapon & Bottle Slots mounted on Right Forearm (swings naturally with elbow!)
      // Exposed on BOTH rArm.userData.* and rForearm.userData.* for 100% compatibility!
      if (side > 0) {
        const batGroup = new THREE.Group();
        batGroup.position.set(0.6, -6.4, 5.0);
        const batGrip = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 7.5, 10), toon(0x1e293b));
        batGrip.rotation.x = Math.PI / 2;
        batGrip.position.z = 1.5;
        const batWood = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 1.6, 20, 14), glossy(0xd97706, 0.22, 0.34));
        batWood.rotation.x = Math.PI / 2;
        batWood.position.z = 14.5;
        this._addOutline(batWood, 1.07);
        const batBand = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.45, 2.4, 14), glossy(0xfef08a, 0.75, 0.2));
        batBand.rotation.x = Math.PI / 2;
        batBand.position.z = 18.5;
        batGroup.add(batGrip, batWood, batBand);
        batGroup.visible = false;

        const pistolGroup = new THREE.Group();
        pistolGroup.position.set(0.6, -6.2, 6.2);
        const pBody = new THREE.Mesh(new THREE.BoxGeometry(4.2, 5.2, 13.5), glossy(0x0ea5e9, 0.75, 0.2));
        pBody.position.z = 3.2;
        this._addOutline(pBody, 1.08);
        const pGrip = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.5, 3.6), toon(0x0f172a));
        pGrip.position.set(0, -3.2, -1.5);
        pGrip.rotation.x = 0.25;
        const pMuzzle = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.2, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.1, 2.6) }));
        pMuzzle.rotation.x = Math.PI / 2;
        pMuzzle.position.z = 10.6;
        pistolGroup.add(pBody, pGrip, pMuzzle);
        pistolGroup.visible = false;

        const bottleMesh = this._createBottleMesh(false, 0.96);
        bottleMesh.position.set(0.6, -6.0, 5.2);
        bottleMesh.rotation.x = 0.28;
        bottleMesh.visible = false;

        const emptyBottleMesh = this._createBottleMesh(true, 0.96);
        emptyBottleMesh.position.set(0.6, -6.0, 5.2);
        emptyBottleMesh.rotation.x = 0.28;
        emptyBottleMesh.visible = false;

        forearm.add(batGroup, pistolGroup, bottleMesh, emptyBottleMesh);
        shoulder.userData.bat = batGroup;
        shoulder.userData.pistol = pistolGroup;
        shoulder.userData.bottle = bottleMesh;
        shoulder.userData.emptyBottle = emptyBottleMesh;
        forearm.userData.bat = batGroup;
        forearm.userData.pistol = pistolGroup;
        forearm.userData.bottle = bottleMesh;
        forearm.userData.emptyBottle = emptyBottleMesh;
      }

      shoulder.add(elbow);
      body.add(shoulder);
      return { shoulder, elbow, forearm, upperArm, forearmMesh, gloveMesh, gloveExtras };
    };
    const leftArmParts = makeArm(-1);
    const rightArmParts = makeArm(1);
    const lArm = leftArmParts.shoulder, lElbow = leftArmParts.elbow, lForearm = leftArmParts.forearm;
    const rArm = rightArmParts.shoulder, rElbow = rightArmParts.elbow, rForearm = rightArmParts.forearm;

    // Multi-Feather Translucent Glowing Emerald Aero-Wings (`wings` accessory!)
    let wingsL = null, wingsR = null;
    if (f.accessory.id === 'wings') {
      const wingPack = new THREE.Mesh(new THREE.SphereGeometry(4.4, 12, 10), glossy(0x065f46, 0.6, 0.25));
      wingPack.scale.set(1.1, 1.15, 0.7);
      wingPack.position.set(0, 6.2, -td * 0.52);
      this._addOutline(wingPack, 1.08);
      body.add(wingPack);

      const frameMat = glossy(0x10b981, 0.55, 0.22);
      const featherGlow = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.32, 2.05, 1.32),
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide
      });
      const featherInner = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.85, 2.35, 1.85),
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide
      });

      const mkWing = (s) => {
        const g = new THREE.Group();
        g.position.set(s * 5.2, 7.2, -td * 0.54);

        const spar = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 15, 6, 10), frameMat);
        spar.rotation.z = s * (Math.PI * 0.42);
        spar.position.set(s * 9.5, 4.5, 0);
        g.add(spar);

        const featherDefs = [
          { len: 22, w: 4.8, x: 12.5, y: 5.5, rz: -0.14, zOff: 0.0 },
          { len: 19, w: 4.4, x: 11.2, y: 1.4, rz: -0.34, zOff: -0.5 },
          { len: 15.5, w: 3.9, x: 9.2, y: -2.6, rz: -0.56, zOff: -0.9 },
          { len: 11.5, w: 3.4, x: 6.8, y: -6.2, rz: -0.78, zOff: -1.2 }
        ];
        for (let i = 0; i < featherDefs.length; i++) {
          const fd = featherDefs[i];
          const feather = new THREE.Mesh(
            new THREE.ConeGeometry(fd.w * 0.55, fd.len, 6),
            i % 2 === 0 ? featherGlow : featherInner
          );
          feather.scale.set(1.0, 1.0, 0.26);
          feather.rotation.z = s * (-Math.PI / 2 + fd.rz);
          feather.position.set(s * fd.x, fd.y, fd.zOff);
          g.add(feather);
        }

        body.add(g);
        return g;
      };
      wingsL = mkWing(-1);
      wingsR = mkWing(1);
    }

    // =========================================================================
    // 4. SMOOTH SCULPTED ANIME CHIBI HEAD + CURVED HD FACE DECAL + HAIR / HEADGEAR
    //    Strict child order 0..3: [headSphere, earL, earR, faceDecal] for skins.js!
    // =========================================================================
    const headY = 19.2 * sc.h;
    const headGroup = new THREE.Group();
    headGroup.position.y = headY;

    // Index 0: Smooth Sculpted Chibi Head Sphere
    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(10.2, 24, 18), skinMat);
    headSphere.scale.set(1.04, 0.96, 1.0);
    headSphere.castShadow = true;
    headSphere.receiveShadow = true;
    this._addOutline(headSphere, 1.058);
    headGroup.add(headSphere);

    // Indices 1..2: Cute Sculpted Chibi Ears (or hidden placeholders for full helmet so indices 0..3 stay exact!)
    let earL = null, earR = null;
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), skinMat);
      ear.scale.set(0.62, 1.0, 0.82);
      ear.position.set(s * 10.3, -0.5, -0.4);
      this._addOutline(ear, 1.08);
      if (f.style.headGear === 'helmet' && !pal.headGearOverride) ear.visible = false;
      headGroup.add(ear);
      if (s < 0) earL = ear;
      else earR = ear;
    }

    // Index 3: Curved Front Face Decal Patch with 5 Dynamic Expressions!
    const isVisor = f.style.headGear === 'visor' && !pal.headGearOverride;
    const faceNormal  = getFaceTexture(pal.skin, pal.hair, pal.main, 'normal', isVisor);
    const faceBlink   = getFaceTexture(pal.skin, pal.hair, pal.main, 'blink', isVisor);
    const faceShout   = getFaceTexture(pal.skin, pal.hair, pal.main, 'shout', isVisor);
    const faceHurt    = getFaceTexture(pal.skin, pal.hair, pal.main, 'hurt', isVisor);
    const faceVictory = getFaceTexture(pal.skin, pal.hair, pal.main, 'victory', isVisor);
    const faceMat = new THREE.MeshToonMaterial({
      map: faceNormal,
      gradientMap: grad,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });

    const facePhiLen = Math.PI * 0.62;
    const facePhiStart = Math.PI * 0.5 - facePhiLen * 0.5;
    const faceGeo = new THREE.SphereGeometry(10.44, 24, 16, facePhiStart, facePhiLen, Math.PI * 0.25, Math.PI * 0.56);
    const faceDecal = new THREE.Mesh(faceGeo, faceMat);
    faceDecal.scale.set(1.045, 0.965, 1.01);
    headGroup.add(faceDecal);

    // Index 4+: Smooth Sculpted Base Hair Crown & Back Nape (for non-helmet styles)
    if (f.style.headGear !== 'helmet') {
      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(10.65, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
      hairCap.scale.set(1.05, 0.98, 1.03);
      hairCap.rotation.x = -0.22;
      hairCap.position.set(0, 0.6, -0.3);
      hairCap.castShadow = true;
      this._addOutline(hairCap, 1.052);
      headGroup.add(hairCap);

      const hairBack = new THREE.Mesh(
        new THREE.SphereGeometry(10.55, 18, 12, Math.PI * 1.05, Math.PI * 0.9, Math.PI * 0.28, Math.PI * 0.52),
        hairMat
      );
      hairBack.scale.set(1.04, 0.97, 1.02);
      this._addOutline(hairBack, 1.055);
      headGroup.add(hairBack);

      const bangDefs = [
        { x: -4.8, y: 5.4, z: 8.6, rz: 0.34, rx: 0.32, r: 2.3, h: 6.4 },
        { x: -1.4, y: 5.8, z: 9.5, rz: 0.14, rx: 0.24, r: 2.5, h: 7.0 },
        { x:  2.2, y: 5.7, z: 9.4, rz: -0.18, rx: 0.25, r: 2.4, h: 6.6 },
        { x:  5.4, y: 5.2, z: 8.4, rz: -0.38, rx: 0.32, r: 2.1, h: 6.0 }
      ];
      for (const bd of bangDefs) {
        const bang = new THREE.Mesh(new THREE.ConeGeometry(bd.r, bd.h, 8), hairMat);
        bang.rotation.set(Math.PI + bd.rx, 0, bd.rz);
        bang.position.set(bd.x, bd.y, bd.z);
        bang.scale.set(1.0, 1.0, 0.55);
        this._addOutline(bang, 1.07);
        headGroup.add(bang);
      }
    }

    // Style-Specific Upgraded Headgear, Hair & Animated Ribbons/Scarves!
    let ribbon = null;
    let ribbonSegments = [];

    if (f.style.headGear === 'headband') {
      const spikeDefs = [
        { x:  0.0, y: 12.2, z:  1.2, rx: -0.35, rz:  0.0,  r: 3.9, h: 9.6 },
        { x: -4.8, y: 11.4, z:  0.4, rx: -0.38, rz:  0.34, r: 3.5, h: 8.8 },
        { x:  4.8, y: 11.4, z:  0.4, rx: -0.38, rz: -0.34, r: 3.5, h: 8.8 },
        { x: -7.8, y:  8.4, z: -2.4, rx: -0.62, rz:  0.58, r: 3.1, h: 8.2 },
        { x:  7.8, y:  8.4, z: -2.4, rx: -0.62, rz: -0.58, r: 3.1, h: 8.2 },
        { x: -3.2, y:  9.8, z: -5.2, rx: -0.82, rz:  0.22, r: 3.4, h: 8.6 },
        { x:  3.2, y:  9.8, z: -5.2, rx: -0.82, rz: -0.22, r: 3.4, h: 8.6 }
      ];
      for (const sp of spikeDefs) {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(sp.r, sp.h, 8), hairMat);
        tuft.position.set(sp.x, sp.y, sp.z);
        tuft.rotation.set(sp.rx, 0, sp.rz);
        tuft.castShadow = true;
        this._addOutline(tuft, 1.07);
        headGroup.add(tuft);
      }

      const bandMat = toon(0xef4444);
      const band = new THREE.Mesh(new THREE.TorusGeometry(11.65, 1.45, 10, 28), bandMat);
      band.rotation.x = Math.PI / 2;
      band.scale.set(1.04, 1.02, 1.04);
      band.position.set(0, 4.6, 0);
      band.userData.keepWithBlenderHeadgear = true;
      this._addOutline(band, 1.06);
      headGroup.add(band);

      const knot = new THREE.Mesh(new THREE.SphereGeometry(2.3, 10, 8), bandMat);
      knot.position.set(0, 4.4, -12.35);
      knot.userData.keepWithBlenderHeadgear = true;
      this._addOutline(knot, 1.08);
      headGroup.add(knot);

      ribbon = new THREE.Group();
      ribbon.position.set(0, 4.4, -12.55);
      ribbon.userData.keepWithBlenderHeadgear = true;
      for (const s of [-1, 1]) {
        const tailPivot = new THREE.Group();
        tailPivot.position.set(s * 1.4, 0, 0);
        tailPivot.rotation.y = s * 0.26;
        const seg1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 7.2), bandMat);
        seg1.position.set(0, -0.4, -3.6);
        this._addOutline(seg1, 1.09);
        const seg2 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 6.4), bandMat);
        seg2.position.set(0, -1.2, -9.6);
        seg2.rotation.x = -0.18;
        this._addOutline(seg2, 1.09);
        tailPivot.add(seg1, seg2);
        ribbon.add(tailPivot);
        ribbonSegments.push({ mesh: tailPivot, phase: s * 1.1, amp: 0.28, baseX: -0.12 });
      }
      headGroup.add(ribbon);
    } else if (f.style.headGear === 'scarf') {
      const cowlBand = new THREE.Mesh(new THREE.TorusGeometry(11.65, 1.35, 10, 26), subMat);
      cowlBand.rotation.x = Math.PI / 2;
      cowlBand.scale.set(1.04, 1.02, 1.02);
      cowlBand.position.set(0, 4.6, 0);
      cowlBand.userData.keepWithBlenderHeadgear = true;
      const metalPlate = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.6, 1.4), glossy(0xe2e8f0, 0.85, 0.18));
      metalPlate.position.set(0, 4.7, 12.15);
      metalPlate.userData.keepWithBlenderHeadgear = true;
      this._addOutline(metalPlate, 1.08);
      headGroup.add(cowlBand, metalPlate);

      for (const s of [-0.22, 0.22]) {
        const plume = new THREE.Mesh(new THREE.ConeGeometry(3.8, 10.5, 8), hairMat);
        plume.position.set(s * 6, 9.6, -5.8);
        plume.rotation.set(-0.92, 0, -s);
        this._addOutline(plume, 1.07);
        headGroup.add(plume);
      }

      const scarfMat = toon(0xf43f5e);
      const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(8.1, 2.65, 12, 24), scarfMat);
      scarfCollar.rotation.x = Math.PI / 2;
      scarfCollar.position.set(0, -8.3, 0.2);
      scarfCollar.userData.keepWithBlenderHeadgear = true;
      this._addOutline(scarfCollar, 1.06);
      headGroup.add(scarfCollar);

      ribbon = new THREE.Group();
      ribbon.position.set(-2.2, -8.5, -8.4);
      ribbon.userData.keepWithBlenderHeadgear = true;
      let parentSeg = ribbon;
      const segLengths = [6.2, 5.8, 5.2];
      const segWidths = [4.6, 4.0, 3.1];
      for (let i = 0; i < 3; i++) {
        const segPivot = new THREE.Group();
        segPivot.position.set(0, 0, i === 0 ? 0 : -segLengths[i - 1]);
        const segMesh = new THREE.Mesh(new THREE.BoxGeometry(segWidths[i], 1.45, segLengths[i] + 0.6), scarfMat);
        segMesh.position.set(0, 0, -segLengths[i] * 0.5);
        this._addOutline(segMesh, 1.09);
        segPivot.add(segMesh);
        parentSeg.add(segPivot);
        ribbonSegments.push({ mesh: segPivot, phase: i * 0.9, amp: 0.22 + i * 0.08, baseX: -0.06 });
        parentSeg = segPivot;
      }
      headGroup.add(ribbon);
    } else if (f.style.headGear === 'visor') {
      const ahoge = new THREE.Mesh(new THREE.ConeGeometry(2.4, 7.6, 8), hairMat);
      ahoge.position.set(1.4, 12.2, 0.8);
      ahoge.rotation.set(-0.22, 0, -0.35);
      this._addOutline(ahoge, 1.08);
      headGroup.add(ahoge);

      for (const s of [-1, 1]) {
        const lock = new THREE.Mesh(new THREE.ConeGeometry(2.5, 8.2, 8), hairMat);
        lock.position.set(s * 8.6, 2.2, 4.6);
        lock.rotation.set(Math.PI + 0.22, 0, s * -0.25);
        this._addOutline(lock, 1.08);
        headGroup.add(lock);
      }

      const visorGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(11.95, 11.95, 4.2, 24, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.35, 1.85, 2.45),
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      visorGlass.position.set(0, 0.6, 0.15);
      visorGlass.userData.keepWithBlenderHeadgear = true;
      headGroup.add(visorGlass);

      for (const vy of [2.7, -1.5]) {
        const vFrame = new THREE.Mesh(
          new THREE.TorusGeometry(11.9, 0.48, 8, 24, Math.PI * 0.74),
          glossy(0x0f172a, 0.8, 0.2)
        );
        vFrame.rotation.x = Math.PI / 2;
        vFrame.rotation.z = Math.PI * 0.13;
        vFrame.position.set(0, vy, 0.15);
        vFrame.userData.keepWithBlenderHeadgear = true;
        headGroup.add(vFrame);
      }

      const hpArch = new THREE.Mesh(new THREE.TorusGeometry(12.2, 1.15, 8, 24, Math.PI), glossy(0x1e293b, 0.75, 0.22));
      hpArch.position.set(0, 1.1, 0);
      hpArch.userData.keepWithBlenderHeadgear = true;
      this._addOutline(hpArch, 1.07);
      headGroup.add(hpArch);

      const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.28, 2.05, 2.6) });
      for (const s of [-1, 1]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.0, 3.0, 18), glossy(0x0f172a, 0.78, 0.2));
        cup.rotation.z = Math.PI / 2;
        cup.position.set(s * 11.9, 0.4, 0);
        cup.userData.keepWithBlenderHeadgear = true;
        this._addOutline(cup, 1.07);

        const ledRing = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.55, 8, 20), ledMat);
        ledRing.rotation.y = Math.PI / 2;
        ledRing.position.set(s * 13.5, 0.4, 0);
        ledRing.userData.keepWithBlenderHeadgear = true;
        headGroup.add(cup, ledRing);
      }
    } else if (f.style.headGear === 'helmet') {
      const helmMat = glossy(pal.main, 0.65, 0.22);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(11.15, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), helmMat);
      dome.scale.set(1.05, 1.0, 1.04);
      dome.rotation.x = -0.14;
      dome.position.set(0, 0.8, -0.2);
      dome.castShadow = true;
      this._addOutline(dome, 1.055);
      headGroup.add(dome);

      for (const s of [-1, 1]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(3.2, 8.6, 8.4), helmMat);
        cheek.position.set(s * 10.2, -2.2, 2.2);
        cheek.rotation.y = s * -0.22;
        this._addOutline(cheek, 1.07);
        headGroup.add(cheek);
      }

      const crestFin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 6.2, 13.5), trimMat);
      crestFin.position.set(0, 11.4, -0.8);
      crestFin.rotation.x = -0.12;
      this._addOutline(crestFin, 1.08);
      headGroup.add(crestFin);

      const vGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.35, 1.95, 0.42) });
      const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.0, 2.6) }));
      jewel.position.set(0, 6.0, 11.3);
      headGroup.add(jewel);

      for (const s of [-1, 1]) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.8, 1.5), vGlow);
        blade.position.set(s * 4.4, 8.2, 10.8);
        blade.rotation.z = s * 0.46;
        blade.rotation.y = s * -0.26;
        headGroup.add(blade);
      }
    }

    // Attach held Giant Hammer onto rForearm (adjusting y offset by +5.2 from shoulder -> elbow) + Ice/Mega Head-Bomb!
    const extraHeld = buildHeldItemMeshes(THREE);
    if (extraHeld.hammer) {
      extraHeld.hammer.position.set(0.6, -6.0, 2.4);
      rForearm.add(extraHeld.hammer);
      rArm.userData.hammer = extraHeld.hammer;
      rForearm.userData.hammer = extraHeld.hammer;
    }
    if (extraHeld.rocket) {
      extraHeld.rocket.position.set(0.6, -6.2, 2.2);
      rForearm.add(extraHeld.rocket);
      rArm.userData.rocket = extraHeld.rocket;
      rForearm.userData.rocket = extraHeld.rocket;
    }
    if (extraHeld.shield) {
      extraHeld.shield.position.set(2.8, -4.0, 3.6);
      rForearm.add(extraHeld.shield);
      rArm.userData.shield = extraHeld.shield;
      rForearm.userData.shield = extraHeld.shield;
    }
    if (extraHeld.mjolnir) {
      extraHeld.mjolnir.position.set(0.6, -6.0, 2.4);
      rForearm.add(extraHeld.mjolnir);
      rArm.userData.mjolnir = extraHeld.mjolnir;
      rForearm.userData.mjolnir = extraHeld.mjolnir;
    }
    const headBomb2 = buildHeldHeadBomb(THREE);
    headBomb2.position.set(0, 34 * sc.h, 2);
    body.add(headBomb2);

    // Anime, Pop-Culture & Valhalla Skin Headgear / Flowing Hero Cape / Energy Aura / Eye Glow (all 24 skins!)
    let animeCape = null, animeAura = null;
    const gearOverride = pal.headGearOverride || pal.attachment || null;
    if (gearOverride || pal.capeColor || pal.auraColor) {
      if (gearOverride) {
        // Clear style hair/headgear extras while keeping [headSphere, earL, earR, faceDecal] at indices 0..3
        for (let ci = headGroup.children.length - 1; ci >= 4; ci--) {
          headGroup.remove(headGroup.children[ci]);
        }
        ribbonSegments = [];
        // Hide chibi ears on full-helmet / full-cowl / hood skins and faceDecal on full-mask skins for zero Z-fighting
        if (['reactor', 'weblens', 'batcowl', 'reaperhood', 'valkyriehelm', 'vikinghorns'].includes(gearOverride)) {
          if (headGroup.children[1]) headGroup.children[1].visible = false;
          if (headGroup.children[2]) headGroup.children[2].visible = false;
        }
        if (['reactor', 'weblens', 'reaperhood'].includes(gearOverride)) {
          faceDecal.visible = false;
        }
      }
      const res = buildAnimeHeadgear(THREE, headGroup, body, f.style.headGear, pal, hairMat, toon, glossy);
      if (res) {
        if (res.ribbon) ribbon = res.ribbon;
        animeCape = res.cape || null;
        animeAura = res.aura || null;
      }
      if (animeAura && pal.auraColor) {
        const auraHdr = new THREE.Color(pal.auraColor).multiplyScalar(1.85);
        const haloMat = new THREE.MeshBasicMaterial({
          color: auraHdr,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const vividRing = new THREE.Mesh(new THREE.TorusGeometry(18.5, 0.75, 8, 28), haloMat);
        vividRing.rotation.x = Math.PI / 2;
        vividRing.position.y = -13.2;
        const innerCoreRing = new THREE.Mesh(new THREE.TorusGeometry(13.8, 0.48, 8, 24), haloMat);
        innerCoreRing.rotation.set(Math.PI / 2 + 0.22, 0.15, 0.25);
        innerCoreRing.position.y = 2.0;
        animeAura.add(vividRing, innerCoreRing);
      }
    }

    // Apply skin eyeGlow for anime/hero skins whose headgear leaves face visible (e.g. Storm Prodigy, Sky Valkyrie, Kitsune Ronin)
    if (pal.eyeGlow && !['reactor', 'weblens', 'batcowl', 'blindfold', 'cybervisor', 'solarcrest', 'reaperhood'].includes(gearOverride)) {
      const eyeCol = new THREE.Color(pal.eyeGlow).multiplyScalar(1.85);
      const eyeMat = new THREE.MeshBasicMaterial({ color: eyeCol });
      for (const s of [-1, 1]) {
        const glint = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), eyeMat);
        glint.scale.set(1.25, 0.58, 0.45);
        glint.position.set(s * 3.4, 1.3, 10.18);
        glint.userData.keepWithBlenderHeadgear = true;
        headGroup.add(glint);
      }
    }

    // POP-CULTURE ACCESSORY: HEATVISION (Glowing Crimson Eye Visor & Solar Brow Crest — mounted after skin headgear!)
    let heatvisionEyes = null;
    if (f.accessory.id === 'heatvision') {
      heatvisionEyes = new THREE.Group();
      heatvisionEyes.userData.keepWithBlenderHeadgear = true;
      const crimsonGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.7, 0.28, 0.38) });
      const goldCrestMat = glossy(0xfacc15, 0.85, 0.18);
      for (const s of [-1, 1]) {
        const eyeBeamNode = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.25, 0.8), crimsonGlow);
        eyeBeamNode.position.set(s * 3.5, 1.4, 10.35);
        eyeBeamNode.rotation.z = s * -0.08;
        heatvisionEyes.add(eyeBeamNode);
      }
      const browCrest = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.45, 1.3), goldCrestMat);
      browCrest.position.set(0, 4.4, 10.05);
      const browJewel = new THREE.Mesh(new THREE.OctahedronGeometry(1.45, 0), crimsonGlow);
      browJewel.position.set(0, 4.6, 10.75);
      heatvisionEyes.add(browCrest, browJewel);
      headGroup.add(heatvisionEyes);
    }

    body.add(headGroup);

    // =========================================================================
    // 5. DUAL-CONCENTRIC + OUTER WAVE 3D ADDITIVE ANIME CRESCENT SLASH ARCS!
    // =========================================================================
    const slashPivot = new THREE.Group();
    slashPivot.position.set(0, 5, 10);

    const slashMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.6, 0.95, 0.25),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const slashMesh = new THREE.Mesh(this._vfxGeo.slashOuter, slashMat);

    const slashCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const slashCoreMesh = new THREE.Mesh(this._vfxGeo.slashCore, slashCoreMat);
    slashCoreMesh.position.y = 0.8;

    const slashWaveMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.2, 0.75, 0.2),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const slashWaveMesh = new THREE.Mesh(this._vfxGeo.slashWave, slashWaveMat);
    slashWaveMesh.position.y = -0.6;

    slashPivot.add(slashMesh, slashCoreMesh, slashWaveMesh);
    body.add(slashPivot);

    // =========================================================================
    // 6. ENERGY GUARD SPHERE, AMPED RING & LIVE BRAWLHALLA DAMAGE-COLOR GROUND RING
    // =========================================================================
    const guardSphere = new THREE.Mesh(
      new THREE.SphereGeometry(28, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, depthWrite: false })
    );
    guardSphere.position.y = 24;
    guardSphere.visible = false;
    root.add(guardSphere);

    const ampRing = this._makeGlowRing(24, 31, new THREE.Color(2.4, 1.9, 0.3), 0.9);
    ampRing.position.y = 6;
    ampRing.visible = false;
    root.add(ampRing);

    let groundRing = null;
    if (!isClone) {
      groundRing = this._makeGlowRing(18.5, 23.5, 0xf8fafc, 0.86);
      groundRing.position.y = 1.6;
      groundRing.visible = false;
      root.add(groundRing);
    }

    // Crisp Soft Contact Drop Shadow under each fighter (grounds chibi silhouette onto bright marble!)
    const shadowGeo = new THREE.PlaneGeometry(38, 38);
    shadowGeo.rotateX(-Math.PI / 2);
    const contactShadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({
        map: this._getContactShadowTexture(),
        transparent: true,
        opacity: isClone ? 0.45 : 0.85,
        depthWrite: false
      })
    );
    contactShadow.position.y = 0.7;
    contactShadow.renderOrder = 1;
    root.add(contactShadow);

    // Semi-translucent amber/golden-rimmed visual treatment for Shadow Clone 3D rigs!
    const _disposables = [];
    if (isClone) {
      const cloneRimMat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.BackSide,
        transparent: true,
        opacity: 0.62
      });
      _disposables.push(cloneRimMat);
      body.traverse((obj) => {
        if (!obj.isMesh) return;
        if (obj === slashMesh || obj === slashCoreMesh || obj === slashWaveMesh) return;
        if (obj.material === this.outlineMat) {
          obj.material = cloneRimMat;
          return;
        }
        if (obj.material && typeof obj.material.clone === 'function') {
          const cm = obj.material.clone();
          cm.transparent = true;
          cm.opacity = Math.min(cm.opacity ?? 1, 0.74);
          if (cm.emissive) {
            cm.emissive.setHex(0xf59e0b);
            cm.emissiveIntensity = Math.max(cm.emissiveIntensity || 0, 0.42);
          }
          obj.material = cm;
          _disposables.push(cm);
        }
      });
      const cloneGroundRing = this._makeGlowRing(18, 24, new THREE.Color(2.2, 1.55, 0.25), 0.75);
      cloneGroundRing.position.y = 2.0;
      root.add(cloneGroundRing);
      _disposables.push(cloneGroundRing.material, cloneGroundRing.geometry);
    }

    this.entitiesGroup.add(root);
    const rig = {
      root, body, headGroup, faceMat, faceDecal,
      lLeg, lKnee, lShin,
      rLeg, rKnee, rShin,
      lArm, lElbow, lForearm,
      rArm, rElbow, rForearm,
      faces: { normal: faceNormal, blink: faceBlink, shout: faceShout, hurt: faceHurt, victory: faceVictory },
      ribbon, ribbonSegments, cape: animeCape, aura: animeAura,
      wingsL, wingsR, shadowCloak, dragonSpirit, frostRings, accKatana, accKunai, accScythe, bootsJets,
      bunshinAura, chidoriOrb, rasenganPalm, heatvisionEyes,
      blenderHeadgear: null, valkyrieWings: null,
      isClone, _disposables,
      heldBomb: headBomb2,
      slashPivot, slashMesh, slashMat, slashCoreMesh, slashCoreMat, slashWaveMesh, slashWaveMat,
      guardSphere, ampRing, groundRing, contactShadow,
      flashMaterials: [mainMat, torsoMat, subMat, skinMat],
      whiteFlashActive: false,
      dustCooldown: 0,
      trailCooldown: 0,
      parts: {
        head: headSphere,
        earL,
        earR,
        torso,
        belt: beltRing,
        buckleOuter,
        buckleGem,
        armL: leftArmParts.upperArm,
        armR: rightArmParts.upperArm,
        forearmL: leftArmParts.forearmMesh,
        forearmR: rightArmParts.forearmMesh,
        gloveL: leftArmParts.gloveMesh,
        gloveR: rightArmParts.gloveMesh,
        gloveExtrasL: leftArmParts.gloveExtras,
        gloveExtrasR: rightArmParts.gloveExtras,
        legL: leftLegParts.thigh,
        legR: rightLegParts.thigh,
        shinL: leftLegParts.shinMesh,
        shinR: rightLegParts.shinMesh,
        bootL: leftLegParts.bootBody,
        bootR: rightLegParts.bootBody,
        bootExtrasL: leftLegParts.bootExtras,
        bootExtrasR: rightLegParts.bootExtras,
        capeColor: pal.capeColor || null,
        hairColor: pal.hair || '#1e1b2e',
        sc,
        skinId: pal.id,
        accessoryId: f.accessory.id
      },
      customModel: null,
      customSkinId: null,
      mixer: null,
      customActions: null,
      activeCustomAction: null,
      _blenderFighterApplied: false,
      _blenderHeadgearApplied: false,
      _blenderWeaponsApplied: false,
      // Per-rig martial-arts animation, squash-and-stretch & VFX state
      sq: { y: 1.0, xz: 1.0 },
      anim: {
        bob: 0, bp: 0, br: 0, by: 0,
        hp: 0, hy: 0,
        lap: -0.35, lar: 0.22, lep: -1.15,
        rap: -0.35, rar: -0.22, rep: -1.15,
        llp: -0.15, llr: 0, lkp: 0.32,
        rlp: 0.15, rlr: 0, rkp: 0.32,
        landSq: 1.0,
        deadDrop: 0
      },
      blinkTimer: 2.6 + Math.random() * 1.6,
      blinkActive: 0,
      prevState: f.state,
      prevAttackType: f.attackType,
      prevOnGround: f.onGround,
      prevJumpsLeft: f.jumpsLeft ?? 3,
      prevFlashTimer: 0,
      specialVfxFired: false
    };

    // Upgrade immediately if Blender GLBs or custom GLB skin are already cached
    this._applyBlenderGeomsToRig(rig);
    this._applyBlenderHeadgearToRig(rig);
    this._upgradeRigWeaponMeshes(rig);
    this._applyCustomSkinToRig(rig, pal.id);

    // REAL skinned chibi body (fighter_skinned.glb) when loaded; modular rig stays as fallback
    rig._skinnedSrc = {
      skinId: pal.id,
      sc,
      skin: pal.skin,
      main: pal.main,
      sub: pal.sub,
      hair: pal.hair,
      metallic: isMetallicSkin
    };
    this._applySkinnedFighterToRig(rig);
    return rig;
  }

  // =========================================================================
  // AUTHENTIC MARTIAL-ARTS KEYFRAME ANIMATION ENGINE
  // =========================================================================
  _animateFighterRig(rig, f, game, dt) {
    const a = rig.anim;
    const t = f.animTime || game.time;
    const isLobby = game.phase === 'lobby';
    const isResultPhase = game.phase === 'gameover' || game.phase === 'result';
    const isVictory = f.state === 'victory' || (isResultPhase && !f.eliminated && f.state !== 'dead');
    const isLobbyPosing = isLobby && f.isPlayer && this.lobbyPoseTimer > 0;
    const isHeadCarry = !!(f.weapon && (f.weapon.type === 'bomb' || f.weapon.type === 'iceOrb'));
    const isDrinking = f.attackType === 'drink' || f.state === 'drink';

    // Brawlhalla Snappy 3-Phase Attack Curve:
    // Anticipation wind-up squash (0-20%) -> Explosive snappy extension + overshoot (20-46%) -> Crisp follow-through settle (46-100%)
    const easeSnap = (p) => {
      if (p < 0.20) return -(p / 0.20) * 0.34;
      if (p < 0.46) {
        const u = (p - 0.20) / 0.26;
        return 1.12 * (1 - Math.pow(1 - u, 3));
      }
      const u = (p - 0.46) / 0.54;
      return 1.12 * Math.cos(u * Math.PI * 0.5);
    };

    // Responsive Brawlhalla Squash & Stretch impulses on rig.sq (applied smoothly to root.scale!)
    if (!rig.sq) rig.sq = { y: 1.0, xz: 1.0 };
    const jumpedNow = (!f.onGround && rig.prevOnGround && (f.vy || 0) > 40)
      || (!f.onGround && typeof f.jumpsLeft === 'number' && f.jumpsLeft < (rig.prevJumpsLeft ?? 3));
    if (!rig.prevOnGround && f.onGround) {
      // Landing squash (0.78 Y / 1.18 XZ; harder 0.68 Y / 1.24 XZ on ground-pound or heavy fall)
      const heavyLand = rig.prevState === 'knocked' || f.attackType === 'airHeavy' || f.attackType === 'airGroundPound';
      rig.sq.y = heavyLand ? 0.68 : 0.78;
      rig.sq.xz = heavyLand ? 1.24 : 1.18;
      a.landSq = heavyLand ? 0.84 : 0.92;
    } else if (jumpedNow) {
      // Jump & Triple-Jump takeoff stretch (1.24 Y / 0.84 XZ)
      rig.sq.y = 1.24;
      rig.sq.xz = 0.84;
    } else if (f.flashTimer > 0.11 && rig.prevFlashTimer <= 0.11) {
      // Hit-recoil impact squash impulse
      rig.sq.y = 0.80;
      rig.sq.xz = 1.17;
    }
    const sqDamp = Math.min(1, dt * 13);
    rig.sq.y += (1.0 - rig.sq.y) * sqDamp;
    rig.sq.xz += (1.0 - rig.sq.xz) * sqDamp;
    a.landSq += (1.0 - a.landSq) * Math.min(1, dt * 12);

    // Default: Springy Fighting-Game Idle Bounce & Boxing Guard Sway!
    const idlePulse = Math.sin(t * 5.6);
    const sway = Math.sin(t * 2.8);
    let bob = idlePulse * 2.1 - 0.6;
    let bp = 0.06 + idlePulse * 0.03;
    let br = sway * 0.05;
    let by = -0.18 + sway * 0.14;
    let hp = -0.04;
    let hy = -by * 0.55;

    let lap = -0.52 + Math.sin(t * 5.6 + 0.5) * 0.10;
    let lar = 0.24;
    let lep = -1.32 + Math.sin(t * 5.6) * 0.12;
    let rap = -0.42 - Math.sin(t * 5.6 + 0.5) * 0.10;
    let rar = -0.24;
    let rep = -1.42 - Math.sin(t * 5.6) * 0.12;

    let llp = -0.22 + idlePulse * 0.05;
    let llr = 0.06;
    let lkp = 0.36 - idlePulse * 0.08;
    let rlp = 0.16 - idlePulse * 0.05;
    let rlr = -0.06;
    let rkp = 0.28 + idlePulse * 0.08;

    let immediatePitch = false;
    let immediateYaw = false;
    let lerpRate = 20;

    // ── PRIORITY 1: LOBBY SHOWCASE TAUNT / POSE ─────────────────────────────
    if (isLobbyPosing) {
      const p = 1 - this.lobbyPoseTimer / Math.max(0.01, this.lobbyPoseDur);
      const sw = easeSnap(p);
      if (this.lobbyPoseName === 'uppercut') {
        bob = Math.sin(p * Math.PI) * 14 - (p < 0.22 ? 5 : 0);
        bp = -0.34 * Math.max(0, sw);
        by = p * Math.PI * 2;
        immediateYaw = true;
        rap = -2.85 * Math.max(0, sw) - 0.35;
        rep = -0.25;
        lap = 0.45;
        lep = -1.1;
        rlp = -1.25 * Math.sin(p * Math.PI);
        rkp = 1.25 * Math.sin(p * Math.PI);
      } else if (this.lobbyPoseName === 'roundhouse') {
        bob = Math.sin(p * Math.PI) * 5;
        by = p * Math.PI * 2;
        immediateYaw = true;
        bp = -0.22 * Math.sin(p * Math.PI);
        br = -0.42 * Math.sin(p * Math.PI);
        const kickExt = Math.sin(p * Math.PI);
        rlp = -1.78 * kickExt;
        rlr = -0.38 * kickExt;
        rkp = p < 0.32 ? 1.35 : 0.06;
        llp = 0.12;
        lkp = 0.28;
        lap = -0.65; lep = -1.3;
        rap = 0.35; rep = -1.1;
      } else if (this.lobbyPoseName === 'victory') {
        const pump = Math.sin(p * Math.PI * 3) * 0.22;
        bob = Math.abs(Math.sin(p * Math.PI * 2)) * 4.5;
        bp = -0.10;
        by = 0.25;
        rap = -2.75; rar = -0.22; rep = -0.35 + pump;
        lap = -0.35; lar = 0.55; lep = -1.45;
        hp = -0.14;
      } else {
        // 'special' dramatic aura charge taunt
        const s = Math.sin(p * Math.PI);
        bob = -4.5 * s;
        bp = -0.22 * s;
        lap = -1.1 * s; lar = 0.85 * s; lep = -0.95;
        rap = -1.1 * s; rar = -0.85 * s; rep = -0.95;
        llp = -0.45 * s; lkp = 0.72 * s;
        rlp = -0.45 * s; rkp = 0.72 * s;
      }
      lerpRate = 26;
    }
    // ── PRIORITY 2: DEAD (DRAMATIC KO COLLAPSE!) ────────────────────────────
    else if (f.state === 'dead') {
      a.deadDrop = Math.min(1, a.deadDrop + dt * 4.6);
      const d = 1 - Math.pow(1 - a.deadDrop, 2.2);
      bob = -13.5 * d;
      bp = (Math.PI * 0.52) * d;
      br = 0.28 * d;
      by = 0.35 * d;
      lap = -0.45 * d; lar = 1.18 * d; lep = -0.35;
      rap = -0.25 * d; rar = -1.25 * d; rep = -0.42;
      llp = 0.28 * d; llr = 0.26 * d; lkp = 0.38;
      rlp = -0.18 * d; rlr = -0.32 * d; rkp = 0.52;
      hp = 0.32 * d;
      lerpRate = 18;
    }
    // ── PRIORITY 3: VICTORY (HEROIC FIST-PUMP FLEX!) ────────────────────────
    else if (isVictory) {
      a.deadDrop = 0;
      const pump = Math.sin(t * 7.5);
      bob = Math.abs(Math.sin(t * 4.2)) * 3.8;
      bp = -0.09;
      br = Math.sin(t * 3.2) * 0.06;
      by = 0.22;
      hp = -0.14 + Math.sin(t * 4.2) * 0.05;
      hy = -0.15;
      // Right fist pumps skyward heroically, left arm flexed strong at side!
      rap = -2.72 + pump * 0.16;
      rar = -0.26;
      rep = -0.42 + pump * 0.24;
      lap = -0.45;
      lar = 0.58;
      lep = -1.52;
      llp = -0.18; llr = 0.12; lkp = 0.25;
      rlp = 0.14; rlr = -0.12; rkp = 0.22;
      lerpRate = 16;
    }
    // ── PRIORITY 4: CHARGING SMASH ──────────────────────────────────────────
    else if (f.chargingSmash > 0.05) {
      const vib = Math.sin(t * 52) * 0.05 * f.chargingSmash;
      bob = -5.4 - f.chargingSmash * 2.0;
      bp = -0.26 + vib;
      by = -0.78 - f.chargingSmash * 0.25;
      hy = 0.65;
      rap = -2.15; rar = -0.45; rep = -1.15;
      lap = -1.05; lar = 0.35; lep = -1.35;
      llp = -0.68; lkp = 1.05;
      rlp = 0.32; rkp = 0.65;
      lerpRate = 24;
    }
    // ── PRIORITY 5: DODGE ROLL / CHASE DODGE / AIR SPOT-DODGE ───────────────
    else if (f.state === 'roll') {
      if (f.rollVariant === 'chase') {
        // Ultra-fast streamlined Mach-speed Chase Dodge streak!
        bob = -2.0;
        bp = 0.78;
        immediatePitch = true;
        by = 0; br = 0;
        lap = 0.95; lar = 0.32; lep = -0.35;
        rap = 0.95; rar = -0.32; rep = -0.35;
        llp = -0.52; lkp = 0.72;
        rlp = 0.86; rkp = 0.35;
        hp = -0.45;
        lerpRate = 34;
      } else if (f.rollVariant === 'spot') {
        // Crisp mid-air Gravity Cancel Spot-Dodge hover flash!
        bob = 0;
        bp = 0.14;
        by = Math.sin(t * 24) * 0.12;
        lap = -1.28; lar = -0.58; lep = -1.42;
        rap = -1.28; rar = 0.58; rep = -1.42;
        llp = -0.68; lkp = 1.25;
        rlp = -0.58; rkp = 1.25;
        hp = 0.08;
        lerpRate = 30;
      } else {
        const p = 1 - f.stateTimer / Math.max(0.05, f.rollDur || 0.30);
        bob = -4.5 + Math.sin(p * Math.PI) * 5.0;
        bp = p * Math.PI * 2;
        immediatePitch = true;
        by = 0; br = 0;
        lap = -1.25; lar = 0.12; lep = -1.55;
        rap = -1.25; rar = -0.12; rep = -1.55;
        llp = -1.35; lkp = 1.85;
        rlp = -1.35; rkp = 1.85;
        hp = 0.52;
        lerpRate = 32;
      }
    }
    // ── PRIORITY 6: KNOCKED (SPINNING AIRBORNE TUMBLE!) ─────────────────────
    else if (f.state === 'knocked') {
      bp = f.tumbleAngle || (t * 11);
      immediatePitch = true;
      br = Math.sin(t * 9) * 0.38;
      by = Math.cos(t * 7) * 0.28;
      lap = -0.85; lar = 1.05; lep = -0.45;
      rap = -0.85; rar = -1.05; rep = -0.45;
      llp = 0.55; llr = 0.24; lkp = 0.95;
      rlp = -0.65; rlr = -0.24; rkp = 0.72;
      hp = -0.35;
      lerpRate = 30;
    }
    // ── PRIORITY 7: HURT (IMPACT STAGGER RECOIL!) ───────────────────────────
    else if (f.state === 'hurt') {
      bob = -1.8;
      bp = -0.48;
      br = Math.sin(t * 36) * 0.12;
      by = 0;
      hp = -0.38;
      lap = -0.78; lar = 0.72; lep = -0.52;
      rap = -0.78; rar = -0.72; rep = -0.52;
      llp = -0.28; lkp = 0.55;
      rlp = 0.32; rkp = 0.48;
      lerpRate = 28;
    }
    // ── PRIORITY 8: GUARD (CROSSED FOREARMS X-BRACE!) ───────────────────────
    else if (f.state === 'guard') {
      bob = -4.2;
      bp = 0.18;
      by = 0;
      hp = 0.12;
      lap = -1.18; lar = -0.62; lep = -1.42;
      rap = -1.18; rar = 0.62; rep = -1.42;
      llp = -0.52; llr = 0.18; lkp = 0.86;
      rlp = -0.22; rlr = -0.18; rkp = 0.72;
      lerpRate = 26;
    }
    // ── PRIORITY 9: ATTACKS, COMBOS, GRABS, DRINK & SPECIALS ────────────────
    else if (f.state === 'attack' || f.state === 'special' || isDrinking) {
      const p = Math.max(0, Math.min(1, 1 - f.stateTimer / Math.max(0.01, f.attackDur || 0.35)));
      const sw = easeSnap(p);
      const at = f.attackType || (isDrinking ? 'drink' : 'light1');
      lerpRate = 28;

      if (at === 'drink') {
        // Tilt head back + bend elbow to raise green potion bottle to mouth with gulp bob!
        const gulp = Math.sin(p * Math.PI * 5) * 0.08;
        bob = 1.6 + Math.sin(p * Math.PI * 5) * 0.9;
        bp = -0.26;
        by = 0.16;
        hp = -0.52 + gulp;
        rap = -1.62 + gulp; rar = 0.36; rep = -1.55;
        lap = 0.22; lar = 0.44; lep = -1.18;
        llp = -0.12; lkp = 0.25;
        rlp = 0.14; rkp = 0.22;
      } else if (at === 'light1') {
        // Combo Hit 1: Crisp Snap Right Jab (elbow whips from chambered -> razor straight!)
        const ext = Math.max(0, sw);
        bob = -1.2;
        bp = 0.18 * ext;
        by = -0.68 * sw;
        hy = 0.48 * sw;
        rap = -1.68 * ext - 0.22;
        rar = -0.14;
        rep = -1.42 * (1 - ext) - 0.04;
        lap = -0.62; lar = 0.28; lep = -1.55;
        llp = -0.45 * ext; lkp = 0.58 * ext + 0.22;
        rlp = 0.42 * ext; rkp = 0.36;
      } else if (at === 'light2') {
        // Combo Hit 2: Explosive Torso-Twist Left Cross Punch!
        const ext = Math.max(0, sw);
        bob = -1.6;
        bp = 0.22 * ext;
        by = 0.78 * sw;
        hy = -0.55 * sw;
        lap = -1.78 * ext - 0.22;
        lar = 0.16;
        lep = -1.48 * (1 - ext) - 0.04;
        rap = 0.48 * ext; rar = -0.35; rep = -1.25;
        rlp = -0.52 * ext; rkp = 0.65 * ext + 0.22;
        llp = 0.48 * ext; lkp = 0.38;
      } else if (at === 'light3') {
        // Combo Hit 3: Spinning High Roundhouse Kick (hip drives high + knee snaps straight!)
        const peak = Math.sin(p * Math.PI);
        bob = 3.2 * peak;
        by = p * Math.PI * 2;
        immediateYaw = true;
        bp = -0.26 * peak;
        br = -0.48 * peak;
        rlp = -1.82 * peak;
        rlr = -0.42 * peak;
        // Chamber knee early, then whip shin razor-straight at peak impact!
        rkp = p < 0.28 ? 1.45 : (p < 0.68 ? 0.06 : 1.05);
        llp = 0.14; lkp = 0.34;
        lap = -0.75; lar = 0.55; lep = -1.35;
        rap = 0.38; rar = -0.65; rep = -1.05;
      } else if (at === 'light4') {
        // Combo Hit 4: Leaping Dragon Uppercut / Tornado Finisher!
        const peak = Math.sin(p * Math.PI);
        bob = (p < 0.18 ? -5.5 * (p / 0.18) : 14.5 * peak);
        by = p * Math.PI * 3.5;
        immediateYaw = true;
        bp = -0.32 * peak;
        rap = -2.92 * peak - 0.35; rar = -0.18; rep = -0.22;
        lap = 0.55 * peak; lar = 0.65; lep = -1.25;
        rlp = -1.35 * peak; rkp = 1.38 * peak;
        llp = 0.42 * peak; lkp = 0.22;
        hp = -0.28 * peak;
      } else if (at === 'sweep') {
        // Low Leg-Sweep Crouch!
        const peak = Math.sin(p * Math.PI);
        bob = -9.6 * peak;
        bp = 0.46 * peak;
        by = p * Math.PI * 2;
        immediateYaw = true;
        rlp = -1.55 * peak; rlr = -0.55 * peak; rkp = 0.08;
        llp = -0.85 * peak; lkp = 1.65 * peak;
        lap = -0.95 * peak; lar = 0.72; lep = -0.35;
        rap = -0.65 * peak; rar = -0.85; rep = -0.45;
      } else if (at === 'launcher') {
        // Deep coiled dip -> Rising Dragon Uppercut Launcher!
        const ext = Math.max(0, sw);
        bob = p < 0.22 ? -6.5 * (p / 0.22) : 8.5 * ext;
        bp = -0.44 * sw;
        by = -0.65 * sw;
        rap = -2.95 * ext - 0.2; rar = -0.12; rep = -0.28 * (1 - ext) - 0.15;
        lap = 0.52 * ext; lar = 0.48; lep = -1.35;
        rlp = -1.18 * ext; rkp = 1.25 * ext;
        llp = 0.35 * ext; lkp = 0.18;
        hp = -0.34 * ext;
      } else if (at === 'grab') {
        // Two-Hand Clinch Grab Lunge!
        const reach = Math.sin(p * Math.PI);
        bob = -2.2 * reach;
        bp = 0.36 * reach;
        lap = -1.52 * reach - 0.25; lar = -0.22 * reach; lep = -0.45;
        rap = -1.52 * reach - 0.25; rar = 0.22 * reach; rep = -0.45;
        llp = -0.48 * reach; lkp = 0.65;
        rlp = 0.38 * reach; rkp = 0.45;
      } else if (at === 'suplex') {
        // Two-Hand Grab + Dramatic Overhead Suplex Arch & Slam!
        if (p < 0.35) {
          const sp = p / 0.35;
          bob = -4.5 * sp;
          bp = 0.42 * sp;
          lap = -1.45; lar = -0.25; lep = -0.85;
          rap = -1.45; rar = 0.25; rep = -0.85;
        } else if (p < 0.72) {
          const sp = (p - 0.35) / 0.37;
          bob = 7.5 * Math.sin(sp * Math.PI);
          bp = 0.42 - sp * 1.95; // Dramatic backward bridge arch overhead!
          lap = -2.85; lar = -0.15; lep = -0.35;
          rap = -2.85; rar = 0.15; rep = -0.35;
          llp = -0.55; lkp = 0.75;
          rlp = -0.55; rkp = 0.75;
        } else {
          const sp = (p - 0.72) / 0.28;
          bob = -5.5 * (1 - sp);
          bp = -1.53 * (1 - sp) + 0.3 * sp;
          lap = -2.1; lep = -0.6;
          rap = -2.1; rep = -0.6;
        }
        immediatePitch = true;
      } else if (at === 'throw') {
        const ext = Math.max(0, sw);
        bp = 0.28 * ext;
        by = -0.82 * sw;
        rap = -2.25 * sw - 0.2; rar = -0.22; rep = -0.25 * (1 - ext);
        lap = 0.45 * ext; lep = -1.1;
      } else if (at === 'pistol' || at === 'rocket') {
        const recoil = Math.sin(p * Math.PI);
        bp = -0.14 * recoil - (at === 'rocket' ? 0.08 * recoil : 0);
        by = -0.35;
        hy = 0.32;
        rap = -1.58 - recoil * (at === 'rocket' ? 0.45 : 0.35); rar = -0.06; rep = -0.08;
        lap = -0.75; lar = 0.35; lep = -1.35;
      } else if (at === 'shieldThrow') {
        const ext = Math.max(0, sw);
        bob = -1.8 * ext;
        bp = 0.16 * ext;
        by = -1.35 + p * 2.85;
        rap = -1.52; rar = -1.05 + p * 2.15; rep = -0.12;
        lap = -0.65; lar = 0.55; lep = -1.25;
      } else if (['heavy', 'batLight', 'batHeavy', 'hammerLight', 'hammerHeavy', 'mjolnirLight', 'mjolnirHeavy', 'chargeSmash', 'counter'].includes(at)) {
        const ext = Math.max(0, sw);
        const isBat = at === 'batLight' || at === 'batHeavy';
        const isHammer = at === 'hammerLight' || at === 'hammerHeavy' || at === 'mjolnirLight' || at === 'mjolnirHeavy';
        if (isBat) {
          // Baseball Homerun Full-Torso Horizontal Swing!
          bob = -2.5 * ext;
          bp = 0.22 * ext;
          by = -1.35 + p * 2.75;
          rap = -1.45; rar = -0.78 + p * 1.45; rep = -0.15;
          lap = -1.25; lar = 0.55; lep = -0.95;
        } else if (isHammer) {
          // Giant Hammer / Mjolnir Overhead Two-Hand Earth-Slam!
          const lift = p < 0.30 ? -(p / 0.30) : Math.sin(((p - 0.30) / 0.70) * Math.PI);
          bob = p < 0.30 ? 4.2 : -6.5 * Math.max(0, lift);
          bp = p < 0.30 ? -0.42 : 0.68 * Math.max(0, lift);
          rap = p < 0.30 ? -3.1 : -1.15; rep = p < 0.30 ? -0.55 : -0.12;
          lap = p < 0.30 ? -2.85 : -1.05; lep = -0.45;
          llp = -0.55; lkp = 0.85;
          rlp = 0.35; rkp = 0.55;
        } else {
          // Heavy / Charge Smash / Counter Haymaker!
          bob = -3.2 * ext;
          bp = 0.44 * sw;
          by = -0.95 * sw;
          rap = -2.45 * sw - 0.2; rar = -0.28; rep = -0.12;
          lap = -1.55 * ext; lar = 0.45; lep = -0.95;
          llp = -0.58 * ext; lkp = 0.78;
          rlp = 0.52 * ext; rkp = 0.42;
        }
      } else if (at === 'dashLight') {
        bp = 0.62;
        by = -0.55;
        rap = -1.72; rar = -0.14; rep = -0.06;
        lap = 0.82; lar = 0.36; lep = -0.85;
        llp = -0.62; lkp = 0.58;
        rlp = 0.72; rkp = 0.78;
      } else if (at === 'dashHeavy') {
        // Low Sliding Kick!
        bob = -8.2;
        bp = -0.62;
        rlp = -1.72; rkp = 0.06;
        llp = 0.45; lkp = 1.48;
        lap = 0.55; lar = 0.65; lep = -0.35;
        rap = -0.55; rar = -0.65; rep = -0.95;
      } else if (at === 'airLight1') {
        // Classic Flying Jump-Kick!
        bp = -0.32;
        rlp = -1.68; rkp = 0.06;
        llp = 0.38; lkp = 1.55;
        lap = -0.75; lar = 0.58; lep = -1.25;
        rap = 0.45; rar = -0.65; rep = -1.05;
      } else if (at === 'airLight2') {
        // Spinning Double Air-Kick!
        by = p * Math.PI * 2;
        immediateYaw = true;
        bp = -0.22;
        rlp = -1.72; rkp = 0.08;
        llp = 0.65; lkp = 1.25;
        lap = -0.55; lar = 0.85; lep = -0.85;
        rap = -0.55; rar = -0.85; rep = -0.85;
      } else if (at === 'airHeavy') {
        // METEOR DIVE SLAM!
        bp = 0.86;
        bob = -2.0;
        lap = -2.42; lar = -0.18; lep = -0.35;
        rap = -2.42; rar = 0.18; rep = -0.35;
        llp = -0.85; lkp = 1.48;
        rlp = -0.75; rkp = 1.48;
      } else if (at === 'special_blaze') {
        by = p * Math.PI * 6;
        immediateYaw = true;
        bp = 0.18;
        lap = -0.65; lar = 1.38; lep = -0.25;
        rap = -0.65; rar = -1.38; rep = -0.25;
        llp = -0.45; lkp = 0.88;
        rlp = 0.35; rkp = 0.88;
      } else if (at === 'special_katana') {
        // Thunder Iaido Dash Draw-Slash!
        bp = 0.54;
        by = -1.1 + p * 2.4;
        rap = -1.85; rar = -1.1 + p * 2.1; rep = -0.08;
        lap = 0.65; lar = 0.55; lep = -0.95;
        llp = -0.72; lkp = 0.88;
        rlp = 0.68; rkp = 0.45;
      } else if (at === 'special_cannon') {
        const kick = Math.sin(p * Math.PI);
        bp = -0.24 * kick;
        by = -0.45;
        rap = -1.58 - kick * 0.25; rar = -0.05; rep = -0.04;
        lap = -1.15; lar = 0.48; lep = -1.25;
        llp = -0.55; lkp = 0.78;
        rlp = 0.48; rkp = 0.42;
      } else if (at === 'special_wings') {
        by = p * Math.PI * 4.5;
        immediateYaw = true;
        bp = -0.22;
        lap = -2.45; lar = 0.65; lep = -0.35;
        rap = -2.45; rar = -0.65; rep = -0.35;
        llp = -1.05; lkp = 1.25;
        rlp = 0.42; rkp = 0.35;
      } else if (at === 'special_frost') {
        // Cross-claw windup -> Explosive Glacier Slash!
        if (p < 0.32) {
          const cp = p / 0.32;
          bob = -4.2 * cp;
          bp = -0.22 * cp;
          lap = -1.45; lar = -0.65; lep = -1.25;
          rap = -1.45; rar = 0.65; rep = -1.25;
        } else {
          const sp = (p - 0.32) / 0.68;
          const burst = Math.sin(sp * Math.PI);
          bob = -3.0 * burst;
          bp = 0.45 * burst;
          lap = -1.55; lar = 1.15 * burst; lep = -0.15;
          rap = -1.55; rar = -1.15 * burst; rep = -0.15;
          llp = -0.55; lkp = 0.85;
          rlp = 0.45; rkp = 0.52;
        }
      } else if (at === 'special_giant') {
        // Giant Titan Leap -> Two-Fist Earthquake Ground Pound!
        if (p < 0.34) {
          const lp = p / 0.34;
          bob = 11.5 * Math.sin(lp * Math.PI * 0.5);
          bp = -0.38 * lp;
          lap = -2.95 * lp; lar = 0.25; lep = -0.45;
          rap = -2.95 * lp; rar = -0.25; rep = -0.45;
          llp = -0.65 * lp; lkp = 1.15 * lp;
          rlp = -0.65 * lp; rkp = 1.15 * lp;
        } else {
          const sp = Math.min(1, (p - 0.34) / 0.32);
          bob = -8.5 * sp;
          bp = 0.78 * sp;
          lap = -1.35; lar = 0.15; lep = -0.12;
          rap = -1.35; rar = -0.15; rep = -0.12;
          llp = -0.78; lkp = 1.25;
          rlp = -0.45; rkp = 1.05;
        }
      } else if (at === 'special_shadow') {
        // Shinobi Hand-Seal -> Phantom Teleport Spin Slash!
        if (p < 0.28) {
          bob = -5.5;
          bp = 0.32;
          lap = -1.15; lar = -0.48; lep = -1.45;
          rap = -1.15; rar = 0.48; rep = -1.45;
        } else {
          const sp = (p - 0.28) / 0.72;
          by = sp * Math.PI * 4;
          immediateYaw = true;
          bp = 0.46;
          rap = -1.68; rar = -0.95; rep = -0.15;
          lap = 0.75; lar = 0.85; lep = -0.45;
        }
      } else if (at === 'special_dragon') {
        // Iconic Two-Hand Dragon Kamehameha Charge -> Explosive Beam Thrust!
        if (p < 0.30) {
          const cp = p / 0.30;
          bob = -4.6 * cp;
          bp = 0.16 * cp;
          by = -0.92 * cp;
          hy = 0.78 * cp;
          rap = -0.55; rar = 0.32; rep = -1.45;
          lap = -0.95; lar = -0.48; lep = -1.35;
          llp = -0.62; lkp = 0.95;
          rlp = 0.35; rkp = 0.65;
        } else {
          const vib = Math.sin(t * 58) * 0.04;
          bob = -3.8;
          bp = 0.22 + vib;
          by = 0;
          hy = 0;
          lap = -1.58 + vib; lar = -0.24; lep = -0.12;
          rap = -1.58 - vib; rar = 0.24; rep = -0.12;
          llp = -0.58; lkp = 0.82;
          rlp = 0.55; rkp = 0.48;
        }
      } else if (at === 'special_chidori') {
        // Storm Chidori: Low high-speed piercing lightning thrust!
        const vib = Math.sin(t * 68) * 0.05;
        bob = -4.5;
        bp = 0.66 + vib;
        by = -0.58;
        hy = 0.48;
        rap = -1.78; rar = -0.08; rep = -0.05;
        lap = 0.95; lar = 0.45; lep = -0.65;
        llp = -0.78; lkp = 0.82;
        rlp = 0.82; rkp = 0.72;
      } else if (at === 'special_rasengan') {
        // Spiral Sphere: Low dash driving rotating chakra palm forward -> detonation thrust!
        const det = f.rasenganDetonated ? 1 : 0;
        bob = det ? -2.2 : -4.8;
        bp = det ? 0.36 : 0.56;
        by = det ? -0.78 : -0.42;
        hy = det ? 0.52 : 0.34;
        rap = det ? -1.85 : -1.48; rar = -0.12; rep = det ? -0.05 : -0.62;
        lap = 0.65; lar = 0.52; lep = -0.95;
        llp = -0.68; lkp = 0.86;
        rlp = 0.65; rkp = 0.55;
      } else if (at === 'special_bunshin') {
        // Shadow Clones: Iconic ninja crossed-hand summon seal stance!
        const pop = Math.sin(p * Math.PI);
        bob = -4.2 * pop;
        bp = 0.14 * pop;
        lap = -1.35; lar = -0.58; lep = -1.52;
        rap = -1.35; rar = 0.58; rep = -1.52;
        llp = -0.48 * pop; lkp = 0.82 * pop;
        rlp = 0.38 * pop; rkp = 0.68 * pop;
      } else if (at === 'special_repulsor') {
        // Arc Repulsor: Hovering armor jet stance firing Uni-Beam + shoulder micro-missiles!
        const vib = Math.sin(t * 54) * 0.04;
        bob = 3.2;
        bp = -0.22 + vib;
        lap = -1.52; lar = 0.42; lep = -0.14;
        rap = -1.52; rar = -0.42; rep = -0.14;
        llp = 0.22; lkp = 0.35;
        rlp = 0.32; rkp = 0.48;
      } else if (at === 'special_batarang') {
        // Night Wingarang: Wide athletic crescent-fan sling!
        const ext = Math.max(0, sw);
        bob = -2.4 * ext;
        bp = 0.22 * ext;
        by = -1.25 + p * 2.5;
        rap = -1.55; rar = -1.15 + p * 2.3; rep = -0.15;
        lap = -0.85; lar = 0.72; lep = -1.1;
      } else if (at === 'special_heatvision') {
        // Solar Heat Vision: Heroic levitation sweeping twin crimson eye-lasers across arc!
        const sweepYaw = -0.425 + Math.min(1, p * 1.12) * 0.85;
        bob = 4.5;
        bp = -0.18;
        hy = sweepYaw;
        hp = 0.08;
        lap = 0.45; lar = 0.58; lep = -0.52;
        rap = 0.45; rar = -0.58; rep = -0.52;
        llp = 0.25; lkp = 0.32;
        rlp = 0.35; rkp = 0.48;
      } else if (at === 'dlight') {
        // Snappy Brawlhalla DLight Low Sweep Launcher!
        const peak = Math.sin(p * Math.PI);
        bob = -8.5 * peak;
        bp = 0.38 * peak;
        by = p * Math.PI * 1.85;
        immediateYaw = true;
        rlp = -1.78 * peak; rlr = -0.52 * peak; rkp = 0.08;
        llp = -0.82 * peak; lkp = 1.55 * peak;
        lap = -0.95; lar = 0.72; lep = -0.35;
        rap = -0.65; rar = -0.85; rep = -0.45;
      } else if (at === 'slight') {
        // Advancing SLight Lunge Starter!
        const ext = Math.max(0, sw);
        bob = -2.2 * ext;
        bp = 0.42 * ext;
        by = -0.78 * sw;
        hy = 0.55 * sw;
        rap = -1.92 * ext - 0.18; rar = -0.15; rep = -0.06;
        lap = 0.72 * ext; lar = 0.35; lep = -0.85;
        llp = -0.58 * ext; lkp = 0.72;
        rlp = 0.65 * ext; rkp = 0.45;
      } else if (at === 'nair') {
        // 360° Upward Juggle Kick (NAir)!
        const peak = Math.sin(p * Math.PI);
        by = p * Math.PI * 2.5;
        immediateYaw = true;
        bp = -0.32 * peak;
        rlp = -1.72 * peak; rkp = 0.12;
        llp = -1.15 * peak; lkp = 1.1;
        lap = -1.35; lar = 0.85; lep = -0.45;
        rap = -1.35; rar = -0.85; rep = -0.45;
      } else if (at === 'sair') {
        // Strong Horizontal Kill Kick (SAir)!
        const ext = Math.max(0, sw);
        bp = -0.34 * ext;
        br = -0.36 * ext;
        rlp = -1.85 * ext; rkp = 0.05;
        llp = 0.45 * ext; lkp = 1.48;
        lap = -0.78; lar = 0.65; lep = -1.15;
        rap = 0.52; rar = -0.68; rep = -0.95;
      } else if (at === 'dair') {
        // Angled Downward Meteor Spike (DAir)!
        const ext = Math.max(0, sw);
        bp = 0.58 * ext;
        rlp = 0.88 * ext; rkp = 0.08;
        llp = -0.72; lkp = 1.42;
        lap = -1.45; lar = 0.58; lep = -0.65;
        rap = -1.45; rar = -0.58; rep = -0.65;
      } else if (at === 'airRecovery') {
        // Soaring Spinning Cyan-Gold Uppercut Lift (Recovery)!
        by = p * Math.PI * 4.5;
        immediateYaw = true;
        bp = -0.26;
        rap = -2.95; rar = -0.18; rep = -0.16;
        lap = 0.52; lar = 0.68; lep = -1.15;
        rlp = -1.25; rkp = 1.38;
        llp = 0.45; lkp = 0.35;
        hp = -0.28;
      } else if (at === 'airGroundPound') {
        // High-Speed Downward Meteor Dive Spike (Ground Pound)!
        bp = 0.94;
        bob = -2.5;
        lap = -2.55; lar = -0.16; lep = -0.25;
        rap = -2.55; rar = 0.16; rep = -0.25;
        llp = -0.92; lkp = 1.55;
        rlp = -0.82; rkp = 1.55;
      } else if (at === 'special_scythe') {
        // Soul Scythe: Wide sweeping spectral crescent reap & hook!
        const ext = Math.max(0, sw);
        bob = -3.0 * ext;
        bp = 0.38 * ext;
        by = -1.65 + p * 3.6;
        immediateYaw = true;
        rap = -1.72; rar = -1.25 + p * 2.55; rep = -0.10;
        lap = -0.85; lar = 0.72; lep = -1.05;
        llp = -0.55 * ext; lkp = 0.78;
        rlp = 0.58 * ext; rkp = 0.42;
      } else if (at === 'special_boots') {
        // Battle Boots: Rapid 4-hit spinning hurricane kick flurry -> meteor uppercut!
        const isFin = p >= 0.75;
        by = p * Math.PI * 6.5;
        immediateYaw = true;
        bp = isFin ? -0.38 : 0.24;
        br = isFin ? 0 : Math.sin(p * Math.PI * 8) * 0.35;
        rlp = isFin ? -1.95 : -1.72 * Math.abs(Math.sin(p * Math.PI * 4));
        rkp = 0.08;
        llp = isFin ? 0.45 : -1.65 * Math.abs(Math.cos(p * Math.PI * 4));
        lkp = isFin ? 0.85 : 0.14;
        lap = -1.1; lar = 0.78; lep = -0.75;
        rap = -1.1; rar = -0.78; rep = -0.75;
      } else {
        // Generic clean martial strike fallback
        const ext = Math.max(0, sw);
        rap = -1.72 * ext - 0.15;
        rep = -1.2 * (1 - ext) - 0.08;
        by = -0.55 * sw;
      }
    }
    // ── PRIORITY 10: AIRBORNE (JUMP / FALL) ─────────────────────────────────
    else if (!f.onGround) {
      const rising = (f.vy || 0) > 35;
      bob = 1.2;
      bp = rising ? -0.12 : 0.16;
      by = 0;
      lap = rising ? -1.45 : -0.95; lar = 0.55; lep = -0.75;
      rap = rising ? -1.45 : -0.95; rar = -0.55; rep = -0.75;
      llp = rising ? -0.92 : -0.45; lkp = rising ? 1.35 : 0.85;
      rlp = rising ? 0.38 : 0.25; rkp = rising ? 0.62 : 0.55;
      lerpRate = 18;
    }
    // ── PRIORITY 11: LEAN-FORWARD ANIME SPRINT & ATHLETIC RUN ───────────────
    else if (f.state === 'move' || f.state === 'dash') {
      a.deadDrop = 0;
      const isDash = f.state === 'dash';
      const spd = isDash ? 17.5 : 11.8;
      const stride = isDash ? 1.18 : 0.74;
      const ph = t * spd;
      const s = Math.sin(ph);
      const c = Math.cos(ph);

      bob = Math.abs(s) * (isDash ? 4.8 : 3.2) - (isDash ? 2.2 : 0.8);
      bp = isDash ? 0.48 : 0.18;
      br = s * (isDash ? 0.11 : 0.05);
      by = -s * (isDash ? 0.28 : 0.16); // Subtle athletic torso counter-twist!
      hp = isDash ? -0.34 : -0.10;
      hy = -by * 0.6;

      // Dynamic elbow-pumping arms!
      lap = s * (isDash ? 1.05 : 0.68) - (isDash ? 0.15 : 0.25);
      rap = -s * (isDash ? 1.05 : 0.68) - (isDash ? 0.15 : 0.25);
      lar = isDash ? 0.26 : 0.20;
      rar = isDash ? -0.26 : -0.20;
      lep = isDash ? (-1.55 + Math.max(0, -s) * 0.45) : (-1.15 + Math.max(0, -s) * 0.35);
      rep = isDash ? (-1.55 + Math.max(0, s) * 0.45) : (-1.15 + Math.max(0, s) * 0.35);

      // Authentic knee flexion cycle (knee folds high on recovery swing, snaps near-straight on drive!)
      llp = -s * stride;
      rlp = s * stride;
      lkp = Math.max(0.10, (isDash ? 0.78 : 0.52) + c * (isDash ? 0.75 : 0.46));
      rkp = Math.max(0.10, (isDash ? 0.78 : 0.52) - c * (isDash ? 0.75 : 0.46));
      lerpRate = 22;
    } else {
      a.deadDrop = 0;
    }

    // Override arms upward cleanly when carrying Bomb or Ice Orb overhead!
    if (isHeadCarry && f.state !== 'dead' && f.state !== 'knocked' && f.state !== 'roll') {
      lap = -2.85; lar = -0.18; lep = -0.38;
      rap = -2.85; rar = 0.18; rep = -0.38;
    }

    // Smooth spring-damped joint interpolation
    const k = Math.min(1, dt * lerpRate);
    const lerp = (cur, target) => cur + (target - cur) * k;

    a.bob = lerp(a.bob, bob);
    a.bp  = immediatePitch ? bp : lerp(a.bp, bp);
    a.br  = lerp(a.br, br);
    a.by  = immediateYaw ? by : lerp(a.by, by);
    a.hp  = lerp(a.hp, hp);
    a.hy  = lerp(a.hy, hy);

    a.lap = lerp(a.lap, lap); a.lar = lerp(a.lar, lar); a.lep = lerp(a.lep, lep);
    a.rap = lerp(a.rap, rap); a.rar = lerp(a.rar, rar); a.rep = lerp(a.rep, rep);
    a.llp = lerp(a.llp, llp); a.llr = lerp(a.llr, llr); a.lkp = lerp(a.lkp, lkp);
    a.rlp = lerp(a.rlp, rlp); a.rlr = lerp(a.rlr, rlr); a.rkp = lerp(a.rkp, rkp);

    // Apply Transform + Brawlhalla Responsive Squash & Stretch on root.scale!
    let atkSqY = 1.0, atkSqXZ = 1.0;
    if ((f.state === 'attack' || f.state === 'special') && !isDrinking) {
      const pAtk = Math.max(0, Math.min(1, 1 - f.stateTimer / Math.max(0.01, f.attackDur || 0.35)));
      if (pAtk < 0.20) {
        // Anticipation wind-up squash
        const u = pAtk / 0.20;
        atkSqY = 1.0 - 0.11 * u;
        atkSqXZ = 1.0 + 0.08 * u;
      } else if (pAtk < 0.46) {
        // Explosive snappy extension stretch
        const u = Math.sin(((pAtk - 0.20) / 0.26) * Math.PI);
        atkSqY = 1.0 + 0.13 * u;
        atkSqXZ = 1.0 - 0.08 * u;
      }
    } else if (f.state === 'dash' || (f.state === 'roll' && f.rollVariant === 'chase')) {
      atkSqY = 0.94;
      atkSqXZ = 1.07;
    }

    const rootSqY = rig.sq.y * atkSqY;
    const rootSqXZ = rig.sq.xz * atkSqXZ;
    const facingYaw = (isLobby && f.isPlayer && this.lobbyYawOverride) ? this.lobbyYaw : f.facing;

    // Hitstop micro-vibration when frozen on impact!
    let vibX = 0, vibZ = 0;
    if ((game.hitstop || 0) > 0 && (f.flashTimer > 0 || f.state === 'hurt' || f.state === 'knocked')) {
      const vibT = performance.now() * 0.095;
      vibX = Math.sin(vibT) * 2.6;
      vibZ = Math.cos(vibT * 1.37) * 2.6;
    }
    rig.root.position.set(f.x + vibX, f.y, f.z + vibZ);
    rig.root.scale.set(rootSqXZ, rootSqY, rootSqXZ);
    rig.body.position.y = 20 + a.bob;
    rig.body.rotation.set(a.bp, facingYaw + a.by, a.br, 'YXZ');
    rig.body.scale.set(1 / Math.sqrt(Math.max(0.65, a.landSq)), a.landSq, 1 / Math.sqrt(Math.max(0.65, a.landSq)));

    // Opsi 2 Custom GLB Skin Support: orient custom model & advance AnimationMixer clips!
    if (rig.customModel) {
      rig.customModel.rotation.set(a.bp * 0.35, facingYaw + a.by, a.br * 0.35, 'YXZ');
      if (rig.mixer && rig.customActions) {
        let desired = rig.customActions.idle;
        if (isVictory || (isLobbyPosing && this.lobbyPoseName === 'victory')) desired = rig.customActions.victory;
        else if (f.state === 'hurt' || f.state === 'knocked' || f.state === 'dead') desired = rig.customActions.hurt;
        else if (f.state === 'attack' || f.state === 'special' || isLobbyPosing) desired = rig.customActions.attack;
        else if (!f.onGround) desired = rig.customActions.jump;
        else if (f.state === 'move' || f.state === 'dash' || f.state === 'roll') desired = rig.customActions.move;

        if (desired && desired !== rig.activeCustomAction) {
          desired.reset().fadeIn(0.14).play();
          if (rig.activeCustomAction) rig.activeCustomAction.fadeOut(0.14);
          rig.activeCustomAction = desired;
        }
        rig.mixer.update(dt);
      }
    }

    // REAL skinned fighter: AnimationMixer driven by the fighter's existing state machine
    if (rig.skinned) {
      this._animateSkinnedFighter(rig, f, dt, {
        facingYaw,
        isVictory,
        isLobbyPosing,
        lobbyPoseName: this.lobbyPoseName,
        lobbyProgress: isLobbyPosing ? 1 - this.lobbyPoseTimer / Math.max(0.01, this.lobbyPoseDur) : 0
      });
      // Head look comes from the skinned `head` bone; keep the mounted modular headGroup rigid
      rig.headGroup.rotation.set(0, 0, 0);
    } else {
      rig.headGroup.rotation.set(a.hp, a.hy, 0, 'YXZ');
    }

    rig.lArm.rotation.set(a.lap, 0, a.lar);
    rig.lElbow.rotation.x = a.lep;
    rig.rArm.rotation.set(a.rap, 0, a.rar);
    rig.rElbow.rotation.x = a.rep;

    rig.lLeg.rotation.set(a.llp, 0, a.llr);
    rig.lKnee.rotation.x = a.lkp;
    rig.rLeg.rotation.set(a.rlp, 0, a.rlr);
    rig.rKnee.rotation.x = a.rkp;

    // ── DYNAMIC FACIAL EXPRESSIONS (normal / blink / shout / hurt / victory) ─
    rig.blinkTimer -= dt;
    if (rig.blinkTimer <= 0) {
      rig.blinkActive = 0.14;
      rig.blinkTimer = 2.8 + Math.random() * 1.6;
    }
    if (rig.blinkActive > 0) rig.blinkActive -= dt;

    let expr = 'normal';
    if (f.state === 'hurt' || f.state === 'knocked' || f.state === 'dead') {
      expr = 'hurt';
    } else if (isVictory || (isLobbyPosing && this.lobbyPoseName === 'victory')) {
      expr = 'victory';
    } else if (((f.state === 'attack' || f.state === 'special') && !isDrinking) || f.chargingSmash > 0.1 || isLobbyPosing) {
      expr = 'shout';
    } else if (rig.blinkActive > 0 && !isDrinking) {
      expr = 'blink';
    }
    if (rig.faceMat.map !== rig.faces[expr]) {
      rig.faceMat.map = rig.faces[expr];
      rig.faceMat.needsUpdate = true;
    }

    // ── SECONDARY ACCESSORY & CLOTH PHYSICS ──────────────────────────────────
    if (rig.ribbonSegments && rig.ribbonSegments.length) {
      const waveSpd = (f.state === 'dash' || !f.onGround) ? 18 : 11;
      for (const seg of rig.ribbonSegments) {
        seg.mesh.rotation.x = seg.baseX + Math.sin(t * waveSpd + seg.phase) * seg.amp;
        seg.mesh.rotation.z = Math.cos(t * (waveSpd * 0.7) + seg.phase) * (seg.amp * 0.45);
      }
    } else if (rig.ribbon) {
      rig.ribbon.rotation.x = Math.sin(t * 12) * 0.35;
    }

    if (rig.wingsL && rig.wingsR) {
      const flapSpd = (!f.onGround || f.state === 'special') ? 19 : 10;
      const flapAmp = (!f.onGround || f.state === 'special') ? 0.48 : 0.28;
      const fl = Math.sin(t * flapSpd) * flapAmp;
      rig.wingsL.rotation.y = -0.34 + fl;
      rig.wingsR.rotation.y = 0.34 - fl;
      rig.wingsL.rotation.z = fl * 0.22;
      rig.wingsR.rotation.z = -fl * 0.22;
    }

    if (rig.valkyrieWings) {
      const sc = rig.parts?.sc || { w: 1, h: 1, d: 1 };
      const vSpd = (!f.onGround || f.state === 'special' || isVictory) ? 10 : 4.2;
      const vPulse = Math.sin(t * vSpd);
      rig.valkyrieWings.rotation.x = 0.08 + vPulse * 0.09;
      rig.valkyrieWings.scale.set(sc.w * (1 + vPulse * 0.045), sc.h, sc.d);
    }

    if (rig.cape) {
      const moveBoost = (f.state === 'dash' || !f.onGround) ? 0.45 : (f.state === 'move' ? 0.24 : 0.08);
      rig.cape.rotation.x = moveBoost + Math.sin(t * 11) * 0.14;
    }

    if (rig.shadowCloak) {
      const cloakBoost = (f.state === 'dash' || !f.onGround || f.state === 'special') ? 0.52 : (f.state === 'move' ? 0.26 : 0.08);
      rig.shadowCloak.rotation.x = cloakBoost + Math.sin(t * 12.5) * 0.15;
    }

    if (rig.dragonSpirit) {
      const ds = rig.dragonSpirit;
      const bp0 = ds.userData.basePos;
      const excited = (f.state === 'attack' || f.state === 'special' || f.chargingSmash > 0.1 || isLobbyPosing);
      const orbitSpd = excited ? 7.5 : 2.6;
      ds.position.set(
        bp0.x + Math.cos(t * 2.1) * 2.6,
        bp0.y + Math.sin(t * 3.4) * 3.2,
        bp0.z + Math.sin(t * 2.1) * 2.4
      );
      ds.userData.orbitA.rotation.z += dt * orbitSpd;
      ds.userData.orbitA.rotation.y += dt * (orbitSpd * 0.55);
      ds.userData.orbitB.rotation.x -= dt * (orbitSpd * 0.85);
      const pulse = (excited ? 1.24 : 1.0) + Math.sin(t * 10) * 0.08;
      ds.scale.setScalar(pulse);
    }

    if (rig.frostRings && rig.frostRings.length) {
      for (let i = 0; i < rig.frostRings.length; i++) {
        rig.frostRings[i].rotation.z = t * (i === 0 ? 4.5 : -4.5);
      }
    }

    if (rig.aura) {
      rig.aura.rotation.y = game.time * 2.6;
      const ap = 1 + Math.sin(game.time * 12) * 0.07;
      rig.aura.scale.set(ap, 1 + Math.sin(game.time * 9) * 0.1, ap);
    }

    if (rig.bunshinAura) {
      rig.bunshinAura.rotation.y = game.time * 2.8;
      const bpPulse = 1 + Math.sin(game.time * 10) * 0.07;
      rig.bunshinAura.scale.set(bpPulse, 1, bpPulse);
    }

    if (rig.chidoriOrb) {
      const chActive = f.attackType === 'special_chidori';
      rig.chidoriOrb.rotation.z += dt * (chActive ? 28 : 11);
      rig.chidoriOrb.rotation.x += dt * (chActive ? 22 : 7);
      const cs = (chActive ? 1.85 : 1.0) + Math.sin(t * 44) * (chActive ? 0.28 : 0.12);
      rig.chidoriOrb.scale.setScalar(cs);
    }

    if (rig.rasenganPalm) {
      const rsActive = f.attackType === 'special_rasengan' && !f.rasenganDetonated;
      const rSpd = rsActive ? 26 : 10;
      if (rig.rasenganPalm.userData?.ring1) rig.rasenganPalm.userData.ring1.rotation.z += dt * rSpd;
      if (rig.rasenganPalm.userData?.ring2) rig.rasenganPalm.userData.ring2.rotation.y -= dt * rSpd * 1.15;
      rig.rasenganPalm.rotation.y += dt * (rsActive ? 18 : 6);
      const rsScale = rsActive ? (2.2 + Math.sin(t * 36) * 0.18) : (1.0 + Math.sin(t * 10) * 0.08);
      rig.rasenganPalm.scale.setScalar(rsScale);
    }

    if (rig.heatvisionEyes) {
      const hvActive = f.attackType === 'special_heatvision';
      const hs = hvActive ? (1.35 + Math.sin(t * 48) * 0.16) : 1.0;
      rig.heatvisionEyes.scale.set(1, hs, hs);
    }

    if (rig.accScythe && rig.accScythe.userData?.soulGem) {
      const scActive = f.attackType === 'special_scythe' || f.state === 'attack';
      rig.accScythe.userData.soulGem.rotation.y += dt * (scActive ? 14 : 4.5);
      const gs = (scActive ? 1.45 : 1.0) + Math.sin(t * 14) * 0.12;
      rig.accScythe.userData.soulGem.scale.setScalar(gs);
    }

    if (rig.bootsJets && rig.bootsJets.length) {
      const boost = (f.attackType === 'special_boots' || f.state === 'dash' || !f.onGround || (f.state === 'roll' && f.rollVariant === 'chase'));
      const flk = (boost ? 1.55 : 0.72) + Math.sin(t * 42) * (boost ? 0.35 : 0.14);
      for (const jet of rig.bootsJets) {
        jet.scale.set(boost ? 1.25 : 0.85, flk, boost ? 1.25 : 0.85);
      }
    }

    // ── WEAPONS & ACCESSORY HAND VISIBILITY ──────────────────────────────────
    const wType = f.weapon ? f.weapon.type : null;
    rig.heldBomb.visible = isHeadCarry;
    if (isHeadCarry && rig.heldBomb.userData?.setType) rig.heldBomb.userData.setType(wType);
    if (rig.rArm.userData.bat) rig.rArm.userData.bat.visible = wType === 'bat';
    if (rig.rArm.userData.hammer) rig.rArm.userData.hammer.visible = wType === 'hammer';
    if (rig.rArm.userData.pistol) rig.rArm.userData.pistol.visible = wType === 'pistol';
    if (rig.rArm.userData.bottle) rig.rArm.userData.bottle.visible = wType === 'bottle';
    if (rig.rArm.userData.emptyBottle) rig.rArm.userData.emptyBottle.visible = wType === 'emptyBottle';
    if (rig.rArm.userData.rocket) rig.rArm.userData.rocket.visible = wType === 'rocket';
    if (rig.rArm.userData.shield) rig.rArm.userData.shield.visible = wType === 'shield';
    if (rig.rArm.userData.mjolnir) rig.rArm.userData.mjolnir.visible = wType === 'mjolnir';
    const hasHandWeapon = !!(wType && !isHeadCarry);
    if (rig.accKatana) rig.accKatana.visible = !hasHandWeapon;
    if (rig.accKunai) rig.accKunai.visible = !hasHandWeapon;
    if (rig.accScythe) rig.accScythe.visible = !hasHandWeapon || f.attackType === 'special_scythe';
    if (rig.chidoriOrb) rig.chidoriOrb.visible = !hasHandWeapon || f.attackType === 'special_chidori';
    if (rig.rasenganPalm) rig.rasenganPalm.visible = (!hasHandWeapon || f.attackType === 'special_rasengan') && !f.rasenganDetonated;

    // ── DUAL-CONCENTRIC + OUTER WAVE 3D ANIME CRESCENT SLASH ARC (2x wider & whip-dynamic!) ──
    const noSlashMoves = ['grab', 'pistol', 'rocket', 'shieldThrow', 'special_bunshin', 'special_repulsor', 'special_heatvision'];
    const showSlash = ((f.state === 'attack' || f.state === 'special') && !isDrinking && !noSlashMoves.includes(f.attackType))
                   || (isLobbyPosing && (this.lobbyPoseName === 'uppercut' || this.lobbyPoseName === 'roundhouse'));
    if (showSlash) {
      const prog = isLobbyPosing
        ? (1 - this.lobbyPoseTimer / Math.max(0.01, this.lobbyPoseDur))
        : (1 - f.stateTimer / Math.max(0.01, f.attackDur));
      if (prog > 0.08 && prog < 0.90) {
        const normP = (prog - 0.08) / 0.82;
        const alpha = Math.sin(Math.pow(normP, 0.65) * Math.PI);
        const isSp = f.state === 'special';
        const at = isLobbyPosing ? this.lobbyPoseName : f.attackType;
        const isWeaponSwing = ['batLight', 'batHeavy', 'hammerLight', 'hammerHeavy', 'mjolnirLight', 'mjolnirHeavy', 'special_katana', 'special_scythe'].includes(at) || f.accessory?.id === 'katana' || f.accessory?.id === 'scythe';
        const isHv = ['heavy', 'batHeavy', 'hammerHeavy', 'mjolnirHeavy', 'light3', 'light4', 'sweep', 'dlight', 'sair', 'dair', 'airRecovery', 'airGroundPound', 'dashHeavy', 'chargeSmash', 'counter', 'launcher', 'uppercut', 'roundhouse', 'special_scythe', 'special_boots'].includes(at);
        const scSlash = (at === 'special_scythe' ? 1.85 : (isSp ? 1.55 : (isHv ? 1.28 : (isWeaponSwing ? 1.18 : 1.02)))) * (0.86 + Math.sin(normP * Math.PI) * 0.24);

        // Dynamic 3D slash plane tilt & direction per martial-arts move!
        let tiltX = 0, tiltZ = 0, dirSign = 1, yOff = 5;
        if (at === 'launcher' || at === 'light4' || at === 'uppercut' || at === 'hammerHeavy' || at === 'hammerLight' || at === 'mjolnirHeavy' || at === 'mjolnirLight' || at === 'airHeavy' || at === 'airGroundPound' || at === 'dair') {
          tiltZ = Math.PI * 0.46;
          tiltX = 0.16;
          yOff = 10;
        } else if (at === 'airRecovery') {
          tiltZ = 0.32;
          tiltX = -0.22;
          yOff = 14;
        } else if (at === 'light1' || at === 'slight') {
          tiltZ = 0.34;
          tiltX = -0.10;
        } else if (at === 'light2') {
          tiltZ = -0.36;
          tiltX = 0.08;
          dirSign = -1;
        } else if (at === 'light3' || at === 'roundhouse' || at === 'airLight2' || at === 'nair' || at === 'sair' || at === 'special_boots') {
          tiltZ = 0.14;
          tiltX = -0.14;
          yOff = 8;
        } else if (at === 'sweep' || at === 'dlight' || at === 'dashHeavy') {
          tiltX = 0.12;
          yOff = -10;
        } else if (at === 'batLight' || at === 'batHeavy') {
          tiltZ = 0.18;
          yOff = 7;
        } else if (at === 'special_katana' || at === 'special_scythe') {
          tiltZ = -0.26;
          tiltX = 0.12;
          yOff = 8;
        }

        // Fast snappy anime whip rotation along the strike arc!
        const whipEase = 1 - Math.pow(1 - normP, 2.2);
        const spinAng = dirSign * (-1.35 + whipEase * (isSp ? 7.6 : (isHv ? 5.2 : 3.9)));

        rig.slashPivot.rotation.set(tiltX, 0, tiltZ);
        rig.slashPivot.position.y = yOff;
        rig.slashMesh.scale.set(scSlash, 1.25, scSlash);
        rig.slashCoreMesh.scale.set(scSlash * 0.98, 1.3, scSlash * 0.98);
        rig.slashWaveMesh.scale.set(scSlash * (1.02 + normP * 0.22), 1.15, scSlash * (1.02 + normP * 0.22));
        rig.slashMesh.rotation.y = spinAng;
        rig.slashCoreMesh.rotation.y = spinAng + dirSign * 0.08;
        rig.slashWaveMesh.rotation.y = spinAng - dirSign * 0.12;

        rig.slashMat.opacity = alpha * 0.92;
        rig.slashCoreMat.opacity = alpha * 0.98;
        rig.slashWaveMat.opacity = (isSp || isHv || isWeaponSwing) ? alpha * 0.64 : alpha * 0.34;
        const baseCol = isSp
          ? f.accessory.color
          : (at === 'airRecovery' || at === 'dlight' ? '#38bdf8'
            : (at === 'airGroundPound' || at === 'dair' ? '#f97316'
              : (at === 'counter' ? '#fde047'
                : (f.accessory?.id === 'scythe' && !hasHandWeapon ? '#22d3ee'
                  : (f.accessory?.id === 'boots' && !hasHandWeapon ? '#f59e0b'
                    : (f.accessory?.id === 'katana' && !hasHandWeapon ? '#38bdf8' : (f.trailColor || (isHv ? '#f97316' : '#fef08a'))))))));
        rig.slashMat.color.set(baseCol).multiplyScalar(1.55);
        rig.slashWaveMat.color.set(baseCol).multiplyScalar(1.25);
      } else {
        rig.slashMat.opacity = 0;
        rig.slashCoreMat.opacity = 0;
        rig.slashWaveMat.opacity = 0;
      }
    } else {
      rig.slashMat.opacity = 0;
      rig.slashCoreMat.opacity = 0;
      rig.slashWaveMat.opacity = 0;
    }

    // ── AUTO-TRIGGERED 3D ANIME VFX ON COMBAT & MOVEMENT EVENTS ──────────────
    if (f.state !== rig.prevState || f.attackType !== rig.prevAttackType) {
      rig.specialVfxFired = false;
    }

    // 1. Hit impact comic starburst needles + ground dust ring + shockwave dome on newly received hits!
    if (f.flashTimer > 0.11 && rig.prevFlashTimer <= 0.11) {
      const hitCol = f.state === 'knocked' ? '#f97316' : '#fde047';
      this.spawnImpactStarburst(f.x, f.y + 24, f.z, hitCol, f.state === 'knocked' ? 1.32 : 0.92);
      if (f.state === 'knocked') {
        this.spawnShockwaveDome(f.x, f.y + 22, f.z, '#f97316', 74);
      }
    }

    // 2. Sprint, Dash, Jump Takeoff & Landing Dust Puffs + Translucent Ground Dust Rings!
    if (game.phase !== 'lobby' && f.state !== 'dead') {
      rig.dustCooldown = Math.max(0, (rig.dustCooldown || 0) - dt);
      rig.trailCooldown = Math.max(0, (rig.trailCooldown || 0) - dt);

      // Jump Takeoff Dust Ring & Puffs
      if (rig.prevOnGround && !f.onGround && (f.vy || 0) > 65) {
        this._spawnDustRing(f.x, f.y + 1.5, f.z, 34, '#f8fafc', 0.56, 0.28);
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + Math.random() * 0.4;
          this._spawnDustPuff(
            f.x + Math.cos(ang) * 9, f.y + 3, f.z + Math.sin(ang) * 9,
            Math.cos(ang) * 58, 22 + Math.random() * 18, Math.sin(ang) * 58,
            0.85, '#f1f5f9', 0.55, 0.32
          );
        }
      }

      // Landing Dust Ring & Radial Puffs (bigger on knocked bounce or air slam / ground pound!)
      if (!rig.prevOnGround && f.onGround) {
        const heavyLand = rig.prevState === 'knocked'
          || f.attackType === 'airHeavy'
          || f.attackType === 'airGroundPound'
          || rig.prevAttackType === 'airGroundPound';
        this._spawnDustRing(f.x, f.y + 1.5, f.z, heavyLand ? 58 : 38, heavyLand ? '#fde68a' : '#f1f5f9', heavyLand ? 0.68 : 0.52, heavyLand ? 0.36 : 0.28);
        const nPuffs = heavyLand ? 6 : 3;
        for (let i = 0; i < nPuffs; i++) {
          const ang = (i / nPuffs) * Math.PI * 2 + Math.random() * 0.5;
          this._spawnDustPuff(
            f.x + Math.cos(ang) * 10, f.y + 3, f.z + Math.sin(ang) * 10,
            Math.cos(ang) * (heavyLand ? 95 : 52), 20 + Math.random() * 24, Math.sin(ang) * (heavyLand ? 95 : 52),
            heavyLand ? 1.15 : 0.78, '#e2e8f0', 0.54, 0.36
          );
        }
      }

      // Sprint & Dash Footstep Dust Puffs
      const hSpd = Math.hypot(f.vx || 0, f.vz || 0);
      if (f.onGround && (f.state === 'dash' || (f.state === 'move' && hSpd > 165)) && rig.dustCooldown <= 0) {
        const isDash = f.state === 'dash';
        rig.dustCooldown = isDash ? 0.075 : 0.16;
        const bx = -Math.sin(f.facing);
        const bz = -Math.cos(f.facing);
        this._spawnDustPuff(
          f.x + bx * 12 + (Math.random() - 0.5) * 10,
          f.y + 3,
          f.z + bz * 12 + (Math.random() - 0.5) * 10,
          bx * (isDash ? 62 : 28) + (Math.random() - 0.5) * 24,
          18 + Math.random() * 16,
          bz * (isDash ? 62 : 28) + (Math.random() - 0.5) * 24,
          isDash ? 0.95 : 0.68,
          isDash ? '#fef3c7' : '#e2e8f0',
          isDash ? 0.58 : 0.42,
          isDash ? 0.32 : 0.28
        );
        if (isDash) {
          this._spawnDustRing(f.x + bx * 8, f.y + 1.5, f.z + bz * 8, 26, '#fde68a', 0.38, 0.22);
        }
      }

      // High-Velocity Knockback & Ring-Out Smoke + Energy Trail!
      const totalSpd = Math.hypot(f.vx || 0, f.vy || 0, f.vz || 0);
      const isHighKb = f.state === 'knocked' && totalSpd > 165;
      const isRingOutFall = !f.onGround && f.y < -18;
      if ((isHighKb || isRingOutFall) && rig.trailCooldown <= 0) {
        rig.trailCooldown = 0.036;
        this._spawnKnockbackTrail(
          f.x, f.y + 20, f.z,
          f.vx || 0, f.vy || 0, f.vz || 0,
          isRingOutFall || totalSpd > 340
        );
      }
    }

    // 3. Signature Special & Finisher 3D VFX at active strike frame!
    if ((f.state === 'special' || f.state === 'attack') && !rig.specialVfxFired) {
      const prog = 1 - f.stateTimer / Math.max(0.01, f.attackDur);
      if (prog >= 0.28) {
        const at = f.attackType;
        if (at === 'special_frost') {
          this.spawnSpecialVfx('frost', f.x, f.y, f.z, f.facing, f.accessory?.color);
          rig.specialVfxFired = true;
        } else if (at === 'special_dragon') {
          this.spawnSpecialVfx('dragon', f.x, f.y, f.z, f.facing, f.accessory?.color);
          rig.specialVfxFired = true;
        } else if (at === 'special_shadow') {
          this.spawnSpecialVfx('shadow', f.x, f.y, f.z, f.facing, f.accessory?.color);
          rig.specialVfxFired = true;
        } else if (at === 'special_giant') {
          this.spawnSpecialVfx('giant', f.x, f.y, f.z, f.facing, f.accessory?.color);
          rig.specialVfxFired = true;
        } else if (['light4', 'chargeSmash', 'hammerHeavy', 'airHeavy', 'special_blaze'].includes(at)) {
          const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
          this.spawnShockwaveDome(f.x + fx * 22, f.y + 18, f.z + fz * 22, at === 'special_blaze' ? '#ff5722' : '#fb923c', at === 'special_blaze' ? 98 : 74);
          rig.specialVfxFired = true;
        }
      }
    }

    // 4. Dramatic KO Shockwave Dome + brief KO zoom-in on player's kill!
    if (f.state === 'dead' && rig.prevState !== 'dead' && game.phase === 'playing') {
      this.spawnShockwaveDome(f.x, Math.max(10, f.y + 22), f.z, '#ef4444', 112);
      this.spawnImpactStarburst(f.x, Math.max(16, f.y + 26), f.z, '#fde047', 1.75);
      if (f.lastHitBy && f.lastHitBy.isPlayer && !this.dramaZoom.active) {
        this.setDramaZoom(f.x, Math.max(10, f.y + 20), f.z, 0.48, 0.58);
      }
    }

    rig.prevState = f.state;
    rig.prevAttackType = f.attackType;
    rig.prevOnGround = f.onGround;
    rig.prevFlashTimer = f.flashTimer;
    rig.prevJumpsLeft = f.jumpsLeft ?? 3;
  }

  // Pure Crisp White 2-Frame Silhouette Hit-Flash (classic GetAmped / Smash Bros impact clarity!)
  _setFighterWhiteFlash(rig, active) {
    if (rig.whiteFlashActive === active) return;
    rig.whiteFlashActive = active;
    if (rig.faceDecal) rig.faceDecal.visible = !active;
    const applyFlash = (group) => {
      if (!group) return;
      group.traverse((obj) => {
        if (!obj.isMesh) return;
        if (obj === rig.faceDecal || obj === rig.slashMesh || obj === rig.slashCoreMesh || obj === rig.slashWaveMesh) return;
        if (obj.userData?.isOutline || obj.material === this.outlineMat) return;
        if (rig.aura && (obj === rig.aura || obj.parent === rig.aura)) return;
        if (active) {
          if (obj.userData._origMat === undefined) obj.userData._origMat = obj.material;
          obj.material = this._hitFlashMat;
        } else if (obj.userData._origMat !== undefined) {
          obj.material = obj.userData._origMat;
          delete obj.userData._origMat;
        }
      });
    };
    applyFlash(rig.body);
    if (rig.customModel) applyFlash(rig.customModel);
    if (rig.skinned) applyFlash(rig.skinned.root);
  }

  // =========================================================================
  // DYNAMIC CAMERA FRAMING (16:9 LANDSCAPE BATTLE CAMERA + KO ZOOM + VICTORY ORBIT)
  // =========================================================================
  _updateCamera(game, camState, stage, dt) {
    const aspect = this.width / Math.max(1, this.height);
    this.isLandscape = aspect > 1.15;
    this._baseFov = this.isLandscape ? 42 : 52;

    // Update Dramatic Zoom timer & smooth blend factor
    if (this.dramaZoom.active) {
      this.dramaZoom.timer -= dt;
      if (this.dramaZoom.timer <= 0) this.dramaZoom.active = false;
    }
    const targetDrama = this.dramaZoom.active ? this.dramaZoom.strength : 0;
    this.dramaZoom.curStrength += (targetDrama - this.dramaZoom.curStrength) * Math.min(1, dt * 10);

    // Base camera transform from game state
    let cx = camState.x + camState.shakeX;
    let cy = camState.y + camState.shakeY;
    let cz = camState.z;
    let tx = camState.tx;
    let ty = camState.ty;
    let tz = camState.tz;

    const isResultPhase = game.phase === 'gameover' || game.phase === 'result';

    // 16:9 Horizontal Landscape Fighting-Game Camera Framing:
    // Lower dramatic pitch, wider horizontal margin showing BOTH fighters + left/right Ring-Out edges,
    // and clean vertical elevation so bottom touch controls never obstruct the fight!
    // Legacy stage-fit framing: only used when main.js isn't driving the dynamic framing camera
    // (camState.framed). It forced the whole stage into view, which shrank fighters to ~10% height.
    if (this.isLandscape && game.phase !== 'lobby' && !isResultPhase && !camState.framed) {
      const alive = (game.fighters || []).filter((f) => !f.eliminated && f.state !== 'dead');
      let spanX = 240;
      if (alive.length >= 2) {
        let minX = Infinity, maxX = -Infinity;
        for (const f of alive) {
          if (f.x < minX) minX = f.x;
          if (f.x > maxX) maxX = f.x;
        }
        spanX = Math.max(240, maxX - minX);
      }
      // Ensure wide horizontal framing covers both fighters + left/right Ring-Out edge margins
      const mainPlat = stage?.platforms?.find((p) => p.isMain);
      const stageSpan = mainPlat ? Math.min(580, mainPlat.w * 0.94) : 500;
      const desiredHalfW = Math.max(spanX * 0.56 + 115, stageSpan * 0.54);
      const tanHalfV = Math.tan(THREE.MathUtils.degToRad(this._baseFov * 0.5));
      const tanHalfH = tanHalfV * aspect;
      const minDistForEdges = desiredHalfW / Math.max(0.45, tanHalfH);

      const relZ = Math.max(300, cz - tz);
      const relY = Math.max(150, cy - ty);
      const curDist = Math.hypot(relY, relZ);
      const rawTargetDist = Math.max(curDist, Math.min(620, minDistForEdges));
      if (!Number.isFinite(this._landscapeDist)) this._landscapeDist = rawTargetDist;
      else this._landscapeDist += (rawTargetDist - this._landscapeDist) * Math.min(1, dt * 6.5);
      const targetDist = this._landscapeDist;
      const distScale = targetDist / Math.max(1, curDist);

      // Slightly lower heroic Brawlhalla/GetAmped pitch angle (~25-27 deg) & lift arena above bottom touch HUD
      ty = Math.min(ty, -12);
      const pitchY = Math.min(relY * distScale, targetDist * 0.455);
      const pullZ = Math.sqrt(Math.max(10000, targetDist * targetDist - pitchY * pitchY));
      cy = ty + pitchY + camState.shakeY;
      cz = tz + pullZ;
    } else {
      this._landscapeDist = undefined;
    }

    if (isResultPhase) {
      // Heroic Victory Podium Camera Orbit around the winning survivor!
      this.victoryOrbitAngle += dt * 0.62;
      const winner = game.fighters.find((x) => !x.eliminated && x.state !== 'dead' && x.isPlayer)
                  || game.fighters.find((x) => !x.eliminated && x.state !== 'dead')
                  || game.fighters[0];
      if (winner) {
        const orbitR = this.isLandscape ? 162 : 195;
        const wx = winner.x;
        const wy = winner.y + 24;
        const wz = winner.z;
        const targetCamX = wx + Math.sin(this.victoryOrbitAngle) * orbitR;
        const targetCamY = wy + (this.isLandscape ? 52 : 62);
        const targetCamZ = wz + Math.cos(this.victoryOrbitAngle) * orbitR;
        cx = cx + (targetCamX - cx) * 0.72;
        cy = cy + (targetCamY - cy) * 0.72;
        cz = cz + (targetCamZ - cz) * 0.72;
        tx = wx;
        ty = wy;
        tz = wz;
      }
    } else {
      this.victoryOrbitAngle = 0;
    }

    if (this.dramaZoom.curStrength > 0.005) {
      const ds = this.dramaZoom.curStrength;
      const dtx = game.dramaticTarget?.x ?? this.dramaZoom.x;
      const dty = game.dramaticTarget?.y ?? this.dramaZoom.y;
      const dtz = game.dramaticTarget?.z ?? this.dramaZoom.z;
      tx = tx + (dtx - tx) * ds;
      ty = ty + ((dty + 18) - ty) * ds;
      tz = tz + (dtz - tz) * ds;
      // Pull camera closer + heroic low angle for dramatic anime KO finish!
      const dx = cx - tx;
      const dy = cy - ty;
      const dz = cz - tz;
      // Pull is relative to the current framing distance but never closer than ~150u, so the
      // (already tight) dynamic framing camera doesn't clip into the fighter during KO/skill zooms.
      const curD = Math.max(1, Math.hypot(dx, dy, dz));
      const pull = Math.max(1 - 0.52 * ds, Math.min(1, 150 / curD));
      const pullY = Math.max(1 - 0.62 * ds, Math.min(1, 120 / curD));
      cx = tx + dx * pull;
      cy = ty + Math.max(24, dy * pullY);
      cz = tz + dz * pull;
    }

    const desiredFov = this._baseFov - 9.0 * this.dramaZoom.curStrength;
    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }

    // Camera Update + Keep Shadow Frustum Centered on Action
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(tx, ty, tz);
    this.camera.updateMatrixWorld();
    this.sunLight.position.set(tx + 245, 505, tz + 285);
    this.sunLight.target.position.set(tx, 0, tz);
    this.sunLight.target.updateMatrixWorld();
  }

  // =========================================================================
  // MAIN SYNC & RENDER PIPELINE
  // =========================================================================
  syncAndRender(game, camState, stage) {
    this.buildStage(stage);

    // Accurate per-frame dt (freezes cleanly when paused) + real-time wall clock dt for slow-mo camera/confetti!
    let dt = game.time - this._lastGameTime;
    if (this._lastGameTime === 0 && dt > 0.1) dt = 0.016;
    dt = Math.max(0, Math.min(0.05, dt));
    this._lastGameTime = game.time;

    const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    let realDt = this._lastRealMs ? Math.max(0, Math.min(0.05, (nowMs - this._lastRealMs) / 1000)) : 0.016;
    this._lastRealMs = nowMs;
    if (game.phase === 'paused') realDt = 0;

    // Lobby 360° Turntable inertia & showcase pose timer
    if (game.phase === 'lobby') {
      if (this.lobbyYawOverride && Math.abs(this.lobbyYawVel) > 0.001) {
        this.lobbyYaw += this.lobbyYawVel * realDt;
        this.lobbyYawVel *= Math.pow(0.04, realDt);
      }
      if (this.lobbyPoseTimer > 0) {
        this.lobbyPoseTimer = Math.max(0, this.lobbyPoseTimer - realDt);
      }
    } else {
      this.lobbyPoseTimer = 0;
    }

    // Golden Victory Confetti rain around the winning fighter during result/gameover celebration!
    if (game.phase === 'gameover' || game.phase === 'result') {
      this._confettiCooldown -= realDt;
      if (this._confettiCooldown <= 0) {
        this._confettiCooldown = 0.14;
        const winner = game.fighters.find((x) => !x.eliminated && x.state !== 'dead' && x.isPlayer)
                    || game.fighters.find((x) => !x.eliminated && x.state !== 'dead')
                    || game.fighters[0];
        if (winner) {
          this.spawnVictoryConfetti(winner.x, winner.y + 8, winner.z);
        }
      }
    } else {
      this._confettiCooldown = 0;
    }

    // Update Camera (16:9 Landscape Framing -> Dramatic KO Zoom -> Victory Podium Orbit) using real-time dt!
    this._updateCamera(game, camState, stage, realDt);

    // Subtle living motion on Painted Panoramic Horizon Backdrop & Animated Ring-Out Danger Strips
    if (this.backdropMesh) {
      this.backdropMesh.rotation.y += dt * 0.006;
    }
    for (const ds of this.dangerStrips) {
      const wave = 0.5 + 0.5 * Math.sin(game.time * 4.2 + ds.phase);
      ds.mat.color.copy(ds.colA).lerp(ds.colB, wave);
      ds.mat.opacity = 0.56 + wave * 0.36;
    }

    // Animate Background Clouds, Torches & Architectural Landmarks
    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * 0.016;
      if (c.mesh.position.x > 850) c.mesh.position.x = -850;
    }
    for (const fl of this.torchFlames) {
      const f = Math.sin(game.time * 13.5 + fl.phase) * 0.14;
      const sway = Math.sin(game.time * 9.0 + fl.phase * 1.7) * 0.10;
      fl.outer.scale.set(1 + f * 0.45, 1 + f * 1.05, 1 + f * 0.45);
      fl.outer.rotation.z = sway;
      if (fl.mid) {
        fl.mid.scale.set(1 - f * 0.35, 1 + f * 0.95, 1 - f * 0.35);
        fl.mid.rotation.z = -sway * 1.2;
      }
      fl.inner.scale.set(1 - f * 0.4, 1 + f * 0.85, 1 - f * 0.4);
      if (fl.tongues) {
        for (const tg of fl.tongues) {
          const tf = Math.sin(game.time * 16 + fl.phase + tg.idx * 1.6);
          tg.mesh.scale.set(1 + tf * 0.12, 0.88 + tf * 0.24, 1 + tf * 0.12);
        }
      }
      if (fl.sparks) {
        for (const sp of fl.sparks) {
          const cycle = (game.time * 0.95 + sp.phase) % 1;
          const ang = game.time * 2.4 + sp.phase * 3.1;
          const rad = 3.5 + Math.sin(cycle * Math.PI) * 5.5;
          sp.mesh.position.set(Math.cos(ang) * rad, 8 + cycle * 26, Math.sin(ang) * rad);
          const sc = Math.sin(cycle * Math.PI) * 1.1;
          sp.mesh.scale.setScalar(Math.max(0.01, sc));
        }
      }
    }
    const dummy = this._instDummy;
    for (const ap of this.animatedProps) {
      if (ap.type === 'banner') {
        ap.mesh.rotation.x = Math.sin(game.time * 3.4 + ap.phase) * 0.14 + 0.08;
      } else if (ap.type === 'bob') {
        ap.mesh.position.y = ap.baseY + Math.sin(game.time * ap.speed + ap.phase) * ap.amp;
      } else if (ap.type === 'spinY') {
        ap.mesh.rotation.y = game.time * ap.speed;
      } else if (ap.type === 'spinZ') {
        ap.mesh.rotation.z = game.time * ap.speed;
      } else if (ap.type === 'pulse') {
        const s = 0.85 + Math.sin(game.time * 6 + ap.phase) * 0.25;
        ap.mesh.scale.setScalar(s);
      } else if (ap.type === 'uvScroll' && ap.tex) {
        ap.tex.offset.x = (ap.tex.offset.x + ap.sx * dt) % 1;
        ap.tex.offset.y = (ap.tex.offset.y + ap.sy * dt) % 1;
      } else if (ap.type === 'swayZ') {
        ap.mesh.rotation.z = Math.sin(game.time * ap.speed + ap.phase) * ap.amp;
      } else if (ap.type === 'buoyBob') {
        const w = game.time * ap.speed + ap.phase;
        ap.mesh.position.y = ap.baseY + Math.sin(w) * ap.amp;
        ap.mesh.rotation.z = Math.sin(w * 0.85) * 0.11;
        ap.mesh.rotation.x = Math.cos(w * 0.72) * 0.08;
      } else if (ap.type === 'searchlight') {
        const w = game.time * ap.speed + ap.phase;
        ap.mesh.rotation.z = Math.sin(w) * ap.ampZ;
        ap.mesh.rotation.x = Math.cos(w * 0.73) * ap.ampX + 0.14;
      } else if (ap.type === 'gridPulse' && ap.mat) {
        ap.mat.opacity = ap.baseOpacity + Math.sin(game.time * ap.speed + ap.phase) * ap.amp;
      } else if (ap.type === 'sakuraPetals' && ap.mesh && ap.items) {
        const spanY = ap.maxY - ap.minY;
        const t = game.time;
        for (let i = 0; i < ap.items.length; i++) {
          const it = ap.items[i];
          const prog = (it.yOff + t * it.fallSpeed) % 1;
          const py = ap.maxY - prog * spanY;
          const px = ((it.x + t * it.windX + 600) % 1200) - 600 + Math.sin(t * 1.4 + it.phase) * it.swayAmp;
          const pz = it.z + Math.cos(t * 1.1 + it.phase) * (it.swayAmp * 0.65);
          dummy.position.set(px, py, pz);
          dummy.rotation.set(
            t * it.rotSpeed + it.phase,
            t * it.rotSpeed * 0.7 + it.phase,
            Math.sin(t * 2.1 + it.phase) * 0.85
          );
          const fade = Math.min(1, prog * 8) * Math.min(1, (1 - prog) * 6);
          dummy.scale.setScalar(Math.max(0.01, it.scale * fade));
          dummy.updateMatrix();
          ap.mesh.setMatrixAt(i, dummy.matrix);
        }
        ap.mesh.instanceMatrix.needsUpdate = true;
      } else if (ap.type === 'risingEmbers' && ap.mesh && ap.items) {
        const spanY = ap.maxY - ap.minY;
        const t = game.time;
        for (let i = 0; i < ap.items.length; i++) {
          const it = ap.items[i];
          const prog = (it.yOff + t * it.speed) % 1;
          const py = ap.minY + prog * spanY;
          const ang = t * 1.8 + it.phase;
          const px = it.x + Math.cos(ang) * it.swirl;
          const pz = it.z + Math.sin(ang * 0.85) * it.swirl;
          dummy.position.set(px, py, pz);
          dummy.rotation.set(t * 2.4 + it.phase, t * 3.1, it.phase);
          const flicker = 0.72 + 0.28 * Math.sin(t * 11 + it.phase * 3);
          const env = Math.sin(prog * Math.PI);
          dummy.scale.setScalar(Math.max(0.01, it.scale * env * flicker));
          dummy.updateMatrix();
          ap.mesh.setMatrixAt(i, dummy.matrix);
        }
        ap.mesh.instanceMatrix.needsUpdate = true;
      } else if (ap.type === 'ambientMotes' && ap.mesh && ap.items) {
        const t = game.time;
        for (let i = 0; i < ap.items.length; i++) {
          const it = ap.items[i];
          const w = t * it.speed + it.phase;
          dummy.position.set(
            it.x + Math.sin(w) * it.ampX,
            it.y + Math.cos(w * 0.9) * it.ampY,
            it.z + Math.sin(w * 0.7 + 1.2) * (it.ampX * 0.7)
          );
          dummy.rotation.set(w * 1.2, w * 1.6, 0);
          const pulse = 0.65 + 0.35 * Math.sin(w * 2.2);
          dummy.scale.setScalar(it.scale * pulse);
          dummy.updateMatrix();
          ap.mesh.setMatrixAt(i, dummy.matrix);
        }
        ap.mesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Sync Fighter Rigs & Run Authentic Martial-Arts Articulated Animations!
    const aliveIds = new Set();
    let playerRef = null, lockRef = null;
    const ringOutY = stage.ringOutY ?? -195;
    for (const f of game.fighters) {
      const key = `${f.id}_${f.style.id}_${f.accessory.id}_${f.palette.id}`;
      aliveIds.add(key);
      if (!this.fighterMeshes.has(key)) this.fighterMeshes.set(key, this._createFighterRig(f));
      const rig = this.fighterMeshes.get(key);

      // Show dramatic KO collapse on stage while state === 'dead' & above ringOut chasm!
      const isCollapsedOnStage = f.state === 'dead' && f.y > ringOutY + 25 && f.stateTimer > 0.22;
      const blinkOut = f.invuln > 0 && f.state !== 'roll' && Math.floor(game.time * 18) % 2 === 0;
      const deadBlinkOut = isCollapsedOnStage && f.stateTimer < 0.6 && Math.floor(game.time * 16) % 2 === 0;
      const visible = (!f.eliminated || isCollapsedOnStage) && (f.state !== 'dead' || isCollapsedOnStage) && !blinkOut && !deadBlinkOut;
      rig.root.visible = visible;
      if (!visible) {
        this._setFighterWhiteFlash(rig, false);
        rig.prevState = f.state;
        continue;
      }

      if (f.isPlayer) playerRef = f;
      if (f.id === game.lockedTargetId) lockRef = f;

      // Full multi-joint articulated martial-arts animation + secondary physics + expressions + VFX!
      this._animateFighterRig(rig, f, game, dt);

      // 2-Frame Pure Crisp White Silhouette Hit-Flash + Lingering Hit / Charge / AMPED Glow!
      const isPureWhiteFrame = f.flashTimer > 0.105;
      this._setFighterWhiteFlash(rig, isPureWhiteFrame);

      const isStunned = (f.stunTimer || 0) > 0;
      const isFrozen = (f.freezeTimer || 0) > 0;
      const stunFlicker = isStunned && (Math.floor(game.time * 24) % 2 === 0);
      const emissiveHex = f.flashTimer > 0
        ? 0xffffff
        : (stunFlicker ? 0x38bdf8 : (isFrozen ? 0x0ea5e9 : (f.chargingSmash > 0.1 ? 0xef4444 : (f.ampedTimer > 0 ? 0x92400e : 0x000000))));
      for (const m of rig.flashMaterials) {
        m.emissive.setHex(emissiveHex);
        m.emissiveIntensity = f.flashTimer > 0
          ? 0.65
          : (stunFlicker ? 0.72 : (isFrozen ? 0.48 : (f.chargingSmash > 0.1 ? f.chargingSmash * 0.9 : (f.ampedTimer > 0 ? 0.35 : 0))));
      }
      if (isStunned) {
        rig.body.position.x = (Math.random() - 0.5) * 2.4;
      } else {
        rig.body.position.x = 0;
      }

      // Guard Bubble, AMPED Ring & Live Brawlhalla Damage-Color 3D Ground Selection Ring
      rig.guardSphere.visible = f.state === 'guard';
      if (f.state === 'guard') {
        rig.guardSphere.material.color.setHex(f.guardTime <= 0.22 ? 0xfde047 : 0x38bdf8);
      }
      rig.ampRing.visible = f.ampedTimer > 0;
      if (f.ampedTimer > 0) {
        const pulse = 1 + Math.sin(game.time * 16) * 0.08;
        rig.ampRing.scale.set(pulse, 1, pulse);
        rig.ampRing.rotation.y = game.time * 4;
      }

      if (rig.groundRing) {
        const showRing = game.phase !== 'lobby' && f.state !== 'dead' && !f.eliminated && f.y > -12;
        rig.groundRing.visible = showRing;
        if (showRing) {
          const hpRatio = Math.max(0, Math.min(1, (f.hp ?? 100) / Math.max(1, f.maxHp ?? 100)));
          const dmgHex = f.damageTier?.color
            || (hpRatio > 0.75 ? '#f8fafc' : (hpRatio > 0.50 ? '#facc15' : (hpRatio > 0.30 ? '#fb923c' : (hpRatio > 0.15 ? '#ef4444' : '#b91c1c'))));
          const isCrimson = Boolean(f.damageTier?.pulse) || hpRatio <= 0.15;
          const ringScaleY = Math.max(0.45, rig.root.scale.y || 1);
          const ringScaleXZ = Math.max(0.45, rig.root.scale.x || 1);
          rig.groundRing.position.y = Math.max(1.4 - f.y, -180) / ringScaleY;
          rig.groundRing.material.color.set(dmgHex);
          const crimsonPulse = isCrimson ? (1.06 + Math.sin(game.time * 18) * 0.14) : (1.0 + Math.sin(game.time * 6) * 0.03);
          const invXZ = crimsonPulse / ringScaleXZ;
          rig.groundRing.scale.set(invXZ, 1 / ringScaleY, invXZ);
          rig.groundRing.material.opacity = isCrimson
            ? (0.72 + Math.sin(game.time * 18) * 0.24)
            : (f.isPlayer ? 0.88 : 0.74);
        }
      }

      if (rig.contactShadow) {
        const surfY = this._getSurfaceBelow(stage, f.x, f.z, f.y);
        const showShadow = surfY !== null && !f.eliminated && f.y > (stage.ringOutY ?? -195) + 12;
        rig.contactShadow.visible = showShadow;
        if (showShadow) {
          const alt = Math.max(0, f.y - surfY);
          const sScaleY = Math.max(0.45, rig.root.scale.y || 1);
          const sScaleXZ = Math.max(0.45, rig.root.scale.x || 1);
          rig.contactShadow.position.y = (surfY - f.y + 0.65) / sScaleY;
          const airShrink = Math.max(0.45, 1.0 - alt / 210);
          rig.contactShadow.scale.set(airShrink / sScaleXZ, 1 / sScaleY, airShrink / sScaleXZ);
          rig.contactShadow.material.opacity = Math.max(0.18, 0.84 * (1.0 - alt / 260));
        }
      }
    }

    // Cleanup old lobby/match fighter meshes
    for (const [k, rig] of this.fighterMeshes.entries()) {
      if (!aliveIds.has(k)) { this.entitiesGroup.remove(rig.root); this.fighterMeshes.delete(k); }
    }

    // Update Homepage / Lobby 3D Hero Showcase (podium, rotating energy rings, spotlight & auto-flourish)
    this._updateLobbyShowcase(game, stage, playerRef, realDt);

    // Sync Autonomous 3D Shadow Clone Fighters (semi-translucent amber-rimmed caster clones!)
    const activeCloneIds = new Set();
    const clonesList = Array.isArray(game.clones) ? game.clones : [];
    for (const c of clonesList) {
      activeCloneIds.add(c.id);
      if (!this.cloneMeshes.has(c.id)) {
        this.cloneMeshes.set(c.id, this._createFighterRig(c, { isClone: true }));
      }
      const cRig = this.cloneMeshes.get(c.id);
      const expiringBlink = c.life < 0.85 && Math.floor(game.time * 20) % 2 === 0;
      cRig.root.visible = !expiringBlink;
      if (cRig.root.visible) {
        this._animateFighterRig(cRig, c, game, dt);
        cRig.guardSphere.visible = false;
        cRig.ampRing.visible = false;
      }
    }
    for (const [cid, cRig] of this.cloneMeshes.entries()) {
      if (!activeCloneIds.has(cid)) {
        this.entitiesGroup.remove(cRig.root);
        if (cRig._disposables) {
          for (const d of cRig._disposables) {
            try { d.dispose?.(); } catch (_) {}
          }
        }
        this.cloneMeshes.delete(cid);
      }
    }

    // Floor Reticle Rings (player ring dynamically reflects Brawlhalla damage-color tier!)
    if (playerRef && game.phase !== 'lobby' && playerRef.state !== 'dead') {
      this.playerRing.visible = true;
      this.playerRing.position.set(playerRef.x, Math.max(1.2, playerRef.y > -5 ? 1.55 : -999), playerRef.z);
      const pHpRatio = Math.max(0, Math.min(1, (playerRef.hp ?? 100) / Math.max(1, playerRef.maxHp ?? 100)));
      const pDmgHex = playerRef.damageTier?.color
        || (pHpRatio > 0.75 ? '#f8fafc' : (pHpRatio > 0.50 ? '#facc15' : (pHpRatio > 0.30 ? '#fb923c' : (pHpRatio > 0.15 ? '#ef4444' : '#b91c1c'))));
      const pCrimson = Boolean(playerRef.damageTier?.pulse) || pHpRatio <= 0.15;
      this.playerRing.material.color.set(pDmgHex);
      this.playerRing.material.opacity = pCrimson ? (0.76 + Math.sin(game.time * 18) * 0.22) : 0.90;
      const pulse = pCrimson ? (1.06 + Math.sin(game.time * 18) * 0.12) : (1 + Math.sin(game.time * 7) * 0.06);
      this.playerRing.scale.set(pulse, 1, pulse);

      this.chargeRing.visible = playerRef.chargingSmash > 0.05;
      if (this.chargeRing.visible) {
        const cs = 0.8 + playerRef.chargingSmash * 1.4;
        this.chargeRing.position.set(playerRef.x, 1.8, playerRef.z);
        this.chargeRing.scale.set(cs, 1, cs);
      }
    } else {
      this.playerRing.visible = false;
      this.chargeRing.visible = false;
    }

    if (lockRef && game.phase !== 'lobby') {
      this.lockRing.visible = true;
      this.lockRing.position.set(lockRef.x, lockRef.y > -5 ? 1.7 : -999, lockRef.z);
      this.lockRing.rotation.y = game.time * 3;
    } else this.lockRing.visible = false;

    // Sync Arena Items (1.35x scale, double-ring holographic pedestal, metallic sheen & floating painted icon badge!)
    const activeItems = new Set();
    for (const it of game.items) {
      activeItems.add(it);
      if (!this.itemMeshes.has(it)) {
        const g = buildArenaItemMesh(THREE, it);
        g.userData.spinner = g.children[0];
        if (g.userData.spinner) {
          g.userData.spinner.scale.setScalar(1.35);
          // Crisp metallic sheen pass on opaque standard materials for high-clarity mobile readability
          g.userData.spinner.traverse((obj) => {
            if (obj.isMesh && obj.material && obj.material.isMeshStandardMaterial && !obj.material.transparent) {
              obj.material.roughness = Math.min(obj.material.roughness ?? 0.4, 0.25);
              obj.material.metalness = Math.max(obj.material.metalness ?? 0.2, 0.6);
            }
          });
        }

        const itemCol = new THREE.Color(it.color || '#facc15');
        const accentHex = it.type === 'bottle' ? 0x4ade80 : (it.type === 'shield' || it.type === 'iceOrb' || it.type === 'pistol' ? 0x38bdf8 : 0xfacc15);

        // Counter-rotating double-ring holographic pedestal + golden/cyan vertical accent beam
        const pedGroup = new THREE.Group();
        pedGroup.position.y = -10.2;
        const pedOuterGeo = new THREE.TorusGeometry(20.5, 1.15, 8, 32);
        pedOuterGeo.rotateX(Math.PI / 2);
        const pedOuterMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(accentHex).multiplyScalar(1.65),
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const pedOuter = new THREE.Mesh(pedOuterGeo, pedOuterMat);

        const pedInnerGeo = new THREE.TorusGeometry(14.0, 0.85, 8, 28);
        pedInnerGeo.rotateX(Math.PI / 2);
        const pedInnerMat = new THREE.MeshBasicMaterial({
          color: itemCol.clone().multiplyScalar(1.85),
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const pedInner = new THREE.Mesh(pedInnerGeo, pedInnerMat);
        pedInner.position.y = 1.4;

        const pedBeamGeo = new THREE.CylinderGeometry(4.5, 14.5, 58, 16, 1, true);
        const pedBeamMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(accentHex).multiplyScalar(1.4),
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const pedBeam = new THREE.Mesh(pedBeamGeo, pedBeamMat);
        pedBeam.position.y = 29;
        pedGroup.add(pedOuter, pedInner, pedBeam);
        g.add(pedGroup);
        g.userData.holoPedestal = { group: pedGroup, pedOuter, pedInner, disposables: [pedOuterGeo, pedOuterMat, pedInnerGeo, pedInnerMat, pedBeamGeo, pedBeamMat] };

        // Floating Painted Icon Sprite Badge (/art/icons/<iconKey>.webp) hovering cleanly above item!
        const iconTex = this._getItemIconTexture(it.iconKey || it.type);
        const spriteMat = new THREE.SpriteMaterial({
          map: iconTex,
          transparent: true,
          depthTest: false,
          depthWrite: false
        });
        const iconSprite = new THREE.Sprite(spriteMat);
        iconSprite.position.set(0, 34, 0);
        iconSprite.scale.set(25, 25, 1);
        iconSprite.renderOrder = 12;
        g.add(iconSprite);
        g.userData.iconSprite = iconSprite;
        g.userData.iconSpriteMat = spriteMat;

        // 2-Tile Ground Pickup Radius Ring (visual cue for 1-2 tile generous pickup range!)
        const zoneGroup = new THREE.Group();
        const outerMat = new THREE.MeshBasicMaterial({
          color: itemCol.clone().multiplyScalar(1.75),
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const outerRing = new THREE.Mesh(this._vfxGeo.pickupOuter, outerMat);

        const innerMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(2.2, 2.2, 1.8),
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const innerRing = new THREE.Mesh(this._vfxGeo.pickupInner, innerMat);

        zoneGroup.add(outerRing, innerRing);
        zoneGroup.userData = { outerRing, innerRing, outerMat, innerMat, intensity: 0 };
        g.add(zoneGroup);
        g.userData.pickupZone = zoneGroup;

        this.entitiesGroup.add(g);
        this.itemMeshes.set(it, g);
      }
      const g = this.itemMeshes.get(it);
      const bobY = Math.sin(game.time * 4 + it.rot) * 4;
      g.position.set(it.x, it.y + 13 + bobY, it.z);
      if (g.userData.spinner) g.userData.spinner.rotation.y = it.rot;

      // Animate counter-rotating holographic pedestal & floating painted icon badge
      const ped = g.userData.holoPedestal;
      if (ped) {
        ped.group.position.y = -(12.5 + bobY);
        ped.pedOuter.rotation.y = game.time * 2.1;
        ped.pedInner.rotation.y = -game.time * 3.4;
      }
      if (g.userData.iconSprite) {
        const badgePulse = 24.5 + Math.sin(game.time * 5.2 + it.rot) * 1.8;
        g.userData.iconSprite.scale.set(badgePulse, badgePulse, 1);
        g.userData.iconSprite.position.y = 35 + Math.sin(game.time * 4.2 + it.rot) * 2.5;
      }

      // Animate 2-Tile Ground Pickup Radius Ring when a fighter (especially player!) is close!
      const pz = g.userData.pickupZone;
      if (pz) {
        // Keep ring hugging the arena deck right beneath the floating item
        pz.position.y = -(18.2 + bobY);

        let minDist = 9999;
        if (playerRef && !playerRef.eliminated && playerRef.state !== 'dead' && !playerRef.weapon) {
          minDist = Math.hypot(it.x - playerRef.x, it.z - playerRef.z);
        } else {
          for (const f of game.fighters) {
            if (f.eliminated || f.state === 'dead' || f.weapon) continue;
            const d = Math.hypot(it.x - f.x, it.z - f.z);
            if (d < minDist) minDist = d;
          }
        }

        const inPickupRange = minDist <= 140 && Math.abs(it.y - (playerRef ? playerRef.y : 0)) < 75;
        const nearPreview = minDist <= 210;
        const targetInt = inPickupRange ? 1.0 : (nearPreview ? 0.28 : 0.0);
        pz.userData.intensity += (targetInt - pz.userData.intensity) * Math.min(1, dt * 10);
        const iv = pz.userData.intensity;

        pz.visible = iv > 0.02;
        if (pz.visible) {
          const pulse = 1.0 + Math.sin(game.time * 8.5 + it.rot) * 0.045;
          const wave = (game.time * 1.6 + it.rot) % 1;
          pz.userData.outerRing.scale.set(pulse, 1, pulse);
          pz.userData.outerRing.rotation.y = game.time * 1.4;
          pz.userData.outerMat.opacity = iv * (0.48 + Math.sin(game.time * 8.5) * 0.16);

          const innerSc = 0.52 + wave * 0.56;
          pz.userData.innerRing.scale.set(innerSc, 1, innerSc);
          pz.userData.innerRing.rotation.y = -game.time * 2.4;
          pz.userData.innerMat.opacity = iv * (1 - wave) * 0.72;
        }
      }
    }
    for (const [it, g] of this.itemMeshes.entries()) {
      if (!activeItems.has(it)) {
        const pz = g.userData?.pickupZone;
        if (pz?.userData) {
          pz.userData.outerMat?.dispose();
          pz.userData.innerMat?.dispose();
        }
        if (g.userData?.holoPedestal?.disposables) {
          for (const d of g.userData.holoPedestal.disposables) {
            try { d.dispose?.(); } catch (_) {}
          }
        }
        g.userData?.iconSpriteMat?.dispose?.();
        this.entitiesGroup.remove(g);
        this.itemMeshes.delete(it);
      }
    }

    // Sync Projectiles (Nova, Lasers, Rockets, Repulsor Missiles, Vibranium Disc, Wingarangs, Bottles, Hammers!)
    const activeProjs = new Set();
    for (const p of game.projectiles) {
      activeProjs.add(p);
      if (!this.projMeshes.has(p)) {
        let m;
        if (p.kind === 'nova') {
          const g = new THREE.Group();
          g.add(new THREE.Mesh(new THREE.SphereGeometry(14, 16, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.1, 2.5) })));
          g.add(new THREE.Mesh(new THREE.SphereGeometry(22, 16, 14), new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.35 })));
          m = g;
        } else if (p.kind === 'laser') {
          m = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 32, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.2, 2.6) }));
          m.rotation.x = Math.PI / 2;
        } else if (p.kind === 'rocket' || p.kind === 'repulsorMissile') {
          const g = new THREE.Group();
          const isMini = p.kind === 'repulsorMissile';
          const scM = isMini ? 0.82 : 1.12;
          const bodyMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(3.4 * scM, 3.8 * scM, 16 * scM, 12),
            new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.72, roughness: 0.22 })
          );
          bodyMesh.rotation.x = Math.PI / 2;
          const noseMesh = new THREE.Mesh(
            new THREE.ConeGeometry(3.6 * scM, 7.2 * scM, 12),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.82, roughness: 0.18 })
          );
          noseMesh.rotation.x = Math.PI / 2;
          noseMesh.position.z = 11.4 * scM;
          const flameMesh = new THREE.Mesh(
            new THREE.ConeGeometry(3.2 * scM, 12 * scM, 8),
            new THREE.MeshBasicMaterial({ color: isMini ? new THREE.Color(0.55, 2.2, 2.8) : new THREE.Color(2.6, 1.15, 0.25) })
          );
          flameMesh.rotation.x = -Math.PI / 2;
          flameMesh.position.z = -12.8 * scM;
          g.add(bodyMesh, noseMesh, flameMesh);
          m = g;
        } else if (p.kind === 'shield' || p.weaponType === 'shield') {
          m = buildItemModel(THREE, 'shield');
          m.scale.setScalar(1.22);
        } else if (p.kind === 'batarang') {
          const g = new THREE.Group();
          const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.78, roughness: 0.22 });
          const goldGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.85, 0.32) });
          const wingL = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.4, 4.4), darkMat);
          wingL.position.set(-5.2, 0, -1.2);
          wingL.rotation.y = 0.36;
          const wingR = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.4, 4.4), darkMat);
          wingR.position.set(5.2, 0, -1.2);
          wingR.rotation.y = -0.36;
          const edgeRing = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.65, 6, 18, Math.PI * 1.1), goldGlow);
          edgeRing.rotation.x = Math.PI / 2;
          edgeRing.rotation.z = -Math.PI * 0.05;
          g.add(wingL, wingR, edgeRing);
          m = g;
        } else if (p.kind === 'emptyBottle' || p.weaponType === 'emptyBottle') {
          m = buildItemModel(THREE, 'emptyBottle');
        } else if (p.kind === 'iceOrb' || p.weaponType === 'iceOrb') {
          m = buildItemModel(THREE, 'iceOrb');
        } else if (['hammer', 'bat', 'bottle', 'pistol', 'rocket', 'mjolnir'].includes(p.weaponType)) {
          m = buildItemModel(THREE, p.weaponType);
        } else {
          m = new THREE.Mesh(new THREE.SphereGeometry(8.5, 14, 12), new THREE.MeshStandardMaterial({ color: p.color, metalness: 0.5, roughness: 0.3 }));
          this._addOutline(m, 1.06);
        }
        this.entitiesGroup.add(m);
        this.projMeshes.set(p, m);
      }
      const m = this.projMeshes.get(p);
      m.position.set(p.x, p.y, p.z);
      if (p.kind === 'laser' || p.kind === 'rocket' || p.kind === 'repulsorMissile') {
        m.rotation.y = Math.atan2(p.vx, p.vz);
      } else if (p.kind === 'shield' || p.kind === 'batarang') {
        m.rotation.y += p.kind === 'batarang' ? 0.58 : 0.45;
      } else if (p.kind !== 'nova') {
        m.rotation.x += 0.25;
        m.rotation.z += 0.19;
      }
    }
    for (const [p, m] of this.projMeshes.entries()) {
      if (!activeProjs.has(p)) { this.entitiesGroup.remove(m); this.projMeshes.delete(p); }
    }

    // Sync 3D Shockwave Rings (+ Auto-spawn 3D Shockwave Dome on big explosions / AMP bursts!)
    let rIdx = 0;
    for (const pt of game.particles) {
      if (pt.type !== 'ring') continue;
      if (pt.maxRadius >= 92 && !pt._domeSpawned) {
        pt._domeSpawned = true;
        this.spawnShockwaveDome(pt.x, pt.y + 6, pt.z, pt.color, pt.maxRadius);
      }
      if (rIdx >= this.ringMeshes.length) {
        const rm = this._makeGlowRing(0.76, 1.0, 0xffffff, 0.9);
        this.vfxGroup.add(rm);
        this.ringMeshes.push(rm);
      }
      const rm = this.ringMeshes[rIdx++];
      rm.visible = true;
      rm.position.set(pt.x, pt.y + 2, pt.z);
      rm.scale.set(pt.radius, 1, pt.radius);
      rm.material.color.set(pt.color).multiplyScalar(1.65);
      rm.material.opacity = Math.max(0, pt.life / pt.maxLife) * 0.9;
    }
    for (let i = rIdx; i < this.ringMeshes.length; i++) this.ringMeshes[i].visible = false;

    // Update all dynamic 3D anime VFX (Starbursts, Shockwave Domes, Frost Spikes, Dragon Beams, Shadow Smoke, Earthquake)
    this._updateDynamicVfx(dt);

    // Render Scene: Zero-Lag Direct Renderer in FAST & HIGH modes; multi-pass Composer + Bloom ONLY in ULTRA mode!
    if (this.useComposer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  projectToScreen(wx, wy, wz) {
    const v = this._tmpVec.set(wx, wy, wz).project(this.camera);
    if (v.z > 1) return null;
    const dist = this.camera.position.distanceTo(this._tmpVec2.set(wx, wy, wz));
    return {
      x: (v.x * 0.5 + 0.5) * this.width,
      y: (-v.y * 0.5 + 0.5) * this.height,
      scale: (this.height * 0.85) / Math.max(40, dist)
    };
  }
}
