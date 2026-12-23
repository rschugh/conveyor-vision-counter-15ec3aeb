"use client";

import { useRef, useState } from "react";
import { CompanyForm } from "@/components/records/company-form";
import { ApprovalPanel } from "@/components/vision/approval-panel";
import { CatalogPanel } from "@/components/vision/catalog-panel";
import { IpCameraPanel } from "@/components/vision/ip-camera-panel";
import { ProductStudio } from "@/components/vision/product-studio";
import { ADMIN_TABS, type AdminTabKey } from "@/lib/admin-tabs";
import { cn } from "@/lib/utils";

/**
 * Admin desk. All four panels stay mounted so a photo, an angle set or a
 * half-typed address survives a tab switch.
 */
export function AdminTabs({ initialTab }: { initialTab: AdminTabKey }) {
  const [tab, setTab] = useState<AdminTabKey>(initialTab);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  function select(index: number): void {
    const next = ADMIN_TABS[index];
    if (!next) return;
    setTab(next.key);
    buttons.current[index]?.focus();
  }

  function onKeyDown(index: number, key: string): void {
    const last = ADMIN_TABS.length - 1;
    if (key === "ArrowRight") select(index === last ? 0 : index + 1);
    else if (key === "ArrowLeft") select(index === 0 ? last : index - 1);
    else if (key === "Home") select(0);
    else if (key === "End") select(last);
  }

  const active = ADMIN_TABS.find((entry) => entry.key === tab) ?? ADMIN_TABS[0];

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="border border-hair bg-panel">
        <div
          role="tablist"
          aria-label="Admin sections"
          className="flex overflow-x-auto border-b border-hair"
        >
          {ADMIN_TABS.map((entry, index) => {
            const selected = entry.key === tab;
            return (
              <button
                key={entry.key}
                ref={(node) => {
                  buttons.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`admin-tab-${entry.key}`}
                aria-selected={selected}
                aria-controls={`admin-panel-${entry.key}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setTab(entry.key)}
                onKeyDown={(event) => onKeyDown(index, event.key)}
                className={cn(
                  "min-h-12 shrink-0 border-r border-hair px-4 py-2 text-left font-heading text-[0.8125rem] font-semibold transition-colors",
                  selected
                    ? "bg-panel-sunk/70 text-ink shadow-[inset_0_-3px_0_0_var(--color-safety)]"
                    : "text-steel hover:bg-panel-sunk/40 hover:text-ink",
                )}
              >
                {entry.label}
              </button>
            );
          })}
        </div>
        <p className="px-4 py-2 text-xs leading-relaxed text-steel">{active.hint}</p>
      </div>

      {ADMIN_TABS.map((entry) => (
        <div
          key={entry.key}
          role="tabpanel"
          id={`admin-panel-${entry.key}`}
          aria-labelledby={`admin-tab-${entry.key}`}
          hidden={entry.key !== tab}
          className="min-w-0"
        >
          {entry.key === "catalog" ? <CatalogPanel /> : null}
          {entry.key === "studio" ? <ProductStudio /> : null}
          {entry.key === "approval" ? <ApprovalPanel /> : null}
          {entry.key === "camera" ? <IpCameraPanel /> : null}
          {entry.key === "company" ? <CompanyForm /> : null}
        </div>
      ))}
    </div>
  );
}
