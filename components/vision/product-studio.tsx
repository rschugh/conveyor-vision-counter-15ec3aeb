"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Barcode,
  Camera,
  CheckCircle2,
  ImageUp,
  LoaderCircle,
  ScanLine,
  Sparkles,
  X,
} from "lucide-react";
import { buildAngleSet, type AngleSet } from "@/lib/angles";
import { validateReferencePhoto } from "@/lib/approval";
import { decodeBarcode, type BarcodeResult } from "@/lib/barcode";
import { loadImage, readAsDataUrl, toImageData } from "@/lib/image-input";
import { lineStore, useLineState } from "@/lib/store";
import type { Sku } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyNote, Panel } from "./ui";

type StudioTab = "angles" | "barcode";

const TABS: { key: StudioTab; label: string }[] = [
  { key: "angles", label: "Angle generator" },
  { key: "barcode", label: "Barcode scanner" },
];

/** Barcode photos keep their detail — bars need pixels to resolve. */
const BARCODE_MAX_EDGE = 1200;

const PRIMARY =
  "inline-flex min-h-11 items-center justify-center gap-1.5 border border-safety bg-safety px-3 py-2 font-heading text-xs font-semibold text-ink transition-colors hover:bg-safety/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-safety disabled:cursor-not-allowed disabled:opacity-45";

const SECONDARY =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 border border-hair bg-panel px-3 py-2 font-heading text-xs font-semibold text-ink transition-colors hover:bg-panel-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-safety";

const NOTE = "text-[0.6875rem] leading-relaxed text-steel";

const FAILURE =
  "border border-reject/40 bg-reject/10 px-3 py-2 text-[0.6875rem] leading-relaxed text-ink";

/**
 * Product studio: two things an operator does to a product before it reaches
 * the belt — turn one photo into a full set of angles, and read its barcode.
 * Both run on the device and both write straight onto the SKU.
 */
