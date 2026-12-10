-- Core OTT catalogue: categories, programmes, episodes and per-user watch progress.
create table if not exists public.ott_categories (
 id uuid primary key default gen_random_uuid(),
 name_ta text not null, name_en text not null default '',
 slug text not null unique, description text not null default '',
 poster_url text, sort_order integer not null default 0,
 is_published boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.ott_programs (
 id uuid primary key default gen_random_uuid(),
 category_id uuid references public.ott_categories(id) on delete set null,
 title_ta text not null, title_en text not null default '',
 slug text not null unique, synopsis_ta text not null default '', synopsis_en text not null default '',
 poster_url text, trailer_url text, content_rating text not null default 'U',
 is_featured boolean not null default false,
 status text not null default 'draft' check (status in ('draft','published','archived')),
 sort_order integer not null default 0, published_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id) on delete set null
);
create table if not exists public.ott_episodes (
 id uuid primary key default gen_random_uuid(),
 program_id uuid not null references public.ott_programs(id) on delete cascade,
 episode_number integer not null check (episode_number > 0),
 title_ta text not null, title_en text not null default '',
 description_ta text not null default '', description_en text not null default '',
 video_url text, thumbnail_url text, duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
 status text not null default 'draft' check (status in ('draft','published','archived')),
 published_at timestamptz, release_date date,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id) on delete set null,
 unique(program_id, episode_number)
);
create table if not exists public.ott_watch_progress (
 user_id uuid not null references auth.users(id) on delete cascade,
 episode_id uuid not null references public.ott_episodes(id) on delete cascade,
 progress_seconds integer not null default 0 check (progress_seconds >= 0),
 completed boolean not null default false,
 updated_at timestamptz not null default now(),
 primary key(user_id, episode_id)
);
alter table public.ott_home_slots add column if not exists program_id uuid references public.ott_programs(id) on delete set null;

create index if not exists ott_programs_status_order_idx on public.ott_programs(status,sort_order);
create index if not exists ott_programs_category_idx on public.ott_programs(category_id);
create index if not exists ott_episodes_program_status_idx on public.ott_episodes(program_id,status,episode_number);
create index if not exists ott_watch_progress_user_updated_idx on public.ott_watch_progress(user_id,updated_at desc);

alter table public.ott_categories enable row level security;
alter table public.ott_programs enable row level security;
alter table public.ott_episodes enable row level security;
alter table public.ott_watch_progress enable row level security;

grant select on public.ott_categories,public.ott_programs,public.ott_episodes to anon,authenticated;
grant select,insert,update,delete on public.ott_categories,public.ott_programs,public.ott_episodes to authenticated;
grant select,insert,update,delete on public.ott_watch_progress to authenticated;

create policy "Public read published categories" on public.ott_categories for select to anon,authenticated using (is_published or public.is_ott_admin());
create policy "Admins manage categories" on public.ott_categories for all to authenticated using (public.is_ott_admin()) with check (public.is_ott_admin());
create policy "Public read published programmes" on public.ott_programs for select to anon,authenticated using (status='published' or public.is_ott_admin());
create policy "Admins manage programmes" on public.ott_programs for all to authenticated using (public.is_ott_admin()) with check (public.is_ott_admin());
create policy "Public read published episodes of published programmes" on public.ott_episodes for select to anon,authenticated using (
 status='published' and exists(select 1 from public.ott_programs p where p.id=program_id and p.status='published')
 or public.is_ott_admin()
);
create policy "Admins manage episodes" on public.ott_episodes for all to authenticated using (public.is_ott_admin()) with check (public.is_ott_admin());
create policy "Users read own watch progress" on public.ott_watch_progress for select to authenticated using ((select auth.uid())=user_id or public.is_ott_admin());
create policy "Users insert own watch progress" on public.ott_watch_progress for insert to authenticated with check ((select auth.uid())=user_id);
create policy "Users update own watch progress" on public.ott_watch_progress for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
