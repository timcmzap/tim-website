/**
 * CONTENT — index of the three layers, and how they are arranged on the page.
 *
 * The words live in physical.ts, readings.ts and commercial.ts. Nothing in the scene or the
 * interface contains explanatory prose beyond labels and the notes below.
 */
import type { ContentNode, Lens, Mode } from './types';
import { physical } from './physical';
import { readings } from './readings';
import { commercial } from './commercial';

export const content: ContentNode[] = [...physical, ...readings, ...commercial];

/** The honest small print about the model itself. Shown under the map, and in the written version. */
export const scaleNote =
  'Everything is built at real size. The distances between sites are shortened so that one view can hold the whole chain: a wind farm like this would be tens of kilometres offshore, and the line inland far longer.';

export const layers: Record<Mode, { title: string; tour: string; blurb: string; intro: string }> = {
  physical: {
    title: 'Physical',
    tour: 'Follow the power',
    blurb: 'Generation, networks and the kit in between',
    intro:
      'What the grid is made of and how it works, from a wind farm in the North Sea to a meter on an industrial estate. Voltage is the thread: up for the long haul, then down in steps.',
  },
  data: {
    title: 'Data',
    tour: 'Follow the data',
    blurb: 'Who reads the meter, and how readings become a bill',
    intro:
      'The step between the power and the money. Meters record every half hour, companies collect and check the readings, and Elexon uses them to work out which supplier owes what.',
  },
  commercial: {
    title: 'Commercial',
    tour: 'Follow the money',
    blurb: 'Who is paid, for what, and who decides',
    intro:
      'The same landscape, read as a set of payments. One bill pays the supplier, and the supplier pays for energy, networks, balancing, government schemes and tax. Each payment leads back to something you can see on the physical layer.',
  },
};

/** Every node id must appear in exactly one section. Checked in tools/check-content.mjs. */
export const sections: { id: string; mode: Mode; title: string; intro: string; nodeIds: string[] }[] = [
  {
    id: 'generation', mode: 'physical', title: 'Generation',
    intro: 'Where the power comes from, and what each kind of plant can and cannot do for the system.',
    nodeIds: ['generation-mix', 'offshore-wind', 'nuclear', 'gas-generation', 'interconnectors'],
  },
  {
    id: 'transmission', mode: 'physical', title: 'Transmission',
    intro: 'The 400 kV network, the equipment that switches it, and the two limits it runs against: frequency and heat.',
    nodeIds: ['substation', 'transmission-network', 'frequency', 'constraints'],
  },
  {
    id: 'distribution', mode: 'physical', title: 'Distribution',
    intro: 'Four steps down in voltage, and a network built for one-way flow learning to work both ways.',
    nodeIds: ['embedded-generation', 'grid-supply-point', 'storage', 'distribution-network', 'anaerobic-digestion', 'low-voltage', 'connections-queue', 'dno-to-dso'],
  },
  {
    id: 'site', mode: 'physical', title: 'The customer’s site',
    intro: 'What happens on either side of the meter.',
    nodeIds: ['site-supply', 'behind-the-meter'],
  },
  {
    id: 'collecting', mode: 'data', title: 'From the meter to Elexon',
    intro: 'Who takes the reading, who checks it and how it travels.',
    nodeIds: ['two-meters', 'metering-service', 'data-service', 'data-platform'],
  },
  {
    id: 'settling', mode: 'data', title: 'Settling up',
    intro: 'How millions of readings become one sum for each supplier, and why it is worked out more than once.',
    nodeIds: ['adding-up', 'contracted-used', 'imbalance-bill', 'settlement-runs'],
  },
  {
    id: 'buying', mode: 'commercial', title: 'Buying electricity',
    intro: 'The customer, the supplier and the contract between them.',
    nodeIds: ['the-bill', 'supplier', 'contract-types', 'brokers', 'contract-lifecycle'],
  },
  {
    id: 'market', mode: 'commercial', title: 'The market',
    intro: 'How energy is priced, traded, balanced and settled.',
    nodeIds: ['wholesale-market', 'merit-order', 'balancing-mechanism', 'settlement', 'ppas-regos'],
  },
  {
    id: 'charges', mode: 'commercial', title: 'Networks, levies and tax',
    intro: 'The parts of the bill that are not energy. Together they are usually more than half.',
    nodeIds: ['tnuos', 'duos', 'site-capacity', 'bsuos', 'levies', 'ccl-vat', 'eii'],
  },
  {
    id: 'metering', mode: 'commercial', title: 'Metering',
    intro: 'The number that identifies the supply, and the companies that look after the meter.',
    nodeIds: ['mpan', 'mop'],
  },
  {
    id: 'who', mode: 'commercial', title: 'Who does what',
    intro: 'Policy, regulation, operation, ownership and accounting are separate jobs, done by separate bodies.',
    nodeIds: ['desnz', 'ofgem', 'neso', 'network-owners', 'elexon', 'lccc', 'codes', 'whats-changing'],
  },
];

const tour = (mode: Mode) => content.filter((n) => n.mode === mode && n.stop).sort((a, b) => a.stop! - b.stop!);
const stops: Record<Mode, ContentNode[]> = { physical: tour('physical'), data: tour('data'), commercial: tour('commercial') };
/** The layers in order, and the one each tour leads on to. */
export const ORDER: Mode[] = ['physical', 'data', 'commercial'];
export const after = (m: Mode): Mode => ORDER[(ORDER.indexOf(m) + 1) % ORDER.length];

/** Stops on a layer's guided tour, in order. */
export const tourFor = (mode: Mode) => stops[mode];

const byId = new Map(content.map((n) => [n.id, n]));
export const nodeById = (id: string | null | undefined) => (id ? byId.get(id) : undefined);

/** Topics that have a marker on the map for a given layer and lens. */
export const pinsFor = (mode: Mode, lens: Lens) => content.filter((n) => n.mode === mode && (mode !== 'commercial' || n.lens === lens));

/** The topic on another layer that shares this one's place, whichever of the two names the other. */
export const counterpart = (id: string | null | undefined, mode: Mode) => { const n = nodeById(id), m = nodeById(n?.mirror); return !n ? undefined : m?.mode === mode ? m : content.find((x) => x.mode === mode && x.mirror === n.id); };
