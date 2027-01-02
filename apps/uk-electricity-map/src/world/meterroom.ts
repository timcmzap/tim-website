/**
 * The meter room, inside the customer's building: a half-hourly meter on its
 * board, with the switches for solar, battery and chargers beside it. The Data
 * tour starts outside its door, and an engineer is on a visit at stop 2.
 *
 * The meter is an unbranded example of the usual British type: 279 x 170 x
 * 81 mm, a two-line display, optical port and sealed covers. Numbers on the
 * display and the supply label are made up.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Kit, v, col, faces } from './kit';
import { wall } from './town';
import { indoorMat, lamps } from './indoors';
import { T } from './textures';
import { std } from './patch';
import { HUE, lockup, mark, sign } from './brand';
import { folk } from './folk';
import { PADS } from './plan';

const X = 5174.93, Z = 337.1, Y = PADS.estate.y;
/** Room limits relative to the floor under the meter: x, height, z. */
const A = { x0: -1.73, x1: 2.6, h: 2.8, d: 4.4 };
/** Openings in the outside wall, measured along z: the door the tour comes in by, and a window. */
export const DOOR = { z: 338.9, w: 0.98, h: 2.12 };
export const WINDOW = { z: 340.72, w: 1.1, y: 1.0, h: 1.2 };

/** Ceiling light and window glow. Set by the theme. */
export const indoor = lamps(v(X + 0.75, Y + 2.62, Z + 1.7), v(X + A.x0 + 0.1, Y + 1.7, Z + 1.5));
const mat = indoorMat(indoor);

