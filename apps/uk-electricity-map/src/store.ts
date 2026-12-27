import { create } from 'zustand';
import type { Lens, Mode } from './data/types';
import { nodeById, tourFor } from './data/content';

type State = {
  /** Which layer is showing. */
  mode: Mode;
  /** Commercial layer only: payments, or organisations. */
  lens: Lens;
  /** Topic whose panel is open, or null. */
  activeId: string | null;
  /** True while a guided tour is running on the current layer. */
  touring: boolean;
  stopIndex: number;
  /** Hides markers, flows and panels, leaving only the landscape. */
  clean: boolean;
  /** Set once the visitor has asked for the 3D bundle. */
  started: boolean;
  /** Scene build progress, 0–1, with the step under way. */
  progress: number;
  progressLabel: string;
  ready: boolean;
  /** Bumped to send the camera back to the layer's overview. */
  homeTick: number;

  setMode: (mode: Mode) => void;
  setLens: (lens: Lens) => void;
  openNode: (id: string | null) => void;
  startTour: (mode?: Mode) => void;
  exitTour: () => void;
  goToStop: (index: number) => void;
  setClean: (v: boolean) => void;
  start: () => void;
  setProgress: (p: number, label: string) => void;
  setReady: () => void;
  home: () => void;
};

export const useStore = create<State>((set, get) => ({
  mode: 'physical',
  lens: 'money',
  activeId: null,
  touring: false,
  stopIndex: 0,
  clean: false,
  started: false,
  progress: 0,
  progressLabel: '',
  ready: false,
  homeTick: 0,

  // Switching layer keeps you in the same place: if the open topic has a
  // counterpart on the other layer, that is what opens.
  setMode: (mode) => {
    const s = get();
    if (s.mode === mode) return;
    const other = nodeById(nodeById(s.activeId)?.mirror);
    const to = other?.mode === mode ? other : undefined;
    set({ mode, touring: false, activeId: to?.id ?? null, lens: to?.lens ?? (mode === 'commercial' ? 'money' : s.lens) });
  },
  setLens: (lens) => set({ lens, activeId: null, touring: false }),

  // Opening another topic mid-tour keeps your place, so "Resume" returns to it.
  openNode: (id) => {
    const n = nodeById(id), s = get();
    if (!n) return set({ activeId: null });
    const at = tourFor(n.mode).findIndex((x) => x.id === n.id), same = n.mode === s.mode;
    set({ activeId: n.id, mode: n.mode, lens: n.lens ?? s.lens, touring: same && s.touring, stopIndex: same && s.touring && at >= 0 ? at : s.stopIndex, clean: false });
  },

  startTour: (m) => {
    const mode = m ?? get().mode;
    set({ mode, lens: 'money', touring: true, stopIndex: 0, activeId: tourFor(mode)[0].id, clean: false });
  },
  exitTour: () => set({ touring: false, activeId: null }),
  goToStop: (index) => {
    const stops = tourFor(get().mode), i = Math.max(0, Math.min(index, stops.length - 1));
    set({ stopIndex: i, activeId: stops[i].id, touring: true, lens: 'money' });
  },
  setClean: (clean) => set(clean ? { clean, activeId: null, touring: false } : { clean }),
  start: () => set({ started: true }),
  setProgress: (progress, progressLabel) => set({ progress, progressLabel }),
  setReady: () => set({ ready: true, progress: 1 }),
  home: () => set({ homeTick: get().homeTick + 1, activeId: null, touring: false }),
}));
