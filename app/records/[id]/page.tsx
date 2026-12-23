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

const CELL = "border-b border-hair px-2 py-2 text-sm";
const HEAD = "border-b-2 border-ink px-2 py-2 text-left label-caps";

export default async function SlipPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: raw } = await params;
  const id = parseId(raw);
  if (id === null) notFound();

  const run = await getRun(id);
  if (!run) notFound();
  const company = await getCompany();

  const addressLines = [company.addressLine, company.city].filter(Boolean);
  const contactLines = [company.phone, company.email].filter(Boolean);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
      <AutoPrint />
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/records"
          className="inline-flex min-h-11 items-center border border-hair bg-panel px-3 font-mono text-[0.6875rem] text-ink transition-colors hover:bg-safety/10"
        >
          Back to records
        </Link>
        <PrintButton />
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
            <div>
              <h1 className="font-heading text-xl font-bold leading-tight">
                {company.name || "Company name not set"}
              </h1>
              {addressLines.map((line) => (
                <p key={line} className="text-xs leading-relaxed text-steel">
                  {line}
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
            <p className="label-caps">Lot disposition slip</p>
            <p className="font-heading text-lg font-bold leading-tight">
              {run.slipNo}
            </p>
            <p className="mt-1 font-mono text-[0.625rem] text-steel">
              Day {formatDay(run.recordDate)}
            </p>
            <p className="font-mono text-[0.625rem] text-steel">
              Saved {formatStamp(run.savedAt)}
            </p>
          </div>
        </header>

        {run.note ? (
          <p className="mt-4 border-l-2 border-safety pl-3 text-sm text-ink">
            {run.note}
          </p>
        ) : null}

        <div className="slip-lot-cards mt-5 sm:hidden">
          <ul className="flex flex-col">
            {run.lines.map((line) => (
              <li key={line.id} className="border-b border-hair py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <Link
                    href={`/records/${run.id}/lots/${line.id}`}
                    className="font-mono text-xs text-ink underline decoration-safety decoration-2 underline-offset-4"
                  >
                    {line.lot}
                  </Link>
                  <span className="font-heading text-sm font-semibold tabular text-ink">
                    {line.total}
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-ink">{line.skuName}</p>
                <p className="font-mono text-[0.625rem] text-steel">
                  {line.skuId ?? "—"}
                  {line.lane ? ` · lane ${line.lane}` : ""}
                </p>
                <p className="mt-1 flex flex-wrap gap-3 font-mono text-[0.625rem]">
                  <span className="text-pass">{line.approved} approved</span>
                  <span
                    className={
                      line.rejected > 0 ? "text-reject" : "text-steel/60"
                    }
                  >
                    {line.rejected} rejected
                  </span>
                  {line.unverified > 0 ? (
                    <span className="text-steel">{line.unverified} unverified</span>
                  ) : null}
                </p>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between border-t-2 border-ink py-2">
            <span className="text-sm font-semibold">Total</span>
            <span className="font-heading text-sm font-semibold tabular">
              {run.total}
            </span>
          </div>
        </div>

        <div className="slip-lot-table mt-5 hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[34rem] border-collapse">
          <thead>
            <tr>
              <th className={HEAD}>Lot</th>
              <th className={HEAD}>SKU</th>
              <th className={`${HEAD} text-right`}>Total</th>
              <th className={`${HEAD} text-right`}>Approved</th>
              <th className={`${HEAD} text-right`}>Rejected</th>
              <th className={`${HEAD} text-right`}>Unverified</th>
            </tr>
          </thead>
          <tbody>
            {run.lines.map((line) => (
              <tr key={line.id}>
                <td className={`${CELL} font-mono text-xs`}>
                  {line.lot}
                  <Link
                    href={`/records/${run.id}/lots/${line.id}`}
                    className="no-print mt-0.5 block text-[0.625rem] text-steel underline decoration-safety decoration-2 underline-offset-2 transition-colors hover:text-ink"
                  >
                    Lot slip
                  </Link>
                  <a
                    href={`/records/${run.id}/lots/${line.id}?print=1`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Print the slip for lot ${line.lot}`}
                    className="no-print mt-0.5 block text-[0.625rem] text-steel underline decoration-safety decoration-2 underline-offset-2 transition-colors hover:text-ink"
                  >
                    Print lot
                  </a>
                </td>
                <td className={CELL}>
                  <span className="block text-sm">{line.skuName}</span>
                  <span className="block font-mono text-[0.625rem] text-steel">
                    {line.skuId ?? "—"}
                    {line.lane ? ` · lane ${line.lane}` : ""}
                  </span>
                </td>
                <td className={`${CELL} text-right tabular`}>{line.total}</td>
                <td className={`${CELL} text-right tabular text-pass`}>
                  {line.approved}
                </td>
                <td
                  className={`${CELL} text-right tabular ${
                    line.rejected > 0 ? "text-reject" : "text-steel/60"
                  }`}
                >
                  {line.rejected}
                </td>
                <td className={`${CELL} text-right tabular text-steel`}>
                  {line.unverified}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="border-t-2 border-ink px-2 py-2 text-sm font-semibold" colSpan={2}>
                Total
              </td>
              <td className="border-t-2 border-ink px-2 py-2 text-right font-semibold tabular">
                {run.total}
              </td>
              <td className="border-t-2 border-ink px-2 py-2 text-right font-semibold tabular text-pass">
                {run.approved}
              </td>
              <td className="border-t-2 border-ink px-2 py-2 text-right font-semibold tabular text-reject">
                {run.rejected}
              </td>
              <td className="border-t-2 border-ink px-2 py-2 text-right font-semibold tabular text-steel">
                {run.unverified}
              </td>
            </tr>
          </tfoot>
        </table>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="border border-hair px-3 py-2">
            <dt className="label-caps">Items</dt>
            <dd className="font-heading text-lg font-bold tabular">{run.total}</dd>
          </div>
          <div className="border border-pass/40 bg-pass/5 px-3 py-2">
            <dt className="label-caps text-pass">Approved</dt>
            <dd className="font-heading text-lg font-bold tabular">{run.approved}</dd>
          </div>
          <div className="border border-reject/40 bg-reject/5 px-3 py-2">
            <dt className="label-caps text-reject">Rejected</dt>
            <dd className="font-heading text-lg font-bold tabular">{run.rejected}</dd>
          </div>
          <div className="border border-hair px-3 py-2">
            <dt className="label-caps">Yield</dt>
            <dd className="font-heading text-lg font-bold tabular">
              {run.approved + run.rejected > 0
                ? `${Math.round((run.approved / (run.approved + run.rejected)) * 100)}%`
                : "—"}
            </dd>
          </div>
        </dl>

        <footer className="mt-8 grid gap-6 border-t border-hair pt-6 sm:grid-cols-2">
          <div>
            <div className="h-8 border-b border-ink" />
            <p className="mt-1 label-caps">Checked by</p>
          </div>
          <div>
            <div className="h-8 border-b border-ink" />
            <p className="mt-1 label-caps">Approved by</p>
          </div>
        </footer>
        <p className="mt-6 font-mono text-[0.5625rem] text-steel">
          Generated by Conveyor Vision Counter · {run.slipNo} ·{" "}
          {formatStamp(run.savedAt)}
        </p>
      </article>
    </main>
  );
}
