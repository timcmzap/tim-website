/**
 * Farm-scale anaerobic digestion: silage clamps, two heated digesters under
 * gas domes, a covered digestate store, and the kit that uses the gas.
 *
 * Sizes follow ordinary British farm plants of one to two megawatts: tanks of
 * 28 m and 34 m across, 7 m walls, double-membrane roofs, containerised
 * engines. It is a typical plant, not a copy of a real one.
 */
import * as THREE from 'three';
import { Kit, v, col, faces } from './kit';
import { lathe, detail, type V3 } from './gfx';
import { transformer, kiosk, lampPost, block } from './subs';
import { pipe, tank } from './plants';
import { hgv } from './estate';
import { car } from './town';
import { PADS } from './plan';
import { rng, fbm, smooth } from './rng';

const GREEN = '#4c6552', DARK = '#33463a', STAINLESS = '#c3c9ca', GASYELLOW = '#ffcf45';

/** Extrude a side profile, drawn as [z, y] points, to a width centred on x. */
function slabOf(k: Kit, mat: THREE.Material, pts: [number, number][], w: number, x: number, c?: string, bevel = 0.05) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -(w / 2 - bevel)); g.rotateY(-Math.PI / 2); g.translate(x, 0, 0); k.B.add(mat, g, c ? col(c) : undefined);
}
/** An inflated roof: radius r, rise h, welded from tapered strips and weathered towards the rim. */
function dome(k: Kit, x: number, y: number, z: number, r: number, h: number, base: string) {
  const R = (r * r + h * h) / (2 * h), a1 = Math.asin(r / R), n = detail.low ? 9 : 18, seg = detail.low ? 48 : 96, prof: [number, number][] = [];
  for (let i = 0; i <= n; i++) { const a = a1 * (1 - i / n); prof.push([R * Math.sin(a), R * Math.cos(a) - (R - h)]); }
  const g = new THREE.LatheGeometry(prof.map(([q, t]) => new THREE.Vector2(Math.max(q, 1e-4), t)), seg), p = g.attributes.position as THREE.BufferAttribute, c = new Float32Array(p.count * 3), b = col(base), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i), Z = p.getZ(i), up = p.getY(i) / h, a = Math.atan2(Z, X);
    // Rain washes the crown and leaves streaks and algae low down.
    const streak = fbm(Math.cos(a) * 9 + 20, Math.sin(a) * 9 + up * 1.5 + 20, 3, 11), low = 1 - smooth(0, 0.5, up);
    t.copy(b).multiplyScalar(0.97 + 0.05 * fbm(X / 5 + 40, Z / 5 + 40, 3, 5) - low * (0.05 + 0.2 * streak)); t.toArray(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.translate(x, y, z); k.B.add(k.m.membrane, g);
  // Welded seams, standing a couple of centimetres proud.
  const N = Math.round(r * 1.7), F: V3[][] = [], at = (i: number, a: number) => v(x + Math.cos(a) * (prof[i][0] + 0.02), y + prof[i][1] + 0.02, z + Math.sin(a) * (prof[i][0] + 0.02));
  for (let s = 0; s < N; s++) { const a = (s / N) * Math.PI * 2; for (let i = 0; i < n - 1; i++) { const d0 = 0.045 / prof[i][0], d1 = 0.045 / prof[i + 1][0]; F.push([at(i, a + d0), at(i, a - d0), at(i + 1, a - d1), at(i + 1, a + d1)]); } }
  k.B.add(k.m.membrane, faces(F), b.clone().multiplyScalar(0.8));
  return { top: y + h, on: (a: number, f: number) => { const q = a1 * f; return v(x + Math.cos(a) * R * Math.sin(q), y + R * Math.cos(q) - (R - h), z + Math.sin(a) * R * Math.sin(q)); } };
}

