-- 540: Wonderla Chennai, from Carter's RCDB screenshots (2026-12-23). Wonder
-- Splash opened with the park, 2025-12-02. Tanjora is a B&M Batman, moved from
-- Kuwait Entertainment City (Lightning, closed 2016-06-05; already linked), so
-- both rows join Batman clones, which is hand-picked. Its speed is 50 mph, as on
-- the other clones, not Wikipedia's 53.
UPDATE coasters SET opened = '2025-12-02', openedPrec = 'day', inv = COALESCE(inv, 0) WHERE name = 'Wonder Splash' AND park = 'Wonderla Amusement Park Chennai';
UPDATE coasters SET s = 50 WHERE (name = 'Tanjora' AND park = 'Wonderla Amusement Park Chennai') OR (name = 'Lightning' AND park = 'Kuwait Entertainment City');
INSERT OR REPLACE INTO coaster_sources (coaster_id, field, source, ref) SELECT id, 's', 'manual', 'screenshot (540)' FROM coasters WHERE (name = 'Tanjora' AND park = 'Wonderla Amusement Park Chennai') OR (name = 'Lightning' AND park = 'Kuwait Entertainment City');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'clone_set', 'Batman clones', COUNT(*), json_object('made', 0, 'via', '540') FROM coasters c WHERE ((c.name = 'Tanjora' AND c.park = 'Wonderla Amusement Park Chennai') OR (c.name = 'Lightning' AND c.park = 'Kuwait Entertainment City')) AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id) HAVING COUNT(*) > 0;
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c JOIN clone_groups g ON g.name = 'Batman clones' WHERE (c.name = 'Tanjora' AND c.park = 'Wonderla Amusement Park Chennai') OR (c.name = 'Lightning' AND c.park = 'Kuwait Entertainment City');
