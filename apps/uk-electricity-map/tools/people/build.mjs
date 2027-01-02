/**
 * Turns Microsoft Rocketbox people (MIT) into small files for the map.
 *
 *   node tools/people/build.mjs <rocketbox folder> [id ...]
 *   node tools/people/build.mjs <rocketbox folder> far      (the tiny figures)
 *
 * For each person: one mesh file (.mesh), and for each thing they do a movement
 * file (.act) holding a looping recording fitted to their own body, with hands
 * placed on the keyboard, mouse or tablet, plus how shaded each point is by the
 * rest of the body, the chair and the desk. Images are made by textures.py.
 *
 * Metres, feet on y = 0, facing +z: the same as desk() in office.ts.
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CAST } from './cast.mjs';

globalThis.window = globalThis; globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(_) {} }) }; console.warn = () => {};
const say = console.log; console.log = () => {};
const THREE = await import('three'); const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), M = () => new THREE.Matrix4();
const ROOT = process.argv[2], only = process.argv.slice(3), OUT = resolve(import.meta.dirname, '../../src/people'); mkdirSync(OUT, { recursive: true });
const read = (f) => { const b = readFileSync(f); return new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); };
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const FPS = 15, FACE = /Jaw|Lip|Tongue|Mouth|Masseter|Caninus|Blink|Cheek|Eyebrow|Nose/;

/* ---- recordings ---- */
const clips = new Map();
function clip(name) {
  if (clips.has(name)) return clips.get(name); const o = read(join(ROOT, 'Assets/Animations/all_animations_max_motextr_static', name + '.max.fbx')), a = o.animations[0], tr = {};
  for (const t of a.tracks) { const [b, k] = t.name.split('.'); if (k === 'quaternion' || (k === 'position' && b === 'Bip01')) (tr[b] ??= {})[k] = k === 'position' ? new THREE.VectorKeyframeTrack(t.name, t.times, t.values).createInterpolant() : new THREE.QuaternionKeyframeTrack(t.name, t.times, t.values).createInterpolant(); }
  const c = { dur: a.duration, tr }; clips.set(name, c); return c;
}

