-- 340: two rows that are not roller coasters, removed (Carter, 2026-12-08,
-- from a rider's notes): "remove la descente du nil at parc asterix" (a rapids
-- ride, formerly Oxygénarium) and "remove fire on the mountain sdc" (Silver
-- Dollar City; the coaster there is Fire In The Hole). What /api/coasters
-- DELETE ?dropRides=1 does: the activity row names each rider whose count
-- changed (2 each, 1 ride apiece), then the rides, ranking and every row keyed
-- by the id go. Their open-data sources get an 'add' reject so an import does
-- not offer them again: both had been approved adds (2026-11-25), so those
-- rows flip to reject (the INSERT covers a database without them).
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_deleted', c.name, NULL, json_object('id', c.id, 'park', c.park, 'riders', (SELECT json_group_array(json_object('slug', x.slug, 'name', x.name, 'rides', x.n)) FROM (SELECT r.user_slug slug, u.name name, COUNT(*) n FROM rides r LEFT JOIN users u ON u.slug = r.user_slug WHERE r.coaster_id = c.id GROUP BY r.user_slug) x), 'rides', (SELECT COUNT(*) FROM rides WHERE coaster_id = c.id)) FROM coasters c WHERE (c.name = 'La Descente du Nil' AND c.park = 'Parc Astérix') OR (c.name = 'Fire on the Mountain' AND c.park = 'Silver Dollar City');
INSERT OR IGNORE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) VALUES ('add', 'dewiki', 'La Descente du Nil', 0, 'reject', 'not a coaster (rapids ride), removed 2026-12-08', 'crblanchard', strftime('%Y-%m-%dT%H:%M:%fZ','now')), ('add', 'wikidata', 'Q5451597', 0, 'reject', 'not a coaster, removed 2026-12-08', 'crblanchard', strftime('%Y-%m-%dT%H:%M:%fZ','now'));
UPDATE open_reviews SET decision = 'reject', note = note || ' — not a coaster, removed 2026-12-08', at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE kind = 'add' AND coaster_id = 0 AND ((source = 'dewiki' AND ref = 'La Descente du Nil') OR (source = 'wikidata' AND ref = 'Q5451597')) AND decision <> 'reject';
DELETE FROM rides WHERE coaster_id IN (SELECT id FROM coasters WHERE (name = 'La Descente du Nil' AND park = 'Parc Astérix') OR (name = 'Fire on the Mountain' AND park = 'Silver Dollar City'));
DELETE FROM rankings WHERE coaster_id IN (SELECT id FROM coasters WHERE (name = 'La Descente du Nil' AND park = 'Parc Astérix') OR (name = 'Fire on the Mountain' AND park = 'Silver Dollar City'));
DELETE FROM coaster_aliases WHERE coaster_id IN (SELECT id FROM coasters WHERE (name = 'La Descente du Nil' AND park = 'Parc Astérix') OR (name = 'Fire on the Mountain' AND park = 'Silver Dollar City'));
DELETE FROM open_links WHERE coaster_id IN (SELECT id FROM coasters WHERE (name = 'La Descente du Nil' AND park = 'Parc Astérix') OR (name = 'Fire on the Mountain' AND park = 'Silver Dollar City'));
DELETE FROM open_matches WHERE coaster_id IN (SELECT id FROM coasters WHERE (name = 'La Descente du Nil' AND park = 'Parc Astérix') OR (name = 'Fire on the Mountain' AND park = 'Silver Dollar City'));
DELETE FROM coaster_sources WHERE coaster_id IN (SELECT id FROM coasters WHERE (name = 'La Descente du Nil' AND park = 'Parc Astérix') OR (name = 'Fire on the Mountain' AND park = 'Silver Dollar City'));
DELETE FROM coasters WHERE ((name = 'La Descente du Nil' AND park = 'Parc Astérix') OR (name = 'Fire on the Mountain' AND park = 'Silver Dollar City')) AND id NOT IN (SELECT coaster_id FROM rides);
