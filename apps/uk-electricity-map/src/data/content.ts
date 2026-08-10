/**
 * ============================================================================
 * CONTENT — "How UK Business Electricity Works"
 * ============================================================================
 *
 * This file holds every word of copy in the piece. Nothing in the 3D scene or
 * the UI components contains prose. To change what the map says, change this
 * file and rebuild — you do not need to touch anything else.
 *
 * HOW TO EDIT
 * -----------
 * - `summary` is the main panel text. Aim for 80–150 words, plain English.
 * - `deeper` is optional. It sits behind a "Go deeper" toggle.
 * - `jargon` entries render as an inline glossary under the summary.
 * - `source` must be a primary source (Ofgem, NESO, Elexon, DESNZ, GOV.UK,
 *   a DNO's own published tariffs). `verifiedOn` is the date you last checked
 *   the claim against it — the panel footer shows "Last verified: <date>".
 * - If you change a figure, change `verifiedOn` too. That date is a promise.
 *
 * SCENE COORDINATES
 * -----------------
 * The diorama runs west (sea) to east (the customer) along the X axis:
 *
 *   x = -140 ..  -70   open sea: offshore wind, interconnector landfall
 *   x =  -70 ..  -45   coast: landfall, offshore substation, nuclear station
 *   x =  -45 ..  -10   transmission country: 400 kV substation, CCGT, pylons
 *   x =  -10 ..  +25   the step down: grid supply point, embedded solar farm
 *   x =  +25 ..  +75   the town: primary substation, 11 kV network, poles
 *   x =  +75 .. +100   the customer: a light-industrial unit and its meter
 *
 * Y is up (0 = ground, sea level). Z is lateral, roughly -70 .. +70.
 * Commercial and institutional markers float above the physical asset they
 * attach to, which is the whole point: a pylon is also a TNUoS charge.
 *
 * A NOTE ON NUMBERS
 * -----------------
 * Structural facts (how many DNO groups there are, what an MPAN encodes) are
 * stable and safe. Figures move. Every figure here is dated in the text itself
 * as well as in `verifiedOn`, so a reader in 2028 can tell what is stale.
 * Anything that could not be sourced is listed in TODO-VERIFY.md rather than
 * guessed at.
 */

import type { ContentNode } from './types';

