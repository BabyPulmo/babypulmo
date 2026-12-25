-- Baby Pulmo Supabase schema
-- Paste into Supabase SQL editor and run

-- Extensions
-- Kept out of `public` so their tables/functions are not exposed by the API.
create schema if not exists extensions;
create extension if not exists vector with schema extensions;
create extension if not exists postgis with schema extensions;
set search_path = public, extensions;

-- Caregivers (parents/guardians who use the system)
create table if not exists caregivers (
  id uuid primary key default gen_random_uuid(),
  whatsapp_number text unique not null,
  name text,
  district text,
  preferred_language text default 'bn',
  -- Onboarding profile the webhook persists/reads (ChildProfile in lib/types.ts):
  -- { ageMonths, sex, symptomDays?, fever? }. Written and read in lib/screening.ts.
  child_profile_json jsonb,
  created_at timestamptz default now()
);

-- Safety net for projects created before child_profile_json was added to the
-- CREATE above. Harmless on a fresh project.
alter table caregivers add column if not exists child_profile_json jsonb;

-- Location the caregiver shared over WhatsApp, used to find the nearest health worker
-- (lib/screening.ts).
alter table caregivers add column if not exists latitude double precision;
alter table caregivers add column if not exists longitude double precision;

-- Children (subjects being screened)
create table if not exists children (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid references caregivers(id) on delete cascade,
  name text,
  date_of_birth date,
  sex text check (sex in ('M', 'F', 'O')),
  created_at timestamptz default now()
);

-- CHWs (community health workers)
create table if not exists chws (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  whatsapp_number text unique not null,
  district text not null,
  location geography(point, 4326) not null,
  available boolean default true,
  rating numeric default 0,
  created_at timestamptz default now()
);

-- Audio recordings (raw uploads)
create table if not exists recordings (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid references caregivers(id),
  child_id uuid references children(id),
  storage_path text not null,        -- Supabase Storage key
  duration_sec numeric,
  sample_rate int,
  source text default 'whatsapp',    -- whatsapp | ivr | web
  created_at timestamptz default now()
);

-- Classifications (model output, immutable)
create table if not exists classifications (
  id uuid primary key default gen_random_uuid(),
  recording_id uuid references recordings(id) on delete cascade,
  predicted_class text not null,     -- pneumonia | bronchiolitis | asthma | croup | pertussis | normal | insufficient_quality
  confidence numeric not null,       -- 0..1
  class_probs jsonb,                 -- full softmax distribution
  heatmap_url text,                  -- Grad-CAM spectrogram
  model_version text,
  inference_ms int,
  created_at timestamptz default now()
);

-- Guidance (Claude-generated Bangla advice, grounded in RAG)
create table if not exists guidance (
  id uuid primary key default gen_random_uuid(),
  classification_id uuid references classifications(id) on delete cascade,
  bangla_text text not null,
  audio_url text,                    -- ElevenLabs Bangla audio
  retrieved_chunks jsonb,            -- {ids, titles, scores} of IMCI chunks used
  recommended_action text,           -- see_chw_now | see_doctor_24h | observe_24h | normal
  created_at timestamptz default now()
);

-- Alerts (CHW escalations — only created when rules-gated severity triggers)
create table if not exists alerts (
  id uuid primary key default gen_random_uuid(),
  classification_id uuid references classifications(id),
  caregiver_id uuid references caregivers(id),
  chw_id uuid references chws(id),
  child_id uuid references children(id),
  severity text not null check (severity in ('critical', 'high', 'moderate')),
  caregiver_location geography(point, 4326),
  status text default 'pending' check (status in ('pending', 'acknowledged', 'resolved', 'failed')),
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz default now()
);

-- true only for alerts created by the public /demo page or seed_demo.sql. These are
-- the only alerts an anonymous visitor may read (see policy below).
alter table alerts add column if not exists is_demo boolean not null default false;

