/**
 * The countryside: a patchwork of fields split by hedges, painted into one
 * large ground map, plus the terrain mesh and its close-up detail shader.
 */
import * as THREE from 'three';
import { rng, fbm, clamp, smooth } from './rng';
import { GRID, heights, heightRaw, ground, PADS, ROADS, SOLAR, curve, reserved, L400, NORTH, type Road } from './plan';
import { inAir } from './patch';

type P = [number, number];
export type Seg = { a: P; b: P };
export type Land = { map: THREE.Texture; cls: THREE.Texture; hedges: Seg[]; woods: P[][]; parks: P[][]; roadSet: (x: number, z: number) => boolean; paint: (fn: (colour: CanvasRenderingContext2D, cls: CanvasRenderingContext2D) => void) => void };

const X1 = GRID.x0 + (GRID.nx - 1) * GRID.step, Z1 = GRID.z0 + (GRID.nz - 1) * GRID.step;
export const EXTENT = { x0: GRID.x0, z0: GRID.z0, w: X1 - GRID.x0, d: Z1 - GRID.z0 };

function split(poly: P[], px: number, pz: number, dx: number, dz: number): [P[], P[], Seg | null] {
  const side = (p: P) => (p[0] - px) * dz - (p[1] - pz) * dx;
  const L: P[] = [], R: P[] = [], cut: P[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], sa = side(a), sb = side(b);
    (sa >= 0 ? L : R).push(a);
    if (sa * sb < 0) { const t = sa / (sa - sb), q: P = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; L.push(q); R.push(q); cut.push(q); }
  }
  return [L, R, cut.length === 2 ? { a: cut[0], b: cut[1] } : null];
}
const area = (p: P[]) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
export const inside = (p: P[], x: number, z: number) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

const CROPS = [
  { c: '#68753f', cls: 0, w: 24 }, { c: '#737f4a', cls: 0, w: 14 }, { c: '#5f6d3a', cls: 0, w: 12 },   // pasture
  { c: '#54693a', cls: 1, w: 20 }, { c: '#62763f', cls: 1, w: 12 },                                     // young cereals
  { c: '#a89a5c', cls: 3, w: 9 }, { c: '#8f8a55', cls: 3, w: 5 },                                        // barley, hay
  { c: '#6d5a43', cls: 2, w: 8 }, { c: '#7d6950', cls: 2, w: 5 },                                       // plough
  { c: '#b5a73c', cls: 1, w: 4 },                                                                       // oilseed rape
];

