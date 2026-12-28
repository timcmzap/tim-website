/* Live tariffs, and what each would cost a home for a year.
 *
 * Octopus, E.ON Next and EDF all run on the same billing platform (Kraken), and
 * each publishes its tariffs through an open price feed that a web page can read.
 * Those prices are fetched when they are needed.
 *
 * British Gas and Fuse have no such feed. They come in two other ways: from the
 * official supplier feed once they join it (readOfficial), and from a quote the
 * reader types in (quoteOffer).
 *
 * Two traps in the feeds, both covered by tests:
 *   - The headline price on many E.ON Next and EDF tariffs is the dearer one for
 *     people who do not pay by Direct Debit. The Direct Debit price has to be
 *     fetched separately (see directDebit).
 *   - Prices are "as of now" unless you ask for a date. Around a price cap change
 *     that would compare old variable prices with new fixes, so we ask for the
 *     prices a week from now, about when a switch would go through. */

const MONTHS = { jan: 'January', feb: 'February', mar: 'March', apr: 'April', may: 'May', jun: 'June', jul: 'July', aug: 'August', sep: 'September', oct: 'October', nov: 'November', dec: 'December' };

/* Only tariffs a new customer can pick from each supplier's own site. The feeds
 * also carry test products, staff deals and offers for existing customers.
 *   shape: flat (one price all day), tou (changes through the day), ev (cheap
 *          whenever the car smart-charges, plus a cheap night rate)
 *   needs: what a home must have to get it. smartcharge means a car or charger the
 *          supplier can connect to and control
 *   tracks: the standard tariff its price moves with (see followStandard)
 *   not:   a kind of heating the supplier rules out. E.ON Next warns that its
 *          smart tariffs can cut the power to storage heaters
 *   note:  a catch worth saying on the page */
