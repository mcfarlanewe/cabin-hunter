-- ============================================================
-- Cabin Hunter — Supabase Schema
-- Run this entire file in the Supabase SQL Editor
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. TABLES
-- ────────────────────────────────────────────────────────────

create table if not exists public.listings (
  id                  uuid primary key default gen_random_uuid(),
  address             text not null,
  price               integer,
  url                 text,
  photos              text[] default '{}',
  bedrooms            integer default 0,
  land_size           numeric,
  land_size_unit      text default 'sqm' check (land_size_unit in ('sqm', 'ha')),
  fireplace           boolean default false,
  near_water          boolean default false,
  wooded              boolean default false,
  region              text default 'other' check (region in (
                        'blue_mountains', 'southern_highlands', 'kangaroo_valley',
                        'hunter_valley', 'central_coast', 'snowy_mountains', 'other'
                      )),
  status              text default 'watching' check (status in (
                        'watching', 'enquired', 'visited', 'passed', 'offer_made'
                      )),
  drive_time_minutes  integer,
  domain_listing_id   text,
  score               integer,
  added_by            uuid references auth.users(id) on delete set null,
  created_at          timestamptz default now(),
  updated_at          timestamptz default now()
);

create table if not exists public.notes (
  id                  uuid primary key default gen_random_uuid(),
  listing_id          uuid not null references public.listings(id) on delete cascade,
  user_id             uuid not null references auth.users(id) on delete cascade,
  user_display_name   text not null default '',
  content             text not null,
  created_at          timestamptz default now()
);

create table if not exists public.votes (
  id                  uuid primary key default gen_random_uuid(),
  listing_id          uuid not null references public.listings(id) on delete cascade,
  user_id             uuid not null references auth.users(id) on delete cascade,
  vote                text not null check (vote in ('love', 'like', 'pass')),
  created_at          timestamptz default now(),
  unique (listing_id, user_id)
);

create table if not exists public.checklists (
  id                  uuid primary key default gen_random_uuid(),
  listing_id          uuid not null unique references public.listings(id) on delete cascade,
  water_source        boolean default false,
  septic              boolean default false,
  mobile_signal       boolean default false,
  internet            boolean default false,
  bal_rating          boolean default false,
  flood_zone          boolean default false,
  council_zoning      boolean default false,
  pest_inspection     boolean default false,
  strata              boolean default false,
  nearest_town        boolean default false,
  water_access        boolean default false,
  notes               text default '',
  updated_at          timestamptz,
  updated_by          uuid references auth.users(id) on delete set null
);

-- ────────────────────────────────────────────────────────────
-- 2. UPDATED_AT TRIGGER
-- ────────────────────────────────────────────────────────────

create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_updated_at on public.listings;
create trigger set_updated_at
  before update on public.listings
  for each row execute function public.handle_updated_at();

drop trigger if exists set_checklist_updated_at on public.checklists;
create trigger set_checklist_updated_at
  before update on public.checklists
  for each row execute function public.handle_updated_at();

-- ────────────────────────────────────────────────────────────
-- 3. INDEXES
-- ────────────────────────────────────────────────────────────

create index if not exists idx_notes_listing_id    on public.notes(listing_id);
create index if not exists idx_votes_listing_id    on public.votes(listing_id);
create index if not exists idx_votes_user_id       on public.votes(user_id);
create index if not exists idx_checklists_listing  on public.checklists(listing_id);
create index if not exists idx_listings_added_by   on public.listings(added_by);
create index if not exists idx_listings_status     on public.listings(status);
create index if not exists idx_listings_region     on public.listings(region);

-- ────────────────────────────────────────────────────────────
-- 4. ROW LEVEL SECURITY
-- ────────────────────────────────────────────────────────────

alter table public.listings   enable row level security;
alter table public.notes      enable row level security;
alter table public.votes      enable row level security;
alter table public.checklists enable row level security;

-- ── listings ──────────────────────────────────────────────

-- Any authenticated user can read all listings
create policy "listings_select" on public.listings
  for select to authenticated using (true);

-- Any authenticated user can insert (they become added_by)
create policy "listings_insert" on public.listings
  for insert to authenticated with check (auth.uid() = added_by);

-- Only the adder can update their listing
create policy "listings_update" on public.listings
  for update to authenticated using (auth.uid() = added_by);

-- Only the adder can delete their listing
create policy "listings_delete" on public.listings
  for delete to authenticated using (auth.uid() = added_by);

-- ── notes ─────────────────────────────────────────────────

create policy "notes_select" on public.notes
  for select to authenticated using (true);

create policy "notes_insert" on public.notes
  for insert to authenticated with check (auth.uid() = user_id);

-- Only the author can delete their note
create policy "notes_delete" on public.notes
  for delete to authenticated using (auth.uid() = user_id);

-- ── votes ─────────────────────────────────────────────────

-- Votes SELECT is restricted: you can only see your own vote
-- (The combined result is computed on the client only when both rows exist)
create policy "votes_select_own" on public.votes
  for select to authenticated using (auth.uid() = user_id);

create policy "votes_insert" on public.votes
  for insert to authenticated with check (auth.uid() = user_id);

-- Owner can update (change their vote)
create policy "votes_update" on public.votes
  for update to authenticated using (auth.uid() = user_id);

-- Owner can delete (retract vote)
create policy "votes_delete" on public.votes
  for delete to authenticated using (auth.uid() = user_id);

-- ── checklists ────────────────────────────────────────────

-- Any authenticated user can read/write checklists (shared checklist per listing)
create policy "checklists_select" on public.checklists
  for select to authenticated using (true);

create policy "checklists_insert" on public.checklists
  for insert to authenticated with check (true);

create policy "checklists_update" on public.checklists
  for update to authenticated using (true);

-- ────────────────────────────────────────────────────────────
-- 5. REALTIME
-- ────────────────────────────────────────────────────────────

-- Enable realtime replication for all four tables.
-- In the Supabase dashboard you can also do this via
-- Database → Replication → Realtime → toggle each table on.

alter publication supabase_realtime add table public.listings;
alter publication supabase_realtime add table public.notes;
alter publication supabase_realtime add table public.votes;
alter publication supabase_realtime add table public.checklists;

-- ────────────────────────────────────────────────────────────
-- 6. HELPER RPCs (security definer — bypass RLS for safe aggregates)
-- ────────────────────────────────────────────────────────────

-- Returns the total vote count for a listing (without exposing individual votes)
create or replace function public.get_listing_vote_count(p_listing_id uuid)
returns integer language sql security definer as $$
  select count(*)::integer from public.votes where listing_id = p_listing_id;
$$;

-- Returns the OTHER user's vote ONLY when both users have already voted.
-- Never exposes the partner vote if only one person has voted.
create or replace function public.get_other_vote(p_listing_id uuid, p_user_id uuid)
returns text language sql security definer as $$
  select vote from public.votes
  where listing_id = p_listing_id
    and user_id != p_user_id
    and (select count(*) from public.votes where listing_id = p_listing_id) >= 2
  limit 1;
$$;

-- Returns vote counts aggregated across all listings (for tracker page badges)
create or replace function public.get_all_vote_counts()
returns table(listing_id uuid, vote_count integer) language sql security definer as $$
  select listing_id, count(*)::integer as vote_count from public.votes group by listing_id;
$$;
