/* The page: which view is showing, what we know so far, and what to draw.
 * The sums live in usage.js, tariffs.js and grants.js. */
import { EPC_ENDPOINT } from './config.js';
import { house, lightStreet } from './houses.js';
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
  people: { adults: null, ev: false, miles: EV_MILES }, smartcharge: null, solar: false, smart: true, bill: null,
  you: { tenure: null, benefits: null, lowIncome: null, pension: null },
  open: new Set(), showAll: false, editing: false, quotes: {}, quoting: null,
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
  const [table, tariffs] = await Promise.allSettled([loadUsageTable(state.place.region), tariffsFor(home.heating === 'storage')]);
  state.table = table.value || null;
  state.tariffs = tariffs.value || { offers: [], cap: null, missing: ['Octopus Energy', 'E.ON Next', 'EDF'], at: new Date() };
  drawResult();
  show('result');
}

const usage = () => {
  if (!state.table) return null;
  const base = estimateUsage(state.table, state.home, state.people);
  return base && state.bill ? withBill(base, state.bill) : base;
};

function drawResult() {
  const h = state.home;
  $('#where').innerHTML = `${esc(state.address || state.place.postcode).replace(state.place.postcode, state.place.postcode.replace(' ', '&nbsp;'))} <button type="button" class="textlink" id="change">Change</button>`;
  $('#home').innerHTML = `
    <div class="home__top">${house(h.type, true)}</div>
    <h2>Your home</h2>
    ${homeFacts(h)}
    <p class="home__edit"><button type="button" class="textlink" id="edit-home">${h.fromEpc ? 'Something changed? Edit these' : 'Edit these'}</button></p>
    <form id="home-questions">
      ${choices('adults', 'Adults at home', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5+']], { cls: 'ask--seg', value: state.people.adults })}
      ${choices('smart', 'Smart meter, or happy to get one', [['yes', 'Yes'], ['no', 'No']], { cls: 'ask--seg', value: state.smart ? 'yes' : 'no' })}
    </form>`;
  drawSetup();
  $('#grant-questions').innerHTML = [
    choices('tenure', 'Do you own or rent?', [['own', 'Own'], ['rent', 'Rent privately'], ['social', 'Social housing']], { cls: 'ask--seg', value: state.you.tenure }),
    choices('benefits', 'Does anyone at home get means-tested benefits?', [['yes', 'Yes'], ['no', 'No']], { cls: 'ask--seg', hint: 'Such as Universal Credit, Pension Credit or Housing Benefit.' }),
    choices('lowIncome', 'Is your household income £36,000 a year or less?', [['yes', 'Yes'], ['no', 'No']], { cls: 'ask--seg' }),
    choices('pension', 'Was anyone at home born on or before 27 June 1960?', [['yes', 'Yes'], ['no', 'No']], { cls: 'ask--seg' }),
  ].join('');
  $('#result-licence').hidden = !h.fromEpc;
  update();
  drawQuotes();
  drawGrants();
  drawUpgrades();
}

/* ---------- What's at home: a heat pump, a car, solar ---------- */

function drawSetup() {
  const h = state.home;
  const tick = (name, label, on) => `<label class="pick"><input type="checkbox" name="${name}"${on ? ' checked' : ''} /><span>${icon.tick}${label}</span></label>`;
  $('#setup').innerHTML = `
    <fieldset class="ask setup__have"><legend>Got any of these?</legend>
      <p class="hint">${setupHint(h)}</p>
      <div class="ask__options">${tick('heatpump', 'Heat pump', h.heating === 'heatpump')}${tick('ev', 'Electric car charged at home', state.people.ev)}${tick('solar', 'Solar panels and a battery', state.solar)}</div>
    </fieldset>
    <div class="setup__car" id="car"${state.people.ev ? '' : ' hidden'}>
      ${choices('miles', 'Miles a year', [[4000, '4,000'], [7000, '7,000'], [10000, '10,000'], [15000, '15,000']], { cls: 'ask--seg', hint: 'Pick the closest. Only count what you charge at home.', value: state.people.miles })}
      ${choices('smartcharge', 'Can your supplier control the charging?', [['yes', 'Yes'], ['maybe', 'Not sure'], ['no', 'No']], { cls: 'ask--seg', hint: 'Some of the cheapest tariffs only work with certain cars and chargers.', value: state.smartcharge == null ? 'maybe' : state.smartcharge ? 'yes' : 'no' })}
    </div>`;
}
const setupHint = h => (!h.fromEpc ? 'They change which tariffs suit you.'
  : h.was ? 'I’ve swapped the heating on your certificate for a heat pump.'
  : h.heating === 'heatpump' ? 'Your certificate says you have a heat pump. It can’t tell me about a car.'
  : 'Your certificate doesn’t mention a heat pump, so tick it if you’ve had one put in since.');

