/* An electric Porsche Macan: 4.78 m long, 1.94 m wide, 1.62 m tall, 2.89 m between the axles. Nose towards +x.
 * The body is one smooth skin. Glass, lamps and trim are laid a few millimetres over it, so their edges stay clean.
 * It carries no badges. */
import { V } from './kit.js';
const { mix, norm, sub, add, cross } = V, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), st = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
/* A smooth curve through points that never overshoots them. */
const curve = P => { const n = P.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return x => { let i = 0; while (i < n - 2 && P[i + 1][0] < x) i++; const h = P[i + 1][0] - P[i][0], t = clamp((x - P[i][0]) / h), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * P[i + 1][1] + (t3 - t2) * h * m[i + 1]; }; };

const E = 2.39, FRONT = 1.5, REAR = -1.393, HUB = 0.385, TYRE = 0.385, ARCH = 0.432;
const top = curve([[-2.39, 0.74], [-2.375, 0.93], [-2.34, 1.05], [-2.26, 1.135], [-2.15, 1.18], [-2.05, 1.225], [-1.9, 1.315], [-1.74, 1.41], [-1.5, 1.485], [-1.2, 1.55], [-0.8, 1.602], [-0.3, 1.622], [0.1, 1.604], [0.45, 1.492], [0.8, 1.312], [1.08, 1.168], [1.25, 1.132], [1.6, 1.1], [1.95, 1.046], [2.18, 0.98], [2.31, 0.89], [2.39, 0.7]]);
const wide = curve([[-2.39, 0.7], [-2.34, 0.8], [-2.2, 0.885], [-1.95, 0.935], [-1.4, 0.968], [-0.8, 0.945], [0, 0.94], [0.8, 0.945], [1.5, 0.96], [1.85, 0.93], [2.1, 0.86], [2.27, 0.765], [2.35, 0.67], [2.39, 0.55]]);
const low = curve([[-2.39, 0.52], [-2.3, 0.4], [-2.1, 0.31], [-1.7, 0.25], [0, 0.235], [1.8, 0.24], [2.15, 0.265], [2.32, 0.33], [2.39, 0.45]]);
const belt = curve([[-2.39, 0.7], [-2.2, 1.04], [-1.8, 1.125], [-1.0, 1.11], [0.95, 1.045], [1.5, 1.0], [2.1, 0.9], [2.39, 0.62]]);

