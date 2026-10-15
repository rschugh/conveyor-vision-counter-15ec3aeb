"use client";

import { useLineState } from "@/lib/store";
import { LANE_COLORS } from "@/lib/theme";
import { LANE_META, LANE_ORDER } from "@/lib/types";
import { Panel } from "./ui";

/**
 * Routing board. Physical lanes A/B/C carry approved and unverified items to
 * their SKU's destination; the reject lane collects everything that failed the
 * golden-sample check.
 */
export function LaneBoard() {
  const state = useLineState();
  const { totals, catalog } = state;

  return (
    <Panel title="Segregation" meta="approve / reject routing" bodyClassName="flex flex-col gap-2">
      {LANE_ORDER.map((lane) => {
        const isReject = lane === "R";
        const skus = isReject ? [] : catalog.filter((sku) => sku.lane === lane);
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
            {isReject ? (
              <p className="px-2.5 py-2 text-[0.6875rem] leading-relaxed text-steel">
                {totals.rejected > 0
                  ? `${totals.rejected} off-spec item${totals.rejected === 1 ? "" : "s"} diverted here for rework or scrap.`
                  : "Off-spec items land here. None so far this shift."}
              </p>
            ) : (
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
            )}
          </div>
        );
      })}
    </Panel>
  );
}
