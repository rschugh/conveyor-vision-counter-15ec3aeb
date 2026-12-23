import { serveSourceArchive } from "@/lib/source-archive";

/**
 * Same archive under the versioned name shown in the UI and docs, so the
 * download works whichever link a visitor follows.
 */
export const dynamic = "force-static";

export async function GET(): Promise<Response> {
  return serveSourceArchive();
}
