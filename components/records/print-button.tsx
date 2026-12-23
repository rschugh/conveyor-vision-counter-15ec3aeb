"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex min-h-11 items-center border border-ink bg-ink px-4 text-sm font-medium text-panel transition-colors hover:bg-ink/90"
    >
      Print slip
    </button>
  );
}
