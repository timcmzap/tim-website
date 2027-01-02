/** Generation and storage: nuclear, combined-cycle gas, HVDC, batteries, solar. */
import * as THREE from 'three';
import { Kit, v, col, faces } from './kit';
import { lathe, type V3 } from './gfx';
import { transformer, stack, support, kiosk, lampPost, block, gantry, post } from './subs';
import { PADS, SOLAR, ground, L33, L11, coast } from './plan';
import { instances, Members, type Wire } from './steel';
import { rng } from './rng';
import type { Mats } from './materials';

function shed(k: Kit, w: number, h: number, d: number, x: number, z: number, c: string, o: { louvre?: boolean; doors?: number; band?: string; roof?: string } = {}) {
  k.box(k.m.concrete, w + 0.3, 0.8, d + 0.3, x, 0, z); k.box(k.m.clad, w, h, d, x, 0.6, z, c); k.box(k.m.clad, w + 0.5, 0.7, d + 0.5, x, h + 0.2, z, o.roof ?? '#7e8587'); k.box(k.m.felt, w - 1, 0.1, d - 1, x, h + 0.85, z);
  if (o.band) k.box(k.m.clad, w + 0.12, h * 0.12, d + 0.12, x, h * 0.72, z, o.band);
  if (o.louvre) for (const e of [-1, 1]) for (let i = 0; i < Math.floor(w / 9); i++) { const X = x - w / 2 + 6 + i * 9; k.box(k.m.darkSteel, 5, 2.6, 0.2, X, h * 0.42, z + e * (d / 2 + 0.05), '#8d9496'); }
  for (let i = 0; i < (o.doors ?? 2); i++) { const X = x - w / 2 + (w * (i + 0.5)) / (o.doors ?? 2); k.box(k.m.roller, 4.6, 5.4, 0.14, X, 0.1, z + d / 2 + 0.08, '#9aa5a8'); }
  for (let i = 0; i < Math.floor(w / 14); i++) { k.cyl(k.m.galv, 0.8, 0.8, 1.1, x - w / 2 + 8 + i * 14, h + 0.9, z, 14); k.cyl(k.m.galv, 1.1, 1.1, 0.25, x - w / 2 + 8 + i * 14, h + 2, z, 14); }
}
export function pipe(k: Kit, pts: V3[], r: number, c = '#aeb5b6', posts = true) { for (let i = 1; i < pts.length; i++) { k.rod(k.m.galv, pts[i - 1], pts[i], r, 12, c); k.B.add(k.m.galv, new THREE.SphereGeometry(r * 1.02, 12, 8).translate(pts[i].x, pts[i].y, pts[i].z), col(c)); if (posts) { const L = pts[i].distanceTo(pts[i - 1]); for (let q = 6; q < L; q += 9) { const p = pts[i - 1].clone().lerp(pts[i], q / L); if (p.y > 1) k.box(k.m.galv, 0.25, p.y - r, 0.25, p.x, 0, p.z); } } } }
export function tank(k: Kit, x: number, z: number, r: number, h: number, c = '#d9dddb') { k.cyl(k.m.concrete, r + 0.6, r + 0.6, 0.3, x, 0, z, 36); k.cyl(k.m.white, r, r, h, x, 0.3, z, 40, c); k.B.add(k.m.white, lathe([[r + 0.05, 0], [r * 0.6, r * 0.1], [0, r * 0.14]], 40).translate(x, h + 0.3, z), col(c)); for (let i = 0; i < 28; i++) { const a = i * 0.13; k.box(k.m.galv, 0.9, 0.05, 0.3, x + Math.cos(a) * (r + 0.4), 0.3 + (h * i) / 28, z + Math.sin(a) * (r + 0.4)); } }

