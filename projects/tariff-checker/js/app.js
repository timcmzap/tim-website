/* The page: which view is showing, what we know so far, and what to draw.
 * The sums live in usage.js, tariffs.js and grants.js. */
import { EPC_ENDPOINT } from './config.js';
import { bigHouse, dressHouse, house, lightStreet } from './houses.js';
import { canPoint, drawPins, pager } from './hub.js';
import { partOf, payback } from './savings.js';
import { bedroomsFrom, estimateUsage, loadUsageTable, withBill, EV_MILES } from './usage.js';
import { checkRate, loadTariffs, quoteOffer, rankTariffs, isSuited } from './tariffs.js';
import { CHECKED, findGrants } from './grants.js';
import { compareAgile, loadAgile } from './agile.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const gbp = n => `£${Math.round(n).toLocaleString('en-GB')}`;
const num = n => Math.round(n).toLocaleString('en-GB');
const p1 = n => `${n.toFixed(1)}p`;
const longDate = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' });
const monthYear = d => new Date(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'Europe/London' });
const icon = {
  out: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h10v10M18 6L6 18"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  down: '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  tick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
};
const outLink = (url, text, cls = 'link') => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener"><span>${text}</span>${icon.out}</a>`;

const TYPE_NAMES = {
  Detached: 'Detached house', 'Semi detached': 'Semi-detached', 'End terrace': 'End terrace', 'Mid terrace': 'Mid terrace',
  Bungalow: 'Bungalow', 'Purpose built flat': 'Flat in a block', 'Converted flat': 'Flat in a house',
};
const AGE_NAMES = {
  'Pre 1919': 'Before 1919', '1919 - 1944': '1919 to 1944', '1945 - 1964': '1945 to 1964', '1965 - 1982': '1965 to 1982',
  '1983 - 1992': '1983 to 1992', '1993 - 1999': '1993 to 1999', '2000 - 2011': '2000 to 2011', '2012 onwards': '2012 or later',
};
const HEATING_NAMES = {
  gas: 'Gas boiler', heatpump: 'Heat pump', storage: 'Storage heaters', electric: 'Electric heaters', other: 'Oil, LPG or solid fuel', communal: 'Shared heating',
};

const fresh = () => ({
  place: null, homes: [], address: null, home: null, table: null, tariffs: null,
  people: { adults: null, ev: false, miles: EV_MILES }, smartcharge: null, solar: false, battery: false, smart: true, bill: null,
  you: { tenure: null, benefits: null, lowIncome: null, pension: null },
  open: new Set(), showAll: false, editing: false, quotes: {}, quoting: null, asking: 0,
});
let state = fresh();

/* ---------- Moving between views ---------- */

function show(view, { push = true, focus = true } = {}) {
  document.querySelectorAll('.view').forEach(v => { v.hidden = v.dataset.view !== view; });
  if (push) history.pushState({ view }, '', view === 'start' ? location.pathname : `#${view}`);
  if (focus) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.querySelector(`[data-view="${view}"] h1`)?.focus({ preventScroll: true });
  }
}

const ready = { start: () => true, homes: () => state.homes.length, questions: () => state.place, result: () => state.home && state.tariffs };
window.addEventListener('popstate', e => {
  const view = e.state?.view || 'start';
  show(ready[view]?.() ? view : 'start', { push: false });
});
document.addEventListener('click', e => { if (e.target.closest('[data-back]')) history.back(); });

/* ---------- 1. Postcode ---------- */

const POSTCODE = /^(GIR0AA|[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2})$/;
const tidyPostcode = s => { const c = s.toUpperCase().replace(/[^A-Z0-9]/g, ''); return `${c.slice(0, -3)} ${c.slice(-3)}`; };

class Told extends Error {} // carries a message meant for the reader

async function json(url, ms = 12000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(ms) });
  const body = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, body };
}

const askEpc = async what => {
  const res = await fetch(EPC_ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(what), signal: AbortSignal.timeout(15000) });
  return { ok: res.ok, body: await res.json().catch(() => null) };
};

async function findPlace(postcode) {
  const q = encodeURIComponent(postcode);
  let pc, gsp;
  try {
    [pc, gsp] = await Promise.all([
      json(`https://api.postcodes.io/postcodes/${q}`),
      json(`https://api.octopus.energy/v1/industry/grid-supply-points/?postcode=${q}`),
    ]);
  } catch {
    throw new Told(navigator.onLine === false ? 'You look to be offline. Try again when you’re connected.' : 'The postcode lookup isn’t answering. Try again in a minute.');
  }
  if (pc.status === 404) throw new Told(`I can’t find ${postcode}. Check it and try again.`);
  if (!pc.ok) throw new Told('The postcode lookup isn’t answering. Try again in a minute.');
  const { country, region } = pc.body.result;
  if (country === 'Northern Ireland') throw new Told('Northern Ireland has its own energy market with different suppliers, so this only covers England, Scotland and Wales.');
  if (!['England', 'Scotland', 'Wales'].includes(country)) throw new Told('This only covers England, Scotland and Wales.');
  const zone = gsp.body?.results?.[0]?.group_id;
  if (!zone) throw new Told('I couldn’t work out which electricity region you’re in. Try again in a minute.');
  return { postcode, country, region: country === 'England' ? region : country, zone };
}

/* Homes with a certificate, or the reason there are none to show. */
async function findHomes(place) {
  if (place.country === 'Scotland') return { homes: [], why: 'Scotland keeps its energy certificates on a separate register that I can’t search, so I’ll ask you instead.' };
  if (!EPC_ENDPOINT) return { homes: [], why: 'Five quick questions, and only three of them have to be answered.' };
  try {
    const { ok, body } = await askEpc({ postcode: place.postcode });
    if (!ok) throw new Error();
    if (body.sample) $('#sample').hidden = false;
    return { homes: body.homes, why: `There are no energy certificates for ${place.postcode}, so I’ll ask you instead.` };
  } catch {
    return { homes: [], why: 'The certificate register isn’t answering, so I’ll ask you instead.' };
  }
}

function fail(message) {
  const el = $('#postcode-error');
  el.textContent = message || '';
  el.hidden = !message;
  $('#postcode').toggleAttribute('aria-invalid', Boolean(message));
}

$('#postcode').addEventListener('input', () => fail(''));
$('#postcode-form').addEventListener('submit', async e => {
  e.preventDefault();
  if (document.body.classList.contains('busy')) return;
  const input = $('#postcode');
  const postcode = tidyPostcode(input.value);
  if (!POSTCODE.test(postcode.replace(' ', ''))) {
    fail(input.value.trim() ? 'That doesn’t look like a full postcode. It should be something like BS6 5BE.' : 'Enter your postcode first.');
    return input.focus();
  }
  input.value = postcode;
  fail('');
  busy(true);
  try {
    const place = await findPlace(postcode);
    state = fresh();
    state.place = place;
    tariffsFor(false); // start fetching prices while they pick an address
    const { homes, why } = await findHomes(place);
    state.homes = homes;
    state.why = why;
    if (homes.length) { drawHomes(); show('homes'); } else { drawQuestions(why); show('questions'); }
  } catch (err) {
    if (!(err instanceof Told)) console.error(err);
    fail(err instanceof Told ? err.message : 'Something went wrong on my side. Try again in a minute.');
    input.focus();
  } finally {
    busy(false);
  }
});

let streetBusy;
function busy(on) {
  document.body.classList.toggle('busy', on);
  streetBusy(on);
  const b = $('#postcode-form .go');
  b.setAttribute('aria-disabled', on);
  b.firstElementChild.textContent = on ? 'Looking' : startLabel;
  if (on) $('#live').textContent = 'Looking up your postcode';
}

const priceCache = new Map();
function tariffsFor(twoRate) {
  const key = `${state.place.zone}${twoRate}`;
  if (!priceCache.has(key)) {
    const load = loadTariffs(state.place.zone, { twoRate });
    load.catch(() => priceCache.delete(key));
    priceCache.set(key, load);
  }
  return priceCache.get(key);
}

/* ---------- 2. Address ---------- */

function drawHomes(filter = '') {
  const words = filter.toLowerCase().split(/[\s,]+/).filter(Boolean);
  const found = state.homes.filter(h => {
    const parts = h.address.toLowerCase().split(/[\s,]+/);
    return words.every(w => parts.some(p => p.startsWith(w)));
  });
  $('#homes-sub').textContent = `${state.homes.length} ${state.homes.length === 1 ? 'home' : 'homes'} with an energy certificate at ${state.place.postcode}.`;
  $('#homes-filter').hidden = state.homes.length < 9;
  $('#homes').innerHTML = found.length
    ? found.map(h => `<li><button type="button" data-home="${esc(h.id)}"><span>${esc(h.address)}</span>${icon.next}</button></li>`).join('')
    : `<li class="homes__empty">Nothing matches “${esc(filter)}”.</li>`;
}
$('#filter').addEventListener('input', e => drawHomes(e.target.value));
$('#not-listed').addEventListener('click', () => { drawQuestions('I can only list homes that have an energy certificate. A few questions will do instead.'); show('questions'); });

