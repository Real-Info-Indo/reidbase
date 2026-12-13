// Managed in code. Do not edit through Lovable.
// Shared pieces for reid-visual components: frame, source footer, direction arrow, field readers.
import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";
import { type Direction, sourceLine } from "./format";

export type Data = Record<string, unknown>;
export const str = (v: unknown) => (typeof v === "string" ? v : "");
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const obj = (v: unknown): Data => (v && typeof v === "object" && !Array.isArray(v) ? (v as Data) : {});

export const frame = "not-prose my-4 rounded-xl border border-border bg-card text-card-foreground";

export function Footer({ d, fallback }: { d: Data; fallback?: "reid" | "derived" }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
      <span>{sourceLine(d, fallback)}</span>
      {d.low_confidence === true && (
        <span className="rounded-full border border-border px-2 py-0.5" data-testid="low-confidence">Small sample: read as indicative</span>
      )}
    </div>
  );
}

export function DirectionIcon({ direction }: { direction: Direction }) {
  const cls = "h-3 w-3 shrink-0";
  if (direction === "up") return <ArrowUp className={cls} aria-label="up" />;
  if (direction === "down") return <ArrowDown className={cls} aria-label="down" />;
  return <ArrowRight className={cls} aria-label="flat" />;
}

