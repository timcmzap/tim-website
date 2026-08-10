import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { content } from '../data/content';
import type { ContentNode } from '../data/types';
import { useStore } from '../store';
import type { Palette } from './palette';

/**
 * Clickable markers in the scene.
 *
 * These are only the pointing device's route in — keyboard users tab through
 * the equivalent list in the UI overlay, which drives the same store. Nothing
 * here is the sole means of reaching any content.
 */

function Hotspot({
  node,
  palette,
  dimmed,
}: {
  node: ContentNode;
  palette: Palette;
  dimmed: boolean;
}) {
  const ring = useRef<THREE.Mesh>(null);
  const activeId = useStore((s) => s.activeId);
  const hoveredId = useStore((s) => s.hoveredId);
  const openNode = useStore((s) => s.openNode);
  const setHovered = useStore((s) => s.setHovered);

  const isActive = activeId === node.id;
  const isHovered = hoveredId === node.id;
  const pos = useMemo(() => new THREE.Vector3(...node.anchor), [node.anchor]);

  useFrame(({ clock, camera }) => {
    if (!ring.current) return;
    ring.current.lookAt(camera.position);
    const pulse = isActive ? 1.25 + Math.sin(clock.getElapsedTime() * 2.4) * 0.12 : 1;
    ring.current.scale.setScalar(pulse * (isHovered ? 1.18 : 1));
  });

  const colour = dimmed && !isActive ? palette.hotspotDim : palette.hotspot;
  const opacity = dimmed && !isActive ? 0.3 : 1;

  return (
    <group position={pos}>
      <mesh
        ref={ring}
        onClick={(e) => {
          e.stopPropagation();
          openNode(node.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(node.id);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(null);
          document.body.style.cursor = '';
        }}
      >
        <circleGeometry args={[1.5, 20]} />
        <meshBasicMaterial
          color={colour}
          transparent
          opacity={opacity}
          depthTest={false}
        />
      </mesh>

      {/* Hover label. Rendered only for the hovered or active marker so the
          scene never fills with floating text. */}
      {(isHovered || isActive) && (
        <Html
          center
          distanceFactor={42}
          position={[0, 4.6, 0]}
          zIndexRange={[20, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <span className="uem-hotspot-label">{node.title}</span>
        </Html>
      )}
    </group>
  );
}

export function Hotspots({ palette }: { palette: Palette }) {
  const layer = useStore((s) => s.layer);
  const activeId = useStore((s) => s.activeId);

  // The bill layer resolves into the stacked bar in the UI, so in the scene it
  // shows the same markers as the commercial view.
  const effective = layer === 'bill' ? 'commercial' : layer;
  const visible = content.filter((n) => n.layer.includes(effective));

  return (
    <group>
      {visible.map((node) => (
        <Hotspot
          key={node.id}
          node={node}
          palette={palette}
          dimmed={Boolean(activeId)}
        />
      ))}
    </group>
  );
}
