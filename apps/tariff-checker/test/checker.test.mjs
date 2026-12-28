/* node --test apps/tariff-checker/test/   (no network needed) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { handleEpc, latestPerHome, readCertificate, readHeating, tidyAddress, tidyCost, tidyPart } from '../server/epc.mjs';
import { adultFactor, bedroomsFrom, estimateUsage, lookUp, withBill } from '../../../projects/tariff-checker/js/usage.js';
import { getPatiently, readRates, realSuppliers, toOffers } from '../server/official.mjs';
import { averageRates, checkRate, cleanName, costOf, DAY_SHAPE, directDebit, followStandard, isSuited, nightSlots, pairGas, pickProducts, quoteOffer, rankTariffs, readOfficial, SUPPLIERS, toSlots } from '../../../projects/tariff-checker/js/tariffs.js';
import { findGrants } from '../../../projects/tariff-checker/js/grants.js';
import { partOf, payback } from '../../../projects/tariff-checker/js/savings.js';
import { compareAgile, HEAT_SHARE, lastTwelve, readMonth } from '../../../projects/tariff-checker/js/agile.js';

const fixtures = new URL('./fixtures/', import.meta.url);
const table = JSON.parse(readFileSync(new URL('../../../projects/tariff-checker/data/usage-south-west.json', import.meta.url)));
const near = (a, b, d = 0.01) => assert.ok(Math.abs(a - b) <= d, `${a} is not within ${d} of ${b}`);

/* ---------- Certificates ---------- */