-- WhatsApp message ids already handled (lib/idempotency.ts::claimMessage).
create table if not exists processed_messages (
  message_id text primary key,
  created_at timestamptz default now()
);

-- Immutable audit log of every interaction (responsible AI requirement)
create table if not exists audit_log (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  payload jsonb not null,
  recording_id uuid,
  classification_id uuid,
  caregiver_id uuid,
  created_at timestamptz default now()
);

-- WHO IMCI knowledge chunks for RAG
create table if not exists imci_chunks (
  id uuid primary key default gen_random_uuid(),
  source text not null,              -- who_imci | bd_dghs | unicef_pneumonia
  title text not null,
  age_range text,                    -- '0-2m' | '2m-5y' | etc
  body text not null,
  embedding vector(3072),            -- text-embedding-3-large
  created_at timestamptz default now()
);

-- Indexes
create index if not exists idx_chws_location on chws using gist (location);
create index if not exists idx_chws_available on chws (available) where available = true;
create index if not exists idx_alerts_status on alerts (status, severity);
-- NOTE: embedding is vector(3072) (OpenAI text-embedding-3-large). pgvector's
-- ivfflat AND hnsw indexes cap at 2000 dims for the `vector` type, so neither can
-- index this column directly. For the demo / seed-scale corpus a sequential scan is
-- fine. For production scale, switch to halfvec:
--   create index idx_imci_chunks_embedding on imci_chunks
--     using hnsw ((embedding::halfvec(3072)) halfvec_cosine_ops);
-- and cast in match_imci_chunks. Left unindexed here so the schema applies cleanly.

-- Nearest available CHW function (Haversine via PostGIS)
create or replace function find_nearest_chw(
  caregiver_lat numeric,
  caregiver_lon numeric
)
returns table (
  chw_id uuid,
  chw_name text,
  chw_whatsapp text,
  distance_km numeric
)
language sql
stable
set search_path = public, extensions
as $$
  select
    id as chw_id,
    name as chw_name,
    whatsapp_number as chw_whatsapp,
    round((st_distance(
      location::geography,
      st_setsrid(st_makepoint(caregiver_lon, caregiver_lat), 4326)::geography
    ) / 1000.0)::numeric, 2) as distance_km
  from chws
  where available = true
  order by location <-> st_setsrid(st_makepoint(caregiver_lon, caregiver_lat), 4326)::geography
  limit 1;
$$;

-- ─── Access control ─────────────────────────────────────────────────────────
-- Health data: deny by default. The server uses the service_role key, which
-- bypasses RLS, so it needs grants but no policies. Browser roles get nothing
-- except demo alerts.
alter table caregivers enable row level security;
alter table children enable row level security;
alter table chws enable row level security;
alter table recordings enable row level security;
alter table classifications enable row level security;
alter table guidance enable row level security;
alter table alerts enable row level security;
alter table audit_log enable row level security;
alter table imci_chunks enable row level security;
alter table processed_messages enable row level security;

-- Remove the old public-read policies if an earlier version of this file was run.
drop policy if exists "anon read alerts" on alerts;
drop policy if exists "anon read chws" on chws;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- The public /chw page (app/chw/page.tsx) has no login, so it sees demo alerts
-- only. Real alerts need an authenticated CHW policy before they can be shown.
drop policy if exists "public read demo alerts" on alerts;
create policy "public read demo alerts" on alerts for select to anon, authenticated using (is_demo);
grant select on alerts to anon, authenticated;

-- Realtime: stream new alerts to /chw (RLS applies to the stream too).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'alerts'
  ) then
    alter publication supabase_realtime add table alerts;
  end if;
end $$;

-- ─── Storage ────────────────────────────────────────────────────────────────
-- Private buckets; the server hands out short-lived signed URLs.
insert into storage.buckets (id, name, public) values
  ('recordings', 'recordings', false),
  ('lakehouse', 'lakehouse', false)
on conflict (id) do nothing;
