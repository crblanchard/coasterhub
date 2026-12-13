-- 444: remove "Unknown" at Drievliet (id 4251). Carter, 2026-12-13: the park's
-- coasters are all on the site, so the placeholder goes. Nobody logged it; no
-- sources or matches. Its coaster_added row goes too.
DELETE FROM clone_members WHERE coaster=4251;
DELETE FROM coasters WHERE id=4251 AND name='Unknown' AND park LIKE 'Drievliet%' AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM activity WHERE kind='coaster_added' AND json_extract(detail,'$.id')=4251 AND json_extract(detail,'$.park') LIKE 'Drievliet%';
