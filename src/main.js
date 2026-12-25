import './style.css';
import { Scene3D } from './scene3d.js';
import { VfxSkills } from './vfx_skills.js';
import { AudioEngine, haptics } from './audio.js';
import { STAGES } from './arenas.js';
import { ANIME_SKINS } from './skins.js';
import { ACCESSORIES } from './accessories.js';
import { ITEM_MAP, pickRandomItemDef } from './items.js';
import { COMBAT_ICONS, getPunchIconSvg, getSkillIconSvg } from './icons.js';
import { TRAILS, recordMatchResult, syncGlobalLeaderboard, loadProfile, getSettings } from './store.js';
import { mp } from './multiplayer.js';
import { initBrawlKuyUI, drawFighterHudCards, preloadHudPortraits } from './ui.js';

function syncAudioHapticsSettings(overrideSettings = null) {
  try {
    const s = overrideSettings || getSettings(loadProfile());
    if (s) {
      haptics.setEnabled(s.hapticsEnabled !== false);
      AudioEngine.setBgmTrack(s.bgmTrack || 'shonen');
    }
  } catch (_) {}
}
syncAudioHapticsSettings();

// =========================================================================
// GAME DATA
// =========================================================================
const STYLES = {
  fighter: {
    id: 'fighter', name: 'Fighter', tag: 'Seimbang',
    maxHp: 145, maxMp: 100, mpRegen: 4.5, str: 1.15, tec: 1.0, spd: 215, jmp: 445, def: 1.0, weight: 1.0,
    stats: { str: 84, tec: 62, spd: 72, jmp: 74, def: 68 },
    headGear: 'headband', bodyScale: { w: 1.04, h: 1.04, d: 1.04 }
  },
  spy: {
    id: 'spy', name: 'Spy', tag: 'Cepat',
    maxHp: 122, maxMp: 105, mpRegen: 5.0, str: 0.96, tec: 1.1, spd: 260, jmp: 495, def: 0.88, weight: 0.86,
    stats: { str: 64, tec: 78, spd: 96, jmp: 92, def: 52 },
    headGear: 'scarf', bodyScale: { w: 0.94, h: 1.0, d: 0.94 }
  },
  esper: {
    id: 'esper', name: 'Esper', tag: 'Skill MP',
    maxHp: 128, maxMp: 120, mpRegen: 6.5, str: 0.94, tec: 1.32, spd: 225, jmp: 455, def: 0.92, weight: 0.92,
    stats: { str: 60, tec: 96, spd: 76, jmp: 78, def: 58 },
    headGear: 'visor', bodyScale: { w: 0.98, h: 1.04, d: 0.98 }
  },
  armor: {
    id: 'armor', name: 'Armor', tag: 'Tank',
    maxHp: 175, maxMp: 95, mpRegen: 4.0, str: 1.24, tec: 0.96, spd: 184, jmp: 405, def: 1.28, weight: 1.38,
    stats: { str: 90, tec: 56, spd: 54, jmp: 56, def: 96 },
    headGear: 'helmet', bodyScale: { w: 1.24, h: 1.1, d: 1.2 }
  }
};

const PALETTES = ANIME_SKINS;

// =========================================================================
// INIT THREE.JS 3D SCENE + 2D HUD OVERLAY
// =========================================================================
const stageContainer = document.getElementById('stageContainer');
const hudCanvas = document.getElementById('hudCanvas');
const uiCtx = hudCanvas.getContext('2d');
const scene3d = new Scene3D(stageContainer);
const vfx = new VfxSkills(scene3d);

const PracticeLab = {
  active: false,
  collapsed: false,
  infMp: false,
  dummyMode: 'fight', // 'stand' (DIAM) | 'guard' (GUARD) | 'fight' (LAWAN)
  el: null,
  styleEl: null,
  btnToggle: null,
  btnInfMp: null,
  btnDummy: null,
  btnAcc: null,
  accTagEl: null,
  btnReset: null,
  lastPosKey: 0
};

let canvasW = 390, canvasH = 844, dpr = 1;
function resizeAll() {
  const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
  const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  canvasW = Math.max(300, Math.floor(vw || window.innerWidth));
  canvasH = Math.max(300, Math.floor(vh || window.innerHeight));
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  hudCanvas.width = Math.floor(canvasW * dpr);
  hudCanvas.height = Math.floor(canvasH * dpr);
  uiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scene3d.resize(canvasW, canvasH);
  if (PracticeLab.active) positionPracticeLabBar();
}
window.addEventListener('resize', resizeAll);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', resizeAll);
}
window.addEventListener('orientationchange', () => {
  resizeAll();
  setTimeout(resizeAll, 150);
  setTimeout(resizeAll, 400);
});
resizeAll();

const Cam = { x: 0, y: 290, z: 455, tx: 0, ty: 10, tz: 0, shake: 0, shakeX: 0, shakeY: 0 };
const Config = { style: 'fighter', accessory: 'blaze', palette: 'crimson', trail: 'gold', title: 'Rookie Brawler', nickname: 'Fighter', stage: 'colosseum', mode: 'ffa', difficulty: 'normal', camShake: true, gfxQuality: 'high' };
const Game = {
  phase: 'lobby', timer: 120, countdown: 2.4, hitstop: 0, time: 0,
  slowMoTimer: 0, timeScale: 1, climaxStarted: false, bottlesShattered: 0,
  suddenDeath: false, firstStrikeDone: false, readyAnnounced: false,
  dramaticFinishPending: false, dramaticFinishTimer: 0, dramaticTarget: null,
  isOnline: false, mpSyncAccum: 0, maxCombo: 0,
  lobbySpin: 0, lobbyAutoSpin: true,
  fighters: [], clones: [], vortices: [], items: [], projectiles: [], particles: [], popups: [], killFeed: [],
  itemSpawnTimer: 4.5, comboDisplay: { count: 0, dmg: 0, timer: 0, moveName: '', rank: '' }, lockedTargetId: null
};
vfx.attach({ cam: Cam, game: Game, config: Config });

let dramaticOverlayTimeoutId = null;
let tutMoveAccum = 0;
let tutMoveEmitCd = 0;

function emitTutEvent(type) {
  try {
    if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('brawl:tut-event', { detail: { type } }));
    }
  } catch (_) {}
}

// =========================================================================
// HARD iOS WEBKIT ZOOM & GESTURE LOCK (prevents 2-thumb pinch/dbl-tap zoom!)
// =========================================================================
['gesturestart', 'gesturechange', 'gestureend'].forEach((evt) => {
  document.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
});
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchstart', (e) => {
  if (e.touches.length > 1 && !e.target.closest('.lobby-sheet')) {
    if (!e.target.closest('button, .joy-zone')) e.preventDefault();
  }
}, { passive: false });

// =========================================================================
// MULTI-TOUCH MOBILE CONTROLS (WILD RIFT ARC + SMART GRD/ROLL + INPUT BUFFER)
// =========================================================================
const Input = {
  joyX: 0, joyZ: 0, joyMag: 0, joyPointerId: null, joyOriginX: 0, joyOriginY: 0,
  guardHeld: false, grdRollDown: false, grdRollTime: 0,
  smashHeld: false, smashHoldTime: 0, smashReleasedCharge: 0,
  justPressed: { light: false, heavyTap: false, special: false, jump: false, roll: false, pickup: false, amp: false },
  buffer: { action: null, timer: 0 },
  keys: {},
  pushBuffer(action) { this.buffer.action = action; this.buffer.timer = 0.17; },
  getMoveVec() {
    let mx = this.joyX, mz = this.joyZ;
    if (this.keys['KeyA'] || this.keys['ArrowLeft'])  mx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;
    if (this.keys['KeyW'] || this.keys['ArrowUp'])    mz -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown'])  mz += 1;
    const mag = Math.hypot(mx, mz);
    if (mag > 1) { mx /= mag; mz /= mag; }
    return { x: mx, z: mz, mag: Math.min(1, mag) };
  },
  isGuard() { return this.guardHeld || !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']); },
  consume(a) { if (this.justPressed[a]) { this.justPressed[a] = false; return true; } return false; }
};

const joyZone = document.getElementById('joyZone');
const joyBase = document.getElementById('joyBase');
const joyKnob = document.getElementById('joyKnob');
const JOY_RADIUS = 50;

function resetJoystickVisual() {
  joyBase.style.left = ''; joyBase.style.top = ''; joyBase.style.bottom = '';
  joyBase.classList.remove('sprinting', 'active');
  joyKnob.style.transform = 'translate3d(0px, 0px, 0)';
  Input.joyX = 0; Input.joyZ = 0; Input.joyMag = 0; Input.joyPointerId = null;
}

joyZone.addEventListener('pointerdown', (e) => {
  if (Input.joyPointerId !== null) return;
  e.preventDefault(); joyZone.setPointerCapture(e.pointerId); Input.joyPointerId = e.pointerId;
  joyBase.classList.add('active');
  const rect = joyZone.getBoundingClientRect();
  const lx = Math.max(64, Math.min(rect.width - 64, e.clientX - rect.left));
  const ly = Math.max(64, Math.min(rect.height - 64, e.clientY - rect.top));
  Input.joyOriginX = rect.left + lx; Input.joyOriginY = rect.top + ly;
  joyBase.style.left = (lx - 60) + 'px'; joyBase.style.top = (ly - 60) + 'px'; joyBase.style.bottom = 'auto';
  updateJoy(e.clientX, e.clientY);
});

function updateJoy(cx, cy) {
  const dx = cx - Input.joyOriginX, dy = cy - Input.joyOriginY;
  const dist = Math.hypot(dx, dy), clamped = Math.min(JOY_RADIUS, dist), ang = Math.atan2(dy, dx);
  const kx = Math.cos(ang) * clamped, ky = Math.sin(ang) * clamped;
  joyKnob.style.transform = `translate3d(${kx}px, ${ky}px, 0)`;
  const mag = clamped / JOY_RADIUS;
  if (mag < 0.14) { Input.joyX = 0; Input.joyZ = 0; Input.joyMag = 0; joyBase.classList.remove('sprinting'); }
  else { Input.joyX = kx / JOY_RADIUS; Input.joyZ = ky / JOY_RADIUS; Input.joyMag = mag; joyBase.classList.toggle('sprinting', mag >= 0.85); }
}
joyZone.addEventListener('pointermove', (e) => { if (e.pointerId === Input.joyPointerId) { e.preventDefault(); updateJoy(e.clientX, e.clientY); } });
const endJoy = (e) => { if (e.pointerId === Input.joyPointerId) { e.preventDefault(); resetJoystickVisual(); } };
joyZone.addEventListener('pointerup', endJoy); joyZone.addEventListener('pointercancel', endJoy);

function triggerTactileFeedback(btnEl, kind = 'tap') {
  AudioEngine.playBtnPress?.(kind);
  if (!btnEl) return;
  btnEl.classList.remove('is-tactile-press');
  void btnEl.offsetWidth;
  btnEl.classList.add('is-tactile-press');
  if (btnEl._tacPressTimer) clearTimeout(btnEl._tacPressTimer);
  btnEl._tacPressTimer = setTimeout(() => {
    btnEl.classList.remove('is-tactile-press');
  }, 150);

  const oldRipple = btnEl.querySelector('.tac-ripple');
  if (oldRipple) oldRipple.remove();
  const ripple = document.createElement('span');
  ripple.className = 'tac-ripple';
  btnEl.appendChild(ripple);
  setTimeout(() => {
    if (ripple.parentNode) ripple.remove();
  }, 380);
}

// Keep haptics & BGM track synced live whenever the player interacts with Settings modal
document.getElementById('settingsModal')?.addEventListener('click', () => {
  setTimeout(() => syncAudioHapticsSettings(), 30);
});

function bindBtn(id, onDown, onUp, tactileKind = 'tap') {
  const el = document.getElementById(id);
  if (!el) return;
  const d = (e) => {
    e.preventDefault();
    el.classList.add('pressed');
    triggerTactileFeedback(el, tactileKind);
    onDown();
  };
  const u = (e) => { e.preventDefault(); el.classList.remove('pressed'); if (onUp) onUp(); };
  el.addEventListener('pointerdown', d); el.addEventListener('pointerup', u);
  el.addEventListener('pointerleave', u); el.addEventListener('pointercancel', u);
}
bindBtn('actPunch',  () => { Input.justPressed.light = true; Input.pushBuffer('light'); }, null, 'attack');
bindBtn('actSkill',  () => { Input.justPressed.special = true; Input.pushBuffer('special'); }, null, 'skill');
bindBtn('actJump',   () => { Input.justPressed.jump = true; Input.pushBuffer('jump'); }, null, 'jump');
bindBtn('actPickup', () => { Input.justPressed.pickup = true; }, null, 'tap');
bindBtn('actAmp',    () => { Input.justPressed.amp = true; }, null, 'special');
bindBtn('ampBar',    () => { Input.justPressed.amp = true; }, null, 'special');
bindBtn('actGuardRoll',
  () => {
    const p1 = Game.fighters[0];
    // Zero-delay Brawlhalla Chase Dodge or Air Spot-Dodge / Gravity Cancel setup!
    if (p1 && p1.isPlayer && Game.phase === 'playing' && (p1.chaseDodgeTimer > 0 || !p1.onGround)) {
      Input.justPressed.roll = true;
      Input.pushBuffer('roll');
      Input.grdRollDown = false;
      Input.grdRollTime = 0;
      Input.guardHeld = false;
      return;
    }
    Input.grdRollDown = true; Input.grdRollTime = 0; Input.guardHeld = true;
  },
  () => {
    if (Input.grdRollDown) {
      if (Input.grdRollTime < 0.19) Input.justPressed.roll = true;
      Input.grdRollDown = false; Input.grdRollTime = 0; Input.guardHeld = false;
    }
  },
  'guard'
);
bindBtn('actSmash',
  () => {
    const p1 = Game.fighters[0];
    // Zero-delay BANTING (Grab/Suplex), Aerial Recovery/Ground Pound, Gravity Cancel, or Combo Branch immediately on pointerdown!
    if (p1 && p1.isPlayer && Game.phase === 'playing') {
      const instantBranch = !p1.onGround || p1.gcWindow > 0 || p1.dashing || p1.comboWindow > 0
        || (p1.state === 'roll' && p1.rollVariant === 'chase')
        || (!p1.weapon && findGrabbableTarget(p1, 76));
      if (instantBranch) {
        Input.justPressed.heavyTap = true;
        Input.pushBuffer('heavyTap');
        Input.smashHeld = false;
        Input.smashHoldTime = 0;
        return;
      }
    }
    Input.smashHeld = true; Input.smashHoldTime = 0;
  },
  () => {
    if (Input.smashHeld) {
      Input.smashHeld = false;
      if (Input.smashHoldTime >= 0.20) Input.smashReleasedCharge = Math.min(1, Input.smashHoldTime / 0.58);
      else { Input.justPressed.heavyTap = true; Input.pushBuffer('heavyTap'); }
      Input.smashHoldTime = 0;
    }
  },
  'heavy'
);

// Swipe-to-rotate 3D character in Lobby
let swipePtr = null, swipeLastX = 0;
const shellEl = document.querySelector('.mobile-shell');
shellEl.addEventListener('pointerdown', (e) => {
  if (Game.phase !== 'lobby' || e.target.closest('.glass-card, .dash-stack, .modal-backdrop, button, input, select')) return;
  swipePtr = e.pointerId; swipeLastX = e.clientX; Game.lobbyAutoSpin = false;
});
shellEl.addEventListener('pointermove', (e) => {
  if (Game.phase !== 'lobby' || e.pointerId !== swipePtr) return;
  Game.lobbySpin += (e.clientX - swipeLastX) * 0.015; swipeLastX = e.clientX;
});
const endSwipe = (e) => { if (e.pointerId === swipePtr) swipePtr = null; };
shellEl.addEventListener('pointerup', endSwipe); shellEl.addEventListener('pointercancel', endSwipe);

window.addEventListener('keydown', (e) => {
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code) || e.key === ' ') { if (Game.phase !== 'lobby') e.preventDefault(); }
  if (e.repeat) return;
  Input.keys[e.code] = true;
  const p1 = Game.fighters[0];
  if (e.code === 'KeyJ' || e.code === 'KeyZ') { Input.justPressed.light = true; Input.pushBuffer('light'); }
  if (e.code === 'KeyK' || e.code === 'KeyX') {
    if (p1 && p1.isPlayer && Game.phase === 'playing' && (!p1.onGround || p1.gcWindow > 0 || (p1.state === 'roll' && p1.rollVariant === 'chase'))) {
      Input.justPressed.heavyTap = true; Input.pushBuffer('heavyTap');
    } else {
      Input.smashHeld = true; Input.smashHoldTime = 0;
    }
  }
  if (e.code === 'KeyL' || e.code === 'KeyC') { Input.justPressed.special = true; Input.pushBuffer('special'); }
  if (e.code === 'Space' || e.code === 'KeyV') { Input.justPressed.jump = true; Input.pushBuffer('jump'); }
  if (e.code === 'KeyR' || ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && p1 && p1.isPlayer && (p1.chaseDodgeTimer > 0 || !p1.onGround))) {
    Input.justPressed.roll = true; Input.pushBuffer('roll');
  }
  if (e.code === 'KeyQ') Input.justPressed.amp = true;
}, { capture: true, passive: false });
window.addEventListener('keyup', (e) => {
  Input.keys[e.code] = false;
  if ((e.code === 'KeyK' || e.code === 'KeyX') && Input.smashHeld) {
    Input.smashHeld = false;
    if (Input.smashHoldTime >= 0.28) Input.smashReleasedCharge = Math.min(1, Input.smashHoldTime / 0.70);
    else { Input.justPressed.heavyTap = true; Input.pushBuffer('heavyTap'); }
    Input.smashHoldTime = 0;
  }
});

// =========================================================================
// STAGE COLLISION & FIGHTER ENTITIES
// =========================================================================
function getStage() { return STAGES[Config.stage] || STAGES.colosseum; }
function getGroundHeightAt(x, z, currentY) {
  let bestY = -9999;
  for (const p of getStage().platforms) {
    if (x >= p.x - p.w*0.5 && x <= p.x + p.w*0.5 && z >= p.z - p.d*0.5 && z <= p.z + p.d*0.5 && currentY >= p.y - 18 && p.y > bestY) bestY = p.y;
  }
  return bestY;
}
function isSafeFloor(x, z) {
  for (const p of getStage().platforms) {
    if (p.isMain && x >= p.x - p.w*0.44 && x <= p.x + p.w*0.44 && z >= p.z - p.d*0.44 && z <= p.z + p.d*0.44) return true;
  }
  return false;
}
function resolvePillarCollisions(f) {
  const r = 17;
  for (const p of getStage().platforms) {
    if (p.y <= 0) continue;
    if (f.y < p.y - 14 && f.y + 46 > p.y - p.h) {
      const hw = p.w*0.5 + r, hd = p.d*0.5 + r, dx = f.x - p.x, dz = f.z - p.z;
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
        const ox = hw - Math.abs(dx), oz = hd - Math.abs(dz);
        const wallBounce = (f.state === 'knocked' && Math.hypot(f.vx, f.vz) > 180 && f.wallBounceCd <= 0);
        if (ox < oz) { f.x += dx >= 0 ? ox : -ox; f.vx = wallBounce ? -f.vx * 0.75 : -f.vx * 0.2; }
        else         { f.z += dz >= 0 ? oz : -oz; f.vz = wallBounce ? -f.vz * 0.75 : -f.vz * 0.2; }
        if (wallBounce) {
          f.wallBounceCd = 0.6; f.vy = Math.max(f.vy, 235); f.onGround = false; f.stateTimer = Math.max(f.stateTimer, 0.55); f.hp = Math.max(1, f.hp - 8);
          AudioEngine.hitHeavy(); Cam.shake = Math.max(Cam.shake, 7);
          spawnRingBurst(f.x, f.y + 24, f.z, '#38bdf8', 58); spawnPopup(f.x, f.y + 64, f.z, 'WALL BOUNCE!', '#38bdf8', 1.15);
        }
      }
    }
  }
}

const MAX_JUMPS = 3;

function getDamageColorTier(f) {
  const hpRatio = Math.max(0, Math.min(1, (f?.hp ?? 100) / Math.max(1, f?.maxHp ?? 100)));
  if (hpRatio > 0.75) return { tier: 'white',   color: '#f8fafc', hex: 0xf8fafc, kbMult: 1.00, pulse: false, smoke: false, label: 'FRESH' };
  if (hpRatio > 0.50) return { tier: 'yellow',  color: '#facc15', hex: 0xfacc15, kbMult: 1.18, pulse: false, smoke: false, label: 'WARM' };
  if (hpRatio > 0.30) return { tier: 'orange',  color: '#fb923c', hex: 0xfb923c, kbMult: 1.38, pulse: false, smoke: true,  label: 'HOT' };
  if (hpRatio > 0.15) return { tier: 'red',     color: '#ef4444', hex: 0xef4444, kbMult: 1.62, pulse: false, smoke: true,  label: 'DANGER' };
  return                     { tier: 'crimson', color: '#b91c1c', hex: 0xb91c1c, kbMult: 1.88, pulse: true,  smoke: true,  label: 'CRIT' };
}

function getNearestEdgeDir(x, z) {
  const mainPlat = getStage().platforms.find(p => p.isMain) || { x: 0, z: 0, w: 540, d: 420 };
  const hw = mainPlat.w * 0.5, hd = mainPlat.d * 0.5;
  const rx = x - mainPlat.x, rz = z - mainPlat.z;
  const dPosX = Math.max(0, hw - rx);
  const dNegX = Math.max(0, hw + rx);
  const dPosZ = Math.max(0, hd - rz);
  const dNegZ = Math.max(0, hd + rz);
  const minD = Math.min(dPosX, dNegX, dPosZ, dNegZ);
  if (minD === dPosX) return { x: 1, z: 0 };
  if (minD === dNegX) return { x: -1, z: 0 };
  if (minD === dPosZ) return { x: 0, z: 1 };
  return { x: 0, z: -1 };
}

function createFighter(opts) {
  const style = STYLES[opts.style] || STYLES.fighter;
  const acc = ACCESSORIES[opts.accessory] || ACCESSORIES.blaze;
  const pal = PALETTES.find(p => p.id === opts.palette) || PALETTES[0];
  const trailObj = TRAILS[opts.trail || 'gold'];
  const fighter = {
    id: opts.id, name: opts.name, isPlayer: !!opts.isPlayer, isRemote: !!opts.isRemote, team: opts.team,
    style, accessory: acc, palette: pal, trailColor: trailObj ? trailObj.color : null,
    x: opts.x, y: 0, z: opts.z, vx: 0, vy: 0, vz: 0, facing: opts.facing || 0, onGround: true,
    maxJumps: MAX_JUMPS, jumpsLeft: MAX_JUMPS, recoveryUsed: false,
    hp: style.maxHp, hpGhost: style.maxHp, maxHp: style.maxHp, mp: style.maxMp * 0.55, maxMp: style.maxMp,
    skillCd: 0, skillMaxCd: 6.0,
    amp: 0, ampedTimer: 0, _ampReadyNotified: false, _ampAuraAcc: 0, _ampBoltCd: 0, lives: 3, eliminated: false,
    state: 'idle', stateTimer: 0, attackType: null, attackDur: 0, attackHitDone: false,
    comboStep: 0, comboWindow: 0, counterWindow: 0, dashing: false, rollCd: 0, wallBounceCd: 0, chargingSmash: 0,
    // Brawlhalla Chase Dodge, Gravity Cancel, True Combo/String & Multi-hit state
    chaseDodgeTimer: 0, lastHitTargetId: null, rollVariant: 'roll', rollDur: 0.30, chaseCancelElapsed: 0, chaseGhostStep: 0,
    gcWindow: 0, gcSuspendTimer: 0, airDodgeCd: 0,
    hitstun: 0, stringGraceTimer: 0, trueComboCount: 0, stringCount: 0, comboTargetId: null,
    bootsStep: 0, damageTier: null,
    stunTimer: 0, freezeTimer: 0, attackHitSet: null, rasenganDetonated: false,
    guardTime: 0, guardStamina: 100, invuln: 0, flashTimer: 0, weapon: null, lastHitBy: null, lastHitTime: 0,
    kos: 0, ringOuts: 0, damageDealt: 0, animTime: Math.random() * 10, tumbleAngle: 0,
    multiKillCount: 0, multiKillTimer: 0, killStreak: 0,
    remoteTarget: null,
    pose: { bob: 0, bp: 0, br: 0, by: 0, lap: 0, rap: 0, lar: 0.16, rar: -0.16, llp: 0, rlp: 0, sqY: 1.0 },
    ai: { thinkTimer: Math.random() * 0.25, strafeDir: Math.random() < 0.5 ? 1 : -1, wantGuard: 0, comboChainStage: 0, wantGcFollowup: false }
  };
  fighter.damageTier = getDamageColorTier(fighter);
  return fighter;
}

function findLockTarget(f, maxRange = 240) {
  let best = null, bestDist = maxRange;
  for (const o of Game.fighters) {
    if (o === f || o.eliminated || o.state === 'dead' || o.team === f.team) continue;
    const d = Math.hypot(o.x - f.x, o.z - f.z);
    if (d < bestDist) { bestDist = d; best = o; }
  }
  return best;
}
function applyAutoAim(f, maxRange = 195) { const t = findLockTarget(f, maxRange); if (t) f.facing = Math.atan2(t.x - f.x, t.z - f.z); }
function findNearbyItem(f, maxDist = 135) {
  let idx = -1, best = maxDist;
  for (let i = 0; i < Game.items.length; i++) {
    const it = Game.items[i];
    const d = Math.hypot(it.x - f.x, it.z - f.z);
    if (d < best && Math.abs(it.y - f.y) < 68) { best = d; idx = i; }
  }
  return idx;
}

// =========================================================================
// VFX, ITEMS (10 GETAMPED & POP-CULTURE ITEMS) & DEEP COMBAT
// =========================================================================
function spawnParticles(x, y, z, color, count = 8, speed = 170, size = 7, life = 0.42, gravity = 460) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, spd = speed * (0.4 + Math.random() * 0.8);
    Game.particles.push({ x, y, z, vx: Math.cos(a)*spd, vy: (Math.random()*0.9+0.2)*speed, vz: Math.sin(a)*spd, color, size: size*(0.65+Math.random()*0.7), life, maxLife: life, gravity });
  }
}
function spawnRingBurst(x, y, z, color, radius = 62) { Game.particles.push({ type: 'ring', x, y, z, radius: 10, maxRadius: radius, color, life: 0.3, maxLife: 0.3 }); }
function spawnPopup(x, y, z, text, color = '#ffffff', scale = 1.0) { Game.popups.push({ x, y, z, vy: 64, text, color, scale, life: 0.9, maxLife: 0.9 }); }
function addKillFeed(text, color = '#f97316') { Game.killFeed.unshift({ text, color, life: 4.0 }); if (Game.killFeed.length > 3) Game.killFeed.pop(); }

function spawnRandomItem(forceType = null) {
  if (Game.items.length >= 4) return;
  const mainPlats = getStage().platforms.filter(p => p.isMain);
  const plat = mainPlats[Math.floor(Math.random() * mainPlats.length)];
  const def = (forceType && ITEM_MAP[forceType]) ? ITEM_MAP[forceType] : pickRandomItemDef();
  const x = plat.x + (Math.random() - 0.5) * (plat.w * 0.56);
  const z = plat.z + (Math.random() - 0.5) * (plat.d * 0.56);
  Game.items.push({ ...def, x, y: 175, z, vy: 0, rot: 0, life: 30 });
  spawnPopup(x, 78, z, def.name + '!', def.color, 0.95);
}

function tryPickupOrThrow(f, allowPickup = true, allowThrow = true) {
  if (allowPickup && !f.weapon) {
    const idx = findNearbyItem(f, 135);
    if (idx >= 0) {
      const it = Game.items.splice(idx, 1)[0];
      // Magnetic 1-2 tile step toward item so pickup feels crisp & responsive!
      f.facing = Math.atan2(it.x - f.x, it.z - f.z);
      f.x += (it.x - f.x) * 0.32; f.z += (it.z - f.z) * 0.32;
      AudioEngine.pickup();
      if (f.isPlayer) haptics.pickup();
      spawnRingBurst(it.x, it.y + 8, it.z, it.color || '#fde047', 44);
      f.weapon = { type: it.type, ammo: it.ammo || 1, name: it.name };
      spawnPopup(f.x, f.y + 62, f.z, it.type === 'bottle' ? 'BOTOL DARAH!' : it.name.toUpperCase() + '!', it.color || '#fbbf24', 1.0);
      return true;
    }
  }
  if (allowThrow && f.weapon) {
    const w = f.weapon; f.weapon = null;
    if (f.isPlayer) applyAutoAim(f, 340);
    AudioEngine.swing();
    itemAudio(w.type === 'bottle' ? 'emptyBottle' : w.type);
    const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
    const isBottle = w.type === 'emptyBottle' || w.type === 'bottle';
    const isBomb = w.type === 'bomb' || w.type === 'iceOrb';
    Game.projectiles.push({
      kind: isBomb ? w.type : (isBottle ? 'emptyBottle' : 'thrownWeapon'),
      weaponType: w.type, owner: f,
      x: f.x + fx*24, y: f.y + 32, z: f.z + fz*24,
      vx: fx * (isBottle ? 460 : 375), vy: isBomb ? 215 : (isBottle ? 155 : 130), vz: fz * (isBottle ? 460 : 375),
      radius: isBottle ? 19 : 18, life: isBomb ? 1.8 : 1.25,
      color: w.type === 'iceOrb' ? '#38bdf8' : (w.type === 'bomb' ? '#f97316' : (isBottle ? '#bae6fd' : '#f59e0b'))
    });
    f.state = 'attack'; f.attackType = 'throw'; f.attackDur = 0.26; f.stateTimer = 0.26; f.attackHitDone = true;
    if (f.isPlayer && isBottle) spawnPopup(f.x, f.y + 58, f.z, 'LEMPAR BOTOL!', '#bae6fd', 1.0);
    return true;
  }
  return false;
}

function activateAmpedOverdrive(f) {
  if (!f || f.amp < 100 || f.state === 'dead' || f.eliminated) return;
  f.amp = 0;
  f._ampReadyNotified = false;
  f._ampAuraAcc = 0;
  f._ampBoltCd = 0;
  f.ampedTimer = 8.0;
  // Clutch combo-breaker: snap out of hurt/knocked/stun/freeze/hitstun cleanly
  f.state = 'idle';
  f.stateTimer = 0;
  f.attackType = null;
  f.stunTimer = 0;
  f.freezeTimer = 0;
  f.hitstun = 0;
  f.tumbleAngle = 0;
  f.chargingSmash = 0;
  f.dashing = false;
  f.invuln = Math.max(f.invuln, 0.72);
  f.mp = Math.min(f.maxMp, f.mp + 45);

  AudioEngine.ampBurst?.();
  Cam.shake = Math.max(Cam.shake, 14);
  Game.hitstop = Math.max(Game.hitstop, 0.14);
  triggerImpactFlash('flash-gold');
  vfx.ampOverdriveBurst(f);
  scene3d.spawnShockwaveDome?.(f.x, f.y + 20, f.z, '#fbbf24', 155);
  scene3d.spawnImpactStarburst?.(f.x, f.y + 26, f.z, '#22d3ee', 1.65);
  spawnRingBurst(f.x, f.y + 18, f.z, '#fbbf24', 155);
  spawnParticles(f.x, f.y + 24, f.z, '#fde047', 24, 270, 10, 0.6, 120);
  spawnPopup(f.x, f.y + 74, f.z, 'AMP OVERDRIVE!', '#fde047', 1.4);

  if (f.isPlayer) {
    haptics.hitHeavy?.();
    AudioEngine.announce?.('unstoppable');
    if (typeof window !== 'undefined' && typeof window.showMatchBanner === 'function') {
      window.showMatchBanner('AMP OVERDRIVE!', 'POWER MAX +25% DMG', '#fbbf24');
    } else {
      showEsportsBanner('AMP OVERDRIVE!', 'POWER MAX +25% DMG', 'finish', 1550);
    }
    syncMobileButtons(f);
  }

  // Radial clutch combo-breaker knockback to nearby enemies (radius 155)
  damageClonesInRadius(f, f.x, f.y + 24, f.z, 155, 40);
  for (const o of Game.fighters) {
    if (o === f || o.eliminated || o.state === 'dead' || o.team === f.team) continue;
    const dx = o.x - f.x, dz = o.z - f.z, dist = Math.hypot(dx, dz);
    if (dist <= 155 && Math.abs((o.y + 24) - (f.y + 24)) <= 88) {
      const dl = dist > 0.5 ? dist : 1;
      const nx = dist > 0.5 ? (dx / dl) : Math.sin(f.facing || 0);
      const nz = dist > 0.5 ? (dz / dl) : Math.cos(f.facing || 0);
      applyHit3D(f, o, 16, nx * 460, nz * 460, 290, true, '#fbbf24', true, false);
    }
  }
}

// =========================================================================
// AAA ESPORTS DRAMA HUD HELPERS (IMPACT FLASH, KO BANNER, COMBO STYLE RANK)
// =========================================================================
const impactFlashEl = document.getElementById('impactFlash');
const koBannerEl = document.getElementById('koBanner'), koBannerMainEl = document.getElementById('koBannerMain'), koBannerSubEl = document.getElementById('koBannerSub');
const comboWidgetEl = document.getElementById('comboRankWidget'), comboBadgeEl = document.getElementById('comboRankBadge');
const comboHitCountEl = document.getElementById('comboHitCount'), comboMoveLblEl = document.getElementById('comboMoveLbl');
const comboDmgTxtEl = document.getElementById('comboDmgTxt'), comboTimerFillEl = document.getElementById('comboTimerFill');
let flashTimerId = null, bannerTimerId = null;