export const SUPPLIERS = [
  {
    id: 'octopus',
    name: 'Octopus Energy',
    api: 'https://api.octopus.energy/v1',
    url: 'https://octopus.energy/tariffs/',
    families: [
      { match: /^OE-FIX-12M-/, shape: 'flat' },
      { match: /^OE-FIX-18M-/, shape: 'flat' },
      { match: /^OE-FIX-24M-/, shape: 'flat' },
      { match: /^VAR-\d/, shape: 'flat', standard: true },
      { match: /^GO-FIX-12M-/, shape: 'tou', needs: ['ev', 'smart'], url: 'https://octopus.energy/smart/go/' },
      { match: /^IOG-\w+-VAR-/, only: p => p.display_name === 'Intelligent Octopus Go', shape: 'ev', needs: ['ev', 'smart', 'smartcharge'], night: ['23:30', '05:30'], note: 'It only works with some cars and chargers. Octopus checks yours when you sign up.', url: 'https://octopus.energy/smart/intelligent-octopus-go/' },
      { match: /^IOG-\w+-VAR-/, only: p => p.display_name === 'Intelligent Octopus Go Max', shape: 'ev', needs: ['ev', 'smart', 'smartcharge'], night: ['23:30', '05:30'], note: 'It only works with some cars and chargers. Octopus checks yours when you sign up.', url: 'https://octopus.energy/smart/intelligent-octopus-go/' },
      { match: /^IOG-\w+-FIX-12M-/, only: p => p.display_name === 'Intelligent Octopus Go 12M Fixed', shape: 'ev', needs: ['ev', 'smart', 'smartcharge'], night: ['23:30', '05:30'], note: 'It only works with some cars and chargers. Octopus checks yours when you sign up.', url: 'https://octopus.energy/smart/intelligent-octopus-go/' },
      { match: /^COSY-FIX-12M-/, shape: 'tou', needs: ['heatpump', 'smart'], url: 'https://octopus.energy/smart/cosy-octopus/' },
    ],
  },
  {
    id: 'eon',
    name: 'E.ON Next',
    api: 'https://api.eonnext-kraken.energy/v1',
    url: 'https://www.eonnext.com/tariffs',
    families: [
      { match: /^NEXT_FIXED_12M_V/, shape: 'flat' },
      { match: /^NEXT_FIXED_24M_V/, shape: 'flat' },
      { match: /^NEXT_PLEDGE_TRACKER_12M_V/, shape: 'flat', follows: true },
      { match: /^NEXT_FLEX$/, shape: 'flat', standard: true, benchmark: true },
      { match: /^NEXT_SMART_SAVER_FIXED_12M_V/, gas: /^NEXT_SMART_SAVER_FIXED_12M_GAS_V/, shape: 'tou', needs: ['smart'], not: ['storage'] },
      { match: /^NEXT_DRIVE_SMART_V/, gas: /^NEXT_DRIVE_SMART_GAS_V/, shape: 'tou', needs: ['ev', 'smart', 'smartcharge'], not: ['storage'], note: 'Check your car or charger is on E.ON Next’s list before you switch.' },
      { match: /^NEXT_DRIVE_FIXED_V/, gas: /^NEXT_DRIVE_FIXED_GAS_V/, shape: 'tou', needs: ['ev', 'smart'], not: ['storage'] },
      { match: /^NEXT_PUMPED_FIXED_12M_V/, gas: /^NEXT_PUMPED_FIXED_12M_GAS_V/, shape: 'tou', needs: ['heatpump', 'smart'], url: 'https://www.eonnext.com/tariffs/next-pumped' },
    ],
  },
  {
    id: 'edf',
    name: 'EDF',
    api: 'https://api.edfgb-kraken.energy/v1',
    url: 'https://www.edfenergy.com/gas-and-electricity',
    families: [
      { match: /^EDF_SIMPLY_FIXED_(?!2YR)\w+?\d{4}(_V\d+)?$/, each: true, shape: 'flat' },
      { match: /^EDF_SIMPLY_FIXED_2YR_\w+?\d{4}(_V\d+)?$/, shape: 'flat' },
      { match: /^EDF_SIMPLY_TRACKER_\w+?\d{4}(_V\d+)?$/, shape: 'flat', follows: true },
      { match: /^EDF_STANDARD_VARIABLE$/, shape: 'flat', standard: true, benchmark: true },
      { match: /^EDF_EV_FIX_GOELEC_\d+M_V\d+_HH$/, shape: 'tou', needs: ['ev', 'smart'], url: 'https://www.edfenergy.com/electric-cars/ev-tariffs' },
      { match: /^EDF_HEAT_PUMP_TRACKER_36M_HH$/, shape: 'tou', needs: ['heatpump', 'smart'], follows: true, tracks: 'EDF_STANDARD_VARIABLE', note: 'If you’re new to EDF, you join on their variable tariff first and then move to this one.', url: 'https://www.edfenergy.com/heating/electric/air-source-heat-pump/tariffs/heat-pump-tracker' },
    ],
  },
];

/* ---------- Reading the feeds ---------- */

export async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout?.(15000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

export async function listProducts(api) {
  const first = await getJson(`${api}/products/?page_size=100`);
  const pages = Math.ceil(first.count / 100);
  const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => getJson(`${api}/products/?page_size=100&page=${i + 2}`)));
  return [first, ...rest].flatMap(p => p.results);
}

export function pickProducts(products, families, now = new Date()) {
  const live = products.filter(p => p.direction !== 'EXPORT' && !p.is_business && !p.is_prepay
    && !/TEST/i.test(p.code) && new Date(p.available_from) <= now && (!p.available_to || new Date(p.available_to) > now));
  const newest = list => [...list].sort((a, b) => b.available_from.localeCompare(a.available_from) || b.code.localeCompare(a.code, 'en', { numeric: true }))[0];
  const picked = [];
  for (const f of families) {
    const matches = live.filter(p => f.match.test(p.code) && (!f.only || f.only(p)));
    const groups = new Map();
    for (const p of matches) {
      const key = f.each ? p.code.replace(/_V\d+$/, '') : 'one';
      groups.set(key, [...(groups.get(key) || []), p]);
    }
    for (const group of groups.values()) {
      const product = newest(group);
      const gasProduct = f.gas ? newest(live.filter(p => f.gas.test(p.code))) : null;
      picked.push({ family: f, product, gasProduct });
    }
  }
  return picked;
}

