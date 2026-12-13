// Managed in code. Do not edit through Lovable.
//
// Writes live check results to public.reid_response_checks (supabase/migrations-pending/
// reid_response_checks.sql). Until Tom applies that table, inserts fail and results go to
// the function log instead, so a missing table never breaks a reply.

import type { CheckRecord } from "./checks/run.ts";

export interface ReplyMeta {
  replyId: string;
  conversationId?: string | null;
  functionVersion: string;
  promptVersion: string;
  mode: string;
  tier: string;
  dataPath: "rag" | "sql" | "sql_failed";
}

/** Minimal shape of the Supabase client used here, so this file has no import of its own. */
interface Inserter {
  from(table: string): { insert(rows: unknown[]): PromiseLike<{ error: { message: string } | null }> };
}

export function toRows(meta: ReplyMeta, records: CheckRecord[]) {
  return records.map((r) => ({
    reply_id: meta.replyId,
    conversation_id: meta.conversationId ?? null,
    function_version: meta.functionVersion,
    prompt_version: meta.promptVersion,
    mode: meta.mode,
    tier: meta.tier,
    data_path: meta.dataPath,
    check_id: r.checkId,
    outcome: r.outcome,
    severity: r.severity,
    block_type: r.blockType ?? null,
    // Excerpts are capped so the log never holds whole replies.
    findings: r.findings.slice(0, 10).map((f) => f.slice(0, 300)),
  }));
}

export async function writeCheckLog(db: Inserter, meta: ReplyMeta, records: CheckRecord[]): Promise<void> {
  const rows = toRows(meta, records);
  const notable = rows.filter((r) => r.outcome !== "pass" && r.outcome !== "not_applicable");
  try {
    const { error } = await db.from("reid_response_checks").insert(rows);
    if (error) throw new Error(error.message);
  } catch (e) {
    console.warn(`[reid-checks] log table unavailable (${(e as Error).message}); results follow`);
    console.log(JSON.stringify({ reid_checks: { ...meta, results: notable } }));
  }
}
