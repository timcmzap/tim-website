/* Copies British Gas and Fuse prices from the official supplier feed into
 * projects/tariff-checker/data/official/, one small file per region.
 *
 *   node apps/tariff-checker/tools/fetch-official-tariffs.mjs
 *
 * The register can't be read from a web page, so this has to run somewhere else
 * first. Prices change, so once suppliers are on the feed run it every day.
 *
 *   --sample <folder>  proves the reader works, using the feed's own made-up
 *                      supplier in one region. It takes a few minutes, because the
 *                      sample only allows five lookups a minute. It refuses to
 *                      write inside projects/. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REGIONS, REGISTER, readSupplier, realSuppliers, WANTED } from '../server/official.mjs';

const PUBLIC = fileURLToPath(new URL('../../../projects/', import.meta.url));
const flag = process.argv.indexOf('--sample');
const sample = flag > 0;
const out = sample ? resolve(process.argv[flag + 1] || '') : join(PUBLIC, 'tariff-checker/data/official');
if (sample && (!process.argv[flag + 1] || `${out}/`.startsWith(PUBLIC))) throw new Error('Sample prices need a folder outside projects/.');

// The sample's tariffs have all closed, so read it as of a day they were on sale.
const regions = sample ? ['_L'] : REGIONS;
const now = sample ? new Date('2026-05-08T12:00:00Z') : new Date();
const suppliers = sample
  ? [{ ...WANTED[0], name: 'Sample', mpid: 'BGAS', api: 'https://api-test.retailenergycode.co.uk/sample-supplier' }]
  : realSuppliers((await (await fetch(REGISTER, { signal: AbortSignal.timeout(20000) })).json()).data);

const read = await Promise.allSettled(suppliers.map(s => readSupplier(s, now, regions)));
read.forEach((r, i) => { if (r.status === 'rejected') console.error(`${suppliers[i].name}: ${r.reason.message}. Keeping its last prices, if they're under three days old.`); });

const found = {};
await mkdir(out, { recursive: true });
for (const region of regions) {
  const file = join(out, `${region.slice(1)}.json`); // GitHub Pages skips names that start with _
  const before = await readFile(file, 'utf8').then(JSON.parse).catch(() => ({ offers: [] }));
  const offers = read.flatMap((r, i) => (r.status === 'fulfilled'
    ? r.value[region].map(o => ({ ...o, read: now.toISOString() }))
    : before.offers.filter(o => o.supplierId === suppliers[i].id && now - new Date(o.read) < 3 * 864e5)));
  for (const o of offers) found[o.supplier] = (found[o.supplier] || 0) + 1;
  await writeFile(file, `${JSON.stringify({ offers })}\n`);
}
console.log(Object.keys(found).length ? Object.entries(found).map(([k, n]) => `${k}: ${n} prices across ${regions.length} ${regions.length === 1 ? 'region' : 'regions'}`).join('\n') : 'Neither British Gas nor Fuse is on the official register yet.');
