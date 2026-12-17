// Managed in code. Do not edit through Lovable.
//
// REID AI v4 chat: one function for all four modes (Tom, 12 December 2026).
// - Prompts come from the v4.0 assembler (prompts/, config/), approved at the Phase 2 gate, with
//   the full reid-visual component rules (all 13 components are rendered by the app since Phase 4).
// - Tier and mode access are enforced here, on the server, from config/tiers.json (check D1).
// - Every reply passes the live checks sentence by sentence before it reaches the browser
//   (checks/run.ts). A tier leak in prose stops the stream; the reply is regenerated once and
//   sent as a "replace" event, with any leak still present stripped. Legal or tax directions and
//   named verdicts (A3) are handled the same way.
// - No financial disclaimer (Tom, 15 December 2026, DEV-15): A4 removes any the model writes.
//   A3 and the Member region-label fix: approved by Tom, 13 December 2026.
// - Results go to public.reid_response_checks (pending migration) or the function log.
//
// Not used by the app until the front-end flag exists (Phase 4/5). The four chat-* functions
// are untouched and stay live.
//
// Request body (same as the live functions, plus mode):
//   { mode, messages, fileContents?, personalisation?, conversationId? }
// "searchMode" is accepted as an alias for mode. Client-sent tier is ignored.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { moderateMessage } from "../_shared/moderation.ts";
import { RAG_CONTENT } from "../_shared/rag-content.ts";
import { ANALYTICAL_SQL_PROMPT, CLASSIFIER_PROMPT } from "../_shared/schema.ts";

// Relative periods anchor to the data, not to an assumed current year (v2.11, after "this year" in
// Uluwatu came back as 2025). v2 only: the live chat-* functions share ANALYTICAL_SQL_PROMPT.
const RELATIVE_PERIODS = `RELATIVE PERIODS: never assume the current year. "This year", "year to date", "so far this year", "last year" and "since last year" are relative to the most recent date in the table queried. "This year" means the calendar year of that date, for example:
  WHERE RIGHT(date, 2) = (SELECT TO_CHAR(MAX(TO_DATE(date, 'Mon/YY')), 'YY') FROM reid_rentals)
"Last year" is the calendar year before it. Never write a literal year such as '/25' or 2025 unless the user named that year.`;
const SQL_PROMPT = `${ANALYTICAL_SQL_PROMPT}\n\n${RELATIVE_PERIODS}`;
import {
  buildFolderMemory, buildPersonalisationBlock, buildUserMemory, corsHeaders, resolveVerifiedTier, scrapeUrlsFromMessage,
} from "../_shared/utils.ts";
import { buildAttachmentBlock, validateFileContents } from "../_shared/file-attachments.ts";
import { verifyWixToken, WixAuthError } from "../_shared/wix-auth.ts";
import { buildFreshMarketContext } from "../_shared/fresh-market-context.ts";
import { assemblePrompt, type Mode, type TierId } from "../_shared/reid-v4/assemble.ts";
import { PROMPT_DATA, PROMPT_VERSION } from "../_shared/reid-v4/prompts.generated.ts";
import { checkFinishedReply, type CheckRecord, StreamChecker } from "../_shared/reid-v4/checks/run.ts";
import type { DataContext } from "../_shared/reid-v4/checks/data.ts";
import {
  a3RegenerationNote, type DisclaimerDecision, disclaimerInstruction,
} from "../_shared/reid-v4/checks/advice.ts";
import { DONE, readDeltas, reidEvent, textChunk } from "../_shared/reid-v4/sse.ts";
import { type ReplyMeta, writeCheckLog } from "../_shared/reid-v4/log.ts";
import { coverageNote, planSample, sampleBlocks } from "../_shared/reid-v4/sample.ts";