export function ProductStudio() {
  const state = useLineState();
  const [tab, setTab] = useState<StudioTab>("angles");
  const [skuId, setSkuId] = useState("");

  const selected =
    state.catalog.find((sku) => sku.id === skuId) ?? state.catalog[0] ?? null;

  return (
    <Panel
      title="Product studio"
      meta={selected ? `${selected.id} · ${selected.name}` : "empty catalog"}
      bodyClassName="flex flex-col gap-3"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="studio-product" className="label-caps">
          Product
        </label>
        <select
          id="studio-product"
          value={selected?.id ?? ""}
          onChange={(event) => setSkuId(event.target.value)}
          disabled={state.catalog.length === 0}
          className="min-h-11 w-full border border-hair bg-panel px-2 py-1.5 font-mono text-[0.6875rem] text-ink outline-none focus-visible:border-vision"
        >
          {state.catalog.map((sku) => (
            <option key={sku.id} value={sku.id}>
              {sku.id} — {sku.name}
            </option>
          ))}
        </select>
      </div>

      <div role="tablist" aria-label="Product tools" className="flex border-b border-hair">
        {TABS.map((entry) => (
          <button
            key={entry.key}
            type="button"
            role="tab"
            id={`studio-tab-${entry.key}`}
            aria-selected={tab === entry.key}
            aria-controls={`studio-panel-${entry.key}`}
            onClick={() => setTab(entry.key)}
            className={cn(
              "-mb-px min-h-11 border border-b-0 px-3 py-2 font-heading text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-safety",
              tab === entry.key
                ? "border-hair bg-panel-sunk/50 text-ink"
                : "border-transparent text-steel hover:text-ink",
            )}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {!selected ? (
        <EmptyNote>Add a product to the catalog first.</EmptyNote>
      ) : (
        <div
          role="tabpanel"
          id={`studio-panel-${tab}`}
          aria-labelledby={`studio-tab-${tab}`}
          className="flex flex-col gap-3"
        >
          {tab === "angles" ? (
            <AngleTool key={selected.id} sku={selected} />
          ) : (
            <BarcodeTool key={selected.id} sku={selected} />
          )}
        </div>
      )}
    </Panel>
  );
}

/** One uploaded photo → a turntable of views, ready to become the sample set. */
function AngleTool({ sku }: { sku: Sku }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [set, setSet] = useState<AngleSet | null>(null);
  const [fileName, setFileName] = useState("");
  const [applied, setApplied] = useState(false);

  const registered = sku.reference?.angles.length ?? 0;

  const generate = async (file: File): Promise<void> => {
    setBusy(true);
    setError(null);
    setApplied(false);
    try {
      const dataUrl = await readAsDataUrl(file);
      const img = await loadImage(dataUrl);
      setSet(buildAngleSet(toImageData(img)));
      setFileName(file.name);
    } catch (err) {
      setSet(null);
      setError(
        err instanceof Error ? err.message : "Could not read that photo.",
      );
    } finally {
      setBusy(false);
    }
  };

  const apply = (): void => {
    if (!set) return;
    const front = set.angles[0];
    if (!front) return;
    const validation = validateReferencePhoto(set.measuredHex, sku);
    lineStore.setSkuReference(sku.id, {
      dataUrl: front.dataUrl,
      fileName: fileName || "angle-set",
      uploadedAt: Date.now(),
      signature: front.signature,
      verdict: validation.verdict,
      score: validation.score,
      measuredName: set.measuredName,
      measuredHex: set.measuredHex,
      angles: set.angles,
    });
    setApplied(true);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className={NOTE}>
        Upload one clear photo. The studio turns it on a virtual turntable and
        renders the views a camera sees from the front, both sides, the back and
        above. Register them and every live item is matched against the closest
        view, so a product turned away still passes. The back mirrors the front —
        one photo cannot show the far side.
      </p>

      {error ? <p className={FAILURE}>{error}</p> : null}

      {set ? (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {set.angles.map((angle) => (
              <figure
                key={angle.key}
                className="flex flex-col gap-1 border border-hair bg-panel-sunk/25 p-1.5"
              >
                <div className="aspect-square overflow-hidden border border-hair bg-panel">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={angle.dataUrl}
                    alt={`${sku.name} seen from the ${angle.label.toLowerCase()}`}
                    className="size-full object-cover"
                  />
                </div>
                <figcaption className="flex items-center justify-between gap-1">
                  <span className="truncate text-[0.625rem] leading-tight text-steel">
                    {angle.label}
                  </span>
                  <a
                    href={angle.dataUrl}
                    download={`${sku.id}-${angle.key}.jpg`}
                    className="shrink-0 font-mono text-[0.625rem] text-steel underline decoration-hair underline-offset-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-safety"
                  >
                    Save
                  </a>
                </figcaption>
              </figure>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={apply} className={PRIMARY}>
              <CheckCircle2 className="size-3.5" aria-hidden />
              Set as golden sample
            </button>
            <label className={SECONDARY}>
              <ImageUp className="size-3.5" aria-hidden />
              Replace photo
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void generate(file);
                  event.target.value = "";
                }}
              />
            </label>
          </div>
        </>
      ) : (
        <label className={cn(SECONDARY, "w-full sm:w-auto")}>
          {busy ? (
            <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
          ) : (
            <Sparkles className="size-3.5" aria-hidden />
          )}
          {busy ? "Rendering angles…" : "Upload a product photo"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void generate(file);
              event.target.value = "";
            }}
          />
        </label>
      )}

      <p className={cn(NOTE, "border-t border-hair pt-2")}>
        {applied
          ? `${set?.angles.length ?? 0} views registered against ${sku.id}.`
          : registered > 0
            ? `${registered} views already registered against ${sku.id}.`
            : `No angles registered yet — items of ${sku.id} count as unverified until a sample is set.`}
      </p>
    </div>
  );
}

/** Reads a product barcode from the camera or from a photo, then pins it to the SKU. */
function BarcodeTool({ sku }: { sku: Sku }) {
  const [result, setResult] = useState<BarcodeResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  const stopCamera = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setScanning(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  async function poll(): Promise<void> {
    const video = videoRef.current;
    if (!streamRef.current) return;
    if (video && video.readyState >= 2 && video.videoWidth > 0) {
      const found = await decodeBarcode(video, video.videoWidth, video.videoHeight);
      if (found) {
        setResult(found);
        stopCamera();
        return;
      }
    }
    timerRef.current = window.setTimeout(() => void poll(), 240);
  }

  const startCamera = async (): Promise<void> => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot open a camera. Upload a barcode photo instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      setScanning(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      void poll();
    } catch {
      setError(
        "Camera access was blocked. Allow the camera, or upload a barcode photo instead.",
      );
      stopCamera();
    }
  };

  const scanFile = async (file: File): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const dataUrl = await readAsDataUrl(file);
      const img = await loadImage(dataUrl);
      const longest = Math.max(img.width, img.height) || 1;
      const scale = Math.min(1, BARCODE_MAX_EDGE / longest);
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("This browser cannot process images.");
      ctx.drawImage(img, 0, 0, w, h);

      const found = await decodeBarcode(canvas, w, h);
      if (found) {
        setResult(found);
      } else {
        setResult(null);
        setError(
          "No barcode in that photo. Fill the frame with the barcode, keep it flat and evenly lit.",
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that photo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className={NOTE}>
        Scan the barcode on the packaging with the camera, or upload a photo of
        it. The code is pinned to this product so a scan on the line identifies
        it outright.
      </p>

      {error ? <p className={FAILURE}>{error}</p> : null}

      <div className="relative aspect-video w-full overflow-hidden border border-hair bg-ink">
        <video
          ref={videoRef}
          muted
          playsInline
          className={cn("size-full object-cover", !scanning && "hidden")}
        />
        {!scanning ? (
          <div className="flex size-full flex-col items-center justify-center gap-1.5 bg-panel-sunk/40 px-4 text-center">
            <ScanLine className="size-5 text-steel/70" aria-hidden />
            <span className={NOTE}>
              Hold the barcode steady inside the frame.
            </span>
          </div>
        ) : (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-6 inset-y-1/3 border-2 border-vision/80"
          />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {scanning ? (
          <button type="button" onClick={stopCamera} className={SECONDARY}>
            <X className="size-3.5" aria-hidden />
            Stop camera
          </button>
        ) : (
          <button type="button" onClick={() => void startCamera()} className={PRIMARY}>
            <Camera className="size-3.5" aria-hidden />
            Scan with camera
          </button>
        )}

        <label className={SECONDARY}>
          {busy ? (
            <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
          ) : (
            <ImageUp className="size-3.5" aria-hidden />
          )}
          {busy ? "Reading…" : "Upload barcode photo"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void scanFile(file);
              event.target.value = "";
            }}
          />
        </label>
      </div>

      {result ? (
        <div className="flex flex-col gap-2 border border-pass/40 bg-pass/10 px-3 py-2.5">
          <div className="flex items-center gap-1.5">
            <Barcode className="size-3.5 text-pass" aria-hidden />
            <span className="label-caps">Scanned</span>
            <span className="ml-auto font-mono text-[0.625rem] text-steel">
              {result.format}
            </span>
          </div>
          <p className="break-all font-mono text-sm leading-none text-ink">
            {result.value}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => lineStore.updateSku(sku.id, { barcode: result.value })}
              className={PRIMARY}
            >
              <CheckCircle2 className="size-3.5" aria-hidden />
              Pin to {sku.id}
            </button>
            <button
              type="button"
              onClick={() => setResult(null)}
              className={SECONDARY}
            >
              Clear
            </button>
          </div>
        </div>
      ) : null}

      <p className={cn(NOTE, "border-t border-hair pt-2")}>
        {sku.barcode
          ? `${sku.id} is pinned to barcode ${sku.barcode}.`
          : `No barcode pinned to ${sku.id} yet.`}
      </p>
    </div>
  );
}
