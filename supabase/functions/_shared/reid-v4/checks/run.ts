// Managed in code. Do not edit through Lovable.
//
// Runs the live checks (A, C, D, L) on a reply. Two entry points:
//  - StreamChecker: sentence-buffered, for the streaming edge function (Tom, 12 December 2026).
//    Prose goes out one sentence at a time, after D1 and the mechanical fixes. Fenced blocks are
//    held until they close, then checked whole. On a D1 prose leak the stream stops and the caller
//    regenerates the reply.
//  - checkFinishedReply: the same checks on a complete reply (regeneration, eval harness, tests).
// Every live check is reported once per reply, pass or not, for the check log.

import { applyProseFixes } from "./fixes.ts";
import { runTextChecks } from "./text.ts";
import { type Block, type ComponentEvent, checkBlock, ComponentLimiter, serialiseBlock } from "./components.ts";
import {
  type DataContext, type DataEvent, checkBlockD1, checkBlockD2, checkBlockD6, checkBlockD8, checkD3, checkD5, checkD7,
  checkSentenceD1, knownNumbers, truncateRecords,
} from "./data.ts";

export const LIVE_CHECK_IDS = [
  "A1", "A2", "C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8",
  "D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8",
  "L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8", "L9",
] as const;
export type LiveCheckId = (typeof LIVE_CHECK_IDS)[number];

export type Outcome = "pass" | "fail" | "fixed" | "dropped" | "trimmed" | "marked" | "regenerated" | "not_applicable";

export interface CheckRecord {
  checkId: LiveCheckId;
  outcome: Outcome;
  severity: "low" | "high";
  findings: string[];
  /** Component type, for dropped or changed components. */
  blockType?: string;
}

