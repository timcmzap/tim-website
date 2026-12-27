/* Which grants and discounts a home might get.
 *
 * Every rule here was read off the linked GOV.UK, Welsh Government or mygov.scot
 * page on the date below. When one changes, change the rule and the date.
 * A scheme disappears from the page by itself after its `until` date.
 *
 * Nothing here can confirm a grant: only the scheme can. So the strongest answer
 * is "looks likely". */

export const CHECKED = '2026-12-27';

const YES = 'likely', MAYBE = 'maybe', NO = 'no';
const PENSION_BORN = '27 June 1960';

/* home: { country, heating, band, type, epcExpired }
 * you:  { tenure: own|rent|social, benefits, lowIncome, pension, ev } (null = not answered)
 * Each scheme returns [status, reason]. */
const SCHEMES = [
  {
    id: 'bus',
    name: 'Boiler Upgrade Scheme',
    in: ['England', 'Wales'],
    amount: ({ heating }) => (heating === 'other' ? 'Up to £9,000' : '£7,500'),
    what: ({ heating }) => (heating === 'other'
      ? 'Towards an air or ground source heat pump. It includes an extra £1,500 until March 2027 for homes leaving oil or LPG with no mains gas.'
      : 'Towards an air or ground source heat pump. The installer applies and takes it off your quote.'),
    url: 'https://www.gov.uk/apply-boiler-upgrade-scheme',
    test: ({ heating, type }, { tenure }) => {
      if (tenure === 'social') return [NO, 'Not for social housing'];
      if (tenure === 'rent') return [NO, 'Your landlord would have to apply'];
      if (heating === 'heatpump') return [NO, 'You already have a heat pump'];
      if (heating === 'communal') return [NO, 'Your heating is shared with other homes'];
      if (!tenure) return [MAYBE, 'If you own your home'];
      if (/flat/i.test(type || '')) return [MAYBE, 'You own your home, but a flat needs room outside for the unit'];
      return [YES, 'You own your home and don’t have a heat pump yet'];
    },
  },
  {
    id: 'wh-local',
    name: 'Warm Homes: Local Grant',
    in: ['England'],
    amount: () => 'Free work',
    what: () => 'Insulation, solar panels, a heat pump or better controls, arranged and paid for by your council if it has funding left.',
    url: 'https://www.gov.uk/apply-warm-homes-local-grant',
    phone: '0800 098 7950',
    test: ({ band }, { tenure, benefits, lowIncome }) => {
      if (tenure === 'social') return [NO, 'Not for social housing'];
      if (band && 'ABC'.includes(band)) return [NO, `Your home is already band ${band}, and it’s for D to G`];
      const home = band ? `Your home is band ${band}` : 'If your home is band D to G';
      if (benefits || lowIncome) {
        const you = lowIncome ? 'your household income is £36,000 or less' : 'someone at home gets benefits';
        return [band ? YES : MAYBE, band ? `${home} and ${you}` : `${home}, as ${you}`];
      }
      if (benefits === false && lowIncome === false) return [MAYBE, 'Only if your postcode is on the list. Some areas qualify at any income'];
      return [MAYBE, `${home}. It also depends on income, benefits or postcode`];
    },
  },
  {
    id: 'nest',
    name: 'Nest',
    in: ['Wales'],
    amount: () => 'Free work',
    what: () => 'Free advice for anyone, and possibly free insulation, solar panels or a heat pump.',
    url: 'https://www.gov.wales/get-help-energy-efficiency-your-home-nest',
    phone: '0808 808 2244',
    test: (_, { tenure, benefits, lowIncome }) => {
      if (tenure === 'social') return [MAYBE, 'The advice is free for everyone in Wales. Ask your landlord about the improvements'];
      if (benefits || lowIncome) return [YES, 'Worth a call, given your income or benefits'];
      return [MAYBE, 'The advice is free for everyone in Wales. Improvements depend on your situation'];
    },
  },
  {
    id: 'hes',
    name: 'Home Energy Scotland Grant and Loan',
    in: ['Scotland'],
    amount: () => 'Up to £7,500',
    what: () => 'A grant towards a heat pump or insulation, with an interest-free loan on top if you need it.',
    url: 'https://www.homeenergyscotland.org/home-energy-scotland-grant-loan',
    test: ({ heating }, { tenure }) => {
      if (tenure === 'social' || tenure === 'rent') return [NO, 'It’s for homeowners'];
      if (!tenure) return [MAYBE, 'If you own your home'];
      return heating === 'heatpump' ? [MAYBE, 'You already have a heat pump, but insulation counts too'] : [YES, 'You own your home'];
    },
  },
  {
    id: 'whs',
    name: 'Warmer Homes Scotland',
    in: ['Scotland'],
    amount: () => 'Funded work',
    what: () => 'Heating and insulation for homes that struggle with the cost of keeping warm.',
    url: 'https://www.mygov.scot/funding-energy-saving-improvements',
    test: (_, { tenure, benefits, lowIncome }) => {
      if (tenure === 'social') return [NO, 'Not for social housing'];
      if (benefits) return [MAYBE, 'You get benefits. The rest depends on your home'];
      if (benefits === false && lowIncome === false) return [NO, 'It’s for households on certain benefits'];
      return [MAYBE, 'If someone at home gets certain benefits'];
    },
  },
  {
    id: 'whd',
    name: 'Warm Home Discount',
    in: ['England', 'Wales', 'Scotland'],
    until: '2027-03-31',
    amount: () => '£150',
    what: ({ country }) => (country === 'Scotland'
      ? 'Taken off your electricity bill. Some people get it automatically, others apply to their supplier.'
      : 'Taken off your electricity bill. You should get a letter by early January. If not, call before 26 February 2027.'),
    url: 'https://www.gov.uk/the-warm-home-discount-scheme',
    phone: '0800 030 9322',
    test: (_, { benefits }) => {
      if (benefits === false) return [NO, 'It’s for households on certain benefits'];
      if (benefits) return [YES, 'If you had the benefit, and your name on the bill, on 23 August 2026'];
      return [MAYBE, 'If you get Universal Credit, Pension Credit, Housing Benefit or income-related ESA'];
    },
  },
  {
    id: 'wfp',
    name: 'Winter Fuel Payment',
    in: ['England', 'Wales'],
    until: '2027-03-31',
    amount: () => '£100 to £300',
    what: () => 'Usually paid without applying. If your own income is over £35,000, it’s taken back through tax.',
    url: 'https://www.gov.uk/winter-fuel-payment',
    test: (_, { pension }) => {
      if (pension === false) return [NO, `It’s for people born on or before ${PENSION_BORN}`];
      return pension ? [YES, 'Someone at home is old enough'] : [MAYBE, `If someone at home was born on or before ${PENSION_BORN}`];
    },
  },
  {
    id: 'pawhp',
    name: 'Pension Age Winter Heating Payment',
    in: ['Scotland'],
    until: '2027-03-31',
    amount: () => 'Yearly payment',
    what: () => 'Scotland’s version of the Winter Fuel Payment, usually paid without applying.',
    url: 'https://www.mygov.scot/pension-age-winter-heating-payment',
    test: (_, { pension }) => {
      if (pension === false) return [NO, 'It’s for people over State Pension age'];
      return pension ? [YES, 'Someone at home is old enough'] : [MAYBE, 'If someone at home is over State Pension age'];
    },
  },
  {
    id: 'cwp',
    name: 'Cold Weather Payment',
    in: ['England', 'Wales'],
    until: '2027-03-31',
    amount: () => '£25 a week',
    what: () => 'Paid automatically for each seven-day spell of freezing weather in your area.',
    url: 'https://www.gov.uk/cold-weather-payment',
    test: (_, { benefits }) => {
      if (benefits === false) return [NO, 'It’s for households on certain benefits'];
      return benefits ? [MAYBE, 'You get benefits, but only some count'] : [MAYBE, 'If you get certain benefits'];
    },
  },
  {
    id: 'evcp',
    name: 'EV chargepoint grant',
    in: ['England', 'Wales', 'Scotland'],
    amount: () => 'Up to £500',
    what: () => 'Covers 75% of the cost of a home charger, up to £500.',
    url: 'https://www.gov.uk/electric-vehicle-chargepoint-grant-household',
    test: ({ type }, { ev, tenure }) => {
      if (!ev) return [NO, 'It’s for people with an electric car'];
      if (tenure === 'own' && !/flat/i.test(type || '')) return [NO, 'It’s for renters and people who own a flat'];
      return [MAYBE, 'If you rent or own a flat, and have your own off-street parking'];
    },
  },
  {
    id: 'loan',
    name: 'Warm Homes Loan',
    in: ['England', 'Wales', 'Scotland'],
    amount: () => 'A loan',
    what: () => 'For solar panels, batteries or a heat pump. It comes from a lender and you pay it back.',
    url: 'https://www.gov.uk/warm-homes-loan-scheme',
    test: (_, { tenure }) => {
      if (tenure === 'rent' || tenure === 'social') return [NO, 'It’s for homeowners'];
      return [MAYBE, tenure ? 'You own your home. The lender decides the rest' : 'If you own your home'];
    },
  },
];

export function findGrants(home, you = {}, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  // An expired certificate no longer proves the band.
  const facts = { ...home, band: home.epcExpired ? null : home.band };
  const all = SCHEMES
    .filter(s => s.in.includes(home.country) && (!s.until || s.until >= today))
    .map(s => {
      const [status, why] = s.test(facts, you);
      return { id: s.id, name: s.name, amount: s.amount(facts), what: s.what(facts), url: s.url, phone: s.phone || null, status, why };
    });
  return {
    open: [...all.filter(g => g.status === YES), ...all.filter(g => g.status === MAYBE)],
    ruledOut: all.filter(g => g.status === NO),
  };
}
