/**
 * The industrial estate and the customer's own site: steel-portal units with
 * profiled cladding on a brick dado, a glazed office, loading doors, and
 * everything electrical a business this size would own.
 */
import * as THREE from 'three';
import { Kit, v, col, faces } from './kit';
import { box } from './gfx';
import { shell, car, CARS, type Open } from './town';
import { transformer, kiosk, lampPost } from './subs';
import { PADS } from './plan';
import { rng } from './rng';
import { T } from './textures';
import { WINDOW, DOOR } from './meterroom';
import { lockup, mark, sign, type Brand } from './brand';
import { std } from './patch';

export type Anchors = { roof: THREE.Vector3; meter: THREE.Vector3; intake: THREE.Vector3; battery: THREE.Vector3; ev: THREE.Vector3; office: THREE.Vector3 };

type Unit = { x: number; z: number; w: number; d: number; h: number; c: string; trim: string; rot: number; bays: number; dock?: number; pv?: boolean; office?: number; sign?: string; name?: string; brand?: Brand; lit?: boolean };
function unit(k: Kit, u: Unit, seed: number) {
  const m = k.m, r = rng(seed), { w, d, h } = u;
  k.at(v(u.x, 0, u.z), u.rot, () => {
    // Front elevation (+z): office glazing at one end, roller doors along the rest.
    const F: Open[] = [], ow = u.office ?? 14, n = u.dock ?? 3, x0 = -w / 2 + ow + 4, span = w / 2 - 3 - x0; for (let i = 0; i < n; i++) F.push({ x: x0 + (span * (i + 0.5)) / n, y: 0.02, w: Math.min(4.8, span / n - 1.6), h: 5.2, kind: 'roller', tint: '#c3c9cb' }); for (let i = 0; i < n; i++) if (i % 2 === 0) F.push({ x: x0 + (span * (i + 0.5)) / n + Math.min(4.8, span / n - 1.6) / 2 + 0.75, y: 0.05, w: 0.95, h: 2.1, kind: 'door', tint: u.trim });
    const S: Open[] = [{ x: d * 0.3, y: 0.05, w: 0.95, h: 2.1, kind: 'door', tint: u.trim }];
    shell(k, m.clad, w, d, h, F, [{ x: -w * 0.3, y: 0.05, w: 0.95, h: 2.1, kind: 'door', tint: u.trim }], S, u.sign ? [{ x: DOOR.z - u.z, y: 0.05, w: DOOR.w, h: DOOR.h, kind: 'hole' }, { x: WINDOW.z - u.z, y: WINDOW.y, w: WINDOW.w, h: WINDOW.h, kind: 'hole' }] : S, { tint: u.c, depth: 0.16, sill: false });
    // Brick dado (split around the doors), corner trims, parapet, downpipes.
    const cuts = F.map((q) => [q.x - q.w / 2 - 0.05, q.x + q.w / 2 + 0.05]).sort((a, b) => a[0] - b[0]); let a = -w / 2 + ow; for (const [c, e] of [...cuts, [w / 2, w / 2]]) { if (c > a + 0.1) k.box(m.brickRed, c - a, 2.2, 0.16, (a + c) / 2, 0, d / 2 + 0.06); a = Math.max(a, e); }
    k.box(m.brickRed, w, 2.2, 0.16, 0, 0, -d / 2 - 0.06); for (const s of [-1, 1]) { const X = s * (w / 2 + 0.06), C = s * d * -0.11, a = C - d * 0.39, b = C + d * 0.39, c = u.z - WINDOW.z; const e = u.z - DOOR.z; if (u.sign && s > 0) for (const [p, q, t] of [[a, c - WINDOW.w / 2, 2.2], [c - WINDOW.w / 2, c + WINDOW.w / 2, WINDOW.y], [c + WINDOW.w / 2, e - DOOR.w / 2, 2.2], [e + DOOR.w / 2, b, 2.2]]) k.box(m.brickRed, 0.16, t, q - p, X, 0, (p + q) / 2); else k.box(m.brickRed, 0.16, 2.2, d * 0.78, X, 0, C); for (const q of [-1, 1]) k.box(m.clad, 0.42, h + 0.5, 0.42, s * (w / 2 - 0.12), 0, q * (d / 2 - 0.12), u.trim); }
    for (const s of [-1, 1]) { k.box(m.clad, w + 0.3, 1.0, 0.24, 0, h - 0.35, s * (d / 2 + 0.05), u.trim); k.box(m.clad, 0.24, 1.0, d + 0.3, s * (w / 2 + 0.05), h - 0.35, 0, u.trim); for (let i = 1; i < 5; i++) k.rod(m.galv, v(-w / 2 + (w * i) / 5, 0, s * (d / 2 + 0.2)), v(-w / 2 + (w * i) / 5, h - 0.4, s * (d / 2 + 0.2)), 0.06, 7, '#8f989b'); }
    // Low-pitch roof in one or more spans behind the parapet, with rooflights.
    const sp = u.bays, sw = d / sp, rise = sw * 0.052; for (let i = 0; i < sp; i++) { const z = -d / 2 + sw * (i + 0.5), y = h - 0.25; k.B.add(m.clad, faces([[v(-w / 2, y, z + sw / 2), v(w / 2, y, z + sw / 2), v(w / 2, y + rise, z), v(-w / 2, y + rise, z)], [v(w / 2, y, z - sw / 2), v(-w / 2, y, z - sw / 2), v(-w / 2, y + rise, z), v(w / 2, y + rise, z)]]), col('#a9afb1')); k.box(m.clad, w - 0.4, 0.05, 0.5, 0, y + rise, z, '#8f9698');
      for (let q = 0; q < Math.floor(w / 7); q++) for (const s of [-1, 1]) { const X = -w / 2 + 5 + q * 7; if (u.pv && s > 0 && X < w / 2 - 8) continue; const g = box(1.0, 0.03, sw * 0.36); g.rotateX(s * 0.104); g.translate(X, y + rise * 0.5 + 0.04, z + s * sw * 0.25); k.B.add(m.render, g, col('#dfe5e4')); }
      if (u.pv) { const rows = Math.floor((sw / 2 - 1.6) / 1.2), nn = Math.floor((w - 9) / 2.35); for (let j = 0; j < rows; j++) for (let q = 0; q < nn; q++) { if (q % 9 === 8) continue; const g = box(2.278, 0.035, 1.134); const uv = g.attributes.uv as THREE.BufferAttribute; for (let e = 8; e < 12; e++) { const uu = uv.getX(e); uv.setXY(e, uv.getY(e), uu); } g.rotateX(0.104); const t = 1.1 + j * 1.2; g.translate(-w / 2 + 5 + q * 2.33, y + rise * (1 - (t / (sw / 2))) + 0.14, z + t); k.B.add(m.pv, g); } } }
    for (let i = 0; i < 4; i++) { const x = -w * 0.34 + i * w * 0.2, z = -d / 2 + sw * 0.22; k.box(m.galv, 2.2, 1.3, 1.5, x, h, z, '#c4c9ca'); k.cyl(m.darkSteel, 0.45, 0.45, 0.1, x, h + 1.3, z, 14); }
    // Two-storey glazed office corner.
    k.at(v(-w / 2 + ow / 2, 0, d / 2 + 0.6), 0, () => { const H = 7.2; k.box(m.concrete, ow, 0.3, 1.6, 0, 0, 0, '#9b9d9c'); for (let fl = 0; fl < 2; fl++) for (let i = 0; i < Math.round(ow / 1.4); i++) { const bw = ow / Math.round(ow / 1.4), x = -ow / 2 + bw * (i + 0.5); k.box(r() < 0.6 ? m.windowLit : m.window, bw - 0.07, 2.65, 0.05, x, 0.4 + fl * 3.4, 0.62); k.box(m.paint, 0.07, H - 0.3, 0.12, x - bw / 2, 0.3, 0.64, '#3c4348'); } for (const y of [0.3, 1.35, 3.05, 3.75, 4.75, 6.45]) k.box(m.paint, ow, 0.08, 0.12, 0, y, 0.64, '#3c4348'); k.box(m.clad, ow, 0.62, 0.1, 0, 3.1, 0.62, u.trim); k.box(m.clad, ow + 0.3, 0.9, 1.7, 0, 6.5, 0, u.trim); for (const s of [-1, 1]) k.box(m.clad, 0.3, H, 1.5, s * (ow / 2 + 0.05), 0, 0, u.trim); k.box(m.paint, 3.4, 0.16, 1.9, 0, 2.95, 1.4, '#3c4348'); for (const s of [-1.5, 1.5]) k.cyl(m.galv, 0.06, 0.06, 2.95, s, 0, 2.2, 8); k.box(m.glass, 1.9, 2.4, 0.06, 0, 0.3, 0.66); });
    if (u.sign ?? u.name) { const t = T.text((g, W, H) => { g.fillStyle = '#eef1f1'; g.fillRect(0, 0, W, H); g.fillStyle = '#233a4a'; g.font = `600 ${H * 0.56}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((u.sign ?? u.name)!, W / 2, H / 2 + 4); }, 512, 96); signs.push({ t, at: k.world(v(-w / 2 + ow + 8, h - 1.75, d / 2 + 0.2)), rot: u.rot, w: 9, h: 1.7 }); }
    // A branded unit has its name on the front and on the sunny end wall.
    if (u.brand) { const t = T.text((g, W, H) => { g.fillStyle = '#f6f8f8'; g.fillRect(0, 0, W, H); lockup(g, u.brand!, H * 0.28, H / 2, H * 0.6, '#16202b'); }, 1180, 200); t.anisotropy = 8; signs.push({ t, at: k.world(v(-w / 2 + ow + 10, h - 1.7, d / 2 + 0.2)), rot: u.rot, w: 12.4, h: 2.1 }, { t, at: k.world(v(w / 2 + 0.24, h - 3.1, 0)), rot: u.rot + Math.PI / 2, w: 17.7, h: 3 }); }
  });
}
type Sign = { t: THREE.Texture; at: THREE.Vector3; rot: number; w: number; h: number };
const signs: Sign[] = [], decals: THREE.Mesh[] = [];

export function bays(k: Kit, x: number, z: number, n: number, s: number, seed: number, fill = 0.65, ev = 0) { // row of parking bays facing -z*s
  const r = rng(seed), m = k.m; for (let i = 0; i <= n; i++) k.slab(m.line, 0.1, 4.8, x + i * 2.5, 0.075, z); for (let i = 0; i < n; i++) { const X = x + i * 2.5 + 1.25; if (i < ev) { k.slab(m.paint, 2.3, 4.6, X, 0.07, z, '#4d8a63'); k.at(v(X, 0, z - s * 2.75), 0, () => { k.box(m.concrete, 0.5, 0.12, 0.45, 0, 0, 0); k.box(m.paint, 0.25, 1.4, 0.17, 0, 0.12, 0, '#eceeee'); k.box(m.paint, 0.26, 0.1, 0.18, 0, 1.38, 0, '#2c8a57'); k.box(m.glass, 0.17, 0.14, 0.02, 0, 1.12, s * 0.09); k.rod(m.black, v(0.14, 0.85, s * 0.14), v(0.3, 0.3, s * 0.35), 0.018, 5); k.rod(m.black, v(0.3, 0.3, s * 0.35), v(0.55, 0.62, s * 0.62), 0.018, 5); }); } if (r() < fill) car(k, X, z + (r() - 0.5) * 0.4, r() < 0.8 ? (s > 0 ? Math.PI : 0) : (s > 0 ? 0 : Math.PI), CARS[Math.floor(r() * CARS.length)], r() < 0.1); }
}
export function hgv(k: Kit, x: number, z: number, rot: number, c: string, trailer = '#eceeee') {
  const m = k.m; k.at(v(x, 0, z), rot, () => {
    k.box(m.clad, 2.55, 2.75, 13.4, 0, 1.2, -2.6, trailer); k.box(m.darkSteel, 1.1, 0.25, 13, 0, 0.92, -2.6); k.box(m.paint, 2.56, 0.1, 13.42, 0, 1.15, -2.6, '#3a3f42'); k.box(m.paint, 0.05, 2.6, 0.06, 0, 1.25, -9.33, '#3a3f42'); for (const s of [-1, 1]) { k.box(m.galv, 0.05, 0.5, 6, s * 1.22, 0.5, -1.2); k.box(m.red, 0.4, 0.14, 0.05, s * 0.95, 0.95, -9.32); }
    const P: [number, number][] = [[4.4, 0.45], [6.45, 0.45], [6.5, 1.5], [6.25, 2.75], [5.6, 3.55], [4.4, 3.65]], F: THREE.Vector3[][] = [], A = P.map(([q, y]) => v(1.22, y, q)), B = P.map(([q, y]) => v(-1.22, y, q)); for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; F.push([A[i], A[j], B[j], B[i]]); } for (let i = 1; i < P.length - 1; i++) F.push([A[0], A[i + 1], A[i]], [B[0], B[i], B[i + 1]]); k.B.add(m.gloss, faces(F), col(c));
    k.B.add(m.glass, faces([[v(-1.1, 1.75, 6.47), v(1.1, 1.75, 6.47), v(1.05, 2.72, 6.28), v(-1.05, 2.72, 6.28)]])); for (const s of [-1, 1]) { k.box(m.glass, 0.02, 0.85, 1.1, s * 1.225, 1.8, 5.65); k.box(m.black, 0.16, 0.75, 0.2, s * 1.42, 1.9, 6.2); k.box(m.white, 0.36, 0.2, 0.05, s * 0.88, 0.75, 6.48); } k.box(m.black, 2.1, 0.6, 0.05, 0, 0.95, 6.5); k.box(m.darkSteel, 0.9, 0.3, 4.2, 0, 0.75, 3.6);
    for (const [zz, w] of [[5.6, 1], [2.7, 2], [-5.2, 1], [-6.5, 1], [-7.8, 1]] as const) for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(0.5, 0.5, 0.3 * w, 18); g.rotateZ(Math.PI / 2); g.translate(s * (1.12 - 0.12 * (w - 1)), 0.5, zz); k.B.add(m.black, g); const h = new THREE.CylinderGeometry(0.27, 0.27, 0.02, 12); h.rotateZ(Math.PI / 2); h.translate(s * 1.28, 0.5, zz); k.B.add(m.galv, h); }
  });
}

export function estate(k: Kit): { anchors: Anchors; signs: THREE.Group; trees: [number, number, number, number][] } {
  const P = PADS.estate, m = k.m, y = P.y, trees: [number, number, number, number][] = []; let anchors!: Anchors; signs.length = decals.length = 0;
  k.at(v(0, y, 0), 0, () => {
    // Plots: customer first, then the neighbours.
    const yard = (x: number, z: number, w: number, d: number) => k.slab(m.asphalt, w, d, x, 0.03, z); yard(5212, 316, 130, 146 - 14); yard(5085, 316, 100, 128); yard(5356, 318, 142, 128); yard(5200, 424, 230, 66); yard(5372, 424, 110, 66);
    unit(k, { x: 5215, z: 322, w: 84, d: 44, h: 10.4, c: '#c9cfd0', trim: '#2d4a5e', rot: Math.PI, bays: 2, dock: 4, pv: true, office: 22, sign: 'YOUR BUSINESS' }, 1);
    unit(k, { x: 5090, z: 322, w: 60, d: 42, h: 9, c: '#8e999d', trim: '#4a5257', rot: Math.PI, bays: 2, dock: 3, brand: 'data' }, 2);
    unit(k, { x: 5357, z: 326, w: 104, d: 50, h: 12, c: '#dcdfde', trim: '#3f5f4a', rot: Math.PI, bays: 2, dock: 6 }, 3);
    unit(k, { x: 5150, z: 430, w: 70, d: 30, h: 8, c: '#a9b2b0', trim: '#6b2f2c', rot: 0, bays: 1, dock: 4 }, 4); unit(k, { x: 5262, z: 430, w: 80, d: 30, h: 8.5, c: '#7d8a92', trim: '#39424a', rot: 0, bays: 1, dock: 5 }, 5); unit(k, { x: 5385, z: 430, w: 64, d: 32, h: 9, c: '#c4c7c2', trim: '#77603a', rot: 0, bays: 1, dock: 3 }, 6);
    // Customer: car park with chargers, delivery bay, intake substation and battery.
    bays(k, 5190, 264, 22, 1, 11, 0.7, 6); bays(k, 5190, 281, 10, -1, 12, 0.6); hgv(k, 5185, 286, 0, '#1f4e79'); hgv(k, 5197, 281.5, 0, '#e8e9e8', '#2f5b7a'); k.slab(m.line, 0.12, 14, 5175, 0.075, 290);
    k.at(v(5160, 0, 352), 0, () => { // 11 kV intake: brick switchroom with louvred doors, then the customer's transformer
      const W = 6.4, D = 3.6; k.box(m.concrete, W + 1.2, 0.18, D + 1.2, 0, 0, 0); shell(k, m.brickRed, W, D, 3, [{ x: -1.6, y: 0.18, w: 1.7, h: 2.2, kind: 'garage', tint: '#2f5140' }, { x: 1.4, y: 0.18, w: 1.0, h: 2.2, kind: 'garage', tint: '#2f5140' }], [], [], []); k.box(m.concrete, W + 0.5, 0.22, D + 0.5, 0, 3, 0); for (const x of [-1.6, 1.4]) { k.box(m.yellow, 0.24, 0.24, 0.01, x, 1.55, D / 2 - 0.07); for (let i = 0; i < 6; i++) k.box(m.darkSteel, 0.8, 0.03, 0.03, x, 0.45 + i * 0.1, D / 2 - 0.06); }
      k.box(m.paint, 0.55, 0.85, 0.24, W / 2 - 0.55, 0.95, D / 2 + 0.12, '#e6e7e4'); k.box(m.glass, 0.32, 0.3, 0.02, W / 2 - 0.55, 1.35, D / 2 + 0.245); k.box(m.paint, 0.32, 0.1, 0.02, W / 2 - 0.55, 1.12, D / 2 + 0.245, '#c7a42a'); // metering cabinet
      k.at(v(0.2, 0, -5.2), 0, () => transformer(k, 0.24, 11, 0.4, false)); k.fence([[-3.8, -8], [3.8, -8], [3.8, -2.4], [-3.8, -2.4]], 2.4); });
    k.at(v(5160, 0, 334), 0, () => { k.box(m.slab, 4.2, 0.2, 8.4, 0, 0, 0); k.box(m.clad, 2.44, 2.6, 6.06, 0, 0.2, 0, '#eceeee'); for (let i = 0; i < 5; i++) { k.box(m.paint, 0.05, 2.2, 1.0, 1.24, 0.38, -2.4 + i * 1.2, '#dfe3e2'); k.box(m.darkSteel, 0.06, 0.6, 0.7, 1.25, 1.9, -2.4 + i * 1.2, '#6c7375'); } k.box(m.paint, 0.06, 0.3, 6.08, 1.23, 2.45, 0, '#2c8a57'); });
    // The metering company's van, by the meter room door.
    car(k, 5169.1, 337.4, Math.PI, '#f2f4f3', true); for (const s of [-1, 1]) { const o = sign(1.32, 0.51, 480, (g, W, H) => { g.clearRect(0, 0, W, H); mark(g, 'meter', 4, H * 0.14, H * 0.66); g.fillStyle = '#14241c'; g.font = `700 ${H * 0.31}px "Helvetica Neue", Arial, sans-serif`; g.fillText('Metering', H * 0.82, H * 0.43); g.fillText('Service Co.', H * 0.82, H * 0.76); }, (t) => std({ name: 'vanSign', map: t, transparent: true, depthWrite: false, roughness: 0.35, vertexColors: false })); o.rotation.set(0, (s * Math.PI) / 2, 0); o.rotateX(-0.085); o.position.copy(k.world(v(5169.1 + s * 0.972, 1.42, 337.62))); decals.push(o); }
    // Neighbours' yards.
    bays(k, 5062, 264, 14, 1, 13); bays(k, 5312, 262, 30, 1, 14, 0.7); hgv(k, 5085, 285, 0, '#8a1f23'); for (const [x, c] of [[5332, '#e8e9e8'], [5347, '#2b3b46'], [5377, '#c9771f']] as const) hgv(k, x, 286, 0, c); bays(k, 5120, 454, 20, -1, 15); bays(k, 5230, 454, 22, -1, 16); hgv(k, 5280, 398, Math.PI / 2, '#3b5c44'); bays(k, 5352, 455, 22, -1, 17); kiosk(k, 2.4, 2.2, 2, 5136, 262); kiosk(k, 2.4, 2.2, 2, 5306, 398);
    // Fences with a gap at each entrance, lights, and planting along the road.
    const f = (p: [number, number][]) => k.fence(p, 2.2, m.mesh, 0, false); f([[5200, 252], [5276, 252], [5276, 378], [5148, 378], [5148, 252], [5178, 252]]); f([[5286, 252], [5286, 378], [5426, 378], [5426, 254], [5340, 254]]); f([[5136, 378], [5036, 378], [5036, 254], [5070, 254]]);
    for (const [x, z, a] of [[5205, 251, 0], [5265, 251, 0], [5150, 300, 1.57], [5290, 300, 1.57], [5400, 256, 0], [5100, 256, 0], [5080, 392, 0], [5210, 392, 0], [5330, 392, 0]] as const) lampPost(k, x, z, 8, a);
    for (let x = 5150; x < 5420; x += 13) trees.push([x, 247.5, 1, 0.36 + ((x * 7) % 10) / 60]); for (let z = 262; z < 440; z += 16) trees.push([5030, z, z % 3 ? 2 : 1, 0.5]);
    anchors = { roof: k.world(v(5215, 11.5, 322)), meter: k.world(v(5162.6, 1.4, 354)), intake: k.world(v(5160, 3, 352)), battery: k.world(v(5160, 2.8, 334)), ev: k.world(v(5198, 1.4, 262)), office: k.world(v(5246, 6.5, 299)) };
  });
  const g = new THREE.Group(); for (const s of signs) { const mm = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), k.m.paint.clone()); const mat = mm.material as THREE.MeshStandardMaterial; mat.vertexColors = false; mat.map = s.t; mat.onBeforeCompile = k.m.paint.onBeforeCompile; mat.customProgramCacheKey = k.m.paint.customProgramCacheKey; mm.position.copy(s.at); mm.rotation.y = s.rot; g.add(mm); }
  if (decals.length) g.add(...decals); return { anchors, signs: g, trees };
}
