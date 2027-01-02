/**
 * The data hall, inside the unit next door to the customer. It stands in for
 * computers that really belong to many companies in many places: two rows of
 * servers, and a screen that works through the sums for whichever topic is open.
 */
import * as THREE from 'three';
import { Kit, v, col, faces } from './kit';
import { wall } from './town';
import { T } from './textures';
import { std } from './patch';
import { PADS } from './plan';
import { HALL, indoorMat, lamps } from './indoors';
import { paint, hasScreen, W, H } from './screens';
import { rng } from './rng';

const X = 5090, Z = HALL.z0, Y = PADS.estate.y, hw = (HALL.x1 - HALL.x0) / 2, D = HALL.z1 - HALL.z0, HT = HALL.h;
export const hallLight = lamps(v(X, Y + 4.3, Z + 11), v(X, Y + 2.6, Z + 1.6));

export function dataHall(k: Kit) {
  const mat = indoorMat(hallLight), extra = new THREE.Group(), r = rng(71);
  const tiles = T.text((g, w) => { g.fillStyle = '#c3c8c8'; g.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '60,70,72'},.16)`; g.fillRect(r() * w, r() * w, 2, 2); } g.strokeStyle = '#7d8586'; g.lineWidth = 4; g.strokeRect(0, 0, w, w); }, 256, 256); tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(1 / 0.6, 1 / 0.6);
  const m = { wall: mat('hallWall', { color: '#d9dddb', roughness: 0.85 }), floor: mat('hallFloor', { map: tiles, roughness: 0.34 }), paint: mat('hallPaint', { roughness: 0.5 }), steel: mat('hallSteel', { color: '#9aa1a3', roughness: 0.4, metalness: 0.7 }), lamp: mat('hallLamp', { color: '#ffffff', emissive: '#f2f7ff', emissiveIntensity: 2.4 }) };

  /* Rack fronts: three layouts side by side, and the same again with only the lights. */
  const RW = 256, RH = 940, lights: [number, number, string][][] = [[], []];
  const front = T.text((g) => { for (let n = 0; n < 3; n++) { const x = n * RW; g.fillStyle = '#15191b'; g.fillRect(x, 0, RW, RH); g.fillStyle = '#262c2f'; g.fillRect(x + 8, 8, RW - 16, RH - 16); let y = 30; while (y < RH - 50) { const u = [18, 18, 36, 36, 72][Math.floor(r() * 5)], h = u - 3; g.fillStyle = r() < 0.16 ? '#14181a' : ['#3a4246', '#30373b', '#444c50'][Math.floor(r() * 3)]; g.fillRect(x + 22, y, RW - 44, h); g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(x + 22, y, RW - 44, 2); g.fillStyle = '#101416'; if (u > 30) for (let q = 0; q < 8; q++) g.fillRect(x + 64 + q * 19, y + 7, 14, h - 14); else for (let q = 0; q < 22; q++) g.fillRect(x + 64 + q * 7, y + 5, 4, h - 9); for (let q = 0; q < 3; q++) if (r() < 0.7) lights[r() < 0.6 ? 0 : 1].push([x + 30 + q * 10, y + h / 2 - 3, r() < 0.8 ? '#5dffb0' : r() < 0.6 ? '#7cc4ff' : '#ffd866']); y += u; } g.fillStyle = 'rgba(0,0,0,.28)'; for (let q = 0; q < RH; q += 6) g.fillRect(x + 8, q, RW - 16, 2); } }, RW * 3, RH);
  const glow = (n: number) => T.text((g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (const [x, y, c] of lights[n]) { g.fillStyle = c; g.fillRect(x, y, 6, 6); } }, RW * 3, RH);
  const rack = mat('hallRack', { map: front, roughness: 0.42, vertexColors: false }), leds = [0, 1].map((n) => new THREE.MeshBasicMaterial({ name: `hallLed${n}`, map: glow(n), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], RZ = 0.62, N = Math.floor((D - 3.4) / RZ), RX = 3.95, RHm = 2.25;

  k.at(v(X, Y, Z), 0, () => {
    k.at(v(0, 0, 0), 0, () => wall(k, m.wall, hw * 2, HT, [], { tint: '#56625e' })); k.at(v(0, 0, D), Math.PI, () => wall(k, m.wall, hw * 2, HT)); k.at(v(hw, 0, D / 2), -Math.PI / 2, () => wall(k, m.wall, D, HT)); k.at(v(-hw, 0, D / 2), Math.PI / 2, () => wall(k, m.wall, D, HT));
    k.B.add(m.floor, faces([[v(-hw, 0.06, D), v(hw, 0.06, D), v(hw, 0.06, 0), v(-hw, 0.06, 0)]])); k.B.add(m.paint, faces([[v(-hw, HT, 0), v(hw, HT, 0), v(hw, HT, D), v(-hw, HT, D)]]), col('#8d9694'));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) { k.box(m.lamp, 0.16, 0.03, 2.3, s * 1.7, HT - 0.42, 3.6 + i * 3); k.box(m.paint, 0.24, 0.07, 2.4, s * 1.7, HT - 0.39, 3.6 + i * 3, '#dfe3e2'); for (const q of [-1, 1]) k.rod(m.steel, v(s * 1.7, HT - 0.32, 3.6 + i * 3 + q), v(s * 1.7, HT, 3.6 + i * 3 + q), 0.006, 5); }
      // The row: cabinet carcass, plinth, and a cable tray overhead feeding it.
      const L = N * RZ, zc = 2.6 + L / 2; k.box(m.paint, 1.06, RHm, L, s * (RX + 0.56), 0.1, zc, '#1a1f21'); k.box(m.paint, 1.0, 0.05, L, s * (RX + 0.56), 0.06, zc, '#0d1011');
      for (const e of [-1, 1]) k.box(m.steel, 0.03, 0.09, L + 1.4, s * (RX + 0.5) + e * 0.26, 2.95, zc); for (let q = 0; q < L / 0.4; q++) k.box(m.steel, 0.5, 0.02, 0.03, s * (RX + 0.5), 2.96, 2.6 + q * 0.4);
      for (let c = 0; c < 7; c++) k.rod(m.paint, v(s * (RX + 0.5) + (c - 3) * 0.062, 3.0, 2.2), v(s * (RX + 0.5) + (c - 3) * 0.062, 3.0, 2.6 + L), 0.024, 6, ['#2f7f5d', '#2b6ea8', '#23282b', '#2f7f5d', '#d8dcd9', '#23282b', '#2b6ea8'][c]);
      for (let q = 0; q < N; q += 4) k.box(m.paint, 0.14, 0.62, 0.05, s * (RX + 0.5), 2.35, 2.6 + RZ * (q + 0.5), '#23282b');
      for (let q = 0; q < 5; q++) k.rod(m.steel, v(s * (RX + 0.5) + 0.26, 3.0, 3 + q * 3), v(s * (RX + 0.5) + 0.26, HT, 3 + q * 3), 0.006, 5);
      // Duct along each side for cold air.
      k.cyl(m.steel, 0.001, 0.001, 0.001); k.B.add(m.steel, new THREE.CylinderGeometry(0.32, 0.32, D - 0.4, 24, 1).rotateX(Math.PI / 2).translate(s * (hw - 0.55), 4.1, D / 2)); for (let q = 0; q < 8; q++) k.B.add(m.steel, new THREE.TorusGeometry(0.325, 0.018, 6, 24).translate(s * (hw - 0.55), 4.1, 1.2 + q * 2.2));
      for (let i = 0; i < N; i++) {
        const n = Math.floor(r() * 3), a = 2.6 + i * RZ + 0.012, b = a + RZ - 0.024, x = s * RX, y0 = 0.12, y1 = 0.1 + RHm - 0.02, u0 = n / 3, u1 = (n + 1) / 3; const P = s > 0 ? [[x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]] : [[x, y0, b], [x, y0, a], [x, y1, a], [x, y1, b]];
        const q = [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]; for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(X + P[j][0], Y + P[j][1], Z + P[j][2]); uv.push(q[j][0], q[j][1]); nor.push(-s, 0, 0); } k.box(m.steel, 0.02, 0.16, 0.02, s * (RX - 0.012), 1.1, b - 0.045);
      }
    }
    // Frame around the screen, and a shelf of light below it.
    k.box(m.paint, 7.24, 4.12, 0.1, 0, 0.5, 0.02, '#0c0f10');
  });
  const geo = (d: number) => { const g = new THREE.BufferGeometry(), p = pos.map((x, i) => (i % 3 ? x : x + nor[i] * d)); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g; };
  extra.add(new THREE.Mesh(geo(0.002), rack), ...leds.map((l, i) => new THREE.Mesh(geo(0.005 + i * 0.001), l)));

  /* The screen. */
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d')!, tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(7.04, 3.96), std({ name: 'hallScreen', color: '#000000', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 1.25, roughness: 1, envMapIntensity: 0, vertexColors: false })); face.position.set(X, Y + 2.56, Z + 0.125); extra.add(face);
  void document.fonts?.load('600 40px "Funnel Display"'); void document.fonts?.load('600 40px "Funnel Sans"'); void document.fonts?.load('500 40px "Funnel Sans"');

  let id: string | null | undefined, from = 0, last = -1;
  return {
    extra,
    /** Draws the open topic's figures, building them up over about three seconds once the camera has had time to arrive. */
    update(t: number, active: string | null, still: boolean) {
      leds[0].color.setScalar(1.3 + 0.5 * Math.sin(t * 2.1)); leds[1].color.setScalar(Math.sin(t * 7) + Math.sin(t * 11.3) > 0 ? 2 : 0.25);
      if (active !== id && (hasScreen(active) || id === undefined)) { id = active; from = t; last = -1; }
      const p = still ? 1 : Math.min(1, Math.max(0, (t - from - 1.4) / 3)); if (p === last || (p < 1 && p - last < 0.016 && last >= 0)) return; paint(g, hasScreen(id ?? null) ? id! : null, p); tex.needsUpdate = true; last = p;
    },
  };
}
