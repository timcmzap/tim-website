/**
 * Rooms you can go inside. The rest of the world is lit by one sun and one sky,
 * and neither belongs indoors, so these materials damp the sky and add two
 * lamps of their own in the shader. Nothing outside pays for it.
 */
import * as THREE from 'three';
import { std } from './patch';
import { PADS } from './plan';

/** Limits in world x and z, the level of the floor, and the height above it. `rad` is how far shadows need to reach. */
export type Room = { x0: number; x1: number; z0: number; z1: number; y: number; h: number; rad: number };
const Y = PADS.estate.y;
export const METER: Room = { x0: 5173.2, x1: 5177.53, z0: 337.1, z1: 341.5, y: Y, h: 2.8, rad: 5.6 };
export const HALL: Room = { x0: 5083.2, x1: 5096.8, z0: 312, z1: 330, y: Y, h: 4.9, rad: 14 };
/** The part of the fourth floor of Elexon's building that you can go into: see campus.ts. */
export const FLOOR4: Room = { x0: 5179, x1: 5193, z0: 134, z1: 148, y: PADS.campus.y + 15.6, h: 3.58, rad: 16 };
export const roomAt = (p: THREE.Vector3, m = 0) => [METER, HALL, FLOOR4].find((r) => p.x > r.x0 - m && p.x < r.x1 + m && p.z > r.z0 - m && p.z < r.z1 + m && p.y > r.y - m && p.y < r.y + r.h + m);

export type Lamps = { uLampC: { value: THREE.Color }; uWinC: { value: THREE.Color }; uSkyIn: { value: number }; uLampP: { value: THREE.Vector3 }; uWinP: { value: THREE.Vector3 } };
export const lamps = (a: THREE.Vector3, b: THREE.Vector3): Lamps => ({ uLampC: { value: new THREE.Color() }, uWinC: { value: new THREE.Color() }, uSkyIn: { value: 0.3 }, uLampP: { value: a }, uWinP: { value: b } });
/** A maker of materials lit by the given pair of lamps. */
type Patch = (s: THREE.WebGLProgramParametersWithUniforms) => void;
export const indoorMat = (light: Lamps) => (name: string, p: THREE.MeshStandardMaterialParameters, more?: Patch, key = '') => std({ name, ...p }, 'indoor' + key, (s) => {
  Object.assign(s.uniforms, light);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    uniform vec3 uLampC, uWinC, uLampP, uWinP; uniform float uSkyIn;`).replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
    iblIrradiance = vec3(dot(iblIrradiance, vec3(0.3333))) * vec3(1.0, 0.98, 0.94) * uSkyIn; radiance = vec3(dot(radiance, vec3(0.3333))) * uSkyIn;
    for (int i = 0; i < 2; i++) { vec3 tl = (viewMatrix * vec4(i == 0 ? uLampP : uWinP, 1.0)).xyz - geometryPosition; IncidentLight il; il.direction = normalize(tl); il.color = (i == 0 ? uLampC : uWinC) / (0.6 + dot(tl, tl)); il.visible = true; RE_Direct(il, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); /*lamp*/ }`);
  more?.(s);
});
