import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Squared instrument panel with a hairline frame and a condensed header. */
export function Panel({
  title,
  meta,
  action,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  meta?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={cn(
        "flex min-h-0 flex-col border border-hair bg-panel shadow-[0_1px_0_rgba(27,31,30,0.05)]",
        className,
      )}
    >
      <header className="flex items-center justify-between gap-3 border-b border-hair/80 bg-panel-sunk/40 px-3 py-2">
        <div className="flex items-baseline gap-2">
          <h2 className="font-heading text-[0.95rem] font-semibold leading-none tracking-tight text-ink">
            {title}
          </h2>
          {meta ? <span className="text-xs text-steel">{meta}</span> : null}
        </div>
        {action}
      </header>
      <div className={cn("min-h-0 flex-1 p-3", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Small squared tag with a colour chip, used for SKU / lot / lane codes. */
export function Tag({
  color,
  children,
  className,
  title,
}: {
  color?: string;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 border border-hair bg-panel-sunk/50 px-1.5 py-0.5 font-mono text-[0.6875rem] leading-none text-ink",
        className,
      )}
    >
      {color ? (
        <span
          aria-hidden
          className="size-2 shrink-0 border border-ink/20"
          style={{ backgroundColor: color }}
        />
      ) : null}
      {children}
    </span>
  );
}

/** Horizontal meter used for per-SKU / per-lot tallies. */
export function Meter({
  value,
  max,
  color,
  className,
}: {
  value: number;
  max: number;
  color: string;
  className?: string;
}) {
  const pct = max > 0 ? Math.max(value > 0 ? 4 : 0, Math.round((value / max) * 100)) : 0;
  return (
    <div className={cn("h-1.5 w-full bg-panel-sunk", className)}>
      <div
        className="h-full transition-[width] duration-300 ease-out motion-reduce:transition-none"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  );
}

/** Status light with an optional pulse for live states. */
export function Dot({ color, pulse }: { color: string; pulse?: boolean }) {
  return (
    <span className="relative inline-flex size-2 shrink-0">
      {pulse ? (
        <span
          className="absolute inset-0 animate-ping rounded-full opacity-70 motion-reduce:animate-none"
          style={{ backgroundColor: color }}
        />
      ) : null}
      <span
        className="relative inline-flex size-2 rounded-full"
        style={{ backgroundColor: color }}
      />
    </span>
  );
}

/** Large numeric readout in the condensed face. */
export function Readout({
  value,
  unit,
  className,
}: {
  value: string | number;
  unit?: string;
  className?: string;
}) {
  return (
    <span className={cn("font-heading tabular leading-none text-ink", className)}>
      {value}
      {unit ? <span className="ml-1 text-[0.6em] font-medium text-steel">{unit}</span> : null}
    </span>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <p className="border border-dashed border-hair bg-panel-sunk/30 px-3 py-4 text-center text-xs text-steel">
      {children}
    </p>
  );
}