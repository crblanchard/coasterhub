-- Luge en Auge at La Schlucht is a concrete-trough summer luge (an alpine
-- slide), not a rail coaster (Carter, 2026-12-08: "yes please"). Nobody has
-- ridden or ranked it. The park's rail luge, Luge sur Rails (Wiegand,
-- 2024-07-27), is already on the site and stays. Same steps as 352.
DELETE FROM open_matches WHERE coaster_id = 3270;
DELETE FROM coaster_sources WHERE coaster_id = 3270;
UPDATE open_reviews SET decision = 'reject', note = coalesce(note,'') || ' — a trough luge (alpine slide), not a coaster; removed 2026-12-08', at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE coaster_id = 3270 AND decision = 'approve';
DELETE FROM activity WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') = 3270;
DELETE FROM coasters WHERE id = 3270 AND name = 'Luge en Auge' AND id NOT IN (SELECT coaster_id FROM rides);