/** Pressurised-water reactor on the coast, after the general form of Sizewell B. */
export function nuclear(k: Kit) {
  const P = PADS.nuclear, m = k.m, blue = '#2f5f8f', grey = '#c6cbcb';
  k.at(v(P.x, P.y, P.z), 0, () => {
    k.slab(m.asphalt, 400, 320, 0, 0.03, 0); k.slab(m.concrete, 250, 190, -20, 0.05, 0, '#d8d8d4');
    // Containment: cylinder and hemispherical dome in white panels.
    k.cyl(m.panels, 23.6, 23.6, 34, -40, 0, -10, 72); const d: [number, number][] = []; for (let i = 0; i <= 26; i++) { const a = (i / 26) * Math.PI / 2; d.push([23.6 * Math.cos(a), 23.6 * Math.sin(a)]); } const g = lathe(d, 72), uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 148, uv.getY(i) * 37); g.translate(-40, 34, -10); k.B.add(m.panels, g);
    k.cyl(m.galv, 23.9, 23.9, 0.7, -40, 33.6, -10, 72); for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.283; k.box(m.galv, 0.06, 1.1, 0.06, -40 + Math.cos(a) * 24, 34.2, -10 + Math.sin(a) * 24); }
    // Auxiliary, fuel and control buildings wrap the containment.
    shed(k, 78, 26, 62, -44, -12, blue, { band: '#d6dada', doors: 0, roof: '#27547f' }); shed(k, 40, 19, 40, -98, -18, blue, { doors: 1, roof: '#27547f' }); shed(k, 34, 15, 44, 14, -18, grey, { doors: 1 }); shed(k, 30, 22, 26, -44, -58, grey, { doors: 0 });
    // Two turbine halls side by side.
    for (const z of [58, 104]) shed(k, 128, 31, 40, -40, z, blue, { band: '#d6dada', louvre: true, doors: 3, roof: '#27547f' });
    k.cyl(m.white, 1.5, 1.9, 66, 8, 0, -52, 22, '#e4e6e4'); for (const y of [24, 44, 64]) k.cyl(m.galv, 2.5, 2.5, 0.3, 8, y, -52, 22);
    for (const x of [44, 62]) k.at(v(x, 0, 84), Math.PI / 2, () => transformer(k, 1.05, 400, 33)); for (const [x, z] of [[60, -20], [60, -48], [86, -34]]) tank(k, x, z, 8, 13);
    for (let i = 0; i < 5; i++) block(k, 40, 12, 14, 128, -110 + i * 24, { doors: 2, wall: i % 2 ? m.brickBuff : m.clad, tint: i % 2 ? undefined : '#cfd4d3' }); shed(k, 44, 11, 26, 120, 60, grey); shed(k, 60, 13, 30, 110, 110, '#8fa0a4');
    shed(k, 46, 12, 22, -170, 40, grey, { louvre: true }); // cooling-water pump house
    pipe(k, [v(-120, 1.4, 30), v(-150, 1.4, 30)], 1.3);
    k.fence([[-200, -160], [200, -160], [200, 160], [-200, 160]], 3.6, m.mesh); k.fence([[-194, -154], [194, -154], [194, 154], [-194, 154]], 3.0); for (const x of [-180, -90, 0, 90, 180]) for (const z of [-148, 148]) lampPost(k, x, z, 12, z > 0 ? Math.PI : 0);
    k.at(v(168, 0, 30), 0, () => gantry(k, 46, 13.5));
  });
  // Rock armour along the frontage, and the offshore cooling-water intakes.
  const r = rng(51); for (let z = P.z - 190; z < P.z + 190; z += 1.9) for (let q = 0; q < 3; q++) { const x = coast(z) + 52 + q * 3.2 + r() * 2, s = 0.9 + r() * 1.3, g = new THREE.DodecahedronGeometry(s, 0); g.scale(1.2, 0.8, 1); g.rotateY(r() * 6); g.rotateX(r()); g.translate(x, ground(x, z) + s * 0.3, z); k.B.add(m.concrete, g, col('#a9a498')); }
  for (const z of [-1450, -1330]) { const x = coast(z) - 330; k.cyl(m.concrete, 7, 7, 9, x, -4, z, 28); k.cyl(m.galv, 7.4, 7.4, 0.4, x, 5, z, 28); k.box(m.concrete, 4, 3.4, 4, x, 5.3, z); k.rod(m.yellow, v(x + 5, 5.3, z), v(x + 5, 11, z), 0.14); }
}

