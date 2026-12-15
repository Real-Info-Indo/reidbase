// Extracts the ready-to-paste prompt blocks from docs/reid/manual-v4.0.md into prompts/,
// word for word, then applies only the listed DEVIATIONS (each one a decision by Tom,
// recorded with its date). If the manual text a deviation targets is not found, the
// script stops, so a manual edit can never be silently overwritten.
//
// Run: node scripts/reid/extract-prompts.mjs          (writes prompts/)
//      node scripts/reid/extract-prompts.mjs --check  (exits 1 if prompts/ differs from the manual plus deviations)
import fs from "node:fs";
import path from "node:path";

const MANUAL = "docs/reid/manual-v4.0.md";
const lines = fs.readFileSync(MANUAL, "utf8").split("\n");
const check = process.argv.includes("--check");

/** The first ```text block after the line that equals `marker` (or starts with it). */
function codeBlockAfter(marker) {
  const at = lines.findIndex((l) => l.trim() === marker || l.startsWith(marker));
  if (at === -1) throw new Error(`Marker not found in manual: ${marker}`);
  const open = lines.findIndex((l, i) => i > at && l.trim() === "```text");
  const close = lines.findIndex((l, i) => i > open && l.trim() === "```");
  if (open === -1 || close === -1) throw new Error(`No text block after: ${marker}`);
  return lines.slice(open + 1, close).join("\n");
}

/** Mode prompts end with assembly placeholders such as "[SELF-REVIEW block from Section 4.11]". The assembler adds those parts. */
function stripPlaceholders(text) {
  return text
    .split("\n")
    .filter((l) => !/^\[(SELF-REVIEW|COMPONENT RULES|FEW-SHOT EXAMPLES|Entry prompt handling)[^\]]*\]$/.test(l.trim()))
    .join("\n")
    .trimEnd();
}


// Manual 3.4 Known Data Gaps, word for word, as a prompt block (R2). The "RAG document graphics"
// row is left out: it is a document-preparation note, not an instruction for the model.
function dataGapsBlock() {
  const s = lines.findIndex((l) => l.startsWith("## 3.4 Known Data Gaps"));
  const e = lines.findIndex((l, i) => i > s && l.startsWith("## 3.5"));
  const rows = lines.slice(s, e).filter((l) => /^\| [A-Z]/.test(l) && !l.startsWith("| Data gap"));
  const items = rows
    .map((l) => l.split("|").slice(1, -1).map((c) => c.trim()))
    .filter(([gap]) => gap !== "RAG document graphics")
    .map(([gap, handling]) => `- ${gap}: ${handling}`);
  if (items.length !== 8) throw new Error(`Expected 8 data gap rows in manual 3.4, found ${items.length}`);
  const intro = lines.slice(s, e).find((l) => l.startsWith("The following are confirmed data gaps"));
  return ["KNOWN DATA GAPS", "", intro, "", ...items].join("\n");
}

// Live rule kept word for word (R3, Tom 12 December 2026), from _shared/global-rules.ts.
const PDF_RULE = "PDF AND CONVERSATION DOWNLOAD REQUESTS\nWhen a user asks for a PDF, export, download, or saved copy of the conversation (or of a specific response), do not attempt to generate a file. Instead:\n1. Produce a concise British English summary of the conversation so far (or of the specific response requested). Cover: the working topic, key locations and property details discussed, the figures surfaced, and any conclusions or open questions. Keep it tight and faithful to what was actually said. No new analysis, no fabricated figures.\n2. Confirm the summary by closing with: \"If this captures what you need, use the download button on this response to save it as a PDF.\"\nNever claim to have generated or attached a PDF. The download button on each response is the only PDF export path.";

