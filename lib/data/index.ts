import {
  API_ROUTES,
  type CompanyDetails,
  type CompanyInput,
  type DataApi,
  type LotRun,
  type SaveLotRunInput,
} from "@/lib/contract";

/** Error carrying the HTTP status so screens can react to a failed save. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function readJson<T>(response: Response, fallback: string): Promise<T> {
  if (!response.ok) {
    let message = fallback;
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // keep the fallback message when the body is not JSON
    }
    throw new ApiError(message, response.status);
  }
  return (await response.json()) as T;
}

export const api: DataApi = {
  async listRuns(date?: string): Promise<LotRun[]> {
    const url = date
      ? `${API_ROUTES.runs}?date=${encodeURIComponent(date)}`
      : API_ROUTES.runs;
    const response = await fetch(url, { cache: "no-store" });
    return readJson<LotRun[]>(response, "Could not load saved records.");
  },

  async getRun(id: number): Promise<LotRun> {
    const response = await fetch(API_ROUTES.run(id), { cache: "no-store" });
    return readJson<LotRun>(response, "Could not load this record.");
  },

  async saveRun(input: SaveLotRunInput): Promise<LotRun> {
    const response = await fetch(API_ROUTES.runs, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    return readJson<LotRun>(response, "Could not save this record.");
  },

  async deleteRun(id: number): Promise<void> {
    const response = await fetch(API_ROUTES.run(id), { method: "DELETE" });
    if (!response.ok) {
      let message = "Could not delete this record.";
      try {
        const body = (await response.json()) as { error?: string };
        if (body.error) message = body.error;
      } catch {
        // keep fallback
      }
      throw new ApiError(message, response.status);
    }
  },

  async getCompany(): Promise<CompanyDetails> {
    const response = await fetch(API_ROUTES.company, { cache: "no-store" });
    return readJson<CompanyDetails>(response, "Could not load company details.");
  },

  async updateCompany(input: CompanyInput): Promise<CompanyDetails> {
    const response = await fetch(API_ROUTES.company, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    return readJson<CompanyDetails>(response, "Could not save company details.");
  },
};