/** One covered tank: insulated and clad wall, clamped roof, and the fittings round it. */
function digester(k: Kit, x: number, z: number, r: number, H: number, rise: number, o: { face: number; stir: number[]; roof?: string }) {
  const m = k.m, P = (a: number, d: number, y: number) => v(x + Math.cos(a) * (r + d), y, z + Math.sin(a) * (r + d));
  k.cyl(m.concrete, r + 0.7, r + 0.7, 0.45, x, 0, z, 72); k.cyl(m.clad, r, r, H - 0.45, x, 0.45, z, 96, GREEN);
  k.cyl(m.galv, r + 0.07, r + 0.07, 0.16, x, 0.5, z, 72); k.cyl(m.paint, r + 0.1, r + 0.1, 0.34, x, H - 0.3, z, 72, DARK); k.cyl(m.galv, r + 0.16, r + 0.16, 0.1, x, H, z, 72);
  const D = dome(k, x, H + 0.08, z, r, rise, o.roof ?? '#d5d8d0');
  // Clamp bolts round the rim.
  const bolts = detail.low ? 0 : Math.round(r * 4); for (let i = 0; i < bolts; i++) { const q = P((i / bolts) * Math.PI * 2, 0.17, H + 0.03); k.box(m.galv, 0.1, 0.14, 0.1, q.x, q.y, q.z); }
  // Side-mounted stirrers on hinged frames, each with its motor and winch.
  for (const a of o.stir) k.at(P(a, 0, 0), -a + Math.PI / 2, () => {
    k.box(m.galv, 1.5, 1.7, 0.14, 0, 2.4, 0.06, STAINLESS); k.box(m.galv, 1.15, 1.35, 0.1, 0, 2.57, 0.16); for (const e of [-0.66, 0.66]) k.box(m.galv, 0.1, 4.6, 0.14, e, 0.4, 0.2);
    k.rod(m.paint, v(0, 3.2, 0.2), v(0, 3.75, 1.5), 0.24, 14, '#2f5d8c'); k.rod(m.darkSteel, v(0, 3.75, 1.5), v(0, 3.86, 1.78), 0.27, 14); k.rod(m.galv, v(0.5, 5, 0.25), v(0, 3.9, 1.3), 0.02, 5); k.box(m.paint, 0.4, 0.55, 0.22, 1.25, 1.3, 0.2, '#cfd4d3');
  });
  // Stair, landing and inspection window.
  k.at(P(o.face, 0, 0), -o.face + Math.PI / 2, () => {
    const t = H - 1.5; k.box(m.galv, 3.4, 0.08, 1.3, 0, t, 0.75); for (const [a, b] of [[-1.65, 1.35], [1.65, 1.35], [0, 1.35], [-1.65, 0.15], [1.65, 0.15]]) k.rod(m.galv, v(a, t, b), v(a, t + 1.1, b), 0.025, 6);
    for (const y of [0.55, 1.1]) { k.rod(m.galv, v(-1.65, t + y, 1.35), v(1.65, t + y, 1.35), 0.025, 6); k.rod(m.galv, v(-1.65, t + y, 0.15), v(-1.65, t + y, 1.35), 0.025, 6); }
    for (const e of [-1.5, 1.5]) k.rod(m.galv, v(e, 0, 1.25), v(e, t, 1.25), 0.05, 8);
    const L = 6.2, n = 22; for (const q of [0.3, 1.2]) { k.rod(m.galv, v(1.7, t, q), v(1.7 + L, 0.1, q), 0.07, 6); k.rod(m.galv, v(1.7, t + 1.05, q), v(1.7 + L, 1.15, q), 0.025, 6); } for (let i = 1; i < n; i++) k.box(m.galv, 0.26, 0.04, 0.9, 1.7 + (L * i) / n, t - ((t - 0.1) * i) / n, 0.75); for (let i = 0; i <= 5; i++) { const X = 1.7 + (L * i) / 5, y = t - ((t - 0.1) * i) / 5; for (const q of [0.3, 1.2]) k.rod(m.galv, v(X, y, q), v(X, y + 1.05, q), 0.022, 5); }
    k.cyl(m.galv, 0.34, 0.34, 0.12, 0, 0, 0, 20); { const g = new THREE.CylinderGeometry(0.3, 0.3, 0.16, 20).rotateX(Math.PI / 2).translate(-0.5, t + 1, 0.08); k.B.add(m.galv, g); const w = new THREE.CylinderGeometry(0.21, 0.21, 0.18, 20).rotateX(Math.PI / 2).translate(-0.5, t + 1, 0.08); k.B.add(m.glass, w); }
  });
  // Over- and under-pressure valve, and the blower that keeps the outer skin taut.
  const s = o.face + 0.55, q = P(s, 0.45, 0); k.cyl(m.galv, 0.28, 0.28, 1.3, q.x, H - 0.7, q.z, 16, STAINLESS); k.cyl(m.galv, 0.4, 0.4, 0.24, q.x, H + 0.6, q.z, 16, STAINLESS); k.cyl(m.galv, 0.1, 0.1, 1.5, q.x, H + 0.8, q.z, 10, STAINLESS);
  const b = P(o.face - 0.5, 0.75, 0); k.box(m.paint, 0.9, 0.8, 0.9, b.x, 0.3, b.z, '#8d9694'); k.rod(m.black, v(b.x, 1.1, b.z), P(o.face - 0.5, 0.3, H - 0.4), 0.11, 10); k.rod(m.black, P(o.face - 0.5, 0.3, H - 0.4), D.on(o.face - 0.5, 0.95), 0.11, 10);
  return { D, P };
}