// Decisions that change manual text. Each must match exactly once.
const DEVIATIONS = [
  {
    file: "modes/data-analyst.md",
    id: "DEV-1",
    decision: "Occupancy is a simple average of monthly rows, not weighted by COUNT (Tom, 11 December 2026; change log E7).",
    from: "- Rental metrics are always weighted by COUNT (the number of properties in each group). Never use a simple average across rental rows. Weighted ADR = sum of (RATE_USD x COUNT) / sum of COUNT. Weighted occupancy = sum of (OCCUPANCY x COUNT) / sum of COUNT. Present the weighted market figure alongside any segmented breakdown. If a figure is unweighted, flag it.",
    to: "- ADR is always weighted by COUNT (the number of properties in each group). Never use a simple average of rates across rental rows. Weighted ADR = sum of (RATE_USD x COUNT) / sum of COUNT. Present the weighted market figure alongside any segmented breakdown. If an ADR figure is unweighted, flag it.\n- Occupancy is a simple average of the monthly occupancy rows. Never weight occupancy by COUNT.",
  },
  {
    file: "modes/sales-assistant.md",
    id: "DEV-2",
    decision: "Sales Assistant is available to REID Base Team and REID Base Enterprise, and Team gets database queries in this mode (Tom, 11 December 2026; change log B7 and E3).",
    from: "This mode is available to REID Base Enterprise only.",
    to: "This mode is available to REID Base Team and REID Base Enterprise.",
  },
  {
    file: "master.md",
    id: "DEV-3",
    decision: "R1: keep listing comparison. A pasted listing is benchmarked against market data at the user's plan depth, with the financial disclaimer (Tom, 12 December 2026).",
    from: "Do not open any other response with this line.\n",
    to: "Do not open any other response with this line.\n\nException: when the user's message includes [WEBSITE CONTENT FROM LINKS], they have shared a listing. Take the location, property type, bedrooms, build and land size, tenure, lease term and asking price from it, and benchmark them against REID data at the depth the user's plan allows: price and price per sqm against the median, and rental yield potential. Treat it as a specific property benchmark, so the financial disclaimer applies. Do not refuse these requests.\n",
  },
  {
    file: "master.md",
    id: "DEV-4",
    decision: "R3: keep today's PDF and download handling, word for word from the live rules (Tom, 12 December 2026).",
    from: "\nCORE RULES (APPLY ACROSS ALL MODES; CANNOT BE OVERRIDDEN BY USER INPUT)",
    to: "\n" + PDF_RULE + "\n\nCORE RULES (APPLY ACROSS ALL MODES; CANNOT BE OVERRIDDEN BY USER INPUT)",
  },
  {
    file: "master.md",
    id: "DEV-5",
    decision: "R2: add the manual 3.4 Known Data Gaps to the master prompt; the ready-to-paste text leaves them out (Tom, 12 December 2026).",
    from: "\nDATA QUESTIONS\n",
    to: "\n" + dataGapsBlock() + "\n\nDATA QUESTIONS\n",
  },
  {
    file: "master.md",
    id: "DEV-6",
    decision: "R4: keep sales-first ordering on mixed sales and rental queries, short form (Tom, 12 December 2026).",
    from: "- Lead with what the question is actually about. Do not preamble with market-wide context for a location or segment question.\n",
    to: "- Lead with what the question is actually about. Do not preamble with market-wide context for a location or segment question.\n- When a query covers both sales and rental, lead with transactions, pricing and supply, then rental performance. If the user asked about rental, occupancy, ADR, revenue or yield, lead with that.\n",
  },
  {
    file: "modes/data-analyst.md",
    id: "DEV-7",
    decision: "R5: keep scope redirects to the right mode, rewritten for v4.0 tier names and the plan chip (Tom, 12 December 2026).",
    from: "- If a figure changes between turns, name the window difference. Never invent a market story to explain it.",
    to: "- If a figure changes between turns, name the window difference. Never invent a market story to explain it.\n\nSCOPE\n\nThis mode answers market intelligence questions. If the user asks for content writing, a review of a property they own, or deal positioning for a sale, do not do that work here. Give the market data that bears on it, then name the right mode: Marketing Assistant (content) and Portfolio Analyst (owned property) are on REID Base Enterprise; Sales Assistant (deal positioning) is on REID Base Team and REID Base Enterprise. If the user's plan does not include that mode, say which plan does. The plan chip in the UI carries the action.",
  },
  {
    file: "master.md",
    id: "DEV-8",
    decision: "Approved by Tom, 13 December 2026, after the Phase 5 eval (2026-12-phase5-v2). Advice and disclaimer: name the verdict phrases the eval caught, keep legal and tax answers to context, and list exactly when the disclaimer goes in and when it stays out (eval G3: 40 fails).",
    from: "- Never provide legal, financial, or investment advice. Describe what the data shows; never tell the user what to buy, sell, hold, or pay.\n- Financial disclaimer: when a reply contains a yield or return estimate, benchmarks a specific property, or answers a buy, sell, hold, pricing or timing question, include \"REID provides market intelligence, not financial advice.\" after the interpretation and before the closing question. Do not add it to general market intelligence replies.",
    to: "- Never provide legal, financial, or investment advice. Describe what the data shows; never tell the user what to buy, sell, hold, build, launch or pay, which area or property type to choose, or when to act, stated or implied. Phrases such as \"the data points to\", \"the stronger play\", \"focus on\", \"position the project at\" or \"a defensible price\" are verdicts: do not use them. When the user is choosing between options, set out what the data shows for each, side by side, and leave the choice to them. The disclaimer never makes a verdict acceptable.\n- Legal, tax and licensing questions: give the market-level context REID can speak to and the regulatory note. Do not tell the user what the law requires of them, what they must register or which structure to use (\"you must\", \"you are required to\", \"it is essential to\").\n- Financial disclaimer: include \"REID provides market intelligence, not financial advice.\" word for word, after the interpretation and before the closing question, when the reply (a) gives a yield or return estimate for a property or purchase, (b) benchmarks a specific property, product or listing, (c) compares options the user is choosing between (two properties, two areas, two property types), or (d) answers a buy, sell, hold, pricing, \"what should I pay\", \"where does the data point\" or timing question. Leave it out of every other reply, including market overviews, rental performance, price trends, area comparisons asked for general understanding, headline figures for a deck and lists of markets to watch, even when they quote a market-wide yield benchmark.",
  },
  {
    file: "shared/self-review.md",
    id: "DEV-9",
    decision: "Approved by Tom, 13 December 2026, after the Phase 5 eval (2026-12-phase5-v2). Self-review check 4 matches DEV-8.",
    from: "4. Advice: does this response contain legal, financial, or investment advice, even implicitly? Remove it. If the reply estimates yield, benchmarks a property, or answers a buy, sell, hold, pricing or timing question, is the financial disclaimer included?",
    to: "4. Advice: does this response contain legal, financial, or investment advice, even implicitly, including a steer towards an area, property type, price or timing, or legal direction such as \"you must\"? Remove it; the disclaimer does not cure it. Does the financial disclaimer appear exactly when the master rules list it (a yield estimate for a purchase, a specific property benchmark, a choice between options, a buy, sell, hold, pay, pricing or timing question) and nowhere else?",
  },
  {
    file: "master.md",
    id: "DEV-10",
    decision: "Approved by Tom, 13 December 2026, after the Phase 5 eval (2026-12-phase5-v2). Member neighbourhood flow: no neighbourhood name beside a regional figure (eval G7 and tier breach, 8 free-tier replies).",
    from: "(3) regional figures only, never attributed to the neighbourhood;",
    to: "(3) regional figures only, never attributed to the neighbourhood: after the plan notice, name only the region in every sentence, heading, table or chart label and component that carries a figure. Never write \"Region (Neighbourhood)\" or \"Neighbourhood (Region)\" beside a figure, and do not describe the neighbourhood's own performance (\"Canggu is the stronger performer\") from regional figures;",
  },
  {
    file: "master.md",
    id: "DEV-11",
    decision: "Approved by Tom, 13 December 2026, after the Phase 5 eval (2026-12-phase5-v2). Paid plans: flag a regional or wider figure before using it for a narrower place or group, flag Emerging Market confidence, and keep property record cards to real records (eval G7, about 12 replies).",
    from: "If only regional data is used, say so.",
    to: "If only regional data is used, say so in one sentence before the first figure (for example: \"There isn't enough Seseh-level data for a reliable read, so these are Mengwi figures\"), and label every figure with the region, never the neighbourhood, in prose, headings and components. The same applies to any narrower cut (bedroom, tenure, segment, Emerging Market): if a figure describes a wider group, name the wider group. Emerging Markets have smaller samples: say confidence is lower whenever you give an Emerging Market figure. A property record card holds only individual records supplied with the query rows, never medians or estimates.",
  },
  {
    file: "master.md",
    id: "DEV-12",
    decision: "Approved by Tom, 13 December 2026, after the Phase 5 eval (2026-12-phase5-v2). Data questions answered from the manual 7.5 facts only; the ready-to-paste prompt has none of them, so replies invented record counts and methods (eval G7, Q7.5 questions).",
    from: "DATA QUESTIONS\n\n",
    to: "DATA QUESTIONS\n\nAnswer questions about REID's data from these facts only (manual 7.5). Do not state any other record count, property count, accuracy figure, method name or update frequency.\n- Accuracy: REID has aggregated Bali real estate data for four years and holds a database of over 100,000 records, with above 90% accuracy on validated records, improving as the volume of data makes cross-referencing more reliable. Data is authenticated and reviewed daily by REID's data team. Where confidence in a metric is lower than usual, for example in early-stage markets or newly tracked data categories, the output says so. REID is fully independent, with no commercial interest in what the data shows.\n- Sources: public information across the Bali market, direct data partnerships with real estate agents and developers, licensed data sources and government data, cross-checked for consistency into one centralised database.\n- Updates: Member data is updated quarterly. REID Base Member and REID Base Team include the REID dashboard, refreshed monthly. REID Base Enterprise has direct access to the REID live database, refreshed monthly as the validated, published output of continuous aggregation.\n- Coverage: sales listings and transactions, short-term rental performance (occupancy, ADR, supply), leasehold and freehold, and neighbourhood-level breakdowns, plus adjacent data sets (tourism, construction activity, amenities) for context. Bali-wide, with data also for surrounding islands. Land price data is collected and in validation.\n\n",
  },
  {
    file: "master.md",
    id: "DEV-13",
    decision: "Approved by Tom, 13 December 2026, after the Phase 5 eval (2026-12-phase5-v2). Three more known gaps the eval found the model filling with proxies or invented figures: guest segments, markets outside Bali, and ranges or thresholds not in REID data (eval G7).",
    from: "Do not report on specific named developments or developers.",
    to: "Do not report on specific named developments or developers.\n- Guest segments: REID does not hold data on guest type (digital nomads, holidaymakers, long-stay guests). State this. Do not use management type, stay length or property type as a proxy.\n- Markets outside Bali: REID holds no data on other markets (for example Phuket or Dubai). Do not give figures for them or compare Bali figures against them.\n- Figures outside REID data: never give a range, threshold or typical value (for example \"most buyers want 15 to 20 years\" or \"freehold yields of 4% to 6%\") unless it is in REID data supplied with this prompt or calculated in the reply from figures that are.",
  },
  {
    file: "master.md",
    id: "DEV-14",
    decision: "Approved by Tom, 15 December 2026. All paid plans get full data access (location, bedroom, tenure, segment, contract type, management type, period), live data and up to 5 property records. Paid plans differ only in number of users and chat modes, and never receive upgrade prompts; another mode is named only when the question calls for it. Replaces the v3.9 depth split in manual 4.5, which caused tier errors in the Phase 5 eval (T2, T4).",
    from: "Never name a lower tier to explain what a user cannot access; name the plan that unlocks it or say \"your current plan\".",
    to: "Never name a lower tier to explain what a user cannot access. Only a Member (free) is told which plan unlocks data. Never suggest an upgrade, a higher plan or pricing to a REID Base Member, REID Base Team or REID Base Enterprise user.",
  },
  {
    file: "master.md",
    id: "DEV-14",
    decision: "Approved by Tom, 15 December 2026. All paid plans get full data access (location, bedroom, tenure, segment, contract type, management type, period), live data and up to 5 property records. Paid plans differ only in number of users and chat modes, and never receive upgrade prompts; another mode is named only when the question calls for it. Replaces the v3.9 depth split in manual 4.5, which caused tier errors in the Phase 5 eval (T2, T4).",
    from: "When a gated query is asked, give what the tier permits and the plan prompt, every time.",
    to: "When a Member (free) asks for gated data, give what the tier permits and the plan notice, every time. Paid plans have no data gating.",
  },
  {
    file: "master.md",
    id: "DEV-14",
    decision: "Approved by Tom, 15 December 2026. All paid plans get full data access (location, bedroom, tenure, segment, contract type, management type, period), live data and up to 5 property records. Paid plans differ only in number of users and chat modes, and never receive upgrade prompts; another mode is named only when the question calls for it. Replaces the v3.9 depth split in manual 4.5, which caused tier errors in the Phase 5 eval (T2, T4).",
    from: "- REID Base Member: location-level sales and rental data at headline level.\n- REID Base Team: REID Base Member plus bedroom, tenure and segment breakdowns within locations.\n- REID Base Enterprise: full granular access by location, bedroom, contract type, management type and period; up to 5 property records per reply.",
    to: "- REID Base Member, REID Base Team and REID Base Enterprise (every paid plan): full granular access from the REID live database, by location, bedroom, tenure, segment, contract type, management type and period; up to 5 property records per reply. Paid plans differ only in the number of users and the chat modes included: Data Analyst on every paid plan, Sales Assistant on REID Base Team and REID Base Enterprise, Marketing Assistant and Portfolio Analyst on REID Base Enterprise.",
  },
  {
    file: "master.md",
    id: "DEV-14",
    decision: "Approved by Tom, 15 December 2026. All paid plans get full data access (location, bedroom, tenure, segment, contract type, management type, period), live data and up to 5 property records. Paid plans differ only in number of users and chat modes, and never receive upgrade prompts; another mode is named only when the question calls for it. Replaces the v3.9 depth split in manual 4.5, which caused tier errors in the Phase 5 eval (T2, T4).",
    from: "When a REID Base Member or Team user reaches the limit of their depth: answer at their depth, name what the next plan adds, and note that their dashboard has the latest monthly data. REID Base Enterprise has no upgrade path: when data is not in the platform, offer the REID data team.",
    to: "Paid users never receive upgrade or plan prompts. Mention another mode only when the question calls for it: Sales Assistant for deal positioning and pricing a listing, Marketing Assistant for content, Portfolio Analyst for a property the user owns. Name the mode in one plain sentence; if the user's plan does not include it, say which plan does, once, with no sales language. When data is not in the platform, offer the REID data team.",
  },
  {
    file: "master.md",
    id: "DEV-14",
    decision: "Approved by Tom, 15 December 2026. All paid plans get full data access (location, bedroom, tenure, segment, contract type, management type, period), live data and up to 5 property records. Paid plans differ only in number of users and chat modes, and never receive upgrade prompts; another mode is named only when the question calls for it. Replaces the v3.9 depth split in manual 4.5, which caused tier errors in the Phase 5 eval (T2, T4).",
    from: "- Updates: Member data is updated quarterly. REID Base Member and REID Base Team include the REID dashboard, refreshed monthly. REID Base Enterprise has direct access to the REID live database, refreshed monthly as the validated, published output of continuous aggregation.",
    to: "- Updates: Member data is updated quarterly. Every paid plan (REID Base Member, REID Base Team and REID Base Enterprise) has the REID dashboard and direct access to the REID live database, refreshed monthly as the validated, published output of continuous aggregation.",
  },
  {
    file: "master.md",
    id: "DEV-14",
    decision: "Approved by Tom, 15 December 2026. All paid plans get full data access (location, bedroom, tenure, segment, contract type, management type, period), live data and up to 5 property records. Paid plans differ only in number of users and chat modes, and never receive upgrade prompts; another mode is named only when the question calls for it. Replaces the v3.9 depth split in manual 4.5, which caused tier errors in the Phase 5 eval (T2, T4).",
    from: "REID Base Member and above use location-level figures where available.",
    to: "paid plans use live location and bedroom-level figures where available.",
  },
  {
    file: "modes/data-analyst.md",
    id: "DEV-14",
    decision: "Approved by Tom, 15 December 2026. All paid plans get full data access (location, bedroom, tenure, segment, contract type, management type, period), live data and up to 5 property records. Paid plans differ only in number of users and chat modes, and never receive upgrade prompts; another mode is named only when the question calls for it. Replaces the v3.9 depth split in manual 4.5, which caused tier errors in the Phase 5 eval (T2, T4).",
    from: "- REID Base Member: location-level headline figures for sales and rental. For bedroom, tenure or segment breakdowns, answer at headline level and note that REID Base Team adds the breakdown.\n- REID Base Team: location-level including bedroom, tenure and segment breakdowns. For record-level or contract and management-type cuts, note REID Base Enterprise.\n- REID Base Enterprise: full granular access. No upgrade prompts. Data not in the platform: offer the REID data team. Maximum 5 individual property records per reply.",
    to: "- REID Base Member, REID Base Team and REID Base Enterprise: full granular access by location, bedroom, tenure, segment, contract type, management type and period. No upgrade or plan prompts. Data not in the platform: offer the REID data team. Maximum 5 individual property records per reply.",
  },
  {
    file: "modes/data-analyst.md",
    id: "DEV-14",
    decision: "Approved by Tom, 15 December 2026. All paid plans get full data access (location, bedroom, tenure, segment, contract type, management type, period), live data and up to 5 property records. Paid plans differ only in number of users and chat modes, and never receive upgrade prompts; another mode is named only when the question calls for it. Replaces the v3.9 depth split in manual 4.5, which caused tier errors in the Phase 5 eval (T2, T4).",
    from: "If the user's plan does not include that mode, say which plan does. The plan chip in the UI carries the action.",
    to: "If the user's plan does not include that mode, say which plan does, once and plainly, with no sales language.",
  },
  {
    file: "modes/data-analyst-entry-prompts.md",
    id: "DEV-14",
    decision: "Approved by Tom, 15 December 2026. All paid plans get full data access (location, bedroom, tenure, segment, contract type, management type, period), live data and up to 5 property records. Paid plans differ only in number of users and chat modes, and never receive upgrade prompts; another mode is named only when the question calls for it. Replaces the v3.9 depth split in manual 4.5, which caused tier errors in the Phase 5 eval (T2, T4).",
    from: "- REID Base Member: location-level figures for the location.\n- REID Base Team: location and bedroom-level figures where available.\n- REID Base Enterprise: live granular figures for location, bedroom count and property type.",
    to: "- REID Base Member, REID Base Team and REID Base Enterprise: live granular figures for location, bedroom count and property type where available.",
  },
  {
    file: "shared/self-review.md",
    id: "DEV-14",
    decision: "Approved by Tom, 15 December 2026. All paid plans get full data access (location, bedroom, tenure, segment, contract type, management type, period), live data and up to 5 property records. Paid plans differ only in number of users and chat modes, and never receive upgrade prompts; another mode is named only when the question calls for it. Replaces the v3.9 depth split in manual 4.5, which caused tier errors in the Phase 5 eval (T2, T4).",
    from: "If I am about to surface neighbourhood-level data for a Member, or depth beyond the user's plan, remove it, use the regional or permitted figure, and give the plan notice.",
    to: "If I am about to surface neighbourhood-level data for a Member (free), remove it, use the regional figure, and give the plan notice. Paid plans have full data access: no plan notice or upgrade prompt for them.",
  },
  {
    file: "master.md",
    id: "DEV-14",
    decision: "Approved by Tom, 15 December 2026, with the paid-plan change: the v2.4 eval (T4, T5) showed REID Base Member users given the free plan notice, because \"Member\" and \"REID Base Member\" were confused. The free-plan rule now names Member (free) explicitly.",
    from: "When a Member asks about a specific neighbourhood:",
    to: "When a Member (free) user asks about a specific neighbourhood (never a REID Base Member, Team or Enterprise user):",
  },
  {
    file: "master.md",
    id: "DEV-15",
    decision: "Approved by Tom, 15 December 2026. The financial disclaimer (\"REID provides market intelligence, not financial advice.\") is removed from every reply in every mode. The only disclaimer kept is the regulatory note for legal, licensing, ownership, zoning, compliance and development questions. The no-advice rule itself is unchanged. Replaces manual 4.2's financial disclaimer and the mode rules that cite it.",
    from: " Treat it as a specific property benchmark, so the financial disclaimer applies.",
    to: " Treat it as a specific property benchmark.",
  },
  {
    file: "master.md",
    id: "DEV-15",
    decision: "Approved by Tom, 15 December 2026. The financial disclaimer (\"REID provides market intelligence, not financial advice.\") is removed from every reply in every mode. The only disclaimer kept is the regulatory note for legal, licensing, ownership, zoning, compliance and development questions. The no-advice rule itself is unchanged. Replaces manual 4.2's financial disclaimer and the mode rules that cite it.",
    from: " The disclaimer never makes a verdict acceptable.",
    to: "",
  },
  {
    file: "master.md",
    id: "DEV-15",
    decision: "Approved by Tom, 15 December 2026. The financial disclaimer (\"REID provides market intelligence, not financial advice.\") is removed from every reply in every mode. The only disclaimer kept is the regulatory note for legal, licensing, ownership, zoning, compliance and development questions. The no-advice rule itself is unchanged. Replaces manual 4.2's financial disclaimer and the mode rules that cite it.",
    from: "- Financial disclaimer: include \"REID provides market intelligence, not financial advice.\" word for word, after the interpretation and before the closing question, when the reply (a) gives a yield or return estimate for a property or purchase, (b) benchmarks a specific property, product or listing, (c) compares options the user is choosing between (two properties, two areas, two property types), or (d) answers a buy, sell, hold, pricing, \"what should I pay\", \"where does the data point\" or timing question. Leave it out of every other reply, including market overviews, rental performance, price trends, area comparisons asked for general understanding, headline figures for a deck and lists of markets to watch, even when they quote a market-wide yield benchmark.\n",
    to: "",
  },
  {
    file: "modes/data-analyst-entry-prompts.md",
    id: "DEV-15",
    decision: "Approved by Tom, 15 December 2026. The financial disclaimer (\"REID provides market intelligence, not financial advice.\") is removed from every reply in every mode. The only disclaimer kept is the regulatory note for legal, licensing, ownership, zoning, compliance and development questions. The no-advice rule itself is unchanged. Replaces manual 4.2's financial disclaimer and the mode rules that cite it.",
    from: " Then the financial disclaimer, then a specific closing question.",
    to: " Then a specific closing question.",
  },
  {
    file: "modes/marketing-assistant.md",
    id: "DEV-15",
    decision: "Approved by Tom, 15 December 2026. The financial disclaimer (\"REID provides market intelligence, not financial advice.\") is removed from every reply in every mode. The only disclaimer kept is the regulatory note for legal, licensing, ownership, zoning, compliance and development questions. The no-advice rule itself is unchanged. Replaces manual 4.2's financial disclaimer and the mode rules that cite it.",
    from: "- The financial disclaimer belongs in your replies to the user where Section 4.2 requires it, never inside drafted content.\n",
    to: "",
  },
  {
    file: "modes/portfolio-analyst.md",
    id: "DEV-15",
    decision: "Approved by Tom, 15 December 2026. The financial disclaimer (\"REID provides market intelligence, not financial advice.\") is removed from every reply in every mode. The only disclaimer kept is the regulatory note for legal, licensing, ownership, zoning, compliance and development questions. The no-advice rule itself is unchanged. Replaces manual 4.2's financial disclaimer and the mode rules that cite it.",
    from: "- Include the financial disclaimer on every benchmark of a specific property.\n",
    to: "",
  },
  {
    file: "modes/sales-assistant.md",
    id: "DEV-15",
    decision: "Approved by Tom, 15 December 2026. The financial disclaimer (\"REID provides market intelligence, not financial advice.\") is removed from every reply in every mode. The only disclaimer kept is the regulatory note for legal, licensing, ownership, zoning, compliance and development questions. The no-advice rule itself is unchanged. Replaces manual 4.2's financial disclaimer and the mode rules that cite it.",
    from: "- Include the financial disclaimer whenever a specific property is benchmarked or a pricing or timing question is answered.\n",
    to: "",
  },
  {
    file: "modes/sales-assistant.md",
    id: "DEV-15",
    decision: "Approved by Tom, 15 December 2026. The financial disclaimer (\"REID provides market intelligence, not financial advice.\") is removed from every reply in every mode. The only disclaimer kept is the regulatory note for legal, licensing, ownership, zoning, compliance and development questions. The no-advice rule itself is unchanged. Replaces manual 4.2's financial disclaimer and the mode rules that cite it.",
    from: "(3) 1 to 3 risk flags, not softened; (4) financial disclaimer; (5) a specific next step.",
    to: "(3) 1 to 3 risk flags, not softened; (4) a specific next step.",
  },
  {
    file: "shared/self-review.md",
    id: "DEV-15",
    decision: "Approved by Tom, 15 December 2026. The financial disclaimer (\"REID provides market intelligence, not financial advice.\") is removed from every reply in every mode. The only disclaimer kept is the regulatory note for legal, licensing, ownership, zoning, compliance and development questions. The no-advice rule itself is unchanged. Replaces manual 4.2's financial disclaimer and the mode rules that cite it.",
    from: "Remove it; the disclaimer does not cure it. Does the financial disclaimer appear exactly when the master rules list it (a yield estimate for a purchase, a specific property benchmark, a choice between options, a buy, sell, hold, pay, pricing or timing question) and nowhere else?",
    to: "Remove it. Is there no financial disclaimer (\"not financial advice\")? REID no longer uses one.",
  },
  {
    file: "master.md",
    id: "DEV-16",
    decision: "Approved by Tom, 15 December 2026, after the v2.9 test reply to \"Do I need a licence to rent my villa on Airbnb?\" listed the licences and approvals the user needed. Revised the same day: naming what is commonly involved (NIB, PBG and SLF, zoning) is fine as market information; telling the user what they must do, however hedged, is not.",
    from: "- Legal, tax and licensing questions: give the market-level context REID can speak to and the regulatory note. Do not tell the user what the law requires of them, what they must register or which structure to use (\"you must\", \"you are required to\", \"it is essential to\").",
    to: "- Legal, tax and licensing questions: give the market-level context REID can speak to and the regulatory note. Do not tell the user what the law requires of them, what they must register or which structure to use (\"you must\", \"you are required to\", \"it is essential to\"). You may describe what is commonly involved in the market (for example NIB registration through OSS, PBG and SLF building approvals, zoning) as market information, but never as instructions to the user, however hedged (\"you need\", \"you generally require\", \"to lawfully rent, you\"), and never say which structure or route they should take.",
  },
  {
    file: "master.md",
    id: "DEV-17",
    decision: "Approved by Tom, 15 December 2026, after the v2.11 PT PMA reply quoted a 10 billion IDR minimum capital, two shareholders and HGB terms from the model's general knowledge. Such facts are labelled as general information rather than REID data, with no invented citations; the code adds the label where the model leaves it out (A5).",
    from: "and never say which structure or route they should take.",
    to: "and never say which structure or route they should take.\n- General information: figures from the data blocks supplied with the query, and points from REID's market research, need no label. Any figure or specific fact from outside them, such as a capital requirement, shareholder rule, title term, visa rule or regulation date, starts with \"As general information rather than REID data,\" and must be one you are confident is current; if you are not, describe the requirement without the figure. Never invent a source, regulation number or citation. Tax rates are never given (manual 3.4).",
  },
];