$('#setup').addEventListener('submit', e => e.preventDefault());
$('#setup').addEventListener('change', async e => {
  const { name, value, checked } = e.target;
  if (name === 'heatpump') return setHeatPump(checked);
  if (name === 'ev') { state.people.ev = checked; $('#car').hidden = !checked; drawGrants(); }
  if (name === 'miles') state.people.miles = Number(value);
  if (name === 'smartcharge') state.smartcharge = value === 'maybe' ? null : value === 'yes';
  if (name === 'solar') state.solar = checked;
  update({ announce: true });
});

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

function homeFacts(h) {
  const expired = epcExpired(h);
  const rows = [
    ['Type', TYPE_NAMES[h.type]],
    h.age && ['Built', AGE_NAMES[h.age]],
    h.area ? ['Floor area', `${num(h.area)} m²`] : h.beds && ['Bedrooms', h.beds >= 5 ? '5 or more' : h.beds],
    ['Heating', HEATING_NAMES[h.heating]],
    h.band && ['EPC', `<span class="band band--${esc(h.band)}">${esc(h.band)}</span>${h.date ? `<span class="band__date">${expired ? 'ran out' : 'from'} ${monthYear(expired ? plusTen(h.date) : h.date)}</span>` : ''}`],
  ].filter(Boolean);
  return `<dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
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
  drawFit(ranked, use);
  drawList(ranked, use);
  drawAgile(ranked, use);
  drawMethod(use);
  if (announce && !state.quoting) drawQuotes();
  if (announce && ranked?.best) $('#live').textContent = `Updated. ${fullName(ranked.best)} looks cheapest at ${gbp(ranked.best.cost.total)} a year.`;
}

const fullName = o => (o.name.includes(o.supplier.split(' ')[0]) ? o.name : `${o.name} from ${o.supplier}`);
const lasts = o => (o.variable ? 'Price can change' : o.follows ? 'Moves with the price cap' : o.standard ? 'Can change every three months' : o.until ? `Fixed until ${o.until}` : o.term ? `Fixed for ${o.term} months` : 'No fixed end date');
const exitText = (o, gas) => (o.exitFee == null ? (o.variable || o.standard ? 'Check whether there’s an exit fee' : 'Check what it costs to leave early') : o.exitFee ? `£${o.exitFee}${gas ? ' per fuel' : ''} to leave early` : 'No exit fee');

function drawAnswer(r, use) {
  if (!r?.best) {
    $('#answer').textContent = 'I can’t get prices right now';
    $('#best').innerHTML = `<div class="panel"><p>None of the suppliers’ price feeds are answering. It’s usually brief.</p><button class="go" type="button" id="retry"><span>Try again</span></button></div>`;
    return;
  }
  const { best, saving } = r;
  const gas = use.gas > 0;
  const worth = saving >= 20 && !best.standard;
  $('#answer').textContent = worth ? `${fullName(best)} looks best for you` : 'Nothing beats the price cap for you right now';
  const max = Math.max(best.cost.total, r.cap?.total || 0);
  const bar = (label, cost, cls = '') => `
    <div class="bar ${cls}"><span class="bar__label">${label}</span><span class="bar__sum">${gbp(cost.total)}</span>
      <span class="bar__track"><i class="elec" style="width:${(cost.electricity / max) * 100}%"></i>${gas ? `<i class="gas" style="width:${(cost.gas / max) * 100}%"></i>` : ''}</span></div>`;
  $('#best').innerHTML = `
    <div class="panel best">
      <div class="best__price">
        <p class="best__month"><span>${gbp(best.cost.total / 12)}</span> a month</p>
        <p class="best__year">${gbp(best.cost.total)} a year${worth ? `. That’s <strong>${gbp(saving)} less</strong> than the price cap.` : '.'}</p>
      </div>
      <div class="bars">
        ${bar(esc(best.name), best.cost)}
        ${r.cap ? bar('Price cap', r.cap, 'bar--cap') : ''}
        <p class="key"><span><i class="elec"></i>Electricity ${gbp(best.cost.electricity)}</span>${gas ? `<span><i class="gas"></i>Gas ${gbp(best.cost.gas)}</span>` : ''}</p>
      </div>
      <div id="usage"></div>
      ${best.url ? `<div class="best__go">${outLink(best.url, `See it at ${esc(best.supplier)}`, 'go')}</div>` : ''}
      ${checkedLine(r)}
      <div class="best__detail">
        <p class="why">${why(best, r, use)}</p>
        ${best.electricity.slots ? dayStrip(best) : ''}
        ${rates(best, gas)}
        <p class="terms">${best.quote ? '' : 'Get a quote before you switch, as they’ll ask for your real usage. '}If you’re already on a fix, check what it costs to leave.</p>
      </div>
    </div>`;
}

/* Say which suppliers were compared, for as long as British Gas or Fuse is missing. */
function checkedLine(r) {
  const absent = toAdd().filter(s => !state.quotes[s.id]).map(s => s.short);
  if (!absent.length) return '';
  const checked = [...new Set(r.all.map(o => o.supplier.replace(/^(Octopus|Fuse) Energy$/, '$1')))];
  return `<p class="terms checked">I compared ${esc(joinWords(checked))}. <button class="textlink" type="button" id="to-quotes">Add ${joinWords(absent)}</button></p>`;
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
  el.innerHTML = `<p class="usage">${state.bill ? `Based on your bill: ${amount}.` : `I think you use about ${amount}.`}
    <button class="textlink" type="button" id="bill-edit">${state.bill ? 'Edit' : 'Use my bill instead'}</button>${state.bill ? ' <button class="textlink" type="button" id="bill-clear">Go back to your estimate</button>' : ''}</p>`;
}

const capGap = (o, r) => {
  const d = Math.round(r.cap.total - o.cost.total);
  return Math.abs(d) < 1 ? 'Same as the cap' : d > 0 ? `${gbp(d)} under the cap` : `${gbp(-d)} over the cap`;
};
const tariffRow = (o, r, gas, tag = '') => `
      <details class="row"${state.open.has(o.id) ? ' open' : ''} data-id="${esc(o.id)}"><summary><span class="row__name"><strong>${esc(o.name)}</strong><small>${o.quote ? 'Your quote' : esc(o.supplier)}${tag ? ` · ${tag}` : ''} · ${lasts(o)}</small></span><span class="row__cost"><strong>${gbp(o.cost.total)}</strong><small>${r.cap ? capGap(o, r) : 'a year'}</small></span>${icon.down}</summary>
        <div class="row__more">${o.electricity.slots ? dayStrip(o) : ''}${rates(o, gas)}${o.gasName && gas ? `<p class="terms">Electricity only. Gas is priced on ${esc(o.gasName)}.</p>` : ''}${o.note ? `<p class="terms">${esc(o.note)}</p>` : ''}${o.url ? outLink(o.url, `See it at ${esc(o.supplier)}`) : ''}</div></details>`;

/* Tariffs made for a car, a heat pump or solar whose prices I can't read. I read
 * each supplier's page on 28 December 2026. ScottishPower's came from a search,
 * as its site turns scripts away. No prices here, because they'd go stale. */
const UNPRICED = [
  { for: 'ev', name: 'British Gas EV Power', what: 'Cheap from midnight to 5am, with any car', url: 'https://www.britishgas.co.uk/energy/ev-tariff.html' },
  { for: 'ev', name: 'OVO Charge Anytime', what: 'An add-on that makes your car’s smart charging cheaper, day or night', url: 'https://www.ovoenergy.com/electric-cars/charge-anytime' },
  { for: 'ev', name: 'ScottishPower EV Saver', what: 'Cheap from midnight to 5am', url: 'https://www.scottishpower.co.uk/electric-vehicle/tou-tariff' },
  { for: 'heatpump', name: 'British Gas Heat Power', what: 'Half price from midnight to 7am and 1pm to 4pm', url: 'https://www.britishgas.co.uk/energy/heat-pump-tariff.html' },
  { for: 'heatpump', name: 'ScottishPower Heat Pump Saver', what: 'Cheap from 11am to 4pm', url: 'https://www.scottishpower.co.uk/heat-pump-tariff' },
  { for: 'solar', name: 'E.ON Next Optimise', what: 'Prices change every half hour, and its app runs your battery around them', url: 'https://www.eonnext.com/tariffs/next-optimise' },
  { for: 'solar', name: 'Octopus Flux', what: 'Cheap from 2am to 5am, and pays you most for what you send back from 4pm to 7pm', url: 'https://octopus.energy/smart/flux/' },
];
const unpricedRows = kinds => `<ul class="unpriced">${UNPRICED.filter(u => kinds.includes(u.for)).map(u => `<li><span class="row__name"><strong>${u.name}</strong><small>${u.what}</small></span>${outLink(u.url, `See it<span class="sr">: ${u.name}</span>`)}</li>`).join('')}</ul>`;

function drawFit(r, use) {
  const el = $('#fit');
  const heatpump = state.home.heating === 'heatpump', { ev } = state.people;
  const kinds = [heatpump && 'heatpump', ev && 'ev'].filter(Boolean);
  el.hidden = !r?.best || !(kinds.length || state.solar);
  if (el.hidden) { el.innerHTML = ''; return; }
  const names = joinWords([heatpump && 'heat pump', ev && 'electric car'].filter(Boolean));
  if (!state.smart) {
    el.innerHTML = `<h2 id="fit-h">Made for your ${names || 'solar panels'}</h2><p>These all need a smart meter. If you’d have one, change your answer under “Your home” and I’ll show them.</p>`;
    return;
  }
  const rows = r.all.filter(o => o !== r.best && isSuited(o));
  const tag = o => (kinds.length < 2 ? '' : o.needs.includes('ev') ? 'For electric cars' : 'For heat pumps');
  const car = kinds.length ? `<h2 id="fit-h">Made for your ${names}</h2>
    ${rows.length ? `<div class="rows">${rows.map(o => tariffRow(o, r, use.gas > 0, tag(o))).join('')}</div>` : ''}
    <h3>Worth a quote too</h3><p>I can’t read these prices, so they’re not in my sums.</p>${unpricedRows(kinds)}` : '';
  const sun = state.solar ? `<div class="fit__solar"><${kinds.length ? 'h3' : 'h2 id="fit-h"'}>With solar panels and a battery</${kinds.length ? 'h3' : 'h2'}>
    <p>My sums assume you buy everything from the grid, so your real bill should be lower. How much lower depends on your roof and your battery, and I can’t work that out here. These two are built for it.</p>${unpricedRows(['solar'])}</div>` : '';
  el.innerHTML = car + sun;
}

const VISIBLE = 5;
function drawList(r, use) {
  if (!r?.best) { $('#list').innerHTML = ''; return; }
  const gas = use.gas > 0;
  const others = r.all.filter(o => o !== r.best && !isSuited(o));
  const benchmark = state.tariffs.cap;
  const rows = others.filter(o => !o.standard);
  const capRow = r.cap && { cap: true, cost: r.cap };
  if (capRow && !r.best.standard) { const at = rows.findIndex(o => o.cost.total > r.cap.total); rows.splice(at < 0 ? rows.length : at, 0, capRow); }
  const visible = state.showAll ? rows : rows.slice(0, VISIBLE);
  if (!state.showAll && capRow && rows.includes(capRow) && !visible.includes(capRow)) visible[visible.length - 1] = capRow;
  $('#list').innerHTML = `
    <h2 id="list-h">Other tariffs</h2>
    <div class="rows">${visible.map(o => (o.cap ? `
      <div class="row row--cap"><span class="row__name"><strong>Price cap</strong><small>What you’ll pay if you’ve never switched, or a fix has run out</small></span><span class="row__cost"><strong>${gbp(o.cost.total)}</strong><small>a year</small></span></div>` : tariffRow(o, r, gas))).join('')}</div>
    ${rows.length > visible.length ? `<button class="more" type="button" id="show-all">Show all ${rows.filter(o => !o.cap).length}</button>` : ''}
    <p class="aside">${missingText()}Octopus Agile and Tracker aren’t in this list because their prices keep changing. I’ve looked at <a href="#agile" data-jump>Agile over the last year</a> separately.</p>`;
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
  el.hidden = !r?.best;
  if (el.hidden) { el.innerHTML = ''; return; }
  const head = '<h2 id="agile-h">What about Octopus Agile?</h2>';
  if (!state.smart) { el.innerHTML = `${head}<p>You’d need a smart meter. Agile charges a different price every half hour, and an older meter can’t record that.</p>`; return; }

  const known = agilePrices.get(state.place.zone);
  const { data, failed } = known || (agileNear ? getAgile() : {});
  const intro = '<p>Agile’s price changes every half hour, so I can’t rank it with the others. What I can do is look back and work out what it would have cost your home.</p>';
  if (failed) { el.innerHTML = `${head}${intro}<p>I couldn’t get last year’s prices from Octopus just now. <button class="textlink" type="button" id="agile-retry">Try again</button></p>`; return; }
  if (!data) { el.innerHTML = `${head}${intro}<p class="agile__wait">Adding up a year of prices…</p>`; return; }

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

  el.innerHTML = `${head}${intro}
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
  $('#quotes').innerHTML = `
    <h2 id="quotes-h">${left.length ? `Add ${joinWords(left.map(s => s.short))}` : absent.length ? 'Your quotes' : 'Got another quote?'}</h2>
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

function drawGrants() {
  const h = state.home;
  const { open, ruledOut } = findGrants({ country: state.place.country, heating: h.heating, band: h.band, type: h.type, epcExpired: epcExpired(h) }, { ...state.you, ev: state.people.ev });
  $('#grant-list').innerHTML = `
    <ul class="schemes">${open.map(g => `
      <li class="scheme"><div class="scheme__head"><h3>${g.name}</h3><p class="scheme__amount">${g.amount}</p></div>
        <p class="scheme__status scheme__status--${g.status}">${g.status === 'likely' ? icon.tick : '<i></i>'}<span><strong>${g.status === 'likely' ? 'Looks likely' : 'Worth checking'}.</strong> ${g.why}.</span></p>
        <p>${g.what}</p>
        <p class="scheme__links">${outLink(g.url, `Check ${g.name}`)}${g.phone ? `<span>or call <a href="tel:${g.phone.replace(/\s/g, '')}">${g.phone}</a></span>` : ''}</p></li>`).join('')}</ul>
    ${ruledOut.length ? `<details class="ruled"><summary>${ruledOut.length} that ${ruledOut.length === 1 ? 'doesn’t' : 'don’t'} fit${icon.down}</summary><ul>${ruledOut.map(g => `<li><strong>${g.name}.</strong> ${g.why}.</li>`).join('')}</ul></details>` : ''}
    <p class="aside">I last checked these rules on ${longDate(CHECKED)}. Only the scheme itself can say yes.</p>`;
}

function drawUpgrades() {
  const h = state.home;
  const list = (h.improvements || []).filter(i => h.heating !== 'heatpump' || !/heat pump/i.test(i.name));
  $('#upgrades').hidden = !list.length;
  if (!list.length) return;
  const better = h.potentialBand && h.potentialBand !== h.band;
  $('#upgrades').innerHTML = `<div><h2 id="upgrades-h">What your certificate suggests</h2>
    <p>${better ? `Doing all of these could take your home from band ${esc(h.band)} to ${esc(h.potentialBand)}. ` : ''}Costs are the assessor’s guide from ${h.date ? new Date(h.date).getFullYear() : 'the time'}, so expect to pay more now.</p></div>
    <ul>${list.map(i => `<li><span>${esc(i.name)}</span>${i.cost ? `<span>${esc(i.cost)}</span>` : ''}</li>`).join('')}</ul>`;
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

$('#home').addEventListener('change', e => {
  const { name, value } = e.target;
  if (name === 'adults') state.people.adults = Number(value);
  else if (name === 'smart') state.smart = value === 'yes';
  else return;
  update({ announce: true });
});
$('#best').addEventListener('click', e => {
  const id = e.target.closest('button')?.id;
  if (id === 'to-quotes') { $('#quotes').scrollIntoView({ block: 'start' }); $('#quotes [data-quote]')?.focus({ preventScroll: true }); }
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
$('#grant-questions').addEventListener('change', e => {
  const { name, value } = e.target;
  state.you[name] = name === 'tenure' ? value : value === 'yes';
  drawGrants();
});
$('#list').addEventListener('click', e => {
  if (e.target.closest('[data-jump]')) { e.preventDefault(); $('#agile').scrollIntoView({ block: 'start' }); return; } // the address bar holds the view
  if (e.target.id !== 'show-all') return;
  const next = document.querySelectorAll('#list .row').length;
  state.showAll = true;
  update();
  const row = document.querySelectorAll('#list .row')[next - 1];
  (row?.querySelector('summary') || row)?.focus?.();
});
for (const part of ['#fit', '#list', '#agile']) {
  $(part).addEventListener('toggle', e => {
    const { id } = e.target.dataset;
    if (id) state.open[e.target.open ? 'add' : 'delete'](id);
  }, true);
}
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

streetBusy = lightStreet($('#street'));
document.querySelectorAll('[data-licence]').forEach(el => el.append($('#licence').content.cloneNode(true)));
history.replaceState({ view: 'start' }, '', location.pathname);
