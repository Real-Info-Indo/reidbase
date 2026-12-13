// Managed in code. Do not edit through Lovable.
//
// Fixture replies for the dev-only component gallery and the renderer tests. Figures are
// samples for layout only, not market data (brief Section 7).

const block = (o: unknown) => "```reid-visual\n" + JSON.stringify(o) + "\n```";
const WINDOW = "12 months to September 2026";

export interface Fixture {
  id: string;
  title: string;
  /** What should happen, for the reviewer. */
  expect: string;
  tier: string;
  streaming?: boolean;
  content: string;
}

const strip = {
  type: "metric_strip", geography: "Bali-wide", window: WINDOW,
  items: [
    { label: "Market ADR", value: 151, unit: "USD", change: -24, change_unit: "pct" },
    { label: "Occupancy", value: 52.4, unit: "pct", change: 2.8, change_unit: "pp" },
    { label: "Median leasehold", value: 300000, unit: "USD", change: 0, change_unit: "flat" },
    { label: "Active listings", value: 4210, unit: "count", change: 6, change_unit: "pct" },
  ],
};
const chips = {
  type: "follow_up_chips",
  chips: [
    { label: "ADR by region", prompt: "Break down ADR by region for the same period." },
    { label: "Compare with last year", prompt: "How does this compare with the 12 months before?" },
    { label: "Occupancy by bedroom count", prompt: "Show occupancy by bedroom count, Bali-wide." },
  ],
};

