-- REID AI v4 live check log (Response Make-up Brief Section 7; brief Phase 3).
-- NOT APPLIED. Kept outside supabase/migrations so nothing runs it on merge.
-- Tom reviews this design at the Phase 3 gate and applies it himself.
--
-- One row per live check per reply: 27 checks (A1-A2, C1-C8, D1-D8, L1-L9), pass or not, so
-- daily failure rates can be computed per check, mode and tier (brief Section 8, step 7).
-- No user identifiers are stored. Findings hold short excerpts of the AI's reply, never the user's message.

create table if not exists public.reid_response_checks (
  id               bigint generated always as identity primary key,
  created_at       timestamptz not null default now(),
  reply_id         uuid        not null,
  conversation_id  text,
  function_version text        not null,          -- for example 'reid-chat-v2'
  prompt_version   text        not null,          -- hash of prompts and config (PROMPT_VERSION)
  mode             text        not null check (mode in ('data-analyst','sales-assistant','marketing-assistant','portfolio-analyst')),
  tier             text        not null check (tier in ('free','reid_base','reid_base_pro','enterprise')),
  data_path        text        not null check (data_path in ('rag','sql','sql_failed')),
  check_id         text        not null,
  outcome          text        not null check (outcome in ('pass','fail','fixed','dropped','trimmed','marked','regenerated','not_applicable')),
  severity         text        not null check (severity in ('low','high')),
  block_type       text,
  findings         jsonb       not null default '[]'::jsonb
);

create index if not exists reid_response_checks_created_idx on public.reid_response_checks (created_at);
create index if not exists reid_response_checks_check_idx   on public.reid_response_checks (check_id, outcome, created_at);
create index if not exists reid_response_checks_reply_idx   on public.reid_response_checks (reply_id);

-- Written only by the edge function with the service role. No browser access.
alter table public.reid_response_checks enable row level security;
revoke all on public.reid_response_checks from anon, authenticated;

-- Daily rates per check, for monitoring after a release.
create or replace view public.reid_response_checks_daily
with (security_invoker = true) as
select
  date_trunc('day', created_at)                                              as day,
  function_version,
  prompt_version,
  mode,
  tier,
  check_id,
  count(*) filter (where outcome <> 'not_applicable')                        as applicable,
  count(*) filter (where outcome = 'pass')                                   as passed,
  count(*) filter (where outcome in ('fail','regenerated'))                  as failed,
  count(*) filter (where outcome in ('fixed','dropped','trimmed','marked'))  as corrected,
  count(*) filter (where severity = 'high' and outcome not in ('pass','not_applicable')) as high_severity
from public.reid_response_checks
group by 1, 2, 3, 4, 5, 6;

revoke all on public.reid_response_checks_daily from anon, authenticated;
