-- 598: rides shown twice at one park because they moved within it or were renamed. Carter, 2026-12-24: "we should still show as one ride", then
-- "Merge those too". Each checked first (Coasterpedia, and Carter's own screenshots in 385/420/461):
--   Chimelong Paradise: Dive Coaster (2008) -> moved within the park, reopened 2026-09-30 as Circus Roller Coaster (2289).
--   Beto Carrero World: Jacaré Dum-Dum moved within the park in 2026. The old row (2348) stays: it has the links and most of the rides.
--   VinWonders (Phú Quốc): Flying Dolphin Coaster (2015) renamed Spartan Race (2020). Still linked to VinWonders Grand Park, where it went next.
--   Geiselwind: Black Hole was there on loan in 2014 and came back for good in 2019 as Drachen Höhle. One credit, like Luna Park Sydney's Wild Mouse
--   (Carter: "it's the same as the new one"), which also keeps the date it came back.
-- Every ride moves over; none is deleted. Archived first.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 598 same-park merges', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id IN (2059, 6617, 2289, 4222, 2348, 6552, 6163, 6766)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 598 same-park merges');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', v.column3, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM (VALUES (4222, 2289, 'Circus Roller Coaster'), (6552, 2348, 'Jacaré Dum-Dum'), (6766, 6163, 'Spartan Race'), (6617, 2059, 'Drachen Höhle')) v JOIN coasters f ON f.id = v.column1 JOIN coasters t ON t.id = v.column2 AND t.park = f.park;
UPDATE rides SET coaster_id = CASE coaster_id WHEN 4222 THEN 2289 WHEN 6552 THEN 2348 WHEN 6766 THEN 6163 ELSE 2059 END WHERE coaster_id IN (4222, 6552, 6766, 6617);
UPDATE OR IGNORE rankings SET coaster_id = CASE coaster_id WHEN 4222 THEN 2289 WHEN 6552 THEN 2348 WHEN 6766 THEN 6163 ELSE 2059 END WHERE coaster_id IN (4222, 6552, 6766, 6617);
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) VALUES (2289, 'Dive Coaster', 'merge', date('now')), (6163, 'Flying Dolphin Coaster', 'merge', date('now')), (2059, 'Black Hole', 'merge', date('now'));
UPDATE OR IGNORE open_links SET coaster_id = CASE coaster_id WHEN 4222 THEN 2289 WHEN 6552 THEN 2348 WHEN 6766 THEN 6163 ELSE 2059 END WHERE coaster_id IN (4222, 6552, 6766, 6617);
DELETE FROM open_links WHERE coaster_id IN (4222, 6552, 6766, 6617);
UPDATE OR IGNORE open_matches SET coaster_id = CASE coaster_id WHEN 4222 THEN 2289 WHEN 6552 THEN 2348 WHEN 6766 THEN 6163 ELSE 2059 END WHERE coaster_id IN (4222, 6552, 6766, 6617);
DELETE FROM coaster_sources WHERE coaster_id IN (4222, 6552, 6766, 6617);
DELETE FROM clone_members WHERE coaster IN (4222, 6552, 6766, 6617);
DELETE FROM same_ride WHERE coaster IN (4222, 2289, 6552, 2348, 6766, 6617);
DELETE FROM coasters WHERE id IN (4222, 6552, 6766, 6617) AND name IN ('Dive Coaster', 'Jacaré Dum-Dum', 'Flying Dolphin Coaster', 'Black Hole') AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
UPDATE coasters SET opened = '2008-01-21', openedPrec = 'day', yr = 2008 WHERE id = 2289 AND name = 'Circus Roller Coaster';
UPDATE coasters SET name = 'Jacaré Dum-Dum', closed = NULL, closedPrec = NULL WHERE id = 2348 AND name = 'Jacaré Dum-Dum (Old)';
UPDATE coasters SET opened = '2015', openedPrec = 'year', yr = 2015 WHERE id = 6163 AND name = 'Spartan Race';