/** Concrete clamp of chopped maize or grass: sheeted and weighted, or open at the working face. */
function clamp(k: Kit, x: number, z0: number, z1: number, w: number, cut: number, seed: number, r = rng(seed)): V3[] {
  const m = k.m, W = w / 2 - 0.25, nz = detail.low ? 22 : 54, nx = detail.low ? 10 : 24, top = 4.3, tyres: V3[] = [];
  const H = (u: number, z: number) => { const back = smooth(z0 + 0.5, z0 + 9, z), crown = 1 - Math.pow(Math.abs(u), 2.6) * 0.3; return back * crown * top * (0.94 + 0.12 * fbm(u * 3 + 7, z / 5, 3, seed)) + 0.04 * fbm(u * 24, z * 1.6, 2, seed + 3); };
  const pos: number[] = [], uv: number[] = [], idx: number[] = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = (i / nx) * 2 - 1, z = z0 + ((cut - z0) * j) / nz; pos.push(x + u * W, H(u, z), z); uv.push(u * W, z); if (i && j) { const q = j * (nx + 1) + i; idx.push(q - nx - 2, q - 1, q, q - nx - 2, q, q - nx - 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); k.B.add(m.sheet, g);
  // The working face, cut clean by the shear grab, with loose material at its foot.
  const ny = detail.low ? 5 : 12, fp: number[] = [], fu: number[] = [], fi: number[] = [], fc: number[] = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = (i / nx) * 2 - 1, f = j / ny, y = H(u, cut) * f - 0.02, n = fbm(u * 7 + 3, f * 5, 3, seed + 9); fp.push(x + u * W, y, cut + 0.1 + (1 - f) * 0.5 + n * 0.5 * (j < ny ? 1 : 0)); fu.push(u * W, y); const t = col('#857d48').lerp(col('#5b5a34'), 1 - f).multiplyScalar(0.8 + n * 0.45 + 0.1 * Math.sin(f * 26)); fc.push(t.r, t.g, t.b); if (i && j) { const q = j * (nx + 1) + i; fi.push(q - nx - 2, q - nx - 1, q, q - nx - 2, q, q - 1); } }
  const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2)); f.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3)); f.setIndex(fi); f.computeVertexNormals(); k.B.add(m.silage, f);
  for (let i = 0; i < 5; i++) heap(k, x + (r() * 2 - 1) * W * 0.8, cut + 1.1 + r() * 1.3, 0.9 + r() * 1.2, 0.3 + r() * 0.45, seed + i);
  // Walls, standing proud of the crop, and a drainage channel across the mouth.
  for (const e of [-1, 1]) { k.box(m.concrete, 0.34, 3.5, z1 - z0, x + (e * w) / 2, 0, (z0 + z1) / 2, '#d0cdc4'); for (let z = z0 + 2.5; z < z1; z += 5) k.box(m.concrete, 0.46, 3.5, 0.34, x + (e * w) / 2, 0, z, '#bdbab2'); } k.box(m.concrete, w, 3.5, 0.34, x, 0, z0, '#d0cdc4'); k.slab(m.darkSteel, w, 0.4, x, 0.09, z1 + 0.6);
  // Old tyres, edge to edge in rows, hold the sheet down.
  const sp = detail.low ? 2.5 : 1.55; for (let z = z0 + 2; z < cut - 0.4; z += sp) for (let q = -W + 0.7; q < W - 0.5; q += sp) { if (r() < 0.16) continue; const X = q + (r() - 0.5) * 0.5, Z = z + (r() - 0.5) * 0.5; tyres.push(v(x + X, H(X / W, Z) + 0.1, Z)); }
  return tyres;
}
function heap(k: Kit, x: number, z: number, r: number, h: number, seed: number, c = '#6d683c', mat: THREE.Material = k.m.silage) {
  const g = new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), n = 0.78 + 0.5 * fbm(X * 2 + 9, Z * 2 + 9, 3, seed); p.setXYZ(i, X * n * r, Math.pow(Y, 1.25) * n * h, Z * n * r); }
  g.computeVertexNormals(); const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); g.translate(x, 0.05, z); k.B.add(mat, g, col(c));
}

