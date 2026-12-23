-- 537: Mondo Verde (Landgraaf). Its two coasters were on file under SnowWorld
-- Landgraaf next door, matched there by map distance; a rider added the park and
-- both rides again today, with blanks. RCDB (Carter's screenshots, 2026-12-23)
-- and Coasterpedia have both at Mondo Verde only, and SnowWorld with nothing but
-- its Alpine Coaster (2012). Carter: "it was never here, so yes please merge".
-- The old rows (3158 Havana, 3159 Achtbaan) keep their stats, links, categories,
-- one rider's rankings and the Liseberg relocation, so they move to Mondo Verde
-- and the new rows (7177, 7178) fold into them. Every ride is kept: brum's are
-- two undated each and nobody holds both copies.
-- Park: country as region, city, and a pin (Coasterpedia's for Havana).
UPDATE parks SET region = 'Netherlands', city = COALESCE(city, 'Landgraaf'), lat = COALESCE(lat, 50.8878), lon = COALESCE(lon, 6.0315) WHERE name = 'Mondo Verde';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', a.park) FROM coasters a JOIN coasters b ON b.name = a.name AND b.park = 'SnowWorld Landgraaf' WHERE a.park = 'Mondo Verde' AND a.id IN (7177, 7178);
UPDATE coasters SET park = 'Mondo Verde' WHERE id IN (3158, 3159) AND park = 'SnowWorld Landgraaf';
UPDATE rides SET coaster_id = CASE coaster_id WHEN 7177 THEN 3158 ELSE 3159 END WHERE coaster_id IN (7177, 7178);
UPDATE fix_suggestions SET coaster_id = CASE coaster_id WHEN 7177 THEN 3158 ELSE 3159 END WHERE coaster_id IN (7177, 7178);
UPDATE OR IGNORE open_links SET coaster_id = 3159 WHERE coaster_id = 7178;
DELETE FROM open_links WHERE coaster_id IN (7177, 7178);
UPDATE OR IGNORE open_facts SET coaster_id = CASE coaster_id WHEN 7177 THEN 3158 ELSE 3159 END WHERE coaster_id IN (7177, 7178);
DELETE FROM open_facts WHERE coaster_id IN (7177, 7178);
DELETE FROM rider_add_reviews WHERE coaster_id IN (7177, 7178);
DELETE FROM coaster_sources WHERE coaster_id IN (7177, 7178);
UPDATE activity SET detail = replace(replace(detail, '7177', '3158'), '7178', '3159') WHERE kind = 'credits' AND actor = 'brum' AND detail LIKE '%"ids":[4951,6452,7177,7178]%';
DELETE FROM coasters WHERE id IN (7177, 7178) AND park = 'Mondo Verde' AND id NOT IN (SELECT coaster_id FROM rides) AND id NOT IN (SELECT coaster_id FROM rankings);
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Wilde Tijger Achtbaan', 'rcdb', '2026-12-23' FROM coasters WHERE name = 'Achtbaan' AND park = 'Mondo Verde';
UPDATE coasters SET yr = 2012, opened = '2012', openedPrec = 'year' WHERE name = 'Alpine Coaster' AND park = 'SnowWorld Landgraaf' AND opened IS NULL;
