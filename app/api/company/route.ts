import { NextResponse } from "next/server";
import { z } from "zod";
import { getCompany, updateCompany } from "@/lib/db/queries";

const companySchema = z.object({
  name: z.string().max(160).optional(),
  addressLine: z.string().max(240).optional(),
  city: z.string().max(160).optional(),
  phone: z.string().max(60).optional(),
  email: z.string().max(160).optional(),
  gstin: z.string().max(60).optional(),
  logo: z.string().max(400_000).optional(),
});

export async function GET(): Promise<NextResponse> {
  try {
    return NextResponse.json(await getCompany());
  } catch {
    return NextResponse.json(
      { error: "Could not load company details." },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = companySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Company details are not valid." },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(await updateCompany(parsed.data));
  } catch {
    return NextResponse.json(
      { error: "Could not save company details." },
      { status: 500 },
    );
  }
}
