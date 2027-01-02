/**
 * Checks the content files hang together: ids are unique, links resolve, every
 * topic is in exactly one section, tours are numbered without gaps and the bill
 * adds up. Runs in `npm run build`.
 */
import { build } from 'vite';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const out = await build({ root, configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: { content: resolve(root, 'src/data/content.ts'), bill: resolve(root, 'src/data/billBreakdown.ts') }, formats: ['es'] } } });
const load = async (name) => { const c = (Array.isArray(out) ? out[0] : out).output.find((o) => o.name === name); return import('data:text/javascript;base64,' + Buffer.from(c.code).toString('base64')); };
const { content, sections, tourFor } = await load('content'), { billBreakdown } = await load('bill');
const bad = [], ids = new Set();
for (const n of content) { if (ids.has(n.id)) bad.push(`duplicate id ${n.id}`); ids.add(n.id); }
for (const n of content) {
  for (const r of [...(n.relatedIds ?? []), ...(n.mirror ? [n.mirror] : [])]) if (!ids.has(r)) bad.push(`${n.id} links to missing ${r}`);
  if (n.mirror && content.find((x) => x.id === n.mirror)?.mode === n.mode) bad.push(`${n.id} mirrors a topic on its own layer`);
  const where = sections.filter((s) => s.nodeIds.includes(n.id)); if (where.length !== 1) bad.push(`${n.id} is in ${where.length} sections`);
  if (where[0] && where[0].mode !== n.mode) bad.push(`${n.id} is filed under the wrong layer`);
  const words = n.summary.split(/\s+/).length; if (words < 70 || words > 150) bad.push(`${n.id} summary is ${words} words`);
  if (!/^https:\/\//.test(n.source) || !/^\d{4}-\d\d-\d\d$/.test(n.verifiedOn)) bad.push(`${n.id} source or date`);
}
for (const m of ['physical', 'data', 'commercial']) tourFor(m).forEach((n, i) => { if (n.stop !== i + 1) bad.push(`${m} tour: ${n.id} is stop ${n.stop}, expected ${i + 1}`); });
const total = billBreakdown.segments.reduce((a, s) => a + s.percent, 0); if (total !== 100) bad.push(`bill totals ${total}%`);
for (const s of billBreakdown.segments) if (!ids.has(s.nodeId)) bad.push(`bill links to missing ${s.nodeId}`);
if (bad.length) { console.error('\n  ✗ content check failed:\n    ' + bad.join('\n    ') + '\n'); process.exit(1); }
console.log(`  ✓ ${content.length} topics (${tourFor('physical').length} + ${tourFor('data').length} + ${tourFor('commercial').length} tour stops), links and bill all consistent.`);
