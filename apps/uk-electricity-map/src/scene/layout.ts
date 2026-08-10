import * as THREE from 'three';
import { groundAt } from './heightfield';

/**
 * Where everything stands.
 *
 * Kept apart from the components because both the structures and the flow
 * particles need the same paths — the particles have to travel along the
 * actual cables, not an approximation of them, or the illusion falls apart.
 *
 * Positions here correspond to the anchors in content.ts. If you move a
 * landmark, move its hotspot anchor too.
 */

export const SITES = {
  offshoreSubstation: new THREE.Vector3(-78, 0, 10),
  converterStation: new THREE.Vector3(-66, 0, 56),
  nuclear: new THREE.Vector3(-62, 0, -50),
  ccgt: new THREE.Vector3(-30, 0, -44),
  transmissionSubstation: new THREE.Vector3(-52, 0, 4),
  gridSupplyPoint: new THREE.Vector3(16, 0, 6),
  primarySubstation: new THREE.Vector3(40, 0, 14),
  solarFarm: new THREE.Vector3(-12, 0, 46),
  battery: new THREE.Vector3(-1, 0, 50),
  newConnection: new THREE.Vector3(28, 0, 34),
  customer: new THREE.Vector3(86, 0, 0),
};

/** Drops a point onto the terrain surface. */
export function onGround(v: THREE.Vector3, lift = 0): THREE.Vector3 {
  return new THREE.Vector3(v.x, groundAt(v.x, v.z) + lift, v.z);
}

/** Offshore wind farm — a loose grid, jittered so it does not read as a spreadsheet. */
export const TURBINES: THREE.Vector3[] = (() => {
  const out: THREE.Vector3[] = [];
  let i = 0;
  // Spacing must exceed the rotor diameter (~17 units) by a good margin or
  // the blades visually overlap and the farm reads as a thicket.
  for (let cx = -132; cx <= -84; cx += 26) {
    for (let cz = -30; cz <= 42; cz += 24) {
      i++;
      const jx = Math.sin(i * 12.9898) * 4.5;
      const jz = Math.cos(i * 78.233) * 4.5;
      out.push(new THREE.Vector3(cx + jx, 0, cz + jz));
    }
  }
  return out;
})();

/** Interpolates a path and drops each tower onto the terrain. */
function towerRun(
  from: THREE.Vector3,
  to: THREE.Vector3,
  spacing: number,
  wobble = 0,
): THREE.Vector3[] {
  const total = from.distanceTo(to);
  const count = Math.max(2, Math.round(total / spacing));
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p = from.clone().lerp(to, t);
    p.z += Math.sin(t * Math.PI * 2) * wobble;
    out.push(onGround(p));
  }
  return out;
}

/** The main 400 kV run: coast substation inland to the grid supply point. */
export const PYLONS_MAIN = towerRun(
  new THREE.Vector3(-44, 0, 4),
  new THREE.Vector3(12, 0, 6),
  19,
  3,
);

/**
 * A northern spur towards the constrained boundary. This is the line the
 * "Scottish wind gets paid to stop" stop looks along.
 */
export const PYLONS_NORTH = towerRun(
  new THREE.Vector3(-52, 0, -8),
  new THREE.Vector3(-64, 0, -46),
  19,
  2,
);

/** The spur that brings the CCGT into the transmission substation. */
export const PYLONS_CCGT = towerRun(
  new THREE.Vector3(-34, 0, -36),
  new THREE.Vector3(-50, 0, -4),
  19,
  0,
);

/** 33 kV wood-pole line: grid supply point to the primary substation. */
export const POLES_HV = towerRun(
  new THREE.Vector3(20, 0, 8),
  new THREE.Vector3(38, 0, 13),
  9,
  0,
);

/** 11 kV / LV line: primary substation through the town to the customer. */
export const POLES_LV = towerRun(
  new THREE.Vector3(44, 0, 13),
  new THREE.Vector3(80, 0, 2),
  9,
  2.5,
);

/** Town buildings — deterministic pseudo-random placement, no overlap with roads. */
export const TOWN: { pos: THREE.Vector3; scale: THREE.Vector3; rot: number }[] =
  (() => {
    const out: { pos: THREE.Vector3; scale: THREE.Vector3; rot: number }[] = [];
    let i = 0;
    for (let x = 44; x <= 74; x += 5) {
      for (let z = -22; z <= 30; z += 6) {
        i++;
        const r1 = Math.abs(Math.sin(i * 43.11) % 1);
        const r2 = Math.abs(Math.cos(i * 17.77) % 1);
        // Leave a corridor for the pole line and the approach road.
        if (Math.abs(z - 8) < 4) continue;
        if (r1 < 0.24) continue;
        const w = 3.2 + r1 * 2.4;
        const h = 3 + r2 * 3.6;
        out.push({
          pos: onGround(new THREE.Vector3(x + r2 * 2 - 1, 0, z + r1 * 2 - 1)),
          scale: new THREE.Vector3(w, h, w * (0.8 + r2 * 0.5)),
          rot: Math.round(r2 * 2) * (Math.PI / 2),
        });
      }
    }
    return out;
  })();

/** Solar farm rows on the distribution network. */
export const SOLAR_ROWS: THREE.Vector3[] = (() => {
  const out: THREE.Vector3[] = [];
  for (let x = -22; x <= 0; x += 7.5) {
    for (let z = 38; z <= 56; z += 4.5) {
      out.push(onGround(new THREE.Vector3(x, 0, z)));
    }
  }
  return out;
})();

/**
 * The full power path, coast to customer — the line the "follow the electron"
 * particles travel along. Money runs the same path backwards.
 */
export const POWER_PATH: THREE.Vector3[] = [
  new THREE.Vector3(-110, 34, 6),
  new THREE.Vector3(-78, 12, 10),
  ...PYLONS_MAIN.map((p) => p.clone().setY(p.y + 22)),
  onGround(SITES.gridSupplyPoint, 9),
  ...POLES_HV.map((p) => p.clone().setY(p.y + 8)),
  onGround(SITES.primarySubstation, 7),
  ...POLES_LV.map((p) => p.clone().setY(p.y + 8)),
  onGround(SITES.customer, 6),
];
