import { VOLTAGES as V } from '../src/data/voltages';
import type { Cut } from './types';

const STAGES: [string, string, number][] = [ // label, colour, second it is reached
  ['Generate', V.dc.color, 0], ['400 kV', V.v400.color, 15.5], ['132 kV', V.v132.color, 43], ['33 kV', V.v33.color, 46], ['11 kV', V.v11.color, 48.5], ['400 V', '#FFFFFF', 51.5],
];
export const cut: Cut = {
  length: 60, set: 'physical', tint: 0, lineScale: 1.7, exposure: 1.08,
  shots: [
    { end: 5, exposure: 1.12, keys: [{ pos: [-1512, 14, -2560], target: [-1800, 116, -2632], fov: 62 }, { pos: [-1538, 26, -2548], target: [-1800, 116, -2632], fov: 62 }], focus: [-1750, 20, -2650], radius: 600 },
    { end: 8, keys: [{ pos: [-1660, 118, -2500], target: [-1760, 112, -2650], fov: 48 }, { pos: [-1620, 122, -2510], target: [-1760, 112, -2650], fov: 48 }], focus: [-1750, 20, -2650], radius: 300 },
    { end: 10.5, keys: [{ pos: [-120, 75, -1130], target: [300, 40, -1390], fov: 44 }, { pos: [-90, 82, -1080], target: [300, 40, -1390], fov: 44 }], focus: [300, 10, -1390], radius: 420 },
    { end: 13, keys: [{ pos: [940, 62, -520], target: [1130, 42, -800], fov: 47 }, { pos: [975, 66, -505], target: [1130, 42, -800], fov: 47 }], focus: [1130, 10, -800], radius: 420 },
    { end: 15.5, keys: [{ pos: [400, 62, 1370], target: [620, 28, 1120], fov: 46 }, { pos: [430, 66, 1395], target: [620, 28, 1120], fov: 46 }], focus: [620, 5, 1120], radius: 420 },
    { end: 22.5, keys: [{ pos: [640, 44, 250], target: [840, 20, 20], fov: 48 }, { pos: [730, 26, 215], target: [870, 20, 10], fov: 48 }], focus: [840, 4, 30], radius: 420 },
    { end: 29.5, live: true, keys: [{ pos: [1175, 34, 42], target: [1420, 40, -50], fov: 56 }, { pos: [1420, 42, 0], target: [1700, 42, -92], fov: 56 }, { pos: [1640, 50, -48], target: [1960, 42, -112], fov: 56 }], focus: [1560, 10, -80], radius: 700 },
    { end: 37, keys: [{ pos: [1130, 150, -250], target: [1470, 40, -1300], fov: 46 }, { pos: [1230, 170, -420], target: [1520, 40, -1500], fov: 46 }], focus: [1430, 10, -1100], radius: 1000 },
    { end: 43, keys: [{ pos: [3074, 23, 517], target: [3176, 12, 420], fov: 46 }, { pos: [3112, 20, 508], target: [3190, 12, 417], fov: 46 }], focus: [3160, 2, 430], radius: 200 },
    { end: 46, keys: [{ pos: [3345, 92, 370], target: [3185, 28, 110], fov: 47 }, { pos: [3380, 84, 330], target: [3200, 28, 120], fov: 47 }], focus: [3190, 4, 120], radius: 300 },
    { end: 48.5, keys: [{ pos: [3800, 40, 470], target: [3930, 18, 325], fov: 48 }, { pos: [3850, 38, 465], target: [3945, 18, 325], fov: 48 }], focus: [3925, 4, 330], radius: 200 },
    { end: 51, keys: [{ pos: [4270, 18, 345], target: [4338, 8, 284], fov: 48 }, { pos: [4290, 18, 352], target: [4342, 8, 284], fov: 48 }], focus: [4335, 3, 285], radius: 120 },
    { end: 55, keys: [{ pos: [5075, 52, 165], target: [5215, 18, 325], fov: 48 }, { pos: [5115, 44, 180], target: [5215, 18, 325], fov: 48 }], focus: [5215, 4, 325], radius: 300 },
    { end: 60, exposure: 1.1, keys: [{ pos: [-560, 330, 420], target: [1500, 60, -60], fov: 48 }, { pos: [-700, 400, 470], target: [1500, 60, -60], fov: 48 }], focus: [900, 0, 0], radius: 1500 },
  ],
  captions: [
    { at: 0, end: 5, big: true, h: 'How electricity reaches a factory', p: 'The physical grid, in 60 seconds' },
    { at: 5, end: 8, n: '47%', h: 'of UK electricity is renewable', src: 'Share of UK supply, 2025' },
    { at: 8, end: 10.5, n: '11%', h: 'from nuclear', src: 'Share of UK supply, 2025' },
    { at: 10.5, end: 13, n: '28%', h: 'from gas', src: 'Share of UK supply, 2025' },
    { at: 13, end: 15.5, n: '10%', h: 'from other countries, by undersea cable', src: 'Net imports as a share of UK supply, 2025' },
    { at: 15.5, end: 22.5, h: 'First, raise the voltage to 400,000 volts', p: 'Higher voltage needs less current, so far less energy is lost as heat along the way.' },
    { at: 22.5, end: 29.5, h: 'Then send it across the country', p: 'This is the transmission network. A pylon like this one stands about 50 metres tall.' },
    { at: 29.5, end: 37, h: 'Some of these lines are full', p: 'On windy days, wind farms are paid to turn down and other plant is paid to turn up. That cost about £2bn in 2025/26.', src: 'Source: NESO' },
    { at: 37, end: 43, h: 'Supply must match demand, every second', p: 'Batteries help hold the balance. They can swing from charging to full output in under a second.' },
    { at: 43, end: 51, h: 'Now step it back down, stage by stage', p: 'Your regional network operator takes it from here, on smaller lines and buried cables.' },
    { at: 51, end: 55, h: '11,000 volts at the gate, 400 on the machines', p: 'A meter logs the site’s use every half hour.' },
    { at: 55, end: 60, h: 'That’s how the power gets there', p: 'Next: who gets paid for it.', url: 'timcmaxwell.com' },
  ],
  labels: [
    { at: 30.3, end: 36.8, pos: [1390, 52, -1050], text: 'At its limit', color: V.limit.color },
    { at: 43.3, end: 45.8, pos: [3190, 14, 110], text: '400 → 132 kV', color: V.v132.color },
    { at: 46.2, end: 48.4, pos: [3925, 9, 330], text: '132 → 33 kV', color: V.v33.color },
    { at: 48.7, end: 50.8, pos: [4338, 7, 285], text: '33 → 11 kV', color: V.v11.color },
  ],
  flow: (_k, _a, t, c) => ({ on: t < 13 || (c === V.limit.color && (t < 29.5 || (t >= 37 && t < 55))) ? 0 : 1, draw: 1 }),
  widget(host) {
    host.id = 'track'; const n = STAGES.length, AT = [0, 0.235, 0.425, 0.615, 0.805, 1], X = (i: number) => AT[i] * 100;
    host.innerHTML = `<svg width="100%" height="34" style="position:absolute;top:0;left:0;overflow:visible"><g></g></svg>` + STAGES.map(([l], i) => `<span style="position:absolute;top:50px;font:600 30px/1 Inter;white-space:nowrap;${i === 0 ? 'left:0' : i === n - 1 ? 'right:0' : `left:${X(i)}%;transform:translateX(-50%)`}">${l}</span>`).join('');
    const g = host.querySelector('g')!, W = 952, x = (i: number) => 12 + AT[i] * (W - 24), spans = [...host.querySelectorAll('span')];
    const grad = STAGES.slice(1).map((s, i) => `<line x1="${x(i)}" x2="${x(i + 1)}" y1="17" y2="17" stroke="#ffffff3a" stroke-width="6"/><line data-l="${i}" x1="${x(i)}" x2="${x(i)}" y1="17" y2="17" stroke="${s[1]}" stroke-width="8" stroke-linecap="round"/>`).join('');
    g.innerHTML = grad + STAGES.map((_, i) => `<circle data-c="${i}" cx="${x(i)}" cy="17" r="11" fill="#20262c" stroke="#ffffff70" stroke-width="4"/>`).join('');
    return (t) => {
      let now = 0; STAGES.forEach((s, i) => { if (t >= s[2]) now = i; });
      STAGES.forEach((s, i) => {
        const c = g.querySelector(`[data-c="${i}"]`)!, hit = t >= s[2], pop = Math.max(0, 1 - (t - s[2]) / 0.5); c.setAttribute('fill', hit ? s[1] : '#20262c'); c.setAttribute('stroke', hit ? s[1] : '#ffffff70'); c.setAttribute('r', String(hit ? 12 + (s[2] ? pop * 7 : 0) : 10));
        spans[i].style.opacity = i === now ? '1' : hit ? '0.8' : '0.55';
        if (i) { const L = g.querySelector(`[data-l="${i - 1}"]`)!, a = STAGES[i - 1][2], k = Math.min(1, Math.max(0, (t - a) / (s[2] - a))); L.setAttribute('x2', String(x(i - 1) + (x(i) - x(i - 1)) * k)); L.setAttribute('opacity', k > 0 ? '1' : '0'); }
      });
    };
  },
};
