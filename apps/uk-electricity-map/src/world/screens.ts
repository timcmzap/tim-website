/**
 * What the big screens show at each stop: stop 3 at the data company, and stops
 * 5 to 8 in Elexon's office. Every figure is an
 * example, and matches the one in the words: see data/readings.ts.
 *
 * Drawn on a 1600 x 900 canvas. `p` runs from 0 to 1 as the picture builds.
 */
import { lockup } from './brand';

type G = CanvasRenderingContext2D;
export const W = 1600, H = 900;
const C = { bg: '#0b1210', ink: '#f2f5f3', dim: '#93a39c', line: '#26332e', green: '#4fd09a', deep: '#1f6b4c', blue: '#6db4ff', yellow: '#ecd35e', red: '#ff7b6e' };
const disp = (n: number, w = 600) => `${w} ${n}px "Funnel Display", "Helvetica Neue", Arial, sans-serif`, body = (n: number, w = 500) => `${w} ${n}px "Funnel Sans", "Helvetica Neue", Arial, sans-serif`;
const say = (g: G, s: string, x: number, y: number, font: string, c = C.ink, a: CanvasTextAlign = 'left') => { g.font = font; g.fillStyle = c; g.textAlign = a; g.fillText(s, x, y); };
const box = (g: G, x: number, y: number, w: number, h: number, c: string, r = 6) => { if (w <= 0 || h <= 0) return; g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); g.fill(); };
const ease = (p: number, a = 0, b = 1) => { const t = Math.min(1, Math.max(0, (p - a) / (b - a))); return 1 - (1 - t) ** 3; };
const head = (g: G, title: string, sub: string) => { say(g, title, 80, 128, disp(64)); say(g, sub, 80, 184, body(34), C.dim); };
const fade = (g: G, a: number, f: () => void) => { g.save(); g.globalAlpha = a; f(); g.restore(); };

/** A working day at the factory, in kWh each half hour. */
const DAY = Array.from({ length: 48 }, (_, i) => { const on = 1 / (1 + Math.exp(-(i - 13.5) * 1.1)) - 1 / (1 + Math.exp(-(i - 36.5) * 0.8)); return 24 + on * (70 + 9 * Math.sin(i * 0.9) + 5 * Math.sin(i * 2.3)) - (i > 23 && i < 26 ? 16 : 0); });
const GAP = 29;

