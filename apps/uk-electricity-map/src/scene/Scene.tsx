import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { palettes } from './palette';
import { Sea, Terrain } from './Terrain';
import {
  CustomerSite,
  Distribution,
  Generators,
  NewConnection,
  Pylons,
  Turbines,
} from './Structures';
import { Flows } from './Flows';
import { Hotspots } from './Hotspots';
import { useStore } from '../store';
import { nodeById } from '../data/content';

/**
 * Smoothly moves the camera to whichever node is active, and hands control
 * back to the orbit controls when nothing is open.
 *
 * With prefers-reduced-motion the camera snaps instead of easing — the
 * destination is the same, only the journey is removed.
 */
function CameraRig({ reducedMotion }: { reducedMotion: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const activeId = useStore((s) => s.activeId);

  const target = useMemo(() => {
    const node = activeId ? nodeById(activeId) : null;
    if (!node) return null;
    return {
      pos: new THREE.Vector3(...node.camera.position),
      look: new THREE.Vector3(...node.camera.target),
    };
  }, [activeId]);

  useEffect(() => {
    if (!target || !reducedMotion || !controls.current) return;
    camera.position.copy(target.pos);
    controls.current.target.copy(target.look);
    controls.current.update();
  }, [target, reducedMotion, camera]);

  useFrame((_, delta) => {
    if (!target || reducedMotion || !controls.current) return;
    // Frame-rate independent easing.
    const k = 1 - Math.pow(0.0016, delta);
    camera.position.lerp(target.pos, k);
    controls.current.target.lerp(target.look, k);
    controls.current.update();
  });

  return (
    <OrbitControls
      ref={controls}
      enablePan
      enableDamping
      dampingFactor={0.08}
      minDistance={18}
      maxDistance={300}
      // Stop the camera dropping below the landscape.
      maxPolarAngle={Math.PI * 0.49}
      target={[0, 6, 0]}
      makeDefault
    />
  );
}

function Lighting({ theme }: { theme: 'light' | 'dark' }) {
  const palette = palettes[theme];
  const sun = useRef<THREE.DirectionalLight>(null);
  const ambient = useRef<THREE.AmbientLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);

  // Transition rather than hard-cut when the theme toggles.
  const current = useRef({
    sun: new THREE.Color(palette.sunColor),
    ambient: new THREE.Color(palette.ambient),
    sunI: palette.sunIntensity,
    ambI: palette.ambientIntensity,
  });

  useFrame((_, delta) => {
    const k = Math.min(1, delta * 2.4);
    const c = current.current;
    c.sun.lerp(new THREE.Color(palette.sunColor), k);
    c.ambient.lerp(new THREE.Color(palette.ambient), k);
    c.sunI += (palette.sunIntensity - c.sunI) * k;
    c.ambI += (palette.ambientIntensity - c.ambI) * k;

    if (sun.current) {
      sun.current.color.copy(c.sun);
      sun.current.intensity = c.sunI;
      sun.current.position.lerp(new THREE.Vector3(...palette.sunPosition), k);
    }
    if (ambient.current) {
      ambient.current.color.copy(c.ambient);
      ambient.current.intensity = c.ambI;
    }
  });

  return (
    <>
      <ambientLight ref={ambient} />
      <hemisphereLight
        args={[palette.sky, palette.grass, theme === 'dark' ? 0.25 : 0.5]}
      />
      <primitive object={target} position={[0, 0, 0]} />
      <directionalLight
        ref={sun}
        position={palette.sunPosition}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-160}
        shadow-camera-right={160}
        shadow-camera-top={120}
        shadow-camera-bottom={-120}
        shadow-camera-far={400}
        shadow-bias={-0.0009}
        target={target}
      />
    </>
  );
}

/** Fog and background, transitioned on theme change. */
function Atmosphere({ theme }: { theme: 'light' | 'dark' }) {
  const palette = palettes[theme];
  const { scene } = useThree();
  const colour = useRef(new THREE.Color(palette.fog));

  useEffect(() => {
    scene.fog = new THREE.Fog(colour.current, palette.fogNear, palette.fogFar);
    scene.background = colour.current;
  }, [scene, palette.fogNear, palette.fogFar]);

  useFrame((_, delta) => {
    colour.current.lerp(new THREE.Color(palette.fog), Math.min(1, delta * 2.4));
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(colour.current);
      scene.fog.near += (palette.fogNear - scene.fog.near) * Math.min(1, delta * 2.4);
      scene.fog.far += (palette.fogFar - scene.fog.far) * Math.min(1, delta * 2.4);
    }
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(colour.current);
    }
  });

  return null;
}

export default function Scene({
  theme,
  reducedMotion,
  isMobile,
}: {
  theme: 'light' | 'dark';
  reducedMotion: boolean;
  isMobile: boolean;
}) {
  const palette = palettes[theme];
  const quality: 'high' | 'low' = isMobile ? 'low' : 'high';
  const openNode = useStore((s) => s.openNode);

  return (
    <Canvas
      shadows={quality === 'high'}
      dpr={isMobile ? [1, 1.5] : [1, 2]}
      camera={{ position: [-120, 70, 110], fov: 42, near: 0.5, far: 900 }}
      gl={{ antialias: !isMobile, powerPreference: 'high-performance' }}
      // Clicking empty space closes the panel and returns to free orbit.
      onPointerMissed={() => openNode(null)}
    >
      <Atmosphere theme={theme} />
      <Lighting theme={theme} />

      <Terrain palette={palette} segments={isMobile ? [140, 96] : [260, 180]} />
      <Sea palette={palette} animate={!reducedMotion} />

      <Turbines palette={palette} animate={!reducedMotion} quality={quality} />
      <Pylons palette={palette} quality={quality} />
      <Generators palette={palette} animate={!reducedMotion} />
      <Distribution palette={palette} quality={quality} />
      <CustomerSite palette={palette} />
      <NewConnection palette={palette} />

      <Flows palette={palette} animate={!reducedMotion} isMobile={isMobile} />
      <Hotspots palette={palette} />

      <CameraRig reducedMotion={reducedMotion} />
    </Canvas>
  );
}
