-- 566: Alpenexpress Enzian (Europa Park): 888 is the rebuilt ride but carried the 1984 original's dates and
-- stats (Carter's RCDB screenshot, 2026-12-24: "dates are wrong for new one"). Coasterpedia agrees: opened
-- 26 April 2024. The original's stats go to 1283 (Old) first, blanks only; the new one's stats are not published.
-- The Coasterpedia and English Wikipedia pages linked to 888 are about the original, so the links follow.
-- No rides or rankings are touched here.
UPDATE coasters SET (h, s, l, inv, dur, opened, openedPrec) = (SELECT 19.7, 28, 866.1, 0, 84, '1984', 'year') WHERE id = 1283 AND name = 'Alpenexpress Enzian (Old)' AND h IS NULL AND l IS NULL AND opened IS NULL;
UPDATE coasters SET yr = 2024, opened = '2024-04-26', openedPrec = 'day', closed = NULL, closedPrec = NULL, h = NULL, s = NULL, l = NULL, dur = NULL WHERE id = 888 AND name = 'Alpenexpress Enzian' AND park = 'Europa Park' AND opened = '1984';
UPDATE open_links SET coaster_id = 1283 WHERE coaster_id = 888 AND ((source = 'coasterpedia' AND ref LIKE '%opened 1984)') OR source = 'enwiki');
INSERT OR IGNORE INTO open_links (coaster_id, source, ref, method, added) SELECT 888, source, ref, 'hand', date('now') FROM open_items WHERE source = 'coasterpedia' AND ref = 'Alpenexpress "Enzian" (Europa-Park; opened 2024)';