// Skill VFX helpers: map the attacker's current move to a hit-spark family (lookup table, no per-hit allocations)
const VFX_HIT_TYPES = {
  special_katana: 'blade', special_scythe: 'blade', special_shadow: 'blade',
  batLight: 'blunt', batHeavy: 'blunt', hammerLight: 'blunt', hammerHeavy: 'blunt', special_giant: 'blunt',
  suplex: 'blunt', chargeSmash: 'blunt', airGroundPound: 'blunt', airHeavy: 'blunt',
  special_chidori: 'electric', mjolnirLight: 'electric', mjolnirHeavy: 'electric',
  special_blaze: 'fire', special_heatvision: 'fire', special_boots: 'fire',
  special_frost: 'ice',
  special_dragon: 'energy', special_repulsor: 'energy', special_cannon: 'energy', special_rasengan: 'energy', special_wings: 'energy', airRecovery: 'energy',
  special_batarang: 'metal', shieldThrow: 'metal'
};
const VFX_COLOR_HIT_TYPES = { '#fbbf24': 'metal', '#38bdf8': 'metal', '#bae6fd': 'glass', '#f97316': 'fire', '#ef4444': 'fire', '#c084fc': 'energy', '#a855f7': 'electric', '#06b6d4': 'energy', '#67e8f9': 'ice' };
function vfxHitType(attacker, color) {
  const t = attacker && attacker.attackType;
  if (t && VFX_HIT_TYPES[t]) return VFX_HIT_TYPES[t];
  if (!t && VFX_COLOR_HIT_TYPES[color]) return VFX_COLOR_HIT_TYPES[color]; // projectile hits (owner no longer attacking)
  return 'fist';
}
// Defensive optional skill audio (AudioEngine.skillVoice / skillSfx are owned by the audio module)
function skillAudio(fnName, id) {
  try { AudioEngine[fnName]?.(id); } catch (_) {}
}
// Defensive item signature SFX; {fallback:false} because the generic synth (swing/explosion/shatter) also plays
const ITEM_SFX_TYPES = { pistol: 1, bat: 1, hammer: 1, bomb: 1, iceOrb: 1, emptyBottle: 1 };
const ITEM_SFX_OPTS = { fallback: false };
function itemAudio(type) {
  if (!ITEM_SFX_TYPES[type]) return;
  try { AudioEngine.itemSfx?.(type, ITEM_SFX_OPTS); } catch (_) {}
}

function triggerImpactFlash(variant = 'flash-gold') {
  if (!impactFlashEl) return;
  impactFlashEl.className = `impact-flash ${variant} active`;
  clearTimeout(flashTimerId);
  flashTimerId = setTimeout(() => impactFlashEl.classList.remove('active'), 170);
}

function showEsportsBanner(title, sub = '', variant = 'ko', durationMs = 1350) {
  if (!koBannerEl || !koBannerMainEl) return;
  koBannerMainEl.textContent = title;
  if (koBannerSubEl) koBannerSubEl.textContent = sub;
  koBannerEl.className = `ko-banner ${variant}`;
  clearTimeout(bannerTimerId);
  bannerTimerId = setTimeout(() => koBannerEl.classList.add('hidden'), durationMs);
}

function broadcastBanner(title, sub = '', variant = 'gold', fallbackVariant = 'ko', durationMs = 1350) {
  if (typeof window !== 'undefined' && typeof window.showMatchBanner === 'function') {
    window.showMatchBanner(title, sub, variant);
  } else {
    showEsportsBanner(title, sub, fallbackVariant, durationMs);
  }
}

function getComboStyleRank(hits) {
  if (hits >= 12) return 'SSS';
  if (hits >= 9) return 'SS';
  if (hits >= 6) return 'S';
  if (hits >= 5) return 'A';
  if (hits >= 4) return 'B';
  if (hits >= 3) return 'C';
  return 'D';
}

function syncComboRankHUD() {
  if (!comboWidgetEl) return;
  const cd = Game.comboDisplay;
  if (Game.phase !== 'playing' || cd.count < 2 || cd.timer <= 0) {
    comboWidgetEl.classList.add('hidden');
    return;
  }
  const rank = getComboStyleRank(cd.count);
  comboWidgetEl.classList.remove('hidden');
  comboWidgetEl.classList.toggle('rank-sss-glow', rank === 'SSS');
  if (comboBadgeEl) {
    comboBadgeEl.textContent = rank;
    comboBadgeEl.dataset.rank = rank;
    comboBadgeEl.className = `combo-rank-badge rank-${rank.toLowerCase()}`;
  }
  if (comboHitCountEl) comboHitCountEl.textContent = `${cd.count} HIT`;
  if (comboMoveLblEl) comboMoveLblEl.textContent = cd.moveName || 'COMBO';
  if (comboDmgTxtEl) comboDmgTxtEl.textContent = `${Math.round(cd.dmg)} DMG`;
  if (comboTimerFillEl) comboTimerFillEl.style.width = `${Math.max(0, Math.min(100, (cd.timer / 2.2) * 100))}%`;
}

// =========================================================================
// GETAMPED GRAB & SUPLEX (BANTING) — BREAKS GUARD & SENDS ENEMIES FLYING!
// =========================================================================
function findGrabbableTarget(f, maxDist = 76) {
  let best = null, bestD = maxDist;
  for (const t of Game.fighters) {
    if (t === f || t.eliminated || t.state === 'dead' || t.invuln > 0 || t.team === f.team) continue;
    if (Math.abs(t.y - f.y) > 42) continue;
    const d = Math.hypot(t.x - f.x, t.z - f.z);
    const vulnerable = t.state === 'guard' || t.state === 'hurt' || t.freezeTimer > 0 || t.stunTimer > 0 || d < 54;
    if (vulnerable && d < bestD) { bestD = d; best = t; }
  }
  return best;
}

function startGrabSuplex(f, target) {
  f.facing = Math.atan2(target.x - f.x, target.z - f.z);
  const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
  f.state = 'attack'; f.attackType = 'suplex'; f.attackDur = 0.50; f.stateTimer = 0.50; f.attackHitDone = true;
  f.invuln = Math.max(f.invuln, 0.35); f.dashing = false; f.vx *= 0.2; f.vz *= 0.2;
  target.x = f.x + fx * 26; target.z = f.z + fz * 26; target.y = f.y + 18;
  target.state = 'knocked'; target.stateTimer = 0.72; target.guardStamina = Math.max(0, target.guardStamina - 50);
  AudioEngine.grab?.();
  AudioEngine.suplex?.();
  triggerImpactFlash('flash-gold');
  scene3d.spawnImpactStarburst?.(target.x, target.y + 20, target.z, '#fde047', 1.45);
  scene3d.spawnShockwaveDome?.(target.x, target.y + 12, target.z, '#fb923c', 96);
  spawnRingBurst(target.x, target.y + 10, target.z, '#fde047', 88);
  spawnPopup(f.x, f.y + 72, f.z, 'BANTING SUPLEX!', '#fde047', 1.32);
  if (f.isPlayer) Game.comboDisplay.moveName = 'BANTING SUPLEX!';
  applyHit3D(f, target, Math.round(28 * f.style.str), fx * 480, fz * 480, 290, true, '#fde047', true, true);
  if (Game.isOnline && mp.inRoom && f.isPlayer) {
    mp.sendEvent({ type: 'grab_suplex', targetId: target.id, x: target.x, z: target.z });
  }
}

function startChaseDodge(f) {
  if (f.state === 'dead' || f.state === 'hurt' || f.state === 'knocked' || f.stunTimer > 0 || f.freezeTimer > 0) return false;
  const mv = f.isPlayer ? Input.getMoveVec() : { x: 0, z: 0, mag: 0 };
  const target = Game.fighters.find((o) => o.id === f.lastHitTargetId && !o.eliminated && o.state !== 'dead') || findLockTarget(f, 340);
  let dx = Math.sin(f.facing), dz = Math.cos(f.facing);
  if (f.isPlayer && mv.mag > 0.25) {
    dx = mv.x / mv.mag; dz = mv.z / mv.mag;
  } else if (target) {
    const tx = target.x - f.x, tz = target.z - f.z, tl = Math.hypot(tx, tz) || 1;
    dx = tx / tl; dz = tz / tl;
  }
  f.facing = Math.atan2(dx, dz);
  f.chaseDodgeTimer = 0;
  f.state = 'roll';
  f.rollVariant = 'chase';
  f.rollDur = 0.20;
  f.stateTimer = 0.20;
  f.chaseCancelElapsed = 0;
  f.chaseGhostStep = 1;
  f.invuln = Math.max(f.invuln, 0.20);
  f.dashing = true;
  f.attackType = null;
  f.vx = dx * 680;
  f.vz = dz * 680;
  if (target && target.y > f.y + 18) {
    f.vy = Math.min(350, Math.max(115, (target.y - f.y) * 3.2));
    f.onGround = false;
  } else if (!f.onGround) {
    f.vy = Math.max(40, f.vy * 0.25);
  }
  AudioEngine.playChaseDodge?.();
  scene3d.spawnAfterimage?.(f, '#38bdf8');
  spawnRingBurst(f.x, f.y + 18, f.z, '#38bdf8', 58);
  spawnParticles(f.x, f.y + 18, f.z, '#e0f2fe', 12, 160, 6, 0.26, 40);
  spawnPopup(f.x, f.y + 64, f.z, 'CHASE DODGE!', '#38bdf8', 1.18);
  if (f.isPlayer) emitTutEvent('tech');
  return true;
}

function startAirSpotDodge(f) {
  if (f.airDodgeCd > 0 || f.state === 'dead' || f.state === 'hurt' || f.state === 'knocked' || f.stunTimer > 0 || f.freezeTimer > 0) return false;
  const mv = f.isPlayer ? Input.getMoveVec() : { x: 0, z: 0, mag: 0 };
  const isNeutral = !f.isPlayer || mv.mag < 0.45;
  f.state = 'roll';
  f.attackType = null;
  f.airDodgeCd = 2.4;
  if (isNeutral) {
    f.rollVariant = 'spot';
    f.rollDur = 0.26;
    f.stateTimer = 0.26;
    f.invuln = Math.max(f.invuln, 0.26);
    f.gcWindow = 0.32;
    f.dashing = false;
    f.vx *= 0.14; f.vz *= 0.14; f.vy = 0;
    AudioEngine.dash();
    spawnRingBurst(f.x, f.y + 4, f.z, '#e0f2fe', 54);
    spawnParticles(f.x, f.y + 18, f.z, '#bae6fd', 10, 110, 5, 0.26, 0);
    if (f.isPlayer) spawnPopup(f.x, f.y + 56, f.z, 'SPOT DODGE!', '#e0f2fe', 0.92);
  } else {
    f.rollVariant = 'roll';
    f.rollDur = 0.24;
    f.stateTimer = 0.24;
    f.invuln = Math.max(f.invuln, 0.24);
    f.facing = Math.atan2(mv.x, mv.z);
    const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
    f.vx = fx * 470; f.vz = fz * 470; f.vy = Math.max(25, f.vy * 0.25);
    AudioEngine.dash();
    scene3d.spawnAfterimage?.(f, '#bae6fd');
    spawnParticles(f.x, f.y + 14, f.z, '#38bdf8', 9, 130, 6, 0.26, 40);
    if (f.isPlayer) spawnPopup(f.x, f.y + 54, f.z, 'AIR DODGE!', '#38bdf8', 0.88);
  }
  return true;
}

function triggerGravityCancel(f, kind) {
  if (f.onGround || f.gcWindow <= 0) return false;
  f.gcWindow = 0;
  f.gcSuspendTimer = 0.30;
  f.state = 'idle';
  f.attackType = null;
  f.vy = 0;
  f.vx *= 0.25; f.vz *= 0.25;
  AudioEngine.playGravityCancel?.();
  scene3d.spawnGcPlatform?.(f.x, f.y - 2, f.z);
  spawnRingBurst(f.x, f.y + 2, f.z, '#22d3ee', 64);
  spawnParticles(f.x, f.y + 6, f.z, '#e0f2fe', 14, 150, 6, 0.30, 20);
  spawnPopup(f.x, f.y + 72, f.z, 'GRAVITY CANCEL!', '#22d3ee', 1.24);
  if (f.isPlayer) {
    Game.comboDisplay.moveName = 'GRAVITY CANCEL!';
    emitTutEvent('tech');
  }
  startAttack(f, kind, 0, true);
  return true;
}

function startDodgeRoll(f) {
  if (f.state === 'dead' || f.state === 'hurt' || f.state === 'knocked' || f.stunTimer > 0 || f.freezeTimer > 0) return;
  if (f.chaseDodgeTimer > 0) { startChaseDodge(f); return; }
  if (!f.onGround) { startAirSpotDodge(f); return; }
  if (f.rollCd > 0 || f.state === 'roll') return;
  f.state = 'roll'; f.rollVariant = 'roll'; f.rollDur = 0.30; f.stateTimer = 0.30; f.rollCd = 0.72; f.invuln = Math.max(f.invuln, 0.28); f.dashing = true;
  const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
  f.vx = fx * f.style.spd * 2.05; f.vz = fz * f.style.spd * 2.05;
  AudioEngine.dash(); spawnParticles(f.x, f.y + 10, f.z, '#38bdf8', 9, 120, 6, 0.28, 60);
  if (f.isPlayer) spawnPopup(f.x, f.y + 52, f.z, 'DODGE!', '#38bdf8', 0.85);
}

let cloneIdSeq = 0;
function spawnShadowClones(f) {
  // Cap active clones per caster (replace old ones cleanly with smoke poof) & global cap of 6
  for (let i = Game.clones.length - 1; i >= 0; i--) {
    if (Game.clones[i].owner === f) {
      const old = Game.clones.splice(i, 1)[0];
      scene3d.spawnSmokeBurst?.(old.x, old.y + 20, old.z, '#fef08a', 0.85);
    }
  }
  while (Game.clones.length >= 5) {
    const oldest = Game.clones.shift();
    if (oldest) scene3d.spawnSmokeBurst?.(oldest.x, oldest.y + 20, oldest.z, '#fef08a', 0.85);
  }
  const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
  const rx = fz, rz = -fx; // perpendicular right vector
  const count = f.accessory?.cloneCount || 2;
  const dur = f.accessory?.cloneDuration || 6.0;
  const hp = f.accessory?.cloneHp || 35;
  for (let i = 0; i < count; i++) {
    const side = i === 0 ? -1 : 1;
    let cx = f.x + rx * side * 44 + fx * 18;
    let cz = f.z + rz * side * 44 + fz * 18;
    if (!isSafeFloor(cx, cz)) { cx = f.x + fx * 14; cz = f.z + fz * 14; }
    const clone = {
      id: 'clone_' + (++cloneIdSeq),
      name: `${f.name} CLONE`,
      isPlayer: false, isRemote: false, isClone: true,
      owner: f, team: f.team,
      style: f.style, accessory: f.accessory, palette: f.palette, trailColor: '#f59e0b',
      x: cx, y: Math.max(0, f.y), z: cz, vx: rx * side * 90, vy: 110, vz: rz * side * 90,
      facing: f.facing, onGround: false, jumpsLeft: 1,
      hp, maxHp: hp, life: dur, maxLife: dur,
      state: 'idle', stateTimer: 0, attackType: null, attackDur: 0, attackHitDone: false,
      attackCd: 0.18 + i * 0.14, comboStep: 0,
      invuln: 0.22, flashTimer: 0, weapon: null, animTime: Math.random() * 10,
      chargingSmash: 0, ampedTimer: 0, guardTime: 0,
      pose: { bob: 0, bp: 0, br: 0, by: 0, lap: 0, rap: 0, lar: 0.16, rar: -0.16, llp: 0, rlp: 0, sqY: 1.0 }
    };
    Game.clones.push(clone);
    scene3d.spawnSmokeBurst?.(cx, clone.y + 20, cz, '#f8fafc', 1.05);
    vfx.smokePuff(cx, clone.y + 20, cz, 0.9);
    spawnParticles(cx, clone.y + 20, cz, '#fef08a', 10, 150, 7, 0.35, 80);
  }
}

function damageClonesInRadius(attacker, cx, cy, cz, rad, dmg) {
  for (let i = Game.clones.length - 1; i >= 0; i--) {
    const c = Game.clones[i];
    if (c.invuln > 0 || (attacker && c.team === attacker.team)) continue;
    if (Math.hypot(c.x - cx, c.z - cz) <= rad + 18 && Math.abs((c.y + 22) - cy) <= 64) {
      c.hp -= dmg;
      c.flashTimer = 0.14;
      scene3d.spawnImpactStarburst?.(c.x, c.y + 22, c.z, '#fef08a', 0.72);
      if (c.hp <= 0) {
        scene3d.spawnSmokeBurst?.(c.x, c.y + 20, c.z, '#fef08a', 0.95);
        vfx.smokePuff(c.x, c.y + 20, c.z, 0.7);
        spawnPopup(c.x, c.y + 56, c.z, 'POOF!', '#fef08a', 0.95);
        Game.clones.splice(i, 1);
      }
    }
  }
}

function detonateRasengan(f) {
  if (f.rasenganDetonated) return;
  f.rasenganDetonated = true;
  const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
  f.vx *= 0.15; f.vz *= 0.15;
  const bx = f.x + fx * 34, by = f.y + 24, bz = f.z + fz * 34;
  scene3d.spawnSpecialVfx?.('rasengan', bx, by, bz, f.facing, '#06b6d4');
  vfx.rasenganBurst(f, bx, by, bz);
  const gy = getGroundHeightAt(bx, bz, f.y + 24);
  if (gy > -500) scene3d.spawnGroundCrack?.(bx, gy, bz, '#06b6d4', 1.25);
  spawnRingBurst(bx, by, bz, '#67e8f9', 112);
  spawnParticles(bx, by, bz, '#67e8f9', 24, 280, 9, 0.48, 120);
  Cam.shake = Math.max(Cam.shake, 13);
  triggerImpactFlash('flash-cyan');
  if (f.isPlayer) haptics.hitHeavy();
  // Queue a 3-hit spiraling vortex detonation (2 vortex pull hits + 1 massive Ring-Out blast!)
  Game.vortices.push({
    owner: f, x: bx, y: by, z: bz, fx, fz,
    radius: f.accessory?.vortexRadius || 104,
    ticksLeft: 3, tickTimer: 0, totalTicks: 3,
    tec: f.style.tec
  });
}

function startAttack(f, kind, chargeRatio = 0, forceGrounded = false) {
  if (f.state === 'hurt' || f.state === 'knocked' || f.state === 'dead' || f.state === 'roll' || f.state === 'attack' || f.state === 'special' || f.stunTimer > 0 || f.freezeTimer > 0) return;
  const mv = f.isPlayer ? Input.getMoveVec() : { x: 0, z: 0, mag: 0 };
  const isGrounded = f.onGround || forceGrounded;
  const isOffStageRecovery = !isGrounded && kind === 'heavy' && !f.recoveryUsed && !(f.isPlayer && mv.z > 0.35) && !isSafeFloor(f.x, f.z);
  if (f.isPlayer) {
    if (isOffStageRecovery) {
      if (mv.mag > 0.18) f.facing = Math.atan2(mv.x, mv.z);
      else f.facing = Math.atan2(-f.x, -f.z);
    } else {
      applyAutoAim(f, kind === 'special' ? 280 : 185);
    }
  }

  if (f.counterWindow > 0 && (kind === 'light' || kind === 'heavy')) {
    f.counterWindow = 0; f.state = 'attack'; f.attackType = 'counter'; f.attackDur = 0.34; f.stateTimer = 0.34; f.attackHitDone = false;
    f.invuln = Math.max(f.invuln, 0.25); const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
    f.vx = fx * 260; f.vz = fz * 260; AudioEngine.special(); triggerImpactFlash('flash-gold');
    spawnPopup(f.x, f.y + 66, f.z, 'COUNTER STRIKE!', '#fde047', 1.25); return;
  }

  if (f.weapon && kind !== 'special') {
    // 1. Health Bottle -> Drink first (+48 HP / +35 MP), then turns into Empty Bottle to throw!
    if (f.weapon.type === 'bottle') {
      if (kind === 'chargeSmash') { tryPickupOrThrow(f, false, true); return; }
      f.state = 'attack'; f.attackType = 'drink'; f.attackDur = 0.56; f.stateTimer = 0.56; f.attackHitDone = true;
      f.vx *= 0.2; f.vz *= 0.2; f.dashing = false;
      f.hp = Math.min(f.maxHp, f.hp + 48); f.mp = Math.min(f.maxMp, f.mp + 35);
      f.damageTier = getDamageColorTier(f);
      f.weapon = { type: 'emptyBottle', ammo: 1, name: 'Botol Kosong' };
      AudioEngine.drink();
      spawnRingBurst(f.x, f.y + 16, f.z, '#4ade80', 64);
      spawnParticles(f.x, f.y + 28, f.z, '#4ade80', 18, 160, 7, 0.55, 80);
      spawnPopup(f.x, f.y + 68, f.z, 'GLUG! +48 HP', '#4ade80', 1.22);
      return;
    }
    // 2. Empty Bottle / Mega Bomb / Frost Bomb -> Throw at enemy!
    if (f.weapon.type === 'emptyBottle' || f.weapon.type === 'bomb' || f.weapon.type === 'iceOrb') {
      tryPickupOrThrow(f, false, true); return;
    }
    if (f.weapon.type === 'pistol') {
      if (kind === 'chargeSmash') { tryPickupOrThrow(f, false, true); return; }
      fireBeamPistol(f); return;
    }
    if (f.weapon.type === 'rocket') {
      if (kind === 'chargeSmash') { tryPickupOrThrow(f, false, true); return; }
      fireMicroRocket(f); return;
    }
    if (f.weapon.type === 'shield') {
      if (kind === 'chargeSmash') { tryPickupOrThrow(f, false, true); return; }
      throwVibraniumShield(f, kind === 'heavy'); return;
    }
    if (f.weapon.type === 'mjolnir') {
      if (kind === 'chargeSmash') { tryPickupOrThrow(f, false, true); return; }
      f.state = 'attack';
      f.attackType = kind === 'heavy' ? 'mjolnirHeavy' : 'mjolnirLight';
      f.attackDur = kind === 'heavy' ? 0.48 : 0.34;
      f.stateTimer = f.attackDur; f.attackHitDone = false; f.dashing = false;
      AudioEngine.swing(); return;
    }
    if (f.weapon.type === 'bat' || f.weapon.type === 'hammer') {
      if (kind === 'chargeSmash') { tryPickupOrThrow(f, false, true); return; }
      const isH = f.weapon.type === 'hammer';
      f.state = 'attack';
      f.attackType = isH ? (kind === 'heavy' ? 'hammerHeavy' : 'hammerLight') : (kind === 'heavy' ? 'batHeavy' : 'batLight');
      f.attackDur = (kind === 'heavy') ? (isH ? 0.48 : 0.44) : (isH ? 0.34 : 0.30);
      f.stateTimer = f.attackDur; f.attackHitDone = false; f.dashing = false; AudioEngine.swing(); itemAudio(f.weapon.type); return;
    }
  }

  // Contextual GetAmped GRAB & SUPLEX when pressing SMASH close to guarding/stunned/adjacent enemy!
  if (kind === 'heavy' && isGrounded && !f.dashing && f.comboWindow <= 0 && !f.weapon) {
    const grabT = findGrabbableTarget(f, 76);
    if (grabT) { startGrabSuplex(f, grabT); return; }
  }

  if (kind === 'special') {
    const infMp = PracticeLab.active && PracticeLab.infMp && f.isPlayer;
    if (!infMp && f.skillCd > 0) {
      if (f.isPlayer) spawnPopup(f.x, f.y + 56, f.z, `Recharge ${f.skillCd.toFixed(1)}s`, '#a78bfa', 0.88);
      return;
    }
    // Auto-awaken AMP Overdrive on next special if untouched at 100% AMP!
    if (f.isPlayer && f.amp >= 100 && f.ampedTimer <= 0) {
      activateAmpedOverdrive(f);
    }
    const cost = infMp ? 0 : (f.ampedTimer > 0 ? Math.round(f.accessory.mpCost * 0.72) : f.accessory.mpCost);
    if (!infMp && f.mp < cost) { if (f.isPlayer) spawnPopup(f.x, f.y + 56, f.z, 'Energi Kurang!', '#60a5fa', 0.9); return; }
    if (!infMp) f.mp -= cost;
    const baseCd = f.accessory.cd || f.skillMaxCd || 5.5;
    f.skillMaxCd = baseCd;
    f.skillCd = infMp ? 0 : (f.ampedTimer > 0 ? Math.max(2.6, baseCd * 0.58) : baseCd);
    f.state = 'special'; f.attackType = 'special_' + f.accessory.id; f.attackHitDone = false; f.dashing = false;
    f.attackHitSet = null; f.rasenganDetonated = false; f.bootsStep = 0;

    const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
    const aid = f.accessory.id;
    const isCustomAudioSkill = ['chidori', 'rasengan', 'bunshin', 'repulsor', 'batarang', 'heatvision', 'scythe', 'boots'].includes(aid);
    if (!isCustomAudioSkill) {
      AudioEngine.special(aid);
      AudioEngine.shout?.('special', 0.85);
    }
    if (f.isPlayer && aid !== 'boots') haptics.skill();
    spawnPopup(f.x, f.y + 68, f.z, (f.accessory.specialName || f.accessory.skill) + '!', f.accessory.accent || f.accessory.color, 1.2);
    if (f.isPlayer) {
      Game.comboDisplay.moveName = (f.accessory.specialName || f.accessory.skill).toUpperCase();
      emitTutEvent('skill');
    }

    if (aid === 'blaze') {
      f.attackDur = 0.56; f.stateTimer = 0.56; f.vy = Math.max(f.vy, 165);
      spawnParticles(f.x, f.y + 25, f.z, '#ff5722', 18, 220, 9, 0.5, 160);
    } else if (aid === 'katana') {
      f.attackDur = 0.42; f.stateTimer = 0.42; f.vx = fx*590; f.vz = fz*590;
      scene3d.spawnAfterimage?.(f, '#38bdf8');
      spawnParticles(f.x, f.y + 25, f.z, '#38bdf8', 16, 180, 7, 0.35, 60);
    } else if (aid === 'cannon') {
      f.attackDur = 0.44; f.stateTimer = 0.44; f.vx *= 0.2; f.vz *= 0.2;
    } else if (aid === 'wings') {
      f.attackDur = 0.55; f.stateTimer = 0.55; f.vy = 495; f.onGround = false; f.vx = fx*225; f.vz = fz*225;
      spawnParticles(f.x, f.y + 14, f.z, '#34d399', 18, 190, 8, 0.45, 80);
    } else if (aid === 'frost') {
      f.attackDur = 0.52; f.stateTimer = 0.52; f.vx *= 0.25; f.vz *= 0.25;
      scene3d.spawnSpecialVfx?.('frost', f.x, f.y, f.z, f.facing, '#67e8f9');
      spawnParticles(f.x, f.y + 22, f.z, '#67e8f9', 22, 230, 8, 0.55, 120);
    } else if (aid === 'giant') {
      f.attackDur = 0.58; f.stateTimer = 0.58; f.vy = 230; f.onGround = false; f.vx = fx*175; f.vz = fz*175;
      scene3d.spawnSpecialVfx?.('giant', f.x + fx*28, f.y, f.z + fz*28, f.facing, '#f59e0b');
    } else if (aid === 'shadow') {
      f.attackDur = 0.44; f.stateTimer = 0.44; f.invuln = Math.max(f.invuln, 0.32);
      scene3d.spawnAfterimage?.(f, '#a78bfa');
      scene3d.spawnSpecialVfx?.('shadow', f.x, f.y + 18, f.z, f.facing, '#a78bfa');
      vfx.shadowBlink(f.x, f.y, f.z);
      const blinkTarget = findLockTarget(f, 270);
      if (blinkTarget) {
        const bfx = Math.sin(blinkTarget.facing), bfz = Math.cos(blinkTarget.facing);
        f.x = blinkTarget.x - bfx * 42; f.z = blinkTarget.z - bfz * 42; f.y = Math.max(f.y, blinkTarget.y);
        f.facing = Math.atan2(blinkTarget.x - f.x, blinkTarget.z - f.z);
        scene3d.spawnSpecialVfx?.('shadow', f.x, f.y + 18, f.z, f.facing, '#c084fc');
      } else {
        f.x += fx * 150; f.z += fz * 150;
      }
      f.vx = Math.sin(f.facing) * 210; f.vz = Math.cos(f.facing) * 210;
    } else if (aid === 'dragon') {
      f.attackDur = 0.64; f.stateTimer = 0.64; f.vx *= 0.12; f.vz *= 0.12;
      triggerImpactFlash('flash-cyan');
      scene3d.spawnSpecialVfx?.('dragon', f.x, f.y + 24, f.z, f.facing, '#facc15');
    } else if (aid === 'chidori') {
      // Storm Chidori: High-speed piercing lightning dash zapping & stunning enemies along path!
      f.attackDur = 0.44; f.stateTimer = 0.44; f.attackHitDone = true;
      f.attackHitSet = new Set();
      const dashSpd = f.accessory.dashSpeed || 760;
      f.vx = fx * dashSpd; f.vz = fz * dashSpd;
      AudioEngine.playChidori?.();
      triggerImpactFlash('flash-cyan');
      scene3d.spawnAfterimage?.(f, '#38bdf8');
      scene3d.spawnSpecialVfx?.('chidori', f.x, f.y, f.z, f.facing, '#38bdf8');
      spawnParticles(f.x, f.y + 24, f.z, '#38bdf8', 20, 240, 7, 0.35, 60);
    } else if (aid === 'rasengan') {
      // Spiral Sphere: Forward chakra-orb dash detonating in multi-hit spiraling Ring-Out vortex!
      f.attackDur = 0.56; f.stateTimer = 0.56; f.attackHitDone = true;
      f.rasenganDetonated = false;
      const dashSpd = f.accessory.dashSpeed || 540;
      f.vx = fx * dashSpd; f.vz = fz * dashSpd;
      AudioEngine.playRasengan?.();
      spawnParticles(f.x + fx * 18, f.y + 24, f.z + fz * 18, '#67e8f9', 16, 170, 7, 0.36, 40);
    } else if (aid === 'bunshin') {
      // Shadow Clones: Smoke-poof burst + summons 2 real autonomous 3D ninja clones!
      f.attackDur = 0.42; f.stateTimer = 0.42; f.attackHitDone = true;
      f.vx *= 0.25; f.vz *= 0.25;
      AudioEngine.playBunshin?.();
      scene3d.spawnSmokeBurst?.(f.x, f.y + 20, f.z, '#fef08a', 1.25);
      spawnShadowClones(f);
    } else if (aid === 'repulsor') {
      // Arc Repulsor: Slight hover + cyan-white 3D Uni-Beam + 2 homing-ish red-gold micro-missiles!
      f.attackDur = 0.62; f.stateTimer = 0.62;
      f.vy = f.accessory.hoverVy || 220; f.onGround = false;
      f.vx *= 0.18; f.vz *= 0.18;
      AudioEngine.playRepulsor?.();
      triggerImpactFlash('flash-cyan');
      scene3d.spawnSpecialVfx?.('repulsor', f.x, f.y, f.z, f.facing, '#38bdf8');
    } else if (aid === 'batarang') {
      // Night Wingarang: Throws 3 spinning crescent wingarangs in fan spread + golden grapple-pull!
      f.attackDur = 0.46; f.stateTimer = 0.46;
      f.vx *= 0.28; f.vz *= 0.28;
      AudioEngine.playBatarang?.();
      scene3d.spawnSpecialVfx?.('batarang', f.x, f.y, f.z, f.facing, '#fbbf24');
    } else if (aid === 'heatvision') {
      // Solar Heat Vision: Brief levitation + twin crimson sweeping eye-laser beams!
      f.attackDur = 0.66; f.stateTimer = 0.66; f.attackHitDone = true;
      f.attackHitSet = new Set();
      f.vy = f.accessory.hoverVy || 240; f.onGround = false;
      f.vx *= 0.15; f.vz *= 0.15;
      AudioEngine.playHeatVision?.();
      triggerImpactFlash('flash-break');
      scene3d.spawnSpecialVfx?.('heatvision', f.x, f.y, f.z, f.facing, '#f43f5e');
    } else if (aid === 'scythe') {
      // Soul Scythe: Wide curved spectral-cyan crescent sweep with Active-Input Hook & Fling!
      f.attackDur = f.accessory.dur || 0.48; f.stateTimer = f.attackDur;
      f.vx = fx * 270; f.vz = fz * 270;
      AudioEngine.playScytheHook?.();
      if (f.isPlayer) haptics.skill();
      triggerImpactFlash('flash-cyan');
      scene3d.spawnAfterimage?.(f, '#22d3ee');
      scene3d.spawnSpecialVfx?.('scythe', f.x, f.y, f.z, f.facing, '#22d3ee');
      spawnParticles(f.x + fx * 38, f.y + 24, f.z + fz * 38, '#22d3ee', 18, 220, 8, 0.42, 60);
    } else if (aid === 'boots') {
      // Battle Boots: Rapid 4-hit spinning hurricane kick rush ending in launching meteor uppercut kick!
      f.attackDur = f.accessory.dur || 0.52; f.stateTimer = f.attackDur;
      f.attackHitDone = true;
      f.bootsStep = 0;
      const dashSpd = f.accessory.dashSpeed || 640;
      f.vx = fx * dashSpd; f.vz = fz * dashSpd;
      AudioEngine.playBootsFlurry?.();
      if (f.isPlayer) haptics.hitHeavy();
      triggerImpactFlash('flash-gold');
      scene3d.spawnAfterimage?.(f, '#f59e0b');
      scene3d.spawnSpecialVfx?.('boots', f.x, f.y, f.z, f.facing, '#f59e0b');
      spawnParticles(f.x, f.y + 16, f.z, '#f59e0b', 16, 220, 7, 0.36, 80);
    }
    vfx.skillStart(f, aid);
    skillAudio('skillVoice', aid);
    skillAudio('skillSfx', aid);
    if (Game.isOnline && mp.inRoom && f.isPlayer) {
      mp.sendEvent({ type: 'special_vfx', kind: aid, x: f.x, y: f.y, z: f.z, facing: f.facing });
    }
    return;
  }

  f.state = 'attack'; f.attackHitDone = false;
  // Soft forward lunge assist toward nearby locked opponent so combos feel crisp on mobile!
  let lungeBoost = 1.0;
  if (f.isPlayer) {
    const lt = findLockTarget(f, 130);
    if (lt) {
      const ld = Math.hypot(lt.x - f.x, lt.z - f.z);
      if (ld > 38 && ld < 130) lungeBoost = 1.32;
    }
  }
  const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
  if (kind === 'chargeSmash') {
    f.attackType = 'chargeSmash'; f.attackDur = 0.44; f.comboStep = 0;
    f.vx = fx*(240 + chargeRatio*140); f.vz = fz*(240 + chargeRatio*140); f.stateTimer = f.attackDur;
    AudioEngine.special(); AudioEngine.shout?.('heavy', 0.75);
    spawnPopup(f.x, f.y + 66, f.z, 'SUPER SMASH!', '#ef4444', 1.25);
    if (f.isPlayer) Game.comboDisplay.moveName = 'SUPER SMASH';
    return;
  }
  if (!isGrounded) {
    if (kind === 'light') {
      // Brawlhalla Directional Aerial Light Kit: DAir (down spike) / SAir (horizontal kill) / NAir (360 juggle)
      const wantSair = (f.isPlayer && (Math.abs(mv.x) > 0.35 || mv.mag > 0.45)) || (!f.isPlayer && (f._aiWantSair || Math.random() < 0.55));
      f._aiWantSair = false;
      if (f.isPlayer && mv.z > 0.45) {
        f.attackType = 'dair'; f.attackDur = 0.28;
        f.vx += fx * 145; f.vz += fz * 145; f.vy = Math.min(f.vy, -135);
        if (f.isPlayer) { Game.comboDisplay.moveName = 'DAIR SPIKE!'; spawnPopup(f.x, f.y + 56, f.z, 'DAIR!', '#f97316', 0.96); }
      } else if (wantSair) {
        f.attackType = 'sair'; f.attackDur = 0.27;
        f.vx += fx * 220; f.vz += fz * 220; f.vy = Math.max(f.vy, 95);
        if (f.isPlayer) Game.comboDisplay.moveName = 'SAIR KICK!';
      } else {
        f.attackType = 'nair'; f.attackDur = 0.26;
        f.vy = Math.max(f.vy, 175);
        if (f.isPlayer) Game.comboDisplay.moveName = 'NAIR JUGGLE!';
      }
    } else {
      // Brawlhalla Aerial SMASH: Ground Pound (stick down / falling fast over stage / recovery already used) vs Aerial Recovery!
      const wantGroundPound = (f.isPlayer && mv.z > 0.35)
        || (!f.isPlayer && f._aiWantGroundPound)
        || f.recoveryUsed
        || (f.isPlayer && f.vy < -260 && isSafeFloor(f.x, f.z) && mv.z > -0.25);
      f._aiWantGroundPound = false;
      if (wantGroundPound) {
        f.attackType = 'airGroundPound'; f.attackDur = 0.52; f.attackHitSet = new Set();
        f.vx = fx * 95; f.vz = fz * 95; f.vy = -780;
        AudioEngine.playGroundPound?.();
        spawnRingBurst(f.x, f.y + 20, f.z, '#f97316', 58);
        if (f.isPlayer) {
          Game.comboDisplay.moveName = 'GROUND POUND!';
          spawnPopup(f.x, f.y + 64, f.z, 'GROUND POUND!', '#f97316', 1.18);
          emitTutEvent('tech');
        }
        f.stateTimer = f.attackDur;
        return;
      } else {
        f.recoveryUsed = true;
        f.attackType = 'airRecovery'; f.attackDur = 0.44;
        f.vy = 540; f.vx = fx * 225; f.vz = fz * 225;
        AudioEngine.playRecovery?.();
        scene3d.spawnSpecialVfx?.('recovery', f.x, f.y, f.z, f.facing, '#38bdf8');
        vfx.skillStart(f, 'recovery');
        scene3d.spawnAfterimage?.(f, '#fde047');
        spawnRingBurst(f.x, f.y + 12, f.z, '#38bdf8', 72);
        spawnParticles(f.x, f.y + 16, f.z, '#fde047', 16, 195, 7, 0.42, -90);
        if (f.isPlayer) {
          Game.comboDisplay.moveName = 'RECOVERY!';
          spawnPopup(f.x, f.y + 66, f.z, 'RECOVERY!', '#38bdf8', 1.16);
          emitTutEvent('tech');
        }
        f.stateTimer = f.attackDur;
        return;
      }
    }
  } else if (f.dashing) {
    f.dashing = false;
    if (kind === 'light') {
      f.attackType = 'dashLight'; f.attackDur = 0.30; f.vx = fx*410; f.vz = fz*410;
      if (f.isPlayer) { Game.comboDisplay.moveName = 'DASH TACKLE!'; spawnPopup(f.x, f.y + 58, f.z, 'DASH TACKLE!', '#fb923c', 1.05); }
    } else {
      f.attackType = 'dashHeavy'; f.attackDur = 0.44; f.vx = fx*465; f.vz = fz*465; f.vy = 115;
      if (f.isPlayer) { Game.comboDisplay.moveName = 'SLIDING KICK!'; spawnPopup(f.x, f.y + 58, f.z, 'SLIDING KICK!', '#ef4444', 1.12); }
    }
  } else if (kind === 'heavy' && f.comboWindow > 0 && f.comboStep === 1) {
    // Branch 1: P -> SMASH = Low Sweep (trips & pops opponent!)
    f.attackType = 'sweep'; f.attackDur = 0.32; f.comboStep = 0; f.comboWindow = 0.55;
    f.vx = fx*175*lungeBoost; f.vz = fz*175*lungeBoost;
    if (f.isPlayer) { Game.comboDisplay.moveName = 'LOW SWEEP!'; spawnPopup(f.x, f.y + 58, f.z, 'LOW SWEEP!', '#f59e0b', 1.08); }
  } else if (kind === 'heavy' && f.comboWindow > 0 && f.comboStep >= 2) {
    // Branch 2: P -> P -> SMASH = Uppercut Launcher (sets up Air Juggle!)
    f.attackType = 'launcher'; f.attackDur = 0.36; f.comboStep = 0; f.comboWindow = 0;
    f.vx = fx*155*lungeBoost; f.vz = fz*155*lungeBoost; f.vy = 240; f.onGround = false; f.airComboStep = 0;
    AudioEngine.shout?.('heavy', 0.65);
    spawnPopup(f.x, f.y + 64, f.z, 'UPPERCUT LAUNCH!', '#fb923c', 1.18);
    if (f.isPlayer) Game.comboDisplay.moveName = 'UPPERCUT LAUNCH!';
  } else if (kind === 'light') {
    // Brawlhalla Directional Grounded Light Kit: DLight Launcher / SLight Lunge / 4-Hit NLight Flurry!
    if ((f.isPlayer && mv.z > 0.45) || (!f.isPlayer && f._aiWantDlight)) {
      f._aiWantDlight = false;
      f.attackType = 'dlight'; f.attackDur = 0.24; f.comboStep = 0; f.comboWindow = 0.58;
      f.vx = fx * 155 * lungeBoost; f.vz = fz * 155 * lungeBoost;
      if (f.isPlayer) { Game.comboDisplay.moveName = 'DLIGHT LAUNCH!'; spawnPopup(f.x, f.y + 58, f.z, 'DLIGHT!', '#38bdf8', 1.02); }
    } else if (f.isPlayer && f.comboWindow <= 0 && mv.mag > 0.52) {
      f.attackType = 'slight'; f.attackDur = 0.22; f.comboStep = 1; f.comboWindow = 0.72;
      f.vx = fx * 285 * lungeBoost; f.vz = fz * 285 * lungeBoost;
      if (f.isPlayer) Game.comboDisplay.moveName = 'SLIGHT LUNGE';
    } else {
      // Full 4-Hit NLight Rush Combo: Jab -> Hook -> Spin Kick -> DRAGON FINISHER!
      f.comboStep = (f.comboWindow > 0) ? ((f.comboStep % 4) + 1) : 1;
      f.attackType = 'light' + f.comboStep;
      f.attackDur = f.comboStep === 4 ? 0.30 : (f.comboStep === 3 ? 0.22 : (f.comboStep === 2 ? 0.18 : 0.16));
      f.comboWindow = 0.72;
      const stepSpd = f.comboStep === 4 ? 230 : (f.comboStep === 3 ? 175 : 135);
      f.vx = fx * stepSpd * lungeBoost; f.vz = fz * stepSpd * lungeBoost;
      if (f.comboStep === 4) AudioEngine.shout?.('heavy', 0.72);
      if (f.isPlayer) {
        Game.comboDisplay.moveName = f.comboStep === 4 ? 'DRAGON FINISHER!' : (f.comboStep === 3 ? 'SPIN KICK' : (f.comboStep === 2 ? 'CROSS HOOK' : 'NLIGHT JAB'));
        if (f.comboStep === 4) spawnPopup(f.x, f.y + 64, f.z, 'FINISHER!', '#fde047', 1.16);
      }
    }
  } else {
    f.attackType = 'heavy'; f.attackDur = 0.38; f.comboStep = 0; f.vx = fx*185*lungeBoost; f.vz = fz*185*lungeBoost;
    if (f.isPlayer) Game.comboDisplay.moveName = 'HEAVY SMASH';
  }
  f.stateTimer = f.attackDur; AudioEngine.swing();
}

