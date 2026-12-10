-- Public delivery buckets; only trusted OTT admins can create, replace or remove objects.
insert into storage.buckets (id, name, public)
values ('ott-media', 'ott-media', true)
on conflict (id) do update set public = excluded.public;

create policy "OTT admins upload media"
on storage.objects for insert to authenticated
with check (bucket_id = 'ott-media' and public.is_ott_admin());

create policy "OTT admins update media"
on storage.objects for update to authenticated
using (bucket_id = 'ott-media' and public.is_ott_admin())
with check (bucket_id = 'ott-media' and public.is_ott_admin());

create policy "OTT admins delete media"
on storage.objects for delete to authenticated
using (bucket_id = 'ott-media' and public.is_ott_admin());

create policy "OTT admins list media"
on storage.objects for select to authenticated
using (bucket_id = 'ott-media' and public.is_ott_admin());