/* "Next Fixed 12m v174" -> "Next Fixed 12m"; "Simply Fixed Jan28v2" -> "Simply Fixed January 2028" */
export function cleanName(name) {
  return name
    .replace(/\s*v\d+(\.\d+)?$/i, '')
    .replace(/\s+\dYr\b/i, '')
    .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(\d\d)$/i, (_, m, y) => `${MONTHS[m.toLowerCase()]} 20${y}`)
    .trim();
}

const pence = v => (v == null ? null : Number(v));

/* The Direct Debit value from a list of rates that may differ by payment method. */
export function directDebit(results, at) {
  const t = new Date(at).getTime();
  const current = results.filter(r => new Date(r.valid_from) <= t && (!r.valid_to || new Date(r.valid_to) > t));
  const hit = current.find(r => r.payment_method === 'DIRECT_DEBIT') || current.find(r => r.payment_method == null);
  return hit ? pence(hit.value_inc_vat) : null;
}

async function rateFrom(tariff, rel, at) {
  const link = tariff.links.find(l => l.rel === rel);
  if (!link) return null;
  const to = new Date(new Date(at).getTime() + 3600e3).toISOString();
  const { results } = await getJson(`${link.href}?period_from=${new Date(at).toISOString()}&period_to=${to}`);
  return directDebit(results, at);
}

/* One fuel on one register: { standing, rate } or { standing, day, night }, in pence. */
async function readTariff(byPayment, at, two = false) {
  if (!byPayment) return null;
  const dd = byPayment.direct_debit_monthly;
  const fields = two ? ['day_unit_rate', 'night_unit_rate'] : ['standard_unit_rate'];
  const rels = two ? ['day_unit_rates', 'night_unit_rates'] : ['standard_unit_rates'];
  let standing, rates;
  if (dd && fields.every(f => dd[`${f}_inc_vat`] != null)) {
    standing = pence(dd.standing_charge_inc_vat);
    rates = fields.map(f => pence(dd[`${f}_inc_vat`]));
  } else {
    const t = dd || byPayment.varying;
    if (!t) return null;
    [standing, ...rates] = await Promise.all([rateFrom(t, 'standing_charges', at), ...rels.map(r => rateFrom(t, r, at))]);
  }
  if (standing == null || rates.some(r => r == null)) return null;
  return two ? { standing, day: rates[0], night: rates[1] } : { standing, rate: rates[0] };
}

const londonSlot = (() => {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return date => { const [h, m] = f.format(date).split(':').map(Number); return h * 2 + (m >= 30 ? 1 : 0); };
})();

/* Rates with start and end times -> 48 half-hour prices, midnight to midnight UK time. */
export function toSlots(results, dayStart) {
  const slots = new Array(48).fill(null);
  for (let i = 0; i < 48; i++) {
    const t = new Date(dayStart.getTime() + i * 1800e3);
    const r = results.find(x => new Date(x.valid_from) <= t && (!x.valid_to || new Date(x.valid_to) > t));
    if (r) slots[londonSlot(t)] = pence(r.value_inc_vat);
  }
  return slots.includes(null) ? null : slots;
}

export function nightSlots(day, night, [from, to]) {
  const idx = s => { const [h, m] = s.split(':').map(Number); return h * 2 + (m ? 1 : 0); };
  const a = idx(from), b = idx(to);
  return Array.from({ length: 48 }, (_, i) => ((a < b ? i >= a && i < b : i >= a || i < b) ? night : day));
}

/* What the feeds are adding for VAT: 1 while home energy is zero-rated, else 1.05. */
function vatIn(d, region) {
  const t = d.single_register_electricity_tariffs?.[region];
  const { standing_charge_inc_vat: inc, standing_charge_exc_vat: exc } = t?.direct_debit_monthly || t?.varying || {};
  return inc > 0 && exc > 0 ? Math.round((inc / exc) * 1000) / 1000 : null;
}

