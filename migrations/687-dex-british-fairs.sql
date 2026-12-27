-- 687: Carter, 2026-12-27, "Yes" to merging dex's Happy Caterpillar and filling in their Crazy Mouse.
-- Happy Caterpillar (7726, "Paignton Green") is 6326: Anderton & Rowland run the Paignton Green fair and World's Fair's report lists their
-- Happy Caterpillar there. dex's one undated ride moves (none on 6326); the emptied park goes.
-- Crazy Mouse (7725): Winterville was on Clapham Common in Nov-Dec 2017 and 2018, and Event Industry News lists the ride. The Reverchon
-- rests on a search summary of bannister.org's 2017-12-05 trip report, which calls it Wilmot's machine (ours at Bundoran, 2803). That page
-- was down (503), so the same_ride link to 2803 waits until somebody has read it. Pin: the middle of Clapham Common.
INSERT INTO rider_archive (at, why, user_slug, rides, rankings) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'before 687 merge 7726 into 6326', u.s, (SELECT json_group_array(json_array(id, coaster_id, d, added, about)) FROM rides WHERE user_slug = u.s), (SELECT json_group_array(json_array(coaster_id, pos)) FROM rankings WHERE user_slug = u.s) FROM (SELECT DISTINCT user_slug s FROM rides WHERE coaster_id IN (7726, 6326)) u WHERE NOT EXISTS (SELECT 1 FROM rider_archive WHERE why = 'before 687 merge 7726 into 6326');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', k.name, NULL, json_object('from', c.id, 'to', k.id, 'fromName', c.name, 'park', k.park, 'via', 'sql') FROM coasters c JOIN coasters k ON k.id = 6326 AND k.name = 'Happy Caterpillar' AND k.park = 'Anderton & Rowland' WHERE c.id = 7726 AND c.park = 'Paignton Green';
UPDATE rides SET coaster_id = 6326 WHERE coaster_id = 7726;
DELETE FROM rider_add_reviews WHERE coaster_id = 7726;
DELETE FROM coasters WHERE id = 7726 AND park = 'Paignton Green' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
DELETE FROM parks WHERE name = 'Paignton Green' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Paignton Green');
UPDATE parks SET lat = 51.458, lon = -0.149, region = 'United Kingdom', travel = 0, city = 'London' WHERE name = 'Clapham Common Winterville' AND lat IS NULL;
UPDATE coasters SET manu = 'Reverchon', model = 'Reverchon Spinner', inv = 0, yr = 2017, opened = '2017', openedPrec = 'year', closed = '2018', closedPrec = 'year' WHERE id = 7725 AND name = 'Crazy Mouse' AND park = 'Clapham Common Winterville' AND manu IS NULL;