/* A touch under full size, so it sits on a short drive. */
export function macan(k, paint = 'carPine', size = 0.95) {
  const old = k.M; k.M = old.map(r => [r[0] * size, r[1] * size, r[2] * size, r[3]]);
  /* One slice across the car, from the middle of the floor round to the middle of the roof. Hips over the wheels, waist between them. */
  const ring = u => {
    const T = top(u), w = wide(u), b = low(u), yb = Math.min(belt(u), T - 0.07), cab = st(0.06, 0.45, T - yb), hip = Math.max(bell(u, REAR, 0.62), 0.8 * bell(u, FRONT, 0.55)), tail = st(-0.5, -1.7, u);
    const rw = w * mix(0.86, mix(0.68, 0.6, tail), cab), sh = w * mix(0.965, mix(0.945, 0.9, tail), cab), y = t => mix(b, yb, t);
    let P = [[0, b], [w * 0.84, b], [w * 0.945, b + 0.05], [w * (0.975 + 0.02 * hip), y(0.24)], [w * (0.958 + 0.042 * hip), y(0.5)], [w * (0.985 + 0.018 * hip), y(0.78)], [w * 0.975, y(0.95)], [sh, yb + 0.03 * cab], [mix(sh, rw, 0.55), mix(yb, T, 0.5)], [mix(sh, rw, 0.97), T - 0.1 * cab - 0.03], [rw * 0.8, T - 0.02], [rw * 0.4, T - 0.003], [0, T]];
    for (let q = 0; q < 4; q++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], c = P[i + 1]; Q.push([mix(a[0], c[0], 0.25), mix(a[1], c[1], 0.25)], [mix(a[0], c[0], 0.75), mix(a[1], c[1], 0.75)]); } Q.push(P[P.length - 1]); P = Q; } return P;
  };
  const N = 380, U = Array.from({ length: N + 1 }, (_, i) => { const t = (2 * i) / N - 1; return E * (1.42 * t - 0.42 * t ** 3); }), R = U.map(ring), M = R[0].length, pt = (i, j, s) => [U[i], R[i][j][1], s * R[i][j][0]];
  const nrm = (i, j, s) => { const n = norm(cross(sub(pt(Math.min(N, i + 1), j, 1), pt(Math.max(0, i - 1), j, 1)), sub(pt(i, Math.min(M - 1, j + 1), 1), pt(i, Math.max(0, j - 1), 1)))), q = n[2] < -0.001 && j > 0 && j < M - 1 ? n.map(v => -v) : n; return [q[0], j === M - 1 ? Math.abs(q[1]) : q[1], s * q[2]]; };
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) {
    const u = (U[i] + U[i + 1]) / 2, y = (R[i][j][1] + R[i + 1][j + 1][1]) / 2, x = (R[i][j][0] + R[i + 1][j + 1][0]) / 2;
    if (x > 0.5 && [FRONT, REAR].some(c => Math.hypot(u - c, y - HUB) < ARCH)) continue;
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; k.quad(...q.map(([a, b]) => pt(a, b, s)), y < 0.31 ? 'plasticBlack' : paint, 0.5, q.map(([a, b]) => nrm(a, b, s)));
  }
  for (const i of [0, N]) for (let j = 0; j < M - 1; j++) for (const s of [-1, 1]) k.tri([U[i], 0.6, 0], pt(i, j, s), pt(i, j + 1, s), paint, 0.5);

  /* Reading the skin: how far out it is at a height, how far along, and how high. */
  const cache = new Map(), slice = u => { const q = Math.round(u * 2e4); if (!cache.has(q)) cache.set(q, ring(q / 2e4)); return cache.get(q); };
  const across = (u, y) => { const P = slice(u); for (let i = P.length - 1; i > 0; i--) if (P[i][1] >= y && P[i - 1][1] < y) return mix(P[i - 1][0], P[i][0], (y - P[i - 1][1]) / (P[i][1] - P[i - 1][1])); return -1; };
  const over = (u, x) => { const P = slice(u); for (let i = P.length - 1; i > 0; i--) if (P[i][0] <= x && P[i - 1][0] > x) return mix(P[i][1], P[i - 1][1], (x - P[i][0]) / (P[i - 1][0] - P[i][0])); return top(u); };
  const reach = (e, z, y) => { let a = 1.3, b = E; if (across(e * b, y) >= z) return b; for (let i = 0; i < 24; i++) { const c = (a + b) / 2; if (across(e * c, y) >= z) a = c; else b = c; } return a; };
  /* A sheet laid on the skin. at(a, b) gives a point on the right-hand side; both sides are drawn unless it crosses the middle. */
  const sheet = (at, m, off, out, nx = 40, ny = 10) => {
    const d = 0.012, G = []; for (let i = 0; i <= nx; i++) { G.push([]); for (let j = 0; j <= ny; j++) { const a = i / nx, b = j / ny, n = norm(cross(sub(at(Math.min(1, a + d), b), at(Math.max(0, a - d), b)), sub(at(a, Math.min(1, b + d)), at(a, Math.max(0, b - d))))), q = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? n.map(v => -v) : n; G[i].push([add(at(a, b), q, off), q]); } }
    for (const s of [-1, 1]) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const c = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]], f = v => [v[0], v[1], s * v[2]]; k.quad(...c.map(([p]) => f(p)), m, 0.5, c.map(([, n]) => f(n))); }
  };
  const side = (u0, u1, lo, hi, m, off = 0.003, nx, ny) => sheet((a, b) => { const u = mix(u0, u1, a), y = mix(lo(u), hi(u), b); return [u, y, across(u, y)]; }, m, off, [0, 0.2, 1], nx, ny);
  const end = (e, z0, z1, lo, hi, m, off = 0.003, nx, ny) => sheet((a, b) => { const z = mix(z0, z1, a), y = mix(lo(a), hi(a), b); return [e * reach(e, z, y), y, z]; }, m, off, [e, 0.1, 0.1], nx, ny);
  const lid = (u0, u1, half, m, off = 0.003, nx, ny) => sheet((a, b) => { const x = b * half(a), u = mix(u0(b), u1(b), a); return [u, over(u, x), x]; }, m, off, [0, 1, 0], nx, ny);
  const pill = (a, p = 6) => Math.sqrt(Math.max(0, 1 - Math.abs(2 * a - 1) ** p)), lens = (y, h, rise, p) => [a => y + rise * a - h * pill(a, p), a => y + rise * a + h * pill(a, p)];

  // Side glass: one long tapering shape from the mirror to a point over the rear wheel, with the pillars behind it.
  const roofLine = curve([[-1.8, 1.215], [-1.62, 1.298], [-1.3, 1.388], [-0.9, 1.45], [-0.4, 1.484], [0, 1.482], [0.26, 1.446], [0.55, 1.333], [0.85, 1.19], [1.0, 1.112]]), sill = curve([[-1.8, 1.21], [-1.58, 1.168], [-1.1, 1.146], [0, 1.114], [1.0, 1.082]]);
  side(-1.8, 0.985, u => sill(u) - 0.014, u => roofLine(u) + 0.016, 'black', 0.002, 90, 12); side(-1.735, 0.87, sill, roofLine, 'carGlass', 0.005, 90, 12);
  for (const [c, w] of [[-0.2, 0.036], [-1.13, 0.024]]) side(c - w, c + w, u => sill(u) - 0.004, u => roofLine(u) + 0.004, 'plasticBlack', 0.007, 4, 10);
  // Windscreen, glass roof and rear screen, each bowed like the real ones.
  lid(b => 1.05 - 0.17 * b * b, b => 0.25 - 0.1 * b * b, a => mix(0.72, 0.565, a), 'carGlass', 0.004, 30, 20);
  lid(b => 0.13 - 0.05 * b * b, b => -0.98, a => mix(0.5, 0.47, a), 'carGlass', 0.004, 30, 16);
  lid(b => -1.755 + 0.03 * b * b, b => -2.085 + 0.05 * b * b, a => mix(0.5, 0.57, a), 'carGlass', 0.004, 30, 16);
  lid(b => -1.5, b => -1.765 + 0.03 * b * b, a => 0.54, paint, 0.016, 12, 14); lid(b => -1.755 + 0.03 * b * b, b => -1.775 + 0.03 * b * b, a => 0.54, 'black', 0.012, 4, 14); // the roof spoiler

  // Nose: slim four-point running lights up on the wing, the real headlamps low down in dark housings, and no grille.
  end(1, 0.5, 0.8, ...lens(0.862, 0.036, 0.085, 5), 'black', 0.003, 30, 8); for (let i = 0; i < 4; i++) { const z = 0.545 + i * 0.064; end(1, z, z + 0.046, ...[-1, 1].map(s => a => 0.862 + ((z + 0.046 * a - 0.5) / 0.3) * 0.085 + s * 0.0125 * pill(a, 4)), 'lampLens', 0.007, 8, 4); }
  end(1, 0.53, 0.8, a => 0.55 - 0.04 * a, a => 0.675 + 0.035 * a - 0.03 * (2 * a - 1) ** 6, 'black', 0.003, 26, 10); for (const z of [0.6, 0.69]) end(1, z - 0.033, z + 0.033, ...[-1, 1].map(s => a => 0.618 + s * 0.028 * pill(a, 2)), 'lampLens', 0.007, 12, 5);
  end(1, 0, 0.6, a => 0.355 + 0.012 * a, a => 0.48 - 0.05 * a ** 3, 'plasticBlack', 0.003, 30, 8); end(1, 0.66, 0.79, a => 0.38 + 0.02 * a, a => 0.47 + 0.01 * a, 'plasticBlack', 0.003, 10, 6);
  // Tail: one light bar the whole way across, swelling into the lamps, over a dark lower bumper.
  end(-1, 0, 0.87, a => 0.985 - 0.026 * st(0.55, 0.8, a) + 0.03 * a ** 8, a => 1.022 + 0.03 * st(0.55, 0.8, a) - 0.02 * a ** 8, 'black', 0.003, 50, 6);
  end(-1, 0, 0.855, a => 0.995 - 0.008 * st(0.55, 0.8, a) + 0.016 * a ** 8, a => 1.012 + 0.012 * st(0.55, 0.8, a) - 0.006 * a ** 8, 'tailLens', 0.007, 50, 4);
  end(-1, 0, 0.72, () => 0.4, a => 0.55 - 0.03 * a ** 4, 'plasticBlack', 0.003, 30, 8);

  // Panel gaps and handles.
  const seam = (pts, m = 'black', r = 0.0034) => { for (const s of [-1, 1]) k.tube(pts.map(([x, y, z]) => [x, y, s * z]), r, m, 5); }, run = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), down = (u0, u1, y0, y1) => seam(run(20, t => { const u = mix(u0, u1, t ** 1.5), y = mix(y0, y1, t); return [u, y, across(u, y)]; }));
  down(0.9, 0.95, 1.075, 0.37); down(-0.2, -0.17, 1.115, 0.37); down(-1.24, -0.93, 1.145, 0.5);
  seam(run(24, t => { const u = mix(-0.93, 0.93, t); return [u, 0.395, across(u, 0.395)]; }));
  seam(run(30, t => { const u = mix(1.1, 2.16, t), x = mix(0.77, 0.6, t ** 2); return [u, over(u, x), x]; })); seam(run(16, t => { const x = 0.6 * t, u = 2.16 + 0.05 * (1 - t * t); return [u, over(u, x), x]; })); seam(run(16, t => { const x = 0.66 * t; return [-2.12 + 0.05 * t * t, over(-2.12 + 0.05 * t * t, x), x]; }));
  for (const c of [0.0, -0.98]) side(c - 0.085, c + 0.085, ...[-1, 1].map(s => u => 1.0 + s * 0.013 * pill((u - c + 0.085) / 0.17, 6)), 'black', 0.002, 12, 4), side(c - 0.08, c + 0.08, ...[-1, 1].map(s => u => 1.0 + s * 0.0095 * pill((u - c + 0.08) / 0.16, 6)), paint, 0.006, 12, 4);
  side(-0.9, 0.96, () => 0.3, u => 0.375 - 0.01 * st(0.6, 0.96, u), 'plasticBlack', 0.006, 40, 4);
  for (const [a, b] of [[[1.11, 0.04], [0.87, 0.6]], [[1.11, -0.66], [0.87, -0.1]]]) k.tube(run(12, t => { const u = mix(a[0], b[0], t), z = mix(a[1], b[1], t); return [u, over(u, Math.abs(z)) + 0.014, z]; }), 0.007, 'rubber', 6);

  // Everything under the skin is dark, so nothing shows through the arches.
  k.box(-2.1, 0.24, -0.6, 2.1, 0.85, 0.6, 'plasticBlack');
  for (const s of [-1, 1]) {
    // Mirrors: a rounded shell on a thin arm.
    { const C = [0.71, 1.185, s * 1.0], n = 18, m = 10, P = (i, j) => { const a = (i / n) * Math.PI * 2, b = (j / m) * Math.PI, e = 0.72, f = v => Math.sign(v) * Math.abs(v) ** e, x = f(Math.sin(b) * Math.cos(a)), y = f(Math.cos(b)), z = f(Math.sin(b) * Math.sin(a)); return [C[0] + x * 0.085 - 0.03 * Math.abs(z), C[1] + y * 0.066, C[2] + z * 0.115]; }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(v => P(...v)), nn = c.map(p => norm([(p[0] - C[0]) / 0.0072, (p[1] - C[1]) / 0.0044, (p[2] - C[2]) / 0.0132])); k.quad(...c, c[0][1] + c[2][1] < 2 * C[1] - 0.05 ? 'black' : paint, 0.5, nn); } k.tube([[0.74, 1.09, s * 0.86], [0.72, 1.13, s * 0.95]], 0.016, 'black', 8); }
    for (const c of [FRONT, REAR]) {
      const edge = run(40, t => { const a = mix(-0.28, Math.PI + 0.28, t), u = c + ARCH * Math.cos(a), y = HUB + ARCH * Math.sin(a); return [u, y, s * (Math.max(across(u, Math.max(y, low(u) + 0.03)), 0.6) - 0.008)]; }); k.tube(edge, 0.013, paint, 8);
      for (let i = 0; i < 40; i++) { const a = edge[i], b = edge[i + 1]; k.quad(a, b, [b[0], b[1], s * 0.58], [a[0], a[1], s * 0.58], 'plasticBlack', 0.5); }
      const Z = s * (wide(c) - 0.035), ro = (r, t, z) => [c + r * Math.cos(t), HUB + r * Math.sin(t), z], tau = Math.PI * 2, SG = 56;
      const band = (r, z0, z1, m, r1 = r) => { for (let i = 0; i < SG; i++) { const a = (i / SG) * tau, b = ((i + 1) / SG) * tau, n = t => [Math.cos(t), Math.sin(t), 0]; k.quad(ro(r, a, z0), ro(r, b, z0), ro(r1, b, z1), ro(r1, a, z1), m, 0.5, [n(a), n(b), n(b), n(a)]); } }, disc = (r0, r1, z, m, z1 = z) => { for (let i = 0; i < SG; i++) { const a = (i / SG) * tau, b = ((i + 1) / SG) * tau; k.quad(ro(r0, a, z), ro(r0, b, z), ro(r1, b, z1), ro(r1, a, z1), m, 0.5); } };
      band(TYRE, Z - s * 0.24, Z - s * 0.022, 'rubber'); disc(0.34, TYRE, Z, 'rubber', Z - s * 0.022); disc(0.29, 0.34, Z - s * 0.004, 'rubber', Z); disc(0, 0.29, Z - s * 0.12, 'black');
      disc(0.07, 0.2, Z - s * 0.085, 'alloy'); k.box(c - 0.21, HUB - 0.07, Z - s * 0.075, c - 0.13, HUB + 0.09, Z - s * 0.05, 'black', { bev: 0.01 });
      band(0.276, Z - s * 0.11, Z - s * 0.01, 'alloyDark'); disc(0.272, 0.29, Z - s * 0.006, 'alloy'); disc(0, 0.045, Z - s * 0.02, 'alloyDark'); disc(0.045, 0.066, Z - s * 0.02, 'alloyDark', Z - s * 0.034);
      // Five pairs of blades, bright on the face and dark down the sides.
      for (let i = 0; i < 5; i++) for (const o of [-1, 1]) { const a = (i * tau) / 5 + Math.PI / 2, p = (r, w, z) => { const t = a + o * mix(0.3, 0.2, (r - 0.05) / 0.225) , q = ro(r, t, z); return [q[0] - Math.sin(t) * w, q[1] + Math.cos(t) * w, z]; }, z0 = Z - s * 0.03, z1 = Z - s * 0.008, A = [p(0.05, -0.016, z0), p(0.05, 0.016, z0)], B = [p(0.276, -0.021, z1), p(0.276, 0.021, z1)]; k.quad(A[0], A[1], B[1], B[0], 'alloy', 0.5); for (const e of [0, 1]) k.quad(A[e], B[e], [B[e][0], B[e][1], z1 - s * 0.05], [A[e][0], A[e][1], z0 - s * 0.05], 'alloyDark', 0.5); }
    }
  }
  { const f = reach(1, 0.2, 0.57) + 0.012, r = -reach(-1, 0.2, 0.7) - 0.012; k.box(f - 0.014, 0.51, -0.26, f, 0.62, 0.26, 'line'); k.box(r, 0.64, -0.26, r + 0.014, 0.75, 0.26, 'art3'); }
  k.M = old;
}
