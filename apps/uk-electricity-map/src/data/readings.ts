/**
 * DATA LAYER — what happens to a meter reading, from the half hour it is taken
 * to the last time anyone is billed for it.
 *
 * All eight topics are on the tour, in order. It starts at the door of the meter
 * room, calls at the data company next door, and ends in Elexon's office. The
 * wall screens there draw each topic's figures: see world/screens.ts. If you
 * change an example number here, change it there too.
 */
import type { ContentNode } from './types';

const V = '2027-01-02';
/** On the fourth floor of Elexon's building. `x` is metres right of the screen, `back` metres in front of it. */
const office = (x: number, back: number, up = 2.15, fov = 42, aim = 0): ContentNode['view'] => ({ pos: [5188 + x, 15.6 + up, 134.1 + back], target: [5188 + aim, 15.6 + 1.82, 134.1], fov, inside: 11.5 });

export const readings: ContentNode[] = [
  {
    id: 'two-meters',
    mode: 'data',
    stop: 1,
    title: 'One half hour, two meters',
    short: 'Two meters',
    tag: 'Energy in, energy out',
    view: { pos: [5170.55, 1.62, 341.17], target: [5174.35, 1.44, 337.72], fov: 40 },
    pin: [5168, 13, 345],
    facts: [
      { k: 'Half hours in a day', v: '48' },
      { k: 'Power station’s meter', v: 'Counts what goes in' },
      { k: 'Your meter', v: 'Counts what you take out, and anything you send back' },
    ],
    summary:
      'This is the side door of a factory, and the box on the wall inside is its electricity meter. Take one half hour, from 5pm to 5.30pm. This meter counts what the factory takes out of the grid. Far away, a power station’s meter counts what it puts in. Nothing ties the two together. The power mixes with everyone else’s on the way, so nobody can say whose electricity lit which building. What the market has is two numbers with the same time on them, and millions more like them, 48 times a day. This tour follows one reading from here until someone is billed for it.',
    deeper:
      'Big power stations are read by Elexon’s own collection agent, and so are the points where the national grid feeds each region. Customers’ meters are read by separate companies, which is the longer route and the one this tour follows. Sites that export, such as a factory with solar on the roof, have that export settled by the half hour too.',
    jargon: [{ term: 'Settlement period', plain: 'One half hour. Number 1 starts at midnight, and number 35 is 5pm to 5.30pm.' }],
    mirror: 'site-supply',
    relatedIds: ['behind-the-meter', 'data-service', 'elexon'],
    source: 'https://www.elexon.co.uk/bsc/settlement/bsc-central-services/',
    sourceLabel: 'Elexon, BSC Central Services; Ofgem, half-hourly settlement decision',
    verifiedOn: V,
  },
  {
    id: 'metering-service',
    mode: 'data',
    stop: 2,
    title: 'Who looks after the meter',
    short: 'Metering Service',
    tag: 'Fits it and fixes it',
    view: { pos: [5176.75, 1.6, 340.5], target: [5174.1, 1.34, 337.92], fov: 50, inside: 3.9, swing: 0.16 },
    pin: [5240, 55, 338],
    facts: [
      { k: 'Used to be called', v: 'Meter operator (MOP)' },
      { k: 'Now', v: 'Metering Service, Smart or Advanced' },
      { k: 'Chosen by', v: 'You, or your supplier if you don’t' },
    ],
    summary:
      'Someone has to fit the meter, test it, seal it and mend it when it stops sending readings. That was the meter operator’s job. Under Market-wide Half Hourly Settlement, the reform now moving every customer onto half-hourly data, the role is called the Metering Service. Large sites have the Advanced version. Homes and small businesses have the Smart one. It looks after the equipment and leaves the numbers to someone else. A large customer can sign its own contract with one. If it doesn’t, the supplier appoints one for it. It’s worth knowing the name either way, because a meter that goes quiet is theirs to fix. The company in the picture is made up.',
    jargon: [
      { term: 'MHHS', plain: 'Market-wide Half Hourly Settlement: using real half-hourly data for every meter.' },
      { term: 'MSA / MSS', plain: 'Metering Service Advanced, for large sites. Metering Service Smart, for everyone else.' },
    ],
    mirror: 'behind-the-meter',
    relatedIds: ['behind-the-meter', 'data-service', 'mpan'],
    source: 'https://www.edfenergy.com/node/123582',
    sourceLabel: 'EDF, Changes to metering and data services under MHHS',
    verifiedOn: V,
  },
  {
    id: 'data-service',
    mode: 'data',
    stop: 3,
    title: 'Who reads it, and checks it',
    short: 'Data Service',
    tag: 'Collects and checks',
    view: { pos: [5090.7, 2.75, 322.9], target: [5090, 2.35, 312.1], fov: 42, inside: 15 },
    pin: [5066, 36, 312],
    facts: [
      { k: 'Used to be', v: 'Data collector and data aggregator' },
      { k: 'Now', v: 'One Data Service' },
      { k: 'Passes on', v: '48 readings a day for each meter' },
    ],
    summary:
      'The meter stores a reading for every half hour, and a Data Service collects them. It replaces two older roles, the data collector and the data aggregator. Its job is to fetch the readings, check them and pass on a full day with no gaps. If the connection drops, it estimates what is missing and sends the real figure when it turns up. Large sites have an Advanced Data Service, and homes and small businesses have a Smart one. Things with no meter, such as street lights, have their own. The screen shows a day at the factory with one reading missing. The company is made up, and so are its numbers. When a bill looks wrong, estimates are the first thing to check.',
    deeper:
      'Older meters only give a total every so often, so there is no half-hourly detail to collect. Elexon’s Load Shaping Service works out a typical day from similar customers who do have half-hourly data, and the total is spread across the day to match.',
    jargon: [
      { term: 'ADS / SDS', plain: 'Advanced Data Service and Smart Data Service.' },
      { term: 'Load shape', plain: 'The average daily pattern for a type of customer, used when there are no half-hourly readings.' },
    ],
    mirror: 'mop',
    relatedIds: ['metering-service', 'data-platform', 'mpan'],
    source: 'https://npowerbusinesssolutions.com/mhhs-glossary',
    sourceLabel: 'npower Business Solutions, MHHS glossary; EDF, MHHS glossary',
    verifiedOn: V,
  },
  {
    id: 'data-platform',
    mode: 'data',
    stop: 4,
    title: 'One shared pipe for every reading',
    short: 'Data platform',
    tag: 'The DIP',
    view: { pos: [5002, 30, 372], target: [5126, 3, 245], fov: 50 },
    pin: [5110, 62, 232],
    facts: [
      { k: 'Full name', v: 'Data Integration Platform' },
      { k: 'Managed by', v: 'Elexon' },
      { k: 'Carries', v: 'Messages between suppliers, services and Elexon' },
    ],
    summary:
      'Readings from every Data Service go through one shared system, the Data Integration Platform, or DIP. It works like a sorting office. A company posts a message once, and everyone entitled to it gets a copy. Your supplier needs it to understand what you used, and Elexon needs it for settlement. Elexon manages the platform. As customers move across, it takes over from an older network that passed files from company to company. On the map, the readings go from the data company to Elexon’s office across the road. In real life there are many data companies, in many places, and this is the step where all their readings come together.',
    jargon: [{ term: 'DTN', plain: 'Data Transfer Network: the older system the DIP is taking over from.' }],
    mirror: 'elexon',
    relatedIds: ['data-service', 'adding-up', 'codes'],
    source: 'https://elexon.co.uk/article/ofgem-confirms-elexon-will-operate-key-it-data-platform-to-support-mhhs',
    sourceLabel: 'Elexon, Data Integration Platform; EDF, MHHS glossary',
    verifiedOn: V,
  },
  {
    id: 'adding-up',
    mode: 'data',
    stop: 5,
    title: 'Adding it up, supplier by supplier',
    short: 'Adding up',
    tag: 'By supplier and region',
    view: office(-1.6, 9.3, 2.25, 44, 0.1),
    pin: [5150, 100, 150],
    facts: [
      { k: 'Done by', v: 'Elexon’s central systems' },
      { k: 'Sorted by', v: 'Supplier, region and half hour' },
      { k: 'Checked against', v: 'Energy that entered the region' },
    ],
    summary:
      'This is Elexon’s office. The real one is on the fourth floor of 350 Euston Road in London, and the building here is modelled on it. In Elexon’s systems, millions of readings become a short list of totals: how much each supplier’s customers used, in each region, in each half hour. An allowance is added for energy lost in the wires. Then comes a check. There are meters where the national grid feeds each region, so Elexon knows how much really went in. The two totals never quite match. Some readings are estimates, some meters are wrong and some power is stolen. So the suppliers’ figures are scaled until the region adds up. On the screen, the meters account for 400 MWh but 408 went in, so the totals go up by 2%.',
    jargon: [
      { term: 'GSP Group', plain: 'One of the 14 regions used for settlement. Each is fed by a set of grid supply points.' },
      { term: 'Group correction', plain: 'The scaling that makes the suppliers’ totals match the energy that entered the region.' },
    ],
    mirror: 'grid-supply-point',
    relatedIds: ['data-platform', 'contracted-used', 'elexon'],
    source: 'https://www.elexon.co.uk/bsc/settlement/gsp-group-correction-factors/',
    sourceLabel: 'Elexon, GSP Group Correction Factors',
    verifiedOn: V,
  },
  {
    id: 'contracted-used',
    mode: 'data',
    stop: 6,
    title: 'What was bought, and what was used',
    short: 'Bought and used',
    tag: 'The gap is imbalance',
    view: office(0.5, 8.6),
    pin: [4600, 100, -190],
    facts: [
      { k: 'Bought', v: 'Trades, locked before the half hour starts' },
      { k: 'Used', v: 'Meter readings, added up afterwards' },
      { k: 'The gap', v: 'Imbalance' },
    ],
    summary:
      'Suppliers buy power ahead of time, half hour by half hour, based on what they expect their customers to need. Those trades are reported to Elexon and locked just before each half hour begins. Once the meter data is in, the two can be compared. On the screen, the supplier bought 100 MWh for the half hour from 5pm and its customers used 103. It is 3 MWh short. Nobody’s lights went out, because NESO was balancing the whole system at the time and other people’s power filled the gap. That 3 MWh is the supplier’s imbalance. Generators are checked the same way, against what they sold.',
    jargon: [
      { term: 'Contract notification', plain: 'The message telling Elexon who sold how much to whom for each half hour. It leaves out the price.' },
      { term: 'Short / long', plain: 'Short: used more than you bought. Long: bought more than you used.' },
    ],
    mirror: 'wholesale-market',
    relatedIds: ['adding-up', 'imbalance-bill', 'supplier'],
    source: 'https://www.elexon.co.uk/bsc/settlement/',
    sourceLabel: 'Elexon, Settlement and invoicing',
    verifiedOn: V,
  },
  {
    id: 'imbalance-bill',
    mode: 'data',
    stop: 7,
    title: 'The imbalance bill',
    short: 'Imbalance bill',
    tag: 'One price, both ways',
    view: office(-2.3, 8.1, 2.05, 42, 0.15),
    pin: [5206, 60, 130],
    facts: [
      { k: 'Used more than you bought', v: 'You pay' },
      { k: 'Bought more than you used', v: 'You are paid' },
      { k: 'Price', v: 'One for each half hour' },
      { k: 'First bill', v: 'About a month later' },
    ],
    summary:
      'Each half hour has one imbalance price. A supplier that used more than it bought pays that price for the difference, and one that bought too much is paid it. At an example price of £80 per MWh, being 3 MWh short costs £240. So it isn’t always a charge, but it is always a risk, because the final price is only known afterwards. It comes from what NESO paid to balance the system in that half hour, and on a tight winter evening it can jump far above normal. Suppliers can’t avoid imbalance completely, so they build it into their prices. That is one reason steady, predictable customers are cheaper to supply.',
    deeper:
      'The price is set by the most expensive 1 MWh of balancing that is left once Elexon has filtered out actions taken for other reasons. When spare capacity runs very low, a scarcity price built on £6,000 per MWh can push it up. What comes in from everyone who was short rarely equals what goes out to everyone who was long, so the difference is shared among all the parties in proportion to their energy.',
    jargon: [
      { term: 'System price', plain: 'The official name for the imbalance price. It is also called the cash-out price.' },
      { term: 'RCRC', plain: 'Residual Cashflow Reallocation Cashflow: the sharing-out of whatever is left over.' },
    ],
    mirror: 'balancing-mechanism',
    relatedIds: ['contracted-used', 'settlement-runs', 'supplier'],
    source: 'https://elexon.co.uk/settlement/imbalance-pricing',
    sourceLabel: 'Elexon, Imbalance pricing and Trading charges',
    verifiedOn: V,
  },
  {
    id: 'settlement-runs',
    mode: 'data',
    stop: 8,
    title: 'Run it again, with better data',
    short: 'Settlement runs',
    tag: 'Days, then months',
    view: office(1.5, 9.1, 2.2, 42, -0.1),
    pin: [5260, 30, 165],
    facts: [
      { k: 'First calculation', v: 'About 4 working days' },
      { k: 'First one that moves money', v: '15 working days. A cut to 7 is planned' },
      { k: 'Final run', v: '7 months, down from 14' },
    ],
    summary:
      'The first answer is never the last. Elexon runs a first calculation after about four working days, and the first one that moves money after 15. As real readings replace estimates, it runs the same half hour again at about two, four and seven months. Each time, suppliers pay or get back the difference. The final run used to come at 14 months. For any day from 1 October 2026 it comes at seven, and a cut to four is due to be decided in March 2027. This is one reason a bill can be corrected months later. Fewer estimates and a shorter wait leave suppliers with less risk to price into your next contract.',
    deeper:
      'If the programme keeps to its plan, the first payment run moves from 15 working days to 7 for days from 2 July 2027. That decision is due in June 2027. A separate process for settling disputes runs on for longer.',
    jargon: [{ term: 'SF, R1, R2, R3, RF', plain: 'The industry’s names for the runs: initial settlement, the reconciliations, and final reconciliation.' }],
    mirror: 'settlement',
    relatedIds: ['imbalance-bill', 'data-service', 'the-bill'],
    source: 'https://www.mhhsprogramme.co.uk/programme-information/key-programme-milestones',
    sourceLabel: 'MHHS Programme, Key milestones and Transition to the new settlement timetable',
    verifiedOn: V,
  },
];
