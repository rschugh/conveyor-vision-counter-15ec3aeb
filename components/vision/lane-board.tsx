"use client";

import { useLineState } from "@/lib/store";
import { LANE_COLORS } from "@/lib/theme";
import { LANES, LANE_META } from "@/lib/types";
import { Panel } from "./ui";

/** Routing board: which lane each SKU is sent to and how many went there. */
export function LaneBoard() {
  const state = useLineState();
  const { totals, catalog } = state;

  return (
    <Panel title="Segregation" meta="routing by SKU" bodyClassName="flex flex-col gap-2">
      {LANES.map((lane) => {
        const skus = catalog.filter((sku) => sku.lane === lane);
        const routed = totals.byLane[lane] ?? 0;
        return (
          <div key={lane} className="border border-hair bg-panel-sunk/30">
            <div
              className="flex items-center justify-between border-b border-hair/70 px-2.5 py-1.5"
              style={{ boxShadow: `inset 3px 0 0 ${LANE_COLORS[lane]}` }}
            >
              <div className="pl-2">
                <span className="font-heading text-sm font-semibold text-ink">
                  {LANE_META[lane].label}
                </span>
                <span className="ml-2 text-[0.6875rem] text-steel">
                  {LANE_META[lane].purpose}
                </span>
              </div>
              <span className="font-heading text-lg tabular leading-none text-ink">{routed}</span>
            </div>
            <ul className="flex flex-col gap-1 px-2.5 py-2">
              {skus.length === 0 ? (
                <li className="text-[0.6875rem] text-steel">No SKUs routed here.</li>
              ) : (
                skus.map((sku) => (
                  <li
                    key={sku.id}
                    className="flex items-center justify-between gap-2 text-[0.6875rem]"
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        aria-hidden
                        className="size-2 shrink-0 border border-ink/20"
                        style={{ backgroundColor: sku.colorHex }}
                      />
                      <span className="truncate font-mono text-steel">{sku.id}</span>
                      <span className="truncate text-ink/80">{sku.name}</span>
                    </span>
                    <span className="font-mono tabular text-ink">
                      {totals.bySku[sku.id] ?? 0}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>
        );
      })}
    </Panel>
  );
}