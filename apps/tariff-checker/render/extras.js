/* What a home can have added: solar panels, a battery, a heat pump and a car with its charger.
 * Each is put in after the home is built, so everything else in the picture stays exactly as it was.
 * They must not overlap in the picture, because the page lays any mix of them over the plain home. */
import { solar, heatPump, evBox } from './homes.js';
import { chargePost } from './street.js';
import { macan } from './macan.js';
const rad = d => (d * Math.PI) / 180, LEFT = -Math.PI / 2, PAINT = 'carPine', PAGE = -0.165;

/* A home battery standing against a wall, with its inverter above. Back on z = 0. */
function battery(k, x, z, rot = 0, { h = 1.12, w = 0.66, inverter = true } = {}) {
  k.at(x, 0, z, rot, () => {
    k.box(-w / 2 - 0.04, 0, 0.01, w / 2 + 0.04, 0.06, 0.27, 'concrete', { bev: 0.01 });
    k.box(-w / 2 + 0.02, 0.06, 0.04, w / 2 - 0.02, 0.1, 0.2, 'plasticBlack');
    k.box(-w / 2, 0.1, 0.03, w / 2, h, 0.22, 'unit', { bev: 0.035 });
    k.box(-w / 2 + 0.002, h * 0.62, 0.2, w / 2 - 0.002, h * 0.62 + 0.006, 0.2206, 'plasticGrey'); // the join between modules
    k.box(w / 2 - 0.1, h - 0.34, 0.22, w / 2 - 0.085, h - 0.12, 0.2225, 'ledGreen');
    if (!inverter) return;
    k.box(-0.2, h + 0.3, 0.01, 0.2, h + 0.78, 0.16, 'unit', { bev: 0.025 }); k.box(-0.06, h + 0.62, 0.16, 0.06, h + 0.68, 0.162, 'black');
    for (const X of [-0.1, 0.1]) k.tube([[X, h - 0.02, 0.06], [X, h + 0.31, 0.06]], 0.013, 'plasticGrey', 8);
  });
}
const drape = (k, pts, r = 0.014) => { const out = []; for (let i = 0; i < pts.length - 1; i++) { const p = j => pts[Math.min(pts.length - 1, Math.max(0, j))]; for (let s = 0; s < 10; s++) { const t = s / 10; out.push([0, 1, 2].map(a => 0.5 * (2 * p(i)[a] + (p(i + 1)[a] - p(i - 1)[a]) * t + (2 * p(i - 1)[a] - 5 * p(i)[a] + 4 * p(i + 1)[a] - p(i + 2)[a]) * t * t + (3 * p(i)[a] - p(i - 1)[a] - 3 * p(i + 1)[a] + p(i + 2)[a]) * t ** 3))); } } out.push(pts.at(-1)); k.tube(out, r, 'rubber', 7); };
/* Backed onto a drive: nose to the street, plugged in at the rear. */
/* Charged at the back wing, where a Macan's sockets are. */
function onDrive(k, x, z, box, size) { k.at(x, 0.012, z, LEFT, () => macan(k, PAINT, size)); evBox(k, box.x, box.y); const s = Math.sign(box.x - x) || 1; drape(k, [[box.x, box.y, 0.06], [box.x + 0.02, box.y - 0.55, 0.14], [(box.x + x + s * 0.9) / 2, 0.14, 0.45], [x + s * 1.02, 0.5, z - 1.8], [x + s * 0.885, 0.85, z - 1.64]]); }
/* Parked along the street, nose to the right. */
const onStreet = (k, x, z) => k.at(x, PAGE, z, 0, () => macan(k, PAINT));
/* Panels on a slope that faces the street. */
const front = (k, [x, y, z], pitch, v, cols, rows = 1) => { const s = Math.sin(rad(pitch)), c = Math.cos(rad(pitch)); solar(k, [x, y + v * s, z - v * c], [1, 0, 0], [0, s, -c], cols, rows); };
/* A terrace has nowhere at the side, so things stand in front of the bay, where the railings hide them least. */
const terrace = (i, hp, bat) => { const X = i * 5.1, cut = (hp + 0.62 + bat - 0.37) / 2; return {
  solar: k => front(k, [X + 0.32, 5.7, 0.2], 35, 0.3, 4, 2),
  heatpump: k => heatPump(k, X + hp, 1.02), battery: k => battery(k, X + bat, 0.68, 0, { h: 1.05, inverter: false }),
  ev: k => { const c = X - 2.05, z = 4.14; onStreet(k, c, z); evBox(k, X + 1.9, 1.5, 0.0); drape(k, [[X + 1.9, 1.45, 0.06], [X + 1.84, 0.7, 0.16], [X + 1.5, 0.03, 0.7], [X + 1.42, 0.03, 1.9], [X + 1.3, 0.03, 2.8], [X + 1.1, PAGE + 0.03, 3.2], [X + 0.6, PAGE + 0.03, 3.3], [c + 1, PAGE + 0.03, z - 0.97], [c - 1.4, PAGE + 0.03, z - 0.97], [c - 1.72, 0.3, z - 1.0], [c - 1.66, 0.68, z - 0.89]]); },
  hide: { heatpump: { hedge: [X, X + cut] }, battery: { hedge: [X + cut, X + 5.1] } },
}; };

