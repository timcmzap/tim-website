import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { heightAt, TERRAIN_BOUNDS } from './heightfield';
import type { Palette } from './palette';

/**
 * Ground and sea.
 *
 * The terrain is a single displaced plane with vertex colours — no textures,
 * no downloads. Colour varies with height and steepness so the landscape reads
 * as grass on the low ground and bare rock on the tops without a material
 * split or a second draw call.
 */
export function Terrain({
  palette,
  segments,
}: {
  palette: Palette;
  segments: [number, number];
}) {
  const geometry = useMemo(() => {
    const width = TERRAIN_BOUNDS.maxX - TERRAIN_BOUNDS.minX;
    const depth = TERRAIN_BOUNDS.maxZ - TERRAIN_BOUNDS.minZ;
    const geo = new THREE.PlaneGeometry(width, depth, segments[0], segments[1]);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const midX = (TERRAIN_BOUNDS.minX + TERRAIN_BOUNDS.maxX) / 2;
    const midZ = (TERRAIN_BOUNDS.minZ + TERRAIN_BOUNDS.maxZ) / 2;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + midX;
      const z = pos.getZ(i) + midZ;
      pos.setX(i, x);
      pos.setZ(i, z);
      pos.setY(i, heightAt(x, z));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }, [segments]);

  // Vertex colours are rebuilt when the theme changes, which is cheap and
  // avoids shipping two geometries.
  const colored = useMemo(() => {
    const geo = geometry;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const normal = geo.attributes.normal as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    const low = new THREE.Color(palette.grass);
    const high = new THREE.Color(palette.grassHigh);
    const rock = new THREE.Color(palette.rock);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const steep = 1 - Math.min(1, Math.max(0, normal.getY(i)));
      const t = Math.min(1, Math.max(0, y / 22));
      c.copy(low).lerp(high, t);
      c.lerp(rock, Math.min(1, steep * 2.4));
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [geometry, palette]);

  return (
    <mesh geometry={colored} receiveShadow castShadow={false}>
      <meshStandardMaterial vertexColors roughness={0.96} metalness={0} />
    </mesh>
  );
}

/** A large, gently animated water plane. Flat-shaded, one draw call. */
export function Sea({ palette, animate }: { palette: Palette; animate: boolean }) {
  const ref = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!animate || !ref.current) return;
    // A slow drift is enough to stop the sea reading as a sheet of plastic.
    const t = clock.getElapsedTime();
    ref.current.position.y = -0.35 + Math.sin(t * 0.35) * 0.06;
  });

  return (
    <mesh ref={ref} position={[-60, -0.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1600, 1000]} />
      <meshStandardMaterial
        color={palette.sea}
        roughness={palette.seaRough}
        metalness={0.35}
        transparent
        opacity={0.94}
      />
    </mesh>
  );
}
