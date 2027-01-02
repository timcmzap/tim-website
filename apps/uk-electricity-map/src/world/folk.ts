/**
 * People. They are Microsoft Rocketbox characters (MIT licence), cut down for
 * the web by tools/people: real faces, cloth and hair on a full skeleton, with
 * recorded movement fitted to each person and hands placed on the keyboard.
 * Nobody here is a real person.
 *
 * Each one is a skinned mesh. Bones are worked out in the person's own space,
 * not the world's: five kilometres from the origin a graphics card can only
 * place a point to half a millimetre, which is enough to make a face shiver.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { indoorMat } from './indoors';
import { rng } from './rng';

export type Act = 'type' | 'mouse' | 'think' | 'talk' | 'stand' | 'tablet' | 'point' | 'walk';
export type Person = { m: THREE.Matrix4; who: string; act: Act };
type Make = ReturnType<typeof indoorMat>;

const FILES = import.meta.glob('../people/**/*.{mesh,act,webp,far}', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const url = (f: string) => FILES['../people/' + f];

/* ---- files: a line of JSON, then plain arrays, each starting on a multiple of four ---- */
type Head = { n: number; lo: number[]; sz: number[]; tris: number; moved: number; groups: [string, number, number][]; bones: [string, number, ...number[]][] };
type Shape = { head: Head; geo: THREE.BufferGeometry; ends: Uint16Array; rest: THREE.Matrix4[] };
type Moves = { fps: number; frames: number; live: number[]; root: Float32Array; still: Int16Array; turn: Int16Array; ao: Uint8Array };
function open(b: ArrayBuffer) { const n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let at = 4 + n; return { head, next: <T,>(A: { new (b: ArrayBuffer, o: number, n: number): T; BYTES_PER_ELEMENT: number }, count: number): T => { const a = new A(b, at, count); at += Math.ceil((count * A.BYTES_PER_ELEMENT) / 4) * 4; return a; } }; }
const once = <T,>(make: (k: string) => Promise<T>) => { const kept = new Map<string, Promise<T>>(); return (k: string) => { let p = kept.get(k); if (!p) kept.set(k, (p = make(k))); return p; }; };
const fetchFile = async (f: string) => { const r = await fetch(url(f)); if (!r.ok) throw new Error(f); return r.arrayBuffer(); };

/**
 * Rounds the outline: every triangle becomes four, with the new corners pushed
 * out to where a smooth surface would be. Done here so it costs no download.
 */
function rounder(h: Head, pos: Float32Array, nor: Int8Array, uv: Float32Array, si: Uint8Array, sw: Uint8Array, idx: Uint16Array, mv: Float32Array[]) {
  const n = h.n, same = new Map<string, number>(), at = new Uint32Array(n), sm = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = `${Math.round(pos[i * 3] * 5000)},${Math.round(pos[i * 3 + 1] * 5000)},${Math.round(pos[i * 3 + 2] * 5000)}`; let j = same.get(k); if (j === undefined) same.set(k, (j = i)); at[i] = j; for (let c = 0; c < 3; c++) sm[j * 3 + c] += nor[i * 3 + c] / 127; }
  for (let i = 0; i < n; i++) { const l = Math.hypot(sm[i * 3], sm[i * 3 + 1], sm[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) sm[i * 3 + c] /= l; }
  const ends: number[] = [], mids = new Map<number, number>(), out = new Uint32Array(idx.length * 4), mid = (a: number, b: number) => { const k = a < b ? a * 65536 + b : b * 65536 + a; let m = mids.get(k); if (m === undefined) { m = n + ends.length / 2; mids.set(k, m); ends.push(a, b); } return m; }; let w = 0;
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2], x = mid(a, b), y = mid(b, c), z = mid(c, a); for (const q of [a, x, z, x, b, y, z, y, c, x, y, z]) out[w++] = q; }
  const E = ends.length / 2, N = n + E, grow = <A extends Float32Array | Int8Array | Uint8Array>(s: A, k: number): A => { const o = new (s.constructor as { new (n: number): A })(N * k); o.set(s as never); return o; }, P = grow(pos, 3), M = grow(nor, 3), U = grow(uv, 2), SI = grow(si, 4), SW = grow(sw, 4), V = mv.map((m) => grow(m, 3));
  for (let e = 0; e < E; e++) {
    const a = ends[e * 2], b = ends[e * 2 + 1], i = n + e, na = at[a] * 3, nb = at[b] * 3; let da = 0, db = 0; for (let c = 0; c < 3; c++) { const d = (pos[b * 3 + c] - pos[a * 3 + c]) / 2; da += d * sm[na + c]; db -= d * sm[nb + c]; }
    let l = 0; for (let c = 0; c < 3; c++) { P[i * 3 + c] = (pos[a * 3 + c] + pos[b * 3 + c]) / 2 - 0.5 * 0.72 * (da * sm[na + c] + db * sm[nb + c]); const q = nor[a * 3 + c] + nor[b * 3 + c]; M[i * 3 + c] = 0; l += q * q; } l = 127 / (Math.sqrt(l) || 1); for (let c = 0; c < 3; c++) M[i * 3 + c] = Math.round((nor[a * 3 + c] + nor[b * 3 + c]) * l); for (const m of V) for (let c = 0; c < 3; c++) m[i * 3 + c] = (m[a * 3 + c] + m[b * 3 + c]) / 2; U[i * 2] = (uv[a * 2] + uv[b * 2]) / 2; U[i * 2 + 1] = (uv[a * 2 + 1] + uv[b * 2 + 1]) / 2;
    const s: [number, number][] = []; for (const v of [a, b]) for (let c = 0; c < 4; c++) { const wt = sw[v * 4 + c]; if (!wt) continue; const f = s.find((q) => q[0] === si[v * 4 + c]); if (f) f[1] += wt; else s.push([si[v * 4 + c], wt]); } s.sort((p, q) => q[1] - p[1]); s.length = Math.min(4, s.length); const tot = s.reduce((p, q) => p + q[1], 0); let left = 255; s.forEach((q, c) => { const v = c === s.length - 1 ? left : Math.round((q[1] / tot) * 255); left -= v; SI[i * 4 + c] = q[0]; SW[i * 4 + c] = v; });
  }
  return { pos: P, nor: M, uv: U, si: SI, sw: SW, idx: out, mv: V, ends: new Uint16Array(ends) };
}

