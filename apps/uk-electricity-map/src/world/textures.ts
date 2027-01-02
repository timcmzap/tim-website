/**
 * Every texture in the scene, drawn in code. Nothing is downloaded.
 * `size` is how many metres one repeat covers; UVs elsewhere are in metres.
 */
import * as THREE from 'three';
import { fbm, hash2, rng, clamp, lerp, smooth, vnoise } from './rng';

type Px = (u: number, v: number, x: number, y: number) => [number, number, number, number, number?]; // r,g,b 0-255, height 0-1, alpha
let aniso = 8;
export const setAnisotropy = (n: number) => { aniso = n; };

function fill(N: number, M: number, fn: Px, strength: number, size: [number, number], opts: { alpha?: boolean; normal?: boolean } = {}) {
  const c = new Uint8ClampedArray(N * M * 4), h = new Float32Array(N * M);
  for (let y = 0; y < M; y++) for (let x = 0; x < N; x++) {
    const p = fn(x / N, y / M, x, y), i = y * N + x;
    c[i * 4] = p[0]; c[i * 4 + 1] = p[1]; c[i * 4 + 2] = p[2]; c[i * 4 + 3] = p[4] === undefined ? 255 : p[4] * 255; h[i] = p[3];
  }
  const map = tex(c, N, M, size, true);
  let normalMap: THREE.Texture | undefined;
  if (opts.normal !== false) {
    const n = new Uint8ClampedArray(N * M * 4);
    for (let y = 0; y < M; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const dx = (h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)]) * strength;
      const dy = (h[((y + 1) % M) * N + x] - h[((y + M - 1) % M) * N + x]) * strength;
      const l = 1 / Math.hypot(dx, dy, 1);
      n[i * 4] = (-dx * l * 0.5 + 0.5) * 255; n[i * 4 + 1] = (-dy * l * 0.5 + 0.5) * 255; n[i * 4 + 2] = (l * 0.5 + 0.5) * 255; n[i * 4 + 3] = 255;
    }
    normalMap = tex(n, N, M, size, false);
  }
  return { map, normalMap };
}