function fireBeamPistol(f) {
  if (f.isPlayer) applyAutoAim(f, 320);
  f.state = 'attack'; f.attackType = 'pistol'; f.attackDur = 0.25; f.stateTimer = 0.25; f.attackHitDone = true;
  f.weapon.ammo--; if (f.weapon.ammo <= 0) f.weapon = null;
  AudioEngine.special(); itemAudio('pistol'); const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
  Game.projectiles.push({ kind: 'laser', owner: f, x: f.x + fx*26, y: f.y + 30, z: f.z + fz*26, vx: fx*640, vy: 0, vz: fz*640, radius: 15, life: 1.0, color: '#22d3ee' });
}

function fireMicroRocket(f) {
  if (f.isPlayer) applyAutoAim(f, 360);
  f.state = 'attack'; f.attackType = 'rocket'; f.attackDur = 0.30; f.stateTimer = 0.30; f.attackHitDone = true;
  const def = ITEM_MAP.rocket || {};
  f.weapon.ammo--;
  if (f.weapon.ammo <= 0) {
    f.weapon = null;
    spawnPopup(f.x, f.y + 56, f.z, def.breakText || 'Roket Habis!', '#fb923c', 0.9);
  }
  AudioEngine.playRocketLaunch?.();
  const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
  const spd = def.projSpeed || 540;
  f.vx -= fx * 95; f.vz -= fz * 95; // crisp launcher recoil!
  Game.projectiles.push({
    kind: 'rocket', owner: f,
    x: f.x + fx * 28, y: f.y + 30, z: f.z + fz * 28,
    vx: fx * spd, vy: 0, vz: fz * spd,
    radius: 18, blastRadius: def.blastRadius || 105,
    dmg: def.dmg || 28, kb: def.kb || 470, kbY: def.kbY || 280,
    life: 1.15, color: '#ef4444'
  });
  spawnParticles(f.x + fx * 26, f.y + 30, f.z + fz * 26, '#fb923c', 12, 160, 7, 0.32, 40);
}

function throwVibraniumShield(f, isHeavy = false) {
  if (f.isPlayer) applyAutoAim(f, 360);
  f.state = 'attack'; f.attackType = 'shieldThrow'; f.attackDur = 0.28; f.stateTimer = 0.28; f.attackHitDone = true;
  const def = ITEM_MAP.shield || {};
  f.weapon.ammo--;
  if (f.weapon.ammo <= 0) {
    f.weapon = null;
    spawnPopup(f.x, f.y + 56, f.z, def.breakText || 'Perisai Hancur!', '#38bdf8', 0.9);
  }
  AudioEngine.playShieldClang?.();
  const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
  const spd = def.projSpeed || 640;
  Game.projectiles.push({
    kind: 'shield', weaponType: 'shield', owner: f,
    x: f.x + fx * 26, y: f.y + 28, z: f.z + fz * 26,
    vx: fx * spd, vy: 0, vz: fz * spd, speed: spd,
    radius: 22, life: 2.0, bouncesLeft: def.maxBounces || 3,
    returning: false, lastHitId: null, hitCooldown: 0,
    dmg: isHeavy ? (def.heavyDmg || 28) : (def.dmg || 22),
    kb: def.kb || 380, kbY: def.kbY || 220,
    color: '#38bdf8'
  });
}

function applyHit3D(attacker, target, rawDmg, kbX, kbZ, kbY, isHeavy, color = '#fbbf24', guardBreaker = false, groundBounce = false) {
  if (Game.isOnline && mp.inRoom && attacker && attacker.isPlayer && target && target.isRemote) {
    mp.sendHit({ targetId: target.id, dmg: rawDmg, kbX, kbZ, kbY, isHeavy, color, gb: guardBreaker, groundBounce });
  }
  if (target.state === 'guard' && target.guardStamina > 10) {
    if (target.guardTime <= 0.24 && !guardBreaker) {
      AudioEngine.justGuard(); target.mp = Math.min(target.maxMp, target.mp + 20); target.amp = Math.min(100, target.amp + 18);
      target.guardStamina = 100; target.counterWindow = 0.75;
      if (target.isPlayer) haptics.hitHeavy();
      triggerImpactFlash('flash-cyan');
      scene3d.spawnImpactStarburst?.(target.x, target.y + 28, target.z, '#fde047', 1.35);
      vfx.hitSpark(target.x, target.y + 28, target.z, 'metal', true, -kbX, -kbZ, '#fde047');
      vfx.flash('#fef9c3', 0.2, 0.16); vfx.shake('medium');
      spawnRingBurst(target.x, target.y + 28, target.z, '#fde047', 68);
      spawnParticles(target.x, target.y + 28, target.z, '#fde047', 16, 220, 7, 0.35, 100);
      spawnPopup(target.x, target.y + 64, target.z, 'JUST GUARD!', '#fde047', 1.28);
      Game.hitstop = Math.max(Game.hitstop, 0.075);
      if (attacker && attacker !== target) { attacker.state = 'hurt'; attacker.stateTimer = 0.45; attacker.vx = -kbX*0.4; attacker.vz = -kbZ*0.4; }
      return;
    }
    if (guardBreaker || target.guardStamina <= (isHeavy ? 42 : 18)) {
      AudioEngine.guardBreak(); target.guardStamina = 0; target.state = 'hurt'; target.stateTimer = 0.74;
      if (target.isPlayer) haptics.hurt();
      triggerImpactFlash('flash-break');
      scene3d.spawnShockwaveDome?.(target.x, target.y + 26, target.z, '#ef4444', 92);
      vfx.hitSpark(target.x, target.y + 26, target.z, 'glass', true, kbX, kbZ, '#ef4444');
      vfx.impactFrame(1); vfx.shake('heavy', kbX, kbZ);
      spawnRingBurst(target.x, target.y + 26, target.z, '#ef4444', 76);
      spawnPopup(target.x, target.y + 72, target.z, 'GUARD BREAK!', '#ef4444', 1.3);
      Cam.shake = Math.max(Cam.shake, 11); Game.hitstop = Math.max(Game.hitstop, 0.072);
    } else {
      AudioEngine.guard(); target.hp = Math.max(1, target.hp - Math.max(1, Math.round(rawDmg * 0.16)));
      target.damageTier = getDamageColorTier(target);
      target.guardStamina -= isHeavy ? 38 : 18; target.vx += kbX*0.24; target.vz += kbZ*0.24;
      if (target.isPlayer) haptics.hitLight();
      spawnParticles(target.x, target.y + 28, target.z, '#60a5fa', 8, 120, 5, 0.25, 100);
      spawnPopup(target.x, target.y + 56, target.z, 'GUARD', '#60a5fa', 0.9); return;
    }
  }
  const ampMult = (attacker && attacker.ampedTimer > 0) ? 1.25 : 1.0;
  const finalDmg = Math.max(2, Math.round((rawDmg * ampMult) / target.style.def));
  const wasInHitstun = (target.hitstun || 0) > 0;
  const wasInStringGrace = !wasInHitstun && (target.stringGraceTimer || 0) > 0;
  target.hp = Math.max(0, target.hp - finalDmg); target.flashTimer = 0.16; target.dashing = false; target.comboStep = 0; target.chargingSmash = 0;
  target.damageTier = getDamageColorTier(target);

  if (attacker && attacker !== target) {
    target.lastHitBy = attacker; target.lastHitTime = Game.time; attacker.damageDealt += finalDmg;
    attacker.mp = Math.min(attacker.maxMp, attacker.mp + (isHeavy ? 10 : 6));
    if (attacker.ampedTimer <= 0) attacker.amp = Math.min(100, attacker.amp + (isHeavy ? 12 : 7));

    // Grant Brawlhalla Chase Dodge window on landed hit!
    attacker.chaseDodgeTimer = 0.50;
    attacker.lastHitTargetId = target.id;

    // Brawlhalla True Combo vs String Detector!
    if (wasInHitstun && attacker.comboTargetId === target.id) {
      attacker.trueComboCount = Math.max(2, (attacker.trueComboCount || 1) + 1);
      attacker.stringCount = Math.max(attacker.trueComboCount, (attacker.stringCount || 1) + 1);
      spawnPopup(target.x, target.y + 82, target.z, `TRUE COMBO! ${attacker.trueComboCount} HIT`, '#fde047', 1.12);
      if (attacker.isPlayer) Game.comboDisplay.moveName = `TRUE COMBO ${attacker.trueComboCount} HIT!`;
    } else if (wasInStringGrace && attacker.comboTargetId === target.id) {
      attacker.trueComboCount = 1;
      attacker.stringCount = Math.max(2, (attacker.stringCount || 1) + 1);
      spawnPopup(target.x, target.y + 82, target.z, `${attacker.stringCount} HIT STRING!`, '#22d3ee', 1.08);
      if (attacker.isPlayer) Game.comboDisplay.moveName = `${attacker.stringCount} HIT STRING!`;
    } else {
      attacker.comboTargetId = target.id;
      attacker.trueComboCount = 1;
      attacker.stringCount = 1;
    }

    if (attacker.isPlayer) {
      const prevRank = getComboStyleRank(Game.comboDisplay.count);
      if (Game.comboDisplay.timer <= 0) Game.comboDisplay.dmg = 0;
      Game.comboDisplay.count++;
      Game.comboDisplay.dmg += finalDmg;
      Game.comboDisplay.timer = 2.2;
      if (Game.comboDisplay.count >= 3) emitTutEvent('combo3');
      const newRank = getComboStyleRank(Game.comboDisplay.count);
      if (newRank !== prevRank && ['S', 'SS', 'SSS'].includes(newRank)) {
        AudioEngine.comboRankUp?.(newRank);
        comboWidgetEl?.classList.remove('pop');
        void comboWidgetEl?.offsetWidth;
        comboWidgetEl?.classList.add('pop');
      }
      syncComboRankHUD();
    }
  }
  target.mp = Math.min(target.maxMp, target.mp + 6);
  if (target.ampedTimer <= 0) target.amp = Math.min(100, target.amp + 10);

  // Smooth Brawlhalla Damage-Color Knockback Scaling (White 1.0x -> Crimson 1.88x) + 1.45x Sudden Death Overtime Bonus!
  const dmgTier = target.damageTier || getDamageColorTier(target);
  const sdMult = Game.suddenDeath ? 1.45 : 1.0;
  const kbScale = (dmgTier.kbMult * ampMult * sdMult) / target.style.weight;
  target.vx = kbX * kbScale; target.vz = kbZ * kbScale;
  if (kbY < 0) {
    // Meteor Spike (Ground Pound / DAir): drive opponent straight downward!
    target.vy = Math.min(target.vy, kbY * Math.min(1.42, kbScale));
    target.onGround = false;
  } else {
    target.vy = Math.max(target.vy, kbY * Math.min(1.38, kbScale));
    if (kbY > 90) target.onGround = false;
  }
  if (groundBounce && target.y < 36) { target.vy = 360; target.onGround = false; spawnPopup(target.x, target.y + 72, target.z, 'GROUND BOUNCE!', '#fb923c', 1.1); }

  const heavyHit = isHeavy || Math.hypot(kbX, kbZ) > 260;
  target.hitstun = heavyHit ? 0.56 : 0.36;
  target.stringGraceTimer = 0;

  if (heavyHit) {
    target.state = 'knocked'; target.stateTimer = 0.58; AudioEngine.hitHeavy();
    if (attacker?.isPlayer) haptics.hitHeavy();
    if (target.isPlayer) haptics.hurt();
    Cam.shake = Math.max(Cam.shake, guardBreaker ? 12 : 8.5); Game.hitstop = Math.max(Game.hitstop, guardBreaker ? 0.075 : 0.055);
    triggerImpactFlash(guardBreaker ? 'flash-break' : 'flash-gold');
    scene3d.spawnImpactStarburst?.(target.x, target.y + 26, target.z, color, guardBreaker ? 1.45 : 1.15);
    if (guardBreaker || finalDmg >= 24) scene3d.spawnShockwaveDome?.(target.x, target.y + 24, target.z, color, 88);
    spawnRingBurst(target.x, target.y + 26, target.z, color, 66);
    spawnParticles(target.x, target.y + 26, target.z, color, 15, 250, 8, 0.42, 360);
    spawnPopup(target.x, target.y + 58, target.z, `-${finalDmg}!`, dmgTier.smoke ? dmgTier.color : '#facc15', 1.25);
    const bigHit = guardBreaker || finalDmg >= 24;
    vfx.hitSpark(target.x, target.y + 26, target.z, vfxHitType(attacker, color), true, kbX, kbZ, color);
    vfx.shake(bigHit ? 'heavy' : 'medium', kbX, kbZ);
    if (bigHit) vfx.impactFrame(finalDmg >= 30 ? 2 : 1);
  } else {
    target.state = 'hurt'; target.stateTimer = 0.30; AudioEngine.hitLight();
    if (attacker?.isPlayer) haptics.hitLight();
    if (target.isPlayer) haptics.hurt();
    Cam.shake = Math.max(Cam.shake, 3.5); Game.hitstop = Math.max(Game.hitstop, 0.026);
    scene3d.spawnImpactStarburst?.(target.x, target.y + 26, target.z, color, 0.72);
    spawnParticles(target.x, target.y + 26, target.z, color, 7, 160, 6, 0.28, 320);
    spawnPopup(target.x, target.y + 52, target.z, `-${finalDmg}`, '#ffffff', 0.98);
    vfx.hitSpark(target.x, target.y + 26, target.z, vfxHitType(attacker, color), false, kbX, kbZ, color);
    vfx.shake('light', kbX, kbZ);
  }
  if (target.hp <= 0) handleKO(target, false);
}

function runAttackHitCheck3D(f) {
  const t = f.attackType, fx = Math.sin(f.facing), fz = Math.cos(f.facing);
  if (t && t.startsWith('special_')) vfx.skillRelease(f, t.slice(8));
  if (t === 'special_cannon') {
    Game.projectiles.push({ kind: 'nova', owner: f, x: f.x + fx*30, y: f.y + 30, z: f.z + fz*30, vx: fx*410, vy: 0, vz: fz*410, radius: 28, life: 1.6, color: '#c084fc' });
    spawnParticles(f.x + fx*28, f.y + 30, f.z + fz*28, '#f472b6', 14, 150, 7, 0.35, 0); return;
  }
  // Piercing Dragon Spirit Beam (330-unit wide golden-cyan energy beam!)
  if (t === 'special_dragon') {
    let hitAny = false;
    for (const target of Game.fighters) {
      if (target === f || target.eliminated || target.state === 'dead' || target.invuln > 0 || target.team === f.team) continue;
      const dx = target.x - f.x, dz = target.z - f.z;
      const along = dx * fx + dz * fz;
      const perp = Math.abs(dx * fz - dz * fx);
      if (along > -10 && along < 340 && perp < 54 && Math.abs((target.y + 24) - (f.y + 24)) < 68) {
        applyHit3D(f, target, Math.round(34 * f.style.tec), fx * 540, fz * 540, 290, true, '#facc15', true, false);
        hitAny = true;
      }
    }
    if (hitAny) Cam.shake = Math.max(Cam.shake, 12);
    return;
  }
  // Soul Scythe: Wide curved spectral-cyan crescent sweep (reach 195, radius 86) with Active-Input Hook & Fling!
  if (t === 'special_scythe') {
    const reach = f.accessory?.reach || 195;
    const radius = f.accessory?.radius || 86;
    const dmg = Math.round((f.accessory?.dmg || 29) * f.style.tec);
    const kb = f.accessory?.kb || 460;
    const kbY = f.accessory?.kbY || 240;
    const mv = f.isPlayer ? Input.getMoveVec() : { x: 0, z: 0, mag: 0 };
    const cx = f.x + fx * (reach * 0.5), cz = f.z + fz * (reach * 0.5);
    spawnRingBurst(cx, f.y + 24, cz, '#22d3ee', 102);
    damageClonesInRadius(f, cx, f.y + 24, cz, radius + 16, dmg);
    let hitAny = false;
    for (const target of Game.fighters) {
      if (target === f || target.eliminated || target.state === 'dead' || target.invuln > 0 || target.team === f.team) continue;
      const dx = target.x - f.x, dz = target.z - f.z;
      const along = dx * fx + dz * fz;
      const perp = Math.abs(dx * fz - dz * fx);
      const inSweep = (along > -18 && along <= reach + 18 && perp <= radius + 18)
        || Math.hypot(target.x - cx, target.z - cz) <= radius + 18;
      if (inSweep && Math.abs((target.y + 24) - (f.y + 24)) <= 72) {
        // Active Input: fling toward joystick direction if pushed, else straight toward nearest Ring-Out edge!
        let flingX, flingZ;
        if (f.isPlayer && mv.mag > 0.35) {
          flingX = mv.x / mv.mag; flingZ = mv.z / mv.mag;
        } else {
          const edge = getNearestEdgeDir(target.x, target.z);
          flingX = edge.x; flingZ = edge.z;
        }
        scene3d.spawnGrappleLine?.(f.x, f.y + 26, f.z, target.x, target.y + 26, target.z, '#22d3ee', 0.30);
        applyHit3D(f, target, dmg, flingX * kb, flingZ * kb, kbY, true, '#22d3ee', true, false);
        spawnParticles(target.x, target.y + 26, target.z, '#22d3ee', 16, 230, 8, 0.42, 110);
        spawnPopup(target.x, target.y + 74, target.z, 'SOUL FLING!', '#22d3ee', 1.24);
        hitAny = true;
      }
    }
    if (hitAny) Cam.shake = Math.max(Cam.shake, 11);
    return;
  }
  // Arc Repulsor: Piercing 320-unit cyan-white plasma Uni-Beam + 2 homing-ish red-gold micro-missiles!
  if (t === 'special_repulsor') {
    const beamLen = f.accessory?.beamLength || 320;
    const beamW = f.accessory?.beamWidth || 48;
    let hitAny = false;
    for (const target of Game.fighters) {
      if (target === f || target.eliminated || target.state === 'dead' || target.invuln > 0 || target.team === f.team) continue;
      const dx = target.x - f.x, dz = target.z - f.z;
      const along = dx * fx + dz * fz;
      const perp = Math.abs(dx * fz - dz * fx);
      if (along > -10 && along < beamLen && perp < beamW && Math.abs((target.y + 24) - (f.y + 26)) < 72) {
        applyHit3D(f, target, Math.round(36 * f.style.tec), fx * 495, fz * 495, 290, true, '#38bdf8', true, false);
        hitAny = true;
      }
    }
    // Launch 2 homing-ish red-gold micro-missiles from left & right shoulders!
    const mSpd = f.accessory?.missileSpeed || 500;
    const mDmg = f.accessory?.missileDmg || 14;
    for (const s of [-1, 1]) {
      const ang = f.facing + s * 0.48;
      const mx = Math.sin(ang), mz = Math.cos(ang);
      Game.projectiles.push({
        kind: 'repulsorMissile', owner: f,
        x: f.x + fx * 18 + fz * s * 16, y: f.y + 34, z: f.z + fz * 18 - fx * s * 16,
        vx: mx * mSpd, vy: 28, vz: mz * mSpd, speed: mSpd,
        radius: 15, blastRadius: 68, dmg: mDmg, kb: 310, kbY: 200,
        life: 1.45, color: '#ef4444'
      });
    }
    if (hitAny) Cam.shake = Math.max(Cam.shake, 11);
    return;
  }
  // Night Wingarang: Throws 3 spinning black-gold crescent wingarangs in fan spread (-0.34, 0, +0.34) + grapple pull!
  if (t === 'special_batarang') {
    const volley = { grappled: false };
    const spd = f.accessory?.projSpeed || 560;
    const spread = f.accessory?.spreadAngle || 0.34;
    const offsets = [-spread, 0, spread];
    for (let i = 0; i < offsets.length; i++) {
      const ang = f.facing + offsets[i];
      const bx = Math.sin(ang), bz = Math.cos(ang);
      Game.projectiles.push({
        kind: 'batarang', owner: f, volley,
        x: f.x + bx * 24, y: f.y + 28, z: f.z + bz * 24,
        vx: bx * spd, vy: 0, vz: bz * spd, speed: spd,
        curveSign: i === 0 ? 1 : (i === 2 ? -1 : 0),
        elapsed: 0, hitIds: new Set(),
        dmg: f.accessory?.dmg || 22,
        radius: 20, life: 1.15, color: '#fbbf24'
      });
    }
    return;
  }
  // Mjolnir (Thunder Hammer): Heavy mythic swing summoning towering 3D sky lightning pillar bolt!
  if (t === 'mjolnirLight' || t === 'mjolnirHeavy') {
    const isH = t === 'mjolnirHeavy';
    const def = ITEM_MAP.mjolnir || {};
    const sx = f.x + fx * 54, sy = f.y, sz = f.z + fz * 54;
    const rad = def.lightningRadius || 118;
    const dmg = Math.round((isH ? (def.heavyDmg || 42) : (def.dmg || 30)) * f.style.str);
    const kb = isH ? (def.heavyKb || 680) : (def.kb || 520);
    const kbY = isH ? (def.heavyKbY || 410) : (def.kbY || 270);
    const stunDur = def.stunDur || 1.25;
    AudioEngine.playThunderBolt?.();
    if (f.isPlayer) haptics.hitHeavy();
    Cam.shake = Math.max(Cam.shake, isH ? 15 : 11);
    triggerImpactFlash('flash-cyan');
    scene3d.spawnThunderPillar?.(sx, sy, sz, rad, '#a855f7');
    const mGy = getGroundHeightAt(sx, sz, sy + 24);
    if (mGy > -500) scene3d.spawnGroundCrack?.(sx, mGy, sz, '#a855f7', isH ? 1.42 : 1.12);
    spawnRingBurst(sx, sy + 8, sz, '#a855f7', rad);
    spawnRingBurst(sx, sy + 12, sz, '#38bdf8', rad * 0.78);
    spawnPopup(sx, sy + 76, sz, isH ? 'HALILINTAR!' : 'THUNDER SLAM!', '#c084fc', 1.32);
    damageClonesInRadius(f, sx, sy + 24, sz, rad, dmg);
    for (const target of Game.fighters) {
      if (target === f || target.eliminated || target.state === 'dead' || target.invuln > 0 || target.team === f.team) continue;
      if (Math.hypot(target.x - sx, target.z - sz) <= rad + 18 && Math.abs((target.y + 24) - (sy + 24)) <= 84) {
        const dx = target.x - sx, dz = target.z - sz, dl = Math.hypot(dx, dz) || 1;
        applyHit3D(f, target, dmg, (dx / dl) * kb, (dz / dl) * kb, kbY, true, '#a855f7', true, true);
        target.stunTimer = Math.max(target.stunTimer || 0, stunDur);
        spawnPopup(target.x, target.y + 74, target.z, 'STUNNED!', '#38bdf8', 1.18);
      }
    }
    if (f.weapon && f.weapon.type === 'mjolnir') {
      f.weapon.ammo--;
      if (f.weapon.ammo <= 0) {
        f.weapon = null;
        spawnPopup(f.x, f.y + 56, f.z, def.breakText || 'Palu Petir Pudar!', '#c084fc', 0.9);
      }
    }
    return;
  }

  let reach = 42, radius = 34, dmg = 11, kb = 165, kbY = 120, heavy = false, isSpecial = false, gb = false, groundBounce = false, freezeDur = 0, color = '#fbbf24';
  if (t === 'light1')       { reach = 38; radius = 34; dmg = 8;  kb = 85;  kbY = 55; }
  else if (t === 'light2')  { reach = 40; radius = 34; dmg = 10; kb = 95;  kbY = 70; }
  else if (t === 'light3')  { reach = 44; radius = 38; dmg = 13; kb = 125; kbY = 125; color = '#fbbf24'; }
  else if (t === 'light4')  { reach = 48; radius = 42; dmg = 19; kb = 365; kbY = 250; heavy = true; color = '#fb923c'; spawnRingBurst(f.x + fx*34, f.y + 24, f.z + fz*34, '#fb923c', 74); }
  else if (t === 'dlight')  { reach = 48; radius = 42; dmg = 13; kb = 145; kbY = 370; color = '#38bdf8'; spawnRingBurst(f.x + fx*24, f.y + 8, f.z + fz*24, '#38bdf8', 62); }
  else if (t === 'slight')  { reach = 50; radius = 38; dmg = 12; kb = 160; kbY = 130; color = '#fbbf24'; }
  else if (t === 'nair')    { reach = 6;  radius = 58; dmg = 14; kb = 110; kbY = 330; color = '#fde047'; spawnRingBurst(f.x, f.y + 26, f.z, '#fde047', 60); }
  else if (t === 'sair')    { reach = 48; radius = 44; dmg = 17; kb = 360; kbY = 175; heavy = true; color = '#fb923c'; spawnRingBurst(f.x + fx*32, f.y + 24, f.z + fz*32, '#fb923c', 64); }
  else if (t === 'dair')    { reach = 40; radius = 44; dmg = 15; kb = 190; kbY = -360; heavy = true; color = '#f97316'; spawnRingBurst(f.x + fx*24, f.y + 12, f.z + fz*24, '#f97316', 62); }
  else if (t === 'airRecovery') { reach = 24; radius = 66; dmg = 20; kb = 245; kbY = 435; heavy = true; color = '#38bdf8'; spawnRingBurst(f.x, f.y + 28, f.z, '#38bdf8', 78); }
  else if (t === 'airGroundPound') {
    reach = 10; radius = 84; dmg = 26; kb = 360; kbY = 275; heavy = true; gb = true; groundBounce = true; color = '#f97316';
    scene3d.spawnShockwaveDome?.(f.x, f.y + 10, f.z, '#f97316', 102);
    const gpGy = getGroundHeightAt(f.x, f.z, f.y + 24);
    if (gpGy > -500) scene3d.spawnGroundCrack?.(f.x, gpGy, f.z, '#f97316', 1.12);
    spawnRingBurst(f.x, f.y + 6, f.z, '#fde047', 96);
  }
  else if (t === 'sweep')   { reach = 44; radius = 42; dmg = 14; kb = 135; kbY = 235; color = '#f59e0b'; spawnRingBurst(f.x, f.y + 8, f.z, '#f59e0b', 56); }
  else if (t === 'launcher'){ reach = 44; radius = 40; dmg = 18; kb = 115; kbY = 445; heavy = true; color = '#fb923c'; }
  else if (t === 'counter') { reach = 50; radius = 46; dmg = 26; kb = 455; kbY = 295; heavy = true; gb = true; color = '#fde047'; }
  else if (t === 'chargeSmash') { reach = 52; radius = 46; dmg = 33; kb = 570; kbY = 335; heavy = true; gb = true; color = '#ef4444'; spawnRingBurst(f.x + fx*36, f.y + 22, f.z + fz*36, '#ef4444', 88); }
  else if (t === 'dashLight') { reach = 46; radius = 38; dmg = 15; kb = 265; kbY = 195; color = '#fb923c'; }
  else if (t === 'dashHeavy') { reach = 52; radius = 44; dmg = 24; kb = 455; kbY = 265; heavy = true; color = '#ef4444'; }
  else if (t === 'airLight1') { reach = 42; radius = 40; dmg = 13; kb = 135; kbY = 235; color = '#fde047'; }
  else if (t === 'airLight2') { reach = 44; radius = 42; dmg = 16; kb = 220; kbY = 265; color = '#fb923c'; }
  else if (t === 'heavy')     { reach = 48; radius = 42; dmg = 22; kb = 395; kbY = 275; heavy = true; color = '#ef4444'; }
  else if (t === 'airHeavy')  { reach = 14; radius = 72; dmg = 22; kb = 345; kbY = 250; heavy = true; groundBounce = true; color = '#f97316'; spawnRingBurst(f.x, f.y + 4, f.z, '#f97316', 86); }
  else if (t === 'batLight')     { reach = 54; radius = 42; dmg = 20; kb = 350; kbY = 195; heavy = true; color = '#f59e0b'; }
  else if (t === 'batHeavy')     { reach = 58; radius = 48; dmg = 31; kb = 560; kbY = 320; heavy = true; gb = true; color = '#ef4444'; }
  else if (t === 'hammerLight')  { reach = 56; radius = 46; dmg = 26; kb = 430; kbY = 230; heavy = true; color = '#ef4444'; spawnRingBurst(f.x + fx*40, f.y + 16, f.z + fz*40, '#ef4444', 76); }
  else if (t === 'hammerHeavy')  { reach = 60; radius = 52; dmg = 38; kb = 620; kbY = 340; heavy = true; gb = true; groundBounce = true; color = '#ef4444'; spawnRingBurst(f.x + fx*42, f.y + 8, f.z + fz*42, '#ef4444', 100); }
  else if (t === 'special_blaze')  { reach = 0; radius = 92; dmg = 28; kb = 445; kbY = 320; heavy = true; isSpecial = true; color = '#ff5722'; spawnRingBurst(f.x, f.y + 20, f.z, '#ff5722', 105); }
  else if (t === 'special_katana') { reach = 36; radius = 64; dmg = 27; kb = 415; kbY = 245; heavy = true; isSpecial = true; color = '#38bdf8'; spawnRingBurst(f.x, f.y + 24, f.z, '#38bdf8', 86); }
  else if (t === 'special_wings')  { reach = 0; radius = 78; dmg = 23; kb = 295; kbY = 415; heavy = true; isSpecial = true; color = '#34d399'; spawnRingBurst(f.x, f.y + 24, f.z, '#34d399', 90); }
  else if (t === 'special_frost')  { reach = 0; radius = 108; dmg = 24; kb = 260; kbY = 180; heavy = true; isSpecial = true; freezeDur = 1.65; color = '#67e8f9'; spawnRingBurst(f.x, f.y + 16, f.z, '#67e8f9', 112); }
  else if (t === 'special_giant')  {
    reach = 28; radius = 112; dmg = 34; kb = 520; kbY = 345; heavy = true; isSpecial = true; gb = true; groundBounce = true; color = '#f59e0b';
    const gx = f.x + fx * 24, gz = f.z + fz * 24;
    const gGy = getGroundHeightAt(gx, gz, f.y + 32);
    if (gGy > -500) scene3d.spawnGroundCrack?.(gx, gGy, gz, '#f59e0b', 1.38);
    spawnRingBurst(gx, f.y + 8, gz, '#f59e0b', 118);
  }
  else if (t === 'special_shadow') { reach = 36; radius = 58; dmg = 31; kb = 460; kbY = 260; heavy = true; isSpecial = true; gb = true; color = '#a78bfa'; spawnRingBurst(f.x + fx*28, f.y + 24, f.z + fz*28, '#a78bfa', 82); }

  const hx = f.x + fx*reach, hz = f.z + fz*reach;
  damageClonesInRadius(f, hx, f.y + 24, hz, radius, Math.round(dmg * (isSpecial ? f.style.tec : f.style.str)));
  let landed = false;
  for (const target of Game.fighters) {
    if (target === f || target.eliminated || target.state === 'dead' || target.invuln > 0 || target.team === f.team) continue;
    if (Math.hypot(target.x - hx, target.z - hz) <= radius + 19 && Math.abs((target.y + 24) - (f.y + 24)) <= 62) {
      let dirX = target.x - f.x, dirZ = target.z - f.z, dl = Math.hypot(dirX, dirZ) || 1;
      dirX = (dirX/dl)*0.55 + fx*0.45; dirZ = (dirZ/dl)*0.55 + fz*0.45;
      const dl2 = Math.hypot(dirX, dirZ) || 1;
      applyHit3D(f, target, Math.round(dmg * (isSpecial ? f.style.tec : f.style.str)), (dirX/dl2)*kb, (dirZ/dl2)*kb, kbY, heavy, color, gb, groundBounce);
      if (t === 'dlight') target.hitstun = Math.max(target.hitstun || 0, 0.50);
      if (freezeDur > 0) {
        target.freezeTimer = Math.max(target.freezeTimer || 0, freezeDur);
        target.vx *= 0.25; target.vz *= 0.25;
        spawnPopup(target.x, target.y + 72, target.z, 'BEKU!', '#67e8f9', 1.24);
      }
      landed = true;
    }
  }
  if (landed && ['batLight', 'batHeavy', 'hammerLight', 'hammerHeavy'].includes(t) && f.weapon) {
    f.weapon.ammo--; if (f.weapon.ammo <= 0) { const wn = f.weapon.name; f.weapon = null; spawnPopup(f.x, f.y + 56, f.z, `${wn} Patah!`, '#94a3b8', 0.85); }
  }
}

