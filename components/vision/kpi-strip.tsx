"use client";

import { useEffect, useState } from "react";
import { lineStore, useLineState } from "@/lib/store";

function Cell({
  label,
  value,
  accent,
  hint,
}: {
  label: string;
  value: string;
  accent?: string;
  hint?: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 basis-40 flex-col gap-1.5 border-l border-white/10 px-4 py-3 first:border-l-0 first:pl-0">
      <span className="font-heading text-[0.6875rem] font-semibold uppercase tracking-[0.09em] text-white/50">
        {label}
      </span>
      <span
        className="font-heading text-[2rem] leading-none tabular sm:text-[2.5rem]"
        style={{ color: accent ?? "#f4f6f3" }}
      >
        {value}
      </span>
      {hint ? (
        <span className="truncate font-mono text-[0.6875rem] text-white/45">{hint}</span>
      ) : null}
    </div>
  );
}

/** Dark mechanical-counter band that leads the console. */
export function KpiStrip() {
  const state = useLineState();
  const [rate, setRate] = useState(0);

  useEffect(() => {
    const measure = () => {
      const cutoff = Date.now() - 60_000;
      const events = lineStore.getSnapshot().events;
      setRate(events.filter((event) => event.at >= cutoff).length);
    };
    measure();
    const id = window.setInterval(measure, 2000);
    return () => window.clearInterval(id);
  }, []);

  const activeSkus = Object.values(state.totals.bySku).filter((n) => n > 0).length;
  const activeLots = Object.keys(state.totals.byLot).length;

  return (
    <section className="flex flex-wrap items-stretch divide-x divide-white/10 border border-ink bg-ink px-4 py-1 text-white">
      <Cell
        label="Items counted"
        value={String(state.totals.total).padStart(4, "0")}
        accent="#f2a03c"
        hint={`count line at ${Math.round(state.lineY * 100)}% of frame`}
      />
      <Cell label="Throughput" value={String(rate)} hint="items / min" />
      <Cell
        label="Unclassified"
        value={String(state.totals.unclassified).padStart(3, "0")}
        accent={state.totals.unclassified > 0 ? "#f2a03c" : undefined}
        hint="no catalog match"
      />
      <Cell
        label="SKUs seen"
        value={String(activeSkus)}
        hint={`${state.catalog.length} in catalog`}
      />
      <Cell label="Lots seen" value={String(activeLots)} hint="batch segregation" />
    </section>
  );
}