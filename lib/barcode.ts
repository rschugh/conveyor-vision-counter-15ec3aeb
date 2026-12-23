/**
 * Barcode reading for the product studio.
 *
 * Uses the browser's built-in detector where there is one, and falls back to a
 * bundled decoder (loaded only when it is needed) everywhere else. Decoding
 * happens on the device — no image is uploaded.
 */

export interface BarcodeResult {
  /** The decoded digits or characters. */
  value: string;
  /** Human readable symbology, e.g. "EAN-13". */
  format: string;
}

/** Symbologies worth trying on retail packaging. */
const FORMATS = [
  "ean_13",
  "ean_8",
  "upc_a",
  "upc_e",
  "code_128",
  "code_39",
  "itf",
  "qr_code",
];

interface DetectedBarcode {
  rawValue: string;
  format: string;
}

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}

type BarcodeDetectorCtor = new (options?: {
  formats?: string[];
}) => BarcodeDetectorLike;

function detectorCtor(): BarcodeDetectorCtor | null {
  const scope = globalThis as { BarcodeDetector?: BarcodeDetectorCtor };
  return typeof scope.BarcodeDetector === "function"
    ? scope.BarcodeDetector
    : null;
}

/** True when this browser can scan without the bundled decoder. */
export function nativeScannerAvailable(): boolean {
  return detectorCtor() !== null;
}

/** Turns a symbology id into a label an operator would recognise. */
export function formatLabel(format: string): string {
  return format.replace(/_/g, "-").toUpperCase();
}

/**
 * `undefined` means the built-in detector could not run at all, so the caller
 * should fall back; `null` means it ran and saw no barcode in the frame.
 */
async function detectNatively(
  source: CanvasImageSource,
): Promise<BarcodeResult | null | undefined> {
  const Detector = detectorCtor();
  if (!Detector) return undefined;

  const read = (found: DetectedBarcode[]): BarcodeResult | null => {
    const first = found[0];
    return first
      ? { value: first.rawValue, format: formatLabel(first.format) }
      : null;
  };

  try {
    return read(await new Detector({ formats: [...FORMATS] }).detect(source));
  } catch {
    try {
      return read(await new Detector().detect(source));
    } catch {
      return undefined;
    }
  }
}

async function decodeWithBundledReader(
  source: CanvasImageSource,
  width: number,
  height: number,
): Promise<BarcodeResult | null> {
  if (width <= 0 || height <= 0) return null;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);

  const packed = new Int32Array(width * height);
  for (let i = 0, p = 0; p < packed.length; i += 4, p++) {
    packed[p] = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
  }

  const zxing = await import("@zxing/library");
  const {
    BarcodeFormat,
    BinaryBitmap,
    DecodeHintType,
    HybridBinarizer,
    MultiFormatReader,
    RGBLuminanceSource,
  } = zxing;

  const hints = new Map();
  hints.set(DecodeHintType.TRY_HARDER, true);
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.ITF,
    BarcodeFormat.QR_CODE,
  ]);

  const bitmap = new BinaryBitmap(
    new HybridBinarizer(new RGBLuminanceSource(packed, width, height)),
  );

  try {
    const result = new MultiFormatReader().decode(bitmap, hints);
    const name = BarcodeFormat[result.getBarcodeFormat()];
    return {
      value: result.getText(),
      format: formatLabel(typeof name === "string" ? name : "barcode"),
    };
  } catch {
    return null;
  }
}

/** Reads one barcode out of a canvas, image or video frame. */
export async function decodeBarcode(
  source: CanvasImageSource,
  width: number,
  height: number,
): Promise<BarcodeResult | null> {
  const native = await detectNatively(source);
  if (native !== undefined) return native;
  return decodeWithBundledReader(source, width, height);
}