function wheel(k: Kit, x: number, z: number, r: number, w: number, hub: string, lugs = 0) {
  const t = lathe([[r * 0.55, -w / 2], [r * 0.93, -w / 2], [r, -w * 0.36], [r, w * 0.36], [r * 0.93, w / 2], [r * 0.55, w / 2]], 28); t.rotateZ(Math.PI / 2); t.translate(x, r, z); k.B.add(k.m.black, t, col('#d6d2c8'));
  const h = new THREE.CylinderGeometry(r * 0.57, r * 0.57, w * 0.72, 20).rotateZ(Math.PI / 2).translate(x, r, z); k.B.add(k.m.paint, h, col(hub)); const c = new THREE.CylinderGeometry(r * 0.2, r * 0.2, w * 0.86, 12).rotateZ(Math.PI / 2).translate(x, r, z); k.B.add(k.m.darkSteel, c);
  for (let i = 0; i < lugs; i++) for (const e of [-1, 1]) { const g = new THREE.BoxGeometry(w * 0.5, 0.07, 0.09).rotateY(e * 0.6).translate(e * w * 0.22, r + 0.015, 0).rotateX(((i + (e > 0 ? 0.5 : 0)) / lugs) * Math.PI * 2).translate(x, r, z); k.B.add(k.m.black, g); }
}
/** Tractor with a tandem-axle silage trailer, facing +z. */
function tractor(k: Kit, x: number, z: number, rot: number, c: string, load = true) {
  const m = k.m, L = detail.low ? 0 : 20; k.at(v(x, 0, z), rot, () => {
    slabOf(k, m.gloss, [[0.55, 1.12], [2.75, 1.0], [2.9, 1.25], [2.82, 1.72], [2.5, 1.95], [0.55, 2.16]], 0.92, 0, c, 0.09); slabOf(k, m.darkSteel, [[-1.1, 0.7], [2.7, 0.7], [2.7, 1.1], [-1.1, 1.2]], 0.62, 0);
    k.box(m.black, 0.6, 0.62, 0.06, 0, 1.15, 2.86); for (const e of [-1, 1]) { k.box(m.black, 0.02, 0.4, 1.2, e * 0.47, 1.3, 1.75); k.box(m.white, 0.16, 0.1, 0.05, e * 0.26, 1.62, 2.88); k.cyl(m.darkSteel, 0.05, 0.05, 0.2, e * 0.6, 2.1, 0.62); }
    // Cab: dark glass with painted posts and roof.
    slabOf(k, m.glass, [[-0.95, 1.35], [0.5, 1.35], [0.62, 2.0], [0.42, 2.92], [-0.92, 2.92]], 1.36, 0, undefined, 0.04); slabOf(k, m.gloss, [[-1.08, 2.9], [0.58, 2.9], [0.5, 3.08], [-0.95, 3.12]], 1.56, 0, c, 0.05); for (const e of [-1, 1]) { for (const [a, b] of [[v(e * 0.7, 1.35, 0.52), v(e * 0.7, 2.95, 0.42)], [v(e * 0.7, 1.35, -0.95), v(e * 0.7, 2.95, -0.92)], [v(e * 0.71, 1.35, -0.25), v(e * 0.71, 2.95, -0.25)]]) k.rod(m.black, a, b, 0.035, 6); k.rod(m.black, v(e * 0.7, 2.6, 0.5), v(e * 1.1, 2.5, 0.7), 0.02, 5); k.box(m.black, 0.18, 0.36, 0.05, e * 1.15, 2.25, 0.72); }
    k.rod(m.darkSteel, v(0.56, 1.6, 0.68), v(0.56, 3.0, 0.68), 0.06, 10); k.box(m.beacon, 0.12, 0.13, 0.12, -0.5, 3.15, -0.6);
    for (const e of [-1, 1]) { wheel(k, e * 0.98, -0.75, 0.97, 0.66, '#d9d6cc', L); wheel(k, e * 0.92, 2.05, 0.7, 0.5, '#d9d6cc', L ? 16 : 0); const fn: [number, number][] = []; for (let i = 0; i <= 8; i++) { const a = 0.25 + (i / 8) * 2.5; fn.push([-0.75 + Math.cos(a) * 1.12, 0.97 + Math.sin(a) * 1.12]); } for (let i = 8; i >= 0; i--) { const a = 0.25 + (i / 8) * 2.5; fn.push([-0.75 + Math.cos(a) * 1.06, 0.97 + Math.sin(a) * 1.06]); } slabOf(k, m.gloss, fn, 0.62, e * 0.98, c, 0.01); }
    // Trailer: high ribbed sides, tailgate, tandem axle.
    const t = -6.2, bc = '#7d2a24'; k.rod(m.darkSteel, v(0, 0.75, -1.2), v(0, 0.85, t + 3.4), 0.1, 8); k.box(m.darkSteel, 0.9, 0.22, 6.6, 0, 0.95, t); k.box(m.paint, 2.4, 0.1, 6.9, 0, 1.17, t, bc); for (const e of [-1, 1]) { k.box(m.paint, 0.07, 1.75, 6.9, e * 1.2, 1.25, t, bc); for (let i = 0; i < 8; i++) k.box(m.paint, 0.1, 1.75, 0.1, e * 1.27, 1.25, t - 3.35 + i * 0.957, bc); k.box(m.paint, 0.14, 0.12, 6.95, e * 1.22, 2.98, t, bc); k.box(m.paint, 2.4, 1.75, 0.07, 0, 1.25, t + e * 3.42, bc); for (const q of [-0.75, 0.75]) wheel(k, e * 1.02, t - 0.9 + q, 0.58, 0.48, '#c9c5b8'); k.box(m.red, 0.24, 0.12, 0.05, e * 0.95, 1.1, t - 3.5); }
    if (load) k.at(v(0, 2.62, t), 0, () => { const g = new THREE.SphereGeometry(1, 20, 8, 0, 6.2832, 0, Math.PI / 2), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i), q = Math.max(Math.abs(X), Math.abs(Z), 1e-3), l = Math.hypot(X, Z) / q; p.setXYZ(i, X * l * 1.14, p.getY(i) * (0.55 + 0.5 * fbm(X * 3 + 5, Z * 3 + 5, 3, 8)), Z * l * 3.36); } g.computeVertexNormals(); const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); k.B.add(m.silage, g, col('#7f8a3c')); });
  });
}
/** Wheeled loading shovel, bucket down, facing +z. */
function loader(k: Kit, x: number, z: number, rot: number) {
  const m = k.m, c = '#dfa51a', L = detail.low ? 0 : 18; k.at(v(x, 0, z), rot, () => {
    slabOf(k, m.gloss, [[-3.3, 1.0], [-0.7, 0.9], [-0.7, 1.95], [-2.9, 1.9], [-3.35, 1.6]], 1.7, 0, c, 0.1); k.box(m.black, 1.3, 0.7, 0.05, 0, 1.1, -3.43); slabOf(k, m.darkSteel, [[-0.9, 0.7], [1.6, 0.7], [1.5, 1.35], [-0.9, 1.2]], 0.9, 0); slabOf(k, m.gloss, [[0.5, 0.9], [1.7, 0.9], [1.45, 2.1], [0.75, 2.1]], 0.9, 0, c, 0.05);
    slabOf(k, m.glass, [[-1.25, 1.95], [0.2, 1.75], [0.35, 2.3], [0.1, 3.2], [-1.2, 3.2]], 1.3, 0, undefined, 0.04); slabOf(k, m.gloss, [[-1.4, 3.18], [0.25, 3.18], [0.2, 3.34], [-1.3, 3.36]], 1.5, 0, c, 0.04); k.box(m.beacon, 0.14, 0.14, 0.14, 0.45, 3.36, -0.9); for (const e of [-1, 1]) for (const [a, b] of [[v(e * 0.68, 1.9, -1.24), v(e * 0.68, 3.2, -1.2)], [v(e * 0.68, 1.8, 0.28), v(e * 0.68, 3.2, 0.1)]]) k.rod(m.black, a, b, 0.045, 6);
    for (const e of [-1, 1]) { for (const q of [-2.1, 1.25]) wheel(k, e * 1.02, q, 0.78, 0.62, c, L); slabOf(k, m.gloss, [[1.1, 1.95], [1.25, 1.7], [3.3, 0.6], [3.5, 0.8], [2.4, 1.75]], 0.14, e * 0.42, c, 0.02); k.rod(m.alu, v(e * 0.25, 1.9, 1.3), v(e * 0.25, 1.1, 3.35), 0.05, 8); }
    const B: [number, number][] = [[3.35, 0.95], [3.3, 0.25], [3.55, 0.08], [4.75, 0.06], [4.75, 0.12], [3.62, 0.18], [3.45, 0.35], [3.5, 0.95]]; slabOf(k, m.darkSteel, B, 2.7, 0, '#9a9a94', 0.01); for (const e of [-1, 1]) slabOf(k, m.darkSteel, [[3.4, 0.95], [3.35, 0.2], [3.6, 0.08], [4.7, 0.08], [4.1, 0.75]], 0.06, e * 1.33, '#9a9a94', 0.005); heap(k, 0, 4.05, 1.05, 0.62, 77);
  });
}

