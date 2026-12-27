/* The houses: seven British homes drawn from the same few parts.
 * Used three ways: as a street on the first screen, as answers to "what kind of
 * home is it?", and beside the result. The ground is at y = 200 in every one. */

const G = 200;
const rect = (x, y, w, h, c, r = 0) => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}"${r ? ` rx="${r}"` : ''}/>`;
const path = (d, c) => `<path class="${c}" d="${d}"/>`;

function win(x, y, w, h, { cols = 2, rows = 2 } = {}) {
  let bars = '';
  for (let i = 1; i < cols; i++) bars += `M${x + (w * i) / cols} ${y}v${h}`;
  for (let i = 1; i < rows; i++) bars += `M${x} ${y + (h * i) / rows}h${w}`;
  return `<g class="win">${rect(x, y, w, h, 'pane')}${bars ? path(bars, 'glazing') : ''}${path(`M${x - 2} ${y + h + 2}h${w + 4}`, 'ln')}</g>`;
}
const door = (x, w, h, tone = 1) => `${rect(x, G - h, w, h, `door door${tone}`)}${rect(x + 3, G - h + 4, w - 6, 7, 'pane fan')}<circle class="knob" cx="${x + w - 5}" cy="${G - h / 2 + 3}" r="1.5"/>`;
const chimney = (x, top, w, h) => `${rect(x + 2, top - 7, 5, 8, 'pot')}${rect(x + w - 7, top - 7, 5, 8, 'pot')}${rect(x, top, w, h, 'brick')}`;

function detached({ solar = false } = {}) {
  const panels = solar ? `${path('M52 88L61 62H109L118 88Z', 'solar')}${path('M56.5 75H113.5M73 62L68 88M97 62L102 88M85 62V88', 'cell')}` : '';
  return { w: 170, h: 176, svg: `${chimney(126, 32, 20, 36)}${rect(12, 98, 146, 102, 'wall a')}${path('M2 100L30 50H140L168 100Z', 'roof a')}${panels}
    ${win(26, 112, 26, 26)}${win(72, 112, 26, 26)}${win(118, 112, 26, 26)}${win(24, 156, 30, 26, { cols: 3 })}${win(116, 156, 30, 26, { cols: 3 })}
    ${path('M66 158L85 146L104 158Z', 'roof a')}${door(74, 22, 42, 1)}` };
}

function semi({ active = null } = {}) {
  const half = (i) => {
    const X = (x, w) => (i ? 200 - x - w : x);
    const cls = active != null && active !== i ? ' class="mute"' : '';
    const roof = i ? 'M100 50H172L198 100H100Z' : 'M100 50H28L2 100H100Z';
    return `<g${cls}>${rect(i ? 100 : 10, 98, 90, 102, 'wall b')}${path(roof, 'roof b')}
      ${rect(X(18, 42), 150, 42, 50, 'wall c')}${win(X(22, 34), 158, 34, 26, { cols: 3, rows: 1 })}${path(`M${X(14, 50)} 150h50`, 'ln')}
      ${win(X(24, 30), 112, 30, 24, { cols: 3, rows: 1 })}${win(X(70, 16), 112, 16, 24, { cols: 1 })}${door(X(68, 20), 20, 42, i ? 3 : 2)}</g>`;
  };
  return { w: 200, h: 176, svg: `${chimney(88, 30, 24, 32)}${half(0)}${half(1)}` };
}

function terrace({ count = 3, active = null } = {}) {
  const U = 64;
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = i * U;
    const cls = active != null && active !== i ? ' class="mute"' : '';
    out += `<g${cls}>${rect(x, 92, U, 108, 'wall c')}${path(`M${x} 92V60H${x + U}V92Z`, 'roof c')}${path(`M${x} 76H${x + U}`, 'tile')}
      ${path(`M${x} 97H${x + U}`, 'ln')}${win(x + 8, 108, 17, 28, { cols: 1 })}${win(x + 38, 108, 17, 28, { cols: 1 })}
      ${win(x + 32, 154, 24, 30, { cols: 2 })}${door(x + 8, 17, 42, (i % 4) + 1)}</g>`;
  }
  let stacks = '';
  for (let i = 0; i <= count; i++) {
    const mute = active != null && i !== active && i !== active + 1 ? ' class="mute"' : '';
    stacks += `<g${mute}>${chimney(Math.min(Math.max(i * U - 10, 0), count * U - 20), 38, 20, 24)}</g>`;
  }
  return { w: count * U, h: 170, svg: stacks + out };
}

function bungalow() {
  return { w: 176, h: 118, svg: `${chimney(38, 88, 18, 30)}${rect(12, 146, 152, 54, 'wall a')}${path('M2 148L32 104H144L174 148Z', 'roof b')}
    ${path('M17 126H159', 'tile')}${win(24, 160, 36, 24, { cols: 3, rows: 1 })}${win(116, 160, 36, 24, { cols: 3, rows: 1 })}${door(77, 22, 40, 4)}` };
}

