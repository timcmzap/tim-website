import { create } from 'zustand';
import type { Layer, Track } from './data/types';
import { tourFor } from './data/content';

type State = {
  /** Node whose panel is open, or null for free exploration. */
  activeId: string | null;
  /** Which layer overlay is showing. */
  layer: Layer;
  /** Active guided tour, or null when exploring freely. */
  track: Track | null;
  /** Index into the active track's stops. */
  stopIndex: number;
  /** Hovered hotspot id, for labels. */
  hoveredId: string | null;
  /** True once the user has opted into loading the 3D bundle. */
  started: boolean;

  setLayer: (layer: Layer) => void;
  openNode: (id: string | null) => void;
  setHovered: (id: string | null) => void;
  startTour: (track: Track) => void;
  exitTour: () => void;
  goToStop: (index: number) => void;
  next: () => void;
  prev: () => void;
  start: () => void;
};

export const useStore = create<State>((set, get) => ({
  activeId: null,
  layer: 'physical',
  track: null,
  stopIndex: 0,
  hoveredId: null,
  started: false,

  setLayer: (layer) => set({ layer }),

  /**
   * Opening a node by clicking the scene breaks you out of the tour but keeps
   * the tour's place, so "rejoin" returns you to where you left off rather
   * than to the beginning.
   */
  openNode: (id) => set({ activeId: id }),

  setHovered: (id) => set({ hoveredId: id }),

  startTour: (track) => {
    const stops = tourFor(track);
    set({ track, stopIndex: 0, activeId: stops[0]?.id ?? null });
  },

  exitTour: () => set({ track: null, activeId: null }),

  goToStop: (index) => {
    const { track } = get();
    if (!track) return;
    const stops = tourFor(track);
    const i = Math.max(0, Math.min(index, stops.length - 1));
    set({ stopIndex: i, activeId: stops[i]?.id ?? null });
  },

  next: () => get().goToStop(get().stopIndex + 1),
  prev: () => get().goToStop(get().stopIndex - 1),

  start: () => set({ started: true }),
}));

/** Convenience selector: the stops of the active track. */
export function activeStops() {
  const track = useStore.getState().track;
  return track ? tourFor(track) : [];
}
