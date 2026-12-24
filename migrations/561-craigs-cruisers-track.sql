-- 561: Craig's Cruisers is two places, and The Track in Gulf Shores, Alabama.
-- Carter, 2026-12-24, passing on Zach S's messages: "the 2 Craig's cruisers locations in
-- Michigan are combined into 1 park entry ... Track family fun park missing in Alabama".
--   Coasterpedia: Cruiser Coaster is at Wyoming (by Grand Rapids, 5730 Clyde Park Ave SW),
--   Pearly Whirly Coaster at Mears. The park row (Mears's pin) becomes "(Mears)", as 493
--   did for John's Incredible Pizza; Wyoming is new. Only the park name on each coaster
--   changes: ids, rides and rankings are untouched.
--   The Track, Gulf Shores (3200 Gulf Shores Pkwy): al.com, 2024-08, has its steel kiddie
--   coaster there since 2020; a ride listing says SBF Visa, 2020. Bannister also lists a
--   2017 SBF, gone since, that we could not pin to a location: not added.
--   Deggeller, Reithoffer and Strates wait for Carter's screenshots (see missing-parks.md).
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 561 Craigs split', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id IN (6255, 1592)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 561 Craigs split');
UPDATE parks SET name = 'Craig''s Cruisers (Mears)' WHERE name = 'Craig''s Cruisers' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Craig''s Cruisers (Mears)');
INSERT INTO parks (name, lat, lon, region, travel, city) SELECT 'Craig''s Cruisers (Wyoming)', 42.8602, -85.6848, 'Michigan, US', 0, 'Wyoming' WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Craig''s Cruisers (Wyoming)');
INSERT INTO parks (name, lat, lon, region, travel, city) SELECT 'Track Family Fun Park (Gulf Shores)', 30.2795, -87.6870, 'Alabama, US', 0, 'Gulf Shores' WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Track Family Fun Park (Gulf Shores)');
UPDATE coasters SET park = CASE id WHEN 6255 THEN 'Craig''s Cruisers (Wyoming)' ELSE 'Craig''s Cruisers (Mears)' END WHERE park = 'Craig''s Cruisers' AND id IN (6255, 1592) AND name IN ('Cruiser Coaster', 'Pearly Whirly Coaster');
UPDATE activity SET detail = json_set(detail, '$.park', 'Craig''s Cruisers (Wyoming)') WHERE json_valid(detail) AND json_extract(detail, '$.park') = 'Craig''s Cruisers' AND subject = 'Cruiser Coaster';
UPDATE park_aliases SET park = 'Craig''s Cruisers (Mears)' WHERE park = 'Craig''s Cruisers';
INSERT INTO coasters (id, name, park, type, manu, model, yr, opened, openedPrec, laps) SELECT MAX((SELECT MAX(id) FROM coasters), (SELECT COALESCE(MAX(json_extract(detail, '$.id')), 0) FROM activity WHERE kind = 'coaster_added')) + 1, 'Spinning Coaster', 'Track Family Fun Park (Gulf Shores)', 'Steel', 'SBF Visa', 'SBF Visa Spinner', 2020, '2020', 'year', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Spinning Coaster' AND park = 'Track Family Fun Park (Gulf Shores)');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.name = 'Spinning Coaster' AND c.park = 'Track Family Fun Park (Gulf Shores)' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
-- then migrations/216-categories-catch-up.sql, both statements
