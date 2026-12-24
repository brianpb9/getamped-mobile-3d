import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { getToonGradient, getFaceTexture, getTorsoTexture, getArenaFloorTexture } from './textures.js';

export class Scene3D {
  constructor(container) {
    this.container = container;
    this.highQuality = true;
    this.width = Math.max(300, window.innerWidth);
    this.height = Math.max(300, window.innerHeight);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, this.width / this.height, 10, 3200);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // Post-processing with true HDR selective UnrealBloom (threshold > 1.0 so ONLY emissive VFX/weapons bloom!)
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.44, 0.42, 1.05);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    // Studio-quality 3-point Arcade Lighting + Real-time Soft Shadows
    this.hemiLight = new THREE.HemisphereLight(0xbbe6ff, 0x9a6b3c, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff6e0, 1.45);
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

    // Cool/Golden Rim Backlight for crisp anime silhouette pop!
    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.85);
    this.rimLight.position.set(-220, 260, -280);
    this.scene.add(this.rimLight);

    this.accentPoint = new THREE.PointLight(0xff7b00, 0, 520);
    this.accentPoint.position.set(0, 65, 0);
    this.scene.add(this.accentPoint);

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

  _makeGlowRing(inner, outer, color, opacity) {
    const geo = new THREE.RingGeometry(inner, outer, 36);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false
    });
    return new THREE.Mesh(geo, mat);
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

    // Sky Dome Gradient Shader (vibrant anime sky even from downward battle camera!)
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
    this.envGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1800, 24, 16), skyMat));

    // Lighting tuning per Stage Theme (far linear fog keeps arena & fighters 100% razor-crisp!)
    if (stage.theme === 'sky') {
      this.scene.fog = new THREE.Fog(0x38bdf8, 920, 2100);
      this.hemiLight.color.setHex(0xdbeafe);
      this.hemiLight.groundColor.setHex(0x92400e);
      this.sunLight.color.setHex(0xfff7ed);
      this.sunLight.intensity = 1.45;
      this.rimLight.color.setHex(0x38bdf8);
      this.accentPoint.intensity = 0;

      // Glowing 3D Sun Orb in sky
      const sunOrb = new THREE.Mesh(
        new THREE.SphereGeometry(58, 16, 16),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.3, 0.65), fog: false })
      );
      sunOrb.position.set(340, 420, -680);
      this.envGroup.add(sunOrb);

      // Volumetric 3D Fluffy Clouds!
      const cloudMat = new THREE.MeshToonMaterial({ color: 0xf0f9ff, gradientMap: getToonGradient(), transparent: true, opacity: 0.92 });
      for (let i = 0; i < 10; i++) {
        const cg = new THREE.Group();
        for (let k = 0; k < 3; k++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(28 + (k === 1 ? 14 : 0), 12, 10), cloudMat);
          puff.position.set((k - 1) * 28, k === 1 ? 8 : 0, (k % 2) * 8);
          puff.scale.set(1.4, 0.65, 1.0);
          cg.add(puff);
        }
        cg.position.set(-700 + i * 165, -85 + (i % 3) * 95, -460 - (i % 4) * 90);
        this.envGroup.add(cg);
        this.clouds.push({ mesh: cg, speed: 12 + (i % 3) * 6 });
      }
    } else if (stage.theme === 'cyber') {
      this.scene.fog = new THREE.Fog(0x0f172a, 860, 2000);
      this.hemiLight.color.setHex(0x38bdf8);
      this.hemiLight.groundColor.setHex(0x701a75);
      this.sunLight.color.setHex(0xe0f2fe);
      this.sunLight.intensity = 1.35;
      this.rimLight.color.setHex(0xf472b6);
      this.accentPoint.color.setHex(0x06b6d4);
      this.accentPoint.intensity = 1.5;

      // 3D Neon City Towers in background
      const bMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.4 });
      const nCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.6, 1.8) });
      const nPink = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.4, 1.1) });
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2;
        const r = 640 + (i % 3) * 90;
        const bh = 220 + (i * 47) % 240;
        const tower = new THREE.Mesh(new THREE.BoxGeometry(75, bh, 75), bMat);
        tower.position.set(Math.cos(ang) * r, bh * 0.5 - 220, Math.sin(ang) * r);
        this.envGroup.add(tower);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(78, 8, 78), i % 2 === 0 ? nCyan : nPink);
        strip.position.set(tower.position.x, tower.position.y + bh * 0.42, tower.position.z);
        this.envGroup.add(strip);
      }
    } else {
      this.scene.fog = new THREE.Fog(0x450a0a, 860, 2000);
      this.hemiLight.color.setHex(0xfdba74);
      this.hemiLight.groundColor.setHex(0xea580c);
      this.sunLight.color.setHex(0xffedd5);
      this.sunLight.intensity = 1.4;
      this.rimLight.color.setHex(0xf97316);
      this.accentPoint.color.setHex(0xf97316);
      this.accentPoint.intensity = 2.4;

      // Glowing Lava Sea far below
      const lava = new THREE.Mesh(
        new THREE.PlaneGeometry(2400, 2400),
        new THREE.MeshBasicMaterial({ color: 0xc2410c })
      );
      lava.rotation.x = -Math.PI / 2;
      lava.position.y = -210;
      this.envGroup.add(lava);
    }

    // Build Arena Platforms with HD 1024px Floor Textures & Real Shadows!
    const floorTex = getArenaFloorTexture(stage.theme);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex, roughness: stage.theme === 'sky' ? 0.38 : 0.45, metalness: stage.theme === 'cyber' ? 0.35 : 0.1
    });
    const sideMat = new THREE.MeshStandardMaterial({ color: stage.side, roughness: 0.65, metalness: 0.2 });
    const underMat = new THREE.MeshStandardMaterial({ color: stage.sideDark, roughness: 0.85 });
    const trimMat = stage.theme === 'sky'
      ? new THREE.MeshStandardMaterial({ color: stage.trim, roughness: 0.3, metalness: 0.6 })
      : new THREE.MeshStandardMaterial({ color: stage.trim, emissive: stage.trim, emissiveIntensity: 1.4, roughness: 0.2 });

    for (const p of stage.platforms) {
      if (p.isMain) {
        // Textured Deck Surface
        const top = new THREE.Mesh(new THREE.BoxGeometry(p.w, 6, p.d), [sideMat, sideMat, floorMat, sideMat, sideMat, sideMat]);
        top.position.set(p.x, p.y - 3, p.z);
        top.receiveShadow = true;
        this.stageGroup.add(top);

        // Metallic/Neon Rim Bezel
        const rim = new THREE.Mesh(new THREE.BoxGeometry(p.w + 6, 8, p.d + 6), trimMat);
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
        // Ornate Marble Pillar + Brazier + Glowing Bloom Torch!
        const marble = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.1 });
        const base = new THREE.Mesh(new THREE.BoxGeometry(p.w, 12, p.d), marble);
        base.position.set(p.x, p.y - p.h + 6, p.z); base.castShadow = true; base.receiveShadow = true;
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(p.w * 0.38, p.w * 0.42, p.h - 18, 16), marble);
        shaft.position.set(p.x, p.y - p.h * 0.5, p.z); shaft.castShadow = true; shaft.receiveShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(p.w + 4, 10, p.d + 4), trimMat);
        cap.position.set(p.x, p.y - 5, p.z); cap.castShadow = true; cap.receiveShadow = true;
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(14, 9, 9, 12), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 }));
        bowl.position.set(p.x, p.y + 4.5, p.z);
        // Bloom-triggering Torch Flame!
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

  // Build Articulated High-Detail Chibi Fighter Rig with HD Textures & Bloom Gear
  _createFighterRig(f) {
    const grad = getToonGradient();
    const pal = f.palette, sc = f.style.bodyScale;
    const toon = (col, extra = {}) => new THREE.MeshToonMaterial({ color: col, gradientMap: grad, ...extra });
    const glossy = (col, metal = 0.55, rough = 0.28) => new THREE.MeshStandardMaterial({ color: col, metalness: metal, roughness: rough });

    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const torsoTex = getTorsoTexture(pal.main, pal.sub, pal.trim, f.style.id);
    const mainMat = toon(pal.main);
    const torsoMat = new THREE.MeshToonMaterial({ map: torsoTex, gradientMap: grad });
    const subMat = toon(pal.sub);
    const skinMat = toon(pal.skin);
    const trimMat = glossy(pal.trim, 0.5, 0.3);
    const hairMat = toon(pal.hair);

    // 1. Torso
    const tw = 16 * sc.w, th = 16 * sc.h, td = 12 * sc.d;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), [mainMat, mainMat, mainMat, mainMat, torsoMat, mainMat]);
    torso.position.y = 2; torso.castShadow = true; torso.receiveShadow = true;
    body.add(torso);

    if (f.style.id === 'armor') {
      const core = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.9, 2.4) }));
      core.position.set(0, 4, td * 0.5 + 0.5); body.add(core);
      for (const s of [-1, 1]) {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(6.2, 14, 12), trimMat);
        pauldron.position.set(s * (tw * 0.5 + 2.5), 7.5, 0); pauldron.scale.set(1.1, 0.85, 1.1); pauldron.castShadow = true;
        body.add(pauldron);
      }
    } else if (f.style.id === 'esper') {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(tw * 0.55, tw * 0.58, 4.5, 16), subMat);
      collar.position.set(0, 9.5, 0); body.add(collar);
    }

    // 2. Smooth Articulated Legs & Sneakers
    const makeLeg = (sx) => {
      const pivot = new THREE.Group(); pivot.position.set(sx, -5.5, 0);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(3.4 * sc.w, 6.5, 8, 12), subMat);
      leg.position.y = -6.5; leg.castShadow = true;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(7.2 * sc.w, 4.8, 10.6 * sc.d), trimMat);
      shoe.position.set(0, -12.5, 2); shoe.castShadow = true;
      pivot.add(leg, shoe);
      body.add(pivot);
      return pivot;
    };
    const lLeg = makeLeg(-4.6 * sc.w);
    const rLeg = makeLeg( 4.6 * sc.w);

    // 3. Smooth Articulated Arms + Iconic Accessories
    const armX = tw * 0.5 + 4.4;
    const makeArm = (side) => {
      const pivot = new THREE.Group(); pivot.position.set(side * armX, 6.5, 0);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(3.1, 6.5, 8, 12), mainMat);
      arm.position.y = -5.5; arm.castShadow = true;
      pivot.add(arm);

      if (f.accessory.id === 'blaze') {
        const glove = new THREE.Mesh(new THREE.SphereGeometry(6.2, 16, 14), glossy(0xff5722, 0.3, 0.25));
        glove.position.set(0, -12, 1.2); glove.castShadow = true;
        const glow = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.5, 0.2) }));
        glow.position.set(0, -12, 4.8);
        pivot.add(glove, glow);
      } else if (side > 0 && f.accessory.id === 'cannon') {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.4, 17, 16), glossy(0x6d28d9, 0.7, 0.22));
        barrel.rotation.x = Math.PI / 2; barrel.position.set(0.5, -11, 6); barrel.castShadow = true;
        const muzzle = new THREE.Mesh(new THREE.SphereGeometry(3.8, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.55, 1.8) }));
        muzzle.position.set(0.5, -11, 14.5);
        pivot.add(barrel, muzzle);
      } else {
        const fist = new THREE.Mesh(new THREE.SphereGeometry(3.6, 12, 10), skinMat);
        fist.position.set(0, -11.5, 0.5); fist.castShadow = true;
        pivot.add(fist);
      }

      if (side > 0 && f.accessory.id === 'katana') {
        const hilt = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 2.2, 12), glossy(0xfacc15, 0.8, 0.2));
        hilt.rotation.x = Math.PI / 2; hilt.position.set(0.5, -11.5, 4);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, 26), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.85, 2.5) }));
        blade.position.set(0.5, -11.5, 17.5);
        pivot.add(hilt, blade);
      }

      // Held Pickup Weapon slots on right hand
      if (side > 0) {
        const batMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 1.8, 26, 12), glossy(0xd97706, 0.2, 0.35));
        batMesh.rotation.x = Math.PI / 2; batMesh.position.set(0.6, -11, 14); batMesh.visible = false;
        const pistolMesh = new THREE.Mesh(new THREE.BoxGeometry(4.5, 6.5, 14), glossy(0x06b6d4, 0.7, 0.2));
        pistolMesh.position.set(0.6, -11, 10); pistolMesh.visible = false;
        pivot.add(batMesh, pistolMesh);
        pivot.userData.bat = batMesh;
        pivot.userData.pistol = pistolMesh;
      }

      body.add(pivot);
      return pivot;
    };
    const lArm = makeArm(-1);
    const rArm = makeArm( 1);

    // Held Bomb above head
    const heldBomb = new THREE.Mesh(new THREE.SphereGeometry(7.2, 16, 14), glossy(0x1e293b, 0.6, 0.25));
    heldBomb.position.set(0, 34 * sc.h, 2); heldBomb.visible = false;
    body.add(heldBomb);

    // Wind Wings (animated dual aero blades!)
    let wingsL = null, wingsR = null;
    if (f.accessory.id === 'wings') {
      const wingMat = glossy(0x10b981, 0.35, 0.25);
      const wingGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.1, 1.3) });
      const mkWing = (s) => {
        const g = new THREE.Group(); g.position.set(s * 6, 7, -7);
        const w1 = new THREE.Mesh(new THREE.BoxGeometry(19, 6.5, 2.2), wingMat); w1.position.set(s * 9, 2, 0); w1.rotation.z = s * -0.25;
        const w2 = new THREE.Mesh(new THREE.BoxGeometry(14, 4.2, 1.6), wingGlow); w2.position.set(s * 7, -3, -0.5); w2.rotation.z = s * -0.14;
        g.add(w1, w2); body.add(g); return g;
      };
      wingsL = mkWing(-1); wingsR = mkWing(1);
    }

    // 4. HD Textured Anime Chibi Head (Live Expression Swapping!)
    const headY = 19 * sc.h;
    const headGroup = new THREE.Group(); headGroup.position.y = headY;
    const isVisor = f.style.headGear === 'visor';
    const faceNormal = getFaceTexture(pal.skin, pal.hair, pal.main, 'normal', isVisor);
    const faceShout  = getFaceTexture(pal.skin, pal.hair, pal.main, 'shout', isVisor);
    const faceHurt   = getFaceTexture(pal.skin, pal.hair, pal.main, 'hurt', isVisor);
    const faceMat = new THREE.MeshToonMaterial({ map: faceNormal, gradientMap: grad });
    const headBox = new THREE.Mesh(new THREE.BoxGeometry(17.5, 16.5, 16.5), [skinMat, skinMat, hairMat, skinMat, faceMat, hairMat]);
    headBox.castShadow = true; headBox.receiveShadow = true;
    headGroup.add(headBox);

    // Hair / Headgear Sculpting
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(18.6, 5.2, 17.6), hairMat);
    hairTop.position.set(0, 7.2, -0.5); hairTop.castShadow = true;
    headGroup.add(hairTop);

    let ribbon = null;
    if (f.style.headGear === 'headband') {
      for (const sx of [-5, 0, 5]) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(4.4, 9.5, 8), hairMat);
        spike.position.set(sx, 11.5, 1.5); spike.rotation.z = sx * -0.07; spike.rotation.x = -0.2;
        headGroup.add(spike);
      }
      const band = new THREE.Mesh(new THREE.BoxGeometry(19, 3.6, 18), toon(0xef4444));
      band.position.set(0, 4.6, 0); headGroup.add(band);
      ribbon = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.2, 11), toon(0xef4444));
      ribbon.position.set(0, 3.2, -12.5); headGroup.add(ribbon);
    } else if (f.style.headGear === 'visor') {
      for (const s of [-1, 1]) {
        const hp = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 3.2, 14), glossy(0x0ea5e9, 0.7, 0.2));
        hp.rotation.z = Math.PI / 2; hp.position.set(s * 9.8, 0.5, 0); headGroup.add(hp);
      }
    } else if (f.style.headGear === 'helmet') {
      const helm = new THREE.Mesh(new THREE.BoxGeometry(19.6, 8.2, 18.8), glossy(pal.main, 0.6, 0.25));
      helm.position.set(0, 5.8, 0); headGroup.add(helm);
      const crest = new THREE.Mesh(new THREE.ConeGeometry(3.2, 10, 8), trimMat);
      crest.position.set(0, 12.2, 1); headGroup.add(crest);
      const vHorn = new THREE.Mesh(new THREE.BoxGeometry(12, 2.4, 2.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 0.5) }));
      vHorn.position.set(0, 6.8, 9.5); headGroup.add(vHorn);
    } else if (f.style.headGear === 'scarf') {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(6.5, 9.5, 8), hairMat);
      spike.position.set(0, 11, -3); spike.rotation.x = -0.5; headGroup.add(spike);
      const scarf = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 10.2, 4.6, 14), toon(0xf43f5e));
      scarf.position.set(0, -8.5, 0); headGroup.add(scarf);
      ribbon = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 13.5), toon(0xf43f5e));
      ribbon.position.set(-2.5, -10.5, -10.5); headGroup.add(ribbon);
    }
    body.add(headGroup);

    // 5. 3D Attack Slash Trail Mesh (Blooms on Attacks & Specials!)
    const slashGeo = new THREE.RingGeometry(24, 48, 28, 1, 0, Math.PI * 1.15);
    slashGeo.rotateX(-Math.PI / 2);
    const slashMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.2, 1.4, 0.3), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false
    });
    const slashMesh = new THREE.Mesh(slashGeo, slashMat);
    slashMesh.position.set(0, 4, 14);
    body.add(slashMesh);

    // 6. Energy Guard Sphere & AMPED Golden Aura Ring
    const guardSphere = new THREE.Mesh(
      new THREE.SphereGeometry(28, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, depthWrite: false })
    );
    guardSphere.position.y = 24; guardSphere.visible = false;
    root.add(guardSphere);

    const ampRing = this._makeGlowRing(24, 31, new THREE.Color(2.4, 1.9, 0.3), 0.9);
    ampRing.position.y = 6; ampRing.visible = false;
    root.add(ampRing);

    this.entitiesGroup.add(root);
    return {
      root, body, lLeg, rLeg, lArm, rArm, headGroup, faceMat,
      faces: { normal: faceNormal, shout: faceShout, hurt: faceHurt },
      ribbon, wingsL, wingsR, heldBomb, slashMesh, slashMat, guardSphere, ampRing,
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

    // Animate Background Clouds & Torches
    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * 0.016;
      if (c.mesh.position.x > 850) c.mesh.position.x = -850;
    }
    for (const fl of this.torchFlames) {
      const f = Math.sin(game.time * 15 + fl.phase) * 0.16;
      fl.outer.scale.set(1 + f * 0.5, 1 + f, 1 + f * 0.5);
      fl.inner.scale.set(1 - f * 0.4, 1 + f * 0.8, 1 - f * 0.4);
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

      // Dynamic Anime Facial Expression Swap!
      const expr = (f.state === 'hurt' || f.state === 'knocked') ? 'hurt'
                 : (f.state === 'attack' || f.state === 'special' || f.chargingSmash > 0.1) ? 'shout' : 'normal';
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

      if (rig.ribbon) rig.ribbon.rotation.x = Math.sin(f.animTime * 12) * 0.35;
      if (rig.wingsL && rig.wingsR) {
        const fl = Math.sin(f.animTime * 10) * 0.3;
        rig.wingsL.rotation.y = -0.3 + fl;
        rig.wingsR.rotation.y =  0.3 - fl;
      }

      // Weapons visibility
      rig.heldBomb.visible = !!(f.weapon && f.weapon.type === 'bomb');
      if (rig.rArm.userData.bat) rig.rArm.userData.bat.visible = !!(f.weapon && f.weapon.type === 'bat');
      if (rig.rArm.userData.pistol) rig.rArm.userData.pistol.visible = !!(f.weapon && f.weapon.type === 'pistol');

      // 3D Blooming Attack Slash Arc!
      if (f.state === 'attack' || f.state === 'special') {
        const prog = 1 - f.stateTimer / Math.max(0.01, f.attackDur);
        if (prog > 0.14 && prog < 0.86) {
          const a = Math.sin(((prog - 0.14) / 0.72) * Math.PI);
          const isSp = f.state === 'special';
          const isHv = ['heavy','batHeavy','light3','light4','sweep','dashHeavy','chargeSmash','counter','launcher'].includes(f.attackType);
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

    // Sync Arena Items
    const activeItems = new Set();
    for (const it of game.items) {
      activeItems.add(it);
      if (!this.itemMeshes.has(it)) {
        const g = new THREE.Group();
        let mesh;
        if (it.type === 'bat') {
          mesh = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.0, 26, 12), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35 }));
          mesh.rotation.z = 0.6;
        } else if (it.type === 'bomb') {
          mesh = new THREE.Mesh(new THREE.SphereGeometry(8.5, 16, 14), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.25 }));
          const spark = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 0.5, 0.2) }));
          spark.position.y = 9.5; g.add(spark);
        } else if (it.type === 'pistol') {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(5, 8, 16), new THREE.MeshStandardMaterial({ color: 0x06b6d4, metalness: 0.7, roughness: 0.2 }));
        } else {
          mesh = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 15, 14), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.25, emissive: 0x15803d, emissiveIntensity: 0.4 }));
        }
        mesh.castShadow = true;
        const halo = this._makeGlowRing(12, 16, it.color, 0.75);
        halo.position.y = -10;
        g.add(mesh, halo);
        this.entitiesGroup.add(g);
        this.itemMeshes.set(it, g);
      }
      const g = this.itemMeshes.get(it);
      g.position.set(it.x, it.y + 12 + Math.sin(game.time * 4 + it.rot) * 4, it.z);
      g.children[0].rotation.y = it.rot;
    }
    for (const [it, g] of this.itemMeshes.entries()) {
      if (!activeItems.has(it)) { this.entitiesGroup.remove(g); this.itemMeshes.delete(it); }
    }

    // Sync Projectiles (Blooming Nova Buster & Plasma Lasers!)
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
        } else {
          m = new THREE.Mesh(new THREE.SphereGeometry(8.5, 14, 12), new THREE.MeshStandardMaterial({ color: p.color, metalness: 0.5, roughness: 0.3 }));
        }
        this.entitiesGroup.add(m);
        this.projMeshes.set(p, m);
      }
      const m = this.projMeshes.get(p);
      m.position.set(p.x, p.y, p.z);
      if (p.kind === 'laser') m.rotation.y = Math.atan2(p.vx, p.vz);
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

    // Render Scene (Composer with Bloom in HD mode, Direct Renderer in Lite mode)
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
