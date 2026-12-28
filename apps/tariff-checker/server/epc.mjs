/* The EPC lookup.
 *
 * The government's EPC API needs a private bearer token, so the page cannot call
 * it directly. This handler sits in between. It takes a web Request and returns a
 * web Response, so the same file runs in the local dev server (dev.mjs) and in a
 * Supabase Edge Function (supabase/functions/epc).
 *
 *   POST { postcode: 'BS6 5BE' }          -> { homes: [{ id, address, band, date }] }
 *   POST { certificate: '1111-2222-...' } -> { home: { ...the few fields we use } }
 *
 * It takes a POST because hosts log web addresses, and a postcode or certificate
 * number in one would end up in those logs.
 *
 * It stores and logs nothing. Certificates are personal data, so only the fields
 * the estimate needs are passed on.
 *
 * API docs: https://get-energy-performance-data.communities.gov.uk/api-technical-documentation
 */

const API = 'https://api.get-energy-performance-data.communities.gov.uk';

const ORIGINS = [
  'https://timcmaxwell.com',
  'https://www.timcmaxwell.com',
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];

const POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/;
const CERTIFICATE = /^\d{4}(-\d{4}){4}$/;

export async function handleEpc(request, { token, fetchImpl = fetch, needOrigin = false } = {}) {
  const origin = request.headers.get('origin') || '';
  const allowed = origin ? ORIGINS.some(o => (o instanceof RegExp ? o.test(origin) : o === origin)) : !needOrigin;
  const reply = (status, body) => new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      vary: 'Origin',
      ...(origin && allowed ? {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'POST, OPTIONS',
        'access-control-allow-headers': 'accept, apikey, authorization, content-type',
      } : {}),
    },
  });

  if (!allowed) return reply(403, { error: 'origin' });
  if (request.method === 'OPTIONS') return reply(204, null);
  if (request.method !== 'POST') return reply(405, { error: 'method' });
  if (!token) return reply(503, { error: 'not_configured' });

  const asked = await request.json().catch(() => null) || {};
  const postcode = String(asked.postcode || '').toUpperCase().replace(/\s+/g, '');
  const certificate = String(asked.certificate || '');

  const call = async (path) => {
    const res = await fetchImpl(API + path, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
      signal: AbortSignal.timeout(12000),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`EPC API ${res.status}`);
    return (await res.json()).data;
  };

  try {
    if (POSTCODE.test(postcode)) {
      const spaced = `${postcode.slice(0, -3)} ${postcode.slice(-3)}`;
      const found = await call(`/api/domestic/search?postcode=${encodeURIComponent(spaced)}&page_size=5000`);
      return reply(200, { homes: latestPerHome(found || []) });
    }
    if (CERTIFICATE.test(certificate)) {
      const raw = await call(`/api/certificate?certificate_number=${certificate}`);
      return raw ? reply(200, { home: readCertificate(raw) }) : reply(404, { error: 'not_found' });
    }
    return reply(400, { error: 'bad_request' });
  } catch {
    return reply(502, { error: 'upstream' });
  }
}

/* A home often has several certificates. Keep the newest one for each. */
export function latestPerHome(results) {
  const newest = new Map();
  for (const r of results) {
    const lines = [r.addressLine1, r.addressLine2, r.addressLine3, r.addressLine4].filter(Boolean);
    const address = tidyAddress(lines.join(', '));
    const key = r.uprn ? `u${r.uprn}` : address.toLowerCase().replace(/[^a-z0-9]/g, '');
    const date = String(r.registrationDate || '').slice(0, 10);
    if (!newest.has(key) || newest.get(key).date < date) {
      newest.set(key, { id: r.certificateNumber, address, band: r.currentEnergyEfficiencyBand || null, date });
    }
  }
  // Now and then one home has two property references. Nobody could tell two
  // identical addresses apart in a list, so keep the newest of those as well.
  const byAddress = new Map();
  for (const h of newest.values()) {
    const key = h.address.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!byAddress.has(key) || byAddress.get(key).date < h.date) byAddress.set(key, h);
  }
  return [...byAddress.values()].sort((a, b) => a.address.localeCompare(b.address, 'en-GB', { numeric: true }));
}

