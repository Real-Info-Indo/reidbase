// Managed in code. Do not edit through Lovable.
//
// reid-visual components. Priority 1 here; priority 2 (K2, K5 to K8, K10, K12) in DataComponents.tsx.
// Priority 1 components (Response Make-up Brief Section 4): metric strip (K1),
// location card (K3), range band (K4), method note (K9), follow-up chips (K11) and plan chip
// (K13). Mobile first: never more than two columns. Change direction is shown by an arrow only,
// never coloured as good or bad. Location card and plan chip text comes from config, not the model.
import { ChevronDown, MapPin } from "lucide-react";
import { UI_CONFIG } from "../../../supabase/functions/_shared/reid-v4/ui-config.generated.ts";
import { formatChange, formatValue, sentenceCase } from "./format";
import { normaliseTier } from "./parse";

import { arr, type Data, DirectionIcon, Footer, frame, obj, str } from "./shared";
import { BarComparison, ComparisonTable, CompositionDonut, PropertyRecordCard, StatCard, TrendLine, YieldCalculator } from "./DataComponents";

// ---------- K1 metric strip ----------
export function MetricStrip({ d }: { d: Data }) {
  const items = arr(d.items).map(obj);
  return (
    <div className={`${frame} p-4`} data-component="metric_strip">
      <div className="grid grid-cols-2 gap-3">
        {items.map((it, i) => {
          const change = formatChange(it.change, it.change_unit);
          return (
            <div key={i} className="min-w-0 rounded-lg bg-muted/40 p-3">
              <div className="truncate text-xs text-muted-foreground">{str(it.label)}</div>
              <div className="mt-1 text-xl font-semibold tabular-nums">{formatValue(Number(it.value), str(it.unit))}</div>
              {change && (
                <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                  <DirectionIcon direction={change.direction} />
                  <span>{change.text}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <Footer d={d} />
    </div>
  );
}

// ---------- K3 location card ----------
export function lookupLocation(name: string) {
  return UI_CONFIG.locations.find((l) => l.name.toLowerCase() === name.trim().toLowerCase()) ?? null;
}

export function LocationCard({ d }: { d: Data }) {
  const loc = lookupLocation(str(d.neighbourhood));
  if (!loc) return null;
  // Only Key Market and Emerging Market are labels worth showing, and only once confirmed: the 10
  // Key Markets are unconfirmed (change log E6), and a wrong label is the highest-trust failure.
  const confirmed = (loc as { classificationConfirmed?: boolean }).classificationConfirmed !== false;
  const label = confirmed && (loc.classification === "Key Market" || loc.classification === "Emerging Market") ? loc.classification : null;
  const facts = [`Region: ${loc.region}`, label].filter(Boolean);
  return (
    <div className={`${frame} flex items-center gap-3 p-3`} data-component="location_card">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
        <MapPin className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="min-w-0">
        <div className="font-semibold">{loc.name}</div>
        <div className="text-xs text-muted-foreground">{facts.join(" · ")}</div>
      </div>
    </div>
  );
}

// ---------- K4 range band ----------
export function RangeBand({ d }: { d: Data }) {
  const scale = str(d.scale) || "pct";
  const labels = arr(d.labels).map(str);
  const low = Number(d.low);
  const high = Number(d.high);
  return (
    <div className={`${frame} p-4`} data-component="range_band">
      {str(d.title) && <div className="mb-3 text-sm font-medium">{str(d.title)}</div>}
      <div className="flex items-end justify-between gap-3 tabular-nums">
        <div>
          <div className="text-lg font-semibold">{formatValue(low, scale)}</div>
          {labels[0] && <div className="text-xs text-muted-foreground">{labels[0]}</div>}
        </div>
        <div className="text-right">
          <div className="text-lg font-semibold">{formatValue(high, scale)}</div>
          {labels[1] && <div className="text-xs text-muted-foreground">{labels[1]}</div>}
        </div>
      </div>
      <div className="mt-2 h-2 rounded-full bg-gradient-to-r from-primary/30 via-primary/60 to-primary/30" aria-hidden />
      <p className="mt-3 text-xs text-muted-foreground">{str(d.assumption)}</p>
      <Footer d={d} fallback="derived" />
    </div>
  );
}

// ---------- K9 method note (collapsed by default) ----------
export function MethodNote({ d }: { d: Data }) {
  const section = (title: string, lines: string[]) =>
    lines.length ? (
      <div className="mt-2">
        <div className="text-xs font-medium">{title}</div>
        <ul className="!ml-0 mt-1 list-disc space-y-0.5 !pl-4 text-xs text-muted-foreground">
          {lines.map((l, i) => <li key={i}>{l}</li>)}
        </ul>
      </div>
    ) : null;
  return (
    <details className={`${frame} group px-4 py-3`} data-component="method_note">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
        {str(d.title) || "How this was worked out"}
        <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
      </summary>
      {section("Formula", arr(d.formula).map(str).filter(Boolean))}
      {section("Assumptions", arr(d.assumptions).map(str).filter(Boolean))}
      {section("Not included", arr(d.exclusions).map(str).filter(Boolean))}
    </details>
  );
}

// ---------- K11 follow-up chips ----------
export function FollowUpChips({ d, onFollowUp, disabled }: { d: Data; onFollowUp?: (prompt: string) => void; disabled?: boolean }) {
  if (!onFollowUp) return null;
  const chips = arr(d.chips).map(obj);
  return (
    <div className="not-prose my-4 flex flex-wrap gap-2" data-component="follow_up_chips">
      {chips.map((c, i) => (
        <button
          key={i}
          type="button"
          disabled={disabled}
          onClick={() => onFollowUp(str(c.prompt))}
          className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
        >
          {str(c.label)}
        </button>
      ))}
    </div>
  );
}

// ---------- K13 plan chip ----------
export function planChipCopy(d: Data, tier: string | undefined): { text: string; label: string; url: string } | null {
  const t = normaliseTier(tier) as keyof typeof UI_CONFIG.tiers;
  const next = UI_CONFIG.tiers[t]?.nextPlan as keyof typeof UI_CONFIG.plans.plans | null | undefined;
  const plan = next ? UI_CONFIG.plans.plans[next] : null;
  if (!plan) return null;
  const dataType = sentenceCase(str(d.data_type));
  const location = str(d.location).trim();
  const text = location
    ? plan.chipCopy.replace("{dataType}", dataType).replace("{location}", location)
    : plan.chipCopy.replace("{dataType} for {location}", dataType);
  return { text, label: plan.action.label, url: plan.action.url };
}

export function PlanChip({ d, tier }: { d: Data; tier?: string }) {
  const copy = planChipCopy(d, tier);
  if (!copy) return null;
  return (
    <div className={`${frame} flex flex-wrap items-center justify-between gap-3 p-3`} data-component="plan_chip">
      <span className="text-sm">{copy.text}</span>
      <a
        href={copy.url}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
      >
        {copy.label}
      </a>
    </div>
  );
}

// ---------- placeholder and dispatcher ----------
export function ComponentPlaceholder() {
  return (
    <div className={`${frame} p-4`} data-component="pending" aria-busy="true">
      <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="h-14 animate-pulse rounded-lg bg-muted/60" />
        <div className="h-14 animate-pulse rounded-lg bg-muted/60" />
      </div>
    </div>
  );
}

export function ReidVisual({ d, tier, onFollowUp, disabled }: { d: Data; tier?: string; onFollowUp?: (p: string) => void; disabled?: boolean }) {
  switch (d.type) {
    case "metric_strip": return <MetricStrip d={d} />;
    case "location_card": return <LocationCard d={d} />;
    case "range_band": return <RangeBand d={d} />;
    case "method_note": return <MethodNote d={d} />;
    case "follow_up_chips": return <FollowUpChips d={d} onFollowUp={onFollowUp} disabled={disabled} />;
    case "plan_chip": return <PlanChip d={d} tier={tier} />;
    case "comparison_table": return <ComparisonTable d={d} />;
    case "trend_line": return <TrendLine d={d} />;
    case "bar_comparison": return <BarComparison d={d} />;
    case "composition_donut": return <CompositionDonut d={d} />;
    case "yield_calculator": return <YieldCalculator d={d} />;
    case "stat_card": return <StatCard d={d} />;
    case "property_record_card": return <PropertyRecordCard d={d} />;
    default: return null;
  }
}
