// Managed in code. Do not edit through Lovable.
// Number and label formatting for reid-visual components. British English; percentage points
// for rate metrics, percent for dollar and count metrics, "flat" for zero (brief 6.6).

const num = (v: number, max = 1) => v.toLocaleString("en-GB", { maximumFractionDigits: max });

export function formatValue(value: number, unit: string): string {
  const u = unit.toLowerCase();
  if (u === "usd" || u === "$") {
    const a = Math.abs(value);
    const sign = value < 0 ? "-" : "";
    if (a >= 1_000_000) return `${sign}$${num(a / 1_000_000, 2)}m`;
    if (a >= 10_000) return `${sign}$${num(a / 1000, 0)}k`;
    return `${sign}$${num(a, 0)}`;
  }
  if (u === "pct" || u === "%") return `${num(value)}%`;
  if (u === "pp") return `${num(value)} pp`;
  if (u === "idr") return `IDR ${num(value, 0)}`;
  if (u === "count" || u === "") return num(value, 0);
  return `${num(value)} ${unit}`;
}

export type Direction = "up" | "down" | "flat";

export function formatChange(change: unknown, changeUnit: unknown): { text: string; direction: Direction } | null {
  if (typeof change !== "number" || !Number.isFinite(change)) return changeUnit === "flat" ? { text: "flat", direction: "flat" } : null;
  if (change === 0 || changeUnit === "flat") return { text: "flat", direction: "flat" };
  const sign = change > 0 ? "+" : "-";
  const a = num(Math.abs(change));
  return { text: changeUnit === "pp" ? `${sign}${a} pp` : `${sign}${a}%`, direction: change > 0 ? "up" : "down" };
}

/** Brief 6.1: the source and period line every component carries. */
export function sourceLine(d: Record<string, unknown>, fallback: "reid" | "derived" = "reid"): string {
  const source = typeof d.source === "string" ? d.source : fallback;
  const place = [d.geography, d.window].filter((x) => typeof x === "string" && x.trim()).join(", ");
  if (source === "user") return "Your inputs";
  if (source === "derived") return place ? `Derived from REID data, ${place}` : "Derived from REID data";
  if (source === "derived_user") return "Derived from your inputs";
  return place ? `Source: REID, ${place}` : "Source: REID";
}

export function sentenceCase(s: string): string {
  const t = s.trim();
  return t ? t[0].toUpperCase() + t.slice(1) : t;
}
