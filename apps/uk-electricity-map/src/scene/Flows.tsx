import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { POWER_PATH } from './layout';
import type { Palette } from './palette';
import { useStore } from '../store';
import { nodeById } from '../data/content';

/**
 * Animated flow along the network.
 *
 * Power runs generation → customer; money runs the same path in reverse. Both
 * are drawn as points on a shared curve, which keeps them exactly on the
 * cables rather than near them.
 *
 * Density and speed respond to the active stop: a constant blizzard of
 * particles everywhere reads as noise, so the section you are looking at runs
 * bright and busy and the rest of the network idles.
 */

const POWER_COUNT = 260;
const MONEY_COUNT = 200;

function useCurve() {
  return useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(POWER_PATH, false, 'catmullrom', 0.15);
    return curve;
  }, []);
}

/** Where along the path (0–1) the current node sits, or null for "everywhere". */
function useFocus(): { at: number | null; money: boolean } {
  const activeId = useStore((s) => s.activeId);
  const layer = useStore((s) => s.layer);
  const track = useStore((s) => s.track);

  return useMemo(() => {
    const node = activeId ? nodeById(activeId) : null;
    const money = layer === 'commercial' || layer === 'bill' || track === 'money';
    if (!node) return { at: null, money };

    // Project the node's anchor onto the path by nearest sample.
    const p = new THREE.Vector3(...node.anchor);
    const curve = new THREE.CatmullRomCurve3(POWER_PATH, false, 'catmullrom', 0.15);
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const d = curve.getPoint(t).distanceTo(p);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    // If the node is nowhere near the wires (an institution marker, say) treat
    // it as unfocused rather than snapping the flow to a misleading place.
    return { at: bestDist > 70 ? null : best, money };
  }, [activeId, layer, track]);
}

function Stream({
  count,
  colour,
  size,
  reverse,
  focus,
  animate,
  speed,
  visible,
}: {
  count: number;
  colour: string;
  size: number;
  reverse: boolean;
  focus: number | null;
  animate: boolean;
  speed: number;
  visible: boolean;
}) {
  const curve = useCurve();
  const points = useRef<THREE.Points>(null);

  const { geometry, offsets } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const alphas = new Float32Array(count);
    const offs = new Float32Array(count);
    for (let i = 0; i < count; i++) offs[i] = i / count;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));
    return { geometry: g, offsets: offs };
  }, [count]);

  const material = useMemo(() => {
    // A small shader so each particle can fade individually — cheaper and
    // sharper than sprites, and it respects fog.
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(colour) },
        uSize: { value: size },
      },
      vertexShader: `
        attribute float alpha;
        varying float vAlpha;
        void main() {
          vAlpha = alpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = ${size.toFixed(1)} * (300.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - vec2(0.5);
          float r = dot(d, d);
          if (r > 0.25) discard;
          float falloff = 1.0 - smoothstep(0.0, 0.25, r);
          gl_FragColor = vec4(uColor, vAlpha * falloff);
        }
      `,
    });
  }, [colour, size]);

  const t = useRef(0);
  const p = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    if (!points.current || !visible) return;
    if (animate) t.current += delta * speed;

    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const alpha = geometry.attributes.alpha as THREE.BufferAttribute;

    for (let i = 0; i < count; i++) {
      let u = (offsets[i] + t.current) % 1;
      if (reverse) u = 1 - u;
      curve.getPoint(u, p);
      pos.setXYZ(i, p.x, p.y, p.z);

      // Brightness falls away from the focused section of the network.
      let a = 0.32;
      if (focus !== null) {
        const d = Math.abs(u - focus);
        a = 0.06 + 0.94 * Math.exp(-(d * d) / 0.006);
      }
      alpha.setX(i, a);
    }
    pos.needsUpdate = true;
    alpha.needsUpdate = true;
  });

  if (!visible) return null;

  return <points ref={points} geometry={geometry} material={material} />;
}

export function Flows({
  palette,
  animate,
  isMobile,
}: {
  palette: Palette;
  animate: boolean;
  isMobile: boolean;
}) {
  const { at, money } = useFocus();
  const layer = useStore((s) => s.layer);

  // Mobile gets roughly a third of the particles.
  const scale = isMobile ? 0.35 : 1;

  return (
    <group>
      <Stream
        count={Math.round(POWER_COUNT * scale)}
        colour={palette.power}
        size={9}
        reverse={false}
        focus={at}
        animate={animate}
        speed={0.045}
        visible={layer === 'physical' || layer === 'institutions'}
      />
      <Stream
        count={Math.round(MONEY_COUNT * scale)}
        colour={palette.money}
        size={7}
        reverse
        focus={at}
        animate={animate}
        speed={0.03}
        visible={money}
      />
    </group>
  );
}
