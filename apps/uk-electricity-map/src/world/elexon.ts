/**
 * Inside Elexon's office on the fourth floor: desks in facing pairs, people at
 * work, and a wall screen that goes through the sums for whichever topic is
 * open. The east side is open to the glass atrium. See campus.ts for the rest.
 */
import * as THREE from 'three';
import { Kit, v, col, faces } from './kit';
import { T } from './textures';
import { indoorMat, lamps, FLOOR4 } from './indoors';
import { HQ, FOURTH, clearGlass } from './campus';
import { bigScreen } from './bigscreen';
import { fit, pod, plant, person } from './office';
import { folk, type Person } from './folk';
import { sign, words } from './brand';
import { rng } from './rng';

/** Middle of the screen wall, at floor level. Everything here is measured from it. */
const X = HQ.x + 13, Y = FLOOR4.y, Z = HQ.z + FOURTH.z0, W0 = FOURTH.x0 - 13, W1 = FOURTH.x1 - 13, D = FOURTH.z1 - FOURTH.z0, HT = FLOOR4.h;
export const floorLight = lamps(v(X, Y + 2.55, Z + 5.4), v(X + 6.5, Y + 2.2, Z + 6));

export function elexonFloor(k: Kit, low: boolean) {
  const mat = indoorMat(floorLight), F = fit(mat, 'el', 0.95), extra = new THREE.Group(), r = rng(412), who: Person[] = [], mid = (W0 + W1) / 2, L = W1 - W0;
  const carpet = T.text((g, w) => { g.fillStyle = '#76827f'; g.fillRect(0, 0, w, w); for (let i = 0; i < 16000; i++) { g.fillStyle = `rgba(${i % 2 ? '200,214,208' : '18,28,28'},${0.05 + r() * 0.1})`; g.fillRect(r() * w, r() * w, 1 + r() * 4, 1); } g.fillStyle = 'rgba(20,30,30,.07)'; g.fillRect(0, 0, w / 2, w / 2); g.fillRect(w / 2, w / 2, w / 2, w / 2); g.strokeStyle = 'rgba(16,24,24,.22)'; g.lineWidth = 2; g.strokeRect(0, 0, w / 2, w / 2); g.strokeRect(w / 2, w / 2, w / 2, w / 2); }, 512, 512); carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping; carpet.repeat.set(1, 1);
  const m = { wall: mat('elWall', { color: '#eceeea', roughness: 0.9 }), floor: mat('elFloor', { map: carpet, roughness: 0.96 }), lamp: mat('elLamp', { color: '#ffffff', emissive: '#fff6e8', emissiveIntensity: 2.6 }), glass: clearGlass('elGlass', '#2a3c40', 0.07) };
  k.at(v(X, Y, Z), 0, () => {
    k.B.add(m.floor, faces([[v(W0, 0.02, D), v(W1, 0.02, D), v(W1, 0.02, 0), v(W0, 0.02, 0)]])); k.B.add(m.wall, faces([[v(W0, HT, 0), v(W1, HT, 0), v(W1, HT, D), v(W0, HT, D)]]), col('#c9cdca'));
    k.box(m.wall, L, HT, 0.14, mid, 0, -0.07, '#dfe4df'); k.box(m.wall, 0.14, HT, D, W0 - 0.07, 0, D / 2); k.box(F.matt, L, 0.1, 0.02, mid, 0.02, 0.01, '#49534f'); k.box(F.matt, 0.02, 0.1, D, W0 + 0.01, 0.02, D / 2, '#49534f');
    // Exposed services: a duct, cable trays, and lights hung on wires.
    k.B.add(F.steel, new THREE.CylinderGeometry(0.19, 0.19, D, 24, 1, true).rotateX(Math.PI / 2).translate(W0 + 1.4, HT - 0.26, D / 2), col('#dfe3e2')); for (const x of [-5.4, 3.9]) { k.box(F.steel, 0.3, 0.03, D, x, HT - 0.2, D / 2); k.box(F.matt, 0.22, 0.05, D, x, HT - 0.17, D / 2, '#2b3336'); }
    for (const x of [-6.9, -2.95, 2.95]) for (let i = 0; i < 4; i++) { const z = 1.9 + i * 3.3; k.box(F.matt, 0.09, 0.07, 2.7, x, HT - 0.62, z, '#e4e7e5'); k.box(m.lamp, 0.07, 0.012, 2.66, x, HT - 0.63, z); for (const q of [-1, 1]) k.rod(F.steel, v(x, HT - 0.55, z + q), v(x, HT, z + q), 0.005, 5); }
    // Edge of the atrium: glass balustrade and rail.
    k.B.add(m.glass, faces([[v(W1 - 0.06, 0.05, D), v(W1 - 0.06, 0.05, 0), v(W1 - 0.06, 1.1, 0), v(W1 - 0.06, 1.1, D)]])); k.box(F.steel, 0.06, 0.05, D, W1 - 0.06, 1.1, D / 2); k.B.add(m.glass, faces([[v(W0, 0.05, D - 0.06), v(W1, 0.05, D - 0.06), v(W1, 1.1, D - 0.06), v(W0, 1.1, D - 0.06)]])); k.box(F.steel, L, 0.05, 0.06, mid, 1.1, D - 0.06);
    // The screen's surround, a timber panel beside it, and low storage with plants.
    k.box(F.matt, 5.14, 2.95, 0.06, 0, 0.43, 0.03, '#0c0f10'); k.box(F.matt, 1.5, HT, 0.05, -5.6, 0, 0.025, '#a98a63'); for (let i = 0; i < 14; i++) k.box(F.matt, 0.02, HT, 0.03, -6.3 + i * 0.107, 0, 0.06, '#7b6245');
    for (let i = 0; i < 6; i++) { k.at(v(W0 + 0.26, 0, 2.2 + i * 1.2), Math.PI / 2, () => { k.box(F.matt, 1.17, 1.05, 0.46, 0, 0.02, 0, '#e3e6e2'); k.box(F.matt, 0.01, 0.95, 0.005, 0, 0.08, 0.235, '#9aa39f'); k.box(F.matt, 1.19, 0.03, 0.48, 0, 1.07, 0, '#b99a70'); if (i % 2) for (let q = 0; q < 7; q++) k.box(F.matt, 0.045, 0.26 + r() * 0.06, 0.21, -0.35 + q * 0.055, 1.1, 0, ['#31584a', '#6b7f8a', '#c9b48a', '#7d3f3a', '#e6e6e0'][Math.floor(r() * 5)]); }); }
    plant(k, F, 4.35, 0.55, 2.1, 3); plant(k, F, -3.3, 0.5, 1.5, 4); plant(k, F, W0 + 0.6, 1.1, 1.9, 5); plant(k, F, 4.4, 9.6, 1.7, 6);
    // Desks: a block either side of the way to the screen, and a third by the wall.
    const sit = (x: number, z: number, n: number, seats: string[], seed: number) => k.at(v(x, 0, z), Math.PI / 2, () => pod(k, F, n, seats, who, seed)); sit(-2.95, 4.0, 2, ['meg-type', '', '', 'ana-mouse'], 21); sit(2.95, 4.0, 2, ['ben-talk', 'jo-type', '', 'dan-type'], 22); sit(-6.9, 4.4, 2, [''], 23); sit(-6.9, 9.6, 2, [''], 24);
    const up = (name: string, x: number, z: number, rot: number) => who.push(person(name, k.matrix(v(x, 0.02, z), rot))); up('ruth-point', 3.1, 0.75, -0.35); up('kate-stand', -3.05, 1.15, 1.15);
  });
  const staff = folk(who, mat, low);
  const ink = (t: THREE.Texture) => mat('elSign', { map: t, transparent: true, depthWrite: false, roughness: 0.6, vertexColors: false, color: '#ffffff' }), name = sign(1.25, 0.2, 320, words('ELEXON', '#24443a', 700, '7px'), ink); name.position.set(X - 3.45, Y + 2.75, Z + 0.02); extra.add(name);
  const screen = bigScreen('elScreen', 4.98, (id) => id !== 'data-service', 'Elexon'); screen.face.position.set(X, Y + 1.9, Z + 0.075); extra.add(screen.face);
  return { extra, staff, update: screen.update };
}
