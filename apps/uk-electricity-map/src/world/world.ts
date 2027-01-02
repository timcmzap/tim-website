/**
 * Assembles the scene in steps, so the loading bar reports real progress, and
 * runs the few things that need to happen every frame.
 */
import * as THREE from 'three';
import { patchShaders, air } from './patch';
import { T, painted, setAnisotropy } from './textures';
import { ask } from './jobs';
import { makeMaterials, thin, type Mats } from './materials';
import { makeLand, terrain, ribbon, dashes, type Land } from './land';
import { ROADS, curve, L400, NORTH, NUC, L132, coast, setHeights } from './plan';
import { bakeSky, type SkyLook } from './sky';
import { sea } from './sea';
import { buildLine, L6, L6T, L4, L4T, Wires, type Line } from './steel';
import { windFarm, offshoreSubstation, type Farm } from './wind';
import { v, Batch, detail } from './gfx';
import { Lite } from './lite';
import { Vegetation } from './veg';
import { Kit } from './kit';
import { coastalSubstation, gridSupplyPoint, bulkSupplyPoint, primarySubstation } from './subs';
import { nuclear, gasStation, converter, batteries, solarFarm, poleLine } from './plants';
import { digesterPlant } from './digester';
import { L33, L11 } from './plan';
import { town, dressGardens, type Garden } from './town';
import { parkCars } from './cars';
import { estate, type Anchors } from './estate';
import { meterRoom, indoor } from './meterroom';
import { dataHall, hallLight } from './datahall';
import { campus, office, HQ } from './campus';
import type { Folk } from './folk';
import { PADS } from './plan';
import { elexonFloor, floorLight } from './elexon';
import { roomAt, HALL, FLOOR4 } from './indoors';
import type { Wire } from './steel';

export type Quality = 'high' | 'low';
type Baked = ReturnType<typeof bakeSky>;

export const LOOKS: Record<'light' | 'dark', { sky: SkyLook; sun: string; sunI: number; envI: number; haze: string; hazeSun: string; density: number; shade: number; exposure: number; lamps: number; deep: string }> = {
  light: {
    sky: { sun: v(-0.52, 0.62, 0.59).normalize(), cover: 0.425, cloudGain: 1.05, exposure: 1, turbidity: 0.8, night: 0 },
    sun: '#fff1dc', sunI: 4.2, envI: 1.0, haze: '#a3bbd4', hazeSun: '#e4e2dc', density: 0.000098, shade: 0.58, exposure: 1.32, lamps: 0, deep: '#0f2c37',
  },
  dark: {
    sky: { sun: v(-0.93, 0.045, 0.36).normalize(), cover: 0.42, cloudGain: 1, exposure: 1.5, turbidity: 1.5, night: 0.9 },
    sun: '#ff9a5a', sunI: 0.75, envI: 0.95, haze: '#3a4258', hazeSun: '#a9694c', density: 0.000062, shade: 0.3, exposure: 2.2, lamps: 1, deep: '#0a1a26',
  },
};

/** Typical thickness of the finest materials, in metres. */
const SMALL: Record<string, number> = { porcelain: 0.36, porcelainBrown: 0.4, galv: 0.2, darkSteel: 0.3, alu: 0.25, tower: 0.45, black: 0.7, glass: 0.7, palisade: 0.5, mesh: 0.4, roller: 1.2, window: 1.0, lamp: 0.4 };

/** Where the indoor parts are, and how close you need to be for them to be drawn. */
/** Where people work: near either of these, they are fetched whatever layer is open. */
const HALL_AT = v(5090, PADS.estate.y + 1.5, HALL.z0 + 6), FLOOR_AT = v(HQ.x + 11, FLOOR4.y + 1.5, HQ.z + 6);
const ESTATE = { c: v(5130, 34, 325), r: 300 }, CAMPUS = { c: v(5175, 46, 135), r: 460 };

