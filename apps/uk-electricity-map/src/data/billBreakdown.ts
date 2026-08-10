/**
 * ============================================================================
 * BILL ANATOMY — illustrative breakdown of a business electricity rate
 * ============================================================================
 *
 * ⚠️  READ THIS BEFORE CHANGING ANYTHING ⚠️
 *
 * There is no official published breakdown of a non-domestic electricity bill.
 * Ofgem publishes one for the domestic price cap, but the price cap does not
 * apply to businesses, and business rates vary enormously by size, voltage,
 * region, consumption shape and when the contract was struck. Anyone who shows
 * you a definitive pie chart of "the" business bill has made it up.
 *
 * So this file is explicitly an ILLUSTRATIVE MODEL, and the UI labels it as
 * one. It exists to convey proportions — that wholesale energy is well under
 * half, that networks and policy together are the larger share — not to price
 * anybody's site. The `caveat` string below is rendered prominently in the
 * bill-anatomy view and must not be removed.
 *
 * HOW THE MODEL WAS BUILT
 * -----------------------
 * 1. The overall split is anchored on published market commentary that
 *    non-commodity costs make up roughly 60% of a typical 2026 business
 *    electricity bill, leaving roughly 40% for wholesale energy.
 * 2. CCL is calculated, not assumed: the 2026/27 main rate of 0.801p/kWh
 *    against an illustrative delivered rate of ~25p/kWh is ~3%.
 * 3. The remaining non-commodity share is apportioned across network, policy,
 *    balancing, metering and supplier elements in the order of magnitude these
 *    normally take on a half-hourly non-domestic bill.
 *
 * Percentages are of the delivered rate BEFORE VAT. VAT is then charged at 20%
 * on the whole lot (see the `vat` note below).
 *
 * TO UPDATE: change the percentages, update `verifiedOn`, and — if the basis
 * changes — update `method` and `caveat` too. Nothing else needs rebuilding.
 */

export type BillSegment = {
  /** Matches a node id in content.ts, so a segment can link back into the scene. */
  nodeId: string;
  label: string;
  /** Percentage of the delivered p/kWh rate, excluding VAT. Should total 100. */
  percent: number;
  /** One line explaining what this segment pays for. */
  note: string;
  /** CSS custom property or literal colour used for this segment. */
  colorVar: string;
};

export const billBreakdown: {
  caveat: string;
  method: string;
  illustrativeRatePencePerKwh: number;
  vat: string;
  segments: BillSegment[];
  source: string;
  sourceLabel: string;
  verifiedOn: string;
} = {
  caveat:
    'Illustrative only. There is no official breakdown of a business electricity bill, and real proportions vary widely by site size, voltage, region, consumption shape and when the contract was signed. Use this to understand proportions, never to price a site.',

  method:
    'Anchored on published commentary that non-commodity costs are around 60% of a typical 2026 business bill. CCL is calculated from the 2026/27 main rate of 0.801p/kWh against the illustrative delivered rate. Remaining non-commodity share apportioned across network, policy, balancing, metering and supplier elements.',

  /** The notional delivered rate the percentages are expressed against, excluding VAT. */
  illustrativeRatePencePerKwh: 25,

  vat: 'VAT at 20% is charged on top of everything below, including the Climate Change Levy. A 5% reduced rate applies to qualifying use and to supplies of no more than 33 kWh per day or 1,000 kWh per month.',

  segments: [
    {
      nodeId: 'wholesale-market',
      label: 'Wholesale energy',
      percent: 40,
      note: 'The electricity itself, bought forward by your supplier over months rather than on the day you use it.',
      colorVar: 'var(--accent)',
    },
    {
      nodeId: 'tnuos',
      label: 'Transmission (TNUoS)',
      percent: 13,
      note: 'Building and maintaining the high-voltage network. The fastest-rising element on most business bills.',
      colorVar: 'var(--accent-2)',
    },
    {
      nodeId: 'duos',
      label: 'Distribution (DUoS)',
      percent: 12,
      note: 'The local wires between the grid supply point and your building, including capacity charges.',
      colorVar: '#E8833A',
    },
    {
      nodeId: 'levies',
      label: 'Policy levies',
      percent: 20,
      note: 'Contracts for Difference, the Renewables Obligation, Feed-in Tariffs, the Capacity Market and AAHEDC.',
      colorVar: '#5B8C6A',
    },
    {
      nodeId: 'bsuos',
      label: 'Balancing (BSUoS)',
      percent: 4,
      note: 'The cost of keeping supply and demand matched second by second, including constraint payments.',
      colorVar: '#4A7C9B',
    },
    {
      nodeId: 'ccl-vat',
      label: 'Climate Change Levy',
      percent: 3,
      note: '0.801p per kWh from April 2026. A 92% discount applies with a Climate Change Agreement.',
      colorVar: '#8A6BA8',
    },
    {
      nodeId: 'mop',
      label: 'Metering and data',
      percent: 2,
      note: 'Meter operator, data collection and aggregation. Sometimes itemised, sometimes buried in the unit rate.',
      colorVar: '#9B8579',
    },
    {
      nodeId: 'supplier-quote',
      label: 'Supplier margin, risk and broker commission',
      percent: 6,
      note: 'Shape, volume, credit and imbalance risk, the supplier\'s margin, and any broker uplift baked into the rate.',
      colorVar: '#6E6259',
    },
  ],

  source: 'https://www.gov.uk/guidance/climate-change-levy-rates',
  sourceLabel:
    'CCL rate: HMRC. Overall split: derived — see method and caveat above.',
  verifiedOn: '2026-08-10',
};

/** Sanity check used by the UI and by tests: segments must total 100%. */
export const billSegmentTotal = billBreakdown.segments.reduce(
  (sum, s) => sum + s.percent,
  0,
);
