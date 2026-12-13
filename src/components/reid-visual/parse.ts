// Managed in code. Do not edit through Lovable.
//
// Splits an assistant reply into prose and reid-visual components (Response Make-up Brief
// Section 4). Each block is validated with the same code the server checks use
// (supabase/functions/_shared/reid-v4/checks/components.ts), so the two cannot drift apart.
// Invalid blocks are dropped and the prose stands alone. A block still streaming shows a
// placeholder. ```chart``` blocks stay in the prose for the existing chart renderer.
import { type Block, checkBlock, ComponentLimiter } from "../../../supabase/functions/_shared/reid-v4/checks/components.ts";

export type ReplySegment =
  | { kind: "prose"; text: string }
  | { kind: "component"; data: Record<string, unknown> }
  | { kind: "pending" };

/** Tier ids the checks know; the app's legacy "member" means free. */
export function normaliseTier(tier: string | undefined): string {
  return !tier || tier === "member" ? "free" : tier;
}

const FENCE = /```reid-visual[ \t]*\n([\s\S]*?)\n?```/g;
const OPEN_FENCE = /```reid-visual[^\n]*(?:\n[\s\S]*)?$/;

export function splitReply(content: string, tier?: string, streaming = false): ReplySegment[] {
  const t = normaliseTier(tier);
  const out: ReplySegment[] = [];
  const limiter = new ComponentLimiter();
  const pushProse = (text: string) => { if (text.trim()) out.push({ kind: "prose", text }); };
  let last = 0;
  for (const m of content.matchAll(FENCE)) {
    pushProse(content.slice(last, m.index));
    last = m.index! + m[0].length;
    let data: Record<string, unknown> | null = null;
    try {
      const parsed = JSON.parse(m[1].trim());
      data = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
    } catch { /* dropped below */ }
    const block: Block = { lang: "reid-visual", raw: m[1], data };
    const checked = checkBlock(block, t);
    if (!checked.block || limiter.admit(checked.block)) continue;
    out.push({ kind: "component", data: checked.block.data! });
  }
  const rest = content.slice(last);
  const open = rest.match(OPEN_FENCE);
  if (open) {
    pushProse(rest.slice(0, open.index));
    if (streaming) out.push({ kind: "pending" });
  } else pushProse(rest);
  return out;
}

/** Removes reid-visual blocks, for copy, share and PDF, which carry the prose only. */
export function stripVisualBlocks(md: string): string {
  return md.replace(/```reid-visual[^\n]*\n[\s\S]*?(?:```|$)\n?/g, "").replace(/\n{3,}/g, "\n\n");
}
