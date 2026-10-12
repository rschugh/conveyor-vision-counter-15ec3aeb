import type { Detection, EnrichedDetection, Sku } from "./types";
import { hexToRgb, labDistance, rgbToLab } from "./color";

/**
 * Thin wrapper around the COCO-SSD model that runs entirely in the browser.
 * The heavy imports are resolved lazily so they never touch the server bundle.
 */

export interface VisionModel {
  detect: (
    input: HTMLCanvasElement | HTMLVideoElement | ImageData,
    maxBoxes?: number,
    minScore?: number,
  ) => Promise<Array<{ bbox: number[]; class: string; score: number }>>;
}

let modelPromise: Promise<VisionModel> | null = null;

export async function loadDetector(): Promise<VisionModel> {
  if (!modelPromise) {
    modelPromise = (async () => {
      await import("@tensorflow/tfjs");
      const cocoSsd = await import("@tensorflow-models/coco-ssd");
      const model = await cocoSsd.load({ base: "lite_mobilenet_v2" });
      return model as unknown as VisionModel;
    })();
  }
  return modelPromise;
}

export function resetDetector(): void {
  modelPromise = null;
}

export async function detectFrame(
  model: VisionModel,
  source: HTMLCanvasElement,
  minScore = 0.4,
): Promise<Detection[]> {
  const raw = await model.detect(source, 24, minScore);
  return raw
    .filter((item) => item.class !== "person")
    .map((item) => ({
      class: item.class,
      score: item.score,
      bbox: [item.bbox[0], item.bbox[1], item.bbox[2], item.bbox[3]] as [
        number,
        number,
        number,
        number,
      ],
    }));
}

const COLOR_TOLERANCE = 78;

/**
 * Resolves a detection to a stocked SKU using the object class plus the
 * sampled item colour. Returns null when nothing in the catalog fits.
 */
export function matchSku(det: EnrichedDetection, catalog: Sku[]): Sku | null {
  const candidates = catalog.filter(
    (sku) => sku.enabled && sku.detectClass === det.class,
  );
  if (candidates.length === 0) return null;

  const detLab = rgbToLab(hexToRgb(det.colorHex));
  let best: { sku: Sku; distance: number } | null = null;

  for (const sku of candidates) {
    const distance = labDistance(detLab, rgbToLab(hexToRgb(sku.colorHex)));
    if (!best || distance < best.distance) best = { sku, distance };
  }

  if (!best || best.distance > COLOR_TOLERANCE) return null;
  return best.sku;
}