function flats() {
  let w = '';
  for (let row = 0; row < 4; row++) {
    const y = 48 + row * 38;
    for (const x of [14, 96]) w += `${win(x, y, 30, 20, { cols: 2, rows: 1 })}${row < 3 ? path(`M${x - 4} ${y + 28}h38M${x - 2} ${y + 20}v8M${x + 7} ${y + 20}v8M${x + 15} ${y + 20}v8M${x + 23} ${y + 20}v8M${x + 32} ${y + 20}v8`, 'rail') : ''}`;
    if (row < 3) w += win(60, y, 20, 20, { cols: 1, rows: 1 });
  }
  return { w: 140, h: 176, svg: `${rect(50, 24, 40, 12, 'wall c')}${rect(4, 36, 132, 164, 'wall b')}${rect(0, 32, 140, 7, 'cap')}${w}${rect(52, 154, 36, 4, 'cap')}${door(59, 22, 40, 2)}` };
}

function converted() {
  return { w: 104, h: 196, svg: `${chimney(76, 22, 20, 40)}${rect(6, 70, 92, 130, 'wall c')}${path('M0 72L40 26H64L104 72Z', 'roof a')}
    ${rect(36, 42, 30, 28, 'wall c')}${path('M32 44L51 28L70 44Z', 'roof a')}${win(43, 48, 16, 18, { cols: 2 })}
    ${rect(12, 78, 44, 122, 'wall b')}${win(18, 86, 32, 26, { cols: 3, rows: 2 })}${win(18, 124, 32, 26, { cols: 3, rows: 2 })}${win(18, 162, 32, 26, { cols: 3, rows: 2 })}
    ${win(68, 86, 18, 26, { cols: 1 })}${win(68, 124, 18, 26, { cols: 1 })}${door(66, 22, 42, 3)}` };
}

/* Street furniture */
const tree = (x, s = 1) => `<g transform="translate(${x} 200) scale(${s})">${path('M0 0V-34M0 -18L-9 -30M0 -24L8 -34', 'trunk')}<circle class="leaf" cx="0" cy="-54" r="25"/><circle class="leaf" cx="-14" cy="-42" r="16"/><circle class="leaf" cx="14" cy="-41" r="17"/></g>`;
const lamp = (x) => `<g transform="translate(${x} 0)">${path('M0 200V104Q0 92 12 92H18', 'post')}${rect(14, 90, 16, 6, 'pane fan', 3)}</g>`;
const heatPump = (x) => `<g transform="translate(${x} 0)">${rect(0, 170, 34, 26, 'unit', 3)}<circle class="ln none" cx="13" cy="183" r="9"/>${path('M13 174V192M4 183H22M27 177H31M27 183H31M27 189H31M4 196V200M30 196V200', 'ln')}</g>`;
const car = (x) => `<g transform="translate(${x} 0)">${path('M84 176Q104 172 102 152', 'cable')}${rect(97, 134, 10, 18, 'unit', 3)}${path('M102 152V200', 'post')}
  ${path('M2 192V180Q3 174 12 172L24 160Q27 157 33 157H56Q61 157 65 160L77 171Q87 173 88 181V192Z', 'body')}${path('M26 171L33 163H44V171ZM49 171V163H56L66 171Z', 'pane fan')}
  <circle class="wheel" cx="21" cy="192" r="8"/><circle class="wheel" cx="69" cy="192" r="8"/></g>`;

const KINDS = {
  Detached: () => detached(),
  'Semi detached': () => semi({ active: 0 }),
  'End terrace': () => terrace({ active: 2 }),
  'Mid terrace': () => terrace({ active: 1 }),
  Bungalow: () => bungalow(),
  'Purpose built flat': () => flats(),
  'Converted flat': () => converted(),
};

/* One home on its own, at the same scale as the others. */
export function house(type) {
  const { w, svg } = (KINDS[type] || KINDS['Semi detached'])();
  return `<svg class="house" viewBox="-8 0 216 203" aria-hidden="true"><g transform="translate(${(200 - w) / 2} 0)">${svg}</g><path class="ground" d="M-8 200H208"/></svg>`;
}

export function street() {
  const parts = [];
  let x = 0;
  const put = (h, gap = 0) => { parts.push(`<g transform="translate(${x} 0)">${h.svg}</g>`); x += h.w + gap; };
  const add = (f, w) => { parts.push(f(x)); x += w; };
  put(terrace({ count: 3 }), 40); add(X => tree(X, 1.05), 38);
  put(converted(), 10); put(flats(), 44); add(X => tree(X, 0.9), 34);
  put(detached({ solar: true }), 18); add(lamp, 34);
  put(semi(), 14); add(car, 132);
  put(terrace({ count: 5 }), 38); add(X => tree(X, 1.15), 40);
  put(bungalow(), 8); add(heatPump, 66); add(lamp, 32);
  put(converted(), 40); add(X => tree(X), 36); put(detached(), 20); put(semi(), 0);
  return `<svg class="street" viewBox="0 0 ${x} 203" width="${x}" height="203" aria-hidden="true">${parts.join('')}<path class="ground" d="M-2000 200H${x + 2000}"/></svg>`;
}
