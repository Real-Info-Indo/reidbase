// Server-side upload endpoint for appraisal attachments.
//
// Replaces direct anon writes to the `appraisals` bucket. The client uploads
// one file per request (multipart/form-data). This function requires an
// allowed extension AND a matching MIME type, checks the file's leading bytes
// against that type, enforces the size limit and a per-IP hourly rate limit,
// then writes via the service-role key to a server-derived path so the caller
// cannot choose arbitrary keys.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  clientIp,
  MAX_APPRAISAL_FILE_BYTES,
  sanitizeFilename,
  validateAppraisalUpload,
} from "./validation.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const BUCKET = "appraisals";
const UPLOADS_PER_HOUR = 10;
const RATE_WINDOW_SECONDS = 60 * 60;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function jsonResponse(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...extra },
  });
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405);
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonResponse({ error: "invalid_form_data" }, 400);
  }

  const requestId = String(form.get("requestId") ?? "");
  if (!UUID_RE.test(requestId)) {
    return jsonResponse({ error: "invalid_request_id" }, 400);
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return jsonResponse({ error: "missing_file" }, 400);
  }
  if (file.size <= 0) {
    return jsonResponse({ error: "empty_file" }, 400);
  }
  if (file.size > MAX_APPRAISAL_FILE_BYTES) {
    return jsonResponse({ error: "file_too_large" }, 400);
  }

  const safeName = sanitizeFilename(file.name || "upload");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = validateAppraisalUpload(safeName, file.type || "", bytes);
  if (!check.ok) {
    return jsonResponse(
      {
        error: check.error,
        message:
          check.error === "file_content_mismatch"
            ? "File contents do not match the file type"
            : "Unsupported file type",
      },
      400,
    );
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // Per-IP rate limit. Only the hash of the address is stored.
  const ipHash = await sha256Hex(clientIp(req.headers));
  const { data: allowed, error: rateErr } = await supabase.rpc(
    "record_appraisal_upload_attempt",
    { p_ip_hash: ipHash, p_limit: UPLOADS_PER_HOUR, p_window_seconds: RATE_WINDOW_SECONDS },
  );
  if (rateErr) {
    console.error("appraisal upload rate check failed:", rateErr);
    return jsonResponse({ error: "rate_limit_unavailable", message: "Upload unavailable, try again shortly" }, 503);
  }
  if (allowed !== true) {
    return jsonResponse(
      { error: "rate_limited", message: "Upload limit reached, try again in an hour" },
      429,
      { "Retry-After": String(RATE_WINDOW_SECONDS) },
    );
  }

  const path = `appraisal-requests/${requestId}/${Date.now()}_${safeName}`;

  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: check.contentType, upsert: false });
  if (upErr) {
    console.error("appraisal upload failed:", upErr);
    return jsonResponse({ error: "upload_failed", message: upErr.message }, 500);
  }

  return jsonResponse({
    path,
    name: file.name,
    mimeType: check.contentType,
    size: file.size,
  });
});