const shape = once(async (key): Promise<Shape> => { const [who, set] = key.split(':');
  const f = open(await fetchFile(who + '.mesh')), head = f.head as Head, n = head.n, q = f.next(Uint16Array, n * 3), nor = f.next(Int8Array, n * 3), uv = f.next(Int16Array, n * 2), si = f.next(Uint8Array, n * 4), sw = f.next(Uint8Array, n * 4), idx = f.next(Uint16Array, head.tris), mi = f.next(Uint16Array, head.moved), md = f.next(Int16Array, head.moved * 6);
  const pos = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) pos[i] = head.lo[i % 3] + (q[i] / 65535) * head.sz[i % 3]; const u = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) u[i] = uv[i] / 16383;
  const shut = new Float32Array(n * 3), say = new Float32Array(n * 3); mi.forEach((v, k) => { for (let c = 0; c < 3; c++) { shut[v * 3 + c] = md[k * 6 + c] * 1e-6; say[v * 3 + c] = md[k * 6 + 3 + c] * 1e-6; } });
  const D = set === 'full' ? rounder(head, pos, nor, u, si, sw, idx, [shut, say]) : { pos, nor, uv: u, si, sw, idx, mv: [shut, say], ends: new Uint16Array(0) }, grow = D.idx.length / idx.length;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(D.pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(D.nor, 3, true)); geo.setAttribute('uv', new THREE.BufferAttribute(D.uv, 2)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(D.si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(D.sw, 4, true)); geo.setIndex(new THREE.BufferAttribute(D.idx, 1));
  geo.morphAttributes.position = D.mv.map((m) => new THREE.BufferAttribute(m, 3)); geo.morphTargetsRelative = true;
  head.groups.forEach(([part, a, c], i) => { geo.addGroup(a * grow, c * grow, i); if (part === 'hair') geo.addGroup(a * grow, c * grow, head.groups.length); }); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.85, 0.1), 1.15);
  return { head, geo, ends: D.ends, rest: head.bones.map((b) => { const v = b.slice(2) as number[]; return new THREE.Matrix4().compose(new THREE.Vector3(v[0], v[1], v[2]), new THREE.Quaternion(v[3], v[4], v[5], v[6]), new THREE.Vector3(1, 1, 1)); }) };
});
const moves = once(async (k): Promise<Moves> => { const [name, n] = k.split(':'), b = await fetchFile(name + '.act'), f = open(b), h = f.head as { fps: number; frames: number; live: number[]; nb: number }; return { ...h, root: f.next(Float32Array, h.frames * 3), still: f.next(Int16Array, h.nb * 4), turn: f.next(Int16Array, h.live.length * 4 * h.frames), ao: f.next(Uint8Array, +n) }; });