/* ---- a person ---- */
function person(c) {
  const name = c.from.split('/')[1], o = read(join(ROOT, 'Assets/Avatars', c.from, 'Export', name + '_facial.fbx')); o.updateMatrixWorld(true);
  const all = []; let mesh; o.traverse((x) => { if (x.isBone) all.push(x); if (x.isSkinnedMesh && !mesh) mesh = x; });
  const sk = mesh.skeleton, bindOf = (b) => { const i = sk.bones.indexOf(b); return i >= 0 ? sk.boneInverses[i].clone().invert() : b.matrixWorld.clone(); };
  const keep = all.filter((b) => !FACE.test(b.name)), cm = M().makeScale(0.01, 0.01, 0.01);
  // Rest pose in metres, each bone relative to its parent.
  const rest = keep.map((b) => { const m = bindOf(b), p = V(), q = Q(), s = V(); m.decompose(p, q, s); return { name: b.name, p: p.multiplyScalar(0.01), q }; }), idx = new Map(keep.map((b, i) => [b.name, i])), up = (b) => { let p = b.parent; while (p && !idx.has(p.name)) p = p.parent; return p ? idx.get(p.name) : -1; }, parent = keep.map(up);
  const inv = rest.map((r) => M().compose(r.p, r.q, V(1, 1, 1)).invert());
  // Points: join identical corners, and move face-only bones onto the head.
  const g = mesh.geometry, A = g.attributes, n = A.position.count, B = cm.clone().multiply(mesh.bindMatrix), N3 = new THREE.Matrix3().getNormalMatrix(mesh.bindMatrix), R3 = new THREE.Matrix3().setFromMatrix4(B), to = sk.bones.map((b) => { let p = b; while (p && !idx.has(p.name)) p = p.parent; return idx.get(p.name); });
  const morph = (names) => { const list = names.map(([m, w]) => { const k = Object.keys(mesh.morphTargetDictionary).find((x) => x.endsWith('.' + m)); if (!k) throw new Error('no face shape ' + m); return [g.morphAttributes.position[mesh.morphTargetDictionary[k]], w]; }); return (i) => { const d = V(); for (const [a, w] of list) d.add(V(a.getX(i), a.getY(i), a.getZ(i)).multiplyScalar(w)); if (!g.morphTargetsRelative) d.sub(V(A.position.getX(i), A.position.getY(i), A.position.getZ(i)).multiplyScalar(list.reduce((s, q) => s + q[1], 0))); return d.applyMatrix3(R3); }; };
  const ease = morph([['AK_44_MouthSmileLeft', c.smile ?? 0.34], ['AK_45_MouthSmileRight', (c.smile ?? 0.34) * 0.85], ['AK_19_EyeSquintLeft', 0.2], ['AK_20_EyeSquintRight', 0.2], ['AK_09_EyeBlinkLeft', 0.1], ['AK_10_EyeBlinkRight', 0.1]]), blink = morph([['AK_09_EyeBlinkLeft', 1], ['AK_10_EyeBlinkRight', 1]]), open = morph([['AA_VI_10_aa', 0.55]]);
  const seen = new Map(), P = [], Nn = [], U = [], SI = [], SW = [], mb = [], mo = [], map = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const p = V().fromBufferAttribute(A.position, i), nn = V().fromBufferAttribute(A.normal, i).applyMatrix3(N3).normalize(), u = A.uv.getX(i), w = A.uv.getY(i), key = [p.x.toFixed(3), p.y.toFixed(3), p.z.toFixed(3), u.toFixed(5), w.toFixed(5), nn.x.toFixed(1), nn.y.toFixed(1), nn.z.toFixed(1)].join();
    let j = seen.get(key); if (j === undefined) {
      j = P.length; seen.set(key, j); P.push(p.applyMatrix4(B).add(ease(i))); Nn.push(nn); U.push([u, w]); mb.push(blink(i)); mo.push(open(i));
      const sum = new Map(); for (let k = 0; k < 4; k++) { const wt = A.skinWeight.getComponent(i, k); if (wt > 0.004) { const b = to[A.skinIndex.getComponent(i, k)]; sum.set(b, (sum.get(b) ?? 0) + wt); } } const s = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4), t = s.reduce((a, b) => a + b[1], 0); while (s.length < 4) s.push([0, 0]); SI.push(s.map((q) => q[0])); SW.push(s.map((q) => q[1] / t));
    } map[i] = j;
  }
  // One run of triangles for each material.
  let hairy = new Set(); const mats = mesh.material.map((m) => (/helmet/.test(m.name) ? 'helmet' : /opacity/.test(m.name) ? 'hair' : /head/.test(m.name) ? 'head' : 'body')), groups = []; const I = [];
  for (const kind of ['body', 'head', 'helmet', 'hair']) { const at = I.length; for (const q of g.groups) if (mats[q.materialIndex] === kind) for (let k = q.start; k < q.start + q.count; k += 3) { const a = map[k], b = map[k + 1], d = map[k + 2]; if (a !== b && b !== d && a !== d) I.push(a, b, d); } if (I.length > at) groups.push([kind, at, I.length - at]); }
  // Hair is flat cards: give them the rounded shading of the head of hair they make up.
  { const hr = groups.find((q) => q[0] === 'hair'); if (hr) { const hd = V().setFromMatrixPosition(inv[idx.get('Bip01_Head')].clone().invert()).add(V(0, 0.095, 0.005)), done = new Set(); for (let k = hr[1]; k < hr[1] + hr[2]; k++) { const j = I[k]; if (done.has(j)) continue; done.add(j); const d = P[j].clone().sub(hd); d.y = Math.max(d.y, -0.06 + d.y * 0.25); Nn[j] = d.normalize().multiplyScalar(0.8).addScaledVector(Nn[j], Nn[j].dot(d) > 0 ? 0.35 : -0.35).normalize(); } hairy = done; } }
  // Loose clothes at the back, for someone who sits: kept in front of the chair.
  if (c.tuck) P.forEach((q) => { if (q.y > 0.62 && q.y < 1.38 && q.z < -c.tuck) q.z = -c.tuck + (q.z + c.tuck) * 0.12; });
  if (c.vest) { // A printed panel that follows the back of the vest.
    const at = I.length, w = 0.3, h = 0.3, y = 1.27, add = new Map(); for (let k = groups[0][1]; k < groups[0][2]; k += 3) { const t = [I[k], I[k + 1], I[k + 2]], m = t.map((q) => P[q]); if (!t.every((q) => Nn[q].z < -0.35) || !m.every((p) => Math.abs(p.x) < 0.175 && p.y > 1.02 && p.y < 1.5) || t.some((q) => SI[q].some((b, n) => SW[q][n] > 0.3 && /Arm|arm|Hand/.test(rest[b].name)))) continue; for (const q of t) { let j = add.get(q); if (j === undefined) { j = P.length; add.set(q, j); P.push(P[q].clone().addScaledVector(Nn[q], 0.0022)); Nn.push(Nn[q]); U.push([0.5 - P[q].x / w, 0.5 + (P[q].y - y) / h]); SI.push(SI[q]); SW.push(SW[q]); mb.push(V()); mo.push(V()); } I.push(j); } } groups.push(['badge', at, I.length - at]);
  }
  return { c, hairy, rest, parent, inv, idx, P, N: Nn, U, SI, SW, I, groups, mb, mo };
}

