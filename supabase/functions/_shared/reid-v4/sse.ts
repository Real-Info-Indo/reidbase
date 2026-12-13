// Managed in code. Do not edit through Lovable.
//
// Server-sent events in and out. The model gateway streams OpenAI-style chunks; the browser
// receives the same chunk shape for text, plus "reid" events of its own:
//   {"reid":{"type":"meta","reply_id":"...","prompt_version":"...","function_version":"..."}}   first event
//   {"reid":{"type":"replace","content":"..."}}                       a regenerated reply replaces what was shown
//   {"reid":{"type":"notice","code":"..."}}                            a check outcome the UI may want to show
// Today's front end reads only choices[0].delta.content and ignores the rest; the Phase 4 front end
// handles the reid events.

const enc = new TextEncoder();

export function textChunk(content: string): Uint8Array {
  return enc.encode(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content } }] })}\n\n`);
}

export function reidEvent(event: Record<string, unknown>): Uint8Array {
  return enc.encode(`data: ${JSON.stringify({ reid: event })}\n\n`);
}

export const DONE = enc.encode("data: [DONE]\n\n");

/** Read an OpenAI-style SSE body and yield the text deltas. */
export async function* readDeltas(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) !== -1) {
      let line = buf.slice(0, nl);
      buf = buf.slice(nl + 1);
      if (line.endsWith("\r")) line = line.slice(0, -1);
      if (!line.startsWith("data: ")) continue;
      const json = line.slice(6).trim();
      if (json === "[DONE]") return;
      try {
        const content = JSON.parse(json).choices?.[0]?.delta?.content;
        if (typeof content === "string" && content) yield content;
      } catch {
        // A complete line that is not JSON: skip it rather than stall the stream.
        console.warn("[reid-sse] skipped malformed line");
      }
    }
  }
}
