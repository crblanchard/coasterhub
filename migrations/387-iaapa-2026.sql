-- 387: Star Chaser (2026) at IAAPA (Carter, 2026-12-09: "Star Chaser (2026) is regular
-- small SBF Visa figure"). Read as SBF Visa's small figure-eight spinning coaster, the
-- model the site stores as 'SBF Visa Spinner' (Twist-N-Shout (2024) and Paul Bunyan's
-- Log Haul (2025) at the same show). IAAPA Expo 2026 ran 17-20 November.

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Star Chaser (2026)', 'IAAPA', 'Steel', 'SBF Visa', 'SBF Visa Spinner', NULL, NULL, NULL, NULL, NULL, 2026, '2026-11', 'month', '2026-11', 'month', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Star Chaser (2026)' AND park = 'IAAPA');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.name = 'Star Chaser (2026)' AND c.park = 'IAAPA' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c JOIN clone_groups g ON g.name = 'SBF Visa Spinners' WHERE c.name = 'Star Chaser (2026)' AND c.park = 'IAAPA';
