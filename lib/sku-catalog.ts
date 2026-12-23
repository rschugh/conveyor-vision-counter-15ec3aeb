import type { Sku } from "./types";

/**
 * Starting catalog. Object classes come from the on-device COCO-SSD model;
 * colour is what separates variants that share a class (e.g. three bottle sizes).
 * Each SKU starts without a reference photo until one is uploaded and approved.
 */
export const SEED_SKUS: Sku[] = [
  {
    id: "SKU-1042",
    name: "Amber bottle 500 mL",
    lot: "L-2408A",
    detectClass: "bottle",
    colorName: "amber",
    colorHex: "#c98a2b",
    lane: "A",
    enabled: true,
    reference: null,
    barcode: null,
  },
  {
    id: "SKU-1043",
    name: "Green bottle 750 mL",
    lot: "L-2408B",
    detectClass: "bottle",
    colorName: "green",
    colorHex: "#2e8b57",
    lane: "B",
    enabled: true,
    reference: null,
    barcode: null,
  },
  {
    id: "SKU-1044",
    name: "Clear bottle 330 mL",
    lot: "L-2409A",
    detectClass: "bottle",
    colorName: "cyan",
    colorHex: "#2aa6c4",
    lane: "C",
    enabled: true,
    reference: null,
    barcode: null,
  },
  {
    id: "SKU-2210",
    name: "Paper cup 12 oz",
    lot: "L-2408A",
    detectClass: "cup",
    colorName: "white",
    colorHex: "#f2f3f0",
    lane: "A",
    enabled: true,
    reference: null,
    barcode: null,
  },
  {
    id: "SKU-2211",
    name: "Red cup 16 oz",
    lot: "L-2409C",
    detectClass: "cup",
    colorName: "red",
    colorHex: "#c3342b",
    lane: "B",
    enabled: true,
    reference: null,
    barcode: null,
  },
  {
    id: "SKU-3305",
    name: "Blue operations manual",
    lot: "L-2407B",
    detectClass: "book",
    colorName: "blue",
    colorHex: "#2c6bb3",
    lane: "C",
    enabled: true,
    reference: null,
    barcode: null,
  },
  {
    id: "SKU-4401",
    name: "Ceramic vase (sample)",
    lot: "L-2409A",
    detectClass: "vase",
    colorName: "violet",
    colorHex: "#6d4aa6",
    lane: "B",
    enabled: true,
    reference: null,
    barcode: null,
  },
  {
    id: "SKU-5502",
    name: "Stainless bowl 1 L",
    lot: "L-2408C",
    detectClass: "bowl",
    colorName: "silver",
    colorHex: "#c9cfcb",
    lane: "A",
    enabled: true,
    reference: null,
    barcode: null,
  },
  {
    id: "SKU-7701",
    name: "Stemware set",
    lot: "L-2409B",
    detectClass: "wine glass",
    colorName: "cyan",
    colorHex: "#2aa6c4",
    lane: "C",
    enabled: true,
    reference: null,
    barcode: null,
  },
];

export function cloneCatalog(catalog: Sku[] = SEED_SKUS): Sku[] {
  return catalog.map((sku) => ({
    ...sku,
    reference: sku.reference
      ? {
          ...sku.reference,
          angles: sku.reference.angles.map((angle) => ({ ...angle })),
        }
      : null,
  }));
}
