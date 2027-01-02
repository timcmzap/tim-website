/* The parts British homes are made of. Units are metres; a house faces +z with its front wall at z = 0. */
import { id } from './materials.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const V = { sub, add, cross, len, norm, mix, mix3 };

export class Kit {
  constructor(seed = 1) { this.cap = 1 << 20; this.P = new Float32Array(this.cap * 3); this.N = new Float32Array(this.cap * 4); this.n = 0; this.M = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]]; this.s = seed >>> 0; this.lamps = []; this.muted = false; this.marks = []; this.parts = {}; this.q = 1; }
  /* Names what fn draws, so a picture can be made without it: see `hide` in extras.js. */
  part(name, fn) { const a = this.n; fn(); (this.parts[name] ||= []).push([a, this.n]); }
  mark(x, y, w, h, z = -0.05) { if (!this.muted) this.marks.push([this.pt([x, y, z]), this.pt([x + w, y + h, z])]); }
  rnd() { this.s = (this.s + 0x6d2b79f5) | 0; let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  pick(a) { return a[Math.floor(this.rnd() * a.length)]; }
  rr(a, b) { return a + (b - a) * this.rnd(); }
  pt(p) { const M = this.M; return [0, 1, 2].map(i => M[i][0] * p[0] + M[i][1] * p[1] + M[i][2] * p[2] + M[i][3]); }
  dir(p) { const M = this.M; return [0, 1, 2].map(i => M[i][0] * p[0] + M[i][1] * p[1] + M[i][2] * p[2]); }
  /* Work in a moved, turned (about y) or mirrored frame. */
  at(x, y, z, rot, fn, mirror = false) {
    const old = this.M, c = Math.cos(rot), s = Math.sin(rot), m = mirror ? -1 : 1, L = [[c * m, 0, s, x], [0, 1, 0, y], [-s * m, 0, c, z]];
    this.M = old.map(r => [0, 1, 2, 3].map(j => r[0] * L[0][j] + r[1] * L[1][j] + r[2] * L[2][j] + (j === 3 ? r[3] : 0)));
    fn(); this.M = old;
  }
  mat(name) { return this.muted ? id(name === 'glass' || name === 'carGlass' ? 'clayPane' : 'clay') : id(name); }
  grow(k) { if (this.n + k <= this.cap) return; this.cap *= 2; const P = new Float32Array(this.cap * 3), N = new Float32Array(this.cap * 4); P.set(this.P); N.set(this.N); this.P = P; this.N = N; }
  tri(a, b, c, mat, seed, na, nb, nc) {
    this.grow(3); const A = this.pt(a), B = this.pt(b), C = this.pt(c); let f; if (!na) { f = norm(cross(sub(B, A), sub(C, A))); if (!(len(f) > 0.5)) return; }
    const w = this.mat(mat) + Math.min(0.996, Math.max(0.002, seed)); [[A, na], [B, nb], [C, nc]].forEach(([p, n]) => { const q = n ? norm(this.dir(n)) : f, i = this.n++; this.P.set(p, i * 3); this.N.set([q[0], q[1], q[2], w], i * 4); });
  }
  quad(a, b, c, d, mat, seed = this.rnd(), n) { if (n) { this.tri(a, b, c, mat, seed, n[0], n[1], n[2]); this.tri(a, c, d, mat, seed, n[0], n[2], n[3]); } else { this.tri(a, b, c, mat, seed); this.tri(a, c, d, mat, seed); } }
  /* A box with softened edges: real ones catch the light. */
  box(x0, y0, z0, x1, y1, z1, mat, { bev = 0, seed = this.rnd() } = {}) {
    if (x1 < x0) [x0, x1] = [x1, x0]; if (y1 < y0) [y0, y1] = [y1, y0]; if (z1 < z0) [z0, z1] = [z1, z0];
    const b = Math.min(bev, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2), q = (...p) => this.quad(...p, mat, seed);
    const X = [x0, x1], Y = [y0, y1], Z = [z0, z1], I = [x0 + b, x1 - b], J = [y0 + b, y1 - b], K = [z0 + b, z1 - b];
    for (const s of [0, 1]) { q([X[s], J[0], K[0]], [X[s], J[1], K[0]], [X[s], J[1], K[1]], [X[s], J[0], K[1]]); q([I[0], Y[s], K[0]], [I[1], Y[s], K[0]], [I[1], Y[s], K[1]], [I[0], Y[s], K[1]]); q([I[0], J[0], Z[s]], [I[1], J[0], Z[s]], [I[1], J[1], Z[s]], [I[0], J[1], Z[s]]); }
    if (b > 0) for (const s of [0, 1]) for (const t of [0, 1]) {
      q([X[s], J[t], K[0]], [X[s], J[t], K[1]], [I[s], Y[t], K[1]], [I[s], Y[t], K[0]]); q([X[s], J[0], K[t]], [X[s], J[1], K[t]], [I[s], J[1], Z[t]], [I[s], J[0], Z[t]]); q([I[0], Y[s], K[t]], [I[1], Y[s], K[t]], [I[1], J[s], Z[t]], [I[0], J[s], Z[t]]);
      for (const r of [0, 1]) this.tri([X[s], J[t], K[r]], [I[s], Y[t], K[r]], [I[s], J[t], Z[r]], mat, seed);
    }
  }
  /* A turned shape: profile is [radius, height] pairs. */
  lathe(prof, x, y, z, seg, mat, { seed = this.rnd(), a0 = 0, a1 = Math.PI * 2 } = {}) {
    for (let i = 0; i < prof.length - 1; i++) { const [r0, h0] = prof[i], [r1, h1] = prof[i + 1], nl = norm([h1 - h0, r0 - r1, 0]); if (Math.hypot(r1 - r0, h1 - h0) < 1e-6) continue;
      for (let j = 0; j < seg; j++) { const A = mix(a0, a1, j / seg), B = mix(a0, a1, (j + 1) / seg), p = (r, h, a) => [x + r * Math.cos(a), y + h, z + r * Math.sin(a)], n = a => [nl[0] * Math.cos(a), nl[1], nl[0] * Math.sin(a)]; this.quad(p(r0, h0, A), p(r0, h0, B), p(r1, h1, B), p(r1, h1, A), mat, seed, [n(A), n(B), n(B), n(A)]); } }
  }
  tube(pts, r, mat, seg = 8, { seed = this.rnd(), cap = true } = {}) {
    let up = [0.13, 0.98, 0.21]; const R = i => (Array.isArray(r) ? r[i] : r), rings = pts.map((p, i) => { const d = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])); let s = norm(cross(d, up)); if (Math.abs(d[1]) > 0.93 && i === 0) s = norm(cross(d, [0.98, 0.1, 0.17])); const u = cross(s, d); up = u; return Array.from({ length: seg }, (_, j) => { const a = (j / seg) * 6.2831853, n = add([0, 0, 0], add(s.map(q => q * Math.cos(a)), u, Math.sin(a))); return [add(p, n, R(i)), n]; }); });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg, A = rings[i][j], B = rings[i][k], C = rings[i + 1][k], D = rings[i + 1][j]; this.quad(A[0], B[0], C[0], D[0], mat, seed, [A[1], B[1], C[1], D[1]]); }
    if (cap) for (const [i, p] of [[0, pts[0]], [pts.length - 1, pts[pts.length - 1]]]) for (let j = 0; j < seg; j++) this.tri(p, rings[i][j][0], rings[i][(j + 1) % seg][0], mat, seed);
  }
  /* A moulding: a [y, z] outline run along x. */
  mould(prof, x0, x1, mat, seed = this.rnd(), closed = true) { const n = prof.length; for (let i = 0; i < (closed ? n : n - 1); i++) { const a = prof[i], b = prof[(i + 1) % n]; this.quad([x0, a[0], a[1]], [x1, a[0], a[1]], [x1, b[0], b[1]], [x0, b[0], b[1]], mat, seed); } if (closed) for (const x of [x0, x1]) for (let i = 1; i < n - 1; i++) this.tri([x, ...prof[0]], [x, ...prof[i]], [x, ...prof[i + 1]], mat, seed); }

  /* ---------- Walls ---------- */
  /* A wall on z = 0 with openings cut right through, and plaster on the inside. */
  wall(x0, x1, y0, y1, mat, holes = [], { z = 0, thick = 0.28, reveal = mat, inner = true, rev = 1 } = {}) {
    const xs = [...new Set([x0, x1, ...holes.flatMap(h => [h.x, h.x + h.w])])].filter(v => v >= x0 && v <= x1).sort((a, b) => a - b), ys = [...new Set([y0, y1, ...holes.flatMap(h => [h.y, h.y + h.h])])].filter(v => v >= y0 && v <= y1).sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) { const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2; if (holes.some(h => cx > h.x && cx < h.x + h.w && cy > h.y && cy < h.y + h.h)) continue; for (const [zz, m] of inner ? [[z, mat], [z - thick, 'ceiling']] : [[z, mat]]) this.quad([xs[i], ys[j], zz], [xs[i + 1], ys[j], zz], [xs[i + 1], ys[j + 1], zz], [xs[i], ys[j + 1], zz], m, 0.5); }
    if (rev) for (const h of holes) { const a = h.x, b = h.x + h.w, c = h.y, d = h.y + h.h, k = z - thick; for (const X of [a, b]) this.quad([X, c, z], [X, d, z], [X, d, k], [X, c, k], reveal, 0.5); for (const Y of [c, d]) this.quad([a, Y, z], [b, Y, z], [b, Y, k], [a, Y, k], reveal, 0.5); }
  }
  gable(x0, x1, y, apexX, apexY, mat, z = 0) { this.tri([x0, y, z], [x1, y, z], [apexX, apexY, z], mat, 0.5); this.tri([x0, y, z - 0.28], [x1, y, z - 0.28], [apexX, apexY, z - 0.28], 'ceiling', 0.5); }

  /* ---------- Windows ---------- */
  /* The room you glimpse behind the glass. */
  room(x, y, w, h, { lit = false, deep = 3.2, side = 0.3, below = 0.85, curtain = 'open', wall, cloth, z = -0.28, busy = true, slim = false } = {}) {
    if (this.muted) return;
    const a = x - side, b = x + w + side, c = y - below, d = y + h + 0.3, k = z - deep, m = wall || this.pick(['wallCream', 'wallCream', 'wallBlue', 'wallGreen', 'wallTerra']);
    this.quad([a, c, k], [b, c, k], [b, d, k], [a, d, k], m, 0.5); for (const X of [a, b]) this.quad([X, c, z], [X, d, z], [X, d, k], [X, c, k], m, 0.5); this.quad([a, c, z], [b, c, z], [b, c, k], [a, c, k], 'floor', 0.5); this.quad([a, d, z], [b, d, z], [b, d, k], [a, d, k], 'ceiling', 0.5);
    const cx = (a + b) / 2 + this.rr(-0.15, 0.15) * w;
    if (lit) { const cy = d - 0.62, cz = z - deep * 0.45; this.tube([[cx, d, cz], [cx, cy + 0.2, cz]], 0.006, 'black', 5); this.lathe([[0.03, 0.2], [0.1, 0.19], [0.19, 0], [0.18, 0]], cx, cy, cz, 16, 'shade'); this.lathe([[0, 0], [0.12, 0]], cx, cy + 0.03, cz, 10, 'bulb'); this.lamps.push({ p: this.pt([cx, cy - 0.16, cz]), r: 0.09, c: [1.55, 0.93, 0.43], omni: true }); }
    if (busy) { const f = c + (below > 0.5 ? 0 : 0), pw = this.rr(0.35, 0.7), px = mix(a + 0.2, b - pw - 0.2, this.rnd()), py = f + 1.35; this.box(px, py, k, px + pw, py + pw * 0.75, k + 0.03, 'black'); this.box(px + 0.03, py + 0.03, k + 0.03, px + pw - 0.03, py + pw * 0.75 - 0.03, k + 0.034, this.pick(['art1', 'art2', 'art3']));
      if (this.rnd() < 0.6) { const s = this.pick(['sofa', 'sofaWarm']); this.box(a + 0.15, f, k + 0.1, b - 0.2, f + 0.45, k + 0.9, s, { bev: 0.06 }); this.box(a + 0.15, f + 0.4, k + 0.05, b - 0.2, f + 0.85, k + 0.3, s, { bev: 0.08 }); } else this.box(b - 0.75, f, k + 0.05, b - 0.05, f + 1.9, k + 0.4, 'oak'); }
    const cl = cloth || this.pick(['curtCream', 'curtBlue', 'curtRust', 'curtSage', 'curtGrey']), zc = z - 0.05;
    const drape = (x0, x1) => { const n = Math.max(10, Math.round((x1 - x0) / 0.022)), fold = this.rr(0.075, 0.1), ph = this.rnd() * 6, f = t => { const X = mix(x0, x1, t); return [X, zc - 0.035 + 0.03 * Math.sin((X / fold) * 6.283 + ph) + 0.008 * Math.sin((X / fold) * 2.9 + ph)]; }; for (let i = 0; i < n; i++) { const p = f(i / n), q = f((i + 1) / n), g = t => { const e = 0.5 / n, A = f(t - e), B = f(t + e); return norm([-(B[1] - A[1]), 0, B[0] - A[0]]); }, n0 = g(i / n), n1 = g((i + 1) / n), top = y + h + 0.06, bot = below > 0.6 ? y - 0.12 : y - below; this.quad([p[0], bot, p[1]], [q[0], bot, q[1]], [q[0], top, q[1]], [p[0], top, p[1]], cl, 0.5, [n0, n1, n1, n0]); } };
    if (curtain === 'open') { const cw = w * this.rr(0.12, 0.2) + 0.05; drape(x - 0.08, x + cw); drape(x + w - cw, x + w + 0.08); }
    else if (curtain === 'closed') { drape(x - 0.08, x + w * 0.505); drape(x + w * 0.495, x + w + 0.08); }
    else if (curtain === 'half') { drape(x - 0.08, x + w * this.rr(0.3, 0.42)); drape(x + w * this.rr(0.6, 0.74), x + w + 0.08); }
    else if (curtain === 'blind') { const q = y + h * this.rr(0.45, 0.8); this.quad([x - 0.03, q, zc], [x + w + 0.03, q, zc], [x + w + 0.03, y + h + 0.05, zc], [x - 0.03, y + h + 0.05, zc], this.pick(['curtCream', 'curtGrey']), 0.5); this.box(x - 0.03, q - 0.012, zc - 0.01, x + w + 0.03, q + 0.012, zc + 0.01, 'white'); }
    else if (curtain === 'shutter') { const n = Math.floor(h / 0.055); for (const [p, q] of [[x + 0.02, x + w / 2 - 0.01], [x + w / 2 + 0.01, x + w - 0.02]]) { for (const X of [p, q - 0.045]) this.box(X, y, zc - 0.02, X + 0.045, y + h, zc + 0.01, 'white'); for (let i = 0; i < n; i++) { const Y = y + 0.05 + (i * (h - 0.1)) / n; this.quad([p + 0.045, Y, zc + 0.012], [q - 0.045, Y, zc + 0.012], [q - 0.045, Y + 0.038, zc - 0.022], [p + 0.045, Y + 0.038, zc - 0.022], 'white', 0.5); } } }
    if (this.rnd() < 0.3 && curtain === 'open') { const X = x + w * this.rr(0.35, 0.65); this.lathe([[0.05, 0], [0.065, 0.11], [0.055, 0.11]], X, y + 0.01, zc + 0.07, 12, 'terracotta'); for (let i = 0; i < 26; i++) this.leaf([X + this.rr(-0.1, 0.1), y + 0.14 + this.rr(0, 0.2), zc + 0.07 + this.rr(-0.04, 0.03)], 0.055, 'leafA'); }
  }
  pane(x0, y0, x1, y1, z) { this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], 'glass'); }
  frame(x0, y0, x1, y1, z0, z1, t, mat, bev = 0.006, bt = t, tt = t) { const o = { bev, seed: 0.5 }; this.box(x0, y0, z0, x0 + t, y1, z1, mat, o); this.box(x1 - t, y0, z0, x1, y1, z1, mat, o); this.box(x0 + t, y0, z0, x1 - t, y0 + bt, z1, mat, o); this.box(x0 + t, y1 - tt, z0, x1 - t, y1, z1, mat, o); }
  bars(x0, y0, x1, y1, z, cols, rows, mat, t = 0.02) { for (let i = 1; i < cols; i++) { const x = mix(x0, x1, i / cols); this.box(x - t / 2, y0, z - 0.012, x + t / 2, y1, z + 0.014, mat, { bev: 0.005, seed: 0.5 }); } for (let i = 1; i < rows; i++) { const y = mix(y0, y1, i / rows); this.box(x0, y - t / 2, z - 0.012, x1, y + t / 2, z + 0.013, mat, { bev: 0.005, seed: 0.5 }); } }
  sash(x, y, w, h, { mat = 'white', top = [1, 1], bot = [1, 1], split = 0.5, z = -0.1 } = {}) {
    const f = 0.05, s = 0.046, ym = y + h * split; this.frame(x, y, x + w, y + h, z - 0.12, z, f, mat, 0.006, 0.045);
    const X0 = x + f - 0.004, X1 = x + w - f + 0.004, Y0 = y + 0.04, Y1 = y + h - f + 0.004, zt = z - 0.02, zb = z - 0.066;
    this.frame(X0, ym - 0.02, X1, Y1, zt - 0.04, zt, s, mat, 0.007, 0.036); this.pane(X0 + s, ym + 0.014, X1 - s, Y1 - s, zt - 0.02); this.bars(X0 + s, ym + 0.014, X1 - s, Y1 - s, zt - 0.02, top[0], top[1], mat);
    this.frame(X0, Y0, X1, ym + 0.018, zb - 0.04, zb, s, mat, 0.007, 0.075, 0.036); this.pane(X0 + s, Y0 + 0.073, X1 - s, ym - 0.016, zb - 0.02); this.bars(X0 + s, Y0 + 0.073, X1 - s, ym - 0.016, zb - 0.02, bot[0], bot[1], mat);
    for (const X of [X0, X1 - s]) this.box(X + 0.004, ym - 0.075, zt - 0.036, X + s - 0.004, ym - 0.018, zt - 0.004, mat, { bev: 0.012 }); this.box(mix(X0, X1, 0.5) - 0.03, ym + 0.012, zb - 0.03, mix(X0, X1, 0.5) + 0.03, ym + 0.03, zb, 'brass', { bev: 0.004 });
  }
  /* Casements: lights is a list of [width share, 'fix' | 'open' | 'top'] */
  casement(x, y, w, h, { mat = 'upvc', lights = [1, 1], topH = 0, z = -0.07, bars = null, leaded = false } = {}) {
    const f = 0.055, tot = lights.reduce((a, b) => a + Math.abs(b), 0); this.frame(x, y, x + w, y + h, z - 0.07, z, f, mat, 0.009); let cx = x + f - 0.004; const W = w - 2 * f + 0.008, yt = topH ? y + h * (1 - topH) : 0;
    lights.forEach((s, i) => { const a = cx, b = cx + (W * Math.abs(s)) / tot; cx = b; if (i) this.box(a - 0.032, y + f, z - 0.07, a + 0.032, y + h - f, z, mat, { bev: 0.009, seed: 0.5 }); const open = s > 0, L = a + (i ? 0.026 : 0), R = b - (i < lights.length - 1 ? 0.026 : 0), top = y + h - f + 0.004, bot = y + f - 0.004;
      const leaf = (y0, y1, o) => { const t = o ? 0.05 : 0.018, zz = o ? z + 0.014 : z - 0.012; this.frame(L, y0, R, y1, zz - 0.055, zz, t, mat, 0.01); const g = zz - 0.03; this.pane(L + t, y0 + t, R - t, y1 - t, g); if (bars) this.bars(L + t, y0 + t, R - t, y1 - t, g, bars[0], bars[1], mat, 0.022); if (leaded) { const n = Math.max(2, Math.round((R - L) / 0.17)), q = Math.max(2, Math.round((y1 - y0) / 0.17)); this.bars(L + t, y0 + t, R - t, y1 - t, g, n, q, 'lead', 0.009); } };
      if (topH) { this.box(L, yt - 0.03, z - 0.07, R, yt + 0.03, z, mat, { bev: 0.009, seed: 0.5 }); leaf(yt + 0.024, top, true); leaf(bot, yt - 0.024, open); } else leaf(bot, top, open); });
  }
  sill(x, y, w, mat = 'stone', { out = 0.07, h = 0.075, ear = 0.05, deep = 0.12 } = {}) { this.mould([[y - h, out], [y - h, -deep], [y + 0.012, -deep], [y - 0.012, out]], x - ear, x + w + ear, mat); this.box(x - ear, y - h - 0.004, out - 0.03, x + w + ear, y - h, out - 0.02, mat); }
  lintel(x, y, w, mat = 'stonePaint', { h = 0.2, ear = 0.12, out = 0.025 } = {}) { this.box(x - ear, y, -0.1, x + w + ear, y + h, out, mat, { bev: 0.012 }); }
  /* A head of upright bricks, slightly splayed. */
  soldier(x, y, w, { h = 0.215, mat = 'brickUnit', out = 0.006, splay = 0.05 } = {}) { const n = Math.round((w + 0.1) / 0.076), a = x - 0.05, W = (w + 0.1) / n; this.box(a - splay, y + 0.002, -0.1, a + w + 0.1 + splay, y + h, -0.004, 'mortar'); for (let i = 0; i < n; i++) { const k = i / n - 0.5 + 0.5 / n, d = k * splay * 2, l = a + i * W + 0.004, r = a + (i + 1) * W - 0.004, s = this.rnd(); this.quad([l, y, out], [r, y, out], [r + d, y + h, out], [l + d, y + h, out], mat, s); this.quad([l, y, out], [r, y, out], [r, y, -0.1], [l, y, -0.1], mat, s); this.quad([l, y, out], [l + d, y + h, out], [l + d, y + h, -0.01], [l, y, -0.01], mat, s); this.quad([r, y, out], [r + d, y + h, out], [r + d, y + h, -0.01], [r, y, -0.01], mat, s); } }
  /* A curved head: voussoirs over a rise. */
  arch(x, y, w, { rise = 0.12, h = 0.22, mat = 'brickUnit', out = 0.008, z = -0.1, fill = 'white' } = {}) {
    const R = (w * w) / (8 * rise) + rise / 2, cx = x + w / 2, cy = y + rise - R, A = Math.asin(w / 2 / R), n = Math.max(7, Math.round((2 * A * (R + h / 2)) / 0.078)), p = (a, r, zz) => [cx + r * Math.sin(a), cy + r * Math.cos(a), zz];
    for (let i = 0; i < n; i++) { const g = 0.0035 / R, a = mix(-A, A, i / n) + g, b = mix(-A, A, (i + 1) / n) - g, s = this.rnd(); this.quad(p(a, R, out), p(b, R, out), p(b, R + h, out), p(a, R + h, out), mat, s); this.quad(p(a, R, out), p(b, R, out), p(b, R, z), p(a, R, z), mat, s); this.quad(p(a, R, out), p(a, R + h, out), p(a, R + h, -0.01), p(a, R, -0.01), mat, s); this.quad(p(b, R, out), p(b, R + h, out), p(b, R + h, -0.01), p(b, R, -0.01), mat, s); }
    for (let i = 0; i < n; i++) { const a = mix(-A, A, i / n), b = mix(-A, A, (i + 1) / n); this.quad(p(a, R, out - 0.004), p(b, R, out - 0.004), p(b, R + h, out - 0.004), p(a, R + h, out - 0.004), 'mortar'); if (fill) this.quad([p(a, 0, 0)[0] + R * Math.sin(a) - (p(a, 0, 0)[0] - cx), y - 0.01, z], [cx + R * Math.sin(b), y - 0.01, z], p(b, R, z), p(a, R, z), fill, 0.5); }
  }

  /* ---------- Doors ---------- */
  door(x, y, w, h, mat, { style = 'vic', fan = 0.42, frame = 'white', z = -0.14, num = true, lit = false, step = 'stone' } = {}) {
    const f = 0.065, dh = fan ? h - fan : h - f, x0 = x + f, x1 = x + w - f, W = x1 - x0, zz = z - 0.03, q = (a, b, c, d, dz, m = mat, bev = 0.01) => this.box(x0 + a * W, y + b * dh, zz - 0.03, x0 + c * W, y + d * dh, zz + dz, m, { bev, seed: 0.5 });
    this.frame(x, y - 0.01, x + w, y + h, z - 0.1, z, f, frame, 0.01, 0.02); if (fan) { this.box(x0, y + dh, z - 0.1, x1, y + dh + 0.05, z, frame, { bev: 0.01 }); this.pane(x0, y + dh + 0.05, x1, y + h - f, z - 0.05); }
    this.box(x0 + 0.003, y + 0.012, zz - 0.045, x1 - 0.003, y + dh - 0.003, zz - 0.012, mat, { seed: 0.5 });
    if (style === 'vic' || style === 'vicGlass') { const st = 0.13, mu = 0.06; q(0.004, 0.006, st, 0.998, 0, mat); q(1 - st, 0.006, 0.996, 0.998, 0, mat); q(st, 0.006, 1 - st, 0.105, 0, mat); q(st, 0.36, 1 - st, 0.47, 0, mat); q(st, 0.93, 1 - st, 0.998, 0, mat); q(0.5 - mu, 0.1, 0.5 + mu, 0.94, 0, mat);
      for (const [a, b] of [[st, 0.5 - mu], [0.5 + mu, 1 - st]]) { q(a + 0.035, 0.125, b - 0.035, 0.34, -0.012, mat, 0.014); if (style === 'vicGlass') this.quad([x0 + a * W, y + 0.47 * dh, zz - 0.008], [x0 + b * W, y + 0.47 * dh, zz - 0.008], [x0 + b * W, y + 0.93 * dh, zz - 0.008], [x0 + a * W, y + 0.93 * dh, zz - 0.008], 'frost', 0.5); else q(a + 0.035, 0.495, b - 0.035, 0.905, -0.012, mat, 0.014); } }
    else if (style === '30s') { const st = 0.12; q(0.004, 0.006, st, 0.998, 0); q(1 - st, 0.006, 0.996, 0.998, 0); q(st, 0.006, 1 - st, 0.1, 0); q(st, 0.6, 1 - st, 0.68, 0); q(st, 0.92, 1 - st, 0.998, 0); for (const a of [0.37, 0.63]) q(a - 0.035, 0.1, a + 0.035, 0.6, 0); for (const [a, b] of [[st, 0.335], [0.405, 0.595], [0.665, 1 - st]]) q(a + 0.025, 0.12, b - 0.025, 0.58, -0.013, mat, 0.012); this.quad([x0 + st * W, y + 0.68 * dh, zz - 0.006], [x0 + (1 - st) * W, y + 0.68 * dh, zz - 0.006], [x0 + (1 - st) * W, y + 0.92 * dh, zz - 0.006], [x0 + st * W, y + 0.92 * dh, zz - 0.006], 'frost', 0.5); for (const a of [0.31, 0.5, 0.69]) this.box(x0 + a * W - 0.006, y + 0.68 * dh, zz - 0.01, x0 + a * W + 0.006, y + 0.92 * dh, zz + 0.002, 'lead'); }
    else if (style === 'modern') { q(0.004, 0.006, 0.996, 0.998, -0.004, mat, 0.004); for (const b of [0.18, 0.36, 0.54, 0.72, 0.9]) this.box(x0 + 0.1 * W, y + b * dh, zz - 0.006, x0 + 0.98 * W, y + b * dh + 0.006, zz - 0.0035, 'black'); this.quad([x0 + 0.62 * W, y + 0.2 * dh, zz - 0.001], [x0 + 0.78 * W, y + 0.2 * dh, zz - 0.001], [x0 + 0.78 * W, y + 0.88 * dh, zz - 0.001], [x0 + 0.62 * W, y + 0.88 * dh, zz - 0.001], 'frost', 0.5); }
    if (!this.muted) { const m = style === 'modern' ? 'steel' : 'brass'; if (style === 'modern') this.tube([[x0 + 0.1, y + dh * 0.32, zz + 0.05], [x0 + 0.1, y + dh * 0.68, zz + 0.05]], 0.013, m, 8); else { this.lathe([[0.0, 0.05], [0.026, 0.045], [0.034, 0.025], [0.02, 0.006], [0.036, 0]], 0, 0, 0, 1, m); this.knob(x0 + W * 0.5, y + dh * 0.415, zz, 0.036, m); this.box(x0 + W * 0.5 - 0.125, y + dh * 0.44, zz, x0 + W * 0.5 + 0.125, y + dh * 0.468, zz + 0.012, m, { bev: 0.005 }); this.lathe([[0.02, 0], [0.02, 0.01]], x0 + W * 0.93, y + dh * 0.62, zz, 10, m); this.tube([[x0 + W * 0.5 - 0.028, y + dh * 0.735, zz + 0.012], [x0 + W * 0.5 - 0.034, y + dh * 0.69, zz + 0.022], [x0 + W * 0.5, y + dh * 0.665, zz + 0.026], [x0 + W * 0.5 + 0.034, y + dh * 0.69, zz + 0.022], [x0 + W * 0.5 + 0.028, y + dh * 0.735, zz + 0.012]], 0.007, m, 6); } }
    if (step) this.box(x - 0.08, y - 0.14, -0.2, x + w + 0.08, y, 0.3, step, { bev: 0.012 });
    if (!this.muted) { const k = z - 0.12; this.room(x + 0.05, y, w - 0.1, h, { lit, below: 0, side: 0.12, curtain: 'none', busy: false, wall: 'wallCream', z: Math.min(k, -0.28) }); }
  }
  knob(x, y, z, r, mat) { const n = 10, m = 6; for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const P = (a, b) => { const t = (a / m) * Math.PI * 0.62, f = (b / n) * 6.2832; return [Math.sin(t) * Math.cos(f), Math.sin(t) * Math.sin(f), Math.cos(t)]; }, q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; this.quad(...q.map(s => [x + s[0] * r, y + s[1] * r, z + r * 0.7 + s[2] * r]), mat, 0.5, q); } this.tube([[x, y, z - 0.01], [x, y, z + r]], r * 0.45, mat, 8); }

  /* ---------- Roofs ---------- */
  /* Lay tiles over a slope. o is the left end of the eaves; u runs along it, s runs up it.
   * L(v) and R(v) give the left and right edges at height v up the slope. */
  tiles(o, u, s, H, L, R, { mat = 'slate', w = 0.25, g = 0.2, th = 0.007, over = 0.05, wave = 0, jitter = 1, under = 'felt' } = {}) {
    u = norm(u); s = norm(s); let n = norm(cross(u, s)); if (n[1] < 0) n = n.map(q => -q); const P = (a, v, k) => add(add(add(o, u, a), s, v), n, k);
    this.quad(P(L(0), -over * 0.6, -0.005), P(R(0), -over * 0.6, -0.005), P(R(H), H, -0.005), P(L(H), H, -0.005), under, 0.5);
    if (this.muted && !wave) { th *= 1.2; }
    const rows = Math.ceil((H + over) / g);
    for (let r = 0; r < rows; r++) {
      const v0 = r * g - over, v1 = Math.min(v0 + g + 0.02, H), l0 = L(Math.max(v0, 0)), r0 = R(Math.max(v0, 0)), l1 = L(v1), r1 = R(v1), lo = Math.min(l0, l1), hi = Math.max(r0, r1), off = (r % 2) * w * 0.5;
      for (let a = Math.floor((lo - off) / w) * w + off; a < hi; a += w) {
        const c = v => Math.min(Math.max(v, lo), hi), gap = wave ? 0 : 0.0022, A0 = Math.min(Math.max(a + gap, l0), r0), B0 = Math.min(Math.max(a + w - gap, l0), r0), A1 = Math.min(Math.max(a + gap, l1), r1), B1 = Math.min(Math.max(a + w - gap, l1), r1); if (B0 - A0 < 0.004 && B1 - A1 < 0.004) continue; c(0);
        const sd = this.rnd(), j = jitter * th, k0 = th * 2 + j * this.rr(-0.25, 0.45), tw = j * this.rr(-0.3, 0.3), dv = jitter * this.rr(-0.004, 0.004), k1 = th * 0.55;
        if (wave) { const m = 8, f = t => { const q = ((a + t * w - 0) / w) % 1, z = Math.max(0, Math.sin((t) * Math.PI * 2 * wave.n)) ** wave.p; return z * wave.h; }; let prev = null; for (let i = 0; i <= m; i++) { const t = i / m, x0 = mix(a, a + w, t), X0 = Math.min(Math.max(x0, l0), r0), X1 = Math.min(Math.max(x0, l1), r1), z = f(t), d = (f(Math.min(1, t + 0.02)) - f(Math.max(0, t - 0.02))) / (0.04 * w), nn = norm(add(n, u, -d)), cur = [P(X0, v0 + dv, k0 + z), P(X1, v1, k1 + z), nn, P(X0, v0 + dv, k0 + z - th - 0.004)]; if (prev) { this.quad(prev[0], cur[0], cur[1], prev[1], mat, sd, [prev[2], cur[2], cur[2], prev[2]]); this.quad(prev[0], cur[0], cur[3], prev[3], mat, sd); } prev = cur; } }
        else { const a0 = P(A0, v0 + dv, k0 + tw), b0 = P(B0, v0 + dv, k0 - tw), a1 = P(A1, v1, k1), b1 = P(B1, v1, k1), e = n.map(q => -q * th); this.quad(a0, b0, b1, a1, mat, sd); this.quad(a0, b0, add(b0, e), add(a0, e), mat, sd); this.quad(a0, a1, add(a1, e), add(a0, e), mat, sd); this.quad(b0, b1, add(b1, e), add(b0, e), mat, sd); }
      }
    }
  }
  /* Half-round ridge or hip tiles, each lapping the last, bedded on mortar. */
  ridge(a, b, { r = 0.11, l = 0.3, mat = 'ridgeRed', bed = 'mortar', flat = 0.75 } = {}) {
    const d = norm(sub(b, a)), sd = norm(cross(d, [0, 1, 0])), up = norm(cross(sd, d)), L = len(sub(b, a)), n = Math.max(1, Math.round(L / l)), seg = 9; this.tube([add(a, up, -0.065), add(b, up, -0.065)], r * 0.84, bed, 8);
    for (let i = 0; i < n; i++) { const s = this.rnd(), j = this.rr(-0.004, 0.004), A = add(add(a, d, (i * L) / n), up, j), B = add(add(a, d, ((i + 1) * L) / n + 0.012), up, j + 0.004); let prev = null; for (let q = 0; q <= seg; q++) { const t = mix(-1.8, 1.8, q / seg), m = add(sd.map(z => z * Math.sin(t)), up, Math.cos(t)), k = add(sd.map(z => z * Math.sin(t) * r), up, Math.cos(t) * r * flat), cur = [add(A, k), add(B, k), m, add(A, k.map(z => z * 0.88)), add(B, k.map(z => z * 0.88))]; if (prev) { this.quad(prev[0], cur[0], cur[1], prev[1], mat, s, [prev[2], cur[2], cur[2], prev[2]]); this.quad(prev[0], cur[0], cur[3], prev[3], mat, s); this.quad(prev[1], cur[1], cur[4], prev[4], mat, s); } prev = cur; } }
  }
  /* Half-round gutter with brackets, along x at height y, standing off to z. */
  gutter(x0, x1, y, z, mat = 'gutter', r = 0.058) { const p = []; for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI; p.push([y + r * Math.sin(a), z + r * Math.cos(a)]); } const q = p.map(([a, b]) => [mix(y, a, 0.9), mix(z, b, 0.9)]).reverse(); for (const [pr, s] of [[p, -1], [q, 1]]) for (let i = 0; i < 10; i++) { const n = c => { const v = norm([0, pr[c][0] - y, pr[c][1] - z]); return v.map(k => k * -s); }; this.quad([x0, ...pr[i]], [x1, ...pr[i]], [x1, ...pr[i + 1]], [x0, ...pr[i + 1]], mat, 0.5, [n(i), n(i), n(i + 1), n(i + 1)]); } this.quad([x0, ...p[0]], [x1, ...p[0]], [x1, ...q[10]], [x0, ...q[10]], mat, 0.5); this.quad([x0, ...p[10]], [x1, ...p[10]], [x1, ...q[0]], [x0, ...q[0]], mat, 0.5); this.tube([[x0, y - 0.003, z + r], [x1, y - 0.003, z + r]], 0.006, mat, 6); for (let x = x0 + 0.3; x < x1; x += 0.9) this.box(x - 0.012, y - r - 0.008, z - r - 0.02, x + 0.012, y + 0.002, z + r + 0.008, mat); }
  /* A downpipe from the gutter, swan-necked back to the wall and clipped to it. */
  downpipe(x, yTop, yBot, zTop, zWall = 0.06, mat = 'black', r = 0.034) { this.tube([[x, yTop, zTop], [x, yTop - 0.1, zTop], [x, yTop - 0.18, zTop - 0.02], [x, yTop - 0.34, zWall + 0.02], [x, yTop - 0.42, zWall], [x, yBot + 0.14, zWall], [x, yBot + 0.05, zWall + 0.02], [x, yBot, zWall + 0.09]], r, mat, 12); for (let y = yTop - 0.6; y > yBot + 0.3; y -= 1.7) { this.lathe([[r, -0.03], [r + 0.009, -0.028], [r + 0.009, 0.028], [r, 0.03]], x, y, zWall, 12, mat); this.box(x - 0.055, y - 0.02, 0, x + 0.055, y + 0.02, 0.022, mat, { bev: 0.004 }); } this.box(x - 0.13, yBot - 0.07, 0, x + 0.13, yBot - 0.03, 0.27, 'concrete', { bev: 0.01 }); }

  /* A brick stack with oversailing courses, a mortar cap and clay pots. */
  chimney(x, y0, y1, z, w, d, { pots = 2, mat = 'brickDark', pot = 'pot', aerial = false } = {}) {
    const c = 0.075, B = (y, h, o) => this.box(x - w / 2 - o, y, z - d / 2 - o, x + w / 2 + o, y + h, z + d / 2 + o, mat); B(y0, y1 - y0 - c * 5, 0); B(y1 - c * 5, c, 0.03); B(y1 - c * 4, c, 0.055); B(y1 - c * 3, c, 0.055); B(y1 - c * 2, c * 2, 0.025);
    const m = 6; for (let i = 0; i < m; i++) { const t = i / m, t2 = (i + 1) / m, f = q => [0.02 - q * 0.13, Math.sin(q * 1.57) * 0.09], [a, h] = f(t), [b, k] = f(t2), Q = (o, yy) => [[x - w / 2 - o, y1 + yy, z - d / 2 - o], [x + w / 2 + o, y1 + yy, z - d / 2 - o], [x + w / 2 + o, y1 + yy, z + d / 2 + o], [x - w / 2 - o, y1 + yy, z + d / 2 + o]], q0 = Q(a, h), q1 = Q(b, k); for (let j = 0; j < 4; j++) this.quad(q0[j], q0[(j + 1) % 4], q1[(j + 1) % 4], q1[j], 'mortar', 0.4); if (i === m - 1) this.quad(...q1, 'mortar', 0.4); }
    for (let i = 0; i < pots; i++) { const along = w >= d, off = (i - (pots - 1) / 2) * 0.31, px = x + (along ? off : 0), pz = z + (along ? 0 : off), h = this.rr(0.42, 0.62), p = this.rnd() < 0.25 && pots > 2 ? 'potBuff' : pot, py = y1 + 0.05; this.lathe([[0.125, 0], [0.128, 0.05], [0.112, 0.08], [0.098, h * 0.72], [0.1, h * 0.8], [0.122, h * 0.84], [0.124, h * 0.9], [0.112, h * 0.93], [0.112, h], [0.09, h], [0.085, h - 0.25], [0, h - 0.26]], px, py, pz, 18, p); }
    if (aerial && !this.muted) { const ax = x + w / 2 + 0.03, h = 1.25; this.tube([[ax, y1 - 0.8, z], [ax, y1 + h, z]], 0.014, 'galv', 6); const by = y1 + h - 0.1; this.tube([[ax - 0.55, by, z + 0.25], [ax + 0.5, by, z - 0.22]], 0.008, 'galv', 6); for (let i = 0; i < 11; i++) { const t = i / 10, bx = mix(ax - 0.55, ax + 0.5, t), bz = mix(z + 0.25, z - 0.22, t), l = 0.17 - 0.06 * t; this.tube([[bx - l * 0.41, by, bz - l * 0.91], [bx + l * 0.41, by, bz + l * 0.91]], 0.0035, 'galv', 4); } for (const yy of [y1 - 0.65, y1 - 0.35]) this.box(x - w / 2 - 0.005, yy, z - d / 2 - 0.005, x + w / 2 + 0.03, yy + 0.02, z + d / 2 + 0.005, 'galv'); }
  }

  /* ---------- Growing things ---------- */
  leaf(p, s, mat, up = 0.3) { const a = this.rr(0, 6.283), t = this.rr(-0.5, 1.2) + up, d = [Math.cos(a) * Math.cos(t), Math.sin(t) * 0.8, Math.sin(a) * Math.cos(t)], q = norm(cross(d, [this.rr(-0.6, 0.6), 1, this.rr(-0.6, 0.6)])), n = norm(cross(q, d)), S = s * this.rr(0.7, 1.25), tip = add(p, d, S), l = add(add(p, d, S * 0.45), q, S * 0.3), r = add(add(p, d, S * 0.45), q, -S * 0.3), m = add(add(p, d, S * 0.5), n, -S * 0.09), sd = this.rnd(); this.tri(p, l, m, mat, sd); this.tri(l, tip, m, mat, sd); this.tri(p, m, r, mat, sd); this.tri(m, tip, r, mat, sd); }
  /* A clipped hedge: a twiggy core with a skin of leaves. */
  hedge(x0, x1, z0, z1, h, { mat = 'leafB', s = 0.052, dens = 3000 } = {}) {
    if (this.muted) return this.box(x0, 0, z0, x1, h, z1, 'clay', { bev: 0.08 });
    this.box(x0 + 0.06, 0, z0 + 0.06, x1 - 0.06, h - 0.07, z1 - 0.06, 'twig'); const w = x1 - x0, d = z1 - z0; dens *= this.q; s /= this.q ** 0.5; const A = [[w * h, 0], [w * d, 1], [d * h, 2], [d * h, 3], [w * h * 0.4, 4]]; for (const [ar, f] of A) for (let i = 0; i < ar * dens; i++) { const a = this.rnd(), b = this.rnd(), k = -this.rnd() * 0.07 + 0.02 * Math.sin(a * w * 5 + b * 7); const p = f === 0 ? [mix(x0, x1, a), b * h, z1 + k] : f === 1 ? [mix(x0, x1, a), h + k, mix(z0, z1, b)] : f === 2 ? [x0 - k, b * h, mix(z0, z1, a)] : f === 3 ? [x1 + k, b * h, mix(z0, z1, a)] : [mix(x0, x1, a), b * h, z0 - k]; this.leaf(p, s, mat); }
  }
  bush(x, y, z, r, h, { mat = 'leafA', s = 0.05, n = 2600, flower = null, fn = 0.12 } = {}) { if (this.muted) return; n *= this.q; s /= this.q ** 0.5; for (let i = 0; i < n; i++) { const a = this.rr(0, 6.283), c = this.rr(-0.25, 1), q = Math.sqrt(1 - Math.min(1, c * c)), k = 0.72 + 0.28 * this.rnd() + 0.1 * Math.sin(a * 3 + c * 5), p = [x + Math.cos(a) * q * r * k, y + h * 0.45 + c * h * 0.55 * k, z + Math.sin(a) * q * r * k]; this.leaf(p, flower && this.rnd() < fn ? s * 0.8 : s, flower && this.rnd() < fn ? flower : mat); } for (let i = 0; i < 5; i++) this.tube([[x, y, z], [x + this.rr(-r, r) * 0.6, y + h * 0.6, z + this.rr(-r, r) * 0.6]], 0.012, 'bark', 5); }
  lawn(x0, x1, z0, z1, { y = 0, dens = 2600, h = 0.05 } = {}) { this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], 'turf', 0.5); if (this.muted) return; const n = (x1 - x0) * (z1 - z0) * dens * this.q ** 2; if (this.q < 1) h *= 1.3; for (let i = 0; i < n; i++) { const x = this.rr(x0, x1), z = this.rr(z0, z1), a = this.rr(0, 6.283), w = this.rr(0.003, 0.0055) / this.q, H = h * this.rr(0.6, 1.4), b = this.rr(0, 0.035), c = Math.cos(a) * w, s = Math.sin(a) * w, sd = this.rnd(), l = [Math.sin(a) * b, H, -Math.cos(a) * b], N = [0, 1, 0]; this.tri([x - c, y, z - s], [x + c, y, z + s], [x + l[0], y + H, z + l[2]], 'blade', sd, N, N, N); } }
  tree(x, z, H, { r = H * 0.3, mat = 'leafA', leaf = 0.085, dens = 1, trunk = 0.13 } = {}) {
    if (this.muted) return; const tips = [], grow = (p, d, l, rad, k) => { const n = 5, pts = [p], rs = [rad]; let q = p, e = d; for (let i = 0; i < n; i++) { e = norm(add(e, [this.rr(-0.14, 0.14), k ? 0.07 : 0.02, this.rr(-0.14, 0.14)])); q = add(q, e, l / n); pts.push(q); rs.push(rad * (1 - 0.42 * ((i + 1) / n))); if (k > 1) tips.push(q); } if (k > 1 && Math.hypot((q[0] - x) / r, (q[1] - H * 0.65) / (H * 0.36), (q[2] - z) / r) > 0.88) return; this.tube(pts, rs, 'bark', k ? 6 : 12); if (k < 4) { const m = k === 0 ? 6 : 3; for (let i = 0; i < m; i++) { const a = (i / m) * 6.283 + this.rnd(), sp = k === 0 ? 0.75 : 0.62, dd = norm(add(e.map(v => v * (1 - sp * 0.45)), [Math.cos(a) * sp, 0.12, Math.sin(a) * sp])); const at = i % 2 && k ? pts[3] : q; grow(at, dd, l * this.rr(0.55, 0.8), rs[n] * 0.72, k + 1); } } };
    grow([x, 0, z], [0, 1, 0], H * 0.34, trunk, 0);
    // leaves gather in clumps through an uneven crown, thicker towards the outside, with gaps you can see sky through
    const cy = H * 0.65, ry = H * 0.36, lob = Array.from({ length: 9 }, () => [this.rr(0, 6.283), this.rr(-0.7, 0.9), this.rr(0.72, 1.12)]), size = (a, c) => { let q = 0.86; for (const [b, d, m] of lob) { const w = Math.exp(-(((Math.cos(a - b) - 1) ** 2) * 2.2 + (c - d) ** 2 * 3)); q += (m - 0.86) * w; } return q; };
    const clump = (p, n, sp) => { for (let i = 0; i < n; i++) this.leaf([p[0] + (this.rnd() + this.rnd() - 1) * sp, p[1] + (this.rnd() + this.rnd() - 1) * sp * 0.75, p[2] + (this.rnd() + this.rnd() - 1) * sp], leaf, mat, 0.1); }, N = Math.round(230 * dens);
    for (let i = 0; i < N; i++) { const a = this.rr(0, 6.283), c = this.rr(-0.95, 1), k = size(a, c) * (0.45 + 0.55 * Math.sqrt(this.rnd())), h = Math.sqrt(1 - c * c) * (c < 0 ? 1 : 0.94); clump([x + Math.cos(a) * h * r * k, cy + c * ry * k, z + Math.sin(a) * h * r * k], 44, r * 0.2); }
    for (const t of tips) if (Math.abs(t[1] - cy) < ry * 1.05 && Math.hypot(t[0] - x, t[2] - z) < r * 1.1) clump(t, Math.round(7 * dens), r * 0.2);
  }
  pot(x, y, z, r, plant = 'leafB', flower = null) { this.lathe([[0, 0.01], [r * 0.7, 0], [r * 0.95, r * 1.5], [r * 1.08, r * 1.5], [r * 1.08, r * 1.8], [r * 0.95, r * 1.8], [r * 0.9, r * 1.65], [0, r * 1.65]], x, y, z, 18, 'terracotta'); this.bush(x, y + r * 1.6, z, r * 1.5, r * 2.8, { mat: plant, n: 500, s: r * 0.32, flower, fn: 0.3 }); }

  /* ---------- Fronts ---------- */
  /* A low garden wall with a coping, along x. */
  lowWall(x0, x1, z, h, { mat = 'brickRed', cope = 'stone', t = 0.215 } = {}) { this.box(x0, 0, z - t / 2, x1, h, z + t / 2, mat, { seed: 0.5 }); this.mould([[h, -t / 2 - 0.035 + z], [h, t / 2 + 0.035 + z], [h + 0.05, t / 2 + 0.035 + z], [h + 0.085, z], [h + 0.05, -t / 2 - 0.035 + z]], x0 - 0.02, x1 + 0.02, cope); }
  pier(x, z, h, { mat = 'brickRed', cope = 'stone', t = 0.33 } = {}) { this.box(x - t / 2, 0, z - t / 2, x + t / 2, h, z + t / 2, mat, { seed: 0.5 }); this.box(x - t / 2 - 0.045, h, z - t / 2 - 0.045, x + t / 2 + 0.045, h + 0.06, z + t / 2 + 0.045, cope, { bev: 0.012 }); const a = t / 2 + 0.01, p = [x, h + 0.16, z], c = [[x - a, h + 0.06, z - a], [x + a, h + 0.06, z - a], [x + a, h + 0.06, z + a], [x - a, h + 0.06, z + a]]; for (let i = 0; i < 4; i++) this.tri(c[i], c[(i + 1) % 4], p, cope, 0.4); }
  railings(x0, x1, z, y, h, { gap = 0.115, mat = 'iron' } = {}) { for (const t of [0.09, 0.86]) this.box(x0, y + h * t, z - 0.016, x1, y + h * t + 0.012, z + 0.016, mat); const n = Math.round((x1 - x0) / gap); for (let i = 0; i <= n; i++) { const x = mix(x0, x1, i / n); this.tube([[x, y, z], [x, y + h * 0.9, z]], 0.0085, mat, 6); this.lathe([[0.0085, 0], [0.019, 0.035], [0.012, 0.06], [0, 0.11]], x, y + h * 0.9, z, 6, mat); } }
  gate(x0, x1, z, h, mat = 'iron') { this.box(x0, 0.06, z - 0.015, x0 + 0.03, h, z + 0.015, mat); this.box(x1 - 0.03, 0.06, z - 0.015, x1, h, z + 0.015, mat); this.railings(x0 + 0.05, x1 - 0.05, z, 0.08, h - 0.12); }
  /* Victorian black and cream path, laid on the diagonal. */
  chequer(x0, x1, z0, z1, y = 0.012) { this.box(x0, y - 0.03, z0, x1, y - 0.002, z1, 'mortar'); if (this.muted) return; const s = 0.105, b = 0.09; for (const X of [x0, x1 - b]) for (let z = z0; z < z1 - 0.05; z += 0.15) this.box(X + 0.002, y - 0.01, z + 0.002, X + b - 0.002, y + 0.003, Math.min(z + 0.148, z1), 'tileRed'); const q = s * Math.SQRT1_2, X0 = x0 + b, X1 = x1 - b; for (let i = Math.floor(X0 / q) - 1; i * q < X1 + q; i++) for (let j = Math.floor(z0 / q) - 1; j * q < z1 + q; j++) { if ((i + j) & 1) continue; const cx = i * q, cz = j * q, r = q - 0.0018; const pts = [[cx - r, cz], [cx, cz - r], [cx + r, cz], [cx, cz + r]].map(([a, c]) => [Math.min(Math.max(a, X0), X1), y, Math.min(Math.max(c, z0), z1)]); this.quad(...pts, (i & 1) ? 'tileBlack' : 'tileCream'); } }
  bin(x, z, mat = 'plasticBlack', rot = 0) { this.at(x, 0, z, rot, () => { const q = (y, w, d, o) => [[-w / 2, y, -d / 2 + o], [w / 2, y, -d / 2 + o], [w / 2, y, d / 2 + o], [-w / 2, y, d / 2 + o]], a = q(0.1, 0.45, 0.46, 0), b = q(0.98, 0.56, 0.62, 0.03); for (let i = 0; i < 4; i++) this.quad(a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i], mat, 0.5); this.box(-0.29, 0.94, -0.28, 0.29, 0.99, 0.36, mat, { bev: 0.012 }); this.box(-0.285, 0.99, -0.3, 0.285, 1.035, 0.37, mat, { bev: 0.02 }); this.tube([[-0.24, 0.99, -0.34], [0.24, 0.99, -0.34]], 0.016, mat, 8); for (const X of [-0.24, 0.24]) this.tube([[X - 0.03, 0.1, -0.22], [X + 0.03, 0.1, -0.22]], 0.1, 'rubber', 14); }); }
  /* Two rows of plain houses over the road. The camera never sees them, but the windows do. */
  across(x0, x1, z) { const old = this.muted; this.muted = false; for (let x = x0; x < x1; x += 7.5) { const h = this.rr(5.4, 6.6), m = this.pick(['ghostWall', 'ghostPale', 'ghostWall']), w = this.rr(6.2, 7.4); this.box(x, 0, z, x + w, h, z + 8, m); this.mould([[h, z - 0.3], [h, z + 8.3], [h + 2.8, z + 4]], x - 0.2, x + w + 0.2, 'ghostRoof'); for (const Y of [0.9, 3.7]) for (const X of [x + 0.7, x + w - 2.1]) this.box(X, Y, z - 0.03, X + 1.4, Y + 1.4, z, 'ghostWin'); if (this.rnd() < 0.5) this.lathe([[0.2, 0], [0.2, 2], [1.8, 2.6], [2.2, 4.2], [1.4, 5.8], [0, 6.4]], x + w, 0, z - 3, 10, 'ghostTree'); } this.muted = old; }
  mesh() { return { pos: this.P.slice(0, this.n * 3), nrm: this.N.slice(0, this.n * 4), lamps: this.lamps }; }
}
