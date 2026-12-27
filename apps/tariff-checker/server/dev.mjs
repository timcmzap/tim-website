/* Local server for the tariff checker: node apps/tariff-checker/server/dev.mjs
 *
 * Serves the whole site, plus the EPC lookup at /api/epc.
 *   With EPC_API_TOKEN set in apps/tariff-checker/.env (which git ignores), it
 *   calls the real EPC service. Without it, every postcode returns the same made-up street, built from the
 *   government's published sample certificates, and the page says so.
 * The sample homes only exist here. They are not in anything that gets deployed. */
import { createServer } from 'node:http';
import { readFile, readdir, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleEpc, readCertificate } from './epc.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const FIXTURES = fileURLToPath(new URL('../test/fixtures/', import.meta.url));
const PORT = Number(process.env.PORT) || 8898;
try { process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url))); } catch { /* no key, so sample homes */ }
const TOKEN = process.env.EPC_API_TOKEN;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

async function sampleHomes() {
  const homes = [];
  for (const file of (await readdir(FIXTURES)).filter(f => f.endsWith('.json')).sort()) {
    const raw = JSON.parse(await readFile(join(FIXTURES, file), 'utf8'));
    const home = readCertificate(raw.data || raw);
    if (home.type && home.heatDemand && home.area < 250) homes.push(home); // two samples are the size of a school
  }
  return homes.map((home, i) => ({
    listing: { id: `0000-0000-0000-0000-${String(i + 1).padStart(4, '0')}`, address: `${i + 1} Example Street`, band: home.band, date: home.date },
    home,
  }));
}

async function sample({ postcode, certificate }) {
  const homes = await sampleHomes();
  if (postcode) return { sample: true, homes: homes.map(h => h.listing) };
  const hit = homes.find(h => h.listing.id === certificate);
  return hit && { sample: true, home: hit.home };
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === '/api/epc') {
    let sent = '';
    for await (const chunk of req) sent += chunk;
    if (!TOKEN) {
      const body = await sample(JSON.parse(sent || '{}'));
      res.writeHead(body ? 200 : 404, { 'content-type': 'application/json' });
      return res.end(JSON.stringify(body || { error: 'not_found' }));
    }
    const out = await handleEpc(new Request(url, { method: req.method, headers: req.headers, body: sent || undefined }), { token: TOKEN });
    res.writeHead(out.status, Object.fromEntries(out.headers));
    return res.end(await out.text());
  }
  try {
    let path = join(ROOT, normalize(decodeURIComponent(url.pathname)));
    if (!path.startsWith(ROOT) || /\/\./.test(path.slice(ROOT.length - 1))) throw new Error('outside');
    if ((await stat(path)).isDirectory()) {
      if (!url.pathname.endsWith('/')) { res.writeHead(301, { location: `${url.pathname}/` }); return res.end(); }
      path = join(path, 'index.html');
    }
    const body = await readFile(path);
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Tariff checker: http://localhost:${PORT}/projects/tariff-checker/ (${TOKEN ? 'live EPC data' : 'sample homes'})`));
