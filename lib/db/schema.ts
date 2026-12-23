import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Single-row table holding the letterhead printed on every lot slip. */
export const company = sqliteTable("company", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().default(""),
  addressLine: text("address_line").notNull().default(""),
  city: text("city").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  gstin: text("gstin").notNull().default(""),
  /** Logo as a small data URL, or empty when none has been uploaded. */
  logo: text("logo").notNull().default(""),
  updatedAt: integer("updated_at").notNull().default(0),
});

/** One saved shift tally for a single calendar day. */
export const lotRuns = sqliteTable("lot_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slipNo: text("slip_no").notNull().unique(),
  /** Calendar day the counts belong to, YYYY-MM-DD. */
  recordDate: text("record_date").notNull(),
  savedAt: integer("saved_at").notNull(),
  note: text("note").notNull().default(""),
  total: integer("total").notNull().default(0),
  approved: integer("approved").notNull().default(0),
  rejected: integer("rejected").notNull().default(0),
  unverified: integer("unverified").notNull().default(0),
});

/** Per-lot approved / rejected breakdown inside one saved run. */
export const lotRunLines = sqliteTable("lot_run_lines", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  runId: integer("run_id")
    .notNull()
    .references(() => lotRuns.id, { onDelete: "cascade" }),
  lot: text("lot").notNull(),
  skuId: text("sku_id"),
  skuName: text("sku_name").notNull().default(""),
  lane: text("lane"),
  total: integer("total").notNull().default(0),
  approved: integer("approved").notNull().default(0),
  rejected: integer("rejected").notNull().default(0),
  unverified: integer("unverified").notNull().default(0),
});
