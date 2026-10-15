import type { EnrichedDetection, Sku } from "./types";
import {
  jitterSignature,
  offSpecSignature,
  signatureFromRgb,
  type Signature,
} from "./signature";
import { hexToRgb } from "./color";

/** Share of simulated items that come down the belt off-spec. */
const DEFECT_RATE = 0.16;

export interface SimItem {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  colorHex: string;
  colorName: string;
  /** Colour actually painted on the belt (differs for off-spec items). */
  renderHex: string;
  detectClass: string;
  skuId: string;
  label: string;
  score: number;
  signature: Signature;
}

/**
 * Fallback feed used when no camera is attached or the vision model cannot
 * download. It produces the same enriched detections the real pipeline does,
 * so tracking, counting, approval and segregation behave identically. When a
 * SKU has an approved golden sample, simulated items are matched against it and
 * a share are deliberately rendered off-spec so rejections show up live.
 */
export class ConveyorSimulator {
  private items: SimItem[] = [];
  private nextId = 1;
  private spawnAccumulator = 0;
  private catalog: Sku[];

  constructor(catalog: Sku[]) {
    this.catalog = catalog;
  }

  setCatalog(catalog: Sku[]): void {
    this.catalog = catalog;
  }

  reset(): void {
    this.items = [];
    this.spawnAccumulator = 0;
  }

  step(dtMs: number, width: number, height: number): SimItem[] {
    const speed = height * 0.00022;

    for (const item of this.items) {
      item.y += speed * dtMs;
    }
    this.items = this.items.filter((item) => item.y < height + item.h);

    this.spawnAccumulator += dtMs;
    const interval = 1050;
    if (this.spawnAccumulator >= interval) {
      this.spawnAccumulator = 0;
      const spawned = this.spawn(width, height);
      if (spawned) this.items.push(spawned);
    }

    return this.items;
  }

  private spawn(width: number, height: number): SimItem | null {
    const pool = this.catalog.filter((sku) => sku.enabled);
    if (pool.length === 0) return null;
    const sku = pool[Math.floor(Math.random() * pool.length)];

    const size = 62 + Math.random() * 46;
    const w = size;
    const h = size * (0.9 + Math.random() * 0.5);
    const margin = width * 0.14;
    const x = margin + Math.random() * Math.max(1, width - margin * 2 - w);

    const approved = sku.reference?.verdict === "approved";
    const defect = approved && Math.random() < DEFECT_RATE;

    let signature: Signature;
    if (approved && sku.reference) {
      signature = defect
        ? offSpecSignature()
        : jitterSignature(sku.reference.signature);
    } else {
      signature = signatureFromRgb(hexToRgb(sku.colorHex));
    }

    const renderHex =
      defect && signature.swatches[0] ? signature.swatches[0] : sku.colorHex;

    return {
      id: this.nextId++,
      x,
      y: -h,
      w,
      h,
      colorHex: sku.colorHex,
      colorName: sku.colorName,
      renderHex,
      detectClass: sku.detectClass,
      skuId: sku.id,
      label: sku.name,
      score: 0.82 + Math.random() * 0.14,
      signature,
    };
  }
}

export function itemsToDetections(items: SimItem[]): EnrichedDetection[] {
  return items.map((item) => ({
    class: item.detectClass,
    score: item.score,
    bbox: [item.x, item.y, item.w, item.h] as [number, number, number, number],
    colorHex: item.colorHex,
    colorName: item.colorName,
    signature: item.signature,
  }));
}