/* ---- posing ---- */
class Rig {
  constructor(p) { this.p = p; this.b = p.rest.map((r) => { const o = new THREE.Object3D(); o.name = r.name; return o; }); this.top = new THREE.Object3D(); p.parent.forEach((q, i) => (q < 0 ? this.top : this.b[q]).add(this.b[i])); this.local = p.rest.map((r, i) => { const m = p.parent[i] < 0 ? M() : p.inv[p.parent[i]].clone(); const t = V(), q = Q(), s = V(); m.multiply(M().compose(r.p, r.q, V(1, 1, 1))).decompose(t, q, s); return { t, q }; }); this.reset(); }
  reset() { this.b.forEach((o, i) => { o.position.copy(this.local[i].t); o.quaternion.copy(this.local[i].q); }); this.up(); }
  up() { this.top.updateMatrixWorld(true); }
  at(n) { const o = this.b[this.p.idx.get(n)]; if (!o) throw new Error('no bone ' + n); return o; }
  pos(n) { return V().setFromMatrixPosition(this.at(n).matrixWorld); } rot(n) { return this.at(n).getWorldQuaternion(Q()); }
  /** Turn a bone by `q`, given in world terms. */
  turn(n, q) { const o = this.at(n), w = o.parent.getWorldQuaternion(Q()); o.quaternion.premultiply(w.clone().invert().multiply(q).multiply(w)); this.up(); }
  face(n, q) { const o = this.at(n); o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(q)); this.up(); }
  /** Bend a limb so its end reaches `t`, keeping the middle joint on the side it is on now (or towards `hint`). */
  reach(a, b, c, t, hint) { const A0 = this.pos(a), B0 = this.pos(b), C0 = this.pos(c), l1 = A0.distanceTo(B0), l2 = B0.distanceTo(C0), d = t.clone().sub(A0), L = Math.min(d.length(), (l1 + l2) * 0.998), u = d.normalize(), side = (hint ? hint.clone() : B0.clone().sub(A0)); side.addScaledVector(u, -side.dot(u)).normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), E = A0.clone().addScaledVector(u, x).addScaledVector(side, y); this.turn(a, Q().setFromUnitVectors(B0.sub(A0).normalize(), E.clone().sub(A0).normalize())); const B1 = this.pos(b), C1 = this.pos(c); this.turn(b, Q().setFromUnitVectors(C1.sub(B1).normalize(), A0.clone().addScaledVector(u, L).sub(B1).normalize())); }
}
const basis = (f, n) => { const z = f.clone().normalize(), x = V().crossVectors(n, z).normalize(), y = V().crossVectors(z, x); return Q().setFromRotationMatrix(M().makeBasis(x, y, z)); };
/** How a hand lies at rest: where the fingers point, and which way the back of the hand faces. */
function handRest(r, s) { const h = `Bip01_${s}_`, w = r.pos(h + 'Hand'), f = r.pos(h + 'Finger2').sub(w).normalize(), across = r.pos(h + 'Finger1').sub(r.pos(h + 'Finger4')), n = V().crossVectors(across, f).normalize(); if (s === 'R') n.negate(); return { f, n, q: r.rot(h + 'Hand'), b: basis(f, n) }; }
/** Lay a hand with fingers along `f` and its back facing `n`; half of any twist goes into the forearm, as it does in life. */
function lay(r, s, H, f, n) { const hb = `Bip01_${s}_Hand`, fb = `Bip01_${s}_Forearm`, want = basis(f, n.clone().addScaledVector(f, -n.dot(f) / f.lengthSq())).multiply(H.b.clone().invert()).multiply(H.q), ax = r.pos(hb).sub(r.pos(fb)).normalize(), d = want.clone().multiply(r.rot(hb).invert()); let a = 2 * Math.atan2(V(d.x, d.y, d.z).dot(ax), d.w); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; r.turn(fb, Q().setFromAxisAngle(ax, a * 0.55)); r.face(hb, want); }
/** Curl fingers about their own knuckles. `c[i]` is degrees at the three joints of finger i; 0 is the thumb. */
function curl(r, s, H, c) { const now = r.rot(`Bip01_${s}_Hand`).multiply(H.q.clone().invert()); for (let i = 1; i < 5; i++) { let ax; for (let j = 0; j < 3; j++) { const nm = `Bip01_${s}_Finger${i}${j || ''}`, o = r.at(nm), L = r.local[r.p.idx.get(nm)]; o.quaternion.copy(L.q); r.up(); const dir = (j < 2 ? r.pos(`Bip01_${s}_Finger${i}${j + 1}`).sub(r.pos(nm)) : r.pos(nm).sub(r.pos(`Bip01_${s}_Finger${i}${j - 1}`))).normalize(), back = H.n.clone().applyQuaternion(now), side = V().crossVectors(back, dir).normalize(); ax ??= side; r.turn(nm, Q().setFromAxisAngle(ax, (c[i][j] * Math.PI) / 180)); } } for (let j = 0; j < 3; j++) { const nm = `Bip01_${s}_Finger0${j || ''}`, o = r.at(nm); o.quaternion.copy(r.local[r.p.idx.get(nm)].q); r.up(); const dir = (j < 2 ? r.pos(`Bip01_${s}_Finger0${j + 1}`).sub(r.pos(nm)) : r.pos(nm).sub(r.pos(`Bip01_${s}_Finger0${j - 1}`))).normalize(), to = H.f.clone().applyQuaternion(now), ax = V().crossVectors(dir, to).normalize(); if (ax.lengthSq() > 0.5) r.turn(nm, Q().setFromAxisAngle(ax, (c[0][j] * Math.PI) / 180)); } }

const SEX = (p) => (/Female/.test(p.c.from) ? 'f' : 'm'), BODY = /Spine|Neck|Head$|Clavicle|Pelvis|Thigh|Calf|Foot|Toe|UpperArm|Forearm|Hand$|Finger|^Bip01$/;
const SOURCE = { type: (s) => [s + '_sit_table_idle_neutral_01', 6], mouse: (s) => [s + '_sit_table_idle_neutral_01', 20], talk: (s) => [s + '_sit_table_idle_neutral_01', 30], think: () => ['f_sit_table_gestic_thoughtful', 4], stand: () => ['m_gestic_listen_neutral_01', 3], tablet: () => ['m_idle_breathe_01', 0], point: (s) => [s + '_gestic_presentation_right_01', 0.6], walk: () => ['m_idle_breathe_01', 0] };
const LEAN = { type: 0.045, mouse: -0.02, talk: -0.05 };
const SEATED = new Set(['type', 'mouse', 'talk', 'think']);

