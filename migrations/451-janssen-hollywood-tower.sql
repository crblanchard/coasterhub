-- 451: LandErlebnis Janßen + Hollywood Tower (Carter's screenshots, 2026-12-14).
-- KidsBlitz: human-powered kiddie coaster, opened 2026-05-09, 0 inversions.
UPDATE coasters SET model = 'Kiddie', inv = 0, yr = 2026, opened = '2026-05-09', openedPrec = 'day' WHERE park = 'LandErlebnis Janßen' AND name = 'KidsBlitz' AND opened IS NULL;
-- Familienachterbahn: SBF Visa Big Apple / Wacky Worm, opened 2025-05-24.
UPDATE coasters SET manu = 'SBF Visa', model = 'Wacky Worm', inv = 0, yr = 2025, opened = '2025-05-24', openedPrec = 'day' WHERE park = 'LandErlebnis Janßen' AND name = 'Familienachterbahn' AND opened IS NULL;
-- Willi der Wurm (new): Güven Wacky Worm, 2020-05-25 to 2024.
INSERT INTO coasters (id, name, park, type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec, closed, closedPrec, laps)
SELECT (SELECT MAX(id) FROM coasters) + 1, 'Willi der Wurm', 'LandErlebnis Janßen', 'Steel', 'Güven Amusement Rides Factory', 'Wacky Worm', NULL, NULL, NULL, 0, NULL, 2020, '2020-05-25', 'day', '2024', 'year', 1
WHERE NOT EXISTS (SELECT 1 FROM coasters WHERE name = 'Willi der Wurm' AND park = 'LandErlebnis Janßen');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_added', c.name, NULL, json_object('id', c.id, 'park', c.park, 'via', 'sql') FROM coasters c WHERE c.name = 'Willi der Wurm' AND c.park = 'LandErlebnis Janßen' AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_added' AND json_extract(a.detail, '$.id') = c.id);
INSERT OR IGNORE INTO clone_members (coaster, group_id) SELECT c.id, g.id FROM coasters c, clone_groups g WHERE g.name = 'Wacky Worms' AND c.park = 'LandErlebnis Janßen' AND c.model = 'Wacky Worm' AND NOT EXISTS (SELECT 1 FROM clone_members m WHERE m.coaster = c.id) AND NOT EXISTS (SELECT 1 FROM category_skipped k WHERE k.coaster = c.id);
-- Hollywood Action Tower (Movieland Park) -> "Hollywood Tower" (Carter: drop
-- "Action"). Intamin Freefall, the same model as Demon Drop ('Intamin FreeFall'),
-- opened October 2006 (Coasterpedia).
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Hollywood Tower', NULL, json_object('id', id, 'from', name, 'park', park) FROM coasters WHERE id = 5764 AND name = 'Hollywood Action Tower';
UPDATE coasters SET name = 'Hollywood Tower', manu = 'Intamin', model = 'Intamin FreeFall', inv = COALESCE(inv, 0), yr = 2006, opened = '2006-10', openedPrec = 'month' WHERE id = 5764 AND name = 'Hollywood Action Tower';
