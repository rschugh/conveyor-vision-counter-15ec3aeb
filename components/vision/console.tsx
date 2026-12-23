"use client";

import Link from "next/link";
import { CameraStage } from "./camera-stage";
import { EventLog } from "./event-log";
import { KpiStrip } from "./kpi-strip";
import { LaneBoard } from "./lane-board";
import { TallyPanel } from "./tally-panel";
import { SaveShift } from "@/components/records/save-shift";

const PIPELINE = [
  {
    lead: "Detect",
    body: "A COCO-SSD model runs inside your browser and finds every item in the frame.",
  },
  {
    lead: "Track",
    body: "Each item keeps a stable ID as it travels, so a single item is never counted twice.",
  },
  {
    lead: "Approve",
    body: "Upload a reference photo per SKU. Each live item is compared to it and rejected when it drifts off-spec.",
  },
  {
    lead: "Count and route",
    body: "Crossing the count line records the SKU, lot and verdict, then routes it to its lane or the reject lane.",
  },
];

export function Console() {
  return (
    <main className="mx-auto flex w-full max-w-[1560px] flex-1 flex-col gap-3 px-4 py-4 sm:px-6 sm:py-5">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="max-w-2xl">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Conveyor Vision Counter
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-steel">
            Point a camera at the belt. Every item is counted, matched to a SKU
            and lot, checked against its approved sample, and segregated into its
            output lane — live, on the device.
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-3">
          <Link
            href="/records"
            className="inline-flex min-h-11 items-center border border-hair bg-panel px-3 py-2 font-mono text-[0.6875rem] leading-relaxed text-ink transition-colors hover:bg-safety/10"
          >
            Records and slips
          </Link>
          <Link
            href="/admin"
            className="inline-flex min-h-11 items-center border border-hair bg-panel px-3 py-2 font-mono text-[0.6875rem] leading-relaxed text-ink transition-colors hover:bg-safety/10"
          >
            Admin
          </Link>
          <p className="border border-hair bg-panel px-3 py-2 font-mono text-[0.6875rem] leading-relaxed text-steel">
            Runs on-device
            <br />
            no video leaves the browser
          </p>
          <div className="flex flex-col gap-1">
            <a
              href="/conveyor-vision-source-v3.zip"
              download="conveyor-vision-source-v3.zip"
              className="inline-flex min-h-11 items-center border border-hair bg-panel px-3 py-2 font-mono text-[0.6875rem] leading-relaxed text-ink underline decoration-safety decoration-2 underline-offset-4 transition-colors hover:bg-safety/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-safety"
            >
              Download source (.zip)
            </a>
            <span className="max-w-[13rem] font-mono text-[0.625rem] leading-snug text-steel">
              Zipped from the code running now, on every download
            </span>
          </div>
        </div>
      </header>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <KpiStrip />
          <CameraStage />
          <p className="border border-hair bg-panel px-3 py-2 text-xs leading-relaxed text-steel">
            Products, approval photos and the printed letterhead live in{" "}
            <Link
              href="/admin"
              className="text-ink underline decoration-safety decoration-2 underline-offset-4 transition-colors hover:text-steel"
            >
              Admin
            </Link>
            .
          </p>
        </div>

        <aside className="flex min-w-0 flex-col gap-3">
          <TallyPanel />
          <SaveShift />
          <LaneBoard />
          <EventLog />
        </aside>
      </div>

      <footer className="border border-hair bg-panel px-4 py-3">
        <span className="label-caps">How the count works</span>
        <dl className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE.map((step) => (
            <div key={step.lead} className="border-t-2 border-safety/70 pt-2">
              <dt className="font-heading text-sm font-semibold text-ink">{step.lead}</dt>
              <dd className="mt-0.5 text-xs leading-relaxed text-steel">{step.body}</dd>
            </div>
          ))}
        </dl>
      </footer>
    </main>
  );
}