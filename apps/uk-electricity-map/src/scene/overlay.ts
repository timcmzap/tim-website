/**
 * The diagram drawn over the photograph: power moving along the real
 * conductors, payments arching back from the customer, and the corridors that
 * cause each network charge.
 *
 * It is drawn after the picture has been developed, straight to the screen, so
 * its colours match the key exactly and are not touched by haze or exposure.
 * It still reads the scene's depth, so a tower stands in front of a line and
 * buried cables show faintly through the ground.
 */
import * as THREE from 'three';
import type { World } from '../world/world';
import { HQ } from '../world/campus';
import { ground, curve, L400, L132, L33, L11, NORTH, NUC } from '../world/plan';
import { READINGS, VOLTAGES, TIES } from '../data/voltages';
import { billBreakdown } from '../data/billBreakdown';
import { nodeById } from '../data/content';

type V3 = THREE.Vector3;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const srgb = (hex: string) => { const c = new THREE.Color(hex), o = { r: 0, g: 0, b: 0 }; c.getRGB(o, THREE.SRGBColorSpace); return v(o.r, o.g, o.b); };
/** Height above ground, or above the waterline at sea. */
export const land = (x: number, z: number) => Math.max(ground(x, z), 0);

const shared = { uT: { value: 0 }, uPx: { value: 0.001 }, tD: { value: null as THREE.Texture | null }, uRes: { value: new THREE.Vector2(1, 1) }, uN: { value: 1 }, uF: { value: 1000 }, uDark: { value: 0 } };
const depth = /* glsl */ `
  uniform sampler2D tD; uniform vec2 uRes; uniform float uN, uF, uGhost;
  float lz(float d){ float z = d * 2.0 - 1.0; return 2.0 * uN * uF / (uF + uN - z * (uF - uN)); }
  float seen(){ float a = lz(texture2D(tD, gl_FragCoord.xy / uRes).r), b = lz(gl_FragCoord.z), s = b * 0.004 + 0.6; return mix(uGhost, 1.0, 1.0 - smoothstep(s, s * 3.0, b - a)); }`;

export type Flow = { mesh: THREE.Mesh; on: { value: number }; want: number; key: string; area?: boolean };
type Opt = { color: string; px: number; speed?: number; gap?: number; dash?: number; ghost?: number; key?: string; base?: number; thin?: boolean };

