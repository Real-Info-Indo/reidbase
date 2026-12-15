import { PROMPT_DATA } from "../../supabase/functions/_shared/reid-v4/prompts.generated.ts";
import { describe, expect, it } from "vitest";
import { band, planSample, rewriteLocationFilter, rowSample, sampleBlocks, smallestSample } from "../../supabase/functions/_shared/reid-v4/sample.ts";
import { namedNeighbourhoods } from "../../supabase/functions/_shared/reid-v4/checks/data.ts";

const salesSql = `SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price_usd) AS median_price_usd, COUNT(*) AS n
FROM reid_properties WHERE location ILIKE '%Nyanyi%' AND bedrooms = 3 -- trailing 12 months to Sep/26`;
const rentalSql = `SELECT r.type, ROUND(AVG(r.occupancy), 1) AS avg_occupancy, COUNT(*) AS n, SUM(r.count) AS total_properties, COUNT(DISTINCT r.date) AS months_covered
FROM reid_rentals r WHERE LOWER(r.location) = 'kaba kaba'
AND TO_DATE(r.date, 'Mon/YY') > (SELECT MAX(TO_DATE(date, 'Mon/YY')) FROM reid_rentals WHERE location ILIKE '%Kaba Kaba%') - INTERVAL '12 months'
GROUP BY r.type`;

describe("sample size per row", () => {
  it("uses n for sales and properties per month for rentals", () => {
    expect(rowSample({ n: 14 })).toBe(14);
    expect(rowSample({ n: 40, total_properties: 240, months_covered: 12 })).toBe(20);
    expect(rowSample({ total_properties: 9 })).toBe(9);
    expect(rowSample({ median_price_usd: 300000 })).toBeNull();
    expect(smallestSample([{ n: 40 }, { n: 12 }, { x: 1 }])).toBe(12);
  });
  it("bands on Tom's thresholds: below 10 drop, below 30 low", () => {
    expect(band(9)).toBe("drop");
    expect(band(10)).toBe("low");
    expect(band(29)).toBe("low");
    expect(band(30)).toBe("normal");
  });
});

describe("location filter rewrite", () => {
  it("rewrites ILIKE, LOWER() and aliased filters, including inside subqueries", () => {
    expect(rewriteLocationFilter(salesSql, "Nyanyi", (a) => `${a}region = 'Tabanan'`)).toContain("WHERE region = 'Tabanan' AND bedrooms = 3");
    const r = rewriteLocationFilter(rentalSql, "Kaba Kaba", (a) => `${a}region = 'Tabanan'`)!;
    expect(r).toContain("WHERE r.region = 'Tabanan'");
    expect(r).toContain("FROM reid_rentals WHERE region = 'Tabanan')");
    expect(r).not.toMatch(/kaba/i);
  });
  it("gives up rather than guess when the filter has a shape it does not know", () => {
    expect(rewriteLocationFilter("SELECT * FROM reid_properties WHERE location IN ('Nyanyi', 'Seseh')", "Nyanyi", () => "x")).toBeNull();
    expect(rewriteLocationFilter("SELECT COUNT(*) AS n FROM reid_properties", "Nyanyi", () => "x")).toBeNull();
  });
});

