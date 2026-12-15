import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { assemblePrompt, type Mode, type TierId } from "../../supabase/functions/_shared/reid-v4/assemble.ts";

const ROOT = path.resolve(__dirname, "../..");
const MODES: Mode[] = ["data-analyst", "sales-assistant", "marketing-assistant", "portfolio-analyst"];
const TIERS: TierId[] = ["free", "reid_base", "reid_base_pro", "enterprise"];

describe("v4 prompt files stay in step with their sources", () => {
  it("prompts/ matches manual v4.0 plus recorded deviations", () => {
    expect(() => execFileSync("node", ["scripts/reid/extract-prompts.mjs", "--check"], { cwd: ROOT, stdio: "pipe" })).not.toThrow();
  });
  it("prompts.generated.ts is rebuilt", () => {
    expect(() => execFileSync("node", ["scripts/reid/build-prompts.mjs", "--check"], { cwd: ROOT, stdio: "pipe" })).not.toThrow();
  });
});

describe("assembly order", () => {
  it("Data Analyst: master, anchors, plan, mode, self-review, components, entry prompts", () => {
    expect(assemblePrompt({ mode: "data-analyst", tier: "free" }).sections).toEqual([
      "master", "anchors", "user-plan", "mode", "self-review", "components", "entry-prompts",
    ]);
  });
  it.each(MODES.filter((m) => m !== "data-analyst"))("%s has no entry prompt blocks", (mode) => {
    const p = assemblePrompt({ mode, tier: "enterprise" });
    expect(p.sections).not.toContain("entry-prompts");
    expect(p.text).not.toContain("ENTRY PROMPT:");
  });
  it("master is loaded before the mode prompt (change log C1)", () => {
    for (const mode of MODES) {
      const t = assemblePrompt({ mode, tier: "enterprise" }).text;
      expect(t.startsWith("You are REID, a Bali property market intelligence platform.")).toBe(true);
      expect(t.indexOf("CORE RULES")).toBeLessThan(t.indexOf("MODE: "));
      expect(t.indexOf("MODE: ")).toBeLessThan(t.indexOf("SELF-REVIEW"));
    }
  });
  it("few-shot heading is left out while the examples are empty", () => {
    for (const mode of MODES) expect(assemblePrompt({ mode, tier: "enterprise" }).text).not.toContain("FEW-SHOT EXAMPLES");
  });
  it("no unfilled manual placeholders", () => {
    for (const mode of MODES) expect(assemblePrompt({ mode, tier: "enterprise" }).text).not.toMatch(/^\[(SELF-REVIEW|COMPONENT RULES|FEW-SHOT|Entry prompt)/m);
  });
});

describe("component rules", () => {
  it("defaults to the interim chart rules the current front end can render", () => {
    const t = assemblePrompt({ mode: "data-analyst", tier: "enterprise" }).text;
    expect(t).toContain("```chart");
    expect(t).not.toContain("reid-visual");
  });
  it("full component rules only when asked for", () => {
    const t = assemblePrompt({ mode: "data-analyst", tier: "enterprise", components: "full" }).text;
    expect(t).toContain("reid-visual");
  });
});

describe("Tom's decisions (11 December 2026)", () => {
  const all = MODES.flatMap((mode) => TIERS.flatMap((tier) =>
    (["interim", "full"] as const).map((components) => ({ mode, tier, components, text: assemblePrompt({ mode, tier, components }).text }))));

  it("never says Freemium except where it bans it", () => {
    for (const { text } of all) {
      const uses = text.match(/Freemium/g) ?? [];
      // The master bans the word once in its tier naming rule.
      expect(uses.length).toBe(1);
      expect(text).toContain(`"Pro" or "Freemium"`);
    }
  });
  it("no em dashes, emails, phone numbers or WhatsApp links", () => {
    for (const { text } of all) {
      expect(text).not.toMatch(/—/);
      expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
      expect(text).not.toMatch(/wa\.me|whatsapp\.com|realinfo\.id/i);
      expect(text).not.toMatch(/(?:\+62|\b0)[\s-]?8\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,5}/);
    }
  });
  it("occupancy is a simple average; ADR stays count-weighted", () => {
    const t = assemblePrompt({ mode: "data-analyst", tier: "enterprise" }).text;
    expect(t).toContain("Occupancy is a simple average of the monthly occupancy rows. Never weight occupancy by COUNT.");
    expect(t).not.toContain("Weighted occupancy");
    expect(t).toContain("Weighted ADR = sum of (RATE_USD x COUNT) / sum of COUNT");
  });
  it("Sales Assistant is open to Team and Enterprise", () => {
    expect(assemblePrompt({ mode: "sales-assistant", tier: "reid_base_pro" }).text)
      .toContain("This mode is available to REID Base Team and REID Base Enterprise.");
  });
});

