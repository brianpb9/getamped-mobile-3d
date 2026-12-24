import * as THREE from 'three';

const cache = new Map();

// 4-Band Smooth Anime Toon Gradient Map
export function getToonGradient() {
  if (cache.has('toonGrad')) return cache.get('toonGrad');
  const data = new Uint8Array([
    125, 125, 125, 255,
    175, 175, 175, 255,
    225, 225, 225, 255,
    255, 255, 255, 255
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  cache.set('toonGrad', tex);
  return tex;
}

// HD 512x512 Anime Chibi Face Texture (normal / shout / hurt / visor)
export function getFaceTexture(skinHex, hairHex, eyeHex, expr = 'normal', isVisor = false) {
  const key = `face_${skinHex}_${hairHex}_${eyeHex}_${expr}_${isVisor}`;
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');

  // Soft warm skin gradient with anime cheek lighting
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, skinHex);
  bg.addColorStop(1, skinHex);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle top hair shadow on forehead
  const sh = ctx.createLinearGradient(0, 0, 0, 145);
  sh.addColorStop(0, 'rgba(15, 23, 42, 0.24)');
  sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, 512, 145);

  // Soft rosy anime cheeks
  for (const cx of [118, 394]) {
    const cg = ctx.createRadialGradient(cx, 336, 6, cx, 336, 48);
    cg.addColorStop(0, 'rgba(244, 63, 94, 0.25)');
    cg.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(cx, 336, 48, 0, Math.PI * 2); ctx.fill();
  }

  if (isVisor) {
    // Sleek glowing cyber visor glass across face
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.roundRect(42, 168, 428, 138, 34); ctx.fill();
    const vg = ctx.createLinearGradient(58, 180, 454, 290);
    vg.addColorStop(0, '#0284c7'); vg.addColorStop(0.5, '#38bdf8'); vg.addColorStop(1, '#a5f3fc');
    ctx.fillStyle = vg;
    ctx.beginPath(); ctx.roundRect(58, 182, 396, 110, 26); ctx.fill();
    // Diagonal specular glass glint
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.beginPath();
    ctx.moveTo(110, 182); ctx.lineTo(175, 182); ctx.lineTo(125, 292); ctx.lineTo(72, 292);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(200, 182); ctx.lineTo(226, 182); ctx.lineTo(176, 292); ctx.lineTo(154, 292);
    ctx.closePath(); ctx.fill();
  } else {
    // Expressive HD Anime Eyes!
    const drawEye = (cx, flip) => {
      ctx.save();
      ctx.translate(cx, 255);
      if (expr === 'hurt') {
        // >< wince eyes
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-42 * flip, -34); ctx.lineTo(30 * flip, 0); ctx.lineTo(-42 * flip, 34);
        ctx.stroke();
      } else {
        // White sclera
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.ellipse(0, 0, 50, 58, 0, 0, Math.PI * 2); ctx.fill();
        // Rich iris gradient
        const ig = ctx.createLinearGradient(0, -44, 0, 48);
        ig.addColorStop(0, '#0f172a'); ig.addColorStop(0.55, eyeHex); ig.addColorStop(1, '#38bdf8');
        ctx.fillStyle = ig;
        ctx.beginPath(); ctx.ellipse(flip * 4, 4, 36, 46, 0, 0, Math.PI * 2); ctx.fill();
        // Pupil
        ctx.fillStyle = '#020617';
        ctx.beginPath(); ctx.ellipse(flip * 4, 4, 18, 24, 0, 0, Math.PI * 2); ctx.fill();
        // Crisp anime catchlights
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(-14, -18, 13, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(16, 18, 6.5, 0, Math.PI * 2); ctx.fill();
        // Bold upper eyelash arc
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 18; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 6, 52, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      }
      ctx.restore();
    };
    drawEye(158, 1);
    drawEye(354, -1);

    // Fierce anime eyebrows
    ctx.strokeStyle = hairHex; ctx.lineWidth = 22; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(96, expr === 'shout' ? 148 : 162); ctx.lineTo(212, expr === 'shout' ? 182 : 176);
    ctx.moveTo(416, expr === 'shout' ? 148 : 162); ctx.lineTo(300, expr === 'shout' ? 182 : 176);
    ctx.stroke();
  }

  // Expressive Mouth
  ctx.save();
  ctx.translate(256, 386);
  if (expr === 'shout' || expr === 'hurt') {
    ctx.fillStyle = '#7f1d1d';
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.roundRect(-54, -26, 108, 62, 26); ctx.fill(); ctx.stroke();
    // Upper teeth bar
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.roundRect(-42, -20, 84, 18, 8); ctx.fill();
    // Tongue
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath(); ctx.ellipse(0, 22, 34, 14, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    // Confident anime grin
    ctx.strokeStyle = '#451a03'; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-42, -4); ctx.quadraticCurveTo(0, 24, 46, -10); ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

// HD 512x512 Outfit / Armor / Gi Torso Texture
export function getTorsoTexture(mainHex, subHex, trimHex, styleId) {
  const key = `torso_${mainHex}_${subHex}_${trimHex}_${styleId}`;
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = mainHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle fabric/plate vertical sheen
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  if (styleId === 'fighter') {
    // Martial arts gi V-neck lapel & sash
    ctx.fillStyle = subHex;
    ctx.beginPath(); ctx.moveTo(155, 0); ctx.lineTo(256, 220); ctx.lineTo(357, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = trimHex; ctx.lineWidth = 24;
    ctx.beginPath(); ctx.moveTo(155, 0); ctx.lineTo(256, 220); ctx.lineTo(357, 0); ctx.stroke();
  } else if (styleId === 'armor') {
    // Cyber-knight chest plate seams & rivets
    ctx.strokeStyle = 'rgba(15,23,42,0.55)'; ctx.lineWidth = 14;
    ctx.strokeRect(48, 36, 416, 270);
    ctx.fillStyle = subHex;
    ctx.fillRect(184, 306, 144, 110);
    ctx.strokeStyle = trimHex; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(48, 175); ctx.lineTo(175, 225); ctx.moveTo(464, 175); ctx.lineTo(337, 225); ctx.stroke();
  } else if (styleId === 'esper') {
    // Tech jacket zipper + neon glowing stripes
    ctx.fillStyle = subHex; ctx.fillRect(228, 0, 56, 420);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(248, 0, 16, 420);
    ctx.fillRect(72, 110, 96, 18); ctx.fillRect(344, 110, 96, 18);
  } else {
    // Spy tactical harness X-straps
    ctx.strokeStyle = subHex; ctx.lineWidth = 46;
    ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(472, 380); ctx.moveTo(472, 0); ctx.lineTo(40, 380); ctx.stroke();
    ctx.strokeStyle = trimHex; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(472, 380); ctx.moveTo(472, 0); ctx.lineTo(40, 380); ctx.stroke();
  }

  // Lower belt strip + metallic buckle
  ctx.fillStyle = trimHex; ctx.fillRect(0, 388, 512, 82);
  ctx.fillStyle = '#0f172a'; ctx.fillRect(196, 376, 120, 106);
  ctx.fillStyle = '#fef08a'; ctx.fillRect(216, 394, 80, 70);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

// HD 1024x1024 Arena Deck Texture (Sky Colosseum / Cyber Rooftop / Magma Bridge)
export function getArenaFloorTexture(theme) {
  const key = `floor_${theme}`;
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');

  if (theme === 'sky') {
    // Polished marble tournament tiles
    const n = 8, sz = 1024 / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const edge = (x === 0 || x === n - 1 || y === 0 || y === n - 1);
        ctx.fillStyle = edge
          ? ((x + y) % 2 === 0 ? '#f59e0b' : '#fef3c7')
          : ((x + y) % 2 === 0 ? '#f8fafc' : '#dbeafe');
        ctx.fillRect(x * sz, y * sz, sz, sz);
        // Subtle bevel inner frame
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)'; ctx.lineWidth = 4;
        ctx.strokeRect(x * sz + 2, y * sz + 2, sz - 4, sz - 4);
      }
    }
    // Marble stone vein grain
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)'; ctx.lineWidth = 3;
    for (let i = 0; i < 42; i++) {
      ctx.beginPath();
      const sx = Math.random() * 1024, sy = Math.random() * 1024;
      ctx.moveTo(sx, sy); ctx.bezierCurveTo(sx + 80, sy - 40, sx + 140, sy + 70, sx + 220, sy + 15);
      ctx.stroke();
    }
    // Ornate golden center tournament emblem!
    ctx.save();
    ctx.translate(512, 512);
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 22;
    ctx.beginPath(); ctx.arc(0, 0, 220, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, 0, 175, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.beginPath(); ctx.arc(0, 0, 172, 0, Math.PI * 2); ctx.fill();
    // 8-point tournament star
    ctx.fillStyle = 'rgba(245, 158, 11, 0.52)';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 135 : 58;
      const a = (i * Math.PI) / 8;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (theme === 'cyber') {
    // Dark brushed carbon helipad deck + neon circuits
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 1024, 1024);
    const n = 8, sz = 1024 / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#1e293b' : '#162033';
        ctx.fillRect(x * sz + 4, y * sz + 4, sz - 8, sz - 8);
      }
    }
    // Glowing cyan/magenta border frame
    ctx.strokeStyle = '#06b6d4'; ctx.lineWidth = 24;
    ctx.strokeRect(24, 24, 976, 976);
    ctx.strokeStyle = '#ec4899'; ctx.lineWidth = 8;
    ctx.strokeRect(68, 68, 888, 888);
    // Helipad H Emblem
    ctx.save(); ctx.translate(512, 512);
    ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 20;
    ctx.beginPath(); ctx.arc(0, 0, 210, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-75, -105, 32, 210); ctx.fillRect(43, -105, 32, 210); ctx.fillRect(-75, -16, 150, 32);
    ctx.restore();
  } else {
    // Cracked Volcanic Basalt + Glowing Magma Veins!
    ctx.fillStyle = '#292524'; ctx.fillRect(0, 0, 1024, 1024);
    const n = 8, sz = 1024 / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#44403c' : '#35312e';
        ctx.fillRect(x * sz + 5, y * sz + 5, sz - 10, sz - 10);
      }
    }
    // Glowing lava veins
    ctx.strokeStyle = '#f97316'; ctx.lineWidth = 10; ctx.shadowColor = '#f97316'; ctx.shadowBlur = 14;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      const x0 = (i * 97) % 1024, y0 = (i * 151) % 1024;
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + 110, y0 + 50);
      ctx.lineTo(x0 + 185, y0 - 40);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ea580c'; ctx.lineWidth = 28;
    ctx.strokeRect(18, 18, 988, 988);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set(key, tex);
  return tex;
}
