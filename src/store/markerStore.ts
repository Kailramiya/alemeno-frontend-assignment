import { create } from 'zustand';
import type { DetectedMarker, MarkerType } from '../types';

const TARGET = 20;

type State = {
  markers: DetectedMarker[];
  target: number;
  activeMarkerType: MarkerType;
  isScanning: boolean;
  /** Last accepted marker timestamp; used for debounce. */
  lastAcceptAt: number;
};

type Actions = {
  startScan: (type: MarkerType) => void;
  stopScan: () => void;
  reset: () => void;
  /** Returns true if accepted (not duplicate within debounce window). */
  pushMarker: (m: DetectedMarker, debounceMs?: number) => boolean;
};

export const useMarkerStore = create<State & Actions>((set, get) => ({
  markers: [],
  target: TARGET,
  activeMarkerType: 'marker1',
  isScanning: false,
  lastAcceptAt: 0,

  startScan: (type) =>
    set({
      markers: [],
      activeMarkerType: type,
      isScanning: true,
      lastAcceptAt: 0,
    }),

  stopScan: () => set({ isScanning: false }),

  reset: () =>
    set({
      markers: [],
      isScanning: false,
      lastAcceptAt: 0,
    }),

  pushMarker: (m, debounceMs = 250) => {
    const { markers, target, lastAcceptAt, isScanning } = get();
    if (!isScanning) return false;
    if (markers.length >= target) return false;
    const now = Date.now();
    if (now - lastAcceptAt < debounceMs) return false;
    if (m.type !== get().activeMarkerType) return false;

    const next = [...markers, m];
    set({
      markers: next,
      lastAcceptAt: now,
      isScanning: next.length < target,
    });
    return true;
  },
}));

export const TARGET_COUNT = TARGET;
