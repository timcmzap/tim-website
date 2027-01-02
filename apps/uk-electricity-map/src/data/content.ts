/**
 * CONTENT — index of the two layers, and how they are arranged on the page.
 *
 * The words live in physical.ts and commercial.ts. Nothing in the scene or the
 * interface contains explanatory prose beyond labels and the notes below.
 */
import type { ContentNode, Lens, Mode } from './types';
import { physical } from './physical';
import { commercial } from './commercial';

export const content: ContentNode[] = [...physical, ...commercial];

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

const stops: Record<Mode, ContentNode[]> = {
  physical: content.filter((n) => n.mode === 'physical' && n.stop).sort((a, b) => a.stop! - b.stop!),
  commercial: content.filter((n) => n.mode === 'commercial' && n.stop).sort((a, b) => a.stop! - b.stop!),
};
/** Stops on a layer's guided tour, in order. */
export const tourFor = (mode: Mode) => stops[mode];

const byId = new Map(content.map((n) => [n.id, n]));
export const nodeById = (id: string | null | undefined) => (id ? byId.get(id) : undefined);

/** Topics that have a marker on the map for a given layer and lens. */
export const pinsFor = (mode: Mode, lens: Lens) => content.filter((n) => n.mode === mode && (mode === 'physical' || n.lens === lens));
