import type { Signature } from "./signature";

export type LaneId = "A" | "B" | "C" | "R";

/** Physical routing lanes a SKU can be assigned to. */
export const LANES: LaneId[] = ["A", "B", "C"];

/** Every lane shown on the board and the overlay strip, reject lane last. */
export const LANE_ORDER: LaneId[] = ["A", "B", "C", "R"];

export const LANE_META: Record<LaneId, { label: string; purpose: string }> = {
  A: { label: "Lane A", purpose: "Primary pack" },
  B: { label: "Lane B", purpose: "Secondary pack" },
  C: { label: "Lane C", purpose: "Manual QC" },
  R: { label: "Reject lane", purpose: "Off-spec hold" },
};

/** Verdict on an uploaded reference photo at registration time. */
export type PhotoVerdict = "approved" | "rejected";

/** Verdict on a live item once it has been compared to its golden sample. */
export type ItemApproval = "approved" | "rejected" | "unverified";

/** One synthesised view of a product, rendered from a single upload. */
export interface SkuAngle {
  key: string;
  label: string;
  dataUrl: string;
  signature: Signature;
}

/** An approved golden-sample photo registered against a SKU. */
export interface SkuReference {
  dataUrl: string;
  fileName: string;
  uploadedAt: number;
  signature: Signature;
  verdict: PhotoVerdict;
  /** Colour closeness to the declared SKU colour at upload time, 0..1. */
  score: number;
  measuredName: string;
  measuredHex: string;
  /** Every angle rendered from the photo; live items match the closest one. */
  angles: SkuAngle[];
}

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
  /** Barcode read off the packaging, or null when none has been scanned. */
  barcode: string | null;
  /** Approved golden-sample photo, or null when none has been registered. */
  reference: SkuReference | null;
}

/** Raw detection straight from the vision model. */
export interface Detection {
  class: string;
  score: number;
  /** [x, y, width, height] in source frame pixels. */
  bbox: [number, number, number, number];
}

/** Detection enriched with the sampled item colour and appearance signature. */
export interface EnrichedDetection extends Detection {
  colorName: string;
  colorHex: string;
  signature?: Signature;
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
  /** Live approval verdict against the SKU's golden sample. */
  approval: ItemApproval;
  /** Similarity to the golden sample, 0..1, when a comparison was possible. */
  similarity: number | null;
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
  approval: ItemApproval;
  similarity: number | null;
}

/** Per-lot verdict breakdown for the current shift, ready to be saved. */
export interface LotTallyRow {
  lot: string;
  skuId: string | null;
  skuName: string;
  lane: LaneId | null;
  total: number;
  approved: number;
  rejected: number;
  unverified: number;
}

export interface Totals {
  total: number;
  unclassified: number;
  approved: number;
  rejected: number;
  unverified: number;
  bySku: Record<string, number>;
  byLot: Record<string, number>;
  byLane: Record<LaneId, number>;
}

export type ModelStatus = "idle" | "loading" | "ready" | "error";
export type CameraState = "idle" | "starting" | "live" | "denied" | "unavailable";
export type FeedSource = "camera" | "ip" | "simulated";

/** Network camera the console can pull frames from instead of a local webcam. */
export interface IpCameraConfig {
  /** Hostname or IP address on the plant network, e.g. 192.168.1.64. */
  host: string;
  /** Port the camera serves its stream on. Most MJPEG cameras use 8080. */
  port: number;
  /** Stream path, e.g. /video. */
  path: string;
}

export interface LineState {
  catalog: Sku[];
  totals: Totals;
  events: CountEvent[];
  /** Per-lot approved / rejected breakdown for this shift. */
  lotTally: Record<string, LotTallyRow>;
  tracks: TrackSnapshot[];
  fps: number;
  modelStatus: ModelStatus;
  modelNote: string;
  camera: CameraState;
  source: FeedSource;
  /** Network camera address, port and stream path from the Admin desk. */
  ipCamera: IpCameraConfig;
  /** Fraction of frame height where items are counted. */
  lineY: number;
  /** Similarity at or above which a live item is approved. */
  approvalThreshold: number;
  running: boolean;
  lastEventAt: number | null;
  startedAt: number;
}
