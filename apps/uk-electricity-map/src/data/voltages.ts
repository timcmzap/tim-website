/** Colours for the power-flow overlay and its key. One place, so they always match. */
export const VOLTAGES = {
  dc: { label: 'HVDC and offshore', color: '#B07BFF' },
  v400: { label: '400 kV', color: '#3FA0FF' },
  v132: { label: '132 kV', color: '#19C2B0' },
  v33: { label: '33 kV', color: '#7ACB3C' },
  v11: { label: '11 kV and below', color: '#FFB02E' },
  limit: { label: 'At its limit', color: '#FF5A4D' },
} as const;
export type VoltageKey = keyof typeof VOLTAGES;

/** Which colour each physical marker takes. */
export const nodeVoltage: Record<string, VoltageKey> = {
  'offshore-wind': 'dc', interconnectors: 'dc', nuclear: 'v400', 'gas-generation': 'v400', substation: 'v400', 'transmission-network': 'v400', frequency: 'v400', constraints: 'limit',
  'grid-supply-point': 'v132', storage: 'v33', 'embedded-generation': 'v33', 'dno-to-dso': 'v33', 'distribution-network': 'v11', 'anaerobic-digestion': 'v11', 'low-voltage': 'v11', 'site-supply': 'v11', 'behind-the-meter': 'v11',
};

/** Links drawn between organisations. */
export const TIES = {
  owns: { label: 'Owned by government', color: '#E07A3F' },
  regulates: { label: 'Licensed or overseen by Ofgem', color: '#3F7FD6' },
} as const;

/** What is travelling on the data layer. */
export const READINGS = {
  site: { label: 'Readings from customers’ meters', color: '#34C78A' },
  plant: { label: 'Readings from power stations and the grid', color: '#6DB4FF' },
  trades: { label: 'What suppliers have bought', color: '#ECD35E' },
} as const;
export const nodeReading: Record<string, keyof typeof READINGS> = { 'two-meters': 'plant', 'contracted-used': 'trades', 'imbalance-bill': 'trades' };
