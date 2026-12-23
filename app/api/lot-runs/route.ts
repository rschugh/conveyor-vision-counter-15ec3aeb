import { NextResponse } from "next/server";
import { z } from "zod";
import { createRun, listRuns } from "@/lib/db/queries";

const lineSchema = z.object({
  lot: z.string().min(1).max(80),
  skuId: z.string().max(80).nullable(),
  skuName: z.string().max(160),
  lane: z.string().max(8).nullable(),
  total: z.number().int().min(0),
  approved: z.number().int().min(0),
  rejected: z.number().int().min(0),
  unverified: z.number().int().min(0),
});

const runSchema = z.object({
  recordDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().max(240),
  lines: z.array(lineSchema).min(1).max(200),
});

export async function GET(request: Request): Promise<NextResponse> {
  const date = new URL(request.url).searchParams.get("date");
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Invalid date filter." }, { status: 400 });
  }
  try {
    return NextResponse.json(await listRuns(date ?? undefined));
  } catch {
    return NextResponse.json(
      { error: "Could not load saved records." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = runSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "There are no lot counts to save yet." },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(await createRun(parsed.data), { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Could not save this record." },
      { status: 500 },
    );
  }
}
