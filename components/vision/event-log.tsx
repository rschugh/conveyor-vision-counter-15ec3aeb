"use client";

import { useLineState } from "@/lib/store";
import { LANE_COLORS } from "@/lib/theme";
import type { CountEvent } from "@/lib/types";
import { EmptyNote, Panel, Tag } from "./ui";

function timeOf(at: number): string {
  const date = new Date(at);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function Row({ event }: { event: CountEvent }) {
  return (
    <li className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1 border-b border-hair/50 px-3 py-1.5 last:border-b-0">
      <span className="font-mono text-[0.6875rem] text-steel">{timeOf(event.at)}</span>
      <span className="flex min-w-0 items-center gap-1.5">
        <span
          aria-hidden
          className="size-2.5 shrink-0 border border-ink/20"
          style={{ backgroundColor: event.colorHex }}
        />
        <span className="truncate text-xs text-ink">
          {event.matched ? event.skuName : "Unclassified"}
        </span>
        <span className="hidden truncate font-mono text-[0.6875rem] text-steel sm:inline">
          {event.skuId ?? event.class}
        </span>
      </span>
      <span className="flex items-center gap-1.5">
        {event.approval === "rejected" ? (
          <Tag
            color="#c3342b"
            title={`Rejected — ${Math.round((event.similarity ?? 0) * 100)}% match`}
          >
            REJECT
          </Tag>
        ) : event.approval === "approved" ? (
          <Tag
            color="#2e8b57"
            title={`Approved — ${Math.round((event.similarity ?? 0) * 100)}% match`}
          >
            PASS
          </Tag>
        ) : null}
        {event.lot ? <Tag>{event.lot}</Tag> : null}
        {event.lane ? (
          <Tag color={LANE_COLORS[event.lane]} title={`Routed to lane ${event.lane}`}>
            {event.lane}
          </Tag>
        ) : (
          <Tag color="#c3342b" title="No route — needs review">
            —
          </Tag>
        )}
      </span>
    </li>
  );
}

/** Newest-first stream of every count event on the line. */
export function EventLog() {
  const state = useLineState();

  return (
    <Panel
      title="Count log"
      meta={`${state.events.length} events`}
      bodyClassName="p-0"
    >
      {state.events.length === 0 ? (
        <div className="p-3">
          <EmptyNote>
            Waiting for the first item to cross the count line. The log records
            SKU, lot, and route for each one.
          </EmptyNote>
        </div>
      ) : (
        <ul className="max-h-[19rem] overflow-y-auto">
          {state.events.map((event) => (
            <Row key={event.id} event={event} />
          ))}
        </ul>
      )}
    </Panel>
  );
}