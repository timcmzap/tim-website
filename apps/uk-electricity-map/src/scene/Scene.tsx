import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { prepare } from '../world/folk';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as Impl } from 'three-stdlib';
import { World } from '../world/world';
import { Post } from '../world/post';
import { ground } from '../world/plan';
import { roomAt, METER } from '../world/indoors';
import { DOOR } from '../world/meterroom';
import { Dissolve } from './dissolve';
import { Overlay, land } from './overlay';
import { pins } from './pins';
import { setLandAt } from '../components/landAt';
import { useStore } from '../store';
import { nodeById } from '../data/content';
import type { ContentNode } from '../data/types';

type View = ContentNode['view'];
/** The establishing shot for each layer. */
const HOME: Record<'physical' | 'data' | 'money' | 'who' | 'tall', View> = {
  physical: { pos: [-1500, 420, 1500], target: [1100, 0, -150], fov: 42 },
  data: { pos: [5500, 140, 640], target: [5060, 0, 160], fov: 46 },
  money: { pos: [6350, 980, 2050], target: [3500, 0, -80], fov: 46 },
  who: { pos: [1700, 1350, 4300], target: [2050, 60, -250], fov: 54 },
  /** Upright screens look along the coast, so the sites stack up the picture. */
  tall: { pos: [-375, 484, 1731], target: [1500, 0, -300], fov: 46 },
};
const smooth = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
const toWorld = ([x, h, z]: readonly number[]) => new THREE.Vector3(x, land(x, z) + h, z);

/** The way in and out of the meter room. */
const doorway = () => toWorld([METER.x0 - 0.1, 1.62, DOOR.z]);

type Props = { theme: 'light' | 'dark'; reducedMotion: boolean; phone: boolean; sheet: boolean; onLost: () => void };
/** An open sheet covers the lower half of an upright phone; the controls take a strip off the top. */
const SHEET = 0.5, STRIP = 58;

