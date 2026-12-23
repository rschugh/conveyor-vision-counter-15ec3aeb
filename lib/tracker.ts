import type {
  CountEvent,
  EnrichedDetection,
  ItemApproval,
  LaneId,
  Sku,
  TrackSnapshot,
} from "./types";
import { matchSku } from "./detector";
import { signatureSimilarity, type Signature } from "./signature";

interface Track {
  id: number;
  class: string;
  score: number;
  bbox: [number, number, number, number];
  cx: number;
  cy: number;
  prevCy: number;
  hits: number;
  misses: number;
  counted: boolean;
  colorHex: string;
  colorName: string;
  signature: Signature | null;
  votes: Map<string, number>;
  spawnedBelowLine: boolean;
}

export interface TrackerResult {
  tracks: TrackSnapshot[];
  events: CountEvent[];
}

function iou(a: [number, number, number, number], b: [number, number, number, number]): number {
  const ax2 = a[0] + a[2];
  const ay2 = a[1] + a[3];
  const bx2 = b[0] + b[2];
  const by2 = b[1] + b[3];
  const ix = Math.max(0, Math.min(ax2, bx2) - Math.max(a[0], b[0]));
  const iy = Math.max(0, Math.min(ay2, by2) - Math.max(a[1], b[1]));
  const inter = ix * iy;
  if (inter <= 0) return 0;
  const union = a[2] * a[3] + b[2] * b[3] - inter;
  return union <= 0 ? 0 : inter / union;
}

function centerX(bbox: [number, number, number, number]): number {
  return bbox[0] + bbox[2] / 2;
}

function centerY(bbox: [number, number, number, number]): number {
  return bbox[1] + bbox[3] / 2;
}

/**
 * Tracks detections frame to frame, resolves each object to a SKU/lot, compares
 * it against the SKU's approved golden sample, and emits a single count event
 * with an approved / rejected verdict when the object crosses the count line.
 */
export class LineTracker {
  private tracks: Track[] = [];
  private nextId = 1;

  private readonly iouThreshold = 0.22;
  private readonly maxMisses = 6;
  private readonly minVotes = 2;

  reset(): void {
    this.tracks = [];
    this.nextId = 1;
  }

  update(
    detections: EnrichedDetection[],
    frameHeight: number,
    lineY: number,
    catalog: Sku[],
    approvalThreshold: number,
  ): TrackerResult {
    const linePx = frameHeight * lineY;
    const matchedTrackIds = new Set<number>();

    for (const det of detections) {
      let bestTrack: Track | null = null;
      let bestScore = 0;

      for (const track of this.tracks) {
        if (matchedTrackIds.has(track.id) || track.class !== det.class) continue;
        const score = iou(track.bbox, det.bbox);
        if (score > bestScore && score >= this.iouThreshold) {
          bestScore = score;
          bestTrack = track;
        }
      }

      if (bestTrack) {
        matchedTrackIds.add(bestTrack.id);
        bestTrack.prevCy = bestTrack.cy;
        bestTrack.bbox = det.bbox;
        bestTrack.cx = centerX(det.bbox);
        bestTrack.cy = centerY(det.bbox);
        bestTrack.score = det.score;
        bestTrack.hits += 1;
        bestTrack.misses = 0;
        bestTrack.colorHex = det.colorHex;
        bestTrack.colorName = det.colorName;
        if (det.signature) bestTrack.signature = det.signature;
        this.vote(bestTrack, det, catalog);
      } else {
        const cy = centerY(det.bbox);
        const track: Track = {
          id: this.nextId++,
          class: det.class,
          score: det.score,
          bbox: det.bbox,
          cx: centerX(det.bbox),
          cy,
          prevCy: cy,
          hits: 1,
          misses: 0,
          counted: false,
          colorHex: det.colorHex,
          colorName: det.colorName,
          signature: det.signature ?? null,
          votes: new Map(),
          spawnedBelowLine: cy >= linePx,
        };
        this.vote(track, det, catalog);
        if (track.spawnedBelowLine) track.counted = true;
        this.tracks.push(track);
      }
    }

    for (const track of this.tracks) {
      if (!matchedTrackIds.has(track.id)) track.misses += 1;
    }

    const events: CountEvent[] = [];

    for (const track of this.tracks) {
      if (track.counted) continue;
      const crossed =
        track.prevCy < linePx && track.cy >= linePx && track.hits >= this.minVotes;
      if (!crossed) continue;
      track.counted = true;
      const sku = this.resolvedSku(track, catalog);
      const { approval, similarity } = this.judge(track, sku, approvalThreshold);
      const lane = this.route(sku, approval);
      events.push({
        id: `${Date.now()}-${track.id}-${Math.round(track.cx)}`,
        at: Date.now(),
        skuId: sku?.id ?? null,
        skuName: sku?.name ?? "Unclassified",
        lot: sku?.lot ?? null,
        lane,
        class: track.class,
        colorHex: track.colorHex,
        confidence: Math.min(0.99, track.score),
        matched: Boolean(sku),
        approval,
        similarity,
      });
    }

    this.tracks = this.tracks.filter((track) => {
      if (track.misses > this.maxMisses) return false;
      return track.cy - track.bbox[3] / 2 <= frameHeight + 40;
    });

    const snapshots = this.tracks.map((track) =>
      this.snapshot(track, catalog, approvalThreshold),
    );
    return { tracks: snapshots, events };
  }