let fine = 8; const loader = new THREE.TextureLoader();
const image = once(async (k): Promise<THREE.Texture> => { const [set, name, kind] = k.split(':'), t = await loader.loadAsync(url((set === 'small' ? 'small/' : '') + name + '.webp')); if (kind === 'colour') t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = fine; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });

/* ---- skin, cloth and hair ---- */
const bump = `#include <normal_fragment_maps>`, bumps = `
  #ifdef USE_NORMALMAP_TANGENTSPACE
    vec3 mapN = vec3(texture2D(normalMap, vNormalMapUv).xy * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(0.04, 1.0 - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale; normal = normalize(tbn * mapN);
  #endif`;
/** Shading shared by everyone: surface bumps, how matt each spot is, and the shade cast by their own body, chair and desk. */
const patch = (kind: 'skin' | 'cloth' | 'hair') => (s: THREE.WebGLProgramParametersWithUniforms) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shade; varying float vShade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShade = shade;');
  let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShade;').replace(bump, bumps).replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness;
    #ifdef USE_NORMALMAP
      roughnessFactor = clamp(texture2D(normalMap, vNormalMapUv).b * roughness, 0.05, 1.0);
    #endif`);
  // Light soaks into skin and comes out redder a little way off, so its shadows are warm and soft at the edge.
  if (kind === 'skin') f = f.replace('/*lamp*/', `{ float nl = dot(geometryNormal, il.direction); reflectedLight.directDiffuse += il.color * diffuseColor.rgb * RECIPROCAL_PI * vec3(0.22, 0.075, 0.045) * smoothstep(-0.45, 0.35, nl) * (1.0 - smoothstep(0.1, 0.9, nl)); }`);
  if (kind === 'hair') f = f.replace('/*lamp*/', `{ vec3 hv = normalize(il.direction + geometryViewDir); float nh = dot(geometryNormal, hv); reflectedLight.directSpecular += il.color * diffuseColor.rgb * 0.35 * pow(max(0.0, 1.0 - abs(nh - 0.72)), 14.0); }`);
  f = f.replace('#include <aomap_fragment>', `{ vec3 sh = ${kind === 'skin' ? 'pow(vec3(vShade), vec3(0.72, 1.0, 1.1))' : 'vec3(vShade)'};
    reflectedLight.indirectDiffuse *= sh; reflectedLight.indirectSpecular *= vShade * vShade; reflectedLight.directDiffuse *= mix(vec3(0.28), vec3(1.0), sh); reflectedLight.directSpecular *= smoothstep(0.1, 0.75, vShade); }`);
  if (kind === 'hair') f = f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); nonPerturbedNormal = normal;');
  // Hair this dark would otherwise show mostly grey shine.
  if (kind === 'hair') f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= 0.3; material.specularF90 = 0.15;');
  // Short hair painted on the scalp is not shiny like skin; dark eyes, which are smooth, still are.
  if (kind === 'skin') f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nfloat shiny = mix(0.25, 1.0, max(smoothstep(0.012, 0.05, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), smoothstep(0.42, 0.3, roughnessFactor))); material.specularColor *= shiny; material.specularF90 *= shiny;');
  s.fragmentShader = f;
};

/** The tablet some of them hold, in the holder's space. tools/people/build.mjs puts the hands to match. */
function tablet(mat: Make, face: THREE.Texture) {
  const q = new THREE.Mesh(new RoundedBoxGeometry(0.25, 0.18, 0.009, 3, 0.0044), mat('inTab', { color: '#16191b', roughness: 0.4, vertexColors: false })), s = new THREE.Mesh(new THREE.PlaneGeometry(0.228, 0.158), mat('inTabOn', { color: '#000000', emissive: '#ffffff', vertexColors: false, emissiveIntensity: 0.9, emissiveMap: face })); s.position.z = 0.0052; q.add(s);
  q.position.set(0.0, 1.128, 0.333); q.rotation.set(-2.17, 0, 0); q.rotateZ(Math.PI); return q;
}

/** Set by the scene: gets a new arrival's shaders and pictures onto the graphics card before it is shown, so nothing stutters. */
export const prepare: { run: (o: THREE.Object3D) => Promise<unknown> } = { run: async () => {} };
/** `here` is true once everyone has arrived. */
export type Folk = { group: THREE.Group; here: boolean; update(t: number): void; load(): void; seen?: () => void };
/**
 * Everyone in one room. Nothing is fetched until `load` is called; they appear
 * as they arrive, in the order given, so put whoever matters most first.
 */
