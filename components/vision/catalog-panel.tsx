"use client";

import { RotateCcw } from "lucide-react";
import { lineStore, useLineState } from "@/lib/store";
import { LANES } from "@/lib/types";
import { Panel } from "./ui";

/**
 * Catalog the line is trained on. Editing a row changes how the next detected
 * item is classified, counted, and routed — no retraining needed.
 */
export function CatalogPanel() {
  const state = useLineState();

  return (
    <Panel
      title="SKU catalog"
      meta={`${state.catalog.length} variants`}
      action={
        <button
          type="button"
          onClick={() => lineStore.resetCatalog()}
          className="inline-flex items-center gap-1.5 border border-hair bg-panel px-2 py-1 font-heading text-[0.6875rem] font-semibold text-ink transition-colors hover:bg-panel-sunk"
        >
          <RotateCcw className="size-3" aria-hidden />
          Restore defaults
        </button>
      }
      bodyClassName="p-0"
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-hair bg-panel-sunk/40 text-left">
              <th scope="col" className="label-caps px-3 py-2 font-semibold">
                Item
              </th>
              <th scope="col" className="label-caps px-3 py-2 font-semibold">
                Sample
              </th>
              <th scope="col" className="label-caps px-3 py-2 font-semibold">
                Detected as
              </th>
              <th scope="col" className="label-caps px-3 py-2 font-semibold">
                Lot
              </th>
              <th scope="col" className="label-caps px-3 py-2 font-semibold">
                Lane
              </th>
              <th scope="col" className="label-caps px-3 py-2 font-semibold">
                Count
              </th>
              <th scope="col" className="label-caps px-3 py-2 text-right font-semibold">
                On
              </th>
            </tr>
          </thead>
          <tbody>
            {state.catalog.map((sku) => (
              <tr key={sku.id} className="border-b border-hair/60 last:border-b-0 hover:bg-panel-sunk/25">
                <td className="px-3 py-2">
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="size-3 shrink-0 border border-ink/25"
                      style={{ backgroundColor: sku.colorHex }}
                    />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-mono text-[0.6875rem] text-steel">
                        {sku.id}
                      </span>
                      <span className="truncate text-ink">{sku.name}</span>
                      {sku.barcode ? (
                        <span className="truncate font-mono text-[0.625rem] text-steel/80">
                          {sku.barcode}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </td>
                <td className="px-3 py-2">
                  {sku.reference?.verdict === "approved" ? (
                    <span className="flex items-center gap-1.5">
                      <span className="size-6 shrink-0 overflow-hidden border border-hair">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={sku.reference.dataUrl}
                          alt={`Approved sample for ${sku.id}`}
                          className="size-full object-cover"
                        />
                      </span>
                      <span className="font-heading text-[0.625rem] font-semibold uppercase text-pass">
                        OK
                      </span>
                      {sku.reference.angles.length > 0 ? (
                        <span className="font-mono text-[0.625rem] text-steel">
                          {sku.reference.angles.length} views
                        </span>
                      ) : null}
                    </span>
                  ) : sku.reference ? (
                    <span className="font-heading text-[0.625rem] font-semibold uppercase text-reject">
                      Rejected
                    </span>
                  ) : (
                    <span className="font-mono text-[0.6875rem] text-steel/60">—</span>
                  )}
                </td>
                <td className="px-3 py-2 font-mono text-[0.6875rem] text-steel">
                  {sku.detectClass} / {sku.colorName}
                </td>
                <td className="px-3 py-2">
                  <input
                    type="text"
                    value={sku.lot}
                    aria-label={`Lot for ${sku.id}`}
                    onChange={(event) =>
                      lineStore.updateSku(sku.id, { lot: event.target.value })
                    }
                    className="w-24 border border-hair bg-panel px-1.5 py-1 font-mono text-[0.6875rem] text-ink outline-none focus-visible:border-vision"
                  />
                </td>
                <td className="px-3 py-2">
                  <select
                    value={sku.lane}
                    aria-label={`Lane for ${sku.id}`}
                    onChange={(event) =>
                      lineStore.updateSku(sku.id, {
                        lane: event.target.value as (typeof LANES)[number],
                      })
                    }
                    className="border border-hair bg-panel px-1.5 py-1 font-mono text-[0.6875rem] text-ink outline-none focus-visible:border-vision"
                  >
                    {LANES.map((lane) => (
                      <option key={lane} value={lane}>
                        Lane {lane}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-2 font-heading text-sm tabular text-ink">
                  {state.totals.bySku[sku.id] ?? 0}
                </td>
                <td className="px-3 py-2 text-right">
                  <input
                    type="checkbox"
                    checked={sku.enabled}
                    aria-label={`Include ${sku.id} in matching`}
                    onChange={(event) =>
                      lineStore.updateSku(sku.id, { enabled: event.target.checked })
                    }
                    className="size-4 cursor-pointer accent-[#0e7c86] align-middle"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-hair/70 px-3 py-2 text-[0.6875rem] leading-relaxed text-steel">
        Items are matched on the object class the model reports plus the colour
        sampled inside the box. Two bottles in different colours are two SKUs.
      </p>
    </Panel>
  );
}