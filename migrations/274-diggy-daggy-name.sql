-- 274: Tobu Zoo's ride takes Coasterpedia's name, "Diggy & Daggy's Tram
-- Coaster" (Carter, 2026-11-30: "keep the coasterpedia name actually change it
-- to that"). 273 added it an hour earlier as "Diggy and Dougie's Mine Coaster",
-- so its coaster_added row is re-labelled rather than a rename shown on
-- /changes; the old name stays a former name (Neil Tonge's maker list uses it),
-- and the Coasterpedia alias goes, now that it is the name. Safe to run twice.
UPDATE activity SET subject = 'Diggy & Daggy''s Tram Coaster' WHERE kind = 'coaster_added' AND subject = 'Diggy and Dougie''s Mine Coaster' AND json_extract(detail, '$.park') = 'Tobu Zoo';
UPDATE coasters SET name = 'Diggy & Daggy''s Tram Coaster' WHERE name = 'Diggy and Dougie''s Mine Coaster' AND park = 'Tobu Zoo';
DELETE FROM coaster_aliases WHERE former_name = 'Diggy & Daggy''s Tram Coaster' AND coaster_id = (SELECT id FROM coasters WHERE name = 'Diggy & Daggy''s Tram Coaster' AND park = 'Tobu Zoo');
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Diggy and Dougie''s Mine Coaster', 'rcdb', date('now') FROM coasters WHERE name = 'Diggy & Daggy''s Tram Coaster' AND park = 'Tobu Zoo';
