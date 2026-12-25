// =============================================================================
// SKINNED CHIBI FIGHTER RUNTIME (`/models/fighter_skinned.glb`)
// -----------------------------------------------------------------------------
// Built by `scripts/build_skinned_fighter.py` (Blender 4.0, 19-bone armature,
// automatic weights, 14 keyframed anime actions). This module loads the GLB once,
// then stamps out per-fighter instances with SkeletonUtils.clone, recolors the 5
// material slots (Skin / Body / Accent / Hair / Eyes) with cel-shaded
// MeshToonMaterials + skinned inverted-hull ink outlines (same look as
// scene3d.js), and drives an AnimationMixer with snappy crossfades.
//
// Model units == scene3d.js rig units (feet at y=0, ~48 tall, front = +Z).
// Bone names: hips spine chest neck head shoulder_* upperarm_* lowerarm_* hand_*
// upperleg_* lowerleg_* foot_*  (anatomical sides: *_L is +X, which is the side
// of the modular rig's weapon arm `rArm`).
// =============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const SKINNED_FIGHTER_URL = '/models/fighter_skinned.glb';

/** Side of the skinned model that matches the modular rig's weapon arm (`rArm`, +X). */
export const WEAPON_SIDE = 'L';
export const OFF_SIDE = 'R';

/** Head centre in model space — identical to scene3d.js headGroup (body.y 20 + headY 19.2). */
export const SKINNED_HEAD_CENTER = new THREE.Vector3(0, 39.2, 0);
/** Modular `body` group origin in model space (accessories are authored relative to it). */
export const SKINNED_BODY_ORIGIN = new THREE.Vector3(0, 20, 0);
/** Pivot used for whole-body tumble rotation (knockback spins). */
const TUMBLE_PIVOT_Y = 22;

// Per-clip playback config: loop mode + default fade-in seconds.
const CLIP_CONFIG = {
  idle:    { loop: true,  fade: 0.16 },
  run:     { loop: true,  fade: 0.10 },
  jump:    { loop: false, fade: 0.06 },
  fall:    { loop: true,  fade: 0.18 },
  punch1:  { loop: false, fade: 0.05 },
  punch2:  { loop: false, fade: 0.05 },
  punch3:  { loop: false, fade: 0.05 },
  kick:    { loop: false, fade: 0.05 },
  smash:   { loop: false, fade: 0.07 },
  hurt:    { loop: false, fade: 0.03 },
  dodge:   { loop: false, fade: 0.04 },
  victory: { loop: true,  fade: 0.22 },
  ko:      { loop: false, fade: 0.08 },
  guard:   { loop: true,  fade: 0.06 }
};

/** Combo chain: attack combo index 0..3 -> clip. */
export const COMBO_CLIPS = ['punch1', 'punch2', 'punch3', 'kick'];

// Fighter attackType -> clip (anything unlisted falls back to combo index / smash for specials)
const ATTACK_CLIP_MAP = {
  light1: 'punch1', slight: 'punch1', dashLight: 'punch1', airLight1: 'punch1', counter: 'punch1',
  pistol: 'punch1', rocket: 'punch1', throw: 'punch1', shieldThrow: 'punch1', grab: 'punch1',
  batLight: 'punch2', light2: 'punch2', airLight2: 'punch2', sair: 'punch2', suplex: 'punch2',
  hammerLight: 'punch2', mjolnirLight: 'punch2', special_batarang: 'punch2', special_repulsor: 'punch1',
  light3: 'punch3', launcher: 'punch3', uppercut: 'punch3', airRecovery: 'punch3', nair: 'punch3',
  special_rasengan: 'punch3', special_chidori: 'punch3', special_katana: 'punch3', special_scythe: 'kick',
  light4: 'kick', sweep: 'kick', dlight: 'kick', roundhouse: 'kick', dashHeavy: 'kick', special_boots: 'kick',
  airHeavy: 'smash', airGroundPound: 'smash', dair: 'smash', batHeavy: 'smash', hammerHeavy: 'smash',
  mjolnirHeavy: 'smash', heavy: 'smash'
};

let _asset = null;
let _assetPromise = null;
let _sharedGradient = null;