/** Severity per the brief: D1, D2 and L9 are logged high; everything else low. */
const HIGH = new Set<string>(["D1", "D2", "L9"]);
/** Checks that only apply when the reply has components. */
const COMPONENT_CHECKS = new Set<string>(["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "D2", "D4", "D6", "D7", "D8"]);

/** Collects events during a reply and turns them into one record per live check. */
class Recorder {
  private events: CheckRecord[] = [];
  add(checkId: string, outcome: Outcome, findings: string[], blockType?: string) {
    this.events.push({ checkId: checkId as LiveCheckId, outcome, severity: HIGH.has(checkId) ? "high" : "low", findings, blockType });
  }
  fromComponent(e: ComponentEvent) { this.add(e.id, e.outcome, e.findings, e.blockType); }
  fromData(e: DataEvent) { this.add(e.id, e.outcome === "regenerate" ? "regenerated" : e.outcome, e.findings); }
  /** One record per live check: the events found, or a single pass / not applicable. */
  records(hadBlocks: boolean): CheckRecord[] {
    const out: CheckRecord[] = [];
    for (const id of LIVE_CHECK_IDS) {
      const mine = this.events.filter((e) => e.checkId === id);
      if (mine.length) out.push(...mine);
      else out.push({ checkId: id, outcome: !hadBlocks && COMPONENT_CHECKS.has(id) ? "not_applicable" : "pass", severity: HIGH.has(id) ? "high" : "low", findings: [] });
    }
    return out;
  }
}

/** Checks on a finished prose-and-blocks reply that do not change it: L3, L4, L6, L8, L9, A1, A2, D3, D5, D7. */
function detectOnly(rec: Recorder, text: string, ctx: DataContext, kept: Block[], known: number[]) {
  for (const r of runTextChecks(text)) {
    if (["L1", "L2", "L5", "L7"].includes(r.id)) {
      // Fixed in the prose already; anything left is inside a component or a bare domain name.
      if (!r.pass) rec.add(r.id, "fail", r.findings);
      continue;
    }
    if (!r.pass) rec.add(r.id, "fail", r.findings);
  }
  const d3 = checkD3(text, ctx, known);
  if (d3.length) rec.add("D3", "fail", d3);
  const d5 = checkD5(text, ctx.previousReplies);
  if (d5.length) rec.add("D5", "fail", d5);
  const d7 = checkD7(text, kept);
  if (d7.length) rec.add("D7", "fail", d7);
}

/** Block-level checks shared by the stream and the finished-reply path. Returns the block to emit, or null. */
function processBlock(b: Block, ctx: DataContext, limiter: ComponentLimiter, rec: Recorder, known: number[]): Block | null {
  const c = checkBlock(b, ctx.tier);
  c.events.forEach((e) => rec.fromComponent(e));
  if (!c.block) return null;
  const blk = c.block;
  const d1 = checkBlockD1(blk, ctx.tier);
  if (d1.length) { rec.add("D1", "dropped", d1, String(blk.data?.type)); return null; }
  const d2 = checkBlockD2(blk, ctx, known);
  if (d2.length) { rec.add("D2", "dropped", d2, String(blk.data?.type)); return null; }
  const d8 = checkBlockD8(blk, ctx.userMessage);
  if (d8.length) { rec.add("D8", "dropped", d8, String(blk.data?.type)); return null; }
  const d6 = checkBlockD6(blk, ctx.rows);
  if (d6 === "drop") { rec.add("D6", "dropped", ["sample below the minimum count"], String(blk.data?.type)); return null; }
  if (d6 === "low_confidence" && blk.data) { blk.data.low_confidence = true; rec.add("D6", "marked", ["low-confidence sample"], String(blk.data.type)); }
  const d4 = truncateRecords(blk);
  if (d4.length) rec.add("D4", "trimmed", d4, "property_record_card");
  const over = limiter.admit(blk);
  if (over) { rec.fromComponent(over); return null; }
  return blk;
}

function parseBlock(lang: string, body: string): Block {
  let data: Record<string, unknown> | null = null;
  try { const p = JSON.parse(body.trim()); data = p && typeof p === "object" && !Array.isArray(p) ? p : null; } catch { /* null */ }
  return { lang: lang as Block["lang"], raw: body, data };
}

export interface FinishedResult {
  text: string;
  records: CheckRecord[];
  /** True if a prose sentence still leaks tier-gated data (D1). */
  leak: boolean;
  leakFindings: string[];
}

/**
 * All live checks on a complete reply. With stripLeaks, sentences that leak tier-gated data are
 * removed (the last resort after one regeneration, per the brief).
 */
export function checkFinishedReply(reply: string, ctx: DataContext, opts: { stripLeaks?: boolean } = {}): FinishedResult {
  const rec = new Recorder();
  const known = knownNumbers(ctx);
  const limiter = new ComponentLimiter();
  const kept: Block[] = [];
  let hadBlocks = false;
  let leak = false;
  const leakFindings: string[] = [];
  const parts = reply.split(/(```(?:reid-visual|chart)[ \t]*\n[\s\S]*?\n?```)/g);
  const out: string[] = [];
  const fixes: Record<string, string[]> = {};
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (i % 2 === 1) {
      hadBlocks = true;
      const m = part.match(/^```(reid-visual|chart)[ \t]*\n([\s\S]*?)\n?```$/)!;
      const blk = processBlock(parseBlock(m[1], m[2]), ctx, limiter, rec, known);
      if (blk) { kept.push(blk); out.push(serialiseBlock(blk)); }
      continue;
    }
    const lines = part.split(/(\n)/);
    const kept_lines = lines.map((line) => {
      if (line === "\n" || !line.trim()) return line;
      const sentences = line.match(/(?:[^.!?]|[.!?]+(?!["')\]]*(?:\s|$)))+(?:[.!?]+["')\]]*)?\s*|[.!?]+\s*/g) ?? [line];
      return sentences.map((s) => {
        const d1 = checkSentenceD1(s, ctx.tier);
        if (d1.leak) { leak = true; leakFindings.push(...d1.findings); if (opts.stripLeaks) return ""; }
        else if (d1.ambiguous) rec.add("D1", "fail", d1.findings);
        const f = applyProseFixes(s);
        for (const a of f.applied) (fixes[a.id] ??= []).push(...a.changes);
        return f.text;
      }).join("");
    });
    out.push(kept_lines.join(""));
  }
  for (const [id, changes] of Object.entries(fixes)) rec.add(id, "fixed", changes);
  const text = out.join("").replace(/\n{3,}/g, "\n\n").trim();
  if (leak) rec.add("D1", opts.stripLeaks ? "fixed" : "fail", leakFindings);
  detectOnly(rec, text, ctx, kept, known);
  return { text, records: rec.records(hadBlocks), leak: leak && !opts.stripLeaks, leakFindings };
}

/**
 * Sentence-buffered checker for a streaming reply. Feed it model deltas with push(); it calls
 * emit() with checked text. When a prose sentence leaks tier-gated data it stops emitting and
 * sets `leaked`; the caller then regenerates and sends a replacement.
 */
export class StreamChecker {
  private buf = "";
  private inBlock: { lang: string } | null = null;
  private emitted = "";
  private readonly rec = new Recorder();
  private readonly limiter = new ComponentLimiter();
  private readonly known: number[];
  private readonly kept: Block[] = [];
  private readonly fixes: Record<string, string[]> = {};
  private hadBlocks = false;
  leaked = false;
  leakFindings: string[] = [];

  private readonly ctx: DataContext;
  private readonly emit: (text: string) => void;

  constructor(ctx: DataContext, emit: (text: string) => void) {
    this.ctx = ctx;
    this.emit = emit;
    this.known = knownNumbers(ctx);
  }

  push(delta: string) {
    if (this.leaked) return;
    this.buf += delta;
    this.drain(false);
  }

  /** Call when the model stream ends. Returns the records for the check log. */
  end(): { text: string; records: CheckRecord[] } {
    if (!this.leaked) this.drain(true);
    for (const [id, changes] of Object.entries(this.fixes)) this.rec.add(id, "fixed", changes);
    if (this.leaked) this.rec.add("D1", "regenerated", this.leakFindings);
    detectOnly(this.rec, this.emitted, this.ctx, this.kept, this.known);
    return { text: this.emitted, records: this.rec.records(this.hadBlocks) };
  }

  private out(text: string) {
    if (!text) return;
    this.emitted += text;
    this.emit(text);
  }

  /** D1 then the mechanical fixes on each sentence, then send. Returns false if a sentence leaked. */
  private sendSentences(sentences: string[]): boolean {
    for (const s of sentences) {
      const d1 = checkSentenceD1(s, this.ctx.tier);
      if (d1.leak) { this.leaked = true; this.leakFindings.push(...d1.findings); return false; }
      if (d1.ambiguous) this.rec.add("D1", "fail", d1.findings);
      const f = applyProseFixes(s);
      for (const a of f.applied) (this.fixes[a.id] ??= []).push(...a.changes);
      this.out(f.text);
    }
    return true;
  }

  private drain(final: boolean) {
    while (!this.leaked) {
      if (this.inBlock) {
        const close = this.buf.indexOf("```");
        if (close === -1) {
          if (final) { this.rec.add("C1", "dropped", ["block did not close before the reply ended"], this.inBlock.lang); this.buf = ""; this.inBlock = null; }
          return;
        }
        const body = this.buf.slice(0, close);
        this.buf = this.buf.slice(close + 3);
        const blk = processBlock(parseBlock(this.inBlock.lang, body), this.ctx, this.limiter, this.rec, this.known);
        this.inBlock = null;
        // Newlines around the block pass through as the model wrote them, so the output does not
        // depend on where chunk boundaries fall.
        if (blk) { this.kept.push(blk); this.out(serialiseBlock(blk)); }
        continue;
      }
      const fence = this.buf.match(/```(reid-visual|chart)[ \t]*\n/);
      const openFence = this.buf.indexOf("```");
      // Any other fenced block (```json, a bare ```) is not prose and not a component: pass it through as is.
      if (openFence !== -1 && (!fence || fence.index! > openFence)) {
        const nl = this.buf.indexOf("\n", openFence);
        if (nl !== -1) {
          const close = this.buf.indexOf("```", nl);
          if (close === -1 && !final) {
            const { complete, rest } = completeSentences(this.buf.slice(0, openFence), true);
            if (!this.sendSentences(complete)) return;
            this.buf = rest + this.buf.slice(openFence);
            return;
          }
          const before = this.buf.slice(0, openFence);
          const end = close === -1 ? this.buf.length : close + 3;
          const { complete } = completeSentences(before, true);
          if (!this.sendSentences(complete)) return;
          this.out(this.buf.slice(openFence, end));
          this.buf = this.buf.slice(end);
          continue;
        }
      }
      // Prose available up to the next fence (or a possible fence start we cannot read yet).
      let proseEnd = fence ? fence.index! : openFence !== -1 ? openFence : this.buf.length;
      if (!fence && !final) {
        // Hold back a trailing "`" or "``" that may become a fence.
        const tail = this.buf.slice(-2);
        if (openFence === -1 && /`$/.test(tail)) proseEnd = this.buf.length - (tail === "``" ? 2 : 1);
      }
      const prose = this.buf.slice(0, proseEnd);
      const { complete, rest } = completeSentences(prose, final || !!fence);
      if (!this.sendSentences(complete)) return;
      this.buf = rest + this.buf.slice(proseEnd);
      if (fence && rest === "" && this.buf.startsWith(fence[0])) {
        this.hadBlocks = true;
        this.inBlock = { lang: fence[1] };
        this.buf = this.buf.slice(fence[0].length);
        continue;
      }
      if (openFence !== -1 && !fence && !final) return; // a fence is opening; wait for its language line
      if (final && this.buf) { this.sendSentences([this.buf]); this.buf = ""; }
      return;
    }
  }
}

/**
 * Split buffered prose into complete sentences and the unfinished rest. A sentence is complete at
 * a newline, or at . ! ? followed by whitespace. With flush, everything is complete.
 */
export function completeSentences(prose: string, flush: boolean): { complete: string[]; rest: string } {
  const complete: string[] = [];
  const re = /[^\n]*?(?:[.!?]+["')\]]*[ \t]+|\n+)/y;
  let i = 0;
  while (i < prose.length) {
    re.lastIndex = i;
    const m = re.exec(prose);
    if (!m || !m[0]) break;
    complete.push(m[0]);
    i = re.lastIndex;
  }
  let rest = prose.slice(i);
  if (flush && rest) { complete.push(rest); rest = ""; }
  return { complete, rest };
}
