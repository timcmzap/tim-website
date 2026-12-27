import { Kit } from './kit.js';
import { table } from './materials.js';
import { Tracer } from './pathtracer.js';
import * as homes from './homes.js';
import { scenes } from './scenes.js';

window.run = async (name, o = {}) => {
  const t0 = performance.now(), sc = scenes[name], k = new Kit(sc.seed || 7); sc.build(k, homes); const own = k.n;
  if (sc.across !== false) k.across(...(sc.across || [-40, 50, 24])); const B = 200; k.quad([-B, -0.165, -B], [B, -0.165, -B], [B, -0.165, B], [-B, -0.165, B], 'page', 0.5);
  const m = k.mesh(), v = { ...sc.view, ...(o.view || {}) }, C = v.pos, yaw = Math.atan2(-(v.look[0] - C[0]), -(v.look[2] - C[2])), F = [-Math.sin(yaw), -Math.cos(yaw)], R = [Math.cos(yaw), -Math.sin(yaw)];
  let f = v.frame; const px = p => { const x = p[0] - C[0], z = p[2] - C[2], d = x * F[0] + z * F[1]; return [(x * R[0] + z * R[1]) / d, (p[1] - C[1]) / d]; };
  if (!f) { f = [9, -9, 9, -9]; for (let i = 0; i < own; i++) { const [a, b] = px([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]); f = [Math.min(f[0], a), Math.max(f[1], a), Math.min(f[2], b), Math.max(f[3], b)]; } }
  else { const a = px([f[0], f[2], v.look[2]]), b = px([f[1], f[3], v.look[2]]); f = [a[0], b[0], a[1], b[1]]; }
  const [pl, pr, pb, pt] = v.pad || [0.03, 0.03, 0.03, 0.02]; let w = f[1] - f[0], h = f[3] - f[2]; f = [f[0] - w * pl, f[1] + w * pr, f[2] - h * pb, f[3] + h * pt]; w = f[1] - f[0]; h = f[3] - f[2];
  let W = o.w || sc.w || 900, H = o.h || sc.h || Math.round((W * h) / w); if (!v.frame) { const asp = W / H; if (w / h < asp) { const e = (h * asp - w) / 2; f[0] -= e; f[1] += e; } else f[3] += w / asp - h; }
  if (o.crop) { const [a, b, c, d] = o.crop, x = f[0], y = f[3], ww = f[1] - f[0], hh = f[3] - f[2]; f = [x + ww * a, x + ww * c, y - hh * d, y - hh * b]; H = Math.round((W * (f[3] - f[2])) / (f[1] - f[0])); }
  const T = (window.tracer ||= new Tracer()); T.load({ pos: m.pos, nrm: m.nrm, mats: table(), sun: o.sun || sc.sun || [-0.62, 0.72, 0.62], sunE: [4.6, 4.05, 3.3], lamps: m.lamps }); T.camera({ pos: C, yaw, focus: 1, frame: f });
  const t1 = performance.now(), name2 = o.as || name; await T.render({ w: W, h: H, spp: o.spp || 32, onTile: t => fetch(`/tile?n=${name2}&W=${W}&H=${H}&x=${t.x}&y=${t.y}&w=${t.w}&h=${t.h}`, { method: 'POST', body: t.data.buffer }) });
  return { W, H, tris: own / 3, load: Math.round(t1 - t0), trace: Math.round(performance.now() - t1), frame: f, marks: (k.marks || []).map(([p, q]) => [px(p), px(q)]) };
};
window.ready = true;