export class World {
  group = new THREE.Group();
  sun = new THREE.DirectionalLight('#fff', 4);
  mats!: Mats; land!: Land; farm!: Farm; line400!: Line; lineNorth!: Line; line132!: Line; lineNuc!: Line;
  seaU!: ReturnType<typeof sea>['uniforms'];
  wires = new Wires(); veg!: Vegetation;
  private skies: Partial<Record<'light' | 'dark', Baked>> = {};
  private theme: 'light' | 'dark' = 'light';
  private shadowKey = ''; exposure = 1;
  updaters: ((t: number, cam: THREE.Camera) => void)[] = [];

  constructor(private gl: THREE.WebGLRenderer, private scene: THREE.Scene, public quality: Quality) {
    patchShaders(); detail.low = quality === 'low';
    setAnisotropy(Math.min(8, gl.capabilities.getMaxAnisotropy()));
  }

  /** Build steps as [label, work]; the caller yields to the browser between them. */
  steps(theme: 'light' | 'dark'): [string, () => void | Promise<void>][] {
    const hi = this.quality === 'high', g = this.group, relief = ask('heights', null).then(setHeights);
    return [
      ['Mixing the sky', () => this.setTheme(theme)],
      ['Making materials', () => { this.mats = makeMaterials(); }],
      ['Dividing the fields', () => { this.land = makeLand(hi ? 4096 : 2048); }],
      ['Shaping the ground', async () => { await relief; g.add(terrain(this.land, T.ground())); this.roads(); }],
      ['Filling the sea', () => { this.farm = windFarm(this.mats, !hi); g.add(this.farm.group); const s = sea(T.water(), [...this.farm.positions]); this.seaU = s.uniforms; g.add(s.mesh); const o = offshoreSubstation(this.mats); o.position.set(-2230, 0, 480); o.rotation.y = 0.3; g.add(o); this.updaters.push((t) => this.farm.update(t)); }],
      ['Raising the pylons', () => {
        const m = this.mats, W = this.wires, k = 9.6 / (340 * 340); // about 10 m of sag on a 340 m span
        this.line400 = buildLine(L400, L6, L6T, m, W, k, 0.0143); this.lineNorth = buildLine(NORTH, L6, L6T, m, W, k, 0.0143); this.lineNuc = buildLine(NUC, L6, L6T, m, W, k, 0.0143);
        this.line132 = buildLine(L132, L4, L4T, m, W, 5.2 / (230 * 230), 0.0098);
        g.add(this.line400.group, this.lineNorth.group, this.lineNuc.group, this.line132.group);
      }],
      ['Equipping substations', () => this.site((k) => { coastalSubstation(k); }, (k) => gridSupplyPoint(k), (k) => bulkSupplyPoint(k), (k) => primarySubstation(k))],
      ['Building power stations', () => this.site((k) => nuclear(k), (k) => { this.stacks = gasStation(k); }, (k) => converter(k), (k) => batteries(k), (k) => { g.add(solarFarm(k)); }, (k) => digesterPlant(k))],
      ['Building the town', () => this.site((k) => { this.gardens = town(k); })],
      ['Fitting out the industrial estate', () => this.site((k) => { const e = estate(k); this.anchors = e.anchors; this.group.add(e.signs); this.gardens.push({ trees: e.trees, hedges: [] }); })],
      ['Fitting the meter', () => { const k = new Kit(this.mats, this.wires), r = meterRoom(k, !hi); this.addRoom(k, r.extra, ESTATE, (t) => r.update(t, this.topic)); this.hire(r.staff, null, ESTATE.c, 40); }],
      ['Staffing the control room', () => { const k = new Kit(this.mats, this.wires), r = dataHall(k, !hi); this.addRoom(k, r.extra, ESTATE, (t) => r.update(t, this.topic, this.still)); this.hire(r.staff, r.extra, HALL_AT, 45); }],
      ['Building the business park', () => this.site((k) => { const c = campus(k, !hi); this.addRoom(null, c.group, CAMPUS, (t) => c.update(this.still ? 20 : t)); this.hire(c.staff, c.group, CAMPUS.c, 900); this.gardens.push({ trees: c.trees, hedges: [], own: true }); })],
      ['Opening Elexon’s office', () => { const k = new Kit(this.mats, this.wires), r = elexonFloor(k, !hi); this.addRoom(k, r.extra, CAMPUS, (t) => r.update(t, this.topic, this.still)); this.hire(r.staff, r.extra, FLOOR_AT, 45); }],
      ['Setting wood poles', () => this.site((k) => { this.line33 = poleLine(k, L33, 33); }, (k) => { this.line11 = poleLine(k, L11, 11, [3]); })],
      ['Stringing the wires', () => { g.add(this.wires.build(this.mats.wire)); }],
      ['Planting hedges', () => { this.veg = new Vegetation(this.gl, this.land, this.mats, this.quality); this.veg.plant(() => true); dressGardens(this.veg, this.gardens); }],
      ['Growing trees', () => { this.veg.build(); g.add(this.veg.group); }],
      ['Switching on', async () => { await painted(); if (!hi) this.lite = new Lite(this.group, new Set([this.farm.group, ...this.farm.group.children.flatMap((c) => [c, ...c.children]), ...this.veg.group.children.filter((c) => c.name !== 'hedges')]), SMALL); this.collectFine(); this.setTheme(theme); }],
    ];
  }

