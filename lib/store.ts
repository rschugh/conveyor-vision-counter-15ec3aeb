import { useSyncExternalStore } from "react";
import { cloneCatalog } from "./sku-catalog";
import { DEFAULT_APPROVAL_THRESHOLD } from "./approval";
import { DEFAULT_IP_CAMERA } from "./ip-camera";
import type {
  CameraState,
  CountEvent,
  FeedSource,
  IpCameraConfig,
  LineState,
  LotTallyRow,
  ModelStatus,
  Sku,
  SkuReference,
  Totals,
  TrackSnapshot,
} from "./types";

export function emptyTotals(): Totals {
  return {
    total: 0,
    unclassified: 0,
    approved: 0,
    rejected: 0,
    unverified: 0,
    bySku: {},
    byLot: {},
    byLane: { A: 0, B: 0, C: 0, R: 0 },
  };
}

function initialState(): LineState {
  return {
    catalog: cloneCatalog(),
    totals: emptyTotals(),
    events: [],
    lotTally: {},
    tracks: [],
    fps: 0,
    modelStatus: "idle",
    modelNote: "",
    camera: "idle",
    source: "simulated",
    ipCamera: DEFAULT_IP_CAMERA,
    lineY: 0.62,
    approvalThreshold: DEFAULT_APPROVAL_THRESHOLD,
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

  /** Registers (or replaces) a SKU's reference photo and its approval verdict. */
  setSkuReference(id: string, reference: SkuReference): void {
    this.updateSku(id, { reference });
  }

  clearSkuReference(id: string): void {
    this.updateSku(id, { reference: null });
  }

  setApprovalThreshold(approvalThreshold: number): void {
    this.patch({ approvalThreshold });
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

  /** Saves the network camera address, port and stream path. */
  setIpCamera(partial: Partial<IpCameraConfig>): void {
    this.patch({ ipCamera: { ...this.state.ipCamera, ...partial } });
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
      if (event.approval === "approved") totals.approved += 1;
      else if (event.approval === "rejected") totals.rejected += 1;
      else totals.unverified += 1;
      if (event.skuId) totals.bySku[event.skuId] = (totals.bySku[event.skuId] ?? 0) + 1;
      if (event.lot) totals.byLot[event.lot] = (totals.byLot[event.lot] ?? 0) + 1;
      if (event.lane) totals.byLane[event.lane] += 1;
    }

    const newestFirst = [...events].reverse();
    this.patch({
      totals,
      lotTally: this.accumulateLots(events),
      events: [...newestFirst, ...this.state.events].slice(0, MAX_EVENTS),
      lastEventAt: events[events.length - 1].at,
    });
  }

  /** Folds a batch of count events into the per-lot verdict breakdown. */
  private accumulateLots(events: CountEvent[]): Record<string, LotTallyRow> {
    const next: Record<string, LotTallyRow> = {};
    for (const [key, row] of Object.entries(this.state.lotTally)) {
      next[key] = { ...row };
    }
    for (const event of events) {
      const key = event.lot ?? "Unclassified";
      const row = next[key] ?? {
        lot: key,
        skuId: event.skuId,
        skuName: event.skuName,
        lane: event.lane,
        total: 0,
        approved: 0,
        rejected: 0,
        unverified: 0,
      };
      row.total += 1;
      if (event.approval === "approved") row.approved += 1;
      else if (event.approval === "rejected") row.rejected += 1;
      else row.unverified += 1;
      next[key] = row;
    }
    return next;
  }

  resetCounts(): void {
    this.patch({
      totals: emptyTotals(),
      events: [],
      lotTally: {},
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
