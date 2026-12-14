# Architecture rules

- Launch campaign totals are aggregated by a service-role-only database function behind the verified Wix admin endpoint, so visitor profiles are never exposed publicly.
- Campaign report downloads are audited when the public report endpoint successfully issues a signed URL, so anonymous requests are counted without trusting client-declared completion or identity.
- Campaign engagement rates use distinct visiting sessions as their denominator and downloading sessions as the download numerator, so repeat link requests do not inflate conversion.
- Campaign analytics uses a dedicated analytics tab and shared calculation/export helpers, so the platform overview remains separate from launch reporting.
- Chat messages carry an optional ISO timestamp captured at submission or the first reply chunk; admin display, copying and CSV use one WITA formatter, and legacy or seeded messages without recorded times are never backfilled with invented dates.- AI-generated market SQL runs through `execute_readonly_query`, owned by the no-login `reid_market_reader` role that can read only the market data tables, so a manipulated prompt cannot reach user or admin data; any new table the AI must query needs an explicit grant and read policy for that role.
- Appraisal attachments are accepted only when extension, declared MIME type and leading bytes agree (rules in `upload-appraisal-file/validation.ts`), with a per-IP hourly limit stored as hashed addresses, so the anonymous endpoint cannot be used to store disguised files or flood storage; the storage bucket's allowed types must match that list.
- The legacy multi-mode `chat` edge function is removed because it trusted a caller-supplied user ID; all chat goes through functions that verify the Wix token.
