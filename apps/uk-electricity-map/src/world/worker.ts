/** Runs on its own thread: sums that need nothing from the page. */
import { work, type Jobs } from './work';

const post = postMessage as (m: unknown, t: Transferable[]) => void;
onmessage = (e: MessageEvent<{ id: number; kind: keyof Jobs; arg: never }>) => { const { id, kind, arg } = e.data, out = work[kind](arg), move = new Set<Transferable>(); const walk = (x: unknown) => { if (ArrayBuffer.isView(x)) move.add(x.buffer as ArrayBuffer); else if (x && typeof x === 'object') Object.values(x).forEach(walk); }; walk(out); post({ id, out }, [...move]); };
