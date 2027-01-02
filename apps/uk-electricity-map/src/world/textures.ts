/**
 * Every texture in the scene, drawn in code. Nothing is downloaded.
 *
 * The repeating ones are worked out on other threads while the landscape is
 * built: a call here hands back an empty texture at once, and the picture is
 * filled in when it is ready. `painted()` resolves when they all are.
 */
import * as THREE from 'three';
import { rng } from './rng';
import type { G, Pixels } from './texgen';
import { ask } from './jobs';

let aniso = 8;
export const setAnisotropy = (n: number) => { aniso = n; };

function tex(srgb: boolean) {
  const t = new THREE.DataTexture(null, 1, 1, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const put = (t: THREE.DataTexture, d: Uint8ClampedArray, p: Pixels) => { t.image = { data: new Uint8Array(d.buffer as ArrayBuffer), width: p.w, height: p.h } as never; t.repeat.set(1 / p.size[0], 1 / p.size[1]); t.needsUpdate = true; };

let waiting: Promise<unknown>[] = [];
/** Resolves once every texture asked for so far has its picture. */
export const painted = async () => { while (waiting.length) { const w = waiting; waiting = []; await Promise.all(w); } };
/** Anything else the loading screen should wait for. */
export const later = (p: Promise<unknown>) => { waiting.push(p); };
type Kind = keyof typeof G;
const pair = <K extends Kind>(name: K) => (...args: Parameters<(typeof G)[K]>) => { const map = tex(true), normalMap = tex(false); waiting.push(ask('texture', { name, args }).then((p) => { put(map, p.colour!, p); put(normalMap, p.normal!, p); })); return { map, normalMap }; };
const single = <K extends Kind>(name: K) => () => { const t = tex(false); waiting.push(ask('texture', { name, args: [] }).then((p) => put(t, p.normal!, p))); return t; };

export const T = {
  brick: pair('brick'), block: pair('block'), roof: pair('roof'), render: pair('render'), cladding: pair('cladding'), roller: pair('roller'), concrete: pair('concrete'), gravel: pair('gravel'), asphalt: pair('asphalt'), bark: pair('bark'), boards: pair('boards'), pv: pair('pv'), palisade: pair('palisade'), panels: pair('panels'), mesh: pair('mesh'), galv: pair('galv'),
  ground: single('ground'), water: single('water'),
  /** A spray of leaves on transparent ground. Mip levels keep their coverage. */
  leaves(seed: number, pal: string[], count: number, long: number) {
    const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d')!, r = rng(seed);
    g.lineCap = 'round';
    // Many small sprigs with sky between them — one big rosette would read as
    // a single giant leaf from across a field.
    const sprigs = 30;
    for (let i = 0; i < sprigs; i++) {
      const sx = (0.09 + 0.82 * ((i % 6) + r()) / 6) * N, sy = (0.09 + 0.82 * (Math.floor(i / 6) + r()) / 5) * N, dir = r() * 6.283, L = 34 + r() * 34; if (Math.hypot(sx - N / 2, sy - N / 2) > N * 0.44) continue;
      g.strokeStyle = '#453b2c'; g.lineWidth = 2; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(dir) * L, sy + Math.sin(dir) * L); g.stroke();
      const n = Math.round(count / sprigs);
      for (let j = 0; j < n; j++) {
        const t = r(), a = dir + (r() - 0.5) * 2.6, off = (r() - 0.5) * 30 * (1.1 - t * 0.6), x = sx + Math.cos(dir) * L * t - Math.sin(dir) * off, y = sy + Math.sin(dir) * L * t + Math.cos(dir) * off, s = 6 + r() * 6;
        g.save(); g.translate(x, y); g.rotate(a); const q = new THREE.Color(pal[Math.floor(r() * pal.length)]); q.multiplyScalar(0.72 + (j / n) * 0.5); g.fillStyle = '#' + q.getHexString();
        g.beginPath(); g.moveTo(-s * long, 0); g.quadraticCurveTo(0, -s * 0.66, s * long, 0); g.quadraticCurveTo(0, s * 0.66, -s * long, 0); g.fill(); g.restore();
      }
    }
    // Bleed leaf colour into the transparent area so edges do not go dark.
    const img = g.getImageData(0, 0, N, N), D = img.data; let R = 0, G = 0, B = 0, W = 0;
    for (let i = 0; i < D.length; i += 4) if (D[i + 3] > 200) { R += D[i]; G += D[i + 1]; B += D[i + 2]; W++; }
    for (let i = 0; i < D.length; i += 4) if (D[i + 3] < 8) { D[i] = R / W; D[i + 1] = G / W; D[i + 2] = B / W; }
    const t = new THREE.DataTexture(new Uint8Array(D), N, N, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  },
  text(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  },
};