$('#homes').addEventListener('click', async e => {
  const button = e.target.closest('[data-home]');
  if (!button || $('#homes').classList.contains('waiting')) return;
  const listing = state.homes.find(h => h.id === button.dataset.home);
  $('#homes').classList.add('waiting');
  button.classList.add('chosen');
  $('#live').textContent = 'Reading the certificate and pricing tariffs';
  try {
    const { ok, body } = await askEpc({ certificate: listing.id });
    state.address = `${listing.address}, ${state.place.postcode}`;
    if (!ok || !body?.home) { drawQuestions('I couldn’t open that certificate, so I’ll ask you instead.'); return show('questions'); }
    const { home } = body;
    if (!home.type || !home.heating) { drawQuestions('Your certificate is missing a few details. Fill in the gaps and we’re there.', home); return show('questions'); }
    await toResult({ ...home, fromEpc: true });
  } catch {
    drawQuestions('I couldn’t open that certificate, so I’ll ask you instead.');
    show('questions');
  } finally {
    $('#homes').classList.remove('waiting');
    button.classList.remove('chosen');
  }
});

/* ---------- 3. Questions ---------- */

const choices = (name, legend, options, { value = null, hint = '', cls = '', optional = false } = {}) => `
  <fieldset class="ask ${cls}" id="ask-${name}">
    <legend>${legend}${optional ? ' <span class="opt">Optional</span>' : ''}</legend>
    ${hint ? `<p class="hint">${hint}</p>` : ''}
    <div class="ask__options">${options.map(([v, label, extra = '']) => `
      <label class="pick">${extra}<input type="radio" name="${name}" value="${esc(v)}"${String(value) === String(v) ? ' checked' : ''} /><span>${label}</span></label>`).join('')}</div>
    <p class="error" role="alert" hidden></p>
  </fieldset>`;

