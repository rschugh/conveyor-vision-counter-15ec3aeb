import Link from "next/link";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { ADMIN_TABS, type AdminTabKey } from "@/lib/admin-tabs";

export const metadata = {
  title: "Admin — Conveyor Vision Counter",
  description:
    "Manage the SKU catalog, product photos, approval samples and the company letterhead printed on every lot slip.",
};

const KEYS = ADMIN_TABS.map((entry) => entry.key);

function resolveTab(raw: string | undefined): AdminTabKey {
  return KEYS.find((key) => key === raw) ?? "catalog";
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Admin
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-steel">
            The products the belt knows, the photos they are approved against,
            and the letterhead every slip carries — kept off the live console so
            the floor screen stays on the count.
          </p>
        </div>
        <nav className="flex flex-wrap items-start gap-2">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center border border-hair bg-panel px-3 font-mono text-[0.6875rem] text-ink transition-colors hover:bg-safety/10"
          >
            Back to console
          </Link>
          <Link
            href="/records"
            className="inline-flex min-h-11 items-center border border-hair bg-panel px-3 font-mono text-[0.6875rem] text-ink transition-colors hover:bg-safety/10"
          >
            Records and slips
          </Link>
        </nav>
      </header>

      <AdminTabs initialTab={resolveTab(tab)} />
    </main>
  );
}
