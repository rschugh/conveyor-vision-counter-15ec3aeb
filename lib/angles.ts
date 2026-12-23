import { dominantColor, sampleBackground, type Rgb } from "./color";
import { computeSignature } from "./signature";
import type { SkuAngle } from "./types";

/**
 * Angle synthesis from a single photo.
 *
 * A product photo is re-projected onto a cylinder and turned by a set angle,
 * so the label wraps around the body the way it would on a turntable. The
 * mapping is the real one for a cylinder: a point sitting at screen angle
 * beta lands at sin(beta - rotation) in the original photo. Because sine is
 * periodic the label carries round the back instead of running off the edge.
 *
 * Everything runs on the device in a 2D canvas: no model, no network, no cost.
 */

export interface AngleSpec {
  key: string;
  label: string;
  /** Turn about the vertical axis in radians. 0 is the photo as uploaded. */
  rotation: number;
  /** Vertical squeeze; below 1 reads as a camera looking down at the item. */
  pitch: number;
  /** Horizontal stretch; above 1 widens the body slightly. */
  girth: number;
}

export const ANGLE_SPECS: readonly AngleSpec[] = [
  { key: "front", label: "Front", rotation: 0, pitch: 1, girth: 1 },
  {
    key: "three-quarter-right",
    label: "Three-quarter right",
    rotation: 0.5,
    pitch: 1,
    girth: 1,
  },
  { key: "right", label: "Right side", rotation: 0.85, pitch: 1, girth: 1 },
  { key: "back", label: "Back", rotation: Math.PI, pitch: 1, girth: 1 },
  { key: "left", label: "Left side", rotation: -0.85, pitch: 1, girth: 1 },
  { key: "high", label: "High angle", rotation: 0, pitch: 0.82, girth: 1 },
];

/** Brightness at the silhouette edge; the body falls away into shade there. */
const SHADE_MIN = 0.58;

/** Colour distance from the background above which a pixel is the product. */
const FOREGROUND_DISTANCE = 46;

interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** One byte per pixel: 1 where the product is, 0 where the belt is. */
  mask: Uint8Array;
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** Where the product sits in the frame, judged against the sampled background. */
function objectBounds(source: ImageData, background: Rgb): Bounds {
  const { width: W, height: H, data } = source;
  const mask = new Uint8Array(W * H);
  let x0 = W;
  let y0 = H;
  let x1 = -1;
  let y1 = -1;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      const i = p * 4;
      const dr = data[i] - background.r;
      const dg = data[i + 1] - background.g;
      const db = data[i + 2] - background.b;
      if (dr * dr + dg * dg + db * db > FOREGROUND_DISTANCE * FOREGROUND_DISTANCE) {
        mask[p] = 1;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }

  if (x1 < 0) {
    mask.fill(1);
    return { x0: 0, y0: 0, x1: W - 1, y1: H - 1, mask };
  }
  return { x0, y0, x1, y1, mask };
}

/** Re-renders one view of the item from the source pixels. */
export function renderAngle(
  source: ImageData,
  spec: AngleSpec,
  background: Rgb,
): ImageData {
  const { width: W, height: H } = source;
  const out = new ImageData(W, H);
  const src = source.data;
  const dst = out.data;

  const bounds = objectBounds(source, background);
  const radius = Math.max(1, (bounds.x1 - bounds.x0 + 1) / 2);
  const cx = (bounds.x0 + bounds.x1) / 2;
  const cy = (bounds.y0 + bounds.y1) / 2;

  // The uploaded photo, seen straight on, is kept exactly as it arrived.
  if (spec.rotation === 0 && spec.pitch === 1) {
    out.data.set(source.data);
    return out;
  }

  // Sampling stays just inside the silhouette: the outermost pixels of a photo
  // are blended with the background and would smear as a pale seam.
  const inset =
    spec.rotation === 0 ? 0 : Math.max(1, Math.round(radius * 0.08));

  // The product turns about its own axis, so the silhouette stays put and only
  // the surface moves: the label wraps round the body, as on a real turntable.
  const columns = new Int32Array(W);
  const shade = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    const t = ((x + 0.5 - cx) * spec.girth) / radius;
    if (Math.abs(t) >= 1) {
      columns[x] = x;
      shade[x] = 1;
      continue;
    }
    const beta = Math.asin(t);
    columns[x] = clamp(
      Math.round(cx + radius * Math.sin(beta - spec.rotation) - 0.5),
      bounds.x0 + inset,
      bounds.x1 - inset,
    );
    shade[x] =
      spec.rotation === 0
        ? 1
        : SHADE_MIN + (1 - SHADE_MIN) * Math.cos(beta);
  }

  for (let y = 0; y < H; y++) {
    const dstRow = y * W * 4;

    // A steeper camera angle shortens the product. Rows that fall outside the
    // product's own band show the belt behind it instead of smearing it.
    let v = y;
    let empty = false;
    if (spec.pitch !== 1) {
      const mapped = Math.round(cy + (y + 0.5 - cy) / spec.pitch - 0.5);
      if (mapped < bounds.y0 || mapped > bounds.y1) empty = true;
      else v = mapped;
    }

    if (empty) {
      for (let x = 0; x < W; x++) {
        const di = dstRow + x * 4;
        dst[di] = background.r;
        dst[di + 1] = background.g;
        dst[di + 2] = background.b;
        dst[di + 3] = 255;
      }
      continue;
    }

    for (let x = 0; x < W; x++) {
      const p = v * W + columns[x];
      const si = p * 4;
      const di = dstRow + x * 4;
      // Only the product itself falls into shade; the belt stays as it was.
      const s = bounds.mask[p] ? shade[x] : 1;
      dst[di] = src[si] * s;
      dst[di + 1] = src[si + 1] * s;
      dst[di + 2] = src[si + 2] * s;
      dst[di + 3] = src[si + 3];
    }
  }

  return out;
}

export interface AngleSet {
  /** Every generated view, front first. */
  angles: SkuAngle[];
  /** Dominant colour of the uploaded photo, for the approval verdict. */
  measuredName: string;
  measuredHex: string;
}

/** Turns one uploaded photo into the full angle set, ready to be registered. */
export function buildAngleSet(source: ImageData): AngleSet {
  const background = sampleBackground(source);
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot process images.");

  const angles: SkuAngle[] = ANGLE_SPECS.map((spec) => {
    const image = renderAngle(source, spec, background);
    ctx.putImageData(image, 0, 0);
    return {
      key: spec.key,
      label: spec.label,
      dataUrl: canvas.toDataURL("image/jpeg", 0.86),
      signature: computeSignature(image, null, background),
    };
  });

  const dominant = dominantColor(
    source,
    [0, 0, source.width, source.height],
    background,
  );

  return {
    angles,
    measuredName: dominant.name,
    measuredHex: dominant.hex,
  };
}