const bedsOf = home => home.beds || bedroomsFrom(home.rooms, home.area);
function drawQuestions(why, known = {}) {
  state.partial = known;
  $('#questions-sub').textContent = why;
  $('#questions').innerHTML = [
    choices('type', 'What kind of home is it?', Object.entries(TYPE_NAMES).map(([v, n]) => [v, n, house(v)]), { cls: 'ask--houses', value: known.type }),
    choices('beds', 'How many bedrooms?', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5 or more']], { value: bedsOf(known) }),
    choices('heating', 'How is it heated?', ['gas', 'heatpump', 'storage', 'electric', 'other', 'communal'].map(v => [v, HEATING_NAMES[v]]), { value: known.heating }),
    choices('ev', 'Do you charge an electric car at home?', [['yes', 'Yes'], ['no', 'No']], { optional: true, value: state.people.ev ? 'yes' : null }),
    choices('age', 'When was it built?', Object.entries(AGE_NAMES), { optional: true, hint: 'Skip this one if you’re not sure.', value: known.age }),
    choices('adults', 'How many adults live there?', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5 or more']], { optional: true, value: state.people.adults }),
    '<button class="go go--wide" type="submit"><span>See my tariffs</span></button>',
  ].join('');
}

$('#questions').addEventListener('change', e => {
  const error = e.target.closest('.ask')?.querySelector('.error');
  if (error) error.hidden = true;
});
$('#questions').addEventListener('submit', async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const missing = [['type', 'Pick the closest one.'], ['beds', 'Pick how many bedrooms.'], ['heating', 'Pick how it’s heated.']].filter(([k, message]) => {
    const error = $(`#ask-${k} .error`);
    error.hidden = f.has(k);
    error.textContent = f.has(k) ? '' : message;
    return !f.has(k);
  });
  if (missing.length) {
    const first = $(`#ask-${missing[0][0]}`);
    first.scrollIntoView({ block: 'center' });
    return first.querySelector('input').focus({ preventScroll: true });
  }
  const button = e.target.querySelector('.go');
  if (button.getAttribute('aria-disabled') === 'true') return;
  button.setAttribute('aria-disabled', 'true');
  button.firstElementChild.textContent = 'Pricing tariffs';
  state.people.adults = Number(f.get('adults')) || null;
  if (f.has('ev')) state.people.ev = f.get('ev') === 'yes';
  const known = state.partial || {};
  const beds = Number(f.get('beds'));
  const home = { ...known, type: f.get('type'), beds, heating: f.get('heating'), age: f.get('age') || null, fromEpc: Boolean(known.band), was: null };
  if (bedsOf(known) && bedsOf(known) !== beds) home.area = home.rooms = null; // they know better than an old certificate
  await toResult(home, { bill: known.heating === home.heating ? state.bill : null });
  button.setAttribute('aria-disabled', 'false');
  button.firstElementChild.textContent = 'See my tariffs';
});

/* ---------- 4. Result ---------- */

async function toResult(home, { bill = null } = {}) {
  state.home = home;
  state.bill = bill;
  state.editing = false;
  state.showAll = false;
  state.quoting = null;
  state.open.clear();
  document.querySelectorAll('.fold').forEach(f => { f.open = false; });
  const [table, tariffs] = await Promise.allSettled([loadUsageTable(state.place.region), tariffsFor(home.heating === 'storage')]);
  state.table = table.value || null;
  state.tariffs = tariffs.value || { offers: [], cap: null, missing: ['Octopus Energy', 'E.ON Next', 'EDF'], at: new Date() };
  drawResult();
  show('result');
  panels.reset();
  drawStage();
}

const usage = () => {
  if (!state.table) return null;
  const base = estimateUsage(state.table, state.home, state.people);
  return base && state.bill ? withBill(base, state.bill) : base;
};

function drawResult() {
  const h = state.home;
  $('#where').innerHTML = `${esc(state.address || state.place.postcode).replace(state.place.postcode, state.place.postcode.replace(' ', '&nbsp;'))} <button type="button" class="textlink" id="change">Change</button>`;
  const pic = $('#stage-home');
  if (pic.dataset.type !== h.type) { pic.dataset.type = h.type; pic.innerHTML = bigHouse(h.type); } // the same home keeps its picture
  $('#home-questions').innerHTML = `
      ${choices('adults', 'Adults at home', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5+']], { cls: 'ask--seg', value: state.people.adults })}
      ${choices('smart', 'Smart meter, or happy to get one', [['yes', 'Yes'], ['no', 'No']], { cls: 'ask--seg', value: state.smart ? 'yes' : 'no' })}`;
  drawSetup();
  $('#result-licence').hidden = !h.fromEpc;
  update();
  drawQuotes();
  drawQuiz();
  drawGrants();
}

/* ---------- The house and its labels ---------- */

const RATING = [null, 'Very poor', 'Poor', 'Average', 'Good', 'Very good'];
const PART_NAMES = { roof: 'Roof', walls: 'Walls', windows: 'Windows', floor: 'Floor', heating: 'Heating', water: 'Hot water', lighting: 'Lighting' };

/* The certificate's parts, with the heating swapped if they've changed it since. */
function homeParts() {
  const h = state.home;
  return (h.parts || []).map(p => (p.part !== 'heating' || readsAs(p.what) ? p : { part: 'heating', what: HEATING_NAMES[h.heating], rating: null }));
}
const HEATING_WORDS = { gas: /gas/i, heatpump: /heat pump/i, storage: /storage/i, electric: /electric/i, other: /oil|lpg|coal|wood|solid|anthracite|smokeless|biomass/i, communal: /commun|district/i };
const readsAs = what => HEATING_WORDS[state.home.heating]?.test(what) ?? true;

function drawStage() {
  const h = state.home, use = usage(), best = rank(use)?.best;
  const pins = {
    tariff: () => (best ? [
      { part: 'windows', label: 'Electricity', value: `${gbp(best.cost.electricity / 12)} a month` },
      use.gas > 0 && { part: 'heating', label: 'Gas', value: `${gbp(best.cost.gas / 12)} a month` },
    ] : []),
    home: () => {
      const rated = homeParts().filter(p => canPoint(p.part) && p.rating).map(p => ({ part: p.part, label: PART_NAMES[p.part], value: RATING[p.rating], rating: p.rating, tap: true }));
      if (rated.length) return rated;
      const beds = bedsOf(h);
      return [
        h.age && { part: 'walls', label: 'Built', value: AGE_NAMES[h.age] },
        beds && { part: 'windows', label: 'Bedrooms', value: beds >= 5 ? '5 or more' : beds },
        { part: 'heating', label: 'Heating', value: HEATING_NAMES[h.heating] },
      ];
    },
    savings: () => {
      const by = {};
      for (const i of upgrades()) if (i.saving && canPoint(i.part)) by[i.part] = (by[i.part] || 0) + i.saving;
      return Object.entries(by).map(([part, sum]) => ({ part, label: PART_NAMES[part], value: `£${num(sum)} a year`, tap: true }));
    },
    grants: () => grants().open.filter(g => GRANT_PART[g.id]).slice(0, 3).map(g => ({ part: GRANT_PART[g.id][0], label: GRANT_PART[g.id][1], value: g.amount, tap: true })),
  }[panels.now]().filter(Boolean);
  dressHouse($('#stage-home'), h.type, { solar: state.solar, battery: state.battery, heatpump: h.heating === 'heatpump', ev: state.people.ev });
  if (h.heating === 'heatpump') for (const p of pins) if (p.part === 'heating') p.at = 'heatpump';
  const seen = new Set();
  drawPins($('#stage'), h.type, pins.filter(p => !seen.has(p.part) && seen.add(p.part)));
}
const GRANT_PART = { bus: ['heating', 'Heat pump'], hes: ['heating', 'Heat pump'], 'wh-local': ['walls', 'Insulation'], nest: ['walls', 'Insulation'], whs: ['walls', 'Insulation'], whd: ['windows', 'Off your bill'] };

/* Tapping a label finds its row. */
$('#stage').addEventListener('click', e => {
  const part = e.target.closest('button.pin')?.dataset.pin;
  const rows = part ? [...document.querySelectorAll(`#pane-${panels.now} tr[data-part="${part}"]`)] : [];
  if (!rows.length) return;
  rows.forEach(r => { r.classList.remove('found'); void r.offsetWidth; r.classList.add('found'); });
  const { top, bottom } = rows[0].getBoundingClientRect();
  if (top < 130 || bottom > innerHeight - 20) rows[0].scrollIntoView({ block: 'center' });
});

/* ---------- Tables whose rows open ---------- */

const openRow = ({ id, name, small = '', cells, more, cls = '', part = '' }) => {
  const open = state.open.has(id);
  return `<tr class="r ${cls}" data-row="${esc(id)}"${part ? ` data-part="${part}"` : ''}><th scope="row"><button type="button" class="r__name" aria-expanded="${open}"><span><strong>${name}</strong>${small ? `<small>${small}</small>` : ''}</span></button></th>${cells.map(c => `<td>${c}</td>`).join('')}<td class="r__chev">${icon.down}</td></tr>
    <tr class="r__more"${open ? '' : ' hidden'}><td colspan="${cells.length + 2}">${more}</td></tr>`;
};
$('#strip').addEventListener('click', e => {
  const tr = e.target.closest('tr[data-row]');
  if (!tr) return;
  const id = tr.dataset.row, open = !state.open.has(id);
  state.open[open ? 'add' : 'delete'](id);
  tr.querySelector('.r__name').setAttribute('aria-expanded', open);
  tr.nextElementSibling.hidden = !open;
});

/* ---------- What's at home: a heat pump, a car, solar, a battery ---------- */

function drawSetup() {
  const h = state.home;
  const tick = (name, label, on) => `<label class="pick"><input type="checkbox" name="${name}"${on ? ' checked' : ''} /><span>${icon.tick}${label}</span></label>`;
  $('#setup').innerHTML = `
    <fieldset class="ask setup__have"><legend>Got any of these?</legend>
      ${setupHint(h)}
      <div class="ask__options">${tick('heatpump', 'Heat pump', h.heating === 'heatpump')}${tick('ev', 'Electric car', state.people.ev)}${tick('solar', 'Solar panels', state.solar)}${tick('battery', 'Battery', state.battery)}</div>
    </fieldset>
    <div class="setup__car" id="car"${state.people.ev ? '' : ' hidden'}>
      ${choices('miles', 'Miles a year', [[4000, '4,000'], [7000, '7,000'], [10000, '10,000'], [15000, '15,000']], { cls: 'ask--seg', hint: 'Pick the closest. Only count what you charge at home.', value: state.people.miles })}
      ${choices('smartcharge', 'Can your supplier control the charging?', [['yes', 'Yes'], ['maybe', 'Not sure'], ['no', 'No']], { cls: 'ask--seg', hint: 'Some of the cheapest tariffs only work with certain cars and chargers.', value: state.smartcharge == null ? 'maybe' : state.smartcharge ? 'yes' : 'no' })}
    </div>`;
}
const OLD_HEATING = { gas: 'gas boiler', storage: 'storage heaters', electric: 'electric heaters', communal: 'shared heating' };
const setupHint = h => (h.was ? `<p class="hint">I’ve swapped ${h.fromEpc ? 'the heating on your certificate' : `your ${OLD_HEATING[h.was] || 'heating'}`} for a heat pump.</p>`
  : h.fromEpc && h.heating === 'heatpump' ? '<p class="hint">Your certificate says you have a heat pump. It can’t tell me about a car.</p>' : '');

$('#setup').addEventListener('submit', e => e.preventDefault());
$('#setup').addEventListener('change', async e => {
  const { name, value, checked } = e.target;
  if (e.target.type === 'checkbox' && checked) showHouse(e.target.closest('label'));
  if (name === 'heatpump') return setHeatPump(checked);
  if (name === 'ev') { state.people.ev = checked; $('#car').hidden = !checked; drawGrants(); }
  if (name === 'miles') state.people.miles = Number(value);
  if (name === 'smartcharge') state.smartcharge = value === 'maybe' ? null : value === 'yes';
  if (name === 'solar' || name === 'battery') state[name] = checked;
  update({ announce: true });
});

/* On a phone the house can be off the top of the screen when you tick something that appears on it.
 * Ease back up to it, but only as far as the one you tapped stays in view. */
function showHouse(tapped) {
  const pic = $('#stage .house').getBoundingClientRect(), tick = tapped.getBoundingClientRect(), nav = document.querySelector('.nav').offsetHeight;
  const up = Math.min(nav + 8 - pic.top, innerHeight - 20 - tick.bottom);
  if (up > 8) window.scrollBy({ top: -up, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}

/* A new heat pump changes the heating, so an old bill no longer applies. */
async function setHeatPump(on) {
  const h = state.home;
  if (!on && !h.was) { // it was a heat pump from the start, so I have to ask
    drawQuestions('What heats it instead? Everything else is as you left it.', { ...h, heating: null });
    return show('questions');
  }
  const home = { ...h, heating: on ? 'heatpump' : h.was, was: on ? h.heating : null };
  if ([home.heating, h.heating].includes('storage')) { // storage heaters are priced on a two-rate meter
    const next = await tariffsFor(home.heating === 'storage').catch(() => null);
    if (state.home !== h) return; // they moved on while it loaded
    if (next) state.tariffs = next;
  }
  state.home = home;
  state.bill = null;
  state.editing = false;
  drawResult();
  const { best } = rank(usage()) || {};
  if (best) $('#live').textContent = `Updated. ${fullName(best)} looks cheapest at ${gbp(best.cost.total)} a year.`;
  $('#setup [name="heatpump"]').focus({ preventScroll: true });
}

function drawHome(use) {
  const h = state.home, expired = epcExpired(h), beds = bedsOf(h), parts = homeParts();
  const facts = [
    ['Type', TYPE_NAMES[h.type]],
    h.age && ['Built', AGE_NAMES[h.age]],
    h.area ? ['Floor area', `${num(h.area)} m²`] : beds && ['Bedrooms', beds >= 5 ? '5 or more' : beds],
    ['Heating', HEATING_NAMES[h.heating]],
  ].filter(Boolean);
  const scale = h.band ? `
    <div class="scale"><h2>Energy rating</h2>
      <ol aria-hidden="true">${[...'ABCDEFG'].map(b => `<li class="band--${b}${b === h.band ? ' is-now' : b === h.potentialBand ? ' is-next' : ''}">${b}</li>`).join('')}</ol>
      <p><strong>${esc(h.band)} now</strong>${h.potentialBand && h.potentialBand < h.band ? `, and it could be ${esc(h.potentialBand)}` : ''}. ${h.date ? `Your certificate ${expired ? `ran out in ${monthYear(plusTen(h.date))}` : `is from ${monthYear(h.date)}`}.` : ''}</p></div>` : '';
  const partTable = parts.length ? `
    <table class="t t--parts"><caption class="sr">What your home is made of</caption>
      <thead><tr><th scope="col">Part</th><th scope="col">What’s there</th><th scope="col">Rating</th></tr></thead>
      <tbody>${parts.map(p => `<tr data-part="${p.part}"><th scope="row">${PART_NAMES[p.part]}</th><td>${esc(p.what)}</td><td>${p.rating ? `<span class="rated"><i class="rate rate--${p.rating}"></i>${RATING[p.rating]}</span>` : '<span class="none">Not rated</span>'}</td></tr>`).join('')}</tbody></table>` : '';
  const range = use?.range;
  const energy = range ? `
    <table class="t t--energy"><caption>Your energy a year, in kWh</caption>
      <thead><tr><th scope="col"><span class="sr">Fuel</span></th><th scope="col">${state.bill ? 'Your bill' : 'My estimate'}</th><th scope="col">Homes like yours</th></tr></thead>
      <tbody><tr><th scope="row">Electricity${state.people.ev ? '<small>With your car</small>' : ''}</th><td><strong>${num(use.electricity)}</strong></td><td>${num(range.electricity[0])} to ${num(range.electricity[1])}</td></tr>
        <tr><th scope="row">Gas</th><td><strong>${num(use.gas)}</strong></td><td>${num(range.gas[0])} to ${num(range.gas[1])}</td></tr></tbody></table>` : '';
  $('#home').innerHTML = `${scale}${partTable}
    <dl class="tiles">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <p class="home__edit"><button type="button" class="textlink" id="edit-home">${h.fromEpc ? 'Something changed? Edit these' : 'Edit these'}</button></p>${energy}`;
}
const plusTen = d => { const x = new Date(d); x.setFullYear(x.getFullYear() + 10); return x; };
const epcExpired = h => Boolean(h.date && plusTen(h.date) < new Date());

function rank(use) {
  const { offers, cap } = state.tariffs;
  if (!use || !offers.length) return null;
  return rankTariffs({ offers: [...offers, ...Object.values(state.quotes)], cap }, use, { heating: state.home.heating, ev: state.people.ev, smart: state.smart, smartcharge: state.smartcharge });
}

function update({ announce = false } = {}) {
  const use = usage();
  const ranked = rank(use);
  drawAnswer(ranked, use);
  drawUsage(use);
  drawList(ranked, use);
  drawWhy(ranked, use);
  drawFit(ranked);
  drawAgile(ranked, use);
  drawHome(use);
  drawSavings(ranked);
  drawStage();
  drawMethod(use);
  if (announce && !state.quoting) drawQuotes();
  if (announce && ranked?.best) $('#live').textContent = `Updated. ${fullName(ranked.best)} looks cheapest at ${gbp(ranked.best.cost.total)} a year.`;
}

const fullName = o => (o.name.includes(o.supplier.split(' ')[0]) ? o.name : `${o.name} from ${o.supplier}`);
const lasts = o => (o.variable ? 'Price can change' : o.follows ? 'Moves with the price cap' : o.standard ? 'Can change every three months' : o.until ? `Fixed until ${o.until}` : o.term ? `Fixed for ${o.term} months` : 'No fixed end date');
const exitText = (o, gas) => (o.exitFee == null ? (o.variable || o.standard ? 'Check whether there’s an exit fee' : 'Check what it costs to leave early') : o.exitFee ? `£${o.exitFee}${gas ? ' per fuel' : ''} to leave early` : 'No exit fee');

const isWorth = r => r.saving >= 20 && !r.best.standard;

function drawAnswer(r) {
  document.querySelector('.folds').hidden = $('#setup').hidden = !r?.best;
  if (!r?.best) {
    $('#answer').textContent = 'I can’t get prices right now';
    $('#best').innerHTML = `<div class="panel"><p>None of the suppliers’ price feeds are answering. It’s usually brief.</p><button class="go" type="button" id="retry"><span>Try again</span></button></div>`;
    return;
  }
  const { best, saving } = r;
  const worth = isWorth(r);
  $('#answer').textContent = worth ? `${fullName(best)} looks best for you` : 'Nothing beats the price cap for you right now';
  $('#best').innerHTML = `
    <div class="best">
      <p class="best__month"><span>${gbp(best.cost.total / 12)}</span> a month</p>
      <p class="best__year">${gbp(best.cost.total)} a year${worth ? `. That’s <strong>${gbp(saving)} less</strong> than the price cap.` : '.'}</p>
      ${best.url ? `<div class="best__go">${outLink(best.url, `See it at ${esc(best.supplier)}`, 'go')}</div>` : ''}
      <div id="usage"></div>
    </div>`;
}

function drawWhy(r, use) {
  if (!r?.best) return;
  const { best } = r;
  $('#fold-why > summary').innerHTML = `Why ${esc(best.name)}?${icon.down}`;
  $('#why').innerHTML = `<p>${why(best, r, use)}</p>
    <p class="terms">${best.quote ? '' : 'Get a quote before you switch, as they’ll ask for your real usage. '}If you’re already on a fix, check what it costs to leave.</p>`;
}

/* Say which suppliers were compared, for as long as British Gas or Fuse is missing. */
function checkedLine(r) {
  const absent = toAdd().filter(s => !state.quotes[s.id]).map(s => s.short);
  if (!absent.length) return '';
  const checked = [...new Set(r.all.map(o => o.supplier.replace(/^(Octopus|Fuse) Energy$/, '$1')))];
  return `<p class="terms">I compared ${esc(joinWords(checked))}. You can add ${joinWords(absent)} below.</p>`;
}

function why(best, r, use) {
  const out = [];
  if (best.needs.includes('ev')) out.push('You charge a car at home, so cheap night-time electricity does most of the work.');
  else if (best.needs.includes('heatpump')) out.push('It gives you cheaper hours to run your heat pump. I’ve assumed yours runs evenly all day, so you’d save more by doing most of the heating in the cheap hours.');
  else if (best.electricity.slots && state.home.heating === 'storage') out.push('Your storage heaters charge overnight, when this one is cheap. I’ve priced it on a two-rate meter, often called Economy 7.');
  else if (best.shape === 'tou') out.push('It’s cheaper at quiet times of day, and it comes out ahead even if you don’t change your habits.');
  else if (best.variable) out.push('It’s variable, so the price can change, but it’s the cheapest today.');
  else if (best.standard) out.push('A standard tariff follows the price cap, and you can leave whenever you like.');
  else if (best.follows) out.push('It stays a set amount under the price cap, so it goes up and down with it.');
  else out.push(`Your price per unit won’t change ${best.until ? `until ${best.until}` : `for ${best.term} months`}, whatever the price cap does.`);
  if (best.gasName && use.gas > 0) out.push(`This tariff only covers electricity, so I’ve put your gas on ${esc(best.gasName)}.`);
  if (best.note && !(best.needs.includes('smartcharge') && state.smartcharge)) out.push(esc(best.note));
  const anyCar = best.needs.includes('smartcharge') && !state.smartcharge && r.all.find(o => o.needs.includes('ev') && !o.needs.includes('smartcharge'));
  if (anyCar) out.push(`If yours doesn’t, ${esc(fullName(anyCar))} works with any car and comes to ${gbp(anyCar.cost.total)}.`);
  const easy = r.all.find(o => o.shape === 'flat' && !o.standard);
  if (best.shape !== 'flat' && easy && easy !== best) out.push(`If you’d rather pay one price all day, ${esc(fullName(easy))} comes to ${gbp(easy.cost.total)}.`);
  const freeToLeave = r.all.find(o => o.shape === 'flat' && !o.standard && o.exitFee === 0);
  if (best.shape === 'flat' && best.exitFee !== 0 && freeToLeave) out.push(`If you want to be able to leave for nothing, ${esc(fullName(freeToLeave))} is ${gbp(freeToLeave.cost.total - best.cost.total)} more.`);
  else if (best.shape === 'flat' && r.all[0] === best) { const next = r.all.find(o => o !== best && !o.standard); if (next) out.push(`The runner-up is ${esc(fullName(next))}, at ${gbp(next.cost.total - best.cost.total)} more.`); }
  const cheaper = r.all[0];
  if (cheaper !== best) out.push(`${esc(fullName(cheaper))} is ${gbp(best.cost.total - cheaper.cost.total)} cheaper, but ${isSuited(best) ? `it isn’t made for ${best.needs.includes('ev') ? 'an electric car' : 'a heat pump'}. They’re close enough that I’d get a quote for both.` : 'its price changes through the day and it’s dear at peak times. For that little, I’d keep it simple.'}`);
  const have = [state.home.heating === 'heatpump' && ['heatpump', 'heat pump'], state.people.ev && ['ev', 'electric car']].filter(x => x && r.all.some(o => o.needs.includes(x[0])));
  if (have.length && !isSuited(best)) out.push(`I priced the ${joinWords(have.map(x => x[1]))} tariffs too, and this still comes out ahead.`);
  return out.join(' ');
}

function rates(o, gas) {
  const e = o.electricity;
  const low = e.slots && Math.min(...e.slots), high = e.slots && Math.max(...e.slots);
  const p = o.quote ? n => `${n}p` : p1;
  const unit = e.slots ? `${p1(low)} to ${p1(high)}` : p(e.rate);
  return `<table class="rates"><thead><tr><th scope="col"><span class="sr">Fuel</span></th><th scope="col">Per kWh</th><th scope="col">Per day</th></tr></thead><tbody>
    <tr><th scope="row">Electricity</th><td>${unit}</td><td>${p(e.standing)}</td></tr>
    ${gas && o.gas ? `<tr><th scope="row">Gas</th><td>${p(o.gas.rate)}</td><td>${p(o.gas.standing)}</td></tr>` : ''}</tbody></table>
    <p class="terms">${lasts(o)}. ${exitText(o, gas && !o.gasName)}. ${o.quote ? 'These are the rates you typed in.' : 'Prices are for monthly Direct Debit and include VAT.'}</p>`;
}

/* The day in 48 half hours, for tariffs that change through it. */
const clock = i => { const h = Math.floor(i / 2) % 24; return `${h % 12 || 12}${i % 2 ? ':30' : ''}${h < 12 ? 'am' : 'pm'}`; };
export function cheapWindows(slots) {
  const low = Math.min(...slots);
  const cheap = slots.map(p => p < low + 0.05);
  if (cheap.every(Boolean)) return [];
  const runs = [];
  for (let i = 0; i < 48; i++) if (cheap[i] && !cheap[(i + 47) % 48]) { let n = 0; while (cheap[(i + n) % 48]) n++; runs.push([i, (i + n) % 48]); }
  return runs;
}
function dayStrip(o) {
  const { slots } = o.electricity;
  const max = Math.max(...slots), low = Math.min(...slots);
  const windows = cheapWindows(slots).map(([a, b]) => `${clock(a)} to ${clock(b)}`).join(' and ');
  return `<figure class="day"><figcaption><strong>${p1(low)}</strong> from ${windows}</figcaption>
    <svg viewBox="0 0 480 64" preserveAspectRatio="none" aria-hidden="true">${slots.map((p, i) => `<rect class="${p < low + 0.05 ? 'cheap' : ''}" x="${i * 10 + 0.75}" width="8.5" y="${64 - (p / max) * 64}" height="${(p / max) * 64}"/>`).join('')}</svg>
    <div class="day__axis" aria-hidden="true"><span>Midnight</span><span>6am</span><span>Noon</span><span>6pm</span><span>Midnight</span></div></figure>`;
}

function drawUsage(use) {
  const el = $('#usage');
  if (!use || !el) return;
  const gas = use.gas > 0;
  if (state.editing) {
    el.innerHTML = `<form class="bill" id="bill" novalidate>
      <p>You’ll find these on your yearly statement, or on a bill as “estimated annual use”.</p>
      <label>Electricity <span><input name="electricity" inputmode="numeric" value="${num(use.electricity)}" /> kWh a year</span></label>
      ${gas ? `<label>Gas <span><input name="gas" inputmode="numeric" value="${num(use.gas)}" /> kWh a year</span></label>` : ''}
      <p class="error" role="alert" hidden></p>
      <div><button class="go go--small" type="submit"><span>Use these</span></button><button class="textlink" type="button" id="bill-cancel">Cancel</button></div></form>`;
    return;
  }
  const amount = `<strong>${num(use.electricity)} kWh</strong> of electricity${gas ? ` and <strong>${num(use.gas)} kWh</strong> of gas` : ''} a year`;
  el.innerHTML = `<p class="usage">${state.bill ? `Based on your bill: ${amount}.` : `Based on about ${amount}.`}
    <button class="textlink" type="button" id="bill-edit">${state.bill ? 'Edit' : 'Use my bill instead'}</button>${state.bill ? ' <button class="textlink" type="button" id="bill-clear">Go back to your estimate</button>' : ''}</p>`;
}

/* ---------- The comparison ---------- */

const fixedFor = o => (o.variable || o.standard || o.follows ? 'Not fixed' : o.until ? `Until ${o.until.replace(/^(\w{3})\w*/, '$1')}` : o.term ? `${o.term} months` : 'Ask');
const toLeave = (o, gas) => (o.exitFee == null ? (o.standard ? 'Free' : 'Ask') : o.exitFee ? `£${o.exitFee * (gas && !o.gasName ? 2 : 1)}` : 'Free');
function tariffRow(o, r, gas, max) {
  const best = o === r.best;
  const tag = o.needs.includes('ev') ? 'For electric cars' : o.needs.includes('heatpump') ? 'For heat pumps' : o.electricity.slots ? 'Cheaper at quiet times' : '';
  return openRow({
    id: o.id, cls: best ? 'is-best' : '',
    name: esc(o.name),
    small: [best && 'My pick', o.quote ? 'Your quote' : !o.name.includes(o.supplier.split(' ')[0]) && esc(o.supplier), tag].filter(Boolean).join(' · '),
    cells: [fixedFor(o), toLeave(o, gas), costCell(o.cost, max)],
    more: `${o.electricity.slots ? dayStrip(o) : ''}${rates(o, gas)}${o.gasName && gas ? `<p class="terms">Electricity only. Gas is priced on ${esc(o.gasName)}.</p>` : ''}${o.note ? `<p class="terms">${esc(o.note)}</p>` : ''}${o.url ? outLink(o.url, `See it at ${esc(o.supplier)}`) : ''}`,
  });
}
const costCell = (cost, max) => `<strong>${gbp(cost.total)}</strong><span class="mini" aria-hidden="true"><i class="elec" style="width:${(cost.electricity / max) * 100}%"></i>${cost.gas > 0 ? `<i class="gas" style="width:${(cost.gas / max) * 100}%"></i>` : ''}</span>`;

/* Tariffs made for a car, a heat pump or solar whose prices I can't read. I read
 * each supplier's page on 28 December 2026, and EV Optimise's on 2 January 2027.
 * ScottishPower's site turns scripts away, so open its pages in a browser. No
 * prices here, because they'd go stale.
 *   smartcharge: only works if the supplier can control the car or charger */
const UNPRICED = [
  { for: 'ev', name: 'British Gas EV Power', what: 'Cheap from midnight to 5am, with any car', url: 'https://www.britishgas.co.uk/energy/ev-tariff.html' },
  { for: 'ev', smartcharge: true, name: 'OVO Charge Anytime', what: 'An add-on that makes your car’s smart charging cheaper, day or night', url: 'https://www.ovoenergy.com/electric-cars/charge-anytime' },
  { for: 'ev', name: 'ScottishPower EV Saver', what: 'Cheap from midnight to 5am', url: 'https://www.scottishpower.co.uk/electric-vehicle/tou-tariff' },
  { for: 'ev', smartcharge: true, name: 'ScottishPower EV Optimise', what: 'An add-on that makes your car’s smart charging cheaper, day or night. You can’t have it with EV Saver', url: 'https://www.scottishpower.co.uk/ev-optimise' },
  { for: 'heatpump', name: 'British Gas Heat Power', what: 'Half price from midnight to 7am and 1pm to 4pm', url: 'https://www.britishgas.co.uk/energy/heat-pump-tariff.html' },
  { for: 'heatpump', name: 'ScottishPower Heat Pump Saver', what: 'Cheap from 11am to 4pm', url: 'https://www.scottishpower.co.uk/heat-pump-tariff' },
  { for: 'battery', name: 'E.ON Next Optimise', what: 'Prices change every half hour, and its app runs your battery around them', url: 'https://www.eonnext.com/tariffs/next-optimise' },
  { for: 'solar+battery', name: 'Octopus Flux', what: 'For homes with both. Cheap from 2am to 5am, and pays you most for what you send back from 4pm to 7pm', url: 'https://octopus.energy/smart/flux/' },
];
const unpricedRows = kinds => `<ul class="unpriced">${UNPRICED.filter(u => kinds.includes(u.for) && !(u.smartcharge && state.smartcharge === false)).map(u => `<li><span class="row__name"><strong>${u.name}</strong><small>${u.what}</small></span>${outLink(u.url, `See it<span class="sr">: ${u.name}</span>`)}</li>`).join('')}</ul>`;

function drawFit(r) {
  const heatpump = state.home.heating === 'heatpump', { ev } = state.people, { solar, battery } = state;
  const kinds = [heatpump && 'heatpump', ev && 'ev'].filter(Boolean);
  const names = joinWords([heatpump && 'heat pump', ev && 'electric car', solar && 'solar panels', battery && 'battery'].filter(Boolean));
  $('#fold-fit').hidden = !r?.best || !names;
  if (!r?.best || !names) return;
  $('#fold-fit > summary').innerHTML = `More for your ${names}${icon.down}`;
  $('#fit').innerHTML = `${kinds.length ? `<p>I can’t read these prices, so they’re not in the table. They’re worth a quote.</p>${unpricedRows(kinds)}` : ''}
    ${solar || battery ? `<p>${solar
    ? `My sums assume you buy everything from the grid, so with solar panels your real bill should be lower. ${battery ? 'How much lower depends on your roof and your battery. These two are built for it.' : 'How much lower depends on your roof. Ask about an export tariff too, which pays you for what you send back.'}`
    : 'My sums don’t include a battery. Yours could fill up when electricity is cheap and run your home when it isn’t, so look for a tariff with cheaper hours. This one is built for it.'}</p>${battery ? unpricedRows(['battery', ...(solar ? ['solar+battery'] : [])]) : ''}` : ''}`;
}

const VISIBLE = 5;
function drawList(r, use) {
  if (!r?.best) { $('#list').innerHTML = ''; return; }
  const gas = use.gas > 0;
  const rows = r.all.filter(o => o !== r.best && !o.standard);
  const capRow = r.cap && { cap: true, cost: r.cap };
  if (capRow && !r.best.standard) { const at = rows.findIndex(o => o.cost.total > r.cap.total); rows.splice(at < 0 ? rows.length : at, 0, capRow); }
  rows.unshift(r.best);
  const visible = state.showAll ? rows : rows.slice(0, VISIBLE);
  if (!state.showAll && capRow && rows.includes(capRow) && !visible.includes(capRow)) visible.push(capRow);
  const max = Math.max(...visible.map(o => o.cost.total));
  const suited = state.home.heating === 'heatpump' || state.people.ev;
  $('#list').innerHTML = `
    <table class="t t--tariffs"><caption>How they compare</caption>
      <thead><tr><th scope="col">Tariff</th><th scope="col">Fixed for</th><th scope="col">To leave</th><th scope="col">A year</th><td></td></tr></thead>
      <tbody>${visible.map(o => (o.cap ? `<tr class="is-cap"><th scope="row"><strong>Price cap</strong><small>If you’ve never switched</small></th><td>Not fixed</td><td>Free</td><td>${costCell(o.cost, max)}</td><td></td></tr>` : tariffRow(o, r, gas, max))).join('')}</tbody></table>
    <p class="key"><span><i class="elec"></i>Electricity</span>${gas ? '<span><i class="gas"></i>Gas</span>' : ''}</p>
    ${rows.length > visible.length ? `<button class="more" type="button" id="show-all">Show all ${rows.filter(o => !o.cap).length} tariffs</button>` : ''}
    ${state.tariffs.missing.length ? `<p class="terms">${missingText()}</p>` : ''}
    ${suited && !state.smart ? '<p class="terms">Tariffs made for heat pumps and electric cars all need a smart meter, so I’ve left them out. You can change that under Home.</p>' : ''}
    ${checkedLine(r)}`;
}
const joinWords = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const missingText = () => (state.tariffs.missing.length ? `<strong>I couldn’t get prices from ${joinWords(state.tariffs.missing)} just now</strong>, so there may be something cheaper. ` : '');

/* ---------- Octopus Agile, over the last year ---------- */

/* A year of half hours is a lot to fetch for someone who never scrolls this
 * far, so the prices wait until the section is close. One fetch per region. */
const agilePrices = new Map();
function getAgile() {
  const { zone } = state.place;
  if (!agilePrices.has(zone)) {
    const entry = { data: null, failed: false };
    agilePrices.set(zone, entry);
    loadAgile(zone, state.tariffs.offers.find(o => o.vat)?.vat ?? 1)
      .then(data => { entry.data = data; }, () => { entry.failed = true; })
      .then(() => { if (state.place?.zone === zone && state.tariffs) drawAgile(rank(usage()), usage()); });
  }
  return agilePrices.get(zone);
}
let agileNear = false;
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([e]) => {
    agileNear = e.isIntersecting;
    if (agileNear && state.home && state.tariffs) drawAgile(rank(usage()), usage());
  }, { rootMargin: '600px 0px' }).observe($('#agile'));
} else agileNear = true;

const monthName = d => new Date(+d + 864e5).toLocaleDateString('en-GB', { month: 'long', timeZone: 'Europe/London' });

function drawAgile(r, use) {
  const el = $('#agile');
  $('#fold-agile > summary').innerHTML = `What about Octopus Agile?${icon.down}`;
  if (!r?.best) { el.innerHTML = ''; return; }
  if (!state.smart) { el.innerHTML = `<p>You’d need a smart meter. Agile charges a different price every half hour, and an older meter can’t record that.</p>`; return; }

  const known = agilePrices.get(state.place.zone);
  const { data, failed } = known || (agileNear ? getAgile() : {});
  const intro = '<p>Agile’s price changes every half hour, so I can’t rank it with the others. What I can do is look back and work out what it would have cost your home.</p>';
  if (failed) { el.innerHTML = `${intro}<p>I couldn’t get last year’s prices from Octopus just now. <button class="textlink" type="button" id="agile-retry">Try again</button></p>`; return; }
  if (!data) { el.innerHTML = `${intro}<p class="agile__wait">Adding up a year of prices…</p>`; return; }

  const { best } = r;
  const storage = state.home.heating === 'storage';
  const a = compareAgile(data, use, best, { storage });
  const cap = r.cap?.electricity;
  const name = esc(best.name);
  const span = `${monthYear(+a.months[0].from + 864e5)} to ${monthYear(+a.months.at(-1).from + 864e5)}`;
  const gap = Math.round(a.today) - Math.round(a.total);
  const last = a.months.at(-1);
  const lastGap = Math.round(last.today) - Math.round(last.agile);
  const moved = Math.round(a.total) - Math.round(a.shifted);
  const max = Math.max(a.total, a.today, cap || 0);
  const bar = (label, cost, cls = '') => `
    <div class="bar ${cls}"><span class="bar__label">${label}</span><span class="bar__sum">${gbp(cost)}</span><span class="bar__track"><i class="elec" style="width:${(cost / max) * 100}%"></i></span></div>`;
  const verdict = Math.abs(gap) < 20 ? `Over the year, Agile would have cost about the same as ${name}.`
    : `Over the year, Agile would have been ${gbp(Math.abs(gap))} ${gap > 0 ? 'cheaper' : 'dearer'} than ${name}.`;
  const turned = lastGap && Math.sign(lastGap) !== (Math.abs(gap) < 20 ? 0 : Math.sign(gap));
  const lately = lastGap ? ` ${turned ? 'But in' : 'In'} ${monthName(last.from)}${turned ? '' : ' alone'} it would have cost you ${gbp(Math.abs(lastGap))} ${lastGap > 0 ? 'less' : 'more'}.` : '';

  el.innerHTML = `${intro}
    <div class="bars">
      ${bar(`Agile, ${span}`, a.total)}
      ${bar(`${name}, at today’s price`, a.today)}
      ${cap && !best.standard ? bar('Price cap, at today’s price', cap, 'bar--cap') : ''}
    </div>
    <p class="agile__verdict"><strong>${verdict}${lately}</strong></p>
    ${agileMonths(a, name)}
    <dl class="facts agile__facts">
      <div><dt>Cheapest month</dt><dd>${monthName(a.cheapest.from)}, ${gbp(a.cheapest.agile)}</dd></div>
      <div><dt>Dearest month</dt><dd>${monthName(a.dearest.from)}, ${gbp(a.dearest.agile)}</dd></div>
      <div><dt>Months when Agile was cheaper</dt><dd>${a.wins} of 12</dd></div>
      <div><dt>Dearest half hour</dt><dd>${Math.round(a.top)}p per kWh</dd></div>
      ${moved > 0 ? `<div><dt>If you’d moved half of your 4pm to 7pm use to cheaper hours</dt><dd>${gbp(moved)} less a year</dd></div>` : ''}
    </dl>
    <p class="terms">This is electricity only${use.gas > 0 ? ', and you’d keep your gas on another tariff' : ''}. It sets last year’s Agile prices against today’s price for ${name}, so it’s a guide to how Agile behaves, not a forecast.</p>
    <p class="agile__links">${outLink('https://octopus.energy/smart/agile/', 'See Agile at Octopus Energy')}</p>
    <p class="aside">Already on Agile? My other tool, <a href="https://agilecompare.com/" target="_blank" rel="noopener">Agile Compare</a>, uses your own meter readings.</p>`;
}

/* Twelve bars, with a line across each for the tariff on sale today. */
function agileMonths(a, name) {
  const max = Math.max(...a.months.flatMap(m => [m.agile, m.today]));
  const cheaper = m => Math.round(m.agile) < Math.round(m.today);
  return `<figure class="months"><figcaption>Your electricity on Agile, month by month</figcaption>
    <div class="months__plot" aria-hidden="true">${a.months.map(m => `<span><i class="${cheaper(m) ? 'cheap' : ''}" style="height:${(Math.max(m.agile, 0) / max) * 100}%"></i><b style="bottom:${(m.today / max) * 100}%"></b></span>`).join('')}</div>
    <div class="months__axis" aria-hidden="true">${a.months.map(m => `<span>${monthName(m.from).slice(0, 3)}</span>`).join('')}</div>
    <p class="key" aria-hidden="true"><span><i class="elec"></i>Agile was cheaper</span><span><i class="dear"></i>Agile was no cheaper</span><span><i class="line"></i>${name} at today’s price</span></p>
    <details class="months__all" data-id="agile-months"${state.open.has('agile-months') ? ' open' : ''}><summary>See the numbers${icon.down}</summary>
      <table class="rates"><thead><tr><th scope="col"><span class="sr">Month</span></th><th scope="col">Agile</th><th scope="col">${name}</th></tr></thead>
        <tbody>${a.months.map(m => `<tr><th scope="row">${monthYear(+m.from + 864e5)}</th><td>${gbp(m.agile)}</td><td>${gbp(m.today)}</td></tr>`).join('')}</tbody></table></details></figure>`;
}
$('#agile').addEventListener('click', e => {
  if (e.target.id !== 'agile-retry') return;
  agilePrices.delete(state.place.zone);
  getAgile();
  drawAgile(rank(usage()), usage());
});

/* ---------- Quotes from suppliers I can't read ---------- */

const QUOTERS = [
  { id: 'britishgas', name: 'British Gas', short: 'British Gas', url: 'https://www.britishgas.co.uk/GetAQuote', rates: 'https://www.britishgas.co.uk/new-energy/sales/tariff-information', link: 'See their rates', where: 'British Gas lists its rates by postcode. Some on that page have closed, so check yours is still on sale.' },
  { id: 'fuse', name: 'Fuse Energy', short: 'Fuse', url: 'https://www.fuseenergy.com/home-energy', rates: 'https://www.fuseenergy.com/home-energy', link: 'Get their quote', where: 'On Fuse’s quote, press “See rates” under the tariff you like.' },
];
const ANYONE = { id: 'other', name: 'Someone else', short: 'someone else', where: 'The rates are on the quote, or on your bill if you want to check your own tariff.' };
const usesGas = () => usage()?.gas > 0;
const toAdd = () => QUOTERS.filter(s => !state.tariffs.offers.some(o => o.supplierId === s.id && (o.gas || !usesGas())));

function drawQuotes() {
  if (!state.tariffs.offers.length) { $('#quotes').innerHTML = ''; return; }
  const absent = toAdd();
  const left = absent.filter(s => !state.quotes[s.id]);
  const r = rank(usage());
  $('#fold-quotes > summary').innerHTML = `${left.length ? `Add ${joinWords(left.map(s => s.short))}` : absent.length ? 'Your quotes' : 'Got another quote?'}${icon.down}`;
  $('#quotes').innerHTML = `
    <p>${absent.length ? `${absent.length > 1 ? 'They don’t' : `${absent[0].short} doesn’t`} share prices with websites like mine yet. ` : ''}Copy in the rates from a quote and I’ll rank it with the rest.</p>
    <div class="rows">${[...absent, ANYONE].map(s => quoteRow(s, r)).join('')}</div>`;
}

function quoteRow(s, r) {
  const q = state.quotes[s.id];
  if (state.quoting === s.id) return `<div class="quote quote--open">${quoteForm(s, q)}</div>`;
  const cost = q && r?.all.find(o => o.id === q.id)?.cost.total;
  const gap = cost && Math.round(cost) - Math.round(r.best.cost.total);
  const said = q && !cost ? 'Edit this to add the gas rates, then I can rank it' : !q ? (s === ANYONE ? 'Any other supplier, or the tariff you’re on now' : '')
    : `${gbp(cost)} a year. ${r.best.id === q.id ? 'That’s my pick for you' : gap > 0 ? `${gbp(gap)} more than ${esc(fullName(r.best))}` : gap < 0 ? `${gbp(-gap)} less than ${esc(fullName(r.best))}` : `The same as ${esc(fullName(r.best))}`}`;
  return `<div class="quote"><span class="row__name"><strong>${q ? esc(q.name) : s.name}</strong>${said ? `<small>${said}</small>` : ''}</span>
    <span class="quote__do">${!q && s.rates ? outLink(s.rates, s.link) : ''}<button class="small" type="button" data-quote="${s.id}">${q ? 'Edit' : 'Add rates'}<span class="sr"> for ${s.name}</span></button>${q ? `<button class="textlink" type="button" data-unquote="${s.id}">Remove<span class="sr"> ${esc(q.name)}</span></button>` : ''}</span></div>`;
}

function quoteForm(s, q) {
  const box = (name, label, unit, value) => `<div class="field"><label>${label} <span><input name="${name}" inputmode="decimal" autocomplete="off" value="${value ?? ''}" /> ${unit}</span></label></div>`;
  return `<form class="bill" id="quote-form" data-for="${s.id}" novalidate>
    <h3>${s === ANYONE ? 'Your quote' : `Your ${s.short} quote`}</h3><p>${s.where} This works for tariffs with one price all day.</p>
    ${s === ANYONE ? `<div class="field bill__wide"><label>Supplier <span><input name="supplier" type="text" maxlength="30" autocomplete="off" value="${esc(q?.supplier)}" /></span></label></div>` : ''}
    ${box('electricityRate', 'Electricity', 'p per kWh', q?.electricity.rate)}
    ${box('electricityDay', 'Electricity standing charge', 'p a day', q?.electricity.standing)}
    ${usesGas() ? box('gasRate', 'Gas', 'p per kWh', q?.gas?.rate) + box('gasDay', 'Gas standing charge', 'p a day', q?.gas?.standing) : ''}
    ${box('term', 'Fixed for', 'months, or leave empty if it’s variable', q?.term)}
    <p class="error" id="quote-error" role="alert" hidden></p>
    <div><button class="go go--small" type="submit"><span>${q ? 'Save' : 'Add it'}</span></button><button class="textlink" type="button" id="quote-cancel">Cancel</button></div></form>`;
}

function saveQuote(form) {
  const s = [...QUOTERS, ANYONE].find(x => x.id === form.dataset.for);
  const say = (field, message) => {
    form.querySelectorAll('[aria-invalid]').forEach(i => { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); });
    const input = form.elements[field];
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', 'quote-error');
    input.closest('.field').append($('#quote-error'));
    $('#quote-error').textContent = message;
    $('#quote-error').hidden = false;
    input.focus();
  };
  const supplier = s === ANYONE ? form.elements.supplier.value.trim() : s.name;
  if (!supplier) return say('supplier', 'Who is the quote from?');
  const v = {};
  for (const field of ['electricityRate', 'electricityDay', ...(usesGas() ? ['gasRate', 'gasDay'] : [])]) {
    const { value, error } = checkRate(field, form.elements[field].value);
    if (error) return say(field, error);
    v[field] = value;
  }
  const typed = form.elements.term.value.trim().replace(/\s*months?$/i, '');
  const term = typed ? Number(typed) : 0;
  if (!Number.isInteger(term) || term < 0 || term > 60) return say('term', 'Use a number of months, like 12, or leave it empty.');
  state.quotes[s.id] = quoteOffer({
    id: s.id, supplier, url: s.url, term,
    electricity: { rate: v.electricityRate, standing: v.electricityDay },
    gas: usesGas() ? { rate: v.gasRate, standing: v.gasDay } : null,
  });
  closeQuote(s.id);
}
function closeQuote(id) {
  state.quoting = null;
  update({ announce: true });
  drawQuotes();
  $(`[data-quote="${id}"]`)?.focus();
}