export const content: ContentNode[] = [
  // ==========================================================================
  // GENERATION
  // ==========================================================================
  {
    id: 'generation-mix',
    title: 'Where GB electricity comes from',
    layer: ['physical'],
    tourStop: { track: 'electron', order: 1 },
    camera: { position: [-176, 96, 150], target: [-104, 12, 6] },
    anchor: [-108, 26, 6],
    summary:
      "Britain's power comes from a mix that changes minute by minute. Across the whole of 2025, renewables supplied about 47% of UK electricity, gas about 28%, nuclear about 11% and net imports about 10% — and for the first full calendar year, coal supplied none at all. Wind generated a record 87 TWh, solar 19 TWh and biomass 41 TWh, while nuclear fell to 36 TWh, its lowest in half a century. Those annual averages hide enormous variation. On a windy spring night wind can cover most of demand; on a still, cold January evening gas and imports do the heavy lifting. Batteries and pumped storage generate no net energy at all — they move it through time, charging when power is cheap and discharging when it is dear.",
    deeper:
      "Watch for the difference between capacity and output. A gigawatt of offshore wind and a gigawatt of gas are not the same thing: the wind farm might run at roughly 40–50% of its rated output averaged over a year, the gas plant runs when it is asked to and earns most of its money in a few hundred hours. This is why 'installed capacity' league tables and 'electricity generated' league tables put technologies in a different order, and why both get quoted depending on the argument someone is making.",
    jargon: [
      { term: 'TWh', plain: 'Terawatt hour — a billion kilowatt hours. GB uses roughly 300 TWh of electricity a year.' },
      { term: 'CCGT', plain: 'Combined cycle gas turbine — the standard modern gas power station, and usually the plant that sets the price.' },
    ],
    relatedIds: ['merit-order', 'interconnectors', 'embedded-generation'],
    source: 'https://www.carbonbrief.org/analysis-uk-renewables-enjoy-record-year-in-2025-but-gas-power-still-rises/',
    sourceLabel: 'Carbon Brief analysis of NESO and DESNZ data, 2 January 2026',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'merit-order',
    title: 'Why gas sets the price even when it is not the fuel',
    layer: ['physical', 'commercial'],
    tourStop: { track: 'electron', order: 2 },
    camera: { position: [-83.2, 51.6, -0.2], target: [-30, 6, -42] },
    anchor: [-30, 20, -42],
    summary:
      'This is the fact that surprises everyone new to the industry. Generators are dispatched cheapest first: wind and solar have almost no fuel cost, nuclear runs flat out, gas costs real money to burn. Demand is met by working up that stack, and every generator receives the price set by the last, most expensive plant needed in that half hour — the marginal plant. In Britain that is very often a gas station. So the wholesale price tracks gas even in hours when gas supplies a small share of the electricity. "Britain generated 47% renewables last year" and "our electricity price follows the gas price" are both true, at the same time, for this reason. Breaking that link is the argument the market has been having with itself for years.',
    deeper:
      'In July 2025 the government ended the longest-running strand of that argument. The Review of Electricity Market Arrangements (REMA) had spent years weighing whether to split GB into geographic pricing zones, so that power would be cheaper where it is abundant. The Summer Update confirmed GB will keep a single national wholesale price, and pursue "reformed national pricing" instead — a package of changes to network charging, balancing and the CfD scheme rather than a redrawn market. If someone tells you zonal pricing is coming, they are working from an out-of-date briefing.',
    jargon: [
      { term: 'Marginal plant', plain: 'The last generator needed to meet demand in a given period. Its bid sets the price for everyone.' },
      { term: 'Merit order', plain: 'The cheapest-first running order that generators are dispatched in.' },
      { term: 'REMA', plain: 'Review of Electricity Market Arrangements — the government review of how the GB wholesale market is designed.' },
    ],
    relatedIds: ['wholesale-market', 'generation-mix', 'whats-changing'],
    source: 'https://www.gov.uk/government/publications/review-of-electricity-market-arrangements-rema-summer-update-2025',
    sourceLabel: 'DESNZ, REMA Summer Update 2025 (10 July 2025)',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'interconnectors',
    title: 'Interconnectors: the grid does not stop at the coast',
    layer: ['physical'],
    tourStop: { track: 'electron', order: 3 },
    camera: { position: [-186.5, 68.6, 115], target: [-120, 4, 58] },
    anchor: [-120, 16, 58],
    summary:
      'High-voltage direct current cables link GB to its neighbours: France (IFA, IFA2 and ElecLink through the Channel Tunnel), the Netherlands (BritNed), Belgium (Nemo Link), Norway (North Sea Link), Denmark (Viking Link) and Ireland (Moyle, East–West and Greenlink). Power flows whichever way the price gap points. If French power is cheaper than GB power in a given hour, we import; when GB is windy and cheap, we export. Flows can reverse within the day, and a cold, still evening across north-west Europe can see everyone wanting to import at once. In 2025 net imports supplied around 10% of UK electricity. Interconnectors are exempt from transmission and balancing charges, which is one reason their economics differ from a domestic power station.',
    deeper:
      'Interconnectors are regulated by Ofgem under the "cap and floor" regime, which limits how much the owner can earn and guarantees a minimum — the deal that made privately financed subsea cables bankable. More capacity is consented or under construction than is operating today, including links to Germany. Post-Brexit, GB no longer participates in the EU\'s implicit day-ahead market coupling, so capacity is traded through separate arrangements; the efficiency lost to that is a live policy argument rather than a settled fact.',
    jargon: [
      { term: 'HVDC', plain: 'High-voltage direct current — the technology used for long subsea links, because AC does not travel well underwater.' },
      { term: 'Cap and floor', plain: "Ofgem's regime for interconnector owners: a ceiling on returns and a guaranteed minimum." },
    ],
    relatedIds: ['generation-mix', 'wholesale-market'],
    source: 'https://www.ofgem.gov.uk/energy-policy-and-regulation/policy-and-regulatory-programmes/interconnectors',
    sourceLabel: 'Ofgem, Electricity interconnectors',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'embedded-generation',
    title: 'Embedded generation: power that never touches the grid',
    layer: ['physical', 'commercial'],
    tourStop: { track: 'electron', order: 4 },
    camera: { position: [-50, 46.7, 99.2], target: [-12, 3, 46] },
    anchor: [-12, 12, 46],
    summary:
      'Not every generator connects to the transmission system. Solar farms, small gas engines, combined heat and power units and most battery sites connect straight into the distribution network — the same wires that feed the town. These are called embedded or distributed generators, and the distinction is commercial as much as physical. Because their output never crosses the transmission boundary, they reduce the demand the local network appears to draw, which historically earned them a set of payments and avoided charges known as embedded benefits. Ofgem has cut those benefits back hard over the last decade, but the underlying point stands: where you connect changes what you are paid and what you are charged, sometimes by more than the electricity is worth.',
    deeper:
      'For a business, embedded generation shows up in two ways. If a solar farm sits behind your meter, it reduces the volume you buy and therefore every per-kWh charge stacked on top of it. If it sits in front of your meter on the local network, it does not reduce your bill directly at all — it earns its own revenues and may make your local network more or less constrained. Confusing the two is one of the more expensive mistakes in commercial energy.',
    jargon: [
      { term: 'CHP', plain: 'Combined heat and power — an engine that generates electricity and captures the waste heat for a site to use.' },
      { term: 'Embedded benefits', plain: 'Charges a distribution-connected generator avoids, and payments it earns, by not being on the transmission system.' },
    ],
    relatedIds: ['behind-the-meter', 'distribution-network', 'tnuos'],
    source: 'https://www.neso.energy/industry-information/charging/transmission-network-use-system-tnuos-charges',
    sourceLabel: 'NESO, Transmission Network Use of System (TNUoS) charges',
    verifiedOn: '2026-08-10',
  },

  // ==========================================================================
  // TRANSMISSION
  // ==========================================================================
  {
    id: 'transmission-network',
    title: 'The transmission network: 400 kV and 275 kV',
    layer: ['physical'],
    tourStop: { track: 'electron', order: 5 },
    camera: { position: [-106, 82.6, 76], target: [-30, 18, 0] },
    anchor: [-38, 34, 0],
    summary:
      'The pylons marching across the landscape carry electricity at 400 kV and 275 kV. High voltage means low current for the same power, and low current means less energy lost as heat, which is why long-distance transmission is done this way and why every step of the journey to a socket is a step down. Three companies own this network: National Grid Electricity Transmission in England and Wales, SP Transmission in southern and central Scotland, and SSEN Transmission in the north of Scotland. Crucially, none of them operates it. Ownership and operation were deliberately separated — the owners maintain and build the wires, while a separate body decides second by second what flows along them.',
    deeper:
      "The transmission owners are regulated monopolies. Their revenues are set by Ofgem in five-year price controls; the current one, RIIO-3, runs from 1 April 2026 to 31 March 2031 and approved £28.1bn of upfront investment within a much larger pipeline. That money is not raised from taxes — it is recovered from electricity bills through transmission charges. When you read that Britain needs to double its grid build rate, the corollary is that the transmission line on business bills goes up. Those two stories are the same story.",
    jargon: [
      { term: 'kV', plain: 'Kilovolt — a thousand volts. GB transmission runs at 400 kV and 275 kV; a wall socket is 230 V.' },
      { term: 'TO', plain: 'Transmission owner — the company that owns and maintains the high-voltage wires in a region.' },
      { term: 'RIIO', plain: "Ofgem's price control framework for monopoly networks. RIIO-3 covers transmission from April 2026." },
    ],
    relatedIds: ['neso', 'tnuos', 'ofgem'],
    source: 'https://www.ofgem.gov.uk/decision/riio-3-final-determinations-electricity-transmission-gas-distribution-and-gas-transmission-sectors',
    sourceLabel: 'Ofgem, RIIO-3 Final Determinations (4 December 2025)',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'neso',
    title: 'NESO: holding the system at 50 Hz',
    layer: ['physical', 'institutions'],
    tourStop: { track: 'electron', order: 6 },
    camera: { position: [-74.8, 49.8, 49.6], target: [-52, 8, 4] },
    anchor: [-52, 22, 4],
    summary:
      'Electricity cannot be stored in the wires. Supply and demand must match continuously, and the evidence that they do is the system frequency, held close to 50 Hz. If demand exceeds generation the frequency falls; if generation exceeds demand it rises. The National Energy System Operator watches this and acts on it every second of every day. NESO was created by the Energy Act 2023 and became publicly owned in October 2024, with the Secretary of State holding the shares — but it is operationally independent, regulated by Ofgem, and funded through energy bills rather than taxation. It has three statutory objectives: supporting net zero and the carbon budgets, keeping the lights on, and promoting an efficient, coordinated whole energy system.',
    deeper:
      'NESO does far more than balance in real time. It runs the Capacity Market and Contracts for Difference auctions as the EMR Delivery Body, publishes the Future Energy Scenarios and the Strategic Spatial Energy Plan, manages the connections queue, and advises government on network planning. Its predecessor, National Grid ESO, was a legally separated subsidiary of National Grid plc; the move into public ownership was intended to remove any perception that the body planning the network had a shareholder interest in who builds it.',
    jargon: [
      { term: 'Hz', plain: 'Hertz — cycles per second. GB runs at 50 Hz, and holding it there is the operator\'s minute-by-minute job.' },
      { term: 'NESO', plain: 'National Energy System Operator — the publicly owned body that runs the GB electricity system.' },
    ],
    relatedIds: ['balancing-mechanism', 'bsuos', 'transmission-network', 'whats-changing'],
    source: 'https://www.neso.energy/who-we-are',
    sourceLabel: 'NESO, Who we are',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'balancing-mechanism',
    title: 'The Balancing Mechanism: the last hour before delivery',
    layer: ['physical', 'commercial'],
    tourStop: { track: 'electron', order: 7 },
    camera: { position: [-68, 46, -26.8], target: [-30, 8, -42] },
    anchor: [-30, 24, -30],
    summary:
      'Traders buy and sell power right up to gate closure, one hour before the half hour it will be delivered in. At that moment the market stops and NESO takes over. Generators and large flexible users submit bids (to reduce output) and offers (to increase it) for every half-hour period, and NESO accepts whichever combination keeps the system in balance and within its physical limits. A battery might be told to discharge; a gas plant to turn up; a wind farm to turn down. These instructions cost money, and the money is recovered from electricity consumers through a charge called BSUoS. The Balancing Mechanism is where the physical system and the commercial system meet most directly.',
    deeper:
      'Balancing costs are large and rising. NESO puts them at roughly £2bn a year, around 4.3% of a typical domestic bill, and warns they could reach £8bn by 2030 if network reinforcement lags behind new generation. More than 60% of that is thermal constraints — paying to move power around bottlenecks rather than to keep the frequency steady. Anyone selling you a "flexibility" proposition is, ultimately, selling a way to earn a slice of this.',
    jargon: [
      { term: 'Gate closure', plain: 'One hour before delivery. After it, only NESO can change what generators do.' },
      { term: 'Bid / offer', plain: 'In the Balancing Mechanism, a bid is a price to generate less, an offer a price to generate more.' },
      { term: 'BSUoS', plain: 'Balancing Services Use of System — the charge that recovers the cost of balancing from consumers.' },
    ],
    relatedIds: ['neso', 'bsuos', 'constraints', 'wholesale-market'],
    source: 'https://www.neso.energy/news/energy-explained-costs-balancing-britains-electricity-system-keep-you-powered',
    sourceLabel: 'NESO, Energy explained: the costs of balancing Britain\'s electricity system',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'constraints',
    title: 'Constraints: why Scottish wind gets paid to stop',
    layer: ['physical', 'commercial'],
    tourStop: { track: 'electron', order: 8 },
    camera: { position: [-103, 71, -79.4], target: [-46, 14, -30] },
    anchor: [-56, 30, -30],
    summary:
      'Britain built a great deal of wind in Scotland and most of its demand is in England. The wires between the two cannot always carry what the wind produces, so on windy days NESO pays Scottish wind farms to stop generating and pays gas plants further south to start — twice, in effect, for the same electricity. This is curtailment, and it is the largest single component of balancing costs: NESO attributes over 60% of them to thermal constraints. It is not waste caused by incompetence so much as the predictable cost of building generation faster than the network that moves it. New subsea links up the east and west coasts are being built precisely to close this gap.',
    deeper:
      'Curtailment payments are politically explosive and frequently misreported. Two clarifications are worth holding on to. First, a curtailed wind farm is paid to give up revenue it would otherwise have earned, not handed a windfall — though whether the compensation is set at the right level is a fair argument. Second, curtailment is a symptom of network capacity, not of wind being unreliable; the same constraint would bind on any generator sitting behind the same bottleneck. Reducing it is one of the central promises of the Clean Power 2030 network build.',
    jargon: [
      { term: 'Curtailment', plain: 'Turning a generator down because the network cannot carry its output, not because nobody wants it.' },
      { term: 'Constraint', plain: 'A physical limit on how much power a section of network can carry.' },
    ],
    relatedIds: ['balancing-mechanism', 'bsuos', 'whats-changing', 'connections-queue'],
    source: 'https://www.neso.energy/news/energy-explained-costs-balancing-britains-electricity-system-keep-you-powered',
    sourceLabel: 'NESO, Energy explained: the costs of balancing Britain\'s electricity system',
    verifiedOn: '2026-08-10',
  },

  // ==========================================================================
  // DISTRIBUTION
  // ==========================================================================
  {
    id: 'grid-supply-point',
    title: 'The step down: 132 kV to the wall socket',
    layer: ['physical'],
    tourStop: { track: 'electron', order: 9 },
    camera: { position: [-25.8, 51.6, 70.6], target: [16, 6, 6] },
    anchor: [16, 16, 6],
    summary:
      'Where the transmission system hands over to the local network is called a grid supply point. From there voltage steps down in stages: 132 kV, then 33 kV, then 11 kV, then 400 V three-phase or 230 V single-phase at the socket. Where a business sits on that ladder is a good proxy for its size. A corner shop takes low voltage from the street. A factory or a data centre may take an 11 kV supply and own the transformer on its own site. A steelworks or a very large industrial site may connect at 33 kV or higher, or even directly to the transmission system. The higher you connect, the lower your per-unit network charges and the greater your own responsibility for the kit.',
    deeper:
      'Voltage level drives more than charges. It determines which connection agreement you hold, who owns the transformer and therefore who pays when it fails, how quickly your supply can be restored after a fault, and whether you need on-site switchgear and a competent person to operate it. When a broker quotes an "HV site", they mean a site taking 11 kV or above — it is a different commercial animal from an LV shop unit, with a different set of charges and a different failure mode.',
    jargon: [
      { term: 'GSP', plain: 'Grid supply point — where the transmission system connects to a distribution network.' },
      { term: 'LV / HV', plain: 'Low voltage (400/230 V, most premises) and high voltage (11 kV and above, larger sites).' },
    ],
    relatedIds: ['distribution-network', 'duos', 'site-capacity'],
    source: 'https://www.ofgem.gov.uk/energy-regulation/how-we-regulate/energy-network-price-controls/electricity-distribution-price-control-2023-2028-riio-ed2',
    sourceLabel: 'Ofgem, Electricity distribution price control 2023 to 2028 (RIIO-ED2)',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'distribution-network',
    title: 'The DNOs: fourteen areas, six companies, no choice',
    layer: ['physical', 'institutions'],
    tourStop: { track: 'electron', order: 10 },
    camera: { position: [4.2, 59.2, 88], target: [46, 6, 12] },
    anchor: [42, 18, 12],
    summary:
      'Great Britain is carved into 14 distribution licence areas, operated by six groups: UK Power Networks, National Grid Electricity Distribution, SSEN Distribution, Northern Powergrid, Electricity North West and SP Energy Networks. Your distribution network operator owns the poles, cables and substations between the grid supply point and your building. Here is the part that catches people out: you cannot switch your DNO. It is determined entirely by where your building stands. You choose your supplier — the company that sells you electricity and sends the bill — but the wires are a regional monopoly, regulated by Ofgem, and their charges land on your bill whoever you buy from. Comparing suppliers therefore compares a smaller slice of the bill than most people assume.',
    deeper:
      'Distribution networks are regulated in five-year price controls like transmission. The current one, RIIO-ED2, runs from 1 April 2023 to 31 March 2028; RIIO-ED3 will run from 1 April 2028 to 31 March 2033 and its framework was confirmed by Ofgem in April 2025. The first two digits of your MPAN identify your DNO, which is why a number on a bill can tell an experienced person which part of the country a site is in before they read the address.',
    jargon: [
      { term: 'DNO', plain: 'Distribution network operator — the regional monopoly that owns the local wires. You cannot switch it.' },
      { term: 'IDNO', plain: 'Independent DNO — a competitor that builds and owns new networks, typically on new developments.' },
    ],
    relatedIds: ['duos', 'dno-to-dso', 'connections-queue', 'mpan'],
    source: 'https://www.ofgem.gov.uk/energy-regulation/how-we-regulate/energy-network-price-controls/electricity-distribution-price-control-2028-2033-riio-ed3',
    sourceLabel: 'Ofgem, Electricity distribution price controls (RIIO-ED2 and ED3)',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'connections-queue',
    title: 'The connections queue, and why it jammed',
    layer: ['physical', 'commercial'],
    camera: { position: [-10, 48.7, 83.4], target: [28, 5, 34] },
    anchor: [28, 14, 34],
    summary:
      'If you want a new connection, or more capacity at an existing site, you apply to your DNO or to NESO for a transmission connection. For years these applications were processed first come, first served, and the queue filled with projects that had a place in line but no land, no planning consent and no finance. Offers of connection dates deep into the 2030s became routine, and genuinely ready projects sat behind speculative ones. In April 2025 Ofgem approved a package of reforms known as TMO4+, which reorders the queue on a "first ready, first needed, first connected" basis. Projects pass through Gate 1 for an indicative offer and Gate 2 for a firm one, and must show readiness and alignment with system need to progress.',
    deeper:
      'For a business seeking a modest capacity increase — an EV fleet, a heat pump, a new production line — the reforms matter less than the underlying scarcity. Ask the DNO early, ask in writing, and ask what the connection would cost at several different capacities, because the cost curve is lumpy: staying just under a threshold can be dramatically cheaper than crossing it. Flexible connection offers, where you accept curtailment at busy times in exchange for a faster or cheaper connection, are increasingly common and worth asking about explicitly.',
    jargon: [
      { term: 'Gate 2', plain: 'The stage in the reformed connections process where a project gets a firm connection date.' },
      { term: 'Flexible connection', plain: 'A cheaper, faster connection that can be curtailed by the network at busy times.' },
    ],
    relatedIds: ['distribution-network', 'dno-to-dso', 'whats-changing'],
    source: 'https://www.ofgem.gov.uk/sites/default/files/2025-04/TMO4-Impact-Assessment-Decision_0.pdf',
    sourceLabel: 'Ofgem, TMO4+ connections reform impact assessment decision (April 2025)',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'dno-to-dso',
    title: 'From DNO to DSO: wires that make decisions',
    layer: ['physical', 'institutions'],
    camera: { position: [16, 44.9, 69.2], target: [54, 5, 16] },
    anchor: [54, 15, 16],
    summary:
      'A distribution network was historically a passive thing: build it big enough for the worst hour of the year and let power flow downhill. That model breaks when solar panels export at midday, when a street of heat pumps all switch on at six, and when reinforcing the network takes years. So DNOs are becoming distribution system operators — actively managing local flows, forecasting constraints, and paying customers and aggregators to shift demand rather than digging up the road. Ofgem embedded DSO obligations in the RIIO-ED2 price control and is consulting on how regional planning and flexibility market roles should be split in future. For a business with any controllable load, this is the part of the system most likely to start paying you.',
    deeper:
      'The commercial expression of the DSO shift is local flexibility markets: the DNO publishes where and when it needs demand turned down or generation turned up, and providers bid to deliver it. Volumes are small compared with the national balancing market but growing, and the barrier to entry is lower. In practice most small and mid-sized businesses reach these markets through an aggregator rather than contracting directly.',
    jargon: [
      { term: 'DSO', plain: 'Distribution system operator — a network that actively manages local supply and demand rather than just carrying power.' },
      { term: 'Aggregator', plain: 'A company that bundles many small flexible sites together and sells the combined capability into energy markets.' },
    ],
    relatedIds: ['distribution-network', 'behind-the-meter', 'duos'],
    source: 'https://www.ofgem.gov.uk/energy-regulation/how-we-regulate/energy-network-price-controls/electricity-distribution-price-control-2023-2028-riio-ed2',
    sourceLabel: 'Ofgem, RIIO-ED2 and distribution system operation',
    verifiedOn: '2026-08-10',
  },

  // ==========================================================================
  // THE METER AND THE SITE
  // ==========================================================================
  {
    id: 'mpan',
    title: 'The MPAN: your site\'s real name',
    layer: ['physical', 'commercial'],
    tourStop: { track: 'electron', order: 11 },
    camera: { position: [63.2, 23, 43.8], target: [86, 4, 2] },
    anchor: [86, 9, 2],
    summary:
      'Every electricity supply point in GB has a Meter Point Administration Number. It is printed on the bill in a box, usually as a top line of 8 digits and a bottom line of 13. The bottom line — the MPAN core — is the identity that matters: two digits for the distributor, eight for the meter point itself, and a check digit. The top line is a description of how the point is treated in settlement: profile class, meter timeswitch code, and line loss factor. Your address can be written six different ways and your company can change its name; the MPAN core does not move. In every industry process — switching, settlement, objections, change of tenancy — the MPAN, not the business, is the customer.',
    deeper:
      "The profile class in the top line is the quickest read on a site. 00 means half-hourly settled. 01 and 02 are domestic. 03 and 04 are small non-domestic. 05 to 08 are larger non-domestic sites with maximum-demand metering, which were mandated into half-hourly settlement by BSC modification P272. As Market-wide Half Hourly Settlement completes, profile classes lose their settlement role altogether — but they will linger in systems, bills and conversations for years after that.",
    jargon: [
      { term: 'MPAN', plain: 'Meter Point Administration Number — the unique identifier for an electricity supply point. Gas uses an MPRN.' },
      { term: 'Line loss factor', plain: 'A multiplier accounting for electricity lost as heat in the local network between the grid and your meter.' },
    ],
    relatedIds: ['settlement', 'mhhs', 'mop', 'contract-lifecycle'],
    source: 'https://www.elexon.co.uk/bsc/settlement/profiling/',
    sourceLabel: 'Elexon, Profiling and settlement',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'settlement',
    title: 'Half-hourly and non-half-hourly settlement',
    layer: ['physical', 'commercial'],
    camera: { position: [66.1, 25.9, -34.2], target: [87, 5, 0] },
    anchor: [87, 11, -4],
    summary:
      'The GB market settles in half-hour periods — 48 a day. For a large site with a half-hourly meter, the supplier knows exactly how much you took in each of those periods and is charged accordingly. For a smaller site read quarterly, that is impossible, so consumption has historically been spread across the day using an average profile for sites of that type. The practical consequence is that a half-hourly site is billed for its actual shape and a non-half-hourly site is billed for someone\'s idea of a typical shape. Metering type follows size: smaller supplies use whole-current meters wired directly in line, while larger ones use current transformers that measure a scaled-down sample of a current too big to pass through a meter.',
    deeper:
      'The commonly quoted boundary is around 100 kW of maximum demand, above which a site is metered and settled half-hourly. Treat that as a rule of thumb rather than a bright line: what actually determines the treatment is the metering installed, the profile class recorded against the MPAN and the agreed capacity, and sites sit on the "wrong" side of the threshold for historical reasons all the time. If it matters commercially, read the MPAN and the meter technical details rather than estimating from the annual consumption.',
    jargon: [
      { term: 'Settlement period', plain: 'A half hour. Everything in the GB electricity market is reconciled in these units.' },
      { term: 'CT metering', plain: 'Current transformer metering — used where the current is too large to run through the meter itself.' },
    ],
    relatedIds: ['mpan', 'mhhs', 'elexon', 'site-capacity'],
    source: 'https://www.ofgem.gov.uk/guidance/moving-half-hourly-energy-reads-bsc-p272-and-p322-guide-businesses',
    sourceLabel: 'Ofgem, Moving to half-hourly energy reads (BSC P272 and P322): a guide for businesses',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'mhhs',
    title: 'Market-wide Half Hourly Settlement',
    layer: ['commercial', 'institutions'],
    camera: { position: [69, 32.6, 45.8], target: [88, 6, 4] },
    anchor: [90, 14, 6],
    summary:
      'MHHS is the largest change to GB electricity settlement in decades: every meter that can produce half-hourly data will be settled on it, and profiles will be replaced by measured consumption. Suppliers will see exactly when their customers use power rather than an assumed average, which makes time-of-use tariffs viable across the whole market and makes flexibility genuinely valuable rather than theoretically valuable. Migration began in October 2025 and runs on a published milestone schedule: all suppliers must be operating under the new arrangements by 28 October 2026 (M14), migration of every meter completes by 7 May 2027 (M15), and the market cuts over from the legacy 14-month settlement timetable to a four-month one on 2 July 2027 (M16).',
    deeper:
      'The settlement timetable change is the underrated half of MHHS. Today a half hour is finally reconciled up to 14 months after it happened, so errors surface a year later, in someone else\'s budget. Cutting that to four months tightens the feedback loop for suppliers, aggregators and anyone whose business model depends on being paid accurately for what they actually did. Dates have moved before — treat any MHHS date as the current plan rather than a guarantee.',
    jargon: [
      { term: 'MHHS', plain: 'Market-wide Half Hourly Settlement — the programme moving every meter onto half-hourly settlement.' },
      { term: 'Reconciliation', plain: 'The process of correcting settled volumes as better meter data arrives.' },
    ],
    relatedIds: ['settlement', 'elexon', 'mpan', 'whats-changing'],
    source: 'https://www.mhhsprogramme.co.uk/programme-information/key-programme-milestones',
    sourceLabel: 'MHHS Programme, Key programme milestones',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'mop',
    title: 'The supporting cast: MOP, data services and the meter itself',
    layer: ['commercial', 'institutions'],
    camera: { position: [72.8, 22.1, -40], target: [88, 5, -2] },
    anchor: [84, 10, -8],
    summary:
      'Your supplier sells you electricity. It does not necessarily own, install or read your meter. A Meter Operator (MOP) installs and maintains the metering equipment. Data collection and data aggregation services retrieve the readings and pass validated data into settlement. For half-hourly sites these have historically been separately appointed and separately contracted, which is why a business can have a five-year MOP contract it does not remember signing, running alongside a two-year supply contract, with a different end date. On the bill these appear either as explicit line items — "MOP charge", "DC/DA charge" — or bundled invisibly into the unit rate. Bundled is not cheaper; it is just harder to see.',
    deeper:
      'Two practical consequences. First, when you switch supplier, check whether your MOP and data contracts transfer, terminate or continue — a stranded MOP agreement can outlive several supply contracts. Second, if a bill looks wrong, the fault is often in the data chain rather than the price: an estimated read, a failed communications link, a meter that has not been read since an exchange. Ask who your MOP and data collector are before arguing about the rate.',
    jargon: [
      { term: 'MOP', plain: 'Meter operator — the company that installs and maintains your metering equipment.' },
      { term: 'DC / DA', plain: 'Data collector and data aggregator — the parties that retrieve meter readings and feed settlement.' },
    ],
    relatedIds: ['settlement', 'mpan', 'the-bill', 'supplier'],
    source: 'https://www.elexon.co.uk/bsc/settlement/profiling/',
    sourceLabel: 'Elexon, Settlement roles under the Balancing and Settlement Code',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'site-capacity',
    title: 'Capacity, excess capacity and reactive power',
    layer: ['physical', 'commercial', 'bill'],
    camera: { position: [60.3, 29.7, 30.4], target: [85, 5, 0] },
    anchor: [82, 12, 4],
    summary:
      'A larger site does not just buy electricity, it reserves a slice of the network. Your agreed available capacity, measured in kVA, is booked with the DNO and charged for every day whether you use it or not. Exceed it and you pay a penalty rate on the excess, often several times the standard charge. Sit far below it and you are paying to reserve capacity you never draw, which is quietly one of the most common wasted costs on business bills. Separately, equipment such as motors and older lighting draws reactive power, which does no useful work but still loads the network — draw too much of it relative to your real power and the DNO charges for that as well.',
    deeper:
      'All three are fixable, and the fixes are unglamorous. Available capacity can usually be reduced by agreement with the DNO if a site has downsized, though reinstating it later may mean joining the connections queue, so do not cut to the bone. Excess capacity charges point either to a genuine growth in load or to a single anomalous half hour worth investigating. Reactive power charges are typically addressed with power factor correction equipment, which frequently pays back in months rather than years. All of it depends on having half-hourly data to look at in the first place.',
    jargon: [
      { term: 'kVA', plain: 'Kilovolt-ampere — apparent power. Network capacity is booked in kVA, not kW.' },
      { term: 'Power factor', plain: 'The ratio of useful power to total power drawn. A poor power factor means more reactive power and more charges.' },
    ],
    relatedIds: ['duos', 'grid-supply-point', 'the-bill'],
    source: 'https://www.dcusa.co.uk/',
    sourceLabel: 'Distribution Connection and Use of System Agreement (DCUSA) — the code that defines these charges',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'behind-the-meter',
    title: 'Behind the meter: solar, batteries, EVs and flexibility',
    layer: ['physical', 'commercial'],
    tourStop: { track: 'electron', order: 12 },
    camera: { position: [114.8, 37.3, 51.6], target: [92, 5, 6] },
    anchor: [94, 12, 12],
    summary:
      'Everything on your side of the meter changes the bill differently from everything on the network side. A kilowatt hour you generate on your own roof is a kilowatt hour you do not buy — and because levies, network charges and the Climate Change Levy are all stacked on top of the unit rate, avoiding a unit is worth considerably more than the wholesale price of a unit. A battery lets you move consumption out of expensive periods and, with an aggregator, sell flexibility into balancing and local network markets. EV charging pulls hard in the other direction, adding load that can push a site through its agreed capacity if nobody checks first.',
    deeper:
      'Exporting is a different business from self-consuming. Exported units earn an export price, which is generally well below the retail price you avoid by using the power yourself — so the economics of on-site generation usually favour matching generation to your own load rather than maximising output. For flexibility revenues, be realistic: a single site rarely contracts directly into national markets, and the achievable revenue depends on how much load you can genuinely move without disrupting operations, which is nearly always less than the sales presentation assumes.',
    jargon: [
      { term: 'Behind the meter', plain: 'On the customer\'s side of the meter, so it reduces measured consumption rather than being sold to the grid.' },
      { term: 'DSR', plain: 'Demand side response — being paid to shift or reduce consumption when the system is tight.' },
    ],
    relatedIds: ['embedded-generation', 'dno-to-dso', 'site-capacity', 'ppas-regos'],
    source: 'https://www.ofgem.gov.uk/energy-regulation/how-we-regulate/energy-network-price-controls/electricity-distribution-price-control-2023-2028-riio-ed2',
    sourceLabel: 'Ofgem, flexibility and distribution system operation under RIIO-ED2',
    verifiedOn: '2026-08-10',
  },

  // ==========================================================================
  // THE COMMERCIAL CHAIN — the money track runs customer → upstream
  // ==========================================================================
  {
    id: 'the-bill',
    title: 'The bill: what you are actually paying for',
    layer: ['commercial', 'bill'],
    tourStop: { track: 'money', order: 1 },
    camera: { position: [108.8, 25.9, 41.8], target: [86, 5, 0] },
    anchor: [86, 15, 0],
    summary:
      'A business electricity bill looks like a price for electricity. It is not. It is a stack: the wholesale cost of the energy itself, the cost of the transmission network, the cost of the distribution network, the cost of balancing the system, a set of government levies funding renewables and security of supply, the Climate Change Levy, any broker commission, the supplier\'s risk premium and margin, and VAT on top of the lot. Wholesale energy is typically well under half of it. This is why switching supplier moves a smaller part of the bill than most people expect, and why two quotes from the same supplier for the same site can differ mainly in how the non-energy costs are handled rather than in the price of electricity.',
    deeper:
      'The single most useful question to ask about any business quote is not "what is the unit rate" but "which of these costs are fixed in this price and which are passed through". A fully fixed price and a price with pass-through network charges can look similar on the front page and behave completely differently over two years. See the Bill anatomy layer for an illustrative breakdown of where each penny goes, and follow each segment back to the part of the system that caused it.',
    jargon: [
      { term: 'Non-commodity costs', plain: 'Everything on the bill that is not the wholesale price of the electricity itself.' },
      { term: 'p/kWh', plain: 'Pence per kilowatt hour — the unit almost every element of a business bill is expressed in.' },
    ],
    relatedIds: ['supplier-quote', 'contract-types', 'duos', 'tnuos', 'levies', 'ccl-vat'],
    source: 'https://www.ofgem.gov.uk/information-consumers/energy-advice-businesses/set-business-energy-contract',
    sourceLabel: 'Ofgem, Setting up a business energy contract',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'supplier-quote',
    title: 'How a supplier builds your price',
    layer: ['commercial', 'institutions'],
    tourStop: { track: 'money', order: 2 },
    camera: { position: [61, 42.2, -51.6], target: [80, 8, -6] },
    anchor: [78, 20, -12],
    summary:
      'A supplier quoting your site is assembling a stack and adding risk to it. Start with the wholesale cost of buying your expected volume, in the shape you expect to use it. Add the network charges the site will attract — which depend on your DNO, your voltage and your capacity. Add levies and the Climate Change Levy. Then add the risks: shape risk, because your consumption pattern may not match what was purchased; volume risk, because you may use materially more or less than forecast; credit risk, because you may not pay; and imbalance risk, because forecasts are wrong. Finally, margin, and any broker commission. Two suppliers can hold identical views of the wholesale market and still quote very differently, because they hold different views of you.',
    deeper:
      'This is why a site with predictable, flat consumption gets a better price than an identical site with spiky, unpredictable consumption — the electricity costs the same, but the risk of buying it does not. It is also why credit matters so much in business energy: a supplier with a weak counterparty either prices the risk in, asks for a deposit or a parent guarantee, or declines. If a quote comes back surprisingly high, the answer is often in the credit check rather than in the market.',
    jargon: [
      { term: 'Shape', plain: 'The pattern of when you use electricity across the day and year, as opposed to how much you use in total.' },
      { term: 'Imbalance risk', plain: 'The cost a supplier faces when its customers use more or less than it bought for them.' },
    ],
    relatedIds: ['wholesale-market', 'contract-types', 'the-bill', 'supplier'],
    source: 'https://www.ofgem.gov.uk/energy-regulation/domestic-and-non-domestic/non-domestic-energy-supply',
    sourceLabel: 'Ofgem, Non-domestic energy supply',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'contract-types',
    title: 'Contract types, and why "fixed" is not fixed',
    layer: ['commercial'],
    tourStop: { track: 'money', order: 3 },
    camera: { position: [105, 38.4, -42], target: [86, 8, -4] },
    anchor: [90, 18, -8],
    summary:
      'A fixed-term fixed price fixes everything: energy, network charges and levies, for the term. A fixed price with pass-through fixes the energy element only and passes network and policy costs through at cost as they change — so the headline rate looks lower and the final cost is not known in advance. Flexible or basket purchasing buys the energy in tranches over time, usually for larger consumers, trading certainty for the chance to average into the market. Deemed rates apply when you use electricity with no contract at all, typically after moving into premises. Out-of-contract rates apply when a contract ends and nothing replaces it. Both are default tariffs and both are typically far more expensive than anything you would have agreed deliberately.',
    deeper:
      'The trap is that "fixed" is doing two jobs in ordinary conversation: fixed for a term, and fixed in amount. A fully fixed contract genuinely protects you from the TNUoS increases and levy changes described elsewhere in this map — the supplier has taken that risk and charged you for it. A pass-through contract has not. Ask specifically: is TNUoS fixed? Is DUoS fixed? Is BSUoS fixed? Are levies fixed? The answers are frequently not all the same.',
    jargon: [
      { term: 'Pass-through', plain: 'A contract term where certain costs are billed at whatever they turn out to be, rather than fixed in advance.' },
      { term: 'Deemed rate', plain: 'The default tariff when you use electricity at a site without agreeing a contract.' },
    ],
    relatedIds: ['supplier-quote', 'contract-lifecycle', 'brokers', 'the-bill'],
    source: 'https://www.ofgem.gov.uk/information-consumers/energy-advice-businesses/set-business-energy-contract',
    sourceLabel: 'Ofgem, Setting up a business energy contract',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'brokers',
    title: 'Brokers and TPIs: how they get paid',
    layer: ['commercial', 'institutions'],
    tourStop: { track: 'money', order: 4 },
    camera: { position: [118.4, 42.2, -13.4], target: [88, 8, -2] },
    anchor: [96, 20, -4],
    summary:
      'Most business energy contracts are arranged by a third-party intermediary rather than direct with a supplier. Brokers are usually paid by an uplift baked into the unit rate: the supplier quotes a price, the broker adds a commission per kilowatt hour, and the customer sees a single number that contains both. Nothing is inherently wrong with that — it is a real service, priced in a slightly opaque way — but the customer paying it should know it exists and how large it is. Since 1 October 2024, Ofgem requires the principal terms of a non-domestic contract to show broker fees for all business customers, not just microbusinesses, and suppliers must provide the information on request.',
    deeper:
      'Two further protections are worth knowing. Suppliers may only work with intermediaries who belong to a qualifying alternative dispute resolution scheme when contracting with microbusinesses, giving those customers somewhere to go when a broker behaves badly. And in October 2025 the government confirmed it will bring brokers under direct regulation, appointing Ofgem as their regulator with powers to require registration — though the legislation awaits parliamentary time, so no start date is confirmed. Until then, the practical protection is to ask, in writing, what commission is included in the rate and over what term.',
    jargon: [
      { term: 'TPI', plain: 'Third-party intermediary — a broker, consultant or comparison service acting between customer and supplier.' },
      { term: 'ADR', plain: 'Alternative dispute resolution — an independent complaints scheme, an alternative to going to court.' },
      { term: 'Microbusiness', plain: 'An Ofgem category of small customer that gets extra protections. Defined by consumption, staff numbers and turnover.' },
    ],
    relatedIds: ['contract-types', 'contract-lifecycle', 'ofgem'],
    source: 'https://www.ofgem.gov.uk/press-release/ofgem-confirms-greater-protection-businesses',
    sourceLabel: 'Ofgem, Confirmed greater protection for businesses (non-domestic rules from 1 October 2024)',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'contract-lifecycle',
    title: 'The contract lifecycle, and the cost of doing nothing',
    layer: ['commercial'],
    tourStop: { track: 'money', order: 5 },
    camera: { position: [97.4, 35.5, 53.4], target: [86, 7, 4] },
    anchor: [88, 17, 8],
    summary:
      'The sequence is always roughly the same. A quote is produced against your MPAN and historic consumption. A credit check decides whether the supplier will take you and on what terms. A letter of authority lets a broker act for you and obtain your data. The contract is signed, the new supplier registers the MPAN, and your existing supplier has a window in which it can object — for debt, or because you are already in a contract. Then the supply transfers. Along the way, a change of tenancy has to be told to somebody or the wrong company gets billed. At the end of the term, renewal happens — or it does not, and the site rolls onto out-of-contract rates.',
    deeper:
      'Doing nothing is a decision with a price. Objections for outstanding debt are the most common reason a switch fails, and they surprise people because the debt is often disputed rather than unpaid. Change of tenancy is the messiest process in the industry: if you move into a unit and tell nobody, you are on deemed rates from day one, and if you move out and tell nobody, you may be billed for someone else\'s consumption. Microbusinesses have extra protections here, including limits on renewal notice periods and rollover terms.',
    jargon: [
      { term: 'LOA', plain: 'Letter of authority — written permission for a broker to act for you and obtain your data from suppliers.' },
      { term: 'Objection', plain: 'A supplier blocking a switch, most commonly for unpaid debt or because a contract is still running.' },
      { term: 'COT', plain: 'Change of tenancy — telling the supplier that the occupier of a site has changed.' },
    ],
    relatedIds: ['contract-types', 'brokers', 'mpan', 'supplier'],
    source: 'https://www.ofgem.gov.uk/information-consumers/energy-advice-businesses/set-business-energy-contract',
    sourceLabel: 'Ofgem, Setting up a business energy contract',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'wholesale-market',
    title: 'The wholesale market: bought long before it is used',
    layer: ['commercial'],
    tourStop: { track: 'money', order: 6 },
    camera: { position: [0.4, 55.6, -49.6], target: [-30, 10, -42] },
    anchor: [-22, 28, -44],
    summary:
      'Electricity is traded over a series of overlapping timescales. Forward markets trade seasons and years ahead. Day-ahead auctions on the two GB power exchanges set a price for each period of tomorrow, clearing at a single price that everyone pays. Within-day trading continues until gate closure, an hour before delivery. Anything left unmatched is settled at the imbalance price. Suppliers do not buy your electricity on the day you use it — they hedge, buying progressively ahead of delivery to lock in cost. This is why the headline gas price in the news and the price on a contract signed today are only loosely related: the contract reflects what was bought over months, not what the market did this morning.',
    deeper:
      'Hedging explains most of the apparent unfairness in business energy pricing. When wholesale prices spike, suppliers with well-hedged books can hold their offers for a while and then reprice sharply as they buy replacement volume. When prices fall, contracts do not immediately fall with them, because the cheap electricity has not been bought yet. Neither behaviour requires bad faith, though both reliably produce accusations of it.',
    jargon: [
      { term: 'Day-ahead auction', plain: 'A once-daily auction setting prices for each period of the following day.' },
      { term: 'Imbalance price', plain: 'The price paid or received for the difference between what a party contracted for and what actually happened.' },
      { term: 'Hedging', plain: 'Buying energy in advance to lock in a cost, rather than buying at whatever the price turns out to be.' },
    ],
    relatedIds: ['merit-order', 'supplier-quote', 'balancing-mechanism', 'elexon'],
    source: 'https://www.elexon.co.uk/bsc/settlement/imbalance-pricing/',
    sourceLabel: 'Elexon, Imbalance pricing and settlement',
    verifiedOn: '2026-08-10',
  },

  // ==========================================================================
  // NETWORK AND POLICY CHARGES
  // ==========================================================================
  {
    id: 'duos',
    title: 'DUoS: when you use power, not just how much',
    layer: ['commercial', 'bill'],
    tourStop: { track: 'money', order: 7 },
    camera: { position: [23.4, 47.8, 65.2], target: [50, 6, 12] },
    anchor: [50, 20, 12],
    summary:
      'Distribution Use of System charges pay for the local network, and they are the clearest example in the whole system of timing mattering as much as volume. Unit rates are split into red, amber and green time bands: red covers the weekday peak, typically late afternoon and early evening, and is dramatically more expensive than green. On top of the unit rates sit a fixed daily charge, a capacity charge per kVA of agreed capacity, and reactive power charges. Move a shift, a batch process or an EV charging window out of the red band and the saving is real and repeatable. The bands are set by each DNO under the DCUSA and published annually — they differ between regions.',
    deeper:
      'Two practical notes. First, red band definitions are not identical across the fourteen licence areas, so advice written for one region can be wrong in another; always check your own DNO\'s published statement. Second, DUoS is one of the charges most likely to be passed through rather than fixed in a supply contract, which means an efficiency project that shifts load out of the red band shows up in your bill directly — but so does a DNO tariff increase you had no part in.',
    jargon: [
      { term: 'DUoS', plain: 'Distribution Use of System — the charge for using the local wires.' },
      { term: 'Red band', plain: 'The most expensive DUoS time band, covering the weekday peak. Times vary by region.' },
      { term: 'DCUSA', plain: 'Distribution Connection and Use of System Agreement — the industry code governing distribution charging.' },
    ],
    relatedIds: ['distribution-network', 'site-capacity', 'the-bill', 'dno-to-dso'],
    source: 'https://www.dcusa.co.uk/',
    sourceLabel: 'DCUSA — the industry code governing distribution use of system charging',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'tnuos',
    title: 'TNUoS: paying for the pylons',
    layer: ['commercial', 'bill'],
    tourStop: { track: 'money', order: 8 },
    camera: { position: [-81.4, 73, 64.6], target: [-32, 16, 0] },
    anchor: [-38, 40, 0],
    summary:
      'Transmission Network Use of System charges recover the cost of building and maintaining the high-voltage network. They have two parts. The locational element varies by zone and is genuinely cost-reflective: demand in the south, far from most generation, is charged more than demand in the north. The residual element — much the larger part for most business consumers — recovers the rest, and since Ofgem\'s Targeted Charging Review it is levied as a fixed band charge based on voltage and agreed capacity rather than on when you used power. That change was deliberate: it stopped large users avoiding the charge by switching off at peak, because the network still had to be built for them. NESO publishes final tariffs each January for the year from 1 April.',
    deeper:
      'TNUoS is currently the fastest-moving cost on business bills. The network build required for Clean Power 2030 is being funded through it, and demand residual revenue is rising steeply through the second half of this decade. For anyone advising a business, this is the line to watch: a fully fixed contract signed before an increase is worth considerably more than the difference in headline unit rate, and a pass-through contract exposes the customer to it directly. Check the current NESO tariff tables rather than relying on last year\'s figures — they move materially year to year.',
    jargon: [
      { term: 'TNUoS', plain: 'Transmission Network Use of System — the charge for using the high-voltage network.' },
      { term: 'TCR', plain: "Targeted Charging Review — Ofgem's reform that moved residual network charges onto fixed bands." },
      { term: 'Triad', plain: 'The three highest-demand half hours of the winter, historically used to set demand transmission charges.' },
    ],
    relatedIds: ['transmission-network', 'the-bill', 'whats-changing', 'embedded-generation'],
    source: 'https://www.neso.energy/industry-information/charging/transmission-network-use-system-tnuos-charges',
    sourceLabel: 'NESO, Transmission Network Use of System (TNUoS) charges',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'bsuos',
    title: 'BSUoS: the cost of keeping it balanced',
    layer: ['commercial', 'bill'],
    tourStop: { track: 'money', order: 9 },
    camera: { position: [-72.8, 51.8, 40], target: [-50, 10, 2] },
    anchor: [-48, 26, 2],
    summary:
      'Everything NESO does to balance the system — accepting bids and offers, holding reserve, paying wind farms to stop and gas plants to start — costs money, and BSUoS is how that money is collected. Since April 2023 two things changed that make it much easier to explain. First, BSUoS is recovered only from final demand: generators, interconnectors and distribution network operators no longer pay it, so it lands squarely on consumers. Second, it is set as a fixed tariff in advance rather than emerging unpredictably after the event, which removed a genuinely nasty source of volatility from supplier books and, indirectly, from pass-through contracts.',
    deeper:
      'The mechanics of how far ahead the tariff is fixed have themselves been reformed: Ofgem approved changes in October 2024 adjusting the fixed period and the notice period NESO must give. The direction of travel is a predictable charge set for a defined window and published on NESO\'s charging pages. The size of the charge is a different question, and follows directly from the constraint costs described elsewhere in this map — if curtailment rises, BSUoS rises.',
    jargon: [
      { term: 'BSUoS', plain: 'Balancing Services Use of System — the charge recovering the cost of balancing the system.' },
      { term: 'Final demand', plain: 'Electricity actually consumed, as opposed to power flowing between generators and networks.' },
    ],
    relatedIds: ['balancing-mechanism', 'constraints', 'neso', 'the-bill'],
    source: 'https://www.neso.energy/industry-information/charging/balancing-services-use-system-bsuos-charges',
    sourceLabel: 'NESO, Balancing Services Use of System (BSUoS) charges',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'levies',
    title: 'Policy levies: renewables, capacity and legacy schemes',
    layer: ['commercial', 'bill', 'institutions'],
    tourStop: { track: 'money', order: 10 },
    camera: { position: [-77.4, 65.2, -46.6], target: [-104, 12, -20] },
    anchor: [-100, 30, -22],
    summary:
      'A meaningful slice of every business bill funds government energy policy, collected through suppliers rather than through taxation. Contracts for Difference pay low-carbon generators the difference between a strike price and the market price, administered by the Low Carbon Contracts Company; Allocation Round 7 results, published in January 2026, contracted around 14.7 GW including 8.4 GW of offshore wind. The Renewables Obligation and Feed-in Tariffs are closed to new entrants but still being paid for, and will be for years. The Capacity Market pays generators and demand response to be available when the system is tight, funded by a levy on suppliers based on their share of winter peak demand. AAHEDC spreads the cost of distributing electricity in the north of Scotland across all GB consumers.',
    deeper:
      'A CfD is worth understanding properly because it cuts both ways. When market prices are below the strike price, consumers top the generator up; when market prices are above it, the generator pays money back. During the 2022 price spike CfD generators were net payers into the scheme. Note also that these levies are precisely the costs that energy-intensive industries are being exempted from, which necessarily means everyone else carries more of them — a redistribution, not a reduction.',
    jargon: [
      { term: 'CfD', plain: 'Contract for Difference — a contract guaranteeing a generator a fixed strike price, topped up or clawed back against the market.' },
      { term: 'LCCC', plain: 'Low Carbon Contracts Company — the government-owned counterparty that administers CfDs.' },
      { term: 'Capacity Market', plain: 'A scheme paying generation and demand response to be available at times of system stress.' },
      { term: 'AAHEDC', plain: 'Assistance for Areas with High Electricity Distribution Costs — spreads north-of-Scotland distribution costs GB-wide.' },
    ],
    relatedIds: ['ccl-vat', 'eii', 'the-bill', 'desnz'],
    source: 'https://assets.publishing.service.gov.uk/media/6966861de8c04eb2919f773a/contracts-for-difference-allocation-round-7-results-.pdf',
    sourceLabel: 'DESNZ, Contracts for Difference Allocation Round 7 results (January 2026)',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'ccl-vat',
    title: 'Climate Change Levy and VAT',
    layer: ['commercial', 'bill'],
    tourStop: { track: 'money', order: 11 },
    camera: { position: [110.8, 32.6, 26.6], target: [88, 6, 0] },
    anchor: [92, 16, -2],
    summary:
      'Two genuine taxes sit on business electricity, as opposed to the policy costs collected through suppliers. The Climate Change Levy is charged per unit consumed: for the year from 1 April 2026 the main rate on electricity is 0.801p per kWh, rising to 0.827p from April 2027. Businesses in eligible energy-intensive sectors that hold a Climate Change Agreement, committing them to efficiency targets, pay a reduced rate — a 92% discount on the electricity main rate. VAT is then charged at 20% on the whole bill including the levy. A 5% reduced rate applies to qualifying use — domestic and charity non-business — and to genuinely small supplies, defined as no more than 33 kWh per day or 1,000 kWh per month at one premises.',
    deeper:
      'The de minimis rule catches out small businesses in both directions. A small unit consuming under 1,000 kWh a month should be on 5% VAT and is also exempt from CCL, but suppliers apply this from their own records, so a site newly fallen below the threshold may keep paying 20% until someone notices. Charities and some village halls can claim the reduced rate on a declaration. Public EV charging is always standard-rated regardless of quantity.',
    jargon: [
      { term: 'CCL', plain: 'Climate Change Levy — a per-unit tax on business energy use.' },
      { term: 'CCA', plain: 'Climate Change Agreement — an efficiency commitment that earns a large discount on CCL.' },
      { term: 'De minimis', plain: 'A threshold below which small supplies get the reduced VAT rate and CCL relief.' },
    ],
    relatedIds: ['levies', 'eii', 'the-bill'],
    source: 'https://www.gov.uk/guidance/climate-change-levy-rates',
    sourceLabel: 'HMRC, Climate Change Levy rates; and VAT Notice 701/19, Fuel and power',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'eii',
    title: 'Relief for energy-intensive industry',
    layer: ['commercial', 'institutions'],
    camera: { position: [126.2, 39.3, -28.8], target: [92, 7, -6] },
    anchor: [98, 18, -10],
    summary:
      'Britain\'s industrial electricity prices are high by international standards, largely because of the levies and network charges stacked on the unit rate. Government response has been to exempt the most exposed users rather than to reduce the costs. Certified energy-intensive industries receive full exemption from the indirect costs of the Renewables Obligation, Contracts for Difference and Feed-in Tariffs, plus compensation for network charges — a scheme known as the British Industry Supercharger, with the network charging compensation rate rising from 60% to 90% for costs incurred from 1 April 2026. A wider British Industrial Competitiveness Scheme, announced to begin in April 2027, extends relief to several thousand more manufacturers.',
    deeper:
      'Every exemption is a transfer. Costs not recovered from exempt sites are recovered from everyone else, unless the Exchequer funds the gap — which is precisely why the design of these schemes is contested, and why the announcements are always careful to say who is not paying more. For a business, the practical question is whether it holds or could obtain an EII certificate; eligibility is sector-based and defined by electricity intensity, and the compensation must be claimed, not received automatically.',
    jargon: [
      { term: 'EII', plain: 'Energy-intensive industry — a certified category of business eligible for relief from energy policy costs.' },
      { term: 'Supercharger', plain: 'The British Industry Supercharger — the package of levy exemptions and network charge compensation for EIIs.' },
    ],
    relatedIds: ['levies', 'ccl-vat', 'desnz'],
    source: 'https://www.gov.uk/government/consultations/british-industry-supercharger-network-charging-compensation-scheme/outcome/government-response-british-industry-supercharger-network-charging-compensation-scheme',
    sourceLabel: 'DESNZ, British Industry Supercharger network charging compensation scheme',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'ppas-regos',
    title: 'PPAs, REGOs and what "100% renewable" means',
    layer: ['commercial'],
    tourStop: { track: 'money', order: 12 },
    camera: { position: [-142, 67, 42], target: [-104, 10, 4] },
    anchor: [-104, 30, 4],
    summary:
      'A corporate power purchase agreement is a long-term contract between a business and a specific generator. In a sleeved PPA a supplier sits in the middle, delivering the power and handling the market mechanics. In a virtual PPA nothing physical changes hands at all: it is a financial contract for difference against a wholesale reference price, with the certificates transferred separately. Certificates are the crux. A Renewable Energy Guarantee of Origin is issued for each megawatt hour of renewable generation and can be sold separately from the electricity, so a "100% renewable" tariff may mean nothing more than that the supplier bought enough certificates to cover its sales. That is a real, auditable claim — but it is not the same as causing new renewable generation to exist.',
    deeper:
      'Ofgem has consulted on tightening the rules on green tariff claims, requiring suppliers to hold evidence and to be clear where a tariff produces no additional environmental benefit. If additionality matters to your organisation — and it does for anyone reporting against a science-based target — the questions to ask are whether the contract is with an identified asset, whether it is long-term enough to have supported that asset\'s financing, and whether the certificates are retired on your behalf. A cheap REGO-backed tariff answers none of those in the affirmative.',
    jargon: [
      { term: 'PPA', plain: 'Power purchase agreement — a direct long-term contract to buy power from a specific generator.' },
      { term: 'REGO', plain: 'Renewable Energy Guarantee of Origin — a certificate proving a unit was renewably generated. Tradable separately from the power.' },
      { term: 'Additionality', plain: 'Whether your purchase actually caused new renewable generation to be built.' },
    ],
    relatedIds: ['wholesale-market', 'levies', 'behind-the-meter'],
    source: 'https://www.ofgem.gov.uk/environmental-and-social-schemes/renewable-energy-guarantees-origin-rego',
    sourceLabel: 'Ofgem, Renewable Energy Guarantees of Origin (REGO)',
    verifiedOn: '2026-08-10',
  },

  // ==========================================================================
  // WHO IS IN CHARGE
  // ==========================================================================
  {
    id: 'desnz',
    title: 'DESNZ: who sets the policy',
    layer: ['institutions'],
    camera: { position: [-58, 84.8, 80.2], target: [-20, 24, 8] },
    anchor: [-20, 48, 8],
    summary:
      'The Department for Energy Security and Net Zero sets energy policy and legislates. It decides what the Contracts for Difference scheme buys and on what terms, it set the Clean Power 2030 target of at least 95% of generation from clean sources by 2030, it ran the REMA review that concluded in July 2025 that GB will keep a single national wholesale price, and it decides who gets relief from policy costs. What DESNZ does not do is regulate companies or run the system day to day. When something on a bill is the result of a political choice — levies, exemptions, targets — the decision was made here, and the regulator and system operator are implementing it.',
    jargon: [
      { term: 'DESNZ', plain: 'Department for Energy Security and Net Zero — the government department responsible for energy policy.' },
      { term: 'Clean Power 2030', plain: 'The target for at least 95% of GB generation to come from clean sources by 2030.' },
    ],
    relatedIds: ['ofgem', 'neso', 'levies', 'whats-changing'],
    source: 'https://www.gov.uk/government/publications/clean-power-2030-action-plan/clean-power-2030-action-plan-a-new-era-of-clean-electricity-main-report',
    sourceLabel: 'DESNZ, Clean Power 2030 Action Plan',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'ofgem',
    title: 'Ofgem: who regulates',
    layer: ['institutions'],
    camera: { position: [-30.2, 84.8, 76.4], target: [4, 24, 8] },
    anchor: [4, 48, 8],
    summary:
      'Ofgem is the independent regulator. It grants and enforces the licences that suppliers, generators and networks need to operate; it sets the revenues that monopoly networks may earn through RIIO price controls; it approves or rejects changes to the industry codes; and it writes the rules protecting consumers, including the non-domestic and microbusiness protections that govern how businesses are sold energy. Almost every structural fact in this map exists because Ofgem decided it: the Targeted Charging Review that reshaped TNUoS, the TMO4+ connections reform, the DSO obligations on distribution networks, and the requirement that broker commissions be disclosed. It is accountable to Parliament, not to ministers, though its statutory duties are set in legislation.',
    jargon: [
      { term: 'Ofgem', plain: 'The Office of Gas and Electricity Markets — the independent energy regulator for Great Britain.' },
      { term: 'Licence condition', plain: 'A binding rule attached to a company\'s licence. Breaching one can mean enforcement action and fines.' },
    ],
    relatedIds: ['desnz', 'codes', 'brokers', 'transmission-network'],
    source: 'https://www.ofgem.gov.uk/energy-regulation',
    sourceLabel: 'Ofgem, Energy regulation: how we regulate',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'elexon',
    title: 'Elexon: who does the sums',
    layer: ['institutions'],
    camera: { position: [31.6, 77, 59.2], target: [62, 20, 6] },
    anchor: [62, 44, 6],
    summary:
      'Every half hour, somebody has to work out how much electricity each party actually took from the system, compare it with what they contracted for, and price the difference. That is settlement, and Elexon runs it under the Balancing and Settlement Code. It collects meter data, calculates each party\'s imbalance, and moves money accordingly — the invisible clearing house that makes a market in something you cannot see or store work at all. Elexon is also the delivery body for Market-wide Half Hourly Settlement, and administers the network charging compensation scheme for energy-intensive industries. Most people in the industry never deal with Elexon directly, and everything they do depends on it.',
    jargon: [
      { term: 'BSC', plain: 'Balancing and Settlement Code — the rulebook for electricity settlement in GB.' },
      { term: 'Settlement', plain: 'Working out who took what, comparing it with what they bought, and settling the difference in money.' },
    ],
    relatedIds: ['settlement', 'mhhs', 'codes', 'wholesale-market'],
    source: 'https://www.elexon.co.uk/bsc/about/about-ELEXON/',
    sourceLabel: 'Elexon, About Elexon, its work and its roles',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'codes',
    title: 'The codes: the rulebooks nobody outside the industry has heard of',
    layer: ['institutions'],
    camera: { position: [3.6, 79, 68.8], target: [34, 22, 8] },
    anchor: [34, 46, 8],
    summary:
      'Beneath the legislation and the licences sit the industry codes — long, technical, multi-party contracts that actually define how the market operates. The Balancing and Settlement Code governs settlement. The Connection and Use of System Code governs transmission connections and charging, including TNUoS. The Distribution Connection and Use of System Agreement does the same for distribution and DUoS. The Grid Code sets the technical requirements for connecting to the transmission system. Changes are proposed by industry parties, worked through a modification process and ultimately approved or rejected by Ofgem — which is why a charge on your bill can be traced back to a modification with a name like CMP361 and a paper trail years long.',
    deeper:
      'This machinery is itself being reformed. The Energy Act 2023 gave Ofgem a strategic role over the codes and provided for licensed code managers to take over governance, with the first appointments expected during 2026. Ofgem has decided to consolidate the CUSC and DCUSA into an electricity commercial code, and the Grid Code, SQSS, STC and Distribution Code into an electricity technical code, while leaving the BSC, REC and SEC standing. The intent is to make the rulebooks faster to change; the transition itself will take years.',
    jargon: [
      { term: 'CUSC', plain: 'Connection and Use of System Code — governs transmission connections and charging.' },
      { term: 'Modification', plain: 'A formal proposal to change an industry code. The route by which most charges on your bill came to exist.' },
      { term: 'Code manager', plain: 'A new licensed role taking over day-to-day governance of an industry code.' },
    ],
    relatedIds: ['ofgem', 'elexon', 'tnuos', 'duos'],
    source: 'https://www.ofgem.gov.uk/energy-policy-and-regulation/policy-and-regulatory-programmes/energy-code-reform',
    sourceLabel: 'Ofgem, Energy code reform',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'supplier',
    title: 'The supplier: the only party you chose',
    layer: ['institutions', 'commercial'],
    camera: { position: [110.8, 53.8, 34.2], target: [88, 12, 0] },
    anchor: [88, 30, 0],
    summary:
      'The supplier is the company whose name is on the bill, and the only party in this entire map that you selected. It buys electricity in the wholesale market, contracts with you, takes the credit risk, collects the network charges and levies on behalf of everyone else, and passes the money upstream. It does not generate your electricity, own your wires, read your meter or run the system. It is a licensed intermediary — regulated by Ofgem, obliged to follow the standards of conduct that now apply to all non-domestic customers of any size, and required to be a party to the industry codes that make the whole thing settle.',
    jargon: [
      { term: 'Standards of conduct', plain: 'Ofgem licence obligations requiring suppliers to treat customers fairly. Extended to all business sizes in 2024.' },
    ],
    relatedIds: ['supplier-quote', 'the-bill', 'brokers', 'ofgem'],
    source: 'https://www.ofgem.gov.uk/energy-regulation/domestic-and-non-domestic/non-domestic-energy-supply',
    sourceLabel: 'Ofgem, Non-domestic energy supply',
    verifiedOn: '2026-08-10',
  },

  {
    id: 'whats-changing',
    title: 'What is changing right now',
    layer: ['institutions', 'commercial'],
    camera: { position: [-24.2, 92.4, 105], target: [10, 24, 10] },
    anchor: [10, 54, 10],
    summary:
      'Four reforms are live and worth tracking. Reformed national pricing: after the July 2025 REMA decision to reject zonal pricing, government and NESO are designing changes to network charging, balancing and CfDs within a single national price. Clean Power 2030: the target of at least 95% clean generation by 2030, which drives the network build showing up in TNUoS. Connections reform: TMO4+, approved April 2025, reordering the queue on readiness and system need. And price controls: RIIO-3 for transmission began on 1 April 2026 and runs to 2031, while distribution moves to RIIO-ED3 in April 2028. Together these determine most of what a business bill will look like at the end of the decade.',
    deeper:
      'Two more to watch in the background. Market-wide Half Hourly Settlement completes in 2027 and changes what suppliers can see and sell. And energy code reform will hand governance of the industry rulebooks to licensed code managers, with the first appointments expected during 2026. None of these is finished; all of them have moved before. Where this map states a future date, treat it as the current plan rather than a certainty.',
    relatedIds: ['merit-order', 'tnuos', 'connections-queue', 'mhhs', 'codes'],
    source: 'https://www.gov.uk/government/publications/review-of-electricity-market-arrangements-rema-summer-update-2025',
    sourceLabel: 'DESNZ REMA Summer Update 2025; Ofgem RIIO-3 and TMO4+ decisions',
    verifiedOn: '2026-08-10',
  },
];

