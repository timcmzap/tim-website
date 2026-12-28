/* Checks the text colours against WCAG AA (4.5:1). node contrast.mjs */
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [
  ['light button', '#FFFFFF', '#0E5A3D'], ['light button hover', '#FFFFFF', '#0B402C'], ['light link on panel', '#0E5A3D', '#F4F4F4'], ['light body on panel', '#444444', '#F4F4F4'], ['light faint text on panel', '#6B6B6B', '#F4F4F4'], ['light error', '#B3261E', '#FFFFFF'], ['light sample bar', '#0B0B0B', '#D4D4D4'],
  ['dark button', '#0B0B0B', '#8CC7A8'], ['dark button hover', '#0B0B0B', '#A9D8C0'], ['dark link on card', '#8CC7A8', '#181818'], ['footer', '#BFD6CA', '#0B402C'], ['dark footer', '#BFD6CA', '#0A3323'], ['dark body on card', '#C4C4C4', '#181818'], ['dark faint text on card', '#949494', '#181818'], ['dark error', '#FF9C8F', '#0B0B0B'], ['dark sample bar', '#FFFFFF', '#4A4A4A'],
  ...['#4DB36B', '#A5CC4B', '#F6D23C', '#F5B04A', '#F08C4A', '#E9755F'].map(c => ['EPC band', '#0B0B0B', c]),
];
let bad = 0;
for (const [name, a, b] of pairs) { const r = ratio(a, b); if (r < 4.5) bad++; console.log(r.toFixed(2).padStart(6), r < 4.5 ? 'FAIL' : 'ok  ', name); }
process.exit(bad ? 1 : 0);