const FUNCTION_VERSION = "reid-chat-v2.15"; // .2: A3, A4 and the Member region-label fix; .3: disclaimer before trailing chips, wider region-label fix; .4: yield questions need the disclaimer, paid plans full depth; .5: paid users told plainly the free-plan rules do not apply; .6: low-sample locations get regional context from the same query; .7: and the combined figure for their neighbours; .8: an empty result for one named location counts as zero records; .9: no financial disclaimer; .10: hedged licensing requirements caught by A3; .11: naming what is commonly involved allowed, relative periods anchored to the data; .12: general-knowledge label (A5); .13: once per paragraph; .14: misformed component fences repaired, label wording; .15: manual v4.1 prompts (informed view, ranges, visuals by default, no projections or fair value yet), two verdict phrases dropped from A3
const AI_MODEL = "google/gemini-3-flash-preview";
const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODES: Mode[] = ["data-analyst", "sales-assistant", "marketing-assistant", "portfolio-analyst"];

// Live routing per mode, unchanged: Marketing uses its own classifier and defaults to the market
// text; the other modes use CLASSIFIER_PROMPT and default to a database query.
const MARKETING_CLASSIFIER = `You classify user questions about Bali real estate.
If the question requires specific data lookups, custom filtering, or calculations that need raw database access, respond with exactly "ANALYTICAL".
If the question can be answered from general market knowledge, trends, or the intelligence report, respond with exactly "RAG".
Respond with only one word: ANALYTICAL or RAG.`;

const LIVE_STATS_SQL = `SELECT count(*) as total_properties, count(*) FILTER (WHERE availability = 'Available') as available, count(*) FILTER (WHERE availability = 'Sold') as sold, ROUND(AVG(price_usd) FILTER (WHERE price_usd IS NOT NULL)) as avg_price_usd, ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price_usd) FILTER (WHERE price_usd IS NOT NULL)) as median_price_usd FROM reid_properties`;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/** Member (free) gets the market text without the neighbourhood sections (same cut as the live functions). */
function freeRagContent(rag: string): string {
  const cut = rag.indexOf("\nBALI KEY MARKETS\n");
  return cut === -1 ? rag : rag.substring(0, cut).trimEnd();
}

function gatewayError(status: number): Response | null {
  if (status === 429) return json(429, { error: "Rate limit exceeded." });
  if (status === 402) return json(402, { error: "AI credits exhausted." });
  return null;
}

async function callModel(apiKey: string, messages: unknown[], stream: boolean): Promise<Response> {
  return await fetch(GATEWAY, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: AI_MODEL, messages, ...(stream ? { stream: true, max_tokens: 8192 } : {}) }),
  });
}

