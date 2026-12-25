// =========================================================================
// BRAWL AMPED — SKILL VFX LIBRARY (vfx_skills.js)
// Pooled, allocation-free (per frame) three.js effects for every accessory skill,
// per-weapon hit sparks, tiered camera shake, screen flash, anime impact-frames
// and a KO slow-mo hook. Mobile friendly: 2 instanced particle draw calls + a
// small fixed pool of additive shader meshes. Quality aware (scene3d.qualityMode).
// =========================================================================
import * as THREE from 'three';

const TAU = Math.PI * 2;

// ---------- tiny helpers (no per-call allocations) ----------
const COLOR_CACHE = new Map();
function rgb(hex) {
  let c = COLOR_CACHE.get(hex);
  if (c) return c;
  let h = String(hex || '#ffffff').replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  const v = Number.isFinite(n) ? n : 0xffffff;
  c = [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
  COLOR_CACHE.set(hex, c);
  return c;
}
function rand(a, b) { return a + Math.random() * (b - a); }
let _dx = 0, _dy = 0, _dz = 0;
function randDir() {
  const u = Math.random() * 2 - 1, th = Math.random() * TAU, s = Math.sqrt(1 - u * u);
  _dx = s * Math.cos(th); _dy = u; _dz = s * Math.sin(th);
}
function easeOut3(t) { const k = 1 - Math.min(1, Math.max(0, t)); return 1 - k * k * k; }

// =========================================================================
// SHADERS
// =========================================================================
const NOISE_GLSL = `
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1.0,0.0)), f.x), mix(h21(i+vec2(0.0,1.0)), h21(i+vec2(1.0,1.0)), f.x), f.y); }
float fbm(vec2 p){ return vnoise(p)*0.6 + vnoise(p*2.1+3.7)*0.3 + vnoise(p*4.3+1.3)*0.1; }
`;

// Instanced camera-facing particle quads (optionally velocity-stretched streaks)
const P_VS = `
attribute vec3 iPos; attribute vec3 iVel; attribute vec4 iCol; attribute vec4 iPar;
varying vec2 vQ; varying vec4 vC; varying float vS; varying float vSeed;
void main(){
  vQ = position.xy; vC = iCol; vS = iPar.z; vSeed = iPar.w;
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  float sz = iPar.x; vec2 q;
  if (iPar.y > 0.0) {
    vec3 vv = (modelViewMatrix * vec4(iVel, 0.0)).xyz;
    float sp = length(vv.xy);
    vec2 d = sp > 0.0001 ? vv.xy / sp : vec2(1.0, 0.0);
    vec2 n = vec2(-d.y, d.x);
    q = d * position.x * (sz + sp * iPar.y) + n * position.y * sz * 0.35;
  } else {
    float c = cos(iPar.w), s = sin(iPar.w);
    q = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * sz;
  }
  mv.xy += q;
  gl_Position = projectionMatrix * mv;
}`;
const P_FS = `
varying vec2 vQ; varying vec4 vC; varying float vS; varying float vSeed;
${NOISE_GLSL}
void main(){
  float d = length(vQ); float a = 0.0; float core = 0.0;
  if (vS < 0.5) { a = exp(-d*d*3.5); core = exp(-d*d*16.0); }                       // glow
  else if (vS < 1.5) { float ax = abs(vQ.x), ay = abs(vQ.y);                       // spark streak
    a = max(0.0, (1.0 - ay) * (1.0 - ax*ax)); a *= a; core = a*a; }
  else if (vS < 2.5) { float cr = max(0.0, 1.0 - abs(vQ.x*vQ.y)*22.0) * max(0.0, 1.0 - d); // 4-point star
    a = exp(-d*d*7.0) + cr; core = exp(-d*d*20.0); }
  else if (vS < 3.5) { float dm = abs(vQ.x)*0.6 + abs(vQ.y);                       // shard / crystal
    a = 1.0 - smoothstep(0.7, 1.0, dm); core = (1.0 - smoothstep(0.0, 0.5, dm)) * 0.6; }
  else if (vS < 4.5) { float n = vnoise(vQ*2.2 + vSeed*7.0);                        // smoke puff
    a = (1.0 - smoothstep(0.35, 1.0, d + (n - 0.5)*0.55)) * 0.85; }
  else { float rq = (d - 0.78)*7.0; a = exp(-rq*rq); core = a*0.3; }                       // ring
  a *= vC.a;
  if (a < 0.004) discard;
  vec3 col = mix(vC.rgb, vec3(1.0), clamp(core, 0.0, 1.0) * 0.75);
  gl_FragColor = vec4(col, min(a, 1.0));
}`;

// Shared mesh FX shader (beam / fire / swirl / shock / ring / arc / bolt / trail / flare / tornado)
const M_VS = `
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const M_FS = `
uniform vec3 uColor; uniform vec3 uColor2; uniform float uTime; uniform float uProg;
uniform float uOpacity; uniform float uMode; uniform float uSeed;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
${NOISE_GLSL}
void main(){
  vec2 uv = vUv;
  float fres = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  float a = 0.0; vec3 col = uColor;
  if (uMode < 0.5) {            // 0 BEAM: thick energy cylinder with scrolling noise
    float n = fbm(vec2(uv.x*8.0 + uSeed, uv.y*10.0 - uTime*14.0));
    float n2 = vnoise(vec2(uv.x*3.0, uv.y*34.0 - uTime*32.0));
    float core = pow(1.0 - fres, 1.5);
    a = 0.22 + 0.8*core + 0.45*n + 0.22*n2;
    col = mix(uColor, uColor2, clamp(core*1.25 + n*0.25, 0.0, 1.0));
    a *= smoothstep(0.0, 0.03, uv.y);
  } else if (uMode < 1.5) {     // 1 FIRE (columns, fireballs)
    float n = fbm(vec2(uv.x*6.0 + uSeed, uv.y*4.0 - uTime*3.5));
    float flame = n * (1.2 - uv.y*0.9) + fres*0.25;
    a = smoothstep(0.22, 0.7, flame);
    col = mix(uColor2, uColor, clamp(uv.y*1.2 + (1.0 - n)*0.55, 0.0, 1.0));
    a *= smoothstep(0.0, 0.06, uv.y);
  } else if (uMode < 2.5) {     // 2 SWIRL sphere (Rasengan / charge orb)
    float sw = sin(uv.x*18.85 + uv.y*14.0 - uTime*22.0)*0.5 + 0.5;
    float sw2 = sin(uv.x*31.4 - uv.y*9.0 + uTime*17.0)*0.5 + 0.5;
    float core = pow(1.0 - fres, 2.0);
    a = core*0.95 + pow(sw, 4.0)*0.8 + pow(sw2, 6.0)*0.5 + fres*0.55;
    col = mix(uColor, uColor2, clamp(core + pow(sw, 6.0)*0.6, 0.0, 1.0));
  } else if (uMode < 3.5) {     // 3 SHOCK shell (fresnel dome)
    float n = vnoise(vec2(uv.x*20.0, uv.y*10.0 + uTime*2.0));
    a = pow(fres, 2.2) * (0.7 + 0.5*n);
    col = mix(uColor, uColor2, pow(fres, 4.0));
  } else if (uMode < 4.5) {     // 4 RING (planar disc, bright outer band)
    vec2 p = uv - 0.5; float d = length(p)*2.0;
    float band = smoothstep(0.55, 0.95, d) * (1.0 - smoothstep(0.95, 1.0, d));
    float n = vnoise(vec2(atan(p.y, p.x)*6.0 + uSeed, d*8.0 - uTime*4.0));
    a = band*(0.6 + 0.6*n) + smoothstep(0.3, 1.0, d)*0.15*(1.0 - smoothstep(0.95, 1.0, d));
    col = mix(uColor, uColor2, band);
  } else if (uMode < 5.5) {     // 5 ARC slash (uv.x along sweep, uv.y inner->outer)
    float head = uProg*1.8;
    float trail = clamp(1.0 - (head - uv.x)/0.9, 0.0, 1.0) * step(uv.x, head);
    float edge = pow(uv.y, 3.0);
    float n = vnoise(vec2(uv.x*30.0, uv.y*4.0 - uTime*6.0));
    a = trail * (edge*1.5 + uv.y*0.4*n) * smoothstep(0.0, 0.05, uv.x) * smoothstep(1.0, 0.88, uv.x);
    col = mix(uColor, uColor2, edge);
  } else if (uMode < 6.5) {     // 6 BOLT ribbon
    float c = 1.0 - abs(uv.y*2.0 - 1.0);
    a = pow(c, 1.5) + pow(c, 8.0)*2.0;
    col = mix(uColor, uColor2, pow(c, 4.0));
  } else if (uMode < 7.5) {     // 7 TRAIL ribbon (uv.x 0 head -> 1 tail)
    float c = 1.0 - abs(uv.y*2.0 - 1.0);
    float n = vnoise(vec2(uv.x*12.0 - uTime*8.0, uv.y*3.0 + uSeed));
    a = pow(c, 1.2) * pow(1.0 - uv.x, 1.6) * (0.65 + 0.5*n);
    col = mix(uColor, uColor2, pow(c, 3.0)*(1.0 - uv.x));
  } else if (uMode < 8.5) {     // 8 FLARE billboard (glow + rotating star spikes)
    vec2 p = (uv - 0.5)*2.0; float d = length(p);
    float ca = cos(uSeed + uTime*1.5), sa = sin(uSeed + uTime*1.5);
    vec2 r = vec2(ca*p.x - sa*p.y, sa*p.x + ca*p.y);
    float spikes = max(0.0, 1.0 - abs(r.x)*18.0)*(1.0 - abs(r.y)) + max(0.0, 1.0 - abs(r.y)*18.0)*(1.0 - abs(r.x));
    float rq = (d - 0.62)*10.0; float ring = exp(-rq*rq)*0.35;
    a = exp(-d*d*5.0)*1.2 + spikes*0.9 + ring;
    col = mix(uColor, uColor2, clamp(exp(-d*d*14.0)*1.5, 0.0, 1.0));
    a *= 1.0 - smoothstep(0.85, 1.0, d);
  } else {                      // 9 TORNADO wind streaks
    float s = sin(uv.x*25.13 + uv.y*12.0 - uTime*16.0)*0.5 + 0.5;
    float n = vnoise(vec2(uv.x*10.0 - uTime*3.0 + uSeed, uv.y*6.0 - uTime*5.0));
    a = pow(s, 3.0)*(0.5 + 0.7*n)*(0.4 + fres*0.8);
    a *= smoothstep(0.0, 0.15, uv.y) * smoothstep(1.0, 0.7, uv.y);
    col = mix(uColor, uColor2, pow(s, 5.0));
  }
  a = clamp(a, 0.0, 2.0) * uOpacity;
  if (a < 0.004) discard;
  gl_FragColor = vec4(col * max(1.0, a), min(a, 1.0));
}`;

const MODE = { beam: 0, fire: 1, swirl: 2, shock: 3, ring: 4, arc: 5, bolt: 6, trail: 7, flare: 8, tornado: 9 };
const RIB_N = 16;

// =========================================================================
// INSTANCED PARTICLE SYSTEM (CPU sim, swap-remove compaction, zero alloc)
// =========================================================================
class ParticleSystem {
  constructor(max, blending, renderOrder) {
    this.max = max; this.count = 0;
    const F = () => new Float32Array(max);
    this.px = F(); this.py = F(); this.pz = F(); this.vx = F(); this.vy = F(); this.vz = F();
    this.r = F(); this.g = F(); this.b = F(); this.life = F(); this.maxLife = F();
    this.s0 = F(); this.s1 = F(); this.grav = F(); this.drag = F(); this.stretch = F();
    this.shape = F(); this.rot = F(); this.rotV = F(); this.alpha = F();
    this.ocx = F(); this.ocz = F(); this.orad = F(); this.oang = F(); this.oangV = F(); this.oradV = F();
    this.fields = [this.px, this.py, this.pz, this.vx, this.vy, this.vz, this.r, this.g, this.b, this.life, this.maxLife,
      this.s0, this.s1, this.grav, this.drag, this.stretch, this.shape, this.rot, this.rotV, this.alpha,
      this.ocx, this.ocz, this.orad, this.oang, this.oangV, this.oradV];

    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.aVel = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.aPar = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const a of [this.aPos, this.aVel, this.aCol, this.aPar]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', this.aPos); geo.setAttribute('iVel', this.aVel);
    geo.setAttribute('iCol', this.aCol); geo.setAttribute('iPar', this.aPar);
    geo.instanceCount = 0;
    this.geo = geo;
    const mat = new THREE.ShaderMaterial({
      vertexShader: P_VS, fragmentShader: P_FS, transparent: true, depthWrite: false, depthTest: true,
      blending, toneMapped: false
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
  }

  spawn(x, y, z, vx, vy, vz, life, s0, s1, hex, shape, grav, drag, stretch, alpha) {
    if (this.count >= this.max) return -1;
    const i = this.count++;
    const c = rgb(hex);
    this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.r[i] = c[0]; this.g[i] = c[1]; this.b[i] = c[2];
    this.life[i] = life; this.maxLife[i] = life; this.s0[i] = s0; this.s1[i] = s1;
    this.grav[i] = grav || 0; this.drag[i] = drag || 0; this.stretch[i] = stretch || 0;
    this.shape[i] = shape || 0; this.rot[i] = Math.random() * TAU; this.rotV[i] = (Math.random() - 0.5) * 4;
    this.alpha[i] = alpha === undefined ? 1 : alpha; this.oangV[i] = 0;
    return i;
  }

  setOrbit(i, cx, cz, rad, ang, angV, radV) {
    if (i < 0) return;
    this.ocx[i] = cx; this.ocz[i] = cz; this.orad[i] = rad; this.oang[i] = ang; this.oangV[i] = angV; this.oradV[i] = radV;
    this.px[i] = cx + Math.cos(ang) * rad; this.pz[i] = cz + Math.sin(ang) * rad;
  }

  _copy(d, s) { const fl = this.fields; for (let k = 0; k < fl.length; k++) fl[k][d] = fl[k][s]; }

  update(dt) {
    let i = 0;
    const P = this.aPos.array, V = this.aVel.array, C = this.aCol.array, R = this.aPar.array;
    while (i < this.count) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.count--; if (i !== this.count) this._copy(i, this.count); continue; }
      const dr = this.drag[i];
      if (dr > 0) { const k = Math.max(0, 1 - dr * dt); this.vx[i] *= k; this.vy[i] *= k; this.vz[i] *= k; }
      this.vy[i] -= this.grav[i] * dt;
      let vx = this.vx[i], vz = this.vz[i];
      if (this.oangV[i] !== 0) {
        this.oang[i] += this.oangV[i] * dt; this.orad[i] = Math.max(0, this.orad[i] + this.oradV[i] * dt);
        const ca = Math.cos(this.oang[i]), sa = Math.sin(this.oang[i]), rr = this.orad[i];
        this.px[i] = this.ocx[i] + ca * rr; this.pz[i] = this.ocz[i] + sa * rr;
        vx = -sa * rr * this.oangV[i] + ca * this.oradV[i]; vz = ca * rr * this.oangV[i] + sa * this.oradV[i];
      } else {
        this.px[i] += vx * dt; this.pz[i] += vz * dt;
      }
      this.py[i] += this.vy[i] * dt;
      this.rot[i] += this.rotV[i] * dt;
      const t = 1 - this.life[i] / this.maxLife[i];
      const a = this.alpha[i] * Math.min(1, t * 14) * (1 - t);
      const i3 = i * 3, i4 = i * 4;
      P[i3] = this.px[i]; P[i3 + 1] = this.py[i]; P[i3 + 2] = this.pz[i];
      V[i3] = vx; V[i3 + 1] = this.vy[i]; V[i3 + 2] = vz;
      C[i4] = this.r[i]; C[i4 + 1] = this.g[i]; C[i4 + 2] = this.b[i]; C[i4 + 3] = a;
      R[i4] = this.s0[i] + (this.s1[i] - this.s0[i]) * t; R[i4 + 1] = this.stretch[i]; R[i4 + 2] = this.shape[i]; R[i4 + 3] = this.rot[i];
      i++;
    }
    const n = this.count;
    this.geo.instanceCount = n;
    if (n > 0) {
      const AT = this._attrs || (this._attrs = [this.aPos, this.aVel, this.aCol, this.aPar]);
      for (let k = 0; k < 4; k++) {
        const attr = AT[k];
        attr.clearUpdateRanges(); attr.addUpdateRange(0, n * attr.itemSize); attr.needsUpdate = true;
      }
    }
    this.mesh.visible = n > 0;
  }

  clear() { this.count = 0; this.geo.instanceCount = 0; this.mesh.visible = false; }
}

// =========================================================================
// MAIN VFX CONTROLLER
// =========================================================================
export class VfxSkills {
  constructor(scene3d) {
    this.s3d = scene3d;
    this.ready = false;
    this.time = 0;
    this.cam = null; this.game = null; this.config = null;
    this.kickX = 0; this.kickY = 0;
    this.qm = 1; this.lite = false;
    this._impactCd = 0;
    this._camPos = new THREE.Vector3();
    this._v1 = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._v3 = new THREE.Vector3();
    // screen fx state
    this.ifFrames = 0; this.ifTotal = 0;
    this.flashA = 0; this.flashA0 = 0; this.flashDur = 0.2;
    this.slA = 0; this.slDur = 0.5;
    this._canvasFiltered = false;
  }

  /** Wire game state objects so the library can shake the camera / drive slow-mo. */
  attach({ cam, game, config } = {}) { this.cam = cam || null; this.game = game || null; this.config = config || null; }

  // ---------------------------------------------------------------------
  // INIT
  // ---------------------------------------------------------------------
  _ensure() {
    if (this.ready) return true;
    const s = this.s3d;
    if (!s || !s.scene || !s.camera) return false;
    this.root = new THREE.Group();
    this.root.name = 'VfxSkillsRoot';
    s.scene.add(this.root);

    this.add = new ParticleSystem(1100, THREE.AdditiveBlending, 31);
    this.smoke = new ParticleSystem(220, THREE.NormalBlending, 30);
    this.root.add(this.smoke.mesh); this.root.add(this.add.mesh);

    // Shared geometries (built once)
    const cylV = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true); cylV.translate(0, 0.5, 0);
    const cylH = cylV.clone(); cylH.rotateX(Math.PI / 2); // spans local +Z 0..1
    const cone = new THREE.CylinderGeometry(1, 0.42, 1, 20, 1, true); cone.translate(0, 0.5, 0);
    const sph = new THREE.SphereGeometry(1, 24, 16);
    const disc = new THREE.CircleGeometry(1, 40); disc.rotateX(-Math.PI / 2);
    const plane = new THREE.PlaneGeometry(2, 2);
    const arc = this._buildArcGeometry(36);

    this.slots = [];
    const mk = (kind, geo, n) => { for (let i = 0; i < n; i++) this._makeSlot(kind, geo); };
    mk('beam', cylH, 10); mk('col', cylV, 6); mk('cone', cone, 5); mk('sph', sph, 12);
    mk('ring', disc, 16); mk('arc', arc, 8); mk('flare', plane, 18);
    for (let i = 0; i < 22; i++) this._makeSlot('rib', this._buildRibbonGeometry());

    this._initScreen();
    this.ready = true;
    return true;
  }

  _buildArcGeometry(segs) {
    // Crescent in XZ plane centred on +Z (facing). uv.x = sweep 0..1, uv.y = inner(0)..outer(1).
    const span = Math.PI * 1.3, pos = [], uvs = [], nrm = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs, th = -span / 2 + u * span;
      const rin = 1 - 0.4 * Math.sin(Math.PI * u) - 0.02;
      const sx = Math.sin(th), cz = Math.cos(th);
      pos.push(sx * rin, 0, cz * rin, sx, 0, cz);
      uvs.push(u, 0, u, 1); nrm.push(0, 1, 0, 0, 1, 0);
      if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setIndex(idx);
    return g;
  }

  _buildRibbonGeometry() {
    const n = RIB_N, pos = new Float32Array(n * 2 * 3), uvs = new Float32Array(n * 2 * 2), nrm = new Float32Array(n * 2 * 3), idx = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      uvs[i * 4] = u; uvs[i * 4 + 1] = 0; uvs[i * 4 + 2] = u; uvs[i * 4 + 3] = 1;
      nrm[i * 6 + 2] = 1; nrm[i * 6 + 5] = 1;
      if (i < n - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    const pa = new THREE.BufferAttribute(pos, 3); pa.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', pa);
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    return g;
  }

  _makeSlot(kind, geo) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Vector3(1, 1, 1) }, uColor2: { value: new THREE.Vector3(1, 1, 1) },
        uTime: { value: 0 }, uProg: { value: 0 }, uOpacity: { value: 1 }, uMode: { value: 0 }, uSeed: { value: 0 }
      },
      vertexShader: M_VS, fragmentShader: M_FS, transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false; mesh.frustumCulled = kind !== 'rib'; mesh.renderOrder = 32;
    mesh.rotation.order = 'YXZ';
    mesh.matrixAutoUpdate = true;
    this.root.add(mesh);
    const s = {
      kind, mesh, mat, geo, active: false,
      hist: kind === 'rib' ? new Float32Array(RIB_N * 3) : null,
      jag: kind === 'rib' ? new Float32Array(RIB_N * 3) : null
    };
    this._reset(s);
    this.slots.push(s);
    return s;
  }

  _reset(s) {
    s.t = 0; s.dur = 0.4; s.delay = 0; s.fadeIn = 0.04; s.fadeOut = 0.15; s.opacity = 1; s.seed = Math.random() * 10;
    s.x = 0; s.y = 0; s.z = 0; s.yaw = 0; s.tilt = 0; s.mirror = 1; s.spin = 0; s.vx = 0; s.vy = 0; s.vz = 0;
    s.r0 = 1; s.r1 = 1; s.len0 = 1; s.len1 = 1; s.grow = 0; s.pulse = 0; s.vertical = false;
    s.follow = null; s.fwd = 0; s.up = 0; s.side = 0; s.followYaw = true; s.yawOff = 0;
    s.needAttack = null; s.needFalse = null; s.refArr = null; s.tag = null;
    s.sweepArc = 0;
    s.attach = null; s.ex = 0; s.ey = 0; s.ez = 0;
    s.emitRate = 0; s.emitAcc = 0; s.emitHex = '#ffffff'; s.emitHex2 = null; s.emitShape = 0; s.emitSpeed = 100; s.emitLife = 0.3;
    s.emitSize = 6; s.emitGrav = 0; s.emitStretch = 0; s.emitSpread = 4; s.emitVy = 0; s.emitAtEnd = false;
    // ribbon
    s.ribMode = 0; s.width = 4; s.ax = 0; s.ay = 0; s.az = 0; s.bx = 0; s.by = 0; s.bz = 0; s.jagAmt = 10;
    s.rejag = 0.05; s.rejagT = 0; s.crackle = 0; s.cox = 0; s.coy = 0; s.coz = 0; s.target = null; s.histInit = false; s.points = RIB_N;
  }

  _acquire(kind) {
    let best = null, bestP = -1;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.kind !== kind) continue;
      if (!s.active) { best = s; bestP = 2; break; }
      const p = s.t / Math.max(0.001, s.dur);
      if (p > bestP) { bestP = p; best = s; }
    }
    if (!best) return null;
    this._reset(best);
    best.active = true;
    best.mesh.visible = false;
    return best;
  }

  _colors(s, hex, hex2, mode) {
    const c = rgb(hex), c2 = rgb(hex2 || '#ffffff');
    s.mat.uniforms.uColor.value.set(c[0], c[1], c[2]);
    s.mat.uniforms.uColor2.value.set(c2[0], c2[1], c2[2]);
    s.mat.uniforms.uMode.value = mode;
    s.mat.uniforms.uSeed.value = s.seed;
  }

  _quality() {
    const m = this.s3d?.qualityMode || 'high';
    this.lite = m === 'fast';
    this.qm = m === 'fast' ? 0.4 : (m === 'ultra' ? 1.3 : 1.0);
  }
  _n(base) { return Math.max(1, Math.round(base * this.qm)); }

  // ---------------------------------------------------------------------
  // PRIMITIVE SPAWNERS
  // ---------------------------------------------------------------------
  _follow(s, f, fwd, up, side, needAttack) {
    s.follow = f; s.fwd = fwd || 0; s.up = up || 0; s.side = side || 0; s.needAttack = needAttack || null;
    this._followPos(s);
  }
  _followPos(s) {
    const f = s.follow;
    const yaw = (f.facing !== undefined) ? f.facing : Math.atan2(f.vx || 0, f.vz || 1);
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    s.x = f.x + fx * s.fwd + fz * s.side; s.y = f.y + s.up; s.z = f.z + fz * s.fwd - fx * s.side;
    if (s.followYaw) s.yaw = yaw + s.yawOff;
  }

  beam(x, y, z, yaw, len, r, dur, hex, hex2, o = 1) {
    const s = this._acquire('beam'); if (!s) return null;
    s.x = x; s.y = y; s.z = z; s.yaw = yaw; s.len0 = 0.01; s.len1 = len; s.r0 = r * 0.4; s.r1 = r; s.grow = 0.09;
    s.dur = dur; s.fadeIn = 0.03; s.fadeOut = Math.min(0.18, dur * 0.4); s.opacity = o; s.pulse = 0.07;
    this._colors(s, hex, hex2, MODE.beam); return s;
  }
  column(kind, x, y, z, r0, r1, h0, h1, dur, hex, hex2, mode, o = 1) {
    const s = this._acquire(kind); if (!s) return null;
    s.vertical = true; s.x = x; s.y = y; s.z = z; s.r0 = r0; s.r1 = r1; s.len0 = h0; s.len1 = h1; s.grow = dur * 0.6;
    s.dur = dur; s.fadeIn = 0.05; s.fadeOut = dur * 0.45; s.opacity = o; s.spin = 8;
    this._colors(s, hex, hex2, mode); return s;
  }
  sphere(x, y, z, r0, r1, dur, hex, hex2, mode, o = 1) {
    const s = this._acquire('sph'); if (!s) return null;
    s.x = x; s.y = y; s.z = z; s.r0 = r0; s.r1 = r1; s.grow = dur * 0.7; s.dur = dur; s.fadeIn = 0.03; s.fadeOut = dur * 0.55;
    s.opacity = o; s.spin = 3; this._colors(s, hex, hex2, mode); return s;
  }
  ring(x, y, z, r0, r1, dur, hex, hex2, o = 1, vertical = false, yaw = 0) {
    const s = this._acquire('ring'); if (!s) return null;
    s.x = x; s.y = y; s.z = z; s.r0 = r0; s.r1 = r1; s.grow = dur * 0.8; s.dur = dur; s.fadeIn = 0.02; s.fadeOut = dur * 0.6;
    s.opacity = o; s.vertical = vertical; s.yaw = yaw; this._colors(s, hex, hex2, MODE.ring); return s;
  }
  arc(x, y, z, yaw, r, tilt, dur, hex, hex2, mirror = 1, o = 1) {
    const s = this._acquire('arc'); if (!s) return null;
    s.x = x; s.y = y; s.z = z; s.yaw = yaw; s.r0 = r * 0.85; s.r1 = r; s.grow = dur * 0.5; s.tilt = tilt; s.mirror = mirror;
    s.dur = dur; s.fadeIn = 0.01; s.fadeOut = dur * 0.5; s.opacity = o; this._colors(s, hex, hex2, MODE.arc); return s;
  }
  flare(x, y, z, r0, r1, dur, hex, hex2, o = 1) {
    const s = this._acquire('flare'); if (!s) return null;
    s.x = x; s.y = y; s.z = z; s.r0 = r0; s.r1 = r1; s.grow = Math.min(0.12, dur * 0.4); s.dur = dur; s.fadeIn = 0.01;
    s.fadeOut = dur * 0.6; s.opacity = o; this._colors(s, hex, hex2, MODE.flare); return s;
  }
  bolt(ax, ay, az, bx, by, bz, dur, hex, hex2, width = 2.6, jag = 12) {
    const s = this._acquire('rib'); if (!s) return null;
    s.ribMode = 1; s.ax = ax; s.ay = ay; s.az = az; s.bx = bx; s.by = by; s.bz = bz; s.width = width; s.jagAmt = jag;
    s.points = 12; s.rejag = 0.045; s.rejagT = 0; s.dur = dur; s.fadeIn = 0.0; s.fadeOut = dur * 0.5;
    this._colors(s, hex, hex2, MODE.bolt); this._rejag(s); return s;
  }
  trail(f, fwd, up, side, dur, hex, hex2, width = 6, needAttack = null) {
    const s = this._acquire('rib'); if (!s) return null;
    s.ribMode = 2; s.width = width; s.dur = dur; s.fadeIn = 0.02; s.fadeOut = Math.min(0.25, dur * 0.5); s.points = RIB_N;
    this._follow(s, f, fwd, up, side, needAttack);
    this._colors(s, hex, hex2, MODE.trail); return s;
  }

  /** Emit `count` particles in a burst (additive). */
  burst(x, y, z, count, hex, speed, life, size, shape = 0, grav = 0, stretch = 0, spread = 2, upBias = 0, drag = 1.5) {
    const n = this._n(count);
    for (let i = 0; i < n; i++) {
      randDir();
      const sp = speed * rand(0.45, 1);
      this.add.spawn(x + _dx * spread, y + _dy * spread, z + _dz * spread, _dx * sp, _dy * sp + upBias, _dz * sp,
        life * rand(0.6, 1), size * rand(0.7, 1.2), size * 0.3, hex, shape, grav, drag, stretch, 1);
    }
  }
  /** Horizontal radial burst (ground shockwave debris). */
  radial(x, y, z, count, hex, speed, life, size, shape = 0, vy = 0, grav = 0, stretch = 0, startR = 4, smoke = false, alpha = 1) {
    const n = this._n(count), sys = smoke ? this.smoke : this.add;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.4, ca = Math.cos(a), sa = Math.sin(a), sp = speed * rand(0.7, 1.1);
      sys.spawn(x + ca * startR, y, z + sa * startR, ca * sp, vy * rand(0.5, 1.2), sa * sp, life * rand(0.7, 1),
        size * rand(0.8, 1.2), smoke ? size * 2.2 : size * 0.3, hex, smoke ? 4 : shape, grav, smoke ? 2.5 : 1.2, stretch, alpha);
    }
  }
  /** Particles sucked into a point (charge-up). */
  implode(x, y, z, count, hex, radius, life, size) {
    const n = this._n(count);
    for (let i = 0; i < n; i++) {
      randDir();
      const r = radius * rand(0.6, 1), l = life * rand(0.6, 1), sp = r / l;
      this.add.spawn(x + _dx * r, y + _dy * r, z + _dz * r, -_dx * sp, -_dy * sp, -_dz * sp, l, size * 0.6, size * 1.3, hex, 1, 0, 0, 0.03, 1);
    }
  }
  smokePuffRaw(x, y, z, count, hex, size, speed, life, alpha = 0.75) {
    const n = this._n(count);
    for (let i = 0; i < n; i++) {
      randDir();
      const sp = speed * rand(0.4, 1);
      this.smoke.spawn(x + _dx * 6, y + _dy * 4, z + _dz * 6, _dx * sp, Math.abs(_dy) * sp * 0.6 + 20, _dz * sp,
        life * rand(0.7, 1.1), size * rand(0.6, 1), size * rand(1.8, 2.6), hex, 4, -12, 3.2, 0, alpha);
    }
  }

  // ---------------------------------------------------------------------
  // SCREEN FX: shake / flash / impact-frame / speed lines / slow-mo
  // ---------------------------------------------------------------------
  _initScreen() {
    if (typeof document === 'undefined') return;
    const host = this.s3d?.renderer?.domElement?.parentElement || document.body;
    const mkDiv = (css) => { const d = document.createElement('div'); d.setAttribute('aria-hidden', 'true'); d.style.cssText = css; host.appendChild(d); return d; };
    const base = 'position:absolute;inset:0;pointer-events:none;opacity:0;will-change:opacity;';
    this.flashEl = mkDiv(base + 'background:#fff;z-index:1;');
    this.invertEl = mkDiv(base + 'background:#fff;mix-blend-mode:difference;z-index:1;');
    this.speedEl = mkDiv(base + 'z-index:1;background:repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0) 0deg 3.2deg, rgba(255,255,255,0.85) 3.5deg 3.9deg, rgba(255,255,255,0) 4.2deg 7deg);' +
      '-webkit-mask-image:radial-gradient(circle at 50% 50%, transparent 32%, #000 78%);mask-image:radial-gradient(circle at 50% 50%, transparent 32%, #000 78%);');
  }

  /** Tiered camera shake: 'light' | 'medium' | 'heavy' | 'ko'. Optional knockback direction adds a directional kick. */
  shake(tier = 'medium', dirX = 0, dirZ = 0) {
    if (!this.cam) return;
    if (this.config && this.config.camShake === false) return;
    const amt = tier === 'light' ? 4 : tier === 'heavy' ? 13 : tier === 'ko' ? 19 : 8;
    this.cam.shake = Math.max(this.cam.shake || 0, amt);
    const dl = Math.hypot(dirX, dirZ);
    if (dl > 0.001) { const k = amt * 0.9; this.kickX += (dirX / dl) * k; this.kickY -= k * 0.45; }
    else if (tier === 'heavy' || tier === 'ko') this.kickY -= amt * 0.5;
  }

  /** Full-screen additive colour flash (fades over `dur` seconds, real time). */
  flash(hex = '#ffffff', alpha = 0.3, dur = 0.18) {
    if (!this.flashEl) { this._ensure(); if (!this.flashEl) return; }
    if (alpha < this.flashA) return;
    this.flashEl.style.background = hex;
    this.flashA = alpha; this.flashA0 = alpha; this.flashDur = Math.max(0.05, dur);
    this.flashEl.style.opacity = String(alpha);
  }

  /** 1-2 frame inverted / high-contrast anime impact frame (throttled to avoid strobing). */
  impactFrame(frames = 2, force = false) {
    if (!this._ensure() || !this.invertEl) return;
    if (!force && this._impactCd > 0) return;
    this._impactCd = force ? 0.2 : 0.42;
    this.ifFrames = Math.max(1, Math.min(2, frames)); this.ifTotal = this.ifFrames;
  }

  speedLines(dur = 0.5, alpha = 0.55) {
    if (!this.speedEl) { this._ensure(); if (!this.speedEl) return; }
    this.slA = alpha; this.slDur = dur; this.slA0 = alpha;
    this.speedEl.style.opacity = String(alpha);
  }

  /** Slow-mo hook: only extends/deepens the current slow-mo, never shortens it. */
  slowMo(duration = 0.2, scale = 0.45) {
    const g = this.game; if (!g) return;
    if ((g.slowMoTimer || 0) < duration) g.slowMoTimer = duration;
    g.timeScale = Math.min(g.timeScale || 1, scale);
  }

  /** Called once per rAF with real (unscaled) dt: overlays, kicks, cooldowns. */
  updateScreen(rawDt) {
    if (!this.ready) return;
    this._impactCd = Math.max(0, this._impactCd - rawDt);
    const kd = Math.pow(0.0005, rawDt);
    this.kickX *= kd; this.kickY *= kd;
    if (Math.abs(this.kickX) < 0.01) this.kickX = 0;
    if (Math.abs(this.kickY) < 0.01) this.kickY = 0;

    const cvs = this.s3d?.renderer?.domElement;
    if (this.ifFrames > 0) {
      const first = this.ifFrames === this.ifTotal;
      this.invertEl.style.opacity = first ? '1' : '0';
      if (cvs && !this.lite) { cvs.style.filter = first ? 'grayscale(1) contrast(2.4)' : 'contrast(1.9) saturate(1.6) brightness(1.15)'; this._canvasFiltered = true; }
      this.ifFrames--;
    } else {
      if (this.invertEl && this.invertEl.style.opacity !== '0') this.invertEl.style.opacity = '0';
      if (this._canvasFiltered && cvs) { cvs.style.filter = ''; this._canvasFiltered = false; }
    }
    if (this.flashA > 0) {
      this.flashA = Math.max(0, this.flashA - (this.flashA0 / this.flashDur) * rawDt);
      this.flashEl.style.opacity = this.flashA > 0.004 ? this.flashA.toFixed(3) : '0';
    }
    if (this.slA > 0) {
      this.slA = Math.max(0, this.slA - (this.slA0 / this.slDur) * rawDt);
      this.speedEl.style.opacity = this.slA > 0.004 ? this.slA.toFixed(3) : '0';
      this.speedEl.style.transform = `rotate(${(Math.random() * 6).toFixed(1)}deg) scale(1.2)`;
    }
  }

  // ---------------------------------------------------------------------
  // PER-FRAME UPDATE (game dt — freezes during hitstop, slows during slow-mo)
  // ---------------------------------------------------------------------
  update(dt) {
    if (!this._ensure()) return;
    this._quality();
    dt = Math.min(0.05, Math.max(0, dt));
    this.time += dt;
    this._attachProjectiles();
    const cam = this.s3d.camera;
    cam.updateMatrixWorld();
    this._camPos.setFromMatrixPosition(cam.matrixWorld);

    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      s.t += dt;
      // Follow logic + early release
      if (s.follow) {
        const f = s.follow;
        let lost = false;
        if (s.needAttack && f.attackType !== s.needAttack) lost = true;
        if (s.needFalse && f[s.needFalse]) lost = true;
        if (s.refArr && s.refArr.indexOf(f) < 0) lost = true;
        if (f.eliminated || f.state === 'dead') lost = true;
        if (lost) { s.follow = null; s.emitRate = 0; s.t = Math.max(s.t, s.dur - s.fadeOut); }
        else this._followPos(s);
      } else if (s.vx || s.vy || s.vz) {
        s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      }
      if (s.attach) { s.x = s.attach.ex; s.y = s.attach.ey; s.z = s.attach.ez; if (!s.attach.active) s.attach = null; }
      if (s.t >= s.dur) { s.active = false; s.mesh.visible = false; s.follow = null; s.attach = null; continue; }
      const lt = s.t - s.delay;
      if (lt < 0) { s.mesh.visible = false; continue; }
      const ld = s.dur - s.delay;
      let env = s.fadeIn > 0 ? Math.min(1, lt / s.fadeIn) : 1;
      const outStart = ld - s.fadeOut;
      const outK = lt > outStart ? Math.max(0, (ld - lt) / Math.max(0.001, s.fadeOut)) : 1;
      env *= outK;
      const u = s.mat.uniforms;
      u.uTime.value = this.time;
      u.uOpacity.value = s.opacity * env;
      u.uProg.value = Math.min(1, lt / Math.max(0.001, ld));
      const m = s.mesh;
      m.visible = true;
      const g = s.grow > 0 ? easeOut3(lt / s.grow) : 1;
      const k = s.kind;

      if (k === 'beam') {
        if (s.sweepArc && s.follow) {
          const f = s.follow, prog = 1 - (f.stateTimer || 0) / Math.max(0.01, f.attackDur || 1);
          s.yaw = (f.facing || 0) - s.sweepArc * 0.5 + Math.min(1, prog * 1.12) * s.sweepArc;
        }
        const len = s.len0 + (s.len1 - s.len0) * g;
        const r = (s.r0 + (s.r1 - s.r0) * g) * (1 + s.pulse * Math.sin(s.t * 55 + s.seed)) * (0.3 + 0.7 * outK);
        m.position.set(s.x, s.y, s.z); m.rotation.set(0, s.yaw, 0); m.scale.set(r, r, len);
        s.ex = s.x + Math.sin(s.yaw) * len; s.ey = s.y; s.ez = s.z + Math.cos(s.yaw) * len;
      } else if (k === 'col' || k === 'cone') {
        const h = s.len0 + (s.len1 - s.len0) * g, r = s.r0 + (s.r1 - s.r0) * g;
        m.position.set(s.x, s.y, s.z); m.rotation.set(0, s.t * s.spin, 0); m.scale.set(r, h, r);
        s.ex = s.x; s.ey = s.y + h; s.ez = s.z;
      } else if (k === 'sph') {
        const r = (s.r0 + (s.r1 - s.r0) * g) * (1 + s.pulse * Math.sin(s.t * 40 + s.seed));
        m.position.set(s.x, s.y, s.z); m.rotation.set(0, s.t * s.spin, s.t * s.spin * 0.6); m.scale.set(r, r, r);
        s.ex = s.x; s.ey = s.y; s.ez = s.z;
      } else if (k === 'ring') {
        const r = s.r0 + (s.r1 - s.r0) * g;
        m.position.set(s.x, s.y, s.z);
        if (s.vertical) m.rotation.set(Math.PI / 2, s.yaw, 0); else m.rotation.set(0, s.t * 0.8, 0);
        m.scale.set(r, r, r);
      } else if (k === 'arc') {
        const r = s.r0 + (s.r1 - s.r0) * g;
        m.position.set(s.x, s.y, s.z); m.rotation.set(0, s.yaw, s.tilt); m.scale.set(r * s.mirror, r, r);
      } else if (k === 'flare') {
        const r = (s.r0 + (s.r1 - s.r0) * g) * (1 + s.pulse * Math.sin(s.t * 47 + s.seed));
        m.position.set(s.x, s.y, s.z); m.quaternion.copy(cam.quaternion); m.scale.set(r, r, r);
        s.ex = s.x; s.ey = s.y; s.ez = s.z;
      } else if (k === 'rib') {
        this._updateRibbon(s, dt, env);
      }

      // continuous particle emission
      if (s.emitRate > 0 && env > 0.15) {
        s.emitAcc += dt * s.emitRate * this.qm;
        let guard = 0;
        while (s.emitAcc >= 1 && guard++ < 12) {
          s.emitAcc -= 1;
          const ox = s.emitAtEnd ? s.ex : s.x, oy = s.emitAtEnd ? s.ey : s.y, oz = s.emitAtEnd ? s.ez : s.z;
          randDir();
          const sp = s.emitSpeed * rand(0.4, 1);
          const hex = (s.emitHex2 && Math.random() < 0.5) ? s.emitHex2 : s.emitHex;
          this.add.spawn(ox + _dx * s.emitSpread, oy + _dy * s.emitSpread, oz + _dz * s.emitSpread,
            _dx * sp, _dy * sp + s.emitVy, _dz * sp, s.emitLife * rand(0.6, 1), s.emitSize * rand(0.7, 1.2), s.emitSize * 0.25,
            hex, s.emitShape, s.emitGrav, 2, s.emitStretch, 1);
        }
      }
    }
    this.add.update(dt);
    this.smoke.update(dt);
  }

  _rejag(s) {
    const n = s.points, J = s.jag;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), env = Math.sin(Math.PI * u);
      J[i * 3] = (Math.random() - 0.5) * 2 * s.jagAmt * env;
      J[i * 3 + 1] = (Math.random() - 0.5) * 2 * s.jagAmt * env;
      J[i * 3 + 2] = (Math.random() - 0.5) * 2 * s.jagAmt * env;
    }
    if (s.crackle > 0) {
      randDir();
      const r = s.crackle * rand(0.55, 1);
      s.cox = _dx * r; s.coy = _dy * r * 0.8; s.coz = _dz * r;
    }
  }

  _updateRibbon(s, dt, env) {
    const H = s.hist, n = s.points;
    if (s.ribMode === 1) {
      // BOLT: A (optionally following) -> B (fixed, target fighter, or crackle offset), jag re-randomised
      if (s.follow) { s.ax = s.x; s.ay = s.y; s.az = s.z; }
      if (s.target) { s.bx = s.target.x; s.by = s.target.y + 26; s.bz = s.target.z; }
      if (s.crackle > 0) { s.bx = s.ax + s.cox; s.by = s.ay + s.coy; s.bz = s.az + s.coz; }
      s.rejagT -= dt;
      if (s.rejagT <= 0) { s.rejagT = s.rejag; this._rejag(s); }
      const J = s.jag;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        H[i * 3] = s.ax + (s.bx - s.ax) * u + J[i * 3];
        H[i * 3 + 1] = s.ay + (s.by - s.ay) * u + J[i * 3 + 1];
        H[i * 3 + 2] = s.az + (s.bz - s.az) * u + J[i * 3 + 2];
      }
    } else {
      // TRAIL: shift history, push current follow point at head
      if (!s.histInit) { for (let i = 0; i < n; i++) { H[i * 3] = s.x; H[i * 3 + 1] = s.y; H[i * 3 + 2] = s.z; } s.histInit = true; }
      H.copyWithin(3, 0, (n - 1) * 3);
      H[0] = s.x; H[1] = s.y; H[2] = s.z;
    }
    // Build camera-facing strip (unused tail points collapse onto the last point)
    const pos = s.geo.attributes.position.array, cp = this._camPos;
    for (let i = 0; i < RIB_N; i++) {
      const ii = Math.min(i, n - 1);
      const i0 = Math.max(0, ii - 1), i1 = Math.min(n - 1, ii + 1);
      const px = H[ii * 3], py = H[ii * 3 + 1], pz = H[ii * 3 + 2];
      let tx = H[i0 * 3] - H[i1 * 3], ty = H[i0 * 3 + 1] - H[i1 * 3 + 1], tz = H[i0 * 3 + 2] - H[i1 * 3 + 2];
      const vx = cp.x - px, vy = cp.y - py, vz = cp.z - pz;
      let sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx;
      const sl = Math.hypot(sx, sy, sz);
      let w;
      if (i >= n) w = 0;
      else if (s.ribMode === 1) w = s.width * (0.55 + 0.45 * Math.sin(Math.PI * (ii / (n - 1)))) * (0.6 + Math.random() * 0.6);
      else w = s.width * Math.pow(1 - ii / (n - 1), 0.6);
      if (sl > 1e-5) { sx = sx / sl * w; sy = sy / sl * w; sz = sz / sl * w; } else { sx = 0; sy = 0; sz = 0; }
      const o = i * 6;
      pos[o] = px + sx; pos[o + 1] = py + sy; pos[o + 2] = pz + sz;
      pos[o + 3] = px - sx; pos[o + 4] = py - sy; pos[o + 5] = pz - sz;
    }
    s.geo.attributes.position.needsUpdate = true;
  }

  /** Auto-attach trails/orbs to any new projectile (no edits needed at every spawn site). */
  _attachProjectiles() {
    const g = this.game; if (!g || !g.projectiles) return;
    const arr = g.projectiles;
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      if (p._vfx) continue;
      p._vfx = true;
      this.projectileFx(p, arr);
    }
  }

  projectileFx(p, arr) {
    const kind = p.kind;
    const mkTrail = (hex, hex2, w, dur) => {
      const s = this.trail(p, 0, 0, 0, dur, hex, hex2, w);
      if (s) { s.refArr = arr; s.followYaw = false; }
      return s;
    };
    const mkFollow = (s, rate) => { if (!s) return s; this._follow(s, p, 0, 0, 0, null); s.refArr = arr; s.followYaw = false; s.dur = (p.life || 2) + 0.3; s.fadeOut = 0.12; return s; };
    if (kind === 'nova') {
      mkTrail('#a855f7', '#fdf4ff', 16, (p.life || 1.6) + 0.4);
      const o = mkFollow(this.sphere(p.x, p.y, p.z, 8, 22, 1, '#c084fc', '#fdf4ff', MODE.swirl, 1));
      if (o) { o.grow = 0.12; o.pulse = 0.08; o.spin = 9; }
      const f = mkFollow(this.flare(p.x, p.y, p.z, 30, 46, 1, '#a855f7', '#ffffff', 0.9));
      if (f) { f.emitRate = 60; f.emitHex = '#f472b6'; f.emitHex2 = '#c084fc'; f.emitSpeed = 90; f.emitLife = 0.35; f.emitSize = 6; f.emitSpread = 14; }
    } else if (kind === 'repulsorMissile' || kind === 'rocket') {
      mkTrail('#f97316', '#fde047', kind === 'rocket' ? 9 : 6, (p.life || 1.5) + 0.35);
      const f = mkFollow(this.flare(p.x, p.y, p.z, 12, 16, 1, '#fb923c', '#ffffff', 0.9));
      if (f) { f.emitRate = 40; f.emitHex = '#fb923c'; f.emitHex2 = '#fde047'; f.emitSpeed = 50; f.emitLife = 0.3; f.emitSize = 6; f.emitSpread = 3; }
    } else if (kind === 'batarang') {
      mkTrail('#fbbf24', '#fffbeb', 6, (p.life || 1.15) + 0.3);
      const f = mkFollow(this.flare(p.x, p.y, p.z, 18, 22, 1, '#f59e0b', '#ffffff', 0.85));
      if (f) { f.pulse = 0.15; f.mat.uniforms.uSeed.value = 0; }
    } else if (kind === 'shield') {
      mkTrail('#38bdf8', '#ffffff', 10, (p.life || 2) + 0.3);
    } else if (kind === 'iceOrb') {
      mkTrail('#67e8f9', '#ffffff', 7, (p.life || 2) + 0.3);
    } else if (kind === 'bomb') {
      const f = mkFollow(this.flare(p.x, p.y, p.z, 8, 12, 1, '#f97316', '#fde047', 0.9));
      if (f) { f.up = 14; f.emitRate = 30; f.emitHex = '#fde047'; f.emitShape = 1; f.emitStretch = 0.03; f.emitSpeed = 120; f.emitLife = 0.25; f.emitSize = 3; }
    } else if (kind === 'laser') {
      mkTrail('#ef4444', '#ffffff', 4, (p.life || 1) + 0.2);
    } else {
      mkTrail('#e2e8f0', '#ffffff', 4, (p.life || 1.5) + 0.2);
    }
  }

  /** End all effects tagged `tag` that follow `f` (fade out). */
  endFollow(f, tag) {
    if (!this.ready) return;
    for (const s of this.slots) if (s.active && s.follow === f && (!tag || s.tag === tag)) { s.follow = null; s.emitRate = 0; s.t = Math.max(s.t, s.dur - s.fadeOut); }
  }

  clear() {
    if (!this.ready) return;
    for (const s of this.slots) { s.active = false; s.mesh.visible = false; s.follow = null; s.attach = null; }
    this.add.clear(); this.smoke.clear();
    this.flashA = 0; this.slA = 0; this.ifFrames = 0; this.kickX = 0; this.kickY = 0;
    if (this.flashEl) this.flashEl.style.opacity = '0';
    if (this.speedEl) this.speedEl.style.opacity = '0';
    if (this.invertEl) this.invertEl.style.opacity = '0';
    const cvs = this.s3d?.renderer?.domElement; if (cvs && this._canvasFiltered) { cvs.style.filter = ''; this._canvasFiltered = false; }
  }

  // =====================================================================
  // HIT SPARKS (per weapon type)
  // =====================================================================
  /**
   * @param type 'fist'|'blade'|'blunt'|'electric'|'fire'|'ice'|'energy'|'metal'|'glass'
   */
  hitSpark(x, y, z, type = 'fist', heavy = false, dirX = 0, dirZ = 0, color = '#fde047') {
    if (!this._ensure()) return;
    this._quality();
    const H = heavy ? 1 : 0.62;
    const dl = Math.hypot(dirX, dirZ) || 1, nx = dirX / dl, nz = dirZ / dl;
    const dirBurst = (count, hex, speed, life, size, shape, stretch, grav) => {
      const n = this._n(count);
      for (let i = 0; i < n; i++) {
        randDir();
        const sp = speed * rand(0.4, 1);
        const bx = _dx * 0.7 + nx * 0.6, bz = _dz * 0.7 + nz * 0.6;
        this.add.spawn(x, y, z, bx * sp, _dy * sp * 0.8 + 40, bz * sp, life * rand(0.6, 1), size * rand(0.7, 1.2), size * 0.2, hex, shape, grav, 3, stretch, 1);
      }
    };
    switch (type) {
      case 'blade': {
        const yaw = Math.atan2(nx, nz) + Math.PI / 2;
        // crossing slash streaks across the target
        for (let k = 0; k < (heavy ? 2 : 1); k++) {
          const a = yaw + (k ? 0.9 : -0.35), sp = 900;
          this.add.spawn(x - Math.sin(a) * 26, y + (k ? -8 : 8), z - Math.cos(a) * 26, Math.sin(a) * sp, (k ? 220 : -220), Math.cos(a) * sp,
            0.12, 5 * H + 2, 1, '#ffffff', 1, 0, 6, 0.06, 1);
        }
        this.flare(x, y, z, 14, 34 * H + 8, 0.16, color, '#ffffff', 0.9);
        dirBurst(14 * H, '#e0f2fe', 420, 0.26, 4, 1, 0.035, 300);
        dirBurst(6 * H, color, 260, 0.3, 6, 0, 0, 0);
        break;
      }
      case 'blunt': {
        this.flare(x, y, z, 20, 56 * H + 10, 0.2, '#fb923c', '#fffbeb', 1);
        dirBurst(10 * H, '#fde68a', 380, 0.34, 5, 1, 0.03, 600);
        dirBurst(8 * H, '#a16207', 300, 0.55, 6, 3, 0, 900);
        this.add.spawn(x, y, z, 0, 0, 0, 0.22, 10, 70 * H + 10, color, 5, 0, 0, 0, 0.9);
        this.smokePuffRaw(x, y - 6, z, 5 * H, '#e7d6b8', 10, 80, 0.5, 0.55);
        break;
      }
      case 'electric': {
        this.flare(x, y, z, 16, 40 * H + 8, 0.18, '#38bdf8', '#ffffff', 1);
        const nb = heavy ? 4 : 2;
        for (let i = 0; i < nb; i++) { randDir(); const r = rand(26, 46); this.bolt(x, y, z, x + _dx * r, y + _dy * r * 0.7, z + _dz * r, 0.16, '#38bdf8', '#ffffff', 2.2, 7); }
        dirBurst(16 * H, '#bae6fd', 460, 0.24, 4, 1, 0.04, 0);
        break;
      }
      case 'fire': {
        this.flare(x, y, z, 18, 46 * H + 8, 0.2, '#f97316', '#fffbeb', 1);
        dirBurst(14 * H, '#fb923c', 260, 0.42, 9, 0, 0, -120);
        dirBurst(10 * H, '#fde047', 380, 0.3, 3.5, 1, 0.035, 200);
        this.smokePuffRaw(x, y + 6, z, 3 * H, '#57534e', 9, 50, 0.6, 0.5);
        break;
      }
      case 'ice': {
        this.flare(x, y, z, 16, 40 * H + 8, 0.2, '#67e8f9', '#ffffff', 1);
        dirBurst(14 * H, '#e0f2fe', 380, 0.45, 7, 3, 0.03, 500);
        dirBurst(8 * H, '#67e8f9', 200, 0.5, 8, 0, 0, 0);
        this.smokePuffRaw(x, y, z, 3 * H, '#e0f2fe', 9, 50, 0.5, 0.45);
        break;
      }
      case 'energy': {
        this.flare(x, y, z, 18, 50 * H + 8, 0.2, color, '#ffffff', 1);
        this.add.spawn(x, y, z, 0, 0, 0, 0.24, 8, 64 * H + 10, color, 5, 0, 0, 0, 1);
        dirBurst(16 * H, color, 420, 0.3, 4, 1, 0.04, 0);
        dirBurst(8 * H, '#ffffff', 220, 0.25, 6, 0, 0, 0);
        break;
      }
      case 'metal': {
        this.flare(x, y, z, 14, 36 * H + 8, 0.14, '#fbbf24', '#ffffff', 1);
        dirBurst(18 * H, '#fef3c7', 520, 0.32, 3.5, 1, 0.04, 900);
        break;
      }
      case 'glass': {
        this.flare(x, y, z, 12, 30, 0.14, '#bae6fd', '#ffffff', 0.9);
        dirBurst(16, '#e0f2fe', 360, 0.5, 5, 3, 0.02, 900);
        break;
      }
      default: { // fist / kick
        this.flare(x, y, z, 14, 40 * H + 6, 0.15, color, '#ffffff', 1);
        this.add.spawn(x, y, z, 0, 0, 0, 0.18, 6, 46 * H + 8, '#ffffff', 5, 0, 0, 0, heavy ? 0.9 : 0.6);
        dirBurst(12 * H, color, 360, 0.26, 4, 1, 0.035, 300);
        if (heavy) dirBurst(6, '#ffffff', 240, 0.2, 7, 2, 0, 0);
      }
    }
    if (heavy) this.ring(x, Math.max(2, y - 22), z, 8, 46, 0.3, color, '#ffffff', 0.7);
  }

  // =====================================================================
  // KO HOOK
  // =====================================================================
  koSlowMo(f, isRingOut = false, big = false) {
    if (!this._ensure() || !f) return;
    this._quality();
    const y = Math.max(12, f.y + 24);
    this.shake('ko');
    this.impactFrame(2, true);
    this.speedLines(big ? 0.9 : 0.5, big ? 0.7 : 0.5);
    this.flash(isRingOut ? '#fed7aa' : '#ffffff', big ? 0.5 : 0.32, big ? 0.35 : 0.22);
    const col = isRingOut ? '#f97316' : '#ef4444';
    this.flare(f.x, y, f.z, 30, big ? 170 : 120, 0.5, col, '#ffffff', 1);
    this.sphere(f.x, y, f.z, 10, big ? 170 : 120, 0.5, col, '#fff7ed', MODE.shock, 0.9);
    this.burst(f.x, y, f.z, 30, '#fde047', 520, 0.6, 5, 1, 200, 0.04);
    this.burst(f.x, y, f.z, 16, col, 300, 0.7, 10, 2, 0, 0);
    this.slowMo(big ? 0.5 : 0.18, big ? 0.25 : 0.5);
  }

  // =====================================================================
  // SKILLS
  // =====================================================================
  /** Called at the instant a skill is activated (startAttack 'special'). */
  skillStart(f, id) {
    if (!this._ensure() || !f) return;
    this._quality();
    const yaw = f.facing || 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
    const L = this.lite;
    switch (id) {
      case 'dragon': { // KAMEHAMEHA-style charge
        const o = this.sphere(f.x, f.y, f.z, 3, 16, 0.32, '#facc15', '#ffffff', MODE.swirl, 1);
        if (o) { this._follow(o, f, 20, 26, 0, 'special_dragon'); o.grow = 0.14; o.pulse = 0.12; o.spin = 12; o.fadeOut = 0.12; }
        const fl = this.flare(f.x, f.y, f.z, 10, 56, 0.3, '#38bdf8', '#ffffff', 1);
        if (fl) { this._follow(fl, f, 20, 26, 0, 'special_dragon'); fl.pulse = 0.15; }
        this.implode(f.x + fx * 20, f.y + 26, f.z + fz * 20, 26, '#7dd3fc', 70, 0.16, 5);
        this.implode(f.x + fx * 20, f.y + 26, f.z + fz * 20, 12, '#fde047', 50, 0.14, 6);
        if (!L) this.ring(f.x, f.y + 2, f.z, 10, 60, 0.35, '#38bdf8', '#fde047', 0.6);
        this.shake('light');
        break;
      }
      case 'chidori': {
        const hand = this.flare(f.x, f.y, f.z, 18, 30, 0.5, '#38bdf8', '#ffffff', 1);
        if (hand) {
          this._follow(hand, f, 16, 24, 7, 'special_chidori'); hand.pulse = 0.2;
          hand.emitRate = 90; hand.emitHex = '#7dd3fc'; hand.emitHex2 = '#ffffff'; hand.emitShape = 1; hand.emitStretch = 0.03;
          hand.emitSpeed = 220; hand.emitLife = 0.2; hand.emitSize = 3; hand.emitSpread = 6; hand.emitGrav = 200;
        }
        const nb = L ? 3 : 6;
        for (let i = 0; i < nb; i++) {
          const b = this.bolt(f.x, f.y, f.z, f.x, f.y, f.z, 0.5, '#38bdf8', '#ffffff', 2.0, 6);
          if (b) { this._follow(b, f, 16, 24, 7, 'special_chidori'); b.crackle = rand(22, 36); b.rejag = 0.04 + Math.random() * 0.03; b.points = 8; this._rejag(b); }
        }
        this.trail(f, 16, 24, 7, 0.6, '#38bdf8', '#ffffff', 7, 'special_chidori');
        this.ring(f.x, f.y + 2, f.z, 8, 70, 0.3, '#38bdf8', '#e0f2fe', 0.8);
        this.radial(f.x, f.y + 2, f.z, 12, '#bae6fd', 260, 0.3, 4, 1, 60, 0, 0.03);
        this.shake('light');
        break;
      }
      case 'rasengan': {
        const o = this.sphere(f.x, f.y, f.z, 4, 15, 0.8, '#06b6d4', '#e0f2fe', MODE.swirl, 1);
        if (o) { this._follow(o, f, 32, 26, 0, 'special_rasengan'); o.needFalse = 'rasenganDetonated'; o.grow = 0.12; o.spin = 16; o.pulse = 0.06; o.fadeOut = 0.08; }
        if (!L) {
          const sh = this.sphere(f.x, f.y, f.z, 6, 24, 0.8, '#22d3ee', '#ffffff', MODE.shock, 0.6);
          if (sh) { this._follow(sh, f, 32, 26, 0, 'special_rasengan'); sh.needFalse = 'rasenganDetonated'; sh.grow = 0.15; sh.spin = -10; sh.fadeOut = 0.08; }
        }
        const fl = this.flare(f.x, f.y, f.z, 20, 36, 0.8, '#67e8f9', '#ffffff', 0.7);
        if (fl) {
          this._follow(fl, f, 32, 26, 0, 'special_rasengan'); fl.needFalse = 'rasenganDetonated'; fl.fadeOut = 0.08;
          fl.emitRate = 70; fl.emitHex = '#a5f3fc'; fl.emitShape = 1; fl.emitStretch = 0.025; fl.emitSpeed = 140; fl.emitLife = 0.22; fl.emitSize = 3; fl.emitSpread = 14;
        }
        this.implode(f.x + fx * 32, f.y + 26, f.z + fz * 32, 18, '#67e8f9', 46, 0.14, 4);
        break;
      }
      case 'bunshin': {
        this.smokePuff(f.x, f.y + 18, f.z, 1.35);
        break;
      }
      case 'blaze': { // FIRE BLAZE: inferno cyclone
        const c = this.column('cone', f.x, f.y, f.z, 16, 64, 30, 100, 0.66, '#ff5722', '#fde047', MODE.fire, 1);
        if (c) { this._follow(c, f, 0, -4, 0, null); c.followYaw = false; c.spin = 9; }
        if (!L) {
          const w = this.column('cone', f.x, f.y, f.z, 24, 82, 40, 120, 0.6, '#f97316', '#fef08a', MODE.tornado, 0.8);
          if (w) { this._follow(w, f, 0, -6, 0, null); w.followYaw = false; w.spin = 12; }
        }
        const n = this._n(40);
        for (let i = 0; i < n; i++) {
          const hex = i % 3 === 0 ? '#fde047' : (i % 3 === 1 ? '#fb923c' : '#ff5722');
          const idx = this.add.spawn(f.x, f.y + rand(0, 20), f.z, 0, rand(90, 220), 0, rand(0.45, 0.75), rand(9, 15), 3, hex, 0, 0, 0.4, 0, 1);
          this.add.setOrbit(idx, f.x, f.z, rand(10, 30), Math.random() * TAU, rand(7, 11), rand(80, 140));
        }
        this.burst(f.x, f.y + 20, f.z, 14, '#fde047', 320, 0.4, 3, 1, 300, 0.035);
        this.flare(f.x, f.y + 22, f.z, 20, 70, 0.3, '#f97316', '#fffbeb', 0.9);
        this.shake('medium');
        break;
      }
      case 'frost': {
        this.ring(f.x, f.y + 2, f.z, 10, 110, 0.55, '#67e8f9', '#ffffff', 0.9);
        this.radial(f.x, f.y + 6, f.z, 14, '#cffafe', 160, 0.8, 14, 0, 10, 0, 0, 10, true, 0.45);
        this.burst(f.x, f.y + 24, f.z, 16, '#e0f2fe', 140, 0.6, 4, 2, -20, 0);
        this.flare(f.x, f.y + 24, f.z, 20, 60, 0.3, '#67e8f9', '#ffffff', 0.9);
        break;
      }
      case 'katana': {
        this.trail(f, 24, 28, 8, 0.5, '#38bdf8', '#ffffff', 8, 'special_katana');
        this.trail(f, 0, 14, 0, 0.45, '#0ea5e9', '#e0f2fe', 12, 'special_katana');
        // speed streaks behind
        const n = this._n(14);
        for (let i = 0; i < n; i++) {
          this.add.spawn(f.x + rand(-14, 14), f.y + rand(6, 46), f.z + rand(-14, 14), -fx * rand(500, 900), 0, -fz * rand(500, 900), rand(0.12, 0.22), 3, 1, '#e0f2fe', 1, 0, 4, 0.05, 0.9);
        }
        this.flare(f.x + fx * 10, f.y + 26, f.z + fz * 10, 10, 50, 0.18, '#38bdf8', '#ffffff', 1);
        break;
      }
      case 'heatvision': {
        const arcW = f.accessory?.sweepArc || 0.85, len = f.accessory?.beamLength || 330;
        for (const sd of [-4, 4]) {
          const b = this.beam(f.x, f.y, f.z, yaw, len, 2.6, 0.62, '#f43f5e', '#fff1f2', 1);
          if (b) { this._follow(b, f, 6, 44, sd, 'special_heatvision'); b.sweepArc = arcW; b.delay = 0.08; b.grow = 0.06; b.pulse = 0.15; }
          if (!L) {
            const g = this.beam(f.x, f.y, f.z, yaw, len, 7, 0.62, '#e11d48', '#fb7185', 0.5);
            if (g) { this._follow(g, f, 6, 44, sd, 'special_heatvision'); g.sweepArc = arcW; g.delay = 0.08; g.grow = 0.06; }
          }
          const eye = this.flare(f.x, f.y, f.z, 6, 16, 0.66, '#f43f5e', '#ffffff', 1);
          if (eye) { this._follow(eye, f, 8, 44, sd, 'special_heatvision'); eye.pulse = 0.25; }
          if (b && sd > 0) {
            const end = this.flare(f.x, f.y, f.z, 14, 34, 0.62, '#fb7185', '#fff7ed', 1);
            if (end) {
              end.attach = b; end.delay = 0.08; end.pulse = 0.2;
              end.emitRate = 70; end.emitHex = '#fb923c'; end.emitHex2 = '#fde047'; end.emitShape = 1; end.emitStretch = 0.03;
              end.emitSpeed = 240; end.emitLife = 0.3; end.emitSize = 3.5; end.emitGrav = 500; end.emitVy = 120; end.emitSpread = 4;
            }
          }
        }
        break;
      }
      case 'repulsor': {
        const p = this.flare(f.x, f.y, f.z, 8, 40, 0.3, '#38bdf8', '#ffffff', 1);
        if (p) { this._follow(p, f, 22, 30, 0, 'special_repulsor'); p.pulse = 0.15; p.grow = 0.14; }
        const r = this.ring(f.x, f.y, f.z, 4, 26, 0.28, '#38bdf8', '#ffffff', 0.9, true, yaw);
        if (r) this._follow(r, f, 24, 30, 0, 'special_repulsor');
        this.implode(f.x + fx * 22, f.y + 30, f.z + fz * 22, 16, '#bae6fd', 50, 0.13, 4);
        break;
      }
      case 'batarang': {
        this.flare(f.x + fx * 18, f.y + 28, f.z + fz * 18, 10, 34, 0.16, '#fbbf24', '#ffffff', 0.9);
        this.smokePuffRaw(f.x, f.y + 20, f.z, 4, '#1f2937', 9, 60, 0.45, 0.5);
        break;
      }
      case 'scythe': {
        const fl = this.flare(f.x, f.y, f.z, 16, 34, 0.45, '#0891b2', '#a5f3fc', 0.8);
        if (fl) {
          this._follow(fl, f, 30, 30, 10, 'special_scythe');
          fl.emitRate = 40; fl.emitHex = '#22d3ee'; fl.emitHex2 = '#0e7490'; fl.emitSpeed = 50; fl.emitLife = 0.5; fl.emitSize = 9; fl.emitVy = 60; fl.emitSpread = 12;
        }
        this.smokePuffRaw(f.x, f.y + 20, f.z, 6, '#164e63', 10, 70, 0.6, 0.55);
        break;
      }
      case 'wings': case 'recovery': {
        const isW = id === 'wings';
        const c1 = isW ? '#34d399' : '#fde047', c2 = isW ? '#ecfdf5' : '#fffbeb';
        this.trail(f, -6, 38, 13, 0.62, c1, c2, isW ? 10 : 8, null);
        this.trail(f, -6, 38, -13, 0.62, c1, c2, isW ? 10 : 8, null);
        if (isW) {
          const t = this.column('cone', f.x, f.y, f.z, 26, 78, 50, 115, 0.58, '#10b981', '#d1fae5', MODE.tornado, 0.85);
          if (t) { this._follow(t, f, 0, -12, 0, null); t.followYaw = false; t.spin = 13; }
          const n = this._n(14);
          for (let i = 0; i < n; i++) { randDir(); this.add.spawn(f.x + _dx * 20, f.y + 30 + _dy * 14, f.z + _dz * 20, _dx * 90, rand(20, 120), _dz * 90, rand(0.6, 1.0), 7, 4, '#a7f3d0', 3, 60, 1.5, 0, 0.9); }
        }
        this.ring(f.x, f.y + 2, f.z, 8, isW ? 90 : 70, 0.35, c1, c2, 0.8);
        break;
      }
      case 'boots': {
        for (const sd of [-6, 6]) {
          this.trail(f, 4, 8, sd, 0.6, '#f59e0b', '#fde047', 7, 'special_boots');
          const ff = this.flare(f.x, f.y, f.z, 8, 14, 0.56, '#f97316', '#fffbeb', 0.8);
          if (ff) {
            this._follow(ff, f, 4, 8, sd, 'special_boots');
            ff.emitRate = 45; ff.emitHex = '#fb923c'; ff.emitHex2 = '#fde047'; ff.emitSpeed = 60; ff.emitLife = 0.3; ff.emitSize = 7; ff.emitVy = 50; ff.emitSpread = 3;
          }
        }
        this.ring(f.x, f.y + 2, f.z, 8, 60, 0.26, '#f59e0b', '#fde047', 0.8);
        break;
      }
      case 'giant': { // GIANT GROWTH: golden aura + rising rings
        const a = this.sphere(f.x, f.y, f.z, 26, 66, 0.55, '#f59e0b', '#fde047', MODE.shock, 0.85);
        if (a) { this._follow(a, f, 0, 28, 0, null); a.followYaw = false; }
        for (let i = 0; i < 2; i++) {
          const r = this.ring(f.x, f.y + 2, f.z, 30, 56, 0.45, '#fbbf24', '#ffffff', 0.7);
          if (r) { r.vy = 150 + i * 70; r.delay = i * 0.08; }
        }
        this.burst(f.x, f.y + 20, f.z, 18, '#fde047', 160, 0.55, 5, 2, -160, 0, 14);
        this.radial(f.x, f.y + 4, f.z, 10, '#d6b48a', 140, 0.6, 12, 0, 20, 0, 0, 8, true, 0.55);
        this.shake('medium');
        break;
      }
      case 'shadow': { // arrival (main calls shadowBlink at departure)
        this.smokePuffRaw(f.x, f.y + 18, f.z, 10, '#1e1b4b', 12, 90, 0.5, 0.7);
        this.burst(f.x, f.y + 22, f.z, 14, '#a78bfa', 220, 0.35, 6, 0, 0, 0);
        this.flare(f.x, f.y + 24, f.z, 20, 62, 0.22, '#7c3aed', '#f5f3ff', 1);
        this.ring(f.x, f.y + 2, f.z, 8, 56, 0.3, '#8b5cf6', '#e9d5ff', 0.8);
        break;
      }
      case 'cannon': {
        const fl = this.flare(f.x, f.y, f.z, 8, 36, 0.3, '#a855f7', '#ffffff', 1);
        if (fl) { this._follow(fl, f, 28, 30, 0, 'special_cannon'); fl.grow = 0.1; fl.pulse = 0.2; }
        this.implode(f.x + fx * 28, f.y + 30, f.z + fz * 28, 18, '#f0abfc', 60, 0.1, 4);
        break;
      }
      default: break;
    }
  }

  /** Called at the active frame of a skill (runAttackHitCheck3D for 'special_<id>'). */
  skillRelease(f, id) {
    if (!this._ensure() || !f) return;
    this._quality();
    const yaw = f.facing || 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
    const L = this.lite;
    switch (id) {
      case 'dragon': { // KAMEHAMEHA RELEASE: thick noise beam + glow + flares + travelling rings
        const len = 340;
        const core = this.beam(f.x, f.y, f.z, yaw, len, 14, 0.5, '#facc15', '#fffbe6', 1);
        if (core) this._follow(core, f, 20, 26, 0, 'special_dragon');
        if (!L) {
          const glow = this.beam(f.x, f.y, f.z, yaw, len, 28, 0.5, '#0ea5e9', '#facc15', 0.5);
          if (glow) { this._follow(glow, f, 20, 26, 0, 'special_dragon'); glow.pulse = 0.12; }
        }
        const org = this.flare(f.x, f.y, f.z, 30, 70, 0.5, '#facc15', '#ffffff', 1);
        if (org) { this._follow(org, f, 20, 26, 0, 'special_dragon'); org.pulse = 0.12; }
        if (core) {
          const end = this.flare(f.x, f.y, f.z, 40, 80, 0.5, '#38bdf8', '#ffffff', 1);
          if (end) {
            end.attach = core; end.pulse = 0.18;
            end.emitRate = 120; end.emitHex = '#fde047'; end.emitHex2 = '#7dd3fc'; end.emitShape = 1; end.emitStretch = 0.035;
            end.emitSpeed = 380; end.emitLife = 0.3; end.emitSize = 4; end.emitSpread = 10;
          }
        }
        const nR = L ? 2 : 4;
        for (let i = 0; i < nR; i++) {
          const r = this.ring(f.x + fx * 26, f.y + 26, f.z + fz * 26, 12, 40, 0.34, '#fde047', '#ffffff', 0.8, true, yaw);
          if (r) { r.vx = fx * 900; r.vz = fz * 900; r.delay = i * 0.07; r.dur += r.delay; }
        }
        const n = this._n(24);
        for (let i = 0; i < n; i++) {
          const d = rand(20, len), sp = rand(120, 260);
          randDir();
          this.add.spawn(f.x + fx * d, f.y + 26 + _dy * 8, f.z + fz * d, _dx * sp, _dy * sp, _dz * sp, rand(0.2, 0.45), rand(4, 8), 1, i & 1 ? '#fde047' : '#7dd3fc', 0, 0, 2, 0, 1);
        }
        this.ring(f.x, f.y + 2, f.z, 10, 80, 0.4, '#facc15', '#ffffff', 0.7);
        this.flash('#fef9c3', 0.28, 0.25);
        this.shake('heavy', -fx, -fz);
        break;
      }
      case 'katana': { // KATANA SLASH ARCS
        const y = f.y + 26;
        this.arc(f.x, y, f.z, yaw, 76, 0.22, 0.26, '#38bdf8', '#ffffff', 1, 1);
        const a2 = this.arc(f.x, y + 4, f.z, yaw, 66, -0.55, 0.26, '#0ea5e9', '#e0f2fe', -1, 0.9);
        if (a2) { a2.delay = 0.05; a2.dur += 0.05; }
        // flash-cut line along dash path
        this.add.spawn(f.x - fx * 60, y, f.z - fz * 60, fx * 1600, 0, fz * 1600, 0.14, 3, 1, '#ffffff', 1, 0, 10, 0.08, 1);
        this.burst(f.x + fx * 30, y, f.z + fz * 30, 18, '#bae6fd', 380, 0.3, 4, 1, 300, 0.035);
        this.flash('#e0f2fe', 0.18, 0.14);
        this.shake('medium');
        break;
      }
      case 'shadow': {
        const y = f.y + 26;
        this.arc(f.x, y, f.z, yaw, 60, -0.7, 0.22, '#7c3aed', '#f5f3ff', 1, 1);
        const a2 = this.arc(f.x, y, f.z, yaw, 60, 0.7, 0.22, '#a78bfa', '#ffffff', -1, 1);
        if (a2) { a2.delay = 0.04; a2.dur += 0.04; }
        this.smokePuffRaw(f.x + fx * 28, y, f.z + fz * 28, 5, '#312e81', 10, 70, 0.4, 0.6);
        this.shake('medium');
        break;
      }
      case 'scythe': { // SCYTHE CRESCENT
        const reach = f.accessory?.reach || 195, y = f.y + 26;
        this.arc(f.x, y, f.z, yaw, reach * 0.62, 0.12, 0.36, '#0e7490', '#a5f3fc', 1, 1);
        if (!L) {
          const a2 = this.arc(f.x, y - 4, f.z, yaw, reach * 0.48, 0.18, 0.36, '#22d3ee', '#ecfeff', 1, 0.6);
          if (a2) { a2.delay = 0.03; a2.dur += 0.03; }
        }
        const n = this._n(22);
        for (let i = 0; i < n; i++) {
          const th = yaw + (i / n - 0.5) * Math.PI * 1.2, r = reach * rand(0.45, 0.62);
          this.add.spawn(f.x + Math.sin(th) * r, y + rand(-10, 10), f.z + Math.cos(th) * r, Math.sin(th) * 40, rand(40, 110), Math.cos(th) * 40,
            rand(0.4, 0.7), rand(8, 13), 3, i & 1 ? '#22d3ee' : '#0891b2', 0, 0, 1, 0, 0.9);
        }
        this.smokePuffRaw(f.x + fx * reach * 0.5, y, f.z + fz * reach * 0.5, 6, '#083344', 12, 80, 0.6, 0.5);
        this.shake('medium');
        break;
      }
      case 'blaze': {
        this.ring(f.x, f.y + 2, f.z, 14, 100, 0.42, '#ff5722', '#fde047', 1);
        this.radial(f.x, f.y + 8, f.z, 20, '#fb923c', 340, 0.42, 10, 0, 60, 0, 0, 10);
        this.radial(f.x, f.y + 4, f.z, 8, '#44403c', 150, 0.7, 12, 0, 30, 0, 0, 20, true, 0.45);
        this.shake('heavy');
        break;
      }
      case 'frost': { // FROST SHARDS
        this.sphere(f.x, f.y + 20, f.z, 10, 110, 0.4, '#67e8f9', '#ffffff', MODE.shock, 0.85);
        this.radial(f.x, f.y + 22, f.z, 20, '#e0f2fe', 420, 0.4, 8, 3, 30, 0, 0.05, 10);
        const n = this._n(14);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + rand(0, 0.3), r = rand(36, 104);
          this.add.spawn(f.x + Math.cos(a) * r, f.y - 4, f.z + Math.sin(a) * r, 0, rand(70, 130), 0, rand(0.55, 0.8), rand(10, 16), 6, i & 1 ? '#a5f3fc' : '#ffffff', 3, 120, 0, 0.25, 1);
        }
        this.flash('#cffafe', 0.2, 0.2);
        this.shake('heavy');
        break;
      }
      case 'giant': { // GIANT GROWTH SHOCKWAVE (slam impact)
        const gx = f.x + fx * 24, gz = f.z + fz * 24, gy = Math.max(f.y, 0) + 2;
        this.ring(gx, gy, gz, 20, 170, 0.55, '#f59e0b', '#fff7ed', 1);
        const r2 = this.ring(gx, gy + 1, gz, 10, 120, 0.45, '#fde047', '#ffffff', 0.8);
        if (r2) { r2.delay = 0.07; r2.dur += 0.07; }
        if (!L) this.sphere(gx, gy, gz, 10, 130, 0.45, '#f59e0b', '#fde68a', MODE.shock, 0.8);
        this.radial(gx, gy + 6, gz, 22, '#d6b48a', 260, 0.8, 16, 0, 40, 0, 0, 20, true, 0.6);
        const n = this._n(16);
        for (let i = 0; i < n; i++) {
          randDir();
          this.add.spawn(gx + _dx * 20, gy + 4, gz + _dz * 20, _dx * rand(120, 260), rand(250, 460), _dz * rand(120, 260), rand(0.6, 0.9), rand(6, 10), 5, i & 1 ? '#a16207' : '#78350f', 3, 1100, 0.4, 0, 1);
        }
        this.flare(gx, gy + 20, gz, 30, 110, 0.3, '#f59e0b', '#ffffff', 1);
        this.impactFrame(2);
        this.shake('ko');
        break;
      }
      case 'cannon': { // CANNON muzzle blast + recoil
        const mx = f.x + fx * 30, my = f.y + 30, mz = f.z + fz * 30;
        this.flare(mx, my, mz, 30, 80, 0.22, '#a855f7', '#ffffff', 1);
        this.ring(mx, my, mz, 10, 46, 0.26, '#f472b6', '#ffffff', 0.9, true, yaw);
        this.burst(mx, my, mz, 14, '#f0abfc', 380, 0.25, 4, 1, 0, 0.035);
        this.smokePuffRaw(mx, my, mz, 5, '#4c1d95', 10, 70, 0.45, 0.45);
        this.shake('medium', -fx, -fz);
        break;
      }
      case 'repulsor': { // REPULSOR blast ring + uni-beam
        const len = f.accessory?.beamLength || 320;
        const b = this.beam(f.x, f.y, f.z, yaw, len, 11, 0.38, '#38bdf8', '#ffffff', 1);
        if (b) this._follow(b, f, 22, 30, 0, 'special_repulsor');
        if (!L) {
          const g = this.beam(f.x, f.y, f.z, yaw, len, 22, 0.38, '#0284c7', '#7dd3fc', 0.5);
          if (g) this._follow(g, f, 22, 30, 0, 'special_repulsor');
        }
        const m = this.flare(f.x + fx * 22, f.y + 30, f.z + fz * 22, 30, 72, 0.3, '#38bdf8', '#ffffff', 1);
        if (m) this._follow(m, f, 22, 30, 0, null);
        for (let i = 0; i < (L ? 2 : 4); i++) {
          const r = this.ring(f.x + fx * 24, f.y + 30, f.z + fz * 24, 14, 32, 0.3, '#7dd3fc', '#ffffff', 0.9, true, yaw);
          if (r) { r.vx = fx * 950; r.vz = fz * 950; r.delay = i * 0.05; r.dur += r.delay; }
        }
        if (b) {
          const end = this.flare(f.x, f.y, f.z, 24, 50, 0.38, '#38bdf8', '#ffffff', 1);
          if (end) { end.attach = b; end.emitRate = 80; end.emitHex = '#bae6fd'; end.emitShape = 1; end.emitStretch = 0.03; end.emitSpeed = 300; end.emitLife = 0.25; end.emitSize = 3.5; }
        }
        this.flash('#e0f2fe', 0.2, 0.18);
        this.shake('heavy', -fx, -fz);
        break;
      }
      case 'batarang': {
        this.ring(f.x + fx * 20, f.y + 28, f.z + fz * 20, 6, 30, 0.22, '#fbbf24', '#ffffff', 0.8, true, yaw);
        break;
      }
      case 'wings': {
        this.ring(f.x, f.y + 20, f.z, 14, 92, 0.38, '#34d399', '#ecfdf5', 0.9);
        this.flare(f.x, f.y + 24, f.z, 24, 70, 0.25, '#34d399', '#ffffff', 0.9);
        this.radial(f.x, f.y + 24, f.z, 16, '#a7f3d0', 300, 0.35, 4, 1, 120, 0, 0.03);
        this.shake('medium');
        break;
      }
      default: break;
    }
  }

  // ---------- skill-specific impact helpers ----------
  /** Shadow-clone smoke puff (bunshin spawn/pop, also generic poof). */
  smokePuff(x, y, z, scale = 1) {
    if (!this._ensure()) return;
    this._quality();
    this.smokePuffRaw(x, y, z, 16 * scale, '#f8fafc', 14 * scale, 150 * scale, 0.7, 0.85);
    this.smokePuffRaw(x, y, z, 6 * scale, '#fde68a', 11 * scale, 110 * scale, 0.55, 0.6);
    this.radial(x, y - 14, z, 10 * scale, '#e2e8f0', 170 * scale, 0.6, 12 * scale, 0, 10, 0, 0, 6, true, 0.6);
    this.burst(x, y, z, 8 * scale, '#fef08a', 220, 0.3, 7, 2, 0, 0);
    this.flare(x, y, z, 16, 46 * scale, 0.2, '#fde047', '#ffffff', 0.7);
  }

  shadowBlink(x, y, z) {
    if (!this._ensure()) return;
    this._quality();
    this.smokePuffRaw(x, y + 18, z, 10, '#1e1b4b', 12, 90, 0.55, 0.7);
    this.burst(x, y + 22, z, 10, '#8b5cf6', 160, 0.35, 6, 0, 0, 0);
  }

  chidoriHit(f, target) {
    if (!this._ensure() || !f || !target) return;
    const yaw = f.facing || 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (let i = 0; i < (this.lite ? 1 : 3); i++) {
      const b = this.bolt(f.x + fx * 16, f.y + 24, f.z + fz * 16, target.x, target.y + 26, target.z, 0.26, '#38bdf8', '#ffffff', 3.2 - i * 0.6, 14);
      if (b) { b.target = target; }
    }
    this.flare(target.x, target.y + 26, target.z, 30, 80, 0.25, '#38bdf8', '#ffffff', 1);
    this.flash('#bae6fd', 0.22, 0.16);
    this.impactFrame(1);
  }

  rasenganBurst(f, x, y, z) {
    if (!this._ensure()) return;
    this._quality();
    this.endFollow(f, null);
    const core = this.sphere(x, y, z, 14, 92, 0.5, '#06b6d4', '#ffffff', MODE.swirl, 1);
    if (core) core.spin = 18;
    if (!this.lite) this.sphere(x, y, z, 20, 125, 0.45, '#22d3ee', '#e0f2fe', MODE.shock, 0.8);
    this.ring(x, Math.max(2, y - 22), z, 20, 135, 0.5, '#06b6d4', '#ffffff', 0.9);
    this.flare(x, y, z, 40, 120, 0.3, '#67e8f9', '#ffffff', 1);
    const n = this._n(40);
    for (let i = 0; i < n; i++) {
      const idx = this.add.spawn(x, y + rand(-14, 14), z, 0, rand(-30, 60), 0, rand(0.35, 0.6), rand(4, 7), 2, i & 1 ? '#a5f3fc' : '#ffffff', 0, 0, 0, 0, 1);
      this.add.setOrbit(idx, x, z, rand(8, 20), Math.random() * TAU, rand(10, 16), rand(160, 280));
    }
    this.impactFrame(2);
    this.flash('#cffafe', 0.3, 0.2);
    this.shake('heavy');
  }

  rasenganVortexTick(x, y, z, rad, isFinal) {
    if (!this._ensure()) return;
    if (isFinal) {
      this.ring(x, y, z, 20, rad * 1.25, 0.4, '#38bdf8', '#ffffff', 1, true, Math.random() * TAU);
      this.flare(x, y, z, 30, 100, 0.25, '#38bdf8', '#ffffff', 1);
      this.shake('heavy');
    } else {
      const r = this.ring(x, y, z, rad * 0.9, rad * 0.3, 0.16, '#67e8f9', '#ffffff', 0.8);
      if (r) r.grow = 0.16;
    }
  }

  bootsStep(f, step, isFinisher) {
    if (!this._ensure() || !f) return;
    this._quality();
    const yaw = f.facing || 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
    const hx = f.x + fx * 34, hy = f.y + 22, hz = f.z + fz * 34;
    const col = step % 2 === 0 ? '#f59e0b' : '#fb923c';
    if (!isFinisher) {
      this.arc(f.x, f.y + 14 + step * 4, f.z, yaw, 44, step % 2 ? 0.5 : -0.5, 0.16, col, '#fffbeb', step % 2 ? -1 : 1, 0.9);
      this.flare(hx, hy, hz, 12, 36, 0.14, col, '#ffffff', 0.9);
      this.burst(hx, hy, hz, 8, '#fde047', 300, 0.22, 3, 1, 200, 0.03);
    } else {
      const c = this.column('col', hx, f.y, hz, 10, 28, 30, 130, 0.42, '#f97316', '#fde047', MODE.fire, 1);
      if (c) c.spin = 10;
      this.flare(hx, hy + 10, hz, 30, 90, 0.26, '#f59e0b', '#ffffff', 1);
      this.ring(hx, f.y + 2, hz, 10, 80, 0.35, '#f59e0b', '#fde047', 0.9);
      this.burst(hx, hy, hz, 20, '#fb923c', 360, 0.4, 5, 1, 300, 0.035, 2, 160);
      this.shake('heavy');
    }
  }

  /** Cannon blast / explosion (nova, rockets, bombs, ice orbs). */
  cannonBlast(x, y, z, hex = '#f97316', rad = 100, kind = 'rocket') {
    if (!this._ensure()) return;
    this._quality();
    const isNova = kind === 'nova', isIce = kind === 'iceOrb', mini = kind === 'repulsorMissile';
    const c2 = isNova ? '#fdf4ff' : (isIce ? '#ffffff' : '#fde047');
    const sc = mini ? 0.6 : 1;
    this.sphere(x, y, z, 8, rad * 0.62 * sc, 0.42, hex, c2, isIce ? MODE.shock : MODE.fire, 1);
    if (!this.lite) this.sphere(x, y, z, 10, rad * 1.05 * sc, 0.4, hex, '#ffffff', MODE.shock, 0.7);
    this.ring(x, Math.max(2, y - 18), z, 10, rad * 1.1 * sc, 0.45, hex, c2, 0.85);
    this.flare(x, y, z, 30 * sc, 120 * sc, 0.28, hex, '#ffffff', 1);
    this.burst(x, y, z, 22 * sc, c2, 520, 0.4, 4, 1, 400, 0.035);
    if (isIce) this.burst(x, y, z, 16, '#e0f2fe', 380, 0.5, 8, 3, 600, 0.03);
    else this.burst(x, y, z, 12 * sc, hex, 260, 0.5, 9, 0, -80, 0);
    this.smokePuffRaw(x, y, z, 8 * sc, isNova ? '#3b0764' : (isIce ? '#e0f2fe' : '#292524'), 14 * sc, 120, 0.8, 0.55);
    if (!mini) { this.impactFrame(1); this.flash(isNova ? '#f5d0fe' : '#fed7aa', 0.22, 0.2); }
    this.shake(mini ? 'medium' : 'heavy');
  }

  // =====================================================================
  // AMP OVERDRIVE AWAKENING (radial golden-cyan dome + rising pillars + aura)
  // =====================================================================
  ampOverdriveBurst(f) {
    if (!this._ensure() || !f) return;
    this._quality();
    const L = this.lite;
    const x = f.x, y = f.y + 24, z = f.z, gy = Math.max(2, f.y + 2);

    // 1. Radial golden-cyan shockwave dome (dual layered Fresnel shells)
    this.sphere(x, y, z, 16, 158, 0.56, '#fbbf24', '#fef9c3', MODE.shock, 1.0);
    if (!L) {
      const sd2 = this.sphere(x, y, z, 12, 138, 0.48, '#22d3ee', '#ffffff', MODE.shock, 0.88);
      if (sd2) { sd2.delay = 0.04; sd2.dur += 0.04; }
    }

    // 2. Expanding golden & cyan ground shockwave rings
    this.ring(x, gy, z, 16, 168, 0.52, '#fbbf24', '#ffffff', 1.0);
    const r2 = this.ring(x, gy + 2, z, 12, 144, 0.46, '#22d3ee', '#e0f2fe', 0.9);
    if (r2) { r2.delay = 0.06; r2.dur += 0.06; }

    // 3. Rising flame & lightning energy pillars around the fighter
    const coreCol = this.column('cone', x, gy, z, 18, 46, 32, 178, 0.62, '#f59e0b', '#fef08a', MODE.fire, 0.95);
    if (coreCol) { this._follow(coreCol, f, 0, -2, 0, null); coreCol.followYaw = false; coreCol.spin = 11; }

    const nPillars = L ? 2 : 4;
    for (let i = 0; i < nPillars; i++) {
      const a = (i / nPillars) * TAU + Math.PI * 0.25;
      const pr = 42;
      const px = x + Math.cos(a) * pr, pz = z + Math.sin(a) * pr;
      const isCyan = (i & 1) === 1;
      const col = this.column(
        'col', px, gy, pz,
        6, 16, 24, 150 + (i % 2) * 24, 0.52,
        isCyan ? '#06b6d4' : '#f59e0b',
        isCyan ? '#e0f2fe' : '#fef08a',
        isCyan ? MODE.tornado : MODE.fire,
        0.92
      );
      if (col) { col.delay = i * 0.025; col.dur += col.delay; col.spin = isCyan ? -12 : 12; }
    }

    // 4. Vertical jagged lightning bolts cracking skyward
    const nBolts = L ? 2 : 5;
    for (let i = 0; i < nBolts; i++) {
      const a = (i / nBolts) * TAU + rand(-0.2, 0.2);
      const r = rand(24, 62), h = rand(130, 185);
      const bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r;
      const isCyan = (i & 1) === 0;
      const b = this.bolt(bx, gy, bz, bx + rand(-18, 18), gy + h, bz + rand(-18, 18), 0.36, isCyan ? '#22d3ee' : '#fbbf24', '#ffffff', 3.0, 13);
      if (b) { b.delay = i * 0.02; b.dur += b.delay; }
    }

    // 5. Center starburst flare + high-speed golden-cyan sparks + rising spiral wisps
    this.flare(x, y + 6, z, 36, 142, 0.36, '#fbbf24', '#ffffff', 1.0);
    this.burst(x, y, z, 26, '#fde047', 460, 0.48, 5, 1, 140, 0.04, 8, 120);
    this.radial(x, gy + 6, z, 20, '#22d3ee', 430, 0.46, 5.5, 1, 110, 0, 0.035, 14);
    const nOrbit = this._n(24);
    for (let i = 0; i < nOrbit; i++) {
      const hex = i % 3 === 0 ? '#22d3ee' : (i % 3 === 1 ? '#fde047' : '#fbbf24');
      const idx = this.add.spawn(x, gy + rand(4, 24), z, 0, rand(110, 240), 0, rand(0.45, 0.72), rand(6, 11), 2, hex, i & 1 ? 2 : 0, 0, 0.5, 0, 1);
      this.add.setOrbit(idx, x, z, rand(14, 34), Math.random() * TAU, rand(8, 13), rand(40, 95));
    }

    // 6. Impact frame + golden screen flash + anime speed lines + heavy shake
    this.impactFrame(2, true);
    this.flash('#fef08a', 0.44, 0.28);
    this.speedLines(0.46, 0.54);
    this.shake('heavy');
  }

  /** Continuous golden-cyan energy aura particles on an Overdrive fighter (zero alloc per frame). */
  ampOverdriveAura(f, dt) {
    if (!this._ensure() || !f || f.eliminated || f.state === 'dead') return;
    this._quality();
    const rate = this.lite ? 12 : 28;
    f._ampAuraAcc = (f._ampAuraAcc || 0) + dt * rate;
    let guard = 0;
    while (f._ampAuraAcc >= 1 && guard++ < 5) {
      f._ampAuraAcc -= 1;
      const a = Math.random() * TAU;
      const rad = rand(11, 26);
      const isCyan = Math.random() < 0.38;
      const hex = isCyan ? (Math.random() < 0.5 ? '#22d3ee' : '#7dd3fc') : (Math.random() < 0.5 ? '#fbbf24' : '#fde047');
      const shape = isCyan ? 1 : (Math.random() < 0.35 ? 2 : 0);
      const stretch = shape === 1 ? 0.025 : 0;
      const idx = this.add.spawn(
        f.x + Math.cos(a) * rad, f.y + rand(4, 34), f.z + Math.sin(a) * rad,
        rand(-22, 22), rand(85, 165), rand(-22, 22),
        rand(0.28, 0.48), rand(4.5, 8.5), 1.8, hex, shape, -45, 1.0, stretch, 0.95
      );
      if (idx >= 0 && (guard & 1) === 0) {
        this.add.setOrbit(idx, f.x, f.z, rad, a, isCyan ? -7.5 : 7.5, -18);
      }
    }
    if (!this.lite) {
      f._ampBoltCd = (f._ampBoltCd || 0) - dt;
      if (f._ampBoltCd <= 0) {
        f._ampBoltCd = rand(0.24, 0.42);
        const isCyan = Math.random() < 0.5;
        const b = this.bolt(f.x, f.y + 18, f.z, f.x, f.y + 44, f.z, 0.14, isCyan ? '#22d3ee' : '#fbbf24', '#ffffff', 1.8, 7);
        if (b) {
          this._follow(b, f, rand(-8, 8), rand(10, 26), rand(-8, 8), null);
          b.crackle = rand(18, 28);
          b.points = 7;
          b.rejag = 0.04;
          this._rejag(b);
        }
      }
    }
  }
}
