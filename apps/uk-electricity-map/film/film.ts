/**
 * Films the map. Every frame is a pure function of time, so a frame can be
 * rendered as slowly as it needs and the result still plays smoothly.
 *   /film/index.html?cut=physical   ->  window.film.draw(seconds)
 * Development only: nothing here is part of the published page.
 */
import * as THREE from 'three';
import { World } from '../src/world/world';
import { Post } from '../src/world/post';
import { Overlay, land, type Flow } from '../src/scene/overlay';
import * as physical from './physical';
import * as money from './money';
import type { Cut, Shot } from './types';

const q = new URLSearchParams(location.search), W = +(q.get('w') ?? 1080), H = +(q.get('h') ?? 1350), SS = +(q.get('ss') ?? 2);
const cut: Cut = (q.get('cut') === 'money' ? money : physical).cut;
const stage = document.getElementById('stage')!; stage.style.width = W + 'px'; stage.style.height = H + 'px';
const canvas = document.createElement('canvas'); stage.append(canvas);
const gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
gl.setPixelRatio(SS); gl.setSize(W, H, false); gl.toneMapping = THREE.NoToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, W / H, 1, 45000), post = new Post(gl, true), world = new World(gl, scene, 'high');
let overlay: Overlay; let flows: Record<string, Flow[]>;
const el = (cls: string, html = '', up: HTMLElement = stage) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; up.append(e); return e; };
el('scrim t'); el('scrim b');
const caps = cut.captions.map((c) => ({ c, e: el('cap' + (c.big ? ' big' : ''), `${c.n ? `<span class="n">${c.n}</span>` : ''}<h1>${c.h}</h1>${c.p ? `<p>${c.p}</p>` : ''}${c.url ? `<div class="url">${c.url}</div>` : ''}`) }));
const labs = cut.labels.map((l) => ({ l, s: el('stalk'), e: el('lab', `<i style="background:${l.color}"></i>${l.text}`) }));
const foot = el('foot'), widget = el('', '', foot), src = el('src', '', foot), ui = cut.widget(widget);

const clamp = THREE.MathUtils.clamp, ease = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, out = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const V = ([x, h, z]: number[]) => new THREE.Vector3(x, land(x, z) + h, z);
const paths = new Map<Shot, { p: THREE.CatmullRomCurve3 | null; t: THREE.CatmullRomCurve3 | null; keys: { p: THREE.Vector3; t: THREE.Vector3; f: number }[] }>();
function path(s: Shot) {
  let r = paths.get(s); if (r) return r; const keys = s.keys.map((k) => ({ p: V(k.pos), t: V(k.target), f: k.fov ?? 42 }));
  const c = (a: THREE.Vector3[]) => (a.length > 2 ? new THREE.CatmullRomCurve3(a, false, 'centripetal') : null);
  r = { p: c(keys.map((k) => k.p)), t: c(keys.map((k) => k.t)), keys }; paths.set(s, r); return r;
}
const hex = (f: Flow) => { const c = (f.mesh.material as THREE.ShaderMaterial).uniforms.uC.value as THREE.Vector3; return '#' + c.toArray().map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase(); };
const tgt = new THREE.Vector3(), focus = new THREE.Vector3(); let lastShot: Shot | null = null;

const arcs = new Map<Flow, Record<'low' | 'high', { a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute; t: THREE.BufferAttribute | THREE.InterleavedBufferAttribute }>>();
const foot3 = (p: THREE.Vector3) => { const g = land(p.x, p.z); return g + Math.min(26, (p.y - g) * 0.5); };