/** Two-unit combined-cycle gas station with an air-cooled condenser. */
export function gasStation(k: Kit) {
  const P = PADS.ccgt, m = k.m, c1 = '#b9c1c3', c2 = '#61727a'; const stacks: V3[] = [];
  k.at(v(P.x, P.y, P.z), 0, () => {
    k.slab(m.concrete, 366, 266, 0, 0.03, 0, '#cfcec8'); k.slab(m.asphalt, 356, 7, 0, 0.05, 108); k.slab(m.asphalt, 7, 230, -166, 0.05, 0); k.slab(m.asphalt, 7, 230, 90, 0.05, 0);
    for (const z of [-52, 22]) {
      shed(k, 62, 23, 34, -96, z, c1, { band: c2, louvre: true, doors: 2, roof: c2 });                     // gas turbine hall
      k.box(m.clad, 11, 12, 11, -138, 19, z, c1); for (const y of [20.5, 23, 25.5, 28]) k.box(m.darkSteel, 0.5, 1.6, 9.6, -143.7, y, z, '#7a8184'); k.box(m.galv, 12, 0.3, 12, -138, 18.7, z); for (const [a, b] of [[-5, -5], [5, -5], [5, 5], [-5, 5]]) k.box(m.galv, 0.5, 19, 0.5, -138 + a, 0, z + b); // inlet filter house
      k.B.add(m.galv, faces([[v(-65, 3, z + 5), v(-54, 3, z + 7.5), v(-54, 24, z + 7.5), v(-65, 11, z + 5)], [v(-54, 3, z - 7.5), v(-65, 3, z - 5), v(-65, 11, z - 5), v(-54, 24, z - 7.5)], [v(-65, 11, z + 5), v(-54, 24, z + 7.5), v(-54, 24, z - 7.5), v(-65, 11, z - 5)]]), col('#9ba3a5'));
      k.box(m.clad, 34, 29, 15, -37, 2.4, z, '#aab2b4'); for (let i = 0; i <= 6; i++) for (const e of [-1, 1]) k.box(m.galv, 0.55, 33, 0.55, -54 + i * 5.7, 0, z + e * 8.1, '#8d9698'); for (const y of [9, 16, 23, 31.5]) for (const e of [-1, 1]) { k.box(m.galv, 36, 0.35, 1.3, -37, y, z + e * 8.7, '#8d9698'); k.rod(m.galv, v(-55, y + 1.3, z + e * 9.3), v(-19, y + 1.3, z + e * 9.3), 0.035, 5); } for (const x of [-48, -37, -27]) { const dr = lathe([[0, 0], [1.1, 0.3], [1.25, 0.9], [1.25, 12.6], [1.1, 13.2], [0, 13.5]], 18); dr.rotateX(Math.PI / 2); dr.translate(x, 33.6, z - 6.7); k.B.add(m.galv, dr, col('#a9b0b0')); } // heat-recovery boiler
      k.cyl(m.white, 3.3, 3.5, 72, -12, 0, z, 36, '#c9cdcc'); k.cyl(m.black, 3.35, 3.35, 2.2, -12, 70, z, 36); for (const y of [26, 48, 67]) { k.cyl(m.galv, 4.8, 4.8, 0.25, -12, y, z, 30); for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; k.box(m.galv, 0.05, 1.1, 0.05, -12 + Math.cos(a) * 4.7, y + 0.2, z + Math.sin(a) * 4.7); } } for (const a of [0, 1.57, 3.14, 4.71]) k.cyl(m.beacon, 0.14, 0.14, 0.4, -12 + Math.cos(a) * 3.6, 71.5, z + Math.sin(a) * 3.6, 8); stacks.push(v(-12, 72, z));
      k.box(m.galv, 8, 9, 7, -17.5, 6, z, '#9ba3a5');
      k.at(v(-96, 0, z - 28), Math.PI, () => transformer(k, 0.95, 400, 22));
      pipe(k, [v(-20, 14, z + 10), v(8, 14, z + 10), v(8, 14, -14)], 0.55); pipe(k, [v(-20, 12.4, z + 10), v(11, 12.4, z + 10), v(11, 12.4, -14)], 0.38);
    }
    shed(k, 40, 25, 46, 34, -14, c1, { band: c2, louvre: true, doors: 1, roof: c2 }); k.at(v(34, 0, -52), Math.PI, () => transformer(k, 0.95, 400, 22));
    // Air-cooled condenser: an elevated deck of fans under A-frame tube banks.
    k.at(v(132, 0, -20), 0, () => { const nx = 5, nz = 8, a = 12.6; for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j += 2) k.box(m.galv, 0.9, 24, 0.9, (i - nx / 2) * a, 0, (j - nz / 2) * a, '#8f989a'); for (let i = 0; i < nx; i++) for (let j = 0; j <= nz; j += 2) { const x = (i - nx / 2) * a, z = (j - nz / 2) * a; k.M.angle(v(x, 1, z), v(x + a, 23, z), 0.32); k.M.angle(v(x + a, 1, z), v(x, 23, z), 0.32); } k.box(m.galv, nx * a + 1, 1.4, nz * a + 1, 0, 24, 0, '#98a1a3'); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i - nx / 2 + 0.5) * a, z = (j - nz / 2 + 0.5) * a; k.cyl(m.darkSteel, 4.6, 5.1, 1.2, x, 22.9, z, 24, '#6b7274'); } for (let i = 0; i < nx; i++) { const x = (i - nx / 2 + 0.5) * a, L = nz * a / 2; k.B.add(m.clad, faces([[v(x + 5.6, 25.4, L), v(x + 5.6, 25.4, -L), v(x, 34, -L), v(x, 34, L)], [v(x - 5.6, 25.4, -L), v(x - 5.6, 25.4, L), v(x, 34, L), v(x, 34, -L)]]), col('#8c9597')); k.rod(m.galv, v(x, 34.6, -L - 2), v(x, 34.6, L), 1.25, 16, '#b4bbbb'); } for (const e of [-1, 1]) k.box(m.clad, 0.3, 10.6, nz * a + 1, e * (nx * a / 2 + 0.6), 25, 0, '#aeb6b7'); k.rod(m.galv, v(-nx * a / 2, 34.6, -nz * a / 2 - 2), v(nx * a / 2, 34.6, -nz * a / 2 - 2), 2.1, 18, '#b4bbbb'); pipe(k, [v(-66, 20, -nz * a / 2 - 2), v(-34, 34.6, -nz * a / 2 - 2)], 2.1, '#b4bbbb', false); });
    tank(k, 60, 76, 9, 12); tank(k, 84, 78, 6, 9); block(k, 42, 8, 15, -110, 88, { doors: 3 }); shed(k, 30, 9, 18, -58, 88, c1); block(k, 9, 3.4, 5, -176, 100, {});
    // Gas reception: filter vessels, meters and pressure-reduction streams.
    for (let i = 0; i < 4; i++) { const z = 60 + i * 5; pipe(k, [v(8, 1.2, z), v(40, 1.2, z)], 0.35, '#d9b43a', false); const g = lathe([[0, 0], [0.8, 0.4], [0.9, 0.9], [0.9, 3.8], [0.8, 4.3], [0, 4.7]], 16); g.translate(14, 0.6, z); k.B.add(m.white, g); }
    k.fence([[-183, -133], [183, -133], [183, 133], [-183, 133]], 3); for (const x of [-150, -60, 40, 150]) for (const z of [-124, 122]) lampPost(k, x, z, 11, z > 0 ? Math.PI : 0);
  });
  return stacks.map((s) => s.clone().add(v(P.x, P.y, P.z)));
}

