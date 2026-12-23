import { db } from "./index";
import { company, lotRunLines, lotRuns } from "./schema";

const SAMPLE_RUNS = [
  {
    recordDate: "2026-02-17",
    note: "Morning shift — belt 1",
    lines: [
      { lot: "L-2408A", skuId: "SKU-1042", skuName: "Citrus Spark 500ml", lane: "A", total: 48, approved: 44, rejected: 4, unverified: 0 },
      { lot: "L-2408B", skuId: "SKU-1077", skuName: "Berry Fizz 330ml", lane: "B", total: 31, approved: 28, rejected: 3, unverified: 0 },
      { lot: "L-2409A", skuId: "SKU-1103", skuName: "Still Water 1L", lane: "A", total: 22, approved: 20, rejected: 1, unverified: 1 },
    ],
  },
  {
    recordDate: "2026-02-18",
    note: "Morning shift — belt 1",
    lines: [
      { lot: "L-2408A", skuId: "SKU-1042", skuName: "Citrus Spark 500ml", lane: "A", total: 60, approved: 55, rejected: 5, unverified: 0 },
      { lot: "L-2409C", skuId: "SKU-1128", skuName: "Mango Nectar 250ml", lane: "C", total: 18, approved: 15, rejected: 3, unverified: 0 },
    ],
  },
  {
    recordDate: "2026-02-18",
    note: "Evening shift — belt 1",
    lines: [
      { lot: "L-2407B", skuId: "SKU-1155", skuName: "Classic Cola 500ml", lane: "B", total: 37, approved: 33, rejected: 4, unverified: 0 },
      { lot: "L-2409B", skuId: "SKU-1181", skuName: "Lemon Tonic 300ml", lane: "A", total: 14, approved: 12, rejected: 2, unverified: 0 },
    ],
  },
];

async function seed(): Promise<void> {
  const existingCompany = await db.select().from(company);
  if (existingCompany.length === 0) {
    await db.insert(company).values({
      name: "Northline Beverages",
      addressLine: "Plot 14, MIDC Industrial Area",
      city: "Pune, Maharashtra 411019",
      phone: "+91 20 4000 1200",
      email: "qa@northline.example",
      gstin: "27AABCN1234M1Z5",
      logo: "",
      updatedAt: Date.now(),
    });
  }

  const existingRuns = await db.select().from(lotRuns);
  if (existingRuns.length > 0) return;

  let seq = 1;
  for (const sample of SAMPLE_RUNS) {
    const total = sample.lines.reduce((sum, line) => sum + line.total, 0);
    const approved = sample.lines.reduce((sum, line) => sum + line.approved, 0);
    const rejected = sample.lines.reduce((sum, line) => sum + line.rejected, 0);
    const unverified = sample.lines.reduce((sum, line) => sum + line.unverified, 0);

    const [run] = await db
      .insert(lotRuns)
      .values({
        slipNo: `SLP-${String(seq).padStart(4, "0")}`,
        recordDate: sample.recordDate,
        savedAt: new Date(`${sample.recordDate}T18:00:00`).getTime(),
        note: sample.note,
        total,
        approved,
        rejected,
        unverified,
      })
      .returning({ id: lotRuns.id });

    await db.insert(lotRunLines).values(
      sample.lines.map((line) => ({ ...line, runId: run.id })),
    );
    seq += 1;
  }
}

seed()
  .then(() => {
    process.stdout.write("seed complete\n");
  })
  .catch((error: unknown) => {
    process.stderr.write(`seed failed: ${String(error)}\n`);
    process.exitCode = 1;
  });
