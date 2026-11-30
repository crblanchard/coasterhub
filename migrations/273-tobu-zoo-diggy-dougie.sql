-- 273: Diggy and Dougie's Mine Coaster at Tobu Zoo (Carter, 2026-11-30: "tobu
-- zoo is missing diggy and dougie's mine coaster"). Hoei Sangyo (Neil Tonge's
-- maker list, Coasterpedia's park table), opened 2014-03-21 (Coasterpedia).
-- Coasterpedia and coaster.cloud call it "Diggy & Daggy's Tram Coaster";
-- Carter's name is used, theirs kept as a former name. No model, no stats.
-- Safe to run twice.
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Diggy and Dougie''s Mine Coaster', 'Tobu Zoo', 'Steel', 'Hoei Sangyo', NULL, NULL, NULL, NULL, 0, NULL, 2014, '2014-03-21', 'day', NULL, NULL, 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Diggy and Dougie''s Mine Coaster' AND park = 'Tobu Zoo');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park) FROM coasters c WHERE c.name = 'Diggy and Dougie''s Mine Coaster' AND c.park = 'Tobu Zoo' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, 'Diggy & Daggy''s Tram Coaster', 'rcdb', date('now') FROM coasters WHERE name = 'Diggy and Dougie''s Mine Coaster' AND park = 'Tobu Zoo';