/** HVDC converter station: two valve halls, reactors, coolers, AC yard. */
export function converter(k: Kit) {
  const P = PADS.converter, m = k.m, g1 = '#75857b', g2 = '#9caaa0';
  k.at(v(P.x, P.y, P.z), 0, () => {
    k.slab(m.gravel, 286, 226, 0, 0.03, 0); k.slab(m.asphalt, 276, 6.5, 0, 0.05, 98); k.slab(m.asphalt, 6.5, 200, -128, 0.05, 0);
    for (const z of [-52, 16]) { shed(k, 96, 22, 46, -58, z, g1, { band: g2, doors: 2, roof: '#66756b' }); for (let i = 0; i < 3; i++) { const x = 10 + i * 14; stack(k, x, 4.2, z, 2.4, 0.3); support(k, x, z, 4, 1.2); k.cyl(m.white, 1.5, 1.5, 5.6, x, 6.8, z, 26, '#cfd4d2'); k.cyl(m.galv, 1.7, 1.7, 0.2, x, 12.4, z, 26); k.rod(m.alu, v(-10, 10, z - 5 + i * 5), v(x - 1.5, 10, z), 0.09, 8); } k.at(v(66, 0, z), Math.PI / 2, () => transformer(k, 1.15, 400, 220)); for (let i = 0; i < 5; i++) { k.box(m.galv, 5.4, 2.2, 8, -98 + i * 8, 0, z + 31, '#98a2a2'); k.cyl(m.darkSteel, 1.6, 1.6, 0.3, -98 + i * 8, 2.2, z + 29, 18); k.cyl(m.darkSteel, 1.6, 1.6, 0.3, -98 + i * 8, 2.2, z + 33, 18); } }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) { const x = 92 + i * 11, z = -78 + j * 9; support(k, x, z, 2.4, 0.9); for (let q = 0; q < 5; q++) k.box(m.galv, 2.2, 0.34, 1.3, x, 3.3 + q * 0.62, z, '#a7aeae'); stack(k, x, 2.5, z, 0.8, 0.13); }
    for (let i = 0; i < 6; i++) post(k, 92 + i * 8, 30, 7, 3.4); k.rod(m.alu, v(90, 7, 30), v(134, 7, 30), 0.08, 8); k.at(v(120, 0, 52), 0, () => gantry(k, 30, 13));
    block(k, 34, 7, 14, -90, 78, { doors: 3 }); kiosk(k, 3, 2.4, 2.4, 0, 84); k.fence([[-143, -113], [143, -113], [143, 113], [-143, 113]], 3); k.fence([[-141, -111], [141, -111], [141, 111], [-141, 111]], 3.4, m.mesh); for (const x of [-110, -20, 70, 130]) lampPost(k, x, 104, 9, Math.PI);
  });
}

