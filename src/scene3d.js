import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  getToonGradient,
  getFaceTexture,
  getTorsoTexture,
  getArenaFloorTexture,
  getBannerTexture,
  getBillboardTexture
} from './textures.js';
import { buildArenaDecor, ARENA_THEME_LIGHTING } from './arenas.js';
import { buildAnimeHeadgear } from './skins.js';
import { buildArenaItemMesh, buildHeldItemMeshes, buildHeldHeadBomb, buildItemModel } from './items.js';

export class Scene3D {
  constructor(container) {
    this.container = container;
    this.highQuality = true;
    this.width = Math.max(300, window.innerWidth);
    this.height = Math.max(300, window.innerHeight);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, this.width / this.height, 10, 3400);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // Post-processing with selective HDR UnrealBloom (threshold 1.05 keeps sky & floor razor-crisp!)
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.42, 0.40, 1.05);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    // Studio-quality 3-point Anime Lighting + Real-time Soft Shadows
    this.hemiLight = new THREE.HemisphereLight(0xbbe6ff, 0x9a6b3c, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff6e0, 1.42);
    this.sunLight.position.set(260, 520, 260);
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

    // Cool/Golden Rim Backlight for crisp anime cel-shaded silhouette pop
    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.88);
    this.rimLight.position.set(-220, 260, -280);
    this.scene.add(this.rimLight);

    this.accentPoint = new THREE.PointLight(0xff7b00, 0, 560);
    this.accentPoint.position.set(0, 65, 0);
    this.scene.add(this.accentPoint);

    // Shared Cel-Shaded Anime Ink Outline Material (BackSide shell)
    this.outlineMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      side: THREE.BackSide
    });

    this.stageGroup = new THREE.Group();
    this.envGroup = new THREE.Group();
    this.entitiesGroup = new THREE.Group();
    this.vfxGroup = new THREE.Group();
    this.scene.add(this.envGroup, this.stageGroup, this.entitiesGroup, this.vfxGroup);

    this.fighterMeshes = new Map();
    this.itemMeshes = new Map();
    this.projMeshes = new Map();
    this.ringMeshes = [];
    this.torchFlames = [];
    this.clouds = [];
    this.animatedProps = [];
    this.currentStageId = null;

    // Shared Floor Indicator Rings (Player / Lock-On / Charge)
    this.playerRing = this._makeGlowRing(24, 29, 0xfacc15, 0.9);
    this.lockRing = this._makeGlowRing(26, 32, 0xef4444, 0.9);
    this.chargeRing = this._makeGlowRing(22, 30, 0xf97316, 0.95);
    this.playerRing.visible = false;
    this.lockRing.visible = false;
    this.chargeRing.visible = false;
    this.vfxGroup.add(this.playerRing, this.lockRing, this.chargeRing);
  }

  _addOutline(mesh, scale = 1.06) {
    const out = new THREE.Mesh(mesh.geometry, this.outlineMat);
    out.scale.setScalar(scale);
    out.castShadow = false;
    out.receiveShadow = false;
    mesh.add(out);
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
        new THREE.MeshToonMaterial({ color: 0xb45309, gradientMap: getToonGradient() })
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

  setQuality(hd) {
    this.highQuality = hd;
    this.renderer.setPixelRatio(hd ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    this.bloomPass.enabled = hd;
    this.sunLight.castShadow = hd;
    this.resize(window.innerWidth, window.innerHeight);
  }

  resize(w, h) {
    this.width = Math.max(300, Math.floor(w));
    this.height = Math.max(300, Math.floor(h));
    const portrait = this.height > this.width;
    this.camera.fov = portrait ? 48 : 42;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
    this.composer.setSize(this.width, this.height);
    this.bloomPass.resolution.set(this.width, this.height);
  }

  _clearGroup(grp) {
    while (grp.children.length) grp.remove(grp.children[0]);
  }

  buildStage(stage) {
    if (this.currentStageId === stage.id) return;
    this.currentStageId = stage.id;
    this._clearGroup(this.stageGroup);
    this._clearGroup(this.envGroup);
    this.torchFlames = [];
    this.clouds = [];
    this.animatedProps = [];

    // Sky Dome Gradient Shader for built-in sky/cyber/lava (dojo/harbor/space build their own custom domes in buildArenaDecor!)
    const isExtraTheme = ['dojo', 'harbor', 'space'].includes(stage.theme);
    if (!isExtraTheme) {
      const skyCols = stage.theme === 'sky'
        ? [0x0369a1, 0x0ea5e9, 0x38bdf8]
        : stage.theme === 'cyber'
          ? [0x020617, 0x1e1b4b, 0x3b0764]
          : [0x1c0a0a, 0x7f1d1d, 0xc2410c];

      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          cTop: { value: new THREE.Color(skyCols[0]) },
          cMid: { value: new THREE.Color(skyCols[1]) },
          cBot: { value: new THREE.Color(skyCols[2]) }
        },
        vertexShader: `varying vec3 vPos; void main() { vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cBot; varying vec3 vPos;
          void main() {
            float h = clamp(vPos.y * 1.15 + 0.55, 0.0, 1.0);
            vec3 col = h < 0.5 ? mix(cBot, cMid, h * 2.0) : mix(cMid, cTop, (h - 0.5) * 2.0);
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      this.envGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1900, 24, 16), skyMat));
    }

    // Lighting & Non-Colliding Architectural Landmarks per Stage Theme
    if (isExtraTheme) {
      const lt = ARENA_THEME_LIGHTING[stage.theme] || ARENA_THEME_LIGHTING.sky;
      this.scene.fog = new THREE.Fog(lt.fogColor, lt.fogNear, lt.fogFar);
      this.hemiLight.color.setHex(lt.hemiSky);
      this.hemiLight.groundColor.setHex(lt.hemiGround);
      this.sunLight.color.setHex(lt.sunColor);
      this.sunLight.intensity = lt.sunIntensity;
      this.rimLight.color.setHex(lt.rimColor);
      this.accentPoint.color.setHex(lt.accentColor || 0xf97316);
      this.accentPoint.intensity = lt.accentIntensity || 0;
      const extraAnims = buildArenaDecor(THREE, stage, this.envGroup, this.stageGroup);
      if (Array.isArray(extraAnims)) this.animatedProps.push(...extraAnims);
    } else if (stage.theme === 'sky') {
      this.scene.fog = new THREE.Fog(0x38bdf8, 980, 2250);
      this.hemiLight.color.setHex(0xdbeafe);
      this.hemiLight.groundColor.setHex(0x92400e);
      this.sunLight.color.setHex(0xfff7ed);
      this.sunLight.intensity = 1.42;
      this.rimLight.color.setHex(0x38bdf8);
      this.accentPoint.intensity = 0;

      // Glowing 3D Sun Orb in sky
      const sunOrb = new THREE.Mesh(
        new THREE.SphereGeometry(58, 16, 16),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.38, 1.28, 0.65), fog: false })
      );
      sunOrb.position.set(340, 420, -680);
      this.envGroup.add(sunOrb);

      // Volumetric 3D Fluffy Anime Clouds
      const cloudMat = new THREE.MeshToonMaterial({ color: 0xf0f9ff, gradientMap: getToonGradient(), transparent: true, opacity: 0.92 });
      for (let i = 0; i < 10; i++) {
        const cg = new THREE.Group();
        for (let k = 0; k < 3; k++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(28 + (k === 1 ? 14 : 0), 12, 10), cloudMat);
          puff.position.set((k - 1) * 28, k === 1 ? 8 : 0, (k % 2) * 8);
          puff.scale.set(1.4, 0.65, 1.0);
          cg.add(puff);
        }
        cg.position.set(-700 + i * 165, -85 + (i % 3) * 95, -480 - (i % 4) * 95);
        this.envGroup.add(cg);
        this.clouds.push({ mesh: cg, speed: 12 + (i % 3) * 6 });
      }

      // LANDMARK 1: Grand Golden Colosseum Archway + Fluttering Tournament Banners behind north edge (z = -385)
      const archGroup = new THREE.Group();
      archGroup.position.set(0, 0, -385);
      const archMarble = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.12 });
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
    } else if (stage.theme === 'cyber') {
      this.scene.fog = new THREE.Fog(0x0f172a, 920, 2150);
      this.hemiLight.color.setHex(0x38bdf8);
      this.hemiLight.groundColor.setHex(0x701a75);
      this.sunLight.color.setHex(0xe0f2fe);
      this.sunLight.intensity = 1.32;
      this.rimLight.color.setHex(0xf472b6);
      this.accentPoint.color.setHex(0x06b6d4);
      this.accentPoint.intensity = 1.4;

      // 3D Neon City Towers in background
      const bMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.45 });
      const nCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.28, 1.55, 1.85) });
      const nPink = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.85, 0.38, 1.15) });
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

      // LANDMARK 1: Floating Holographic Neon Billboards outside arena perimeter
      const billboardConfigs = [
        { x: 0, y: 185, z: -415, ry: 0, w: 220, h: 110, v: 0 },
        { x: -520, y: 150, z: -225, ry: 0.62, w: 180, h: 90, v: 1 },
        { x: 520, y: 150, z: -225, ry: -0.62, w: 180, h: 90, v: 2 }
      ];
      for (const bc of billboardConfigs) {
        const bg = new THREE.Group();
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(bc.w + 14, bc.h + 14, 8),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.25 })
        );
        const screenMat = new THREE.MeshBasicMaterial({
          map: getBillboardTexture(bc.v),
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide
        });
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(bc.w, bc.h), screenMat);
        screen.position.z = 5;
        // Support holo-pylon below billboard
        const pylon = new THREE.Mesh(new THREE.CylinderGeometry(5, 8, 175, 10), bMat);
        pylon.position.y = -bc.h * 0.5 - 88;
        bg.add(frame, screen, pylon);
        bg.position.set(bc.x, bc.y, bc.z);
        bg.rotation.y = bc.ry;
        this.envGroup.add(bg);
        this.animatedProps.push({ type: 'bob', mesh: bg, baseY: bc.y, amp: 5, speed: 1.6, phase: bc.v * 2.1 });
      }

      // LANDMARK 2: Rooftop Sci-Fi Communication Antennas & Radar Dishes off back corners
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
    } else {
      this.scene.fog = new THREE.Fog(0x450a0a, 920, 2150);
      this.hemiLight.color.setHex(0xfdba74);
      this.hemiLight.groundColor.setHex(0xea580c);
      this.sunLight.color.setHex(0xffedd5);
      this.sunLight.intensity = 1.38;
      this.rimLight.color.setHex(0xf97316);
      this.accentPoint.color.setHex(0xf97316);
      this.accentPoint.intensity = 2.2;

      // Glowing Lava Sea far below
      const lava = new THREE.Mesh(
        new THREE.PlaneGeometry(2600, 2600),
        new THREE.MeshBasicMaterial({ color: 0xc2410c })
      );
      lava.rotation.x = -Math.PI / 2;
      lava.position.y = -210;
      this.envGroup.add(lava);

      // LANDMARK 1: Jagged Volcanic Obsidian Rock Spires + Glowing Magma Base Rings
      const basaltMat = new THREE.MeshToonMaterial({ color: 0x1c1917, gradientMap: getToonGradient() });
      const magmaGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.78, 0.14) });
      const spireAngles = [-2.55, -2.1, -1.6, -1.05, -0.55, 0.52, 2.62];
      for (let i = 0; i < spireAngles.length; i++) {
        const a = spireAngles[i];
        const r = 570 + (i % 3) * 85;
        const sh = 240 + (i % 3) * 95;
        const sg = new THREE.Group();
        const spire = new THREE.Mesh(new THREE.ConeGeometry(46 + (i % 2) * 18, sh, 6), basaltMat);
        spire.position.y = sh * 0.5 - 210;
        spire.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
        const baseRing = new THREE.Mesh(new THREE.TorusGeometry(52 + (i % 2) * 16, 5.5, 8, 20), magmaGlow);
        baseRing.rotation.x = Math.PI / 2;
        baseRing.position.y = -202;
        sg.add(spire, baseRing);
        sg.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        this.envGroup.add(sg);
      }

      // LANDMARK 2: Giant Rotating Glowing Magma Runic Rings beyond north bridge chasm
      const ringGroup = new THREE.Group();
      ringGroup.position.set(0, 125, -420);
      const outerMagma = new THREE.Mesh(new THREE.TorusGeometry(125, 7, 10, 36), magmaGlow);
      const innerMagma = new THREE.Mesh(
        new THREE.TorusGeometry(88, 5, 10, 30),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.55, 0.25) })
      );
      innerMagma.rotation.y = 0.55;
      ringGroup.add(outerMagma, innerMagma);
      this.envGroup.add(ringGroup);
      this.animatedProps.push({ type: 'spinZ', mesh: outerMagma, speed: 0.45 });
      this.animatedProps.push({ type: 'spinY', mesh: innerMagma, speed: -0.75 });
    }

    // Build Arena Platforms with HD 1024px Beveled Floor Textures & Real Shadows!
    const floorTex = getArenaFloorTexture(stage.theme);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: stage.theme === 'sky' ? 0.42 : 0.48,
      metalness: stage.theme === 'cyber' ? 0.34 : 0.08
    });
    const sideMat = new THREE.MeshStandardMaterial({ color: stage.side, roughness: 0.65, metalness: 0.22 });
    const underMat = new THREE.MeshStandardMaterial({ color: stage.sideDark, roughness: 0.85 });
    const trimMat = stage.theme === 'sky'
      ? new THREE.MeshStandardMaterial({ color: stage.trim, roughness: 0.28, metalness: 0.62 })
      : new THREE.MeshStandardMaterial({ color: stage.trim, emissive: stage.trim, emissiveIntensity: 1.25, roughness: 0.22 });

    for (const p of stage.platforms) {
      if (p.isMain) {
        // Textured Deck Surface
        const top = new THREE.Mesh(new THREE.BoxGeometry(p.w, 6, p.d), [sideMat, sideMat, floorMat, sideMat, sideMat, sideMat]);
        top.position.set(p.x, p.y - 3, p.z);
        top.receiveShadow = true;
        this.stageGroup.add(top);

        // Metallic/Neon Rim Bezel
        const rim = new THREE.Mesh(new THREE.BoxGeometry(p.w + 8, 8, p.d + 8), trimMat);
        rim.position.set(p.x, p.y - 8, p.z);
        rim.receiveShadow = true;
        this.stageGroup.add(rim);

        // Main Platform Slab
        const slab = new THREE.Mesh(new THREE.BoxGeometry(p.w - 4, p.h - 10, p.d - 4), sideMat);
        slab.position.set(p.x, p.y - 10 - (p.h - 10) * 0.5, p.z);
        slab.receiveShadow = true;
        this.stageGroup.add(slab);

        // Tapered Floating Island Rocky Underside
        const under = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(p.w, p.d) * 0.46, Math.min(p.w, p.d) * 0.15, 76, 8), underMat);
        under.position.set(p.x, p.y - p.h - 36, p.z);
        under.scale.set(p.w / Math.min(p.w, p.d), 1, p.d / Math.min(p.w, p.d));
        this.stageGroup.add(under);
      } else if (p.isPillar) {
        // Ornate Marble Pillar + Brazier + Glowing Bloom Torch
        const marble = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.1 });
        const base = new THREE.Mesh(new THREE.BoxGeometry(p.w, 12, p.d), marble);
        base.position.set(p.x, p.y - p.h + 6, p.z); base.castShadow = true; base.receiveShadow = true;
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(p.w * 0.38, p.w * 0.42, p.h - 18, 16), marble);
        shaft.position.set(p.x, p.y - p.h * 0.5, p.z); shaft.castShadow = true; shaft.receiveShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(p.w + 4, 10, p.d + 4), trimMat);
        cap.position.set(p.x, p.y - 5, p.z); cap.castShadow = true; cap.receiveShadow = true;
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(14, 9, 9, 12), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 }));
        bowl.position.set(p.x, p.y + 4.5, p.z);

        // Bloom-triggering Torch Flame
        const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(10, 22, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.75, 0.12) }));
        outerFlame.position.set(p.x, p.y + 17, p.z);
        const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(5.5, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.3, 0.8) }));
        innerFlame.position.set(p.x, p.y + 14, p.z);
        this.stageGroup.add(base, shaft, cap, bowl, outerFlame, innerFlame);
        this.torchFlames.push({ outer: outerFlame, inner: innerFlame, baseY: p.y + 17, phase: p.x });
      } else {
        // Raised Platform Deck
        const deck = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), sideMat);
        deck.position.set(p.x, p.y - p.h * 0.5, p.z); deck.castShadow = true; deck.receiveShadow = true;
        const rim = new THREE.Mesh(new THREE.BoxGeometry(p.w + 4, 6, p.d + 4), trimMat);
        rim.position.set(p.x, p.y - 3, p.z);
        const top = new THREE.Mesh(new THREE.BoxGeometry(p.w - 8, 2, p.d - 8), floorMat);
        top.position.set(p.x, p.y + 0.5, p.z); top.receiveShadow = true;
        this.stageGroup.add(deck, rim, top);
      }
    }
  }

  // Build Smooth, Sculpted, Cel-Shaded Anime Chibi Fighter Rig with Ink Outlines & Detailed Gear
  _createFighterRig(f) {
    const grad = getToonGradient();
    const pal = f.palette;
    const sc = f.style.bodyScale;
    const toon = (col, extra = {}) => new THREE.MeshToonMaterial({ color: col, gradientMap: grad, ...extra });
    const glossy = (col, metal = 0.55, rough = 0.26, extra = {}) => new THREE.MeshStandardMaterial({ color: col, metalness: metal, roughness: rough, ...extra });

    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const torsoTex = getTorsoTexture(pal.main, pal.sub, pal.trim, f.style.id);
    const mainMat = toon(pal.main);
    const torsoMat = new THREE.MeshToonMaterial({ map: torsoTex, gradientMap: grad });
    const subMat = toon(pal.sub);
    const skinMat = toon(pal.skin);
    const trimMat = glossy(pal.trim, 0.52, 0.28);
    const hairMat = toon(pal.hair);
    const whiteMat = toon(0xf8fafc);

    // =========================================================================
    // 1. SCULPTED CHIBI TORSO + COLLAR + WAIST BELT + SHOULDER PAULDRONS
    // =========================================================================
    const tw = 16.5 * sc.w;
    const th = 16.0 * sc.h;
    const td = 12.6 * sc.d;

    // Capsule torso rotated so UV u=0.5 faces +Z front cleanly!
    const torsoGeo = new THREE.CapsuleGeometry(6.8 * sc.w, 6.2 * sc.h, 10, 20);
    torsoGeo.rotateY(-Math.PI / 2);
    const torso = new THREE.Mesh(torsoGeo, torsoMat);
    torso.position.y = 2.0;
    torso.scale.set(1.12, 1.0, 0.88 * (sc.d / sc.w));
    torso.castShadow = true;
    torso.receiveShadow = true;
    this._addOutline(torso, 1.065);
    body.add(torso);

    // Neck bridge (prevents gaps when head tilts back during drink animation!)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.1, 4.2, 12), skinMat);
    neck.position.set(0, 9.6 * sc.h, 0);
    body.add(neck);

    // Sculpted Waist Belt + Metallic Buckle
    const beltRing = new THREE.Mesh(new THREE.TorusGeometry(6.7 * sc.w, 1.45, 10, 24), trimMat);
    beltRing.rotation.x = Math.PI / 2;
    beltRing.scale.set(1.12, 0.90 * (sc.d / sc.w), 1.0);
    beltRing.position.y = -3.4 * sc.h;
    this._addOutline(beltRing, 1.07);
    body.add(beltRing);

    const buckleOuter = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.6, 2.2), glossy(0x1e293b, 0.7, 0.25));
    buckleOuter.position.set(0, -3.4 * sc.h, td * 0.52);
    const buckleGem = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.1, 2.5), glossy(0xfef08a, 0.8, 0.18));
    buckleGem.position.set(0, -3.4 * sc.h, td * 0.52);
    body.add(buckleOuter, buckleGem);

    // Style-specific Chest Armor, Collar & Shoulder Pauldrons
    if (f.style.id === 'armor') {
      // Sculpted rounded mecha chestplate + glowing cyan reactor core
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

      // Heavy Layered Armored Pauldrons
      for (const s of [-1, 1]) {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(6.4, 16, 12), glossy(pal.main, 0.65, 0.24));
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
      // Sleek High-Tech Pop-Up Collar with Glowing Cyan Rim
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
        const pad = new THREE.Mesh(new THREE.SphereGeometry(4.4, 14, 10), glossy(pal.sub, 0.6, 0.25));
        pad.scale.set(1.15, 0.72, 1.05);
        pad.position.set(s * (tw * 0.5 + 1.4), 7.4, 0);
        this._addOutline(pad, 1.07);
        body.add(pad);
      }
    } else if (f.style.id === 'spy') {
      // Sleek Tactical Shinobi Shoulder Guards & Kunai Hip Pouch
      for (const s of [-1, 1]) {
        const guard = new THREE.Mesh(new THREE.SphereGeometry(4.3, 14, 10), subMat);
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
      // Fighter: Athletic Gi Collar Trim & Rounded Shoulder Caps
      const giCollar = new THREE.Mesh(new THREE.TorusGeometry(5.6 * sc.w, 1.25, 8, 20), trimMat);
      giCollar.rotation.x = Math.PI / 2 + 0.24;
      giCollar.position.set(0, 8.6 * sc.h, 0.8);
      body.add(giCollar);

      for (const s of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(4.2, 14, 10), mainMat);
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

    // =========================================================================
    // 2. SMOOTH ARTICULATED LEGS & CHUNKY STYLIZED ANIME SNEAKERS / BOOTS
    // =========================================================================
    const makeLeg = (sx) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx, -5.2, 0);

      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(3.2 * sc.w, 5.6, 8, 14), subMat);
      leg.position.y = -5.8;
      leg.castShadow = true;
      this._addOutline(leg, 1.07);

      // Stylized Boot / Sneaker Ankle Cuff
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(3.45 * sc.w, 0.95, 8, 16), trimMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -9.4, 0.4);

      // Rounded Chunky Sneaker / Boot Body
      const bootBody = new THREE.Mesh(new THREE.CapsuleGeometry(3.55 * sc.w, 3.5 * sc.d, 8, 14), mainMat);
      bootBody.rotation.x = Math.PI / 2;
      bootBody.scale.set(1.04, 1.0, 0.82);
      bootBody.position.set(0, -11.5, 1.6);
      bootBody.castShadow = true;
      this._addOutline(bootBody, 1.065);

      // Chunky Stylized Sneaker Sole
      const sole = new THREE.Mesh(new THREE.CylinderGeometry(3.8 * sc.w, 4.15 * sc.w, 2.1, 14), whiteMat);
      sole.scale.set(1.02, 1.0, 1.38 * (sc.d / sc.w));
      sole.position.set(0, -13.5, 1.65);
      sole.castShadow = true;
      this._addOutline(sole, 1.06);

      // Rounded Toe Cap Accent
      const toeCap = new THREE.Mesh(new THREE.SphereGeometry(3.2 * sc.w, 12, 10), trimMat);
      toeCap.scale.set(1.0, 0.68, 0.9);
      toeCap.position.set(0, -11.9, 4.1 * sc.d);

      pivot.add(leg, cuff, bootBody, sole, toeCap);
      body.add(pivot);
      return pivot;
    };
    const lLeg = makeLeg(-4.5 * sc.w);
    const rLeg = makeLeg( 4.5 * sc.w);

    // =========================================================================
    // 3. SMOOTH ARTICULATED ARMS + OVERSIZED GLOVES + ICONIC ACCESSORIES + BOTTLES
    // =========================================================================
    const armX = tw * 0.5 + 4.1;
    const makeArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * armX, 6.2, 0);

      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(2.9, 6.0, 8, 14), mainMat);
      arm.position.y = -5.2;
      arm.castShadow = true;
      this._addOutline(arm, 1.07);
      pivot.add(arm);

      // Wristband cuff
      const wrist = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.15, 2.3, 14), trimMat);
      wrist.position.y = -8.6;
      pivot.add(wrist);

      if (f.accessory.id === 'blaze') {
        // Oversized Sculpted Flaming Gauntlets + Glowing HDR Knuckle Gems!
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 3.9, 5.2, 14), glossy(0xb91c1c, 0.55, 0.25));
        cuff.position.set(0, -8.4, 0.3);
        this._addOutline(cuff, 1.06);

        const gauntlet = new THREE.Mesh(new THREE.SphereGeometry(6.3, 18, 14), glossy(0xff5722, 0.38, 0.24));
        gauntlet.scale.set(1.08, 0.96, 1.15);
        gauntlet.position.set(0, -12.2, 1.4);
        gauntlet.castShadow = true;
        this._addOutline(gauntlet, 1.06);

        const thumb = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 8), glossy(0xdc2626, 0.4, 0.28));
        thumb.position.set(-side * 4.4, -12.2, 3.8);
        this._addOutline(thumb, 1.08);

        // 3 Glowing HDR Knuckle Gems + Flame Exhaust Ring
        const gemMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.5, 0.24) });
        for (const gx of [-2.4, 0, 2.4]) {
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.65, 0), gemMat);
          gem.position.set(gx, -12.0, 6.9);
          pivot.add(gem);
        }
        const flameRing = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.72, 8, 16), gemMat);
        flameRing.rotation.x = Math.PI / 2;
        flameRing.position.set(0, -6.2, 0.2);

        pivot.add(cuff, gauntlet, thumb, flameRing);
      } else if (side > 0 && f.accessory.id === 'cannon') {
        // Chunky Sci-Fi Twin-Rail Plasma Cannon mounted on Forearm!
        const housing = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 5.6, 13.5, 16), glossy(0x5b21b6, 0.72, 0.22));
        housing.rotation.x = Math.PI / 2;
        housing.position.set(0.5, -11.2, 5.2);
        housing.castShadow = true;
        this._addOutline(housing, 1.06);

        const railMat = glossy(0xe2e8f0, 0.82, 0.2);
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 18.5), railMat);
        topRail.position.set(0.5, -7.2, 8.8);
        this._addOutline(topRail, 1.08);
        const botRail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 18.5), railMat);
        botRail.position.set(0.5, -15.2, 8.8);
        this._addOutline(botRail, 1.08);

        const coreGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.55, 2.35) });
        const coreTube = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 15.5, 14), coreGlow);
        coreTube.rotation.x = Math.PI / 2;
        coreTube.position.set(0.5, -11.2, 9.6);

        const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.8, 8, 18), coreGlow);
        muzzleRing.position.set(0.5, -11.2, 16.5);

        const coreOrb = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.25, 2.5) }));
        coreOrb.position.set(0.5, -11.2, 17.2);

        pivot.add(housing, topRail, botRail, coreTube, muzzleRing, coreOrb);
      } else {
        // Oversized Stylized Anime Fighting Gloves!
        const gloveMat = f.style.id === 'armor' ? glossy(pal.trim, 0.65, 0.24) : toon(pal.trim);
        const glove = new THREE.Mesh(new THREE.SphereGeometry(4.6, 16, 14), gloveMat);
        glove.scale.set(1.04, 0.96, 1.12);
        glove.position.set(0, -11.8, 0.8);
        glove.castShadow = true;
        this._addOutline(glove, 1.065);

        const thumb = new THREE.Mesh(new THREE.SphereGeometry(2.05, 10, 8), gloveMat);
        thumb.position.set(-side * 3.1, -11.6, 2.8);
        this._addOutline(thumb, 1.09);

        const knuckle = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.8, 1.6), glossy(pal.sub, 0.5, 0.3));
        knuckle.position.set(0, -11.4, 5.1);

        pivot.add(glove, thumb, knuckle);
      }

      // Volt Katana Held in Right Hand (Curved Plasma-Edge Blade + Ornate Tsuba!)
      if (side > 0 && f.accessory.id === 'katana') {
        const katanaGroup = new THREE.Group();
        katanaGroup.position.set(0.6, -11.8, 3.8);

        const tsuka = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 7.5, 10), glossy(0x1e293b, 0.4, 0.4));
        tsuka.rotation.x = Math.PI / 2;
        tsuka.position.z = -3.2;

        const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 1.1, 16), glossy(0xfacc15, 0.85, 0.18));
        tsuka.castShadow = true;
        tsuba.rotation.x = Math.PI / 2;
        tsuba.position.z = 0.6;
        this._addOutline(tsuba, 1.09);

        // Metallic spine (mune) + Glowing HDR Plasma Edge (ha)
        const spine = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.4, 24.5), glossy(0xe2e8f0, 0.88, 0.16));
        spine.position.set(0, 0.7, 13.0);

        const plasmaEdge = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 2.0, 25.5),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 1.95, 2.65) })
        );
        plasmaEdge.position.set(0, -0.5, 13.6);

        // Tapered katana kissaki tip
        const tip = new THREE.Mesh(
          new THREE.ConeGeometry(1.65, 5.2, 4),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 2.15, 2.7) })
        );
        tip.rotation.x = Math.PI / 2;
        tip.scale.set(0.38, 1.0, 1.0);
        tip.position.set(0, 0.0, 28.4);

        katanaGroup.add(tsuka, tsuba, spine, plasmaEdge, tip);
        pivot.add(katanaGroup);
      }

      // Held Pickup Weapon & Bottle Slots on Right Hand
      if (side > 0) {
        // Upgraded Baseball Bat (grip tape + wood barrel + gold collar)
        const batGroup = new THREE.Group();
        batGroup.position.set(0.6, -11.6, 5.0);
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

        // Upgraded Sci-Fi Plasma Pistol
        const pistolGroup = new THREE.Group();
        pistolGroup.position.set(0.6, -11.4, 6.2);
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

        // Held Full Potion Bottle (`f.weapon.type === 'bottle'`)
        const bottleMesh = this._createBottleMesh(false, 0.96);
        bottleMesh.position.set(0.6, -11.2, 5.2);
        bottleMesh.rotation.x = 0.28;
        bottleMesh.visible = false;

        // Held Empty Glass Bottle (`f.weapon.type === 'emptyBottle'`)
        const emptyBottleMesh = this._createBottleMesh(true, 0.96);
        emptyBottleMesh.position.set(0.6, -11.2, 5.2);
        emptyBottleMesh.rotation.x = 0.28;
        emptyBottleMesh.visible = false;

        pivot.add(batGroup, pistolGroup, bottleMesh, emptyBottleMesh);
        pivot.userData.bat = batGroup;
        pivot.userData.pistol = pistolGroup;
        pivot.userData.bottle = bottleMesh;
        pivot.userData.emptyBottle = emptyBottleMesh;
      }

      body.add(pivot);
      return pivot;
    };
    const lArm = makeArm(-1);
    const rArm = makeArm( 1);

    // Held Bomb above head (with fuse & glowing HDR spark!)
    const heldBomb = new THREE.Group();
    heldBomb.position.set(0, 34 * sc.h, 2);
    const bombBall = new THREE.Mesh(new THREE.SphereGeometry(7.2, 16, 14), glossy(0x1e293b, 0.62, 0.24));
    this._addOutline(bombBall, 1.06);
    const bombCap = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 2.2, 12), glossy(0x475569, 0.7, 0.3));
    bombCap.position.y = 7.2;
    const bombSpark = new THREE.Mesh(new THREE.OctahedronGeometry(2.8, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.85, 0.2) }));
    bombSpark.position.y = 9.6;
    heldBomb.add(bombBall, bombCap, bombSpark);
    heldBomb.visible = false;
    body.add(heldBomb);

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

        // Sleek sculpted metallic leading wing-spar
        const spar = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 15, 6, 10), frameMat);
        spar.rotation.z = s * (Math.PI * 0.42);
        spar.position.set(s * 9.5, 4.5, 0);
        g.add(spar);

        // 4 Layered Tapered Translucent Glowing Aero-Feathers!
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
      wingsR = mkWing( 1);
    }

    // =========================================================================
    // 4. SMOOTH SCULPTED ANIME CHIBI HEAD + CURVED HD FACE DECAL + HAIR / HEADGEAR
    // =========================================================================
    const headY = 19.2 * sc.h;
    const headGroup = new THREE.Group();
    headGroup.position.y = headY;

    // Smooth Sculpted Chibi Head Sphere (squashed vertically for adorable anime cheeks!)
    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(10.2, 24, 18), skinMat);
    headSphere.scale.set(1.04, 0.96, 1.0);
    headSphere.castShadow = true;
    headSphere.receiveShadow = true;
    this._addOutline(headSphere, 1.058);
    headGroup.add(headSphere);

    // Cute Sculpted Chibi Ears (except under full mecha helmet)
    if (f.style.headGear !== 'helmet') {
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), skinMat);
        ear.scale.set(0.62, 1.0, 0.82);
        ear.position.set(s * 10.3, -0.5, -0.4);
        this._addOutline(ear, 1.08);
        headGroup.add(ear);
      }
    }

    // Curved Front Face Decal Patch (seamlessly hugs front cheeks with HD 512x512 face!)
    const isVisor = f.style.headGear === 'visor';
    const faceNormal = getFaceTexture(pal.skin, pal.hair, pal.main, 'normal', isVisor);
    const faceShout  = getFaceTexture(pal.skin, pal.hair, pal.main, 'shout', isVisor);
    const faceHurt   = getFaceTexture(pal.skin, pal.hair, pal.main, 'hurt', isVisor);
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
    const faceGeo = new THREE.SphereGeometry(10.31, 24, 16, facePhiStart, facePhiLen, Math.PI * 0.25, Math.PI * 0.56);
    const faceDecal = new THREE.Mesh(faceGeo, faceMat);
    faceDecal.scale.set(1.04, 0.96, 1.0);
    headGroup.add(faceDecal);

    // Smooth Sculpted Base Hair Crown & Back Nape (for non-helmet styles)
    if (f.style.headGear !== 'helmet') {
      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(10.65, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
      hairCap.scale.set(1.05, 0.98, 1.03);
      hairCap.rotation.x = -0.22;
      hairCap.position.set(0, 0.6, -0.3);
      hairCap.castShadow = true;
      this._addOutline(hairCap, 1.052);
      headGroup.add(hairCap);

      // Back hair coverage wrapping rear skull cleanly
      const hairBack = new THREE.Mesh(
        new THREE.SphereGeometry(10.55, 18, 12, Math.PI * 1.05, Math.PI * 0.9, Math.PI * 0.28, Math.PI * 0.52),
        hairMat
      );
      hairBack.scale.set(1.04, 0.97, 1.02);
      this._addOutline(hairBack, 1.055);
      headGroup.add(hairBack);

      // Stylized Curved Anime Forehead Bangs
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
      // FIGHTER: Dynamic Swept Multi-Layer Spiky Hair + Flowing Crimson Headband with Animated Twin Tails!
      const spikeDefs = [
        // Upper crown layer
        { x:  0.0, y: 12.2, z:  1.2, rx: -0.35, rz:  0.0,  r: 3.9, h: 9.6 },
        { x: -4.8, y: 11.4, z:  0.4, rx: -0.38, rz:  0.34, r: 3.5, h: 8.8 },
        { x:  4.8, y: 11.4, z:  0.4, rx: -0.38, rz: -0.34, r: 3.5, h: 8.8 },
        // Swept rear/side second layer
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

      // Sculpted Crimson Headband wrapping forehead cleanly
      const bandMat = toon(0xef4444);
      const band = new THREE.Mesh(new THREE.TorusGeometry(10.35, 1.55, 10, 28), bandMat);
      band.rotation.x = Math.PI / 2;
      band.scale.set(1.04, 1.01, 1.05);
      band.position.set(0, 4.2, 0);
      this._addOutline(band, 1.06);
      headGroup.add(band);

      const knot = new THREE.Mesh(new THREE.SphereGeometry(2.3, 10, 8), bandMat);
      knot.position.set(0, 4.0, -10.8);
      this._addOutline(knot, 1.08);
      headGroup.add(knot);

      // Animated Twin Flowing Headband Tails!
      ribbon = new THREE.Group();
      ribbon.position.set(0, 4.0, -11.0);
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
      // SPY: Sleek Ninja Cowl/Ponytail + Billowing Multi-Segment Crimson Scarf!
      const cowlBand = new THREE.Mesh(new THREE.TorusGeometry(10.35, 1.35, 10, 26), subMat);
      cowlBand.rotation.x = Math.PI / 2;
      cowlBand.scale.set(1.04, 1.02, 1.0);
      cowlBand.position.set(0, 4.4, 0);
      const metalPlate = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.6, 1.4), glossy(0xe2e8f0, 0.85, 0.18));
      metalPlate.position.set(0, 4.6, 10.6);
      this._addOutline(metalPlate, 1.08);
      headGroup.add(cowlBand, metalPlate);

      // Swept ninja ponytail blades
      for (const s of [-0.22, 0.22]) {
        const plume = new THREE.Mesh(new THREE.ConeGeometry(3.8, 10.5, 8), hairMat);
        plume.position.set(s * 6, 9.6, -5.8);
        plume.rotation.set(-0.92, 0, -s);
        this._addOutline(plume, 1.07);
        headGroup.add(plume);
      }

      // Plush Neck Scarf Collar
      const scarfMat = toon(0xf43f5e);
      const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(8.1, 2.65, 12, 24), scarfMat);
      scarfCollar.rotation.x = Math.PI / 2;
      scarfCollar.position.set(0, -8.3, 0.2);
      this._addOutline(scarfCollar, 1.06);
      headGroup.add(scarfCollar);

      // Billowing 3-Segment Articulated Crimson Ninja Scarf!
      ribbon = new THREE.Group();
      ribbon.position.set(-2.2, -8.5, -7.8);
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
      // ESPER: Sleek Stylized Hair + Glowing Cyan Wrap-Around Cyber Visor + Glowing Headphones!
      const ahoge = new THREE.Mesh(new THREE.ConeGeometry(2.4, 7.6, 8), hairMat);
      ahoge.position.set(1.4, 12.2, 0.8);
      ahoge.rotation.set(-0.22, 0, -0.35);
      this._addOutline(ahoge, 1.08);
      headGroup.add(ahoge);

      // Swept side cyber hair locks
      for (const s of [-1, 1]) {
        const lock = new THREE.Mesh(new THREE.ConeGeometry(2.5, 8.2, 8), hairMat);
        lock.position.set(s * 8.6, 2.2, 4.6);
        lock.rotation.set(Math.PI + 0.22, 0, s * -0.25);
        this._addOutline(lock, 1.08);
        headGroup.add(lock);
      }

      // 3D Curved Glowing Cyan Sci-Fi Wrap-Around Cyber Visor
      const visorGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(11.15, 11.15, 4.2, 24, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.35, 1.85, 2.45),
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      visorGlass.position.set(0, 0.6, 0.15);
      headGroup.add(visorGlass);

      // Sleek top/bottom dark metallic visor frame arcs
      for (const vy of [2.7, -1.5]) {
        const vFrame = new THREE.Mesh(
          new THREE.TorusGeometry(11.1, 0.48, 8, 24, Math.PI * 0.74),
          glossy(0x0f172a, 0.8, 0.2)
        );
        vFrame.rotation.x = Math.PI / 2;
        vFrame.rotation.z = Math.PI * 0.13;
        vFrame.position.set(0, vy, 0.15);
        headGroup.add(vFrame);
      }

      // Glowing Cyber Headphones + Overhead Arch
      const hpArch = new THREE.Mesh(new THREE.TorusGeometry(11.0, 1.15, 8, 24, Math.PI), glossy(0x1e293b, 0.75, 0.22));
      hpArch.position.set(0, 0.8, 0);
      this._addOutline(hpArch, 1.07);
      headGroup.add(hpArch);

      const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.28, 2.05, 2.6) });
      for (const s of [-1, 1]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.0, 3.0, 18), glossy(0x0f172a, 0.78, 0.2));
        cup.rotation.z = Math.PI / 2;
        cup.position.set(s * 10.6, 0.4, 0);
        this._addOutline(cup, 1.07);

        const ledRing = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.55, 8, 20), ledMat);
        ledRing.rotation.y = Math.PI / 2;
        ledRing.position.set(s * 12.2, 0.4, 0);
        headGroup.add(cup, ledRing);
      }
    } else if (f.style.headGear === 'helmet') {
      // ARMOR: Rounded Mecha Knight Helmet + Glowing Golden V-Crest!
      const helmMat = glossy(pal.main, 0.65, 0.22);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(11.15, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), helmMat);
      dome.scale.set(1.05, 1.0, 1.04);
      dome.rotation.x = -0.14;
      dome.position.set(0, 0.8, -0.2);
      dome.castShadow = true;
      this._addOutline(dome, 1.055);
      headGroup.add(dome);

      // Sculpted Armored Cheek Guards framing the anime face
      for (const s of [-1, 1]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(3.2, 8.6, 8.4), helmMat);
        cheek.position.set(s * 10.2, -2.2, 2.2);
        cheek.rotation.y = s * -0.22;
        this._addOutline(cheek, 1.07);
        headGroup.add(cheek);
      }

      // Dorsal Knight Helmet Fin Crest
      const crestFin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 6.2, 13.5), trimMat);
      crestFin.position.set(0, 11.4, -0.8);
      crestFin.rotation.x = -0.12;
      this._addOutline(crestFin, 1.08);
      headGroup.add(crestFin);

      // Iconic Glowing Golden Mecha V-Crest!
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

    // Attach held Giant Hammer + Ice/Mega Head-Bomb from items.js!
    const extraHeld = buildHeldItemMeshes(THREE);
    if (extraHeld.hammer) { rArm.add(extraHeld.hammer); rArm.userData.hammer = extraHeld.hammer; }
    const headBomb2 = buildHeldHeadBomb(THREE);
    headBomb2.position.set(0, 34 * sc.h, 2);
    body.add(headBomb2);
    heldBomb.visible = false;

    // Anime-Inspired Skin Headgear / Flowing Hero Cape / Energy Aura override (Straw Hat, Super Spikes, Bald+Cape, Shinobi Plate!)
    let animeCape = null, animeAura = null;
    if (pal.headGearOverride || pal.capeColor || pal.auraColor) {
      if (pal.headGearOverride) {
        // Clear style hair/headgear extras while keeping base head sphere, ears, and face decal (children 0..4)
        for (let ci = headGroup.children.length - 1; ci >= 0; ci--) {
          const ch = headGroup.children[ci];
          if (ch !== headSphere && ch !== faceDecal && ci >= 4) headGroup.remove(ch);
        }
      }
      const res = buildAnimeHeadgear(THREE, headGroup, body, f.style.headGear, pal, hairMat, toon, glossy);
      if (res) {
        if (res.ribbon) ribbon = res.ribbon;
        animeCape = res.cape || null;
        animeAura = res.aura || null;
      }
    }

    body.add(headGroup);

    // =========================================================================
    // 5. 3D ATTACK SLASH TRAIL MESH (Blooms on Attacks & Specials!)
    // =========================================================================
    const slashGeo = new THREE.RingGeometry(24, 48, 28, 1, 0, Math.PI * 1.15);
    slashGeo.rotateX(-Math.PI / 2);
    const slashMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.2, 1.4, 0.3), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false
    });
    const slashMesh = new THREE.Mesh(slashGeo, slashMat);
    slashMesh.position.set(0, 4, 14);
    body.add(slashMesh);

    // =========================================================================
    // 6. ENERGY GUARD SPHERE & AMPED GOLDEN AURA RING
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

    this.entitiesGroup.add(root);
    return {
      root, body, lLeg, rLeg, lArm, rArm, headGroup, faceMat,
      faces: { normal: faceNormal, shout: faceShout, hurt: faceHurt },
      ribbon, ribbonSegments, cape: animeCape, aura: animeAura,
      wingsL, wingsR, heldBomb: headBomb2, slashMesh, slashMat, guardSphere, ampRing,
      flashMaterials: [mainMat, torsoMat, subMat, skinMat]
    };
  }

  syncAndRender(game, camState, stage) {
    this.buildStage(stage);

    // Camera Update + Keep Shadow Frustum Centered on Action
    this.camera.position.set(camState.x + camState.shakeX, camState.y + camState.shakeY, camState.z);
    this.camera.lookAt(camState.tx, camState.ty, camState.tz);
    this.camera.updateMatrixWorld();
    this.sunLight.position.set(camState.tx + 260, 520, camState.tz + 260);
    this.sunLight.target.position.set(camState.tx, 0, camState.tz);
    this.sunLight.target.updateMatrixWorld();

    // Animate Background Clouds, Torches & Architectural Landmarks
    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * 0.016;
      if (c.mesh.position.x > 850) c.mesh.position.x = -850;
    }
    for (const fl of this.torchFlames) {
      const f = Math.sin(game.time * 15 + fl.phase) * 0.16;
      fl.outer.scale.set(1 + f * 0.5, 1 + f, 1 + f * 0.5);
      fl.inner.scale.set(1 - f * 0.4, 1 + f * 0.8, 1 - f * 0.4);
    }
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
      }
    }

    // Sync Fighter Rigs
    const aliveIds = new Set();
    let playerRef = null, lockRef = null;
    for (const f of game.fighters) {
      const key = `${f.id}_${f.style.id}_${f.accessory.id}_${f.palette.id}`;
      aliveIds.add(key);
      if (!this.fighterMeshes.has(key)) this.fighterMeshes.set(key, this._createFighterRig(f));
      const rig = this.fighterMeshes.get(key);

      const visible = !f.eliminated && f.state !== 'dead' && !(f.invuln > 0 && f.state !== 'roll' && Math.floor(game.time * 18) % 2 === 0);
      rig.root.visible = visible;
      if (!visible) continue;

      if (f.isPlayer) playerRef = f;
      if (f.id === game.lockedTargetId) lockRef = f;

      const p = f.pose;
      rig.root.position.set(f.x, f.y, f.z);
      const sqX = 1 / Math.sqrt(p.sqY);
      rig.body.position.y = 20 + p.bob;
      rig.body.rotation.set(p.bp, f.facing + p.by, p.br, 'YXZ');
      rig.body.scale.set(sqX, p.sqY, sqX);

      rig.lLeg.rotation.x = p.llp;
      rig.rLeg.rotation.x = p.rlp;
      rig.lArm.rotation.set(p.lap, 0, p.lar);
      rig.rArm.rotation.set(p.rap, 0, p.rar);

      // Head tilt back when drinking potion bottle (`f.attackType === 'drink'`)!
      const isDrinking = f.attackType === 'drink' || f.state === 'drink';
      const targetHeadPitch = isDrinking ? -0.42 : 0;
      rig.headGroup.rotation.x += (targetHeadPitch - rig.headGroup.rotation.x) * 0.28;

      // Dynamic Anime Facial Expression Swap
      const expr = (f.state === 'hurt' || f.state === 'knocked') ? 'hurt'
                 : ((f.state === 'attack' && !isDrinking) || f.state === 'special' || f.chargingSmash > 0.1) ? 'shout' : 'normal';
      if (rig.faceMat.map !== rig.faces[expr]) {
        rig.faceMat.map = rig.faces[expr];
        rig.faceMat.needsUpdate = true;
      }

      // Flash white on hit / charging glow
      const emissiveHex = f.flashTimer > 0 ? 0xffffff : (f.chargingSmash > 0.1 ? 0xef4444 : (f.ampedTimer > 0 ? 0x92400e : 0x000000));
      for (const m of rig.flashMaterials) {
        m.emissive.setHex(emissiveHex);
        m.emissiveIntensity = f.flashTimer > 0 ? 0.9 : (f.chargingSmash > 0.1 ? f.chargingSmash * 0.9 : (f.ampedTimer > 0 ? 0.35 : 0));
      }

      // Animate Headband Twin Tails & Multi-Segment Ninja Scarf
      if (rig.ribbonSegments && rig.ribbonSegments.length) {
        const waveSpd = (f.state === 'dash' || !f.onGround) ? 18 : 11;
        for (const seg of rig.ribbonSegments) {
          seg.mesh.rotation.x = seg.baseX + Math.sin(f.animTime * waveSpd + seg.phase) * seg.amp;
          seg.mesh.rotation.z = Math.cos(f.animTime * (waveSpd * 0.7) + seg.phase) * (seg.amp * 0.45);
        }
      } else if (rig.ribbon) {
        rig.ribbon.rotation.x = Math.sin(f.animTime * 12) * 0.35;
      }

      // Dynamic Aero-Wing Flapping (faster in air or during special!)
      if (rig.wingsL && rig.wingsR) {
        const flapSpd = (!f.onGround || f.state === 'special') ? 18 : 10;
        const flapAmp = (!f.onGround || f.state === 'special') ? 0.46 : 0.28;
        const fl = Math.sin(f.animTime * flapSpd) * flapAmp;
        rig.wingsL.rotation.y = -0.34 + fl;
        rig.wingsR.rotation.y =  0.34 - fl;
        rig.wingsL.rotation.z = fl * 0.22;
        rig.wingsR.rotation.z = -fl * 0.22;
      }

      // Animate Flowing Hero Cape & Golden Energy Aura (Caped Baldy, Turtle Master Gi, Golden Champion!)
      if (rig.cape) {
        const moveBoost = (f.state === 'dash' || !f.onGround) ? 0.42 : (f.state === 'move' ? 0.22 : 0.08);
        rig.cape.rotation.x = moveBoost + Math.sin(f.animTime * 11) * 0.14;
      }
      if (rig.aura) {
        rig.aura.rotation.y = game.time * 2.6;
        const ap = 1 + Math.sin(game.time * 12) * 0.07;
        rig.aura.scale.set(ap, 1 + Math.sin(game.time * 9) * 0.1, ap);
      }

      // Weapons & Held Bottle Visibility
      const isHeadCarry = !!(f.weapon && (f.weapon.type === 'bomb' || f.weapon.type === 'iceOrb'));
      rig.heldBomb.visible = isHeadCarry;
      if (isHeadCarry && rig.heldBomb.userData?.setType) rig.heldBomb.userData.setType(f.weapon.type);
      if (rig.rArm.userData.bat) rig.rArm.userData.bat.visible = !!(f.weapon && f.weapon.type === 'bat');
      if (rig.rArm.userData.hammer) rig.rArm.userData.hammer.visible = !!(f.weapon && f.weapon.type === 'hammer');
      if (rig.rArm.userData.pistol) rig.rArm.userData.pistol.visible = !!(f.weapon && f.weapon.type === 'pistol');
      if (rig.rArm.userData.bottle) rig.rArm.userData.bottle.visible = !!(f.weapon && f.weapon.type === 'bottle');
      if (rig.rArm.userData.emptyBottle) rig.rArm.userData.emptyBottle.visible = !!(f.weapon && f.weapon.type === 'emptyBottle');

      // 3D Blooming Attack Slash Arc (suppressed during drink animation!)
      if ((f.state === 'attack' || f.state === 'special') && !isDrinking) {
        const prog = 1 - f.stateTimer / Math.max(0.01, f.attackDur);
        if (prog > 0.14 && prog < 0.86) {
          const a = Math.sin(((prog - 0.14) / 0.72) * Math.PI);
          const isSp = f.state === 'special';
          const isHv = ['heavy', 'batHeavy', 'hammerHeavy', 'light3', 'light4', 'sweep', 'dashHeavy', 'chargeSmash', 'counter', 'launcher'].includes(f.attackType);
          const scSlash = isSp ? 1.55 : (isHv ? 1.2 : 0.88);
          rig.slashMesh.scale.set(scSlash, 1, scSlash);
          rig.slashMesh.rotation.y = prog * (isSp ? 8 : 4.2);
          rig.slashMat.opacity = a * 0.92;
          const baseCol = isSp ? f.accessory.color : (f.attackType === 'counter' ? '#fde047' : (f.trailColor || (isHv ? '#f97316' : '#fef08a')));
          const col = new THREE.Color(baseCol);
          rig.slashMat.color.copy(col).multiplyScalar(1.85);
        } else rig.slashMat.opacity = 0;
      } else rig.slashMat.opacity = 0;

      // Guard Bubble & AMPED Ring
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
    }

    // Cleanup old lobby/match fighter meshes
    for (const [k, rig] of this.fighterMeshes.entries()) {
      if (!aliveIds.has(k)) { this.entitiesGroup.remove(rig.root); this.fighterMeshes.delete(k); }
    }

    // Floor Reticle Rings
    if (playerRef && game.phase !== 'lobby') {
      this.playerRing.visible = true;
      this.playerRing.position.set(playerRef.x, Math.max(1.2, playerRef.y > -5 ? 1.5 : -999), playerRef.z);
      const pulse = 1 + Math.sin(game.time * 7) * 0.06;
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

    // Sync Arena Items (All 7 GetAmped Items via items.js!)
    const activeItems = new Set();
    for (const it of game.items) {
      activeItems.add(it);
      if (!this.itemMeshes.has(it)) {
        const g = buildArenaItemMesh(THREE, it);
        g.userData.spinner = g.children[0];
        this.entitiesGroup.add(g);
        this.itemMeshes.set(it, g);
      }
      const g = this.itemMeshes.get(it);
      g.position.set(it.x, it.y + 12 + Math.sin(game.time * 4 + it.rot) * 4, it.z);
      if (g.userData.spinner) g.userData.spinner.rotation.y = it.rot;
    }
    for (const [it, g] of this.itemMeshes.entries()) {
      if (!activeItems.has(it)) { this.entitiesGroup.remove(g); this.itemMeshes.delete(it); }
    }

    // Sync Projectiles (Nova Buster, Plasma Lasers, Spinning Empty Bottles, Hammers, Frost Bombs!)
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
        } else if (p.kind === 'emptyBottle' || p.weaponType === 'emptyBottle') {
          m = buildItemModel(THREE, 'emptyBottle');
        } else if (p.kind === 'iceOrb' || p.weaponType === 'iceOrb') {
          m = buildItemModel(THREE, 'iceOrb');
        } else if (p.weaponType === 'hammer' || p.weaponType === 'bat' || p.weaponType === 'bottle' || p.weaponType === 'pistol') {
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
      if (p.kind === 'laser') {
        m.rotation.y = Math.atan2(p.vx, p.vz);
      } else if (p.kind !== 'nova') {
        m.rotation.x += 0.25;
        m.rotation.z += 0.19;
      }
    }
    for (const [p, m] of this.projMeshes.entries()) {
      if (!activeProjs.has(p)) { this.entitiesGroup.remove(m); this.projMeshes.delete(p); }
    }

    // Sync 3D Shockwave Rings
    let rIdx = 0;
    for (const pt of game.particles) {
      if (pt.type !== 'ring') continue;
      if (rIdx >= this.ringMeshes.length) {
        const rm = this._makeGlowRing(0.76, 1.0, 0xffffff, 0.9);
        this.vfxGroup.add(rm);
        this.ringMeshes.push(rm);
      }
      const rm = this.ringMeshes[rIdx++];
      rm.visible = true;
      rm.position.set(pt.x, pt.y + 2, pt.z);
      rm.scale.set(pt.radius, 1, pt.radius);
      rm.material.color.set(pt.color).multiplyScalar(1.6);
      rm.material.opacity = Math.max(0, pt.life / pt.maxLife) * 0.9;
    }
    for (let i = rIdx; i < this.ringMeshes.length; i++) this.ringMeshes[i].visible = false;

    // Render Scene (Composer with Selective HDR Bloom in HD mode, Direct Renderer in Lite mode)
    if (this.highQuality) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  projectToScreen(wx, wy, wz) {
    const v = new THREE.Vector3(wx, wy, wz).project(this.camera);
    if (v.z > 1) return null;
    const dist = this.camera.position.distanceTo(new THREE.Vector3(wx, wy, wz));
    return {
      x: (v.x * 0.5 + 0.5) * this.width,
      y: (-v.y * 0.5 + 0.5) * this.height,
      scale: (this.height * 0.85) / Math.max(40, dist)
    };
  }
}
