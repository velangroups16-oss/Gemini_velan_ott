-- Security and lookup-index hardening applied to the dedicated Gemini Velan OTT project.
create or replace function public.is_ott_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'ott_admin', false);
$$;

create index if not exists ott_home_media_updated_by_idx on public.ott_home_media(updated_by);
create index if not exists ott_home_slots_updated_by_idx on public.ott_home_slots(updated_by);
create index if not exists ott_home_slots_program_id_idx on public.ott_home_slots(program_id);
create index if not exists ott_pages_updated_by_idx on public.ott_pages(updated_by);
create index if not exists ott_form_definitions_updated_by_idx on public.ott_form_definitions(updated_by);
create index if not exists ott_form_submissions_form_id_idx on public.ott_form_submissions(form_id);
create index if not exists ott_fonts_created_by_idx on public.ott_fonts(created_by);
create index if not exists ott_content_versions_created_by_idx on public.ott_content_versions(created_by);
create index if not exists ott_programs_updated_by_idx on public.ott_programs(updated_by);
create index if not exists ott_episodes_updated_by_idx on public.ott_episodes(updated_by);
create index if not exists ott_watch_progress_episode_id_idx on public.ott_watch_progress(episode_id);
