-- Run app database. Paste this whole file into Supabase: SQL Editor > New query > Run.
-- Every table is locked so each signed-in person only ever sees their own rows (row level security).
-- It's safe to run more than once.

-- One row per session from data/plan.json, plus runs Louise adds herself.
create table if not exists planned_sessions (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week int not null,
  slot text not null check (slot in ('quality_a', 'quality_b', 'easy', 'long', 'race', 'manual')),
  session_date date not null,            -- the day it's on now, after drags
  planned_date date not null,            -- the day plan.json put it on
  prescription jsonb not null,           -- reps, bands, minutes from plan.json
  adjusted jsonb,                        -- set by the adaptive rules (stage 5)
  name text,                             -- for manual runs
  source text not null default 'plan' check (source in ('plan', 'manual')),
  status text not null default 'planned' check (status in ('planned', 'done', 'skipped')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists gym_sessions (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  session_date date not null,
  done boolean not null default false,
  legs_heavy boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Added 21 Dec 2026: what a gym session works, or, for a class, when and where it is.
alter table gym_sessions add column if not exists muscles text[];          -- empty means use the defaults for its name
alter table gym_sessions add column if not exists is_class boolean not null default false;
alter table gym_sessions add column if not exists class_time text;          -- "18:00"
alter table gym_sessions add column if not exists gym text;                 -- Howick, Auckland City, Newmarket
alter table gym_sessions add column if not exists room text;                -- Studio 1, Studio 2, Mind Body Studio or her own

-- Used from stage 2 on.
create table if not exists activities (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  activity_date date not null,
  distance_km numeric,
  time_s int,
  avg_pace_s_per_km int,
  avg_hr int,
  max_hr int,
  laps jsonb,
  source text not null check (source in ('garmin', 'manual')),
  external_id text,                      -- the intervals.icu activity id
  planned_session_id text references planned_sessions (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists session_results (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  planned_session_id text not null references planned_sessions (id) on delete cascade,
  activity_id text references activities (id) on delete set null,
  verdict text check (verdict in ('on_target', 'slightly_off', 'miss')),
  rep_verdicts jsonb,
  fade numeric,
  flags jsonb,
  rpe int check (rpe between 1 and 10),
  created_at timestamptz not null default now()
);

create table if not exists daily_checkins (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  checkin_date date not null,
  fatigue int check (fatigue between 1 and 5),
  sleep_hours numeric,
  niggle text check (niggle in ('none', 'mild', 'stop')),
  illness text check (illness in ('none', 'above_neck', 'below_neck', 'fever')),
  football_min int,
  football_type text check (football_type in ('match', 'training')),
  primary key (user_id, checkin_date)
);

create table if not exists adjustments (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rule_id text not null,
  planned_session_id text references planned_sessions (id) on delete set null,
  change jsonb not null,
  summary text not null,
  created_at timestamptz not null default now()
);

-- Keep updated_at current.
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists planned_sessions_touch on planned_sessions;
create trigger planned_sessions_touch before update on planned_sessions for each row execute function touch_updated_at();
drop trigger if exists gym_sessions_touch on gym_sessions;
create trigger gym_sessions_touch before update on gym_sessions for each row execute function touch_updated_at();

-- Row level security: only the owner can read or write.
do $$
declare t text;
begin
  foreach t in array array['planned_sessions', 'gym_sessions', 'activities', 'session_results', 'daily_checkins', 'adjustments'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "own rows" on %I', t);
    execute format('create policy "own rows" on %I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
