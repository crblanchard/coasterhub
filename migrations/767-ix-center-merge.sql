-- 767: IX Center was the I-X Indoor Amusement Park, a yearly Cleveland fair with showmen's rides, not a park (Carter, 2026-12-29:
-- "Cedar flags is done do that merge"). cedarflags went in 2012, when a trip report has Amusements of America and Bates bringing most rides:
-- Wild Mouse (8302) -> Amusements of America's Crazy Mouse (6185), Dragon wagon (8301) -> Bates Brothers' Dragon Wagon (7439). Both probable.
-- To undo: rider_archive 'before 767 ix center'. No lineup years: which coaster stood there which year is not known.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 767 ix center', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT user_slug s FROM rides WHERE coaster_id IN (8301, 8302) UNION SELECT user_slug FROM rankings WHERE coaster_id IN (8301, 8302)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 767 ix center');

UPDATE rides SET coaster_id = CASE coaster_id WHEN 8301 THEN 7439 ELSE 6185 END WHERE coaster_id IN (8301, 8302) AND EXISTS (SELECT 1 FROM coasters c WHERE c.id = rides.coaster_id AND c.park = 'IX Center') AND user_slug IN (SELECT user_slug FROM rider_archive WHERE why = 'before 767 ix center');

UPDATE rankings SET coaster_id = CASE coaster_id WHEN 8301 THEN 7439 ELSE 6185 END WHERE coaster_id IN (8301, 8302) AND user_slug IN (SELECT user_slug FROM rider_archive WHERE why = 'before 767 ix center');

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', o.id, 'to', t.id, 'fromName', o.name, 'park', t.park) FROM coasters o JOIN coasters t ON t.id = CASE o.id WHEN 8301 THEN 7439 ELSE 6185 END WHERE o.id IN (8301, 8302) AND o.park = 'IX Center' AND NOT EXISTS (SELECT 1 FROM rides r WHERE r.coaster_id = o.id);

DELETE FROM coasters WHERE id IN (8301, 8302) AND park = 'IX Center' AND id NOT IN (SELECT coaster_id FROM rides WHERE coaster_id IN (8301, 8302)) AND id NOT IN (SELECT coaster_id FROM rankings WHERE coaster_id IN (8301, 8302));

DELETE FROM rider_add_reviews WHERE coaster_id IN (8301, 8302) AND coaster_id NOT IN (SELECT id FROM coasters WHERE id IN (8301, 8302));

DELETE FROM parks WHERE name = 'IX Center' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'IX Center');

INSERT OR IGNORE INTO fair_events (operator, fair, place, years, note, added) VALUES ('Amusements of America', 'I-X Indoor Amusement Park', 'Cleveland, Ohio', NULL, NULL, '2026-12-29'), ('Bates Brothers Amusements', 'I-X Indoor Amusement Park', 'Cleveland, Ohio', NULL, NULL, '2026-12-29'), ('Reithoffer Shows', 'I-X Indoor Amusement Park', 'Cleveland, Ohio', NULL, NULL, '2026-12-29'), ('Rockwell Amusements', 'I-X Indoor Amusement Park', 'Cleveland, Ohio', NULL, NULL, '2026-12-29');
