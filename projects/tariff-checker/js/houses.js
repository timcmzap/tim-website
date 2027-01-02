// Pictures of homes. They are renders of 3D models, made by apps/tariff-checker/render.
import WINDOWS from './windows.js';

const FILES = {
  Detached: 'detached', 'Semi detached': 'semi', 'End terrace': 'end', 'Mid terrace': 'mid',
  Bungalow: 'bungalow', 'Purpose built flat': 'flats', 'Converted flat': 'converted',
};
// Each picture comes by day and at dusk, with the lights off and on. The ones the page hides are never downloaded.
const img = (name, when, lights) => `<img class="by-${when} ${lights}" src="img/${name}-${when}-${lights}.webp" width="480" height="360" alt="" loading="lazy" decoding="async" />`;

export function house(type) {
  const name = FILES[type] || 'semi';
  return `<span class="house">${['off', 'on'].flatMap(l => [img(name, 'day', l), img(name, 'dusk', l)]).join('')}</span>`;
}

// The one the result is built around: bigger, and always with its lights on.
export function bigHouse(type) {
  const name = FILES[type] || 'semi';
  return `<span class="house">${['day', 'dusk'].map(when => `<img class="by-${when}" src="img/${name}-${when}-on-big.webp" width="1080" height="810" alt="" loading="lazy" decoding="async" />`).join('')}</span>`;
}

/* What someone says they have, put on the big house. Each is a see-through picture the same size as the
 * house, so any mix can sit on top of it. They're listed back to front, and only fetched when needed. */
export const ADDITIONS = ['solar', 'battery', 'heatpump', 'ev'];
export function dressHouse(stage, type, have) {
  const name = FILES[type] || 'semi', box = stage.querySelector('.house');
  if (!box) return;
  for (const item of ADDITIONS) {
    let layer = box.querySelector(`[data-item="${item}"]`);
    if (!layer && have[item]) {
      layer = document.createElement('span');
      layer.className = 'addition';
      layer.dataset.item = item;
      layer.innerHTML = ['day', 'dusk'].map(when => `<img class="by-${when}" src="img/${name}-${when}-${item}.webp" width="1080" height="810" alt="" loading="lazy" decoding="async" />`).join('');
      for (const im of layer.children) im.addEventListener('load', () => im.classList.add('ready'), { once: true });
      const next = ADDITIONS.slice(ADDITIONS.indexOf(item) + 1).map(i => box.querySelector(`[data-item="${i}"]`)).find(Boolean);
      box.insertBefore(layer, next || null);
    }
    layer?.classList.toggle('gone', !have[item]);
  }
}

/* The street's lights come on window by window, and flicker while a postcode is being looked up. */
export function lightStreet(wrap) {
  const strip = wrap.querySelector('.street'), canvas = wrap.querySelector('canvas'), ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const wins = WINDOWS.map(([x0, y0, x1, y1], i) => ({ x0, y0, x1, y1, at: (i * 0.618034) % 1, now: 0 }));
  let mode = 'wait', start = 0, frame = 0;
  // A copy that reports its true size: the one on the page is scaled for the screen it's on.
  let copy = new Image();
  const pixels = im => { if (copy.src !== im.currentSrc) { copy = new Image(); copy.src = im.currentSrc; } return copy.naturalWidth ? copy : null; };
  const lit = () => [...strip.querySelectorAll('img.on')].find(i => i.offsetWidth);

  function draw(t) {
    frame = 0;
    const im = lit(), secs = (t - start) / 1000;
    if (mode === 'done' || !im) return;
    const pic = im.currentSrc && pixels(im);
    if (!pic) { frame = requestAnimationFrame(draw); return; }
    const box = wrap.getBoundingClientRect(), s = strip.getBoundingClientRect(), p = im.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    const W = Math.round(box.width * dpr), H = Math.round(s.height * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    ctx.clearRect(0, 0, W, H);
    const k = pic.naturalWidth / p.width;
    let waiting = false;
    for (const w of wins) {
      const x = s.left + (w.x0 / 1e4) * s.width, y = (w.y0 / 1e4) * s.height, ww = ((w.x1 - w.x0) / 1e4) * s.width, hh = ((w.y1 - w.y0) / 1e4) * s.height;
      const goal = mode === 'busy' ? (Math.sin(secs * 4 + w.at * 40) > 0 ? 1 : 0) : secs > 0.3 + w.at * 1.7 ? 1 : 0;
      w.now += (goal - w.now) * 0.14;
      if (goal - w.now > 0.02) waiting = true;
      if (w.now < 0.01 || x + ww < p.left || x > p.right || x + ww < box.left || x > box.right) continue;
      ctx.globalAlpha = w.now;
      ctx.drawImage(pic, (x - p.left) * k, y * k, ww * k, hh * k, (x - box.left) * dpr, y * dpr, ww * dpr, hh * dpr);
    }
    if (mode === 'on' && secs > 2.2 && !waiting) return finish();
    frame = requestAnimationFrame(draw);
  }
  const run = next => { mode = next; start = performance.now(); if (!frame) frame = requestAnimationFrame(draw); };
  // Once every window is lit, swap to the whole picture, which has the glow on the walls and the ground too.
  function finish() {
    mode = 'done';
    strip.classList.add('lit');
    setTimeout(() => { if (mode === 'done') ctx.clearRect(0, 0, canvas.width, canvas.height); }, 900);
  }
  const begin = () => (still.matches ? finish() : run('on'));
  const im = lit();
  if (!im || im.complete) begin(); else { im.addEventListener('load', begin, { once: true }); im.addEventListener('error', () => { mode = 'done'; }, { once: true }); }

  return busy => {
    if (still.matches) return;
    if (busy) { wins.forEach(w => { w.now = 1; }); strip.classList.remove('lit'); run('busy'); } else if (mode === 'busy') run('on');
  };
}