const money = p => (p ? p / 100 : 0);

async function readOffer(supplier, { family, product, gasProduct }, region, at, { twoRate }) {
  const detail = code => getJson(`${supplier.api}/products/${code}/?tariffs_active_at=${at}`);
  const [d, g] = await Promise.all([detail(product.code), gasProduct ? detail(gasProduct.code) : null]);
  const offer = {
    id: product.code,
    supplier: supplier.name,
    supplierId: supplier.id,
    name: cleanName(product.display_name),
    shape: family.shape,
    needs: family.needs || [],
    not: family.not || [],
    note: family.note || null,
    standard: Boolean(family.standard),
    benchmark: Boolean(family.benchmark),
    follows: Boolean(family.follows),
    tracks: family.tracks || null,
    fixed: !family.standard && !family.follows && !product.is_variable,
    term: product.term || termFrom(product),
    until: untilFrom(product),
    url: family.url || supplier.url,
    vat: vatIn(d, region),
  };

  if (family.shape === 'flat') {
    const two = twoRate && d.dual_register_electricity_tariffs?.[region];
    offer.electricity = await readTariff(two || d.single_register_electricity_tariffs?.[region], at, Boolean(two));
    if (two && offer.electricity) offer.electricity.slots = nightSlots(offer.electricity.day, offer.electricity.night, ['00:30', '07:30']);
  } else if (family.shape === 'ev') {
    const t = d.four_rate_ev_electricity_tariffs?.[region]?.direct_debit_monthly;
    if (t) {
      const day = pence(t.day_unit_rate_inc_vat), night = pence(t.night_unit_rate_inc_vat);
      offer.electricity = { standing: pence(t.standing_charge_inc_vat), slots: nightSlots(day, night, family.night) };
    }
  } else {
    const t = d.single_register_electricity_tariffs?.[region]?.direct_debit_monthly;
    if (t) {
      // Daily shapes are published a day or two ahead, so read today's.
      const start = new Date(); start.setUTCHours(0, 0, 0, 0);
      const end = new Date(start.getTime() + 864e5);
      const { results } = await getJson(`${t.links.find(l => l.rel === 'standard_unit_rates').href}?period_from=${start.toISOString()}&period_to=${end.toISOString()}`);
      const slots = toSlots(results, start);
      if (slots) offer.electricity = { standing: pence(t.standing_charge_inc_vat), slots };
    }
  }
  if (!offer.electricity) return null;

  offer.gas = await readTariff((g || d).single_register_gas_tariffs?.[region], at);
  const exit = d.single_register_electricity_tariffs?.[region] || d.four_rate_ev_electricity_tariffs?.[region] || {};
  const anyPayment = exit.direct_debit_monthly || exit.varying || {};
  offer.exitFee = money(anyPayment.exit_fees_inc_vat);
  return offer;
}

function untilFrom(p) {
  const m = cleanName(p.display_name).match(/(January|February|March|April|May|June|July|August|September|October|November|December) (20\d\d)$/);
  return m ? `${m[1]} ${m[2]}` : null;
}
function termFrom(p) {
  const m = p.display_name.match(/\b(\d+)\s?m\b/i);
  return m ? Number(m[1]) : null;
}

/* Octopus and EDF sell their electric car and heat pump tariffs for electricity
 * only, and let you put gas on any of their other tariffs. Use the cheapest. */
export function pairGas(offers) {
  const yearly = g => g.rate * 10000 + g.standing * 365;
  const [cheapest] = offers.filter(o => o.gas && o.shape === 'flat').sort((a, b) => yearly(a.gas) - yearly(b.gas));
  for (const o of offers) if (!o.gas && cheapest) { o.gas = cheapest.gas; o.gasName = cheapest.name; }
}

