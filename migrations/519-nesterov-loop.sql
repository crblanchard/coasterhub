-- 519, Carter 2026-12-22 (RCDB screenshot): Velikolukskiy Myasokombinat at Divo
-- Ostrov is Nesterov Loop now (old name until 2025), and its blank stats filled.
-- "divo is fine": the park keeps our name, and Xuzhou Paradise stays too.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Nesterov Loop', NULL, json_object('id', id, 'from', name, 'park', park) FROM coasters WHERE name = 'Velikolukskiy Myasokombinat' AND park = 'Divo Ostrov';
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT id, name, 'rcdb', date('now') FROM coasters WHERE name = 'Velikolukskiy Myasokombinat' AND park = 'Divo Ostrov';
UPDATE coasters SET name = 'Nesterov Loop', h = COALESCE(h, 124), s = COALESCE(s, 62.1), l = COALESCE(l, 3464), inv = COALESCE(inv, 4), dur = COALESCE(dur, 150) WHERE name = 'Velikolukskiy Myasokombinat' AND park = 'Divo Ostrov';