function getGradient() {
  if (_sharedGradient) return _sharedGradient;
  // Same 4-band anime ramp as Scene3D._createToonGradientMap()
  const data = new Uint8Array([68, 68, 76, 255, 138, 138, 148, 255, 215, 215, 222, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _sharedGradient = tex;
  return tex;
}

/**
 * Loads (once) and caches the skinned fighter GLB.
 * @returns {Promise<{scene: THREE.Group, clips: Object<string, THREE.AnimationClip>, animations: THREE.AnimationClip[]}>}
 */
export async function loadSkinnedFighter(url = SKINNED_FIGHTER_URL, loader = null) {
  if (_asset) return _asset;
  if (_assetPromise) return _assetPromise;
  const gltfLoader = loader || new GLTFLoader();
  _assetPromise = gltfLoader.loadAsync(url).then((gltf) => {
    let skinnedCount = 0;
    gltf.scene.traverse((o) => { if (o.isSkinnedMesh) skinnedCount++; });
    if (!skinnedCount || !gltf.animations?.length) {
      throw new Error('fighter_skinned.glb has no skinned mesh or animations');
    }
    const clips = {};
    for (const clip of gltf.animations) {
      // Keep only rotations + hips translation so per-instance bone scale tweaks (bodyScale) survive.
      clip.tracks = clip.tracks.filter((t) => t.name.endsWith('.quaternion') || t.name === 'hips.position');
      clip.resetDuration();
      clips[clip.name] = clip;
    }
    _asset = { scene: gltf.scene, clips, animations: gltf.animations };
    return _asset;
  }).catch((err) => {
    _assetPromise = null;
    throw err;
  });
  return _assetPromise;
}

export function isSkinnedFighterLoaded() {
  return !!_asset;
}

export function getSkinnedFighterAsset() {
  return _asset;
}

/**
 * Inverted-hull outline material that also works on SkinnedMesh: pushes vertices
 * along the (skinned) normal in the vertex shader instead of scaling the mesh,
 * with polygonOffset to prevent any interior z-fighting scratches.
 */
export function createSkinnedOutlineMaterial(color = 0x090d1a, thickness = 0.42, opts = {}) {
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    polygonOffset: true,
    polygonOffsetFactor: 1.5,
    polygonOffsetUnits: 1.5
  });
  mat.userData.outlineThickness = { value: thickness };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.outlineThickness = mat.userData.outlineThickness;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float outlineThickness;')
      .replace(
        '#include <begin_vertex>',
        'vec3 olN = length( normal ) > 0.0001 ? normalize( normal ) : vec3( 0.0 );\nvec3 transformed = vec3( position ) + olN * outlineThickness;'
      );
  };
  mat.customProgramCacheKey = () => 'skinnedOutlineV2';
  return mat;
}

/**
 * Adds a crisp cel-stepped anime Fresnel rim highlight to a MeshToonMaterial so
 * skinned fighters pop cleanly against both bright marble and dark cyber floors.
 */
function applyAnimeRimToToon(mat, rimStrength = 0.22) {
  mat.userData.uRimStrength = { value: rimStrength };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimStrength = mat.userData.uRimStrength;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uRimStrength;')
      .replace(
        '#include <opaque_fragment>',
        `
        vec3 rimN = normalize( normal );
        vec3 rimV = normalize( vViewPosition );
        float rimFresnel = 1.0 - clamp( dot( rimN, rimV ), 0.0, 1.0 );
        float rimBand = smoothstep( 0.54, 0.72, rimFresnel );
        float rimUp = smoothstep( -0.25, 0.55, rimN.y );
        vec3 rimTint = mix( vec3( 0.52, 0.80, 1.0 ), vec3( 1.0, 0.96, 0.86 ), rimUp );
        outgoingLight += rimTint * rimBand * uRimStrength;
        #include <opaque_fragment>
        `
      );
  };
  mat.customProgramCacheKey = () => 'skinnedToonRimV1';
  return mat;
}

function toColor(c, fallback) {
  if (c === undefined || c === null || c === '') return new THREE.Color(fallback);
  return c instanceof THREE.Color ? c.clone() : new THREE.Color(c);
}

/**
 * Creates one animated skinned fighter instance.
 *
 * @param {object} skinColors  { skin, body|main, accent|sub, hair, eyes, metallic }
 * @param {object} [opts]      { gradientMap, outlineColor, outlineThickness, clone, bodyScale:{w,h,d}, castShadow }
 */
