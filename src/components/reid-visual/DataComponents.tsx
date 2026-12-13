// Managed in code. Do not edit through Lovable.
//
// Priority 2 reid-visual components (Response Make-up Brief Sections 4 to 6): comparison table
// (K2), trend line (K5), bar comparison (K6), composition donut (K7), yield calculator (K8), stat
// card (K10) and property record card (K12). Charts follow brief Section 5: zero baselines,
// occupancy axis 0 to 100%, incomplete periods dashed, a Bali-wide reference where one exists.
// Colours tell series apart; they never mean good or bad.
import { useMemo, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { formatChange, formatValue } from "./format";
import { arr, type Data, DirectionIcon, Footer, frame, obj, str } from "./shared";

const COLOURS = ["hsl(var(--primary))", "hsl(210, 70%, 55%)", "hsl(150, 45%, 42%)", "hsl(270, 45%, 58%)", "hsl(35, 70%, 50%)"];
const AXIS = { fontSize: 11, fill: "hsl(var(--muted-foreground))" };
const isRate = (unit: string) => unit === "pct" || unit === "%";
const unitSuffix = (unit: string) => (unit === "USD" ? " (USD)" : isRate(unit) ? " (%)" : unit && unit !== "count" ? ` (${unit})` : "");

function Title({ d }: { d: Data }) {
  return str(d.title) ? <div className="mb-3 text-sm font-medium">{str(d.title)}</div> : null;
}

// ---------- K2 comparison table ----------
export function ComparisonTable({ d }: { d: Data }) {
  const cols = arr(d.columns).map(obj);
  const rows = arr(d.rows).map(obj);
  const marks = new Set<string>();
  return (
    <div className={`${frame} p-4`} data-component="comparison_table">
      <Title d={d} />
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border">
              {cols.map((c, i) => (
                <th key={i} className={`whitespace-nowrap px-1 py-2 text-xs font-medium text-muted-foreground ${i ? "text-right" : "text-left"}`}>
                  {str(c.label)}{i ? unitSuffix(str(c.unit)) : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => {
              const sources = arr(r.sources).map(str);
              return (
                <tr key={ri} className="border-b border-border/40 last:border-0">
                  <td className="px-1 py-2 font-medium">{str(r.item)}</td>
                  {arr(r.values).map((v, i) => {
                    const src = sources[i];
                    const mark = src === "user" ? "u" : src === "derived" ? "d" : "";
                    if (mark) marks.add(mark);
                    return (
                      <td key={i} className="whitespace-nowrap px-1 py-2 text-right tabular-nums">
                        {typeof v === "number" ? formatValue(v, str(cols[i + 1]?.unit)) : "n/a"}
                        {mark && <sup className="ml-0.5 text-[10px] text-muted-foreground">{mark}</sup>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {marks.size > 0 && (
        <p className="mt-2 text-[11px] text-muted-foreground">
          {[marks.has("u") && "u: your inputs", marks.has("d") && "d: derived from REID data"].filter(Boolean).join(". ")}
        </p>
      )}
      <Footer d={d} />
    </div>
  );
}

// ---------- K5 trend line ----------
export function TrendLine({ d }: { d: Data }) {
  const periods = arr(d.periods).map(str);
  const series = arr(d.series).map(obj);
  const incomplete = arr(d.incomplete).map((x) => x === true);
  const dual = series.length === 2 && str(series[0].unit) !== str(series[1].unit);
  // Each series is drawn twice: solid over complete periods, dashed from the last complete
  // period onwards, so an incomplete recent period never reads as final (brief Section 5).
  const firstIncomplete = incomplete.indexOf(true);
  const rows = periods.map((p, i) => {
    const row: Record<string, unknown> = { period: p };
    series.forEach((s, si) => {
      const v = arr(s.values)[i];
      row[`s${si}`] = firstIncomplete === -1 || i < firstIncomplete ? v : null;
      row[`s${si}x`] = firstIncomplete !== -1 && i >= firstIncomplete - 1 ? v : null;
    });
    return row;
  });
  const axisFor = (si: number) => (dual && si === 1 ? "right" : "left");
  const domainFor = (unit: string): [number, number | "auto"] => (isRate(unit) ? [0, 100] : [0, "auto"]);
  return (
    <div className={`${frame} p-4`} data-component="trend_line">
      <Title d={d} />
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 4, right: dual ? 4 : 12, bottom: 0, left: -8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis dataKey="period" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={12} />
            <YAxis yAxisId="left" tick={AXIS} tickLine={false} axisLine={false} width={48} domain={domainFor(str(series[0]?.unit))}
              tickFormatter={(v: number) => formatValue(v, str(series[0]?.unit))} />
            {dual && (
              <YAxis yAxisId="right" orientation="right" tick={AXIS} tickLine={false} axisLine={false} width={44} domain={domainFor(str(series[1].unit))}
                tickFormatter={(v: number) => formatValue(v, str(series[1].unit))} />
            )}
            <Tooltip formatter={(v: number, key: string) => {
              const si = Number(String(key).replace(/\D/g, ""));
              return [formatValue(v, str(series[si]?.unit)), str(series[si]?.label)];
            }} />
            {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} payload={series.map((s, si) => ({ value: str(s.label), type: "line", color: COLOURS[si] }))} />}
            {series.flatMap((s, si) => [
              <Line key={`s${si}`} yAxisId={axisFor(si)} dataKey={`s${si}`} stroke={COLOURS[si]} strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />,
              <Line key={`s${si}x`} yAxisId={axisFor(si)} dataKey={`s${si}x`} stroke={COLOURS[si]} strokeWidth={2} strokeDasharray="4 4" dot={false} legendType="none" isAnimationActive={false} />,
            ])}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {firstIncomplete !== -1 && <p className="mt-1 text-[11px] text-muted-foreground">Dashed: period not yet complete.</p>}
      <Footer d={d} />
    </div>
  );
}

// ---------- K6 bar comparison ----------
export function BarComparison({ d }: { d: Data }) {
  const items = arr(d.items).map(str);
  const values = arr(d.values).map(Number);
  const unit = str(d.unit);
  const ref = d.reference ? obj(d.reference) : null;
  const rows = items.map((item, i) => ({ item, value: values[i] }));
  return (
    <div className={`${frame} p-4`} data-component="bar_comparison">
      <Title d={d} />
      <div className="w-full" style={{ height: Math.max(140, rows.length * 34 + (ref ? 46 : 30)) }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: ref ? 20 : 4, right: 40, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
            <XAxis type="number" domain={[0, isRate(unit) ? 100 : "auto"]} tick={AXIS} tickLine={false} axisLine={false}
              tickFormatter={(v: number) => formatValue(v, unit)} />
            <YAxis type="category" dataKey="item" tick={AXIS} tickLine={false} axisLine={false} width={96} />
            <Tooltip formatter={(v: number) => formatValue(v, unit)} />
            <Bar dataKey="value" fill={COLOURS[0]} radius={[0, 4, 4, 0]} isAnimationActive={false}
              label={{ position: "right", fontSize: 11, formatter: (v: number) => formatValue(v, unit) }} />
            {ref && (
              <ReferenceLine x={Number(ref.value)} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4"
                label={{ value: `${str(ref.label)} ${formatValue(Number(ref.value), unit)}`, position: "top", fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <Footer d={d} />
    </div>
  );
}

// ---------- K7 composition donut ----------
export function CompositionDonut({ d }: { d: Data }) {
  const cats = arr(d.categories).map(str);
  const shares = arr(d.shares).map(Number);
  const rows = cats.map((name, i) => ({ name, value: shares[i] }));
  return (
    <div className={`${frame} p-4`} data-component="composition_donut">
      <Title d={d} />
      <div className="flex items-center gap-4">
        <div className="h-32 w-32 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={rows} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="100%" stroke="none" isAnimationActive={false}>
                {rows.map((_, i) => <Cell key={i} fill={COLOURS[i % COLOURS.length]} />)}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="!ml-0 min-w-0 list-none space-y-1 !pl-0 text-xs">
          {rows.map((r, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: COLOURS[i % COLOURS.length] }} />
              <span className="truncate">{r.name}</span>
              <span className="ml-auto pl-2 tabular-nums text-muted-foreground">{formatValue(r.value, "pct")}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Based on {formatValue(Number(d.base_count), "count")} properties.</p>
      <Footer d={d} />
    </div>
  );
}

// ---------- K8 yield calculator ----------
/** REID method (manual 4.9): revenue = ADR x 365 x occupancy; gross = revenue / price; net = gross x (1 - opex). */
export function yieldFigures(price: number, adr: number, occupancy: number, opexPct: number) {
  const revenue = adr * 365 * (occupancy / 100);
  const gross = price > 0 ? (revenue / price) * 100 : 0;
  const net = gross * (1 - opexPct / 100);
  return { revenue, gross, net, payback: net > 0 ? 100 / net : null };
}

export function YieldCalculator({ d }: { d: Data }) {
  const [inputs, setInputs] = useState({
    price: Number(d.price), adr: Number(d.adr), occupancy: Number(d.occupancy),
    opex: typeof d.opex_pct === "number" ? d.opex_pct : 50,
  });
  const lease = typeof d.lease_years === "number" ? d.lease_years : null;
  const f = useMemo(() => yieldFigures(inputs.price, inputs.adr, inputs.occupancy, inputs.opex), [inputs]);
  const field = (key: keyof typeof inputs, label: string, step: number) => (
    <label className="block text-xs">
      <span className="text-muted-foreground">{label}</span>
      <input
        type="number" inputMode="decimal" step={step} min={0} value={Number.isFinite(inputs[key]) ? inputs[key] : ""}
        onChange={(e) => setInputs((s) => ({ ...s, [key]: e.target.value === "" ? NaN : Number(e.target.value) }))}
        className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm tabular-nums"
      />
    </label>
  );
  const ok = [inputs.price, inputs.adr, inputs.occupancy, inputs.opex].every((v) => Number.isFinite(v) && v >= 0) && inputs.price > 0;
  return (
    <div className={`${frame} p-4`} data-component="yield_calculator">
      <div className="mb-3 text-sm font-medium">{str(d.title) || "Yield estimate"}</div>
      <div className="grid grid-cols-2 gap-3">
        {field("price", "Price (USD)", 1000)}
        {field("adr", "ADR (USD)", 1)}
        {field("occupancy", "Occupancy (%)", 0.5)}
        {field("opex", "Operating costs (%)", 1)}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 tabular-nums">
        <div className="rounded-lg bg-muted/40 p-3">
          <div className="text-xs text-muted-foreground">Estimated gross yield</div>
          <div className="mt-1 text-xl font-semibold" data-testid="gross-yield">{ok ? formatValue(f.gross, "pct") : "n/a"}</div>
        </div>
        <div className="rounded-lg bg-muted/40 p-3">
          <div className="text-xs text-muted-foreground">Estimated net yield</div>
          <div className="mt-1 text-xl font-semibold" data-testid="net-yield">{ok ? formatValue(f.net, "pct") : "n/a"}</div>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Annual revenue = ADR x 365 x occupancy. Gross yield = revenue / price. Net yield = gross x (100% - operating costs).
        {typeof d.opex_pct !== "number" && " Operating costs default to 50%, REID's standard market assumption, not data-derived."}
      </p>
      {ok && f.payback !== null && lease !== null && (
        <p className="mt-2 text-xs text-muted-foreground" data-testid="lease-note">
          At this net yield the price is recovered in about {formatValue(f.payback, "")} years, against {formatValue(lease, "")} years left on the lease.
        </p>
      )}
      <Footer d={{ ...d, source: d.source ?? "derived" }} fallback="derived" />
    </div>
  );
}

// ---------- K10 stat card ----------
export function StatCard({ d }: { d: Data }) {
  const change = formatChange(d.change, d.change_unit);
  return (
    <div className={`${frame} p-4`} data-component="stat_card">
      <div className="text-xs text-muted-foreground">{str(d.label)}</div>
      <div className="mt-1 text-3xl font-semibold tabular-nums">{formatValue(Number(d.figure), str(d.unit))}</div>
      {change && (
        <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
          <DirectionIcon direction={change.direction} />
          <span>{change.text}</span>
        </div>
      )}
      <Footer d={d} />
    </div>
  );
}

// ---------- K12 property record card ----------
export function PropertyRecordCard({ d }: { d: Data }) {
  const records = arr(d.records).map(obj).slice(0, 5); // never more than 5 (manual 4.3, check D4)
  const detail = (r: Data) => [
    typeof r.bedrooms === "number" ? `${r.bedrooms} bed` : null,
    typeof r.build_size_sqm === "number" ? `${formatValue(r.build_size_sqm, "count")} sqm` : null,
    r.tenure === "leasehold" ? (typeof r.lease_years === "number" ? `Leasehold, ${r.lease_years} years` : "Leasehold") : r.tenure === "freehold" ? "Freehold" : null,
  ].filter(Boolean).join(" · ");
  return (
    <div className={`${frame} p-4`} data-component="property_record_card">
      <Title d={d} />
      <ul className="!ml-0 list-none divide-y divide-border/60 !pl-0">
        {records.map((r, i) => (
          <li key={i} className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{str(r.micro_location)}</div>
              <div className="text-xs text-muted-foreground">{detail(r)}</div>
            </div>
            <div className="shrink-0 text-sm font-semibold tabular-nums">{formatValue(Number(r.price), "USD")}</div>
          </li>
        ))}
      </ul>
      <Footer d={d} />
    </div>
  );
}