/** 5 x 7 dot-matrix letters, one byte a column. */
const DOTS: Record<string, string> = { ' ': '0000000000', '.': '0060600000', ':': '0036360000', '/': '2010080402', 0: '3E5149453E', 1: '00427F4000', 2: '4261514946', 3: '2141454B31', 4: '1814127F10', 5: '2745454539', 6: '3C4A494930', 7: '0171090503', 8: '3649494936', 9: '064949291E', A: '7E1111117E', B: '7F49494936', C: '3E41414122', D: '7F4141221C', E: '7F49494941', F: '7F09090901', H: '7F0808087F', I: '00417F4100', L: '7F40404040', M: '7F020C027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', R: '7F09192946', S: '4649494931', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463', k: '7F10284400', h: '7F08040478' };
/** What the display steps through: one line of label, one of figures, sixteen characters each. */
const PAGES: [string, string][] = [['IMPORT TOTAL', '4821736.4 kWh'], ['LAST HALF HOUR', '92.5 kWh'], ['EXPORT TOTAL', '186204.7 kWh'], ['MAX DEMAND', '312 kVA']];

export function meterRoom(k: Kit, low: boolean) {
  const W = T.block([236, 233, 224]), C = T.concrete([170, 168, 162]);
  const m = {
    wall: mat('inWall', { map: W.map, normalMap: W.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.82 }), floor: mat('inFloor', { map: C.map, normalMap: C.normalMap, roughness: 0.6 }),
    paint: mat('inPaint', { roughness: 0.55 }), plastic: mat('inPlastic', { roughness: 0.34 }), steel: mat('inSteel', { color: '#b8bdbf', roughness: 0.36, metalness: 0.75 }), brass: mat('inBrass', { color: '#c8a04a', roughness: 0.3, metalness: 0.8 }),
    clear: mat('inClear', { color: '#dfe6e6', roughness: 0.05, transparent: true, opacity: 0.1, depthWrite: false }), lamp: mat('inLamp', { color: '#ffffff', emissive: '#fff4e2', emissiveIntensity: 3 }),
  };
  const extra = new THREE.Group(); const at = v(X, Y, Z);
  const rbox = (M: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, r: number, c?: string) => k.B.add(M, new RoundedBoxGeometry(w, h, d, 4, r).translate(x, y, z + d / 2), c ? col(c) : undefined);
  const disc = (M: THREE.Material, r: number, d: number, x: number, y: number, z: number, c?: string, seg = 28, r2 = r) => k.B.add(M, new THREE.CylinderGeometry(r2, r, d, seg).rotateX(Math.PI / 2).translate(x, y, z + d / 2), c ? col(c) : undefined);
  const wire = (p: [number, number, number][], r: number, c: string, M: THREE.Material = m.plastic) => k.B.add(M, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => v(...q)), false, 'centripetal'), 20, r, 7), col(c));
  /** A printed surface: drawn in millimetres, `s` pixels to each. */
  const print = (w: number, h: number, x: number, y: number, z: number, s: number, draw: (g: CanvasRenderingContext2D) => void, rough = 0.5) => {
    const t = T.text((g) => { g.scale(s, s); g.textBaseline = 'alphabetic'; draw(g); }, Math.round(w * 1000 * s), Math.round(h * 1000 * s)); t.anisotropy = 8;
    const M = mat('inPrint', { map: t, roughness: rough, vertexColors: false }), o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M); o.position.set(X + x, Y + y, Z + z); o.receiveShadow = true; extra.add(o); return o;
  };
  const F = (w: number, n: number) => `${w} ${n}px "Helvetica Neue", Arial, sans-serif`;
  let pulse!: THREE.MeshStandardMaterial;

  k.at(at, 0, () => {
    /* ---- the room ---- */
    const { x0, x1, h, d } = A, mid = (x0 + x1) / 2, L = x1 - x0;
    k.at(v(mid, 0, 0), 0, () => wall(k, m.wall, L, h)); k.at(v(mid, 0, d), Math.PI, () => wall(k, m.wall, L, h)); k.at(v(x1, 0, d / 2), -Math.PI / 2, () => wall(k, m.wall, d, h));
    k.at(v(x0, 0, d / 2), Math.PI / 2, () => wall(k, m.wall, d, h, [{ x: d / 2 - (WINDOW.z - Z), y: WINDOW.y, w: WINDOW.w, h: WINDOW.h, kind: 'hole' }, { x: d / 2 - (DOOR.z - Z), y: 0, w: DOOR.w, h: DOOR.h, kind: 'hole' }], { depth: 0.2 }));
    k.B.add(m.floor, faces([[v(x0, 0.06, d), v(x1, 0.06, d), v(x1, 0.06, 0), v(x0, 0.06, 0)]])); k.B.add(m.paint, faces([[v(x0, h, 0), v(x1, h, 0), v(x1, h, d), v(x0, h, d)]]), col('#e9e8e2'));
    for (const [w, x, z, r] of [[L, mid, 0.008, 0], [L, mid, d - 0.008, 0], [d, x1 - 0.008, d / 2, 1], [d, x0 + 0.008, d / 2, 1]]) k.box(m.paint, r ? 0.016 : w, 0.1, r ? w : 0.016, x, 0.06, z, '#5d6669');
    k.box(m.paint, 1.25, 0.06, 0.16, 0.75, h - 0.07, 1.7, '#eceeec'); k.box(m.lamp, 1.18, 0.012, 0.12, 0.75, h - 0.085, 1.7);
    // Window: painted frame, one mullion, sill.
    const wz = WINDOW.z - Z, wy = WINDOW.y; for (const q of [-1, 0, 1]) k.box(m.paint, 0.05, WINDOW.h, 0.05, x0 - 0.12, wy, wz + q * (WINDOW.w / 2 - 0.025), '#3c4348'); for (const y of [wy, wy + WINDOW.h - 0.05]) k.box(m.paint, 0.05, 0.05, WINDOW.w, x0 - 0.12, y, wz, '#3c4348'); k.box(m.paint, 0.26, 0.03, WINDOW.w + 0.1, x0 - 0.02, wy - 0.03, wz, '#e4e3dc');
    k.B.add(m.clear, faces([[v(x0 - 0.12, wy, wz + WINDOW.w / 2), v(x0 - 0.12, wy, wz - WINDOW.w / 2), v(x0 - 0.12, wy + WINDOW.h, wz - WINDOW.w / 2), v(x0 - 0.12, wy + WINDOW.h, wz + WINDOW.w / 2)]]));
    // The side door, standing open: frame, threshold, and the leaf folded back outside.
    const dz = DOOR.z - Z, xo = x0 - 0.29, steel = '#2d4a5e'; for (const q of [-1, 1]) k.box(m.paint, 0.34, DOOR.h, 0.055, x0 - 0.14, 0, dz + q * (DOOR.w / 2 - 0.027), steel); k.box(m.paint, 0.34, 0.055, DOOR.w, x0 - 0.14, DOOR.h - 0.055, dz, steel); k.box(m.steel, 0.36, 0.03, DOOR.w, x0 - 0.14, 0.035, dz);
    k.at(v(xo - 0.03, 0.05, dz - DOOR.w / 2 + 0.02), 0.3, () => { const w = DOOR.w - 0.08, h = DOOR.h - 0.1; k.box(m.paint, 0.045, h, w, 0, 0, -w / 2, steel); for (const e of [-1, 1]) { k.box(m.steel, 0.012, 0.22, 0.05, e * 0.03, 0.9, -w + 0.09); k.rod(m.steel, v(e * 0.065, 1.03, -w + 0.09), v(e * 0.065, 1.03, -w + 0.23), 0.01, 10); k.rod(m.steel, v(e * 0.02, 1.03, -w + 0.09), v(e * 0.065, 1.03, -w + 0.09), 0.009, 8); k.box(m.steel, 0.006, 0.2, w - 0.1, e * 0.026, 0.02, -w / 2); } for (const y of [0.25, 1.05, 1.8]) k.cyl(m.steel, 0.012, 0.012, 0.11, 0.01, y, 0, 10); });
    // Main switchboard and a door, further along.
    rbox(m.paint, 0.9, 1.95, 0.32, 1.35, 1.0, 0.01, 0.012, '#a9b0b1'); for (const q of [-0.22, 0.22]) { rbox(m.paint, 0.42, 1.84, 0.012, 1.35 + q, 1.0, 0.325, 0.005, '#b7bdbd'); for (let i = 0; i < 4; i++) { k.box(m.plastic, 0.16, 0.1, 0.012, 1.35 + q, 0.5 + i * 0.3, 0.337, '#2a2e31'); k.box(m.plastic, 0.025, 0.06, 0.03, 1.35 + q, 0.52 + i * 0.3, 0.345, '#c5cacb'); } disc(m.steel, 0.014, 0.02, 1.35 + q * 0.2, 1.05, 0.335); }
    k.box(m.paint, 0.05, 2.06, 0.9, x1 - 0.03, 0.02, 2.6, '#56707f'); k.box(m.steel, 0.05, 0.02, 0.12, x1 - 0.08, 1.05, 2.25);

    /* ---- the board ---- */
    const B = 0.018; rbox(m.paint, 0.86, 1.0, B, -0.03, 1.47, 0, 0.004, '#dcdcd5'); for (const a of [-0.43, 0.37]) for (const b of [1.0, 1.94]) { disc(m.steel, 0.006, 0.003, a, b, B); k.box(m.paint, 0.009, 0.0014, 0.0006, a, b - 0.0007, B + 0.003, '#3a3d3e'); }
    // Trunking below the test block, conduit above the switches.
    rbox(m.plastic, 0.075, 1.08, 0.05, 0, 0.56, B, 0.004, '#e9e9e4'); rbox(m.plastic, 0.078, 1.08, 0.008, 0, 0.56, B + 0.05, 0.003, '#efefea');

    /* ---- the meter ---- */
    k.at(v(0, 1.52, B), 0, () => {
      const IV = '#e7e4da'; rbox(m.plastic, 0.17, 0.279, 0.05, 0, 0, 0, 0.011, IV); rbox(m.plastic, 0.171, 0.132, 0.081, 0, -0.0735, 0, 0.015, IV); // case, then the cover over its terminals
      // Recessed front under a clear hinged lid in a dark frame.
      const top = 0.1375, bot = -0.0055, hw = 0.0825; for (const e of [-1, 1]) rbox(m.plastic, 0.0055, top - bot, 0.026, e * (hw - 0.0028), (top + bot) / 2, 0.05, 0.0022, '#394145'); rbox(m.plastic, hw * 2, 0.0085, 0.027, 0, top - 0.0042, 0.05, 0.003, '#394145'); rbox(m.plastic, hw * 2, 0.0055, 0.026, 0, bot + 0.0028, 0.05, 0.0022, '#394145');
      rbox(m.clear, hw * 2 - 0.006, top - bot - 0.008, 0.003, 0, (top + bot) / 2, 0.0725, 0.0012);
      // Display in its bezel.
      rbox(m.plastic, 0.1, 0.0325, 0.006, -0.0195, 0.1035, 0.05, 0.002, '#1d2224');
      // Yellow display button, optical port with its steel ring, and the pulse lights.
      k.B.add(m.plastic, new THREE.SphereGeometry(1, 28, 16).scale(0.0135, 0.0098, 0.006).translate(0.0545, 0.1035, 0.052), col('#f0b51c')); k.B.add(m.plastic, new THREE.TorusGeometry(0.0125, 0.0016, 8, 32).scale(1.15, 0.86, 1).translate(0.0545, 0.1035, 0.0515), col('#8b8f8e'));
      disc(m.plastic, 0.0175, 0.006, 0.0545, 0.0665, 0.05, '#1b1e20', 36); k.B.add(m.steel, new THREE.RingGeometry(0.0095, 0.0152, 40).translate(0.0545, 0.0665, 0.0564)); k.box(m.plastic, 0.0095, 0.0052, 0.0012, 0.0545, 0.0639, 0.056, '#050606');
      disc(m.steel, 0.0036, 0.0015, -0.0015, 0.0795, 0.0505, undefined, 20); disc(m.steel, 0.0036, 0.0015, -0.0345, 0.0795, 0.0505, undefined, 20); k.B.add(m.plastic, new THREE.SphereGeometry(0.0026, 16, 10).translate(-0.0345, 0.0795, 0.0515), col('#8e1510'));
      // Lid latch, cover screws, and the seals that show nobody has been inside.
      rbox(m.steel, 0.011, 0.014, 0.006, 0, -0.0085, 0.0745, 0.002); disc(m.plastic, 0.0023, 0.001, 0, -0.0075, 0.0805, '#26292a', 16);
      for (const e of [-1, 1]) { disc(m.plastic, 0.0075, 0.0014, e * 0.066, -0.079, 0.0802, '#cfccc2', 28); disc(m.brass, 0.0052, 0.0022, e * 0.066, -0.079, 0.081, undefined, 24); k.box(m.plastic, 0.0092, 0.0013, 0.0006, e * 0.066, -0.0797, 0.0832, '#4a3a18'); }
      const seal = (x: number, y: number, z: number, c: string, s = 1) => { wire([[x - 0.0025, y, z], [x - 0.008 * s, y - 0.011, z + 0.003], [x - 0.002, y - 0.023, z + 0.004], [x + 0.006 * s, y - 0.011, z + 0.003], [x + 0.0025, y, z]], 0.00055, '#b9bdbe', m.steel); rbox(m.plastic, 0.0105, 0.0135, 0.0034, x - 0.0015, y - 0.0295, z + 0.0018, 0.0012, c); }; seal(0, -0.0125, 0.0805, '#1f6fb0'); seal(0.066, -0.0815, 0.0825, '#b8322a', -1);
      k.box(m.plastic, 0.156, 0.0009, 0.0004, 0, -0.0305, 0.0807, '#c9c5b9');
    });
    // Tails from the meter to the test block, in phase colours.
    const tails = ['#6b3f24', '#6b3f24', '#1e2022', '#1e2022', '#85898b', '#85898b', '#2f5f9e']; tails.forEach((c, i) => { const q = -0.054 + i * 0.018; wire([[q * 0.92, 1.39, 0.05], [q * 0.98, 1.368, 0.052], [q * 1.12, 1.34, 0.05], [q * 1.2, 1.316, 0.044]], 0.0031, c); });
    rbox(m.plastic, 0.172, 0.06, 0.03, 0, 1.285, B, 0.004, '#24282a'); for (let i = 0; i < 7; i++) { const q = -0.0648 + i * 0.0216; for (const y of [1.302, 1.268]) { disc(m.brass, 0.0052, 0.004, q, y, B + 0.03, undefined, 18); k.box(m.plastic, 0.0085, 0.0012, 0.0006, q, y - 0.0006, B + 0.034, '#4a3a18'); } k.box(m.brass, 0.0052, 0.024, 0.0016, q, 1.273, B + 0.031); } rbox(m.clear, 0.178, 0.066, 0.046, 0, 1.285, B, 0.004);
    for (const e of [-1, 1]) disc(m.plastic, 0.005, 0.007, e * 0.0825, 1.285, B + 0.044, '#1b1e20', 20);
    tails.forEach((c, i) => { const q = -0.0648 + i * 0.0216; wire([[q, 1.262, 0.045], [q * 0.96, 1.244, 0.046], [q * 0.7, 1.2, 0.046], [q * 0.42, 1.14, 0.044], [q * 0.4, 1.09, 0.042]], 0.0031, c); });

    /* ---- communications: how the readings leave the building ---- */
    k.at(v(0.2, 1.59, B), 0, () => { rbox(m.plastic, 0.1, 0.13, 0.036, 0, 0, 0, 0.006, '#d4d7d5'); rbox(m.plastic, 0.084, 0.05, 0.002, 0, 0.026, 0.0355, 0.0009, '#3a464c'); disc(m.brass, 0.0045, 0.012, 0.03, 0.065, 0.016); k.cyl(m.brass, 0.0042, 0.0042, 0.012, 0.03, 0.064, 0.018, 14); k.cyl(m.plastic, 0.0042, 0.0058, 0.098, 0.03, 0.075, 0.018, 16, '#15181a'); });
    wire([[0.176, 1.525, 0.034], [0.172, 1.49, 0.042], [0.14, 1.415, 0.048], [0.09, 1.366, 0.05], [0.066, 1.372, 0.05], [0.06, 1.39, 0.05]], 0.0026, '#33383b');
    // Voltage fuses for the meter.
    for (let i = 0; i < 3; i++) { const q = 0.163 + i * 0.037; rbox(m.plastic, 0.032, 0.074, 0.03, q, 1.425, B, 0.003, '#2a2e30'); rbox(m.plastic, 0.024, 0.038, 0.016, q, 1.425, B + 0.03, 0.004, '#3b4144'); k.box(m.plastic, 0.014, 0.008, 0.0008, q, 1.421, B + 0.046, ['#6b3f24', '#0f1112', '#85898b'][i]); }

    /* ---- what sits behind the meter ---- */
    for (const [i, on] of [[0, 1], [1, 1], [2, 1]]) k.at(v(-0.225, 1.655 - i * 0.145, B), 0, () => {
      rbox(m.plastic, 0.105, 0.108, 0.052, 0, 0, 0, 0.006, '#c9cdcc'); rbox(m.plastic, 0.062, 0.062, 0.003, 0, -0.013, 0.051, 0.0014, '#edc12c'); disc(m.plastic, 0.0225, 0.007, 0, -0.013, 0.053, '#a8201a', 36); const g = new RoundedBoxGeometry(0.0115, 0.044, 0.017, 3, 0.004); g.rotateZ(on ? 0 : Math.PI / 2); g.translate(0, -0.013, 0.067); k.B.add(m.plastic, g, col('#bf2a22')); k.box(m.plastic, 0.0016, 0.013, 0.0006, 0, -0.0055, 0.0756, '#f4f1ea');
      for (const a of [-1, 1]) for (const b of [-1, 1]) disc(m.steel, 0.0028, 0.0012, a * 0.0455, b * 0.047, 0.0515, undefined, 12); k.cyl(m.plastic, 0.0085, 0.0085, 0.037, 0, -0.0905, 0.024, 16, '#33383b');
    }); k.cyl(m.steel, 0.0125, 0.0125, A.h - 1.709, -0.225, 1.709, B + 0.024, 20); for (const y of [1.84, 2.35]) k.box(m.steel, 0.046, 0.016, 0.03, -0.225, y, B - 0.002); k.cyl(m.steel, 0.0125, 0.0125, 1.2, -0.225, 0.11, B + 0.024, 20);
  });

  /* ---- printed faces ---- */
  const bar = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => { let q = 7, p = x; g.fillStyle = '#15181a'; while (p < x + w) { q = (q * 37 + 11) % 101; const a = 0.22 + (q % 3) * 0.2, b = 0.25 + (q % 4) * 0.16; g.fillRect(p, y, a, h); p += a + b; } };
  const M0 = 1.52, B0 = 0.018; // the meter's own front plate, 154 x 132 mm
  print(0.154, 0.132, 0, M0 + 0.066, B0 + 0.0503, 9, (g) => {
    g.fillStyle = '#d5d9d8'; g.fillRect(0, 0, 154, 132); g.fillStyle = '#e6e8e6'; g.beginPath(); g.roundRect(3, 9.5, 148, 30, 2); g.fill();
    g.fillStyle = '#20272a'; g.font = F(700, 4.2); g.fillText('HALF-HOURLY METER', 5, 6.6); g.font = F(500, 3.2); g.textAlign = 'right'; g.fillText('Three-phase  ·  import / export', 149, 6.5); g.textAlign = 'left';
    g.font = F(500, 2.7); g.fillText('1000 imp/kWh', 46, 54.8); g.fillText('1000 imp/kvarh', 79, 54.8);
    g.fillStyle = '#f4f4ef'; g.beginPath(); g.roundRect(4, 60, 104, 60, 1.2); g.fill(); g.strokeStyle = '#8c9391'; g.lineWidth = 0.25; g.stroke(); g.fillStyle = '#1b2022';
    g.font = F(600, 3.1); g.fillText('3 × 110 V   5 A   50 Hz', 7, 66); g.font = F(400, 2.7); ['CT ratio 100 / 5 A', 'VT ratio 11 000 / 110 V', 'Class 0.5s     IP53', 'Integration period 30 min'].forEach((s, i) => g.fillText(s, 7, 71.5 + i * 4.5));
    // Three-element connection sketch.
    g.strokeStyle = '#1b2022'; g.lineWidth = 0.35; for (let i = 0; i < 3; i++) { const x = 70 + i * 11; g.beginPath(); g.arc(x, 72, 3, 0, 7); g.moveTo(x, 69); g.lineTo(x, 65); g.moveTo(x, 75); g.lineTo(x, 80); g.moveTo(x - 3, 72); g.lineTo(x - 5, 72); g.lineTo(x - 5, 80); g.stroke(); } g.beginPath(); g.moveTo(63, 80); g.lineTo(97, 80); g.stroke();
    bar(g, 8, 93, 70, 12); g.font = F(500, 4.2); g.fillText('EXAMPLE 0123456', 8, 111); g.font = F(400, 2.5); g.fillText('Sample meter. Not for billing.', 8, 116.5);
    g.fillStyle = '#20272a'; g.textAlign = 'center'; g.font = F(500, 2.8); g.fillText('DISPLAY', 131.5, 24.5 + 13.6); g.fillText('OPTICAL PORT', 131.5, 88.6); g.beginPath(); g.roundRect(113, 97, 37, 18, 1.2); g.strokeStyle = '#7e8684'; g.stroke(); g.font = F(600, 3.1); g.fillText('48 readings', 131.5, 104.6); g.fillText('a day', 131.5, 109.4);
  }, 0.45);
  print(0.17, 0.034, 0, 1.694, B0 + 0.0012, 9, (g) => { g.fillStyle = '#f6f5ef'; g.fillRect(0, 0, 170, 34); g.strokeStyle = '#23282a'; g.lineWidth = 0.6; g.strokeRect(1.5, 1.5, 167, 31); g.fillStyle = '#1b2022'; g.font = F(700, 20); g.fillText('S', 6, 24.5); g.beginPath(); g.moveTo(25, 1.5); g.lineTo(25, 32.5); g.moveTo(25, 16); g.lineTo(168, 16); g.stroke(); g.font = F(600, 8); g.fillText('00   845   500', 30, 12); g.font = F(600, 9.2); g.fillText('12  3456 7890  123', 30, 27.5); g.font = F(400, 4); g.textAlign = 'right'; g.fillText('EXAMPLE', 165, 10.5); });
  ['SOLAR', 'BATTERY', 'EV CHARGERS'].forEach((s, i) => print(0.084, 0.0155, -0.225, 1.655 - i * 0.145 + 0.041, B0 + 0.0526, 10, (g) => { g.fillStyle = '#23292c'; g.beginPath(); g.rect(0, 0, 84, 15.5); g.fill(); g.fillStyle = '#f5f5f0'; g.textAlign = 'center'; g.font = F(700, 9.6); g.fillText(s, 42, 11.4); }));
  print(0.08, 0.046, 0.2, 1.616, B0 + 0.0379, 9, (g) => { g.fillStyle = '#33424a'; g.fillRect(0, 0, 80, 46); g.fillStyle = '#eef2f2'; g.font = F(700, 7.4); g.fillText('DATA LINK', 6, 14); g.font = F(400, 4.5); g.fillText('Readings sent', 6, 23); g.fillText('automatically', 6, 29); for (const [i, c] of ['#58e07a', '#58e07a', '#e7b53a'].entries()) { g.fillStyle = c; g.beginPath(); g.arc(58 + i * 7, 39, 1.7, 0, 7); g.fill(); } });
  print(0.068, 0.024, 0.14, 1.285, B0 + 0.0012, 9, (g) => { g.fillStyle = '#f6f5ef'; g.fillRect(0, 0, 68, 24); g.fillStyle = '#1b2022'; g.textAlign = 'center'; g.font = F(600, 7); g.fillText('TEST', 34, 10.2); g.fillText('TERMINALS', 34, 18.8); });

  // Who looks after it: a label on the board, a sign by the door, and an engineer on a visit.
  print(0.15, 0.062, 0.265, 1.79, B0 + 0.0012, 9, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 150, 62); g.fillStyle = HUE.meter; g.fillRect(0, 0, 150, 5); lockup(g, 'meter', 7, 21, 17, '#16231d'); g.font = F(400, 7); g.fillStyle = '#3a4742'; g.fillText('This meter is looked after by us.', 7, 42); g.fillText('Fitted 03/2024   Tested 11/2026', 7, 53); });
  { const o = sign(0.42, 0.3, 700, (g, w, h) => { g.fillStyle = '#f5c518'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(7, 7, w - 14, h - 14); g.beginPath(); g.moveTo(w / 2, 26); g.lineTo(w / 2 + 50, 110); g.lineTo(w / 2 - 50, 110); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 9; g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.moveTo(w / 2 + 7, 46); g.lineTo(w / 2 - 14, 78); g.lineTo(w / 2 - 1, 78); g.lineTo(w / 2 - 8, 102); g.lineTo(w / 2 + 15, 68); g.lineTo(w / 2 + 2, 68); g.closePath(); g.fill(); g.textAlign = 'center'; g.font = F(700, 33); g.fillText('Electricity meter', w / 2, 154); g.font = F(500, 23); g.fillText('Authorised staff only', w / 2, 186); }, (t) => std({ name: 'doorSign', map: t, roughness: 0.5, vertexColors: false })); o.position.set(5172.845, Y + 1.66, 339.8); o.rotation.y = -Math.PI / 2; extra.add(o); }
  const crew = new THREE.Group(); crew.visible = false; extra.add(crew);
  const badge = T.text((g, w, h) => { g.clearRect(0, 0, w, h); g.textAlign = 'center'; mark(g, 'meter', w / 2 - 62, h * 0.12, 124); g.fillStyle = '#10261c'; g.font = F(700, 70); g.fillText('METERING', w / 2, h * 0.56, w * 0.74); g.fillText('SERVICE CO.', w / 2, h * 0.71, w * 0.74); }, 512, 512), jobs = T.text((g, w, h) => { g.fillStyle = '#f4f7f5'; g.fillRect(0, 0, w, h); g.fillStyle = HUE.meter; g.fillRect(0, 0, w, 44); g.fillStyle = '#fff'; g.font = F(700, 24); g.fillText('Meter check', 16, 31); g.fillStyle = '#26332d'; g.font = F(500, 22); ['Sending readings', 'Seals in place', 'Clock correct', 'Test result'].forEach((x, i) => { g.fillStyle = i < 3 ? '#1f9a66' : '#c9d2cd'; g.beginPath(); g.arc(30, 82 + i * 42, 10, 0, 7); g.fill(); g.fillStyle = '#26332d'; g.fillText(x, 54, 90 + i * 42); }); }, 360, 250);
  const staff = folk([{ m: new THREE.Matrix4().makeRotationY(Math.PI - 0.72).setPosition(X - 0.66, Y + 0.06, Z + 0.9), who: 'sam', act: 'tablet' }], mat, low, { badge, screen: () => jobs }); crew.add(staff.group);

  /* ---- the live parts: display and pulse light ---- */
  const N = 100, R = 22, S = 8, cv = document.createElement('canvas'); cv.width = N * S; cv.height = R * S; const g = cv.getContext('2d')!, tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const draw = (page: number) => { g.fillStyle = '#a9b892'; g.fillRect(0, 0, cv.width, cv.height); PAGES[page].forEach((line, r) => { const s = r ? line.padStart(16) : line.padEnd(16); for (let c = 0; c < 16; c++) for (let x = 0; x < 5; x++) { const b = parseInt(DOTS[s[c]].slice(x * 2, x * 2 + 2), 16); for (let y = 0; y < 7; y++) { g.fillStyle = (b >> y) & 1 ? '#1c2616' : 'rgba(60,76,48,.07)'; g.fillRect((2 + c * 6 + x) * S + 0.5, (3 + r * 9 + y) * S + 0.5, S - 1, S - 1); } } }); tex.needsUpdate = true; };
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.0925, 0.0255), mat('inLcd', { map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.3, roughness: 0.3, vertexColors: false })); lcd.position.set(X - 0.0195, Y + M0 + 0.1035, Z + B0 + 0.0565); extra.add(lcd); draw(0);
  pulse = mat('inPulse', { color: '#5c0d09', emissive: '#ff2a14', emissiveIntensity: 0, roughness: 0.25, vertexColors: false }); const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0027, 16, 10), pulse); dot.position.set(X - 0.0015, Y + M0 + 0.0795, Z + B0 + 0.0515); extra.add(dot);

  let shown = 0;
  return { extra, staff, update(t: number, topic: string | null) { crew.visible = topic === 'metering-service'; const p = Math.floor(t / 4) % PAGES.length; if (p !== shown) draw((shown = p)); pulse.emissiveIntensity = t % 0.9 < 0.09 ? 9 : 0; } };
}