function handleKO(f, isRingOut) {
  if (f.state === 'dead' || f.eliminated) return;
  f.lives = Math.max(0, f.lives - 1); f.state = 'dead'; f.stateTimer = 1.65; f.weapon = null; f.hp = 0; f.ampedTimer = 0;
  f.stunTimer = 0; f.freezeTimer = 0; f.damageTier = getDamageColorTier(f);
  f.killStreak = 0; f.multiKillCount = 0; f.multiKillTimer = 0;
  Cam.shake = 16; Game.hitstop = 0.095;
  const killer = (f.lastHitBy && (Game.time - f.lastHitTime) < 6.0) ? f.lastHitBy : null;
  if (f.isPlayer || (killer && killer.isPlayer)) haptics.ko();
  if (killer && killer !== f) {
    killer.kos++; if (isRingOut) killer.ringOuts++; killer.amp = Math.min(100, killer.amp + 22);
    killer.killStreak = (killer.killStreak || 0) + 1;
    killer.multiKillCount = killer.multiKillTimer > 0 ? ((killer.multiKillCount || 1) + 1) : 1;
    killer.multiKillTimer = 4.5;
    addKillFeed(`${killer.name} KO ${f.name}${isRingOut ? ' [RING OUT!]' : ''}`, isRingOut ? '#f97316' : '#ef4444');
  } else addKillFeed(`${f.name} jatuh! [RING OUT]`, '#94a3b8');

  const blastColor = isRingOut ? '#f97316' : (killer?.palette?.main || '#ef4444');
  scene3d.spawnKoBlast?.(f.x, Math.max(-55, f.y + 20), f.z, blastColor);
  AudioEngine.playKoBlast?.();

  const isElimination = Config.mode !== 'practice' && f.lives <= 0;
  if (Config.mode === 'practice' && f.lives <= 0) f.lives = 3;
  if (isElimination) f.eliminated = true;

  const aliveFighters = Game.fighters.filter((x) => !x.eliminated);
  const aliveTeams = new Set(aliveFighters.map((x) => x.team));
  const isMatchDecider = isElimination && aliveTeams.size <= 1 && !Game.dramaticFinishPending;

  const wasFirstStrike = !Game.firstStrikeDone;
  Game.firstStrikeDone = true;

  if (isMatchDecider) {
    // 0.95s DRAMATIC FINISH! Slow-Mo Zoom Camera + Broadcast Callout + Golden Shockwaves!
    const finisher = (killer && killer !== f) ? killer : (aliveFighters[0] || f);
    Game.dramaticFinishPending = true;
    Game.dramaticFinishTimer = 0.95;
    Game.slowMoTimer = 0.95;
    Game.timeScale = 0.22;
    Game.dramaticTarget = { x: f.x, y: Math.max(10, f.y + 22), z: f.z };
    scene3d.setDramaZoom?.(f.x, Math.max(10, f.y + 22), f.z, 0.92, 1.05);
    triggerImpactFlash('flash-ko');
    AudioEngine.announce?.('dramatic_finish');
    broadcastBanner('DRAMATIC FINISH!', `${finisher.name} MENANG TELAK!`, 'gold', 'finish', 1550);
    window.triggerDramaticOverlay?.(true);
    clearTimeout(dramaticOverlayTimeoutId);
    dramaticOverlayTimeoutId = setTimeout(() => {
      window.triggerDramaticOverlay?.(false);
    }, 1100);

    // Extra golden shockwaves & starbursts on decisive finish!
    scene3d.spawnShockwaveDome?.(f.x, Math.max(12, f.y + 24), f.z, '#fde047', 148);
    scene3d.spawnShockwaveDome?.(f.x, Math.max(12, f.y + 24), f.z, '#f59e0b', 186);
    scene3d.spawnImpactStarburst?.(f.x, Math.max(18, f.y + 24), f.z, '#fde047', 2.25);
    spawnRingBurst(f.x, Math.max(12, f.y + 18), f.z, '#fde047', 140);
    spawnParticles(f.x, Math.max(16, f.y + 24), f.z, '#fde047', 30, 310, 10, 0.85, 180);
  } else {
    // Broadcast Voice Announcer + Esports Kill-Streak Banners (Priority: First Strike -> Triple -> Double -> Unstoppable -> KO/Ring-Out)
    if (wasFirstStrike && killer && killer !== f) {
      AudioEngine.announce?.('first_strike');
      broadcastBanner('FIRST STRIKE!', `${killer.name} PEMBUKA K.O.!`, 'gold', 'ko', 1350);
    } else if (killer && killer !== f && killer.multiKillCount >= 3) {
      AudioEngine.announce?.('triple_ko');
      broadcastBanner('TRIPLE K.O.!', `${killer.name} TAK TERBENDUNG!`, 'crimson', 'ko', 1500);
    } else if (killer && killer !== f && killer.multiKillCount === 2) {
      AudioEngine.announce?.('double_ko');
      broadcastBanner('DOUBLE K.O.!', `${killer.name} KOMBO MAUT!`, 'gold', 'ko', 1400);
    } else if (killer && killer !== f && killer.killStreak >= 3) {
      AudioEngine.announce?.('unstoppable');
      broadcastBanner('UNSTOPPABLE!', `${killer.name} • ${killer.killStreak} STREAK!`, 'gold', 'finish', 1450);
    } else {
      AudioEngine.announce?.(isRingOut ? 'ringout' : 'ko');
      if (isElimination || (killer && killer.isPlayer)) {
        broadcastBanner(
          isRingOut ? 'RING OUT!' : 'K.O.!',
          killer ? `${killer.name} • ${isElimination ? 'ELIMINATED!' : 'TAKEDOWN!'}` : `${f.name} OUT!`,
          isRingOut ? 'crimson' : 'gold',
          isRingOut ? 'ringout' : 'ko',
          isElimination ? 1450 : 1000
        );
      }
    }

    if (isElimination || (killer && killer.isPlayer)) {
      Game.slowMoTimer = isElimination ? 0.62 : 0.34;
      Game.timeScale = isElimination ? 0.25 : 0.44;
      scene3d.setDramaZoom?.(f.x, Math.max(10, f.y + 24), f.z, isElimination ? 0.75 : 0.45, isElimination ? 0.8 : 0.45);
      triggerImpactFlash('flash-ko');
    }
  }

  vfx.koSlowMo(f, isRingOut, isElimination || isMatchDecider);
  scene3d.spawnShockwaveDome?.(f.x, Math.max(12, f.y + 24), f.z, isRingOut ? '#f97316' : '#ef4444', 120);
  if (isRingOut) {
    spawnPopup(f.x, 45, f.z, 'RING OUT!', '#f97316', 1.65);
    spawnParticles(f.x, 10, f.z, '#f97316', 24, 280, 10, 0.7, 220);
    Game.particles.push({ type: 'pillar', x: f.x, y: -120, z: f.z, color: f.palette.main, life: 0.65, maxLife: 0.65 });
  } else {
    spawnPopup(f.x, f.y + 62, f.z, 'K.O.!', '#ef4444', 1.65);
    spawnParticles(f.x, f.y + 24, f.z, '#ef4444', 24, 260, 10, 0.65, 320);
  }
  if (isElimination && !Game.dramaticFinishPending) { checkMatchEnd(); }
}

function respawnFighter(f) {
  if (f.eliminated) return;
  f.x = (Math.random() - 0.5) * 150; f.z = (Math.random() - 0.5) * 115; f.y = 145;
  f.vx = 0; f.vy = 0; f.vz = 0; f.hp = f.maxHp; f.hpGhost = f.maxHp;
  f.mp = Math.max(f.mp, f.maxMp * 0.5); f.state = 'idle'; f.invuln = 2.0; f.guardStamina = 100;
  f.jumpsLeft = MAX_JUMPS; f.recoveryUsed = false; f.lastHitBy = null; f.chargingSmash = 0;
  f.chaseDodgeTimer = 0; f.gcWindow = 0; f.gcSuspendTimer = 0; f.airDodgeCd = 0;
  f.hitstun = 0; f.stringGraceTimer = 0; f.trueComboCount = 0; f.stringCount = 0;
  f.stunTimer = 0; f.freezeTimer = 0;
  f.damageTier = getDamageColorTier(f);
  spawnRingBurst(f.x, 10, f.z, '#38bdf8', 58);
}

// =========================================================================
// PRO AI v2, PLAYER & ANIMATION INTERPOLATION
// =========================================================================
function updateAI(f, dt) {
  if (['dead','hurt','knocked'].includes(f.state) || f.eliminated || f.stunTimer > 0 || f.freezeTimer > 0) return;

  // Practice / Training Lab Dummy Behavior Override (DIAM = Stand, GUARD = Block, LAWAN = Fight AI)
  if (PracticeLab.active && !f.isPlayer && !f.isRemote && PracticeLab.dummyMode !== 'fight') {
    const p1 = Game.fighters[0];
    if (p1 && !p1.eliminated && p1.state !== 'dead') {
      f.facing = Math.atan2(p1.x - f.x, p1.z - f.z);
    }
    f.dashing = false;
    if (f.onGround) {
      f.vx *= Math.pow(0.04, dt);
      f.vz *= Math.pow(0.04, dt);
      if (Math.hypot(f.vx, f.vz) < 8) { f.vx = 0; f.vz = 0; }
      if (PracticeLab.dummyMode === 'guard') {
        f.state = 'guard';
        f.guardStamina = 100;
        f.guardTime = Math.max(f.guardTime + dt, 0.35);
      } else {
        f.state = 'idle';
        f.guardTime = 0;
      }
    } else if (f.state === 'guard') {
      f.state = 'idle';
      f.guardTime = 0;
    }
    return;
  }

  const isHard = Config.difficulty === 'hard';
  const diffMult = isHard ? 1.32 : (Config.difficulty === 'easy' ? 0.62 : 0.98);

  // Pro AI v2: Cancel mid-air Spot-Dodge into Gravity Cancel OR Chase Dodge into Air Recovery/SAir!
  if (f.state === 'roll') {
    if (isHard) {
      const target = findLockTarget(f, 260);
      if (!f.onGround && f.gcWindow > 0 && f.ai.wantGcFollowup && target) {
        f.ai.wantGcFollowup = false;
        f.facing = Math.atan2(target.x - f.x, target.z - f.z);
        const canSkill = f.mp >= f.accessory.mpCost && f.skillCd <= 0 && Math.random() < 0.55;
        triggerGravityCancel(f, canSkill ? 'special' : 'heavy');
        return;
      }
      if (f.rollVariant === 'chase' && (f.chaseCancelElapsed || 0) >= 0.07 && target) {
        const td = Math.hypot(target.x - f.x, target.z - f.z);
        if (td < 135) {
          f.state = 'idle'; f.attackType = null; f.vx *= 0.45; f.vz *= 0.45;
          f.facing = Math.atan2(target.x - f.x, target.z - f.z);
          if (f.onGround && target.y > f.y + 18) {
            f.vy = f.style.jmp * 0.96; f.onGround = false; f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
          }
          f.ai.comboChainStage = 0;
          if (!f.onGround) {
            if (!f.recoveryUsed && (target.y > f.y + 12 || Math.random() < 0.5)) {
              f._aiWantGroundPound = false;
              startAttack(f, 'heavy'); // Air Recovery finisher!
            } else {
              f._aiWantSair = true;
              startAttack(f, 'light'); // SAir kill kick!
            }
          } else {
            startAttack(f, 'heavy');
          }
          return;
        }
      }
    }
    return;
  }

  if (f.amp >= 100 && Math.random() < 0.04 * diffMult) { activateAmpedOverdrive(f); return; }

  // Reliable Off-Stage Recovery (jumps -> Aerial Recovery -> Wings special / Air Dodge back to stage!)
  if (!isSafeFloor(f.x, f.z) || f.y < -5) {
    const len = Math.hypot(-f.x, -f.z) || 1, mx = -f.x/len, mz = -f.z/len;
    f.facing = Math.atan2(mx, mz);
    const steerSpd = isHard ? f.style.spd * 1.18 : f.style.spd;
    f.vx += (mx * steerSpd - f.vx) * Math.min(1, dt * (isHard ? 12 : 8));
    f.vz += (mz * steerSpd - f.vz) * Math.min(1, dt * (isHard ? 12 : 8));
    if (f.y < (isHard ? 32 : 12)) {
      if (f.jumpsLeft > 0 && f.vy < (isHard ? 65 : 45)) {
        const wasAir = !f.onGround;
        f.vy = f.style.jmp; f.jumpsLeft--; f.onGround = false; AudioEngine.jump();
        if (wasAir) spawnRingBurst(f.x, f.y + 4, f.z, '#e0f2fe', 42);
      } else if (!f.onGround && !f.recoveryUsed && f.vy < (isHard ? 80 : 40) && f.state !== 'attack' && f.state !== 'special') {
        f._aiWantGroundPound = false;
        f.facing = Math.atan2(mx, mz);
        startAttack(f, 'heavy'); // Guaranteed Aerial Recovery toward stage center!
      } else if (f.accessory.id === 'wings' && f.mp >= f.accessory.mpCost && f.skillCd <= 0 && f.vy < 20) {
        f.facing = Math.atan2(mx, mz);
        startAttack(f, 'special');
      } else if (isHard && !f.onGround && f.airDodgeCd <= 0 && f.y > -75 && f.vy < -20) {
        // Directional air dodge impulse back onto the ledge!
        f.airDodgeCd = 2.4;
        f.state = 'roll'; f.rollVariant = 'roll'; f.rollDur = 0.24; f.stateTimer = 0.24; f.invuln = Math.max(f.invuln, 0.24);
        f.vx = mx * 490; f.vz = mz * 490; f.vy = Math.max(85, f.vy * 0.2);
        AudioEngine.dash();
        scene3d.spawnAfterimage?.(f, '#bae6fd');
      }
    }
    return;
  }

  if (f.ai.wantGuard > 0) { f.ai.wantGuard -= dt; f.state = 'guard'; f.guardTime += dt; f.vx *= 0.85; f.vz *= 0.85; return; }
  else if (f.state === 'guard') { f.state = 'idle'; f.guardTime = 0; }

  f.ai.thinkTimer -= dt;
  const target = findLockTarget(f, 999); if (!target) return;

  // Pro AI v2: Chain DLight Launcher -> Chase Dodge -> Air Recovery / SAir!
  const targetDist = Math.hypot(target.x - f.x, target.z - f.z);
  if (f.chaseDodgeTimer > 0 && f.state !== 'special') {
    const wantHardChain = isHard && (f.ai.comboChainStage === 1 || target.y > f.y + 16 || targetDist > 52);
    if ((wantHardChain && Math.random() < 0.32) || (targetDist > 62 && Math.random() < 0.06 * diffMult)) {
      if (f.ai.comboChainStage === 1) f.ai.comboChainStage = 2;
      startChaseDodge(f);
      return;
    }
  }

  // Pro AI v2: Trigger Gravity Cancel mid-air when pressured!
  if (isHard && !f.onGround && f.state !== 'attack' && f.state !== 'special' && targetDist < 135) {
    if (f.gcWindow > 0) {
      f.facing = Math.atan2(target.x - f.x, target.z - f.z);
      triggerGravityCancel(f, (f.mp >= f.accessory.mpCost && f.skillCd <= 0) ? 'special' : 'heavy');
      return;
    }
    const pressured = (target.state === 'attack' || target.state === 'special' || targetDist < 92);
    if (pressured && f.airDodgeCd <= 0 && Math.random() < 0.09) {
      f.ai.wantGcFollowup = true;
      startAirSpotDodge(f);
      return;
    }
  }

  if (!f.weapon) {
    for (const it of Game.items) {
      if (it.y > 45) continue;
      const d = Math.hypot(it.x - f.x, it.z - f.z);
      if (d < 128 && (it.type === 'bottle' ? f.hp < f.maxHp * 0.78 : d < 98)) {
        const dist = d || 1; f.facing = Math.atan2(it.x - f.x, it.z - f.z);
        f.vx = ((it.x - f.x)/dist)*f.style.spd; f.vz = ((it.z - f.z)/dist)*f.style.spd; f.state = 'move';
        if (dist < 44) tryPickupOrThrow(f, true, false); return;
      }
    }
  }
  if (f.state === 'attack' || f.state === 'special') return;

  const dx = target.x - f.x, dz = target.z - f.z, dist = Math.hypot(dx, dz) || 1, nx = dx/dist, nz = dz/dist;
  if (target.state === 'attack' && dist < 85 && Math.random() < 0.04 * diffMult) {
    if (f.rollCd <= 0 && Math.random() < 0.45) { f.facing = Math.atan2(-nz, nx); startDodgeRoll(f); return; }
    if (f.guardStamina > 30) { f.ai.wantGuard = 0.28 + Math.random()*0.18; f.state = 'guard'; f.guardTime = 0; return; }
  }
  const rangedWeapon = f.weapon && ['pistol', 'rocket', 'shield'].includes(f.weapon.type);
  const ideal = rangedWeapon ? 190 : 48;
  const spdBoost = f.ampedTimer > 0 ? 1.14 : 1.0;
  if (dist > ideal + 15) {
    if (dist > 160 && Math.random() < 0.025 * diffMult) f.dashing = true;
    const spd = f.style.spd * spdBoost * (f.dashing ? 1.42 : 0.95);
    f.vx += (nx*spd - f.vx)*Math.min(1, dt*8); f.vz += (nz*spd - f.vz)*Math.min(1, dt*8);
    f.facing = Math.atan2(nx, nz); f.state = f.dashing ? 'dash' : 'move';
  } else {
    f.dashing = false; f.facing = Math.atan2(nx, nz);
    f.vx += (-nz*f.ai.strafeDir*f.style.spd*0.45 - f.vx)*Math.min(1, dt*6);
    f.vz += (nx*f.ai.strafeDir*f.style.spd*0.45 - f.vz)*Math.min(1, dt*6);
    f.state = 'move';
  }

  if (f.ai.thinkTimer <= 0) {
    f.ai.thinkTimer = (0.24 + Math.random()*0.26) / diffMult;
    if (Math.random() < 0.3) f.ai.strafeDir *= -1;
    if (f.weapon && f.weapon.type === 'bottle' && f.hp < f.maxHp * 0.82) { startAttack(f, 'light'); return; }
    if (f.weapon && ['bomb', 'iceOrb', 'pistol', 'rocket', 'shield', 'emptyBottle'].includes(f.weapon.type) && dist < 255) {
      startAttack(f, f.weapon.type === 'shield' ? 'light' : 'heavy'); return;
    }
    if (f.mp >= f.accessory.mpCost && f.skillCd <= 0 && Math.random() < (isHard ? 0.38 : 0.26) * diffMult) {
      const aid = f.accessory.id;
      const isRangedSkill = ['cannon', 'dragon', 'repulsor', 'batarang', 'heatvision'].includes(aid);
      const isDashSkill = ['katana', 'chidori', 'rasengan', 'shadow', 'boots'].includes(aid);
      const isHookSkill = aid === 'scythe';
      const isSummonSkill = aid === 'bunshin' && Game.clones.filter((c) => c.owner === f).length === 0;
      if (isHookSkill && dist < 195) {
        // Pro AI v2: Aim Soul Scythe cleanly to hook opponent & fling toward the nearest Ring-Out ledge!
        const edge = getNearestEdgeDir(target.x, target.z);
        const aimX = (target.x - f.x) * 0.78 + edge.x * 28;
        const aimZ = (target.z - f.z) * 0.78 + edge.z * 28;
        f.facing = Math.atan2(aimX, aimZ);
        startAttack(f, 'special');
        return;
      }
      if ((isRangedSkill && dist < 285 && dist > 55) || (isDashSkill && dist < 210) || (isSummonSkill && dist < 250) || dist < 88) {
        startAttack(f, 'special'); return;
      }
    }
    if (dist < 82 && Math.random() < 0.76 * diffMult) {
      if (target.state === 'guard' && Math.random() < 0.5) startAttack(f, 'chargeSmash', 0.8);
      else if (f.onGround && Math.random() < (isHard ? 0.44 : 0.22)) {
        // Open DLight launcher -> Chase Dodge -> Air Recovery/SAir chain!
        f._aiWantDlight = true;
        f.ai.comboChainStage = 1;
        startAttack(f, 'light');
      } else if (!f.onGround && isHard) {
        if (!f.recoveryUsed && target.y > f.y + 8) { f._aiWantGroundPound = false; startAttack(f, 'heavy'); }
        else { f._aiWantSair = true; startAttack(f, 'light'); }
      } else {
        startAttack(f, (!isSafeFloor(target.x + nx*55, target.z + nz*55) || Math.random() < 0.34) ? 'heavy' : 'light');
      }
    } else if (f.onGround && target.y > f.y + 30 && dist < 110 && Math.random() < (isHard ? 0.65 : 0.4)) {
      f.vy = f.style.jmp; f.onGround = false; f.jumpsLeft--; AudioEngine.jump();
    }
  }
}

const actSkillEl = document.getElementById('actSkill'), skillMpTxt = document.getElementById('skillMpTxt'), skillFillEl = document.getElementById('skillFill'), skillRingProgEl = document.getElementById('skillRingProg');
const skillIconSlotEl = document.getElementById('skillIconSlot'), skillCdNumEl = document.getElementById('skillCdNum');
const actGuardRollEl = document.getElementById('actGuardRoll'), grdRollSubEl = document.getElementById('grdRollSub');
const actPunchEl = document.getElementById('actPunch'), punchSubEl = document.getElementById('punchSub'), punchIconSlotEl = document.getElementById('punchIconSlot');
const actSmashEl = document.getElementById('actSmash'), smashSubEl = document.getElementById('smashSub');
const actAmpEl = document.getElementById('actAmp'), ampFillEl = document.getElementById('ampFill'), ampLabelEl = document.getElementById('ampLabel');
const guardIconSlotEl = document.getElementById('guardIconSlot'), smashIconSlotEl = document.getElementById('smashIconSlot'), jumpIconSlotEl = document.getElementById('jumpIconSlot');
if (guardIconSlotEl) guardIconSlotEl.innerHTML = COMBAT_ICONS.roll || COMBAT_ICONS.shield;
if (smashIconSlotEl) smashIconSlotEl.innerHTML = COMBAT_ICONS.smash;
if (jumpIconSlotEl) jumpIconSlotEl.innerHTML = COMBAT_ICONS.jump;
if (punchIconSlotEl) punchIconSlotEl.innerHTML = COMBAT_ICONS.fist;
let lastPunchIconKey = '', lastSkillAccId = '', lastSmashGrab = false;

