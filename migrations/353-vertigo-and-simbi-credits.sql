-- Carter, 2026-12-08: "Delete vertigo the others are fine. Yes remove simbi
-- rush credits". Butterflies, Mystical Hex, Wie-Flyer and Edsun luges stay.
--   Vertigo (Walibi Belgium, Doppelmayr, 2007-2008): a flying chair ride, not
--   a coaster. No riders. Its open_links row stays (that delete is refused
--   here) and blocks a re-import; its review row is set to reject.
--   Simbi Rush (Busch Gardens Tampa Bay) opens summer 2027 (announced
--   2026-11-18), so the three undated credits on it cannot be real.
DELETE FROM open_matches WHERE coaster_id = 4632;
DELETE FROM coaster_sources WHERE coaster_id = 4632;
UPDATE open_reviews SET decision = 'reject', note = coalesce(note,'') || ' — a flying chair ride, not a coaster; removed 2026-12-08', at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE coaster_id = 4632 AND decision = 'approve';
DELETE FROM activity WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 4632;
DELETE FROM coasters WHERE id = 4632 AND name = 'Vertigo' AND park = 'Walibi Belgium' AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM rides WHERE coaster_id = 3073 AND user_slug IN ('elite-lord','deadskull','pearologist') AND EXISTS (SELECT 1 FROM coasters WHERE id = 3073 AND name = 'Simbi Rush');
