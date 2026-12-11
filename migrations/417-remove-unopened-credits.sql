-- Credits on coasters that have not opened yet (Carter, 2026-12-11: "remove
-- all of them, move maxg's to cj barrymore's"). All undated, most likely from
-- a "Check all" at the park before welcome.html skipped unopened rides
-- (2026-12-09). Coasters matched by name + park.
--
-- maxg's "Loop Coaster" (Swampy Jack's, not open) is the relocated "Loop
-- Roller Coaster" at CJ Barrymore's (2016-2025), where they rode it: the
-- credit and the ranking move there rather than going.
-- Safe to run twice.

UPDATE rides SET coaster_id = (SELECT id FROM coasters WHERE name = 'Loop Roller Coaster' AND park = 'CJ Barrymore''s')
 WHERE user_slug = 'maxg' AND coaster_id = (SELECT id FROM coasters WHERE name = 'Loop Coaster' AND park = 'Swampy Jack''s Wongo Adventure');
UPDATE rankings SET coaster_id = (SELECT id FROM coasters WHERE name = 'Loop Roller Coaster' AND park = 'CJ Barrymore''s')
 WHERE user_slug = 'maxg' AND coaster_id = (SELECT id FROM coasters WHERE name = 'Loop Coaster' AND park = 'Swampy Jack''s Wongo Adventure');

-- The unopened coasters, as of 2026-12-11.
CREATE TEMP TABLE IF NOT EXISTS unopened AS SELECT id FROM coasters WHERE (name, park) IN (VALUES
  ('Flying Lili','Wiener Prater'), ('Fast & Furious: Hollywood Drift','Universal Studios Florida'),
  ('Fenix','Gröna Lund'), ('Red Fox Run','Canobie Lake Park'), ('Sky Hawk','Six Flags Great America'),
  ('Thrill Glider','Six Flags Magic Mountain'), ('Unknown','Fuji-Q Highland'), ('Unknown','Europa Park'),
  ('Missie Luminar','Efteling'), ('Loop Coaster','Swampy Jack''s Wongo Adventure'), ('Unknown','Legoland Windsor'))
  AND closed IS NULL;
DELETE FROM rankings WHERE coaster_id IN (SELECT id FROM unopened);
DELETE FROM rides WHERE coaster_id IN (SELECT id FROM unopened);
