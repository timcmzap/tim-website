/**
 * Takes repeatable screenshots of the running dev server with the real GPU.
 *
 *   node tools/shots.mjs <port> <outDir> <jobs.json> [WxH] [dpr]
 *
 * Needs `npm run dev` running and a Chrome started with
 *   --headless=new --remote-debugging-port=<port>
 * Each job is { name, js, wait } — `js` runs in the page, then the shot is
 * taken. In dev the page exposes window.__uem.view({ pos, target, fov }) so a
 * close-up can be re-taken from exactly the same place after every change.
 */
import { writeFileSync, readFileSync } from 'node:fs';
const [port, out, jobsFile, size = '1600x900', dpr = '1'] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const jobs = JSON.parse(readFileSync(jobsFile, 'utf8'));
const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
let page = list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const wait = new Map(); const logs = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 600));
  if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) logs.push(d.params.type + ' ' + d.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 900));
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: Number(dpr), mobile: w < 768 });
for (const j of jobs) {
  if (j.url) { await send('Page.navigate', { url: j.url }); await sleep(j.load ?? 2500); }
  if (j.js) {
    const r = await send('Runtime.evaluate', { expression: `(async()=>{${j.js}})()`, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) console.log(j.name, 'JS ERROR', r.result.exceptionDetails.exception?.description?.slice(0, 400));
    else if (r.result?.result?.value !== undefined) console.log(j.name, '→', r.result.result.value);
  }
  await sleep(j.wait ?? 1200);
  if (j.name && !j.skip) {
    const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
    writeFileSync(`${out}/${j.name}.jpg`, Buffer.from(s.result.data, 'base64'));
  }
}
if (logs.length) console.log([...new Set(logs)].slice(0, 12).join('\n'));
ws.close();