function Inner({ theme, reducedMotion, phone, sheet, onLost }: Props) {
  // Decided once. Rotating a phone or resizing a window must not rebuild the world.
  const [quality] = useState<'low' | 'high'>(() => (phone || (window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700) ? 'low' : 'high')), { gl, scene, camera, size, setDpr } = useThree(), cam = camera as THREE.PerspectiveCamera;
  const controls = useRef<Impl>(null), [ready, setReady] = useState(false);
  const post = useMemo(() => new Post(gl, quality === 'high'), [gl, quality]), world = useMemo(() => new World(gl, scene, quality), [gl, scene, quality]);
  const overlay = useRef<Overlay | null>(null), flight = useRef<{ p0: THREE.Vector3; p1: THREE.Vector3; t0: THREE.Vector3; t1: THREE.Vector3; f0: number; f1: number; t: number; dur: number; hump: number; path?: THREE.Curve<THREE.Vector3> } | null>(null);
  const fade = useMemo(() => new Dissolve(gl), [gl]), cut = useRef<(() => void) | null>(null);
  const { mode, lens, activeId, clean, homeTick } = useStore(), set = mode === 'commercial' ? lens : mode;
  const shift = useRef({ x: 0, y: 0 }), pace = useRef({ dpr: Math.min(window.devicePixelRatio, 2), n: 0, sum: 0, hold: 0, was: 0, from: 0, stuck: 0, idle: false, late: 0 });
  // The canvas stops where an open sheet begins; `tall` is the height of the whole map.
  const tall = useRef(0), rest = useRef({ since: 0, owed: 0, seen: new THREE.Matrix4() });
  useEffect(() => { const w = gl.domElement.closest<HTMLElement>('.uem-canvas-wrap'); if (!w) return; const f = () => { tall.current = w.clientHeight; }; f(); const o = new ResizeObserver(f); o.observe(w); return () => o.disconnect(); }, [gl]);
  // `fov` is what a view asks for. On an upright phone the picture is taller than the part you can see, so the lens opens by `grow` to fit the view into that part.
  const lensRef = useRef({ fov: 42, grow: 1, topic: false });
  useEffect(() => { const el = gl.domElement, f = (e: Event) => { e.preventDefault(); onLost(); }; el.addEventListener('webglcontextlost', f); return () => el.removeEventListener('webglcontextlost', f); }, [gl]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let dead = false; const { setProgress } = useStore.getState(); shots.current = 0;
    (async () => {
      world.initLights(); scene.add(world.group); const S = world.steps(theme);
      let drawn = 0; // let the bar move a few times a second, but don't wait for the screen after every small job
      for (let i = 0; i < S.length; i++) { if (performance.now() - drawn > 90) { setProgress(i / S.length, S[i][0]); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); drawn = performance.now(); } if (dead) return; await S[i][1](); if (dead) return; if (i) post.warm(() => world.warm(cam)); }
      // New arrivals: shaders first, then one picture at a time, then they appear.
      prepare.run = async (o) => { let p: Promise<unknown> = Promise.resolve(); post.warm(() => { p = gl.compileAsync(o, cam, scene); }); const maps = new Set<THREE.Texture>(); o.traverse((c) => { for (const m of [(c as THREE.Mesh).material ?? []].flat() as THREE.MeshStandardMaterial[]) for (const t of [m.map, m.normalMap]) if (t) maps.add(t); }); await p; for (const t of maps) { gl.initTexture(t); await new Promise((r) => setTimeout(r, 30)); } };
      overlay.current = new Overlay(world); gl.compile(overlay.current.scene, cam); setLandAt(land); setReady(true);
    })();
    return () => { dead = true; scene.remove(world.group); };
  }, [world]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) world.setTheme(theme); }, [theme, ready, world]);
  // The loading screen lifts once the first pictures have been drawn behind it, not before.
  const shots = useRef(0), lift = () => { if (++shots.current === 3) { useStore.getState().setReady(); (window as never as { __uemReady: boolean }).__uemReady = true; } };

  const home = () => HOME[set === 'physical' && size.width < (tall.current || size.height) * 0.8 ? 'tall' : set];
  const indoors = useRef(0), close = useRef(false), swing = useRef<[number, number]>([-0.72, 0.95]);
  const fly = (v: View, instant = false, topic = true) => {
    const L = lensRef.current; cut.current = null;
    const c = controls.current; if (!c) return; const p1 = toWorld(v.pos), t1 = toWorld(v.target); let f1 = v.fov ?? 40;
    // On an upright phone, open the lens until the picture is as wide as it needs to be.
    const fit = !(sheet && topic), asp = size.width / (tall.current || size.height); if (fit && asp < 1) f1 = Math.min(64, Math.max(f1, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(f1 * 0.36)) / asp))));
    // Tall screens see less to either side, so step back to keep the subject in frame.
    const aspect = asp; if (fit && aspect < 1 && !v.inside) { p1.sub(t1).multiplyScalar(1 + (1 - aspect) * 0.7).add(t1); f1 = Math.min(f1 + 6, 56); }
    const settle = () => { L.topic = topic; indoors.current = v.inside ?? 0; close.current = p1.distanceTo(t1) < 14; const a = Math.atan2(p1.x - t1.x, p1.z - t1.z), s = v.swing ?? 0.22; swing.current = (v.inside ?? 0) > 3 ? [a - s, a + s] : [-0.72, 0.95]; };
    const from = roomAt(cam.position, 0.3), to = roomAt(p1, 0.3), d0 = cam.position.distanceTo(p1);
    // Rooms are entered by a door or a dissolve, never through a wall.
    if (!instant && !reducedMotion && from !== to && !((from ?? to) === METER && (!from || !to) && d0 < 60)) {
      cut.current = () => { settle(); const p0 = p1.clone().addScaledVector(p1.clone().sub(t1), to ? 0.1 : 0.16); cam.position.copy(p0); c.target.copy(t1); L.fov = f1; flight.current = { p0, p1, t0: t1.clone(), t1, f0: f1, f1, t: 0, dur: 2.2, hump: 0 }; };
      return;
    }
    settle();
    if (instant || reducedMotion) {
      // Let go of the last room's limits first, or they pull the camera out of place.
      c.minDistance = 0.3; c.maxDistance = 6500; c.minAzimuthAngle = -Infinity; c.maxAzimuthAngle = Infinity;
      cam.position.copy(p1); c.target.copy(t1); L.fov = f1; c.update(); flight.current = null; return; }
    const d = cam.position.distanceTo(p1); flight.current = { p0: cam.position.clone(), p1, t0: c.target.clone(), t1, f0: L.fov, f1, t: 0, dur: THREE.MathUtils.clamp(1.3 + d / 1900, 1.3, 3.8), hump: d > 500 ? Math.min(d * 0.13, 380) : 0, path: from !== to ? new THREE.CatmullRomCurve3([cam.position.clone(), doorway(), p1], false, 'centripetal') : undefined }; if (from !== to) flight.current.dur = 2.6;
  };
  const first = useRef(true), tmp = useRef(new THREE.Vector3()), bars = useRef<{ at: number; list: [number, number, number, number][] }>({ at: 0, list: [] });
  useEffect(() => { if (!ready) return; const n = nodeById(activeId); if (n) fly(n.view, first.current); else if (first.current) fly(home(), true, false); first.current = false; }, [activeId, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const last = useRef(set + homeTick); useEffect(() => { if (!ready || last.current === set + homeTick) return; last.current = set + homeTick; if (!useStore.getState().activeId) fly(home(), false, false); }, [set, homeTick, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { overlay.current?.show(clean ? null : set, activeId); }, [set, activeId, clean, ready]);
  useEffect(() => { const c = controls.current; if (!c) return; const stop = () => { flight.current = null; }; c.addEventListener('start', stop); return () => c.removeEventListener('start', stop); }, [ready]);
  // Scrolling the page should not zoom the map until you have shown you want to use it.
  useEffect(() => { const el = gl.domElement.closest('.uem-canvas-wrap') ?? gl.domElement; const z = (on: boolean) => () => { if (controls.current) controls.current.enableZoom = on || phone || !!document.fullscreenElement; }; const a = z(true), b = z(false); el.addEventListener('pointerdown', a); el.addEventListener('pointerleave', b); return () => { el.removeEventListener('pointerdown', a); el.removeEventListener('pointerleave', b); }; }, [gl, phone]);

  useEffect(() => { if (!import.meta.env.DEV) return; Object.assign(window, { __uem: { world, post, gl, scene, camera, overlay, store: useStore, pace: pace.current, setDpr, view(o: { pos: number[]; target: number[]; fov?: number; g?: boolean }) { flight.current = null; if (o.g) { o.pos[1] += ground(o.pos[0], o.pos[2]); o.target[1] += ground(o.target[0], o.target[2]); } cam.position.fromArray(o.pos); controls.current!.target.fromArray(o.target); lensRef.current.fov = o.fov ?? 38; lensRef.current.topic = false; controls.current!.update(); } } }); });

  useFrame(({ clock }, dtRaw) => {
    if (!ready || !controls.current) return;
    // When nothing but the flows and rotors is moving, a phone draws every other frame. It stays cooler, and so stays fast.
    const Z = rest.current; Z.since += dtRaw; Z.owed += dtRaw; if (flight.current || !cam.matrixWorld.equals(Z.seen)) Z.since = 0; Z.seen.copy(cam.matrixWorld);
    const idle = phone && Z.since > 0.6; if (idle && Z.owed < 0.03) return; const step = Z.owed; Z.owed = 0;
    const H = tall.current || size.height, c = controls.current, dt = Math.min(step, 0.1), t = reducedMotion ? 8 : clock.elapsedTime, F = flight.current;
    if (F) {
      F.t = Math.min(F.t + dt / F.dur, 1); const e = smooth(F.t); if (F.path) F.path.getPointAt(e, cam.position); else cam.position.lerpVectors(F.p0, F.p1, e); cam.position.y += Math.sin(Math.PI * e) * F.hump; c.target.lerpVectors(F.t0, F.t1, smooth(Math.min(F.t * 1.12, 1))); lensRef.current.fov = THREE.MathUtils.lerp(F.f0, F.f1, e); if (F.t >= 1) flight.current = null;
    }
    // Stay over the map and out of the ground.
    c.target.x = THREE.MathUtils.clamp(c.target.x, -3600, 6400); c.target.z = THREE.MathUtils.clamp(c.target.z, -3700, 3400); const room = roomAt(cam.position, 0.3), held = indoors.current > 0 && !flight.current, floor = land(cam.position.x, cam.position.z) + (room ? 0.5 : 1.5);
    // Indoors you can lean in and look round, but not walk through a wall.
    c.minDistance = indoors.current || flight.current ? 0.3 : close.current ? 1 : 5; c.maxDistance = held ? indoors.current : 6500; c.minAzimuthAngle = held ? swing.current[0] : -Infinity; c.maxAzimuthAngle = held ? swing.current[1] : Infinity; c.enablePan = !held; if (cam.position.y < floor) cam.position.y = floor; c.update();
    const d = cam.position.distanceTo(c.target); cam.near = room ? 0.06 : THREE.MathUtils.clamp(d * 0.02, 0.25, 12); cam.far = 45000;
    // Slide the picture out from under the panel.
    const open = !!activeId && !clean, seen = H * (1 - SHEET) - STRIP * 0.5, wx = open && !sheet ? (phone ? Math.min(size.width * 0.42, 380) / 2 : 205) : 0, wy = open && sheet ? (H * SHEET - STRIP) / 2 : 0, S = shift.current, k = reducedMotion ? 99 : 5;
    const L = lensRef.current, full = sheet && L.topic ? H / seen : 1; L.grow = THREE.MathUtils.damp(L.grow, open || full === 1 ? full : 1 + (full - 1) * 0.5, k, dt); cam.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(L.fov / 2)) * L.grow));
    S.x = THREE.MathUtils.damp(S.x, wx, k, dt); S.y = THREE.MathUtils.damp(S.y, wy, k, dt); cam.setViewOffset(size.width, H, S.x, S.y, size.width, size.height);
    const buf = gl.getDrawingBufferSize(new THREE.Vector2()), rows = (buf.y * H) / size.height, px = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / rows;
    world.topic = activeId; world.layer = mode; world.still = reducedMotion; world.update(t, cam, c.target, rows); post.exposure = world.exposure; post.reach = room ? 0.1 : 1; post.focusTint = THREE.MathUtils.damp(post.focusTint, !clean && !room && mode !== 'physical' ? (mode === 'data' ? 0.4 : 0.5) : 0, reducedMotion ? 99 : 4, dt); post.render(scene, cam, t);
    if (overlay.current && !room) { overlay.current.update(t, dt, cam, px * gl.getPixelRatio(), buf, post.depth, reducedMotion); gl.setRenderTarget(null); const ac = gl.autoClear; gl.autoClear = false; gl.render(overlay.current.scene, cam); gl.autoClear = ac; }
    if (cut.current) { fade.take(); cut.current(); cut.current = null; } else fade.draw(dt);
    if (shots.current < 3) lift();
    if (!clean) {
      const now = performance.now(), B = bars.current; if (now - B.at > 250) { B.at = now; const wrap = gl.domElement.closest('.uem-canvas-wrap')!, o = wrap.getBoundingClientRect(); B.list = [...wrap.querySelectorAll('.uem-top > *, .uem-close, .uem-switch, .uem-key, .uem-tools__row, .uem-panel')].filter((e) => !e.classList.contains('uem-switchgroup')).map((e) => { const r = e.getBoundingClientRect(); return [r.left - o.left - 4, r.top - o.top - 4, r.right - o.left + 4, r.bottom - o.top + 4]; }); }
      pins.place(cam, tmp.current, size.width, size.height, B.list, room ? 0 : activeId ? Math.max(d * 3.2, 160) : 1e9);
    }
    // Keep it smooth: try resolution first, and if that buys nothing drop fine detail instead.
    const p = pace.current; if (p.idle !== idle) { p.idle = idle; p.n = 0; p.sum = 0; p.was = 0; } if (p.hold < 2) p.hold += step; else if (step < 0.25) { p.sum += step; if (++p.n === 30) {
      const ms = (p.sum / 30) * 1000, late = ms > (idle ? 42 : phone ? 25 : 23), slow = late && (!phone || p.late > 0), lo = phone ? 1.15 : 1; p.n = 0; p.sum = 0; p.late = late ? p.late + 1 : 0;
      if (p.was && ms > p.was * 0.93) { p.dpr = p.from; setDpr(p.dpr); p.stuck = clock.elapsedTime + 20; } p.was = 0;
      if (slow && p.dpr > lo && clock.elapsedTime > p.stuck) { p.was = ms; p.from = p.dpr; p.dpr = Math.max(lo, p.dpr * (ms > 40 ? 0.75 : 0.87)); setDpr(p.dpr); p.hold = 1; }
      else if (ms > (phone ? 30 : 36) && slow && world.thrift < (phone ? 1.5 : 5)) { world.thrift *= 1.6; p.hold = 1; } } }
  }, 1);
  return <OrbitControls ref={controls} makeDefault enableDamping={!reducedMotion} dampingFactor={0.09} maxDistance={6500} minDistance={5} maxPolarAngle={Math.PI * 0.497} zoomToCursor screenSpacePanning={false} rotateSpeed={0.55} zoomSpeed={0.8} />;
}

export default function Scene({ shown, ...p }: Props & { shown: boolean }) {
  const box = useRef<HTMLDivElement>(null), [seen, setSeen] = useState(true), covered = useStore((s) => !!s.activeId && !s.clean && s.ready) && p.sheet;
  useEffect(() => { const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting)); if (box.current) o.observe(box.current); return () => o.disconnect(); }, []);
  return (
    <div ref={box} className="uem-canvas" style={covered ? { bottom: `calc(${SHEET * 100}% - 18px)` } : undefined} aria-hidden="true">
      <Canvas frameloop={seen && shown ? 'always' : 'never'} shadows={{ type: THREE.PCFSoftShadowMap }} dpr={[1, 2]} camera={{ position: [-1500, 420, 1500], fov: 42, near: 2, far: 45000 }} gl={{ antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance', toneMapping: THREE.NoToneMapping }}>
        <Inner {...p} />
      </Canvas>
    </div>
  );
}