/** Grid-scale battery storage beside the grid supply point. */
export function batteries(k: Kit) {
  const P = PADS.bess, m = k.m;
  k.at(v(P.x, P.y, P.z), 0, () => {
    k.slab(m.gravel, 180, 100, 0, 0.03, 0); k.slab(m.asphalt, 172, 5, 0, 0.05, -2); k.slab(m.asphalt, 5, 92, 40, 0.05, 0);
    for (const z of [-38, -26, -14, 12, 24, 36]) for (let i = 0; i < 11; i++) { const x = -80 + i * 10; if (x > 32) continue; k.box(m.concrete, 6.7, 0.35, 3, x, 0, z); k.box(m.clad, 6.06, 2.6, 2.44, x, 0.35, z, '#e6e9e8'); k.box(m.paint, 6.1, 0.1, 2.5, x, 2.92, z, '#c9cecd'); for (let q = 0; q < 6; q++) { k.box(m.paint, 0.9, 2.2, 0.05, x - 2.5 + q, 0.5, z + 1.23, '#d8dcdb'); k.box(m.darkSteel, 0.6, 0.55, 0.06, x - 2.5 + q, 2.0, z + 1.24, '#6c7375'); } if (i % 2 === 0) { k.box(m.paint, 2.0, 2.1, 1.5, x + 5, 0.2, z, '#9aa79c'); k.box(m.darkSteel, 1.4, 0.8, 0.06, x + 5, 1.1, z + 0.78); } }
    k.at(v(66, 0, -18), 0, () => { transformer(k, 0.62, 132, 33, false); }); block(k, 16, 3.8, 6, 64, 20, { wall: m.clad, tint: '#66756a', doors: 2 }); for (let i = -1; i <= 1; i++) { post(k, 66 + i * 2.4, -38, 6, 1.5); }
    k.fence([[-90, -50], [90, -50], [90, 50], [-90, 50]], 2.6); for (const x of [-60, 0, 60]) lampPost(k, x, 45, 6, Math.PI);
  });
}