/** Gas engine and generator in an acoustic container, with its coolers and exhaust on the roof. */
function engine(k: Kit, x: number, z: number) {
  const m = k.m; k.at(v(x, 0, z), 0, () => {
    k.box(m.concrete, 14.4, 0.3, 4.4, 0, 0, 0); k.box(m.clad, 12.8, 3.1, 3.2, 0, 0.3, 0, GREEN); k.box(m.paint, 12.9, 0.14, 3.3, 0, 3.4, 0, DARK); for (const e of [-1, 1]) for (const q of [-1, 1]) k.box(m.paint, 0.16, 3.1, 0.16, e * 6.36, 0.3, q * 1.56, DARK);
    for (const [q, w] of [[-4.6, 2.2], [1.1, 1.8]] as const) { k.box(m.darkSteel, w, 1.9, 0.08, q, 0.9, 1.62); for (let i = 0; i < 9; i++) k.box(m.paint, w - 0.1, 0.06, 0.1, q, 1.0 + i * 0.2, 1.67, '#6d8071'); } for (const q of [-1.9, 4.4]) { k.box(m.paint, 1.1, 2.3, 0.06, q, 0.42, 1.63, '#5d7763'); k.box(m.galv, 0.05, 0.2, 0.08, q + 0.42, 1.4, 1.69); } k.box(m.yellow, 0.34, 0.3, 0.02, -1.9, 2.0, 1.68);
    // Dry coolers, two fans each.
    for (const q of [-4.4, -0.9]) { k.box(m.galv, 3.1, 1.0, 2.3, q, 3.95, 0, '#b5bcbd'); for (const e of [-1, 1]) for (let i = 0; i < 10; i++) k.box(m.darkSteel, 0.03, 0.8, 0.03, q - 1.4 + i * 0.31, 4.05, e * 1.16); for (const e of [-0.75, 0.75]) { k.cyl(m.darkSteel, 0.62, 0.62, 0.2, q + e, 4.95, 0, 22); k.cyl(m.galv, 0.66, 0.66, 0.12, q + e, 4.95, 0, 22); k.cyl(m.black, 0.55, 0.55, 0.02, q + e, 5.15, 0, 22); for (let i = 0; i < 4; i++) { const g = new THREE.BoxGeometry(0.96, 0.02, 0.14).rotateY((i * Math.PI) / 4).translate(q + e, 5.18, 0); k.B.add(m.galv, g); } } for (const a of [-1.4, 1.4]) for (const b of [-1, 1]) k.box(m.galv, 0.1, 0.45, 0.1, q + a, 3.5, b); }
    // Silencer lying along the roof, then the stack.
    const s = new THREE.CylinderGeometry(0.52, 0.52, 3.2, 24).rotateZ(Math.PI / 2).translate(3.2, 4.3, -0.4); k.B.add(m.galv, s, col(STAINLESS)); k.rod(m.galv, v(4.8, 4.3, -0.4), v(5.6, 4.3, -0.4), 0.22, 14, STAINLESS); k.cyl(m.galv, 0.24, 0.24, 6.6, 5.7, 4.0, -0.4, 18, STAINLESS); k.cyl(m.galv, 0.29, 0.29, 0.1, 5.7, 7.2, -0.4, 18); k.cyl(m.darkSteel, 0.21, 0.21, 0.03, 5.7, 10.6, -0.4, 16); for (const a of [0.5, 2.6, 4.7]) k.rod(m.galv, v(5.7, 7.2, -0.4), v(5.7 + Math.cos(a) * 1.1, 3.5, -0.4 + Math.sin(a) * 1.05), 0.014, 4);
    for (const q of [2.2, 4.2]) k.box(m.galv, 0.1, 0.5, 1.1, q, 3.5, -0.4);
  });
}