export function createSkinnedInstance(skinColors = {}, opts = {}) {
  if (!_asset) throw new Error('createSkinnedInstance() called before loadSkinnedFighter() resolved');

  const grad = opts.gradientMap || getGradient();
  const isClone = !!opts.clone;
  const metallic = !!skinColors.metallic;

  const colors = {
    Skin: toColor(skinColors.skin, '#ffd7b8'),
    Body: toColor(skinColors.body ?? skinColors.main, '#e23b3b'),
    Accent: toColor(skinColors.accent ?? skinColors.sub, '#1f2a52'),
    Hair: toColor(skinColors.hair, '#2a2140'),
    Eyes: toColor(skinColors.eyes, '#101528')
  };

  const materials = {};
  for (const [slot, col] of Object.entries(colors)) {
    let m;
    if (metallic && (slot === 'Body' || slot === 'Accent')) {
      m = new THREE.MeshStandardMaterial({ color: col, metalness: 0.72, roughness: 0.24 });
    } else {
      m = new THREE.MeshToonMaterial({ color: col, gradientMap: grad });
      if (!isClone) {
        applyAnimeRimToToon(m, slot === 'Skin' ? 0.14 : 0.24);
      }
    }
    m.name = `skinned_${slot}`;
    if (isClone) {
      m.transparent = true;
      m.opacity = 0.74;
      m.emissive?.setHex(0xf59e0b);
      if (m.emissive) m.emissiveIntensity = 0.42;
    }
    materials[slot] = m;
  }

  const outlineMat = createSkinnedOutlineMaterial(
    isClone ? 0xf59e0b : (opts.outlineColor ?? 0x090d1a),
    opts.outlineThickness ?? 0.42,
    isClone ? { transparent: true, opacity: 0.62 } : {}
  );

  // --- Hierarchy: root (position/yaw) > pivot (tumble pitch about chest height) > model
  const root = new THREE.Group();
  root.name = 'skinned_fighter';
  const pivot = new THREE.Group();
  pivot.position.y = TUMBLE_PIVOT_Y;
  root.add(pivot);
  const model = SkeletonUtils.clone(_asset.scene);
  model.position.y = -TUMBLE_PIVOT_Y;
  pivot.add(model);

  const bones = {};
  const parts = {};
  const outlines = [];
  const skinnedMeshes = [];
  model.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isSkinnedMesh) skinnedMeshes.push(o);
  });
  for (const mesh of skinnedMeshes) {
    const slot = (mesh.material?.name || '').replace(/\.\d+$/, '');
    const mat = materials[slot] || materials.Body;
    mesh.material = mat;
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // animated bounds (rolls / KO) leave the bind-pose sphere
    mesh.userData.skinSlot = slot;
    parts[slot] = mesh;

    const ol = new THREE.SkinnedMesh(mesh.geometry, outlineMat);
    ol.name = `${mesh.name}_outline`;
    ol.userData.isOutline = true;
    ol.frustumCulled = false;
    ol.position.copy(mesh.position);
    ol.quaternion.copy(mesh.quaternion);
    ol.scale.copy(mesh.scale);
    ol.bind(mesh.skeleton, mesh.bindMatrix);
    mesh.parent.add(ol);
    mesh.userData.outlineMesh = ol;
    outlines.push(ol);
  }

  root.updateMatrixWorld(true);

  // Rest-pose head centre in head-bone space (before any body-scale tweak)
  const headCenterLocal = bones.head
    ? bones.head.worldToLocal(model.localToWorld(SKINNED_HEAD_CENTER.clone()))
    : null;

  // Optional chunky/slim style body proportions without distorting the head
  const bs = opts.bodyScale;
  if (bs && bones.hips && bones.head && (bs.w !== 1 || bs.h !== 1 || bs.d !== 1)) {
    bones.hips.scale.set(bs.w, bs.h, bs.d);
    bones.head.scale.set(1 / bs.w, 1 / bs.h, 1 / bs.d);
    root.updateMatrixWorld(true);
  }

  // --- AnimationMixer + actions
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const [name, clip] of Object.entries(_asset.clips)) {
    const action = mixer.clipAction(clip);
    const cfg = CLIP_CONFIG[name] || { loop: true, fade: 0.12 };
    if (cfg.loop) {
      action.setLoop(THREE.LoopRepeat, Infinity);
    } else {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    actions[name] = action;
  }

  const _m1 = new THREE.Matrix4();
  const _m2 = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();

  /**
   * Adds an Object3D frame to `boneName` whose transform (computed in the current,
   * normally bind, pose) equals `frameMatrix` expressed in root space.
   */
  function anchorWithRootMatrix(boneName, frameMatrix, name) {
    const bone = bones[boneName];
    if (!bone) return null;
    root.updateMatrixWorld(true);
    const anchor = new THREE.Object3D();
    anchor.name = name || `anchor_${boneName}`;
    // anchorLocal = inv(bone.matrixWorld) * root.matrixWorld * frameMatrix
    _m1.copy(bone.matrixWorld).invert();
    _m2.copy(root.matrixWorld).multiply(frameMatrix);
    _m1.multiply(_m2);
    _m1.decompose(anchor.position, anchor.quaternion, anchor.scale);
    bone.add(anchor);
    return anchor;
  }

  /** Frame on a bone, aligned with model axes, located at a model-space point (unit scale). */
  function createModelAnchor(boneName, modelPoint, name) {
    model.updateMatrixWorld(true);
    _p.copy(modelPoint);
    model.localToWorld(_p);
    root.worldToLocal(_p);
    return anchorWithRootMatrix(boneName, new THREE.Matrix4().makeTranslation(_p.x, _p.y, _p.z), name);
  }

  /**
   * "Modular forearm" frame on a limb bone: origin at the bone head, -Y running down
   * the bone, +Z facing forward — the exact local frame scene3d.js uses for held weapons.
   */
  function createLimbAnchor(boneName, name) {
    const bone = bones[boneName];
    if (!bone) return null;
    root.updateMatrixWorld(true);
    const head = new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld);
    const child = bone.children.find((c) => c.isBone);
    const tail = child ? new THREE.Vector3().setFromMatrixPosition(child.matrixWorld)
      : head.clone().add(new THREE.Vector3(0, -1, 0).applyQuaternion(bone.getWorldQuaternion(_q)));
    root.worldToLocal(head);
    root.worldToLocal(tail);
    const yAxis = head.clone().sub(tail).normalize(); // -Y points down the limb
    let zAxis = new THREE.Vector3(0, 0, 1);
    zAxis.sub(yAxis.clone().multiplyScalar(zAxis.dot(yAxis))).normalize();
    const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();
    const frame = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis).setPosition(head);
    return anchorWithRootMatrix(boneName, frame, name);
  }

  // Standard anchors used by scene3d.js integration
  const anchors = {};
  if (bones.head && headCenterLocal) {
    // head centre after body-scale tweak
    const hc = bones.head.localToWorld(headCenterLocal.clone());
    model.worldToLocal(hc);
    anchors.head = createModelAnchor('head', hc, 'anchor_head');
  }
  if (bones.chest) anchors.chest = createModelAnchor('chest', SKINNED_BODY_ORIGIN, 'anchor_chest');
  anchors.forearmWeapon = createLimbAnchor(`lowerarm_${WEAPON_SIDE}`, 'anchor_forearm_weapon');
  anchors.forearmOff = createLimbAnchor(`lowerarm_${OFF_SIDE}`, 'anchor_forearm_off');
  anchors.handWeapon = createLimbAnchor(`hand_${WEAPON_SIDE}`, 'anchor_hand_weapon');
  anchors.handOff = createLimbAnchor(`hand_${OFF_SIDE}`, 'anchor_hand_off');

  // --- State machine / crossfade helpers
  const inst = {
    root, pivot, model, mixer, actions, bones, parts, materials, outlines, outlineMat, anchors,
    toonMaterials: Object.values(materials).filter((m) => !!m.emissive),
    current: null,
    currentName: null,
    _lastProgress: -1,
    _lastKey: null,

    /** Crossfade from the current action to clip `name` (restarting it). */
    crossFade(name, fade = null) {
      const next = actions[name];
      if (!next) return null;
      const cfg = CLIP_CONFIG[name] || {};
      const dur = fade ?? cfg.fade ?? 0.12;
      next.reset();
      next.enabled = true;
      next.setEffectiveTimeScale(1);
      next.setEffectiveWeight(1);
      next.play();
      if (this.current && this.current !== next) {
        next.crossFadeFrom(this.current, dur, false);
      } else if (!this.current) {
        next.fadeIn(Math.min(dur, 0.05));
      }
      this.current = next;
      this.currentName = name;
      return next;
    },

    /** Resolve a fighter-level state name (+opts) into a concrete clip name. */
    resolveClip(name, o = {}) {
      if (name === 'attack') {
        if (o.attackType && ATTACK_CLIP_MAP[o.attackType]) return ATTACK_CLIP_MAP[o.attackType];
        if (o.attackType && /^special/.test(o.attackType)) return 'smash';
        const ci = Math.max(0, (o.combo | 0)) % COMBO_CLIPS.length;
        return COMBO_CLIPS[ci];
      }
      if (name === 'move' || name === 'dash') return 'run';
      if (name === 'roll') return 'dodge';
      if (name === 'knocked') return 'hurt';
      if (name === 'dead') return 'ko';
      return actions[name] ? name : 'idle';
    },

    /**
     * Play a fighter state. name: idle | run | jump | fall | attack | smash | hurt | dodge | victory | ko | guard
     * opts: { combo, attackType, progress (0..1, drives clip time exactly), timeScale, restart, fade, key }
     */
    playState(name, o = {}) {
      const clip = this.resolveClip(name, o);
      const key = o.key ?? `${clip}|${o.attackType || ''}`;
      const progress = (typeof o.progress === 'number' && isFinite(o.progress)) ? Math.max(0, Math.min(1, o.progress)) : null;
      const restartByProgress = progress !== null && this._lastProgress >= 0 && progress + 0.08 < this._lastProgress && key === this._lastKey;
      if (clip !== this.currentName || key !== this._lastKey || o.restart || restartByProgress) {
        this.crossFade(clip, o.fade);
      }
      this._lastKey = key;
      const action = this.current;
      if (!action) return null;
      if (progress !== null) {
        action.setEffectiveTimeScale(0);
        action.time = progress * action.getClip().duration;
        this._lastProgress = progress;
      } else {
        action.setEffectiveTimeScale(o.timeScale ?? 1);
        this._lastProgress = -1;
      }
      return action;
    },

    /** Orient the whole model (yaw = facing, pitch/roll around the tumble pivot). */
    setOrientation(yaw = 0, pitch = 0, roll = 0) {
      root.rotation.set(0, yaw, 0);
      pivot.rotation.set(pitch, 0, roll, 'XYZ');
    },

    setPartVisible(slot, visible) {
      const m = parts[slot];
      if (m) {
        m.visible = visible;
        if (m.userData.outlineMesh) m.userData.outlineMesh.visible = visible;
      }
    },

    update(dt) {
      mixer.update(Math.min(0.1, Math.max(0, dt || 0)));
    },

    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      for (const m of Object.values(materials)) m.dispose();
      outlineMat.dispose();
      root.removeFromParent();
    }
  };

  inst.crossFade('idle', 0);
  mixer.update(0);
  return inst;
}