function syncMobileButtons(f) {
  if (!f) return;
  const mv = Input.getMoveVec();
  const cost = f.ampedTimer > 0 ? Math.round(f.accessory.mpCost * 0.72) : f.accessory.mpCost;
  const mpRatio = Math.min(1, f.mp / Math.max(1, cost));
  const cdRatio = f.skillCd > 0 ? Math.max(0, 1 - f.skillCd / f.skillMaxCd) : 1;
  const batteryRatio = Math.min(mpRatio, cdRatio);
  const batteryPct = Math.round(batteryRatio * 100);
  const ready = f.mp >= cost && f.skillCd <= 0;

  if (skillIconSlotEl && f.accessory && f.accessory.id !== lastSkillAccId) {
    lastSkillAccId = f.accessory.id;
    skillIconSlotEl.innerHTML = getSkillIconSvg(f.accessory.id);
  }
  if (skillFillEl) skillFillEl.style.height = batteryPct + '%';
  if (skillRingProgEl) skillRingProgEl.setAttribute('stroke-dashoffset', (196.03 * (1 - batteryRatio)).toFixed(1));
  actSkillEl.classList.toggle('mp-ready', ready);
  actSkillEl.classList.toggle('mp-low', !ready);
  actSkillEl.style.setProperty('--skill-cd', f.skillCd > 0.05 ? Math.min(1, f.skillCd / Math.max(0.01, f.skillMaxCd)).toFixed(3) : '0'); actSkillEl.classList.toggle('on-cd', f.skillCd > 0.05); // HUD radial sweep hook
  if (skillCdNumEl) {
    if (f.skillCd > 0.05) {
      skillCdNumEl.textContent = Math.ceil(f.skillCd);
      skillCdNumEl.classList.remove('hidden');
    } else {
      skillCdNumEl.classList.add('hidden');
    }
  }
  if (ready) skillMpTxt.textContent = (!f.onGround && f.gcWindow > 0) ? 'GC SKILL' : 'SIAP';
  else if (f.skillCd > 0) skillMpTxt.textContent = `${f.skillCd.toFixed(1)}s`;
  else skillMpTxt.textContent = `${Math.round(mpRatio * 100)}%`;

  // 2-Tile (135-unit) Seamless Pickup + Held Weapon Icon Mapping right on PUNCH / SMASH!
  const nearIdx = !f.weapon ? findNearbyItem(f, 135) : -1;
  const nearItem = nearIdx >= 0;
  const wType = f.weapon ? f.weapon.type : null;
  const weaponIconKey = wType === 'rocket' ? 'rocket' : (wType === 'shield' ? 'shield' : (wType === 'mjolnir' ? 'mjolnir' : wType));
  actPunchEl.classList.toggle('pickup-ready', nearItem || wType === 'bottle');
  actPunchEl.classList.toggle('counter-ready', !nearItem && !wType && f.counterWindow > 0);

  const iconKey = `${nearItem}_${weaponIconKey || ''}_${f.counterWindow > 0}`;
  if (punchIconSlotEl && iconKey !== lastPunchIconKey) {
    lastPunchIconKey = iconKey;
    punchIconSlotEl.innerHTML = getPunchIconSvg({ nearItem, weaponType: weaponIconKey, counterReady: f.counterWindow > 0 });
  }

  if (nearItem) punchSubEl.textContent = Game.items[nearIdx]?.type === 'bottle' ? 'AMBIL' : 'AMBIL';
  else if (wType === 'bottle') punchSubEl.textContent = 'MINUM';
  else if (wType === 'emptyBottle') punchSubEl.textContent = 'LEMPAR';
  else if (wType === 'bomb' || wType === 'iceOrb') punchSubEl.textContent = 'LEMPAR';
  else if (wType === 'pistol') punchSubEl.textContent = `TEMBAK ${f.weapon.ammo}`;
  else if (wType === 'rocket') punchSubEl.textContent = `ROKET ${f.weapon.ammo}`;
  else if (wType === 'shield') punchSubEl.textContent = `PERISAI ${f.weapon.ammo}`;
  else if (wType === 'mjolnir') punchSubEl.textContent = `PETIR ${f.weapon.ammo}`;
  else if (wType === 'bat' || wType === 'hammer') punchSubEl.textContent = `${wType === 'hammer' ? 'PALU' : 'BAT'} ${f.weapon.ammo}`;
  else if (f.counterWindow > 0) punchSubEl.textContent = 'COUNTER';
  else if (!f.onGround && f.gcWindow > 0) punchSubEl.textContent = 'GC LIGHT';
  else if (!f.onGround) punchSubEl.textContent = mv.z > 0.45 ? 'DAIR' : ((Math.abs(mv.x) > 0.35 || mv.mag > 0.45) ? 'SAIR' : 'NAIR');
  else if (f.dashing) punchSubEl.textContent = 'DASH';
  else if (mv.z > 0.45) punchSubEl.textContent = 'DLIGHT';
  else if (f.comboWindow > 0 && f.comboStep >= 3) punchSubEl.textContent = 'FINISH!';
  else if (f.comboWindow > 0 && f.comboStep >= 1) punchSubEl.textContent = `HIT ${f.comboStep + 1}`;
  else punchSubEl.textContent = 'PUNCH';

  const grabReady = f.onGround && !f.dashing && f.comboWindow <= 0 && !f.weapon && f.chargingSmash <= 0.12 && !!findGrabbableTarget(f, 76);
  actSmashEl.classList.toggle('charging', f.chargingSmash > 0.12);
  actSmashEl.classList.toggle('grab-ready', grabReady);
  if (smashIconSlotEl && grabReady !== lastSmashGrab) {
    lastSmashGrab = grabReady;
    smashIconSlotEl.innerHTML = grabReady ? COMBAT_ICONS.grab : COMBAT_ICONS.smash;
  }
  const willGroundPound = mv.z > 0.35 || f.recoveryUsed || (f.vy < -260 && isSafeFloor(f.x, f.z) && mv.z > -0.25);
  if (f.chargingSmash > 0.12) smashSubEl.textContent = f.weapon ? 'LEMPAR' : 'LEPAS!';
  else if (grabReady) smashSubEl.textContent = 'BANTING';
  else if (wType === 'emptyBottle' || wType === 'bomb' || wType === 'iceOrb') smashSubEl.textContent = 'LEMPAR';
  else if (wType === 'rocket') smashSubEl.textContent = 'ROKET!';
  else if (wType === 'shield') smashSubEl.textContent = 'PANTUL!';
  else if (wType === 'mjolnir') smashSubEl.textContent = 'HALILINTAR!';
  else if (wType === 'hammer') smashSubEl.textContent = 'SLAM!';
  else if (wType === 'bat') smashSubEl.textContent = 'HOMERUN';
  else if (!f.onGround && f.gcWindow > 0) smashSubEl.textContent = 'GC SMASH';
  else if (!f.onGround) smashSubEl.textContent = willGroundPound ? 'G-POUND' : 'RECOVERY';
  else if (f.dashing) smashSubEl.textContent = 'SLIDE';
  else if (f.comboWindow > 0 && f.comboStep >= 2) smashSubEl.textContent = 'LAUNCH';
  else if (f.comboWindow > 0 && f.comboStep === 1) smashSubEl.textContent = 'SWEEP';
  else smashSubEl.textContent = 'SMASH';

  actGuardRollEl.classList.toggle('guarding', f.state === 'guard');
  if (f.chaseDodgeTimer > 0) grdRollSubEl.textContent = 'CHASE CD';
  else if (!f.onGround) grdRollSubEl.textContent = f.airDodgeCd > 0 ? `${f.airDodgeCd.toFixed(1)}s` : (mv.mag < 0.45 ? 'GC DODGE' : 'AIR DODGE');
  else grdRollSubEl.textContent = f.state === 'guard' ? 'BLOK' : (f.rollCd > 0 ? 'GUARD' : 'ROLL/GRD');

  const ampPct = Math.min(100, Math.round(f.amp));
  const ampActive = f.ampedTimer > 0;
  const ampReady = !ampActive && f.amp >= 100;
  if (ampReady && f.isPlayer && !f._ampReadyNotified && Game.phase === 'playing') {
    f._ampReadyNotified = true;
    AudioEngine.pickup?.();
    spawnPopup(f.x, f.y + 68, f.z, 'AMP 100%! TAP AMP / [Q]', '#fde047', 1.12);
  } else if (f.amp < 100) {
    f._ampReadyNotified = false;
  }
  if (ampFillEl) {
    ampFillEl.style.width = (ampActive ? Math.max(0, Math.min(100, Math.round((f.ampedTimer / 8.0) * 100))) : ampPct) + '%';
  }
  if (actAmpEl) {
    actAmpEl.classList.toggle('ready', ampReady);
    actAmpEl.classList.toggle('overdrive-active', ampActive);
  }
  if (ampLabelEl) {
    ampLabelEl.textContent = ampActive ? `OVERDRIVE ${f.ampedTimer.toFixed(1)}s` : (ampReady ? 'AMP BURST! [Q]' : `AMP ${ampPct}%`);
  }
}

function updatePlayer(f, dt) {
  const lockT = findLockTarget(f, 340);
  Game.lockedTargetId = lockT ? lockT.id : null;
  if (Input.grdRollDown) Input.grdRollTime += dt;
  if (Input.buffer.timer > 0) { Input.buffer.timer -= dt; if (Input.buffer.timer <= 0) Input.buffer.action = null; }
  syncMobileButtons(f);

  // Clutch combo-breaker: AMP Overdrive can trigger out of hitstun/hurt/knocked/stun/freeze (not dead)
  if (!f.eliminated && f.state !== 'dead' && Input.consume('amp') && f.amp >= 100) {
    activateAmpedOverdrive(f);
    return;
  }

  if (f.stunTimer > 0 || f.freezeTimer > 0) {
    f.chargingSmash = 0; f.dashing = false;
    Input.consume('light'); Input.consume('heavyTap'); Input.consume('special'); Input.consume('jump'); Input.consume('roll'); Input.consume('amp');
    Input.smashReleasedCharge = 0; Input.buffer.action = null; Input.buffer.timer = 0;
    if (f.onGround) { f.vx *= Math.pow(0.08, dt); f.vz *= Math.pow(0.08, dt); }
    return;
  }

  if (['dead','hurt','knocked'].includes(f.state) || f.eliminated) {
    f.chargingSmash = 0; Input.consume('light'); Input.consume('heavyTap'); Input.consume('special'); Input.consume('jump'); Input.consume('roll'); Input.smashReleasedCharge = 0; return;
  }

  // Brawlhalla Chase Dodge Instant Attack Cancel (after 0.06s) + Air Spot-Dodge Gravity Cancel!
  if (f.state === 'roll') {
    const canChaseCancel = f.rollVariant === 'chase' && (f.chaseCancelElapsed || 0) >= 0.06;
    const canGcCancel = !f.onGround && f.gcWindow > 0;
    if ((canChaseCancel || canGcCancel) && Input.buffer.action && ['light', 'heavyTap', 'special'].includes(Input.buffer.action)) {
      const ba = Input.buffer.action; Input.buffer.action = null; Input.buffer.timer = 0;
      Input.justPressed[ba] = true;
    }
    if (canGcCancel) {
      if (Input.consume('special')) { triggerGravityCancel(f, 'special'); return; }
      if (Input.consume('heavyTap')) { triggerGravityCancel(f, 'heavy'); return; }
      if (Input.consume('light')) { triggerGravityCancel(f, 'light'); return; }
    }
    if (canChaseCancel) {
      if (Input.consume('special')) { f.state = 'idle'; f.attackType = null; f.vx *= 0.45; f.vz *= 0.45; startAttack(f, 'special'); return; }
      if (Input.consume('heavyTap')) { f.state = 'idle'; f.attackType = null; f.vx *= 0.45; f.vz *= 0.45; startAttack(f, 'heavy'); return; }
      if (Input.consume('light')) { f.state = 'idle'; f.attackType = null; f.vx *= 0.45; f.vz *= 0.45; startAttack(f, 'light'); return; }
    }
    f.chargingSmash = 0; Input.consume('jump'); Input.consume('roll'); Input.smashReleasedCharge = 0;
    return;
  }

  const canCancelRecovery = (f.state === 'attack' && f.attackHitDone && f.attackType !== 'drink' && f.attackType !== 'suplex');
  if ((f.state !== 'attack' && f.state !== 'special' || canCancelRecovery || f.chaseDodgeTimer > 0) && Input.buffer.action) {
    const ba = Input.buffer.action;
    if (ba === 'roll' && f.chaseDodgeTimer > 0) {
      Input.buffer.action = null; Input.buffer.timer = 0;
      Input.justPressed.roll = true;
    } else if (f.state !== 'attack' && f.state !== 'special' || canCancelRecovery) {
      Input.buffer.action = null; Input.buffer.timer = 0;
      if (canCancelRecovery) { f.state = 'idle'; f.attackType = null; }
      Input.justPressed[ba] = true;
    }
  }

  if (Input.smashHeld && f.onGround && f.state !== 'attack' && f.state !== 'special') {
    Input.smashHoldTime += dt;
    if (Input.smashHoldTime >= 0.15) {
      if (f.chargingSmash === 0) AudioEngine.charge();
      f.chargingSmash = Math.min(1, (Input.smashHoldTime - 0.15) / 0.45);
      f.vx *= Math.pow(0.08, dt); f.vz *= Math.pow(0.08, dt); applyAutoAim(f, 220);
      if (Math.random() < 0.45) spawnParticles(f.x, f.y + 18, f.z, '#f97316', 1, 90, 6, 0.24, -60);
      if (Input.smashHoldTime >= 0.78) { Input.smashHeld = false; Input.smashHoldTime = 0; f.chargingSmash = 0; startAttack(f, 'chargeSmash', 1.0); }
      return;
    }
  } else f.chargingSmash = 0;

  if (Input.smashReleasedCharge > 0) { const r = Input.smashReleasedCharge; Input.smashReleasedCharge = 0; f.chargingSmash = 0; startAttack(f, 'chargeSmash', r); return; }

  if (Input.consume('roll') && (f.chaseDodgeTimer > 0 || f.state !== 'special' || f.attackHitDone)) {
    f.state = 'idle'; f.attackType = null; startDodgeRoll(f); return;
  }

  if (Input.isGuard() && f.onGround && f.state !== 'attack' && f.state !== 'special') {
    if (f.state !== 'guard') f.guardTime = 0;
    f.state = 'guard'; f.dashing = false; f.guardTime += dt;
    f.vx *= Math.pow(0.05, dt); f.vz *= Math.pow(0.05, dt);
    Input.consume('light'); Input.consume('heavyTap'); Input.consume('special'); return;
  } else if (f.state === 'guard') { f.state = 'idle'; f.guardTime = 0; }

  if (Input.consume('special')) {
    if (!f.onGround && f.gcWindow > 0) { triggerGravityCancel(f, 'special'); return; }
    if (canCancelRecovery) { f.state = 'idle'; f.attackType = null; }
    startAttack(f, 'special');
  } else if (Input.consume('heavyTap')) {
    if (!f.onGround && f.gcWindow > 0) { triggerGravityCancel(f, 'heavy'); return; }
    if (canCancelRecovery) { f.state = 'idle'; f.attackType = null; }
    if (!f.weapon && tryPickupOrThrow(f, true, false)) {}
    else startAttack(f, 'heavy');
  } else if (Input.consume('light')) {
    if (!f.onGround && f.gcWindow > 0) { triggerGravityCancel(f, 'light'); return; }
    if (canCancelRecovery) { f.state = 'idle'; f.attackType = null; }
    if (!f.weapon && tryPickupOrThrow(f, true, false)) {}
    else startAttack(f, 'light');
  }

  if (Input.consume('jump') && f.jumpsLeft > 0 && (f.state !== 'special' && (f.state !== 'attack' || canCancelRecovery))) {
    if (canCancelRecovery) { f.state = 'idle'; f.attackType = null; }
    const wasAirborne = !f.onGround;
    const jmpScale = f.jumpsLeft === 3 ? 1.03 : (f.jumpsLeft === 2 ? 0.96 : 0.91);
    f.vy = f.style.jmp * jmpScale; f.onGround = false; f.jumpsLeft--; f.pose.sqY = 1.24;
    AudioEngine.jump();
    if (wasAirborne) {
      emitTutEvent('jump3');
      spawnRingBurst(f.x, f.y + 4, f.z, '#e0f2fe', 44);
      spawnParticles(f.x, f.y + 4, f.z, '#bae6fd', 8, 120, 6, 0.28, 120);
    } else {
      spawnParticles(f.x, f.y + 4, f.z, '#e2e8f0', 6, 95, 5, 0.25, 180);
    }
  }
  if (f.state === 'attack' || f.state === 'special') return;

  const mv = Input.getMoveVec(), spdBoost = f.ampedTimer > 0 ? 1.14 : 1.0;
  if (tutMoveEmitCd > 0) tutMoveEmitCd = Math.max(0, tutMoveEmitCd - dt);
  if (mv.mag > 0.06) {
    const sprint = mv.mag >= 0.82 && f.onGround;
    if (sprint && !f.dashing) { AudioEngine.dash(); spawnParticles(f.x, f.y + 4, f.z, '#e2e8f0', 5, 80, 5, 0.22, 100); }
    if (sprint && Math.random() < 0.22) spawnParticles(f.x, f.y + 3, f.z, '#cbd5e1', 1, 45, 4, 0.22, 80);
    f.dashing = sprint;
    const spd = f.style.spd * 1.16 * spdBoost * (sprint ? 1.54 : (0.62 + mv.mag * 0.50)), accel = f.onGround ? 28 : 11.5;
    f.vx += (mv.x*spd - f.vx)*Math.min(1, dt*accel); f.vz += (mv.z*spd - f.vz)*Math.min(1, dt*accel);
    f.facing = Math.atan2(mv.x, mv.z); f.state = sprint ? 'dash' : 'move';
    tutMoveAccum += Math.hypot(f.vx, f.vz) * dt;
    if ((mv.mag > 0.22 || tutMoveAccum > 40) && tutMoveEmitCd <= 0) {
      tutMoveEmitCd = 0.45;
      emitTutEvent('move');
    }
  } else {
    f.dashing = false; const drag = f.onGround ? 20 : 3.2;
    f.vx -= f.vx*Math.min(1, dt*drag); f.vz -= f.vz*Math.min(1, dt*drag);
    if (Math.hypot(f.vx, f.vz) < 10) { f.vx = 0; f.vz = 0; }
    f.state = 'idle';
  }
}

function lerp(a, b, t) { return a + (b - a) * Math.min(1, t); }
// Brawlhalla 3-phase attack curve: Anticipation wind-up (0-20%) -> Explosive snap (20-46%) -> Crisp settle (46-100%)
function easeSnap(p) {
  if (p < 0.20) return -(p / 0.20) * 0.34;
  if (p < 0.46) {
    const u = (p - 0.20) / 0.26;
    return 1.12 * (1 - Math.pow(1 - u, 3));
  }
  const u = (p - 0.46) / 0.54;
  return 1.12 * Math.cos(u * Math.PI * 0.5);
}
function updateFighterPose(f, dt) {
  const t = f.animTime;
  let bob = Math.sin(t * 5.2) * 1.9, bp = 0, br = 0, by = 0;
  let lap = 0.08, rap = 0.08, lar = 0.16, rar = -0.16, llp = 0, rlp = 0;

  if (f.chargingSmash > 0.05) { bob = -4.5; bp = -0.28; rap = -2.25; lap = -0.95; by = -0.65; }
  else if (f.state === 'roll') {
    if (f.rollVariant === 'chase') { bp = 0.72; lap = 0.85; rap = 0.85; llp = -0.6; rlp = 0.75; }
    else if (f.rollVariant === 'spot') { bp = 0.12; lap = -1.25; rap = -1.25; lar = -0.58; rar = 0.58; }
    else { bp = (1 - f.stateTimer / Math.max(0.05, f.rollDur || 0.30)) * Math.PI * 2; lap = -0.9; rap = -0.9; llp = -0.8; rlp = -0.8; }
  }
  else if (f.state === 'move' || f.state === 'dash') {
    const spd = f.state === 'dash' ? 17 : 11.5, amp = f.state === 'dash' ? 1.05 : 0.68;
    bob = Math.abs(Math.sin(t*spd)) * (f.state === 'dash' ? 4.4 : 3.2);
    bp = f.state === 'dash' ? 0.38 : 0.14;
    br = Math.sin(t*spd) * (f.state === 'dash' ? 0.09 : 0.04);
    lap = Math.sin(t*spd)*amp; rap = -Math.sin(t*spd)*amp; llp = -Math.sin(t*spd)*amp; rlp = Math.sin(t*spd)*amp;
  } else if (f.state === 'guard') { bob = -2.8; bp = 0.14; lap = -1.3; rap = -1.3; lar = -0.58; rar = 0.58; }
  else if (f.state === 'hurt') { bp = -0.42; lap = -0.75; rap = -0.75; lar = 0.68; rar = -0.68; }
  else if (f.state === 'knocked') { bp = f.tumbleAngle; lar = 0.95; rar = -0.95; llp = 0.55; rlp = -0.55; }
  else if (f.state === 'attack' || f.state === 'special') {
    const p = 1 - f.stateTimer / Math.max(0.01, f.attackDur), sw = easeSnap(p);
    if (f.attackType === 'drink') {
      bob = 1.5; bp = -0.22; rap = -2.35; rar = 0.52; lap = 0.25;
    } else if (f.attackType === 'throw' || f.attackType === 'shieldThrow') {
      rap = -2.1 * sw; by = -0.82 * sw; bp = 0.26 * Math.max(0, sw);
    } else if (f.attackType === 'rocket') {
      rap = -1.55; lap = -1.1; bp = -0.18;
    } else if (f.attackType === 'light1')      { rap = -1.85*sw; by = -0.62*sw; bp = 0.16*Math.max(0,sw); }
    else if (f.attackType === 'light2') { lap = -1.95*sw; by = 0.68*sw; bp = 0.18*Math.max(0,sw); }
    else if (f.attackType === 'light3') { by = p*Math.PI*2; rlp = -1.55*Math.sin(p*Math.PI); }
    else if (f.attackType === 'light4') { by = p*Math.PI*4; rlp = -1.85*Math.sin(p*Math.PI); bp = 0.28*Math.sin(p*Math.PI); }
    else if (f.attackType === 'dlight') { bob = -7.5*Math.sin(p*Math.PI); rlp = -1.8*sw; by = p*Math.PI*1.6; }
    else if (f.attackType === 'slight') { bp = 0.44*Math.max(0,sw); rap = -1.95*sw; by = -0.7*sw; }
    else if (f.attackType === 'nair')   { by = p*Math.PI*2.5; rlp = -1.65*Math.sin(p*Math.PI); llp = 0.55; }
    else if (f.attackType === 'sair')   { bp = -0.26; rlp = -1.8*Math.max(0,sw); llp = 0.5; }
    else if (f.attackType === 'dair')   { bp = 0.62; rlp = 0.85*Math.max(0,sw); llp = -0.65; }
    else if (f.attackType === 'airRecovery')    { by = p*Math.PI*4; rap = -2.9; bp = -0.24; }
    else if (f.attackType === 'airGroundPound') { bp = 0.92; rap = -2.5; lap = -2.5; }
    else if (f.attackType === 'sweep')  { bob = -7.5*Math.sin(p*Math.PI); by = p*Math.PI*2; rlp = -1.75*Math.sin(p*Math.PI); }
    else if (f.attackType === 'launcher') { rap = -2.8*sw; bp = -0.45*sw; }
    else if (['heavy','batHeavy','hammerLight','hammerHeavy','mjolnirLight','mjolnirHeavy','chargeSmash','counter'].includes(f.attackType)) { rap = -2.55*sw; lap = -1.9*sw; bp = 0.48*sw; }
    else if (f.attackType === 'dashLight') { bp = 0.62; rap = -1.65; lap = 0.75; by = -0.45; }
    else if (f.attackType === 'dashHeavy') { bob = -6.5; bp = -0.48; rlp = -1.72; llp = 0.42; }
    else if (f.attackType === 'airLight1') { rlp = -1.6; bp = -0.28; }
    else if (f.attackType === 'airLight2') { by = p*Math.PI*2; rlp = -1.7; llp = 0.65; }
    else if (f.attackType === 'airHeavy')  { bp = 0.68; rap = -2.3; lap = -2.3; }
    else if (f.attackType === 'special_blaze')  { by = p*Math.PI*6; lar = 1.35; rar = -1.35; }
    else if (f.attackType === 'special_katana') { bp = 0.48; rap = -1.85; rar = -1.0; }
    else if (f.attackType === 'special_cannon') { rap = -1.6; bp = -0.18; }
    else if (f.attackType === 'special_wings')  { by = p*Math.PI*4; llp = -0.95; rlp = 0.45; }
    else if (f.attackType === 'special_chidori') { bp = 0.56; rap = -1.85; lap = 0.95; by = -0.35; }
    else if (f.attackType === 'special_rasengan') { bp = 0.44; rap = -1.75; lap = -1.1; by = -0.4; }
    else if (f.attackType === 'special_bunshin') { bp = 0.08; rap = -1.35; lap = -1.35; lar = -0.45; rar = 0.45; }
    else if (f.attackType === 'special_repulsor') { bp = -0.16; rap = -1.6; lap = -1.6; lar = 0.35; rar = -0.35; }
    else if (f.attackType === 'special_batarang') { bp = 0.22; rap = -2.0*sw; by = -0.8*sw; }
    else if (f.attackType === 'special_heatvision') { bp = -0.18; by = -0.42 + p * 0.85; lar = 0.62; rar = -0.62; }
    else if (f.attackType === 'special_scythe') { bp = 0.36*sw; by = -1.5 + p * 3.4; rap = -1.9; rar = -1.2 + p * 2.4; }
    else if (f.attackType === 'special_boots')  { by = p*Math.PI*6; rlp = -1.8*Math.sin(p*Math.PI*4); llp = -1.6*Math.cos(p*Math.PI*4); bp = 0.22; }
    else { rap = -1.55*sw; }
  }
  if (!f.onGround && !['knocked','attack','special','roll'].includes(f.state)) { llp = -0.42; rlp = 0.48; lar = 0.48; rar = -0.48; }

  const k = ['knocked','roll','special'].includes(f.state) ? 30 : 22, p = f.pose;
  p.bob = lerp(p.bob, bob, dt*k);
  p.bp  = ['knocked','roll'].includes(f.state) ? bp : lerp(p.bp, bp, dt*k);
  p.br  = lerp(p.br, br, dt*k);
  p.by  = (f.state === 'special' || ['light3','light4','sweep','airLight2','nair','airRecovery','dlight'].includes(f.attackType)) ? by : lerp(p.by, by, dt*k);
  p.lap = lerp(p.lap, lap, dt*k); p.rap = lerp(p.rap, rap, dt*k);
  p.lar = lerp(p.lar, lar, dt*k); p.rar = lerp(p.rar, rar, dt*k);
  p.llp = lerp(p.llp, llp, dt*k); p.rlp = lerp(p.rlp, rlp, dt*k);
  p.sqY = lerp(p.sqY, 1.0, dt*12);
}

function updateFighters(dt) {
  const stage = getStage();
  for (const f of Game.fighters) {
    if (f.eliminated) continue;
    f.animTime += dt;
    if (f.multiKillTimer > 0) {
      f.multiKillTimer = Math.max(0, f.multiKillTimer - dt);
      if (f.multiKillTimer === 0) f.multiKillCount = 0;
    }
    if (f.invuln > 0) f.invuln = Math.max(0, f.invuln - dt);
    if (f.flashTimer > 0) f.flashTimer = Math.max(0, f.flashTimer - dt);
    if (f.comboWindow > 0) f.comboWindow = Math.max(0, f.comboWindow - dt);
    if (f.counterWindow > 0) f.counterWindow = Math.max(0, f.counterWindow - dt);
    if (f.rollCd > 0) f.rollCd = Math.max(0, f.rollCd - dt);
    if (f.airDodgeCd > 0) f.airDodgeCd = Math.max(0, f.airDodgeCd - dt);
    if (f.chaseDodgeTimer > 0) f.chaseDodgeTimer = Math.max(0, f.chaseDodgeTimer - dt);
    if (f.gcWindow > 0) f.gcWindow = Math.max(0, f.gcWindow - dt);
    if (f.gcSuspendTimer > 0) f.gcSuspendTimer = Math.max(0, f.gcSuspendTimer - dt);
    if (f.hitstun > 0) {
      f.hitstun = Math.max(0, f.hitstun - dt);
      if (f.hitstun === 0) f.stringGraceTimer = 0.90;
    } else if (f.stringGraceTimer > 0) {
      f.stringGraceTimer = Math.max(0, f.stringGraceTimer - dt);
    }
    if (f.skillCd > 0) f.skillCd = Math.max(0, f.skillCd - dt * (f.ampedTimer > 0 ? 1.5 : 1.0));
    if (f.wallBounceCd > 0) f.wallBounceCd = Math.max(0, f.wallBounceCd - dt);
    if (f.stunTimer > 0) {
      f.stunTimer = Math.max(0, f.stunTimer - dt);
      if (Math.random() < 0.45) spawnParticles(f.x + (Math.random()-0.5)*24, f.y + 24 + Math.random()*22, f.z + (Math.random()-0.5)*24, '#38bdf8', 1, 95, 5, 0.18, 0);
    }
    if (f.freezeTimer > 0) {
      f.freezeTimer = Math.max(0, f.freezeTimer - dt);
      if (Math.random() < 0.35) spawnParticles(f.x + (Math.random()-0.5)*22, f.y + 22, f.z + (Math.random()-0.5)*22, '#bae6fd', 1, 55, 5, 0.24, 40);
    }
    if (f.ampedTimer > 0) {
      f.ampedTimer = Math.max(0, f.ampedTimer - dt);
      vfx.ampOverdriveAura(f, dt);
    }
    f.hpGhost = f.hpGhost > f.hp ? Math.max(f.hp, f.hpGhost - dt * 55) : f.hp;
    f.damageTier = getDamageColorTier(f);

    if (f.isRemote) {
      if (f.remoteTarget) {
        f.x = lerp(f.x, f.remoteTarget.x, dt * 16);
        f.y = lerp(f.y, f.remoteTarget.y, dt * 16);
        f.z = lerp(f.z, f.remoteTarget.z, dt * 16);
        f.facing = f.remoteTarget.facing;
        f.state = f.remoteTarget.state || 'idle';
        f.attackType = f.remoteTarget.attackType || null;
        f.attackDur = f.remoteTarget.attackDur || 0.3;
        f.stateTimer = Math.max(0, f.stateTimer - dt);
        f.hp = f.remoteTarget.hp ?? f.hp;
        f.mp = f.remoteTarget.mp ?? f.mp;
        f.amp = f.remoteTarget.amp ?? f.amp;
        f.ampedTimer = f.remoteTarget.ampedTimer ?? 0;
        f.lives = f.remoteTarget.lives ?? f.lives;
        f.onGround = f.remoteTarget.onGround ?? true;
        f.chargingSmash = f.remoteTarget.chargingSmash ?? 0;
        if (f.lives <= 0) { f.eliminated = true; checkMatchEnd(); }
      }
      updateFighterPose(f, dt);
      continue;
    }

    if (f.state !== 'dead') {
      if (PracticeLab.active && PracticeLab.infMp && f.isPlayer) {
        f.mp = f.maxMp;
        f.skillCd = 0;
      } else {
        f.mp = Math.min(f.maxMp, f.mp + f.style.mpRegen * (f.ampedTimer > 0 ? 1.5 : 1.0) * dt);
      }
      if (f.state !== 'guard') f.guardStamina = Math.min(100, f.guardStamina + 28 * dt);
    }
    if (f.state === 'dead') { f.stateTimer -= dt; if (f.stateTimer <= 0) respawnFighter(f); continue; }

    if (Game.phase === 'playing') { if (f.isPlayer) updatePlayer(f, dt); else updateAI(f, dt); }

    if (f.state === 'roll') {
      f.stateTimer -= dt;
      if (f.rollVariant === 'chase') {
        f.chaseCancelElapsed = (f.chaseCancelElapsed || 0) + dt;
        if (f.chaseCancelElapsed >= 0.06 && f.chaseGhostStep === 1) {
          f.chaseGhostStep = 2;
          scene3d.spawnAfterimage?.(f, '#38bdf8');
        } else if (f.chaseCancelElapsed >= 0.12 && f.chaseGhostStep === 2) {
          f.chaseGhostStep = 3;
          scene3d.spawnAfterimage?.(f, '#e0f2fe');
        }
        f.vx -= f.vx * Math.min(1, dt * 1.8);
        f.vz -= f.vz * Math.min(1, dt * 1.8);
      } else if (f.rollVariant === 'spot') {
        f.vy = 0;
        f.vx *= Math.pow(0.05, dt);
        f.vz *= Math.pow(0.05, dt);
      } else {
        f.vx -= f.vx*Math.min(1, dt*4.5); f.vz -= f.vz*Math.min(1, dt*4.5);
      }
      if (f.stateTimer <= 0) { f.state = 'idle'; f.rollVariant = 'roll'; }
    } else if (f.state === 'attack' || f.state === 'special') {
      f.stateTimer -= dt;
      const prog = 1 - f.stateTimer / Math.max(0.01, f.attackDur);
      if (!f.attackHitDone && prog >= 0.22 && f.attackType !== 'airGroundPound') { f.attackHitDone = true; runAttackHitCheck3D(f); }

      // Aerial Ground Pound: continuous high-speed downward meteor spike!
      if (f.attackType === 'airGroundPound' && !f.onGround) {
        f.vy = Math.min(f.vy, -780);
        if (!f.attackHitSet) f.attackHitSet = new Set();
        if (Math.random() < 0.65) spawnParticles(f.x, f.y + 18, f.z, '#f97316', 1, 90, 6, 0.22, -60);
        for (const target of Game.fighters) {
          if (target === f || target.eliminated || target.state === 'dead' || target.invuln > 0 || target.team === f.team) continue;
          if (f.attackHitSet.has(target.id)) continue;
          if (Math.hypot(target.x - f.x, target.z - f.z) <= 58 && Math.abs((target.y + 20) - (f.y + 14)) <= 56) {
            f.attackHitSet.add(target.id);
            const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
            applyHit3D(f, target, Math.round(24 * f.style.str), fx * 185, fz * 185, -560, true, '#f97316', true, true);
            spawnPopup(target.x, target.y + 72, target.z, 'METEOR SPIKE!', '#f97316', 1.24);
          }
        }
      }

      // Battle Boots: rapid 4-hit spinning hurricane kick rush ending in launching meteor uppercut kick!
      if (f.attackType === 'special_boots') {
        const thresholds = [0.12, 0.34, 0.56, 0.80];
        if ((f.bootsStep || 0) < thresholds.length && prog >= thresholds[f.bootsStep]) {
          const step = f.bootsStep++;
          const isFinisher = step === 3;
          const lock = findLockTarget(f, 165);
          if (lock) f.facing = Math.atan2(lock.x - f.x, lock.z - f.z);
          const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
          const rushSpd = isFinisher ? 340 : 540;
          f.vx = fx * rushSpd; f.vz = fz * rushSpd;
          if (isFinisher) { f.vy = Math.max(f.vy, 235); f.onGround = false; }
          const ringCol = step % 2 === 0 ? '#f59e0b' : '#38bdf8';
          spawnRingBurst(f.x + fx * 26, f.y + 22, f.z + fz * 26, ringCol, isFinisher ? 92 : 62);
          scene3d.spawnAfterimage?.(f, ringCol);
          vfx.bootsStep(f, step, isFinisher);
          const hx = f.x + fx * 38, hz = f.z + fz * 38;
          const stepDmg = Math.round((isFinisher ? 16 : 7) * f.style.tec);
          damageClonesInRadius(f, hx, f.y + 24, hz, isFinisher ? 78 : 66, stepDmg);
          for (const target of Game.fighters) {
            if (target === f || target.eliminated || target.state === 'dead' || target.invuln > 0 || target.team === f.team) continue;
            if (Math.hypot(target.x - hx, target.z - hz) <= (isFinisher ? 84 : 72) && Math.abs((target.y + 24) - (f.y + 24)) <= 66) {
              if (isFinisher) {
                applyHit3D(f, target, stepDmg, fx * 440, fz * 440, 310, true, '#f59e0b', true, false);
                spawnPopup(target.x, target.y + 74, target.z, 'METEOR KICK!', '#fde047', 1.26);
                if (f.isPlayer) haptics.hitHeavy();
              } else {
                applyHit3D(f, target, stepDmg, fx * 215, fz * 215, 135, false, ringCol, false, false);
              }
            }
          }
        }
      }

      // Continuous Special Mechanics for Pop-Culture Accessories
      if (f.attackType === 'special_chidori') {
        const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
        if (!f.attackHitSet) f.attackHitSet = new Set();
        if (Math.random() < 0.65) {
          scene3d.spawnLightningArc?.(
            f.x + (Math.random()-0.5)*22, f.y + 18 + Math.random()*24, f.z + (Math.random()-0.5)*22,
            f.x + fx*42 + (Math.random()-0.5)*36, f.y + 14 + Math.random()*30, f.z + fz*42 + (Math.random()-0.5)*36,
            '#38bdf8', 0.14
          );
        }
        damageClonesInRadius(f, f.x + fx * 22, f.y + 24, f.z + fz * 22, 68, Math.round(31 * f.style.tec));
        for (const target of Game.fighters) {
          if (target === f || target.eliminated || target.state === 'dead' || target.invuln > 0 || target.team === f.team) continue;
          if (f.attackHitSet.has(target.id)) continue;
          if (Math.hypot(target.x - f.x, target.z - f.z) <= 68 && Math.abs((target.y + 24) - (f.y + 24)) <= 64) {
            f.attackHitSet.add(target.id);
            const stunDur = f.accessory?.stunDur || 1.1;
            applyHit3D(f, target, Math.round((f.accessory?.dmg || 31) * f.style.tec), fx * 410, fz * 410, 255, true, '#38bdf8', true, false);
            target.stunTimer = Math.max(target.stunTimer || 0, stunDur);
            scene3d.spawnLightningArc?.(f.x, f.y + 28, f.z, target.x, target.y + 28, target.z, '#e0f2fe', 0.28);
            scene3d.spawnElectricBurst?.(target.x, target.y + 28, target.z, '#38bdf8', 1.15);
            vfx.chidoriHit(f, target);
            spawnPopup(target.x, target.y + 72, target.z, 'ZAP! STUN!', '#38bdf8', 1.24);
          }
        }
      } else if (f.attackType === 'special_rasengan' && !f.rasenganDetonated) {
        const fx = Math.sin(f.facing), fz = Math.cos(f.facing);
        const orbX = f.x + fx * 32, orbZ = f.z + fz * 32;
        if (Math.random() < 0.72) spawnParticles(orbX, f.y + 26, orbZ, '#67e8f9', 1, 95, 6, 0.22, 0);
        let impactFound = false;
        for (const target of Game.fighters) {
          if (target === f || target.eliminated || target.state === 'dead' || target.invuln > 0 || target.team === f.team) continue;
          if (Math.hypot(target.x - orbX, target.z - orbZ) <= 58 && Math.abs((target.y + 24) - (f.y + 24)) <= 62) {
            impactFound = true; break;
          }
        }
        if (!impactFound) {
          for (const c of Game.clones) {
            if (c.team !== f.team && Math.hypot(c.x - orbX, c.z - orbZ) <= 52) { impactFound = true; break; }
          }
        }
        if (impactFound || prog >= 0.56) detonateRasengan(f);
      } else if (f.attackType === 'special_repulsor' || f.attackType === 'special_heatvision') {
        if (f.stateTimer > 0.08 && f.vy < 45) f.vy += 980 * dt; // anti-gravity levitation!
        if (f.attackType === 'special_heatvision' && prog >= 0.14 && prog <= 0.92) {
          if (!f.attackHitSet) f.attackHitSet = new Set();
          const sweepArc = f.accessory?.sweepArc || 0.85;
          const beamLen = f.accessory?.beamLength || 330;
          const sweepYaw = f.facing - sweepArc * 0.5 + Math.min(1, prog * 1.12) * sweepArc;
          const sx = Math.sin(sweepYaw), sz = Math.cos(sweepYaw);
          if (Math.random() < 0.5) {
            const distP = 60 + Math.random() * 200;
            spawnParticles(f.x + sx * distP, f.y + 34, f.z + sz * distP, '#f43f5e', 1, 90, 6, 0.2, 40);
          }
          // Check clones along sweeping heat beam
          for (let ci = Game.clones.length - 1; ci >= 0; ci--) {
            const c = Game.clones[ci];
            if (c.team === f.team || c.invuln > 0) continue;
            const dx = c.x - f.x, dz = c.z - f.z;
            const along = dx * sx + dz * sz, perp = Math.abs(dx * sz - dz * sx);
            if (along > -10 && along < beamLen && perp < 44) {
              damageClonesInRadius(f, c.x, c.y + 22, c.z, 26, Math.round(37 * f.style.tec));
            }
          }
          for (const target of Game.fighters) {
            if (target === f || target.eliminated || target.state === 'dead' || target.invuln > 0 || target.team === f.team) continue;
            if (f.attackHitSet.has(target.id)) continue;
            const dx = target.x - f.x, dz = target.z - f.z;
            const along = dx * sx + dz * sz, perp = Math.abs(dx * sz - dz * sx);
            if (along > -10 && along < beamLen && perp < 44 && Math.abs((target.y + 24) - (f.y + 34)) < 76) {
              f.attackHitSet.add(target.id);
              applyHit3D(f, target, Math.round((f.accessory?.dmg || 37) * f.style.tec), sx * 515, sz * 515, 315, true, '#f43f5e', true, false);
              spawnParticles(target.x, target.y + 26, target.z, '#fb923c', 14, 220, 7, 0.36, 120);
              spawnPopup(target.x, target.y + 74, target.z, 'SCORCHED!', '#f43f5e', 1.24);
            }
          }
        }
      }

      if (f.state === 'special' && Math.random() < 0.55) spawnParticles(f.x + (Math.random()-0.5)*28, f.y + 22, f.z + (Math.random()-0.5)*28, f.accessory.color, 1, 90, 6, 0.25, 40);
      const drag = (f.attackType === 'special_chidori' || f.attackType === 'special_boots') ? 2.4 : (f.attackType === 'special_rasengan' ? 3.0 : ((f.attackType === 'special_katana' || f.attackType === 'dashHeavy' || f.attackType === 'dashLight' || f.attackType === 'airRecovery') ? 3.2 : 8.5));
      f.vx -= f.vx*Math.min(1, dt*drag); f.vz -= f.vz*Math.min(1, dt*drag);
      if (f.stateTimer <= 0) {
        if (f.attackType === 'special_rasengan' && !f.rasenganDetonated) detonateRasengan(f);
        f.state = 'idle'; f.attackType = null; f.attackHitSet = null;
      }
    } else if (f.state === 'hurt' || f.state === 'knocked') {
      f.stateTimer -= dt;
      if (f.state === 'knocked') {
        f.tumbleAngle += dt * 11;
        // Brawlhalla Orange/Red/Crimson high-damage smoke trail puffs!
        if (f.damageTier?.smoke && Math.random() < 0.62) {
          spawnParticles(f.x, f.y + 22, f.z, f.damageTier.color, 1, 55, 8, 0.34, -40);
        }
      }
      const d = f.onGround ? 5.2 : 1.1; f.vx -= f.vx*Math.min(1, dt*d); f.vz -= f.vz*Math.min(1, dt*d);
      if (f.stateTimer <= 0) { f.state = 'idle'; f.tumbleAngle = 0; }
    }

    const gravitySuspended = (f.state === 'roll' && f.rollVariant === 'spot') || f.gcSuspendTimer > 0;
    if (gravitySuspended) {
      if (f.vy < 0) f.vy = 0;
    } else {
      f.vy -= 1180 * dt;
    }
    f.x += f.vx * dt; f.z += f.vz * dt;
    const prevY = f.y; f.y += f.vy * dt;
    const gy = getGroundHeightAt(f.x, f.z, prevY);
    if (gy > -500 && f.y <= gy && f.vy <= 0) {
      const hard = f.vy < -250; f.y = gy; f.vy = 0;
      if (!f.onGround) {
        f.onGround = true; f.jumpsLeft = MAX_JUMPS; f.recoveryUsed = false; f.airComboStep = 0;
        if (f.airDodgeCd > 0.28) f.airDodgeCd = 0.28;
        f.pose.sqY = hard ? 0.78 : 0.88;
        if (f.attackType === 'airGroundPound') {
          f.attackHitDone = true;
          runAttackHitCheck3D(f);
          Cam.shake = Math.max(Cam.shake, 11);
          spawnParticles(f.x, f.y + 6, f.z, '#f97316', 18, 230, 8, 0.42, 220);
          f.stateTimer = Math.min(f.stateTimer, 0.14);
        } else if (hard) {
          spawnParticles(f.x, f.y + 3, f.z, '#cbd5e1', 6, 90, 5, 0.25, 160);
          if (f.attackType === 'airHeavy' && !f.attackHitDone) { f.attackHitDone = true; runAttackHitCheck3D(f); }
        }
      }
    } else f.onGround = false;

    resolvePillarCollisions(f);
    updateFighterPose(f, dt);
    if (f.y < stage.ringOutY) handleKO(f, true);
  }

  // Send local player transform & combat state at ~20Hz during online multiplayer matches
  if (Game.isOnline && mp.inRoom && Game.phase === 'playing') {
    Game.mpSyncAccum += dt;
    const p1 = Game.fighters.find((x) => x.isPlayer);
    if (p1 && Game.mpSyncAccum >= 0.05) {
      Game.mpSyncAccum = 0;
      mp.sendState({
        x: Math.round(p1.x), y: Math.round(p1.y), z: Math.round(p1.z),
        facing: Number(p1.facing.toFixed(2)), state: p1.state, attackType: p1.attackType,
        attackDur: p1.attackDur, hp: Math.round(p1.hp), mp: Math.round(p1.mp),
        amp: Math.round(p1.amp), ampedTimer: Number(p1.ampedTimer.toFixed(2)),
        lives: p1.lives, onGround: p1.onGround, chargingSmash: Number(p1.chargingSmash.toFixed(2))
      });
    }
  }

  for (let i = 0; i < Game.fighters.length; i++) {
    const a = Game.fighters[i]; if (a.eliminated || a.state === 'dead') continue;
    for (let j = i + 1; j < Game.fighters.length; j++) {
      const b = Game.fighters[j]; if (b.eliminated || b.state === 'dead' || Math.abs(a.y - b.y) > 42) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01;
      if (d < 30) { const push = (30 - d)*0.5; a.x -= (dx/d)*push; a.z -= (dz/d)*push; b.x += (dx/d)*push; b.z += (dz/d)*push; }
    }
  }
}

