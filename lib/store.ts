import { useSyncExternalStore } from "react";
import { cloneCatalog } from "./sku-catalog";
import type {
  CameraState,
  CountEvent,
  FeedSource,
  LineState,
  ModelStatus,
  Sku,
  Totals,
  TrackSnapshot,
} from "./types";

export function emptyTotals(): Totals {
  return {
    total: 0,
    unclassified: 0,
    bySku: {},
    byLot: {},
    byLane: { A: 0, B: 0, C: 0 },
  };
}

function initialState(): LineState {
  return {
    catalog: cloneCatalog(),
    totals: emptyTotals(),
    events: [],
    tracks: [],
    fps: 0,
    modelStatus: "idle",
    modelNote: "",
    camera: "idle",
    source: "simulated",
    lineY: 0.62,
    running: false,
    lastEventAt: null,
    startedAt: Date.now(),
  };
}

const MAX_EVENTS = 160;

class LineStore {
  private state: LineState = initialState();
  private listeners = new Set<() => void>();

  private trackBuffer: TrackSnapshot[] = [];
  private fpsBuffer = 0;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;

  getSnapshot = (): LineState => this.state;
  getServerSnapshot = (): LineState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(): void {
    for (const listener of this.listeners) listener();
  }

  private patch(partial: Partial<LineState>): void {
    this.state = { ...this.state, ...partial };
    this.emit();
  }

  setCatalog(catalog: Sku[]): void {
    this.patch({ catalog });
  }

  updateSku(id: string, partial: Partial<Sku>): void {
    this.patch({
      catalog: this.state.catalog.map((sku) =>
        sku.id === id ? { ...sku, ...partial } : sku,
      ),
    });
  }

  setModelStatus(status: ModelStatus, note = ""): void {
    this.patch({ modelStatus: status, modelNote: note });
  }

  setCamera(camera: CameraState): void {
    this.patch({ camera });
  }

  setSource(source: FeedSource): void {
    this.patch({ source });
  }

  setRunning(running: boolean): void {
    this.patch({ running });
  }

  setLineY(lineY: number): void {
    this.patch({ lineY });
  }

  /** Frame-rate data is throttled so React re-renders a few times a second. */
  publishTracks(tracks: TrackSnapshot[], fps: number): void {
    this.trackBuffer = tracks;
    this.fpsBuffer = fps;
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this.patch({ tracks: this.trackBuffer, fps: this.fpsBuffer });
    }, 140);
  }

  recordEvents(events: CountEvent[]): void {
    if (events.length === 0) return;

    const totals: Totals = {
      ...this.state.totals,
      bySku: { ...this.state.totals.bySku },
      byLot: { ...this.state.totals.byLot },
      byLane: { ...this.state.totals.byLane },
    };

    for (const event of events) {
      totals.total += 1;
      if (!event.matched) totals.unclassified += 1;
      if (event.skuId) totals.bySku[event.skuId] = (totals.bySku[event.skuId] ?? 0) + 1;
      if (event.lot) totals.byLot[event.lot] = (totals.byLot[event.lot] ?? 0) + 1;
      if (event.lane) totals.byLane[event.lane] += 1;
    }

    const newestFirst = [...events].reverse();
    this.patch({
      totals,
      events: [...newestFirst, ...this.state.events].slice(0, MAX_EVENTS),
      lastEventAt: events[events.length - 1].at,
    });
  }

  resetCounts(): void {
    this.patch({
      totals: emptyTotals(),
      events: [],
      tracks: [],
      lastEventAt: null,
      startedAt: Date.now(),
    });
  }

  resetCatalog(): void {
    this.patch({ catalog: cloneCatalog() });
  }
}

export const lineStore = new LineStore();

export function useLineState(): LineState {
  return useSyncExternalStore(
    lineStore.subscribe,
    lineStore.getSnapshot,
    lineStore.getServerSnapshot,
  );
}