export function makeLand(res: number): Land {
  const r = rng(20261), N = res, M = Math.round((res * EXTENT.d) / EXTENT.w), S = N / EXTENT.w;
  const mk = () => { const c = document.createElement('canvas'); c.width = N; c.height = M; const g = c.getContext('2d', { willReadFrequently: true })!; g.setTransform(S, 0, 0, S, -EXTENT.x0 * S, -EXTENT.z0 * S); return [c, g] as const; };
  const [cc, g] = mk(), [kc, k] = mk();
  g.fillStyle = '#6c7a42'; g.fillRect(EXTENT.x0, EXTENT.z0, EXTENT.w, EXTENT.d);
  k.fillStyle = 'rgb(0,0,0)'; k.fillRect(EXTENT.x0, EXTENT.z0, EXTENT.w, EXTENT.d);

  // Fields by recursive splitting: every cut becomes a hedge line exactly once.
  const fields: P[][] = [], hedges: Seg[] = [];
  const work: P[][] = [[[120, EXTENT.z0], [X1, EXTENT.z0], [X1, Z1], [120, Z1]]];
  while (work.length) {
    const p = work.pop()!, A = area(p), goal = 45000 + r() * 95000;
    if (A < goal) { fields.push(p); continue; }
    let cx = 0, cz = 0; for (const q of p) { cx += q[0] / p.length; cz += q[1] / p.length; }
    let best = 0, ax = 1, az = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; ax = (b[0] - a[0]) / L; az = (b[1] - a[1]) / L; } }
    const t = (r() - 0.5) * 0.5, dx = -az * Math.cos(t) - ax * Math.sin(t), dz = ax * Math.cos(t) - az * Math.sin(t), o = (r() - 0.5) * best * 0.3;
    const [a, b, s] = split(p, cx + ax * o, cz + az * o, dx, dz);
    if (!s) { fields.push(p); continue; }
    hedges.push(s); work.push(a, b);
  }

  const path = (c: CanvasRenderingContext2D, p: P[]) => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); };
  const woods: P[][] = [], parks: P[][] = [];
  const total = CROPS.reduce((s, c) => s + c.w, 0);
  const lines: P[][] = [L400, NORTH];
  const nearLine = (x: number, z: number) => lines.some((l) => l.some((a, i) => { const b = l[i + 1]; if (!b) return false; const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < 230; }));
  for (const f of fields) {
    let cx = 0, cz = 0; for (const q of f) { cx += q[0] / f.length; cz += q[1] / f.length; }
    if (area(f) > 26000 && r() < 0.085 && !nearLine(cx, cz) && !reserved(cx, cz, 260)) {
      woods.push(f); path(g, f); g.fillStyle = '#3a4425'; g.fill(); path(k, f); k.fillStyle = 'rgb(180,0,0)'; k.fill(); continue;
    }
    let w = r() * total, crop = CROPS[0]; for (const c of CROPS) { w -= c.w; if (w <= 0) { crop = c; break; } }
    if (reserved(cx, cz, 300) && crop.cls === 2) crop = CROPS[0];
    const c = new THREE.Color(crop.c); c.offsetHSL((r() - 0.5) * 0.015, (r() - 0.5) * 0.06, (r() - 0.5) * 0.035);
    const a = f[0], b = f[1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    path(g, f); g.fillStyle = '#' + c.getHexString(); g.fill();
    path(k, f); k.fillStyle = `rgb(${crop.cls * 30},${Math.round(((ang + Math.PI * 2) % Math.PI) / Math.PI * 255)},0)`; k.fill();
    g.save(); path(g, f); g.clip();
    if (crop.cls === 1 || crop.cls === 3) r(); // (tramlines are drawn in the terrain shader, where they stay sharp)
    if (crop.cls === 0 && r() < 0.5) { // mown or grazed stripes
      g.translate(cx, cz); g.rotate(ang); for (let q = -900; q < 900; q += 18) { g.fillStyle = 'rgba(150,165,90,.10)'; g.fillRect(-900, q, 1800, 9); } g.rotate(-ang); g.translate(-cx, -cz);
    }
    g.strokeStyle = 'rgba(70,74,38,.55)'; g.lineWidth = 7; path(g, f); g.stroke();
    g.strokeStyle = 'rgba(120,118,70,.30)'; g.lineWidth = 15; path(g, f); g.stroke();
    g.restore();
    if (crop.cls === 0 && area(f) > 40000 && r() < 0.35) parks.push(f);
  }

  // Broad tonal variation so no field is a flat colour from the air.
  const img = g.getImageData(0, 0, N, M), D = img.data, q = 6;
  const nx = Math.ceil(N / q) + 2, ny = Math.ceil(M / q) + 2, lo = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = (i * q) / S, z = (j * q) / S; lo[j * nx + i] = (fbm(x / 210, z / 210, 4, 31) - 0.5) * 0.34 + (fbm(x / 26, z / 26, 3, 32) - 0.5) * 0.26; }
  for (let y = 0; y < M; y++) for (let x = 0; x < N; x++) {
    const i = (x / q) | 0, j = (y / q) | 0, fx = x / q - i, fy = y / q - j, a = j * nx + i;
    const n = 1 + (lo[a] * (1 - fx) + lo[a + 1] * fx) * (1 - fy) + (lo[a + nx] * (1 - fx) + lo[a + nx + 1] * fx) * fy, o = (y * N + x) * 4;
    D[o] *= n; D[o + 1] *= n; D[o + 2] *= n * 0.98;
  }
  g.putImageData(img, 0, 0);

  // Site ground: mown grass around engineered compounds, lawns under the town.
  for (const p of Object.values(PADS)) {
    const c = p.id === 'town' ? '#64773c' : '#6c7f42';
    g.fillStyle = c; k.fillStyle = 'rgb(150,0,0)';
    if (p.id === 'town') continue;
    g.fillRect(p.x - p.w / 2 - 14, p.z - p.d / 2 - 14, p.w + 28, p.d + 28); k.fillRect(p.x - p.w / 2 - 14, p.z - p.d / 2 - 14, p.w + 28, p.d + 28);
  }
  g.fillStyle = '#66783e'; k.fillStyle = 'rgb(0,0,0)'; g.fillRect(SOLAR.x - SOLAR.w / 2, SOLAR.z - SOLAR.d / 2, SOLAR.w, SOLAR.d); k.fillRect(SOLAR.x - SOLAR.w / 2, SOLAR.z - SOLAR.d / 2, SOLAR.w, SOLAR.d);

  // Gardens: a mown, slightly patchy green running back from every street.
  for (const [w, s] of [[96, '#6a7a40'], [70, '#647741']] as const) for (const rd of ROADS) { if (rd.kind !== 'street' || rd.id === 'estate') continue; for (const [cx, st] of [[g, s], [k, 'rgb(150,0,0)']] as const) { cx.strokeStyle = st; cx.lineWidth = w; cx.lineCap = cx.lineJoin = 'round'; cx.beginPath(); curve(rd.pts, 8).forEach((p, i) => (i ? cx.lineTo(p.x, p.y) : cx.moveTo(p.x, p.y))); cx.stroke(); } }
  { const q = rng(66); for (let i = 0; i < 2600; i++) { const x = PADS.town.x + (q() - 0.5) * 860, z = PADS.town.z + (q() - 0.5) * 700; g.fillStyle = ['rgba(120,128,78,.22)', 'rgba(74,92,44,.28)', 'rgba(128,112,84,.22)'][i % 3]; g.fillRect(x, z, 5 + q() * 9, 5 + q() * 12); } g.lineCap = k.lineCap = 'butt'; }

  // Verges beside the roads (the tarmac itself is real geometry).
  const cells = new Set<number>();
  const key = (x: number, z: number) => Math.floor((x + 1000) / 8) * 4096 + Math.floor((z + 4000) / 8);
  for (const rd of ROADS) {
    const c = curve(rd.pts, 6);
    for (const [cx, w, s] of [[g, rd.w + 5, '#717f49'], [g, rd.w + 1.6, '#7f7c62'], [k, rd.w + 5, 'rgb(150,0,0)'], [k, rd.w + 0.8 + (rd.pave ? 3.8 : 0), 'rgb(240,0,0)']] as [CanvasRenderingContext2D, number, string][]) {
      cx.strokeStyle = s; cx.lineWidth = w; cx.lineJoin = 'round'; cx.beginPath(); c.forEach((p, i) => (i ? cx.lineTo(p.x, p.y) : cx.moveTo(p.x, p.y))); cx.stroke();
    }
    if (rd.id !== 'a-ad' && rd.id !== 'a-campus') for (const p of c) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) cells.add(key(p.x + i * 7, p.y + j * 7));
  }

  const map = new THREE.CanvasTexture(cc); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 8; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
  const cls = new THREE.CanvasTexture(kc); cls.flipY = false; cls.generateMipmaps = false; cls.minFilter = cls.magFilter = THREE.NearestFilter;
  return { map, cls, hedges, woods, parks, roadSet: (x, z) => cells.has(key(x, z)), paint: (fn) => { fn(g, k); map.needsUpdate = true; cls.needsUpdate = true; } };
}

