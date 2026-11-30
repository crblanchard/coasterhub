-- 289: Real Madrid World (Dubai Parks and Resorts, UAE), its own park beside
-- Motiongate (Carter, 2026-11-30: "hala madrid and wave - la ola are at real
-- madrid world in the UAE right next to motiongate but not at motiongate so
-- they both need to be moved"). Pin from Wikipedia/Wikidata (24.922107,
-- 55.010102). Both coasters move there; their coaster_added rows point at the
-- new park, as 200 did for the Happy Valley split. Hala Madrid was also
-- reopened by 288. Safe to run twice.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'Real Madrid World', 24.922107, 55.010102, 'United Arab Emirates', 0 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'Real Madrid World');
UPDATE coasters SET park = 'Real Madrid World' WHERE park = 'Motiongate' AND name IN ('Hala Madrid', 'Wave - La Ola') AND NOT EXISTS (SELECT 1 FROM coasters o WHERE o.park = 'Real Madrid World' AND o.name = coasters.name);
UPDATE activity SET detail = json_set(detail, '$.park', 'Real Madrid World') WHERE kind = 'coaster_added' AND json_extract(detail, '$.park') = 'Motiongate' AND json_extract(detail, '$.id') IN (SELECT id FROM coasters WHERE park = 'Real Madrid World');
-- Its former name (Carter, same evening: "former name Bollywood (2016-2023)
-- then Real Madrid World starting 2024"): Bollywood Parks Dubai, the park's
-- full name then. Search and the park page show it.
INSERT OR IGNORE INTO park_aliases (park, former_name, note, added) VALUES ('Real Madrid World', 'Bollywood Parks Dubai', '2016-2023; Real Madrid World from 2024', date('now'));
