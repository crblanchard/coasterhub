-- 668: two coasters approved in Data review on 2026-12-26 were already here (Carter: "Yes merge them ... The coasters").
-- Cruiser Coaster (7682, "Craig's Cruisers Family Fun Center", pinned in the state of Wyoming) is 6255 at Craig's Cruisers (Wyoming), Michigan:
-- same day, height and length. Dream Coaster (7683, Dream City) is 3092, filed at Family Fun. Coasterpedia, 3092's own source, has it at Dream City,
-- a separate Duhok park about 8 km away, so 3092 moves there and Dream City stays. The source links, which 6255 and 3092 lacked, move
-- to them so the review does not offer either again. No rides, rankings, categories or relocations on 7682, 7683 or 3092: nobody to archive.
UPDATE coasters SET park = 'Dream City' WHERE id = 3092 AND name = 'Dream Coaster' AND park = 'Family Fun';
UPDATE parks SET city = 'Duhok' WHERE name = 'Dream City' AND region = 'Iraq' AND city IS NULL;
INSERT OR IGNORE INTO open_links (coaster_id, source, ref, method, added) SELECT CASE coaster_id WHEN 7682 THEN 6255 ELSE 3092 END, source, ref, method, added FROM open_links WHERE coaster_id IN (7682, 7683);
INSERT OR IGNORE INTO open_facts (coaster_id, field, value, prec, source, ref, cites_rcdb, retrieved) SELECT CASE coaster_id WHEN 7682 THEN 6255 ELSE 3092 END, field, value, prec, source, ref, cites_rcdb, retrieved FROM open_facts WHERE coaster_id IN (7682, 7683);
INSERT OR IGNORE INTO coaster_sources (coaster_id, field, source, ref) SELECT CASE coaster_id WHEN 7682 THEN 6255 ELSE 3092 END, field, source, ref FROM coaster_sources WHERE coaster_id IN (7682, 7683);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', k.id, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = CASE c.id WHEN 7682 THEN 6255 ELSE 3092 END AND k.name = c.name WHERE (c.id = 7682 AND c.name = 'Cruiser Coaster') OR (c.id = 7683 AND c.name = 'Dream Coaster');
DELETE FROM open_links WHERE coaster_id IN (7682, 7683);
DELETE FROM open_facts WHERE coaster_id IN (7682, 7683);
DELETE FROM coaster_sources WHERE coaster_id IN (7682, 7683);
DELETE FROM coasters WHERE ((id = 7682 AND name = 'Cruiser Coaster') OR (id = 7683 AND name = 'Dream Coaster')) AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
DELETE FROM parks WHERE name = 'Craig''s Cruisers Family Fun Center' AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