function updateClones(dt) {
  const stage = getStage();
  for (let i = Game.clones.length - 1; i >= 0; i--) {
    const c = Game.clones[i];
    c.life -= dt;
    c.animTime += dt;
    if (c.invuln > 0) c.invuln = Math.max(0, c.invuln - dt);
    if (c.flashTimer > 0) c.flashTimer = Math.max(0, c.flashTimer - dt);
    if (c.attackCd > 0) c.attackCd = Math.max(0, c.attackCd - dt);

    if (c.life <= 0 || c.hp <= 0 || c.y < stage.ringOutY || !c.owner || c.owner.eliminated || c.owner.state === 'dead') {
      scene3d.spawnSmokeBurst?.(c.x, Math.max(8, c.y + 20), c.z, '#fef08a', 0.95);
      vfx.smokePuff(c.x, Math.max(8, c.y + 20), c.z, 0.7);
      spawnParticles(c.x, Math.max(8, c.y + 20), c.z, '#f8fafc', 8, 120, 6, 0.3, 40);
      Game.clones.splice(i, 1);
      continue;
    }

    const cloneSpd = c.accessory?.cloneSpeed || 290;
    const cloneDmg = c.accessory?.cloneDmg || 14;
    const cloneKb = c.accessory?.cloneKb || 270;
    const target = findLockTarget(c, 950);

    if (c.state === 'attack') {
      c.stateTimer -= dt;
      const prog = 1 - c.stateTimer / Math.max(0.01, c.attackDur);
      if (!c.attackHitDone && prog >= 0.28) {
        c.attackHitDone = true;
        const fx = Math.sin(c.facing), fz = Math.cos(c.facing);
        const hx = c.x + fx * 38, hz = c.z + fz * 38;
        for (const t of Game.fighters) {
          if (t === c.owner || t.eliminated || t.state === 'dead' || t.invuln > 0 || t.team === c.team) continue;
          if (Math.hypot(t.x - hx, t.z - hz) <= 50 && Math.abs((t.y + 24) - (c.y + 24)) <= 56) {
            const dx = t.x - c.x, dz = t.z - c.z, dl = Math.hypot(dx, dz) || 1;
            applyHit3D(c.owner, t, cloneDmg, (dx / dl) * cloneKb, (dz / dl) * cloneKb, 195, false, '#f59e0b');
            spawnParticles(t.x, t.y + 24, t.z, '#fef08a', 8, 180, 6, 0.26, 200);
          }
        }
      }
      c.vx -= c.vx * Math.min(1, dt * 8.5);
      c.vz -= c.vz * Math.min(1, dt * 8.5);
      if (c.stateTimer <= 0) { c.state = 'idle'; c.attackType = null; }
    } else if (!isSafeFloor(c.x, c.z)) {
      const len = Math.hypot(-c.x, -c.z) || 1, mx = -c.x / len, mz = -c.z / len;
      c.facing = Math.atan2(mx, mz);
      c.vx += (mx * cloneSpd - c.vx) * Math.min(1, dt * 10);
      c.vz += (mz * cloneSpd - c.vz) * Math.min(1, dt * 10);
      if (c.y < 4 && c.jumpsLeft > 0) { c.vy = 420; c.jumpsLeft--; c.onGround = false; }
      c.state = 'dash';
    } else if (target) {
      const dx = target.x - c.x, dz = target.z - c.z, dist = Math.hypot(dx, dz) || 1;
      const nx = dx / dist, nz = dz / dist;
      c.facing = Math.atan2(nx, nz);
      if (dist <= 54 && c.attackCd <= 0) {
        c.comboStep = (c.comboStep % 3) + 1;
        c.state = 'attack';
        c.attackType = 'light' + c.comboStep;
        c.attackDur = 0.24;
        c.stateTimer = 0.24;
        c.attackHitDone = false;
        c.attackCd = 0.54;
        c.vx = nx * 165; c.vz = nz * 165;
        AudioEngine.swing();
      } else if (dist > 40) {
        c.vx += (nx * cloneSpd - c.vx) * Math.min(1, dt * 10);
        c.vz += (nz * cloneSpd - c.vz) * Math.min(1, dt * 10);
        c.state = 'dash';
      } else {
        c.vx *= Math.pow(0.08, dt); c.vz *= Math.pow(0.08, dt);
        c.state = 'idle';
      }
    } else {
      c.vx *= Math.pow(0.08, dt); c.vz *= Math.pow(0.08, dt);
      c.state = 'idle';
    }

    c.vy -= 1180 * dt;
    c.x += c.vx * dt; c.z += c.vz * dt;
    const prevY = c.y; c.y += c.vy * dt;
    const gy = getGroundHeightAt(c.x, c.z, prevY);
    if (gy > -500 && c.y <= gy && c.vy <= 0) {
      c.y = gy; c.vy = 0; c.onGround = true; c.jumpsLeft = 1;
    } else c.onGround = false;

    resolvePillarCollisions(c);
    updateFighterPose(c, dt);
  }
}

function updateVortices(dt) {
  for (let i = Game.vortices.length - 1; i >= 0; i--) {
    const v = Game.vortices[i];
    v.tickTimer -= dt;
    if (v.tickTimer > 0) continue;
    v.ticksLeft--;
    v.tickTimer = 0.10;
    const isFinal = v.ticksLeft <= 0;
    const rad = v.radius || 104;
    const col = isFinal ? '#38bdf8' : '#67e8f9';
    spawnRingBurst(v.x, v.y, v.z, col, isFinal ? rad * 1.15 : rad * 0.72);
    vfx.rasenganVortexTick(v.x, v.y, v.z, rad, isFinal);
    spawnParticles(v.x, v.y, v.z, col, isFinal ? 20 : 9, isFinal ? 290 : 140, isFinal ? 9 : 6, 0.38, 120);
    if (isFinal) {
      Cam.shake = Math.max(Cam.shake, 14);
      scene3d.spawnShockwaveDome?.(v.x, v.y, v.z, '#06b6d4', rad * 1.15);
      damageClonesInRadius(v.owner, v.x, v.y, v.z, rad, Math.round(28 * v.tec));
    }
    for (const target of Game.fighters) {
      if (target === v.owner || target.eliminated || target.state === 'dead' || target.invuln > 0 || (v.owner && target.team === v.owner.team)) continue;
      const dx = target.x - v.x, dz = target.z - v.z, dist = Math.hypot(dx, dz);
      if (dist <= rad + 16 && Math.abs((target.y + 24) - v.y) <= 78) {
        if (isFinal) {
          const dl = dist || 1;
          let dirX = (dx / dl) * 0.6 + v.fx * 0.4, dirZ = (dz / dl) * 0.6 + v.fz * 0.4;
          const dl2 = Math.hypot(dirX, dirZ) || 1;
          applyHit3D(v.owner, target, Math.round(19 * v.tec), (dirX / dl2) * 560, (dirZ / dl2) * 560, 340, true, '#06b6d4', true, false);
          spawnPopup(target.x, target.y + 74, target.z, 'RASENGAN!', '#67e8f9', 1.32);
        } else {
          // Pull gently inward/upward into the spiraling chakra core!
          const pullX = (v.x - target.x) * 2.2, pullZ = (v.z - target.z) * 2.2;
          applyHit3D(v.owner, target, Math.round(8 * v.tec), pullX, pullZ, 125, false, '#67e8f9', false, false);
        }
      }
    }
    if (isFinal) Game.vortices.splice(i, 1);
  }
}

function updateItemsAndProjectiles(dt) {
  const stage = getStage();
  if (Game.phase === 'playing') { Game.itemSpawnTimer -= dt; if (Game.itemSpawnTimer <= 0) { Game.itemSpawnTimer = 6.0 + Math.random()*3.5; spawnRandomItem(); } }
  for (let i = Game.items.length - 1; i >= 0; i--) {
    const it = Game.items[i]; it.rot += dt*2.2; it.life -= dt; it.vy -= 520*dt; it.y += it.vy*dt;
    const gy = getGroundHeightAt(it.x, it.z, it.y + 20);
    if (gy > -500 && it.y <= gy + 8) { it.y = gy + 8; it.vy = 0; }
    if (it.life <= 0 || it.y < -200) Game.items.splice(i, 1);
  }
  for (let i = Game.projectiles.length - 1; i >= 0; i--) {
    const p = Game.projectiles[i]; p.life -= dt;
    if (['bomb', 'iceOrb', 'emptyBottle', 'thrownWeapon'].includes(p.kind)) p.vy -= 820*dt;

    // Special projectile steering & motion
    if (p.kind === 'repulsorMissile') {
      let best = null, bestD = 420;
      for (const f of Game.fighters) {
        if (f === p.owner || f.eliminated || f.state === 'dead' || (p.owner && f.team === p.owner.team)) continue;
        const d = Math.hypot(f.x - p.x, f.z - p.z);
        if (d < bestD) { bestD = d; best = f; }
      }
      if (best) {
        const dx = best.x - p.x, dy = (best.y + 26) - p.y, dz = best.z - p.z;
        const dl = Math.hypot(dx, dy, dz) || 1, spd = p.speed || 500;
        const steer = Math.min(1, dt * 5.2);
        p.vx += ((dx / dl) * spd - p.vx) * steer;
        p.vy += ((dy / dl) * spd - p.vy) * steer;
        p.vz += ((dz / dl) * spd - p.vz) * steer;
      }
    } else if (p.kind === 'shield') {
      if (p.hitCooldown > 0) p.hitCooldown = Math.max(0, p.hitCooldown - dt);
      if (p.life < 0.72 || p.bouncesLeft <= 0) p.returning = true;
      if (p.returning) {
        if (!p.owner || p.owner.eliminated || p.owner.state === 'dead') { Game.projectiles.splice(i, 1); continue; }
        const dx = p.owner.x - p.x, dy = (p.owner.y + 28) - p.y, dz = p.owner.z - p.z;
        const dist = Math.hypot(dx, dz) || 1;
        if (dist < 34) {
          spawnParticles(p.owner.x, p.owner.y + 28, p.owner.z, '#38bdf8', 6, 120, 5, 0.22, 40);
          Game.projectiles.splice(i, 1); continue;
        }
        const spd = (p.speed || 640) * 1.05;
        p.vx += ((dx / dist) * spd - p.vx) * Math.min(1, dt * 10);
        p.vy += (dy * 4.5 - p.vy) * Math.min(1, dt * 8);
        p.vz += ((dz / dist) * spd - p.vz) * Math.min(1, dt * 10);
      }
    } else if (p.kind === 'batarang') {
      p.elapsed = (p.elapsed || 0) + dt;
      const spd2D = Math.hypot(p.vx, p.vz) || 1;
      if (p.curveSign) {
        // Subtle crescent arc inward
        const px = -p.vz / spd2D, pz = p.vx / spd2D;
        p.vx += px * p.curveSign * 260 * dt;
        p.vz += pz * p.curveSign * 260 * dt;
      }
      if (p.elapsed > 0.46 && p.owner && !p.owner.eliminated) {
        // Slight boomerang curve back toward caster
        const dx = p.owner.x - p.x, dz = p.owner.z - p.z, dl = Math.hypot(dx, dz) || 1;
        p.vx += (dx / dl) * 520 * dt;
        p.vz += (dz / dl) * 520 * dt;
      }
    }

    p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt;

    // Projectile trails
    if (p.kind === 'nova' && Math.random() < 0.65) spawnParticles(p.x, p.y, p.z, '#c084fc', 1, 60, 7, 0.24, 0);
    else if (p.kind === 'rocket') {
      if (Math.random() < 0.85) spawnParticles(p.x, p.y, p.z, '#fb923c', 1, 80, 7, 0.22, 0);
      if (Math.random() < 0.55) spawnParticles(p.x, p.y, p.z, '#cbd5e1', 1, 55, 6, 0.30, -20);
    } else if (p.kind === 'repulsorMissile') {
      if (Math.random() < 0.78) spawnParticles(p.x, p.y, p.z, Math.random() < 0.5 ? '#ef4444' : '#38bdf8', 1, 70, 5, 0.20, 0);
    } else if (p.kind === 'shield' && Math.random() < 0.55) {
      spawnParticles(p.x, p.y, p.z, '#38bdf8', 1, 60, 5, 0.18, 0);
    } else if (p.kind === 'batarang' && Math.random() < 0.5) {
      spawnParticles(p.x, p.y, p.z, '#fbbf24', 1, 55, 4, 0.16, 0);
    }

    // Ground & stage boundary / pillar collisions
    if (p.kind === 'bomb' || p.kind === 'iceOrb') {
      const gy = getGroundHeightAt(p.x, p.z, p.y + 15);
      if (gy > -500 && p.y <= gy + 10 && p.vy < 0) { p.y = gy + 10; p.vy = -p.vy*0.52; p.vx *= 0.72; p.vz *= 0.72; }
    } else if (p.kind === 'emptyBottle') {
      const gy = getGroundHeightAt(p.x, p.z, p.y + 15);
      if (gy > -500 && p.y <= gy + 8 && p.vy < 0) {
        AudioEngine.bottleShatter(); itemAudio('emptyBottle');
        spawnParticles(p.x, p.y + 6, p.z, '#bae6fd', 14, 210, 6, 0.4, 380);
        spawnParticles(p.x, p.y + 6, p.z, '#ffffff', 8, 170, 4, 0.32, 320);
        Game.projectiles.splice(i, 1); continue;
      }
    } else if (p.kind === 'rocket' || p.kind === 'repulsorMissile') {
      let envHit = false;
      const gy = getGroundHeightAt(p.x, p.z, p.y + 15);
      if (gy > -500 && p.y <= gy + 8) envHit = true;
      if (!envHit && stage.pillars) {
        for (const pl of stage.pillars) {
          if (Math.hypot(p.x - pl.x, p.z - pl.z) < pl.r + 12 && p.y < pl.h + 10) { envHit = true; break; }
        }
      }
      if (envHit) { detonateRocket(p); Game.projectiles.splice(i, 1); continue; }
    } else if (p.kind === 'shield' && !p.returning) {
      let edgeBounce = !isSafeFloor(p.x, p.z);
      if (!edgeBounce && stage.pillars) {
        for (const pl of stage.pillars) {
          if (Math.hypot(p.x - pl.x, p.z - pl.z) < pl.r + 16 && p.y < pl.h + 16) { edgeBounce = true; break; }
        }
      }
      if (edgeBounce) {
        p.bouncesLeft--;
        AudioEngine.playShieldClang?.();
        scene3d.spawnImpactStarburst?.(p.x, p.y, p.z, '#38bdf8', 0.95);
        spawnParticles(p.x, p.y, p.z, '#bae6fd', 10, 170, 5, 0.25, 60);
        if (p.bouncesLeft <= 0) {
          p.returning = true;
        } else {
          // Ricochet toward nearest enemy or arena center
          let nextTarget = null, bestD = 420;
          for (const f of Game.fighters) {
            if (f === p.owner || f.eliminated || f.state === 'dead' || (p.owner && f.team === p.owner.team)) continue;
            const d = Math.hypot(f.x - p.x, f.z - p.z);
            if (d < bestD) { bestD = d; nextTarget = f; }
          }
          const tx = nextTarget ? nextTarget.x : 0, tz = nextTarget ? nextTarget.z : 0;
          const dx = tx - p.x, dz = tz - p.z, dl = Math.hypot(dx, dz) || 1;
          const spd = p.speed || 640;
          p.vx = (dx / dl) * spd; p.vz = (dz / dl) * spd;
          p.x += (dx / dl) * 14; p.z += (dz / dl) * 14;
        }
      }
    }

    // Check hits against Shadow Clones
    let hitClone = false;
    for (let ci = Game.clones.length - 1; ci >= 0; ci--) {
      const c = Game.clones[ci];
      if (c.invuln > 0 || (p.owner && c.team === p.owner.team)) continue;
      if (Math.hypot(c.x - p.x, c.z - p.z) < p.radius + 18 && Math.abs((c.y + 24) - p.y) < 42) {
        if (p.kind === 'rocket' || p.kind === 'repulsorMissile') { detonateRocket(p); hitClone = true; break; }
        if (p.kind === 'bomb' || p.kind === 'iceOrb' || p.kind === 'nova') { detonateProjectile(p); hitClone = true; break; }
        damageClonesInRadius(p.owner, c.x, c.y + 22, c.z, 26, p.dmg || 20);
        if (p.kind !== 'shield' && p.kind !== 'batarang') { hitClone = true; break; }
      }
    }
    if (hitClone) { Game.projectiles.splice(i, 1); continue; }

    let hit = false;
    for (const f of Game.fighters) {
      if (f === p.owner || f.eliminated || f.state === 'dead' || f.invuln > 0 || (p.owner && f.team === p.owner.team)) continue;
      if (Math.hypot(f.x - p.x, f.z - p.z) < p.radius + 20 && Math.abs((f.y + 24) - p.y) < 42) {
        if (p.kind === 'rocket' || p.kind === 'repulsorMissile') {
          detonateRocket(p); hit = true; break;
        } else if (p.kind === 'shield') {
          if (p.hitCooldown > 0 && p.lastHitId === f.id) continue;
          const dl = Math.hypot(p.vx, p.vz) || 1;
          AudioEngine.playShieldClang?.();
          applyHit3D(p.owner, f, p.dmg || 22, (p.vx / dl) * (p.kb || 380), (p.vz / dl) * (p.kb || 380), p.kbY || 220, true, '#38bdf8');
          scene3d.spawnImpactStarburst?.(f.x, f.y + 28, f.z, '#38bdf8', 1.15);
          spawnPopup(f.x, f.y + 68, f.z, 'CLANG!', '#38bdf8', 1.1);
          p.lastHitId = f.id;
          p.hitCooldown = 0.22;
          if (!p.returning && p.bouncesLeft > 0) {
            p.bouncesLeft--;
            let nextEnemy = null, bestD = 380;
            for (const o of Game.fighters) {
              if (o === f || o === p.owner || o.eliminated || o.state === 'dead' || (p.owner && o.team === p.owner.team)) continue;
              const d = Math.hypot(o.x - p.x, o.z - p.z);
              if (d < bestD) { bestD = d; nextEnemy = o; }
            }
            if (nextEnemy) {
              const ndx = nextEnemy.x - p.x, ndz = nextEnemy.z - p.z, ndl = Math.hypot(ndx, ndz) || 1;
              const spd = p.speed || 640;
              p.vx = (ndx / ndl) * spd; p.vz = (ndz / ndl) * spd;
            } else {
              p.returning = true;
            }
          }
          break;
        } else if (p.kind === 'batarang') {
          if (p.hitIds && p.hitIds.has(f.id)) continue;
          p.hitIds?.add(f.id);
          const tec = p.owner?.style?.tec || 1;
          if (p.volley && !p.volley.grappled && p.owner && !p.owner.eliminated && p.owner.state !== 'dead') {
            p.volley.grappled = true;
            scene3d.spawnGrappleLine?.(p.owner.x, p.owner.y + 26, p.owner.z, f.x, f.y + 26, f.z, '#fbbf24', 0.38);
            const pdx = p.owner.x - f.x, pdz = p.owner.z - f.z, pdl = Math.hypot(pdx, pdz) || 1;
            const pullSpd = Math.min(440, Math.max(250, pdl * 2.4));
            applyHit3D(p.owner, f, Math.round((p.dmg || 22) * tec), (pdx / pdl) * pullSpd, (pdz / pdl) * pullSpd, 235, true, '#fbbf24');
            spawnPopup(f.x, f.y + 72, f.z, 'GRAPPLE PULL!', '#fbbf24', 1.22);
          } else {
            const dl = Math.hypot(p.vx, p.vz) || 1;
            applyHit3D(p.owner, f, Math.round(16 * tec), (p.vx / dl) * 240, (p.vz / dl) * 240, 180, false, '#fbbf24');
          }
          break;
        } else if (p.kind === 'bomb' || p.kind === 'iceOrb' || p.kind === 'nova') {
          detonateProjectile(p); hit = true; break;
        } else if (p.kind === 'emptyBottle') {
          AudioEngine.bottleShatter(); itemAudio('emptyBottle');
          if (p.owner?.isPlayer) Game.bottlesShattered++;
          spawnParticles(p.x, p.y, p.z, '#bae6fd', 18, 260, 7, 0.45, 360);
          spawnParticles(p.x, p.y, p.z, '#ffffff', 10, 210, 5, 0.35, 300);
          spawnPopup(f.x, f.y + 68, f.z, 'PRANG! BOTTLE!', '#bae6fd', 1.15);
          const dl = Math.hypot(p.vx, p.vz) || 1;
          applyHit3D(p.owner, f, 20, (p.vx/dl)*380, (p.vz/dl)*380, 220, true, '#bae6fd');
          hit = true; break;
        } else {
          const dl = Math.hypot(p.vx, p.vz) || 1;
          applyHit3D(p.owner, f, p.kind === 'laser' ? 16 : 20, (p.vx/dl)*285, (p.vz/dl)*285, 175, p.kind !== 'laser', p.color);
          hit = true; break;
        }
      }
    }
    if (hit) { Game.projectiles.splice(i, 1); continue; }
    if (p.life <= 0 || p.y < -220) {
      if (p.kind === 'rocket' || p.kind === 'repulsorMissile') detonateRocket(p);
      else if (p.kind === 'bomb' || p.kind === 'iceOrb' || p.kind === 'nova') detonateProjectile(p);
      Game.projectiles.splice(i, 1);
    }
  }
}

function detonateRocket(p) {
  AudioEngine.playRocketBoom?.();
  if (p.owner?.isPlayer) haptics.hitHeavy();
  const isMini = p.kind === 'repulsorMissile';
  const rad = p.blastRadius || (isMini ? 68 : 105);
  const dmg = p.dmg || (isMini ? 14 : 28);
  const kb = p.kb || (isMini ? 310 : 470);
  const kbY = p.kbY || (isMini ? 200 : 280);
  const col = isMini ? '#f97316' : '#ef4444';
  Cam.shake = Math.max(Cam.shake, isMini ? 8 : 13);
  scene3d.spawnShockwaveDome?.(p.x, Math.max(10, p.y), p.z, col, rad * 1.05);
  vfx.cannonBlast(p.x, Math.max(12, p.y), p.z, col, rad, p.kind);
  scene3d.spawnImpactStarburst?.(p.x, Math.max(12, p.y), p.z, '#fde047', isMini ? 1.05 : 1.45);
  spawnRingBurst(p.x, Math.max(8, p.y), p.z, col, rad);
  spawnParticles(p.x, Math.max(12, p.y), p.z, col, isMini ? 16 : 26, 300, isMini ? 8 : 11, 0.52, 260);
  spawnParticles(p.x, Math.max(12, p.y), p.z, '#fef08a', isMini ? 10 : 16, 230, 8, 0.36, 150);
  damageClonesInRadius(p.owner, p.x, Math.max(12, p.y), p.z, rad, dmg);
  for (const f of Game.fighters) {
    if (f.eliminated || f.state === 'dead' || f.invuln > 0 || (p.owner && f.team === p.owner.team)) continue;
    const dx = f.x - p.x, dz = f.z - p.z, dist = Math.hypot(dx, dz);
    if (dist <= rad + 14 && Math.abs((f.y + 22) - p.y) < 78) {
      const dl = dist || 1;
      applyHit3D(p.owner, f, dmg, (dx / dl) * kb, (dz / dl) * kb, kbY, true, col, true);
    }
  }
}

function detonateProjectile(p) {
  if (p.kind === 'iceOrb') AudioEngine.bottleShatter();
  itemAudio(p.kind);
  AudioEngine.explosion(); Cam.shake = Math.max(Cam.shake, 13);
  const isIce = p.kind === 'iceOrb';
  const rad = p.kind === 'nova' ? 115 : (isIce ? 112 : 115);
  const col = p.kind === 'nova' ? '#c084fc' : (isIce ? '#38bdf8' : '#f97316');
  vfx.cannonBlast(p.x, Math.max(12, p.y), p.z, col, rad, p.kind);
  spawnRingBurst(p.x, Math.max(6, p.y), p.z, col, rad);
  spawnParticles(p.x, Math.max(12, p.y), p.z, col, 24, 290, 11, 0.55, 280);
  spawnParticles(p.x, Math.max(12, p.y), p.z, isIce ? '#e0f2fe' : '#fef08a', 14, 220, 8, 0.35, 160);
  damageClonesInRadius(p.owner, p.x, Math.max(12, p.y), p.z, rad, isIce ? 24 : 30);
  for (const f of Game.fighters) {
    if (f.eliminated || f.state === 'dead' || f.invuln > 0 || (p.owner && f.team === p.owner.team && p.kind === 'nova')) continue;
    const dx = f.x - p.x, dz = f.z - p.z, dist = Math.hypot(dx, dz);
    if (dist <= rad && Math.abs((f.y + 20) - p.y) < 75) {
      const dl = dist || 1;
      applyHit3D(p.owner, f, isIce ? 24 : 30, (dx/dl)*(isIce ? 220 : 480), (dz/dl)*(isIce ? 220 : 480), isIce ? 180 : 315, true, col, true);
      if (isIce) { f.state = 'hurt'; f.stateTimer = Math.max(f.stateTimer, 1.35); f.freezeTimer = Math.max(f.freezeTimer || 0, 1.35); spawnPopup(f.x, f.y + 72, f.z, 'FROZEN!', '#38bdf8', 1.2); }
    }
  }
}