function act(p, pose, seed) {
  const r = new Rig(p), R = rng(seed), [src, from] = SOURCE[pose](SEX(p)), C = clip(src), seated = SEATED.has(pose), secs = Math.min(pose === 'tablet' || pose === 'walk' ? C.dur - 0.05 : 9, C.dur - from - 1.1), frames = pose === 'walk' ? 1 : Math.round(secs * FPS), blend = pose === 'tablet' ? 0 : Math.round(1 * FPS);
  const H = { L: handRest(r, 'L'), R: handRest(r, 'R') }, footY = { L: r.pos('Bip01_L_Foot').y, R: r.pos('Bip01_R_Foot').y }, hip0 = r.pos('Bip01_Pelvis').y, flat = { L: r.rot('Bip01_L_Foot'), R: r.rot('Bip01_R_Foot') };
  // Bursts of typing: which finger is down at any moment.
  const keys = []; for (let t = 0.3; t < secs - 0.4; ) { const n = 5 + Math.floor(R() * 14); for (let i = 0; i < n && t < secs - 0.4; i++) { keys.push({ t, s: R() < 0.5 ? 'L' : 'R', f: 1 + Math.floor(R() * R() * 4), d: 0.09 + R() * 0.05 }); t += 0.12 + R() * 0.12; } t += 0.5 + R() * 1.4; }
  const press = (s, f, t) => { let x = 0; for (const k of keys) if (k.s === s && k.f === f) x = Math.max(x, 1 - Math.abs(t - k.t) / k.d); return Math.max(0, x); }, wave = (t, a, b) => Math.sin((t / secs) * 2 * Math.PI * a + b);
  const jx = (R() - 0.5) * 0.02, jz = (R() - 0.5) * 0.02, gaze = (R() - 0.5) * 0.25;
  const pick = (t) => { const at = from + t; r.reset(); for (const b of r.b) { const tr = C.tr[b.name]; if (!tr?.quaternion || !BODY.test(b.name)) continue; b.quaternion.fromArray(tr.quaternion.evaluate(at)).normalize(); } return V().fromArray(C.tr.Bip01.position.evaluate(at)).multiplyScalar(0.01); };
  let lean0; const pose1 = (t, tt = t) => {
    const root = pick(t), b = r.at('Bip01'); b.position.copy(root); r.up();
    const feet = {}; for (const s of ['L', 'R']) { feet[s] = { p: r.pos(`Bip01_${s}_Foot`), q: r.rot(`Bip01_${s}_Foot`) }; }
    if (seated) b.position.y += 0.592 - r.pos('Bip01_Pelvis').y, (b.position.z += -0.035 - r.pos('Bip01_Pelvis').z), (b.position.x -= r.pos('Bip01_Pelvis').x); else { b.position.x -= r.pos('Bip01_Pelvis').x; b.position.z -= r.pos('Bip01_Pelvis').z; b.position.y += hip0 - 0.012 - r.pos('Bip01_Pelvis').y; } r.up();
    // Sit up to the desk: the recordings lean back to different degrees.
    if (seated && pose !== 'think') { const lean = () => { const a = r.pos('Bip01_Spine'), h = r.pos('Bip01_Neck'); return Math.atan2(h.z - a.z, h.y - a.y); }; lean0 ??= LEAN[pose] + (R() - 0.5) * 0.08 - lean(); for (const [n, k] of [['Spine', 0.45], ['Spine1', 0.35], ['Spine2', 0.2]]) r.turn('Bip01_' + n, Q().setFromAxisAngle(V(1, 0, 0), lean0 * k)); r.turn('Bip01_Neck', Q().setFromAxisAngle(V(1, 0, 0), -lean0 * 0.75)); }
    if (pose === 'think') { b.position.z += shift; r.up(); for (const [n, k] of [['Spine', 0.45], ['Spine1', 0.35], ['Spine2', 0.2]]) r.turn('Bip01_' + n, Q().setFromAxisAngle(V(1, 0, 0), sit * k)); r.turn('Bip01_Neck', Q().setFromAxisAngle(V(1, 0, 0), -sit * 0.6)); }
    return feet;
  };
  // Chin on hand: sit so that the elbow lands on the desk with the hand still at the chin.
  const ELBOW = V(-0.235, 0.785, 0.335), chin = V(); let sit = 0, shift = 0;
  if (pose === 'think') { const len = (a, b) => r.pos(`Bip01_R_${a}`).distanceTo(r.pos(`Bip01_R_${b}`)); pose1(0.5); const up = len('UpperArm', 'Forearm'), fore = len('Forearm', 'Hand'); chin.copy(r.at('Bip01_Head').worldToLocal(r.pos('Bip01_R_Hand'))); for (let i = 0; i < 60; i++) { pose1(0.5); const S = r.pos('Bip01_R_UpperArm'), T = r.at('Bip01_Head').localToWorld(chin.clone()); shift = Math.max(-0.02, Math.min(0.14, shift + (S.distanceTo(ELBOW) - up) * 0.5)); sit = Math.max(-0.45, Math.min(0.1, sit + (T.distanceTo(ELBOW) - fore) * 0.8)); } }
  const still = {}; pose1(0.5); for (const s of ['L', 'R']) still[s] = { p: r.pos(`Bip01_${s}_Foot`), q: r.rot(`Bip01_${s}_Foot`) };
  const frame = (t, tt) => {
    pose1(t); const y = V(0, 1, 0);
    if (pose === 'walk') { for (const [s, k] of [['L', 1], ['R', -1]]) { const fw = r.pos(`Bip01_${s}_Foot`); r.reach(`Bip01_${s}_Thigh`, `Bip01_${s}_Calf`, `Bip01_${s}_Foot`, V(fw.x * 0.6, footY[s] + (k < 0 ? 0.075 : 0.015), k * 0.29), V(0, 0, 1)); r.face(`Bip01_${s}_Foot`, Q().setFromAxisAngle(V(1, 0, 0), k > 0 ? -0.28 : 0.62).multiply(flat[s])); } r.at('Bip01').position.y -= 0.03; r.up(); for (const [s, k] of [['L', -1], ['R', 1]]) r.turn(`Bip01_${s}_UpperArm`, Q().setFromAxisAngle(V(1, 0, 0), -k * 0.4)), r.turn(`Bip01_${s}_Forearm`, Q().setFromAxisAngle(V(1, 0, 0), -0.3)); return; }
    // Feet: planted where the recording has them, at this person's own shoe height.
    for (const s of ['L', 'R']) { const f = still[s], tgt = V(f.p.x, footY[s], f.p.z + (seated ? 0.0 : 0)); r.reach(`Bip01_${s}_Thigh`, `Bip01_${s}_Calf`, `Bip01_${s}_Foot`, tgt, seated ? V(0, 1, 0.5) : V(0, 0, 1)); const yaw = V(0, 0, 1).applyQuaternion(f.q.clone().multiply(flat[s].clone().invert())), a = Math.atan2(yaw.x, yaw.z); r.face(`Bip01_${s}_Foot`, Q().setFromAxisAngle(y, a).multiply(flat[s])); }
    const look = (yaw, nod, w = 1) => { const q = (k) => Q().setFromAxisAngle(y, yaw * k).multiply(Q().setFromAxisAngle(V(1, 0, 0), nod * k)); r.turn('Bip01_Neck', q(0.4 * w)); r.turn('Bip01_Head', q(0.6 * w)); };
    const key = (s, x, dx = 0) => { const k = s === 'L' ? 1 : -1; r.reach(`Bip01_${s}_UpperArm`, `Bip01_${s}_Forearm`, `Bip01_${s}_Hand`, V(k * (x + 0.01 * wave(tt, 2, k)) + jx, 0.797 + 0.003 * wave(tt, 3, k * 2), 0.322 + jz + dx + 0.006 * wave(tt, 1, k))); lay(r, s, H[s], V(-k * 0.2, -0.17, 1), V(k * 0.14, 1, 0.12)); const f = (i) => press(s, i, tt); curl(r, s, H[s], [[6, 8, 10], ...[1, 2, 3, 4].map((i) => [16 + 15 * f(i) + i, 30 + 6 * f(i), 22])]); };
    const mouse = () => { const mx = 0.008 * wave(tt, 2, 1) + 0.005 * wave(tt, 5, 0), mz = 0.006 * wave(tt, 3, 2); r.reach('Bip01_R_UpperArm', 'Bip01_R_Forearm', 'Bip01_R_Hand', V(-0.272 + mx, 0.783, 0.334 + mz)); lay(r, 'R', H.R, V(-0.03, -0.06, 1), V(-0.22, 1, 0)); curl(r, 'R', H.R, [[10, 12, 10], [14, 18, 14], [14, 19, 14], [20, 30, 20], [24, 34, 22]]); };
    if (pose === 'type') { look(gaze + 0.05 * wave(tt, 1, 2), 0.02); key('L', 0.096); key('R', 0.096); }
    if (pose === 'mouse') { look(-0.16 + gaze + 0.08 * wave(tt, 1, 1), -0.04); mouse(); const k = { ...H }; r.reach('Bip01_L_UpperArm', 'Bip01_L_Forearm', 'Bip01_L_Hand', V(0.13, 0.79, 0.3)); lay(r, 'L', k.L, V(-0.5, -0.1, 1), V(0.2, 1, 0.05)); curl(r, 'L', H.L, [[8, 8, 8], [18, 24, 16], [20, 26, 18], [22, 28, 20], [24, 30, 20]]); }
    if (pose === 'talk') { look(0.62 + 0.06 * wave(tt, 2, 1), 0.02); mouse(); r.reach('Bip01_L_UpperArm', 'Bip01_L_Forearm', 'Bip01_L_Hand', V(0.17, 0.8 + 0.03 * Math.max(0, wave(tt, 2, 0)), 0.3)); lay(r, 'L', H.L, V(-0.35, 0.05 + 0.2 * Math.max(0, wave(tt, 2, 0)), 1), V(0.8, 0.7, 0)); curl(r, 'L', H.L, [[4, 4, 4], [14, 18, 12], [18, 22, 14], [20, 26, 16], [22, 28, 18]]); }
    if (pose === 'think') {
      const keep = r.rot('Bip01_R_Hand'), was = r.rot('Bip01_Head'), T = r.at('Bip01_Head').localToWorld(chin.clone()), S = r.pos('Bip01_R_UpperArm'); r.reach('Bip01_R_UpperArm', 'Bip01_R_Forearm', 'Bip01_R_Hand', T, ELBOW.clone().sub(S)); r.face('Bip01_R_Hand', r.rot('Bip01_Head').multiply(was.invert()).multiply(keep));
      r.reach('Bip01_L_UpperArm', 'Bip01_L_Forearm', 'Bip01_L_Hand', V(0.1, 0.785, 0.375), V(0.9, -0.5, -0.1)); lay(r, 'L', H.L, V(-0.8, -0.08, 0.5), V(0.05, 1, 0.1)); curl(r, 'L', H.L, [[6, 8, 8], [14, 20, 14], [16, 22, 16], [18, 24, 18], [20, 26, 18]]);
    }
    if (pose === 'tablet') {
      // x across, u up the screen, n off the glass.
      look(0.03, 0.26); const tap = Math.max(0, wave(tt, 1, 0)) ** 3, on = (x, u, n) => TAB.c.clone().addScaledVector(V(1, 0, 0), x).addScaledVector(TAB.u, u).addScaledVector(TAB.n, n), way = (x, u, n) => on(x, u, n).sub(TAB.c), off = (q) => q.clone().sub(TAB.c).dot(TAB.n);
      const aim = (nm, next, to) => r.turn(nm, Q().setFromUnitVectors(r.pos(next).sub(r.pos(nm)).normalize(), to.clone().sub(r.pos(nm)).normalize())), arm = (s, k, w) => r.reach(`Bip01_${s}_UpperArm`, `Bip01_${s}_Forearm`, `Bip01_${s}_Hand`, w, V(k * 0.55, -1, -0.5));
      const tip = (s, i) => { const e = r.pos(`Bip01_${s}_Finger${i}2`); return e.clone().addScaledVector(e.clone().sub(r.pos(`Bip01_${s}_Finger${i}1`)).normalize(), 0.02); };
      // Left: flat under the edge, with the thumb over the frame.
      arm('L', 1, on(0.185, -0.085, -0.042)); lay(r, 'L', H.L, way(-0.62, 0.78, 0.02), way(0.1, 0, -1)); curl(r, 'L', H.L, [[0, 0, 0], [2, 6, 5], [2, 7, 5], [3, 8, 6], [4, 9, 7]]);
      aim('Bip01_L_Finger0', 'Bip01_L_Finger01', on(0.142, 0.0, 0.03)); aim('Bip01_L_Finger01', 'Bip01_L_Finger02', on(0.108, 0.03, 0.02)); r.turn('Bip01_L_Finger02', Q().setFromAxisAngle(way(1, 0, 0), 0.05));
      // Right: hovering over the glass with one finger down. Lift it until nothing goes through.
      const right = ([lift, bend]) => { arm('R', -1, on(-0.125, -0.115, lift)); lay(r, 'R', H.R, way(0.36, 0.92, -0.06), way(-0.22, 0, 1)); curl(r, 'R', H.R, [[14, 16, 12], [bend, bend * 0.8, 9], [34, 44, 26], [42, 50, 30], [46, 52, 32]]); };
      touch ??= [0, 1].map((down) => { let lift = 0.075, bend = 22; for (let i = 0; i < 40; i++) { right([lift, bend]); const low = Math.min(...[2, 3, 4].flatMap((f) => [off(tip('R', f)), off(r.pos(`Bip01_R_Finger${f}2`))])); lift += (0.02 - low) * 0.5; bend = Math.max(4, Math.min(60, bend + (off(tip('R', 1)) - (down ? 0.011 : 0.026)) * 150)); } return [lift, bend]; });
      right([0, 1].map((k) => touch[0][k] + (touch[1][k] - touch[0][k]) * tap));
    }
  };
  let touch; const store = (t, tt) => { frame(t, tt); return { p: r.at('Bip01').position.clone(), q: r.b.map((o) => o.quaternion.clone()) }; }, F = [];
  for (let i = 0; i < frames; i++) F.push(store(i / FPS, i / FPS));
  // Ease the last second into the first so that the loop has no join.
  if (blend && frames > 1) for (let i = 0; i < blend; i++) { const w = (i + 1) / (blend + 1), e = w * w * (3 - 2 * w), at = frames - blend + i, pre = from >= 1 ? store(-(blend - i) / FPS, ((frames - blend + i) / FPS)) : F[0]; F[at].p.lerp(pre.p, e); F[at].q.forEach((q, b) => q.slerp(pre.q[b], e)); }
  return { F, frames, r };
}
/** Where the tablet is held. Keep in step with `tablet` in src/world/folk.ts. */
const TAB = { c: V(0, 1.128, 0.333), u: V(0, 0.5635, 0.8261), n: V(0, 0.8261, -0.5635) };

