-- Migration 005: seed six editable page records and stable card routes.
insert into public.ott_pages (slug, title, content_json, status)
values
 ('slot-1','நிகழ்ச்சிகள்','{"description_ta":"வேலன் டிவியின் நிகழ்ச்சிகள் இங்கே இடம்பெறும்."}'::jsonb,'published'),
 ('slot-2','பக்தி','{"description_ta":"பக்தி சார்ந்த நிகழ்ச்சிகள் மற்றும் பதிவுகள்."}'::jsonb,'published'),
 ('slot-3','ஆன்மிகம்','{"description_ta":"ஆன்மிக நிகழ்ச்சிகள் மற்றும் சிறப்புப் பதிவுகள்."}'::jsonb,'published'),
 ('slot-4','நேர்காணல்கள்','{"description_ta":"சிறப்பு விருந்தினர்களுடனான நேர்காணல்கள்."}'::jsonb,'published'),
 ('slot-5','சிறப்பு பதிவுகள்','{"description_ta":"வேலன் டிவியின் சிறப்புப் பதிவுகள்."}'::jsonb,'published'),
 ('slot-6','புதிய வெளியீடுகள்','{"description_ta":"புதிய வெளியீடுகள் இங்கே இடம்பெறும்."}'::jsonb,'published')
on conflict (slug) do nothing;

update public.ott_home_slots
set destination_url = '/page.html?slot=' || slot_number::text || '&route=slot-' || slot_number::text,
    route = '/page.html?slot=' || slot_number::text || '&route=slot-' || slot_number::text
where slot_number between 1 and 6
  and (destination_url is null or destination_url = '/page.html?slot=' || slot_number::text);