/* EDF's heat pump tariff is its standard price with 10p off at set hours. The
 * feed only gives those hours at today's price, so around a price cap change it
 * would look too cheap. Keep the hours and the discount, and put them on the
 * standard price everything else is compared at. */
export function followStandard(offers) {
  return offers.filter(o => {
    if (!o.tracks) return true;
    const rate = offers.find(s => s.id === o.tracks)?.electricity.rate;
    if (rate == null) return false;
    const full = Math.max(...o.electricity.slots);
    o.electricity = { ...o.electricity, slots: o.electricity.slots.map(p => rate - (full - p)) };
    return true;
  });
}

/* Prices copied from the official supplier feed by tools/fetch-official-tariffs.mjs.
 * Anything over three days old is dropped, so a stalled copy can't mislead. */
export function readOfficial(file, vat, now = new Date()) {
  if (!vat) return [];
  const add = f => f && Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Array.isArray(v) ? v.map(p => p * vat) : v * vat]));
  return file.offers.filter(o => now - new Date(o.read) < 3 * 864e5).map(o => {
    const name = cleanName(o.name);
    const about = { display_name: o.name };
    return { ...o, name, not: [], note: null, benchmark: false, fixed: !o.standard && !o.follows, term: termFrom(about), until: untilFrom(about), exitFee: null, electricity: add(o.electricity), gas: add(o.gas) };
  });
}

async function officialOffers(region, vat, now) {
  try { return readOfficial(await getJson(new URL(`../data/official/${region.slice(1)}.json`, import.meta.url)), vat, now); } catch { return []; }
}

/* A quote someone typed in, in pence, as an offer to rank with the rest.
 * term: months it is fixed for, or 0 if it is variable. */
export function quoteOffer({ id, supplier, url = null, term, electricity, gas = null }) {
  const short = supplier.replace(/ Energy$/i, '');
  return {
    id: `quote-${id}`, supplierId: id, supplier, url, quote: true, name: `${short} ${term ? `${term}-month fix` : 'variable'}`,
    shape: 'flat', needs: [], not: [], note: null, standard: false, benchmark: false, follows: false, fixed: term > 0, variable: !term,
    term: term || null, until: null, exitFee: null, electricity, gas,
  };
}

/* Typed rates -> pence, or the reason they can't be right. */
const LIMITS = { electricityRate: [8, 80], electricityDay: [0, 150], gasRate: [2, 30], gasDay: [0, 100] };
export function checkRate(field, text) {
  const clean = String(text).trim().replace(/\s*p(ence)?(\s*(\/|per|a)\s*(kwh|day))?$/i, '').replace(',', '.');
  if (!clean) return { error: 'Fill in every rate.' };
  const value = /^£?\d*\.?\d+$/.test(clean) ? Number(clean.replace('£', '')) : NaN;
  const [low, high] = LIMITS[field];
  if (Number.isNaN(value)) return { error: 'Use numbers only, like 26.6.' };
  if (clean.startsWith('£') || (value > 0 && value < 1 && value * 100 >= low && value * 100 <= high)) return { error: `Type it in pence. £${clean.replace('£', '')} is ${Math.round(value * 1e5) / 1e3}.` };
  if (value < low || value > high) return { error: `That looks wrong. I’d expect ${low}p to ${high}p.` };
  return { value };
}

/* Everything on offer in a region ("_L"), and the price cap to compare it with. */
export async function loadTariffs(region, { twoRate = false, now = new Date() } = {}) {
  const at = new Date(now.getTime() + 7 * 864e5); at.setUTCHours(12, 0, 0, 0);
  const missing = [];
  const groups = await Promise.all(SUPPLIERS.map(async s => {
    try {
      const picked = pickProducts(await listProducts(s.api), s.families, now);
      const read = await Promise.allSettled(picked.map(p => readOffer(s, p, region, at.toISOString(), { twoRate })));
      const offers = followStandard(read.filter(r => r.status === 'fulfilled' && r.value).map(r => r.value));
      if (!offers.length) throw new Error('nothing readable');
      pairGas(offers);
      return offers;
    } catch {
      missing.push(s.name);
      return [];
    }
  }));
  const offers = groups.flat();
  if (!offers.length) throw new Error('no tariffs');
  offers.push(...await officialOffers(region, offers.find(o => o.vat)?.vat, now));

  // Standard variable tariffs charge the Ofgem cap. E.ON Next and EDF sit exactly on it.
  const cap = offers.find(o => o.benchmark) || offers.find(o => o.standard) || null;
  return { offers, cap, missing, at };
}

