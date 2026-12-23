import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { company, lotRunLines, lotRuns } from "@/lib/db/schema";
import type {
  CompanyDetails,
  CompanyInput,
  LotLine,
  LotRun,
  SaveLotRunInput,
} from "@/lib/contract";

export function parseId(raw: string): number | null {
  const id = Number.parseInt(raw, 10);
  return Number.isFinite(id) && id > 0 ? id : null;
}

/** Reads every saved run, newest first, with its per-lot lines attached. */
export async function listRuns(date?: string): Promise<LotRun[]> {
  const runRows = date
    ? await db
        .select()
        .from(lotRuns)
        .where(eq(lotRuns.recordDate, date))
        .orderBy(desc(lotRuns.savedAt), desc(lotRuns.id))
    : await db.select().from(lotRuns).orderBy(desc(lotRuns.savedAt), desc(lotRuns.id));

  if (runRows.length === 0) return [];

  const lineRows = await db.select().from(lotRunLines);
  const byRun = new Map<number, LotLine[]>();
  for (const line of lineRows) {
    const bucket = byRun.get(line.runId) ?? [];
    bucket.push({
      id: line.id,
      lot: line.lot,
      skuId: line.skuId,
      skuName: line.skuName,
      lane: line.lane,
      total: line.total,
      approved: line.approved,
      rejected: line.rejected,
      unverified: line.unverified,
    });
    byRun.set(line.runId, bucket);
  }

  return runRows.map((run) => ({
    id: run.id,
    slipNo: run.slipNo,
    recordDate: run.recordDate,
    savedAt: run.savedAt,
    note: run.note,
    total: run.total,
    approved: run.approved,
    rejected: run.rejected,
    unverified: run.unverified,
    lines: (byRun.get(run.id) ?? []).sort((a, b) => a.lot.localeCompare(b.lot)),
  }));
}

export async function getRun(id: number): Promise<LotRun | null> {
  const [run] = await db.select().from(lotRuns).where(eq(lotRuns.id, id));
  if (!run) return null;
  const lines = await db.select().from(lotRunLines).where(eq(lotRunLines.runId, id));
  return {
    id: run.id,
    slipNo: run.slipNo,
    recordDate: run.recordDate,
    savedAt: run.savedAt,
    note: run.note,
    total: run.total,
    approved: run.approved,
    rejected: run.rejected,
    unverified: run.unverified,
    lines: lines
      .map((line) => ({
        id: line.id,
        lot: line.lot,
        skuId: line.skuId,
        skuName: line.skuName,
        lane: line.lane,
        total: line.total,
        approved: line.approved,
        rejected: line.rejected,
        unverified: line.unverified,
      }))
      .sort((a, b) => a.lot.localeCompare(b.lot)),
  };
}

export async function createRun(input: SaveLotRunInput): Promise<LotRun> {
  const lines = input.lines.filter((line) => line.lot.trim().length > 0);
  const total = lines.reduce((sum, line) => sum + line.total, 0);
  const approved = lines.reduce((sum, line) => sum + line.approved, 0);
  const rejected = lines.reduce((sum, line) => sum + line.rejected, 0);
  const unverified = lines.reduce((sum, line) => sum + line.unverified, 0);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(lotRuns);
  const slipNo = `SLP-${String(Number(count) + 1).padStart(4, "0")}`;

  const [run] = await db
    .insert(lotRuns)
    .values({
      slipNo,
      recordDate: input.recordDate,
      savedAt: Date.now(),
      note: input.note.trim(),
      total,
      approved,
      rejected,
      unverified,
    })
    .returning({ id: lotRuns.id });

  if (lines.length > 0) {
    await db.insert(lotRunLines).values(
      lines.map((line) => ({
        runId: run.id,
        lot: line.lot,
        skuId: line.skuId,
        skuName: line.skuName,
        lane: line.lane,
        total: line.total,
        approved: line.approved,
        rejected: line.rejected,
        unverified: line.unverified,
      })),
    );
  }

  const created = await getRun(run.id);
  if (!created) throw new Error("Saved run could not be read back.");
  return created;
}

export async function deleteRun(id: number): Promise<boolean> {
  const existing = await getRun(id);
  if (!existing) return false;
  await db.delete(lotRunLines).where(eq(lotRunLines.runId, id));
  await db.delete(lotRuns).where(eq(lotRuns.id, id));
  return true;
}

export async function getCompany(): Promise<CompanyDetails> {
  const [row] = await db.select().from(company).limit(1);
  if (row) return toCompanyDetails(row);
  const [created] = await db
    .insert(company)
    .values({ name: "", updatedAt: Date.now() })
    .returning();
  return toCompanyDetails(created);
}

export async function updateCompany(input: CompanyInput): Promise<CompanyDetails> {
  const current = await getCompany();
  await db
    .update(company)
    .set({
      name: input.name ?? current.name,
      addressLine: input.addressLine ?? current.addressLine,
      city: input.city ?? current.city,
      phone: input.phone ?? current.phone,
      email: input.email ?? current.email,
      gstin: input.gstin ?? current.gstin,
      logo: input.logo ?? current.logo,
      updatedAt: Date.now(),
    })
    .where(eq(company.id, current.id));
  return getCompany();
}

function toCompanyDetails(row: typeof company.$inferSelect): CompanyDetails {
  return {
    id: row.id,
    name: row.name,
    addressLine: row.addressLine,
    city: row.city,
    phone: row.phone,
    email: row.email,
    gstin: row.gstin,
    logo: row.logo,
    updatedAt: row.updatedAt,
  };
}
