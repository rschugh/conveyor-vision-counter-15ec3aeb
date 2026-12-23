import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Serves the full project source archive as a download.
 *
 * The archive lives in assets/ rather than public/ because the deployment
 * pipeline strips *.zip files from public/ static assets.
 */
const ARCHIVE_PATH = path.join(
  process.cwd(),
  "assets",
  "conveyor-vision-source.bin",
);

export const ARCHIVE_FILENAME = "conveyor-vision-source-v3.zip";

export async function serveSourceArchive(): Promise<Response> {
  try {
    const data = await readFile(ARCHIVE_PATH);
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${ARCHIVE_FILENAME}"`,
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