function tex(data: Uint8ClampedArray, w: number, h: number, size: [number, number], srgb: boolean) {
  const t = new THREE.DataTexture(new Uint8Array(data.buffer as ArrayBuffer), w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / size[0], 1 / size[1]);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
const tint = (c: number[], k: number): [number, number, number] => [c[0] * k, c[1] * k, c[2] * k];

export const T = {
  /** Stretcher-bond brick, 225 x 75 mm including the joint. */
  brick(base: number[][], mortar = [172, 164, 150]) {
    const N = 512, cols = 8, rows = 24;
    return fill(N, N, (u, w) => {
      const r = Math.floor(w * rows), off = r % 2 ? 0.5 : 0;
      const bx = u * cols + off, b = Math.floor(bx) % cols, fx = bx - Math.floor(bx), fy = w * rows - r;
      const ex = Math.min(fx, 1 - fx) * 225, ey = Math.min(fy, 1 - fy) * 75;
      const n = fbm(u * 64, w * 64, 3, 5, 64);
      const m = smooth(4 + n * 2.5, 7.5 + n * 2.5, Math.min(ex, ey));
      const id = hash2(b, r, 3), pal = base[Math.floor(id * base.length) % base.length];
      const k = 0.78 + 0.32 * hash2(b, r, 9) + (n - 0.5) * 0.35, mk = 0.85 + n * 0.3;
      return [lerp(mortar[0] * mk, pal[0] * k, m), lerp(mortar[1] * mk, pal[1] * k, m), lerp(mortar[2] * mk, pal[2] * k, m), m * 0.7 + n * 0.3];
    }, 2.2, [1.8, 1.8]);
  },
  /** Painted concrete blocks, 440 x 215 mm with 10 mm joints under the same paint. */
  block(c: number[]) {
    return fill(1024, 1024, (u, w) => {
      const r = Math.floor(w * 8), bx = u * 4 + (r % 2 ? 0.5 : 0), b = Math.floor(bx) % 4, fx = bx - Math.floor(bx), fy = w * 8 - r, e = Math.min(Math.min(fx, 1 - fx) * 450, Math.min(fy, 1 - fy) * 225);
      const n = fbm(u * 150, w * 150, 3, 5, 150), g = fbm(u * 5, w * 5, 4, 8, 5), m = smooth(3, 8.5, e + (n - 0.5) * 2);
      return [...tint(c, (0.9 + 0.1 * m) * (0.95 + 0.05 * hash2(b, r, 4)) * (0.94 + g * 0.1) * (0.97 + n * 0.06)), m * 0.75 + n * 0.3] as never;
    }, 2.4, [1.8, 1.8]);
  },
  /** Overlapping roof covering: tiles or slates, one course every `gauge` metres. */
  roof(pal: number[][], tileW: number, gauge: number, curve: number) {
    const cols = 12, rows = 16, N = 512;
    return fill(N, N, (u, w) => {
      const r = Math.floor(w * rows), off = r % 2 ? 0.5 : 0;
      const bx = u * cols + off, b = Math.floor(bx) % cols, fx = bx - Math.floor(bx), fy = w * rows - r;
      const n = fbm(u * 32, w * 32, 4, 8, 32), big = fbm(u * 4, w * 4, 3, 2, 4);
      const c = pal[Math.floor(hash2(b, r, 4) * pal.length) % pal.length];
      const edge = smooth(0, 0.05, Math.min(fx, 1 - fx)), lap = smooth(0, 0.10, fy);
      const k = (0.72 + 0.3 * hash2(b, r, 6) + (n - 0.5) * 0.45) * (0.45 + 0.55 * edge) * (0.38 + 0.62 * lap) * (0.8 + big * 0.4);
      const moss = smooth(0.62, 0.8, big * 0.7 + n * 0.4) * 0.35;
      return [lerp(c[0] * k, 78, moss), lerp(c[1] * k, 84, moss), lerp(c[2] * k, 58, moss), (1 - fy) * 0.6 + edge * 0.25 + curve * Math.sin(fx * Math.PI) * 0.5];
    }, 2.6, [cols * tileW, rows * gauge]);
  },
  render(c: number[]) {
    return fill(256, 256, (u, w) => {
      const n = fbm(u * 48, w * 48, 3, 1, 48), b = fbm(u * 3, w * 3, 4, 2, 3);
      return [...tint(c, 0.86 + b * 0.2 + (n - 0.5) * 0.1), n] as never;
    }, 1.0, [2.2, 2.2]);
  },
  /** Trapezoidal profiled steel sheet. Tinted by vertex colour. */
  cladding(pitch = 0.2) {
    return fill(256, 256, (u, w) => {
      const p = (u * 4) % 1, h = smooth(0.08, 0.2, p) - smooth(0.6, 0.72, p);
      const dirt = fbm(u * 6, w * 2, 4, 7, 2), str = fbm(u * 40, w * 1, 3, 3, 1);
      const k = 214 + dirt * 26 - str * 14 - (p > 0.08 && p < 0.2 ? 10 : 0);
      const lap = w < 0.012 ? 0.8 : 1;
      return [k * lap, k * lap, k * lap, h];
    }, 2.4, [pitch * 4, 6]);
  },
  roller() {
    return fill(128, 256, (_u, w) => { const p = (w * 16) % 1; const k = 200 - (p < 0.12 ? 70 : 0) + p * 18; return [k, k, k, Math.sin(p * Math.PI)]; }, 1.6, [1, 1.6]);
  },
  concrete(c = [168, 164, 156]) {
    return fill(512, 512, (u, w) => {
      const n = fbm(u * 90, w * 90, 2, 1, 90), b = fbm(u * 5, w * 5, 5, 2, 5), st = fbm(u * 30, w * 3, 3, 6, 3);
      return [...tint(c, 0.82 + b * 0.2 + (n - 0.5) * 0.12 - smooth(0.6, 0.85, st) * 0.06), n * 0.6 + b * 0.2] as never;
    }, 0.8, [5, 5]);
  },
  gravel(pal = [[158, 152, 142], [138, 132, 124], [176, 170, 158], [120, 116, 110]]) {
    const N = 512, G = 72; const r = rng(4);
    const pts = Array.from({ length: G * G }, () => [r(), r(), r(), r()]);
    return fill(N, N, (u, w) => {
      const gx = u * G, gy = w * G, ix = Math.floor(gx), iy = Math.floor(gy); let d1 = 9, d2 = 9, id = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const k = ((iy + j + G) % G) * G + ((ix + i + G) % G), p = pts[k], d = Math.hypot(ix + i + p[0] - gx, iy + j + p[1] - gy);
        if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d;
      }
      const e = smooth(0.02, 0.3, d2 - d1), c = pal[Math.floor(pts[id][2] * pal.length)], b = fbm(u * 4, w * 4, 3, 5, 4);
      return [...tint(c, (0.45 + 0.6 * e) * (0.85 + pts[id][3] * 0.25) * (0.85 + b * 0.3)), e * (0.6 + pts[id][3] * 0.4)] as never;
    }, 2.6, [2.6, 2.6]);
  },
  asphalt() {
    return fill(512, 512, (u, w, x, y) => {
      const n = hash2(x, y, 2), b = fbm(u * 6, w * 6, 5, 2, 6), f = fbm(u * 120, w * 120, 2, 3, 120);
      const k = 74 + b * 30 + (n - 0.5) * 26 + (f - 0.5) * 22;
      return [k, k * 0.99, k * 0.97, f * 0.6 + n * 0.4];
    }, 0.9, [4, 4]);
  },
  bark() {
    return fill(128, 256, (u, w) => { const n = fbm(u * 10, w * 4, 4, 3, 2), r = Math.abs(Math.sin((u + n * 0.25) * Math.PI * 7)); return [...tint([112, 98, 80], 0.45 + r * 0.5 + n * 0.25), r] as never; }, 3, [1.2, 2.4]);
  },
  /** Vertical boards with weathering. */
  boards() {
    return fill(256, 256, (u, w) => { const p = (u * 8) % 1, id = hash2(Math.floor(u * 8), 3, 4), g = fbm(u * 60 + id * 9, w * 3, 4, 3), k = (0.74 + id * 0.2 + (g - 0.5) * 0.3) * (p < 0.06 ? 0.45 : 1) * (0.86 + 0.14 * smooth(0, 0.2, w)); return [...tint([206, 190, 166], k), p < 0.06 ? 0 : 0.7] as never; }, 1.4, [1.1, 1.8]);
  },
  /** One 1.13 x 2.28 m mono PERC module: 6 x 24 half-cut cells in a silver frame. */
  pv() {
    return fill(256, 512, (u, w) => {
      const X = u * 1134, Y = w * 2278, fr = Math.min(X, 1134 - X, Y, 2278 - Y);
      if (fr < 16) return [176, 180, 184, 1];
      const cx = (X - 26) / 180.3, cy = (Y - 30) / 92.4, fx = cx - Math.floor(cx), fy = cy - Math.floor(cy);
      const mid = Math.abs(Y - 1139) < 9, gap = Math.min(fx, 1 - fx) * 180 < 2.6 || Math.min(fy, 1 - fy) * 92 < 2.2 || mid || fr < 26;
      if (gap) return [150, 156, 166, 0.5];
      const bus = Math.abs(((fx * 10) % 1) - 0.5) < 0.035, k = 0.9 + 0.2 * hash2(Math.floor(cx), Math.floor(cy), 2);
      return bus ? [78, 88, 108, 0.5] : [15 * k, 22 * k, 40 * k, 0.5];
    }, 0.4, [1.134, 2.278]);
  },
  /** Steel palisade fence: vertical pales on two rails, cut out with alpha. */
  palisade() {
    return fill(256, 256, (u, w) => {
      const p = (u * 6) % 1, y = w * 2.4, pale = p > 0.2 && p < 0.68 && y < 2.28 - Math.abs(p - 0.44) * 0.55, rail = (Math.abs(y - 0.35) < 0.035 || Math.abs(y - 1.95) < 0.035);
      const ridge = Math.abs(p - 0.44) < 0.05 ? 24 : 0, k = 150 + ridge - (p > 0.44 && pale ? 22 : 0);
      return [k, k + 3, k + 4, pale ? 0.8 : 0.3, pale || rail ? 1 : 0];
    }, 1, [0.92, 2.4]);
  },
  /** Large flat panels with dark joints: dome tiles, curtain walling. */
  panels(c: number[], joint = 0.02) {
    return fill(256, 256, (u, w) => { const a = (u * 4) % 1, b = (w * 4) % 1, e = Math.min(a, 1 - a, b, 1 - b), id = hash2(Math.floor(u * 4), Math.floor(w * 4), 8), n = fbm(u * 8, w * 8, 4, 3, 8); const k = (0.9 + id * 0.09 + (n - 0.5) * 0.1) * (e < joint ? 0.62 : 1); return [...tint(c, k), e < joint ? 0 : 0.6] as never; }, 1.2, [8, 8]);
  },
  mesh() {
    return fill(128, 128, (u, w) => { const a = Math.min((u * 4) % 1, 1 - ((u * 4) % 1)), b = Math.min((w * 2) % 1, 1 - ((w * 2) % 1)); const on = a < 0.075 || b < 0.05; return [128, 134, 130, 0.5, on ? 1 : 0]; }, 0.2, [0.2, 0.2]);
  },
  /** Tileable ground detail: R fine grain, G clumps, B blade streaks, A stones/soil. */
  ground() {
    const N = 512, d = new Uint8ClampedArray(N * N * 4), r = rng(11);
    const blades = new Float32Array(N * N);
    for (let i = 0; i < 26000; i++) {
      let x = r() * N, y = r() * N; const a = r() * 6.283, L = 5 + r() * 11, s = 0.35 + r() * 0.65;
      for (let k = 0; k < L; k++) { const j = ((y | 0) % N + N) % N * N + ((x | 0) % N + N) % N; blades[j] = Math.max(blades[j], s * (1 - k / L * 0.5)); x += Math.cos(a + k * 0.05); y += Math.sin(a + k * 0.05); }
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, w = y / N, i = y * N + x;
      d[i * 4] = fbm(u * 64, w * 64, 3, 1, 64) * 255;
      d[i * 4 + 1] = clamp((fbm(u * 7, w * 7, 5, 2, 7) - 0.25) * 2) * 255;
      d[i * 4 + 2] = blades[i] * 255;
      d[i * 4 + 3] = clamp((vnoise(u * 90, w * 90, 5, 90) * 0.6 + vnoise(u * 28, w * 28, 6, 28) * 0.5 - 0.1)) * 255;
    }
    const t = tex(d, N, N, [1, 1], false); t.repeat.set(1, 1); return t;
  },
  /** Tileable sea-surface normals built from a spread of wave trains. */
  water() {
    const N = 512, h = new Float32Array(N * N), r = rng(21);
    const waves: number[][] = [];
    for (let i = 0; i < 64; i++) {
      const k = 2 + Math.floor(Math.pow(r(), 1.7) * 46), a = 0.6 + (r() - 0.5) * 1.9;
      const kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k);
      if (kx || ky) waves.push([kx, ky, r() * 6.283, 1 / Math.pow(Math.hypot(kx, ky), 1.25)]);
    }
    for (const [kx, ky, p, a] of waves) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const s = Math.sin(((kx * x + ky * y) / N) * 6.283185 + p); h[y * N + x] += (1 - Math.abs(s)) * a * 0.7 + s * a * 0.45;
    }
    const n = new Uint8ClampedArray(N * N * 4);
    let mx = -9, mn = 9; for (const q of h) { mx = Math.max(mx, q); mn = Math.min(mn, q); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, dx = (h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]) * 3.2, dy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * 3.2, l = 1 / Math.hypot(dx, dy, 1);
      n[i * 4] = (-dx * l * 0.5 + 0.5) * 255; n[i * 4 + 1] = (-dy * l * 0.5 + 0.5) * 255; n[i * 4 + 2] = (l * 0.5 + 0.5) * 255; n[i * 4 + 3] = ((h[i] - mn) / (mx - mn)) * 255;
    }
    const t = tex(n, N, N, [1, 1], false); t.repeat.set(1, 1); return t;
  },
  /** A spray of leaves on transparent ground. Mip levels keep their coverage. */
  leaves(seed: number, pal: string[], count: number, long: number) {
    const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d')!, r = rng(seed);
    g.lineCap = 'round';
    // Many small sprigs with sky between them — one big rosette would read as
    // a single giant leaf from across a field.
    const sprigs = 30;
    for (let i = 0; i < sprigs; i++) {
      const sx = (0.09 + 0.82 * ((i % 6) + r()) / 6) * N, sy = (0.09 + 0.82 * (Math.floor(i / 6) + r()) / 5) * N, dir = r() * 6.283, L = 34 + r() * 34; if (Math.hypot(sx - N / 2, sy - N / 2) > N * 0.44) continue;
      g.strokeStyle = '#453b2c'; g.lineWidth = 2; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(dir) * L, sy + Math.sin(dir) * L); g.stroke();
      const n = Math.round(count / sprigs);
      for (let j = 0; j < n; j++) {
        const t = r(), a = dir + (r() - 0.5) * 2.6, off = (r() - 0.5) * 30 * (1.1 - t * 0.6), x = sx + Math.cos(dir) * L * t - Math.sin(dir) * off, y = sy + Math.sin(dir) * L * t + Math.cos(dir) * off, s = 6 + r() * 6;
        g.save(); g.translate(x, y); g.rotate(a); const q = new THREE.Color(pal[Math.floor(r() * pal.length)]); q.multiplyScalar(0.72 + (j / n) * 0.5); g.fillStyle = '#' + q.getHexString();
        g.beginPath(); g.moveTo(-s * long, 0); g.quadraticCurveTo(0, -s * 0.66, s * long, 0); g.quadraticCurveTo(0, s * 0.66, -s * long, 0); g.fill(); g.restore();
      }
    }
    // Bleed leaf colour into the transparent area so edges do not go dark.
    const img = g.getImageData(0, 0, N, N), D = img.data; let R = 0, G = 0, B = 0, W = 0;
    for (let i = 0; i < D.length; i += 4) if (D[i + 3] > 200) { R += D[i]; G += D[i + 1]; B += D[i + 2]; W++; }
    for (let i = 0; i < D.length; i += 4) if (D[i + 3] < 8) { D[i] = R / W; D[i + 1] = G / W; D[i + 2] = B / W; }
    const t = new THREE.DataTexture(new Uint8Array(D), N, N, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  },
  galv() {
    return fill(256, 256, (u, w) => { const n = fbm(u * 26, w * 26, 3, 3, 26), b = fbm(u * 4, w * 4, 4, 5, 4); return [...tint([214, 219, 222], 0.72 + n * 0.16 + b * 0.26), n] as never; }, 0.25, [1.6, 1.6]);
  },
  text(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  },
};