/**
 * Maps a Brawl Amped fighter object (main.js state) to a skinned animation request.
 * extra: { isVictory, isLobbyPosing, lobbyPoseName, lobbyProgress }
 * @returns {{name: string, combo?: number, attackType?: string, progress?: number, timeScale?: number}}
 */
export function fighterAnimState(f, extra = {}) {
  if (!f) return { name: 'idle' };
  if (extra.isLobbyPosing) {
    const p = extra.lobbyProgress ?? 0;
    const map = { uppercut: 'punch3', roundhouse: 'kick', victory: 'victory', special: 'smash' };
    const clip = map[extra.lobbyPoseName] || 'smash';
    return clip === 'victory' ? { name: 'victory' } : { name: clip, progress: p, key: `lobby_${clip}` };
  }
  if (f.state === 'dead') return { name: 'ko' };
  if (extra.isVictory || f.state === 'victory') return { name: 'victory' };
  if ((f.chargingSmash || 0) > 0.05) {
    // Hold the wind-up pose while charging (trembling handled by scene3d squash)
    return { name: 'smash', progress: 0.2 + Math.min(1, f.chargingSmash) * 0.16, key: 'smash_charge' };
  }
  if (f.state === 'roll') {
    if (f.rollVariant === 'spot') return { name: 'guard', key: 'spot' };
    const p = 1 - (f.stateTimer || 0) / Math.max(0.05, f.rollDur || 0.30);
    return { name: 'dodge', progress: p };
  }
  if (f.state === 'knocked') return { name: 'hurt', key: 'knocked' };
  if (f.state === 'hurt') return { name: 'hurt' };
  if (f.state === 'guard') return { name: 'guard' };
  if (f.state === 'attack' || f.state === 'special') {
    const at = f.attackType || 'light1';
    if (at === 'drink') return { name: 'idle', timeScale: 0.6, key: 'drink' };
    const p = 1 - (f.stateTimer || 0) / Math.max(0.01, f.attackDur || 0.35);
    const combo = typeof f.comboStep === 'number' ? Math.max(0, f.comboStep - 1) : 0;
    return { name: 'attack', attackType: at, combo, progress: p };
  }
  if (!f.onGround) {
    return (f.vy || 0) > 20 ? { name: 'jump' } : { name: 'fall' };
  }
  if (f.state === 'dash') return { name: 'run', timeScale: 1.45 };
  if (f.state === 'move') {
    const spd = Math.hypot(f.vx || 0, f.vz || 0);
    return { name: 'run', timeScale: spd > 0 ? Math.max(0.75, Math.min(1.35, spd / 200)) : 1 };
  }
  return { name: 'idle' };
}
