"use client";

import { useState } from "react";
import { CheckCircle2, ImageUp, ShieldCheck, Trash2, XCircle } from "lucide-react";
import { lineStore, useLineState } from "@/lib/store";
import { computeSignature } from "@/lib/signature";
import { dominantColor, sampleBackground } from "@/lib/color";
import {
  APPROVAL_THRESHOLD_MAX,
  APPROVAL_THRESHOLD_MIN,
  validateReferencePhoto,
} from "@/lib/approval";
import type { Sku } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyNote, Meter, Panel } from "./ui";

const MAX_EDGE = 360;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not open that image."));
    img.src = src;
  });
}

/**
 * Product-approval queue. An operator uploads a reference photo for each SKU;
 * the app validates it against the declared product and, when approved, keeps
 * it as the golden sample every live item is compared against.
 */
export function ApprovalPanel() {
  const state = useLineState();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const approvedRefs = state.catalog.filter(
    (sku) => sku.reference?.verdict === "approved",
  ).length;

  const register = async (sku: Sku, file: File): Promise<void> => {
    setBusyId(sku.id);
    setError(null);
    try {
      const dataUrl = await readAsDataUrl(file);
      const img = await loadImage(dataUrl);
      const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("This browser cannot process images.");
      ctx.drawImage(img, 0, 0, w, h);
      const image = ctx.getImageData(0, 0, w, h);
      const background = sampleBackground(image);
      const signature = computeSignature(image, null, background);
      const dominant = dominantColor(image, [0, 0, w, h], background);
      const validation = validateReferencePhoto(dominant.hex, sku);

      lineStore.setSkuReference(sku.id, {
        dataUrl,
        fileName: file.name,
        uploadedAt: Date.now(),
        signature,
        verdict: validation.verdict,
        score: validation.score,
        measuredName: dominant.name,
        measuredHex: dominant.hex,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that photo.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Panel
      title="Product approval"
      meta={`${approvedRefs}/${state.catalog.length} golden samples`}
      bodyClassName="flex flex-col gap-3"
    >
      <div className="border border-hair bg-panel-sunk/30 px-3 py-2">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="approval-threshold" className="label-caps inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5" aria-hidden />
            Match threshold
          </label>
          <span className="font-mono text-[0.6875rem] tabular text-steel">
            {Math.round(state.approvalThreshold * 100)}%
          </span>
        </div>
        <input
          id="approval-threshold"
          type="range"
          min={APPROVAL_THRESHOLD_MIN * 100}
          max={APPROVAL_THRESHOLD_MAX * 100}
          value={Math.round(state.approvalThreshold * 100)}
          onChange={(event) =>
            lineStore.setApprovalThreshold(Number(event.target.value) / 100)
          }
          className="line-slider mt-2 w-full"
        />
        <p className="mt-1.5 text-[0.6875rem] leading-relaxed text-steel">
          Items scoring below this against the golden sample are rejected and
          diverted to the reject lane.
        </p>
      </div>

      {error ? (
        <p className="border border-reject/40 bg-reject/10 px-3 py-2 text-[0.6875rem] text-ink">
          {error}
        </p>
      ) : null}

      {state.catalog.length === 0 ? (
        <EmptyNote>No SKUs in the catalog to approve.</EmptyNote>
      ) : (
        <ul className="flex max-h-[26rem] flex-col gap-2 overflow-y-auto pr-1">
          {state.catalog.map((sku) => {
            const ref = sku.reference;
            const approved = ref?.verdict === "approved";
            const busy = busyId === sku.id;
            return (
              <li
                key={sku.id}
                className="flex gap-2.5 border border-hair bg-panel-sunk/25 p-2"
              >
                <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden border border-hair bg-panel">
                  {ref ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ref.dataUrl}
                      alt={`Reference photo for ${sku.id}`}
                      className="size-full object-cover"
                    />
                  ) : (
                    <ImageUp className="size-5 text-steel/60" aria-hidden />
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-mono text-[0.6875rem] text-steel">{sku.id}</span>
                      <span className="truncate text-xs text-ink">{sku.name}</span>
                    </div>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 border px-1.5 py-0.5 font-heading text-[0.625rem] font-semibold uppercase tracking-wide",
                        approved
                          ? "border-pass/40 bg-pass/10 text-pass"
                          : ref
                            ? "border-reject/40 bg-reject/10 text-reject"
                            : "border-hair bg-panel text-steel",
                      )}
                    >
                      {approved ? (
                        <CheckCircle2 className="size-3" aria-hidden />
                      ) : ref ? (
                        <XCircle className="size-3" aria-hidden />
                      ) : null}
                      {approved ? "Approved" : ref ? "Rejected" : "No photo"}
                    </span>
                  </div>

                  {ref ? (
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5">
                        {ref.signature.swatches.slice(0, 4).map((hex) => (
                          <span
                            key={hex}
                            aria-hidden
                            className="size-3 border border-ink/20"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        <span className="truncate font-mono text-[0.625rem] text-steel">
                          reads {ref.measuredName}
                        </span>
                      </div>
                      <Meter
                        value={Math.round(ref.score * 100)}
                        max={100}
                        color={approved ? "#2e8b57" : "#c3342b"}
                      />
                      <p className="text-[0.625rem] leading-snug text-steel">
                        {approved
                          ? `Golden sample set — live items must match at ${Math.round(state.approvalThreshold * 100)}% or better.`
                          : `Rejected: photo reads as a different colour than the declared ${sku.colorName}. Try a clearer shot.`}
                      </p>
                    </div>
                  ) : (
                    <p className="text-[0.625rem] leading-snug text-steel">
                      Upload a clear photo of the {sku.detectClass} to approve it.
                      Until then its items count as unverified.
                    </p>
                  )}

                  <div className="mt-0.5 flex items-center gap-2">
                    <label
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1.5 border border-hair bg-panel px-2 py-1 font-heading text-[0.6875rem] font-semibold text-ink transition-colors hover:bg-panel-sunk",
                        busy && "opacity-50",
                      )}
                    >
                      <ImageUp className="size-3" aria-hidden />
                      {busy ? "Checking…" : ref ? "Replace photo" : "Upload photo"}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={busy}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void register(sku, file);
                          event.target.value = "";
                        }}
                      />
                    </label>
                    {ref ? (
                      <button
                        type="button"
                        onClick={() => lineStore.clearSkuReference(sku.id)}
                        className="inline-flex items-center gap-1 border border-hair bg-panel px-2 py-1 font-heading text-[0.6875rem] font-semibold text-steel transition-colors hover:text-reject"
                      >
                        <Trash2 className="size-3" aria-hidden />
                        Remove
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="border-t border-hair/70 pt-2 text-[0.6875rem] leading-relaxed text-steel">
        Photos stay on this device. Each item on the belt is compared to its
        SKU&apos;s approved sample by colour and appearance — no image is uploaded.
      </p>
    </Panel>
  );
}
