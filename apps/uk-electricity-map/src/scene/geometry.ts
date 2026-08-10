import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Procedural geometry builders.
 *
 * Everything in the scene is generated at runtime from primitives. No GLTF, no
 * textures, nothing to download — which is how the whole page stays far under
 * the 5 MB budget while still having a few hundred objects in it.
 *
 * Each builder returns a single merged BufferGeometry so the object can be
 * drawn with one InstancedMesh and one draw call however many copies exist.
 */

function box(
  w: number,
  h: number,
  d: number,
  x = 0,
  y = 0,
  z = 0,
  rotZ = 0,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotZ) g.rotateZ(rotZ);
  g.translate(x, y, z);
  return g;
}

function cyl(
  rTop: number,
  rBottom: number,
  h: number,
  radial: number,
  x = 0,
  y = 0,
  z = 0,
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, radial);
  g.translate(x, y, z);
  return g;
}

/**
 * A lattice transmission tower, roughly the proportions of a GB 400 kV
 * suspension pylon: waisted body, two crossarms, an earth-wire peak.
 * Origin at the base, +Y up. Total height ~26 units.
 */
export function pylonGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const H = 26;
  const legSpread = 4.2;
  const waist = 1.5;

  // Four legs, splayed at the bottom and drawn in to the waist.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bx = sx * legSpread;
      const bz = sz * legSpread;
      const tx = sx * waist;
      const tz = sz * waist;
      const dx = tx - bx;
      const dz = tz - bz;
      const len = Math.sqrt(dx * dx + dz * dz + H * 0.62 * (H * 0.62));
      const g = new THREE.BoxGeometry(0.42, len, 0.42);
      // Aim the leg from base corner to waist corner.
      const dir = new THREE.Vector3(dx, H * 0.62, dz).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        dir,
      );
      g.applyQuaternion(q);
      g.translate(bx + dx / 2, (H * 0.62) / 2, bz + dz / 2);
      parts.push(g);
    }
  }

  // Upper body: a straight square section above the waist.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(box(0.34, H * 0.38, 0.34, sx * waist, H * 0.62 + (H * 0.38) / 2, sz * waist));
    }
  }

  // Horizontal bracing bands.
  for (const [y, s] of [
    [H * 0.22, 3.5],
    [H * 0.45, 2.4],
    [H * 0.62, waist],
    [H * 0.8, waist],
  ] as const) {
    parts.push(box(s * 2, 0.26, 0.26, 0, y, s));
    parts.push(box(s * 2, 0.26, 0.26, 0, y, -s));
    parts.push(box(0.26, 0.26, s * 2, s, y, 0));
    parts.push(box(0.26, 0.26, s * 2, -s, y, 0));
  }

  // Two crossarms carrying the conductors, plus the earth peak.
  parts.push(box(19, 0.5, 0.7, 0, H * 0.7, 0));
  parts.push(box(15, 0.5, 0.7, 0, H * 0.88, 0));
  parts.push(box(0.5, 3.2, 0.5, 0, H + 1.2, 0));

  // Insulator strings hanging from the crossarm tips.
  for (const [ax, ay] of [
    [-9, H * 0.7],
    [9, H * 0.7],
    [-7.2, H * 0.88],
    [7.2, H * 0.88],
  ] as const) {
    parts.push(cyl(0.22, 0.22, 2.2, 5, ax, ay - 1.2, 0));
  }

  return mergeGeometries(parts, false)!;
}

/** Tower and nacelle of an offshore turbine. Origin at sea level. */
export function turbineTowerGeometry(): THREE.BufferGeometry {
  const parts = [
    // Transition piece / monopile above the water.
    cyl(1.5, 1.9, 6, 10, 0, 3, 0),
    // Tapered tower.
    cyl(0.85, 1.5, 30, 10, 0, 21, 0),
    // Nacelle.
    box(5.4, 2.4, 2.6, 1.2, 36.4, 0),
  ];
  return mergeGeometries(parts, false)!;
}