/* ---- how much light reaches each point ---- */
function shade(p, r, seated) {
  r.up(); const S = r.b.map((o, i) => o.matrixWorld.clone().multiply(p.inv[i])), W = p.P.map((q, i) => { const o = V(); for (let k = 0; k < 4; k++) if (p.SW[i][k]) o.addScaledVector(q.clone().applyMatrix4(S[p.SI[i][k]]), p.SW[i][k]); return o; }), N = p.N.map((q, i) => { const o = V(); for (let k = 0; k < 4; k++) if (p.SW[i][k]) o.addScaledVector(q.clone().transformDirection(S[p.SI[i][k]]), p.SW[i][k]); return o.normalize(); });
  const T = []; for (const [kind, at, n] of p.groups) if (kind !== 'hair' && kind !== 'badge') for (let k = at; k < at + n; k += 3) T.push([W[p.I[k]], W[p.I[k + 1]], W[p.I[k + 2]]]);
  const box = (x0, x1, y0, y1, z0, z1) => { const c = [V(x0, y0, z0), V(x1, y0, z0), V(x1, y1, z0), V(x0, y1, z0), V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1)]; for (const [a, b, d, e] of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]]) T.push([c[a], c[b], c[d]], [c[a], c[d], c[e]]); }; box(-2, 2, -0.02, 0, -2, 2); if (seated) { box(-0.8, 0.8, 0.7, 0.735, 0.3, 1.08); box(-0.24, 0.24, 0.42, 0.49, -0.21, 0.25); box(-0.22, 0.22, 0.58, 1.1, -0.27, -0.22); }
  const cen = T.map((t) => t[0].clone().add(t[1]).add(t[2]).divideScalar(3)), make = (ids) => { const b = new THREE.Box3(); ids.forEach((i) => T[i].forEach((q) => b.expandByPoint(q))); if (ids.length < 7) return { b, ids }; const s = b.getSize(V()), ax = s.x > s.y ? (s.x > s.z ? 'x' : 'z') : s.y > s.z ? 'y' : 'z'; ids.sort((u, v) => cen[u][ax] - cen[v][ax]); const h = ids.length >> 1; return { b, l: make(ids.slice(0, h)), r: make(ids.slice(h)) }; }, tree = make(T.map((_, i) => i));
  const hitBox = (b, o, d, far) => { let t0 = 0, t1 = far; for (const a of ['x', 'y', 'z']) { const i = 1 / d[a]; let u = (b.min[a] - o[a]) * i, w = (b.max[a] - o[a]) * i; if (u > w) [u, w] = [w, u]; if (u > t0) t0 = u; if (w < t1) t1 = w; if (t0 > t1) return false; } return true; };
  const e1 = V(), e2 = V(), pv = V(), tv = V(), qv = V(), cast = (nd, o, d, far) => { if (!hitBox(nd.b, o, d, far)) return far; if (nd.ids) { for (const i of nd.ids) { const [a, b, c] = T[i]; e1.subVectors(b, a); e2.subVectors(c, a); pv.crossVectors(d, e2); const det = e1.dot(pv); if (Math.abs(det) < 1e-12) continue; tv.subVectors(o, a); const u = tv.dot(pv) / det; if (u < 0 || u > 1) continue; qv.crossVectors(tv, e1); const w = d.dot(qv) / det; if (w < 0 || u + w > 1) continue; const t = e2.dot(qv) / det; if (t > 0.0015 && t < far) far = t; } return far; } return cast(nd.r, o, d, cast(nd.l, o, d, far)); };
  const RAYS = 40, FAR = 0.55, dir = Array.from({ length: RAYS }, (_, i) => { const u = (i + 0.5) / RAYS, a = i * 2.399963; return V(Math.cos(a) * Math.sqrt(u), Math.sin(a) * Math.sqrt(u), Math.sqrt(1 - u)); }), out = new Uint8Array(W.length), q = Q(), Zp = V(0, 0, 1), d = V(), o = V();
  W.forEach((w, i) => { q.setFromUnitVectors(Zp, N[i]); const hr = p.hairy.has(i); o.copy(w).addScaledVector(N[i], hr ? 0.022 : 0.003); let s = 0; for (const k of dir) { d.copy(k).applyQuaternion(q); const t = cast(tree, o, d, FAR); s += t >= FAR ? 1 : (t / FAR) ** 0.7 * 0.85; } const eye = p.SI[i].some((b, k) => p.SW[i][k] > 0.5 && /Eye$/.test(p.rest[b].name)); out[i] = Math.round(255 * (eye ? 0.66 : 1) * Math.max(hr ? 0.3 : 0.12, s / RAYS)); }); return out;
}