  /** Hands each new thing's shaders to the graphics chip straight away, so they are ready by the time the building is. */
  private sent = new Set<THREE.Object3D>();
  warm(cam: THREE.Camera) { for (const o of this.group.children) if (!this.sent.has(o)) { this.sent.add(o); this.gl.compile(o, cam, this.scene); } }

  /** Rooms and the people in them, drawn only when the camera is near. */
  /** People are fetched in this order once the Data layer is open, or at once if you go near them. */
  private staff: { f: Folk; at: THREE.Vector3; near: number }[] = []; layer = 'physical';
  private hire(f: Folk, into: THREE.Object3D | null, at: THREE.Vector3, near: number) { f.seen = () => this.refreshShadows(); into?.add(f.group); this.staff.push({ f, at, near }); }
  private staffing(cam: THREE.Vector3, t: number) { let next = this.layer === 'data'; for (const s of this.staff) { const d = cam.distanceTo(s.at); if (next || d < s.near) s.f.load(); if (!s.f.here) next = false; const on = d < Math.max(150, s.near); s.f.group.visible = on; if (on) s.f.update(this.still ? 2 : t); } }
  private rooms: { o: THREE.Group; at: THREE.Vector3; near: boolean }[] = [];
  private addRoom(k: Kit | null, extra: THREE.Group, at: { c: THREE.Vector3; r: number }, update: (t: number) => void) { const o = k ? k.build() : new THREE.Group(); o.add(extra); o.userData.reach = at.r; this.group.add(o); this.rooms.push({ o, at: at.c, near: true }); this.updaters.push((t) => { if (o.visible) update(t); }); }
  /** The open topic, for the screen in the data hall, and whether movement is switched off. */
  topic: string | null = null; still = false;
  gardens: Garden[] = []; anchors!: Anchors;
  line33: Wire[] = []; line11: Wire[] = []; stacks: THREE.Vector3[] = [];
  private site(...fns: ((k: Kit) => void)[]) { for (const f of fns) { const k = new Kit(this.mats, this.wires); f(k); this.group.add(k.build()); if (k.cars.length) this.group.add(parkCars(this.mats, k.cars)); this.land.paint((g, c) => { for (const { p, hard } of k.feet) for (const [x, s] of [[g, hard ? '#77766f' : '#a19e96'], [c, 'rgb(240,0,0)']] as const) { x.fillStyle = s; x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q.x, q.z) : x.moveTo(q.x, q.z))); x.closePath(); x.fill(); } }); } }

  /**
   * Things too small to see from far off: insulators, fence wire, bolted
   * steelwork, car trim. Each is skipped once its typical thickness covers
   * less than about a third of a pixel, which roughly halves the overview's
   * work without a visible change. Pylons are not in the list.
   */
  private fine: { o: THREE.Mesh; c: THREE.Vector3; r: number; size: number }[] = [];
  private ground: THREE.Mesh[] = [];
  private lite?: Lite;
  /** Raised when a device is struggling even at its lowest resolution. */
  thrift = 1;
  private collectFine() {
    const size = SMALL;
    this.group.updateMatrixWorld(true);
    this.group.traverse((x) => {
      const o = x as THREE.Mesh; if (o.name === 'terrain') this.ground.push(o); if (!o.isMesh || Array.isArray(o.material)) return;
      const n = o.material.name, z = size[n]; if (!z || (n === 'tower' && (o as THREE.InstancedMesh).isInstancedMesh) || (this.lite && (o as THREE.InstancedMesh).isInstancedMesh)) return;
      const i = o as THREE.InstancedMesh; let b: THREE.Sphere; if (i.isInstancedMesh) { i.computeBoundingSphere(); b = i.boundingSphere!; } else { o.geometry.computeBoundingSphere(); b = o.geometry.boundingSphere!; }
      const w = b.clone().applyMatrix4(o.matrixWorld); this.fine.push({ o, c: w.center, r: w.radius, size: z });
    });
  }
  private thinOut(cam: THREE.PerspectiveCamera) {
    let changed = false; const k = thin.uPx.value * (this.quality === 'high' ? 0.32 : 0.45) * this.thrift;
    for (const f of this.fine) { const d = Math.max(cam.position.distanceTo(f.c) - f.r, 1), on = f.size / (d * k) > ((f.o.userData.fine ?? true) ? 0.9 : 1.05); if (on !== (f.o.userData.fine ?? true)) { f.o.userData.fine = on; f.o.visible = on && f.o.userData.on !== false; changed = true; } }
    // From height, every other row of the ground is enough.
    const top = this.quality === 'high' ? 230 : 110; for (const { geometry: g } of this.ground) if (g.userData.full) { const high = cam.position.y > (g.userData.low ? top : top + 40); if (high !== g.userData.low) { g.userData.low = high; g.setDrawRange(high ? g.userData.full : 0, high ? g.userData.half : g.userData.full); } }
    return changed;
  }

  private roads() {
    const B = new Batch(), m = this.mats; const add = (geo: THREE.BufferGeometry, mat: THREE.Material) => B.add(mat, geo);
    for (const r of ROADS) {
      const c = curve(r.pts, 5), h = r.w / 2;
      add(ribbon(c, -h, h, 0.04), m.asphalt);
      if (r.lines) { for (const d of dashes(curve(r.pts, 1.5), 0, 0.12, 4, 5, 0.05)) add(d, m.line); if (!r.pave) for (const s of [-1, 1]) add(ribbon(c, s * (h - 0.35) - 0.06, s * (h - 0.35) + 0.06, 0.05), m.line); }
      if (r.pave) for (const s of [-1, 1]) add(ribbon(c, s > 0 ? h : -h - 1.9, s > 0 ? h + 1.9 : -h, 0.14), m.paving);
    }
    this.group.add(B.build({ cast: false }));
  }

  setTheme(theme: 'light' | 'dark') {
    this.theme = theme; const L = LOOKS[theme], hi = this.quality === 'high';
    const b = (this.skies[theme] ??= bakeSky(this.gl, L.sky, hi ? 1024 : 512));
    this.scene.background = b.background; air.uSky.value = b.background as THREE.CubeTexture; this.scene.environment = b.environment; this.scene.environmentIntensity = L.envI;
    this.scene.fog = new THREE.Fog('#fff', 1, 2);
    air.uHaze.value.set(L.haze); air.uHazeSun.value.set(L.hazeSun); air.uHazeDensity.value = L.density; air.uCloudShade.value = L.shade; air.uSunDir.value.copy(L.sky.sun);
    this.sun.color.set(L.sun); this.sun.intensity = L.sunI; this.exposure = L.exposure;
    if (this.seaU) this.seaU.uDeep.value.set(L.deep);
    if (this.mats) { this.mats.lamp.emissiveIntensity = L.lamps * 7; this.mats.beacon.emissiveIntensity = 0.6 + L.lamps * 9; this.mats.windowLit.emissiveIntensity = L.lamps * 2.2; }
    // Indoors: a white strip light, and the window's glow while there is daylight.
    indoor.uLampC.value.set('#fff0da').multiplyScalar(theme === 'dark' ? 9 : 11); indoor.uWinC.value.set(theme === 'dark' ? '#ff9a5a' : '#cfe0f2').multiplyScalar(theme === 'dark' ? 0.5 : 5); indoor.uSkyIn.value = theme === 'dark' ? 0.6 : 0.5;
    hallLight.uLampC.value.set('#eef4ff').multiplyScalar(74); hallLight.uWinC.value.set('#bfe8d6').multiplyScalar(13); hallLight.uSkyIn.value = theme === 'dark' ? 1.6 : 0.75;
    floorLight.uLampC.value.set('#fff3e2').multiplyScalar(theme === 'dark' ? 34 : 36); floorLight.uWinC.value.set(theme === 'dark' ? '#6f86b8' : '#dbe8f6').multiplyScalar(theme === 'dark' ? 6 : 26); floorLight.uSkyIn.value = theme === 'dark' ? 1.3 : 1.05;
    if (office.ceil) { office.ceil.emissiveIntensity = L.lamps * 1.1; office.floor!.emissiveIntensity = L.lamps * 0.3; office.strip!.emissiveIntensity = L.lamps ? 6 : 1.1; office.screen!.emissiveIntensity = L.lamps ? 0.7 : 0.9; }
    this.shadowKey = '';
  }

  initLights() {
    const s = this.sun, hi = this.quality === 'high';
    s.castShadow = true; s.shadow.mapSize.setScalar(hi ? 4096 : 1024); s.shadow.bias = -0.0004;
    s.shadow.autoUpdate = false; this.scene.add(s, s.target);
  }

  /** Point the shadow map at whatever the camera is studying. */
  update(t: number, cam: THREE.PerspectiveCamera, target: THREE.Vector3, px: number) {
    air.uTime.value = t; thin.uPx.value = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / px;
    const inside = roomAt(cam.position), d = cam.position.distanceTo(target), rad = inside ? inside.rad : THREE.MathUtils.clamp(d * 0.95, 45, 1500), q = Math.pow(2, Math.round(Math.log2(rad) * 2) / 2);
    const f = target.clone(), grid = q / 6; f.set(Math.round(f.x / grid) * grid, Math.round(f.y / grid) * grid, Math.round(f.z / grid) * grid);
    const key = [f.x, f.y, f.z, q, this.theme].join(), sh = this.sun.shadow;
    if (key !== this.shadowKey) {
      this.shadowKey = key; const c = sh.camera; c.left = c.bottom = -q; c.right = c.top = q; c.near = 10; c.far = 4000; c.updateProjectionMatrix();
      sh.normalBias = q / 900; sh.bias = inside ? -0.000006 : -0.0004; this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(LOOKS[this.theme].sky.sun, 1800); this.sun.target.updateMatrixWorld(); sh.needsUpdate = true;
    }
    if (this.veg?.update(cam.position, target)) sh.needsUpdate = true; this.veg?.grassAt(cam);
    for (const r of this.rooms) { const near = cam.position.distanceTo(r.at) < r.o.userData.reach; if (near !== r.near) { r.near = r.o.visible = near; sh.needsUpdate = true; } }
    this.staffing(cam.position, t);
    if (this.thinOut(cam)) sh.needsUpdate = true;
    if (this.lite) { if (this.lite.update(cam, thin.uPx.value, this.thrift)) sh.needsUpdate = true; this.farm.pick(cam.position, this.lite.frustum); }
    for (const u of this.updaters) u(t, cam);
  }
  refreshShadows() { this.sun.shadow.needsUpdate = true; }
  dispose() { Object.values(this.skies).forEach((s) => s?.dispose()); this.scene.background = null; this.scene.environment = null; }
}
export { coast };
