import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Serves the full project source archive as a download.
 *
 * The archive lives in assets/ rather than public/ because the deployment
 * pipeline strips *.zip files from public/ static assets.
 */
export const dynamic = "force-static";

const ARCHIVE_PATH = path.join(
  process.cwd(),
  "assets",
  "conveyor-vision-source.bin",
);

export async function GET(): Promise<Response> {
  try {
    const data = await readFile(ARCHIVE_PATH);
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition":
          'attachment; filename="conveyor-vision-source-v2.zip"',
        "Content-Length": String(data.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("Source archive is not available.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}