/* ---- files ---- */
const pack = (head, parts) => { const h = Buffer.from(JSON.stringify(head)), pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, 32)]), hp = pad(h), n = Buffer.alloc(4); n.writeUInt32LE(hp.length); return Buffer.concat([n, hp, ...parts.map((a) => pad(Buffer.from(a.buffer, a.byteOffset, a.byteLength)))]); }, r5 = (x) => +x.toFixed(5);
/* ---- tiny figures for the far side of a window ---- */
function tga(f) { const b = readFileSync(f), w = b.readUInt16LE(12), h = b.readUInt16LE(14), n = b[16] / 8, at = 18 + b[0], down = b[17] & 32; return (u, v) => { const o = [0, 0, 0, 0], cx = Math.floor((u - Math.floor(u)) * w), cy = Math.floor((v - Math.floor(v)) * h); for (let y = -4; y <= 4; y += 2) for (let x = -4; x <= 4; x += 2) { const X = Math.min(w - 1, Math.max(0, cx + x)), r = Math.min(h - 1, Math.max(0, cy + y)), q = at + ((down ? h - 1 - r : r) * w + X) * n, a = n === 4 ? b[q + 3] / 255 : 1; o[0] += b[q + 2] * a; o[1] += b[q + 1] * a; o[2] += b[q] * a; o[3] += a; } const k = o[3] || 1; return [o[0] / k, o[1] / k, o[2] / k, o[3] / 25]; }; }
const CELL = 0.05;
function tiny(c, pose) {
  const p = person({ ...c, vest: false }), { F, r } = act(p, pose, 900 + CAST.indexOf(c)), mid = F[Math.floor(F.length / 2)]; mid.q.forEach((q, b) => r.b[b].quaternion.copy(q)); r.at('Bip01').position.copy(mid.p); r.up();
  const ao = shade(p, r, SEATED.has(pose)), S = r.b.map((o, i) => o.matrixWorld.clone().multiply(p.inv[i])), dir = join(ROOT, 'Assets/Avatars', c.from, 'Textures'), fs = readdirSync(dir), img = {}, G = new Map(), key = [], cells = [];
  const kind = []; for (const [k, at, n] of p.groups) { img[k] ??= tga(join(dir, fs.find((f) => f.endsWith(`_${k === 'hair' ? 'opacity' : k}_color.tga`)))); for (let i = at; i < at + n; i++) kind[p.I[i]] = k; }
  p.P.forEach((q, i) => { if (!kind[i]) return; const w = V(), m = V(); for (let k = 0; k < 4; k++) if (p.SW[i][k]) { w.addScaledVector(q.clone().applyMatrix4(S[p.SI[i][k]]), p.SW[i][k]); m.addScaledVector(p.N[i].clone().transformDirection(S[p.SI[i][k]]), p.SW[i][k]); } const c4 = img[kind[i]](p.U[i][0], p.U[i][1]); if (c4[3] < 0.35) return; const h = (w.y > 1.3 || Math.hypot(w.x, w.z) > 0.33 ? 0.72 : 1) * CELL, id = [Math.round(w.x / h), Math.round(w.y / h), Math.round(w.z / h), h].join(); let g = G.get(id); if (g === undefined) { g = cells.length; G.set(id, g); cells.push({ p: V(), n: V(), c: [0, 0, 0], k: 0 }); } const e = cells[g], d = 0.45 + 0.55 * (ao[i] / 255); e.p.add(w); e.n.add(m); for (let x = 0; x < 3; x++) e.c[x] += c4[x] * d; e.k++; key[i] = g; });
  const T = new Set(), I = []; for (let i = 0; i < p.I.length; i += 3) { const a = key[p.I[i]], b = key[p.I[i + 1]], d = key[p.I[i + 2]]; if (a === undefined || b === undefined || d === undefined || a === b || b === d || a === d) continue; const k = [a, b, d].sort((x, y) => x - y).join(); if (T.has(k)) continue; T.add(k); I.push(a, b, d); }
  return { n: cells.length, pos: cells.flatMap((e) => e.p.divideScalar(e.k).toArray().map((x) => Math.round(x * 1000))), nor: cells.flatMap((e) => e.n.normalize().toArray().map((x) => Math.round(x * 127))), col: cells.flatMap((e) => e.c.map((x) => Math.round(x / e.k))), idx: I };
}
if (only.includes('far')) { const A = CAST.flatMap((c) => c.far.map((pose) => ({ who: c.id, act: pose, ...tiny(c, pose) }))); const b = pack({ list: A.map((a) => [a.who, a.act, a.n, a.idx.length]) }, [new Int16Array(A.flatMap((a) => a.pos)), new Int8Array(A.flatMap((a) => a.nor)), new Uint8Array(A.flatMap((a) => a.col)), new Uint16Array(A.flatMap((a) => a.idx))]); writeFileSync(join(OUT, 'crowd.far'), b); say(`far figures ${A.length}, ${A.map((a) => a.n + '/' + a.idx.length / 3).join(' ')} ${(b.length / 1024).toFixed(0)} kB`); if (only.length === 1) process.exit(0); }

