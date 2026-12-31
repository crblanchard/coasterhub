-- 785: old and new versions of one coaster (Carter, 2026-12-31: "one page that shows both. Then gives you the option to choose one or
-- two credits"; GhostRider and Hulk "look the same cause I'm sure most people will want it as two credits but want to give the option").
-- coasters.ver = the current version's id, on both rows. ver_one = 1 on the old row: counts once unless the rider says two (Tremors, both
-- US Big Thunders). version_credits: what each rider said; kept_pos holds the old version's ranking place while it counts once.
-- Everyone who has both today is written down as two first, so nobody's total changes. Fire In The Hole stays "totally separate".
-- The two ALTERs are not repeatable: skip one whose column exists. Also: Tremors (2025-) had no date; it reopened May 31, 2025 (krem.com).
CREATE TABLE IF NOT EXISTS version_credits (user_slug TEXT NOT NULL, ver INTEGER NOT NULL, two INTEGER NOT NULL, kept_pos INTEGER, PRIMARY KEY (user_slug, ver));
ALTER TABLE coasters ADD COLUMN ver_one INTEGER;
ALTER TABLE coasters ADD COLUMN ver INTEGER;
INSERT OR IGNORE INTO version_credits (user_slug, ver, two) SELECT DISTINCT a.user_slug, b.coaster_id, 1 FROM rides a JOIN rides b ON b.user_slug = a.user_slug WHERE (a.coaster_id = 658 AND b.coaster_id = 8152) OR (a.coaster_id = 6498 AND b.coaster_id = 13) OR (a.coaster_id = 1226 AND b.coaster_id = 16);
UPDATE coasters SET ver_one = 1 WHERE id IN (658, 6498, 1226);
UPDATE coasters SET ver = CASE WHEN id IN (46, 238) THEN 238 WHEN id IN (635, 1178) THEN 1178 WHEN id IN (7169, 17) THEN 17 WHEN id IN (1283, 888) THEN 888 WHEN id IN (658, 8152) THEN 8152 WHEN id IN (6498, 13) THEN 13 WHEN id IN (1226, 16) THEN 16 END WHERE id IN (46, 238, 635, 1178, 7169, 17, 1283, 888, 658, 8152, 6498, 13, 1226, 16);
UPDATE coasters SET yr = 2025, opened = '2025-05-31', openedPrec = 'day' WHERE id = 8152 AND name = 'Tremors (2025-)' AND opened IS NULL AND yr IS NULL;
