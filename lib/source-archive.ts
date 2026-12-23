import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { zipSync, type Zippable } from "fflate";

/**
 * Serves the full project source as a download.
 *
 * The archive is built from the live source tree on the server, so a visitor
 * who downloads it always receives the code that is running right now — no
 * manual "re-run the zip script" step that can be forgotten and go stale.
 *
 * A prebuilt copy lives in assets/conveyor-vision-source.bin (NOT public/,
 * because the deployment pipeline strips *.zip files from public/). It is only
 * used as a fallback on hosts where the source tree is not present at runtime
 * (serverless bundles). Re-run scripts/make-zip.py to refresh that fallback.
 */
const FALLBACK_ARCHIVE = path.join(
  process.cwd(),
  "assets",
  "conveyor-vision-source.bin",
);

export const ARCHIVE_FILENAME = "conveyor-vision-source-v3.zip";

const TOP_LEVEL = "conveyor-vision";

const EXCLUDE_DIRS = new Set([
  "node_modules",
  ".next",
  ".git",
  ".vercel",
  ".turso",
  "dist",
  "build",
  "assets",
  "coverage",
]);

const EXCLUDE_FILES = new Set([
  ".env",
  ".env.local",
  "tsconfig.tsbuildinfo",
  "local.db",
  ".DS_Store",
]);

const EXCLUDE_SUFFIX = [".db", ".db-journal", ".log", ".zip", ".bin"];

type SourceFile = { rel: string; full: string; mtimeMs: number; size: number };

async function collectSourceFiles(root: string): Promise<SourceFile[]> {
  const found: SourceFile[] = [];

  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(root, full).split(path.sep).join("/");
      if (entry.isDirectory()) {
        if (EXCLUDE_DIRS.has(entry.name) || rel.startsWith(".git/")) continue;
        await walk(full);
        continue;
      }
      if (!entry.isFile()) continue;
      if (EXCLUDE_FILES.has(entry.name)) continue;
      if (EXCLUDE_SUFFIX.some((suffix) => entry.name.endsWith(suffix))) continue;
      const info = await stat(full);
      found.push({ rel, full, mtimeMs: info.mtimeMs, size: info.size });
    }
  }

  await walk(root);
  found.sort((a, b) => a.rel.localeCompare(b.rel));
  return found;
}

type CachedArchive = {
  fingerprint: string;
  body: Uint8Array;
  fileCount: number;
};

let cache: CachedArchive | null = null;

function fingerprintOf(files: SourceFile[]): string {
  const hash = createHash("sha1");
  for (const file of files) {
    hash.update(file.rel);
    hash.update(":");
    hash.update(String(file.size));
    hash.update(":");
    hash.update(String(Math.trunc(file.mtimeMs)));
    hash.update("\n");
  }
  return hash.digest("hex");
}

async function buildArchive(root: string): Promise<CachedArchive | null> {
  let files: SourceFile[];
  try {
    files = await collectSourceFiles(root);
  } catch {
    return null;
  }
  if (files.length === 0) return null;

  const fingerprint = fingerprintOf(files);
  if (cache && cache.fingerprint === fingerprint) return cache;

  const entries: Zippable = {};
  for (const file of files) {
    try {
      const data = await readFile(file.full);
      entries[`${TOP_LEVEL}/${file.rel}`] = [
        new Uint8Array(data),
        { mtime: new Date(file.mtimeMs), level: 6 },
      ];
    } catch {
      // A file removed mid-scan is simply skipped.
    }
  }

  const body = zipSync(entries, { level: 6 });
  cache = { fingerprint, body, fileCount: Object.keys(entries).length };
  return cache;
}

async function fallbackArchive(): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(await readFile(FALLBACK_ARCHIVE));
  } catch {
    return null;
  }
}

export async function serveSourceArchive(): Promise<Response> {
  const built = await buildArchive(process.cwd());
  const body = built?.body ?? (await fallbackArchive());

  if (!body) {
    return new Response("Source archive is not available.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return new Response(body as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${ARCHIVE_FILENAME}"`,
      "Content-Length": String(body.byteLength),
      "Cache-Control": "no-store, max-age=0",
      "X-Archive-Source": built ? "live" : "fallback",
      "X-Archive-Files": String(built?.fileCount ?? 0),
    },
  });
}
