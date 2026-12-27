import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as Impl } from 'three-stdlib';
import { World } from '../world/world';
import { Post } from '../world/post';
import { ground } from '../world/plan';
import { Overlay, land } from './overlay';
import { pins } from './pins';
import { setLandAt } from '../components/landAt';
import { useStore } from '../store';
import { nodeById } from '../data/content';
import type { ContentNode } from '../data/types';

type View = ContentNode['view'];
/** The establishing shot for each layer. */
const HOME: Record<'physical' | 'money' | 'who' | 'tall', View> = {
  physical: { pos: [-1500, 420, 1500], target: [1100, 0, -150], fov: 42 },
  money: { pos: [6350, 980, 2050], target: [3500, 0, -80], fov: 46 },
  who: { pos: [1700, 1350, 4300], target: [2050, 60, -250], fov: 54 },
  /** Upright screens look inland along the line, so the sites stack up the picture. */
  tall: { pos: [150, 900, 3300], target: [1750, 0, -350], fov: 46 },
};
const smooth = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
const toWorld = ([x, h, z]: readonly number[]) => new THREE.Vector3(x, land(x, z) + h, z);

type Props = { theme: 'light' | 'dark'; reducedMotion: boolean; isMobile: boolean };

function Inner({ theme, reducedMotion, isMobile }: Props) {
  // Decided once. Rotating a phone or resizing a window must not rebuild the world.
  const [quality] = useState<'low' | 'high'>(() => (isMobile || (window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700) ? 'low' : 'high')), { gl, scene, camera, size, setDpr } = useThree(), cam = camera as THREE.PerspectiveCamera;
  const controls = useRef<Impl>(null), [ready, setReady] = useState(false);
  const post = useMemo(() => new Post(gl, quality === 'high'), [gl, quality]), world = useMemo(() => new World(gl, scene, quality), [gl, scene, quality]);
  const overlay = useRef<Overlay | null>(null), flight = useRef<{ p0: THREE.Vector3; p1: THREE.Vector3; t0: THREE.Vector3; t1: THREE.Vector3; f0: number; f1: number; t: number; dur: number; hump: number } | null>(null);
  const { mode, lens, activeId, clean, homeTick } = useStore(), set = mode === 'physical' ? 'physical' : lens;
  const shift = useRef({ x: 0, y: 0 }), pace = useRef({ dpr: Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2), n: 0, sum: 0, hold: 0 });

  useEffect(() => {
    let dead = false; const { setProgress, setReady: done } = useStore.getState();
    (async () => {
      world.initLights(); scene.add(world.group); const S = world.steps(theme);
      for (let i = 0; i < S.length; i++) { setProgress(i / S.length, S[i][0]); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); if (dead) return; S[i][1](); }
      overlay.current = new Overlay(world); setLandAt(land); setReady(true); done(); (window as never as { __uemReady: boolean }).__uemReady = true;
    })();
    return () => { dead = true; scene.remove(world.group); };
  }, [world]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) world.setTheme(theme); }, [theme, ready, world]);

  const home = () => HOME[set === 'physical' && size.width < size.height * 0.8 ? 'tall' : set];
  const fly = (v: View, instant = false) => {
    const c = controls.current; if (!c) return; const p1 = toWorld(v.pos), t1 = toWorld(v.target); let f1 = v.fov ?? 40;
    // On an upright phone, open the lens until the picture is as wide as it needs to be.
    const asp = size.width / size.height; if (asp < 1) f1 = Math.min(64, Math.max(f1, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(f1 * 0.36)) / asp))));
    // Tall screens see less to either side, so step back to keep the subject in frame.
    const aspect = size.width / size.height; if (aspect < 1) { p1.sub(t1).multiplyScalar(1 + (1 - aspect) * 0.7).add(t1); f1 = Math.min(f1 + 6, 56); }
    if (instant || reducedMotion) { cam.position.copy(p1); c.target.copy(t1); cam.fov = f1; cam.updateProjectionMatrix(); c.update(); flight.current = null; return; }
    const d = cam.position.distanceTo(p1); flight.current = { p0: cam.position.clone(), p1, t0: c.target.clone(), t1, f0: cam.fov, f1, t: 0, dur: THREE.MathUtils.clamp(1.3 + d / 1900, 1.3, 3.8), hump: d > 500 ? Math.min(d * 0.13, 380) : 0 };
  };
  const first = useRef(true), tmp = useRef(new THREE.Vector3()), bars = useRef<{ at: number; list: [number, number, number, number][] }>({ at: 0, list: [] });
  useEffect(() => { if (!ready) return; const n = nodeById(activeId); if (n) fly(n.view, first.current); else if (first.current) fly(home(), true); first.current = false; }, [activeId, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const last = useRef(set + homeTick); useEffect(() => { if (!ready || last.current === set + homeTick) return; last.current = set + homeTick; if (!useStore.getState().activeId) fly(home()); }, [set, homeTick, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { overlay.current?.show(clean ? null : set, activeId); }, [set, activeId, clean, ready]);
  useEffect(() => { const c = controls.current; if (!c) return; const stop = () => { flight.current = null; }; c.addEventListener('start', stop); return () => c.removeEventListener('start', stop); }, [ready]);
  // Scrolling the page should not zoom the map until you have shown you want to use it.
  useEffect(() => { const el = gl.domElement.closest('.uem-canvas-wrap') ?? gl.domElement; const z = (on: boolean) => () => { if (controls.current) controls.current.enableZoom = on || !!document.fullscreenElement; }; const a = z(true), b = z(false); el.addEventListener('pointerdown', a); el.addEventListener('pointerleave', b); return () => { el.removeEventListener('pointerdown', a); el.removeEventListener('pointerleave', b); }; }, [gl]);

  useEffect(() => { if (!import.meta.env.DEV) return; Object.assign(window, { __uem: { world, post, gl, scene, camera, overlay, store: useStore, view(o: { pos: number[]; target: number[]; fov?: number; g?: boolean }) { flight.current = null; if (o.g) { o.pos[1] += ground(o.pos[0], o.pos[2]); o.target[1] += ground(o.target[0], o.target[2]); } cam.position.fromArray(o.pos); controls.current!.target.fromArray(o.target); cam.fov = o.fov ?? 38; cam.updateProjectionMatrix(); controls.current!.update(); } } }); });

  useFrame(({ clock }, dtRaw) => {
    if (!ready || !controls.current) return; const c = controls.current, dt = Math.min(dtRaw, 0.1), t = reducedMotion ? 8 : clock.elapsedTime, F = flight.current;
    if (F) {
      F.t = Math.min(F.t + dt / F.dur, 1); const e = smooth(F.t); cam.position.lerpVectors(F.p0, F.p1, e); cam.position.y += Math.sin(Math.PI * e) * F.hump; c.target.lerpVectors(F.t0, F.t1, smooth(Math.min(F.t * 1.12, 1))); cam.fov = THREE.MathUtils.lerp(F.f0, F.f1, e); if (F.t >= 1) flight.current = null;
    }
    // Stay over the map and out of the ground.
    c.target.x = THREE.MathUtils.clamp(c.target.x, -3600, 6400); c.target.z = THREE.MathUtils.clamp(c.target.z, -3700, 3400); const floor = land(cam.position.x, cam.position.z) + 1.5; if (cam.position.y < floor) cam.position.y = floor; c.update();
    const d = cam.position.distanceTo(c.target); cam.near = THREE.MathUtils.clamp(d * 0.02, 0.25, 12); cam.far = 45000;
    // Slide the picture out from under the panel.
    const open = !!activeId && !clean, wx = open && !isMobile && size.width > 760 ? 205 : 0, wy = open && isMobile ? size.height * 0.24 : 0, S = shift.current, k = reducedMotion ? 99 : 5;
    S.x = THREE.MathUtils.damp(S.x, wx, k, dt); S.y = THREE.MathUtils.damp(S.y, wy, k, dt); cam.setViewOffset(size.width, size.height, S.x, S.y, size.width, size.height);
    const buf = gl.getDrawingBufferSize(new THREE.Vector2()), px = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / buf.y;
    world.update(t, cam, c.target, buf.y); post.exposure = world.exposure; post.focusTint = THREE.MathUtils.damp(post.focusTint, !clean && mode === 'commercial' ? 0.5 : 0, reducedMotion ? 99 : 4, dt); post.render(scene, cam, t);
    if (overlay.current) { overlay.current.update(t, dt, cam, px * gl.getPixelRatio(), buf, post.depth, reducedMotion); gl.setRenderTarget(null); const ac = gl.autoClear; gl.autoClear = false; gl.render(overlay.current.scene, cam); gl.autoClear = ac; }
    if (!clean) {
      const now = performance.now(), B = bars.current; if (now - B.at > 250) { B.at = now; const wrap = gl.domElement.closest('.uem-canvas-wrap')!, o = wrap.getBoundingClientRect(); B.list = [...wrap.querySelectorAll('.uem-top > *, .uem-switch, .uem-key, .uem-tools__row, .uem-panel')].filter((e) => !e.classList.contains('uem-switchgroup')).map((e) => { const r = e.getBoundingClientRect(); return [r.left - o.left - 4, r.top - o.top - 4, r.right - o.left + 4, r.bottom - o.top + 4]; }); }
      pins.place(cam, tmp.current, size.width, size.height, B.list, activeId ? Math.max(d * 3.2, 160) : 1e9);
    }
    // Give up resolution before giving up smoothness.
    const p = pace.current; if (p.hold < 2) p.hold += dtRaw; else if (dtRaw < 0.25) { p.sum += dtRaw; if (++p.n === 45) { const ms = (p.sum / 45) * 1000, lo = isMobile ? 0.75 : 1; if (ms > (isMobile ? 36 : 23) && p.dpr > lo) { p.dpr = Math.max(lo, p.dpr * (ms > 40 ? 0.75 : 0.87)); setDpr(p.dpr); p.hold = 1; } else if (ms > 36 && world.thrift < 5) { world.thrift *= 1.6; p.hold = 1; } p.n = 0; p.sum = 0; } }
  }, 1);
  return <OrbitControls ref={controls} makeDefault enableDamping={!reducedMotion} dampingFactor={0.09} maxDistance={6500} minDistance={5} maxPolarAngle={Math.PI * 0.497} zoomToCursor screenSpacePanning={false} rotateSpeed={0.55} zoomSpeed={0.8} />;
}

export default function Scene(p: Props) {
  const box = useRef<HTMLDivElement>(null), [seen, setSeen] = useState(true);
  useEffect(() => { const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting)); if (box.current) o.observe(box.current); return () => o.disconnect(); }, []);
  return (
    <div ref={box} className="uem-canvas" aria-hidden="true">
      <Canvas frameloop={seen ? 'always' : 'never'} shadows={{ type: THREE.PCFSoftShadowMap }} dpr={p.isMobile ? [1, 1.5] : [1, 2]} camera={{ position: [-1500, 420, 1500], fov: 42, near: 2, far: 45000 }} gl={{ antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance', toneMapping: THREE.NoToneMapping }}>
        <Inner {...p} />
      </Canvas>
    </div>
  );
}
