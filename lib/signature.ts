import {
  hexToRgb,
  labDistance,
  rgbToHex,
  rgbToLab,
  type Lab,
  type Rgb,
} from "./color";

/**
 * Compact appearance descriptor for an item or a reference photo.
 *
 * A normalized 4x4x4 RGB histogram captures how the colours are distributed
 * inside the region, while the mean Lab triple captures the overall tint.
 * Comparing a live item against an approved reference photo on these two axes
 * gives a cheap, deterministic "does this look like the golden sample?" test
 * that runs entirely on the device.
 */

const BINS_PER_CHANNEL = 4;
export const BIN_COUNT = BINS_PER_CHANNEL ** 3;

/** Above this many sampled pixels we stride by 2 to keep the loop cheap. */
const MAX_DENSE_PIXELS = 9000;

/** Lab distance at which two regions are considered fully different colours. */
const LAB_FULL_DIFFERENCE = 55;

/** Pixels closer than this to the belt colour are ignored. */
const BACKGROUND_TOLERANCE = 16;

const OFF_SPEC_HEXES = [
  "#c3342b",
  "#1f6f2e",
  "#22409a",
  "#b4761f",
  "#7a2ea0",
  "#0f8f8f",
  "#1b1b1b",
];

export interface Signature {
  /** Normalized histogram, length BIN_COUNT. */
  histogram: number[];
  /** Mean Lab colour of the sampled foreground. */
  lab: Lab;
  /** Number of foreground pixels that contributed. */
  samples: number;
  /** Representative swatches, strongest first (for display). */
  swatches: string[];
}

export interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
}

function binIndex(r: number, g: number, b: number): number {
  return ((r >> 6) << 4) | ((g >> 6) << 2) | (b >> 6);
}

export function emptyHistogram(): number[] {
  return new Array<number>(BIN_COUNT).fill(0);
}

/**
 * Samples a region (or the whole image when region is null) and builds a
 * signature, skipping pixels that match the background colour.
 */
export function computeSignature(
  image: ImageData,
  region: Region | null,
  background: Rgb | null,
): Signature {
  const { width, height, data } = image;
  const rx = region ? region.x : 0;
  const ry = region ? region.y : 0;
  const rw = region ? region.w : width;
  const rh = region ? region.h : height;

  const startX = Math.max(0, Math.floor(rx));
  const startY = Math.max(0, Math.floor(ry));
  const endX = Math.min(width, Math.ceil(rx + rw));
  const endY = Math.min(height, Math.ceil(ry + rh));

  const step =
    (endX - startX) * (endY - startY) > MAX_DENSE_PIXELS ? 2 : 1;

  const histogram = emptyHistogram();
  const bins = new Map<
    number,
    { count: number; r: number; g: number; b: number }
  >();
  const backgroundLab = background ? rgbToLab(background) : null;

  let samples = 0;
  let l = 0;
  let a = 0;
  let bb = 0;

  for (let y = startY; y < endY; y += step) {
    for (let x = startX; x < endX; x += step) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 128) continue;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lab = rgbToLab({ r, g, b });
      if (backgroundLab && labDistance(lab, backgroundLab) < BACKGROUND_TOLERANCE) {
        continue;
      }

      const index = binIndex(r, g, b);
      histogram[index] += 1;
      const bin = bins.get(index);
      if (bin) {
        bin.count += 1;
        bin.r += r;
        bin.g += g;
        bin.b += b;
      } else {
        bins.set(index, { count: 1, r, g, b });
      }

      l += lab[0];
      a += lab[1];
      bb += lab[2];
      samples += 1;
    }
  }

  if (samples > 0) {
    for (let i = 0; i < BIN_COUNT; i += 1) histogram[i] /= samples;
  }

  const lab: Lab = samples > 0 ? [l / samples, a / samples, bb / samples] : [0, 0, 0];
  const swatches = [...bins.values()]
    .sort((p, q) => q.count - p.count)
    .slice(0, 4)
    .map((bin) =>
      rgbToHex({ r: bin.r / bin.count, g: bin.g / bin.count, b: bin.b / bin.count }),
    );

  return { histogram, lab, samples, swatches };
}

/** Signature for a single flat colour (used as a fallback / by the simulator). */
export function signatureFromRgb(rgb: Rgb): Signature {
  const histogram = emptyHistogram();
  histogram[binIndex(rgb.r, rgb.g, rgb.b)] = 1;
  return { histogram, lab: rgbToLab(rgb), samples: 1, swatches: [rgbToHex(rgb)] };
}

/** A near-copy of a reference signature — models a good, on-spec item. */
export function jitterSignature(sig: Signature, amount = 0.08): Signature {
  const histogram = sig.histogram.slice();
  let top = 0;
  for (let i = 1; i < BIN_COUNT; i += 1) {
    if (histogram[i] > histogram[top]) top = i;
  }
  const neighbour = top ^ 1;
  const moved = Math.min(histogram[top], amount);
  histogram[top] -= moved;
  histogram[neighbour] += moved;

  const lab: Lab = [
    sig.lab[0] + (Math.random() - 0.5) * 4,
    sig.lab[1] + (Math.random() - 0.5) * 5,
    sig.lab[2] + (Math.random() - 0.5) * 5,
  ];

  return { histogram, lab, samples: sig.samples, swatches: sig.swatches };
}

/** A signature for a clearly different colour — models an off-spec item. */
export function offSpecSignature(): Signature {
  const hex = OFF_SPEC_HEXES[Math.floor(Math.random() * OFF_SPEC_HEXES.length)];
  return signatureFromRgb(hexToRgb(hex));
}

/**
 * Similarity in 0..1 between two signatures. Histogram intersection rewards a
 * matching colour distribution; Lab closeness rewards a matching tint.
 */
export function signatureSimilarity(a: Signature, b: Signature): number {
  if (a.samples === 0 || b.samples === 0) return 0;

  let intersection = 0;
  for (let i = 0; i < BIN_COUNT; i += 1) {
    intersection += Math.min(a.histogram[i], b.histogram[i]);
  }

  const colorScore = Math.max(0, 1 - labDistance(a.lab, b.lab) / LAB_FULL_DIFFERENCE);
  const score = 0.5 * intersection + 0.5 * colorScore;
  return Math.min(1, Math.max(0, score));
}
