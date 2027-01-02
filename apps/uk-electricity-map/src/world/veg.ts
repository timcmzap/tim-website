/**
 * Trees, hedges and grass.
 *
 * Trees near the camera are real geometry — limbs plus sprays of leaves. The
 * same models are photographed at start-up from the side (colour and surface
 * direction) and every distant tree is a card showing that photograph, lit by
 * the same sun. Tens of thousands of trees then cost almost nothing.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, fbm, clamp } from './rng';
import { v, rod, type V3 } from './gfx';
import { T } from './textures';
import { std, inAir } from './patch';
import type { Mats } from './materials';
import { ground, heights, GRID, reserved, cleared, LATE, PADS, coast, L400, NORTH, NUC, L132, SOLAR } from './plan';
import { inside, EXTENT, type Land } from './land';
import type { Quality } from './world';

type Species = { h: number; r: number; base: number; cards: number; size: number; lobes: number; flat: number; pal: string[]; leaf: [number, number]; conifer?: boolean };
const SPECIES: Species[] = [
  { h: 16, r: 7.4, base: 2.4, cards: 980, size: 1.5, lobes: 13, flat: 0.72, pal: ['#44562a', '#4f6330', '#3b4b22', '#5a6d38'], leaf: [620, 0.95] },        // oak
  { h: 19, r: 5.6, base: 2.8, cards: 900, size: 1.4, lobes: 12, flat: 1.15, pal: ['#4f6433', '#5a703b', '#455829', '#657a44'], leaf: [560, 1.3] },       // ash / lime
  { h: 5.2, r: 2.7, base: 0.5, cards: 260, size: 1.15, lobes: 7, flat: 0.8, pal: ['#435429', '#4e602f', '#384721', '#5b6b37'], leaf: [620, 0.8] },       // hawthorn
  { h: 17, r: 3.6, base: 4.5, cards: 620, size: 1.6, lobes: 11, flat: 1.5, pal: ['#33462c', '#3c5034', '#2b3c26', '#465a3a'], leaf: [900, 2.2], conifer: true }, // pine
];

function model(s: Species, seed: number) {
  const r = rng(seed), wood: THREE.BufferGeometry[] = [], pos: number[] = [], nor: number[] = [], uv: number[] = [], co: number[] = [];
  const cy = s.base + (s.h - s.base) * 0.52, ry = (s.h - s.base) * 0.5, lobes: { c: V3; r: number }[] = [];
  for (let i = 0; i < s.lobes; i++) {
    const t = (i + 0.5) / s.lobes, y = s.conifer ? 1 - 1.75 * t : 0.9 - 1.6 * t, a = i * 2.4 + r() * 0.8;
    const ring = s.conifer ? (0.25 + 0.75 * t) * 0.62 : Math.sqrt(Math.max(0.05, 1 - y * y)) * 0.62;
    lobes.push({ c: v(Math.cos(a) * ring * s.r, cy + y * ry * 0.72, Math.sin(a) * ring * s.r), r: s.r * (s.conifer ? 0.34 + 0.1 * r() : 0.40 + 0.16 * r()) });
  }
  const top = v((r() - 0.5) * 0.8, s.conifer ? s.h * 0.95 : cy, (r() - 0.5) * 0.8), k = s.h / 16;
  wood.push(rod(v(0, -0.5, 0), v(0, s.base * 0.4, 0), 0.52 * k, 9, 0.38 * k), rod(v(0, s.base * 0.4, 0), top, 0.38 * k, 8, 0.14 * k));
  for (const l of lobes) { const st = v(0, s.base * (0.95 + r() * 0.9) + (s.conifer ? l.c.y * 0.5 : 0), 0), m = st.clone().lerp(l.c, 0.55).add(v(0, -0.5 * k, 0)); wood.push(rod(st, m, 0.17 * k, 6, 0.1 * k), rod(m, l.c, 0.1 * k, 5, 0.03 * k)); }
  const cen = v(0, cy, 0), q = new THREE.Quaternion(), X = v(), Y = v(), N = v();
  for (let i = 0; i < s.cards; i++) {
    const l = lobes[i % lobes.length], d = v(r() * 2 - 1, r() * 2 - 0.85, r() * 2 - 1).normalize(), p = l.c.clone().addScaledVector(d.clone().multiply(v(1, s.flat, 1)), l.r * (0.45 + 0.68 * Math.sqrt(r())));
    if (p.y < s.base * 0.75) continue;
    q.setFromEuler(new THREE.Euler(r() * 6.28, r() * 6.28, r() * 6.28)); const z = s.size * (0.72 + r() * 0.55) * 0.5; X.set(z, 0, 0).applyQuaternion(q); Y.set(0, z, 0).applyQuaternion(q);
    const out = p.clone().sub(cen).divide(v(s.r, ry, s.r)), depth = clamp(out.length()); const ao = (0.5 + 0.5 * depth * depth) * (0.72 + 0.28 * clamp((p.y - s.base) / (s.h - s.base) * 1.5)) * (0.95 + r() * 0.1);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      const c = p.clone().addScaledVector(X, a).addScaledVector(Y, b); N.copy(c).sub(l.c).normalize().multiplyScalar(0.45).add(out.clone().normalize().multiplyScalar(0.7)).add(v(0, 0.3, 0)).normalize();
      pos.push(c.x, c.y, c.z); nor.push(N.x, N.y, N.z); uv.push((a + 1) / 2, (b + 1) / 2); co.push(ao, ao, ao);
    }
  }
  const leaf = new THREE.BufferGeometry(); const f = (n: string, a: number[], c: number) => leaf.setAttribute(n, new THREE.Float32BufferAttribute(a, c)); f('position', pos, 3); f('normal', nor, 3); f('uv', uv, 2); f('color', co, 3);
  const w = mergeGeometries(wood, false)!; w.setAttribute('color', new THREE.BufferAttribute(new Float32Array(w.attributes.position.count * 3).fill(0.8), 3));
  return { leaf, wood: w, s };
}

/** A 1.7 m length of hedge: sprays over a box-shaped shell. */
function hedgeModel() {
  const r = rng(303), pos: number[] = [], nor: number[] = [], uv: number[] = [], co: number[] = [], X = v(), Y = v(), q = new THREE.Quaternion();
  for (let i = 0; i < 74; i++) {
    const f = r(), p = v((r() - 0.5) * 1.9, 0, 0), n = v(); if (f < 0.42) { p.y = 1.82 + r() * 0.34; p.z = (r() - 0.5) * 1.5; n.set(0, 1, p.z * 0.5); } else { const s = f < 0.71 ? 1 : -1; p.y = 0.12 + r() * 1.75; p.z = s * (0.78 + r() * 0.26); n.set((r() - 0.5) * 0.6, 0.35, s); }
    n.normalize(); q.setFromEuler(new THREE.Euler(r() * 6.28, r() * 6.28, r() * 6.28)); const z = 0.36 + r() * 0.24; X.set(z, 0, 0).applyQuaternion(q); Y.set(0, z, 0).applyQuaternion(q); const ao = 0.5 + 0.5 * clamp(p.y / 1.9);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const c = p.clone().addScaledVector(X, a).addScaledVector(Y, b); pos.push(c.x, c.y, c.z); nor.push(n.x, n.y, n.z); uv.push((a + 1) / 2, (b + 1) / 2); co.push(ao, ao, ao); }
  }
  const g = new THREE.BufferGeometry(), f = (n: string, a: number[], c: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, c)); f('position', pos, 3); f('normal', nor, 3); f('uv', uv, 2); f('color', co, 3); return g;
}