/* ---------- Costing ---------- */

/* When a gas-heated home without an electric car uses its electricity, by hour.
 * Read by eye off Figure 40 of the SERL Statistical Report vol. 2 (UCL, 2024). */
export const DAY_SHAPE = [.23, .21, .195, .185, .175, .17, .20, .27, .33, .35, .35, .345, .355, .355, .335, .335, .37, .46, .51, .49, .45, .41, .36, .28];
const SHAPE_TOTAL = DAY_SHAPE.reduce((a, b) => a + b, 0) * 2;

const CHARGED_CHEAP = 0.9; // share of car charging that lands in the cheap hours
const STORED_CHEAP = 0.85; // same, for storage heaters

/* Average pence per kWh for each kind of use. */
export function averageRates(electricity, shape) {
  if (!electricity.slots) return { base: electricity.rate, heat: electricity.rate, ev: electricity.rate, stored: electricity.rate };
  const { slots } = electricity;
  const low = Math.min(...slots);
  const high = Math.max(...slots);
  const base = slots.reduce((s, p, i) => s + p * DAY_SHAPE[Math.floor(i / 2)], 0) / SHAPE_TOTAL;
  return {
    base,
    heat: slots.reduce((a, b) => a + b, 0) / 48,
    ev: shape === 'ev' ? low : low * CHARGED_CHEAP + high * (1 - CHARGED_CHEAP),
    stored: low * STORED_CHEAP + high * (1 - STORED_CHEAP),
  };
}

/* Pounds a year, if these prices held for twelve months. */
export function costOf(offer, usage, { storage = false } = {}) {
  const r = averageRates(offer.electricity, offer.shape);
  const { base, heat, ev } = usage.parts;
  const electricity = (base * r.base + heat * (storage ? r.stored : r.heat) + ev * r.ev + offer.electricity.standing * 365) / 100;
  const gas = usage.gas > 0 && offer.gas ? (usage.gas * offer.gas.rate + offer.gas.standing * 365) / 100 : 0;
  return { electricity, gas, total: electricity + gas };
}

/* A tariff that only pays off if you move your use around has to win by this
 * much before it is put ahead of one that asks nothing of you. */
const WORTH_THE_BOTHER = 60;

/* Made for a home with an electric car or a heat pump. */
export const isSuited = o => o.needs.includes('ev') || o.needs.includes('heatpump');

/* smartcharge: false if the supplier can't control the car or its charger. */
export function rankTariffs({ offers, cap }, usage, { heating, ev, smart, smartcharge }) {
  const opts = { storage: heating === 'storage' };
  const has = { ev: Boolean(ev), heatpump: heating === 'heatpump', smart: smart !== false, smartcharge: Boolean(ev) && smartcharge !== false };
  const priced = offers
    .filter(o => o.needs.every(n => has[n]) && !o.not.includes(heating))
    .filter(o => !(usage.gas > 0) || o.gas)
    .map(o => ({ ...o, cost: costOf(o, usage, opts) }))
    .sort((a, b) => a.cost.total - b.cost.total);
  const capCost = cap ? costOf(cap, usage, opts) : null;

  const demanding = o => o.shape !== 'flat' && !isSuited(o);
  let best = priced[0] || null;
  if (best && demanding(best)) {
    const easy = priced.find(o => !demanding(o));
    if (easy && easy.cost.total - best.cost.total < WORTH_THE_BOTHER) best = easy;
  }
  return { best, all: priced, cap: capCost, saving: best && capCost ? capCost.total - best.cost.total : 0 };
}
