// The checks live beside the edge function code so Deno can bundle them:
// supabase/functions/_shared/reid-v4/checks/. This file keeps the brief's checks/ path
// working for the eval harness and tests.
export * from "../supabase/functions/_shared/reid-v4/checks/text.ts";
