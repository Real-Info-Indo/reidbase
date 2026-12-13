// reid-visual renderer (brief Phase 4): parsing, validation, the six priority components and
// the fixture replies the gallery shows. Behaviour only; figures are samples.
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AssistantMarkdown } from "@/components/AssistantMarkdown";
import { splitReply, stripVisualBlocks } from "@/components/reid-visual/parse";
import { formatChange, formatValue, sourceLine } from "@/components/reid-visual/format";
import { planChipCopy } from "@/components/reid-visual/ReidVisual";
import { yieldFigures } from "@/components/reid-visual/DataComponents";
import { FIXTURES } from "@/components/reid-visual/fixtures";

// jsdom has no ResizeObserver; the chart library's responsive container needs one.
if (!("ResizeObserver" in globalThis)) {
  (globalThis as Record<string, unknown>).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
}

const fx = (id: string) => FIXTURES.find((f) => f.id === id)!;
const renderFixture = (id: string, over: { tier?: string; onFollowUp?: (p: string) => void } = {}) => {
  const f = fx(id);
  return render(<AssistantMarkdown content={f.content} tier={over.tier ?? f.tier} streaming={f.streaming} onFollowUp={over.onFollowUp ?? (() => {})} />);
};
const components = (c: HTMLElement) => [...c.querySelectorAll("[data-component]")].map((e) => e.getAttribute("data-component"));

describe("format", () => {
  it("formats values by unit", () => {
    expect(formatValue(151, "USD")).toBe("$151");
    expect(formatValue(300000, "USD")).toBe("$300k");
    expect(formatValue(1250000, "USD")).toBe("$1.25m");
    expect(formatValue(52.4, "pct")).toBe("52.4%");
    expect(formatValue(4210, "count")).toBe("4,210");
  });
  it("formats change with the metric's unit, and zero as flat", () => {
    expect(formatChange(2.8, "pp")).toEqual({ text: "+2.8 pp", direction: "up" });
    expect(formatChange(-24, "pct")).toEqual({ text: "-24%", direction: "down" });
    expect(formatChange(0, "pct")).toEqual({ text: "flat", direction: "flat" });
    expect(formatChange(undefined, undefined)).toBeNull();
  });
  it("writes the source line from the component's own fields", () => {
    expect(sourceLine({ geography: "Bali-wide", window: "12 months to September 2026" })).toBe("Source: REID, Bali-wide, 12 months to September 2026");
    expect(sourceLine({ source: "user" })).toBe("Your inputs");
    expect(sourceLine({}, "derived")).toBe("Derived from REID data");
  });
});

describe("splitReply", () => {
  it("keeps prose around a valid component", () => {
    const segs = splitReply(fx("market-read").content, "reid_base");
    expect(segs.map((s) => s.kind)).toEqual(["prose", "component", "prose", "component"]);
  });
  it("drops every failure case and keeps the prose", () => {
    const segs = splitReply(fx("failures").content, "enterprise");
    expect(segs.every((s) => s.kind === "prose")).toBe(true);
    expect(segs.map((s) => (s.kind === "prose" ? s.text : "")).join("")).not.toContain("reid-visual");
  });
  it("shows a placeholder for an unfinished block only while streaming", () => {
    expect(splitReply(fx("streaming").content, "reid_base", true).at(-1)).toEqual({ kind: "pending" });
    expect(splitReply(fx("streaming").content, "reid_base", false).some((s) => s.kind === "pending")).toBe(false);
  });
  it("treats the legacy 'member' tier as free", () => {
    expect(splitReply(fx("plan-chip-free").content, "member").some((s) => s.kind === "component")).toBe(true);
  });
  it("strips components for copy, share and PDF", () => {
    const text = stripVisualBlocks(fx("market-read").content);
    expect(text).not.toContain("reid-visual");
    expect(text).toContain("Would you like to see how this splits by region?");
  });
});

