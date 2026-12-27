/* The official supplier price feed.
 *
 * From 18 February 2027 every electricity supplier to homes in Great Britain has
 * to publish its tariffs in one standard format (Standard Licence Condition 11C,
 * Retail Energy Code Schedule 35). Anyone may read it, with no key. This turns it
 * into the same shape js/tariffs.js uses.
 *
 * Things to know about the feed:
 *   - Prices are in pounds without VAT. We keep them without VAT, in pence, and the
 *     page adds whatever VAT the other feeds are charging that day.
 *   - Gas is optional for suppliers. A tariff with no gas is only ranked for homes
 *     that don't use gas.
 *   - One name can cover several versions: single-rate, Economy 7, and sometimes
 *     pay-on-receipt prices marked as Direct Debit. We take the single-rate one,
 *     then the cheapest, which is the Direct Debit price.
 *   - Suppliers may limit how fast you read. When one says wait, we wait.
 *   - There is no field for exit fees or for "existing customers only".
 *   - Until suppliers join, the live register holds made-up companies, including
 *     one called "Sample Supplier - BGAS". Those must never reach the page. */

export const REGISTER = 'https://api.retailenergycode.co.uk/supplier-register/suppliers';
export const REGIONS = [...'ABCDEFGHJKLMNP'].map(c => `_${c}`);

/* The suppliers we want from it. The other three have their own feeds. */
export const WANTED = [
  { id: 'britishgas', name: 'British Gas', legal: /^british gas\b/i, url: 'https://www.britishgas.co.uk/GetAQuote' },
  { id: 'fuse', name: 'Fuse Energy', legal: /^fuse energy\b/i, url: 'https://www.fuseenergy.com/home-energy' },
];

const MADE_UP = /sample|dummy|example|\btest\b/i;

export function realSuppliers(register) {
  return register.flatMap(entry => {
    if (!entry.active || MADE_UP.test(entry.company_legal_name)) return [];
    let url;
    try { url = new URL(entry.url); } catch { return []; }
    if (url.protocol !== 'https:' || /(^|\.)retailenergycode\.co\.uk$/.test(url.hostname)) return [];
    const supplier = WANTED.find(w => w.legal.test(entry.company_legal_name.trim()));
    return supplier ? [{ ...supplier, mpid: entry.supplier_mpid, api: entry.url.replace(/\/+$/, '') }] : [];
  });
}

const minutes = t => { const [h, m, s] = t.split(':').map(Number); return h * 60 + m + (s >= 59 ? 1 : 0); };
const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const everyDay = days => !days?.length || days.includes('All') || WEEK.every(d => days.includes(d));
const pence = v => Math.round(Number(v) * 1e5) / 1e3;

/* Rate segments -> { rate } or { slots }, or null for anything we can't price
 * honestly: weekend prices, blocks of usage, gaps, or two prices at one time. */
export function readRates(rates) {
  if (!rates?.length) return null;
  const slots = new Array(48).fill(null);
  for (const r of rates) {
    if (r.min_kWh != null || r.max_kWh != null || !everyDay(r.tariff_days) || !r.time_from || !r.time_to) return null;
    const price = pence(r.unit_price);
    const from = minutes(r.time_from);
    let to = minutes(r.time_to);
    if (!(price > 0)) return null;
    if (to <= from) to += 1440;
    for (let m = Math.ceil(from / 30) * 30; m < to; m += 30) {
      const i = (m / 30) % 48;
      if (slots[i] != null && slots[i] !== price) return null;
      slots[i] = price;
    }
  }
  if (slots.includes(null)) return null;
  return slots.every(p => p === slots[0]) ? { rate: slots[0] } : { slots };
}

const forNewCustomers = t => !/exclusive|loyal|existing|staff|employee|colleague|prepay|economy 7|\be7\b/i.test(`${t.name} ${t.description}`);