export function folk(list: Person[], mat: Make, low: boolean, o: { badge?: THREE.Texture; screen?: () => THREE.Texture } = {}): Folk {
  const group = new THREE.Group(), live: ((t: number) => void)[] = [], set = low ? 'small' : 'full'; let begun = false; if (low) fine = 4;
  const mats = once(async (who): Promise<Record<string, THREE.Material>> => {
    const { head } = await shape(`${who}:${set}`), out: Record<string, THREE.Material> = {}; await Promise.all(head.groups.map(async ([part]) => {
      if (part === 'badge') { out.badge = mat('pBadge', { map: o.badge, roughness: 0.85, vertexColors: false, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, patch('cloth'), 'cloth'); return; }
      const hair = part === 'hair', [map, normalMap] = await Promise.all([image(`${set}:${who}-${part}:colour`), hair ? null : image(`${set}:${who}-${part}-n:data`)]), kind = part === 'head' ? 'skin' : hair ? 'hair' : 'cloth';
      const m = mat(`p-${who}-${part}`, { map, normalMap, roughness: hair ? 0.62 : 1, vertexColors: false, ...(hair ? { alphaTest: 0.7, side: THREE.DoubleSide } : {}) }, patch(kind), kind); out[part] = m;
      // The solid middle of the hair is drawn first, then its soft ends are laid over whatever is behind.
      if (hair) out.wisps = mat(`p-${who}-wisps`, { map, roughness: 0.62, vertexColors: false, alphaTest: 0.03, transparent: true, depthWrite: false, side: THREE.DoubleSide }, patch('hair'), 'hair');
    })); return out;
  });
  const place = async (q: Person, i: number) => {
    const key = `${q.who}:${set}`, [S, M] = await Promise.all([shape(key), mats(q.who)]), A = await moves(`${q.who}-${q.act}:${S.head.n}`), dim = new Uint8Array(S.head.n + S.ends.length / 2); dim.set(A.ao); for (let k = 0; k < S.ends.length; k += 2) dim[S.head.n + k / 2] = (A.ao[S.ends[k]] + A.ao[S.ends[k + 1]]) >> 1; const g = new THREE.BufferGeometry().copy(S.geo); g.setAttribute('shade', new THREE.BufferAttribute(dim, 1, true)); g.boundingSphere = S.geo.boundingSphere;
    const top = new THREE.Object3D(), bones = S.head.bones.map((b) => { const x = new THREE.Bone(); x.name = b[0]; return x; }), parent = S.head.bones.map((b) => b[1]); parent.forEach((p, j) => (p < 0 ? top : bones[p]).add(bones[j]));
    bones.forEach((b, j) => { const m = parent[j] < 0 ? S.rest[j].clone() : S.rest[parent[j]].clone().invert().multiply(S.rest[j]); m.decompose(b.position, b.quaternion, b.scale); b.scale.set(1, 1, 1); b.quaternion.fromArray(A.still, j * 4).normalize(); });
    const mesh = new THREE.SkinnedMesh(g, [...S.head.groups.map(([p]) => M[p]), M.wisps].filter(Boolean)); mesh.name = 'person'; mesh.bindMode = THREE.DetachedBindMode; mesh.bind(new THREE.Skeleton(bones, S.rest.map((m) => m.clone().invert())), new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.morphTargetInfluences = [0, 0]; mesh.boundingSphere = S.geo.boundingSphere!.clone();
    const at = new THREE.Group(); at.applyMatrix4(q.m); at.add(mesh); if (q.act === 'tablet' && o.screen) { const tb = tablet(mat, o.screen()); tb.castShadow = true; at.add(tb); }
    // Eyes turn about axes fixed in the head.
    const head = S.head.bones.findIndex((b) => b[0] === 'Head'), hq = new THREE.Quaternion().setFromRotationMatrix(S.rest[head]).invert(), ax = new THREE.Vector3(0, 1, 0).applyQuaternion(hq), ay = new THREE.Vector3(1, 0, 0).applyQuaternion(hq), eyes = ['LEye', 'REye'].map((n) => S.head.bones.findIndex((b) => b[0] === n)).filter((j) => j >= 0).map((j) => ({ b: bones[j], q: new THREE.Quaternion().setFromRotationMatrix(S.rest[head].clone().invert().multiply(S.rest[j])) }));
    const r = rng(i * 97 + 13), lag = r() * 9, talks = q.act === 'talk' || q.act === 'point', a = new THREE.Quaternion(), b = new THREE.Quaternion(), e = new THREE.Quaternion(), e2 = new THREE.Quaternion(), to = new THREE.Vector3(), rootBone = bones[0], L = A.live.length; let blink = 1 + r() * 3, look = 0, ex = 0, ey = 0, last = -1;
    live.push((t) => {
      if (Math.abs(t - last) < 0.001) return; const first = last < 0; last = t; const f = ((t + lag) * A.fps) % A.frames, i0 = Math.floor(f), i1 = (i0 + 1) % A.frames, k = f - i0;
      if (A.frames > 1 || first) { for (let j = 0; j < L; j++) { a.fromArray(A.turn, (i0 * L + j) * 4); b.fromArray(A.turn, (i1 * L + j) * 4); bones[A.live[j]].quaternion.copy(a.normalize()).slerp(b.normalize(), k); } rootBone.position.fromArray(A.root, i0 * 3).lerp(to.fromArray(A.root, i1 * 3), k); }
      if (t > look || first) { look = t + 0.6 + r() * 2.6; ex = (r() - 0.5) * 0.24; ey = (r() - 0.5) * 0.12 + (talks ? 0 : 0.06); if (r() < 0.3) blink = t; } e.setFromAxisAngle(ax, ex).multiply(e2.setFromAxisAngle(ay, ey)); for (const y of eyes) y.b.quaternion.copy(y.q).premultiply(e);
      if (t > blink + 0.24) blink = t + 1.6 + r() * 4.2; const d = t - blink, I = mesh.morphTargetInfluences!; I[0] = d < 0 ? 0 : d < 0.07 ? d / 0.07 : Math.max(0, 1 - (d - 0.07) / 0.15); I[1] = talks ? Math.max(0, Math.sin(t * 0.7 + lag) + 0.55) * 0.5 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 4.1 + 1)) : 0;
      top.updateMatrixWorld(true);
    });
    live[live.length - 1](0); await prepare.run(at); group.add(at);
  };
  const self: Folk = { group, here: false, update(t) { for (const f of live) f(t); }, load() {
    if (begun) return; begun = true; const wait = [...list.entries()], one = async () => { for (let n = wait.shift(); n; n = wait.shift()) { try { await place(n[1], n[0]); } catch (err) { console.warn('person missing', n[1].who, err); } self.seen?.(); } };
    void Promise.all([one(), one(), one()]).then(() => { self.here = true; self.seen?.(); });
  } };
  return self;
}