$('#quotes').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.quote) { state.quoting = b.dataset.quote; drawQuotes(); $('#quote-form input').focus(); }
  if (b.id === 'quote-cancel') { const id = state.quoting; state.quoting = null; drawQuotes(); $(`[data-quote="${id}"]`).focus(); }
  if (b.dataset.unquote) { delete state.quotes[b.dataset.unquote]; closeQuote(b.dataset.unquote); }
});
$('#quotes').addEventListener('submit', e => { e.preventDefault(); saveQuote(e.target); });

/* ---------- Grants ---------- */

function grants() {
  const h = state.home;
  return findGrants({ country: state.place.country, heating: h.heating, band: h.band, type: h.type, epcExpired: epcExpired(h) }, { ...state.you, ev: state.people.ev });
}

/* Four questions, one at a time. */
const QUIZ = [
  { name: 'tenure', ask: 'Do you own or rent?', options: [['own', 'Own'], ['rent', 'Rent privately'], ['social', 'Social housing']], said: { own: 'You own it', rent: 'You rent', social: 'Social housing' } },
  { name: 'benefits', ask: 'Does anyone at home get means-tested benefits?', hint: 'Such as Universal Credit, Pension Credit or Housing Benefit.', said: { true: 'Gets benefits', false: 'No benefits' } },
  { name: 'lowIncome', ask: 'Is your household income £36,000 a year or less?', said: { true: '£36,000 or less', false: 'Over £36,000' } },
  { name: 'pension', ask: 'Was anyone at home born on or before 27 June 1960?', said: { true: 'Born by June 1960', false: 'Born after June 1960' } },
];
function drawQuiz() {
  const q = QUIZ[state.asking];
  const said = QUIZ.filter(x => state.you[x.name] != null).map(x => x.said[state.you[x.name]]);
  $('#quiz').innerHTML = q ? `
    <p class="quiz__at">Question ${state.asking + 1} of ${QUIZ.length}</p>
    <h2 id="quiz-q" tabindex="-1">${q.ask}</h2>
    ${q.hint ? `<p class="hint">${q.hint}</p>` : ''}
    <div class="quiz__options">${(q.options || [['true', 'Yes'], ['false', 'No']]).map(([v, label]) => `<button type="button" class="small${String(state.you[q.name]) === v ? ' is-on' : ''}" data-say="${v}">${label}</button>`).join('')}</div>
    <p class="quiz__nav">${state.asking ? '<button type="button" class="textlink" data-ask="-1">Back</button>' : '<span>Your answers stay on this page.</span>'}<button type="button" class="textlink" data-ask="1">Skip</button></p>`
    : `<p class="quiz__said" id="quiz-q" tabindex="-1">${said.length ? said.join(' · ') : 'You skipped the questions, so this is everything you might get.'} <button type="button" class="textlink" data-ask="0">${said.length ? 'Change' : 'Answer them'}</button></p>`;
}
$('#quiz').addEventListener('click', e => {
  const { say, ask } = e.target.closest('button')?.dataset || {};
  if (say == null && ask == null) return;
  const q = QUIZ[state.asking];
  if (say != null) state.you[q.name] = q.options ? say : say === 'true';
  if (ask === '1') state.you[q.name] = null;
  state.asking = ask === '0' ? 0 : state.asking + (ask === '-1' ? -1 : 1);
  drawQuiz();
  drawGrants();
  $('#quiz-q').focus({ preventScroll: true });
});

