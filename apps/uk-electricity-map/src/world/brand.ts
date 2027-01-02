/**
 * The two made-up companies on the Data layer. They are named after the jobs
 * they do, so nobody real is being shown. Elexon is real, and gets its name in
 * plain lettering rather than a copy of its logo.
 */
import * as THREE from 'three';
import { T } from './textures';

type G = CanvasRenderingContext2D;
export type Brand = 'data' | 'meter';
export const NAME: Record<Brand, string> = { data: 'Data Service Co.', meter: 'Metering Service Co.' };
export const HUE: Record<Brand, string> = { data: '#2f6fd6', meter: '#0f6b4b' };
const face = (w: number, n: number) => `${w} ${n}px "Helvetica Neue", Arial, sans-serif`;

/** The badge, `s` across: rising bars for the readings, a dial for the meter. */
export function mark(g: G, b: Brand, x: number, y: number, s: number, back = HUE[b], ink = '#ffffff') {
  g.save(); g.translate(x, y); g.fillStyle = back; g.beginPath(); g.roundRect(0, 0, s, s, s * 0.24); g.fill(); g.fillStyle = g.strokeStyle = ink;
  if (b === 'data') [0.26, 0.5, 0.36, 0.62].forEach((h, i) => { g.beginPath(); g.roundRect(s * (0.18 + i * 0.17), s * (0.8 - h), s * 0.12, s * h, s * 0.03); g.fill(); });
  else { g.lineWidth = s * 0.085; g.lineCap = 'round'; g.beginPath(); g.arc(s / 2, s * 0.56, s * 0.3, Math.PI * 0.86, Math.PI * 2.14); g.stroke(); g.beginPath(); g.moveTo(s / 2, s * 0.58); g.lineTo(s * 0.64, s * 0.36); g.stroke(); g.beginPath(); g.arc(s / 2, s * 0.58, s * 0.065, 0, 7); g.fill(); }
  g.restore();
}
/** Badge and name on one line, `s` tall, starting at x and centred on y. Returns its width. */
export function lockup(g: G, b: Brand, x: number, y: number, s: number, ink: string, back?: string, markInk?: string) { mark(g, b, x, y - s / 2, s, back, markInk); g.font = face(700, s * 0.68); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = ink; g.fillText(NAME[b], x + s * 1.28, y + s * 0.03); const w = s * 1.28 + g.measureText(NAME[b]).width; g.textBaseline = 'alphabetic'; return w; }

/** A flat sign `w` by `h` metres, drawn at `s` pixels to the metre. */
export function sign(w: number, h: number, s: number, draw: (g: G, W: number, H: number) => void, mat: (t: THREE.Texture) => THREE.Material) { const t = T.text((g, W, H) => draw(g, W, H), Math.round(w * s), Math.round(h * s)); t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(t)); m.receiveShadow = true; return m; }
/** Words centred on a clear background, for lettering fixed straight to a wall. */
export const words = (s: string, ink: string, weight = 700, gap = '0px') => (g: G, W: number, H: number) => { g.clearRect(0, 0, W, H); g.fillStyle = ink; g.font = face(weight, H * 0.9); (g as never as { letterSpacing: string }).letterSpacing = gap; const k = Math.min(1, W / g.measureText(s).width); g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(W / 2, H / 2); g.scale(k, k); g.fillText(s, 0, H * 0.04); };
