import { serveSourceArchive } from "@/lib/source-archive";

export const dynamic = "force-static";

export async function GET(): Promise<Response> {
  return serveSourceArchive();
}
