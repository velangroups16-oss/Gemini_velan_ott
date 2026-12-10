-- Gemini Velan OTT initial schema. Review before applying to project vstveorpbgwvugezstvm.
create or replace function public.is_ott_admin()
returns boolean language sql stable
as $$ select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'ott_admin', false); $$;

create table if not exists public.ott_home_media (
 id uuid primary key default gen_random_uuid(),
 placement text not null unique check (placement in ('hero','banner')),
 media_type text not null check (media_type in ('image','video')),
 url text, alt_text text not null default '',
 is_published boolean not null default false,
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id) on delete set null
);
create table if not exists public.ott_home_slots (
 id uuid primary key default gen_random_uuid(),
 slot_number integer not null unique check (slot_number between 1 and 6),
 title text not null, image_url text,
 route text not null default '/page.html', destination_url text,
 is_published boolean not null default false,
 sort_order integer not null default 0,
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id) on delete set null
);
create table if not exists public.ott_pages (
 id uuid primary key default gen_random_uuid(), slug text not null unique,
 title text not null, content_json jsonb not null default '{}'::jsonb,
 status text not null default 'draft' check (status in ('draft','published','archived')),
 published_at timestamptz, updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id) on delete set null
);
create table if not exists public.ott_faqs (
 id uuid primary key default gen_random_uuid(), question_ta text not null,
 answer_ta text not null, question_en text not null default '', answer_en text not null default '',
 is_published boolean not null default false, sort_order integer not null default 0,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.ott_form_definitions (
 id uuid primary key default gen_random_uuid(), slug text not null unique,
 title_ta text not null, title_en text not null default '',
 schema_json jsonb not null default '{"fields":[]}'::jsonb,
 is_published boolean not null default false, updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id) on delete set null
);
create table if not exists public.ott_form_submissions (
 id uuid primary key default gen_random_uuid(),
 form_id uuid references public.ott_form_definitions(id) on delete set null,
 payload jsonb not null, sync_status text not null default 'pending' check (sync_status in ('pending','synced','failed')),
 sync_error text, idempotency_key text unique, created_at timestamptz not null default now()
);
create table if not exists public.ott_fonts (
 id uuid primary key default gen_random_uuid(), name text not null,
 storage_path text not null unique, format text not null check (format in ('woff2','woff','ttf','otf')),
 is_active boolean not null default false, created_at timestamptz not null default now(),
 created_by uuid references auth.users(id) on delete set null
);
create table if not exists public.ott_content_versions (
 id uuid primary key default gen_random_uuid(), entity_type text not null,
 entity_id uuid not null, snapshot jsonb not null, created_at timestamptz not null default now(),
 created_by uuid references auth.users(id) on delete set null
);
create index if not exists ott_pages_status_idx on public.ott_pages(status);
create index if not exists ott_faqs_published_order_idx on public.ott_faqs(is_published,sort_order);
create index if not exists ott_submissions_created_idx on public.ott_form_submissions(created_at desc);
create index if not exists ott_versions_entity_idx on public.ott_content_versions(entity_type,entity_id,created_at desc);

alter table public.ott_home_media enable row level security;
alter table public.ott_home_slots enable row level security;
alter table public.ott_pages enable row level security;
alter table public.ott_faqs enable row level security;
alter table public.ott_form_definitions enable row level security;
alter table public.ott_form_submissions enable row level security;
alter table public.ott_fonts enable row level security;
alter table public.ott_content_versions enable row level security;

grant select on public.ott_home_media,public.ott_home_slots,public.ott_pages,public.ott_faqs,public.ott_form_definitions to anon,authenticated;
grant select,insert,update,delete on public.ott_home_media,public.ott_home_slots,public.ott_pages,public.ott_faqs,public.ott_form_definitions,public.ott_form_submissions,public.ott_fonts,public.ott_content_versions to authenticated;

create policy "Public can read published home media" on public.ott_home_media for select to anon,authenticated using (is_published or public.is_ott_admin());
create policy "Admins manage home media" on public.ott_home_media for all to authenticated using (public.is_ott_admin()) with check (public.is_ott_admin());
create policy "Public can read published home slots" on public.ott_home_slots for select to anon,authenticated using (is_published or public.is_ott_admin());
create policy "Admins manage home slots" on public.ott_home_slots for all to authenticated using (public.is_ott_admin()) with check (public.is_ott_admin());
create policy "Public can read published pages" on public.ott_pages for select to anon,authenticated using (status='published' or public.is_ott_admin());
create policy "Admins manage pages" on public.ott_pages for all to authenticated using (public.is_ott_admin()) with check (public.is_ott_admin());
create policy "Public can read published FAQs" on public.ott_faqs for select to anon,authenticated using (is_published or public.is_ott_admin());
create policy "Admins manage FAQs" on public.ott_faqs for all to authenticated using (public.is_ott_admin()) with check (public.is_ott_admin());
create policy "Public can read published form definitions" on public.ott_form_definitions for select to anon,authenticated using (is_published or public.is_ott_admin());
create policy "Admins manage form definitions" on public.ott_form_definitions for all to authenticated using (public.is_ott_admin()) with check (public.is_ott_admin());
create policy "Admins manage submissions" on public.ott_form_submissions for all to authenticated using (public.is_ott_admin()) with check (public.is_ott_admin());
create policy "Admins manage fonts" on public.ott_fonts for all to authenticated using (public.is_ott_admin()) with check (public.is_ott_admin());
create policy "Admins manage content versions" on public.ott_content_versions for all to authenticated using (public.is_ott_admin()) with check (public.is_ott_admin());

insert into public.ott_home_slots(slot_number,title,route,is_published,sort_order) values
(1,'நிகழ்ச்சிகள்','/page.html?slot=1',true,1),(2,'பக்தி','/page.html?slot=2',true,2),
(3,'ஆன்மிகம்','/page.html?slot=3',true,3),(4,'நேர்காணல்கள்','/page.html?slot=4',true,4),
(5,'சிறப்பு பதிவுகள்','/page.html?slot=5',true,5),(6,'புதிய வெளியீடுகள்','/page.html?slot=6',true,6)
on conflict(slot_number) do nothing;
insert into public.ott_home_media(placement,media_type,url,alt_text,is_published) values
('hero','image',null,'Featured media placeholder',false),('banner','image',null,'Promotional banner placeholder',false)
on conflict(placement) do nothing;