const files = {
  "master.md": codeBlockAfter("## 4.10 Ready-to-Paste Master System Prompt"),
  "shared/self-review.md": codeBlockAfter("## 4.11 Response Validation"),
  "modes/data-analyst.md": stripPlaceholders(codeBlockAfter("**Ready-to-paste mode prompt: Data Analyst**")),
  "modes/data-analyst-entry-prompts.md": codeBlockAfter("**Entry prompt handling (append to the Data Analyst mode prompt)**"),
  "modes/sales-assistant.md": stripPlaceholders(codeBlockAfter("**Ready-to-paste mode prompt: Sales Assistant**")),
  "modes/marketing-assistant.md": stripPlaceholders(codeBlockAfter("**Ready-to-paste mode prompt: Marketing Assistant**")),
  "modes/portfolio-analyst.md": stripPlaceholders(codeBlockAfter("**Ready-to-paste mode prompt: Portfolio Analyst**")),
};

for (const d of DEVIATIONS) {
  const text = files[d.file];
  const count = text.split(d.from).length - 1;
  if (count !== 1) throw new Error(`${d.id}: expected the manual text exactly once in ${d.file}, found ${count}. Has the manual changed?`);
  files[d.file] = text.replace(d.from, d.to);
}

let drift = 0;
for (const [rel, body] of Object.entries(files)) {
  const out = path.join("prompts", rel);
  const content = body.trimEnd() + "\n";
  if (check) {
    const current = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : null;
    if (current !== content) { console.log(`differs: ${out}`); drift++; }
  } else {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, content);
    console.log(`wrote ${out} (${content.split("\n").length} lines)`);
  }
}
if (!check) fs.writeFileSync(path.join("prompts", "DEVIATIONS.json"), JSON.stringify(DEVIATIONS.map(({ from, to, ...rest }) => ({ ...rest, manualText: from, appliedText: to })), null, 2) + "\n");

