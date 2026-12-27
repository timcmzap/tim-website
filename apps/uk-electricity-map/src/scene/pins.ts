/**
 * Keeps the HTML markers in step with the camera.
 *
 * Markers are ordinary buttons, so they are sharp, themeable and reachable by
 * keyboard. The scene calls `place` once a frame; it moves them with a
 * transform and hides any that would overlap a more important one.
 */
import type { PerspectiveCamera, Vector3 } from 'three';

type P = { x: number; y: number; z: number };
type Box = [number, number, number, number];
type Item = { el: HTMLElement; stalk: HTMLElement; top: P; foot: P; rank: number; w: number; h: number };
const items = new Map<string, Item>();
// Labels shrink to a dot on small screens; measure again when they change.
const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((list) => { for (const e of list) for (const i of items.values()) if (i.el === e.target) i.w = 0; });
export const pins = {
  add(id: string, i: Omit<Item, 'w' | 'h'>) { items.set(id, { ...i, w: 0, h: 0 }); watch?.observe(i.el); },
  remove(id: string) { const i = items.get(id); if (i) watch?.unobserve(i.el); items.delete(id); },
  rank(id: string, r: number) { const i = items.get(id); if (i) i.rank = r; },
  place(cam: PerspectiveCamera, tmp: Vector3, W: number, H: number, bars: Box[], reach: number) {
    const boxes: Box[] = [...bars], p = tmp;
    const list = [...items.values()].map((i) => ({ i, d: Math.hypot(i.top.x - cam.position.x, i.top.y - cam.position.y, i.top.z - cam.position.z) })).sort((a, b) => a.i.rank - b.i.rank || a.d - b.d);
    for (const { i, d } of list) {
      if (!i.w) { i.w = i.el.offsetWidth; i.h = i.el.offsetHeight; }
      p.set(i.top.x, i.top.y, i.top.z).project(cam); let ok = p.z < 1 && p.z > -1 && (i.rank === 0 || d < reach); const x = (p.x * 0.5 + 0.5) * W, hw = i.w / 2; let y = (-p.y * 0.5 + 0.5) * H;
      p.set(i.foot.x, i.foot.y, i.foot.z).project(cam); const fy = (-p.y * 0.5 + 0.5) * H;
      // A label that would leave the frame, or sit under the controls, slides down its own stalk.
      let top = i.h + 10; for (const b of bars) if (b[1] < 120 && b[3] < 140 && x + hw > b[0] && x - hw < b[2]) top = Math.max(top, b[3] + i.h + 10); if (y < top && fy > top) y = top;
      ok &&= x > hw + 4 && x < W - hw - 4 && y >= top && y < H;
      const b: Box = [x - hw - 5, y - i.h - 5, x + hw + 5, y + 5]; if (ok) ok = !boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
      i.el.style.visibility = ok ? 'visible' : 'hidden'; if (!ok) continue; boxes.push(b);
      i.el.style.transform = `translate3d(${(x - hw).toFixed(1)}px,${(y - i.h).toFixed(1)}px,0)`;
      i.stalk.style.height = `${Math.max(0, Math.min(fy - y, H)).toFixed(1)}px`;
    }
  },
};
