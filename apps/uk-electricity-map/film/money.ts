import type { Cut } from './types';
import { billBreakdown } from '../src/data/billBreakdown';

const seg = (id: string) => billBreakdown.segments.find((s) => s.nodeId === id)!;
/** The pound, in the order it is spent: [topic, second it is paid]. */
const PAID: [string, number][] = [['supplier', 7.6], ['wholesale-market', 14.2], ['tnuos', 26.6], ['duos', 31.2], ['bsuos', 36.2], ['levies', 42.2], ['ccl-vat', 49.2], ['mop', 50.6]];
const at = (id: string) => PAID.find((p) => p[0] === id)![1];
const CAVEAT = 'Illustrative bill: 11 kV site using 1,000 MWh a year, before VAT';
const clamp = (x: number) => Math.min(1, Math.max(0, x)), ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const cut: Cut = {
  length: 60, set: 'money', tint: 0.3, lineScale: 1.7, exposure: 1.22,
  shots: [
    { end: 6, keys: [{ pos: [5060, 74, 130], target: [5215, 34, 325], fov: 48 }, { pos: [5100, 60, 160], target: [5215, 30, 325], fov: 48 }], focus: [5215, 4, 325], radius: 300 },
    { end: 13, keys: [{ pos: [5560, 210, 720], target: [4980, 62, 120], fov: 52 }, { pos: [5480, 225, 700], target: [4920, 62, 80], fov: 52 }], focus: [4950, 0, 100], radius: 700 },
    { end: 20, keys: [{ pos: [760, 150, -430], target: [1140, 60, -800], fov: 48 }, { pos: [850, 120, -455], target: [1140, 60, -800], fov: 48 }], focus: [1130, 10, -800], radius: 420 },
    { end: 26, keys: [{ pos: [1000, 48, -590], target: [1085, 46, -745], fov: 50 }, { pos: [1022, 52, -582], target: [1095, 46, -750], fov: 50 }], focus: [1100, 10, -760], radius: 220 },
    { end: 31, keys: [{ pos: [1240, 120, 210], target: [1700, 45, -100], fov: 48 }, { pos: [1350, 120, 190], target: [1810, 45, -110], fov: 48 }], focus: [1700, 10, -90], radius: 700 },
    { end: 35.5, keys: [{ pos: [4060, 74, 455], target: [4335, 14, 262], fov: 48 }, { pos: [4120, 74, 470], target: [4350, 14, 268], fov: 48 }], focus: [4335, 3, 285], radius: 400 },
    { end: 41.5, keys: [{ pos: [610, 85, 300], target: [850, 45, 10], fov: 48 }, { pos: [670, 78, 310], target: [860, 45, 10], fov: 48 }], focus: [840, 4, 30], radius: 420 },
    { end: 48.5, keys: [{ pos: [-1330, 70, -2110], target: [-1780, 105, -2650], fov: 48 }, { pos: [-1390, 84, -2170], target: [-1780, 105, -2650], fov: 48 }], focus: [-1750, 20, -2650], radius: 600 },
    { end: 53, keys: [{ pos: [5177, 3.6, 369], target: [5160, 3.4, 350], fov: 48 }, { pos: [5173, 3.6, 371], target: [5160, 3.4, 350], fov: 48 }], focus: [5160, 1, 352], radius: 60 },
    { end: 60, keys: [{ pos: [6500, 900, 1900], target: [4000, 200, -60], fov: 50 }, { pos: [6420, 940, 2000], target: [3950, 200, -60], fov: 50 }], focus: [4600, 0, 100], radius: 1500 },
  ],
  captions: [
    { at: 0, end: 6, big: true, h: 'Where does £1 of a business electricity bill go?', p: 'Follow the money, in 60 seconds' },
    { at: 6, end: 13, h: 'You pay one company: your supplier', p: 'It keeps about 6p for its costs, margin and any broker. Then it pays everyone else.', src: CAVEAT },
    { at: 13, end: 20, h: '43p buys the electricity itself', p: 'Suppliers buy in stages, months or years ahead, so they can offer you a price.', src: CAVEAT },
    { at: 20, end: 26, h: 'Gas often sets that price', p: 'Gas made 28% of UK supply in 2025, but the last power station needed sets the price for all.', src: CAVEAT },
    { at: 26, end: 31, h: '8p pays for the pylons', p: 'The national transmission network. Look for TNUoS on your bill.', src: CAVEAT },
    { at: 31, end: 35.5, h: '10p pays for local wires', p: 'That’s DUoS. It costs most at the weekday peak.', src: CAVEAT },
    { at: 35.5, end: 41.5, h: '5p keeps it all in balance', p: 'The system operator, NESO, pays plant to turn up or down. That’s BSUoS.', src: CAVEAT },
    { at: 41.5, end: 48.5, h: '24p pays for energy policy', p: 'Support for renewables, new nuclear and backup capacity, collected through bills.', src: CAVEAT },
    { at: 48.5, end: 53, h: '3p is climate tax, 1p is metering', p: 'VAT comes on top.', src: CAVEAT },
    { at: 53, end: 60, h: 'So the electricity itself is less than half the bill', url: 'timcmaxwell.com', src: CAVEAT },
  ],
  labels: [
    { at: 6.6, end: 12.8, pos: [5215, 14, 322], text: 'You', color: '#F2EEE6' },
    { at: 7.4, end: 12.8, pos: [4600, 26, -190], text: 'Your supplier', color: '#F2EEE6' },
  ],
  flow(key, area, t) {
    const wide = t >= 53; if ((key === 'mop' || key === 'ccl-vat') && !wide) return { on: 0, draw: 1 }; if (key.startsWith('supplier')) return { on: t < 6.4 ? 0 : t < 13 || wide ? 1 : 0, draw: ease((t - 6.4) / 1.4) };
    const a = PAID.find((p) => p[0] === key); if (!a) return { on: 0, draw: 1 };
    if (wide) return { on: area ? 0.7 : 1, draw: area ? 1 : ease((t - 53.2 - PAID.indexOf(a) * 0.16) / 1.6) };
    const end = key === 'wholesale-market' ? 26 : key === 'tnuos' ? 31 : key === 'duos' ? 35.5 : key === 'bsuos' ? 41.5 : key === 'levies' ? 48.5 : 53, t0 = a[1] - 1.1;
    return { on: t >= t0 && t < end ? 1 : 0, draw: area ? ease((t - t0) / 2.2) : ease((t - t0) / 1.2) };
  },
  widget(host) {
    host.innerHTML = '<div id="row"><span>Spent so far</span><b></b></div><div id="bar"></div>'; const bar = host.querySelector('#bar')!, tot = host.querySelector('b')!; let x = 0;
    const S = PAID.map(([id]) => { const s = seg(id), e = document.createElement('div'); e.style.left = x + '%'; e.style.background = id === 'supplier' ? '#F2EEE6' : s.color; if (id === 'supplier') e.style.color = '#1A1410'; e.textContent = s.percent >= 5 ? s.percent + 'p' : ''; x += s.percent; bar.append(e); return { s, e, t: at(id) }; });
    if (x !== 100) throw new Error('The pound does not add up: ' + x);
    return (t) => { let sum = 0; for (const { s, e, t: a } of S) { const k = ease((t - a) / 0.9); e.style.width = s.percent * k + '%'; sum += s.percent * k; } tot.textContent = Math.round(sum) >= 100 ? '£1 of £1' : `${Math.round(sum)}p of £1`; };
  },
};
