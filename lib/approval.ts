import { hexToRgb, labDistance, rgbToLab } from "./color";
import type { ItemApproval, PhotoVerdict, Sku } from "./types";

/** Default similarity at which a live item is accepted as the golden sample. */
export const DEFAULT_APPROVAL_THRESHOLD = 0.62;
export const APPROVAL_THRESHOLD_MIN = 0.3;
export const APPROVAL_THRESHOLD_MAX = 0.95;

/**
 * Lab distance within which an uploaded photo is accepted as evidence that it
 * really shows the declared product colour.
 */
export const REFERENCE_COLOR_TOLERANCE = 52;

export interface ReferenceValidation {
  verdict: PhotoVerdict;
  /** Colour closeness to the declared SKU colour, 0..1. */
  score: number;
  distance: number;
  reason: string;
}

/**
 * Product-approval gate: an uploaded reference photo is only registered as a
 * golden sample when the product in it actually looks like the declared SKU.
 */
export function validateReferencePhoto(
  photoHex: string,
  sku: Sku,
): ReferenceValidation {
  const distance = labDistance(
    rgbToLab(hexToRgb(photoHex)),
    rgbToLab(hexToRgb(sku.colorHex)),
  );
  const score = Math.max(0, Math.min(1, 1 - distance / REFERENCE_COLOR_TOLERANCE));

  if (distance <= REFERENCE_COLOR_TOLERANCE) {
    return {
      verdict: "approved",
      score,
      distance,
      reason: `Photo colour matches the declared ${sku.colorName}.`,
    };
  }

  return {
    verdict: "rejected",
    score,
    distance,
    reason: `Photo reads as a different colour than the declared ${sku.colorName}. Upload a clearer shot of the ${sku.detectClass}.`,
  };
}

export const APPROVAL_LABEL: Record<ItemApproval, string> = {
  approved: "Approved",
  rejected: "Rejected",
  unverified: "Unverified",
};
