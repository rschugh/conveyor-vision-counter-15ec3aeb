export interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface NamedColor {
  name: string;
  hex: string;
}

/** Reference swatches used to name the colour of a detected item. */
const NAMED_COLORS: NamedColor[] = [
  { name: "black", hex: "#1b1b1b" },
  { name: "graphite", hex: "#4a4f4d" },
  { name: "gray", hex: "#8a8f8c" },
  { name: "silver", hex: "#c9cfcb" },
  { name: "white", hex: "#f2f3f0" },
  { name: "red", hex: "#c3342b" },
  { name: "orange", hex: "#e2681c" },
  { name: "amber", hex: "#c98a2b" },
  { name: "yellow", hex: "#e0c11e" },
  { name: "green", hex: "#2e8b57" },
  { name: "teal", hex: "#127e86" },
  { name: "cyan", hex: "#2aa6c4" },
  { name: "blue", hex: "#2c6bb3" },
  { name: "navy", hex: "#243a6b" },
  { name: "violet", hex: "#6d4aa6" },
  { name: "magenta", hex: "#b03a7a" },
  { name: "pink", hex: "#d98ba8" },
  { name: "brown", hex: "#6e4a2e" },
];

export function hexToRgb(hex: string): Rgb {
  const raw = hex.replace("#", "");
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  const n = Number.parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${((1 << 24) + (clamp(r) << 16) + (clamp(g) << 8) + clamp(b))
    .toString(16)
    .slice(1)}`;
}

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export type Lab = [number, number, number];

export function rgbToLab({ r, g, b }: Rgb): Lab {
  const R = srgbToLinear(r);
  const G = srgbToLinear(g);
  const B = srgbToLinear(b);

  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function labDistance(a: Lab, b: Lab): number {
  const dl = a[0] - b[0];
  const da = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dl * dl + da * da + db * db);
}

export interface ColorMatch {
  name: string;
  hex: string;
  distance: number;
}

export function nearestNamedColor(rgb: Rgb): ColorMatch {
  const lab = rgbToLab(rgb);
  let best: ColorMatch = { name: "gray", hex: "#8a8f8c", distance: Number.POSITIVE_INFINITY };
  for (const candidate of NAMED_COLORS) {
    const distance = labDistance(lab, rgbToLab(hexToRgb(candidate.hex)));
    if (distance < best.distance) {
      best = { name: candidate.name, hex: candidate.hex, distance };
    }
  }
  return best;
}

/**
 * Picks the dominant colour inside a bounding box, ignoring pixels that match
 * the conveyor background so belt glare does not win the vote.
 */
export function dominantColor(
  image: ImageData,
  bbox: [number, number, number, number],
  background: Rgb | null,
): ColorMatch & { rgb: Rgb } {
  const [bx, by, bw, bh] = bbox;
  const startX = Math.max(0, Math.floor(bx));
  const startY = Math.max(0, Math.floor(by));
  const endX = Math.min(image.width, Math.ceil(bx + bw));
  const endY = Math.min(image.height, Math.ceil(by + bh));

  const backgroundLab = background ? rgbToLab(background) : null;
  const bins = new Map<number, { count: number; r: number; g: number; b: number }>();

  for (let y = startY; y < endY; y += 2) {
    for (let x = startX; x < endX; x += 2) {
      const i = (y * image.width + x) * 4;
      const r = image.data[i];
      const g = image.data[i + 1];
      const b = image.data[i + 2];
      const a = image.data[i + 3];
      if (a < 128) continue;

      if (backgroundLab) {
        const d = labDistance(rgbToLab({ r, g, b }), backgroundLab);
        if (d < 16) continue;
      }

      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const bin = bins.get(key);
      if (bin) {
        bin.count += 1;
        bin.r += r;
        bin.g += g;
        bin.b += b;
      } else {
        bins.set(key, { count: 1, r, g, b });
      }
    }
  }

  let best: { count: number; r: number; g: number; b: number } | null = null;
  for (const bin of bins.values()) {
    if (!best || bin.count > best.count) best = bin;
  }

  if (!best) {
    const rgb = { r: 140, g: 145, b: 142 };
    return { ...nearestNamedColor(rgb), rgb };
  }

  const rgb: Rgb = {
    r: best.r / best.count,
    g: best.g / best.count,
    b: best.b / best.count,
  };
  return { ...nearestNamedColor(rgb), rgb };
}

/** Samples the outer border of a frame to estimate the belt/background colour. */
export function sampleBackground(image: ImageData): Rgb {
  const { width, height, data } = image;
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  const band = Math.max(4, Math.floor(Math.min(width, height) * 0.05));

  const read = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    n += 1;
  };

  for (let x = 0; x < width; x += 4) {
    for (let y = 0; y < band; y += 2) {
      read(x, y);
      read(x, height - 1 - y);
    }
  }
  for (let y = 0; y < height; y += 4) {
    for (let x = 0; x < band; x += 2) {
      read(x, y);
      read(width - 1 - x, y);
    }
  }

  if (n === 0) return { r: 140, g: 145, b: 142 };
  return { r: r / n, g: g / n, b: b / n };
}