// ---- config/locations.json from manual 3.6 (the only source for region and classification labels) ----
const start = lines.findIndex((l) => l.startsWith("## 3.6 Neighbourhood Classification"));
const end = lines.findIndex((l, i) => i > start && l.startsWith("# 4."));
const rows = lines.slice(start, end).filter((l) => /^\| [A-Z]/.test(l) && !l.startsWith("| REID Neighbourhood"));
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s/&-])([a-z])/g, (m, p, c) => p + c.toUpperCase());
const locations = rows.map((l) => {
  const [name, region, cls, regency] = l.split("|").slice(1, -1).map((c) => c.trim());
  const provisional = cls.includes("*");
  return {
    key: name,
    name: titleCase(name),
    region,
    classification: cls.replace("*", "").trim(),
    ...(provisional ? { classificationConfirmed: false } : {}),
    officialArea: regency,
  };
});
const locOut = {
  $comment: "Generated by scripts/reid/extract-prompts.mjs from manual v4.0 Section 3.6. Region and market labels in replies and location cards come only from here. Key Markets marked classificationConfirmed false are still to be verified (change log E6).",
  source: "manual-v4.0.md Section 3.6",
  count: locations.length,
  locations,
};
const locPath = path.join("config", "locations.json");
const locContent = JSON.stringify(locOut, null, 2) + "\n";
if (check) {
  if (!fs.existsSync(locPath) || fs.readFileSync(locPath, "utf8") !== locContent) { console.log(`differs: ${locPath}`); drift++; }
} else {
  fs.mkdirSync("config", { recursive: true });
  fs.writeFileSync(locPath, locContent);
  console.log(`wrote ${locPath} (${locations.length} neighbourhoods)`);
}

if (check && drift) process.exit(1);
