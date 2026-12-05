-- 335: "Unknown" rows that duplicate a named ride at the same park (Carter, 2026-12-05:
-- "Where else do we have unknowns I feel like a lot are duplicates" -> "Yes both groups").
-- 22 rows: same maker/model and years or stats as a named ride there, or the park's only
-- other ride by that maker. Two (Parc Spirou's Unknown (2), Parque de la Ciudad's) match
-- more than one ride, so they are only deleted. None has rides, rankings, clones or
-- relocation links. Before deleting, a blank height/length/speed/inversions/duration/
-- maker/model on the named ride is filled from the duplicate, with its source; the
-- duplicate's source links move to the named ride so an import does not offer it again.
-- Kept: unnamed future rides and old rides with no match. Idempotent via _m335 rebuild.

DROP TABLE IF EXISTS _m335;
CREATE TABLE _m335 AS SELECT d.id AS dup, k.id AS keep FROM (VALUES ('Unknown','Acushnet Park','Roller Coaster'),('Unknown','Amusementspark Tivoli','Achtbaan'),('Unknown','Himleriket','Wacky Worm'),('Unknown','Kinderstad Heerlen','Spinning Coaster'),('Unknown (2)','Kinderstad Heerlen','Achtbaan'),('Unknown','Mega Speelstad','Butterfly'),('Unknown','Phantasialand','Gebirgsbahn'),('Unknown','Fantasiana','Helios'),('Unknown','Parc Spirou Provence','Kyûbi Unchained'),('Unknown (2)','Parc Spirou Provence',NULL),('Unknown','La Récré des 3 Curés','Jeepo Dino'),('Unknown','Särkänniemi','Konect'),('Unknown','Wonderla Amusement Park Bangalore','Garuda Glide'),('Unknown','Plopsa Coo','Vicky The Ride'),('Unknown','Plopsa Indoor Coevorden','Wickiebaan'),('Unknown','Plopsa Indoor Hasselt','Wickie Coaster'),('Unknown','Avonturenpark Hellendoorn','RidderStrijd'),('Unknown','Mini Mundi','Achtbaan'),('Unknown','De Waarbeek','Raptor Adventure'),('Unknown (2)','Julianatoren','Texas Twister'),('Unknown','Selva Mágica','Catarina'),('Unknown','Parque de la Ciudad',NULL)) v JOIN coasters d ON d.name = v.column1 AND d.park = v.column2 LEFT JOIN coasters k ON k.name = v.column3 AND k.park = v.column2;
UPDATE OR IGNORE coaster_sources SET coaster_id = (SELECT m.keep FROM _m335 m WHERE m.dup = coaster_sources.coaster_id) WHERE coaster_id IN (SELECT dup FROM _m335 WHERE keep IS NOT NULL) AND EXISTS (SELECT 1 FROM _m335 m JOIN coasters k ON k.id = m.keep WHERE m.dup = coaster_sources.coaster_id AND CASE coaster_sources.field WHEN 'h' THEN k.h WHEN 'l' THEN k.l WHEN 's' THEN k.s WHEN 'inv' THEN k.inv WHEN 'dur' THEN k.dur WHEN 'manu' THEN k.manu WHEN 'model' THEN k.model ELSE 'x' END IS NULL);
UPDATE coasters SET h = COALESCE(h, (SELECT d.h FROM _m335 m JOIN coasters d ON d.id = m.dup WHERE m.keep = coasters.id)), l = COALESCE(l, (SELECT d.l FROM _m335 m JOIN coasters d ON d.id = m.dup WHERE m.keep = coasters.id)), s = COALESCE(s, (SELECT d.s FROM _m335 m JOIN coasters d ON d.id = m.dup WHERE m.keep = coasters.id)), inv = COALESCE(inv, (SELECT d.inv FROM _m335 m JOIN coasters d ON d.id = m.dup WHERE m.keep = coasters.id)), dur = COALESCE(dur, (SELECT d.dur FROM _m335 m JOIN coasters d ON d.id = m.dup WHERE m.keep = coasters.id)), manu = COALESCE(manu, (SELECT d.manu FROM _m335 m JOIN coasters d ON d.id = m.dup WHERE m.keep = coasters.id)), model = COALESCE(model, (SELECT d.model FROM _m335 m JOIN coasters d ON d.id = m.dup WHERE m.keep = coasters.id)) WHERE id IN (SELECT keep FROM _m335 WHERE keep IS NOT NULL);
UPDATE OR IGNORE open_links SET coaster_id = (SELECT m.keep FROM _m335 m WHERE m.dup = open_links.coaster_id) WHERE coaster_id IN (SELECT dup FROM _m335 WHERE keep IS NOT NULL);
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', '335', 'rides', 0) FROM coasters c JOIN _m335 m ON m.dup = c.id;
DELETE FROM coaster_sources WHERE coaster_id IN (SELECT dup FROM _m335);
DELETE FROM open_links WHERE coaster_id IN (SELECT dup FROM _m335);
DELETE FROM open_facts WHERE coaster_id IN (SELECT dup FROM _m335);
DELETE FROM coasters WHERE id IN (SELECT dup FROM _m335);
DROP TABLE _m335;