/** 40-odd megawatts of ground-mounted solar, following the lie of the land. */
export function solarFarm(k: Kit): THREE.Group {
  const m = k.m, B = new Kit(m, k.W), tilt = 0.33, L = 15.9, H = 4.62; const M: THREE.Matrix4[] = [];
  B.B.add(m.pv, (() => { const g = faces([[v(-L / 2, 0, H / 2), v(L / 2, 0, H / 2), v(L / 2, 0, -H / 2), v(-L / 2, 0, -H / 2)]]); return g.rotateX(tilt).translate(0, 1.75, 0); })()); B.B.add(m.alu, new THREE.BoxGeometry(L, 0.035, H).rotateX(tilt).translate(0, 1.725, 0), col('#b9bfc2'));
  for (let i = 0; i < 5; i++) { const x = -L / 2 + 1.2 + i * 3.37; B.box(m.galv, 0.09, 1.15, 0.06, x, -0.1, 1.35); B.box(m.galv, 0.09, 2.15, 0.06, x, -0.1, -1.35); } for (const z of [-1.5, -0.4, 0.8, 1.7]) B.rod(m.galv, v(-L / 2, 1.68 - z * Math.sin(tilt), z), v(L / 2, 1.68 - z * Math.sin(tilt), z), 0.04, 4);
  for (let z = SOLAR.z - SOLAR.d / 2 + 14; z < SOLAR.z + SOLAR.d / 2 - 10; z += 8.6) for (let x = SOLAR.x - SOLAR.w / 2 + 20; x < SOLAR.x + SOLAR.w / 2 - 16; x += 16.4) {
    if (Math.abs(x - SOLAR.x - 20) < 11 || Math.abs(z - SOLAR.z) < 7) continue; const s = Math.atan2(ground(x + 7, z) - ground(x - 7, z), 14);
    M.push(new THREE.Matrix4().compose(v(x, ground(x, z), z), new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), s), v(1, 1, 1)));
  }
  for (let i = 0; i < 9; i++) { const z = SOLAR.z - SOLAR.d / 2 + 40 + i * 54, x = SOLAR.x + 27; k.at(v(x, ground(x, z), z), 0, () => { k.box(m.concrete, 7, 0.4, 3.2, 0, -0.1, 0); k.box(m.clad, 6.1, 2.6, 2.4, 0, 0.3, 0, '#dfe3e2'); k.box(m.darkSteel, 2.2, 1.2, 0.05, -1.4, 1.1, 1.22); k.box(m.paint, 1.9, 1.9, 1.6, 4.4, 0.2, 0, '#66756a'); }); }
  const g = SOLAR, W = g.w / 2 + 3, D = g.d / 2 + 3, F: V3[][] = []; const run = (ax: number, az: number, bx: number, bz: number) => { const n = Math.round(Math.hypot(bx - ax, bz - az) / 3); for (let i = 0; i < n; i++) { const p = (t: number) => { const x = ax + ((bx - ax) * t) / n, z = az + ((bz - az) * t) / n; return v(x, ground(x, z), z); }; const a = p(i), b = p(i + 1); F.push([a, b, b.clone().add(v(0, 2, 0)), a.clone().add(v(0, 2, 0))]); k.box(m.timber, 0.1, 2.1, 0.1, a.x, a.y, a.z); } }; run(g.x - W, g.z - D, g.x + W, g.z - D); run(g.x + W, g.z - D, g.x + W, g.z + D); run(g.x + W, g.z + D, g.x - W, g.z + D); run(g.x - W, g.z + D, g.x - W, g.z - D); k.B.add(m.mesh, faces(F));
  return instances(B.B.geometries(), M);
}

