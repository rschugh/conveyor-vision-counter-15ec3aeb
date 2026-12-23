"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/data";
import { useLineState } from "@/lib/store";
import { Panel } from "@/components/vision/ui";

type Phase = "idle" | "saving" | "saved" | "error";

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Saves the current shift's per-lot approved / rejected breakdown to the
 * database, so it can be looked up later and printed as a lot slip.
 */
export function SaveShift() {
  const { lotTally } = useLineState();
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const [slipId, setSlipId] = useState<number | null>(null);
  const [slipNo, setSlipNo] = useState("");

  const rows = Object.values(lotTally).filter((row) => row.total > 0);
  const canSave = rows.length > 0 && phase !== "saving";

  async function handleSave(): Promise<void> {
    if (rows.length === 0) return;
    setPhase("saving");
    setMessage("");
    try {
      const run = await api.saveRun({
        recordDate: todayIso(),
        note,
        lines: rows.map((row) => ({
          lot: row.lot,
          skuId: row.skuId,
          skuName: row.skuName,
          lane: row.lane,
          total: row.total,
          approved: row.approved,
          rejected: row.rejected,
          unverified: row.unverified,
        })),
      });
      setSlipId(run.id);
      setSlipNo(run.slipNo);
      setPhase("saved");
      setMessage(`Saved as ${run.slipNo}.`);
      setNote("");
    } catch (error) {
      setPhase("error");
      setMessage(
        error instanceof ApiError
          ? error.message
          : "Could not save this record. Check your connection and try again.",
      );
    }
  }

  return (
    <Panel
      title="Save shift record"
      meta="stored by date and lot"
      bodyClassName="flex flex-col gap-3"
    >
      {rows.length === 0 ? (
        <p className="text-xs leading-relaxed text-steel">
          Count a few items first. Once lots cross the line you can store this
          shift and print its slip.
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {rows.map((row) => (
            <li
              key={row.lot}
              className="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-3 border-b border-hair/60 pb-1 last:border-b-0"
            >
              <span className="truncate font-mono text-[0.6875rem] text-ink">
                {row.lot}
              </span>
              <span className="font-mono text-[0.625rem] text-pass">
                {row.approved} pass
              </span>
              <span
                className={
                  row.rejected > 0
                    ? "font-mono text-[0.625rem] text-reject"
                    : "font-mono text-[0.625rem] text-steel/60"
                }
              >
                {row.rejected} reject
              </span>
            </li>
          ))}
        </ul>
      )}

      <label className="flex flex-col gap-1">
        <span className="label-caps">Shift note</span>
        <input
          type="text"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={240}
          placeholder="Morning shift — belt 1"
          className="min-h-11 border border-hair bg-panel px-3 text-sm text-ink placeholder:text-steel/60"
        />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={!canSave}
          className="inline-flex min-h-11 items-center border border-ink bg-ink px-4 text-sm font-medium text-panel transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:border-hair disabled:bg-panel-sunk disabled:text-steel"
        >
          {phase === "saving" ? "Saving…" : "Save record"}
        </button>
        {slipId !== null ? (
          <a
            href={`/records/${slipId}`}
            className="inline-flex min-h-11 items-center border border-hair bg-panel px-3 font-mono text-[0.6875rem] text-ink underline decoration-safety decoration-2 underline-offset-4 transition-colors hover:bg-safety/10"
          >
            Open slip {slipNo}
          </a>
        ) : null}
      </div>

      {message ? (
        <p
          role="status"
          className={
            phase === "error"
              ? "border border-reject/30 bg-reject/10 px-3 py-2 text-xs text-reject"
              : "border border-pass/30 bg-pass/10 px-3 py-2 text-xs text-pass"
          }
        >
          {message}
        </p>
      ) : null}
    </Panel>
  );
}
