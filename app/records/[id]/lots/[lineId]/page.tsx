import Link from "next/link";
import { notFound } from "next/navigation";
import { getCompany, getRun, parseId } from "@/lib/db/queries";
import { AutoPrint, PrintButton } from "@/components/records/print-button";

function formatDay(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatStamp(at: number): string {
  return new Date(at).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const ROW = "flex items-baseline justify-between gap-4 border-b border-hair py-2";
const ROW_LABEL = "text-sm text-steel";
const ROW_VALUE = "font-heading text-sm font-semibold tabular text-ink";

/** One printable sheet for a single lot: product name, item count, approved and rejected. */
export default async function LotSlipPage({
  params,
}: {
  params: Promise<{ id: string; lineId: string }>;
}) {
  const { id: rawId, lineId: rawLine } = await params;
  const id = parseId(rawId);
  const lineId = parseId(rawLine);
  if (id === null || lineId === null) notFound();

  const run = await getRun(id);
  if (!run) notFound();

  const line = run.lines.find((candidate) => candidate.id === lineId);
  if (!line) notFound();

  const company = await getCompany();
  const addressLines = [company.addressLine, company.city].filter(Boolean);
  const contactLines = [company.phone, company.email].filter(Boolean);
  const yieldPct =
    line.total > 0 ? Math.round((line.approved / line.total) * 100) : 0;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
      <AutoPrint />
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/records/${run.id}`}
          className="inline-flex min-h-11 items-center border border-hair bg-panel px-3 font-mono text-[0.6875rem] text-ink transition-colors hover:bg-safety/10"
        >
          Back to {run.slipNo}
        </Link>
        <PrintButton label="Print lot slip" />
      </div>

      <article className="slip-sheet border border-hair bg-white px-6 py-7 text-ink sm:px-9">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-4">
          <div className="flex items-start gap-4">
            {company.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={company.logo}
                alt={`${company.name || "Company"} logo`}
                className="h-16 w-auto max-w-[9rem] object-contain"
              />
            ) : null}
            <div className="min-w-0">
              <p className="font-heading text-lg font-bold leading-tight text-ink">
                {company.name || "Company name"}
              </p>
              {addressLines.map((text) => (
                <p key={text} className="text-xs leading-snug text-steel">
                  {text}
                </p>
              ))}
              {contactLines.length > 0 ? (
                <p className="mt-1 font-mono text-[0.625rem] text-steel">
                  {contactLines.join(" · ")}
                </p>
              ) : null}
              {company.gstin ? (
                <p className="font-mono text-[0.625rem] text-steel">
                  GSTIN {company.gstin}
                </p>
              ) : null}
            </div>
          </div>

          <div className="text-right">
            <p className="label-caps">Lot slip</p>
            <p className="font-heading text-xl font-bold leading-tight tabular text-ink">
              {line.lot}
            </p>
            <p className="mt-0.5 font-mono text-[0.625rem] text-steel">
              {run.slipNo} · {formatDay(run.recordDate)}
            </p>
            <p className="font-mono text-[0.625rem] text-steel">
              Saved {formatStamp(run.savedAt)}
            </p>
          </div>
        </header>

        <section className="pt-5">
          <p className="label-caps">Product</p>
          <h1 className="mt-1 font-heading text-2xl font-bold leading-tight text-ink">
            {line.skuName || "Unnamed product"}
          </h1>
          <p className="mt-1 font-mono text-[0.6875rem] text-steel">
            {line.skuId ?? "No SKU code"}
            {line.lane ? ` · lane ${line.lane}` : ""}
          </p>
        </section>

        <section className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="border border-hair px-3 py-2">
            <p className="label-caps">Items</p>
            <p className="font-heading text-2xl font-bold tabular text-ink">
              {line.total}
            </p>
          </div>
          <div className="border border-pass/30 bg-pass/10 px-3 py-2">
            <p className="label-caps">Approved</p>
            <p className="font-heading text-2xl font-bold tabular text-pass">
              {line.approved}
            </p>
          </div>
          <div className="border border-reject/30 bg-reject/10 px-3 py-2">
            <p className="label-caps">Rejected</p>
            <p className="font-heading text-2xl font-bold tabular text-reject">
              {line.rejected}
            </p>
          </div>
          <div className="border border-hair px-3 py-2">
            <p className="label-caps">Yield</p>
            <p className="font-heading text-2xl font-bold tabular text-ink">
              {yieldPct}%
            </p>
          </div>
        </section>

        <section className="mt-6">
          <h2 className="label-caps border-b-2 border-ink pb-1">
            Disposition for this lot
          </h2>
          <div className="mt-1">
            <div className={ROW}>
              <span className={ROW_LABEL}>Lot number</span>
              <span className={`${ROW_VALUE} font-mono`}>{line.lot}</span>
            </div>
            <div className={ROW}>
              <span className={ROW_LABEL}>Product name</span>
              <span className={ROW_VALUE}>{line.skuName || "—"}</span>
            </div>
            <div className={ROW}>
              <span className={ROW_LABEL}>Items counted</span>
              <span className={ROW_VALUE}>{line.total}</span>
            </div>
            <div className={ROW}>
              <span className={ROW_LABEL}>Approved</span>
              <span className={`${ROW_VALUE} text-pass`}>{line.approved}</span>
            </div>
            <div className={ROW}>
              <span className={ROW_LABEL}>Rejected</span>
              <span
                className={
                  line.rejected > 0
                    ? `${ROW_VALUE} text-reject`
                    : `${ROW_VALUE} text-steel/60`
                }
              >
                {line.rejected}
              </span>
            </div>
            <div className={ROW}>
              <span className={ROW_LABEL}>Unverified</span>
              <span
                className={
                  line.unverified > 0
                    ? ROW_VALUE
                    : `${ROW_VALUE} text-steel/60`
                }
              >
                {line.unverified}
              </span>
            </div>
          </div>
        </section>

        {run.note ? (
          <p className="mt-5 border-l-2 border-safety pl-3 text-sm leading-relaxed text-ink">
            {run.note}
          </p>
        ) : null}

        <section className="mt-8 grid gap-8 sm:grid-cols-2">
          <div>
            <div className="border-t border-ink pt-1">
              <p className="label-caps">Checked by</p>
            </div>
          </div>
          <div>
            <div className="border-t border-ink pt-1">
              <p className="label-caps">Approved by</p>
            </div>
          </div>
        </section>

        <footer className="mt-6 border-t border-hair pt-3">
          <p className="font-mono text-[0.625rem] text-steel">
            Lot {line.lot} · {run.slipNo} · {formatDay(run.recordDate)} ·{" "}
            {line.approved} approved / {line.rejected} rejected of {line.total}
          </p>
        </footer>
      </article>
    </main>
  );
}