export function digesterPlant(k: Kit) {
  const P = PADS.ad, m = k.m, r = rng(4107);
  k.at(v(P.x, P.y, P.z), 0, () => {
    // Stone only where people and pipes need it; the rest is grass.
    k.slab(m.gravel, 85, 101, -63, 0.02, -9); k.slab(m.gravel, 26, 88, -10, 0.025, -2); k.slab(m.gravel, 34, 16, 86, 0.02, 53); k.slab(m.gravel, 15, 11, 102, 0.03, 60); k.slab(m.gravel, 9, 9, -8, 0.02, 70);
    k.slab(m.concrete, 56, 92, 33, 0.045, -32, '#cfcbc0'); k.slab(m.concrete, 54, 34, 84, 0.04, -54, '#cfcbc0'); for (let z = -24; z < 13; z += 6) k.slab(m.line, 55, 0.05, 33, 0.055, z, '#6f6c65'); for (let x = 9; x < 60; x += 6) k.slab(m.line, 0.05, 40, x, 0.055, -8, '#6f6c65'); k.slab(m.asphalt, 118, 7.5, 60, 0.07, 18); k.slab(m.asphalt, 6, 46, 6, 0.06, 41); k.slab(m.concrete, 50, 24, 41, 0.05, 51, '#cfcbc0'); k.slab(m.asphalt, 30, 22, 94, 0.06, -4);

    // Tank farm, inside a wall high enough to hold a spill.
    const a = digester(k, -84, -38, 14, 7.2, 6.3, { face: 0.9, stir: [1.9, 2.9, -0.9] }), b = digester(k, -44, -38, 14, 7.2, 6.3, { face: 1.25, stir: [0.15, 2.3, -1.6] }), c = digester(k, -66, 16, 17, 6.2, 7.0, { face: 0.5, stir: [1.6, 2.6, -0.4], roof: '#8f9f8c' });
    const wall: [number, number][] = [[-106, -60], [-20, -60], [-20, 42], [-106, 42]]; wall.forEach(([x, z], i) => { const [x1, z1] = wall[(i + 1) % 4], L = Math.hypot(x1 - x, z1 - z); k.box(m.concrete, x === x1 ? 0.3 : L, 1.25, x === x1 ? L : 0.3, (x + x1) / 2, 0, (z + z1) / 2, '#c9c6bc'); });
    // Substrate pipes along the ground, gas pipes overhead between the domes.
    pipe(k, [v(-70, 0.9, -24), v(-62, 0.9, -24), v(-62, 0.9, -28)], 0.16, '#5d6f63', false); pipe(k, [v(-44, 1.0, -22.8), v(-44, 1.0, -12), v(-58, 1.0, -12), v(-58, 1.0, 0)], 0.16, '#5d6f63', false);
    const ga = a.P(-0.2, 0.5, 8.1), gb = b.P(Math.PI + 0.2, 0.5, 8.1); pipe(k, [a.D.on(-0.2, 0.86), ga.clone().setY(8.4), gb.clone().setY(8.4), b.D.on(Math.PI + 0.2, 0.86)], 0.15, STAINLESS, false);
    const main = [v(-28.5, 8.2, -32), v(-24, 8.2, -32), v(-24, 5.4, -32), v(-24, 5.4, 52), v(10, 5.4, 52), v(10, 1.6, 52)]; pipe(k, [b.D.on(0.42, 0.9), ...main], 0.17, GASYELLOW, false); pipe(k, [c.D.on(0.1, 0.9), v(-46, 7.3, 18), v(-24, 7.3, 18), v(-24, 5.4, 18)], 0.15, GASYELLOW, false);
    for (const z of [-26, -12, 2, 16, 30, 44]) { k.box(m.galv, 0.18, 5.3, 0.18, -24.5, 0, z); k.box(m.galv, 0.18, 5.3, 0.18, -23.2, 0, z); k.box(m.galv, 1.7, 0.14, 0.14, -23.85, 5.1, z); } k.rod(m.galv, v(-23.5, 5.32, -28), v(-23.5, 5.32, 52), 0.11, 10, '#a34a35'); k.rod(m.galv, v(-23.25, 5.32, -28), v(-23.25, 5.32, 52), 0.11, 10, '#3f6690'); for (const x of [-12, 0]) { k.box(m.galv, 0.18, 5.3, 0.18, x, 0, 51.5); k.box(m.galv, 0.14, 0.14, 1.4, x, 5.1, 52); }

    // Solids feeder: a walking-floor hopper, then screws up to the nearer digester.
    k.at(v(-9, 0, -30), 0, () => { const t = 3.3, F = (w: number, d: number, y: number) => [v(-w, y, d), v(w, y, d), v(w, y, -d), v(-w, y, -d)], lo = F(1.5, 5.2, 0.9), hi = F(2.1, 5.9, t); k.B.add(m.clad, faces([0, 1, 2, 3].map((i) => [lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]])), col('#9fa9a6')); k.B.add(m.darkSteel, faces([0, 1, 2, 3].map((i) => [lo[(i + 1) % 4], lo[i], hi[i], hi[(i + 1) % 4]])), col('#8f9390')); for (const e of [-1, 1]) { k.box(m.galv, 0.16, 0.16, 12, e * 2.1, t, 0); k.box(m.galv, 4.3, 0.16, 0.16, 0, t, e * 5.95); for (const q of [-5, -1.7, 1.7, 5]) { k.box(m.galv, 0.18, 1, 0.18, e * 1.4, 0, q); k.rod(m.galv, v(e * 1.56, 0.95, q), v(e * 2.14, t, q), 0.07, 5); } }
      k.B.add(m.silage, new THREE.PlaneGeometry(3.7, 11, 10, 20).rotateX(-Math.PI / 2).translate(0, 2.8, 0), col('#78733f')); });
    k.rod(m.galv, v(-10, 1.2, -36.5), v(-13.5, 1.2, -38), 0.34, 16, STAINLESS); k.rod(m.galv, v(-13.5, 0.8, -38), v(-29.6, 7.0, -38), 0.34, 18, STAINLESS); k.box(m.paint, 0.9, 0.7, 0.9, -13.5, 0.2, -38, '#2f5d8c'); k.rod(m.galv, v(-22, 0, -37), v(-22, 3.9, -38), 0.08, 8); k.rod(m.galv, v(-22, 0, -39), v(-22, 3.9, -38), 0.08, 8);

    // Silage clamps, and the yard in front of them.
    const T = [...clamp(k, 12, -76, -30, 15, -40, 21), ...clamp(k, 27.4, -76, -30, 15, -52, 22), ...clamp(k, 42.8, -76, -30, 15, -33.5, 23)], tg = new THREE.TorusGeometry(0.26, 0.105, detail.low ? 4 : 6, detail.low ? 8 : 12).rotateX(Math.PI / 2);
    for (const t of T) { const g = tg.clone(); g.rotateX((r() - 0.5) * 0.3); g.rotateZ((r() - 0.5) * 0.3); g.translate(t.x, t.y, t.z); k.B.add(m.black, g, col(r() < 0.5 ? '#cfcac0' : '#9f9a90')); }
    // Crumbs dropped on the way to the feeder.
    { const q: V3[][] = []; for (let i = 0; i < (detail.low ? 160 : 700); i++) { const t = r(), x = 26 - t * 32 + (r() - 0.5) * (r() < 0.3 ? 16 : 5), z = -36 + Math.sin(t * 2.6) * 13 + (r() - 0.5) * 7, e = 0.03 + r() * r() * 0.12, a = r() * 6.28, c = Math.cos(a) * e, d = Math.sin(a) * e, y = 0.06; q.push([v(x + c, y, z + d), v(x + d, y, z - c), v(x, y + e * 0.7, z)], [v(x + d, y, z - c), v(x - c, y, z - d), v(x, y + e * 0.7, z)], [v(x - c, y, z - d), v(x + c, y, z + d), v(x, y + e * 0.7, z)]); } k.B.add(m.silage, faces(q), col('#7d7440')); }
    loader(k, 25, -40, Math.PI + 0.12); tractor(k, 10, -13, -1.25, '#2f6b3a');

    // Process building, buffer and pasteurising tanks.
    block(k, 16, 4.6, 9, -8, 6, { wall: m.clad, tint: '#a9b3ac', roof: '#4d5f54', doors: 2, pitched: true }); for (let i = 0; i < 3; i++) { const z = -9 + i * 0.01, x = -14 + i * 4; k.cyl(m.concrete, 1.7, 1.7, 0.3, x, 0, z, 24); k.cyl(m.clad, 1.35, 1.35, 5.4, x, 0.3, z, 32, '#cdd3d2'); k.B.add(m.galv, lathe([[1.38, 0], [0.7, 0.34], [0, 0.42]], 32).translate(x, 5.7, z), col(STAINLESS)); k.cyl(m.paint, 0.2, 0.24, 0.7, x, 6.05, z, 14, '#2f5d8c'); k.rod(m.galv, v(x + 1.4, 0.3, z), v(x + 1.4, 5.5, z), 0.06, 8, '#a34a35'); } pipe(k, [v(-14, 1.0, -7.2), v(-6, 1.0, -7.2)], 0.13, STAINLESS, false); tank(k, 4.5, -4, 1.8, 4.6, '#3f5548');

    // Gas engines, treatment vessels, and the connection to the local network.
    engine(k, 30, 46); engine(k, 30, 56); pipe(k, [v(10, 1.6, 52), v(17, 1.6, 52)], 0.17, GASYELLOW, false); pipe(k, [v(17, 1.6, 46), v(17, 1.6, 56)], 0.17, GASYELLOW, false); for (const z of [46, 56]) k.rod(m.galv, v(17, 1.6, z), v(23.7, 1.6, z), 0.15, 12, GASYELLOW);
    for (const x of [11.5, 14.6]) { k.cyl(m.concrete, 1.4, 1.4, 0.2, x, 0, 46.5, 20); k.cyl(m.galv, 0.95, 0.95, 3.1, x, 0.7, 46.5, 28, STAINLESS); k.B.add(m.galv, lathe([[0.95, 0], [0.6, 0.3], [0, 0.4]], 28).translate(x, 3.8, 46.5), col(STAINLESS)); for (const q of [0.4, 2.5, 4.6]) k.rod(m.galv, v(x + Math.cos(q) * 0.85, 0, 46.5 + Math.sin(q) * 0.85), v(x + Math.cos(q) * 0.85, 0.9, 46.5 + Math.sin(q) * 0.85), 0.06, 6); } k.rod(m.galv, v(11.5, 4.2, 46.5), v(14.6, 4.2, 46.5), 0.1, 10, GASYELLOW);
    k.at(v(54, 0, 46), 0, () => transformer(k, 0.34, 11, 0.4, false)); kiosk(k, 5.2, 2.7, 3.0, 54, 57, '#4f6455'); kiosk(k, 2.4, 2.2, 2.2, 61, 57, '#4f6455'); k.fence([[48.5, 41], [65, 41], [65, 61], [48.5, 61]], 2.2);

    // Upgrading unit: cleans some of the gas to go into the gas main, by way of the network's own kiosk.
    k.at(v(80, 0, 50), 0, () => { k.box(m.concrete, 13, 0.3, 4.2, 0, 0, 0); k.box(m.clad, 12.1, 2.9, 2.6, 0, 0.3, 0, '#e3e6e3'); k.box(m.paint, 12.2, 0.12, 2.7, 0, 3.2, 0, '#b9c0bd'); k.box(m.darkSteel, 2, 1.5, 0.06, -4, 0.9, 1.32); k.box(m.paint, 1, 2.1, 0.05, 2, 0.45, 1.32, '#c7cecb'); k.box(m.galv, 2.6, 0.9, 1.9, -3.6, 3.32, 0); for (const e of [-0.6, 0.6]) k.cyl(m.black, 0.5, 0.5, 0.1, -3.6 + e, 4.22, 0, 20); k.cyl(m.galv, 0.13, 0.13, 3.4, 4.6, 3.3, 0, 12, STAINLESS);
      for (let i = 0; i < 3; i++) { const q = 8.3 + i * 1.5; k.cyl(m.white, 0.5, 0.5, 3.6, q, 0.5, 0, 24); k.B.add(m.white, lathe([[0.5, 0], [0.35, 0.28], [0, 0.38]], 24).translate(q, 4.1, 0)); } });
    pipe(k, [v(17, 1.6, 56), v(17, 0.7, 62), v(73, 0.7, 62), v(73, 0.7, 51.4)], 0.14, GASYELLOW, false); kiosk(k, 4.2, 2.6, 2.8, 100, 60, '#44604c'); pipe(k, [v(93, 1.0, 50), v(100, 1.0, 50), v(100, 1.0, 58.4)], 0.14, GASYELLOW, false); k.rod(m.galv, v(103.4, 1.0, 60), v(106, 1.0, 60), 0.14, 12, GASYELLOW); k.rod(m.galv, v(106, 1.0, 60), v(106, -0.3, 60), 0.14, 12, GASYELLOW); k.fence([[95, 55], [109, 55], [109, 65], [95, 65]], 2.2);

    // Flare, standing well clear of everything else.
    k.at(v(-8, 0, 70), 0, () => { k.box(m.concrete, 4, 0.3, 4, 0, 0, 0); k.cyl(m.galv, 0.85, 0.85, 5.4, 0, 2.5, 0, 32, '#b4b6b1'); k.cyl(m.darkSteel, 0.8, 0.8, 0.02, 0, 7.9, 0, 32); for (const y of [2.6, 5.2, 7.75]) k.cyl(m.galv, 0.9, 0.9, 0.12, 0, y, 0, 32); for (const q of [0.78, 2.35, 3.93, 5.5]) k.box(m.galv, 0.14, 2.6, 0.14, Math.cos(q) * 0.75, 0.3, Math.sin(q) * 0.75); k.cyl(m.galv, 0.16, 0.16, 2.4, 0, 0.3, 0, 12, GASYELLOW); k.box(m.paint, 0.7, 1.3, 0.4, 1.6, 0.3, 0.6, '#cfd4d3'); }); pipe(k, [v(-24, 5.4, 52), v(-24, 0.9, 54), v(-24, 0.9, 70), v(-8, 0.9, 70)], 0.13, GASYELLOW, false);

    // Farm barn, office, weighbridge and the people who run it.
    k.at(v(82, 0, -56), 0, () => { const W = 40, D = 24, H = 6.4, R = 3.4; for (let i = 0; i <= 6; i++) for (const e of [-1, 1]) k.box(m.galv, 0.3, H, 0.3, -W / 2 + (i * W) / 6, 0, e * D / 2, '#8d9698'); k.box(m.concrete, W, 2, 0.25, 0, 0, -D / 2, '#cfccc3'); k.box(m.boards, W, H - 2, 0.12, 0, 2, -D / 2, '#9b8f7c'); for (const e of [-1, 1]) { k.box(m.concrete, 0.25, 2, D, (e * W) / 2, 0, 0, '#cfccc3'); k.box(m.boards, 0.12, H - 2, D, (e * W) / 2, 2, 0, '#9b8f7c'); k.B.add(m.boards, faces([e > 0 ? [v(W / 2, H, D / 2), v(W / 2, H, -D / 2), v(W / 2, H + R, 0)] : [v(-W / 2, H, -D / 2), v(-W / 2, H, D / 2), v(-W / 2, H + R, 0)]]), col('#9b8f7c')); }
      const o = 0.7, A = W / 2 + o, E = D / 2 + o, y = H - 0.15; k.B.add(m.clad, faces([[v(-A, y, E), v(A, y, E), v(A, H + R, 0), v(-A, H + R, 0)], [v(A, y, -E), v(-A, y, -E), v(-A, H + R, 0), v(A, H + R, 0)]]), col('#77807c')); k.B.add(m.clad, faces([[v(A, y - 0.1, E), v(-A, y - 0.1, E), v(-A, H + R - 0.1, 0), v(A, H + R - 0.1, 0)], [v(-A, y - 0.1, -E), v(A, y - 0.1, -E), v(A, H + R - 0.1, 0), v(-A, H + R - 0.1, 0)]]), col('#8b918e')); k.box(m.paint, W + 1.4, 0.16, 0.5, 0, H + R - 0.04, 0, '#5f6865'); for (let i = 0; i < 2; i++) heap(k, -9 + i * 15, -4, 6.2, 3.4, 60 + i, i ? '#8c7a4a' : '#7b6b3e'); });
    block(k, 13, 3.1, 7, 92, -20, { wall: m.boards, tint: '#a89a84', roof: '#4d5552', doors: 2, pitched: true }); for (const x of [88.6, 95.4]) k.box(m.window, 1.6, 1.1, 0.08, x - 0.2, 1.3, -16.44); for (const [x, c] of [[84, '#8f9497'], [87, '#33475f'], [93, '#c9cccd'], [96, '#2c4a3f']] as const) car(k, x, -6, x === 87 ? 0 : Math.PI, c, x === 96);
    k.box(m.concrete, 18, 0.22, 3.4, 78, 0, 18); k.box(m.galv, 17, 0.06, 3, 78, 0.22, 18, '#9aa3a4'); k.box(m.clad, 2.6, 2.6, 2.2, 78, 0, 23, '#a9b3ac'); k.box(m.window, 1.6, 0.9, 0.06, 78, 1.2, 21.88); hgv(k, 46, 20, Math.PI / 2, '#e8e9e8', '#5b7161');

    // The boundary: a farm gate width open to the lane.
    k.fence([[113, 27], [113, 83], [-113, 83], [-113, -83], [113, -83], [113, 11]], 2.2, m.mesh, 0, false); for (const z of [11, 27]) k.cyl(m.galv, 0.11, 0.11, 2.5, 113, 0, z, 12); k.at(v(113, 0, 27), -0.25, () => { k.box(m.galv, 7.6, 0.07, 0.07, 3.8, 0.3, 0); for (const y of [0.55, 0.8, 1.1, 1.4]) k.box(m.galv, 7.6, 0.05, 0.05, 3.8, y, 0); for (const q of [0, 3.8, 7.6]) k.box(m.galv, 0.07, 1.2, 0.07, q, 0.3, 0); });
    for (const [x, z, q] of [[62, 12, 0], [20, 12, 0], [4, 36, 1.57], [62, 36, Math.PI], [-18, -14, 1.57], [104, -14, -1.57]]) lampPost(k, x, z, 8, q);
  });
}