export const extras = {
  detached: {
    solar: k => { front(k, [2.52, 5.54, 0.36], 34, 0.75, 4); front(k, [3.08, 5.54, 0.36], 34, 2.47, 3); },
    heatpump: k => heatPump(k, -0.42, -3.5, LEFT), battery: k => battery(k, -0.03, -1.35, LEFT),
    ev: k => { k.quad([-1.28, 0.012, 0.75], [3.5, 0.012, 0.75], [3.5, 0.012, 4.598], [-1.28, 0.012, 4.598], 'gravel', 0.5); k.box(3.5, -0.05, 0.7, 3.6, 0.05, 4.598, 'kerb', { bev: 0.01 }); onDrive(k, 1.1, 2.43, { x: 3.15, y: 1.4 }, 0.91); },
    hide: { ev: { drive: true } },
  },
  semi: {
    solar: k => { const s = Math.sin(rad(42)), c = Math.cos(rad(42)), up = (z, v, n) => solar(k, [-0.38 + v * c, 5.37 + v * s, z], [0, 0, -1], [c, s, 0], n, 1); up(-1.47, 0.4, 4); up(-2.59, 2.12, 2); front(k, [3.1, 5.37, 0.38], 42, 2.95, 2); },
    heatpump: k => heatPump(k, -0.42, -5.1, LEFT), battery: k => battery(k, -0.03, -3.35, LEFT),
    ev: k => onDrive(k, -0.25, 2.78, { x: 0.5, y: 1.5 }),
  },
  end: terrace(2, 2.75, 3.92), mid: terrace(1, 3.4, 4.42),
  bungalow: {
    solar: k => { front(k, [1.3, 2.83, 0.46], 38, 0.7, 4); front(k, [2.9, 2.83, 0.46], 38, 2.42, 3); },
    heatpump: k => heatPump(k, -0.42, -4.1, LEFT), battery: k => battery(k, -0.03, -1.25, LEFT, { inverter: false }),
    ev: k => { k.quad([-1.18, 0.012, 0.72], [3.5, 0.012, 0.72], [3.5, 0.012, 4.998], [-1.18, 0.012, 4.998], 'blockPave', 0.5); onDrive(k, 0.42, 2.95, { x: 0.62, y: 1.45 }); },
    hide: { ev: { drive: true } },
  },
  flats: {
    solar: k => { const t = rad(30), s = Math.sin(t), c = Math.cos(t); for (const X of [1.2, 11.6]) { solar(k, [X, 12.2, -1.1], [1, 0, 0], [0, s, -c], 4, 1); for (let i = 0; i <= 4; i++) { const x = X + 0.05 + i * 1.09; k.tube([[x, 11.85, -2.45], [x, 13.05, -2.5]], 0.02, 'galv', 6); k.tube([[x, 11.85, -1.15], [x, 12.25, -1.15]], 0.02, 'galv', 6); } } },
    heatpump: k => heatPump(k, -0.45, -5.5, LEFT), battery: k => battery(k, -0.03, -1.6, LEFT),
    ev: k => { onStreet(k, 3.3, 6.5); k.at(0, PAGE, 0, 0, () => chargePost(k, 6.25, 5.75)); drape(k, [[6.38, 0.72, 5.75], [6.4, 0.15, 5.75], [6.0, PAGE + 0.03, 5.6], [5, PAGE + 0.03, 5.53], [2, PAGE + 0.03, 5.53], [1.58, 0.3, 5.5], [1.64, 0.68, 5.61]]); },
  },
  converted: {
    solar: k => { front(k, [0.75, 9.22, 0.36], 40, 0.7, 1, 2); front(k, [5.1, 9.22, 0.36], 40, 0.7, 1, 2); },
    heatpump: k => heatPump(k, -0.45, -4.6, LEFT), battery: k => battery(k, -0.03, -0.9, LEFT),
    ev: k => { onStreet(k, 1.45, 5.55); k.at(0, PAGE, 0, 0, () => chargePost(k, 4.35, 4.75)); drape(k, [[4.48, 0.72, 4.75], [4.5, 0.15, 4.75], [4.1, PAGE + 0.03, 4.66], [3.2, PAGE + 0.03, 4.58], [0.2, PAGE + 0.03, 4.58], [-0.27, 0.3, 4.55], [-0.21, 0.68, 4.66]]); },
  },
};