describe("anchors and plan line", () => {
  it("anchor figures carry their window and correct change units", () => {
    const t = assemblePrompt({ mode: "data-analyst", tier: "free" }).text;
    expect(t).toContain("12 months to September 2026");
    expect(t).toContain("Bali-wide average occupancy: 52.4%, up 2.8 percentage points year-on-year");
    expect(t).toContain("Bali-wide average daily rate: $151, down 24% year-on-year");
    expect(t).toContain("Bali-wide gross yield: 9.6%");
  });
  it.each([
    ["free", "The user is on Member (free)."],
    ["reid_base", "The user is on REID Base Member."],
    ["reid_base_pro", "The user is on REID Base Team."],
    ["enterprise", "The user is on REID Base Enterprise."],
  ] as const)("%s gets its plan name", (tier, line) => {
    expect(assemblePrompt({ mode: "data-analyst", tier }).text).toContain(line);
  });
  it("rejects unknown modes and tiers", () => {
    expect(() => assemblePrompt({ mode: "chat" as Mode, tier: "free" })).toThrow();
    expect(() => assemblePrompt({ mode: "data-analyst", tier: "pro" as TierId })).toThrow();
  });
});

describe("Tom's decisions on live rules (12 December 2026)", () => {
  const enterprise = (mode: Mode) => assemblePrompt({ mode, tier: "enterprise" }).text;

  it("R1: listing links are benchmarked, not refused, in every mode", () => {
    for (const mode of MODES) {
      const t = enterprise(mode);
      expect(t).toContain("Exception: when the user's message includes [WEBSITE CONTENT FROM LINKS]");
      expect(t).toContain("Treat it as a specific property benchmark. Do not refuse these requests.");
      expect(t).not.toContain("include \"REID provides market intelligence"); // DEV-15: no financial disclaimer
      // The exception sits right after the rule it qualifies.
      expect(t.indexOf("Exception: when the user's message includes")).toBeGreaterThan(t.indexOf("Do not open any other response with this line."));
    }
  });
  it("R2: the eight manual 3.4 data gaps are in every mode, without the RAG document note", () => {
    for (const mode of MODES) {
      const t = enterprise(mode);
      const block = t.slice(t.indexOf("KNOWN DATA GAPS"), t.indexOf("DATA QUESTIONS"));
      for (const gap of ["Land data", "Buyer demographics", "Area demographics", "Tourist spend habits", "Expat demographics", "Visitor stay data", "Management company performance", "Development pipeline"]) {
        expect(block).toContain(`- ${gap}: `);
      }
      expect(block).toContain("Do not use residential sale prices as a proxy.");
      expect(t).not.toContain("RAG document graphics");
    }
  });
  it("R3: PDF requests get a summary and the download button, never a claimed file", () => {
    for (const mode of MODES) {
      const t = enterprise(mode);
      expect(t).toContain("PDF AND CONVERSATION DOWNLOAD REQUESTS");
      expect(t).toContain('"If this captures what you need, use the download button on this response to save it as a PDF."');
      expect(t).toContain("Never claim to have generated or attached a PDF.");
    }
  });
  it("R4: mixed sales and rental answers lead with transactions; rental questions lead with rental", () => {
    const t = enterprise("data-analyst");
    const rule = t.match(/- When a query covers both sales and rental[^\n]*/)?.[0] ?? "";
    expect(rule.indexOf("transactions")).toBeGreaterThan(-1);
    expect(rule.indexOf("transactions")).toBeLessThan(rule.indexOf("rental performance"));
    expect(rule).toContain("If the user asked about rental, occupancy, ADR, revenue or yield, lead with that.");
  });
  it("R5: Data Analyst redirects out-of-scope work with v4.0 plan names", () => {
    const t = assemblePrompt({ mode: "data-analyst", tier: "free" }).text;
    expect(t).toContain("SCOPE\n\nThis mode answers market intelligence questions.");
    expect(t).toContain("Sales Assistant (deal positioning) is on REID Base Team and REID Base Enterprise");
    expect(t).not.toMatch(/see our pricing plans/i);
    for (const mode of MODES.filter((m) => m !== "data-analyst")) expect(enterprise(mode)).not.toContain("This mode answers market intelligence questions.");
  });
});
