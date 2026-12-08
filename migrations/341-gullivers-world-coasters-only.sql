-- 341: Gulliver's World (Warrington) down to its roller coasters (Carter,
-- 2026-12-08, with the park's coaster list: "refine gulliver's world to just
-- this list please" ... "delete defunct rides too that arent on that list").
-- The list: operating Antelope (1995), Grand Prix Racers (2023), Wriggler
-- (2024); defunct Crazy Train (2015-2018), Runaway Mine Carts (2016-2019),
-- Runaway Train x3 (1989-2003, 2004-2005, 2006-05-13 to 2014/15), Wild Mine
-- Ride (1999-2015), Wriggler (2013-2023).
-- * Three rides called Runaway Train: named by their years, as Azteka
--   (2003-2020) is. The 1989 row keeps its id; "Runaway Mine Train" (2004-2005)
--   is the second; the 2006 one is new (closed "2014 - 2015" -> 2015, the
--   last named). Runaway Mine Carts opened 2016, not 2006-05-13 (that was the
--   third Runaway Train's date).
-- * Two Wrigglers: the 2013-2023 one is new as "Wriggler (Old)"; "The
--   Wriggler" (2024) becomes "Wriggler", as the list names it.
-- * Every other row at the park is a flat ride, a flume, a train... and goes,
--   38 rows. Two had riders: Adventure Canyon and Flight of the Pteranodon,
--   1 credit + 1 ranking each; those get coaster_deleted rows naming them
--   (the rest touched nobody and are not listed on /updates).
UPDATE coasters SET name = 'Runaway Train (1989-2003)', type = COALESCE(type, 'Steel') WHERE park = 'Gulliver''s World' AND name = 'Runaway Train' AND opened = '1989';
UPDATE coasters SET name = 'Runaway Train (2004-2005)', type = COALESCE(type, 'Steel') WHERE park = 'Gulliver''s World' AND name = 'Runaway Mine Train';
UPDATE coasters SET name = 'Wriggler' WHERE park = 'Gulliver''s World' AND name = 'The Wriggler';
UPDATE coasters SET opened = '2016', openedPrec = 'year', yr = 2016, type = COALESCE(type, 'Steel') WHERE park = 'Gulliver''s World' AND name = 'Runaway Mine Carts' AND opened = '2006-05-13';
UPDATE coasters SET type = COALESCE(type, 'Steel') WHERE park = 'Gulliver''s World' AND name IN ('Crazy Train', 'Wild Mine Ride');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', c.name, NULL, json_object('id', c.id, 'from', v.column2, 'park', c.park) FROM coasters c JOIN (VALUES ('Runaway Train (1989-2003)', 'Runaway Train'), ('Runaway Train (2004-2005)', 'Runaway Mine Train'), ('Wriggler', 'The Wriggler')) v ON c.name = v.column1 WHERE c.park = 'Gulliver''s World' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_renamed' AND json_extract(a.detail, '$.id') = c.id AND json_extract(a.detail, '$.from') = v.column2);
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + ROW_NUMBER() OVER (), v.* FROM (VALUES
 ('Runaway Train (2006-2015)','Gulliver''s World','Steel',NULL,NULL,NULL,NULL,NULL,0,NULL,2006,'2006-05-13','day','2015','year',1),
 ('Wriggler (Old)','Gulliver''s World','Steel',NULL,NULL,NULL,NULL,NULL,0,NULL,2013,'2013','year','2023','year',1)
) v WHERE NOT EXISTS (SELECT 1 FROM coasters c WHERE c.name = v.column1 AND c.park = v.column2);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'Gulliver''s World' AND c.name IN ('Runaway Train (2006-2015)', 'Wriggler (Old)') AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', c.name, NULL, json_object('id', c.id, 'park', c.park, 'riders', (SELECT json_group_array(json_object('slug', x.slug, 'name', x.name, 'rides', x.n)) FROM (SELECT r.user_slug slug, u.name name, COUNT(*) n FROM rides r LEFT JOIN users u ON u.slug = r.user_slug WHERE r.coaster_id = c.id GROUP BY r.user_slug) x), 'rides', (SELECT COUNT(*) FROM rides WHERE coaster_id = c.id)) FROM coasters c WHERE c.park = 'Gulliver''s World' AND c.name NOT IN ('Antelope','Grand Prix Racers','Wriggler','Wriggler (Old)','Crazy Train','Runaway Mine Carts','Runaway Train (1989-2003)','Runaway Train (2004-2005)','Runaway Train (2006-2015)','Wild Mine Ride') AND EXISTS (SELECT 1 FROM rides WHERE coaster_id = c.id);
DELETE FROM rides WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Gulliver''s World' AND name NOT IN ('Antelope','Grand Prix Racers','Wriggler','Wriggler (Old)','Crazy Train','Runaway Mine Carts','Runaway Train (1989-2003)','Runaway Train (2004-2005)','Runaway Train (2006-2015)','Wild Mine Ride'));
DELETE FROM rankings WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Gulliver''s World' AND name NOT IN ('Antelope','Grand Prix Racers','Wriggler','Wriggler (Old)','Crazy Train','Runaway Mine Carts','Runaway Train (1989-2003)','Runaway Train (2004-2005)','Runaway Train (2006-2015)','Wild Mine Ride'));
DELETE FROM clone_members WHERE coaster IN (SELECT id FROM coasters WHERE park = 'Gulliver''s World' AND name NOT IN ('Antelope','Grand Prix Racers','Wriggler','Wriggler (Old)','Crazy Train','Runaway Mine Carts','Runaway Train (1989-2003)','Runaway Train (2004-2005)','Runaway Train (2006-2015)','Wild Mine Ride'));
DELETE FROM rider_category_members WHERE coaster IN (SELECT id FROM coasters WHERE park = 'Gulliver''s World' AND name NOT IN ('Antelope','Grand Prix Racers','Wriggler','Wriggler (Old)','Crazy Train','Runaway Mine Carts','Runaway Train (1989-2003)','Runaway Train (2004-2005)','Runaway Train (2006-2015)','Wild Mine Ride'));
DELETE FROM category_skipped WHERE coaster IN (SELECT id FROM coasters WHERE park = 'Gulliver''s World' AND name NOT IN ('Antelope','Grand Prix Racers','Wriggler','Wriggler (Old)','Crazy Train','Runaway Mine Carts','Runaway Train (1989-2003)','Runaway Train (2004-2005)','Runaway Train (2006-2015)','Wild Mine Ride'));
DELETE FROM model_skipped WHERE coaster IN (SELECT id FROM coasters WHERE park = 'Gulliver''s World' AND name NOT IN ('Antelope','Grand Prix Racers','Wriggler','Wriggler (Old)','Crazy Train','Runaway Mine Carts','Runaway Train (1989-2003)','Runaway Train (2004-2005)','Runaway Train (2006-2015)','Wild Mine Ride'));
DELETE FROM same_ride WHERE coaster IN (SELECT id FROM coasters WHERE park = 'Gulliver''s World' AND name NOT IN ('Antelope','Grand Prix Racers','Wriggler','Wriggler (Old)','Crazy Train','Runaway Mine Carts','Runaway Train (1989-2003)','Runaway Train (2004-2005)','Runaway Train (2006-2015)','Wild Mine Ride'));
DELETE FROM coaster_aliases WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Gulliver''s World' AND name NOT IN ('Antelope','Grand Prix Racers','Wriggler','Wriggler (Old)','Crazy Train','Runaway Mine Carts','Runaway Train (1989-2003)','Runaway Train (2004-2005)','Runaway Train (2006-2015)','Wild Mine Ride'));
DELETE FROM open_links WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Gulliver''s World' AND name NOT IN ('Antelope','Grand Prix Racers','Wriggler','Wriggler (Old)','Crazy Train','Runaway Mine Carts','Runaway Train (1989-2003)','Runaway Train (2004-2005)','Runaway Train (2006-2015)','Wild Mine Ride'));
DELETE FROM open_matches WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Gulliver''s World' AND name NOT IN ('Antelope','Grand Prix Racers','Wriggler','Wriggler (Old)','Crazy Train','Runaway Mine Carts','Runaway Train (1989-2003)','Runaway Train (2004-2005)','Runaway Train (2006-2015)','Wild Mine Ride'));
DELETE FROM coaster_sources WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Gulliver''s World' AND name NOT IN ('Antelope','Grand Prix Racers','Wriggler','Wriggler (Old)','Crazy Train','Runaway Mine Carts','Runaway Train (1989-2003)','Runaway Train (2004-2005)','Runaway Train (2006-2015)','Wild Mine Ride'));
DELETE FROM coasters WHERE id IN (SELECT id FROM coasters WHERE park = 'Gulliver''s World' AND name NOT IN ('Antelope','Grand Prix Racers','Wriggler','Wriggler (Old)','Crazy Train','Runaway Mine Carts','Runaway Train (1989-2003)','Runaway Train (2004-2005)','Runaway Train (2006-2015)','Wild Mine Ride')) AND id NOT IN (SELECT coaster_id FROM rides);
-- The 38 came in through the Coasterpedia review's add path; their approvals
-- flip to reject so a re-import does not bring them back.
UPDATE open_reviews SET decision = 'reject', note = note || ' — not a coaster, removed 2026-12-08', at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE kind = 'add' AND decision = 'approve' AND note LIKE '%@ Gulliver''s World' AND substr(note, 1, instr(note, ' @ ') - 1) NOT IN ('Antelope','Grand Prix Racers','The Wriggler','Wriggler','Crazy Train','Runaway Mine Carts','Runaway Mine Train','Runaway Train','Wild Mine Ride');
