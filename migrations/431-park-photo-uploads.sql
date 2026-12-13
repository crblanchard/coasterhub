-- Riders can upload photos of a PARK, not just a coaster (Carter, 2026-12-13,
-- passing on Keltan: "Could we get the ability to upload a photo for a park
-- instead of just a coaster?").
--
-- A park photo is a photo_uploads row with coaster_id 0 and the park's name in
-- the new `park` column. It goes through the same review on /photo-review and,
-- once approved, leads the park's photos (/api/park-photos). Until this runs, a
-- park upload answers 503 naming this file; coaster uploads are unaffected.
--
-- Run once. SQLite has no ADD COLUMN IF NOT EXISTS: a second run fails with
-- "duplicate column name: park", which means it is already done.

ALTER TABLE photo_uploads ADD COLUMN park TEXT;
