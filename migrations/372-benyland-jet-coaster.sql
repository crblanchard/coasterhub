-- Benyland's Jet Coaster, 1968-04-14 to 2022-11-07, from Carter's
-- screenshot, 2026-12-08. Dates only.
INSERT INTO coasters (id, name, park, type, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Jet Coaster', 'Benyland', 'Steel', 1968, '1968-04-14', 'day', '2022-11-07', 'day', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Jet Coaster' AND park = 'Benyland');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.park = 'Benyland' AND c.name = 'Jet Coaster' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
