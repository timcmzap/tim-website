/* How much energy a home probably uses.
 *
 * Two sources:
 *   1. DESNZ's NEED tables: metered use for homes of the same type, age, size and
 *      region (data/usage-*.json). Always used.
 *   2. The heat demand on the home's EPC, when there is one, corrected for the
 *      known gap between EPCs and real meters.
 * With an EPC the gas figure is halfway between the two.
 *
 * No DOM in here, so it can be tested with `node --test`. */

/* DESNZ's EPC accuracy study (2026): in gas-heated homes metered use was 6.6%
 * under the EPC in band C, 34.3% in band E and 16% on average. Electrically
 * heated: 20.7% in C, 41.2% in D, 31.4% on average. The study gives no figure for
 * the bands in between, so D uses the average, and F and G use E's. */
export const REAL_WORLD = {
  gas: { A: 1, B: 1, C: 0.934, D: 0.84, E: 0.657, F: 0.657, G: 0.657 },
  electric: { A: 0.793, B: 0.793, C: 0.793, D: 0.588, E: 0.686, F: 0.686, G: 0.686 },
};

/* NEED 2024 medians by number of adults, against the median for all homes.
 * More adults also means a bigger home, which is already counted, so the effect
 * is softened with an exponent. The exponents are my judgement. */
const ADULTS = {
  electricity: { median: 2538, by: [1945, 2809, 3244, 3690, 4069], soften: 0.8 },
  gas: { median: 10012, by: [8482, 10545, 11499, 12664, 14397], soften: 0.5 },
};

export const BOILER = 0.85; // heat out for gas in
export const HEAT_PUMP = 2.8; // heat out for electricity in, typical UK air source
export const EV_MILES = 7000; // a year, unless they say otherwise
export const MILES_PER_KWH = 3.5; // what Octopus assumes too

export function adultFactor(fuel, adults) {
  if (!adults) return 1;
  const a = ADULTS[fuel];
  return (a.by[Math.min(adults, 5) - 1] / a.median) ** a.soften;
}

/* EPCs count habitable rooms, not bedrooms. Living rooms are in there too. */
export function bedroomsFrom(rooms, area) {
  if (rooms) return rooms <= 2 ? 1 : rooms === 3 ? 2 : rooms <= 5 ? 3 : rooms === 6 ? 4 : 5;
  if (area) return area < 50 ? 1 : area < 75 ? 2 : area < 105 ? 3 : area < 150 ? 4 : 5;
  return null;
}

/* The closest match in the regional table, loosening age, then size. */
export function lookUp(table, { type, age, beds }) {
  const t = type || 'Semi detached';
  for (const key of [`${t}|${age}|${beds}`, `${t}|*|${beds}`, `${t}|${age}|*`, `${t}|*|*`]) {
    const row = table[key];
    if (row && row[1] != null && row[4] != null) return row;
  }
  return null;
}

const round = n => Math.round(n / 10) * 10;

/* home: { type, age, beds|rooms|area, heating, heatDemand, band }
 * people: { adults, ev, miles }
 * Returns kWh a year, split by what it is for so tariffs can price each part. */
export function estimateUsage(table, home, people = {}) {
  const beds = home.beds || bedroomsFrom(home.rooms, home.area);
  const row = lookUp(table, { ...home, beds });
  if (!row) return null;
  const [gLow, gMid, gHigh, eLow, eMid, eHigh, , eStorage] = row;

  const base = eMid * adultFactor('electricity', people.adults);
  const gasPeople = adultFactor('gas', people.adults);
  const heating = home.heating || 'gas';
  const electricHeat = ['electric', 'storage'].includes(heating);
  const gap = REAL_WORLD[electricHeat ? 'electric' : 'gas'][home.band] ?? (electricHeat ? 0.686 : 0.84);

  // Heat the home needs in a year, before the heating system's own efficiency.
  const similarHeat = gMid * BOILER;
  const epcHeat = home.heatDemand ? home.heatDemand * gap : null;

  let gas = 0;
  let heat = 0; // electricity used for heating
  if (heating === 'gas') {
    gas = (epcHeat ? (epcHeat / BOILER + gMid) / 2 : gMid) * gasPeople;
  } else if (heating === 'heatpump') {
    heat = ((epcHeat ? (epcHeat + similarHeat) / 2 : similarHeat) / HEAT_PUMP) * gasPeople;
  } else if (electricHeat) {
    const similar = Math.max((eStorage || 0) - eMid, similarHeat * 0.4);
    heat = (epcHeat ? (epcHeat + similar) / 2 : similar) * gasPeople;
  }
  const ev = people.ev ? (people.miles || EV_MILES) / MILES_PER_KWH : 0;

  return {
    electricity: round(base + heat + ev),
    gas: round(gas),
    parts: { base, heat, ev },
    // The middle half of similar homes on gas. Only shown where it is like for like.
    range: heating === 'gas' ? { gas: [gLow, gHigh], electricity: [eLow, eHigh] } : null,
    usedEpc: Boolean(epcHeat) && ['gas', 'heatpump', 'electric', 'storage'].includes(heating),
  };
}

/* When someone types in the numbers from their bill, keep the split in proportion. */
export function withBill(estimate, bill) {
  const out = { ...estimate, parts: { ...estimate.parts }, fromBill: true };
  if (bill.electricity) {
    const total = estimate.parts.base + estimate.parts.heat + estimate.parts.ev;
    for (const k of Object.keys(out.parts)) out.parts[k] *= bill.electricity / total;
    out.electricity = bill.electricity;
  }
  if (bill.gas != null) out.gas = bill.gas;
  return out;
}

export async function loadUsageTable(region) {
  const slug = region.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
  const res = await fetch(new URL(`../data/usage-${slug}.json`, import.meta.url));
  if (!res.ok) throw new Error(`usage data for ${region}`);
  return res.json();
}
