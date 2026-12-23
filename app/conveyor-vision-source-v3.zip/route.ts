import { serveSourceArchive } from "@/lib/source-archive";

/**
 * The current archive name shown in the UI and docs.
 *
 * Rendered on demand (never prerendered) so the download is zipped from the
 * live source tree on each request and can never serve stale code.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(): Promise<Response> {
  return serveSourceArchive();
}
