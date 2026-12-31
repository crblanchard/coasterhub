-- 785: old and new versions of one coaster (Carter, 2026-12-31). Two linked pages, built "the same way you build the racing coaster
-- pages", with "a Mobius-type checkbox that says count as two credits". coasters.ver = the current version's id, on both rows.
-- ver_one = 1 on both rows: counts once unless the rider ticks it, and is ONE entry on Global (Tremors, both US Big Thunders).
-- GhostRider, Hulk, Disneyland Space Mountain, Enzian: two unless unticked, two on Global. Fire In The Hole stays "totally separate".
-- version_credits: what each rider said. Rankings never change with it.
-- Everyone who has both today is written down as two first, so nobody's total changes. No ride or ranking is touched.
-- The two ALTERs are not repeatable: skip one whose column exists.
-- Tremors: named like the others, "Tremors (Old)" and "Tremors". Reopened May 31, 2025 (krem.com, cdapress.com); last old season 2024. The
-- layout and structure stayed, so the new row's blanks take the old one's manufacturer, height, speed, length, inversions.
CREATE TABLE IF NOT EXISTS version_credits (user_slug TEXT NOT NULL, ver INTEGER NOT NULL, two INTEGER NOT NULL, PRIMARY KEY (user_slug, ver));
INSERT OR IGNORE INTO version_credits (user_slug, ver, two) SELECT DISTINCT a.user_slug, b.coaster_id, 1 FROM rides a JOIN rides b ON b.user_slug = a.user_slug WHERE (a.coaster_id = 658 AND b.coaster_id = 8152) OR (a.coaster_id = 6498 AND b.coaster_id = 13) OR (a.coaster_id = 1226 AND b.coaster_id = 16);
ALTER TABLE coasters ADD COLUMN ver_one INTEGER;
ALTER TABLE coasters ADD COLUMN ver INTEGER;
UPDATE coasters SET ver_one = 1 WHERE id IN (658, 8152, 6498, 13, 1226, 16);
UPDATE coasters SET ver = CASE WHEN id IN (46, 238) THEN 238 WHEN id IN (635, 1178) THEN 1178 WHEN id IN (7169, 17) THEN 17 WHEN id IN (1283, 888) THEN 888 WHEN id IN (658, 8152) THEN 8152 WHEN id IN (6498, 13) THEN 13 WHEN id IN (1226, 16) THEN 16 END WHERE id IN (46, 238, 635, 1178, 7169, 17, 1283, 888, 658, 8152, 6498, 13, 1226, 16);
UPDATE coasters SET name = 'Tremors (Old)', closed = COALESCE(closed, '2024'), closedPrec = COALESCE(closedPrec, 'year') WHERE id = 658 AND name = 'Tremors' AND park = 'Silverwood Theme Park';
UPDATE coasters SET name = 'Tremors', yr = 2025, opened = '2025-05-31', openedPrec = 'day', manu = 'Custom Coasters International', h = 85, s = 50, l = 3158, inv = 0 WHERE id = 8152 AND name = 'Tremors (2025-)' AND opened IS NULL AND h IS NULL AND manu IS NULL;
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 8152, 'Tremors (2025-)', 'search', '2026-12-31' WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases WHERE coaster_id = 8152 AND former_name = 'Tremors (2025-)');
INSERT INTO activity (at, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'coaster_renamed', c.name, json_object('id', c.id, 'from', v.column2, 'park', c.park) FROM (VALUES (658, 'Tremors'), (8152, 'Tremors (2025-)')) v JOIN coasters c ON c.id = v.column1 WHERE NOT EXISTS (SELECT 1 FROM activity a WHERE a.kind = 'coaster_renamed' AND json_extract(a.detail, '$.id') = c.id AND json_extract(a.detail, '$.from') = v.column2);
