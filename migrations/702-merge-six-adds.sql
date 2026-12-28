-- 702: six rider adds approved 2026-12-28 that the site already had (Carter: "Yes please" to merging them, copies saved first).
-- 7769 Mantis (rip) -> 110 Rougarou; 7762 Ice Mountain -> 6562; 7763 Little Thunder Railroad Co. -> 1587; 7758 Goldmine Express -> 2888;
-- 7766 Crazy Mouse (Indiana State fair) -> 6253, 7767 Bullet Train (Indiana State fair) -> 7355 (North American Midway runs that fair: a best guess).
-- Every ride moves, none deleted. maxair and tribefan1029 had Rougarou AND Mantis, so they get the stand-up/floorless tick (701): no credit lost.
-- No former names: these were riders' spellings. The coaster_added rows stay, so the ids are never handed out again.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 702 merge six adds', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id IN (7758,7762,7763,7766,7767,7769)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 702 merge six adds');
INSERT OR IGNORE INTO double_credits (user_slug, coaster_id, two) SELECT DISTINCT a.user_slug, 110, 1 FROM rides a JOIN rides b ON b.user_slug = a.user_slug AND b.coaster_id = 110 WHERE a.coaster_id = 7769;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', t.name, NULL, json_object('from', f.id, 'to', t.id, 'fromName', f.name, 'park', t.park, 'via', 'sql') FROM (VALUES (7769,110),(7762,6562),(7763,1587),(7758,2888),(7766,6253),(7767,7355)) v JOIN coasters f ON f.id = v.column1 JOIN coasters t ON t.id = v.column2;
UPDATE rides SET coaster_id = CASE coaster_id WHEN 7769 THEN 110 WHEN 7762 THEN 6562 WHEN 7763 THEN 1587 WHEN 7758 THEN 2888 WHEN 7766 THEN 6253 WHEN 7767 THEN 7355 END WHERE coaster_id IN (7758,7762,7763,7766,7767,7769);
UPDATE OR IGNORE open_links SET coaster_id = 110 WHERE coaster_id = 7769;
DELETE FROM coaster_sources WHERE coaster_id IN (7758,7762,7763,7766,7767,7769);
DELETE FROM coasters WHERE id IN (7758,7762,7763,7766,7767,7769) AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
DELETE FROM rider_add_reviews WHERE coaster_id IN (7758,7762,7763,7766,7767,7769) AND coaster_id NOT IN (SELECT id FROM coasters);
DELETE FROM parks WHERE name IN ('James Mellors', 'Knightly''s Funfair', 'State fair of indiana') AND name NOT IN (SELECT park FROM coasters WHERE park IS NOT NULL);
