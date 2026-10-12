"use client";

import { useLineState } from "@/lib/store";
import { cn } from "@/lib/utils";
import { EmptyNote, Meter, Panel, Tag } from "./ui";

/** Per-SKU and per-lot tallies for the current shift. */
export function TallyPanel() {
  const state = useLineState();
  const { totals, catalog } = state;

  const skuRows = catalog
    .map((sku) => ({ sku, count: totals.bySku[sku.id] ?? 0 }))
    .sort((a, b) => b.count - a.count);
  const maxSku = Math.max(1, ...skuRows.map((row) => row.count));

  const lotRows = Object.entries(totals.byLot).sort((a, b) => b[1] - a[1]);
  const maxLot = Math.max(1, ...lotRows.map(([, count]) => count));

  return (
    <Panel title="Tallies" meta="this shift" bodyClassName="flex flex-col gap-4">
      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <span className="label-caps">By SKU</span>
          <span className="font-mono text-[0.6875rem] text-steel">
            {skuRows.filter((row) => row.count > 0).length}/{skuRows.length}
          </span>
        </div>
        <ul className="flex flex-col gap-2">
          {skuRows.map(({ sku, count }) => (
            <li key={sku.id} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden
                  className="size-2.5 shrink-0 border border-ink/20"
                  style={{ backgroundColor: sku.colorHex }}
                />
                <span className="truncate font-mono text-[0.6875rem] text-steel">{sku.id}</span>
                <span className="truncate text-xs text-ink">{sku.name}</span>
              </div>
              <span
                className={cn(
                  "font-heading text-sm tabular",
                  count > 0 ? "text-ink" : "text-steel/60",
                )}
              >
                {count}
              </span>
              <Meter
                className="col-span-2"
                value={count}
                max={maxSku}
                color={sku.colorHex}
              />
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-hair/70 pt-3">
        <span className="label-caps mb-2 block">By lot</span>
        {lotRows.length === 0 ? (
          <EmptyNote>No lots counted yet. Lots appear as items cross the line.</EmptyNote>
        ) : (
          <ul className="flex flex-col gap-2">
            {lotRows.map(([lot, count]) => (
              <li key={lot} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
                <Tag>{lot}</Tag>
                <span className="font-heading text-sm tabular text-ink">{count}</span>
                <Meter className="col-span-2" value={count} max={maxLot} color="#0e7c86" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}