function ribbon(P: V3[], o: Opt): Flow {
  const n = P.length, pos = new Float32Array(n * 6), tan = new Float32Array(n * 6), a = new Float32Array(n * 4), idx: number[] = []; let len = 0;
  for (let i = 0; i < n; i++) {
    if (i) len += P[i].distanceTo(P[i - 1]); const t = P[Math.min(i + 1, n - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize();
    for (const s of [0, 1]) { P[i].toArray(pos, (i * 2 + s) * 3); t.toArray(tan, (i * 2 + s) * 3); a[(i * 2 + s) * 2] = len; a[(i * 2 + s) * 2 + 1] = s * 2 - 1; }
    if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.BufferAttribute(tan, 3)); g.setAttribute('aD', new THREE.BufferAttribute(a, 2)); g.setIndex(idx);
  const on = { value: 0 };
  const m = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    uniforms: { ...shared, uC: { value: srgb(o.color) }, uW: { value: o.px }, uThin: { value: o.thin ? 1 : 0 }, uV: { value: o.speed ?? 60 }, uG: { value: o.gap ?? 160 }, uDash: { value: o.dash ?? 0 }, uGhost: { value: o.ghost ?? 0 }, uB: { value: o.base ?? 0.4 }, uL: { value: len }, uOn: on },
    vertexShader: `attribute vec3 aT; attribute vec2 aD; uniform float uW, uPx, uThin; varying vec2 vD; varying float vPxM, vW;
      void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vec3 t = normalize(mat3(viewMatrix) * aT); vec3 s = cross(normalize(p.xyz), t); s /= max(length(s), 0.05); vPxM = uPx * length(p.xyz); vW = mix(uW, min(uW, 1.3), uThin * smoothstep(0.35, 1.6, vPxM)); p.xyz += s * aD.y * (vW + 1.5) * 0.5 * vPxM; vD = aD; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec2 vD; varying float vPxM, vW; uniform vec3 uC; uniform float uT, uV, uG, uDash, uB, uL, uOn, uDark; ${depth}
      void main(){
        float e = abs(vD.y) * (vW + 1.5) * 0.5, body = 1.0 - smoothstep(vW * 0.5 - 0.75, vW * 0.5 + 0.75, e);
        // Keep pulses readable at any distance: spacing doubles as you pull away.
        float k = exp2(max(ceil(log2(46.0 * vPxM / uG)), 0.0)), gap = uG * k;
        float f = fract((vD.x - uT * uV * sqrt(k)) / gap); float pulse = pow(f, 2.6) * (1.0 - smoothstep(0.93, 1.0, f));
        float a = uB; if (uDash > 0.0) { float d = uDash * k; a *= smoothstep(0.0, 0.12, abs(fract(vD.x / d) - 0.5) - 0.18); }
        a = max(a, pulse); vec3 c = mix(uC, vec3(1.0), pulse * pulse * 0.55); float ends = smoothstep(0.0, 1.0, vD.x / (vPxM * 14.0)) * smoothstep(0.0, 1.0, (uL - vD.x) / (vPxM * 14.0));
        gl_FragColor = vec4(c, a * body * ends * seen() * uOn); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; return { mesh, on, want: 0, key: o.key ?? '' };
}

/** A soft band laid over the ground, marking the network a charge pays for. */
function corridor(P: V3[], half: number, color: string, key: string): Flow {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], A = 9; let len = 0;
  P.forEach((p, i) => { if (i) len += p.distanceTo(P[i - 1]); const a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, P.length - 1)], t = v(b.x - a.x, 0, b.z - a.z).normalize(); for (let j = 0; j < A; j++) { const s = (j / (A - 1)) * 2 - 1, x = p.x - t.z * s * half, z = p.z + t.x * s * half; pos.push(x, land(x, z) + 0.8, z); uv.push(len, s); if (i && j) { const q = i * A + j; idx.push(q - A - 1, q - A, q, q - A - 1, q, q - 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const on = { value: 0 };
  const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms: { ...shared, uC: { value: srgb(color) }, uGhost: { value: 0 }, uL: { value: len }, uH: { value: half }, uOn: on },
    vertexShader: 'varying vec2 vU; varying float vPxM; uniform float uPx; void main(){ vU = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vPxM = uPx * length(p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec2 vU; varying float vPxM; uniform vec3 uC; uniform float uL, uH, uOn; ${depth} void main(){ float d = min((1.0 - abs(vU.y)) * uH, min(vU.x, uL - vU.x)); float edge = 1.0 - smoothstep(vPxM * 1.0, vPxM * 2.6, d); gl_FragColor = vec4(uC, max(0.20 * smoothstep(0.0, 30.0, d), edge * 0.75) * seen() * uOn); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; return { mesh, on, want: 0, key, area: true };
}

const along = (pts: [number, number][], lift: number, step = 18): V3[] => curve(pts, step).map((p) => v(p.x, land(p.x, p.y) + lift, p.y));
const arc = (a: V3, b: V3, up?: number, side = 0): V3[] => { const d = a.distanceTo(b), h = up ?? THREE.MathUtils.clamp(d * 0.2, 40, 560), P: V3[] = [], n = v(-(b.z - a.z), 0, b.x - a.x).normalize().multiplyScalar(side * d); for (let i = 0; i <= 72; i++) { const t = i / 72, p = a.clone().lerp(b, t); p.addScaledVector(n, 4 * t * (1 - t)); p.y += h * 4 * t * (1 - t); P.push(p); } return P; };
/** Where a topic's marker floats. */
export const pinPoint = (id: string): V3 => { const [x, h, z] = nodeById(id)!.pin; return v(x, land(x, z) + h, z); };

/** Who receives each slice of the bill, and where on the map they are found. */
const PAYEES: { seg: string; to: string; side?: number }[] = [
  { seg: 'wholesale-market', to: 'wholesale-market', side: 0.03 }, { seg: 'levies', to: 'levies', side: 0.10 }, { seg: 'duos', to: 'duos', side: -0.1 }, { seg: 'tnuos', to: 'tnuos', side: -0.06 }, { seg: 'bsuos', to: 'bsuos', side: -0.12 }, { seg: 'ccl-vat', to: 'ccl-vat' }, { seg: 'mop', to: 'mop' },
];

export class Overlay {
  scene = new THREE.Scene(); private sets: Record<'physical' | 'data' | 'money' | 'who', Flow[]> = { physical: [], data: [], money: [], who: [] };
  constructor(w: World) {
    const V = VOLTAGES, P = this.sets.physical, add = (set: Flow[], f: Flow) => { set.push(f); this.scene.add(f.mesh); };
    const line = (wires: V3[][], o: Opt, flip = false) => wires.forEach((x) => { if (x.length > 1) add(P, ribbon(flip ? [...x].reverse() : x, o)); });
    const hv = { thin: true, px: 3, speed: 170, gap: 210 };
    line(w.line400.phases, { ...hv, color: V.v400.color }); line(w.lineNuc.phases, { ...hv, color: V.v400.color }); line(w.lineNorth.phases, { ...hv, color: V.limit.color, speed: 70, gap: 120 }, true);
    line(w.line132.phases, { thin: true, color: V.v132.color, px: 2.8, speed: 120, gap: 120 }); line(w.line33, { thin: true, color: V.v33.color, px: 2.6, speed: 70, gap: 60 }); line(w.line11, { thin: true, color: V.v11.color, px: 2.6, speed: 60, gap: 50 });
    // Buried and subsea cables: dashed, and faintly visible through whatever covers them.
    const cable = (pts: [number, number][], color: string, px = 3.2) => add(P, ribbon(along(pts, 1.2), { color, px, dash: 46, gap: 190, speed: 110, ghost: 0.4, base: 0.75 }));
    const F = w.farm.positions, rows = new Map<number, V3[]>(); F.forEach((p) => { const k = Math.round(p.z / 700); rows.set(k, [...(rows.get(k) ?? []), p]); });
    rows.forEach((r) => { r.sort((a, b) => a.x - b.x); if (r.length > 1) add(P, ribbon(along([...r.map((p) => [p.x, p.z] as [number, number]), [-2230, 480]], 1.5, 40), { color: V.dc.color, px: 1.8, dash: 60, gap: 260, speed: 90, ghost: 0.3, base: 0.5 })); });
    cable([[-2230, 480], [-1500, 380], [-700, 210], [0, 90], [420, 40], [690, 40]], V.dc.color); cable([[-3600, 3300], [-2300, 2500], [-900, 1650], [60, 1240], [470, 1120]], V.dc.color);
    cable([[620, 1005], [610, 700], [700, 380], [790, 170]], V.v400.color); cable([[1080, -650], [1010, -470], [930, -250], [890, -90]], V.v400.color);
    cable([[2700, 620], [2790, 440], [3300, 330], [3600, 260], [3872, 310]], V.v33.color, 2.8); cable([[3130, 372], [3110, 290], [3150, 226]], V.v33.color, 2.8); cable([[5030, 372], [5090, 366], [5155, 352]], V.v11.color, 2.8);
    cable([[4362, 280], [4420, 170], [4470, 108], [4400, 20], [4384, -60], [4380, -150], [4560, -160], [4790, -178]], V.v11.color, 2.4);

    cable([[4339, 699], [4352, 672], [4420, 666], [4452, 600], [4476, 470], [4458, 340], [4364, 296]], V.v11.color, 2.8);

    const M = this.sets.money, seg = (id: string) => billBreakdown.segments.find((s) => s.nodeId === id)!;
    const cust = pinPoint('the-bill').add(v(0, -46, 0)), sup = pinPoint('supplier'), width = (p: number) => 2.4 + Math.sqrt(p) * 1.35;
    add(M, ribbon(arc(cust, sup, 120), { color: '#F2EEE6', px: width(100), speed: 90, gap: 120, ghost: 0.35, key: 'supplier the-bill', base: 0.8 }));
    for (const { seg: s, to, side } of PAYEES) add(M, ribbon(arc(sup, pinPoint(to), undefined, side), { color: seg(s).color, px: width(seg(s).percent), speed: 260, gap: 240, ghost: 0.3, key: s, base: 0.72 }));
    add(M, corridor(along([...L400], 0, 24), 62, seg('tnuos').color, 'tnuos')); add(M, corridor(along([...NORTH], 0, 24), 62, seg('tnuos').color, 'tnuos')); add(M, corridor(along([...NUC], 0, 24), 62, seg('tnuos').color, 'tnuos'));
    add(M, corridor(along([...L132], 0, 16), 34, seg('duos').color, 'duos')); add(M, corridor(along([...L33], 0, 12), 20, seg('duos').color, 'duos')); add(M, corridor(along([...L11], 0, 12), 16, seg('duos').color, 'duos'));

    // Readings on their way: customers' go to the data company and on to Elexon, power stations' go straight to Elexon. Each line starts at its topic's marker, so it can be traced to a meter.
    const Q = this.sets.data, co = v(5090, land(5090, 322) + 10, 322), hq = v(HQ.x, HQ.y + HQ.fh * HQ.floors + 3, HQ.z), send = (from: V3, k: keyof typeof READINGS, key: string, side = 0, to = k === 'site' ? co : hq, px = k === 'site' ? 3 : 3.4) => add(Q, ribbon(arc(from, to, undefined, side), { color: READINGS[k].color, px, speed: 300, gap: 150, ghost: 0.3, key, base: 0.5 }));
    for (const id of ['offshore-wind', 'nuclear', 'gas-generation', 'interconnectors', 'grid-supply-point']) send(pinPoint(id), 'plant', 'two-meters adding-up');
    for (const id of ['embedded-generation', 'anaerobic-digestion']) send(pinPoint(id), 'site', 'two-meters data-service');
    for (const [x, z] of [[4350, -250], [4480, -330], [4600, -190], [4700, -300], [4830, -120], [4560, 20], [5262, 430], [5385, 430], [5357, 326], [5215, 322]]) send(v(x, land(x, z) + 9, z), 'site', 'two-meters data-service metering-service');
    for (const [i, s] of [-0.1, 0, 0.1].entries()) send(co.clone().add(v(i * 9 - 9, 0, -12)), 'site', 'data-platform adding-up', s, hq.clone().add(v(i * 9 - 9, 0, 14)), 4.2);
    send(hq, 'site', 'data-platform', -0.1, pinPoint('supplier'));
    send(pinPoint('supplier'), 'trades', 'contracted-used imbalance-bill settlement-runs', 0.08);

    const W = this.sets.who, tie = (a: string, b: string, k: keyof typeof TIES) => add(W, ribbon(arc(pinPoint(a), pinPoint(b), 60), { color: TIES[k].color, px: 3, dash: 40, gap: 200, speed: 60, ghost: 0.4, key: `${a} ${b}`, base: 0.85 }));
    tie('desnz', 'neso', 'owns'); tie('desnz', 'lccc', 'owns'); tie('ofgem', 'neso', 'regulates'); tie('ofgem', 'network-owners', 'regulates'); tie('ofgem', 'codes', 'regulates'); tie('ofgem', 'elexon', 'regulates');
  }

  /** Choose what is showing. With a topic open, its own flow stays bright and the rest step back. */
  show(set: 'physical' | 'data' | 'money' | 'who' | null, active: string | null) {
    for (const [k, list] of Object.entries(this.sets)) { const match = !!active && list.some((f) => f.key.split(' ').includes(active)); for (const f of list) { const mine = !!active && f.key.split(' ').includes(active); f.want = k !== set ? 0 : !active || mine ? 1 : f.area ? 0 : match || k !== 'physical' ? 0.16 : 1; } }
  }
  update(t: number, dt: number, cam: THREE.PerspectiveCamera, px: number, res: THREE.Vector2, d: THREE.Texture, snap: boolean) {
    shared.uT.value = t; shared.uPx.value = px; shared.tD.value = d; shared.uRes.value.copy(res); shared.uN.value = cam.near; shared.uF.value = cam.far;
    for (const l of Object.values(this.sets)) for (const f of l) { f.on.value = snap ? f.want : THREE.MathUtils.damp(f.on.value, f.want, 5, dt); f.mesh.visible = f.on.value > 0.01; }
  }
}