const draw: Record<string, (g: G, p: number) => void> = {
  'data-service'(g, p) {
    head(g, '48 readings from one meter', 'Energy used in each half hour of one day, in kWh');
    const x0 = 80, bw = 30, y0 = 730, k = 4.1; for (let i = 0; i <= 2; i++) box(g, x0, y0 - i * 50 * k, 1440, 2, C.line, 0);
    DAY.forEach((v, i) => { const h = v * k * ease(p, i * 0.011, 0.35 + i * 0.011), x = x0 + i * bw + 3; if (i !== GAP) return box(g, x, y0 - h, bw - 7, h, C.green, 4); if (p < 0.86) return; fade(g, ease(p, 0.86, 1), () => { g.strokeStyle = C.yellow; g.lineWidth = 4; g.setLineDash([9, 7]); g.strokeRect(x, y0 - v * k, bw - 7, v * k); g.setLineDash([]); g.beginPath(); g.moveTo(x + 11, y0 - v * k - 14); g.lineTo(x + 11, 282); g.stroke(); say(g, 'Missing, so estimated', x + 26, 300, body(36, 600), C.yellow); }); });
    ['Midnight', '6am', 'Noon', '6pm', 'Midnight'].forEach((s, i) => say(g, s, x0 + i * 360, 780, body(30), C.dim, i === 0 ? 'left' : i === 4 ? 'right' : 'center'));
    box(g, 80, 826, 26, 26, C.green); say(g, '47 read from the meter', 120, 850, body(34)); g.strokeStyle = C.yellow; g.lineWidth = 4; g.strokeRect(560, 828, 22, 22); say(g, '1 estimate, replaced later', 600, 850, body(34));
  },
  'adding-up'(g, p) {
    head(g, 'One region, one half hour', 'Every supplier’s customers, added up in MWh');
    const S: [string, number, string][] = [['Supplier A', 160, '#4fd09a'], ['Supplier B', 140, '#37a87a'], ['Supplier C', 100, '#237a57']], k = 1.02, px = 1.12; let y = 250;
    S.forEach(([n, v, c], i) => { const a = ease(p, i * 0.1, 0.4 + i * 0.1); say(g, n, 80, y + 54, body(38, 600)); box(g, 300, y, v * 2.5 * a, 78, c, 8); fade(g, a, () => say(g, String(v), 318, y + 54, disp(42), '#07120d')); if (p > 0.78) fade(g, ease(p, 0.78, 0.95), () => { box(g, 300 + v * 2.5 + 4, y, v * 0.02 * 2.5 * 4, 78, C.yellow, 4); say(g, `→ ${(v * k).toFixed(1)}`, 340 + v * 2.5, y + 54, disp(42), C.yellow); }); y += 104; });
    box(g, 80, 586, 830, 2, C.line, 0); say(g, 'Meters add up to', 80, 652, body(38), C.dim); say(g, '400 MWh', 910, 656, disp(56), C.green, 'right');
    say(g, 'Energy that went in', 80, 732, body(38), C.dim); fade(g, ease(p, 0.45, 0.65), () => say(g, '408 MWh', 910, 736, disp(56), C.blue, 'right'));
    const top = 250, hh = 408 * px, base = top + hh; box(g, 1040, base - 400 * px * ease(p, 0, 0.5), 170, 400 * px * ease(p, 0, 0.5), C.green, 8); box(g, 1290, base - hh * ease(p, 0.35, 0.7), 170, hh * ease(p, 0.35, 0.7), C.blue, 8); say(g, 'Meters', 1125, base + 48, body(34), C.ink, 'center'); say(g, 'Went in', 1375, base + 48, body(34), C.ink, 'center');
    fade(g, ease(p, 0.78, 0.95), () => { box(g, 1000, 776, 500, 76, C.yellow, 38); say(g, 'Scale up by 2%', 1250, 828, disp(44), '#1a1704', 'center'); });
  },
  'contracted-used'(g, p) {
    head(g, 'Bought against used', 'One supplier, 5pm to 5.30pm');
    const x0 = 80, full = 1200, row = (y: number, n: string, v: number, c: string, a: number) => { say(g, n, x0, y - 22, body(40, 600)); box(g, x0, y, full * (v / 103) * a, 120, c, 10); fade(g, a, () => say(g, `${v} MWh`, x0 + 32, y + 82, disp(64), '#07120d')); };
    row(300, 'Bought ahead of time', 100, C.blue, ease(p, 0, 0.35)); row(520, 'Used by customers', 103, C.green, ease(p, 0.3, 0.65));
    fade(g, ease(p, 0.72, 0.95), () => { const a = x0 + full * (100 / 103), b = x0 + full; g.strokeStyle = C.yellow; g.lineWidth = 4; g.setLineDash([10, 8]); for (const x of [a, b]) { g.beginPath(); g.moveTo(x, 280); g.lineTo(x, 690); g.stroke(); } g.setLineDash([]); box(g, a, 520, b - a, 120, C.yellow, 4); say(g, '3 MWh short', b, 750, disp(64), C.yellow, 'right'); say(g, 'This gap is the imbalance', b, 806, body(36), C.dim, 'right'); });
  },
  'imbalance-bill'(g, p) {
    head(g, 'One price, both ways', 'Example price for this half hour: £80 per MWh');
    const card = (x: number, a: number, t: string, used: number, gap: string, sum: string, end: string, c: string) => fade(g, a, () => { box(g, x, 250, 690, 560, '#121c19', 26); say(g, t, x + 48, 326, disp(50)); say(g, 'Bought', x + 48, 404, body(38), C.dim); say(g, '100 MWh', x + 642, 404, body(40, 600), C.ink, 'right'); say(g, 'Used', x + 48, 464, body(38), C.dim); say(g, `${used} MWh`, x + 642, 464, body(40, 600), C.ink, 'right'); box(g, x + 48, 494, 594, 2, C.line, 0); say(g, gap, x + 48, 556, body(38, 600), c); say(g, '× £80', x + 642, 556, body(40, 600), C.ink, 'right'); say(g, sum, x + 48, 702, disp(130), c); say(g, end, x + 48, 766, body(40, 600), C.ink); });
    card(80, ease(p, 0, 0.35), 'Used more', 103, '3 MWh short', '£240', 'to pay', C.red); card(830, ease(p, 0.45, 0.8), 'Used less', 97, '3 MWh over', '£240', 'to be paid', C.green);
  },
  'settlement-runs'(g, p) {
    head(g, 'The same half hour, five times', 'When each calculation runs, and how it is changing');
    const x0 = 80, k = 1440 / 14.6, line = (y: number, a: number, n: string, end: number, c: string, pts: number[]) => { say(g, n, x0, y - 46, body(36, 600), c); box(g, x0, y - 3, 1440, 6, C.line, 3); box(g, x0, y - 3, end * k * a, 6, c, 3); for (const m of pts) if (m <= end * a + 0.02) { g.fillStyle = c; g.beginPath(); g.arc(x0 + Math.max(m, 0.1) * k, y, m === end ? 20 : 13, 0, 7); g.fill(); } if (a > 0.98) say(g, `${end} months`, x0 + end * k + 34, y + 13, disp(40), C.ink, end > 12 ? 'right' : 'left'); };
    const a = ease(p, 0, 0.35); say(g, 'Until October 2026', x0, 286, body(36, 600), C.dim); box(g, x0, 329, 1440, 6, C.line, 3); box(g, x0, 329, 14 * k * a, 6, C.dim, 3); for (const m of [0.15, 0.7, 1.8, 4, 7, 14]) if (m <= 14 * a + 0.02) { g.fillStyle = C.dim; g.beginPath(); g.arc(x0 + m * k, 332, m === 14 ? 20 : 13, 0, 7); g.fill(); } if (a > 0.98) say(g, '14 months', x0 + 14 * k, 392, disp(40), C.ink, 'center');
    line(520, ease(p, 0.3, 0.6), 'Now', 7, C.green, [0.15, 0.7, 1.8, 4, 7]); line(690, ease(p, 0.55, 0.85), 'Planned, decision due March 2027', 4, C.yellow, [0.15, 0.35, 1.4, 4]);
    for (const m of [0, 2, 4, 6, 8, 10, 12, 14]) say(g, m ? String(m) : 'Day itself', x0 + m * k, 800, body(30), C.dim, m ? 'center' : 'left'); say(g, 'Months after the day', x0, 850, body(30), C.dim);
  },
};
/** Before a topic is open. */
const idle = (g: G) => { say(g, 'Every half hour,', 80, 430, disp(110)); say(g, 'every meter.', 80, 560, disp(110), C.green); };

/** `who` is whose screen it is: the data company's has its badge in the corner. */
export function paint(g: G, id: string | null, p: number, who = '') { g.textBaseline = 'alphabetic'; g.fillStyle = C.bg; g.fillRect(0, 0, W, H); const f = id ? draw[id] : undefined; if (f) f(g, p); else idle(g); if (who === 'data') lockup(g, 'data', 1180, 112, 46, C.ink, '#3f83ee'); else if (who) say(g, who, 1520, 126, body(38, 600), C.dim, 'right'); }
export const hasScreen = (id: string | null) => !!id && id in draw;
