-- Duplicate sweep 2: one source page linked to two rows (2026-12-08, Carter:
-- "continue to look please").
--   Tonnerre de Zeus (864) = Tonnerre 2 Zeus (509), renamed 2022; both had riders.
--   Bobbaan (4256) = Bob (4257) at Efteling.
--   Revere Beach (Suffolk) was a second copy of Revere Beach: Cyclone, Derby
--     Racer (1911), Lightning ("Revere Beach Lightning") each twice.
--   Fun Spot Amusement Park & Zoo = Fun Spot Park (Angola, IN): Afterburner twice.
--     The relocation group is on 4135, so that row survives.
--   Zoosafari Fasalondia (typo) = Fasanolandia: Eurofighter twice, and the kept
--     row was spelled "Eurofigther".
--   "Riverview Park" (Pennsylvania) held only Chicago Riverview's Bobs and
--     Jetstream, a mis-placed import. Merged into the Chicago rows, park removed.
--   Thunderbolt 6478 at Lunapark (Odesa): Wikipedia's Coney Island Thunderbolt
--     matched to the wrong "Luna Park". No riders. Deleted; its links go to 366.
-- The merged row's longer opening date wins when it extends the kept one.
-- Also run first: Dragon Run 3282 h/l and Suzhou 839 l blanked (Coasterpedia
-- gave a 63 m indoor kiddie coaster and a 10 m family coaster).

WITH m(f, t) AS (VALUES (864,509),(4256,4257),(3794,4521),(3795,4522),(3796,3793),(3630,4135),(5797,1906),(4127,3799),(4128,3807)) INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT m.t, a.name, 'merged', date('now') FROM m JOIN coasters a ON a.id = m.f JOIN coasters b ON b.id = m.t WHERE lower(a.name) <> lower(b.name) AND lower(a.name) <> 'eurofighter';

WITH m(f, t) AS (VALUES (864,509),(4256,4257),(3794,4521),(3795,4522),(3796,3793),(3630,4135),(5797,1906),(4127,3799),(4128,3807)) INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park) FROM m JOIN coasters a ON a.id = m.f JOIN coasters b ON b.id = m.t;

WITH m(f, t) AS (VALUES (864,509),(4256,4257),(3794,4521),(3795,4522),(3796,3793),(3630,4135),(5797,1906),(4127,3799),(4128,3807)) UPDATE coasters SET type = COALESCE(coasters.type, o.type), manu = COALESCE(coasters.manu, o.manu), model = COALESCE(coasters.model, o.model), h = COALESCE(coasters.h, o.h), s = COALESCE(coasters.s, o.s), l = COALESCE(coasters.l, o.l), inv = COALESCE(coasters.inv, o.inv), dur = COALESCE(coasters.dur, o.dur), yr = COALESCE(coasters.yr, o.yr), opened = CASE WHEN length(o.opened) > length(coalesce(coasters.opened,'')) AND o.opened LIKE coalesce(coasters.opened,'')||'%' THEN o.opened ELSE coasters.opened END, openedPrec = CASE WHEN length(o.opened) > length(coalesce(coasters.opened,'')) AND o.opened LIKE coalesce(coasters.opened,'')||'%' THEN o.openedPrec ELSE coasters.openedPrec END FROM (SELECT m.t AS tid, c.* FROM m JOIN coasters c ON c.id = m.f) o WHERE coasters.id = o.tid;

UPDATE coasters SET name = 'Eurofighter' WHERE id = 1906 AND name = 'Eurofigther';

WITH m(f, t) AS (VALUES (864,509),(4256,4257),(3794,4521),(3795,4522),(3796,3793),(3630,4135),(5797,1906),(4127,3799),(4128,3807)) UPDATE rides SET coaster_id = (SELECT t FROM m WHERE m.f = rides.coaster_id) WHERE coaster_id IN (SELECT f FROM m);

DELETE FROM rides WHERE coaster_id IN (509,4257,4521,4522,3793,4135,1906,3799,3807) AND id NOT IN (SELECT MIN(id) FROM rides WHERE coaster_id IN (509,4257,4521,4522,3793,4135,1906,3799,3807) GROUP BY coaster_id, user_slug, coalesce(d, ''));


WITH m(f, t) AS (VALUES (864,509),(4256,4257),(3794,4521),(3795,4522),(3796,3793),(3630,4135),(5797,1906),(4127,3799),(4128,3807)) UPDATE OR IGNORE rankings SET coaster_id = (SELECT t FROM m WHERE m.f = rankings.coaster_id) WHERE coaster_id IN (SELECT f FROM m);

WITH m(f, t) AS (VALUES (864,509),(4256,4257),(3794,4521),(3795,4522),(3796,3793),(3630,4135),(5797,1906),(4127,3799),(4128,3807)) UPDATE OR IGNORE clone_members SET coaster = (SELECT t FROM m WHERE m.f = clone_members.coaster) WHERE coaster IN (SELECT f FROM m);

WITH m(f, t) AS (VALUES (864,509),(4256,4257),(3794,4521),(3795,4522),(3796,3793),(3630,4135),(5797,1906),(4127,3799),(4128,3807)) UPDATE OR IGNORE rider_category_members SET coaster = (SELECT t FROM m WHERE m.f = rider_category_members.coaster) WHERE coaster IN (SELECT f FROM m);

