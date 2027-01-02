/**
 * Office furniture, sized from the real things: 1600 x 800 desks at 735 mm,
 * 27-inch monitors, chairs on five castors.
 */
import * as THREE from 'three';
import { Kit, v, col, faces } from './kit';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from './rng';
import { T } from './textures';
import { detail } from './gfx';
import type { Act, Person } from './folk';

type Make = (name: string, p: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial;
export type Fit = { matt: THREE.MeshStandardMaterial; soft: THREE.MeshStandardMaterial; steel: THREE.MeshStandardMaterial; screen: THREE.MeshStandardMaterial; leaf: THREE.MeshStandardMaterial; keys: THREE.MeshStandardMaterial };

let ui: THREE.Texture | undefined;
/** Eight screens' worth of everyday work: tables, charts, a map, a message list. */
const uiMap = () => (ui ??= T.text((g) => {
  const r = rng(404), w = 256, h = 144; for (let n = 0; n < 8; n++) {
    const x = (n % 4) * w, y = (n >> 2) * h, dark = n % 3 !== 1, ink = dark ? '#dfe8e5' : '#25302d'; g.fillStyle = dark ? '#101a1a' : '#eef1ef'; g.fillRect(x, y, w, h); g.fillStyle = dark ? '#1d2b2a' : '#d5dcd9'; g.fillRect(x, y, w, 12); g.fillStyle = dark ? '#172322' : '#e2e7e4'; g.fillRect(x, y + 12, 34, h - 12); for (let i = 0; i < 7; i++) { g.fillStyle = dark ? '#3c514e' : '#aab6b1'; g.fillRect(x + 6, y + 20 + i * 11, 20, 4); }
    const X = x + 42, Y = y + 20; if (n % 4 === 0) for (let i = 0; i < 10; i++) for (let j = 0; j < 7; j++) { g.fillStyle = j === 5 && r() < 0.3 ? '#54c79a' : ink; g.globalAlpha = j ? 0.5 : 0.85; g.fillRect(X + j * 29, Y + i * 11.5, 12 + r() * 12, 4); } else if (n % 4 === 1) for (let i = 0; i < 24; i++) { const q = 20 + 70 * Math.abs(Math.sin(i * 0.19 + n)) * (0.7 + r() * 0.3); g.fillStyle = '#3aa67c'; g.fillRect(X + i * 8.4, Y + 112 - q, 6, q); } else if (n % 4 === 2) for (let c = 0; c < 3; c++) { g.strokeStyle = ['#58b6ff', '#54c79a', '#ecd35e'][c]; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 40; i++) { const q = Y + 62 + c * 12 - 30 * Math.sin(i * 0.16 + c) - r() * 8; i ? g.lineTo(X + i * 5, q) : g.moveTo(X, q); } g.stroke(); } else for (let i = 0; i < 8; i++) { g.fillStyle = ink; g.globalAlpha = 0.8; g.fillRect(X, Y + i * 14, 50 + r() * 40, 4); g.globalAlpha = 0.35; g.fillRect(X, Y + 6 + i * 14, 120 + r() * 70, 3); } g.globalAlpha = 1;
  }
}, 1024, 288));

let caps: THREE.Texture | undefined;
/** The top of a keyboard, drawn in white so that one picture serves dark and light ones. */
const keysMap = () => (caps ??= T.text((g, w, h) => {
  g.fillStyle = '#6b6b6b'; g.fillRect(0, 0, w, h); const U = w / 22.9, rows: [number, number[]][] = [[0.3, [1, -0.6, 1, 1, 1, 1, -0.4, 1, 1, 1, 1, -0.4, 1, 1, 1, 1]], [1.45, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2]], [2.45, [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5]], [3.45, [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25]], [4.45, [1.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.75]], [5.45, [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25]]];
  const cap = (x: number, y: number, n: number, m = 1) => { g.fillStyle = '#f4f4f4'; g.beginPath(); g.roundRect((x + 0.07) * U, (y + 0.07) * U, (n - 0.14) * U, (m - 0.14) * U, U * 0.13); g.fill(); g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect((x + 0.1) * U, (y + m - 0.2) * U, (n - 0.2) * U, U * 0.1); if (n < 2.5) { g.fillStyle = '#8e8e8e'; g.fillRect((x + 0.26) * U, (y + 0.26) * U, U * 0.2, U * 0.24); } };
  for (const [y, r] of rows) { let x = 0.25; for (const n of r) { if (n > 0) cap(x, y, n); x += Math.abs(n); } }
  for (const y of [0.3, 1.45, 2.45]) for (let i = 0; i < 3; i++) cap(15.5 + i, y, 1); cap(16.5, 4.45, 1); for (let i = 0; i < 3; i++) cap(15.5 + i, 5.45, 1); for (let y = 0; y < 4; y++) for (let i = 0; i < 3; i++) cap(18.75 + i, 1.45 + y, 1); cap(18.75, 5.45, 2); cap(20.75, 5.45, 1); cap(21.75, 1.45, 0.95, 2); cap(21.75, 3.45, 0.95, 3);
}, 1024, 302));

