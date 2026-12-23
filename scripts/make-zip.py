#!/usr/bin/env python3
"""Package the project source into a downloadable archive.

The archive is written to assets/ (NOT public/) because the deployment
pipeline strips *.zip files from public/ static assets. It is served to
visitors by the route handlers at
app/conveyor-vision-source-v3.zip/route.ts (and the older v2 and unversioned
aliases). Re-run this script after any code change so the download stays current.
"""
from __future__ import annotations

import os
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "conveyor-vision-source.bin")
TOP = "conveyor-vision"

EXCLUDE_DIRS = {"node_modules", ".next", ".git", ".vercel", "dist", "build", "assets"}
EXCLUDE_FILES = {".env", ".env.local", "tsconfig.tsbuildinfo"}
EXCLUDE_SUFFIX = (".db", ".db-journal", ".log", ".zip", ".bin")


def main() -> None:
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    count = 0
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for dirpath, dirnames, filenames in os.walk(ROOT):
            dirnames[:] = [d for d in dirnames if d not in EXCLUDE_DIRS]
            for name in filenames:
                if name in EXCLUDE_FILES or name.endswith(EXCLUDE_SUFFIX):
                    continue
                full = os.path.join(dirpath, name)
                rel = os.path.relpath(full, ROOT)
                if rel.startswith(".git" + os.sep):
                    continue
                zf.write(full, os.path.join(TOP, rel))
                count += 1
    size = os.path.getsize(OUT) / 1024
    print(f"wrote {OUT} ({count} files, {size:.0f} KB)")


if __name__ == "__main__":
    main()