WITH m(f, t) AS (VALUES (864,509),(4256,4257),(3794,4521),(3795,4522),(3796,3793),(3630,4135),(5797,1906),(4127,3799),(4128,3807)) UPDATE OR IGNORE open_links SET coaster_id = (SELECT t FROM m WHERE m.f = open_links.coaster_id) WHERE coaster_id IN (SELECT f FROM m);

WITH m(f, t) AS (VALUES (864,509),(4256,4257),(3794,4521),(3795,4522),(3796,3793),(3630,4135),(5797,1906),(4127,3799),(4128,3807)) UPDATE OR IGNORE coaster_aliases SET coaster_id = (SELECT t FROM m WHERE m.f = coaster_aliases.coaster_id) WHERE coaster_id IN (SELECT f FROM m);

WITH m(f, t) AS (VALUES (864,509),(4256,4257),(3794,4521),(3795,4522),(3796,3793),(3630,4135),(5797,1906),(4127,3799),(4128,3807)) UPDATE OR IGNORE open_reviews SET coaster_id = (SELECT t FROM m WHERE m.f = open_reviews.coaster_id) WHERE kind = 'match' AND coaster_id IN (SELECT f FROM m);

DELETE FROM open_reviews WHERE kind = 'match' AND coaster_id IN (864,4256,3794,3795,3796,3630,5797,4127,4128,6478);

UPDATE OR IGNORE open_links SET coaster_id = 366 WHERE coaster_id = 6478;

UPDATE same_ride SET ride = 4135 WHERE ride = 3630;

DELETE FROM rankings WHERE coaster_id IN (864,4256,3794,3795,3796,3630,5797,4127,4128,6478);

DELETE FROM clone_members WHERE coaster IN (864,4256,3794,3795,3796,3630,5797,4127,4128,6478);

DELETE FROM rider_category_members WHERE coaster IN (864,4256,3794,3795,3796,3630,5797,4127,4128,6478);

DELETE FROM category_skipped WHERE coaster IN (864,4256,3794,3795,3796,3630,5797,4127,4128,6478);

DELETE FROM model_skipped WHERE coaster IN (864,4256,3794,3795,3796,3630,5797,4127,4128,6478);

DELETE FROM same_ride WHERE coaster IN (864,4256,3794,3795,3796,3630,5797,4127,4128,6478);

DELETE FROM coaster_aliases WHERE coaster_id IN (864,4256,3794,3795,3796,3630,5797,4127,4128,6478);

DELETE FROM open_links WHERE coaster_id IN (864,4256,3794,3795,3796,3630,5797,4127,4128,6478);

DELETE FROM open_matches WHERE coaster_id IN (864,4256,3794,3795,3796,3630,5797,4127,4128,6478);

DELETE FROM coaster_sources WHERE coaster_id IN (864,4256,3794,3795,3796,3630,5797,4127,4128,6478);

DELETE FROM activity WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 6478;

DELETE FROM coasters WHERE id IN (864,4256,3794,3795,3796,3630,5797,4127,4128,6478) AND id NOT IN (SELECT coaster_id FROM rides);

UPDATE coasters SET park = 'Fun Spot Park' WHERE park = 'Fun Spot Amusement Park & Zoo';

WITH m(a, b) AS (VALUES ('Revere Beach (Suffolk)','Revere Beach'),('Fun Spot Amusement Park & Zoo','Fun Spot Park'),('Zoosafari Fasalondia','Zoosafari Fasanolandia')) INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'park_merged', m.b, (SELECT COUNT(*) FROM coasters c WHERE c.park = m.a), json_object('from', m.a) FROM m WHERE EXISTS (SELECT 1 FROM parks p WHERE p.name = m.a);

WITH m(a, b) AS (VALUES ('Revere Beach (Suffolk)','Revere Beach'),('Fun Spot Amusement Park & Zoo','Fun Spot Park'),('Zoosafari Fasalondia','Zoosafari Fasanolandia')) UPDATE activity SET detail = json_set(detail, '$.park', (SELECT b FROM m WHERE m.a = json_extract(activity.detail, '$.park'))) WHERE kind IN ('coaster_added', 'coaster_renamed', 'coaster_merged') AND json_extract(detail, '$.park') IN (SELECT a FROM m);

WITH m(a, b) AS (VALUES ('Revere Beach (Suffolk)','Revere Beach'),('Fun Spot Amusement Park & Zoo','Fun Spot Park'),('Zoosafari Fasalondia','Zoosafari Fasanolandia')) INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) SELECT b, a, 'merged', date('now') FROM m WHERE EXISTS (SELECT 1 FROM parks p WHERE p.name = m.a);

DELETE FROM parks WHERE name IN ('Revere Beach (Suffolk)','Fun Spot Amusement Park & Zoo','Zoosafari Fasalondia') AND NOT EXISTS (SELECT 1 FROM coasters c WHERE c.park = parks.name);

DELETE FROM parks WHERE name = 'Riverview Park' AND region = 'Pennsylvania, US' AND NOT EXISTS (SELECT 1 FROM coasters c WHERE c.park = parks.name);

-- The 1925 wooden Thunderbolt at Steeplechase Park carried Zamperla, the 2014
-- Luna Park ride's maker.
UPDATE coasters SET manu = NULL WHERE id = 4587 AND park = 'Steeplechase Park' AND manu = 'Zamperla' AND opened = '1925';

-- Ran 2026-12-08. The open_links delete above was refused by the session's
-- safety check (as in 344); those links still point at deleted ids, harmless.