/* "FLAT 2, 14, HIGH STREET" -> "Flat 2, 14 High Street". Leaves mixed case alone. */
export function tidyAddress(text) {
  const clean = text.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').trim()
    .replace(/(^|, )(\d+[a-z]?(?:-\d+[a-z]?)?), (?=[a-z])/gi, '$1$2 ');
  if (/[a-z]/.test(clean.replace(/\b(flat|the|of)\b/g, ''))) return clean;
  return clean.toLowerCase()
    .replace(/(^|[\s,(-])([a-z])/g, (_, gap, c) => gap + c.toUpperCase())
    .replace(/\b(\d+)([a-z])\b/g, (_, n, c) => n + c.toUpperCase());
}

/* ---------- Reading a certificate ----------
 * The API returns whatever format was in force when the home was assessed, so
 * the same fact can sit in different places. test/epc.test.mjs runs this over
 * MHCLG's published sample of every domestic format. */

const text = v => (v && typeof v === 'object' ? text(v.value) : v == null ? '' : String(v));
const number = v => {
  const n = Number(v && typeof v === 'object' ? v.value : v);
  return v == null || !Number.isFinite(n) ? null : n;
};
const list = v => (Array.isArray(v) ? v : v ? [v] : []);

// Assessors' age letters, matched to the age groups in the usage data.
const AGES = {
  A: 'Pre 1919', B: 'Pre 1919', C: '1919 - 1944', D: '1945 - 1964', E: '1965 - 1982', F: '1965 - 1982',
  G: '1983 - 1992', H: '1983 - 1992', I: '1993 - 1999', J: '2000 - 2011', K: '2000 - 2011',
  L: '2012 onwards', M: '2012 onwards',
};
const ageFromYear = y => (y < 1919 ? 'Pre 1919' : y < 1945 ? '1919 - 1944' : y < 1965 ? '1945 - 1964'
  : y < 1983 ? '1965 - 1982' : y < 1993 ? '1983 - 1992' : y < 2000 ? '1993 - 1999' : y < 2012 ? '2000 - 2011' : '2012 onwards');

const FORMS = { 1: 'Detached', 2: 'Semi detached', 3: 'End terrace', 4: 'Mid terrace', 5: 'End terrace', 6: 'Mid terrace' };

export function readCertificate(raw) {
  const parts = list(raw.sap_building_parts);
  const main = parts.find(p => /main/i.test(text(p.identifier))) || parts[0] || {};
  const age = AGES[text(main.construction_age_band).toUpperCase()]
    || (number(main.construction_year) ? ageFromYear(number(main.construction_year)) : null);

  const dwelling = text(raw.dwelling_type);
  const property = number(raw.property_type);
  // The wording is what the householder sees on the certificate, so it wins over
  // the codes. Certificates in Wales can be in Welsh.
  let type = null;
  if (/flat|maisonette|fflat/i.test(dwelling) || (!dwelling && [2, 3].includes(property))) {
    type = ['Pre 1919', '1919 - 1944'].includes(age) ? 'Converted flat' : 'Purpose built flat';
  } else if (/bungalow|byngalo/i.test(dwelling) || (!dwelling && property === 1)) type = 'Bungalow';
  else if (/mid.?terrace|canol.{0,3}teras/i.test(dwelling)) type = 'Mid terrace';
  else if (/end.?terrace|pen.{0,3}teras/i.test(dwelling)) type = 'End terrace';
  else if (/semi|p[aâ]r\b/i.test(dwelling)) type = 'Semi detached';
  else if (/detached|ar wah/i.test(dwelling)) type = 'Detached';
  else type = FORMS[number(raw.built_form)] || null;

  const area = number(raw.total_floor_area)
    ?? (parts.flatMap(p => list(p.sap_floor_dimensions)).reduce((s, f) => s + (number(f.total_floor_area) || 0), 0) || null);

  const heatingText = list(raw.main_heating).map(h => text(h.description)).filter(Boolean);
  const energy = raw.sap_energy_source || {};
  const rhi = raw.renewable_heat_incentive || {};
  const newDwelling = rhi.rhi_new_dwelling || {};
  const space = number(rhi.space_heating_existing_dwelling) ?? number(newDwelling.space_heating);
  const water = number(rhi.water_heating) ?? number(newDwelling.water_heating);
  const smart = text(energy.electricity_smart_meter_present).toLowerCase();

  return {
    band: text(raw.current_energy_efficiency_band) || null,
    potentialBand: text(raw.potential_energy_efficiency_band) || null,
    date: text(raw.registration_date).slice(0, 10) || null,
    dwelling: dwelling || null,
    type,
    age,
    area: area ? Math.round(area) : null,
    rooms: number(raw.habitable_room_count),
    heating: readHeating(heatingText),
    heatingText: heatingText[0] || null,
    heatDemand: space != null && water != null ? Math.round(space + water) : null,
    smartMeter: smart === 'true' || smart === 'y' ? true : null,
    parts: readParts(raw),
    improvements: list(raw.suggested_improvements).map(readImprovement)
      .filter((x, i, all) => x && all.findIndex(y => y?.name === x.name) === i).slice(0, 8),
  };
}

export function readHeating(descriptions) {
  const all = descriptions.join(' | ').toLowerCase();
  const first = (descriptions[0] || '').toLowerCase();
  if (/^sap\d*:/.test(first)) return null; // a placeholder some 2000s software left behind
  if (/heat pump|pwmp gwres/.test(all)) return 'heatpump';
  if (/community|communal|district|cymunedol/.test(first)) return 'communal';
  if (/storage|st[oô]r/.test(first)) return 'storage';
  if (/lpg|bottled gas|\boil\b|olew|coal|\bglo\b|anthracite|wood|solid|smokeless|biomass|b30|biofuel/.test(first)) return 'other';
  if (/gas|nwy/.test(first)) return 'gas';
  if (/electric|portable|trydan/.test(first)) return 'electric';
  return first ? 'other' : null;
}

// MHCLG's own names for its improvement codes, shortened where they are jargon.
const IMPROVEMENTS = {
  1: 'Insulate the hot water cylinder', 2: 'More hot water cylinder insulation', 3: 'More hot water cylinder insulation',
  4: 'Hot water cylinder thermostat', 5: 'Loft insulation to 270 mm', 6: 'Cavity wall insulation',
  7: 'Internal or external wall insulation', 8: 'Double glazing', 9: 'Secondary glazing', 10: 'Draught proofing',
  11: 'Better heating controls', 12: 'Better heating controls', 13: 'Better heating controls', 14: 'Better heating controls',
  15: 'Better heating controls', 16: 'Zoned heating controls', 17: 'Better heating controls', 18: 'Better heating controls',
  19: 'Solar water heating', 20: 'New condensing boiler', 27: 'Gas condensing boiler', 28: 'Condensing oil boiler',
  29: 'Gas condensing boiler', 34: 'Solar panels', 35: 'Low energy lighting', 37: 'New condensing boiler',
  38: 'New condensing boiler', 40: 'New condensing boiler', 45: 'Flat roof insulation', 46: 'Room-in-roof insulation',
  47: 'Floor insulation', 48: 'Insulated external doors', 49: 'Shower heat recovery', 50: 'Flue gas heat recovery',
  51: 'Heat pump', 52: 'Heat pump with underfloor heating', 55: 'External and cavity wall insulation',
  56: 'Replacement glazing', 57: 'Floor insulation (suspended floor)', 58: 'Floor insulation (solid floor)',
  59: 'High heat retention storage heaters', 60: 'High heat retention storage heaters',
  61: 'High heat retention storage heaters', 62: 'High heat retention storage heaters', 63: 'Party wall insulation',
  65: 'External wall insulation', 66: 'Internal and cavity wall insulation', 70: 'Water heating controls',
  72: 'Battery for solar panels', 73: 'Solar diverter for hot water', 75: 'Heat pump', 76: 'Heat pump with underfloor heating',
};

// Wording on certificates from before the codes above were used.
const PLAIN = {
  'Replace single glazed windows with low-E double glazing': 'Double glazing',
  'Replace boiler with Band A condensing boiler': 'New condensing boiler',
  'Increase hot water cylinder insulation to 160 mm': 'More hot water cylinder insulation',
};

function readImprovement(i) {
  const code = number(i.improvement_details?.improvement_number);
  const name = IMPROVEMENTS[code] || text(i.improvement_summary);
  if (!name) return null;
  const saving = number(i.typical_saving);
  return {
    code,
    name: PLAIN[name.replace('?', ' ')] || name,
    cost: tidyCost(i.indicative_cost),
    saving: saving > 0 ? Math.round(saving) : null, // pounds a year, at the prices of the day
    after: number(i.energy_performance_rating), // the home's score once this and everything above it is done
  };
}

/* What the home is made of, and how the assessor rated it: 1 is very poor, 5 is
 * very good, null is not rated. A home with an extension lists its walls and
 * roofs more than once, main part first, so the first is the one we show. */
const PARTS = [
  ['roof', 'roofs'], ['walls', 'walls'], ['windows', 'window', 'windows'], ['floor', 'floors'],
  ['heating', 'main_heating'], ['water', 'hot_water'], ['lighting', 'lighting'],
];
function readParts(raw) {
  return PARTS.map(([part, ...keys]) => {
    const found = keys.flatMap(k => list(raw[k])).find(x => tidyPart(text(x?.description)));
    if (!found) return null;
    const rating = number(found.energy_efficiency_rating);
    return { part, what: tidyPart(text(found.description)), rating: rating >= 1 && rating <= 5 ? rating : null };
  }).filter(Boolean);
}

/* "Solid brick, as built, no insulation (assumed)" -> "Solid brick, no insulation" */
export function tidyPart(description) {
  const clean = description.replace(/\s+/g, ' ').trim();
  if (!clean || /^sap\d*:|^n\/?a$/i.test(clean)) return null;
  if (/(dwelling|premises|property)\)? above/i.test(clean)) return 'Another home above';
  if (/(dwelling|premises|property)\)? below/i.test(clean)) return 'Another home below';
  const u = clean.match(/thermal transmittance\D*([\d.]+)/i);
  if (u) return `Insulated to ${Number(u[1])} W/m²K`; // new homes get a number instead of a description
  const bulbs = clean.match(/^low energy lighting in (all|\d+%)/i);
  if (bulbs) return bulbs[1] === 'all' ? 'All low energy bulbs' : `${bulbs[1]} low energy bulbs`;
  const tidy = clean.replace(/\s*\((assumed|rhagdybiaeth)\)/gi, '').replace(/, as built(?=,|$)/i, '').replace(/ ?(\d+)\+? ?mm/g, ' $1 mm').trim();
  return tidy.charAt(0).toUpperCase() + tidy.slice(1);
}

/* Older certificates have a mangled pound sign ("?350 - ?450") or none ("14,000"). */
export function tidyCost(cost) {
  const amounts = text(cost).match(/\d[\d,]*(\.\d+)?/g);
  return amounts ? amounts.slice(0, 2).map(a => `£${Number(a.replace(/,/g, '')).toLocaleString('en-GB')}`).join(' to ') : null;
}