describe("planSample", () => {
  it("finds the one REID neighbourhood asked about", () => {
    expect(namedNeighbourhoods("How are rentals in Kaba-Kaba?")).toEqual([{ name: "Kaba Kaba", region: "Tabanan" }]);
    expect(namedNeighbourhoods("Canggu versus Uluwatu").map((l) => l.name).sort()).toEqual(["Canggu", "Uluwatu"]);
  });
  it("adds regional context below 30 records, and only for one named location", () => {
    const low = planSample("3-bed prices in Nyanyi?", [{ median_price_usd: 280000, n: 14 }], salesSql);
    expect(low).toMatchObject({ location: "Nyanyi", region: "Tabanan", sample: 14, band: "low" });
    expect(planSample("3-bed prices in Nyanyi?", [{ n: 45 }], salesSql)).toBeNull();
    expect(planSample("Nyanyi versus Seseh?", [{ n: 4 }], salesSql)).toBeNull();
    expect(planSample("What about Tabanan?", [{ n: 4 }], salesSql)).toBeNull();
    expect(planSample("3-bed prices in Nyanyi?", [{ median_price_usd: 280000 }], salesSql)).toBeNull();
  });
  it("withholds the location rows below 10 records", () => {
    const plan = planSample("3-bed prices in Nyanyi?", [{ median_price_usd: 280000, n: 6 }], salesSql)!;
    expect(plan.band).toBe("drop");
    const text = sampleBlocks(plan, [{ median_price_usd: 280000, n: 6 }], [{ median_price_usd: 310000, n: 85 }]);
    expect(text).toContain("Do not give Nyanyi figures");
    expect(text).not.toContain("280000");
    expect(text).toContain("310000");
  });
  it("queries a thin location with its neighbours, and labels the blend", () => {
    const plan = planSample("3-bed prices in Nyanyi?", [{ median_price_usd: 280000, n: 14 }], salesSql)!;
    expect(plan.group).toEqual(["Nyanyi", "Kedungu", "Kaba Kaba"]);
    expect(plan.groupSql).toContain("(location ILIKE '%Nyanyi%' OR location ILIKE '%Kedungu%' OR location ILIKE '%Kaba Kaba%')");
    const text = sampleBlocks(plan, [{ median_price_usd: 280000, n: 14 }], [{ median_price_usd: 310000, n: 85 }], [{ median_price_usd: 295000, n: 50 }]);
    expect(text).toContain("[REID VERIFIED DATA: Nyanyi, Kedungu and Kaba Kaba combined");
    expect(text).toContain("not a Nyanyi figure");
    expect(text.indexOf("295000")).toBeLessThan(text.indexOf("310000"));
    // Group query failed or returned nothing: region only, no combined label.
    expect(sampleBlocks(plan, [{ n: 14 }], [{ n: 85 }], [])).not.toContain("combined");
  });
  it("keeps every neighbour group inside one REID region and outside Other", () => {
    const regionOf = new Map<string, string>(PROMPT_DATA.locations.map((l) => [l.name, l.region]));
    for (const [loc, ns] of Object.entries(PROMPT_DATA.neighbours as Record<string, readonly string[]>)) {
      expect(regionOf.get(loc), loc).toBeTruthy();
      expect(regionOf.get(loc)).not.toMatch(/^(other|non bali)$/i);
      for (const n of ns) expect(regionOf.get(n), `${loc} > ${n}`).toBe(regionOf.get(loc));
    }
  });
  it("treats an empty result for one named location as zero records", () => {
    const plan = planSample("2-bed villa prices in Kuta?", [], salesSql.replace(/Nyanyi/g, "Kuta"))!;
    expect(plan).toMatchObject({ location: "Kuta", region: "Central Badung", sample: 0, band: "drop", group: ["Kuta", "Legian", "Seminyak"] });
    const text = sampleBlocks(plan, [], [{ median_price_usd: 245000, n: 120 }], [{ median_price_usd: 260000, n: 80 }]);
    expect(text).toContain("REID holds no Kuta records that match this query");
    expect(text).toContain("Kuta, Legian and Seminyak combined");
    expect(planSample("Prices in Kuta versus Seminyak?", [], salesSql)).toBeNull();
  });
  it("uses the region alone where a location has no listed neighbours", () => {
    expect(planSample("Prices in Balian?", [{ n: 3 }], salesSql.replace(/Nyanyi/g, "Balian"))!.group).toBeUndefined();
  });
  it("passes both blocks, labelled, for a low sample", () => {
    const plan = planSample("3-bed prices in Nyanyi?", [{ median_price_usd: 280000, n: 14 }], salesSql)!;
    const text = sampleBlocks(plan, [{ median_price_usd: 280000, n: 14 }], [{ median_price_usd: 310000, n: 85 }]);
    expect(text).toContain("[REID VERIFIED DATA: Nyanyi, 14 records");
    expect(text).toContain("[REID VERIFIED DATA: Tabanan region, regional context");
    expect(text).toContain("280000");
  });
});

describe("Other region coverage", () => {
  it("sends Other-region locations to the REID data team, with no figures", async () => {
    const { coverageNote } = await import("../../supabase/functions/_shared/reid-v4/sample.ts");
    const note = coverageNote("What is the average occupancy in Munduk?");
    expect(note).toContain("Munduk is outside REID's core regions");
    expect(note).toContain("REID data team");
    expect(coverageNote("Occupancy in Amed and Munduk?")).toContain("are outside");
  });
  it("holds back only the Other-region location in a mixed question, and says nothing otherwise", async () => {
    const { coverageNote } = await import("../../supabase/functions/_shared/reid-v4/sample.ts");
    const mixed = coverageNote("Munduk versus Ubud for a rental?");
    expect(mixed).toContain("Do not give figures for Munduk");
    expect(mixed).toContain("Answer for Ubud as normal");
    expect(coverageNote("How is Canggu doing?")).toBe("");
    expect(coverageNote("What about Tabanan?")).toBe("");
  });
});