function onSale(t, now) {
  const from = d => !d || new Date(d) <= now;
  const until = d => !d || new Date(d) > now;
  return from(t.sellable_from) && until(t.sellable_to) && until(t.valid_to);
}

/* Single-rate before two-rate, then cheapest for a typical home. */
const typical = (t, kWh) => {
  const r = readRates(t.rates);
  if (!r) return Infinity;
  const average = r.rate ?? r.slots.reduce((a, b) => a + b, 0) / 48;
  return (r.slots ? 1e9 : 0) + average * kWh + pence(t.standing_charge) * 365;
};

/* All of one supplier's tariffs in one region -> offers. */
export function toOffers(supplier, tariffs, now = new Date()) {
  const usable = tariffs.filter(t => t.tariff_type === 'static' && t.payment_method === 'direct_debit'
    && t.metering_point_energy_flow !== 'E' && onSale(t, now) && forNewCustomers(t));
  const offers = [];
  const seen = new Set();
  for (const t of usable.filter(x => x.fuel_type === 'E').sort((a, b) => typical(a, 2700) - typical(b, 2700))) {
    if (seen.has(t.name)) continue;
    const read = readRates(t.rates);
    const standing = pence(t.standing_charge);
    if (!read || !(standing >= 0)) continue;
    seen.add(t.name);
    const [g] = usable.filter(x => x.fuel_type === 'G' && x.name === t.name).sort((a, b) => typical(a, 11500) - typical(b, 11500));
    const gasRate = g && readRates(g.rates)?.rate;
    const about = `${t.name} ${t.description} ${t.rates.map(r => r.type_of_use).join(' ')}`;
    const needs = [];
    if (/\bEV\b|electric (car|vehicle)/i.test(about)) needs.push('ev');
    if (/heat ?pump/i.test(about)) needs.push('heatpump');
    if (read.slots) needs.push('smart');
    offers.push({
      id: `${supplier.id}-${t.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      supplierId: supplier.id, supplier: supplier.name, name: t.name, url: supplier.url,
      shape: read.slots ? 'tou' : 'flat', needs,
      standard: /variable/i.test(t.name), follows: /tracker/i.test(t.name),
      electricity: { standing, ...read },
      gas: gasRate ? { standing: pence(g.standing_charge), rate: gasRate } : null,
    });
  }
  return offers;
}

const sleep = s => new Promise(done => setTimeout(done, s * 1000));

export async function getPatiently(url, { tries = 8, wait = sleep } = {}) {
  for (let i = 1; ; i++) {
    const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
    if (res.ok) return res.json();
    const busy = res.status === 429 || res.status >= 500;
    if (!busy || i === tries) throw new Error(`${res.status} from ${new URL(url).hostname}`);
    await wait(Math.min(Number(res.headers.get('retry-after')) || 5 * i, 300) + 1);
  }
}

/* Every tariff one supplier has on sale, with its rates, grouped by region. */
export async function readSupplier(supplier, now = new Date(), regions = REGIONS) {
  const base = supplier.api;
  const id = encodeURIComponent(supplier.mpid);
  const { data } = await getPatiently(`${base}/tariffs/${id}?payment_method=direct_debit`);
  const queue = data.filter(t => t.tariff_type === 'static' && t.payment_method === 'direct_debit' && t.metering_point_energy_flow !== 'E' && regions.includes(t.gsp_group_id));
  const total = queue.length;
  const byRegion = Object.fromEntries(REGIONS.map(r => [r, []]));
  let failed = 0;
  await Promise.all(Array.from({ length: 2 }, async () => {
    for (let t; (t = queue.pop());) {
      try { byRegion[t.gsp_group_id].push(await getPatiently(`${base}/tariff/${id}/${encodeURIComponent(t.tariff_id)}`)); } catch { failed++; }
    }
  }));
  if (failed > total * 0.05) throw new Error(`${failed} of ${total} tariffs wouldn't load`);
  return Object.fromEntries(regions.map(r => [r, toOffers(supplier, byRegion[r], now)]));
}
