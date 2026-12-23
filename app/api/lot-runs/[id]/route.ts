import { NextResponse } from "next/server";
import { deleteRun, getRun, parseId } from "@/lib/db/queries";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id: raw } = await params;
  const id = parseId(raw);
  if (id === null) {
    return NextResponse.json({ error: "Unknown record." }, { status: 400 });
  }
  try {
    const run = await getRun(id);
    if (!run) {
      return NextResponse.json({ error: "Record not found." }, { status: 404 });
    }
    return NextResponse.json(run);
  } catch {
    return NextResponse.json(
      { error: "Could not load this record." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id: raw } = await params;
  const id = parseId(raw);
  if (id === null) {
    return NextResponse.json({ error: "Unknown record." }, { status: 400 });
  }
  try {
    const removed = await deleteRun(id);
    if (!removed) {
      return NextResponse.json({ error: "Record not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Could not delete this record." },
      { status: 500 },
    );
  }
}