  /** Compares the tracked item against the SKU's approved golden sample. */
  private judge(
    track: Track,
    sku: Sku | null,
    threshold: number,
  ): { approval: ItemApproval; similarity: number | null } {
    const reference = sku?.reference;
    if (!reference || reference.verdict !== "approved" || !track.signature) {
      return { approval: "unverified", similarity: null };
    }
    // The golden sample is the front view plus every angle rendered from it;
    // the closest view wins, so an item turned away still matches.
    let similarity = 0;
    for (const view of [
      reference.signature,
      ...reference.angles.map((angle) => angle.signature),
    ]) {
      const score = signatureSimilarity(track.signature, view);
      if (score > similarity) similarity = score;
    }
    return {
      approval: similarity >= threshold ? "approved" : "rejected",
      similarity,
    };
  }

  /** Rejected items are diverted to the reject lane; everything else follows the SKU. */
  private route(sku: Sku | null, approval: ItemApproval): LaneId | null {
    if (!sku) return null;
    if (approval === "rejected") return "R";
    return sku.lane;
  }

  private vote(track: Track, det: EnrichedDetection, catalog: Sku[]): void {
    const sku = matchSku(det, catalog);
    const key = sku ? sku.id : "__none__";
    track.votes.set(key, (track.votes.get(key) ?? 0) + 1);
  }

  private resolvedSku(track: Track, catalog: Sku[]): Sku | null {
    let bestKey: string | null = null;
    let bestCount = 0;
    let total = 0;
    for (const [key, count] of track.votes) {
      total += count;
      if (count > bestCount) {
        bestCount = count;
        bestKey = key;
      }
    }
    if (!bestKey || bestKey === "__none__" || total === 0) return null;
    if (bestCount < this.minVotes) return null;
    return catalog.find((sku) => sku.id === bestKey) ?? null;
  }

  private snapshot(
    track: Track,
    catalog: Sku[],
    threshold: number,
  ): TrackSnapshot {
    const sku = this.resolvedSku(track, catalog);
    const { approval, similarity } = this.judge(track, sku, threshold);
    return {
      id: track.id,
      class: track.class,
      score: track.score,
      x: track.bbox[0],
      y: track.bbox[1],
      w: track.bbox[2],
      h: track.bbox[3],
      colorHex: track.colorHex,
      colorName: track.colorName,
      skuId: sku?.id ?? null,
      skuName: sku?.name ?? null,
      lot: sku?.lot ?? null,
      lane: this.route(sku, approval),
      counted: track.counted,
      approval,
      similarity,
    };
  }
}
