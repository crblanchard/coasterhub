-- 387: Star Chaser (2026) at IAAPA (Carter, 2026-12-09: "Star Chaser (2026) is regular
-- small SBF Visa figure"). Carter's photo shows a train of linked, forward-facing cars
-- (no spinning), so the model is 'SBF Visa Family Coaster', not the Spinner and not in
-- the SBF Visa Spinners category. IAAPA Expo 2026 ran 17-20 November.

INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Star Chaser (2026)', 'IAAPA', 'Steel', 'SBF Visa', 'SBF Visa Family Coaster', NULL, NULL, NULL, NULL, NULL, 2026, '2026-11', 'month', '2026-11', 'month', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Star Chaser (2026)' AND park = 'IAAPA');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.name = 'Star Chaser (2026)' AND c.park = 'IAAPA' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
UPDATE coasters SET model = 'SBF Visa Family Coaster' WHERE name = 'Star Chaser (2026)' AND park = 'IAAPA';
DELETE FROM clone_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Star Chaser (2026)' AND park = 'IAAPA');
