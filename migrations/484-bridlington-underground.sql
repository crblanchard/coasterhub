-- 484, Carter 2026-12-14:
-- "carousel park is the old name bridlington is the new name." 474 had it
-- backwards: the park is Bridlington Fun Park again, with Carousel Park
-- Adventure Island (and Harem Leisure) as former names. 474's park_renamed row
-- is dropped rather than answered with a second rename, so /updates never shows
-- the round trip; the other 474 activity rows have the park name rewritten.
UPDATE parks SET name = 'Bridlington Fun Park' WHERE name = 'Carousel Park Adventure Island' AND NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Bridlington Fun Park');
UPDATE coasters SET park = 'Bridlington Fun Park' WHERE park = 'Carousel Park Adventure Island';
DELETE FROM park_aliases WHERE park = 'Carousel Park Adventure Island' AND former_name = 'Bridlington Fun Park';
UPDATE park_aliases SET park = 'Bridlington Fun Park' WHERE park = 'Carousel Park Adventure Island';
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Bridlington Fun Park', 'Carousel Park Adventure Island', 'rcdb', date('now'));
DELETE FROM activity WHERE kind = 'park_renamed' AND subject = 'Carousel Park Adventure Island';
UPDATE activity SET detail = replace(detail, 'Carousel Park Adventure Island', 'Bridlington Fun Park') WHERE detail LIKE '%Carousel Park Adventure Island%';

-- "i don't think underground exploration was ever at happy valley shenzhen
-- delete that." Row 4856 (2010, no riders, no links) duplicates the Window of
-- the World ride (6857, Coasterpedia's page). Its coaster_added row goes too.
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Underground Exploration' AND park = 'Happy Valley (Shenzhen)');
DELETE FROM activity WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = (SELECT id FROM coasters WHERE name = 'Underground Exploration' AND park = 'Happy Valley (Shenzhen)');
DELETE FROM coasters WHERE name = 'Underground Exploration' AND park = 'Happy Valley (Shenzhen)' AND NOT EXISTS (SELECT 1 FROM rides WHERE coaster_id = coasters.id);

-- Carter: "if you're decently sure i think we should push" (the Models tab). The 25
-- pending Claude picks were all "Wacky Worm" by name (Worm Coaster, Fruit Worm,
-- Apple Coaster, Pomme ...); applied, then 216 re-run (25 joined Wacky Worms). The
-- ~380 Coasterpedia product suggestions are left: most would mint new model strings.
UPDATE coasters SET model = 'Wacky Worm' WHERE id IN (1729,2624,2776,2787,2829,4005,4171,4179,4475,4934,4935,4941,5064,5099,5137,5273,5310,5806,5829,5913,6044,6086,6174,6341,6350) AND (model IS NULL OR model = '');
