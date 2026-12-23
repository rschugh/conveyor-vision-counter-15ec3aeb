import { serveSourceArchive } from "@/lib/source-archive";

/**
 * Earlier versioned name, kept working so a previously shared link still
 * downloads the current source.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(): Promise<Response> {
  return serveSourceArchive();
}
