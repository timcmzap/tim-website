/**
 * node film/render.mjs <port> <cut> <outDir> stills 0,2.5,9 | frames [fromSec] [toSec]
 * Env: W, H (default 1080x1350), FPS (30). Chrome as for tools/shots.mjs.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
const [port, cut, out, what, a, b] = process.argv.slice(2), W = +(process.env.W ?? 1080), H = +(process.env.H ?? 1350), FPS = +(process.env.FPS ?? 30);
mkdirSync(out, { recursive: true });
const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const wait = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id); } if (d.method === 'Runtime.exceptionThrown') console.log('EXC', (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 500)); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') console.log('ERR', d.params.args.map((x) => x.value ?? x.description).join(' ').slice(0, 500)); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id, late = setTimeout(() => { console.log('No answer to', method); process.exit(1); }, 30000); wait.set(i, (d) => { clearTimeout(late); r(d); }); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'js'); return r.result.result.value; };
await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setBlockedURLs', { urls: ['*/@vite/client*'] }); // no auto-reload part-way through await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `http://localhost:5173/projects/uk-electricity-map/film/index.html?cut=${cut}&w=${W}&h=${H}` });
for (let i = 0; ; i++) { await new Promise((r) => setTimeout(r, 300)); if (await js('!!window.filmReady').catch(() => 0)) break; if (i > 200) throw new Error('not ready'); }
const size = () => send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false }); await send('Page.bringToFront'); await size(); await new Promise((r) => setTimeout(r, 400)); // the page load forgets it
const shot = async (t, name) => { await js(`film.draw(${t})`); const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 98, optimizeForSpeed: true, clip: { x: 0, y: 0, width: W, height: H, scale: 1 } }); const B = Buffer.from(s.result.data, 'base64'); let i = 2; while (!(B[i + 1] >= 0xc0 && B[i + 1] <= 0xc2)) i += 2 + B.readUInt16BE(i + 2); if (B.readUInt16BE(i + 5) !== H || B.readUInt16BE(i + 7) !== W) throw new Error('Frame came out the wrong size.'); writeFileSync(`${out}/${name}.jpg`, B); };
const T = Date.now(); let n = 0;
if (what === 'stills') for (const t of a.split(',')) { await shot(+t, `s${(+t).toFixed(2).padStart(5, '0')}`); n++; }
else { const len = await js('film.length'), f0 = Math.round((+a || 0) * FPS), f1 = Math.round((b ? +b : len) * FPS); for (let f = f0; f < f1; f++) { await shot(f / FPS, 'f' + String(f).padStart(5, '0')); if (++n % 300 === 0) console.log(n, 'frames', ((Date.now() - T) / n).toFixed(0), 'ms each'); } }
console.log(n, 'images,', ((Date.now() - T) / n).toFixed(0), 'ms each'); await fetch(`http://127.0.0.1:${port}/json/close/${tab.id}`); ws.close();
