"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/data";
import type { CompanyDetails } from "@/lib/contract";
import { Panel } from "@/components/vision/ui";

const FIELDS: {
  key: keyof Pick<
    CompanyDetails,
    "name" | "addressLine" | "city" | "phone" | "email" | "gstin"
  >;
  label: string;
  placeholder: string;
  wide?: boolean;
}[] = [
  { key: "name", label: "Company name", placeholder: "Northline Beverages", wide: true },
  {
    key: "addressLine",
    label: "Address",
    placeholder: "Plot 14, MIDC Industrial Area",
    wide: true,
  },
  { key: "city", label: "City and PIN", placeholder: "Pune, Maharashtra 411019", wide: true },
  { key: "phone", label: "Phone", placeholder: "+91 20 4000 1200" },
  { key: "email", label: "Email", placeholder: "qa@northline.example" },
  { key: "gstin", label: "GSTIN / Tax ID", placeholder: "27AABCN1234M1Z5" },
];

const MAX_LOGO_BYTES = 300_000;

/** Admin form for the letterhead printed on every lot slip. */
export function CompanyForm() {
  const [company, setCompany] = useState<CompanyDetails | null>(null);
  const [phase, setPhase] = useState<"loading" | "idle" | "saving" | "error">(
    "loading",
  );
  const [message, setMessage] = useState("");

  useEffect(() => {
    let alive = true;
    api
      .getCompany()
      .then((data) => {
        if (!alive) return;
        setCompany(data);
        setPhase("idle");
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setPhase("error");
        setMessage(
          error instanceof ApiError
            ? error.message
            : "Could not load company details.",
        );
      });
    return () => {
      alive = false;
    };
  }, []);

  function patchField(
    key: keyof Pick<
      CompanyDetails,
      "name" | "addressLine" | "city" | "phone" | "email" | "gstin" | "logo"
    >,
    value: string,
  ): void {
    setCompany((current) => (current ? { ...current, [key]: value } : current));
  }

  async function handleLogo(file: File): Promise<void> {
    if (file.size > MAX_LOGO_BYTES) {
      setPhase("error");
      setMessage("That logo is too large. Use an image under 300 KB.");
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Could not read that image."));
      reader.readAsDataURL(file);
    });
    patchField("logo", dataUrl);
    setPhase("idle");
    setMessage("");
  }

  async function handleSave(): Promise<void> {
    if (!company) return;
    setPhase("saving");
    setMessage("");
    try {
      const saved = await api.updateCompany({
        name: company.name,
        addressLine: company.addressLine,
        city: company.city,
        phone: company.phone,
        email: company.email,
        gstin: company.gstin,
        logo: company.logo,
      });
      setCompany(saved);
      setPhase("idle");
      setMessage("Company details saved.");
    } catch (error) {
      setPhase("error");
      setMessage(
        error instanceof ApiError
          ? error.message
          : "Could not save company details.",
      );
    }
  }

  return (
    <Panel
      title="Company details"
      meta="printed on every slip"
      bodyClassName="flex flex-col gap-4"
    >
      {phase === "loading" || !company ? (
        <div className="flex flex-col gap-3" aria-hidden>
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-11 animate-pulse border border-hair bg-panel-sunk/60" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.map((field) => (
              <label
                key={field.key}
                className={field.wide ? "flex flex-col gap-1 sm:col-span-2" : "flex flex-col gap-1"}
              >
                <span className="label-caps">{field.label}</span>
                <input
                  type="text"
                  value={company[field.key]}
                  onChange={(event) => patchField(field.key, event.target.value)}
                  placeholder={field.placeholder}
                  className="min-h-11 border border-hair bg-panel px-3 text-sm text-ink placeholder:text-steel/60"
                />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-hair/70 pt-3">
            <div className="flex items-center gap-3">
              <span className="label-caps">Logo</span>
              {company.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={company.logo}
                  alt="Company logo preview"
                  className="h-12 w-auto border border-hair bg-white object-contain p-1"
                />
              ) : (
                <span className="border border-dashed border-hair px-3 py-2 font-mono text-[0.625rem] text-steel">
                  none
                </span>
              )}
            </div>
            <label className="inline-flex min-h-11 cursor-pointer items-center border border-hair bg-panel px-3 text-xs text-ink transition-colors hover:bg-safety/10">
              Upload logo
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleLogo(file);
                }}
              />
            </label>
            {company.logo ? (
              <button
                type="button"
                onClick={() => patchField("logo", "")}
                className="min-h-11 border border-hair bg-panel px-3 text-xs text-steel transition-colors hover:text-reject"
              >
                Remove logo
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSave}
              disabled={phase === "saving"}
              className="inline-flex min-h-11 items-center border border-ink bg-ink px-4 text-sm font-medium text-panel transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:border-hair disabled:bg-panel-sunk disabled:text-steel"
            >
              {phase === "saving" ? "Saving…" : "Save company details"}
            </button>
            {message ? (
              <p
                role="status"
                className={
                  phase === "error"
                    ? "text-xs text-reject"
                    : "text-xs text-pass"
                }
              >
                {message}
              </p>
            ) : null}
          </div>
        </>
      )}
    </Panel>
  );
}