function drawGrants() {
  const { open, ruledOut } = grants();
  const chance = { likely: `<span class="chance chance--likely">${icon.tick}Likely</span>`, maybe: '<span class="chance"><i></i>Maybe</span>' };
  $('#grant-list').innerHTML = `
    <table class="t t--grants"><caption class="sr">Grants and discounts you might get</caption>
      <thead><tr><th scope="col">Grant</th><th scope="col">Worth</th><th scope="col">Chance</th><td></td></tr></thead>
      <tbody>${open.map(g => openRow({
        id: `grant-${g.id}`, name: g.name, part: GRANT_PART[g.id]?.[0], cells: [`<strong>${g.amount}</strong>`, chance[g.status]],
        more: `<p>${g.why}. ${g.what}</p><p class="scheme__links">${outLink(g.url, `Check ${g.name}`)}${g.phone ? `<span>or call <a href="tel:${g.phone.replace(/\s/g, '')}">${g.phone}</a></span>` : ''}</p>`,
      })).join('')}</tbody></table>
    ${ruledOut.length ? `<details class="fold"><summary>${ruledOut.length} that ${ruledOut.length === 1 ? 'doesn’t' : 'don’t'} fit${icon.down}</summary><ul class="fold__in ruled">${ruledOut.map(g => `<li><strong>${g.name}.</strong> ${g.why}.</li>`).join('')}</ul></details>` : ''}
    <p class="terms">I last checked these rules on ${longDate(CHECKED)}. Only the scheme itself can say yes.</p>`;
  if (panels.now === 'grants') drawStage();
}