/** Three-blade rotor assembly, centred on the hub. Rotates about +X. */
export function turbineRotorGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    // Hub.
    cyl(1, 1.1, 1.6, 8).rotateZ(Math.PI / 2) as unknown as THREE.BufferGeometry,
  ];
  const hub = new THREE.CylinderGeometry(1, 1.1, 1.6, 8);
  hub.rotateZ(Math.PI / 2);
  parts[0] = hub;

  for (let i = 0; i < 3; i++) {
    const blade = new THREE.BoxGeometry(0.35, 16, 1.5);
    // Taper the blade by pulling the tip vertices in.
    const pos = blade.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      if (y > 0) {
        pos.setX(v, pos.getX(v) * 0.35);
        pos.setZ(v, pos.getZ(v) * 0.45);
      }
    }
    pos.needsUpdate = true;
    blade.translate(0, 8.6, 0);
    blade.rotateX((i * Math.PI * 2) / 3);
    parts.push(blade);
  }
  return mergeGeometries(parts, false)!;
}

/** A wood distribution pole with a small crossarm. Origin at the base. */
export function poleGeometry(): THREE.BufferGeometry {
  const parts = [
    cyl(0.22, 0.3, 9, 6, 0, 4.5, 0),
    box(3.4, 0.22, 0.22, 0, 8.4, 0),
    box(2.4, 0.2, 0.2, 0, 7.7, 0),
  ];
  return mergeGeometries(parts, false)!;
}

/** A simple pitched-roof building shell, 1×1×1 so instances can scale it. */
export function houseGeometry(): THREE.BufferGeometry {
  const walls = new THREE.BoxGeometry(1, 1, 1);
  walls.translate(0, 0.5, 0);

  // Prism roof.
  const roof = new THREE.CylinderGeometry(0.72, 0.72, 1.02, 3, 1);
  roof.rotateY(Math.PI / 6);
  roof.rotateZ(Math.PI / 2);
  roof.scale(0.5, 1, 0.72);
  roof.translate(0, 1.16, 0);

  return mergeGeometries([walls, roof], false)!;
}

/** Grid transformer: tank, bushings, cooling fins. Origin at the base. */
export function transformerGeometry(): THREE.BufferGeometry {
  const parts = [
    box(5.5, 4, 4, 0, 2, 0),
    box(0.5, 2.4, 3.6, -3, 3, 0),
    box(0.5, 2.4, 3.6, 3, 3, 0),
    cyl(0.34, 0.34, 3.4, 6, -1.4, 5.6, 0),
    cyl(0.34, 0.34, 3.4, 6, 0, 5.6, 0),
    cyl(0.34, 0.34, 3.4, 6, 1.4, 5.6, 0),
  ];
  return mergeGeometries(parts, false)!;
}

/** Substation gantry: two posts and a beam. */
export function gantryGeometry(): THREE.BufferGeometry {
  const parts = [
    box(0.5, 10, 0.5, -5, 5, 0),
    box(0.5, 10, 0.5, 5, 5, 0),
    box(11, 0.5, 0.5, 0, 10, 0),
  ];
  return mergeGeometries(parts, false)!;
}

/** A tilted solar panel array section, 1 unit wide. */
export function solarPanelGeometry(): THREE.BufferGeometry {
  const panel = new THREE.BoxGeometry(6, 0.16, 2.6);
  panel.rotateX(-0.5);
  panel.translate(0, 1.4, 0);
  const legA = new THREE.BoxGeometry(0.16, 1.6, 0.16);
  legA.translate(-2.6, 0.8, 0.5);
  const legB = new THREE.BoxGeometry(0.16, 2.4, 0.16);
  legB.translate(2.6, 1.2, -0.5);
  return mergeGeometries([panel, legA, legB], false)!;
}

/** A grid-scale battery container. */
export function batteryGeometry(): THREE.BufferGeometry {
  const parts = [box(6, 2.6, 2.4, 0, 1.3, 0), box(5, 0.3, 2, 0, 2.75, 0)];
  return mergeGeometries(parts, false)!;
}

/**
 * Builds one LineSegments geometry containing catenary conductors between a
 * list of tower tops, so every cable in the scene costs a single draw call.
 */
export function catenaryLines(
  points: THREE.Vector3[],
  sagFactor = 0.06,
  segments = 10,
): THREE.BufferGeometry {
  const verts: number[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const span = a.distanceTo(b);
    const sag = span * sagFactor;
    let prev = a.clone();
    for (let s = 1; s <= segments; s++) {
      const t = s / segments;
      const p = a.clone().lerp(b, t);
      // Parabolic approximation of a catenary — visually indistinguishable
      // at this scale and far cheaper than the real cosh.
      p.y -= sag * 4 * t * (1 - t);
      verts.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
      prev = p;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  return g;
}
