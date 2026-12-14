// Pure validation for appraisal attachments, shared by the upload endpoint
// and its tests. A file is accepted only when its extension is allowed, its
// declared MIME type is one that extension may carry, and its leading bytes
// match the format the extension claims.

export const MAX_APPRAISAL_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

type SignatureKind = "pdf" | "jpeg" | "png" | "zip" | "ole2" | "text";

interface FileTypeRule {
  /** MIME types a browser may declare for this extension. */
  mimes: string[];
  /** Content type stored with the object. */
  contentType: string;
  signature: SignatureKind;
}

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const ODS = "application/vnd.oasis.opendocument.spreadsheet";

export const APPRAISAL_FILE_TYPES: Record<string, FileTypeRule> = {
  pdf: { mimes: ["application/pdf"], contentType: "application/pdf", signature: "pdf" },
  jpg: { mimes: ["image/jpeg", "image/jpg"], contentType: "image/jpeg", signature: "jpeg" },
  jpeg: { mimes: ["image/jpeg", "image/jpg"], contentType: "image/jpeg", signature: "jpeg" },
  png: { mimes: ["image/png"], contentType: "image/png", signature: "png" },
  csv: {
    mimes: ["text/csv", "application/csv", "application/vnd.ms-excel"],
    contentType: "text/csv",
    signature: "text",
  },
  xls: { mimes: ["application/vnd.ms-excel"], contentType: "application/vnd.ms-excel", signature: "ole2" },
  xlsx: { mimes: [XLSX], contentType: XLSX, signature: "zip" },
  ods: { mimes: [ODS], contentType: ODS, signature: "zip" },
};

const SIGNATURES: Record<Exclude<SignatureKind, "text">, number[]> = {
  pdf: [0x25, 0x50, 0x44, 0x46, 0x2d], // %PDF-
  jpeg: [0xff, 0xd8, 0xff],
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  zip: [0x50, 0x4b, 0x03, 0x04], // PK\x03\x04 (xlsx, ods)
  ole2: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], // legacy Excel
};

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  return signature.every((b, i) => bytes[i] === b);
}

/** Plain text: no NUL or other control bytes apart from tab, LF and CR. */
function looksLikeText(bytes: Uint8Array): boolean {
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b < 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d) return false;
    if (b === 0x7f) return false;
  }
  return true;
}

export function sanitizeFilename(name: string): string {
  const base = name.replace(/\\/g, "/").split("/").pop() ?? "file";
  return base.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "file";
}

export type AppraisalUploadCheck =
  | { ok: true; contentType: string }
  | { ok: false; error: "unsupported_file_type" | "file_content_mismatch" };

export function validateAppraisalUpload(
  fileName: string,
  declaredMime: string,
  bytes: Uint8Array,
): AppraisalUploadCheck {
  const ext = /\.([A-Za-z0-9]+)$/.exec(fileName)?.[1]?.toLowerCase() ?? "";
  const rule = Object.prototype.hasOwnProperty.call(APPRAISAL_FILE_TYPES, ext)
    ? APPRAISAL_FILE_TYPES[ext]
    : undefined;
  const mime = declaredMime.split(";")[0].trim().toLowerCase();
  // Both the extension and the MIME type must be allowed, and must agree.
  if (!rule || !rule.mimes.includes(mime)) {
    return { ok: false, error: "unsupported_file_type" };
  }
  const contentOk =
    rule.signature === "text"
      ? looksLikeText(bytes)
      : startsWith(bytes, SIGNATURES[rule.signature]);
  if (!contentOk) return { ok: false, error: "file_content_mismatch" };
  return { ok: true, contentType: rule.contentType };
}

/** Best available client address behind the platform's proxies. */
export function clientIp(headers: Headers): string {
  const direct = headers.get("cf-connecting-ip") ?? headers.get("x-real-ip");
  if (direct?.trim()) return direct.trim();
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}