/** Leaf shading: keep coverage in the distance, let light through the edges. */
const leafMat = (map: THREE.Texture) => std({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.78, envMapIntensity: 0.75 }, 'leaf', (s) => {
  s.fragmentShader = s.fragmentShader
    .replace('#include <alphatest_fragment>', `{ vec2 q = vMapUv * 512.0; float l = max(0.0, 0.5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))))); diffuseColor.a *= 1.0 + l * 0.17; }\n#include <alphatest_fragment>`)
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal); nonPerturbedNormal = normal;')
    .replace('#include <opaque_fragment>', `{ vec3 V = normalize(vViewPosition); vec3 L = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz); float back = pow(max(dot(-V, L), 0.0), 3.0) * 0.35 + 0.10;
      #if NUM_DIR_LIGHTS > 0
        outgoingLight += diffuseColor.rgb * vec3(1.05, 1.1, 0.55) * directionalLights[0].color * back * 0.16;
      #endif
    }\n#include <opaque_fragment>`);
});

type Tree = { x: number; y: number; z: number; s: number; k: number; rot: number };
export class Vegetation {
  group = new THREE.Group();
  trees: Tree[] = [];
  private cells = new Map<number, number[]>();
  private near: { leaf: THREE.InstancedMesh; wood: THREE.InstancedMesh }[] = [];
  private last = v(1e9, 0, 0);
  private lod = { value: 260 };
  hedgeSegs: { a: [number, number]; b: [number, number]; L: number; H: number; W: number }[] = [];
  private bush!: { leaf: THREE.InstancedMesh; wood: THREE.InstancedMesh };
  private models = SPECIES.map((s, i) => model(s, 40 + i * 7));
  private cap: number;

