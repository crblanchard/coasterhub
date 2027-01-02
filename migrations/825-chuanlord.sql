-- 2027-01-02, Carter's RCDB screenshots of Chuanlord Holiday Manor. Self-Spinning Pulley is now called Spin-Sliding Cart and
-- was removed in 2026. Happy Family, Sliding Dragon, Spinning Coaster and Jungle Mouse match what we have; RCDB names no
-- manufacturer for any of them, so those stay blank.
UPDATE coasters SET name = 'Spin-Sliding Cart', closed = '2026', closedPrec = 'year' WHERE id = 2449 AND park = 'Chuanlord Holiday Manor' AND name = 'Self-Spinning Pulley' AND closed IS NULL;
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 2449, 'Self-Spinning Pulley', 'rcdb', strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases WHERE coaster_id = 2449 AND former_name = 'Self-Spinning Pulley');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', name, NULL, json_object('id', id, 'from', 'Self-Spinning Pulley', 'park', park) FROM coasters c WHERE id = 2449 AND name = 'Spin-Sliding Cart' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_renamed' AND json_extract(a.detail,'$.id') = 2449 AND a.subject = c.name);
UPDATE coasters SET inv = 0 WHERE id IN (5865, 5866) AND park = 'Chuanlord Holiday Manor' AND inv IS NULL;
