/* What a home would have paid on Octopus Agile over the last twelve full months.
 *
 * Agile's price changes every half hour, so it can't be ranked with tariffs whose
 * price is known. This prices the same yearly use at what Agile really charged,
 * month by month, and does the same sum for a tariff on sale today.
 *
 * Two things keep it fair:
 *   - Old prices are read without VAT, then given today's VAT. Home energy went
 *     from 5% to zero in September 2026, which is part-way through some years.
 *   - Heating is spread over the year by how cold each month usually is, because
 *     Agile costs most in winter.
 *
 * No DOM in here, so it can be tested with `node --test`. */
import { averageRates, DAY_SHAPE, directDebit, getJson, listProducts } from './tariffs.js';

const API = 'https://api.octopus.energy/v1';
const HALF_HOUR = 1800e3;

/* Share of a year's heating in each month, January first: degree days below
 * 15.5C from the Met Office's Central England Temperature, 1991 to 2020. */
export const HEAT_SHARE = [.168, .149, .136, .097, .056, .012, 0, 0, .020, .073, .124, .165];

const PEAK = [32, 38]; // 4pm to 7pm, when Agile is dearest
const SHIFTED = 0.5; // share of peak use someone might move
const CAR_SLOTS = 8; // cheapest four hours of the day, enough to charge a car
const CAR_CHEAP = 0.9; // as in tariffs.js: the rest is charged whenever
const NIGHT = [1, 15]; // 12:30am to 7:30am, when storage heaters fill up

const mean = a => a.reduce((s, v) => s + v, 0) / a.length;

/* Midnight in London on the first of a month. The clocks change in the last week
 * of March and October, so the first is on summer time from April to October. */
export function monthStart(year, month) {
  const d = new Date(Date.UTC(year, month, 1));
  const m = d.getUTCMonth();
  return new Date(d.getTime() - (m >= 3 && m <= 9 ? 3600e3 : 0));
}

/* The last twelve full months, oldest first. */
export function lastTwelve(now = new Date()) {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit' }).format(now).split('-').map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const from = monthStart(y, m - 13 + i);
    const month = (((m - 13 + i) % 12) + 12) % 12;
    return { from, to: monthStart(y, m - 12 + i), month };
  });
}

const london = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function dayAndSlot(date) {
  const p = Object.fromEntries(london.formatToParts(date).map(x => [x.type, x.value]));
  return [p.day, Number(p.hour) * 2 + (p.minute >= '30' ? 1 : 0)];
}

/* A month of half-hourly prices -> average pence per kWh for each kind of use. */
export function readMonth(results, { from, to, month }, vat = 1) {
  const days = new Map();
  const seen = new Set();
  let top = -Infinity;
  for (const r of results) {
    const t = new Date(r.valid_from);
    if (t < from || t >= to || seen.has(+t) || (r.payment_method && r.payment_method !== 'DIRECT_DEBIT')) continue;
    seen.add(+t);
    const price = Number(r.value_exc_vat) * vat;
    const [day, slot] = dayAndSlot(t);
    if (!days.has(day)) days.set(day, []);
    days.get(day).push({ price, slot });
    if (price > top) top = price;
  }
  const expected = (to - from) / HALF_HOUR;
  if (seen.size < expected * 0.98) return null; // too many gaps to be fair

  const each = [...days.values()].map(day => {
    const use = h => DAY_SHAPE[Math.floor(h.slot / 2)];
    const isPeak = h => h.slot >= PEAK[0] && h.slot < PEAK[1];
    const total = day.reduce((s, h) => s + use(h), 0);
    const cost = day.reduce((s, h) => s + use(h) * h.price, 0);
    const peak = day.filter(isPeak);
    const cheap = (list, n) => mean(list.map(h => h.price).sort((a, b) => a - b).slice(0, n));
    const moved = peak.reduce((s, h) => s + use(h), 0) * SHIFTED;
    const peakCost = peak.reduce((s, h) => s + use(h) * h.price, 0) * SHIFTED;
    const quiet = day.filter(h => !isPeak(h));
    const all = mean(day.map(h => h.price));
    const night = day.filter(h => h.slot >= NIGHT[0] && h.slot < NIGHT[1]);
    return {
      base: cost / total,
      // Moved use goes to the cheapest six hours, not the single cheapest.
      shifted: moved && quiet.length ? (cost - peakCost + moved * cheap(quiet, 12)) / total : cost / total,
      heat: all,
      ev: cheap(day, CAR_SLOTS) * CAR_CHEAP + all * (1 - CAR_CHEAP),
      stored: night.length ? mean(night.map(h => h.price)) : all,
    };
  });
  const rates = Object.fromEntries(['base', 'shifted', 'heat', 'ev', 'stored'].map(k => [k, mean(each.map(d => d[k]))]));
  return { from, month, days: Math.round((to - from) / 864e5), rates, top };
}

/* Everything Agile charged in a region ("_L") over the year. */
export async function loadAgile(region, vat = 1, now = new Date()) {
  const product = (await listProducts(API))
    .filter(p => /^AGILE-\d/.test(p.code) && p.direction !== 'EXPORT' && !p.is_business && new Date(p.available_from) <= now && (!p.available_to || new Date(p.available_to) > now))
    .sort((a, b) => b.available_from.localeCompare(a.available_from))[0];
  if (!product) throw new Error('no Agile tariff');
  const base = `${API}/products/${product.code}/electricity-tariffs/E-1R-${product.code}-${region.replace('_', '')}`;
  // A month is at most 1,490 half hours, which fits in one page.
  const [standing, ...months] = await Promise.all([
    getJson(`${base}/standing-charges/`),
    ...lastTwelve(now).map(async m => readMonth((await getJson(`${base}/standard-unit-rates/?page_size=1500&period_from=${m.from.toISOString()}&period_to=${m.to.toISOString()}`)).results, m, vat)),
  ]);
  const daily = directDebit(standing.results, now);
  if (daily == null || months.some(m => !m)) throw new Error('gaps in the Agile prices');
  return { standing: daily, months };
}

/* The same home, month by month: on Agile, on Agile with some use moved out of the
 * evening, and on a tariff on sale today. Pounds, electricity only. */
export function compareAgile(agile, usage, offer, { storage = false } = {}) {
  const year = agile.months.reduce((s, m) => s + m.days, 0);
  const today = averageRates(offer.electricity, offer.shape);
  const { base, heat, ev } = usage.parts;
  const price = (r, share, m, baseRate, standing) => (
    (base * baseRate + ev * r.ev) * (m.days / year) + heat * share * (storage ? r.stored : r.heat) + standing * m.days) / 100;

  const months = agile.months.map(m => {
    const share = HEAT_SHARE[m.month];
    return {
      from: m.from,
      agile: price(m.rates, share, m, m.rates.base, agile.standing),
      shifted: price(m.rates, share, m, Math.min(m.rates.shifted, m.rates.base), agile.standing),
      today: price(today, share, m, today.base, offer.electricity.standing),
    };
  });
  const sum = k => months.reduce((s, m) => s + m[k], 0);
  const byCost = [...months].sort((a, b) => a.agile - b.agile);
  return {
    months,
    total: sum('agile'),
    shifted: sum('shifted'),
    today: sum('today'),
    cheapest: byCost[0],
    dearest: byCost.at(-1),
    wins: months.filter(m => Math.round(m.agile) < Math.round(m.today)).length, // as shown, in whole pounds
    top: Math.max(...agile.months.map(m => m.top)),
  };
}
