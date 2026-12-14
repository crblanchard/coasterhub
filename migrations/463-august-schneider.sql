-- 463: August Schneider, a German travelling showman on Rick Bannister's fair list, with his
-- former Berg & Tal (Pinfari, built 2009, defunct). Carter, 2026-12-14: "yes add august".
-- Not the same ride as Fredy Schneider's Berg & Tal Achterbahn (Pinfari, 1968). Travelling
-- showmen get no pin, like the other German fairs.
INSERT INTO parks (name, lat, lon, region, travel) SELECT 'August Schneider', NULL, NULL, 'Germany', 1 WHERE NOT EXISTS (SELECT 1 FROM parks WHERE name = 'August Schneider');
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps) SELECT (SELECT MAX(id) FROM coasters) + 1, 'Berg & Tal', 'August Schneider', 'Steel', 'Pinfari', NULL, NULL, NULL, NULL, NULL, NULL, 2009, '2009', 'year', '?', 'unknown', 1 WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Berg & Tal' AND park = 'August Schneider');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.name = 'Berg & Tal' AND c.park = 'August Schneider' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