export const FIXTURES: Fixture[] = [
  {
    id: "market-read",
    title: "Market read: metric strip and chips",
    expect: "Four figures in two columns. Arrows show direction only, in one colour. Zero change reads \"flat\". Three chips.",
    tier: "reid_base",
    content: [
      "Here is how Bali's rental market looks right now.",
      "Occupancy is edging up while nightly rates have come down, so more nights are booked at lower prices.",
      block(strip),
      "Interpretation: lower rates appear to be filling more nights, which suggests demand responds to price.",
      "Would you like to see how this splits by region?",
      block(chips),
    ].join("\n\n"),
  },
  {
    id: "estimate",
    title: "Estimate: range band and method note",
    expect: "Range with both ends labelled and the assumption on the same screen. Method note collapsed until tapped.",
    tier: "reid_base",
    content: [
      "Here is a rough return range for a $280k leasehold villa.",
      "On current Bali-wide figures, gross yield would sit between about 8% and 11% before costs.",
      block({ type: "range_band", title: "Estimated gross yield", low: 8, high: 11, labels: ["Lower occupancy", "Higher occupancy"], scale: "pct", assumption: "Assumes Bali-wide ADR and occupancy for the 12 months to September 2026, before operating costs.", geography: "Bali-wide", window: WINDOW }),
      block({ type: "method_note", formula: ["Gross yield = ADR x occupancy x 365 / price"], assumptions: ["ADR $151", "Occupancy 45% to 60%"], exclusions: ["Operating costs", "Lease renewal costs"] }),
      "REID provides market intelligence, not financial advice.",
      "Would you like a net figure with typical operating costs?",
    ].join("\n\n"),
  },
  {
    id: "location",
    title: "Location card",
    expect: "Name and region from config. Classification is hidden while it is unconfirmed.",
    tier: "reid_base_pro",
    content: [
      "Here is the picture for Pererenan.",
      block({ type: "location_card", neighbourhood: "Pererenan" }),
      "Pererenan has seen steady new supply over the past year.",
      "Would you like rental figures for Pererenan?",
    ].join("\n\n"),
  },
  {
    id: "plan-chip-free",
    title: "Plan chip for Member (free)",
    expect: "Plain copy naming REID Base Member and a View plans button. Regional figures only.",
    tier: "free",
    content: [
      "Here is what I can share on Canggu.",
      block({ type: "plan_chip", data_type: "occupancy", location: "Canggu" }),
      "North Badung, the region Canggu sits in, averaged 55% occupancy over the 12 months to September 2026.",
      "Would you like the North Badung figures in more detail?",
    ].join("\n\n"),
  },
  {
    id: "plan-chip-member",
    title: "Plan chip for REID Base Member",
    expect: "Names REID Base Team as the plan that unlocks it.",
    tier: "reid_base",
    content: ["Bedroom-level detail is on the next plan.", block({ type: "plan_chip", data_type: "bedroom breakdown", location: "Uluwatu" })].join("\n\n"),
  },
  {
    id: "streaming",
    title: "Block still streaming",
    expect: "Placeholder where the unfinished block is; the prose above shows.",
    tier: "reid_base",
    streaming: true,
    content: "Here is how Bali's rental market looks right now.\n\n```reid-visual\n{\"type\":\"metric_strip\",\"geography\":\"Bali-wide\",\"items\":[{\"label\":\"Market",
  },
  {
    id: "low-confidence",
    title: "Thin sample",
    expect: "Low-confidence marker beside the source line.",
    tier: "enterprise",
    content: ["Few listings match, so treat these as indicative.", block({ ...strip, geography: "Kedungu", items: strip.items.slice(0, 2), low_confidence: true })].join("\n\n"),
  },
  {
    id: "comparison",
    title: "Comparison: table and location cards",
    expect: "Units in the headers. A user input is marked u, with the key underneath. Scrolls sideways if needed, never squashes.",
    tier: "reid_base",
    content: [
      "Here is how the two regions compare on rental.",
      "North Badung earns more per night, while South Badung fills slightly more nights.",
      block({ type: "comparison_table", geography: "North and South Badung", window: WINDOW,
        columns: [{ label: "Region" }, { label: "ADR", unit: "USD" }, { label: "Occupancy", unit: "pct" }, { label: "Listings", unit: "count" }],
        rows: [
          { item: "North Badung", values: [162, 55.1, 1840] },
          { item: "South Badung", values: [148, 57.3, 1210] },
          { item: "Your villa", values: [175, 61, null], sources: ["user", "user", "REID"] },
        ] }),
      "Would you like the same view for Gianyar?",
    ].join("\n\n"),
  },
  {
    id: "trend",
    title: "Trend line: ADR with occupancy, latest month incomplete",
    expect: "Two axes (ADR from $0, occupancy 0 to 100%). Last period dashed, with the note underneath. Title says what the data shows.",
    tier: "reid_base",
    content: [
      "Here is how rates and occupancy have moved over the past six months.",
      block({ type: "trend_line", title: "Occupancy rose while ADR fell", geography: "Bali-wide", window: "April to September 2026",
        periods: ["Apr", "May", "Jun", "Jul", "Aug", "Sep"],
        series: [{ label: "ADR", unit: "USD", values: [171, 166, 160, 158, 153, 151] }, { label: "Occupancy", unit: "pct", values: [47, 49, 52, 55, 56, 53] }],
        incomplete: [false, false, false, false, false, true] }),
      "Would you like this split by region?",
    ].join("\n\n"),
  },
  {
    id: "bars",
    title: "Bar comparison with a Bali-wide reference",
    expect: "Horizontal bars from zero, values at the bar ends, a dashed Bali-wide line.",
    tier: "reid_base",
    content: [
      "Here is ADR across Bali's regions.",
      block({ type: "bar_comparison", title: "North Badung leads on nightly rate", geography: "Bali regions", window: WINDOW,
        items: ["North Badung", "South Badung", "Gianyar", "Tabanan", "Denpasar"], values: [162, 148, 139, 121, 96], unit: "USD",
        reference: { label: "Bali-wide", value: 151 } }),
      "Would you like occupancy on the same basis?",
    ].join("\n\n"),
  },
  {
    id: "donut",
    title: "Composition donut",
    expect: "Five or fewer slices, shares listed beside it, base count underneath.",
    tier: "reid_base",
    content: [
      "Here is the mix of listings by bedroom count.",
      block({ type: "composition_donut", title: "Two-bedroom villas are the largest group", geography: "Bali-wide", window: WINDOW,
        categories: ["1 bedroom", "2 bedrooms", "3 bedrooms", "4 or more"], shares: [21, 38, 27, 14], base_count: 4210 }),
    ].join("\n\n"),
  },
  {
    id: "calculator",
    title: "Yield calculator",
    expect: "Inputs can be changed and the yields update. Method and the 50% operating cost assumption on the same screen. Lease note.",
    tier: "reid_base",
    content: [
      "Here is an estimate for the villa you described.",
      block({ type: "yield_calculator", price: 280000, adr: 151, occupancy: 52.4, lease_years: 25, geography: "Bali-wide", window: WINDOW }),
      "REID provides market intelligence, not financial advice.",
    ].join("\n\n"),
  },
  {
    id: "stat",
    title: "Stat card (Marketing Assistant)",
    expect: "One large figure, change by arrow, source line.",
    tier: "enterprise",
    content: [
      "Here is a LinkedIn draft built on one figure.",
      block({ type: "stat_card", label: "Bali-wide occupancy", figure: 52.4, unit: "pct", change: 2.8, change_unit: "pp", geography: "Bali-wide", window: WINDOW }),
    ].join("\n\n"),
  },
  {
    id: "records",
    title: "Property record card (Sales Assistant)",
    expect: "At most five records; the sixth is not shown. Bedrooms, size, tenure and lease on one line.",
    tier: "enterprise",
    content: [
      "Here are comparable listings near your property.",
      block({ type: "property_record_card", title: "Comparable listings", geography: "Pererenan", window: WINDOW,
        records: [
          { micro_location: "Pererenan, beach side", bedrooms: 3, build_size_sqm: 240, tenure: "leasehold", lease_years: 25, price: 420000 },
          { micro_location: "Pererenan, rice field view", bedrooms: 2, build_size_sqm: 160, tenure: "leasehold", lease_years: 28, price: 295000 },
          { micro_location: "Pererenan, central", bedrooms: 4, build_size_sqm: 380, tenure: "freehold", price: 1150000 },
          { micro_location: "Pererenan, north", bedrooms: 3, build_size_sqm: 220, tenure: "leasehold", lease_years: 22, price: 360000 },
          { micro_location: "Pererenan, Seseh side", bedrooms: 2, build_size_sqm: 150, tenure: "leasehold", lease_years: 30, price: 310000 },
          { micro_location: "Sixth record", bedrooms: 1, build_size_sqm: 80, tenure: "leasehold", lease_years: 20, price: 150000 },
        ] }),
    ].join("\n\n"),
  },
  {
    id: "failures-2",
    title: "Failure cases for the new components: all dropped",
    expect: "Only the prose shows. Dropped: 3-period trend, two unrelated series on two axes, 2-item bar, donut not summing to 100, table with 1 row, yield in a stat card, calculator with no price.",
    tier: "enterprise",
    content: [
      "Every block below should be dropped.",
      block({ type: "trend_line", title: "t", geography: "Bali-wide", window: WINDOW, periods: ["Jul", "Aug", "Sep"], series: [{ label: "ADR", unit: "USD", values: [1, 2, 3] }] }),
      block({ type: "trend_line", title: "t", geography: "Bali-wide", window: WINDOW, periods: ["Jun", "Jul", "Aug", "Sep"], series: [{ label: "Listings", unit: "count", values: [1, 2, 3, 4] }, { label: "Median price", unit: "USD", values: [1, 2, 3, 4] }] }),
      block({ type: "bar_comparison", title: "t", geography: "Bali-wide", window: WINDOW, items: ["A", "B"], values: [1, 2], unit: "USD" }),
      block({ type: "composition_donut", title: "t", geography: "Bali-wide", window: WINDOW, categories: ["A", "B"], shares: [40, 40], base_count: 10 }),
      block({ type: "comparison_table", geography: "Bali-wide", window: WINDOW, columns: [{ label: "Region" }, { label: "ADR", unit: "USD" }, { label: "Occ", unit: "pct" }], rows: [{ item: "A", values: [1, 2] }] }),
      block({ type: "stat_card", label: "Gross yield", figure: 9.6, unit: "pct", geography: "Bali-wide", window: WINDOW }),
      block({ type: "yield_calculator", adr: 151, occupancy: 52 }),
      "The reply still reads as a complete answer without them.",
    ].join("\n\n"),
  },
  {
    id: "failures",
    title: "Failure cases: all dropped, prose stands",
    expect: "Only the prose shows. Dropped: broken JSON, unknown type, missing window, occupancy change in percent, made-up neighbourhood, plan chip on Enterprise, yield in a metric strip.",
    tier: "enterprise",
    content: [
      "Every block below should be dropped.",
      "```reid-visual\n{\"type\":\"metric_strip\",\n```",
      block({ type: "map", geography: "Bali-wide", window: WINDOW }),
      block({ ...strip, window: undefined }),
      block({ ...strip, items: [{ label: "Occupancy", value: 52, unit: "pct", change: 3, change_unit: "pct" }, strip.items[0]] }),
      block({ type: "location_card", neighbourhood: "Atlantis Heights" }),
      block({ type: "plan_chip", data_type: "occupancy", location: "Canggu" }),
      block({ ...strip, items: [{ label: "Gross yield", value: 9.6, unit: "pct" }, strip.items[1]] }),
      "The reply still reads as a complete answer without them.",
    ].join("\n\n"),
  },
  {
    id: "limits",
    title: "Limits: two components, chips trimmed",
    expect: "Two components only (third dropped). Chips: generic one-word chip removed, at most three.",
    tier: "reid_base",
    content: [
      "Here is the overview.",
      block(strip),
      block({ type: "location_card", neighbourhood: "Sanur" }),
      block({ type: "location_card", neighbourhood: "Ubud" }),
      block({ type: "follow_up_chips", chips: [{ label: "More", prompt: "Tell me more" }, ...chips.chips, { label: "Supply trend this year", prompt: "How has supply moved this year?" }] }),
    ].join("\n\n"),
  },
  {
    id: "legacy",
    title: "Reply without components (today's replies)",
    expect: "Renders exactly as the live app does today.",
    tier: "reid_base",
    content: "## Market overview\n\nOccupancy averaged **52.4%** over the 12 months to September 2026.\n\n- ADR: $151\n- Median leasehold: $300k\n\nWould you like the regional split?",
  },
];
