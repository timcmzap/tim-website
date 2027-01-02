/**
 * Shares heavy sums between a few background threads. If a browser won't start
 * them, the same work is done here instead: slower, with the same result.
 */
import type { Jobs } from './work';

type Task = { id: number; kind: keyof Jobs; arg: unknown; done: (x: never) => void };
let pool: { w: Worker; busy: Task | null }[] | null = null, queue: Task[] = [], n = 0, broken = false, idle = 0;

const here = async (t: Task) => { const { work } = await import('./work'); t.done((work[t.kind] as (a: unknown) => unknown)(t.arg) as never); };
function fail() { if (broken) return; broken = true; const left = [...(pool ?? []).flatMap((p) => (p.busy ? [p.busy] : [])), ...queue]; pool?.forEach((p) => p.w.terminate()); pool = null; queue = []; left.forEach(here); }
function open() {
  const many = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 1));
  try {
    pool = Array.from({ length: many }, () => { const p = { w: new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), busy: null as Task | null }; p.w.onmessage = (e: MessageEvent<{ id: number; out: never }>) => { const t = p.busy; p.busy = null; if (t && t.id === e.data.id) t.done(e.data.out); next(); }; p.w.onerror = fail; return p; });
  } catch { fail(); }
}
function next() { if (!pool) return; for (const p of pool) { if (p.busy || !queue.length) continue; const t = queue.shift()!; p.busy = t; p.w.postMessage({ id: t.id, kind: t.kind, arg: t.arg }); } clearTimeout(idle); if (!queue.length && pool.every((p) => !p.busy)) idle = window.setTimeout(() => { if (pool && !queue.length && pool.every((p) => !p.busy)) { pool.forEach((p) => p.w.terminate()); pool = null; } }, 8000); }

/** Ask for a job. They start in the order they were asked for. */
export function ask<K extends keyof Jobs>(kind: K, arg: Jobs[K][0]): Promise<Jobs[K][1]> {
  return new Promise((done) => { const t: Task = { id: ++n, kind, arg, done: done as never }; if (broken) return void here(t); if (!pool) open(); if (broken) return void here(t); queue.push(t); next(); });
}