function updateVfx(dt) {
  for (let i = Game.particles.length - 1; i >= 0; i--) {
    const pt = Game.particles[i]; pt.life -= dt;
    if (pt.life <= 0) { Game.particles.splice(i, 1); continue; }
    if (pt.type === 'ring') pt.radius = 12 + (pt.maxRadius - 12) * (1 - pt.life / pt.maxLife);
    else if (pt.type !== 'pillar') { pt.vy -= pt.gravity*dt; pt.x += pt.vx*dt; pt.y += pt.vy*dt; pt.z += pt.vz*dt; }
  }
  for (let i = Game.popups.length - 1; i >= 0; i--) {
    const pop = Game.popups[i]; pop.life -= dt; pop.y += pop.vy*dt; pop.vy *= Math.pow(0.25, dt);
    if (pop.life <= 0) Game.popups.splice(i, 1);
  }
  for (let i = Game.killFeed.length - 1; i >= 0; i--) { Game.killFeed[i].life -= dt; if (Game.killFeed[i].life <= 0) Game.killFeed.splice(i, 1); }
  if (Game.comboDisplay.timer > 0) { Game.comboDisplay.timer -= dt; if (Game.comboDisplay.timer <= 0) Game.comboDisplay.count = 0; }
}

// =========================================================================
// 2D OVERLAY: IMPACT STARS, NAMEPLATES, POPUPS & MOBILE HUD
// =========================================================================
function drawStar(cx, cy, r, col) {
  uiCtx.fillStyle = col; uiCtx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.36, a = (i * Math.PI) / 4;
    if (i === 0) uiCtx.moveTo(cx + Math.cos(a)*rad, cy + Math.sin(a)*rad);
    else uiCtx.lineTo(cx + Math.cos(a)*rad, cy + Math.sin(a)*rad);
  }
  uiCtx.closePath(); uiCtx.fill();
}

function drawHUD() {
  uiCtx.clearRect(0, 0, canvasW, canvasH);

  for (const pt of Game.particles) {
    if (pt.type === 'ring') continue;
    const alpha = Math.max(0, pt.life / pt.maxLife), p = scene3d.projectToScreen(pt.x, pt.y, pt.z);
    if (!p) continue;
    uiCtx.save(); uiCtx.globalAlpha = alpha;
    if (pt.type === 'pillar') {
      const w = 52 * p.scale * alpha;
      const g = uiCtx.createLinearGradient(p.x, p.y - 340, p.x, p.y + 80);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, pt.color); g.addColorStop(1, '#ffffff');
      uiCtx.fillStyle = g; uiCtx.fillRect(p.x - w/2, p.y - 340, w, 420);
    } else {
      const sz = Math.max(2.5, pt.size * p.scale * alpha);
      if (sz > 5.5) drawStar(p.x, p.y, sz * 1.1, pt.color);
      else { uiCtx.fillStyle = pt.color; uiCtx.beginPath(); uiCtx.arc(p.x, p.y, sz*0.55, 0, Math.PI*2); uiCtx.fill(); }
    }
    uiCtx.restore();
  }

  if (Game.phase !== 'lobby') {
    for (const it of Game.items) {
      const p = scene3d.projectToScreen(it.x, it.y + 38, it.z); if (!p) continue;
      uiCtx.save(); uiCtx.font = '800 10px system-ui, sans-serif'; uiCtx.textAlign = 'center';
      const isHeal = it.type === 'bottle';
      const tag = isHeal ? '+HP BOTTLE' : it.name.toUpperCase(), w = uiCtx.measureText(tag).width + 10;
      uiCtx.fillStyle = 'rgba(15,23,42,0.84)'; uiCtx.beginPath(); uiCtx.roundRect(p.x - w/2, p.y - 14, w, 14, 4); uiCtx.fill();
      uiCtx.fillStyle = isHeal ? '#4ade80' : '#fbbf24'; uiCtx.fillText(tag, p.x, p.y - 4);
      uiCtx.restore();
    }
    for (const f of Game.fighters) {
      if (f.eliminated || f.state === 'dead') continue;
      const p = scene3d.projectToScreen(f.x, f.y + 62, f.z); if (!p) continue;
      uiCtx.save(); uiCtx.font = '800 11px system-ui, sans-serif'; uiCtx.textAlign = 'center';
      const label = f.isPlayer ? 'YOU' : f.name, w = uiCtx.measureText(label).width + 12;
      uiCtx.fillStyle = 'rgba(15,23,42,0.78)'; uiCtx.beginPath(); uiCtx.roundRect(p.x - w/2, p.y - 16, w, 15, 5); uiCtx.fill();
      uiCtx.fillStyle = f.isPlayer ? '#fde047' : (f.team === 0 ? '#4ade80' : '#ffffff'); uiCtx.fillText(label, p.x, p.y - 5);
      uiCtx.restore();
    }
  }

  const _popLandscape = canvasW > canvasH;
  const _popCompact = _popLandscape && canvasH < 480;
  const _popTopSafe = _popLandscape ? (_popCompact ? 54 : 64) : (Game.fighters.length > 2 ? 154 : 108);
  for (const pop of Game.popups) {
    const p = scene3d.projectToScreen(pop.x, pop.y, pop.z); if (!p) continue;
    uiCtx.save(); uiCtx.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.6);
    uiCtx.font = `900 ${Math.round(17 * pop.scale)}px system-ui, sans-serif`;
    const halfW = Math.min(canvasW * 0.44, uiCtx.measureText(pop.text).width * 0.5 + 10);
    const px = Math.max(halfW, Math.min(canvasW - halfW, p.x));
    const py = Math.max(_popTopSafe, Math.min(canvasH - 84, p.y));
    uiCtx.textAlign = 'center'; uiCtx.lineWidth = 4.5; uiCtx.strokeStyle = 'rgba(15,23,42,0.92)';
    uiCtx.strokeText(pop.text, px, py); uiCtx.fillStyle = pop.color; uiCtx.fillText(pop.text, px, py);
    uiCtx.restore();
  }

  if (Cam.shake > 6) {
    uiCtx.save();
    const vg = uiCtx.createRadialGradient(canvasW/2, canvasH/2, Math.min(canvasW, canvasH)*0.28, canvasW/2, canvasH/2, Math.max(canvasW, canvasH)*0.72);
    vg.addColorStop(0, 'rgba(255,255,255,0)'); vg.addColorStop(1, `rgba(249,115,22,${Math.min(0.28, Cam.shake*0.018)})`);
    uiCtx.fillStyle = vg; uiCtx.fillRect(0, 0, canvasW, canvasH); uiCtx.restore();
  }

  if (Game.phase === 'lobby') return;
  const isLandscape = canvasW > canvasH;
  const isCompactLandscape = isLandscape && canvasH < 480;
  const isNarrow = !isLandscape && canvasW < 580;
  const topPad = isLandscape ? (isCompactLandscape ? 36 : 42) : 48;
  const mins = Math.floor(Game.timer / 60), secs = Math.floor(Game.timer % 60);
  const timeStr = Game.suddenDeath ? `SD ${secs}` : `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  const timerW = Game.suddenDeath ? 86 : 76, timerH = isCompactLandscape ? 26 : 32;
  const timerX = isNarrow ? 12 : Math.round(canvasW * 0.5 - timerW * 0.5);
  const timerY = isCompactLandscape ? 6 : 9;

  uiCtx.save();
  uiCtx.fillStyle = Game.suddenDeath ? 'rgba(153,27,27,0.92)' : 'rgba(15,23,42,0.84)';
  uiCtx.strokeStyle = Game.suddenDeath ? '#f87171' : 'rgba(255,255,255,0.24)';
  uiCtx.lineWidth = Game.suddenDeath ? 2.2 : 1.5;
  uiCtx.beginPath(); uiCtx.roundRect(timerX, timerY, timerW, timerH, timerH * 0.5); uiCtx.fill(); uiCtx.stroke();
  uiCtx.fillStyle = (Game.suddenDeath || Game.timer < 15) ? '#fef08a' : '#ffffff';
  uiCtx.font = `900 ${isCompactLandscape ? 14 : 15}px ui-monospace, monospace`; uiCtx.textAlign = 'center';
  uiCtx.fillText(timeStr, timerX + timerW * 0.5, timerY + (isCompactLandscape ? 18 : 21));

  const count = Game.fighters.length;
  const padX = 10, gap = 6;
  const cols = isLandscape ? count : (isNarrow ? 2 : count);
  const cardH = isLandscape ? (isCompactLandscape ? 40 : 46) : (isNarrow ? 48 : 54);

  // Compute crisp card rects: in Landscape, split into left & right groups in a single top row
  // with generous center breathing space below the timer and clear view of the arena!
  const cardRects = [];
  if (isLandscape && count > 0) {
    const leftCount = Math.ceil(count / 2);
    const rightCount = count - leftCount;
    const centerGap = Math.max(92, Math.min(144, Math.round(canvasW * 0.14)));
    const sideAvail = Math.max(110, Math.floor((canvasW - padX * 2 - centerGap) * 0.5));
    const maxCardW = isCompactLandscape ? 184 : 210;
    const leftW = Math.min(maxCardW, Math.floor((sideAvail - gap * Math.max(0, leftCount - 1)) / Math.max(1, leftCount)));
    const rightW = rightCount > 0
      ? Math.min(maxCardW, Math.floor((sideAvail - gap * Math.max(0, rightCount - 1)) / rightCount))
      : leftW;
    const w = Math.max(96, Math.min(leftW, rightW));
    for (let i = 0; i < count; i++) {
      if (i < leftCount) {
        cardRects.push({ x: padX + i * (w + gap), y: topPad, w, h: cardH });
      } else {
        const ri = i - leftCount;
        const rightGroupW = rightCount * w + Math.max(0, rightCount - 1) * gap;
        const rightStartX = canvasW - padX - rightGroupW;
        cardRects.push({ x: rightStartX + ri * (w + gap), y: topPad, w, h: cardH });
      }
    }
  } else {
    const cardW = Math.floor((canvasW - padX * 2 - gap * (cols - 1)) / Math.max(1, cols));
    for (let i = 0; i < count; i++) {
      const col = i % cols, row = Math.floor(i / cols);
      cardRects.push({ x: padX + col * (cardW + gap), y: topPad + row * (cardH + 5), w: cardW, h: cardH });
    }
  }

  // Fighter status cards (portrait w/ fallback, stocks, HP%, MP, low-HP pulse) live in ui.js
  drawFighterHudCards(uiCtx, { fighters: Game.fighters, rects: cardRects, time: Game.time, compact: isCompactLandscape, narrow: isNarrow, getTier: getDamageColorTier, canvasW, canvasH });

  const hudRows = isLandscape ? 1 : Math.ceil(count / cols);
  const hudBottom = topPad + hudRows * (cardH + 5) + 6;
  if (PracticeLab.active) positionPracticeLabBar(hudBottom, isLandscape, isCompactLandscape, count);
  const p1 = Game.fighters[0];
  if (p1 && !p1.eliminated && p1.state !== 'dead' && !isSafeFloor(p1.x, p1.z) && Math.floor(Game.time * 10) % 2 === 0) {
    uiCtx.save(); uiCtx.font = '900 13px system-ui, sans-serif'; uiCtx.textAlign = 'center';
    uiCtx.fillStyle = '#f97316'; uiCtx.strokeStyle = 'rgba(15,23,42,0.9)'; uiCtx.lineWidth = 3.5;
    uiCtx.strokeText('AWAS RING OUT! LOMPAT KE TENGAH!', canvasW/2, hudBottom + 16);
    uiCtx.fillText('AWAS RING OUT! LOMPAT KE TENGAH!', canvasW/2, hudBottom + 16); uiCtx.restore();
  }
  // Combo counter is rendered by the esports #comboRankWidget (D -> SSS Style Meter)
  // Off-screen Enemy Edge Indicators so you never lose enemies in the big GetAmped arena!
  const bottomSafe = isLandscape ? 112 : 180;
  if (p1 && !p1.eliminated) {
    for (const f of Game.fighters) {
      if (f === p1 || f.eliminated || f.state === 'dead') continue;
      const sp = scene3d.projectToScreen(f.x, f.y + 30, f.z);
      const off = !sp || sp.x < 18 || sp.x > canvasW - 18 || sp.y < hudBottom + 8 || sp.y > canvasH - bottomSafe;
      if (off) {
        const ang = Math.atan2(f.z - p1.z, f.x - p1.x);
        const cx = canvasW * 0.5, cy = (hudBottom + (canvasH - bottomSafe)) * 0.5;
        const rx = canvasW * 0.44, ry = Math.max(64, (canvasH - bottomSafe - hudBottom) * 0.42);
        const ix = Math.max(24, Math.min(canvasW - 24, cx + Math.cos(ang) * rx));
        const iy = Math.max(hudBottom + 18, Math.min(canvasH - bottomSafe - 14, cy + Math.sin(ang) * ry));
        uiCtx.save();
        uiCtx.translate(ix, iy); uiCtx.rotate(ang);
        uiCtx.fillStyle = f.palette.main; uiCtx.strokeStyle = '#ffffff'; uiCtx.lineWidth = 2;
        uiCtx.beginPath(); uiCtx.moveTo(11, 0); uiCtx.lineTo(-7, -7); uiCtx.lineTo(-4, 0); uiCtx.lineTo(-7, 7); uiCtx.closePath();
        uiCtx.fill(); uiCtx.stroke();
        uiCtx.restore();
      }
    }
  }
  for (let i = 0; i < Game.killFeed.length; i++) {
    const kf = Game.killFeed[i]; uiCtx.save(); uiCtx.globalAlpha = Math.min(1, kf.life);
    uiCtx.font = '700 11px system-ui, sans-serif'; uiCtx.textAlign = 'right';
    const tw = uiCtx.measureText(kf.text).width + 14, ky = hudBottom + i*22;
    uiCtx.fillStyle = 'rgba(15,23,42,0.78)'; uiCtx.beginPath(); uiCtx.roundRect(canvasW - tw - 10, ky, tw, 18, 6); uiCtx.fill();
    uiCtx.fillStyle = kf.color; uiCtx.fillText(kf.text, canvasW - 17, ky + 13); uiCtx.restore();
  }
  if (Game.phase === 'countdown') {
    const label = Game.countdown > 1.65 ? '3' : (Game.countdown > 0.95 ? '2' : (Game.countdown > 0.3 ? '1' : 'FIGHT!'));
    uiCtx.save(); uiCtx.font = `900 ${isCompactLandscape ? 48 : 58}px system-ui, sans-serif`; uiCtx.textAlign = 'center'; uiCtx.lineWidth = 8; uiCtx.strokeStyle = 'rgba(15,23,42,0.9)';
    uiCtx.strokeText(label, canvasW/2, canvasH*0.44); uiCtx.fillStyle = label === 'FIGHT!' ? '#f97316' : '#fef08a'; uiCtx.fillText(label, canvasW/2, canvasH*0.44); uiCtx.restore();
  }
  uiCtx.restore();
}

// =========================================================================
// CAMERA & MATCH MANAGEMENT (GETAMPED FOLLOW-PLAYER & 16:9 LANDSCAPE CAMERA!)
// =========================================================================
function updateCamera(dt) {
  const aspect = canvasW / Math.max(1, canvasH);
  const isLandscape = aspect > 1.15;
  const portrait = !isLandscape;
  if (Game.phase === 'lobby') {
    const p1 = Game.fighters[0];
    if (p1) { if (Game.lobbyAutoSpin) Game.lobbySpin = Math.sin(Game.time * 0.8) * 0.85; p1.facing = Game.lobbySpin; updateFighterPose(p1, dt); }
    Cam.framed = false; // re-snap the battle framing camera on the next match
    Cam.tx = 0; Cam.ty = portrait ? -16 : 6; Cam.tz = 10;
    Cam.x += (Math.sin(Game.time * 0.35)*18 - Cam.x)*Math.min(1, dt*4);
    Cam.y += ((portrait ? 86 : 78) - Cam.y)*Math.min(1, dt*4);
    Cam.z += ((portrait ? 195 : 172) - Cam.z)*Math.min(1, dt*4);
  } else {
    updateBattleFramingCamera(dt, isLandscape);
  }
  // Shake / kick amplitudes were authored for a ~520u camera distance; scale with the (now much closer)
  // framing distance so angular shake stays consistent instead of becoming violent at close zoom.
  const shakeScale = Cam.framed ? Math.max(0.42, Math.min(1, Cam.dist / 520)) : 1;
  if (Cam.shake > 0.1) { Cam.shakeX = (Math.random()-0.5)*Cam.shake*2.2*shakeScale; Cam.shakeY = (Math.random()-0.5)*Cam.shake*2.2*shakeScale; Cam.shake *= Math.pow(0.008, dt); }
  else { Cam.shake = 0; Cam.shakeX = 0; Cam.shakeY = 0; }
  if (vfx.kickX || vfx.kickY) { Cam.shakeX += vfx.kickX * shakeScale; Cam.shakeY += vfx.kickY * shakeScale; } // directional hit kick
}

// -------------------------------------------------------------------------
// SMASH / BRAWLHALLA-STYLE DYNAMIC FRAMING CAMERA
// Fits the bounding volume of all alive fighters (feet → head) into the HUD-free
// "safe window" of the screen, with damped pan + asymmetric damped zoom
// (zoom-out fast so nobody leaves the frame, zoom-in slow for a calm feel).
// -------------------------------------------------------------------------
const FRAMING = {
  landscape: {
    pitchDeg: 22,          // lower, more heroic angle (was ~27°)
    minDist: 225,          // ≈28% of screen height for a 48u fighter at fov 42
    maxDist: 560,
    // HUD-free safe window in NDC (-1..1): joystick bottom-left, skill buttons bottom-right,
    // player/enemy cards + timer on top. Fighters are kept inside this rectangle.
    safe: { left: -0.60, right: 0.60, bottom: -0.42, top: 0.62 },
    margin: 26,            // world-unit padding around each fighter
    lookAhead: 0.0
  },
  portrait: {
    pitchDeg: 30,
    minDist: 250,
    maxDist: 760,
    safe: { left: -0.84, right: 0.84, bottom: -0.30, top: 0.66 },
    margin: 22,
    lookAhead: 0.0
  },
  fighterHeight: 50,
  panRate: 5.2,
  zoomOutRate: 5.5,
  zoomInRate: 2.0
};

function updateBattleFramingCamera(dt, isLandscape) {
  const cfg = isLandscape ? FRAMING.landscape : FRAMING.portrait;
  const fovDeg = scene3d?._baseFov || (isLandscape ? 42 : 52);
  const aspect = canvasW / Math.max(1, canvasH);
  const tanV = Math.tan(fovDeg * Math.PI / 360);
  const tanH = tanV * aspect;
  const pitch = cfg.pitchDeg * Math.PI / 180;
  const sinP = Math.sin(pitch), cosP = Math.cos(pitch);
  // Camera basis (fixed yaw, looking toward -Z): forward f, up u, right r=(1,0,0)
  const fY = -sinP, fZ = -cosP;
  const uY = cosP, uZ = -sinP;

  const alive = Game.fighters.filter(f => !f.eliminated && f.state !== 'dead');
  const p1 = Game.fighters[0];
  const p1Alive = p1 && !p1.eliminated && p1.state !== 'dead';

  // Build the subject set: all alive fighters; if that doesn't fit within maxDist, fall back to
  // the local player + their nearest opponent (classic 2-shot) so they never shrink to specks.
  const solve = (subjects) => {
    if (!subjects.length) return null;
    const H = FRAMING.fighterHeight, m = cfg.margin;
    // World-space bounds of the subjects (feet minus margin → head plus margin)
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const f of subjects) {
      const y = Number.isFinite(f.y) ? Math.max(-40, Math.min(220, f.y)) : 0; // ignore deep ring-out falls
      minX = Math.min(minX, f.x); maxX = Math.max(maxX, f.x);
      minZ = Math.min(minZ, f.z); maxZ = Math.max(maxZ, f.z);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y + H);
    }
    const cX = (minX + maxX) / 2, cZ = (minZ + maxZ) / 2, cY = (minY + maxY) / 2;
    // Sample the corners of each fighter's padded capsule-box, relative to the bounds center
    const pts = [];
    for (const f of subjects) {
      const y = Number.isFinite(f.y) ? Math.max(-40, Math.min(220, f.y)) : 0; // ignore deep ring-out falls
      for (const dx of [-m, m]) for (const dz of [-m * 0.6, m * 0.6]) {
        pts.push([f.x + dx - cX, y - 4 - cY, f.z + dz - cZ]);
        pts.push([f.x + dx - cX, y + H + m * 0.5 - cY, f.z + dz - cZ]);
      }
    }
    // Safe window center/half-extents in NDC → place the subject center at the window's center
    const s = cfg.safe;
    const ncx = (s.left + s.right) / 2, ncy = (s.bottom + s.top) / 2;
    const hwx = (s.right - s.left) / 2, hwy = (s.top - s.bottom) / 2;
    // Required distance so every sample point projects inside the half-window
    let d = cfg.minDist;
    for (const [px, py, pz] of pts) {
      const h = px;                        // · right
      const v = py * uY + pz * uZ;         // · up
      const depthOff = py * fY + pz * fZ;  // · forward
      d = Math.max(d, Math.abs(h) / (tanH * hwx) - depthOff, Math.abs(v) / (tanV * hwy) - depthOff);
    }
    return { d, cX, cY, cZ, ncx, ncy };
  };

  let sol = solve(alive);
  if (sol && sol.d > cfg.maxDist && p1Alive) {
    const near = findLockTarget(p1, 900);
    sol = solve(near ? [p1, near] : [p1]);
  }
  if (!sol) sol = { d: cfg.minDist, cX: Cam.tx || 0, cY: 24, cZ: Cam.tz || 0, ncx: 0, ncy: 0 };
  const targetDist = Math.min(cfg.maxDist, sol.d);

  // Damped zoom (fast out, slow in) and damped pan
  if (!Cam.framed || !Number.isFinite(Cam.dist)) {
    Cam.dist = targetDist; Cam.fx = sol.cX; Cam.fy = sol.cY; Cam.fz = sol.cZ; Cam.framed = true;
  } else {
    const zr = targetDist > Cam.dist ? FRAMING.zoomOutRate : FRAMING.zoomInRate;
    Cam.dist += (targetDist - Cam.dist) * (1 - Math.exp(-zr * dt));
    const pk = 1 - Math.exp(-FRAMING.panRate * dt);
    Cam.fx += (sol.cX - Cam.fx) * pk;
    Cam.fy += (sol.cY - Cam.fy) * pk;
    Cam.fz += (sol.cZ - Cam.fz) * pk;
  }
  const d = Cam.dist;
  // Offset the look-at point so the subject center lands on the safe window's center (not screen center)
  const offR = -sol.ncx * d * tanH;   // along right
  const offU = -sol.ncy * d * tanV;   // along up
  Cam.tx = Cam.fx + offR;
  Cam.ty = Cam.fy + offU * uY;
  Cam.tz = Cam.fz + offU * uZ;
  Cam.x = Cam.tx;                     // fixed yaw: forward has no X component
  Cam.y = Cam.ty - fY * d;
  Cam.z = Cam.tz - fZ * d;
}

function buildLobbyPreview() {
  Game.fighters = [createFighter({
    id: 'p1', name: Config.nickname || 'YOU', isPlayer: true, team: 0,
    style: Config.style, accessory: Config.accessory, palette: Config.palette, trail: Config.trail,
    x: 0, z: 0, facing: Game.lobbySpin
  })];
  Game.items = []; Game.projectiles = []; Game.particles = []; Game.popups = []; Game.killFeed = [];
  Game.clones = []; Game.vortices = [];
  scene3d.clearCloneMeshes?.(); vfx.clear();
}

// =========================================================================
// INTERACTIVE PRACTICE / TRAINING LAB & AMP OVERDRIVE HUD STYLES
// =========================================================================
const PRACTICE_ACC_KEYS = Object.keys(ACCESSORIES);
const DUMMY_CYCLE = ['stand', 'guard', 'fight'];
const DUMMY_LABELS = { stand: 'DIAM', guard: 'GUARD', fight: 'LAWAN' };

function ensureInjectedCombatStyles() {
  if (PracticeLab.styleEl || typeof document === 'undefined') return;
  const st = document.createElement('style');
  st.id = 'brawlAmpedLabStyle';
  st.textContent = `
@keyframes ampOverdrivePulse {
  0% { transform: scale(1); box-shadow: 0 0 14px rgba(251,191,36,0.9), 0 0 26px rgba(34,211,238,0.65); }
  100% { transform: scale(1.07); box-shadow: 0 0 24px rgba(254,240,138,1), 0 0 40px rgba(34,211,238,0.9); }
}
@keyframes ampActiveGlow {
  0% { box-shadow: 0 0 12px rgba(251,191,36,0.85), 0 0 22px rgba(34,211,238,0.6); }
  100% { box-shadow: 0 0 20px rgba(34,211,238,0.95), 0 0 32px rgba(251,191,36,0.85); }
}
#actAmp.ready {
  border-color: #fef08a !important;
  background: linear-gradient(135deg, #f59e0b 0%, #fbbf24 48%, #06b6d4 100%) !important;
  color: #0b1120 !important;
  text-shadow: 0 1px 0 rgba(255,255,255,0.45);
  animation: ampOverdrivePulse 0.65s ease-in-out infinite alternate !important;
}
#actAmp.ready .amp-svg { color: #0b1120 !important; }
#actAmp.overdrive-active {
  border-color: #67e8f9 !important;
  background: rgba(8, 17, 34, 0.88) !important;
  color: #fef9c3 !important;
  animation: ampActiveGlow 0.55s ease-in-out infinite alternate !important;
}
#actAmp.overdrive-active .btn-amp-fill {
  opacity: 1 !important;
  background: linear-gradient(90deg, #f59e0b 0%, #facc15 50%, #22d3ee 100%) !important;
}
.practice-lab-bar {
  position: absolute;
  left: 50%;
  top: 42px;
  transform: translateX(-50%);
  z-index: 26;
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2.5px 5px;
  width: max-content;
  max-width: calc(100vw - 12px);
  border-radius: 999px;
  background: linear-gradient(160deg, rgba(8, 15, 30, 0.88) 0%, rgba(15, 23, 42, 0.82) 100%);
  border: 1.5px solid rgba(56, 189, 248, 0.48);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.12);
  font-family: system-ui, -apple-system, sans-serif;
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
}
.practice-lab-bar .plab-controls {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex-wrap: nowrap;
}
.practice-lab-bar.is-collapsed .plab-controls { display: none; }
.plab-btn {
  appearance: none;
  border: 1px solid rgba(148, 163, 184, 0.32);
  background: rgba(30, 41, 59, 0.82);
  color: #e2e8f0;
  height: 21px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 9px;
  font-weight: 900;
  letter-spacing: 0.02em;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  transition: transform 0.08s ease, background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}
