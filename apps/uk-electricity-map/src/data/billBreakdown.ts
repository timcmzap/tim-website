/**
 * BILL BREAKDOWN — an illustrative split of a business electricity rate.
 *
 * There is no official published breakdown of a non-domestic bill. This one is
 * built from the bottom up for a notional site, using published rates where
 * they exist, and it says which parts are estimates. The caveat is shown
 * wherever the numbers are and must stay.
 *
 * The site: one 11 kV half-hourly supply, 1,000 MWh a year, smallest HV band.
 *
 *   Renewables Obligation  0.472 ROC/MWh x £69.34            = 3.27p   published
 *   CfD                    £5.529/MWh, Q4 2026               = 0.55p   published
 *   Nuclear RAB            £3.754 rising to £5.151/MWh       = 0.45p   published
 *   Capacity Market, FiT, AAHEDC                             ~ 1.5p    estimate
 *   CCL                    2026/27 main rate                 = 0.80p   published
 *   TNUoS                  £46.15/day x 365 / 1,000 MWh, plus
 *                          the locational part               ~ 1.9p    part published
 *   BSUoS                  reported £12.49/MWh, Oct 26-Mar 27 = 1.25p  secondary source
 *   DUoS                   varies by region and time of use  ~ 2.4p    estimate
 *   Metering                                                 ~ 0.25p   estimate
 *   Supplier and broker                                      ~ 1.45p   estimate
 *   Wholesale and losses   the remainder of 24p              ~ 10.3p   remainder
 *
 * Total: 24p, close to the DESNZ Q3 2026 non-domestic average of 24.18p.
 */

export type Basis = 'published' | 'part' | 'estimate';
export type BillSegment = {
  nodeId: string;
  label: string;
  /** Share of the rate before VAT. The segments total 100. */
  percent: number;
  note: string;
  basis: Basis;
  /** Shared by the bar, the arcs and the zones on the map. */
  color: string;
};

export const basisLabel: Record<Basis, string> = {
  published: 'Mostly published rates',
  part: 'Part published, part estimate',
  estimate: 'Estimate',
};

export const billBreakdown = {
  caveat:
    'No official breakdown of a business bill exists, and real proportions vary with size, voltage, region, pattern of use and the day the contract was signed. Use this to see what matters. Never use it to price a site.',
  method:
    'Built up for a notional 11 kV site using 1,000 MWh a year in the smallest high-voltage band. Renewables Obligation, CfD, nuclear RAB and CCL use published 2026/27 rates. Transmission uses NESO’s draft 2027/28 band tariff. Distribution, metering, supplier costs and the smaller levies are estimates, and wholesale is what remains of a 24p rate. That leaves about 10.3p for energy, which reflects contracts bought earlier: at late 2026 forward prices of 11.5p to 12.7p, a new contract would cost more and energy would be a larger share.',
  ratePencePerKwh: 24,
  vat: 'VAT at 20% is added to all of it, including the Climate Change Levy. Small supplies, up to 33 kWh a day or 1,000 kWh a month, pay 5% VAT and no CCL.',
  segments: [
    { nodeId: 'wholesale-market', label: 'Wholesale energy', percent: 43, basis: 'estimate', color: '#E07A3F', note: 'The electricity itself, usually bought well ahead, including energy lost in the wires.' },
    { nodeId: 'levies', label: 'Policy levies', percent: 24, basis: 'part', color: '#3E9B74', note: 'Renewables Obligation, Contracts for Difference, Capacity Market, nuclear RAB, Feed-in Tariffs and AAHEDC.' },
    { nodeId: 'duos', label: 'Distribution (DUoS)', percent: 10, basis: 'estimate', color: '#D9A520', note: 'The local network, including the capacity charge. Depends heavily on region and time of use.' },
    { nodeId: 'tnuos', label: 'Transmission (TNUoS)', percent: 8, basis: 'part', color: '#3F7FD6', note: 'The high-voltage grid. Mostly a fixed daily charge set by band, and rising.' },
    { nodeId: 'bsuos', label: 'Balancing (BSUoS)', percent: 5, basis: 'part', color: '#8A63C7', note: 'NESO’s cost of keeping supply and demand matched and circuits within limits.' },
    { nodeId: 'ccl-vat', label: 'Climate Change Levy', percent: 3, basis: 'published', color: '#C44E72', note: '0.801p per kWh in 2026/27, with 92% off under a Climate Change Agreement.' },
    { nodeId: 'mop', label: 'Metering and data', percent: 1, basis: 'estimate', color: '#8D9499', note: 'Meter operator and data services, itemised or folded into the rate.' },
    { nodeId: 'supplier', label: 'Supplier and broker', percent: 6, basis: 'estimate', color: '#6B6158', note: 'Operating cost, risk premium, margin and any broker commission.' },
  ] as BillSegment[],
  source: 'https://assets.publishing.service.gov.uk/media/6b2299f2151adcdc01d0c938/Quarterly_Energy_Prices_December_2026.pdf',
  sourceLabel: 'Average rate: DESNZ, Quarterly Energy Prices, December 2026. Components: see method',
  verifiedOn: '2026-12-27',
};

export const segmentFor = (nodeId: string) => billBreakdown.segments.find((s) => s.nodeId === nodeId);