function draw(t: number) {
  const s = cut.shots.find((x) => t < x.end) ?? cut.shots[cut.shots.length - 1], i = cut.shots.indexOf(s), t0 = i ? cut.shots[i - 1].end : 0;
  const u = (t - t0) / (s.end - t0), { p, t: tc, keys } = path(s), k = s.ease ? ease(u) : u, a = keys[0], b = keys[keys.length - 1];
  p ? p.getPoint(k, cam.position) : cam.position.lerpVectors(a.p, b.p, k); tc ? tc.getPoint(k, tgt) : tgt.lerpVectors(a.t, b.t, k);
  cam.position.y = Math.max(cam.position.y, land(cam.position.x, cam.position.z) + 1.5);
  cam.fov = THREE.MathUtils.lerp(a.f, b.f, k); cam.lookAt(tgt); cam.updateProjectionMatrix();
  const d = cam.position.distanceTo(tgt); cam.near = clamp(d * 0.02, 0.25, 12); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // One shadow map per shot, so shadows never re-snap while the camera moves.
  focus.copy(V(s.focus ?? s.keys[Math.floor(s.keys.length / 2)].target)); const R = s.radius ?? 600, pos = cam.position, base = THREE.Vector3.prototype.distanceTo;
  pos.distanceTo = function (this: THREE.Vector3, o: THREE.Vector3) { return o === focus ? R / 0.95 : base.call(this, o); } as never;
  const buf = gl.getDrawingBufferSize(new THREE.Vector2()), cutNow = s !== lastShot;
  // Tree detail is settled once per shot, from its middle, so nothing changes shape on screen.
  if (cutNow) { const g = world.veg as never as { last: THREE.Vector3; update: World['veg']['update'] }, real = Object.getPrototypeOf(g).update as World['veg']['update']; g.last.set(1e9, 0, 0); if (s.live) g.update = real; else { const m = p ? p.getPoint(0.5) : a.p.clone().lerp(b.p, 0.5); real.call(g as never, m, focus); g.update = () => false; } }
  world.update(t + 20, cam, focus, buf.y); if (cutNow) world.refreshShadows(); lastShot = s;
  post.exposure = world.exposure * (s.exposure ?? cut.exposure ?? 1); post.focusTint = cut.tint; post.render(scene, cam, t);
  // Flows: each is on, dimmed or partly drawn, as the shot asks.
  overlay.update(t + 20, 1, cam, ((2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / H) * cut.lineScale, buf, post.depth, true);
  for (const [set, list] of Object.entries(flows)) for (const f of list) {
    const o = set === cut.set ? cut.flow(f.key, !!f.area, t, hex(f)) : { on: 0, draw: 1 }; f.on.value = o.on; f.mesh.visible = o.on > 0.01 && o.draw > 0;
    const r = arcs.get(f)?.[t >= 53 ? 'high' : 'low']; if (r) { f.mesh.geometry.setAttribute('position', r.a); f.mesh.geometry.setAttribute('aT', r.t); }
    const n = f.mesh.geometry.index!.count, stride = f.area ? 48 : 6; f.mesh.geometry.setDrawRange(0, Math.floor((n / stride) * o.draw) * stride);
  }
  gl.setRenderTarget(null); gl.autoClear = false; gl.render(overlay.scene, cam); gl.autoClear = true;
  // Words
  for (const { c, e } of caps) { const i0 = out((t - c.at) / 0.45), o1 = 1 - clamp((t - c.end + 0.2) / 0.2, 0, 1), first = c.at === 0; e.style.opacity = String(t < c.at || t >= c.end ? 0 : (first ? 1 : i0) * (c.end >= cut.length ? 1 : o1)); e.style.transform = `translateY(${first ? 0 : (1 - i0) * 26}px)`; }
  for (const { l, e, s: st } of labs) {
    const on = t >= l.at && t < l.end, o = on ? Math.min(out((t - l.at) / 0.35), 1 - clamp((t - l.end + 0.2) / 0.2, 0, 1)) : 0; const v = V(l.pos), n = v.clone().project(cam), x = (n.x * 0.5 + 0.5) * W, y = (0.5 - n.y * 0.5) * H, vis = n.z < 1 && on ? o : 0;
    const h = l.stalk ?? 70; e.style.opacity = st.style.opacity = String(vis); st.style.height = h + 'px'; st.style.transform = `translate(${x}px,${y - h}px)`; e.style.transform = `translate(${x}px,${y - h}px) translate(${l.side === 'left' ? '-88%' : l.side === 'right' ? '-12%' : '-50%'},-100%)`;
  }
  const S = cut.captions.find((c) => t >= c.at && t < c.end)?.src ?? ''; if (src.innerHTML !== S) src.innerHTML = S;
  ui(t); gl.getContext().finish();
}
(async () => {
  world.initLights(); scene.add(world.group); for (const [, f] of world.steps(cut.theme ?? 'light')) f(); world.setTheme(cut.theme ?? 'light');
  overlay = new Overlay(world); flows = (overlay as never as { sets: Record<string, Flow[]> }).sets;
  // Payment arcs land on the ground here, and fly low when one is shown alone so they pass beneath the words.
  if (cut.set === 'money') for (const f of flows.money) if (!f.area) {
    const g = f.mesh.geometry, P = g.attributes.position as THREE.BufferAttribute, T = g.attributes.aT as THREE.BufferAttribute, n = P.count / 2, A = new THREE.Vector3().fromBufferAttribute(P, 0), B = new THREE.Vector3().fromBufferAttribute(P, P.count - 1);
    const make = (k: number) => { const pts = Array.from({ length: n }, (_, i) => { const u = i / (n - 1), p = new THREE.Vector3().fromBufferAttribute(P, i * 2), hump = p.y - THREE.MathUtils.lerp(A.y, B.y, u); p.y = THREE.MathUtils.lerp(foot3(A), foot3(B), u) + hump * k; return p; });
      const a = P.clone(), t = T.clone(); pts.forEach((p, i) => { const d = pts[Math.min(i + 1, n - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize(); for (const j of [0, 1]) { a.setXYZ(i * 2 + j, p.x, p.y, p.z); t.setXYZ(i * 2 + j, d.x, d.y, d.z); } }); return { a, t }; };
    const short = f.key.startsWith('supplier'); arcs.set(f, { low: make(short ? 1 : 0.22), high: make(short ? 1 : 0.8) });
  }
  await document.fonts.load('600 40px "Space Grotesk"'); await document.fonts.load('500 40px Inter'); await document.fonts.load('600 40px Inter'); await document.fonts.ready;
  draw(0); Object.assign(window, { film: { draw, cut, length: cut.length, at: (o: number[]) => V(o).toArray() }, filmReady: true });
})();