.plab-btn:active { transform: scale(0.93); }
.plab-toggle {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.34), rgba(30, 64, 175, 0.5));
  border-color: rgba(56, 189, 248, 0.6);
  color: #e0f2fe;
}
.plab-btn.is-on {
  background: linear-gradient(135deg, #06b6d4, #2563eb);
  border-color: #67e8f9;
  color: #ffffff;
  box-shadow: 0 0 10px rgba(34, 211, 238, 0.55);
}
.plab-btn.dummy-stand { border-color: rgba(148, 163, 184, 0.5); color: #cbd5e1; }
.plab-btn.dummy-guard { background: rgba(29, 78, 216, 0.52); border-color: #60a5fa; color: #dbeafe; }
.plab-btn.dummy-fight { background: rgba(180, 83, 9, 0.45); border-color: #fbbf24; color: #fef3c7; }
.plab-acc {
  background: rgba(88, 28, 135, 0.46);
  border-color: rgba(192, 132, 252, 0.55);
  color: #f3e8ff;
}
.plab-tag {
  padding: 1px 4.5px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.72);
  color: #fde047;
  font-size: 8px;
  font-weight: 900;
}
.plab-reset {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.34), rgba(234, 88, 12, 0.44));
  border-color: rgba(251, 191, 36, 0.65);
  color: #fef08a;
}
@media (max-width: 440px) {
  .practice-lab-bar { padding: 2px 4px; gap: 2.5px; }
  .practice-lab-bar .plab-controls { gap: 2.5px; flex-wrap: nowrap; justify-content: center; }
  .plab-btn { height: 21px; padding: 0 4.5px; font-size: 8px; }
  .plab-tag { font-size: 7.5px; padding: 1px 3.5px; }
}
`;
  document.head.appendChild(st);
  PracticeLab.styleEl = st;
}

function positionPracticeLabBar(hudBottomOpt = null, isLandscapeOpt = null, isCompactOpt = null, countOpt = null) {
  if (!PracticeLab.active || !PracticeLab.el) return;
  const vw = window.innerWidth || canvasW;
  const vh = window.innerHeight || canvasH;
  const isLandscape = vw > vh;
  const isCompact = isLandscape && vh < 480;
  const count = countOpt !== null ? countOpt : Game.fighters.length;
  const tutEl = document.getElementById('tutorialHud');
  const tutVis = Boolean(tutEl && !tutEl.classList.contains('hidden'));
  let tutBottom = 0;
  if (!isLandscape && tutVis && tutEl) {
    tutBottom = Math.ceil(tutEl.getBoundingClientRect().bottom || 0);
  }
  const posKey = (vw << 15) ^ (vh << 5) ^ (count << 1) ^ (tutBottom * 31) ^ (tutVis ? 1 : 0);
  if (posKey === PracticeLab.lastPosKey) return;
  PracticeLab.lastPosKey = posKey;

  let topPx;
  if (isLandscape) {
    // 2P landscape: sit safely below top-center timer & #battleTopBar (bottom ~40px), between left & right cards; 4P: cleanly below cards
    if (count <= 2) {
      topPx = isCompact ? 42 : 46;
    } else {
      topPx = hudBottomOpt !== null ? (hudBottomOpt + 2) : (isCompact ? 82 : 94);
    }
  } else {
    const hudBottom = 48 + Math.ceil(Math.max(1, count) / 2) * 53 + 6;
    topPx = hudBottom + 2;
    if (tutBottom > 10) topPx = Math.max(topPx, tutBottom + 6);
  }
  PracticeLab.el.style.top = topPx + 'px';
}

function syncPracticeLabUI() {
  if (!PracticeLab.el) return;
  PracticeLab.el.classList.toggle('is-collapsed', PracticeLab.collapsed);
  if (PracticeLab.btnToggle) {
    PracticeLab.btnToggle.textContent = PracticeLab.collapsed ? 'LAB ▸' : 'LAB ▾';
    PracticeLab.btnToggle.setAttribute('aria-expanded', PracticeLab.collapsed ? 'false' : 'true');
  }
  if (PracticeLab.btnInfMp) {
    PracticeLab.btnInfMp.classList.toggle('is-on', PracticeLab.infMp);
    PracticeLab.btnInfMp.textContent = PracticeLab.infMp ? '∞ MP ON' : '∞ MP';
  }
  if (PracticeLab.btnDummy) {
    const dm = PracticeLab.dummyMode;
    PracticeLab.btnDummy.className = `plab-btn dummy-${dm}`;
    PracticeLab.btnDummy.textContent = `DUMMY: ${DUMMY_LABELS[dm] || 'LAWAN'}`;
  }
  if (PracticeLab.accTagEl) {
    const p1 = Game.fighters[0];
    const acc = p1?.accessory || ACCESSORIES[Config.accessory] || ACCESSORIES.blaze;
    PracticeLab.accTagEl.textContent = acc.short || acc.id;
  }
}

function cyclePracticeAccessory() {
  const p1 = Game.fighters[0];
  if (!p1 || !PracticeLab.active) return;
  const curId = p1.accessory?.id || Config.accessory || 'blaze';
  const curIdx = PRACTICE_ACC_KEYS.indexOf(curId);
  const nextId = PRACTICE_ACC_KEYS[(curIdx + 1) % PRACTICE_ACC_KEYS.length];
  const nextAcc = ACCESSORIES[nextId];
  if (!nextAcc) return;

  Config.accessory = nextId;
  p1.accessory = nextAcc;
  p1.skillMaxCd = nextAcc.cd || 5.5;
  p1.skillCd = 0;
  p1.mp = Math.max(p1.mp, Math.min(p1.maxMp, (nextAcc.mpCost || 36) + 12));
  if (p1.state === 'special') {
    p1.state = 'idle';
    p1.stateTimer = 0;
    p1.attackType = null;
    p1.attackHitSet = null;
  }
  lastSkillAccId = '';
  syncMobileButtons(p1);
  syncPracticeLabUI();
  AudioEngine.pickup?.();
  spawnRingBurst(p1.x, p1.y + 20, p1.z, nextAcc.color || '#38bdf8', 74);
  spawnParticles(p1.x, p1.y + 26, p1.z, nextAcc.accent || nextAcc.color || '#fde047', 14, 180, 7, 0.38, 60);
  spawnPopup(p1.x, p1.y + 72, p1.z, (nextAcc.name || nextAcc.short).toUpperCase() + '!', nextAcc.accent || nextAcc.color || '#fde047', 1.15);
}

function resetPracticeArena() {
  if (!PracticeLab.active || !Game.fighters.length) return;
  Game.projectiles = [];
  Game.clones = [];
  Game.vortices = [];
  Game.particles = [];
  Game.popups = [];
  Game.hitstop = 0;
  Game.slowMoTimer = 0;
  Game.timeScale = 1;
  Game.timer = Config.mode === 'practice' ? 999 : 120;
  Game.comboDisplay = { count: 0, dmg: 0, timer: 0, moveName: '', rank: '' };
  scene3d.clearCloneMeshes?.();
  scene3d.clearDramaZoom?.();
  vfx.clear();

  const botSpots = [
    { x: 110, z: 20, f: -Math.PI * 0.5 },
    { x: 120, z: -95, f: -Math.PI * 0.65 },
    { x: -110, z: -95, f: Math.PI * 0.35 }
  ];
  let botIdx = 0;
  for (const f of Game.fighters) {
    f.eliminated = false;
    f.lives = Math.max(3, f.lives);
    f.hp = f.maxHp;
    f.hpGhost = f.maxHp;
    f.mp = f.maxMp;
    f.skillCd = 0;
    f.ampedTimer = 0;
    f._ampAuraAcc = 0;
    f._ampBoltCd = 0;
    f.state = 'idle';
    f.stateTimer = 0;
    f.attackType = null;
    f.attackHitSet = null;
    f.comboStep = 0;
    f.comboWindow = 0;
    f.counterWindow = 0;
    f.dashing = false;
    f.chargingSmash = 0;
    f.stunTimer = 0;
    f.freezeTimer = 0;
    f.hitstun = 0;
    f.stringGraceTimer = 0;
    f.invuln = 0;
    f.flashTimer = 0;
    f.tumbleAngle = 0;
    f.guardTime = 0;
    f.guardStamina = 100;
    f.jumpsLeft = MAX_JUMPS;
    f.recoveryUsed = false;
    f.vx = 0; f.vy = 0; f.vz = 0;
    f.y = 0; f.onGround = true;
    f.damageTier = getDamageColorTier(f);
    if (f.isPlayer) {
      f.x = -110; f.z = 20; f.facing = Math.PI * 0.5;
      f.amp = 100;
      f._ampReadyNotified = false;
    } else {
      const sp = botSpots[botIdx % botSpots.length];
      botIdx++;
      f.x = sp.x; f.z = sp.z; f.facing = sp.f;
      f.amp = 0;
    }
    spawnRingBurst(f.x, 12, f.z, f.isPlayer ? '#fbbf24' : '#38bdf8', 68);
  }
  const p1 = Game.fighters[0];
  if (p1) {
    spawnPopup(p1.x, p1.y + 72, p1.z, 'RESET! AMP 100%', '#fde047', 1.24);
    syncMobileButtons(p1);
  }
  syncComboRankHUD();
  syncPracticeLabUI();
  AudioEngine.beep?.(true);
}

function mountPracticeLab() {
  ensureInjectedCombatStyles();
  unmountPracticeLab();
  const host = document.getElementById('touchHud') || document.body;
  if (!host) return;
  const bar = document.createElement('div');
  bar.id = 'practiceLabBar';
  bar.className = 'practice-lab-bar';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Practice Training Lab');
  bar.innerHTML = `
    <button id="plabToggle" type="button" class="plab-btn plab-toggle" aria-expanded="true">LAB ▾</button>
    <div class="plab-controls">
      <button id="plabInfMp" type="button" class="plab-btn">∞ MP</button>
      <button id="plabDummy" type="button" class="plab-btn dummy-fight">DUMMY: LAWAN</button>
      <button id="plabAcc" type="button" class="plab-btn plab-acc" title="Ganti Jurus (16)">GANTI JURUS <span id="plabAccTag" class="plab-tag">Blaze</span></button>
      <button id="plabReset" type="button" class="plab-btn plab-reset" title="Reset Arena &amp; AMP 100%">RESET</button>
    </div>
  `;
  // Prevent toolbar touches from leaking to joystick/canvas
  const stopBubble = (e) => e.stopPropagation();
  bar.addEventListener('pointerdown', stopBubble);
  bar.addEventListener('touchstart', stopBubble, { passive: true });
  host.appendChild(bar);

  PracticeLab.el = bar;
  PracticeLab.btnToggle = bar.querySelector('#plabToggle');
  PracticeLab.btnInfMp = bar.querySelector('#plabInfMp');
  PracticeLab.btnDummy = bar.querySelector('#plabDummy');
  PracticeLab.btnAcc = bar.querySelector('#plabAcc');
  PracticeLab.accTagEl = bar.querySelector('#plabAccTag');
  PracticeLab.btnReset = bar.querySelector('#plabReset');
  PracticeLab.lastPosKey = 0;

  PracticeLab.btnToggle.addEventListener('click', (e) => {
    e.preventDefault();
    PracticeLab.collapsed = !PracticeLab.collapsed;
    AudioEngine.uiClick?.();
    syncPracticeLabUI();
  });
  PracticeLab.btnInfMp.addEventListener('click', (e) => {
    e.preventDefault();
    PracticeLab.infMp = !PracticeLab.infMp;
    const p1 = Game.fighters[0];
    if (PracticeLab.infMp && p1) {
      p1.mp = p1.maxMp;
      p1.skillCd = 0;
      syncMobileButtons(p1);
      spawnPopup(p1.x, p1.y + 66, p1.z, '∞ MP & NO CD ON!', '#22d3ee', 1.12);
    }
    AudioEngine.uiClick?.();
    syncPracticeLabUI();
  });
  PracticeLab.btnDummy.addEventListener('click', (e) => {
    e.preventDefault();
    const nextIdx = (DUMMY_CYCLE.indexOf(PracticeLab.dummyMode) + 1) % DUMMY_CYCLE.length;
    PracticeLab.dummyMode = DUMMY_CYCLE[nextIdx];
    AudioEngine.uiClick?.();
    const bot = Game.fighters.find((x) => !x.isPlayer && !x.eliminated);
    if (bot) {
      spawnPopup(bot.x, bot.y + 68, bot.z, `DUMMY: ${DUMMY_LABELS[PracticeLab.dummyMode]}`, '#38bdf8', 1.1);
    }
    syncPracticeLabUI();
  });
  PracticeLab.btnAcc.addEventListener('click', (e) => {
    e.preventDefault();
    cyclePracticeAccessory();
  });
  PracticeLab.btnReset.addEventListener('click', (e) => {
    e.preventDefault();
    resetPracticeArena();
  });

  syncPracticeLabUI();
  positionPracticeLabBar();
}

function unmountPracticeLab() {
  if (PracticeLab.el && PracticeLab.el.parentNode) {
    PracticeLab.el.parentNode.removeChild(PracticeLab.el);
  }
  PracticeLab.el = null;
  PracticeLab.btnToggle = null;
  PracticeLab.btnInfMp = null;
  PracticeLab.btnDummy = null;
  PracticeLab.btnAcc = null;
  PracticeLab.accTagEl = null;
  PracticeLab.btnReset = null;
  PracticeLab.lastPosKey = 0;
}

function enterBattleUI(player) {
  ensureInjectedCombatStyles();
  syncAudioHapticsSettings();
  document.getElementById('dashboardOverlay').classList.add('hidden');
  document.getElementById('avatarStudioLayer').classList.add('hidden');
  document.getElementById('pauseOverlay').classList.add('hidden');
  document.getElementById('resultOverlay').classList.add('hidden');
  document.getElementById('touchHud').classList.remove('hidden');
  document.getElementById('battleTopBar').classList.remove('hidden');
  AudioEngine.setBgmMode('battle');
  preloadHudPortraits(Game.fighters.map((x) => x.skinId));
  // Drop a Health Bottle + random arena weapon early so players immediately experience 2-tile pickup!
  spawnRandomItem('bottle');
  spawnRandomItem();
  syncMobileButtons(player);
  if (PracticeLab.active) mountPracticeLab();
  else unmountPracticeLab();
}

function startMatch(opts = {}) {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (opts && opts.botDifficulty) Config.difficulty = opts.botDifficulty;
  AudioEngine.beep(true); resetJoystickVisual();
  clearTimeout(dramaticOverlayTimeoutId);
  window.triggerDramaticOverlay?.(false);
  tutMoveAccum = 0; tutMoveEmitCd = 0; lastCountdownStep = 4;
  Input.guardHeld = false; Input.grdRollDown = false; Input.smashHeld = false; Input.smashHoldTime = 0; Input.smashReleasedCharge = 0; Input.buffer = { action: null, timer: 0 };
  const isExplicitPractice = Config.mode === 'practice';
  Game.phase = 'countdown'; Game.countdown = 2.4; Game.timer = isExplicitPractice ? 999 : 120; Game.hitstop = 0; Game.isOnline = false; Game.maxCombo = 0; Game.slowMoTimer = 0; Game.timeScale = 1; Game.climaxStarted = false; Game.bottlesShattered = 0;
  PracticeLab.active = true;
  PracticeLab.collapsed = !isExplicitPractice;
  PracticeLab.infMp = false;
  PracticeLab.dummyMode = isExplicitPractice ? 'stand' : 'fight';
  Game.suddenDeath = false; Game.firstStrikeDone = false; Game.readyAnnounced = false;
  Game.dramaticFinishPending = false; Game.dramaticFinishTimer = 0; Game.dramaticTarget = null;
  Game.items = []; Game.projectiles = []; Game.particles = []; Game.popups = []; Game.killFeed = [];
  Game.clones = []; Game.vortices = []; scene3d.clearCloneMeshes?.(); vfx.clear(); scene3d.clearDramaZoom?.();
  Game.itemSpawnTimer = 4.0; Game.comboDisplay = { count: 0, dmg: 0, timer: 0, moveName: '', rank: '' };

  const styleKeys = Object.keys(STYLES);
  const accKeys = Object.keys(ACCESSORIES).sort(() => Math.random() - 0.5);
  // Ensure Brawlhalla legendary jurus (scythe / boots) appear regularly on AI bots
  if (!accKeys.slice(0, 3).includes('scythe') && !accKeys.slice(0, 3).includes('boots') && Math.random() < 0.75) {
    accKeys[Math.floor(Math.random() * 3)] = Math.random() < 0.5 ? 'scythe' : 'boots';
  }
  const availPals = PALETTES.filter(p => p.id !== Config.palette).sort(() => Math.random() - 0.5);
  const botNames = ['Ryuji', 'Kage', 'Nova', 'Titan', 'Vex', 'Sora'].sort(() => Math.random() - 0.5);
  const customBots = Array.isArray(opts?.bots) ? opts.bots : null;
  const makeBot = (idx, team, x, z, facing, prefix) => {
    const cb = customBots && customBots[idx];
    return createFighter({
      id: cb?.id || ('bot' + idx),
      name: cb?.name || (prefix + botNames[idx % botNames.length]),
      isPlayer: false, team,
      style: cb?.style || styleKeys[(idx + 1) % styleKeys.length],
      accessory: cb?.accessory || accKeys[idx % accKeys.length],
      palette: cb?.palette || availPals[idx % availPals.length].id,
      x, z, facing
    });
  };
  const player = createFighter({
    id: 'p1', name: Config.nickname || 'YOU', isPlayer: true, team: 0,
    style: Config.style, accessory: Config.accessory, palette: Config.palette, trail: Config.trail,
    x: -190, z: 120, facing: Math.PI*0.5
  });

  if (Config.mode === 'practice') {
    player.x = -110; player.z = 20; player.facing = Math.PI * 0.5;
    player.amp = 100;
    Game.fighters = [player, makeBot(0, 1, 110, 20, -Math.PI * 0.5, 'DUMMY ')];
  } else if (Config.mode === '1v1') Game.fighters = [player, makeBot(0, 1, 190, -40, -Math.PI*0.5, 'CPU ')];
  else if (Config.mode === '2v2') {
    player.x = -210; player.z = 125;
    Game.fighters = [player, makeBot(0, 0, -210, -110, Math.PI*0.5, 'ALLY '), makeBot(1, 1, 210, 125, -Math.PI*0.5, 'CPU '), makeBot(2, 1, 210, -110, -Math.PI*0.5, 'CPU ')];
  } else {
    player.x = -195; player.z = 135;
    const totalBots = customBots && customBots.length > 0 ? Math.min(3, customBots.length) : 3;
    const botSpawns = [
      { x: 195, z: 135, f: -Math.PI*0.5, team: 1 },
      { x: -195, z: -135, f: Math.PI*0.5, team: 2 },
      { x: 195, z: -135, f: -Math.PI*0.5, team: 3 }
    ];
    Game.fighters = [player];
    for (let i = 0; i < totalBots; i++) {
      const sp = botSpawns[i];
      Game.fighters.push(makeBot(i, sp.team, sp.x, sp.z, sp.f, 'BOT '));
    }
  }
  enterBattleUI(player);
}

function startOnlineMatch(room, fillBots = true) {
  if (!room) { startMatch(); return; }
  Config.stage = room.stage || Config.stage;
  Config.mode = room.mode || Config.mode;
  if (room.botDifficulty) Config.difficulty = room.botDifficulty;
  AudioEngine.beep(true); resetJoystickVisual();
  clearTimeout(dramaticOverlayTimeoutId);
  window.triggerDramaticOverlay?.(false);
  tutMoveAccum = 0; tutMoveEmitCd = 0; lastCountdownStep = 4;
  Input.guardHeld = false; Input.grdRollDown = false; Input.smashHeld = false; Input.smashHoldTime = 0; Input.smashReleasedCharge = 0; Input.buffer = { action: null, timer: 0 };
  PracticeLab.active = false;
  PracticeLab.infMp = false;
  PracticeLab.dummyMode = 'fight';
  unmountPracticeLab();
  Game.phase = 'countdown'; Game.countdown = 2.4; Game.timer = 120; Game.hitstop = 0; Game.isOnline = true; Game.mpSyncAccum = 0; Game.maxCombo = 0; Game.slowMoTimer = 0; Game.timeScale = 1; Game.climaxStarted = false; Game.bottlesShattered = 0;
  Game.suddenDeath = false; Game.firstStrikeDone = false; Game.readyAnnounced = false;
  Game.dramaticFinishPending = false; Game.dramaticFinishTimer = 0; Game.dramaticTarget = null;
  Game.items = []; Game.projectiles = []; Game.particles = []; Game.popups = []; Game.killFeed = [];
  Game.clones = []; Game.vortices = []; scene3d.clearCloneMeshes?.(); vfx.clear(); scene3d.clearDramaZoom?.();
  Game.itemSpawnTimer = 4.0; Game.comboDisplay = { count: 0, dmg: 0, timer: 0, moveName: '', rank: '' };

  const spawns = [
    { x: -195, z: 135, f: Math.PI*0.5 },
    { x: 195, z: 135, f: -Math.PI*0.5 },
    { x: -195, z: -135, f: Math.PI*0.5 },
    { x: 195, z: -135, f: -Math.PI*0.5 }
  ];
  const list = [];
  let localPlayer = null;
  room.players.forEach((pl, idx) => {
    const sp = spawns[pl.spawnIndex ?? idx] || spawns[0];
    const isMe = pl.id === mp.playerId;
    const f = createFighter({
      id: pl.id, name: pl.name || 'Player', isPlayer: isMe, isRemote: !isMe,
      team: pl.team ?? idx,
      style: pl.loadout?.style || 'fighter',
      accessory: pl.loadout?.accessory || 'blaze',
      palette: pl.loadout?.palette || PALETTES[idx % PALETTES.length].id,
      trail: pl.loadout?.trail || 'gold',
      x: sp.x, z: sp.z, facing: sp.f
    });
    if (isMe) localPlayer = f;
    list.push(f);
  });

  // Spawn any explicitly seated Bots from the Waiting Room first!
  const seatedBots = Array.isArray(room.bots) ? room.bots : [];
  seatedBots.forEach((b, idx) => {
    const sp = spawns[b.spawnIndex ?? (list.length % spawns.length)] || spawns[list.length % spawns.length];
    list.push(createFighter({
      id: b.id || ('rbot_' + idx), name: b.name || ('BOT ' + (idx + 1)),
      isPlayer: false, isRemote: false,
      team: b.team ?? (Config.mode === '2v2' ? (list.length % 2) : list.length),
      style: b.style || 'fighter', accessory: b.accessory || 'blaze',
      palette: b.palette || PALETTES[(list.length + 2) % PALETTES.length].id,
      x: sp.x, z: sp.z, facing: sp.f
    }));
  });

  if (fillBots) {
    const targetCount = Config.mode === '1v1' ? 2 : 4;
    const styleKeys = Object.keys(STYLES), accKeys = Object.keys(ACCESSORIES);
    const botNames = ['Ryuji', 'Kage', 'Nova', 'Titan', 'Vex', 'Sora'];
    for (let i = list.length; i < targetCount; i++) {
      const sp = spawns[i % spawns.length];
      list.push(createFighter({
        id: 'bot_' + i, name: 'BOT ' + botNames[i % botNames.length],
        isPlayer: false, isRemote: false,
        team: Config.mode === '2v2' ? (i % 2) : i,
        style: styleKeys[(i + 1) % styleKeys.length],
        accessory: accKeys[(i + 1) % accKeys.length],
        palette: PALETTES[(i + 2) % PALETTES.length].id,
        x: sp.x, z: sp.z, facing: sp.f
      }));
    }
  }
  // Ensure local player is index 0 for camera/HUD consistency
  if (localPlayer) {
    Game.fighters = [localPlayer, ...list.filter((x) => x !== localPlayer)];
  } else {
    Game.fighters = list;
  }
  enterBattleUI(Game.fighters[0]);
}

// Incoming WebSocket gameplay relays for Online Multiplayer
mp.on('p_state', (msg) => {
  if (!Game.isOnline) return;
  const f = Game.fighters.find((x) => x.id === msg.playerId && x.isRemote);
  if (f && msg.data) {
    const prevState = f.state;
    f.remoteTarget = msg.data;
    if ((msg.data.state === 'attack' || msg.data.state === 'special') && prevState !== msg.data.state) {
      f.stateTimer = msg.data.attackDur || 0.3;
    }
  }
});
mp.on('p_hit', (msg) => {
  if (!Game.isOnline) return;
  const target = Game.fighters.find((x) => x.id === msg.targetId && x.isPlayer);
  const attacker = Game.fighters.find((x) => x.id === msg.fromId);
  if (target && !target.eliminated && target.state !== 'dead') {
    applyHit3D(attacker, target, msg.dmg || 12, msg.kbX || 0, msg.kbZ || 0, msg.kbY || 140, !!msg.isHeavy, msg.color || '#fbbf24', !!msg.gb, !!msg.groundBounce);
  }
});
mp.on('p_event', (msg) => {
  if (!Game.isOnline || !msg.event) return;
  const ev = msg.event;
  if (ev.type === 'special_vfx' && ev.kind) {
    scene3d.spawnSpecialVfx?.(ev.kind, ev.x || 0, ev.y || 0, ev.z || 0, ev.facing || 0);
    const rf = Game.fighters.find((x) => x.id === msg.fromId);
    vfx.skillStart(rf || { x: ev.x || 0, y: ev.y || 0, z: ev.z || 0, facing: ev.facing || 0 }, ev.kind);
  } else if (ev.type === 'grab_suplex') {
    scene3d.spawnShockwaveDome?.(ev.x || 0, 14, ev.z || 0, '#fb923c', 90);
    AudioEngine.suplex?.();
  }
});
mp.on('p_correct', (c) => {
  if (!Game.isOnline || !Number.isFinite(c?.dx)) return;
  const me = Game.fighters.find((x) => x.isPlayer);
  if (me && !me.eliminated) { me.x += c.dx; me.y += c.dy || 0; me.z += c.dz || 0; }
});

let uiController = null;

function checkMatchEnd() {
  if (Game.phase !== 'playing' || Game.dramaticFinishPending) return;
  const teams = new Set(); for (const f of Game.fighters) if (!f.eliminated) teams.add(f.team);
  if (teams.size <= 1) finishMatch();
}

function tryTriggerSuddenDeath() {
  if (Game.suddenDeath || Game.phase !== 'playing') return false;
  const alive = Game.fighters.filter((f) => !f.eliminated);
  if (alive.length < 2) return false;
  const sorted = [...alive].sort((a, b) => (b.lives - a.lives) || (b.kos - a.kos));
  const topLives = sorted[0].lives;
  const topKos = sorted[0].kos;
  const tied = sorted.filter((f) => f.lives === topLives && f.kos === topKos);
  const tiedTeams = new Set(tied.map((f) => f.team));
  if (tiedTeams.size < 2) return false;

  // TRUE SUDDEN DEATH OVERTIME!
  Game.suddenDeath = true;
  Game.timer = 45;
  Game.climaxStarted = true;
  Game.projectiles = [];
  Game.clones = [];
  Game.vortices = [];
  scene3d.clearCloneMeshes?.(); vfx.clear();

  AudioEngine.announce?.('sudden_death');
  AudioEngine.setBgmMode?.('climax');
  AudioEngine.setBgmIntensity?.(true);
  broadcastBanner('SUDDEN DEATH!', '1 PUKULAN = RING-OUT 240%!', 'crimson', 'finish', 1800);
  triggerImpactFlash('flash-break');
  Cam.shake = Math.max(Cam.shake, 14);

  const tiedSet = new Set(tied);
  const sdSpawns = [
    { x: -165, z:  45, facing:  Math.PI * 0.5 },
    { x:  165, z: -45, facing: -Math.PI * 0.5 },
    { x: -165, z: -95, facing:  Math.PI * 0.5 },
    { x:  165, z:  95, facing: -Math.PI * 0.5 }
  ];
  let spIdx = 0;
  for (const f of Game.fighters) {
    if (!tiedSet.has(f)) {
      f.eliminated = true;
      f.lives = 0;
      f.state = 'dead';
      continue;
    }
    const sp = sdSpawns[spIdx % sdSpawns.length];
    spIdx++;
    f.eliminated = false;
    f.lives = 1;
    f.hp = Math.max(1, Math.round(f.maxHp * 0.14));
    f.hpGhost = f.hp;
    f.mp = Math.max(f.mp, f.maxMp * 0.65);
    f.x = sp.x; f.y = 32; f.z = sp.z;
    f.vx = 0; f.vy = 0; f.vz = 0;
    f.facing = sp.facing;
    f.onGround = false;
    f.state = 'idle'; f.stateTimer = 0; f.attackType = null;
    f.invuln = 1.5; f.guardStamina = 100; f.chargingSmash = 0;
    f.jumpsLeft = MAX_JUMPS; f.recoveryUsed = false; f.lastHitBy = null;
    f.stunTimer = 0; f.freezeTimer = 0; f.hitstun = 0;
    f.damageTier = getDamageColorTier(f);
    spawnRingBurst(f.x, 12, f.z, '#ef4444', 76);
    spawnPopup(f.x, 78, f.z, 'SUDDEN DEATH!', '#ef4444', 1.25);
  }
  return true;
}

function finishMatch(fromTimeUp = false) {
  Game.phase = 'gameover'; Game.slowMoTimer = 0; Game.timeScale = 1; Game.climaxStarted = false;
  Game.dramaticFinishPending = false; Game.dramaticFinishTimer = 0; Game.dramaticTarget = null;
  PracticeLab.active = false; PracticeLab.infMp = false; PracticeLab.dummyMode = 'fight'; unmountPracticeLab();
  Game.clones = []; Game.vortices = []; scene3d.clearCloneMeshes?.(); vfx.clear();
  AudioEngine.setBgmIntensity?.(false);
  AudioEngine.setBgmMode('victory');
  scene3d.clearDramaZoom?.();
  comboWidgetEl?.classList.add('hidden');
  resetJoystickVisual(); Input.guardHeld = false; Input.smashHeld = false;
  const ranked = [...Game.fighters].sort((a, b) => (b.lives - a.lives) || (b.kos - a.kos) || (b.damageDealt - a.damageDealt));
  const player = Game.fighters[0], won = (player.team === ranked[0].team) && (!player.eliminated || Config.mode === '2v2');
  if (won) AudioEngine.victory();

  // Trigger Victory Celebration Pose on winning survivor(s)!
  const winTeam = ranked[0]?.team;
  for (const f of Game.fighters) {
    if (!f.eliminated && f.state !== 'dead' && f.team === winTeam) {
      f.state = 'victory';
      f.vx = 0; f.vz = 0;
    }
  }
  if (fromTimeUp) {
    setTimeout(() => {
      if (Game.phase === 'gameover') AudioEngine.announce?.('victory');
    }, 650);
  } else {
    AudioEngine.announce?.('victory');
  }

  // Record match progression, Coins, XP, Rank Points, Achievements & sync Global Leaderboard!
  const res = recordMatchResult({
    mode: Config.mode, stage: getStage().name, won,
    kos: player.kos, ringOuts: player.ringOuts, maxCombo: Game.maxCombo,
    bottlesShattered: Game.bottlesShattered, isOnline: Game.isOnline
  });
  syncGlobalLeaderboard().catch(() => {});
  if (Game.isOnline) mp.reportMatchResult?.({ winnerId: ranked[0]?.id, winnerTeam: winTeam });
  if (uiController) uiController.refreshDashboard();

  document.getElementById('resultBadge').textContent = won ? 'VICTORY!' : 'MATCH SELESAI';
  document.getElementById('resultBadge').style.background = won ? '#16a34a' : '#dc2626';
  document.getElementById('resultTitle').textContent = won ? 'KAMU JUARA!' : `${ranked[0].name} MENANG!`;
  document.getElementById('resultSub').textContent = `${getStage().name} • ${Config.mode.toUpperCase()}${Game.suddenDeath ? ' • SUDDEN DEATH' : ''}${Game.isOnline ? ' • ONLINE' : ''}`;
  const rwEl = document.getElementById('resultRewards');
  if (rwEl) {
    rwEl.innerHTML = `
      <span>+${res.coinsEarned} Coins</span>
      <span>+${res.xpEarned} XP</span>
      <span>${res.rpDelta >= 0 ? '+' : ''}${res.rpDelta} RP</span>
      ${res.levelUp ? `<span style="color:#4ade80;">LEVEL ${res.newLevel}!</span>` : ''}
    `;
  }
  document.getElementById('resultTableBody').innerHTML = ranked.map((f, i) => `
    <tr style="${f.isPlayer ? 'font-weight:800;' : ''}">
      <td>${i + 1}</td>
      <td><img src="/art/skins/${f.palette?.id || 'crimson'}.webp" class="hud-portrait-img" alt="" style="width:24px;height:24px;border-radius:6px;object-fit:cover;vertical-align:middle;margin-right:6px;border:1.5px solid ${f.palette.accent || 'rgba(255,255,255,0.32)'};" />${f.name}</td>
      <td class="tc">${f.kos}</td><td class="tc">${f.ringOuts}</td><td class="tr">${Math.round(f.damageDealt)}</td>
      <td class="tr" style="color:#facc15;">${f.lives > 0 ? '★'.repeat(f.lives) : 'KO'}</td>
    </tr>
  `).join('');
  document.getElementById('touchHud').classList.add('hidden');
  document.getElementById('resultOverlay').classList.remove('hidden');
  document.getElementById('battleTopBar').classList.add('hidden');
}

function returnToLobby() {
  Game.phase = 'lobby'; Game.isOnline = false; Game.slowMoTimer = 0; Game.timeScale = 1; Game.climaxStarted = false;
  Game.suddenDeath = false; Game.dramaticFinishPending = false; Game.dramaticFinishTimer = 0; Game.dramaticTarget = null;
  PracticeLab.active = false; PracticeLab.infMp = false; PracticeLab.dummyMode = 'fight'; unmountPracticeLab();
  clearTimeout(dramaticOverlayTimeoutId);
  window.triggerDramaticOverlay?.(false);
  Game.clones = []; Game.vortices = []; scene3d.clearCloneMeshes?.(); vfx.clear();
  AudioEngine.setBgmIntensity?.(false);
  AudioEngine.setBgmMode('lobby');
  scene3d.clearDramaZoom?.();
  comboWidgetEl?.classList.add('hidden');
  koBannerEl?.classList.add('hidden');
  resetJoystickVisual(); Input.guardHeld = false; Input.smashHeld = false;
  buildLobbyPreview();
  document.getElementById('dashboardOverlay').classList.remove('hidden');
  document.getElementById('avatarStudioLayer').classList.add('hidden');
  document.getElementById('pauseOverlay').classList.add('hidden');
  document.getElementById('resultOverlay').classList.add('hidden');
  document.getElementById('touchHud').classList.add('hidden');
  document.getElementById('battleTopBar').classList.add('hidden');
  if (uiController) uiController.refreshDashboard();
}

function togglePause(pause) {
  if (pause && Game.phase === 'playing') { Game.phase = 'paused'; AudioEngine.setBgmMode('none'); resetJoystickVisual(); Input.guardHeld = false; document.getElementById('pauseOverlay').classList.remove('hidden'); }
  else if (!pause && Game.phase === 'paused') { syncAudioHapticsSettings(); Game.phase = 'playing'; AudioEngine.setBgmMode(Game.climaxStarted ? 'climax' : 'battle'); document.getElementById('pauseOverlay').classList.add('hidden'); }
}

// =========================================================================
// MAIN LOOP & BRAWL AMPED DASHBOARD INIT
// =========================================================================
let lastTs = performance.now(), lastCountdownStep = 4;
function tick(now) {
  const rawDt = Math.min(0.05, (now - lastTs) / 1000); lastTs = now;
  if (Game.phase !== 'paused') {
    if (Game.dramaticFinishPending) {
      Game.dramaticFinishTimer -= rawDt;
      // Smoothly ease time dilation from 0.22 back up over final 0.28s of the 0.95s Dramatic Finish!
      const rem = Math.max(0, Game.dramaticFinishTimer);
      if (rem < 0.28) {
        const u = 1 - rem / 0.28;
        Game.timeScale = 0.22 + u * u * 0.68;
      } else {
        Game.timeScale = 0.22;
      }
      if (Game.dramaticFinishTimer <= 0) {
        Game.dramaticFinishPending = false;
        Game.dramaticFinishTimer = 0;
        Game.slowMoTimer = 0;
        Game.timeScale = 1;
        finishMatch(false);
      }
    } else if (Game.slowMoTimer > 0) {
      Game.slowMoTimer -= rawDt;
      if (Game.slowMoTimer <= 0) { Game.slowMoTimer = 0; Game.timeScale = 1; }
    } else {
      Game.timeScale = 1;
    }
    const dt = rawDt * Game.timeScale;
    Game.time += dt;
    if (Game.hitstop > 0) Game.hitstop -= rawDt;
    else {
      if (Game.phase === 'countdown') {
        Game.countdown -= rawDt;
        const step = Math.ceil(Game.countdown);
        if (step !== lastCountdownStep && step > 0) {
          lastCountdownStep = step;
          AudioEngine.fightAnnounce ? AudioEngine.fightAnnounce(step) : AudioEngine.beep(false);
          if (step === 2 && !Game.readyAnnounced) {
            Game.readyAnnounced = true;
            AudioEngine.announce?.('ready');
          }
        }
        if (Game.countdown <= 0) {
          Game.phase = 'playing'; Game.climaxStarted = false; Game.bottlesShattered = 0;
          AudioEngine.setBgmIntensity?.(false);
          AudioEngine.fightAnnounce ? AudioEngine.fightAnnounce('FIGHT') : AudioEngine.beep(true);
          AudioEngine.announce?.('fight');
          broadcastBanner('FIGHT!', 'JATUHKAN LAWAN KE RING-OUT!', 'cyan', 'fight', 1150);
        }
        updateFighters(rawDt);
      } else if (Game.phase === 'playing') {
        if (!Game.dramaticFinishPending && Config.mode !== 'practice') {
          Game.timer -= dt;
        }
        if (!Game.climaxStarted && Config.mode !== 'practice' && Game.timer <= 30) {
          Game.climaxStarted = true;
          AudioEngine.setBgmIntensity?.(true);
          broadcastBanner('FINAL 30s!', 'CLIMAX OVERDRIVE!', 'gold', 'finish', 1200);
        }
        if (Game.comboDisplay.count > Game.maxCombo) Game.maxCombo = Game.comboDisplay.count;
        if (Config.mode !== 'practice' && Game.timer <= 0 && !Game.dramaticFinishPending) {
          if (!tryTriggerSuddenDeath()) {
            Game.timer = 0;
            AudioEngine.announce?.('time_up');
            broadcastBanner('TIME UP!', 'WAKTU HABIS!', 'gold', 'finish', 1250);
            finishMatch(true);
          }
        } else {
          updateFighters(dt); updateClones(dt); updateVortices(dt); updateItemsAndProjectiles(dt);
        }
        syncComboRankHUD();
      } else if (Game.phase === 'gameover' || Game.phase === 'result') {
        for (const f of Game.fighters) {
          if (!f.eliminated && f.state !== 'dead') {
            f.animTime += rawDt; if (f.onGround && Math.random() < 0.045) { f.vy = 275; f.onGround = false; f.pose.sqY = 1.24; }
            f.vy -= 1100*rawDt; f.y = Math.max(0, f.y + f.vy*rawDt); if (f.y === 0) { f.vy = 0; f.onGround = true; }
            updateFighterPose(f, rawDt);
          }
        }
      } else if (Game.phase === 'lobby' && Game.fighters[0]) Game.fighters[0].animTime += rawDt;
      updateVfx(dt);
      vfx.update(dt);
    }
    if (!Config.camShake) Cam.shake = 0;
    updateCamera(rawDt);
  }
  vfx.updateScreen(rawDt);
  scene3d.syncAndRender(Game, Cam, getStage());
  drawHUD();
  requestAnimationFrame(tick);
}

uiController = initBrawlKuyUI({
  STYLES, ACCESSORIES, PALETTES, STAGES, Config, Game, AudioEngine, haptics, scene3d,
  buildLobbyPreview, startMatch, startOnlineMatch, returnToLobby, togglePause, syncAudioHapticsSettings
});
syncAudioHapticsSettings();
AudioEngine.setBgmMode('lobby');
buildLobbyPreview();
requestAnimationFrame(tick);
