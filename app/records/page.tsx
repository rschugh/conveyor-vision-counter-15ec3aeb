import Link from "next/link";
import { RecordsBoard } from "@/components/records/records-board";

export const metadata = {
  title: "Saved lot records — Conveyor Vision Counter",
  description: "Look up previous shift records by date and lot, and print a lot disposition slip.",
};

export default function RecordsPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Records
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-steel">
            Every saved shift, stored by day and lot. Open a record to print a
            slip with your company letterhead, approved and rejected counts — or
            print a single lot on its own slip. The letterhead is set in{" "}
            <Link
              href="/admin?tab=company"
              className="text-ink underline decoration-safety decoration-2 underline-offset-4"
            >
              Admin
            </Link>
            .
          </p>
        </div>
        <nav className="flex flex-wrap items-start gap-2">
          <Link
            href="/admin?tab=company"
            className="inline-flex min-h-11 items-center border border-hair bg-panel px-3 font-mono text-[0.6875rem] text-ink transition-colors hover:bg-safety/10"
          >
            Company details
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center border border-hair bg-panel px-3 font-mono text-[0.6875rem] text-ink transition-colors hover:bg-safety/10"
          >
            Back to console
          </Link>
        </nav>
      </header>
      <RecordsBoard />
    </main>
  );
}
