-- 510: ArieForce One's move to Six Flags Magic Mountain (#1859, "Unknown") opens in
-- 2028, not 1986 (Carter, 2026-12-22). A Sources approval on 2026-12-20/21 took the
-- date from Wikipedia's Intamin list, whose "Unknown" at Magic Mountain is the old
-- Shockwave stand-up (1986-1988, #5553), matched here on name + park alone.
UPDATE coasters SET opened = '2028', openedPrec = 'year' WHERE id = 1859 AND park = 'Six Flags Magic Mountain' AND yr = 2028 AND opened = '1986';
UPDATE open_matches SET coaster_id = 5553, method = 'manual' WHERE source = 'enwiki' AND ref = 'List of Intamin rides#Unknown#Six Flags Magic Mountain' AND coaster_id = 1859;
UPDATE coaster_sources SET source = 'manual', ref = NULL WHERE coaster_id = 1859 AND field = 'opened' AND source = 'enwiki';
