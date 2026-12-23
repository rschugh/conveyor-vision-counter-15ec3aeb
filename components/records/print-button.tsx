"use client";

import { useEffect } from "react";

/**
 * Prints the slip. When the app is shown inside a preview frame the browser's
 * print dialog targets the frame, so open the slip on its own page first —
 * that page prints itself (see AutoPrint).
 */
export function PrintButton({ label = "Print slip" }: { label?: string }) {
  function handleClick(): void {
    if (window.self !== window.top) {
      const url = new URL(window.location.href);
      url.searchParams.set("print", "1");
      const opened = window.open(url.toString(), "_blank");
      if (opened) return;
    }
    window.print();
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="no-print inline-flex min-h-11 items-center border border-ink bg-ink px-4 text-sm font-medium text-panel transition-colors hover:bg-ink/90"
    >
      {label}
    </button>
  );
}

/** Opens the print dialog by itself when a slip is loaded with ?print=1. */
export function AutoPrint() {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("print") !== "1") return;
    const timer = window.setTimeout(() => window.print(), 350);
    return () => window.clearTimeout(timer);
  }, []);

  return null;
}