/** Wood-pole distribution line; returns the three conductor paths. */
export function poleLine(k: Kit, route: [number, number][], kv: 33 | 11, tx: number[] = []): Wire[] {
  const H = kv === 33 ? 11.2 : 9.6, arm = kv === 33 ? 1.35 : 0.82, m = k.m, ph: Wire[] = [[], [], []]; const tops: V3[][] = [];
  route.forEach(([x, z], i) => {
    const a = route[Math.max(0, i - 1)], b = route[Math.min(route.length - 1, i + 1)], rot = Math.atan2(b[0] - a[0], b[1] - a[1]), end = i === 0 || i === route.length - 1; const y = ground(x, z);
    k.at(v(x, y, z), rot, () => {
      for (const e of end || tx.includes(i) ? [-0.95, 0.95] : [0]) { k.cyl(m.pole, 0.105, 0.165, H + 0.5, e, -0.5, 0, 12); k.cyl(m.galv, 0.115, 0.11, 0.05, e, H, 0, 12); } k.M.angle(v(-arm - 0.12, H - 0.28, 0.13), v(arm + 0.12, H - 0.28, 0.13), 0.1, v(0, 1, 0)); if (!end) for (const s of [-1, 1]) k.M.plate(v(s * arm * 0.7, H - 0.3, 0.13), v(0, H - 0.95, 0.13), 0.05, 0.008);
      tops[i] = [-arm, 0, arm].map((q, j) => { const yy = j === 1 && !end ? H + 0.04 : H - 0.2; if (j === 1 && !end) k.M.plate(v(0, H - 0.6, 0.12), v(0, H + 0.05, 0.12), 0.06, 0.01); stack(k, q, yy, j === 1 && !end ? 0.12 : 0.13, kv === 33 ? 0.42 : 0.2, kv === 33 ? 0.11 : 0.085, m.porcelainBrown, 10, 0.07); return k.world(v(q, yy + (kv === 33 ? 0.5 : 0.28), 0.13)); });
      k.box(m.paint, 0.16, 0.2, 0.02, end ? 0.95 : 0, 2.4, 0.17, '#e8b90c'); k.box(m.galv, 0.12, 0.09, 0.02, end ? 0.95 : 0, 1.9, 0.17);
      if (end) { const s = i === 0 ? -1 : 1; for (const e of [-0.95, 0.95]) { k.rod(m.galv, v(e, H - 0.6, 0), v(e, 0, s * 5.6), 0.012, 5); insulator2(k, v(e, H - 3, s * 1.2)); } for (let q = -1; q <= 1; q++) { stack(k, q * 0.45, H - 2.2, s * 0.3, 0.45, 0.07, m.porcelainBrown, 9, 0.07); k.rod(m.black, v(q * 0.45, H - 2.2, s * 0.3), v(0, H - 3.4, s * 0.25), 0.03, 6); } k.box(m.galv, 2.1, 0.08, 0.14, 0, H - 2.3, s * 0.25); k.rod(m.black, v(0, H - 3.4, s * 0.25), v(0.8, H - 4.2, s * 0.2), 0.045, 6); k.rod(m.black, v(0.8, H - 4.2, 0.2 * s), v(0.8, 2.5, 0.2 * s), 0.045, 8); k.box(m.galv, 0.16, 2.6, 0.12, 0.8, 0, 0.2 * s); }
      if (tx.includes(i)) { k.box(m.galv, 2.3, 0.12, 0.5, 0, H - 4.2, 0); k.box(m.galv, 1.0, 1.1, 0.62, 0, H - 4.08, 0, '#8c9697'); for (let q = 0; q < 9; q++) k.box(m.galv, 0.03, 0.8, 0.95, -0.4 + q * 0.1, H - 3.95, 0, '#97a1a2'); for (let q = -1; q <= 1; q++) { stack(k, q * 0.28, H - 2.98, 0.15, 0.3, 0.06, m.porcelainBrown, 8, 0.07); k.rod(m.black, v(q * 0.28, H - 2.65, 0.15), v(q * arm, H - 0.3, 0.13), 0.012, 4); } k.rod(m.black, v(0.5, H - 3.8, 0.2), v(0.95, H - 5, 0.2), 0.03, 6); k.rod(m.black, v(0.95, H - 5, 0.2), v(0.95, 0, 0.2), 0.03, 6); }
    });
  });
  for (let i = 0; i < route.length - 1; i++) for (let p = 0; p < 3; p++) { const a = tops[i][p], b = tops[i + 1][p], L = a.distanceTo(b); ph[p].push(...k.W.span(a, b, 1.25 * (L / 85) ** 2, kv === 33 ? 0.0085 : 0.006, 14)); }
  return ph;
}
function insulator2(k: Kit, p: V3) { k.B.add(k.m.porcelainBrown, new THREE.SphereGeometry(0.07, 8, 6).translate(p.x, p.y, p.z)); }
export const lines = { L33, L11 };
export { Members, type Mats };
