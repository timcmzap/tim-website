/* Checks the text colours against WCAG AA (4.5:1). node contrast.mjs */
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [
  ['light button', '#1A1410', '#FF6A32'], ['light link on cream', '#C73B07', '#FFF8F0'], ['light link on panel', '#C73B07', '#FDEFE0'], ['light body on panel', '#4A4038', '#FDEFE0'], ['light error', '#B3261E', '#FFF8F0'], ['sample bar', '#1A1410', '#FFB627'],
  ['dark button', '#1A1410', '#FF7A45'], ['dark link on page', '#FF8A5B', '#14110E'], ['dark link on card', '#FF8A5B', '#1F1A15'], ['dark body on card', '#C9BEB1', '#1F1A15'], ['dark error', '#FF9C8F', '#14110E'],
  ...['#4DB36B', '#A5CC4B', '#F6D23C', '#F5B04A', '#F08C4A', '#E9755F'].map(c => ['EPC band', '#1A1410', c]),
];
let bad = 0;
for (const [name, a, b] of pairs) { const r = ratio(a, b); if (r < 4.5) bad++; console.log(r.toFixed(2).padStart(6), r < 4.5 ? 'FAIL' : 'ok  ', name); }
process.exit(bad ? 1 : 0);