/**
 * ============================================================================
 * SECTIONS
 * ============================================================================
 *
 * How the nodes are grouped in the readable article below the canvas, and in
 * the "jump to" list. The article is a first-class deliverable — it is the
 * screen-reader experience, the no-WebGL experience and the SEO surface — so
 * its structure and its linking prose live here with the rest of the copy,
 * not in a component.
 *
 * Every node id must appear in exactly one section. There is a test for this.
 */
export const sections: {
  id: string;
  title: string;
  intro: string;
  nodeIds: string[];
}[] = [
  {
    id: 'generation',
    title: 'Generation',
    intro:
      'Electricity starts as something else — wind, gas, uranium, sunlight — and the mix changes by the minute. This section covers what Britain generates from, how imports fit in, and the pricing rule that surprises every newcomer.',
    nodeIds: ['generation-mix', 'merit-order', 'interconnectors', 'embedded-generation'],
  },
  {
    id: 'transmission',
    title: 'Transmission',
    intro:
      'The high-voltage backbone, who owns it, who runs it, and what it costs to keep supply and demand matched second by second across the whole country.',
    nodeIds: ['transmission-network', 'neso', 'balancing-mechanism', 'constraints'],
  },
  {
    id: 'distribution',
    title: 'Distribution',
    intro:
      'Where the national network hands over to the local one. This is the part of the system a business has no choice about, and the part most likely to start paying businesses in the next few years.',
    nodeIds: ['grid-supply-point', 'distribution-network', 'connections-queue', 'dno-to-dso'],
  },
  {
    id: 'meter',
    title: 'The meter and the site',
    intro:
      'Where the system meets the building. Your MPAN, how your consumption is settled, the companies you did not know you had contracts with, and the site-level charges that catch people out.',
    nodeIds: ['mpan', 'settlement', 'mhhs', 'mop', 'site-capacity', 'behind-the-meter'],
  },
  {
    id: 'commercial',
    title: 'The commercial chain',
    intro:
      'Money travels the opposite way to electricity. This section follows it back up the chain: from the bill, through the supplier and the broker, into the wholesale market.',
    nodeIds: [
      'the-bill',
      'supplier-quote',
      'contract-types',
      'brokers',
      'contract-lifecycle',
      'wholesale-market',
      'ppas-regos',
    ],
  },
  {
    id: 'charges',
    title: 'Network charges, levies and taxes',
    intro:
      'The costs that are not the electricity. Together these are usually more than half a business bill, and they are set by processes the customer has no part in.',
    nodeIds: ['duos', 'tnuos', 'bsuos', 'levies', 'ccl-vat', 'eii'],
  },
  {
    id: 'institutions',
    title: "Who's in charge",
    intro:
      'Five bodies and a shelf of rulebooks. Knowing which one to blame for a given line on a bill is most of what separates a confident conversation from a vague one.',
    nodeIds: ['desnz', 'ofgem', 'elexon', 'codes', 'supplier', 'whats-changing'],
  },
];

/** Tour stops for a track, in order. */
export function tourFor(track: 'electron' | 'money'): ContentNode[] {
  return content
    .filter((n) => n.tourStop?.track === track)
    .sort((a, b) => a.tourStop!.order - b.tourStop!.order);
}

/** Look up a node by id. */
export function nodeById(id: string): ContentNode | undefined {
  return content.find((n) => n.id === id);
}