  constructor(private gl: THREE.WebGLRenderer, private land: Land, private m: Mats, private quality: Quality) {
    this.cap = quality === 'high' ? 420 : 90; this.lod.value = quality === 'high' ? 230 : 90;
  }

  private key = (x: number, z: number) => Math.floor((x + 2000) / 120) * 1000 + Math.floor((z + 6000) / 120);
  add(x: number, z: number, k: number, s: number, r: () => number, own = false) { const rot = r() * 6.28; if (!own && cleared(x, z, 5)) return; const i = this.trees.length; this.trees.push({ x, z, y: ground(x, z) - 0.1, k, s, rot }); const c = this.key(x, z), l = this.cells.get(c); if (l) l.push(i); else this.cells.set(c, [i]); }

  plant(keep: (x: number, z: number) => boolean) {
    const r = rng(77), hi = this.quality === 'high';
    const lines = [L400, NORTH, NUC, L132]; const clear = (x: number, z: number, d: number) => !lines.some((l) => l.some((a, i) => { const b = l[i + 1]; if (!b) return false; const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < d; }));
    const ok = (x: number, z: number, m: number) => !reserved(x, z, m) && !this.land.roadSet(x, z) && x - coast(z) > 95 && keep(x, z);
    for (const h of this.land.hedges) {
      const L = Math.hypot(h.b[0] - h.a[0], h.b[1] - h.a[1]), none = r() < 0.14; const dx = (h.b[0] - h.a[0]) / L, dz = (h.b[1] - h.a[1]) / L;
      // Break the line at gateways, roads and sites.
      let s0 = -1; const gate = 20 + r() * (L - 40); const push = (a: number, b: number) => { if (b - a > 5 && !none) this.hedgeSegs.push({ a: [h.a[0] + dx * a, h.a[1] + dz * a], b: [h.a[0] + dx * b, h.a[1] + dz * b], L: b - a, H: 1.55 + r() * 0.95, W: 0.8 + r() * 0.35 }); };
      for (let s = 0; s <= L; s += 4) { const x = h.a[0] + dx * s, z = h.a[1] + dz * s, good = ok(x, z, 6) && Math.abs(s - gate) > 4; if (good && s0 < 0) s0 = s; if ((!good || s + 4 > L) && s0 >= 0) { push(s0, good ? L : s - 3); s0 = -1; } }
      if (!none) for (let s = r() * 60; s < L; s += 18 + Math.pow(r(), 1.6) * 130) { const x = h.a[0] + dx * s, z = h.a[1] + dz * s; if (!ok(x, z, 14)) continue; const low = !clear(x, z, 32); const k = low ? 2 : r() < 0.5 ? 0 : r() < 0.72 ? 1 : 2; this.add(x + (r() - 0.5), z + (r() - 0.5), k, 0.62 + r() * 0.55, r); }
    }
    for (const w of this.land.woods) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of w) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      const st = hi ? 9.5 : 15, con = r() < 0.22; for (let x = x0; x < x1; x += st) for (let z = z0; z < z1; z += st) { const X = x + (r() - 0.5) * st * 0.9, Z = z + (r() - 0.5) * st * 0.9; if (inside(w, X, Z) && ok(X, Z, 20) && clear(X, Z, 46)) this.add(X, Z, con ? 3 : r() < 0.55 ? 0 : 1, 0.75 + r() * 0.45, r); }
    }
    for (const p of this.land.parks) { const n = 1 + Math.floor(r() * 5); for (let i = 0; i < n; i++) { const a = p[Math.floor(r() * p.length)], b = p[Math.floor(r() * p.length)], c = p[Math.floor(r() * p.length)], u = r(), w = r() * (1 - u), x = a[0] * u + b[0] * w + c[0] * (1 - u - w), z = a[1] * u + b[1] * w + c[1] * (1 - u - w); if (ok(x, z, 20) && clear(x, z, 40)) this.add(x, z, r() < 0.7 ? 0 : 1, 0.8 + r() * 0.5, r); } }
    // Screening belts: every real substation is planted round.
    for (const id of ['substation', 'converter', 'ccgt', 'gsp', 'bess', 'nuclear', 'primary', 'bsp']) {
      const p = PADS[id], g = id === 'primary' || id === 'bsp' ? 9 : 26, per: [number, number][] = []; const W = p.w / 2 + g, D = p.d / 2 + g, st = hi ? 6.5 : 11;
      for (let x = -W; x <= W; x += st) per.push([x, -D], [x, D]); for (let z = -D; z <= D; z += st) per.push([-W, z], [W, z]);
      for (const [x, z] of per) for (let row = 0; row < (g > 10 ? 2 : 1); row++) { const X = p.x + x * (1 + row * 0.05) + (r() - 0.5) * 5, Z = p.z + z * (1 + row * 0.05) + (r() - 0.5) * 5; if (r() < 0.24 || (g < 10 && z > 0) || (id === 'nuclear' && x < 0) || (id === 'gsp' && z > 0 && r() < 0.6) || this.land.roadSet(X, Z) || X - coast(Z) < 100 || !clear(X, Z, 30)) continue; this.add(X, Z, r() < 0.5 ? 2 : r() < 0.6 ? 1 : 0, r() * 0.35 + (r() < 0.5 ? 0.9 : 0.5), r); }
    }
    for (let i = 0; i < 260; i++) { const t = i / 260, W = SOLAR.w / 2 + 9, D = SOLAR.d / 2 + 9, q = t * 4, e = q % 1, [x, z] = q < 1 ? [-W + 2 * W * e, -D] : q < 2 ? [W, -D + 2 * D * e] : q < 3 ? [W - 2 * W * e, D] : [-W, D - 2 * D * e]; if (!this.land.roadSet(SOLAR.x + x, SOLAR.z + z)) this.add(SOLAR.x + x + r() * 2, SOLAR.z + z + r() * 2, 2, 0.42 + r() * 0.2, r); }
  }

  /** Thin out the hedges on the later sites, then screen the digester plant with its own planting. */
  private digesterField() {
    const p = PADS.ad, q = rng(4108), out: typeof this.hedgeSegs = [];
    for (const h of this.hedgeSegs) {
      if (!LATE.some((id) => { const q = PADS[id]; return !(Math.min(h.a[0], h.b[0]) > q.x + 200 || Math.max(h.a[0], h.b[0]) < q.x - 200 || Math.min(h.a[1], h.b[1]) > q.z + 150 || Math.max(h.a[1], h.b[1]) < q.z - 150); })) { out.push(h); continue; }
      const n = Math.ceil(h.L / 2), at = (i: number): [number, number] => [h.a[0] + ((h.b[0] - h.a[0]) * i) / n, h.a[1] + ((h.b[1] - h.a[1]) * i) / n]; let s = -1;
      for (let i = 0; i <= n; i++) { const [x, z] = at(i), ok = !cleared(x, z, 4); if (ok && s < 0) s = i; if ((!ok || i === n) && s >= 0) { const e = ok ? i : i - 1; if (e - s > 2) out.push({ ...h, a: at(s), b: at(e), L: ((e - s) * h.L) / n }); s = -1; } }
    }
    this.hedgeSegs = out; const W = p.w / 2 + 9, D = p.d / 2 + 9;
    const edge = (a: [number, number], b: [number, number]) => this.hedgeSegs.push({ a, b, L: Math.hypot(b[0] - a[0], b[1] - a[1]), H: 2, W: 1 }); edge([p.x - W, p.z - D], [p.x + W, p.z - D]); edge([p.x - W, p.z - D], [p.x - W, p.z + D]); edge([p.x - W, p.z + D], [p.x + W, p.z + D]); edge([p.x + W, p.z - D], [p.x + W, 658]); edge([p.x + W, 678], [p.x + W, p.z + D]);
    for (let x = -W; x <= W; x += 11) if (q() < 0.72) this.add(p.x + x + q() * 5, p.z - D - 4 - q() * 5, q() < 0.5 ? 0 : 1, 0.55 + q() * 0.4, q); for (let z = -D; z <= D; z += 12) if (q() < 0.6) this.add(p.x - W - 3 - q() * 4, p.z + z, q() < 0.5 ? 2 : 1, 0.5 + q() * 0.4, q);
  }

  build() {
    this.digesterField();
    const maps = SPECIES.map((s, i) => T.leaves(90 + i, s.pal, s.leaf[0], s.leaf[1])), mats = maps.map(leafMat);
    const mk = (i: number, cap: number) => { const M = this.models[i], leaf = new THREE.InstancedMesh(M.leaf, mats[i], cap), wood = new THREE.InstancedMesh(M.wood, this.m.trunk, cap); for (const x of [leaf, wood]) { x.castShadow = true; x.receiveShadow = x === wood; x.count = 0; x.frustumCulled = false; this.group.add(x); } leaf.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: maps[i], alphaTest: 0.42 }); return { leaf, wood }; };
    this.near = SPECIES.map((_, i) => mk(i, this.cap)); this.bush = mk(2, this.quality === 'high' ? 2600 : 260); this.bush.leaf.geometry = hedgeModel(); this.bush.leaf.receiveShadow = true;
    this.impostors(maps); this.hedges(maps[2]); this.proxies(); this.buildGrass();
  }

  /** Photograph each species, then draw every tree as a lit card. */
  private impostors(maps: THREE.Texture[]) {
    const N = 512, n = SPECIES.length, gl = this.gl, mk = () => new THREE.WebGLRenderTarget(N * n, N, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 0 });
    const rtA = mk(), rtN = mk(), old = gl.getRenderTarget(), cc = new THREE.Color(), ca = gl.getClearAlpha(); gl.getClearColor(cc); const ac = gl.autoClear; gl.autoClear = false;
    const shader = (normal: boolean, map: THREE.Texture | null, bark = false) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: map } }, vertexColors: true,
      vertexShader: 'varying vec2 u; varying vec3 n, c; void main(){ u = uv; n = normalize(normalMatrix * normal); c = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D map; varying vec2 u; varying vec3 n, c; void main(){ ${bark ? 'vec4 t = vec4(0.075, 0.066, 0.052, 1.0);' : 'vec4 t = texture2D(map, u); if (t.a < 0.42) discard;'} gl_FragColor = ${normal ? 'vec4(n * 0.5 + 0.5, 1.0)' : 'vec4(sqrt(t.rgb * c), 1.0)'}; }` });
    for (const [rt, normal] of [[rtA, false], [rtN, true]] as const) {
      gl.setRenderTarget(rt); gl.setClearColor(normal ? '#8080ff' : '#5a6640', 0); gl.clear();
      SPECIES.forEach((s, i) => {
        const M = this.models[i], sc = new THREE.Scene(), h = s.h * 1.06, w = h; sc.add(new THREE.Mesh(M.wood, shader(normal, null, true)), new THREE.Mesh(M.leaf, shader(normal, maps[i])));
        const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h, 0, 0.1, 100); cam.position.set(0, 0, 40); cam.updateMatrixWorld(); rt.viewport.set(i * N, 0, N, N); rt.scissor.set(i * N, 0, N, N); rt.scissorTest = true; gl.setRenderTarget(rt); const tm = gl.toneMapping; gl.toneMapping = THREE.NoToneMapping; gl.render(sc, cam); gl.toneMapping = tm;
      });
    }
    gl.setRenderTarget(old); gl.setClearColor(cc, ca); gl.autoClear = ac;
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(4).fill([0, 0, 1]).flat(), 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    const A = new Float32Array(this.trees.length * 4), K = new Float32Array(this.trees.length * 2);
    this.trees.forEach((t, i) => { A.set([t.x, t.y, t.z, SPECIES[t.k].h * 1.06 * t.s], i * 4); K.set([t.k, 0.82 + 0.36 * ((t.rot * 7.3) % 1)], i * 2); });
    geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('iKind', new THREE.InstancedBufferAttribute(K, 2)); geo.instanceCount = this.trees.length;
    const mat = inAir(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.75 }), (s) => {
      Object.assign(s.uniforms, { tA: { value: rtA.texture }, tN: { value: rtN.texture }, uLod: this.lod, uFrom: { value: this.last } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iPos; attribute vec2 iKind; uniform float uLod; uniform vec3 uFrom; varying vec2 vU; varying float vTone; varying vec3 vR, vUp, vF;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', `vec3 to = cameraPosition - iPos.xyz; float dd = length(to); vec3 R = normalize(vec3(to.z, 0.0, -to.x)); vec3 F = to / dd; vec3 U = normalize(mix(vec3(0.0, 1.0, 0.0), cross(F, R), 0.55));
          float flip = fract(iPos.x * 0.37) > 0.5 ? -1.0 : 1.0; vU = vec2((iKind.x + 0.5 + position.x * 0.996) / ${n}.0, uv.y); vTone = iKind.y; vR = R * flip; vUp = U; vF = normalize(cross(R, U));
          vec3 transformed = iPos.xyz + (R * position.x * flip + U * position.y) * iPos.w * step(uLod, distance(uFrom, iPos.xyz)); // hide a card exactly where the last update planted a real tree`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA, tN; varying vec2 vU; varying float vTone; varying vec3 vR, vUp, vF;')
        .replace('#include <map_fragment>', `vec4 t = texture2D(tA, vU); vec2 q = vU * vec2(${n}.0, 1.0) * 512.0; float l = max(0.0, 0.5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))))); if (t.a * (1.0 + l * 0.16) < 0.45) discard; vec3 cc = t.rgb / max(t.a, 0.2); diffuseColor.rgb = cc * cc * vTone * mix(1.0, 0.9, vTone);`)
        .replace('#include <normal_fragment_maps>', 'vec4 tn = texture2D(tN, vU); vec3 nn = (tn.rgb / max(tn.a, 0.2)) * 2.0 - 1.0; normal = normalize((viewMatrix * vec4(vR * nn.x + vUp * nn.y + abs(vF) * sign(vF) * nn.z, 0.0)).xyz);')
        .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0
          { vec3 V = normalize(vViewPosition); vec3 L = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz); outgoingLight += diffuseColor.rgb * vec3(1.05, 1.1, 0.55) * directionalLights[0].color * (pow(max(dot(-V, L), 0.0), 3.0) * 0.35 + 0.10) * 0.16; }
          #endif
          #include <opaque_fragment>`);
    }, 'imp');
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.name = 'impostors'; this.group.add(mesh);
  }

  /** Hedges: a clipped, lumpy core, dressed with leaf sprays close up. */
  private hedges(map: THREE.Texture) {
    type Buf = { pos: number[]; nor: number[]; uv: number[]; co: number[]; idx: number[] };
    const cells = new Map<string, Buf>(), st = this.quality === 'high' ? 4.5 : 12; const prof: [number, number][] = [[-1, 0], [-1.06, 0.6], [-0.5, 1.0], [0.5, 1.0], [1.06, 0.6], [1, 0]], P = prof.length;
    this.hedgeSegs.forEach((h) => {
      // One mesh per 900 m square, so hedges behind the camera cost nothing.
      const cell = `${Math.floor(h.a[0] / 900)},${Math.floor(h.a[1] / 900)}`; let B = cells.get(cell); if (!B) cells.set(cell, (B = { pos: [], nor: [], uv: [], co: [], idx: [] })); const { pos, nor, uv, co, idx } = B;
      const n = Math.max(1, Math.round(h.L / st)), dx = (h.b[0] - h.a[0]) / h.L, dz = (h.b[1] - h.a[1]) / h.L, H = h.H * 0.94, W = h.W * 0.82, b0 = pos.length / 3;
      for (let i = 0; i <= n; i++) { const s = (i / n) * h.L, x = h.a[0] + dx * s, z = h.a[1] + dz * s, g = ground(x, z), end = Math.min(1, Math.min(i, n - i) * 0.8 + 0.35), a = (0.82 + fbm(x / 5, z / 5, 2, 9) * 0.42) * end;
        prof.forEach(([p, y], k) => { const j = fbm(x * 0.8 + k * 3, z * 0.8 - k * 5, 2, 4) * 0.45 - 0.22, o = p * W + j * (y > 0.05 ? 1 : 0.3); pos.push(x - dz * o, g + y * H * a + j * 0.4 * y - 0.08, z + dx * o); const l = Math.hypot(p, y * 0.9 + 0.1); nor.push(-dz * p / l, (y * 0.9 + 0.1) / l, dx * p / l); uv.push(s / 1.5, (p * W + y * H * Math.sign(p || 1)) / 1.5); const c = 0.42 + y * 0.42; co.push(c, c, c); });
        if (i) for (let k = 0; k < P - 1; k++) { const A = b0 + (i - 1) * P + k, C = A + P; idx.push(A, A + 1, C, A + 1, C + 1, C); } }
    });
    const t = map.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
    const mat = std({ map: t, color: '#e8e8dc', roughness: 0.9, side: THREE.DoubleSide, envMapIntensity: 0.6 }, 'hedge', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 tq = texture2D(map, vMapUv), tr = texture2D(map, vMapUv * 0.61 + 0.33); vec3 hc = mix(tr.rgb * 0.5, tq.rgb, tq.a); diffuseColor.rgb *= hc;'); });
    for (const { pos, nor, uv, co, idx } of cells.values()) { const g = new THREE.BufferGeometry(), f = (n: string, a: number[], c: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, c)); f('position', pos, 3); f('normal', nor, 3); f('uv', uv, 2); f('color', co, 3); g.setIndex(idx); const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'hedges'; this.group.add(mesh); }
  }

  /** Simple solids that cast shadows for trees drawn as cards. */
  private shadow!: THREE.InstancedMesh; private casters = 0;
  private proxies() { const g = new THREE.IcosahedronGeometry(1, 1), m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, fog: false }); this.shadow = new THREE.InstancedMesh(g, m, 9000); this.shadow.castShadow = true; this.shadow.frustumCulled = false; this.shadow.count = 0; this.group.add(this.shadow);
    // They exist only for the shadow map, so the picture itself should not pay for them.
    this.shadow.onBeforeShadow = () => { this.shadow.count = this.casters; }; this.shadow.onAfterShadow = () => { this.shadow.count = 0; }; }

  /** Blades of grass and corn in a patch that follows the camera. */
  private grassU = { uFocus: { value: v() } }; private grass?: THREE.Mesh;
  buildGrass() {
    if (this.quality !== 'high') return; const H = heights(), ht = new THREE.DataTexture(H as Float32Array<ArrayBuffer>, GRID.nx, GRID.nz, THREE.RedFormat, THREE.FloatType); ht.needsUpdate = true;
    const r = rng(8), pos: number[] = [];
    for (let i = 0; i < 7; i++) {
      const a = r() * 6.28, d = r() * 0.16, x = Math.cos(a) * d, z = Math.sin(a) * d, w = 0.006 + r() * 0.005, q = r() * 6.28, lx = (r() - 0.5) * 0.5, lz = (r() - 0.5) * 0.5, k = 0.55 + r() * 0.6, c = Math.cos(q) * w, s = Math.sin(q) * w;
      const P = [[x - c, 0, z - s], [x + c, 0, z + s], [x + lx * 0.35 - c * 0.7, k * 0.6, z + lz * 0.35 - s * 0.7], [x + lx * 0.35 + c * 0.7, k * 0.6, z + lz * 0.35 + s * 0.7], [x + lx, k, z + lz]];
      for (const t of [[0, 1, 2], [2, 1, 3], [2, 3, 4]]) for (const j of t) pos.push(...P[j]);
    }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill([0, 1, 0]).flat(), 3));
    const n = 62000, I = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) I[i] = r(); g.setAttribute('iS', new THREE.InstancedBufferAttribute(I, 3)); g.instanceCount = n;
    const m = inAir(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), (s) => {
      Object.assign(s.uniforms, this.grassU, { tH: { value: ht }, tLand: { value: this.land.map }, tCls: { value: this.land.cls }, uExt: { value: new THREE.Vector4(EXTENT.x0, EXTENT.z0, EXTENT.w, EXTENT.d) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 iS; uniform vec3 uFocus; uniform sampler2D tH, tLand, tCls; uniform vec4 uExt; uniform float uTime; varying vec3 vC;
        float hAt(vec2 p) { vec2 q = (p - uExt.xy) / ${GRID.step}.0; ivec2 i = ivec2(floor(q)); vec2 f = q - floor(q); float a = texelFetch(tH, i, 0).r, b = texelFetch(tH, i + ivec2(1, 0), 0).r, c = texelFetch(tH, i + ivec2(0, 1), 0).r, d = texelFetch(tH, i + ivec2(1, 1), 0).r; return f.x + f.y <= 1.0 ? a + (b - a) * f.x + (c - a) * f.y : d + (c - d) * (1.0 - f.x) + (b - d) * (1.0 - f.y); }`)
        .replace('#include <begin_vertex>', `const float R = 38.0; vec2 c0 = mod(iS.xy * 2.0 * R - uFocus.xz, 2.0 * R) + uFocus.xz - R; vec2 uv0 = (c0 - uExt.xy) / uExt.zw; float cl = floor(texture2D(tCls, uv0).r * 255.0 / 30.0 + 0.5);
          float hgt = cl < 0.5 ? 0.17 : cl < 1.5 ? 0.42 : cl < 2.5 ? 0.0 : cl < 3.5 ? 0.62 : cl < 4.5 ? 0.0 : cl < 5.5 ? 0.13 : cl < 6.5 ? 0.3 : 0.0; float dd = distance(c0, uFocus.xz); float k = smoothstep(R, R * 0.55, dd); hgt *= (0.6 + iS.z * 0.75) * k;
          float cst = 90.0 * sin(c0.y / 1150.0 + 0.4) + 55.0 * sin(c0.y / 430.0 + 1.3) + 18.0 * sin(c0.y / 130.0); hgt *= smoothstep(60.0, 85.0, c0.x - cst);
          vec3 transformed = vec3(position.x * (1.0 + hgt), position.y * hgt, position.z * (1.0 + hgt)); float sw = sin(uTime * 1.7 + c0.x * 0.35 + c0.y * 0.21) * 0.5 + sin(uTime * 3.1 + c0.x * 1.3) * 0.2; transformed.xz += vec2(0.9, 0.4) * sw * position.y * position.y * hgt * 0.28;
          float cr = cos(iS.z * 40.0), sr = sin(iS.z * 40.0); transformed.xz = mat2(cr, sr, -sr, cr) * transformed.xz; transformed += vec3(c0.x, hAt(c0) - 0.01, c0.y); if (hgt < 0.01) transformed = vec3(0.0, -99.0, 0.0);
          vec3 gb = texture2D(tLand, uv0).rgb; vC = gb * mix(0.62, 1.42, position.y) * (0.85 + iS.z * 0.3);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <map_fragment>', 'diffuseColor.rgb = vC;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
    }, 'grass');
    this.grass = new THREE.Mesh(g, m); this.grass.frustumCulled = false; this.grass.receiveShadow = true; this.group.add(this.grass);
  }
  grassAt(cam: THREE.PerspectiveCamera) { if (!this.grass) return; const y = cam.position.y - ground(cam.position.x, cam.position.z); this.grass.visible = y < 26; const d = cam.getWorldDirection(v()); d.y = 0; d.normalize(); this.grassU.uFocus.value.copy(cam.position).addScaledVector(d, 24 + y * 0.6); }

  /** Swap cards for real trees around the camera. Returns true if changed. */
  update(cam: THREE.Vector3, focus: THREE.Vector3): boolean {
    if (cam.distanceTo(this.last) < Math.max(12, cam.y * 0.08)) return false; this.last.copy(cam);
    const n = SPECIES.map(() => 0), R = this.lod.value, M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = v(), sc = v(), up = v(0, 1, 0); let far = 0;
    const each = (c: THREE.Vector3, rad: number, fn: (t: Tree, d: number) => void) => { for (let x = c.x - rad; x <= c.x + rad + 119; x += 120) for (let z = c.z - rad; z <= c.z + rad + 119; z += 120) for (const i of this.cells.get(this.key(x, z)) ?? []) { const t = this.trees[i], d = Math.hypot(t.x - cam.x, t.y - cam.y, t.z - cam.z); fn(t, d); } };
    each(cam, R, (t, d) => { if (d >= R || n[t.k] >= this.cap) return; q.setFromAxisAngle(up, t.rot); M.compose(p.set(t.x, t.y, t.z), q, sc.setScalar(t.s)); this.near[t.k].leaf.setMatrixAt(n[t.k], M); this.near[t.k].wood.setMatrixAt(n[t.k]++, M); });
    this.near.forEach((x, i) => { for (const y of [x.leaf, x.wood]) { y.count = n[i]; y.instanceMatrix.needsUpdate = true; } });
    each(focus, Math.min(1500, cam.distanceTo(focus) * 1.2 + 200), (t, d) => { if (d < R || far >= 9000) return; const s = SPECIES[t.k], y = (s.h + s.base) / 2; M.compose(p.set(t.x, t.y + y * t.s, t.z), q.identity(), sc.set(s.r * 0.86 * t.s, ((s.h - s.base) / 2) * t.s, s.r * 0.86 * t.s)); this.shadow.setMatrixAt(far++, M); });
    this.casters = far; this.shadow.instanceMatrix.needsUpdate = true;
    // Dress nearby hedges with sprays.
    const B = this.bush, cap = B.leaf.instanceMatrix.count, HR = this.quality === 'high' ? 190 : 60; let b = 0;
    for (const h of this.hedgeSegs) { const mx = (h.a[0] + h.b[0]) / 2, mz = (h.a[1] + h.b[1]) / 2; if (Math.hypot(mx - cam.x, mz - cam.z) > HR + h.L / 2) continue; const dx = (h.b[0] - h.a[0]) / h.L, dz = (h.b[1] - h.a[1]) / h.L; for (let s = 0.8; s < h.L && b < cap; s += 1.55) { const x = h.a[0] + dx * s, z = h.a[1] + dz * s; if (Math.hypot(x - cam.x, z - cam.z) > HR) continue; const w = Math.sin(s * 1.31 + mx) * Math.sin(s * 0.37 + mz); q.setFromAxisAngle(up, Math.atan2(-dz, dx) + (Math.floor(s) % 2 ? Math.PI : 0)); M.compose(p.set(x, ground(x, z) - 0.1, z), q, sc.set(1, h.H / 1.95 * (1 + w * 0.13), h.W)); B.leaf.setMatrixAt(b++, M); } }
    B.leaf.count = b; B.leaf.instanceMatrix.needsUpdate = true;
    return true;
  }
}
