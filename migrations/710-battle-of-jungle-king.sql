-- Battle of Jungle King, Hefei Sunac Land, is two tracks (Carter, 2026-12-28, with an RCDB
-- screenshot): Tiger, 2 inversions, and Dragon, 3. Jinma Broken Rail Coaster, 2016-09-24.
-- 4859 becomes Dragon: the three saved lists that name a side for it all have Dragon first.
-- 8185 is the Tiger row a rider's import added as "899,Battle of Jungle King (Tiger)" (their
-- list's own line number); it gets its proper name and stats. No ride is moved or removed.
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_renamed', 'Battle of Jungle King (Dragon)', NULL, json_object('id', id, 'from', name, 'park', park, 'via', 'sql') FROM coasters WHERE id = 4859 AND name = 'Battle of Jungle King' AND park = 'Hefei Sunac Land';
UPDATE coasters SET name = 'Battle of Jungle King (Dragon)', model = 'Jinma Broken Rail Coaster', inv = 3, opened = '2016-09-24', openedPrec = 'day' WHERE id = 4859 AND name = 'Battle of Jungle King' AND park = 'Hefei Sunac Land';
UPDATE coasters SET name = 'Battle of Jungle King (Tiger)', manu = 'Jinma Rides', model = 'Jinma Broken Rail Coaster', inv = 2, yr = 2016, opened = '2016-09-24', openedPrec = 'day' WHERE id = 8185 AND name = '899,Battle of Jungle King (Tiger)' AND park = 'Hefei Sunac Land';
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 4859, 'Battle of Jungle King', 'search', '2026-12-28' WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases WHERE coaster_id = 4859 AND former_name = 'Battle of Jungle King');
