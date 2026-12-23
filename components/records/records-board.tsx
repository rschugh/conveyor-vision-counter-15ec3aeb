"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/data";
import type { LotRun } from "@/lib/contract";

function formatDay(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTime(at: number): string {
  return new Date(at).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Saved shift records, grouped by calendar day and lot. */
export function RecordsBoard() {
  const [runs, setRuns] = useState<LotRun[]>([]);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [deleting, setDeleting] = useState<number | null>(null);

  const load = useCallback(async (date: string): Promise<void> => {
    setPhase("loading");
    setMessage("");
    try {
      setRuns(await api.listRuns(date || undefined));
      setPhase("ready");
    } catch (error) {
      setPhase("error");
      setMessage(
        error instanceof ApiError
          ? error.message
          : "Could not load saved records.",
      );
    }
  }, []);

  useEffect(() => {
    void load(dateFilter);
  }, [dateFilter, load]);

  const grouped = useMemo(() => {
    const byDate = new Map<string, LotRun[]>();
    for (const run of runs) {
      const bucket = byDate.get(run.recordDate) ?? [];
      bucket.push(run);
      byDate.set(run.recordDate, bucket);
    }
    return [...byDate.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [runs]);

  async function handleDelete(id: number): Promise<void> {
    setDeleting(id);
    try {
      await api.deleteRun(id);
      setRuns((current) => current.filter((run) => run.id !== id));
    } catch (error) {
      setMessage(
        error instanceof ApiError ? error.message : "Could not delete this record.",
      );
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="border border-hair bg-panel">
        <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-hair px-4 py-3">
          <div>
            <h2 className="font-heading text-base font-semibold text-ink">
              Saved lot records
            </h2>
            <p className="mt-0.5 text-xs text-steel">
              Grouped by day, then by lot. Open any record to print its slip.
            </p>
          </div>
          <label className="flex items-center gap-2">
            <span className="label-caps">Day</span>
            <input
              type="date"
              value={dateFilter}
              onChange={(event) => setDateFilter(event.target.value)}
              className="min-h-11 border border-hair bg-panel px-2 font-mono text-xs text-ink"
            />
            {dateFilter ? (
              <button
                type="button"
                onClick={() => setDateFilter("")}
                className="min-h-11 border border-hair bg-panel px-3 text-xs text-steel transition-colors hover:text-ink"
              >
                All days
              </button>
            ) : null}
          </label>
        </header>

        <div className="px-4 py-4">
          {phase === "loading" ? (
            <div className="flex flex-col gap-2" aria-hidden>
              {[0, 1, 2].map((row) => (
                <div key={row} className="h-16 animate-pulse border border-hair bg-panel-sunk/60" />
              ))}
            </div>
          ) : phase === "error" ? (
            <div className="flex flex-col items-start gap-3 border border-reject/30 bg-reject/10 px-3 py-3">
              <p className="text-xs text-reject">{message}</p>
              <button
                type="button"
                onClick={() => void load(dateFilter)}
                className="min-h-11 border border-ink bg-ink px-3 text-xs text-panel"
              >
                Try again
              </button>
            </div>
          ) : grouped.length === 0 ? (
            <p className="text-sm text-steel">
              No records saved yet. Save a shift from the console and it will
              appear here.
            </p>
          ) : (
            <div className="flex flex-col gap-5">
              {grouped.map(([date, dayRuns]) => (
                <div key={date}>
                  <h3 className="label-caps mb-2 border-b border-hair pb-1">
                    {formatDay(date)}
                  </h3>
                  <ul className="flex flex-col gap-2">
                    {dayRuns.map((run) => (
                      <li
                        key={run.id}
                        className="grid gap-3 border border-hair bg-panel px-3 py-3 sm:grid-cols-[auto_1fr_auto] sm:items-center"
                      >
                        <a
                          href={`/records/${run.id}`}
                          className="font-mono text-sm text-ink underline decoration-safety decoration-2 underline-offset-4"
                        >
                          {run.slipNo}
                        </a>
                        <div className="min-w-0">
                          <p className="truncate text-sm text-ink">
                            {run.note || "Shift record"}
                          </p>
                          <p className="mt-0.5 font-mono text-[0.625rem] text-steel">
                            saved {formatTime(run.savedAt)} · {run.lines.length} lots ·{" "}
                            {run.total} items
                          </p>
                          {run.lines.length > 0 ? (
                            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 font-mono text-[0.625rem] text-steel">
                              <span>Lot slips</span>
                              {run.lines.map((line) => (
                                <span
                                  key={line.id}
                                  className="inline-flex items-baseline gap-1"
                                >
                                  <a
                                    href={`/records/${run.id}/lots/${line.id}`}
                                    className="text-ink underline decoration-safety decoration-2 underline-offset-2 transition-colors hover:text-steel"
                                  >
                                    {line.lot}
                                  </a>
                                  <a
                                    href={`/records/${run.id}/lots/${line.id}?print=1`}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label={`Print the slip for lot ${line.lot}`}
                                    className="border border-hair bg-panel px-1.5 text-[0.5625rem] text-ink transition-colors hover:bg-safety/15"
                                  >
                                    Print
                                  </a>
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                          <span className="font-mono text-[0.625rem] text-pass">
                            {run.approved} pass
                          </span>
                          <span
                            className={
                              run.rejected > 0
                                ? "font-mono text-[0.625rem] text-reject"
                                : "font-mono text-[0.625rem] text-steel/60"
                            }
                          >
                            {run.rejected} reject
                          </span>
                          <a
                            href={`/records/${run.id}`}
                            className="inline-flex min-h-11 items-center border border-hair bg-panel px-3 text-xs text-ink transition-colors hover:bg-safety/10"
                          >
                            Open slip
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleDelete(run.id)}
                            disabled={deleting === run.id}
                            className="min-h-11 border border-hair bg-panel px-3 text-xs text-steel transition-colors hover:text-reject disabled:opacity-50"
                          >
                            {deleting === run.id ? "Deleting…" : "Delete"}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          {message && phase !== "error" ? (
            <p role="status" className="mt-3 text-xs text-reject">
              {message}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
