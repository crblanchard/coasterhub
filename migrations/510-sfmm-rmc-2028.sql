-- 510: ArieForce One's move to Six Flags Magic Mountain (#1859, "Unknown") opens in
-- 2028, not 1986 (Carter, 2026-12-22). A Sources approval on 2026-12-20/21 took the
-- date from Wikipedia's Intamin list, whose "Unknown" at Magic Mountain is the old
-- Shockwave stand-up (1986-1988, #5553), matched here on name + park alone.
UPDATE coasters SET opened = '2028', openedPrec = 'year' WHERE id = 1859 AND park = 'Six Flags Magic Mountain' AND yr = 2028 AND opened = '1986';
UPDATE open_matches SET coaster_id = 5553, method = 'manual' WHERE source = 'enwiki' AND ref = 'List of Intamin rides#Unknown#Six Flags Magic Mountain' AND coaster_id = 1859;
UPDATE coaster_sources SET source = 'manual', ref = NULL WHERE coaster_id = 1859 AND field = 'opened' AND source = 'enwiki';
-- And keep it from coming back: the decision match-sources.py honours on each
-- refresh, plus the facts and link rows already loaded.
INSERT OR REPLACE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) VALUES ('match','enwiki','List of Intamin rides#Unknown#Six Flags Magic Mountain',1859,'reject','the old Shockwave, not the 2028 RMC','sql',strftime('%Y-%m-%dT%H:%M:%fZ','now')), ('match','enwiki','List of Intamin rides#Unknown#Six Flags Magic Mountain',5553,'approve','the old Shockwave','sql',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
UPDATE open_facts SET coaster_id = 5553 WHERE coaster_id = 1859 AND source = 'enwiki' AND ref = 'List of Intamin rides#Unknown#Six Flags Magic Mountain';
UPDATE open_links SET coaster_id = 5553, method = 'approved' WHERE coaster_id = 1859 AND source = 'enwiki' AND ref = 'List of Intamin rides#Unknown#Six Flags Magic Mountain';