/** Everyone seen from across the park, in one mesh: the same people, posed and coloured by tools/people, a few hundred points each. */
export function faraway(list: Person[], mat: THREE.Material, name: string): Folk {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat), group = new THREE.Group(); mesh.name = name; mesh.visible = false; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); let begun = false;
  const self: Folk = { group, here: false, update() {}, load() {
    if (begun) return; begun = true; void fetchFile('crowd.far').then((b) => {
      const f = open(b), all = f.head.list as [string, string, number, number][], n = all.reduce((q, a) => q + a[2], 0), t = all.reduce((q, a) => q + a[3], 0), pos = f.next(Int16Array, n * 3), nor = f.next(Int8Array, n * 3), col = f.next(Uint8Array, n * 3), idx = f.next(Uint16Array, t), find = new Map<string, number[]>(); let a = 0, c = 0; for (const q of all) { find.set(`${q[0]}-${q[1]}`, [a, q[2], c, q[3]]); a += q[2]; c += q[3]; }
      const want = list.map((q) => ({ q, r: find.get(`${q.who}-${q.act}`)! })).filter((w) => w.r), N = want.reduce((q, w) => q + w.r[1], 0), K = want.reduce((q, w) => q + w.r[3], 0), P = new Float32Array(N * 3), M = new Int8Array(N * 3), C = new Float32Array(N * 3), I = new Uint32Array(K), p = new THREE.Vector3(), lin = Float32Array.from({ length: 256 }, (_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r); let at = 0, to = 0;
      for (const { q, r: [v0, vn, i0, ni] } of want) { const e = q.m.elements; for (let i = 0; i < ni; i++) I[to++] = idx[i0 + i] + at; for (let i = v0; i < v0 + vn; i++, at++) { p.fromArray(pos, i * 3).multiplyScalar(0.001).applyMatrix4(q.m).toArray(P, at * 3); const x = nor[i * 3], y = nor[i * 3 + 1], z = nor[i * 3 + 2]; M[at * 3] = e[0] * x + e[8] * z; M[at * 3 + 1] = y; M[at * 3 + 2] = e[2] * x + e[10] * z; for (let j = 0; j < 3; j++) C[at * 3 + j] = lin[col[i * 3 + j]]; } }
      const g = mesh.geometry; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(M, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); mesh.visible = true; self.here = true; self.seen?.();
    }).catch((err) => { console.warn('people missing', err); self.here = true; });
  } };
  return self;
}
