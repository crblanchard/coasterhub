-- 313: "The Time Machine" at Freestyle Music Park is just "Time Machine"
-- (Carter, 2026-12-02: "should remove 'the'"). A correction, not a past name,
-- so no alias; /updates gets a coaster_renamed row. Run on D1 the same night.
UPDATE coasters SET name = 'Time Machine' WHERE name = 'The Time Machine' AND park = 'Freestyle Music Park';
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Time Machine', NULL, json_object('id', id, 'from', 'The Time Machine', 'park', park) FROM coasters WHERE name = 'Time Machine' AND park = 'Freestyle Music Park' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_renamed' AND a.subject = 'Time Machine' AND json_extract(a.detail, '$.from') = 'The Time Machine');
