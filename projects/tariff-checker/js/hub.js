/* The result: a house with labels on it, and four panels to swipe between.
 * app.js decides what the labels and panels say. This file only moves things. */

/* Where each part is on each picture, as a percentage across and down. */
const SPOTS = {
  Detached: { roof: [41, 34], walls: [17, 63], windows: [64, 56], heating: [64, 74], floor: [20, 86], heatpump: [13.8, 81.1] },
  'Semi detached': { roof: [29, 37], walls: [21, 60], windows: [42, 59], heating: [42, 78], floor: [12, 86], heatpump: [8.9, 81.7] },
  'End terrace': { roof: [76, 37], walls: [90, 61], windows: [63.5, 57], heating: [77, 79], floor: [63, 84], heatpump: [70.7, 85.4] },
  'Mid terrace': { roof: [48, 39], walls: [64, 68], windows: [45, 59], heating: [59, 78], floor: [45, 85], heatpump: [61.7, 83.5] },
  Bungalow: { roof: [42, 54], walls: [14, 73], windows: [65, 75], heating: [32, 76], floor: [15.5, 84], heatpump: [11.1, 80.4] },
  'Purpose built flat': { roof: [44, 21], walls: [11, 59], windows: [51, 36], heating: [68, 84], floor: [13, 88], heatpump: [9, 86.3] },
  'Converted flat': { roof: [39, 25], walls: [27, 35], windows: [59, 57], heating: [47, 75], floor: [30, 88], heatpump: [26.8, 84.3] },
};
const BELOW = ['heating', 'floor'];
export const canPoint = part => part in SPOTS.Detached;

/* pins: [{ part, at, label, value, rating, tap }]. `at` points the line somewhere other than the part's usual spot. Labels sit in a row above the
 * house and a row below it, so they never cover it. */
export function drawPins(stage, type, pins) {
  const spots = SPOTS[type] || SPOTS['Semi detached'];
  const row = below => pins.filter(p => spots[p.part] && BELOW.includes(p.part) === below)
    .sort((a, b) => spots[a.at || a.part][0] - spots[b.at || b.part][0]) // left to right, so the lines don't cross
    .map(p => {
      const inside = `<small>${p.rating ? `<i class="rate rate--${p.rating}"></i>` : ''}${p.label}</small><strong>${p.value}</strong>`;
      return p.tap ? `<button type="button" class="pin" data-pin="${p.part}" data-at="${p.at || p.part}">${inside}</button>` : `<span class="pin" data-pin="${p.part}" data-at="${p.at || p.part}">${inside}</span>`;
    }).join('');
  stage.querySelector('.pins--top').innerHTML = row(false);
  stage.querySelector('.pins--foot').innerHTML = row(true);
  const lines = () => {
    const box = stage.getBoundingClientRect(), pic = stage.querySelector('.house').getBoundingClientRect();
    if (!box.width || !pic.width) return;
    const svg = stage.querySelector('.stage__lines');
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    svg.innerHTML = [...stage.querySelectorAll('.pin')].map(el => {
      const [px, py] = spots[el.dataset.at], b = el.getBoundingClientRect();
      const x = pic.left - box.left + (px / 100) * pic.width, y = pic.top - box.top + (py / 100) * pic.height;
      const from = Math.min(Math.max(x, b.left - box.left + 16), b.right - box.left - 16); // straight down where it can be
      const top = BELOW.includes(el.dataset.pin) ? b.top - box.top : b.bottom - box.top;
      return `<path class="halo" d="M${from} ${top}L${x} ${y}"/><path d="M${from} ${top}L${x} ${y}"/><circle cx="${x}" cy="${y}" r="4.5"/>`;
    }).join('');
  };
  lines();
  stage.pinLines = lines;
}

/* Four tabs over a strip of panels that scrolls sideways and snaps. The strip is
 * only as tall as the panel you're on, so a short one has no gap under it. */
export function pager({ tabs, strip, stage, onChange }) {
  const buttons = [...tabs.querySelectorAll('[role="tab"]')], panes = [...strip.children];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let at = 0, going = null; // going: where a tap is taking us, so the scroll on the way there doesn't count

  const fit = () => { if (panes[at].offsetHeight) strip.style.height = `${panes[at].offsetHeight}px`; };
  const place = () => { strip.scrollTo({ left: at * strip.clientWidth, behavior: 'instant' }); fit(); };

  function settle(i) {
    const moved = i !== at;
    at = i;
    buttons.forEach((b, n) => { b.setAttribute('aria-selected', n === i); b.tabIndex = n === i ? 0 : -1; });
    panes.forEach((p, n) => { p.inert = n !== i; });
    tabs.style.setProperty('--at', i);
    fit();
    if (!moved) return;
    // If you've read down one panel, start the next from its top.
    const top = tabs.parentElement.getBoundingClientRect().top, edge = parseFloat(getComputedStyle(tabs).top) || 0;
    if (top < edge) window.scrollTo({ top: window.scrollY + top - edge, behavior: 'instant' });
    onChange?.(panes[i].dataset.pane);
  }
  function go(i, { focus = false } = {}) {
    if (i < 0 || i >= panes.length) return;
    going = i;
    settle(i);
    strip.scrollTo({ left: i * strip.clientWidth, behavior: calm.matches ? 'instant' : 'smooth' });
    if (focus) buttons[i].focus({ preventScroll: true });
  }

  strip.addEventListener('scroll', () => {
    const i = Math.round(strip.scrollLeft / (strip.clientWidth || 1));
    if (going == null && i !== at) settle(i);
    if (going != null && Math.abs(strip.scrollLeft - going * strip.clientWidth) < 2) going = null;
  }, { passive: true });
  // Your own finger or trackpad always wins.
  for (const type of ['touchstart', 'wheel']) strip.addEventListener(type, () => { going = null; }, { passive: true });
  tabs.addEventListener('click', e => { const b = e.target.closest('[role="tab"]'); if (b) go(buttons.indexOf(b)); });
  tabs.addEventListener('keydown', e => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: panes.length - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    go((to + panes.length) % panes.length, { focus: true });
  });

  // The house swipes too, as that's where your thumb goes first.
  let x0 = null, y0 = 0;
  stage.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(at + (dx < 0 ? 1 : -1));
    x0 = null;
  }, { passive: true });

  let width = 0;
  const nav = document.querySelector('.nav');
  const seen = new ResizeObserver(() => {
    tabs.style.setProperty('--nav', `${nav.offsetHeight - 1}px`);
    if (strip.clientWidth !== width) { width = strip.clientWidth; if (width) place(); } else fit();
    stage.pinLines?.();
  });
  seen.observe(strip); seen.observe(stage); panes.forEach(p => seen.observe(p));

  return { go: name => go(panes.findIndex(p => p.dataset.pane === name)), reset: () => { going = null; settle(0); place(); }, get now() { return panes[at].dataset.pane; } };
}