test('every sample certificate gives a usable home', () => {
  const files = readdirSync(fixtures).filter(f => f.endsWith('.json'));
  assert.equal(files.length, 33);
  for (const f of files) {
    const raw = JSON.parse(readFileSync(new URL(f, fixtures)));
    const h = readCertificate(raw.data || raw);
    assert.match(h.band, /^[A-G]$/, f);
    assert.match(h.date, /^\d{4}-\d\d-\d\d$/, f);
    assert.ok(h.type, `${f} type`);
    assert.ok(h.age, `${f} age`);
    assert.ok(h.heating, `${f} heating`);
    assert.ok(h.area > 0, `${f} area`);
    assert.ok(estimateUsage(table, h), `${f} usage`);
    assert.equal(new Set(h.improvements.map(i => i.name)).size, h.improvements.length, `${f} repeats an improvement`);
    assert.ok(h.parts.length >= 6, `${f} parts`);
    for (const p of h.parts) {
      assert.ok(p.what && !/assumed|undefined|\[object/.test(p.what), `${f} ${p.part}: ${p.what}`);
      assert.ok(p.rating === null || (p.rating >= 1 && p.rating <= 5), `${f} ${p.part} rating`);
    }
    for (const i of h.improvements) {
      assert.ok(i.saving === null || i.saving > 0, `${f} ${i.name} saving`);
      assert.ok(partOf(i.name), `${f}: which part is ${i.name}?`);
    }
  }
});

test('heating descriptions', () => {
  assert.equal(readHeating(['Boiler and radiators, mains gas']), 'gas');
  assert.equal(readHeating(['Boiler and radiators, oil']), 'other');
  assert.equal(readHeating(['Boiler and radiators, LPG']), 'other');
  assert.equal(readHeating(['Electric storage heaters']), 'storage');
  assert.equal(readHeating(['Room heaters, electric']), 'electric');
  assert.equal(readHeating(['Air source heat pump, radiators, electric']), 'heatpump');
  assert.equal(readHeating(['Community scheme']), 'communal');
  assert.equal(readHeating([]), null);
  assert.equal(readHeating(['SAP05:Main-Heating']), null);
});

test('one listing per home, newest certificate, in street order', () => {
  const homes = latestPerHome([
    { certificateNumber: 'old', uprn: 1, addressLine1: '10 HIGH STREET', registrationDate: '2012-01-01', currentEnergyEfficiencyBand: 'E' },
    { certificateNumber: 'new', uprn: 1, addressLine1: '10 HIGH STREET', registrationDate: '2022-01-01', currentEnergyEfficiencyBand: 'C' },
    { certificateNumber: 'two', addressLine1: '2A HIGH STREET', registrationDate: '2020-01-01' },
  ]);
  assert.deepEqual(homes.map(h => [h.id, h.address]), [['two', '2A High Street'], ['new', '10 High Street']]);
});

test('one address with two property references is listed once', () => {
  const homes = latestPerHome([
    { certificateNumber: 'a', uprn: 1, addressLine1: '1, Any Street', registrationDate: '2010-01-01' },
    { certificateNumber: 'b', uprn: 2, addressLine1: '1 Any Street', registrationDate: '2020-01-01' },
  ]);
  assert.deepEqual(homes.map(h => h.id), ['b']);
});

test('addresses are tidied but mixed case is left alone', () => {
  assert.equal(tidyAddress('FLAT 2,14 HIGH STREET'), 'Flat 2, 14 High Street');
  assert.equal(tidyAddress('Flat 2, 14 McKenzie Road'), 'Flat 2, 14 McKenzie Road');
});

test('house numbers lose their stray comma, flats keep theirs', () => {
  assert.equal(tidyAddress('24, Any Street'), '24 Any Street');
  assert.equal(tidyAddress('Flat 2, 14a, Any Street, Anytown'), 'Flat 2, 14a Any Street, Anytown');
  assert.equal(tidyAddress('Flat 2, 14 Any Street'), 'Flat 2, 14 Any Street');
});

test('improvement costs are readable whatever the certificate did to the pound sign', () => {
  assert.equal(tidyCost('?1,500 - ?3,500'), '£1,500 to £3,500');
  assert.equal(tidyCost('£4,000 - £14,000'), '£4,000 to £14,000');
  assert.equal(tidyCost('14,000'), '£14,000');
  assert.equal(tidyCost({ value: '15', currency: 'GBP' }), '£15');
  assert.equal(tidyCost(null), null);
});

test('parts of a home are described in plain words', () => {
  assert.equal(tidyPart('Solid brick, as built, no insulation (assumed)'), 'Solid brick, no insulation');
  assert.equal(tidyPart('Low energy lighting in 67% of fixed outlets'), '67% low energy bulbs');
  assert.equal(tidyPart('Low energy lighting in all fixed outlets'), 'All low energy bulbs');
});

test('each improvement points at the right part of the house', () => {
  for (const [name, part] of [['Air source heat pump with underfloor heating', 'heating'], ['Internal or external wall insulation', 'walls'], ['Solar panels', 'roof'], ['Loft insulation', 'roof'], ['Floor insulation', 'floor'], ['Low energy lighting', 'lighting'], ['Double glazing', 'windows']]) assert.equal(partOf(name), part, name);
});

test('payback times', () => {
  assert.equal(payback({ cost: '£5,000 to £8,000', saving: 302 }), 'Pays back in about 22 years');
  assert.equal(payback({ cost: '£15', saving: 18 }), 'Pays back within a year');
  assert.equal(payback({ cost: '£4,000 to £14,000', saving: 88 }), 'Takes over 40 years to pay back');
  assert.equal(payback({ cost: null, saving: 88 }), '');
  assert.equal(payback({ cost: '£15', saving: null }), '');
});

const ask = (what, opts = {}, headers = {}) => handleEpc(new Request('http://x/api/epc', { method: 'POST', body: JSON.stringify(what), headers }), { token: 't', ...opts });

test('the lookup refuses other sites, bad input and a missing key', async () => {
  assert.equal((await ask({ postcode: 'BS65BE' }, {}, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await ask({ postcode: 'nonsense' })).status, 400);
  assert.equal((await ask(null)).status, 400);
  assert.equal((await ask({ postcode: 'BS65BE' }, { needOrigin: true })).status, 403, 'hosted: only from a web page');
  const pre = await handleEpc(new Request('http://x/', { method: 'OPTIONS', headers: { origin: 'https://timcmaxwell.com' } }), {});
  assert.deepEqual([pre.status, pre.headers.get('access-control-allow-methods')], [204, 'POST, OPTIONS']);
  assert.equal((await handleEpc(new Request('http://x/?postcode=BS65BE'), { token: 't' })).status, 405, 'no postcodes in web addresses');
  assert.equal((await ask({ certificate: '../../secrets' })).status, 400);
  assert.equal((await ask({ postcode: 'BS65BE' }, { token: '' })).status, 503);
});

test('the lookup calls the right address and hides upstream errors', async () => {
  const seen = [];
  const fetchImpl = async (url, o) => { seen.push([String(url), o.headers.authorization]); return Response.json({ data: [] }); };
  const res = await ask({ postcode: 'bs6 5be' }, { fetchImpl }, { origin: 'https://timcmaxwell.com' });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { homes: [] });
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://timcmaxwell.com');
  assert.match(seen[0][0], /\/api\/domestic\/search\?postcode=BS6%205BE/);
  assert.equal(seen[0][1], 'Bearer t');
  const down = await ask({ postcode: 'BS65BE' }, { fetchImpl: async () => new Response('secret detail', { status: 500 }) });
  assert.equal(down.status, 502);
  assert.deepEqual(await down.json(), { error: 'upstream' });
});

/* ---------- Usage ---------- */

test('every region file covers every question someone can answer', () => {
  const dir = new URL('../../../projects/tariff-checker/data/', import.meta.url);
  const types = ['Detached', 'Semi detached', 'End terrace', 'Mid terrace', 'Bungalow', 'Converted flat', 'Purpose built flat'];
  for (const f of readdirSync(dir).filter(x => x.endsWith('.json'))) {
    const t = JSON.parse(readFileSync(new URL(f, dir)));
    for (const type of types) for (const beds of [1, 2, 3, 4, 5]) for (const heating of ['gas', 'heatpump', 'storage', 'electric', 'other', 'communal']) {
      const u = estimateUsage(t, { type, beds, heating, age: null });
      assert.ok(u && u.electricity > 500 && u.electricity < 30000, `${f} ${type} ${beds} ${heating}: ${u?.electricity}`);
      assert.equal(u.gas > 0, heating === 'gas');
    }
  }
});

test('usage moves the way it should', () => {
  const home = { type: 'Mid terrace', age: 'Pre 1919', beds: 3, heating: 'gas' };
  const base = estimateUsage(table, home);
  assert.ok(estimateUsage(table, home, { adults: 1 }).electricity < base.electricity);
  assert.ok(estimateUsage(table, home, { adults: 4 }).electricity > base.electricity);
  assert.equal(estimateUsage(table, home, { ev: true }).electricity - base.electricity, 2000);
  assert.ok(estimateUsage(table, { ...home, band: 'E', heatDemand: 25000 }).gas > base.gas);
  assert.equal(adultFactor('gas', null), 1);
  assert.equal(bedroomsFrom(5), 3);
  assert.equal(bedroomsFrom(null, 45), 1);
  assert.equal(lookUp(table, { type: 'Castle', beds: 3 }), null);
});

test('numbers from a bill replace the estimate', () => {
  const u = withBill(estimateUsage(table, { type: 'Detached', beds: 4, heating: 'heatpump' }, { ev: true }), { electricity: 9000, gas: null });
  assert.equal(u.electricity, 9000);
  near(u.parts.base + u.parts.heat + u.parts.ev, 9000, 0.001);
});

/* ---------- Tariffs ---------- */

test('the Direct Debit price is used, not the dearer headline', () => {
  const at = '2027-01-03T12:00:00Z';
  const rows = [
    { value_inc_vat: 34, valid_from: '2027-01-01T00:00:00Z', valid_to: null, payment_method: 'NON_DIRECT_DEBIT' },
    { value_inc_vat: 32, valid_from: '2027-01-01T00:00:00Z', valid_to: null, payment_method: 'DIRECT_DEBIT' },
    { value_inc_vat: 26, valid_from: '2026-10-01T00:00:00Z', valid_to: '2027-01-01T00:00:00Z', payment_method: 'DIRECT_DEBIT' },
  ];
  assert.equal(directDebit(rows, at), 32);
  assert.equal(directDebit(rows.slice(0, 1), at), null);
});

test('test, business, export and expired products are never picked', () => {
  const p = (code, more = {}) => ({ code, display_name: code, direction: 'IMPORT', available_from: '2026-12-01', available_to: null, ...more });
  const octopus = SUPPLIERS[0].families;
  const codes = list => pickProducts(list, octopus, new Date('2026-12-27')).map(x => x.product.code);
  assert.deepEqual(codes([p('OE-FIX-12M-26-12-16'), p('OE-FIX-12M-26-11-01', { available_from: '2026-11-01' })]), ['OE-FIX-12M-26-12-16']);
  assert.deepEqual(codes([p('OE-FIX-12M-TEST'), p('OE-FIX-18M-1', { is_business: true }), p('OE-FIX-24M-1', { direction: 'EXPORT' }), p('VAR-22-11-01', { available_to: '2026-12-02' })]), []);
});

test('tariff names are readable', () => {
  assert.equal(cleanName('Next Fixed 12m v174'), 'Next Fixed 12m');
  assert.equal(cleanName('Simply Fixed Jan28v2'), 'Simply Fixed January 2028');
});

test('a flat tariff costs what the arithmetic says', () => {
  const offer = { shape: 'flat', electricity: { rate: 30, standing: 50 }, gas: { rate: 10, standing: 30 } };
  const c = costOf(offer, { gas: 10000, parts: { base: 2500, heat: 0, ev: 0 } });
  near(c.electricity, 2500 * 0.30 + 365 * 0.50);
  near(c.gas, 1000 + 365 * 0.30);
  near(c.total, 750 + 182.5 + 1109.5);
});

test('half hours line up with UK time, in winter and summer', () => {
  const night = (d, off) => [{ valid_from: `${d}T00:00:00Z`, valid_to: new Date(Date.parse(`${d}T06:00:00Z`) - off).toISOString(), value_inc_vat: 7 }, { valid_from: new Date(Date.parse(`${d}T06:00:00Z`) - off).toISOString(), valid_to: null, value_inc_vat: 30 }];
  const winter = toSlots(night('2027-01-10', 0), new Date('2027-01-10T00:00:00Z'));
  assert.deepEqual([winter[0], winter[11], winter[12], winter[47]], [7, 7, 30, 30]);
  const summer = toSlots(night('2027-07-10', 3600e3), new Date('2027-07-10T00:00:00Z'));
  assert.deepEqual([summer[11], summer[12], summer[46]], [7, 30, 30]);
  assert.equal(toSlots([], new Date()), null);
});

test('day shape has 24 hours and flat slots average to the flat price', () => {
  assert.equal(DAY_SHAPE.length, 24);
  const r = averageRates({ slots: Array(48).fill(30) }, 'tou');
  for (const k of ['base', 'heat', 'ev', 'stored']) near(r[k], 30, 1e-9);
  assert.equal(nightSlots(30, 7, ['23:30', '05:30']).filter(p => p === 7).length, 12);
});

const flat = (id, rate, more = {}) => ({ id, name: id, supplier: 'S', shape: 'flat', needs: [], not: [], electricity: { rate, standing: 50 }, gas: { rate: 10, standing: 30 }, ...more });
const use = { gas: 10000, parts: { base: 3000, heat: 0, ev: 0 } };

test('ranking respects what the home has', () => {
  const cap = flat('cap', 33, { benchmark: true, standard: true });
  const ev = flat('ev', 10, { needs: ['ev', 'smart'], shape: 'ev', electricity: { standing: 50, slots: nightSlots(30, 7, ['23:30', '05:30']) } });
  const offers = [cap, flat('fix', 29), ev];
  const rank = who => rankTariffs({ offers, cap }, use, { heating: 'gas', smart: true, ...who });
  assert.equal(rank({ ev: false }).best.id, 'fix');
  assert.equal(rank({ ev: true }).best.id, 'ev');
  assert.equal(rank({ ev: true, smart: false }).best.id, 'fix');
  near(rank({ ev: false }).saving, 3000 * 0.04);
});

test('a tariff that asks you to change habits must win by enough', () => {
  const cap = flat('cap', 33, { standard: true });
  const tou = by => flat('tou', 0, { shape: 'tou', needs: ['smart'], electricity: { standing: 50, slots: Array(48).fill(29 - by) } });
  const best = by => rankTariffs({ offers: [cap, flat('fix', 29), tou(by)], cap }, use, { heating: 'gas', smart: true }).best.id;
  assert.equal(best(1), 'fix'); // £30 better
  assert.equal(best(3), 'tou'); // £90 better
});

test('tariffs a supplier rules out for storage heaters are left out', () => {
  const cap = flat('cap', 33, { standard: true });
  const r = rankTariffs({ offers: [cap, flat('saver', 5, { not: ['storage'] })], cap }, { ...use, gas: 0 }, { heating: 'storage', smart: true });
  assert.deepEqual(r.all.map(o => o.id), ['cap']);
});

test('electricity-only tariffs get the same supplier’s cheapest gas', () => {
  const offers = [flat('a', 30), flat('b', 30, { gas: { rate: 9, standing: 30 } }), flat('ev', 30, { gas: null, shape: 'ev' })];
  pairGas(offers);
  assert.equal(offers[2].gas.rate, 9);
  assert.equal(offers[2].gasName, 'b');
});

/* ---------- Grants ---------- */

const day = new Date('2026-12-27');
const get = (home, you, now = day) => { const g = findGrants(home, you, now); return id => g.open.find(x => x.id === id)?.status || (g.ruledOut.some(x => x.id === id) ? 'no' : 'absent'); };

test('grants differ by country', () => {
  const s = get({ country: 'Scotland', heating: 'gas' }, { tenure: 'own' });
  assert.deepEqual(['bus', 'wh-local', 'nest', 'hes', 'wfp', 'pawhp'].map(s), ['absent', 'absent', 'absent', 'likely', 'absent', 'maybe']);
  const w = get({ country: 'Wales', heating: 'gas' }, { tenure: 'own' });
  assert.deepEqual(['bus', 'wh-local', 'nest', 'hes'].map(w), ['likely', 'absent', 'maybe', 'absent']);
});

test('grants follow the answers', () => {
  const home = { country: 'England', heating: 'gas', band: 'E', type: 'Mid terrace' };
  assert.equal(get(home, {})('bus'), 'maybe');
  assert.equal(get(home, { tenure: 'own' })('bus'), 'likely');
  assert.equal(get(home, { tenure: 'rent' })('bus'), 'no');
  assert.equal(get({ ...home, heating: 'heatpump' }, { tenure: 'own' })('bus'), 'no');
  assert.equal(get(home, { tenure: 'rent', lowIncome: true })('wh-local'), 'likely');
  assert.equal(get({ ...home, band: 'C' }, { lowIncome: true })('wh-local'), 'no');
  assert.equal(get({ ...home, band: 'C', epcExpired: true }, { lowIncome: true })('wh-local'), 'maybe');
  assert.equal(get(home, { tenure: 'social', benefits: true })('wh-local'), 'no');
  assert.equal(get(home, { benefits: false })('whd'), 'no');
  assert.equal(get(home, { benefits: true })('whd'), 'likely');
  assert.equal(get(home, { pension: true })('wfp'), 'likely');
  assert.equal(get(home, { tenure: 'own', ev: true })('evcp'), 'no');
  assert.equal(get({ ...home, type: 'Purpose built flat' }, { tenure: 'own', ev: true })('evcp'), 'maybe');
});

test('this winter’s payments drop off after March', () => {
  const later = get({ country: 'England', heating: 'gas' }, { benefits: true }, new Date('2027-04-01'));
  assert.deepEqual(['whd', 'wfp', 'cwp'].map(later), ['absent', 'absent', 'absent']);
});

/* ---------- British Gas, Fuse and typed quotes ---------- */

const listed = (name, url, active = true) => ({ supplier_mpid: 'ABCD', company_legal_name: name, url, active });
test('made-up companies on the official register are never used', () => {
  const picked = realSuppliers([
    listed('Sample Supplier - BGAS', 'https://api-test.retailenergycode.co.uk/sample-supplier'),
    listed('British Gas Trading Limited', 'https://api-test.retailenergycode.co.uk/sample-supplier'),
    listed('British Gas Trading Limited', 'http://tariffs.example.org'),
    listed('British Gas Trading Limited', 'https://tariffs.example.org', false),
    listed('Dynamics Gas Gas Ltd', 'https://tariffs1.electric.io'),
    listed('British Gas Trading Limited', 'https://tariffs.example.org/'),
    listed('FUSE ENERGY SUPPLY LIMITED', 'https://ti.example.org/v1'),
  ]);
  assert.deepEqual(picked.map(s => [s.id, s.api]), [['britishgas', 'https://tariffs.example.org'], ['fuse', 'https://ti.example.org/v1']]);
});

const seg = (time_from, time_to, unit_price, more = {}) => ({ type_of_use: 'all', tariff_days: ['All'], time_from, time_to, unit_price, ...more });
test('official rates: one price, two prices, and anything unclear is refused', () => {
  assert.deepEqual(readRates([seg('00:00:00', '23:59:59', '0.24500')]), { rate: 24.5 });
  const { slots } = readRates([seg('00:00:00', '04:59:59', '0.08571'), seg('05:00:00', '23:59:59', '0.30307')]);
  assert.deepEqual([slots[0], slots[9], slots[10], slots[47]], [8.571, 8.571, 30.307, 30.307]);
  assert.equal(readRates([seg('23:30:00', '05:30:00', '0.07'), seg('05:30:00', '23:30:00', '0.29')]).slots[47], 7);
  assert.equal(readRates([seg('00:00:00', '04:59:59', '0.08')]), null, 'gap');
  assert.equal(readRates([seg('00:00:00', '23:59:59', '0.2'), seg('00:00:00', '05:00:00', '0.1')]), null, 'two prices at once');
  assert.equal(readRates([seg('00:00:00', '23:59:59', '0.2', { max_kWh: '1000' })]), null, 'blocks');
  assert.equal(readRates([seg('00:00:00', '23:59:59', '0.2', { tariff_days: ['Saturday', 'Sunday'] })]), null, 'weekends');
});

test('official tariffs: on sale, Direct Debit, with gas matched by name', () => {
  const t = (name, fuel_type, price, more = {}) => ({ name, description: '', fuel_type, tariff_type: 'static', payment_method: 'direct_debit', metering_point_energy_flow: 'I', valid_to: null, sellable_from: '2027-02-01T00:00:00Z', sellable_to: null, standing_charge: '0.50000', rates: [seg('00:00:00', '23:59:59', price)], ...more });
  const got = toOffers({ id: 'britishgas', name: 'British Gas', url: 'x' }, [
    t('Fixed Mar28 v2', 'E', '0.24'), t('Fixed Mar28 v2', 'G', '0.06', { standing_charge: '0.30000' }),
    t('Old Fix', 'E', '0.10', { sellable_to: '2027-02-10T00:00:00Z' }), t('Loyalty Fix', 'E', '0.10'),
    t('Export', 'E', '0.10', { metering_point_energy_flow: 'E' }), t('Cash', 'E', '0.10', { payment_method: 'quarterly_cash' }),
    t('EV Power', 'E', '0.2', { rates: [seg('00:00:00', '04:59:59', '0.08'), seg('05:00:00', '23:59:59', '0.3')] }),
  ], new Date('2027-02-20'));
  assert.deepEqual(got.map(o => [o.name, o.needs]), [['Fixed Mar28 v2', []], ['EV Power', ['ev', 'smart']]]);
  assert.deepEqual(got[0].gas, { standing: 30, rate: 6 });

  const file = { offers: got.map(o => ({ ...o, read: '2027-02-20T05:00:00Z' })) };
  const [fix] = readOfficial(file, 1.05, new Date('2027-02-20'));
  assert.equal(fix.name, 'Fixed March 2028');
  near(fix.electricity.rate, 25.2);
  assert.equal(fix.exitFee, null);
  assert.equal(readOfficial(file, 1, new Date('2027-02-24')).length, 0, 'old prices are dropped');
  assert.equal(readOfficial(file, null, new Date('2027-02-20')).length, 0, 'no VAT rate, no price');
});

test('one name, several versions: the single-rate Direct Debit price is used', () => {
  // Rates copied from the official sample supplier, where all four share a name and a label.
  const v = (standing_charge, ...rates) => ({ name: 'Longer Fix May28 v2', description: '', fuel_type: 'E', tariff_type: 'static', payment_method: 'direct_debit', metering_point_energy_flow: 'I', sellable_from: '2026-05-06T00:00:00Z', standing_charge, rates });
  const all = (p) => [seg('00:00:00', '23:59:59', p)];
  const two = (day, night) => [seg('07:00:00', '23:59:59', day), seg('00:00:00', '06:59:59', night)];
  const versions = [v('0.63825', ...two('0.30718', '0.12608')), v('0.63919', ...all('0.25911')), v('0.55401', ...all('0.24587')), v('0.55801', ...two('0.29366', '0.11563'))];
  const got = toOffers({ id: 'x', name: 'X' }, versions, new Date('2026-05-08'));
  assert.equal(got.length, 1);
  assert.deepEqual([got[0].shape, got[0].electricity], ['flat', { standing: 55.401, rate: 24.587 }]);
});

test('the feed reader waits when a supplier asks it to, and gives up on a real error', async t => {
  const replies = [[429, { 'retry-after': '20' }], [200, {}]];
  t.mock.method(globalThis, 'fetch', async () => { const [status, headers] = replies.shift() || [404, {}]; return new Response('{"ok":1}', { status, headers }); });
  const waits = [];
  assert.deepEqual(await getPatiently('https://x.test/', { wait: async s => waits.push(s) }), { ok: 1 });
  assert.deepEqual(waits, [21]);
  await assert.rejects(getPatiently('https://x.test/', { wait: async s => waits.push(s) }), /404/);
});

test('a typed quote is costed and ranked with the rest', () => {
  const quote = quoteOffer({ id: 'fuse', supplier: 'Fuse Energy', term: 24, electricity: { rate: 25, standing: 60 }, gas: { rate: 6, standing: 30 } });
  assert.equal(quote.name, 'Fuse 24-month fix');
  const dear = { ...quote, id: 'dear', name: 'Dear', electricity: { rate: 30, standing: 60 }, exitFee: 0 };
  const use = { electricity: 2000, gas: 10000, parts: { base: 2000, heat: 0, ev: 0 } };
  const { best } = rankTariffs({ offers: [dear, quote], cap: dear }, use, { heating: 'gas' });
  assert.equal(best.id, 'quote-fuse');
  near(best.cost.total, (2000 * 25 + 60 * 365 + 10000 * 6 + 30 * 365) / 100);
  assert.equal(quoteOffer({ id: 'other', supplier: 'OVO', term: 0, electricity: {} }).name, 'OVO variable');
});

test('typed rates: pence are read, pounds and slips are caught', () => {
  assert.equal(checkRate('electricityRate', ' 26.58p ').value, 26.58);
  assert.equal(checkRate('electricityRate', '26,58 p per kWh').value, 26.58);
  assert.equal(checkRate('electricityDay', '0').value, 0);
  assert.match(checkRate('electricityRate', '0.2658').error, /pence/);
  assert.match(checkRate('electricityDay', '0.64').error, /pence/);
  assert.match(checkRate('electricityDay', '£0.64').error, /pence/);
  assert.match(checkRate('gasRate', '0.06').error, /pence/);
  assert.match(checkRate('gasRate', '265').error, /wrong/);
  assert.match(checkRate('gasRate', 'abc').error, /numbers/);
  assert.match(checkRate('gasRate', '').error, /every rate/);
});

/* ---------- Octopus Agile ---------- */

/* Half-hourly prices for a month: price(slot, day) in pence without VAT. */
const londonHour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const slotOf = t => { const [h, m] = londonHour.format(t).split(':').map(Number); return h * 2 + (m >= 30 ? 1 : 0); };
const fakeMonth = (m, price) => {
  const out = [];
  for (let t = +m.from; t < +m.to; t += 1800e3) out.push({ value_exc_vat: price(slotOf(new Date(t))), value_inc_vat: 999, valid_from: new Date(t).toISOString(), payment_method: null });
  return out;
};
const agileYear = (price, now = new Date('2026-12-28T12:00:00Z')) => ({ standing: 40, months: lastTwelve(now).map(m => readMonth(fakeMonth(m, price), m)) });
const flatOffer = (rate, standing) => ({ shape: 'flat', electricity: { rate, standing } });

test('the last twelve full months start and end at midnight in London', () => {
  const m = lastTwelve(new Date('2026-12-28T12:00:00Z'));
  assert.equal(m.length, 12);
  assert.equal(m[0].from.toISOString(), '2025-12-01T00:00:00.000Z');
  assert.equal(m[11].to.toISOString(), '2026-12-01T00:00:00.000Z');
  assert.equal(m[4].from.toISOString(), '2026-03-31T23:00:00.000Z'); // April, on summer time
  assert.deepEqual(m.map(x => x.month), [11, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  for (let i = 1; i < 12; i++) assert.equal(+m[i].from, +m[i - 1].to);
  // Late on 31 May in UTC is already June in London.
  assert.equal(lastTwelve(new Date('2026-05-31T23:30:00Z'))[11].month, 4);
});

test('Agile at one price all year costs the same as a flat tariff at that price', () => {
  const usage = { parts: { base: 2700, heat: 3000, ev: 2000 } };
  const offer = flatOffer(25, 40);
  const a = compareAgile(agileYear(() => 25), usage, offer);
  near(a.total, costOf(offer, { ...usage, gas: 0 }).electricity);
  near(a.today, a.total);
  near(a.shifted, a.total);
  assert.equal(a.wins, 0);
  near(HEAT_SHARE.reduce((s, v) => s + v, 0), 1, 0.001);
});

test('old Agile prices are read without VAT, then given today’s', () => {
  const m = lastTwelve(new Date('2026-12-28T12:00:00Z'))[0];
  near(readMonth(fakeMonth(m, () => 20), m, 1).rates.base, 20);
  near(readMonth(fakeMonth(m, () => 20), m, 1.05).rates.base, 21);
});

test('months when the clocks change are read in full, and gaps are refused', () => {
  const [, , , march, , , , , , , october] = lastTwelve(new Date('2026-12-28T12:00:00Z'));
  for (const [m, count] of [[march, 1486], [october, 1490]]) {
    const rows = fakeMonth(m, () => 20);
    assert.equal(rows.length, count);
    near(readMonth(rows, m).rates.base, 20);
    assert.equal(readMonth(rows.slice(100), m), null);
    near(readMonth([...rows, ...rows], m).rates.heat, 20); // repeats don't count twice
  }
});

test('moving peak use saves money, and cars and storage heaters get the cheap hours', () => {
  const price = slot => (slot >= 32 && slot < 38 ? 50 : slot < 14 ? 10 : 20);
  const { months } = agileYear(price);
  const { rates } = months[1];
  assert.ok(rates.shifted < rates.base);
  assert.ok(rates.ev < rates.heat);
  near(rates.stored, 10.71, 0.01); // 13 half hours at 10p and one at 20p
  // By hand: half the peak share of the day moves from 50p to 10p.
  const share = DAY_SHAPE.slice(16, 19).reduce((s, v) => s + v, 0) / DAY_SHAPE.reduce((s, v) => s + v, 0);
  near(rates.base - rates.shifted, share * 0.5 * 40);
  assert.equal(months[1].top, 50);
});

test('Agile against today’s tariff, month by month', () => {
  const agile = agileYear(() => 20);
  agile.months[11] = { ...agile.months[11], rates: { base: 40, shifted: 40, heat: 40, ev: 40, stored: 40 } };
  const offer = flatOffer(28, 40);
  const usage = { parts: { base: 2700, heat: 0, ev: 0 } };
  const a = compareAgile(agile, usage, offer);
  assert.equal(a.wins, 11);
  assert.equal(a.dearest, a.months[11]);
  near(a.today, costOf(offer, { ...usage, gas: 0 }).electricity);
  near(a.months.reduce((s, m) => s + m.agile, 0), a.total);
  // Electric heating lands in winter, so a dear November costs a heated home more than an even spread would.
  const heated = compareAgile(agile, { parts: { base: 0, heat: 3000, ev: 0 } }, offer);
  near(heated.months[11].agile, (3000 * HEAT_SHARE[10] * 40 + 40 * 30) / 100);
});

/* ---------- Heat pumps and electric cars ---------- */

test('the car and heat pump tariffs a new customer can get are all picked up', () => {
  const live = (code, display_name) => ({ code, display_name, available_from: '2026-10-01T00:00:00Z', available_to: null });
  const codes = (id, list) => pickProducts(list, SUPPLIERS.find(s => s.id === id).families, new Date('2026-12-28')).map(x => x.product.code).sort();
  assert.deepEqual(codes('octopus', [
    live('IOG-SMB-VAR-26-11-04', 'Intelligent Octopus Go'), live('IOG-SMB-VAR-26-10-29', 'Intelligent Octopus Go Max'),
    live('IOG-SMB-FIX-12M-26-12-12', 'Intelligent Octopus Go 12M Fixed'), live('IOG-SMB-FIX-OEV-12M-26-12-12', 'Intelligent Octopus Go 12M Fixed - EV Saver'),
  ]), ['IOG-SMB-FIX-12M-26-12-12', 'IOG-SMB-VAR-26-10-29', 'IOG-SMB-VAR-26-11-04']);
  // The other EDF one is only for people buying a heat pump from Ideal.
  assert.deepEqual(codes('edf', [live('EDF_HEAT_PUMP_TRACKER_36M_HH', 'Heat Pump Tracker 36m'), live('EDF_HEAT_PUMP_AND_SAVE_TRACKER_HH', 'Heat Pump & Save Tracker')]), ['EDF_HEAT_PUMP_TRACKER_36M_HH']);
});

test('EDF’s heat pump tariff uses the standard price it follows, not today’s', () => {
  const slots = Array.from({ length: 48 }, (_, i) => ((i >= 8 && i < 14) || (i >= 26 && i < 32) ? 16.6 : 26.6));
  const pump = () => ({ id: 'pump', tracks: 'std', electricity: { standing: 42.9, slots } });
  const [, moved] = followStandard([{ id: 'std', electricity: { rate: 33, standing: 50 } }, pump()]);
  near(Math.max(...moved.electricity.slots), 33);
  near(moved.electricity.slots[8], 23);
  near(moved.electricity.slots[14], 33);
  assert.equal(moved.electricity.standing, 42.9);
  assert.deepEqual(followStandard([pump()]), []); // nothing to follow, so it can't be priced
});

test('tariffs that control the car are left out if the car can’t do it', () => {
  const usage = { gas: 0, parts: { base: 2700, heat: 0, ev: 2000 } };
  const night = (id, low, needs) => flat(id, 0, { needs: ['ev', 'smart', ...needs], shape: 'ev', electricity: { standing: 50, slots: nightSlots(30, low, ['23:30', '05:30']) } });
  const market = { offers: [flat('fix', 25), night('smart', 6, ['smartcharge']), night('any', 9, [])], cap: null };
  const best = more => rankTariffs(market, usage, { heating: 'gas', ev: true, smart: true, ...more }).best.id;
  assert.equal(best({}), 'smart');
  assert.equal(best({ smartcharge: null }), 'smart');
  assert.equal(best({ smartcharge: false }), 'any');
  assert.ok(rankTariffs(market, usage, { heating: 'gas', ev: false, smart: true }).all.every(o => !isSuited(o)));
});

test('more miles means more charging', () => {
  const at = people => estimateUsage(table, { type: 'Detached', beds: 4, heating: 'gas' }, people).parts.ev;
  near(at({ ev: true }), 2000);
  near(at({ ev: true, miles: 14000 }), 4000);
  assert.equal(at({ ev: false, miles: 14000 }), 0);
});