/** Clean model SQL the same way the live functions do. Returns null if it is not a single read-only query. */
function cleanSql(raw: string): string | null {
  let sql = raw.trim();
  const block = sql.match(/```(?:sql)?\s*\n?([\s\S]*?)\n?```/i);
  if (block) sql = block[1].trim();
  else {
    const first = sql.search(/\b(?:SELECT|WITH)\b/i);
    if (first > 0) sql = sql.slice(first).trim();
  }
  while (/(;|--[^\n]*)\s*$/.test(sql)) sql = sql.replace(/;\s*$/, "").replace(/--[^\n]*\s*$/, "").trim();
  let head = sql;
  while (true) {
    const stripped = head.replace(/^\/\*[\s\S]*?\*\/\s*/, "").replace(/^--[^\n]*(?:\n\s*|$)/, "").trimStart();
    if (stripped === head) break;
    head = stripped;
  }
  const upper = head.toUpperCase();
  if (!upper.startsWith("SELECT") && !upper.startsWith("WITH")) return null;
  for (const kw of ["DELETE", "DROP", "INSERT", "UPDATE", "ALTER", "CREATE", "TRUNCATE", "GRANT", "REVOKE"]) if (upper.includes(kw)) return null;
  return sql;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const body = await req.json();
    const mode = (body.mode ?? body.searchMode ?? "data-analyst") as Mode;
    const { messages, fileContents, personalisation, conversationId } = body;
    if (!MODES.includes(mode)) return json(400, { error: "unknown_mode" });
    if (!Array.isArray(messages) || !messages.length) return json(400, { error: "no_messages" });

    // Identity: anonymous callers are Member (free) and may use Data Analyst only. A token that is
    // sent must verify.
    let wixUserId: string | undefined;
    const auth = req.headers.get("Authorization");
    if (auth && /^Bearer\s+/i.test(auth)) {
      try { wixUserId = (await verifyWixToken(auth)).wixUserId; }
      catch (err) {
        if (err instanceof WixAuthError) return json(err.status, { error: err.code, message: err.message });
        throw err;
      }
    }

    const last = messages[messages.length - 1];
    if (last?.role === "user" && last.content) moderateMessage(last.content, { conversationId: conversationId || "unknown", wixUserId });

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) throw new Error("LOVABLE_API_KEY is not configured");
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const tier = (await resolveVerifiedTier(supabase, wixUserId, body.tier)) as TierId;
    const tierCfg = PROMPT_DATA.tiers.tiers[tier];
    if (!(tierCfg.modes as readonly string[]).includes(mode)) {
      const unlock = (Object.entries(PROMPT_DATA.tiers.tiers) as Array<[string, { modes: readonly string[]; displayName: string }]>)
        .find(([, t]) => t.modes.includes(mode))?.[1].displayName;
      return json(403, { error: "mode_not_on_plan", mode, plan: tierCfg.displayName, unlockedBy: unlock ?? null });
    }

    const { memory: baseMemory, aiSummary } = await buildUserMemory(supabase, wixUserId ?? "", tier);
    const folderMemory = await buildFolderMemory(supabase, wixUserId, conversationId, tier);
    const userMemory = (baseMemory || "") + (folderMemory || "");

    const attachments = validateFileContents(fileContents);
    if (!attachments.ok) return json(attachments.error.status, { error: attachments.error.code, message: attachments.error.message });
    const attachmentBlock = buildAttachmentBlock(attachments.files);

    // As in the live functions: scraping, routing and SQL use the typed prompt only, never attachments.
    const typedPrompt: string = last?.content || "";
    const scraped = typedPrompt ? await scrapeUrlsFromMessage(typedPrompt) : "";
    const scrapedSuffix = scraped ? `\n\n[WEBSITE CONTENT FROM LINKS - Use this information to compare against REID market data]\n${scraped}` : "";
    const userMessage = typedPrompt + scrapedSuffix;
    const history = messages.slice(0, -1);
    // A4: REID no longer uses a financial disclaimer (DEV-15); any the model writes is removed.
    const disclaimer: DisclaimerDecision = "omit";
    const lastWithExtras = { role: "user", content: `${typedPrompt}${scrapedSuffix}${attachmentBlock}` };

    const fresh = mode === "data-analyst" ? await buildFreshMarketContext(supabase, userMessage, tier) : { intent: "none", block: "" };
    const ragContent = tier === "free" ? freeRagContent(RAG_CONTENT) : RAG_CONTENT;
    const runtime = buildPersonalisationBlock(personalisation, aiSummary, tier) + (userMemory || "");

    // ---- Route: market text or a database query (paid tiers only, as today) ----
    let dataPath: ReplyMeta["dataPath"] = "rag";
    let rows: Array<Record<string, unknown>> | undefined;
    let sql = "";
    let emptyResult = false; // the query ran without error but matched nothing
    if (tier !== "free") {
      const classifier = mode === "marketing-assistant" ? MARKETING_CLASSIFIER : CLASSIFIER_PROMPT;
      const fallback = mode === "marketing-assistant" ? "RAG" : "ANALYTICAL";
      const cls = await callModel(apiKey, [{ role: "system", content: classifier }, { role: "user", content: userMessage }], false);
      let classification = fallback;
      if (cls.ok) classification = ((await cls.json()).choices?.[0]?.message?.content?.trim() || fallback).toUpperCase();
      else console.error(`[${FUNCTION_VERSION}] classification failed (${cls.status}); using ${fallback}`);

      if (classification === "ANALYTICAL") {
        const gen = await callModel(apiKey, [{ role: "system", content: SQL_PROMPT }, { role: "user", content: userMessage }], false);
        if (!gen.ok) return gatewayError(gen.status) ?? json(502, { error: "ai_gateway_error" });
        const cleaned = cleanSql((await gen.json()).choices?.[0]?.message?.content ?? "");
        if (!cleaned) dataPath = "sql_failed";
        else {
          sql = cleaned;
          const { data, error } = await supabase.rpc("execute_readonly_query", { query_text: sql });
          if (error || !Array.isArray(data) || !data.length) { dataPath = "sql_failed"; emptyResult = !error && Array.isArray(data); if (error) console.error("Query error:", error); }
          else { dataPath = "sql"; rows = data as Array<Record<string, unknown>>; }
        }
      }
    }

    // Low sample for one named location: add the region's figures from the same query (Tom, 15 December 2026).
    // An empty result for one named location counts as zero records, so it still gets the context.
    let sampleBlock = "";
    let contextRows: Array<Record<string, unknown>> = [];
    if ((dataPath === "sql" && rows) || emptyResult) {
      const plan = planSample(userMessage, rows ?? [], sql);
      if (plan) {
        const { data, error } = await supabase.rpc("execute_readonly_query", { query_text: plan.regionSql });
        if (!error && Array.isArray(data) && data.length) {
          const regionRows = data as Array<Record<string, unknown>>;
          // Neighbouring locations combined, where config/neighbours.json lists any (Tom, 15 December 2026).
          let groupRows: Array<Record<string, unknown>> = [];
          if (plan.groupSql) {
            const g = await supabase.rpc("execute_readonly_query", { query_text: plan.groupSql });
            if (!g.error && Array.isArray(g.data) && g.data.length) groupRows = g.data as Array<Record<string, unknown>>;
            else console.error(`[${FUNCTION_VERSION}] neighbour group query failed for ${plan.location}`, g.error);
          }
          sampleBlock = sampleBlocks(plan, rows ?? [], regionRows, groupRows);
          console.log(`[${FUNCTION_VERSION}] sample ${plan.band}: ${plan.location} n=${plan.sample}, ${groupRows.length ? `${plan.group!.join("+")} and ` : ""}${plan.region} context added`);
          // Below the drop threshold the location rows are withheld, so the checks trace against the context only.
          contextRows = plan.band === "drop" ? [...groupRows, ...regionRows] : [...(rows ?? []), ...groupRows, ...regionRows];
          if (plan.band === "drop") rows = contextRows;
          if (emptyResult) dataPath = "sql";
        } else console.error(`[${FUNCTION_VERSION}] regional context query failed for ${plan.location}`, error);
      }
    }

    // Market context text the model sees (and the checks trace figures against).
    // On the SQL path the model gets the query rows only (as the live explain step does), so the
    // "figures from this block only" rule holds; the market text is for the other paths.
    let marketText = dataPath === "sql"
      ? (fresh.block || "")
      : `${fresh.block ? fresh.block + "\n\n" : ""}MARKET INTELLIGENCE\n\n${ragContent}`;
    if (tier !== "free" && dataPath === "rag") {
      const { data: stats } = await supabase.rpc("execute_readonly_query", { query_text: LIVE_STATS_SQL });
      if (stats) marketText += `\n\nLIVE DATABASE CONTEXT:\nLive Database Overview: ${JSON.stringify(stats)}`;
    }

    const system = [assemblePrompt({ mode, tier, dataPath, components: "full" }).text, disclaimer ? disclaimerInstruction(disclaimer) : "", coverageNote(userMessage), runtime, marketText].filter((x) => x && x.trim()).join("\n\n");
    const finalUser = dataPath === "sql"
      ? { role: "user", content: sampleBlock
        ? `${userMessage}\n\n[SQL query executed]:\n${sql}\n\n[REID VERIFIED DATA -- source: live REID database queries. All figures in your response must be drawn from these blocks only]\n\n${sampleBlock}${attachmentBlock}`
        : `${userMessage}\n\n[SQL query executed]:\n${sql}\n\n[REID VERIFIED DATA -- source: live REID database query. All figures in your response must be drawn from this block only]:\n${JSON.stringify(rows, null, 2)}${attachmentBlock}` }
      : lastWithExtras;
    const modelMessages = [{ role: "system", content: system }, ...history, finalUser];

    const upstream = await callModel(apiKey, modelMessages, true);
    if (!upstream.ok || !upstream.body) {
      const err = gatewayError(upstream.status);
      if (err) return err;
      throw new Error(`AI gateway error: ${upstream.status}`);
    }

    const ctx: DataContext = {
      tier,
      userMessage: typedPrompt,
      previousReplies: history.filter((m: { role: string }) => m.role === "assistant").map((m: { content: string }) => String(m.content ?? "")),
      rows: contextRows.length ? contextRows : rows,
      sourceText: `${marketText}\n${scraped}\n${attachmentBlock}`,
      disclaimer,
    };
    const meta: ReplyMeta = {
      replyId: crypto.randomUUID(), conversationId, functionVersion: FUNCTION_VERSION, promptVersion: PROMPT_VERSION, mode, tier, dataPath,
    };

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(reidEvent({ type: "meta", reply_id: meta.replyId, prompt_version: PROMPT_VERSION, function_version: FUNCTION_VERSION }));
        const checker = new StreamChecker(ctx, (text) => controller.enqueue(textChunk(text)));
        let records: CheckRecord[];
        try {
          for await (const delta of readDeltas(upstream.body!)) {
            checker.push(delta);
            if (checker.leaked) break;
          }
          const streamed = checker.end();
          records = streamed.records;

          if (checker.leaked) {
            // D1 or A3: regenerate once with the finding stated, then strip anything still leaking.
            const stopId = checker.stopCheck ?? "D1";
            const note = {
              role: "system",
              content: stopId === "A3"
                ? a3RegenerationNote(checker.leakFindings)
                : `Your previous draft gave figures this user's plan does not include (${checker.leakFindings.join("; ")}). ` +
                  `The user is on ${tierCfg.displayName}. Rewrite the reply following the TIER ACCESS rules exactly: give only the figures this plan includes, with the plan notice where needed.`,
            };
            const regen = await callModel(apiKey, [...modelMessages, note], false);
            const regenText = regen.ok ? String((await regen.json()).choices?.[0]?.message?.content ?? "") : "";
            const checked = checkFinishedReply(regenText, ctx, { stripLeaks: true });
            records = checked.records.filter((r) => r.checkId !== stopId || r.outcome !== "pass")
              .concat([{ checkId: stopId, outcome: "regenerated", severity: "high", findings: checker.leakFindings }]);
            controller.enqueue(reidEvent({ type: "replace", content: checked.text }));
          }
        } catch (e) {
          console.error(`[${FUNCTION_VERSION}] stream error`, e);
          controller.enqueue(reidEvent({ type: "notice", code: "stream_interrupted" }));
          records = [];
        }
        if (records.length) await writeCheckLog(supabase, meta, records);
        controller.enqueue(DONE);
        controller.close();
      },
    });
    return new Response(stream, { headers: { ...corsHeaders, "Content-Type": "text/event-stream" } });
  } catch (e) {
    console.error(`[${FUNCTION_VERSION}] error`, e);
    return json(500, { error: e instanceof Error ? e.message : "Unknown error" });
  }
});
