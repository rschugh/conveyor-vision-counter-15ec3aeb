import { serveSourceArchive } from "@/lib/source-archive";

/**
 * Original archive link, kept working for anyone holding the old URL.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(): Promise<Response> {
  return serveSourceArchive();
}
