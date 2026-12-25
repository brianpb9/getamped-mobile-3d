import * as THREE from 'three';
import { drawArenaFloorExtra } from './arenas.js';

const cache = new Map();

// Deterministic PRNG for crisp, repeatable procedural textures
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 4-Band Crisp Anime Cel-Shading Toon Gradient Map (bold GetAmped shading contrast!)
export function getToonGradient() {
  if (cache.has('toonGrad')) return cache.get('toonGrad');
  const data = new Uint8Array([
    92, 92, 98, 255,
    158, 158, 166, 255,
    222, 222, 228, 255,
    255, 255, 255, 255
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cache.set('toonGrad', tex);
  return tex;
}

// HD 512x512 Transparent Anime Chibi Face Decal Texture (normal / blink / shout / hurt / victory)
// Designed to composite seamlessly onto the curved front face patch of the sculpted chibi head sphere!
export function getFaceTexture(skinHex, hairHex, eyeHex, expr = 'normal', isVisor = false) {
  const key = `face_v3_${skinHex}_${hairHex}_${eyeHex}_${expr}_${isVisor}`;
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  // Helper to draw a crisp 4-point anime star-glint sparkle
  const drawSparkleStar = (sx, sy, outerR, innerR, fillStyle) => {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // Subtle soft anime bangs shadow across top forehead
  const foreSh = ctx.createLinearGradient(0, 0, 0, 128);
  foreSh.addColorStop(0, 'rgba(15, 23, 42, 0.22)');
  foreSh.addColorStop(0.65, 'rgba(15, 23, 42, 0.06)');
  foreSh.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = foreSh;
  ctx.fillRect(0, 0, 512, 128);

  // Soft rosy anime chibi cheeks + cute diagonal blush marks (richer on victory/hurt!)
  const blushBoost = expr === 'victory' ? 1.32 : (expr === 'hurt' ? 1.18 : 1.0);
  for (const cx of [106, 406]) {
    const cg = ctx.createRadialGradient(cx, 326, 6, cx, 326, 58);
    cg.addColorStop(0, `rgba(244, 63, 94, ${(0.36 * blushBoost).toFixed(2)})`);
    cg.addColorStop(0.6, `rgba(244, 63, 94, ${(0.14 * blushBoost).toFixed(2)})`);
    cg.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, 326, 58, 0, Math.PI * 2);
    ctx.fill();

    // Cute subtle anime blush hatch ticks
    ctx.strokeStyle = `rgba(244, 63, 94, ${(0.38 * blushBoost).toFixed(2)})`;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 16 - 5, 336);
      ctx.lineTo(cx + i * 16 + 5, 318);
      ctx.stroke();
    }
  }

  if (isVisor) {
    // Sleek cyber HUD cheek reflection + glowing visor display lines beneath 3D wrap visor
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(38, 174, 436, 124, 42);
    ctx.fill();

    const vg = ctx.createLinearGradient(52, 184, 460, 290);
    if (expr === 'victory') {
      vg.addColorStop(0, '#0284c7');
      vg.addColorStop(0.45, '#38bdf8');
      vg.addColorStop(0.75, '#fde047');
      vg.addColorStop(1, '#38bdf8');
    } else if (expr === 'hurt') {
      vg.addColorStop(0, '#7f1d1d');
      vg.addColorStop(0.5, '#ef4444');
      vg.addColorStop(1, '#fb923c');
    } else {
      vg.addColorStop(0, '#0284c7');
      vg.addColorStop(0.45, '#38bdf8');
      vg.addColorStop(0.75, '#7dd3fc');
      vg.addColorStop(1, '#22d3ee');
    }
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.roundRect(50, 186, 412, 100, 34);
    ctx.fill();

    // Subtle cyber scanlines
    ctx.fillStyle = 'rgba(2, 6, 23, 0.14)';
    for (let y = 194; y < 282; y += 12) {
      ctx.fillRect(58, y, 396, 3);
    }

    // Glowing expression eye-slits inside cyber visor
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (expr === 'hurt') {
      ctx.beginPath();
      ctx.moveTo(128, 214); ctx.lineTo(174, 236); ctx.lineTo(128, 258);
      ctx.moveTo(384, 214); ctx.lineTo(338, 236); ctx.lineTo(384, 258);
      ctx.stroke();
    } else if (expr === 'shout') {
      ctx.beginPath();
      ctx.moveTo(114, 218); ctx.lineTo(194, 246);
      ctx.moveTo(398, 218); ctx.lineTo(318, 246);
      ctx.stroke();
    } else if (expr === 'blink') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.roundRect(122, 233, 68, 6, 3);
      ctx.roundRect(322, 233, 68, 6, 3);
      ctx.fill();
    } else if (expr === 'victory') {
      // Joyful ^ ^ cyber HUD arcs + star sparkles!
      ctx.beginPath();
      ctx.moveTo(122, 248); ctx.quadraticCurveTo(156, 206, 190, 248);
      ctx.moveTo(322, 248); ctx.quadraticCurveTo(356, 206, 390, 248);
      ctx.stroke();
      drawSparkleStar(156, 232, 16, 5, '#fef08a');
      drawSparkleStar(356, 232, 16, 5, '#fef08a');
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.beginPath();
      ctx.roundRect(126, 224, 62, 18, 9);
      ctx.roundRect(324, 224, 62, 18, 9);
      ctx.fill();
    }

    // Crisp diagonal glass specular glints
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.moveTo(104, 186); ctx.lineTo(162, 186); ctx.lineTo(116, 286); ctx.lineTo(68, 286);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(186, 186); ctx.lineTo(208, 186); ctx.lineTo(162, 286); ctx.lineTo(142, 286);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  } else {
    // Expressive HD Anime Chibi Eyes
    const drawEye = (cx, flip) => {
      ctx.save();
      ctx.translate(cx, 248);

      if (expr === 'hurt') {
        // Crisp anime >< impact wince eyes!
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-46 * flip, -36);
        ctx.lineTo(34 * flip, 0);
        ctx.lineTo(-46 * flip, 36);
        ctx.stroke();

        // Inner white impact glint notch for comic readability
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-34 * flip, -26);
        ctx.lineTo(14 * flip, -4);
        ctx.stroke();
      } else if (expr === 'blink') {
        // Natural closed chibi eye-blink: sleek curved closed lash line + wing flick
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 17;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-50 * flip, 8);
        ctx.quadraticCurveTo(0, 26, 48 * flip, 12);
        ctx.stroke();

        // Cute outer eyelash wing flick
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(-46 * flip, 9);
        ctx.lineTo(-60 * flip, -2);
        ctx.stroke();

        // Soft upper eyelid crease shadow
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(-36 * flip, -12);
        ctx.quadraticCurveTo(0, -2, 34 * flip, -10);
        ctx.stroke();
      } else {
        const isShout = expr === 'shout';
        const isVictory = expr === 'victory';

        // Pure white sclera
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, 2, 54, isShout ? 56 : 62, 0, 0, Math.PI * 2);
        ctx.fill();

        // Clip interior details neatly inside sclera
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 2, 53, isShout ? 55 : 61, 0, 0, Math.PI * 2);
        ctx.clip();

        // Subtle upper sclera shadow
        const sclSh = ctx.createLinearGradient(0, -60, 0, -8);
        sclSh.addColorStop(0, isShout ? 'rgba(15, 23, 42, 0.32)' : 'rgba(15, 23, 42, 0.24)');
        sclSh.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = sclSh;
        ctx.fillRect(-60, -62, 120, 56);

        // Rich multi-stop anime iris
        const ix = flip * 5;
        const irisRx = isShout ? 37 : 40;
        const irisRy = isShout ? 46 : 50;
        const ig = ctx.createLinearGradient(0, -48, 0, 52);
        ig.addColorStop(0, '#090d1a');
        ig.addColorStop(0.28, eyeHex);
        ig.addColorStop(0.76, eyeHex);
        ig.addColorStop(1, isVictory ? '#fef08a' : '#e0f2fe');
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.ellipse(ix, 6, irisRx, irisRy, 0, 0, Math.PI * 2);
        ctx.fill();

        // Dark outer iris ring
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(ix, 6, irisRx, irisRy, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Luminous lower anime iris crescent highlight
        ctx.fillStyle = isVictory ? 'rgba(254, 240, 138, 0.62)' : 'rgba(255, 255, 255, 0.42)';
        ctx.beginPath();
        ctx.ellipse(ix, 35, 24, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // Deep pupil (focused & sharper during shout!)
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.ellipse(ix, 4, isShout ? 15 : 19, isShout ? 20 : 25, 0, 0, Math.PI * 2);
        ctx.fill();

        if (isVictory) {
          // Star-glint eyes! Radiant golden-white 4-point star catchlight + orbiting sparkle!
          drawSparkleStar(ix - 12, -12, 23, 7.5, '#ffffff');
          drawSparkleStar(ix - 12, -12, 14, 4.5, '#fef08a');
          drawSparkleStar(ix + 16, 20, 12, 4, '#ffffff');
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ix + 15, -24, 5.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Iconic crisp anime double catchlights
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(ix - 17, -18, isShout ? 13 : 15, isShout ? 11 : 13, -0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(ix + 18, 18, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(ix + 14, -26, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();

        // Bold tapered upper eyelash arc with outer hero flick
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = isShout ? 19 : 17;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (isShout) {
          // Fierce determined slanted upper lid
          ctx.moveTo(-52 * flip, -26);
          ctx.quadraticCurveTo(0, -44, 52 * flip, -14);
        } else {
          ctx.arc(0, 8, 55, Math.PI * 1.12, Math.PI * 1.88);
        }
        ctx.stroke();

        // Outer wing eyelash tip
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(-48 * flip, -16);
        ctx.lineTo(-61 * flip, -26);
        ctx.stroke();

        // Delicate lower lash rim
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 6, 56, Math.PI * 0.25, Math.PI * 0.75);
        ctx.stroke();

        // Subtle upper eyelid crease line
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 0, 66, Math.PI * 1.24, Math.PI * 1.76);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawEye(152, 1);
    drawEye(360, -1);

    // Expressive Anime Eyebrows (dark outer edge + hairHex fill for clarity on any hair color)
    const drawBrows = (strokeCol, width) => {
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (expr === 'shout') {
        ctx.moveTo(82, 128); ctx.quadraticCurveTo(150, 140, 212, 182);
        ctx.moveTo(430, 128); ctx.quadraticCurveTo(362, 140, 300, 182);
      } else if (expr === 'hurt') {
        ctx.moveTo(92, 168); ctx.quadraticCurveTo(150, 152, 208, 138);
        ctx.moveTo(420, 168); ctx.quadraticCurveTo(362, 152, 304, 138);
      } else if (expr === 'victory') {
        ctx.moveTo(88, 142); ctx.quadraticCurveTo(152, 122, 210, 146);
        ctx.moveTo(424, 142); ctx.quadraticCurveTo(360, 122, 302, 146);
      } else if (expr === 'blink') {
        ctx.moveTo(90, 154); ctx.quadraticCurveTo(152, 146, 208, 160);
        ctx.moveTo(422, 154); ctx.quadraticCurveTo(360, 146, 304, 160);
      } else {
        ctx.moveTo(88, 150); ctx.quadraticCurveTo(152, 146, 210, 164);
        ctx.moveTo(424, 150); ctx.quadraticCurveTo(360, 146, 302, 164);
      }
      ctx.stroke();
    };
    drawBrows('#0f172a', 24);
    drawBrows(hairHex, 15);
  }

  // Cute minimal anime nose accent
  ctx.fillStyle = 'rgba(120, 53, 15, 0.28)';
  ctx.beginPath();
  ctx.ellipse(256, 312, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.beginPath();
  ctx.arc(253, 306, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Expressive Anime Mouth
  ctx.save();
  ctx.translate(256, 378);
  if (expr === 'shout') {
    // Open energetic anime battle shout!
    ctx.fillStyle = '#7f1d1d';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-56, -22);
    ctx.quadraticCurveTo(0, -32, 56, -22);
    ctx.quadraticCurveTo(62, 40, 0, 42);
    ctx.quadraticCurveTo(-62, 40, -56, -22);
    ctx.closePath();
    ctx.fill();

    // Clip inside mouth for teeth & tongue
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-58, -32, 116, 23);
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(0, 30, 38, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.stroke();
  } else if (expr === 'hurt') {
    // Expressive gritted / wince mouth
    ctx.fillStyle = '#991b1b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(-48, -18, 96, 46, 20);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-38, -12, 76, 15, 6);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'victory') {
    // Confident gleaming triumphant anime hero grin!
    ctx.fillStyle = '#be123c';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-54, -14);
    ctx.quadraticCurveTo(0, -4, 54, -14);
    ctx.quadraticCurveTo(46, 40, 0, 40);
    ctx.quadraticCurveTo(-46, 40, -54, -14);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-56, -18, 112, 22);
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(0, 32, 34, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.stroke();
  } else {
    // Cute confident anime hero grin!
    ctx.strokeStyle = '#3b120c';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-42, -4);
    ctx.quadraticCurveTo(0, 22, 46, -12);
    ctx.stroke();
    // Subtle lower lip shadow
    ctx.strokeStyle = 'rgba(180, 83, 9, 0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 20, 16, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

// HD 512x512 Wrap-Around Outfit / Armor / Gi Torso Texture (Center x=256 is Front Chest, Edges are Back)
export function getTorsoTexture(mainHex, subHex, trimHex, styleId) {
  const key = `torso_v2_${mainHex}_${subHex}_${trimHex}_${styleId}`;
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Base outfit color + subtle sculpted anime vertical shading
  ctx.fillStyle = mainHex;
  ctx.fillRect(0, 0, 512, 512);

  const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
  vGrad.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  vGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  vGrad.addColorStop(1, 'rgba(15, 23, 42, 0.26)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle side seam contours (separating front x=128..384 from back)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.fillRect(120, 0, 14, 512);
  ctx.fillRect(378, 0, 14, 512);

  if (styleId === 'fighter') {
    // Martial Arts Gi crossed lapel V-neck on front (x=128..384)
    ctx.fillStyle = subHex;
    ctx.beginPath();
    ctx.moveTo(192, 60); ctx.lineTo(256, 250); ctx.lineTo(320, 60);
    ctx.closePath(); ctx.fill();

    // Bold crossed trim lapels
    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(188, 66); ctx.lineTo(278, 290);
    ctx.moveTo(324, 66); ctx.lineTo(240, 255);
    ctx.stroke();

    // Crisp dark ink edge on lapels
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(176, 66); ctx.lineTo(266, 294);
    ctx.moveTo(336, 66); ctx.lineTo(252, 255);
    ctx.stroke();

    // Subtle back martial circle emblem (split on x=0 and x=512 seam!)
    for (const bx of [0, 512]) {
      ctx.strokeStyle = trimHex;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(bx, 225, 42, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (styleId === 'armor') {
    // Mecha Knight Segmented Armor Plates
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.roundRect(156, 126, 200, 126, 24);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.stroke();

    // Center metallic ab-plates
    ctx.fillStyle = subHex;
    ctx.fillRect(204, 258, 104, 96);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.strokeRect(204, 258, 104, 96);

    // Trim armor energy seams
    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(156, 184); ctx.lineTo(222, 212);
    ctx.moveTo(356, 184); ctx.lineTo(290, 212);
    ctx.stroke();

    // Back thruster vent panel
    for (const bx of [0, 512]) {
      ctx.fillStyle = subHex;
      ctx.fillRect(bx - 44, 155, 88, 115);
      ctx.strokeStyle = trimHex;
      ctx.lineWidth = 6;
      ctx.strokeRect(bx - 44, 155, 88, 115);
    }
  } else if (styleId === 'esper') {
    // Futuristic Tech Jacket with glowing neon piping & center zip
    ctx.fillStyle = subHex;
    ctx.fillRect(232, 75, 48, 295);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(250, 75, 12, 295);

    // Chest cyber chevron strips
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(154, 175); ctx.lineTo(212, 198);
    ctx.moveTo(358, 175); ctx.lineTo(300, 198);
    ctx.stroke();

    // Jacket collar seam + pocket trim
    ctx.fillStyle = trimHex;
    ctx.fillRect(166, 250, 48, 14);
    ctx.fillRect(298, 250, 48, 14);

    // Back neon chevron
    for (const bx of [0, 512]) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(bx - 42, 178); ctx.lineTo(bx, 224); ctx.lineTo(bx + 42, 178);
      ctx.stroke();
    }
  } else {
    // Spy Tactical Shinobi Vest & X-Harness Straps
    ctx.strokeStyle = subHex;
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(148, 90); ctx.lineTo(364, 345);
    ctx.moveTo(364, 90); ctx.lineTo(148, 345);
    ctx.stroke();

    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(148, 90); ctx.lineTo(364, 345);
    ctx.moveTo(364, 90); ctx.lineTo(148, 345);
    ctx.stroke();

    // Center harness clasp
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(232, 194, 48, 44, 10);
    ctx.fill();
    ctx.fillStyle = trimHex;
    ctx.beginPath();
    ctx.roundRect(242, 204, 28, 24, 6);
    ctx.fill();
  }

  // Waist belt band + crisp dark ink outline
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 344, 512, 82);
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 354, 512, 62);
  // Center front belt buckle highlight
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(218, 346, 76, 78);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(230, 358, 52, 54);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

// Helper to draw crisp diagonal cliff/ring-out hazard stripes along outer border
function drawHazardBorder(ctx, outerPad, thickness, colA, colB, stripeW = 36) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(outerPad, outerPad, 1024 - outerPad * 2, 1024 - outerPad * 2);
  const inner = outerPad + thickness;
  ctx.rect(inner, inner, 1024 - inner * 2, 1024 - inner * 2);
  ctx.clip('evenodd');

  ctx.fillStyle = colA;
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.fillStyle = colB;
  for (let i = -1024; i < 2048; i += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + stripeW, 0);
    ctx.lineTo(i + stripeW - 1024, 1024);
    ctx.lineTo(i - 1024, 1024);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Helper: subtle procedural micro-grit & material grain overlay
function drawMicroGrit(ctx, rng, count, darkAlpha = 0.08, lightAlpha = 0.09, maxSz = 4.5) {
  for (let i = 0; i < count; i++) {
    const x = rng() * 1024;
    const y = rng() * 1024;
    const w = 1.5 + rng() * maxSz;
    const h = 1.5 + rng() * (maxSz * 0.7);
    ctx.fillStyle = i % 2 === 0
      ? `rgba(15, 23, 42, ${(darkAlpha * (0.4 + rng() * 0.6)).toFixed(3)})`
      : `rgba(255, 255, 255, ${(lightAlpha * (0.4 + rng() * 0.6)).toFixed(3)})`;
    ctx.fillRect(x, y, w, h);
  }
}

// Helper: subtle recessed ambient occlusion shading inside tile edges & outer arena rim
function drawTileAO(ctx, px, py, w, h, strength = 0.18) {
  const gTop = ctx.createLinearGradient(px, py, px, py + 18);
  gTop.addColorStop(0, `rgba(15, 23, 42, ${strength})`);
  gTop.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = gTop;
  ctx.fillRect(px, py, w, 18);

  const gBot = ctx.createLinearGradient(px, py + h, px, py + h - 18);
  gBot.addColorStop(0, `rgba(15, 23, 42, ${(strength * 1.15).toFixed(3)})`);
  gBot.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = gBot;
  ctx.fillRect(px, py + h - 18, w, 18);

  const gLeft = ctx.createLinearGradient(px, py, px + 14, py);
  gLeft.addColorStop(0, `rgba(15, 23, 42, ${(strength * 0.75).toFixed(3)})`);
  gLeft.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = gLeft;
  ctx.fillRect(px, py, 14, h);
}

// HD 1024x1024 Arena Deck Texture (Sky Colosseum / Cyber Rooftop / Magma Bunker / Dojo / Harbor / Space)
// Features sculpted beveled tiles, micro-grit detail, AO tile darkening, unmistakable ring-out borders, and sharp emblems!
export function getArenaFloorTexture(theme) {
  const key = `floor_v3_${theme}`;
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  const rng = mulberry32(theme === 'sky' ? 101 : theme === 'cyber' ? 202 : 303);

  if (drawArenaFloorExtra(ctx, theme, 1024)) {
    // Handled by arenas.js (dojo, harbor, space)
  } else if (theme === 'sky') {
    // Warm Sunlit Sculpted Travertine Marble Colosseum Tiles (richer & warmer than flat cyan-white!)
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 1024, 1024);

    const n = 8, sz = 1024 / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const px = x * sz, py = y * sz;
        const alt = (x + y) % 2 === 0;
        const tileGrad = ctx.createLinearGradient(px, py, px + sz, py + sz);
        if (alt) {
          tileGrad.addColorStop(0, '#f7efe0');
          tileGrad.addColorStop(0.55, '#eadcc4');
          tileGrad.addColorStop(1, '#dcc8a8');
        } else {
          tileGrad.addColorStop(0, '#ebe0cc');
          tileGrad.addColorStop(0.55, '#dccbb0');
          tileGrad.addColorStop(1, '#cbb694');
        }
        ctx.fillStyle = tileGrad;
        ctx.fillRect(px + 2, py + 2, sz - 4, sz - 4);

        // Subtle recessed AO near tile seams
        drawTileAO(ctx, px + 2, py + 2, sz - 4, sz - 4, 0.14);

        // Crisp 3D chiseled bevel top-left highlight + bottom-right shadow
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px + 5, py + sz - 5);
        ctx.lineTo(px + 5, py + 5);
        ctx.lineTo(px + sz - 5, py + 5);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(71, 55, 36, 0.28)';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(px + sz - 5, py + 5);
        ctx.lineTo(px + sz - 5, py + sz - 5);
        ctx.lineTo(px + 5, py + sz - 5);
        ctx.stroke();

        // Deep carved stone mortar seam
        ctx.strokeStyle = 'rgba(51, 41, 28, 0.42)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(px + 1, py + 1, sz - 2, sz - 2);
      }
    }

    // Rich marble mineral veining & sculpted stone micro-cracks
    for (let i = 0; i < 44; i++) {
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(180, 140, 82, 0.24)' : 'rgba(120, 113, 108, 0.20)';
      ctx.lineWidth = i % 4 === 0 ? 3.2 : 1.8;
      ctx.beginPath();
      const sx = rng() * 1024, sy = rng() * 1024;
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(
        sx + (rng() - 0.3) * 90, sy + (rng() - 0.5) * 60,
        sx + (rng() - 0.2) * 150, sy + (rng() - 0.5) * 90,
        sx + (rng() - 0.2) * 210, sy + (rng() - 0.5) * 70
      );
      ctx.stroke();
    }
    drawMicroGrit(ctx, rng, 900, 0.08, 0.14, 3.8);

    // Subtle warm radial spotlight center + edge AO depth
    const aoVig = ctx.createRadialGradient(512, 512, 220, 512, 512, 680);
    aoVig.addColorStop(0, 'rgba(255, 251, 235, 0.12)');
    aoVig.addColorStop(0.7, 'rgba(120, 80, 30, 0.04)');
    aoVig.addColorStop(1, 'rgba(41, 28, 14, 0.28)');
    ctx.fillStyle = aoVig;
    ctx.fillRect(0, 0, 1024, 1024);

    // Outer Ring-Out Tournament Warning Border (Royal Gold/Bronze hazard inlay + crimson inner ring)
    drawHazardBorder(ctx, 10, 42, '#d97706', '#fef3c7', 34);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 1004, 1004);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 8;
    ctx.strokeRect(56, 56, 912, 912);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.strokeRect(72, 72, 880, 880);

    // Ornate Sculpted Golden Colosseum Tournament Medallion in Center
    ctx.save();
    ctx.translate(512, 512);
    ctx.strokeStyle = 'rgba(41, 28, 14, 0.34)';
    ctx.lineWidth = 34;
    ctx.beginPath(); ctx.arc(0, 0, 226, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 24;
    ctx.beginPath(); ctx.arc(0, 0, 220, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, 0, 220, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(0, 0, 180, 0, Math.PI * 2); ctx.stroke();

    const medGrad = ctx.createRadialGradient(0, 0, 16, 0, 0, 176);
    medGrad.addColorStop(0, 'rgba(254, 240, 138, 0.32)');
    medGrad.addColorStop(0.75, 'rgba(245, 158, 11, 0.16)');
    medGrad.addColorStop(1, 'rgba(180, 83, 9, 0.24)');
    ctx.fillStyle = medGrad;
    ctx.beginPath(); ctx.arc(0, 0, 176, 0, Math.PI * 2); ctx.fill();

    // Cardinal engraved tournament ticks
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 11;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 182, Math.sin(a) * 182);
      ctx.lineTo(Math.cos(a) * 218, Math.sin(a) * 218);
      ctx.stroke();
    }

    // Crisp 8-point royal compass star with dark drop shadow
    ctx.fillStyle = 'rgba(41, 28, 14, 0.25)';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 148 : 58;
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      const px = Math.cos(a) * r + 4, py = Math.sin(a) * r + 5;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 142 : 54;
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bright gold core medallion
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.restore();
  } else if (theme === 'cyber') {
    // Dark Brushed Carbon Helipad Deck + Crisp Beveled Metal Plates + Micro-Brushing & AO
    ctx.fillStyle = '#070d1c';
    ctx.fillRect(0, 0, 1024, 1024);

    const n = 8, sz = 1024 / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const px = x * sz, py = y * sz;
        const alt = (x + y) % 2 === 0;
        const pGrad = ctx.createLinearGradient(px, py, px + sz, py + sz);
        pGrad.addColorStop(0, alt ? '#243249' : '#1b273b');
        pGrad.addColorStop(1, alt ? '#172235' : '#111a2b');
        ctx.fillStyle = pGrad;
        ctx.fillRect(px + 4, py + 4, sz - 8, sz - 8);

        // Brushed steel horizontal micro-grain lines
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
        ctx.lineWidth = 1.5;
        for (let gy = py + 12; gy < py + sz - 10; gy += 8) {
          ctx.beginPath();
          ctx.moveTo(px + 8, gy);
          ctx.lineTo(px + sz - 8, gy);
          ctx.stroke();
        }

        drawTileAO(ctx, px + 4, py + 4, sz - 8, sz - 8, 0.26);

        // Metallic plate top-left specular bevel & bottom-right shadow
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(px + 6, py + sz - 6);
        ctx.lineTo(px + 6, py + 6);
        ctx.lineTo(px + sz - 6, py + 6);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(2, 6, 23, 0.8)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px + sz - 6, py + 6);
        ctx.lineTo(px + sz - 6, py + sz - 6);
        ctx.lineTo(px + 6, py + sz - 6);
        ctx.stroke();

        // Corner panel LED rivets
        ctx.fillStyle = alt ? '#38bdf8' : '#f472b6';
        ctx.fillRect(px + 12, py + 12, 5, 5);
        ctx.fillRect(px + sz - 17, py + sz - 17, 5, 5);
      }
    }

    drawMicroGrit(ctx, rng, 650, 0.14, 0.07, 3.2);

    // Glowing neon circuit trace lines + node junctions across deck
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.38)';
    ctx.lineWidth = 5;
    for (let i = 1; i < 8; i += 2) {
      ctx.beginPath();
      ctx.moveTo(88, i * sz); ctx.lineTo(936, i * sz);
      ctx.moveTo(i * sz, 88); ctx.lineTo(i * sz, 936);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.52)';
    ctx.lineWidth = 1.8;
    for (let i = 1; i < 8; i += 2) {
      ctx.beginPath();
      ctx.moveTo(88, i * sz); ctx.lineTo(936, i * sz);
      ctx.moveTo(i * sz, 88); ctx.lineTo(i * sz, 936);
      ctx.stroke();
    }

    // High-Visibility Ring-Out Yellow/Black Caution Hazard Stripes along outer cliff edge!
    drawHazardBorder(ctx, 14, 40, '#0f172a', '#facc15', 32);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 11;
    ctx.strokeRect(10, 10, 1004, 1004);
    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 7;
    ctx.strokeRect(62, 62, 900, 900);

    // Sharp Cyber Helipad Emblem & Reticle with vibrant glow halo
    ctx.save();
    ctx.translate(512, 512);
    const cyberHalo = ctx.createRadialGradient(0, 0, 120, 0, 0, 260);
    cyberHalo.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
    cyberHalo.addColorStop(0.7, 'rgba(236, 72, 153, 0.10)');
    cyberHalo.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = cyberHalo;
    ctx.beginPath(); ctx.arc(0, 0, 260, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 20;
    ctx.beginPath(); ctx.arc(0, 0, 218, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 218, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 8;
    ctx.setLineDash([28, 18]);
    ctx.beginPath(); ctx.arc(0, 0, 186, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // Bold Helipad H
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-82, -108, 34, 216);
    ctx.fillRect(48, -108, 34, 216);
    ctx.fillRect(-82, -18, 164, 36);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(-72, -98, 14, 196);
    ctx.fillRect(58, -98, 14, 196);
    ctx.restore();
  } else {
    // MAGMA BUNKER: Armored Industrial Steel Bunker Plates + Scorched Basalt + Glowing Lava Grates!
    ctx.fillStyle = '#181412';
    ctx.fillRect(0, 0, 1024, 1024);

    const n = 8, sz = 1024 / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const px = x * sz, py = y * sz;
        const isEdge = x === 0 || y === 0 || x === n - 1 || y === n - 1;
        const alt = (x + y) % 2 === 0;
        const pGrad = ctx.createLinearGradient(px, py, px + sz, py + sz);
        if (isEdge) {
          // Bolted steel bunker perimeter decking
          pGrad.addColorStop(0, '#57534e');
          pGrad.addColorStop(1, '#3b3734');
        } else {
          // Chiseled industrial volcanic bunker slabs
          pGrad.addColorStop(0, alt ? '#4e4844' : '#3e3936');
          pGrad.addColorStop(1, alt ? '#36312e' : '#292524');
        }
        ctx.fillStyle = pGrad;
        ctx.fillRect(px + 4, py + 4, sz - 8, sz - 8);

        drawTileAO(ctx, px + 4, py + 4, sz - 8, sz - 8, 0.30);

        // Chiseled steel/stone bevels
        ctx.strokeStyle = 'rgba(255, 237, 213, 0.22)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px + 6, py + sz - 6);
        ctx.lineTo(px + 6, py + 6);
        ctx.lineTo(px + sz - 6, py + 6);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(12, 10, 9, 0.85)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(px + sz - 6, py + 6);
        ctx.lineTo(px + sz - 6, py + sz - 6);
        ctx.lineTo(px + 6, py + sz - 6);
        ctx.stroke();

        // Industrial rivets on corners of each bunker deck plate
        ctx.fillStyle = '#1c1917';
        for (const [rx, ry] of [[14, 14], [sz - 14, 14], [14, sz - 14], [sz - 14, sz - 14]]) {
          ctx.beginPath();
          ctx.arc(px + rx, py + ry, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(254, 215, 170, 0.25)';
          ctx.beginPath();
          ctx.arc(px + rx - 1, py + ry - 1, 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1c1917';
        }

        // Recessed glowing magma heat-vent grates on 4 inner bunker tiles
        if ((x === 2 || x === 5) && (y === 2 || y === 5)) {
          ctx.fillStyle = '#7c2d12';
          ctx.fillRect(px + 22, py + 22, sz - 44, sz - 44);
          const vg = ctx.createRadialGradient(px + sz / 2, py + sz / 2, 6, px + sz / 2, py + sz / 2, sz * 0.34);
          vg.addColorStop(0, '#fef08a');
          vg.addColorStop(0.45, '#f97316');
          vg.addColorStop(1, '#7c2d12');
          ctx.fillStyle = vg;
          ctx.fillRect(px + 26, py + 26, sz - 52, sz - 52);
          // Steel grate bars over magma vent
          ctx.fillStyle = '#292524';
          for (let gy = py + 32; gy < py + sz - 28; gy += 14) {
            ctx.fillRect(px + 22, gy, sz - 44, 5);
          }
          ctx.strokeStyle = '#1c1917';
          ctx.lineWidth = 4;
          ctx.strokeRect(px + 22, py + 22, sz - 44, sz - 44);
        }
      }
    }

    drawMicroGrit(ctx, rng, 1000, 0.16, 0.08, 4.2);

    // Crisp glowing molten lava fissures & heat glow cracks
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < 16; i++) {
      const x0 = 95 + rng() * 830, y0 = 95 + rng() * 830;
      const x1 = x0 + (rng() - 0.5) * 180, y1 = y0 + (rng() - 0.5) * 180;
      const x2 = x1 + (rng() - 0.5) * 150, y2 = y1 + (rng() - 0.5) * 150;

      ctx.strokeStyle = 'rgba(234, 88, 12, 0.62)';
      ctx.lineWidth = 15;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.restore();

    // Industrial Yellow-Black Bunker Hazard Stripes along outer cliff edge (GetAmped X style!)
    drawHazardBorder(ctx, 12, 42, '#18181b', '#facc15', 34);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 1004, 1004);
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 6;
    ctx.strokeRect(60, 60, 904, 904);

    // Industrial Magma Reactor Center Emblem
    ctx.save();
    ctx.translate(512, 512);
    const lavaGlow = ctx.createRadialGradient(0, 0, 20, 0, 0, 225);
    lavaGlow.addColorStop(0, 'rgba(254, 240, 138, 0.28)');
    lavaGlow.addColorStop(0.6, 'rgba(249, 115, 22, 0.22)');
    lavaGlow.addColorStop(1, 'rgba(28, 25, 23, 0)');
    ctx.fillStyle = lavaGlow;
    ctx.beginPath(); ctx.arc(0, 0, 225, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 22;
    ctx.beginPath(); ctx.arc(0, 0, 205, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(0, 0, 172, 0, Math.PI * 2); ctx.stroke();

    ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const r = i % 2 === 0 ? 156 : 78;
      const a = (i * Math.PI) / 6;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set(key, tex);
  return tex;
}

// Sculpted Architectural Side-Wall Texture for 3D Stage Platform Slabs (all 6 themes!)
export function getPlatformSideTexture(theme) {
  const key = `side_v1_${theme}`;
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  const rng = mulberry32(theme.charCodeAt(0) * 97 + 13);

  if (theme === 'sky') {
    // Carved Colosseum Ashlar Marble Blocks with Golden Relief Band
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 512, 128);
    const cols = 8, bw = 512 / cols;
    for (let r = 0; r < 2; r++) {
      const y = r * 64;
      const off = r === 1 ? bw * 0.5 : 0;
      for (let i = -1; i <= cols; i++) {
        const x = i * bw + off;
        ctx.fillStyle = (i + r) % 2 === 0 ? '#e2d9c8' : '#d2c7b2';
        ctx.fillRect(x + 2, y + 2, bw - 4, 60);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(x + 2, y + 2, bw - 4, 5);
        ctx.fillStyle = 'rgba(51,41,28,0.35)';
        ctx.fillRect(x + 2, y + 57, bw - 4, 5);
      }
    }
    ctx.fillStyle = '#d97706';
    ctx.fillRect(0, 56, 512, 16);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, 60, 512, 4);
  } else if (theme === 'cyber') {
    // Riveted Cyber Alloy Panels + Neon Conduit Strip
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 128);
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 3, 6, 58, 116);
      ctx.strokeStyle = 'rgba(148,163,184,0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 6, 10, 52, 108);
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(x + 12, 58, 40, 10);
    }
  } else if (theme === 'lava') {
    // Industrial Magma Bunker Steel Armor + Yellow-Black Hazard Band + Structural Ribs
    ctx.fillStyle = '#292524';
    ctx.fillRect(0, 0, 512, 128);
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = '#44403c';
      ctx.fillRect(x + 4, 24, 56, 98);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(x, 24, 6, 104);
      ctx.fillStyle = 'rgba(255,237,213,0.18)';
      ctx.fillRect(x + 7, 26, 4, 94);
    }
    // Top industrial yellow-black warning fascia band
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 512, 24);
    ctx.clip();
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, 512, 24);
    ctx.fillStyle = '#facc15';
    for (let i = -32; i < 560; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0); ctx.lineTo(i + 16, 0); ctx.lineTo(i + 2, 24); ctx.lineTo(i - 14, 24);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  } else if (theme === 'dojo') {
    // Traditional Cedar Timber Joinery Beams + Carved Stone Foundation
    ctx.fillStyle = '#451a03';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(0, 0, 512, 54);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 12, 512, 10);
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = '#5c260d';
      ctx.fillRect(x + 2, 0, 12, 128);
      ctx.fillStyle = '#57534e';
      ctx.fillRect(x + 16, 58, 46, 66);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(x + 16, 58, 46, 5);
    }
  } else if (theme === 'harbor') {
    // Galleon Oak Hull Planks + Brass Straps + Cannon Port Silhouettes
    ctx.fillStyle = '#431407';
    ctx.fillRect(0, 0, 512, 128);
    for (let y = 0; y < 128; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#7c2d12' : '#6b250e';
      ctx.fillRect(0, y + 2, 512, 28);
      ctx.fillStyle = 'rgba(254,243,199,0.12)';
      ctx.fillRect(0, y + 2, 512, 4);
    }
    ctx.fillStyle = '#d97706';
    ctx.fillRect(0, 8, 512, 8);
    for (let x = 32; x < 512; x += 128) {
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(x, 42, 44, 44);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.strokeRect(x, 42, 44, 44);
    }
  } else {
    // Orbital Station Titanium Bulkhead Ribs + Cyan Energy Vents
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 128);
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 4, 8, 56, 112);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 12, 20, 40, 88);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x + 18, 54, 28, 12);
    }
  }

  // Subtle grime & vertical AO darkening toward bottom edge
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(rng() * 512, rng() * 128, 3, 3);
  }
  const vAO = ctx.createLinearGradient(0, 0, 0, 128);
  vAO.addColorStop(0, 'rgba(0,0,0,0.22)');
  vAO.addColorStop(0.25, 'rgba(0,0,0,0)');
  vAO.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vAO;
  ctx.fillRect(0, 0, 512, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

// Tournament Banner Texture for Sky Colosseum Archway
export function getBannerTexture(primaryHex = '#dc2626', accentHex = '#fbbf24') {
  const key = `banner_${primaryHex}_${accentHex}`;
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle vertical cloth sheen
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.22)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);

  // Golden border trim
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 14;
  ctx.strokeRect(16, 16, 224, 480);

  // Central Star Crest
  ctx.save();
  ctx.translate(128, 210);
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 64 : 28;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Horizontal chevron bars
  ctx.fillStyle = accentHex;
  ctx.fillRect(38, 345, 180, 14);
  ctx.fillRect(58, 380, 140, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

// Holographic Neon Billboard Texture for Cyber Rooftop Landmarks
export function getBillboardTexture(variant = 0) {
  const key = `billboard_v2_${variant}`;
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  const palettes = [
    { bg1: '#082f49', bg2: '#3b0764', border: '#22d3ee', accent: '#f472b6', title: 'BRAWL AMPED', sub: 'NEO-TOKYO SKY CIRCUIT // 01', tag: 'LIVE ARENA' },
    { bg1: '#4c0519', bg2: '#1e1b4b', border: '#f472b6', accent: '#38bdf8', title: 'OVERDRIVE!!', sub: 'MAX COMBO VOLTAGE // 999%', tag: 'HYPER MODE' },
    { bg1: '#064e3b', bg2: '#0f172a', border: '#34d399', accent: '#facc15', title: 'K.O. ZONE', sub: 'HIGH-ALTITUDE RING-OUT //', tag: 'DANGER' }
  ];
  const p = palettes[variant % palettes.length];

  const bg = ctx.createLinearGradient(0, 0, 512, 256);
  bg.addColorStop(0, p.bg1);
  bg.addColorStop(1, p.bg2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle diagonal cyberpunk tech grid
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 2;
  for (let x = -256; x < 768; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 256, 256);
    ctx.stroke();
  }

  // Holographic scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let y = 0; y < 256; y += 6) ctx.fillRect(0, y, 512, 2);

  // Outer neon frame + glowing inner corner brackets
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 232);

  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 5;
  const br = 36;
  for (const [cx, cy, dx, dy] of [[24, 24, 1, 1], [488, 24, -1, 1], [24, 232, 1, -1], [488, 232, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * br, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * br);
    ctx.stroke();
  }

  // Top-left glowing status pill badge
  ctx.fillStyle = p.accent;
  ctx.fillRect(30, 28, 124, 26);
  ctx.fillStyle = '#020617';
  ctx.font = '900 16px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.tag, 92, 42);

  // Signal equalizer bars top-right
  for (let i = 0; i < 6; i++) {
    const bh = 10 + ((i * 7 + variant * 5) % 18);
    ctx.fillStyle = i % 2 === 0 ? p.border : p.accent;
    ctx.fillRect(410 + i * 12, 54 - bh, 7, bh);
  }

  // Bold Arcade Headline
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 60px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = p.border;
  ctx.shadowBlur = 20;
  ctx.fillText(p.title, 256, 122);

  ctx.shadowBlur = 0;
  ctx.font = '800 22px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = p.border;
  ctx.fillText(p.sub, 256, 192);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

// Reflective Wet-Roof Puddle Roughness Map for Neon Rooftop (`cyber`)
// Darker values = mirror-glossy rainwater puddles; lighter values = damp brushed steel plates
export function getCyberWetRoughnessTexture() {
  const key = 'cyber_wet_roughness_v1';
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rng = mulberry32(2077);

  // Damp metallic rooftop base roughness (~0.48)
  ctx.fillStyle = 'rgb(132, 132, 132)';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle brushed metal plate seams (slightly rougher along edges)
  ctx.strokeStyle = 'rgb(168, 168, 168)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 8; i++) {
    const p = i * 64;
    ctx.beginPath();
    ctx.moveTo(p, 0); ctx.lineTo(p, 512);
    ctx.moveTo(0, p); ctx.lineTo(512, p);
    ctx.stroke();
  }

  // Organic glossy rainwater puddles (very smooth -> bright PMREM + neon specular reflections!)
  for (let i = 0; i < 24; i++) {
    const px = 42 + rng() * 428;
    const py = 42 + rng() * 428;
    const rx = 28 + rng() * 68;
    const ry = 20 + rng() * 52;
    const g = ctx.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
    g.addColorStop(0.0, 'rgba(14, 14, 14, 0.94)');
    g.addColorStop(0.62, 'rgba(28, 28, 28, 0.78)');
    g.addColorStop(1.0, 'rgba(132, 132, 132, 0)');
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rng() * Math.PI);
    ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    ctx.translate(-px, -py);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(rx, ry), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

// Pulsing Translucent Holographic Sci-Fi Floor Grid Overlay for Cyber/Orbital Station (`space`)
export function getSciFiFloorGridTexture() {
  const key = 'scifi_floor_grid_v1';
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  // Crisp glowing cyan grid lines + sub-grid ticks
  const step = 64;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 18); ctx.lineTo(p, 494);
    ctx.moveTo(18, p); ctx.lineTo(494, p);
    ctx.stroke();
  }

  // Glowing node crosshairs at intersections
  ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
  for (let y = 1; y < 8; y++) {
    for (let x = 1; x < 8; x++) {
      ctx.fillRect(x * step - 5, y * step - 1.2, 10, 2.4);
      ctx.fillRect(x * step - 1.2, y * step - 5, 2.4, 10);
    }
  }

  // Concentric holographic radar/reactor rings in center
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
  ctx.lineWidth = 4;
  ctx.setLineDash([22, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, 178, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(165, 180, 252, 0.78)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, 126, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Soft cyan radial energy core glow
  const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 110);
  g.addColorStop(0, 'rgba(125, 211, 252, 0.55)');
  g.addColorStop(0.55, 'rgba(56, 189, 248, 0.18)');
  g.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outer perimeter glowing rail frame
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, 476, 476);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

// Smooth Volumetric Light-Beam Gradient Texture (searchlights, lighthouse beacon, lobby hero spotlight)
export function getLightBeamTexture() {
  const key = 'vol_light_beam_v1';
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Vertical fade: strong at source (bottom v=1 / y=256), feathering smoothly to 0 at far end (top y=0)
  const vGrad = ctx.createLinearGradient(0, 256, 0, 0);
  vGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  vGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.58)');
  vGrad.addColorStop(0.58, 'rgba(255, 255, 255, 0.18)');
  vGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 256);

  // Soft horizontal falloff so open cylinder/cone edges never look harsh
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0.0, 'rgba(255,255,255,0.22)');
  hGrad.addColorStop(0.25, 'rgba(255,255,255,0.92)');
  hGrad.addColorStop(0.5, 'rgba(255,255,255,1.0)');
  hGrad.addColorStop(0.75, 'rgba(255,255,255,0.92)');
  hGrad.addColorStop(1.0, 'rgba(255,255,255,0.22)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

// Seamless Animated Tropical Ocean Wave & Sunlit Caustic Shimmer Texture (`harbor`)
export function getOceanWaveTexture(glintOnly = false) {
  const key = glintOnly ? 'ocean_glint_v1' : 'ocean_wave_v1';
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rng = mulberry32(glintOnly ? 7712 : 7711);

  if (!glintOnly) {
    // Rich cerulean-turquoise tropical ocean base
    const base = ctx.createLinearGradient(0, 0, 512, 512);
    base.addColorStop(0, '#0284c7');
    base.addColorStop(0.5, '#0369a1');
    base.addColorStop(1, '#0284c7');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    // Seamless undulating sunlit wave bands (periodic across 512px!)
    for (let i = 0; i < 18; i++) {
      const y0 = (i / 18) * 512;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.42)' : 'rgba(12, 74, 110, 0.34)';
      ctx.lineWidth = 10 + (i % 3) * 5;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 32) {
        const yy = y0 + Math.sin((x / 512) * Math.PI * 2 + i * 0.9) * 14;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }

    // Soft sea-foam wave crest ribbons
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 24; i++) {
      const sx = rng() * 512;
      const sy = rng() * 512;
      const len = 34 + rng() * 58;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + len * 0.5, sy - 7, sx + len, sy + 2);
      ctx.stroke();
    }
  } else {
    // Transparent additive sunlit diamond specular glints for dual-layer shimmer
    ctx.clearRect(0, 0, 512, 512);
    for (let i = 0; i < 56; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const w = 14 + rng() * 36;
      const h = 3 + rng() * 6;
      const g = ctx.createRadialGradient(x, y, 1, x, y, w * 0.55);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
      g.addColorStop(0.5, 'rgba(125, 211, 252, 0.32)');
      g.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - w * 0.6, y - h * 1.4, w * 1.2, h * 2.8);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(glintOnly ? 7 : 6, glintOnly ? 7 : 6);
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

// Seamless Additive Incandescent Lava Veins Texture for Dual-Layer Magma Foundry (`lava`)
export function getLavaGlowVeinsTexture() {
  const key = 'lava_glow_veins_v1';
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  const rng = mulberry32(6661);

  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const y0 = (i / 16) * 512;
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
    ctx.lineWidth = 18;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      const yy = y0 + Math.sin((x / 512) * Math.PI * 2 + i * 1.1) * 24;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }

  // White-hot magma pockets
  for (let i = 0; i < 20; i++) {
    const bx = rng() * 512;
    const by = rng() * 512;
    const r = 10 + rng() * 20;
    const g = ctx.createRadialGradient(bx, by, 1, bx, by, r);
    g.addColorStop(0, 'rgba(254, 249, 195, 0.85)');
    g.addColorStop(0.5, 'rgba(251, 146, 60, 0.42)');
    g.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  cache.set(key, tex);
  return tex;
}

// Rotating Hero Showcase Energy Ring Texture for Lobby 3D Podium
export function getLobbyRingTexture() {
  const key = 'lobby_hero_ring_v1';
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  ctx.save();
  ctx.translate(256, 256);

  // Soft outer radiant halo
  const halo = ctx.createRadialGradient(0, 0, 140, 0, 0, 248);
  halo.addColorStop(0, 'rgba(250, 204, 21, 0)');
  halo.addColorStop(0.55, 'rgba(56, 189, 248, 0.28)');
  halo.addColorStop(0.8, 'rgba(250, 204, 21, 0.48)');
  halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 248, 0, Math.PI * 2);
  ctx.fill();

  // Crisp outer segmented arcade hero arcs
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 11;
  for (let i = 0; i < 4; i++) {
    const a0 = (i * Math.PI) / 2 + 0.14;
    ctx.beginPath();
    ctx.arc(0, 0, 214, a0, a0 + Math.PI * 0.36);
    ctx.stroke();
  }

  // Cyan inner calibration ring + directional ticks
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, 184, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI * 2) / 24;
    const isMajor = i % 6 === 0;
    ctx.save();
    ctx.rotate(a);
    ctx.fillRect(-3, isMajor ? -236 : -202, 6, isMajor ? 22 : 12);
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}