/* ---------- Savings ---------- */

const upgrades = () => (state.home.improvements || [])
  .filter(i => state.home.heating !== 'heatpump' || !/heat pump|boiler/i.test(i.name))
  .filter(i => !state.solar || !/photovoltaic|solar pv|solar panels?\b/i.test(i.name))
  .map(i => ({ ...i, part: partOf(i.name) }));

function drawSavings(r) {
  const h = state.home, list = upgrades();
  const switching = r?.best && isWorth(r) ? Math.round(r.saving) : 0;
  const priced = list.some(i => i.saving), total = list.reduce((sum, i) => sum + (i.saving || 0), 0);
  const max = Math.max(switching, ...list.map(i => i.saving || 0), 1);
  const saves = n => (n ? `<strong>£${num(n)}</strong><span class="mini" aria-hidden="true"><i style="width:${(n / max) * 100}%"></i></span>` : '<span class="none">Not given</span>');
  const year = h.date ? new Date(h.date).getFullYear() : null;
  const better = h.potentialBand && h.band && h.potentialBand < h.band;
  const rows = [
    switching ? `<tr class="is-best"><th scope="row"><button type="button" class="r__go" data-go="tariff"><strong>Switch tariff</strong><small>${esc(fullName(r.best))}</small></button></th><td>Free</td><td>${saves(switching)}</td></tr>` : '',
    ...list.map(i => `<tr${i.part ? ` data-part="${i.part}"` : ''}><th scope="row"><strong>${esc(i.name)}</strong>${payback(i) ? `<small>${payback(i)}</small>` : ''}</th><td>${i.cost ? esc(i.cost).replace(' to ', ' to<br>') : '<span class="none">Not given</span>'}</td>${priced || switching ? `<td>${saves(i.saving)}</td>` : ''}</tr>`),
  ].join('');
  $('#pane-savings').innerHTML = `
    ${rows ? `<table class="t t--savings"><caption>What would cut your bills</caption>
      <thead><tr><th scope="col">Do this</th><th scope="col">Cost</th>${priced || switching ? '<th scope="col">Saves a year</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>`
      : '<p>You’re already in good shape. Nothing beats the price cap for you right now, and I don’t have any improvements to suggest.</p>'}
    ${total || better ? `<p class="total">${total ? `All the home improvements together: <strong>£${num(total)} a year</strong>` : 'All the home improvements together'}${better ? `${total ? ', and ' : ' would take you '}from band <span class="band band--${esc(h.band)}">${esc(h.band)}</span> to <span class="band band--${esc(h.potentialBand)}">${esc(h.potentialBand)}</span>` : ''}.</p>` : ''}
    ${list.length ? `<p><button type="button" class="textlink" data-go="grants">See if a grant would help pay</button></p>
      <p class="terms">The improvements come from your certificate. ${priced ? `The costs and savings are the assessor’s guide${year ? ` from ${year}` : ''}, and prices have moved since. Real homes also tend to use less energy than certificates predict, so the savings may be smaller.` : `The costs are the assessor’s guide${year ? ` from ${year}` : ''}, so expect to pay more now.`}${switching ? ' The tariff saving is mine, against the price cap.' : ''}</p>`
      : h.fromEpc ? '<p class="terms">Your certificate doesn’t suggest any improvements.</p>'
      : `<p class="terms">An energy certificate would list improvements for your home, with costs and savings. You don’t have one here, so I can only tell you about your tariff${switching ? ', measured against the price cap' : ''}.</p>`}`;
}

/* ---------- The small print ---------- */

function drawMethod(use) {
  const h = state.home;
  const t = state.tariffs;
  const range = use?.range;
  $('#method').innerHTML = `<details><summary><h2>How I worked this out</h2>${icon.down}</summary><div class="method__text">
    ${use ? `<h3>Your usage</h3><p>${state.bill ? 'These are the numbers you typed in.' : use.usedEpc
      ? 'Half of this comes from the heat your certificate says the home needs, turned down because real homes use less than certificates predict. The other half is what similar homes in your region use.'
      : 'This is what similar homes in your region use, from government meter data.'} ${!state.bill && range ? `The middle half of homes like yours use ${num(range.electricity[0])} to ${num(range.electricity[1])} kWh of electricity and ${num(range.gas[0])} to ${num(range.gas[1])} kWh of gas, so yours could easily differ.` : ''}</p>
      ${state.people.ev ? `<p>For the car I’ve added ${num(use.parts.ev)} kWh a year${state.bill ? '' : `, which is about ${num(state.people.miles)} miles`}. I’ve assumed at least 90% of that is charged in the cheap hours.</p>` : ''}
      ${h.heating === 'heatpump' ? '<p>I’ve assumed your heat pump gives 2.8 units of heat for each unit of electricity, and runs evenly through the day.</p>' : ''}
      ${h.heating === 'other' ? '<p>Oil, LPG and solid fuel aren’t included. This is only your electricity.</p>' : ''}
      ${h.heating === 'communal' ? '<p>Shared heating is usually billed by your building, so this is only your electricity.</p>' : ''}` : ''}
    <h3>The prices</h3><p>These are the rates each supplier publishes for your area for ${longDate(t.at)}, about when a switch would go through. I’ve assumed they hold for a year. A variable tariff can go up or down in that time.</p>
    <p>Octopus, E.ON Next and EDF publish their prices openly, so I fetch those. ${toAdd().length ? `${joinWords(toAdd().map(s => s.short))} ${toAdd().length > 1 ? 'don’t' : 'doesn’t'} yet, so I need you to copy in their rates. From 18 February 2027 every supplier has to publish electricity prices in one shared format, and I plan to use that.` : 'British Gas and Fuse come from the shared format every electricity supplier now has to publish.'} OVO, ScottishPower and the rest aren’t here, so have a look at them too.</p>
    <h3>Octopus Agile</h3><p>I take every half-hourly price Agile charged in your area over the last 12 full months and apply it to the same yearly use. VAT is at today’s rate throughout, because it changed during the year. Everyday use is spread evenly over the year, and electric heating follows how cold each month usually is.${state.people.ev ? ' For the car, I’ve assumed at least 90% is charged in the cheapest four hours of each day.' : ''}${h.heating === 'storage' ? ' I’ve assumed your storage heaters charge between 12:30am and 7:30am.' : ''}</p>
    <h3>Your details</h3><p>I don’t store your postcode, address or answers. <a class="link" href="privacy.html">More on privacy</a>. To look things up, your postcode goes to postcodes.io and Octopus’s open data${h.fromEpc ? ', and to the government’s certificate register' : ''}.</p>
    <h3>Sources</h3><ul>
      <li>${outLink('https://www.gov.uk/government/collections/national-energy-efficiency-data-need-framework', 'Metered use by type of home, DESNZ')}</li>
      ${h.fromEpc ? `<li>${outLink('https://get-energy-performance-data.communities.gov.uk/', 'Energy Performance Certificates, MHCLG')}</li>` : ''}
      <li>${outLink('https://www.ofgem.gov.uk/energy-price-cap', 'The energy price cap, Ofgem')}</li></ul></div></details>`;
}

/* ---------- Everything you can change on the result ---------- */

$('#home-questions').addEventListener('change', e => {
  const { name, value } = e.target;
  if (name === 'adults') state.people.adults = Number(value);
  else if (name === 'smart') state.smart = value === 'yes';
  else return;
  update({ announce: true });
});
$('#best').addEventListener('click', e => {
  const id = e.target.closest('button')?.id;
  if (id === 'bill-edit') { state.editing = true; update(); $('#bill input').select(); }
  if (id === 'bill-cancel') { state.editing = false; update(); $('#bill-edit').focus(); }
  if (id === 'bill-clear') { state.bill = null; update({ announce: true }); $('#bill-edit').focus(); }
});
$('#best').addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id !== 'bill') return;
  const read = n => { const v = e.target.elements[n]; return v ? Number(v.value.replace(/[,\s]|kwh/gi, '')) : null; };
  const bill = { electricity: read('electricity'), gas: read('gas') };
  const bad = v => v != null && !(v >= 100 && v <= 100000);
  if (bad(bill.electricity) || bad(bill.gas)) {
    const error = e.target.querySelector('.error');
    error.textContent = 'These should be yearly amounts in kWh, between 100 and 100,000.';
    error.hidden = false;
    return e.target.elements[bad(bill.electricity) ? 'electricity' : 'gas'].focus();
  }
  state.bill = bill;
  state.editing = false;
  update({ announce: true });
  $('#bill-edit').focus();
});
$('#list').addEventListener('click', e => {
  if (e.target.id !== 'show-all') return;
  const next = document.querySelectorAll('#list tbody > tr:not(.r__more)').length - 1;
  state.showAll = true;
  update();
  document.querySelectorAll('#list tbody > tr:not(.r__more)')[next]?.querySelector('button')?.focus();
});
$('#agile').addEventListener('toggle', e => {
  const { id } = e.target.dataset;
  if (id) state.open[e.target.open ? 'add' : 'delete'](id);
}, true);
$('#strip').addEventListener('click', e => { const to = e.target.closest('[data-go]')?.dataset.go; if (to) panels.go(to); });
document.addEventListener('click', async e => {
  if (e.target.id === 'edit-home') {
    const h = state.home;
    drawQuestions(h.fromEpc ? `I filled these in from your ${h.date ? `${monthYear(h.date)} ` : ''}certificate. Change anything that’s out of date.` : 'Change anything that isn’t right.', h);
    show('questions');
  }
  if (e.target.id === 'change') { show('start'); $('#postcode').select(); }
  if (e.target.closest('#retry')) await toResult(state.home, { bill: state.bill });
});

/* ---------- Start ---------- */

// Without the certificate lookup there is no address list, so don't promise one.
if (!EPC_ENDPOINT) document.querySelectorAll('[data-epc]').forEach(el => { el.textContent = el.dataset.epc; });
const startLabel = $('#postcode-form .go').textContent.trim();

const panels = pager({ tabs: $('#tabs'), strip: $('#strip'), stage: $('#stage'), onChange: () => drawStage() });

streetBusy = lightStreet($('#street'));
document.querySelectorAll('[data-licence]').forEach(el => el.append($('#licence').content.cloneNode(true)));
history.replaceState({ view: 'start' }, '', location.pathname);

// A postcode typed on the homepage. It is read once, then deleted.
try {
  const sent = sessionStorage.getItem('checker-postcode');
  sessionStorage.removeItem('checker-postcode');
  if (sent) { $('#postcode').value = sent; $('#postcode-form').requestSubmit(); }
} catch { /* storage is blocked, so they can type it here */ }