export const fit = (mat: Make, tag: string, glow = 1): Fit => ({ matt: mat(tag + 'Matt', { roughness: 0.55 }), soft: mat(tag + 'Soft', { roughness: 0.95 }), steel: mat(tag + 'Steel', { color: '#aab0b2', roughness: 0.38, metalness: 0.7 }), screen: mat(tag + 'Screen', { color: '#050606', emissive: '#ffffff', emissiveMap: uiMap(), emissiveIntensity: glow, roughness: 0.35 }), leaf: mat(tag + 'Leaf', { roughness: 0.7, side: THREE.DoubleSide }), keys: mat(tag + 'Keys', { map: keysMap(), roughness: 0.6 }) });
const soft = (k: Kit, M: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, c: string, r = 0.03, tilt = 0) => { const g = detail.low ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)); g.rotateX(tilt); k.B.add(M, g.translate(x, y, z), col(c)); };

export function chair(k: Kit, F: Fit, c = '#2a2f33') {
  soft(k, F.soft, 0.49, 0.075, 0.47, 0, 0.455, 0.02, c); soft(k, F.soft, 0.45, 0.52, 0.05, 0, 0.84, -0.235, c, 0.024, -0.12); k.box(F.matt, 0.06, 0.34, 0.03, 0, 0.42, -0.25, '#1b1e20'); k.cyl(F.steel, 0.022, 0.028, 0.34, 0, 0.09, 0, 10); for (const s of [-1, 1]) { k.box(F.matt, 0.05, 0.03, 0.24, s * 0.285, 0.655, -0.01, '#1b1e20'); k.box(F.matt, 0.03, 0.2, 0.04, s * 0.285, 0.46, -0.05, '#1b1e20'); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283, x = Math.cos(a) * 0.29, z = Math.sin(a) * 0.29; k.rod(F.matt, v(0, 0.1, 0), v(x, 0.075, z), 0.017, 6, '#1b1e20'); if (!detail.low) k.B.add(F.matt, new THREE.SphereGeometry(0.03, 8, 6).translate(x, 0.03, z), col('#101214')); }
}
function monitor(k: Kit, F: Fit, x: number, z: number, turn: number, pick: number, raise = 0) {
  k.at(v(x, 0, z), turn, () => { k.box(F.matt, 0.615, 0.365, 0.022, 0, 0.9 + raise, 0.012, '#15181a'); const u = (pick % 4) / 4, w = 1 - ((pick >> 2) + 1) / 2, g = new THREE.BufferGeometry(), y0 = 0.908 + raise, y1 = 1.257 + raise, X = 0.3; g.setAttribute('position', new THREE.Float32BufferAttribute([X, y0, 0, -X, y0, 0, -X, y1, 0, X, y0, 0, -X, y1, 0, X, y1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([u, w, u + 0.25, w, u + 0.25, w + 0.5, u, w, u + 0.25, w + 0.5, u, w + 0.5], 2)); k.B.add(F.screen, g);
    k.box(F.steel, 0.045, 0.32 + raise, 0.03, 0, 0.735, 0.045); k.box(F.steel, 0.24, 0.012, 0.18, 0, 0.735, 0.03); });
}
/** A desk with its chair, for someone at the origin facing +z. */
export function desk(k: Kit, F: Fit, r: () => number, o: { two?: boolean; top?: string; w?: number } = {}) {
  const w = o.w ?? 1.58; k.box(F.matt, w, 0.028, 0.78, 0, 0.707, 0.69, o.top ?? '#d9cbb2'); k.box(F.matt, w, 0.012, 0.78, 0, 0.695, 0.69, '#b9a98c'); for (const s of [-1, 1]) { k.box(F.steel, 0.05, 0.69, 0.05, s * (w / 2 - 0.09), 0, 0.42); k.box(F.steel, 0.05, 0.69, 0.05, s * (w / 2 - 0.09), 0, 0.96); k.box(F.steel, 0.05, 0.04, 0.54, s * (w / 2 - 0.09), 0.65, 0.69); } k.box(F.matt, 0.4, 0.55, 0.5, w / 2 - 0.33, 0.04, 0.76, '#cfd3d2');
  const n = Math.floor(r() * 8); if (o.two) { monitor(k, F, -0.325, 0.86, -0.16, n); monitor(k, F, 0.325, 0.86, 0.16, (n + 3) % 8); } else monitor(k, F, 0, 0.86, 0, n);
  const dark = r() < 0.5; k.box(F.matt, 0.446, 0.013, 0.14, 0, 0.735, 0.44, dark ? '#24282b' : '#d4d8d7');
  if (detail.low) k.box(F.matt, 0.06, 0.022, 0.1, -0.285, 0.735, 0.44, '#24282b'); else {
    const g = new THREE.BufferGeometry(), X = 0.219, y = 0.7486, z0 = 0.375, z1 = 0.505; g.setAttribute('position', new THREE.Float32BufferAttribute([X, y, z0, -X, y, z1, X, y, z1, X, y, z0, -X, y, z0, -X, y, z1], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1], 2)); k.B.add(F.keys, g, col(dark ? '#3a4044' : '#eceeed'));
    k.B.add(F.matt, new THREE.SphereGeometry(1, 18, 10).scale(0.031, 0.025, 0.053).translate(-0.285, 0.7355, 0.424), col('#22262a')); k.B.add(F.matt, new THREE.BoxGeometry(0.006, 0.006, 0.016).rotateX(0.35).translate(-0.285, 0.7565, 0.452), col('#50575b'));
  } if (r() < 0.75) k.cyl(F.matt, 0.041, 0.036, 0.095, 0.52 * (r() < 0.5 ? 1 : -1), 0.735, 0.56, 14, ['#f1f1ec', '#2b5f4c', '#33475f', '#c8b28a'][Math.floor(r() * 4)]); if (r() < 0.6) { const x = (r() < 0.5 ? 1 : -1) * 0.55; for (let i = 0; i < 3; i++) k.box(F.matt, 0.21, 0.004, 0.297, x + r() * 0.02, 0.735 + i * 0.004, 0.66 + r() * 0.03, '#f4f4ef'); } if (r() < 0.4) k.box(F.matt, 0.075, 0.009, 0.15, 0.36, 0.735, 0.47, '#16191b');
  chair(k, F, r() < 0.5 ? '#2a2f33' : '#3b4a4f');
}
/** Someone by name and what they are doing, such as 'dan-type'. */
export const person = (s: string, m: THREE.Matrix4): Person => { const [who, act] = s.split('-'); return { m, who, act: act as Act }; };
/** Desks in facing pairs, `n` along x, centred on the origin. `seats` names who sits where ('' leaves one empty) and they are added to `who`. */
export function pod(k: Kit, F: Fit, n: number, seats: string[], who: Person[], seed: number, two = true) {
  const r = rng(seed); let i = 0; for (const s of [-1, 1]) for (let q = 0; q < n; q++) { const x = (q - (n - 1) / 2) * 1.6, name = seats[i++ % seats.length]; k.at(v(x * -s, 0, s * 1.1), s > 0 ? Math.PI : 0, () => { desk(k, F, r, { two }); if (name) who.push(person(name, k.matrix(v(0, 0, 0), 0))); }); }
  k.box(F.soft, n * 1.6, 0.42, 0.03, 0, 0.66, 0, '#6f8a80');
}
/** A floor plant: broad leaves on arching stems. */
export function plant(k: Kit, F: Fit, x: number, z: number, h: number, seed: number) {
  const r = rng(seed), P = 0.17 + h * 0.06; k.at(v(x, 0, z), 0, () => { k.cyl(F.matt, P, P * 0.76, 0.42, 0, 0, 0, 18, '#e6e5df'); k.cyl(F.matt, P * 0.92, P * 0.92, 0.01, 0, 0.405, 0, 18, '#2d241c'); const n = detail.low ? 9 : 17; for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.5, up = 0.42 + (h - 0.42) * (0.35 + 0.65 * ((i * 0.618) % 1)), o = (0.16 + r() * 0.26) * (h / 1.5), d = v(Math.cos(a), 0, Math.sin(a)), s = v(-d.z, 0, d.x), b = v(d.x * 0.03, 0.4, d.z * 0.03), t = d.clone().multiplyScalar(o).setY(up), L = 0.2 + h * 0.13, W = 0.05 + h * 0.03; if (!detail.low) k.rod(F.leaf, b, t, 0.006, 5, '#3d5a33'); const at = (f: number, w: number, q: number) => t.clone().addScaledVector(d, L * f).addScaledVector(s, w * W).add(v(0, L * (0.34 * f - 0.72 * f * f) + Math.abs(w) * 0.02 + q, 0)); const c = ['#2f5a33', '#3c6b3a', '#26492c'][i % 3]; for (const e of [-1, 1]) k.B.add(F.leaf, faces(e > 0 ? [[at(0, 0, 0), at(0.35, 1, 0), at(0.35, 0, 0)], [at(0.35, 0, 0), at(0.35, 1, 0), at(0.72, 0.8, 0), at(0.72, 0, 0)], [at(0.72, 0, 0), at(0.72, 0.8, 0), at(1, 0, 0)]] : [[at(0, 0, 0), at(0.35, 0, 0), at(0.35, -1, 0)], [at(0.35, -1, 0), at(0.35, 0, 0), at(0.72, 0, 0), at(0.72, -0.8, 0)], [at(0.72, -0.8, 0), at(0.72, 0, 0), at(1, 0, 0)]]), col(c)); } });
}
