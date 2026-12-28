/* Reading the improvements on an energy certificate. */

/* Which part of the house a job is done to. The order matters: "heat pump with
 * underfloor heating" is heating, not a floor. */
const JOBS = [[/solar|photovoltaic|wind turbine|roof|loft/i, 'roof'], [/heat pump|boiler|heating|heaters?|cylinder|thermostat|heat recovery|hot water/i, 'heating'], [/wall/i, 'walls'], [/glaz|window|draught|door/i, 'windows'], [/floor/i, 'floor'], [/light/i, 'lighting']];
export const partOf = name => JOBS.find(([words]) => words.test(name))?.[1] || '';

/* "£500 to £1,500" against £180 a year -> "about 6 years" */
export function payback({ cost, saving }) {
  const ends = (cost || '').match(/\d[\d,]*/g)?.map(x => Number(x.replace(/,/g, '')));
  if (!ends || !saving) return '';
  const years = ends.reduce((a, b) => a + b) / ends.length / saving;
  return years < 1 ? 'Pays back within a year' : years > 40 ? 'Takes over 40 years to pay back' : `Pays back in about ${Math.round(years)} ${Math.round(years) === 1 ? 'year' : 'years'}`;
}
