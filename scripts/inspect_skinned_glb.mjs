// Inspect public/models/fighter_skinned.glb with three's GLTFLoader in Node.
// Usage: node scripts/inspect_skinned_glb.mjs [path]
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const file = process.argv[2] || new URL('../public/models/fighter_skinned.glb', import.meta.url).pathname;
const buf = fs.readFileSync(file);

// Raw chunk breakdown
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
const bySem = {};
const accBytes = (i) => {
  const a = json.accessors[i];
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
  const bytes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
  return a.count * comps * bytes;
};
for (const m of json.meshes) for (const p of m.primitives) {
  for (const [k, v] of Object.entries(p.attributes)) bySem[k] = (bySem[k] || 0) + accBytes(v);
  bySem.INDICES = (bySem.INDICES || 0) + accBytes(p.indices);
}
let animBytes = 0;
for (const an of json.animations || []) for (const s of an.samplers) animBytes += accBytes(s.input) + accBytes(s.output);
console.log('file KB', (buf.length / 1024).toFixed(1));
console.log('mesh KB by attribute', Object.fromEntries(Object.entries(bySem).map(([k, v]) => [k, +(v / 1024).toFixed(1)])));
console.log('animation KB', (animBytes / 1024).toFixed(1));

const loader = new GLTFLoader();
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
loader.parse(ab, '', (gltf) => {
  const bones = [];
  const meshes = [];
  gltf.scene.traverse((o) => {
    if (o.isBone) bones.push(o.name);
    if (o.isSkinnedMesh) meshes.push(`${o.name}[${o.material.name}] v=${o.geometry.attributes.position.count}`);
  });
  const box = new THREE.Box3().setFromObject(gltf.scene);
  console.log('bones', bones.length, bones.join(','));
  console.log('skinned meshes', meshes.join(' | '));
  console.log('bbox', box.min.toArray().map((v) => v.toFixed(1)), box.max.toArray().map((v) => v.toFixed(1)));
  console.log('animations', gltf.animations.map((c) => `${c.name}(${c.duration.toFixed(2)}s,${c.tracks.length}tr)`).join(' '));
}, (err) => { console.error('PARSE ERROR', err); process.exit(1); });
