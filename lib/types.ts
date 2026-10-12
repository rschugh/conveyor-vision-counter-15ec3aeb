export type LaneId = "A" | "B" | "C";

/** A stocked product variant the line is trained to recognise. */
export interface Sku {
  id: string;
  name: string;
  lot: string;
  /** Generic object class reported by the vision model, e.g. "bottle". */
  detectClass: string;
  /** Human readable dominant colour of the item. */
  colorName: string;
  colorHex: string;
  lane: LaneId;
  enabled: boolean;
}

/** Raw detection straight from the vision model. */
export interface Detection {
  class: string;
  score: number;
  /** [x, y, width, height] in source frame pixels. */
  bbox: [number, number, number, number];
}

/** Detection enriched with the sampled item colour. */
export interface EnrichedDetection extends Detection {
  colorName: string;
  colorHex: string;
}

export type ObjectStatus = "tracking" | "counted";

export interface TrackSnapshot {
  id: number;
  class: string;
  score: number;
  x: number;
  y: number;
  w: number;
  h: number;
  colorHex: string;
  colorName: string;
  skuId: string | null;
  skuName: string | null;
  lot: string | null;
  lane: LaneId | null;
  counted: boolean;
}

export interface CountEvent {
  id: string;
  at: number;
  skuId: string | null;
  skuName: string;
  lot: string | null;
  lane: LaneId | null;
  class: string;
  colorHex: string;
  confidence: number;
  matched: boolean;
}

export interface Totals {
  total: number;
  unclassified: number;
  bySku: Record<string, number>;
  byLot: Record<string, number>;
  byLane: Record<LaneId, number>;
}

export type ModelStatus = "idle" | "loading" | "ready" | "error";
export type CameraState = "idle" | "starting" | "live" | "denied" | "unavailable";
export type FeedSource = "camera" | "simulated";

export interface LineState {
  catalog: Sku[];
  totals: Totals;
  events: CountEvent[];
  tracks: TrackSnapshot[];
  fps: number;
  modelStatus: ModelStatus;
  modelNote: string;
  camera: CameraState;
  source: FeedSource;
  /** Fraction of frame height where items are counted. */
  lineY: number;
  running: boolean;
  lastEventAt: number | null;
  startedAt: number;
}

export const LANES: LaneId[] = ["A", "B", "C"];

export const LANE_META: Record<LaneId, { label: string; purpose: string }> = {
  A: { label: "Lane A", purpose: "Primary pack" },
  B: { label: "Lane B", purpose: "Secondary pack" },
  C: { label: "Lane C", purpose: "Manual QC" },
};