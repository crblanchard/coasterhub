-- Carter, 2026-12-28: "Yes" to merging FunStop Family Action Park's Dragon Wagon (8238) into Fun Stop's (6853, the same Pigeon Forge
-- park: ridden 2012-08-08, the day before Dollywood) and approving Corn Coaster (8240), all from chasingairtime.
-- Then Carter's RCDB screenshot of Dragon Coaster at Playland Fresno (8239): Molina & Son's, 2002 to 3/23/2025, once "Roller Coaster",
-- so it is our 3433 (which wrongly closed in 2002): merged into it, and that one renamed.
-- Three Nunns Farm: 550 Walnut Blvd, Brentwood, California; pin from two listings that agree (37.8835, -121.6965).
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 719 dragons', u.slug, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.slug), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.slug) FROM users u WHERE u.slug IN (SELECT user_slug FROM rides WHERE coaster_id IN (8238, 8239, 6853, 3433) UNION SELECT user_slug FROM rankings WHERE coaster_id IN (8238, 8239, 6853, 3433)) AND NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 719 dragons');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Dragon Coaster', NULL, json_object('id', id, 'from', name, 'park', park, 'via', 'sql') FROM coasters WHERE id = 3433 AND name = 'Roller Coaster' AND park = 'Playland Fresno';
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Roller Coaster', 'rcdb', '2026-12-28' FROM coasters WHERE id = 3433 AND park = 'Playland Fresno' AND NOT EXISTS (SELECT 1 FROM coaster_aliases WHERE coaster_id = 3433 AND former_name = 'Roller Coaster');
UPDATE coasters SET name = 'Dragon Coaster', closed = '2025-03-23', closedPrec = 'day', inv = 0 WHERE id = 3433 AND name = 'Roller Coaster' AND park = 'Playland Fresno';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM (VALUES (8238, 6853), (8239, 3433)) v JOIN coasters f ON f.id = v.column1 AND f.park IN ('FunStop Family Action Park', 'Playland Fresno') JOIN coasters t ON t.id = v.column2;
UPDATE rides SET coaster_id = CASE coaster_id WHEN 8238 THEN 6853 ELSE 3433 END WHERE coaster_id IN (8238, 8239);
UPDATE OR IGNORE rankings SET coaster_id = CASE coaster_id WHEN 8238 THEN 6853 ELSE 3433 END WHERE coaster_id IN (8238, 8239);
UPDATE import_misses SET coaster_id = CASE coaster_id WHEN 8238 THEN 6853 ELSE 3433 END WHERE coaster_id IN (8238, 8239);
DELETE FROM coasters WHERE id IN (8238, 8239) AND park IN ('FunStop Family Action Park', 'Playland Fresno') AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
DELETE FROM parks WHERE name = 'FunStop Family Action Park' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'FunStop Family Action Park');
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT name, 'FunStop Family Action Park', 'search', '2026-12-28' FROM parks WHERE name = 'Fun Stop';
UPDATE parks SET lat = 37.8835, lon = -121.6965, region = 'California, US', city = 'Brentwood', travel = 0 WHERE name = 'Three Nunns Farm' AND lat IS NULL;
UPDATE coasters SET model = 'Kiddie' WHERE id = 8240 AND name = 'Corn Coaster' AND model IS NULL;
INSERT OR IGNORE INTO rider_add_reviews (coaster_id, decision, by, at) SELECT id, 'approve', 'crblanchard', strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM coasters WHERE id = 8240;
