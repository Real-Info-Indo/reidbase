import { describe, it, expect } from "vitest";
import {
  clientIp,
  validateAppraisalUpload,
} from "../../supabase/functions/upload-appraisal-file/validation";

const bytes = (...b: number[]) => new Uint8Array(b);
const text = (s: string) => new TextEncoder().encode(s);

const PDF = text("%PDF-1.7\n...");
const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00);
const ZIP = bytes(0x50, 0x4b, 0x03, 0x04, 0x14, 0x00);
const OLE2 = bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00);
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const ODS_MIME = "application/vnd.oasis.opendocument.spreadsheet";

describe("appraisal upload: MIME type and extension must both be allowed", () => {
  it("accepts each allowed type when extension, MIME and contents agree", () => {
    const cases: Array<[string, string, Uint8Array]> = [
      ["plan.pdf", "application/pdf", PDF],
      ["villa.jpg", "image/jpeg", JPEG],
      ["villa.JPEG", "image/jpeg", JPEG],
      ["site.png", "image/png", PNG],
      ["costs.csv", "text/csv", text("item,usd\nroof,1200\r\n")],
      ["costs.csv", "application/vnd.ms-excel", text("item;usd\ncaf\u00e9;5\n")],
      ["costs.xls", "application/vnd.ms-excel", OLE2],
      ["costs.xlsx", XLSX_MIME, ZIP],
      ["costs.ods", ODS_MIME, ZIP],
    ];
    for (const [name, mime, data] of cases) {
      expect(validateAppraisalUpload(name, mime, data), name).toMatchObject({ ok: true });
    }
  });

  it("rejects an allowed MIME type with a disallowed extension", () => {
    expect(validateAppraisalUpload("page.html", "application/pdf", PDF)).toEqual({
      ok: false,
      error: "unsupported_file_type",
    });
  });

  it("rejects an allowed extension with a disallowed or missing MIME type", () => {
    for (const mime of ["text/html", "application/octet-stream", ""]) {
      expect(validateAppraisalUpload("plan.pdf", mime, PDF)).toEqual({
        ok: false,
        error: "unsupported_file_type",
      });
    }
  });

  it("rejects an extension paired with another type's MIME", () => {
    expect(validateAppraisalUpload("villa.png", "application/pdf", PNG).ok).toBe(false);
  });

  it("rejects WebP and other formats that are not on the list", () => {
    expect(validateAppraisalUpload("villa.webp", "image/webp", text("RIFF0000WEBP")).ok).toBe(false);
    expect(validateAppraisalUpload("run.exe", "application/x-msdownload", bytes(0x4d, 0x5a)).ok).toBe(false);
  });
});

describe("appraisal upload: first bytes must match the declared type", () => {
  it("rejects files whose contents are a different format", () => {
    const cases: Array<[string, string, Uint8Array]> = [
      ["plan.pdf", "application/pdf", text("<html><script>alert(1)</script>")],
      ["villa.jpg", "image/jpeg", PNG],
      ["site.png", "image/png", JPEG],
      ["costs.xlsx", XLSX_MIME, OLE2],
      ["costs.xls", "application/vnd.ms-excel", ZIP],
      ["costs.ods", ODS_MIME, PDF],
      ["costs.csv", "text/csv", bytes(0x4d, 0x5a, 0x00, 0x03)],
    ];
    for (const [name, mime, data] of cases) {
      expect(validateAppraisalUpload(name, mime, data), name).toEqual({
        ok: false,
        error: "file_content_mismatch",
      });
    }
  });

  it("rejects a file shorter than its signature", () => {
    expect(validateAppraisalUpload("plan.pdf", "application/pdf", text("%PD")).ok).toBe(false);
  });
});

describe("appraisal upload: client address", () => {
  it("prefers the platform header, then the first forwarded address", () => {
    expect(clientIp(new Headers({ "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "9.9.9.9" }))).toBe("1.1.1.1");
    expect(clientIp(new Headers({ "x-forwarded-for": "2.2.2.2, 10.0.0.1" }))).toBe("2.2.2.2");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