for (const c of CAST) {
  if (only.length && !only.includes(c.id)) continue; const t0 = Date.now(), p = person(c), n = p.P.length, lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9); p.P.forEach((q) => { lo.min(q); hi.max(q); }); const sz = hi.clone().sub(lo);
  const pos = new Uint16Array(n * 3), nor = new Int8Array(n * 3), uv = new Int16Array(n * 2), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); p.P.forEach((q, i) => { pos.set([((q.x - lo.x) / sz.x) * 65535, ((q.y - lo.y) / sz.y) * 65535, ((q.z - lo.z) / sz.z) * 65535].map(Math.round), i * 3); nor.set([p.N[i].x, p.N[i].y, p.N[i].z].map((x) => Math.round(x * 127)), i * 3); uv.set(p.U[i].map((x) => Math.round(Math.max(-2, Math.min(1.9999, x)) * 16383)), i * 2); si.set(p.SI[i], i * 4); const w = p.SW[i].map((x) => Math.round(x * 255)); w[0] += 255 - w.reduce((a, b) => a + b, 0); sw.set(w, i * 4); });
  // Blink and open mouth: only the points that move.
  const moved = []; for (let i = 0; i < n; i++) if (p.mb[i].length() > 0.0002 || p.mo[i].length() > 0.0002) moved.push(i); const mi = new Uint16Array(moved), md = new Int16Array(moved.length * 6); moved.forEach((i, k) => md.set([...p.mb[i].toArray(), ...p.mo[i].toArray()].map((x) => Math.round(x * 1e6)).map((x) => Math.max(-32767, Math.min(32767, x))), k * 6));
  const head = { n, lo: lo.toArray().map(r5), sz: sz.toArray().map(r5), tris: p.I.length, moved: moved.length, groups: p.groups, bones: p.rest.map((b, i) => [b.name.replace('Bip01_', ''), p.parent[i], ...b.p.toArray().map(r5), ...b.q.toArray().map(r5)]) };
  const buf = pack(head, [pos, nor, uv, si, sw, new Uint16Array(p.I), mi, md]); writeFileSync(join(OUT, c.id + '.mesh'), buf); let line = `${c.id.padEnd(5)} ${n} points ${p.I.length / 3} triangles ${(buf.length / 1024).toFixed(0)} kB;`;
  c.acts.forEach((pose, k) => {
    const { F, frames, r } = act(p, pose, 100 + CAST.indexOf(c) * 7 + k); const live = [], nb = p.rest.length; for (let b = 0; b < nb; b++) { let far = 0; for (const f of F) far = Math.max(far, f.q[b].angleTo(F[0].q[b])); if (far > 0.003) live.push(b); }
    const still = new Int16Array(nb * 4), mv = new Int16Array(live.length * 4 * frames), pp = new Float32Array(frames * 3), put = (a, at, q, prev) => { const s = prev && q.dot(prev) < 0 ? -1 : 1; a.set([q.x, q.y, q.z, q.w].map((x) => Math.round(x * s * 32767)), at); }; F[0].q.forEach((q, b) => put(still, b * 4, q)); F.forEach((f, i) => { pp.set(f.p.toArray(), i * 3); live.forEach((b, j) => put(mv, (i * live.length + j) * 4, f.q[b], F[0].q[b])); });
    F[0].q.forEach((q, b) => r.b[b].quaternion.copy(q)); r.at('Bip01').position.copy(F[0].p); const ao = shade(p, r, SEATED.has(pose)), tip = r.pos('Bip01_R_Finger12'), hd = r.pos('Bip01_Head'), b2 = pack({ fps: FPS, frames, live, nb }, [pp, still, mv, ao]); writeFileSync(join(OUT, `${c.id}-${pose}.act`), b2); line += ` ${pose} ${frames}f ${live.length} moving ${(b2.length / 1024).toFixed(0)} kB [head ${hd.toArray().map((x) => x.toFixed(2))} tip ${tip.toArray().map((x) => x.toFixed(2))}]`;
  }); say(line, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
}
