export interface CompanyDetails {
  id: number;
  name: string;
  addressLine: string;
  city: string;
  phone: string;
  email: string;
  gstin: string;
  logo: string;
  updatedAt: number;
}

export interface LotLine {
  id: number;
  lot: string;
  skuId: string | null;
  skuName: string;
  lane: string | null;
  total: number;
  approved: number;
  rejected: number;
  unverified: number;
}

export interface LotRun {
  id: number;
  slipNo: string;
  recordDate: string;
  savedAt: number;
  note: string;
  total: number;
  approved: number;
  rejected: number;
  unverified: number;
  lines: LotLine[];
}

export interface LotLineInput {
  lot: string;
  skuId: string | null;
  skuName: string;
  lane: string | null;
  total: number;
  approved: number;
  rejected: number;
  unverified: number;
}

export interface SaveLotRunInput {
  recordDate: string;
  note: string;
  lines: LotLineInput[];
}

export type CompanyInput = Partial<
  Pick<
    CompanyDetails,
    "name" | "addressLine" | "city" | "phone" | "email" | "gstin" | "logo"
  >
>;

export const API_ROUTES = {
  runs: "/api/lot-runs",
  run: (id: number) => `/api/lot-runs/${id}`,
  company: "/api/company",
} as const;

export interface DataApi {
  listRuns(date?: string): Promise<LotRun[]>;
  getRun(id: number): Promise<LotRun>;
  saveRun(input: SaveLotRunInput): Promise<LotRun>;
  deleteRun(id: number): Promise<void>;
  getCompany(): Promise<CompanyDetails>;
  updateCompany(input: CompanyInput): Promise<CompanyDetails>;
}