describe("components", () => {
  it("K1 metric strip: values, units, direction and source", () => {
    const { container } = renderFixture("market-read");
    const strip = container.querySelector('[data-component="metric_strip"]')!;
    expect(strip.textContent).toContain("$151");
    expect(strip.textContent).toContain("-24%");
    expect(strip.textContent).toContain("+2.8 pp");
    expect(strip.textContent).toContain("flat");
    expect(strip.textContent).toContain("Source: REID, Bali-wide, 12 months to September 2026");
    expect(strip.querySelector(".grid-cols-2")).not.toBeNull();
  });
  it("K3 location card: region from config; unconfirmed classification hidden", () => {
    const { container } = renderFixture("location");
    const card = container.querySelector('[data-component="location_card"]')!;
    expect(card.textContent).toContain("Pererenan");
    expect(card.textContent).toMatch(/Region: /);
    expect(card.textContent).not.toMatch(/Key Market|Emerging/);
  });
  it("K3 location card shows a confirmed Emerging Market label", () => {
    const { container } = render(<AssistantMarkdown content={"```reid-visual\n" + JSON.stringify({ type: "location_card", neighbourhood: "Balangan" }) + "\n```"} tier="reid_base" />);
    expect(container.querySelector('[data-component="location_card"]')!.textContent).toContain("Emerging Market");
  });
  it("K4 range band and K9 method note, collapsed by default", () => {
    const { container } = renderFixture("estimate");
    expect(container.querySelector('[data-component="range_band"]')!.textContent).toContain("8%");
    const note = container.querySelector('[data-component="method_note"]') as HTMLDetailsElement;
    expect(note.open).toBe(false);
  });
  it("K11 chips send their prompt, and are hidden without a handler", () => {
    const onFollowUp = vi.fn();
    renderFixture("market-read", { onFollowUp });
    fireEvent.click(screen.getByText("ADR by region"));
    expect(onFollowUp).toHaveBeenCalledWith("Break down ADR by region for the same period.");
    const { container } = render(<AssistantMarkdown content={fx("market-read").content} tier="reid_base" />);
    expect(components(container)).not.toContain("follow_up_chips");
  });
  it("K13 plan chip names the next plan from config, never shown on Enterprise", () => {
    expect(planChipCopy({ data_type: "occupancy", location: "Canggu" }, "free")?.text).toBe("Occupancy for Canggu is available on REID Base Member.");
    expect(planChipCopy({ data_type: "bedroom breakdown", location: "Uluwatu" }, "reid_base")?.text).toContain("REID Base Team");
    expect(planChipCopy({ data_type: "occupancy" }, "enterprise")).toBeNull();
    const { container } = renderFixture("plan-chip-free", { tier: "enterprise" });
    expect(components(container)).not.toContain("plan_chip");
  });
  it("marks thin samples", () => {
    renderFixture("low-confidence");
    expect(screen.getByTestId("low-confidence")).toBeTruthy();
  });
  it("limits to two components and trims chips", () => {
    const { container } = renderFixture("limits");
    expect(components(container)).toEqual(["metric_strip", "location_card", "follow_up_chips"]);
    expect(screen.queryByText("More")).toBeNull();
    expect(container.querySelectorAll('[data-component="follow_up_chips"] button')).toHaveLength(3);
  });
  it("renders replies without components as before", () => {
    const { container } = renderFixture("legacy");
    expect(components(container)).toEqual([]);
    expect(container.querySelector("h2")?.textContent).toBe("Market overview");
  });
});

describe("priority 2 components", () => {
  it("each fixture renders its component", () => {
    const want: Record<string, string[]> = {
      comparison: ["comparison_table"], trend: ["trend_line"], bars: ["bar_comparison"], donut: ["composition_donut"],
      calculator: ["yield_calculator"], stat: ["stat_card"], records: ["property_record_card"],
    };
    for (const [id, types] of Object.entries(want)) {
      const { container, unmount } = renderFixture(id);
      expect(components(container), id).toEqual(types);
      unmount();
    }
  });
  it("drops every priority 2 failure case and keeps the prose", () => {
    const segs = splitReply(fx("failures-2").content, "enterprise");
    expect(segs.every((s) => s.kind === "prose")).toBe(true);
  });
  it("K2 marks user cells, shows n/a and puts units in headers", () => {
    const { container } = renderFixture("comparison");
    const t = container.querySelector('[data-component="comparison_table"]')!;
    expect(t.textContent).toContain("ADR (USD)");
    expect(t.textContent).toContain("n/a");
    expect(t.textContent).toContain("u: your inputs");
  });
  it("K5 notes an incomplete period", () => {
    const { container } = renderFixture("trend");
    expect(container.textContent).toContain("Dashed: period not yet complete.");
  });
  it("K7 shows shares and the base count", () => {
    const { container } = renderFixture("donut");
    expect(container.textContent).toContain("38%");
    expect(container.textContent).toContain("Based on 4,210 properties.");
  });
  it("K8 uses the REID method with 50% operating costs by default, and recalculates", () => {
    expect(yieldFigures(280000, 151, 52.4, 50).gross).toBeCloseTo(10.31, 2);
    renderFixture("calculator");
    expect(screen.getByTestId("gross-yield").textContent).toBe("10.3%");
    expect(screen.getByTestId("net-yield").textContent).toBe("5.2%");
    expect(screen.getByText(/default to 50%/)).toBeTruthy();
    expect(screen.getByTestId("lease-note").textContent).toContain("25 years left on the lease");
    fireEvent.change(screen.getByLabelText("Occupancy (%)"), { target: { value: "60" } });
    expect(screen.getByTestId("gross-yield").textContent).toBe("11.8%");
  });
  it("K10 stat card shows the figure, change and source", () => {
    const { container } = renderFixture("stat");
    expect(container.textContent).toContain("52.4%");
    expect(container.textContent).toContain("+2.8 pp");
    expect(container.textContent).toContain("Source: REID, Bali-wide");
  });
  it("K12 never shows more than five records", () => {
    const { container } = renderFixture("records");
    expect(container.querySelectorAll('[data-component="property_record_card"] li')).toHaveLength(5);
    expect(container.textContent).not.toContain("Sixth record");
    expect(container.textContent).toContain("3 bed · 240 sqm · Leasehold, 25 years");
  });
});
