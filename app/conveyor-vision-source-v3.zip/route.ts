import { serveSourceArchive } from "@/lib/source-archive";

/**
 * The current archive name shown in the UI and docs. Bumped to v3 so a visitor
 * who downloaded an earlier copy immediately gets the refreshed source.
 */
export const dynamic = "force-static";

export async function GET(): Promise<Response> {
  return serveSourceArchive();
}
