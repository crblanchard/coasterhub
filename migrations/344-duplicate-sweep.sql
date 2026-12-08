-- Duplicate and junk sweep (Carter, 2026-12-08: "Find more stuff to update please").
--
-- 1. Rides on the site twice, once from Coasterpedia and once from Wikipedia
--    (often at a junk copy of the park the wiki article named). Merged into the
--    row riders use, the /api/merge way (rides, rankings, categories, links move;
--    blanks filled from the duplicate; the other name kept as a former name):
--      4258 Swiss Bob (Efteling)                        -> 4257 Bob
--      2308 Nitro (Imagicaa)                            -> 2307 Hot Wheels Nitro
--      6082 Storm (Magic Park Land)                     -> 2694 Strom
--      4717 Eurostar ("Anapa Jungle Park")              -> 2591 Euro-Star (Anapa Park Jungle)
--      4718 The Odyssey ("Fantasy Island (UK amusement park)") -> 1362 Odyssey (Fantasy Island (Ingoldmells))
--      4720 Frankie's Mine Train ("Great Escape by Enchanted Parks") -> 3153 (Six Flags Great Escape)
--      4723 Tsunami ("Feria Nacional de San Marcos")    -> 3667 Tsunami (Isla San Marcos Parque Temático;
--           the fair is held there), taking the exact closing day 2014-11-09
--      5743 Dragon Wagon ("Talley Amusements Inc", 1 rider) -> 6279 (Talley Amusements)
--      5749 Frank' N Coaster ("House of Frankenstein", 3 riders) -> 5777 (Clifton Hill;
--           the House of Frankenstein is on Clifton Hill), taking its opening day
-- 2. Removed: 4721 "The Dragon" at "Legoland parks worldwide" (a wiki article about
--    the model, not a ride; each Legoland's own Dragon is on the site) and 6140
--    "Wiegand" at Sommerrodelbahn Gutach (the maker's name read as a ride; the
--    park's one coaster is 3454). Neither had riders.
-- 3. The junk parks fold into the real ones as former names; Puppy Express moves
--    to Talley Amusements first.
-- 4. Maker spellings that split one maker in two: Mack, Philidelphia Toboggan
--    Coasters, William Strickler, Overland Amusement Company, Fredrick Ingersoll,
--    John Miller, Sansei Yusoki, "Frank Prior, Fredrick Church"; and "Sit-down" /
--    "Wooden" / "Wood Coaster" read into the maker column (Parc Belmont's Toboggan
--    is a Chance Toboggan per its source; it opened in the 1970s -> 1970).
-- 5. Regions for parks that had none (rider-added parks, two expositions), and
--    Parque Bicentenário's "Querétaro, México" -> "Mexico".
-- Guarded; a second run does nothing.

-- 1. merges --------------------------------------------------------------------
WITH m(f, t) AS (VALUES (4258,4257),(2308,2307),(6082,2694),(4717,2591),(4718,1362),(4720,3153),(4723,3667),(5743,6279),(5749,5777)) INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT m.t, a.name, 'merged', date('now') FROM m JOIN coasters a ON a.id = m.f JOIN coasters b ON b.id = m.t WHERE lower(replace(a.name, '’', '''')) <> lower(replace(b.name, '’', ''''));
WITH m(f, t) AS (VALUES (4258,4257),(2308,2307),(6082,2694),(4717,2591),(4718,1362),(4720,3153),(4723,3667),(5743,6279),(5749,5777)) INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park) FROM m JOIN coasters a ON a.id = m.f JOIN coasters b ON b.id = m.t;
WITH m(f, t) AS (VALUES (4258,4257),(2308,2307),(6082,2694),(4717,2591),(4718,1362),(4720,3153),(4723,3667),(5743,6279),(5749,5777)) UPDATE coasters SET type = COALESCE(coasters.type, o.type), manu = COALESCE(coasters.manu, o.manu), model = COALESCE(coasters.model, o.model), h = COALESCE(coasters.h, o.h), s = COALESCE(coasters.s, o.s), l = COALESCE(coasters.l, o.l), inv = COALESCE(coasters.inv, o.inv), dur = COALESCE(coasters.dur, o.dur), yr = COALESCE(coasters.yr, o.yr), opened = COALESCE(coasters.opened, o.opened), openedPrec = COALESCE(coasters.openedPrec, o.openedPrec) FROM (SELECT m.t AS tid, c.* FROM m JOIN coasters c ON c.id = m.f) o WHERE coasters.id = o.tid;
UPDATE coasters SET closed = '2014-11-09', closedPrec = 'day' WHERE id = 3667 AND closed = '2014' AND EXISTS (SELECT 1 FROM coasters WHERE id = 4723);
WITH m(f, t) AS (VALUES (4258,4257),(2308,2307),(6082,2694),(4717,2591),(4718,1362),(4720,3153),(4723,3667),(5743,6279),(5749,5777)) UPDATE rides SET coaster_id = (SELECT t FROM m WHERE m.f = rides.coaster_id) WHERE coaster_id IN (SELECT f FROM m);
DELETE FROM rides WHERE coaster_id IN (6279, 5777) AND d IS NULL AND id NOT IN (SELECT MIN(id) FROM rides WHERE coaster_id IN (6279, 5777) AND d IS NULL GROUP BY coaster_id, user_slug);
WITH m(f, t) AS (VALUES (4258,4257),(2308,2307),(6082,2694),(4717,2591),(4718,1362),(4720,3153),(4723,3667),(5743,6279),(5749,5777)) UPDATE OR IGNORE rankings SET coaster_id = (SELECT t FROM m WHERE m.f = rankings.coaster_id) WHERE coaster_id IN (SELECT f FROM m);
WITH m(f, t) AS (VALUES (4258,4257),(2308,2307),(6082,2694),(4717,2591),(4718,1362),(4720,3153),(4723,3667),(5743,6279),(5749,5777)) UPDATE OR IGNORE clone_members SET coaster = (SELECT t FROM m WHERE m.f = clone_members.coaster) WHERE coaster IN (SELECT f FROM m);
WITH m(f, t) AS (VALUES (4258,4257),(2308,2307),(6082,2694),(4717,2591),(4718,1362),(4720,3153),(4723,3667),(5743,6279),(5749,5777)) UPDATE OR IGNORE rider_category_members SET coaster = (SELECT t FROM m WHERE m.f = rider_category_members.coaster) WHERE coaster IN (SELECT f FROM m);
WITH m(f, t) AS (VALUES (4258,4257),(2308,2307),(6082,2694),(4717,2591),(4718,1362),(4720,3153),(4723,3667),(5743,6279),(5749,5777)) UPDATE OR IGNORE open_links SET coaster_id = (SELECT t FROM m WHERE m.f = open_links.coaster_id) WHERE coaster_id IN (SELECT f FROM m);
WITH m(f, t) AS (VALUES (4258,4257),(2308,2307),(6082,2694),(4717,2591),(4718,1362),(4720,3153),(4723,3667),(5743,6279),(5749,5777)) UPDATE OR IGNORE coaster_aliases SET coaster_id = (SELECT t FROM m WHERE m.f = coaster_aliases.coaster_id) WHERE coaster_id IN (SELECT f FROM m);

WITH m(f, t) AS (VALUES (4258,4257),(2308,2307),(6082,2694),(4717,2591),(4718,1362),(4720,3153),(4723,3667),(5743,6279),(5749,5777)) UPDATE OR IGNORE open_reviews SET coaster_id = (SELECT t FROM m WHERE m.f = open_reviews.coaster_id) WHERE kind = 'match' AND coaster_id IN (SELECT f FROM m);
DELETE FROM open_reviews WHERE kind = 'match' AND coaster_id IN (4258,2308,6082,4717,4718,4720,4723,5743,5749);
-- the maker's name read as a ride: a re-import must not offer it again
UPDATE open_reviews SET decision = 'reject', note = note || ' — the maker, not a ride; removed 2026-12-08', at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE kind = 'add' AND source = 'coasterpedia' AND ref = 'Sommerrodelbahn Gutach#Wiegand' AND decision = 'approve';

-- 1+2. the rows that go, and everything still keyed to them
DELETE FROM rankings WHERE coaster_id IN (4258,2308,6082,4717,4718,4720,4723,5743,5749,4721,6140);
DELETE FROM clone_members WHERE coaster IN (4258,2308,6082,4717,4718,4720,4723,5743,5749,4721,6140);
DELETE FROM rider_category_members WHERE coaster IN (4258,2308,6082,4717,4718,4720,4723,5743,5749,4721,6140);
DELETE FROM category_skipped WHERE coaster IN (4258,2308,6082,4717,4718,4720,4723,5743,5749,4721,6140);
DELETE FROM model_skipped WHERE coaster IN (4258,2308,6082,4717,4718,4720,4723,5743,5749,4721,6140);
DELETE FROM same_ride WHERE coaster IN (4258,2308,6082,4717,4718,4720,4723,5743,5749,4721,6140);
DELETE FROM coaster_aliases WHERE coaster_id IN (4258,2308,6082,4717,4718,4720,4723,5743,5749,4721,6140);
DELETE FROM open_links WHERE coaster_id IN (4258,2308,6082,4717,4718,4720,4723,5743,5749,4721,6140);
DELETE FROM open_matches WHERE coaster_id IN (4258,2308,6082,4717,4718,4720,4723,5743,5749,4721,6140);
DELETE FROM coaster_sources WHERE coaster_id IN (4258,2308,6082,4717,4718,4720,4723,5743,5749,4721,6140);
DELETE FROM activity WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') IN (4721, 6140);
DELETE FROM coasters WHERE id IN (4258,2308,6082,4717,4718,4720,4723,5743,5749,4721,6140) AND id NOT IN (SELECT coaster_id FROM rides);

-- 3. parks -----------------------------------------------------------------------
UPDATE coasters SET park = 'Talley Amusements' WHERE park = 'Talley Amusements Inc';
WITH m(a, b) AS (VALUES ('Talley Amusements Inc','Talley Amusements'),('House of Frankenstein','Clifton Hill'),('Anapa Jungle Park','Anapa Park Jungle'),('Fantasy Island (UK amusement park)','Fantasy Island (Ingoldmells)'),('Great Escape by Enchanted Parks','Six Flags Great Escape'),('Feria Nacional de San Marcos','Isla San Marcos Parque Temático')) INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_merged', m.b, (SELECT COUNT(*) FROM coasters c WHERE c.park = m.a), json_object('from', m.a) FROM m WHERE EXISTS (SELECT 1 FROM parks p WHERE p.name = m.a);
WITH m(a, b) AS (VALUES ('Talley Amusements Inc','Talley Amusements'),('House of Frankenstein','Clifton Hill'),('Anapa Jungle Park','Anapa Park Jungle'),('Fantasy Island (UK amusement park)','Fantasy Island (Ingoldmells)'),('Great Escape by Enchanted Parks','Six Flags Great Escape'),('Feria Nacional de San Marcos','Isla San Marcos Parque Temático')) UPDATE activity SET detail = json_set(detail, '$.park', (SELECT b FROM m WHERE m.a = json_extract(activity.detail, '$.park'))) WHERE kind IN ('coaster_added', 'coaster_renamed', 'coaster_merged') AND json_extract(detail, '$.park') IN (SELECT a FROM m);
WITH m(a, b) AS (VALUES ('Talley Amusements Inc','Talley Amusements'),('House of Frankenstein','Clifton Hill'),('Anapa Jungle Park','Anapa Park Jungle'),('Fantasy Island (UK amusement park)','Fantasy Island (Ingoldmells)'),('Great Escape by Enchanted Parks','Six Flags Great Escape'),('Feria Nacional de San Marcos','Isla San Marcos Parque Temático')) INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT b, a, 'merged', date('now') FROM m WHERE EXISTS (SELECT 1 FROM parks p WHERE p.name = m.a);
DELETE FROM parks WHERE name IN ('Talley Amusements Inc','House of Frankenstein','Anapa Jungle Park','Fantasy Island (UK amusement park)','Great Escape by Enchanted Parks','Feria Nacional de San Marcos','Legoland parks worldwide') AND NOT EXISTS (SELECT 1 FROM coasters c WHERE c.park = parks.name);

-- 4. makers --------------------------------------------------------------------
WITH m(a, b) AS (VALUES ('Mack','MACK Rides'),('Philidelphia Toboggan Coasters','Philadelphia Toboggan Coasters'),('William Strickler','William Homer Strickler'),('Overland Amusement Company','Overland Amusements'),('Fredrick Ingersoll','Frederick Ingersoll'),('John Miller','John A. Miller'),('Sansei Yusoki Co., Ltd','Sansei Technologies'),('Frank Prior, Fredrick Church','Prior and Church Company')) UPDATE coasters SET manu = (SELECT b FROM m WHERE m.a = coasters.manu) WHERE manu IN (SELECT a FROM m);
UPDATE coasters SET model = 'PTC Wood' WHERE id IN (4260, 4353) AND manu = 'Philadelphia Toboggan Coasters' AND model IS NULL;
UPDATE coasters SET manu = 'Chance Rides', model = 'Chance Rides Toboggan', opened = '1970', openedPrec = 'year', yr = 1970 WHERE id = 5832 AND manu = 'Sit-down';
UPDATE coasters SET manu = NULL, type = 'Wood' WHERE id IN (4920, 5831) AND manu IN ('Wooden', 'Wood Coaster');

-- 5. regions ---------------------------------------------------------------------
WITH m(p, r) AS (VALUES ('Magic Planet (Riyadh)','Saudi Arabia'),('RM Roma Land (Riyadh)','Saudi Arabia'),('Sale City (Riyadh)','Saudi Arabia'),('Sparky’s (Riyadh)','Saudi Arabia'),('Frankie''s (Raleigh)','North Carolina, US'),('Karls Erlebnis-Dorf Loxstedt','Germany'),('LandErlebnis Janßen','Germany'),('Denain Évasion','France'),('LennyPark','France'),('Royaume des Enfants (Jablines)','France'),('Ostdeutsche Austellung 1911','Poland'),('Sesquicentennial Exposition','Pennsylvania, US'),('Parque Bicentenário','Mexico')) UPDATE parks SET region = (SELECT r FROM m WHERE m.p = parks.name) WHERE name IN (SELECT p FROM m) AND (region IS NULL OR region = 'Querétaro, México');

-- then re-run 216 (categories)