/* ---------------------------------------------------------------- terrain -- */
function gridGeo(x0: number, z0: number, step: number, nx: number, nz: number, H: (i: number, j: number) => number, skip?: (x: number, z: number) => boolean) {
  const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), idx: number[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const o = (j * nx + i) * 3; pos[o] = x0 + i * step; pos[o + 1] = H(i, j); pos[o + 2] = z0 + j * step;
    const dx = H(Math.min(i + 1, nx - 1), j) - H(Math.max(i - 1, 0), j), dz = H(i, Math.min(j + 1, nz - 1)) - H(i, Math.max(j - 1, 0)), l = 1 / Math.hypot(dx, 2 * step, dz);
    nor[o] = -dx * l; nor[o + 1] = 2 * step * l; nor[o + 2] = -dz * l;
  }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (skip?.(x0 + (i + 0.5) * step, z0 + (j + 0.5) * step)) continue;
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}

export function terrain(land: Land, detail: THREE.Texture) {
  const H = heights(), group = new THREE.Group();
  const mat = (far: boolean) => inAir(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.98 }), (s) => {
    Object.assign(s.uniforms, { tLand: { value: land.map }, tCls: { value: land.cls }, tDet: { value: detail }, uExt: { value: new THREE.Vector4(EXTENT.x0, EXTENT.z0, EXTENT.w, EXTENT.d) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      float gHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y); }
      varying vec3 vW; uniform sampler2D tLand, tCls, tDet; uniform vec4 uExt; float gH; float gRough;
      vec3 far3(vec2 p) { // hedged patchwork for the distant hills
        vec2 q = p / 260.0; q += 0.25 * vec2(sin(q.y * 1.7), cos(q.x * 1.3)); vec2 i = floor(q), f = fract(q); float h = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5);
        vec3 c = h < 0.45 ? vec3(0.135, 0.175, 0.045) : h < 0.7 ? vec3(0.085, 0.15, 0.03) : h < 0.82 ? vec3(0.32, 0.28, 0.105) : h < 0.9 ? vec3(0.155, 0.10, 0.055) : vec3(0.035, 0.055, 0.018);
        float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)); return mix(vec3(0.03, 0.05, 0.015), c, smoothstep(0.015, 0.04, e)); }`)
      .replace('#include <map_fragment>', `
        vec2 wp = vW.xz; float dist = distance(vW, cameraPosition);
        mat2 rA = mat2(0.82, 0.57, -0.57, 0.82), rB = mat2(0.31, -0.95, 0.95, 0.31);
        vec4 d1 = texture2D(tDet, wp / 2.1), d2a = texture2D(tDet, rA * wp / 13.7 + 0.37), d2b = texture2D(tDet, rB * wp / 21.9 + 0.71), d3 = texture2D(tDet, rA * rB * wp / 163.0 + 0.11);
        vec4 dm = texture2D(tDet, rB * wp / 7.3 + 0.53); vec4 d2 = mix(d2a, d2b, smoothstep(0.35, 0.65, gNoise(wp / 37.0))); d2 = mix(vec4(0.45, 0.42, 0.3, 0.4), d2, 0.35 + 0.65 * smoothstep(900.0, 120.0, dist)); d3.g = d3.g * 0.5 + gNoise(wp / 58.0) * 0.5;
        float nearK = smoothstep(420.0, 20.0, dist);
        ${far ? 'vec3 base = far3(wp); float cls = 0.0; float ang = 0.0;' : `
        vec2 uv = (wp - uExt.xy) / uExt.zw; vec3 base = texture2D(tLand, uv).rgb; vec4 cl = texture2D(tCls, uv); float cls = floor(cl.r * 255.0 / 30.0 + 0.5); float ang = cl.g * 3.14159265;`}
        float grass = d1.b * 0.75 + d1.r * 0.35; float clump = d2.g * 0.6 + d3.g * 0.4;
        gH = grass * 0.6 + d2.g * 0.5; gRough = 0.96;
        vec3 c = base * (0.88 + clump * 0.27);
        c = mix(c, c * vec3(1.16, 1.02, 0.72), smoothstep(0.55, 0.85, d3.b * 0.4 + d2.r * 0.7) * 0.55);
        c *= mix(1.0, 0.55 + grass * 1.05, nearK * 0.85);
        // Tussocks and seed heads: the grain a field keeps at a few hundred metres.
        vec4 dn = texture2D(tDet, rA * wp / 4.3 + 0.19); float gm = smoothstep(0.3, 0.7, gNoise(wp / 13.0) * 0.6 + gNoise(wp / 5.0 + 3.0) * 0.4); float grain = (mix(dm.b, dn.b, gm) - 0.42) * 1.05 + (gNoise(rA * wp / 1.9) + gNoise(rB * wp / 4.7) * 0.8 - 0.9) * 0.16;
        c *= 1.0 + grain * smoothstep(900.0, 50.0, dist);
        vec2 rd = vec2(cos(ang), sin(ang)); float across = dot(wp, vec2(-rd.y, rd.x));
        // Tramlines: the sprayer's paired wheel marks, every 24 m, in cereals and rape.
        if ((cls > 0.5 && cls < 1.5) || (cls > 2.5 && cls < 3.5)) {
          float q = abs(mod(across + (gNoise(wp / 90.0) - 0.5) * 0.7, 24.0) - 12.0), aw = max(fwidth(across), 0.02), half_ = 0.24;
          float tl = 1.0 - smoothstep(half_ - aw * 0.5, half_ + aw * 0.5 + 0.10, abs(q - 0.95)); tl *= min(1.0, 0.75 * half_ * 2.0 / aw + step(aw, 0.36));
          c = mix(c, vec3(0.20, 0.155, 0.085) * (0.7 + d1.a * 0.6), clamp(tl, 0.0, 1.0) * 0.62); }
        if (cls > 0.5 && cls < 1.5) { float rw = sin(across * 6.2831853 / 0.25) * 0.5 + 0.5, k = smoothstep(70.0, 12.0, dist); c = mix(c, mix(vec3(0.13, 0.095, 0.055), c * 1.1, smoothstep(0.18, 0.55, rw + d1.b * 0.4)), k * 0.8); gH += rw * k * 0.6; }
        if (cls > 1.5 && cls < 2.5) { float rw = abs(fract(across / 0.42) - 0.5) * 2.0, k = smoothstep(130.0, 20.0, dist); c = base * (0.72 + d1.a * 0.42 + d2.g * 0.25) * mix(1.0, 0.62 + rw * 0.6, k); gH = rw * k * 1.2 + d1.a * 0.9; }
        if (cls > 4.5 && cls < 5.5) c = base * (0.82 + d2.g * 0.26) * mix(1.0, 0.72 + grass * 0.62, nearK);
        // Shoreline: shingle and sand low down, bare earth where it is steep.
        float cl0 = 90.0 * sin(wp.y / 1150.0 + 0.4) + 55.0 * sin(wp.y / 430.0 + 1.3) + 18.0 * sin(wp.y / 130.0); float ch = wp.x - cl0;
        float shore = 1.0 - smoothstep(38.0, 70.0, ch + (gNoise(wp / 41.0) - 0.5) * 34.0 + (gNoise(wp / 9.0) - 0.5) * 14.0 + (d1.b - 0.4) * 9.0);
        vec3 sand = mix(vec3(0.42, 0.335, 0.215), vec3(0.30, 0.245, 0.175), d1.a) * (0.82 + d2.g * 0.36); sand *= mix(1.0, 0.42, smoothstep(1.9, 0.25, vW.y)); 
        c = mix(c, sand, shore); gRough = mix(gRough, mix(0.32, 0.95, smoothstep(0.3, 1.8, vW.y)), shore); gH = mix(gH, d1.a * 0.8, shore);
        float steep = 1.0 - normalize(vNormal * mat3(viewMatrix)).y; c = mix(c, vec3(0.27, 0.19, 0.115) * (0.6 + d2.g * 0.8), smoothstep(0.10, 0.24, steep) * (1.0 - smoothstep(110.0, 260.0, ch)));
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', `
        { float k = smoothstep(260.0, 8.0, dist); vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition); float hx = dFdx(gH), hy = dFdy(gH);
          vec3 r1 = cross(dp2, normal), r2 = cross(normal, dp1); float det = dot(dp1, r1); vec3 sg = sign(det) * (clamp(hx, -0.5, 0.5) * r1 + clamp(hy, -0.5, 0.5) * r2);
          normal = normalize(abs(det) * normal - sg * 0.055 * k); }`);
  }, far ? 'terrF' : 'terrN');

  const near = new THREE.Mesh(gridGeo(GRID.x0, GRID.z0, GRID.step, GRID.nx, GRID.nz, (i, j) => H[j * GRID.nx + i]), mat(false));
  { // A second, half-resolution set of triangles over the same points, for views from height.
    const g = near.geometry, idx = Array.from(g.index!.array), full = idx.length, n = GRID.nx; for (let j = 0; j + 2 < GRID.nz; j += 2) for (let i = 0; i + 2 < n; i += 2) { const a = j * n + i, b = a + 2, c = a + 2 * n, d = c + 2; idx.push(a, c, b, b, c, d); }
    g.setIndex(idx); g.setDrawRange(0, full); g.userData = { full, half: idx.length - full, low: false }; }
  near.receiveShadow = true; near.name = 'terrain'; group.add(near);
  const st = 220, fx0 = -2200, fz0 = -26400, fn = 130, fm = 240;
  const FH = new Float32Array(fn * fm); for (let j = 0; j < fm; j++) for (let i = 0; i < fn; i++) { const x = fx0 + i * st, z = fz0 + j * st; FH[j * fn + i] = heightRaw(x, z) - (x > GRID.x0 && x < X1 && z > GRID.z0 && z < Z1 ? 3 : 0); }
  const farM = new THREE.Mesh(gridGeo(fx0, fz0, st, fn, fm, (i, j) => FH[j * fn + i], (x, z) => x > GRID.x0 + st && x < X1 - st && z > GRID.z0 + st && z < Z1 - st), mat(true));
  farM.name = 'horizon'; group.add(farM);
  return group;
}

/* ------------------------------------------------------------------ roads -- */
export function ribbon(c: THREE.Vector2[], from: number, to: number, lift: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []; let s = 0;
  const across = Math.max(1, Math.ceil(Math.abs(to - from) / 3));
  for (let i = 0; i < c.length; i++) {
    const a = c[Math.max(i - 1, 0)], b = c[Math.min(i + 1, c.length - 1)], tx = b.x - a.x, tz = b.y - a.y, l = 1 / Math.hypot(tx, tz), nx = -tz * l, nz = tx * l;
    if (i) s += c[i].distanceTo(c[i - 1]);
    for (let q = 0; q <= across; q++) { const o = from + ((to - from) * q) / across, x = c[i].x + nx * o, z = c[i].y + nz * o; pos.push(x, ground(x, z) + lift, z); uv.push(o, s); }
    if (i) for (let q = 0; q < across; q++) { const n = across + 1, A = (i - 1) * n + q, B = A + 1, C = A + n, E = C + 1; to > from ? idx.push(A, B, C, B, E, C) : idx.push(A, C, B, B, C, E); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function dashes(c: THREE.Vector2[], offset: number, w: number, on: number, off: number, lift: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = []; let acc = 0, run: THREE.Vector2[] = []; let draw = true;
  for (let i = 1; i < c.length; i++) { acc += c[i].distanceTo(c[i - 1]); if (draw) { if (!run.length) run.push(c[i - 1]); run.push(c[i]); } if (acc >= (draw ? on : off)) { if (draw && run.length > 1) out.push(ribbon(run, offset - w / 2, offset + w / 2, lift)); run = []; draw = !draw; acc = 0; } }
  return out;
}
export type { Road };
export { smooth };
