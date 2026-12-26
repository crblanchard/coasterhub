-- 648: minnesotacoasters' import stopped at exactly 90 rides (Carter, 2026-12-26: "can you
-- check what mason had entered and like redo it..?"). addRides wrote batches of 90 and the
-- second batch failed; the fix makes an import one transaction. The 59 lines matched by
-- hand were all kept in import_misses, so they go back as undated credits, like the other
-- 90. Lines the import matched by itself after the 90th (from partway through Hersheypark)
-- were never recorded anywhere: only Mason's own list has those. A scan of every save
-- found no other rider cut off this way.
-- Archived first in rider_archive, why 'before 648 import restore'. Run on D1 2026-12-26.
-- Also took out three park_renamed rows whose names only changed punctuation.
INSERT INTO rides (user_slug, coaster_id, d) SELECT 'minnesotacoasters', m.coaster_id, NULL FROM (SELECT coaster_id, MIN(rowid) r FROM import_misses WHERE user_slug = 'minnesotacoasters' AND coaster_id IS NOT NULL AND at = '2026-12-26T15:26:34.237Z' GROUP BY coaster_id) m JOIN coasters c ON c.id = m.coaster_id WHERE NOT EXISTS (SELECT 1 FROM rides r WHERE r.user_slug = 'minnesotacoasters' AND r.coaster_id = m.coaster_id) ORDER BY m.r;
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT '2026-12-26T15:26:43.500Z', 'minnesotacoasters', 'import', NULL, 149, '{"rides":149,"credits":149,"days":[],"calls":1}' WHERE NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'import' AND actor = 'minnesotacoasters');
