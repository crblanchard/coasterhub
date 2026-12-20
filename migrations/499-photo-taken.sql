-- 499: when a rider's photo was taken (Carter, 2026-12-20: "Should we put years
-- on peoples' photos? ... Yes auto please. Let's call all the uploaded ones so
-- far 2026 for now").
--
-- photo_uploads.taken: 'YYYY', 'YYYY-MM' or 'YYYY-MM-DD', the same form
-- open_images.taken uses, so a photo's credit line shows it the same way
-- ("@carter · Jul 2025", or "@carter · 2026" for a year alone). New uploads fill
-- it from the photo's own EXIF date, read in the browser before the photo is
-- shrunk (app.js uploadPhoto); a photo with no date stays NULL. Every photo
-- uploaded before this is called 2026, as Carter asked.
--
-- The ALTER cannot run twice (SQLite has no ADD COLUMN IF NOT EXISTS); the
-- worker reads without the column until it exists. The UPDATE only touches
-- photos uploaded before today, so a second run is a no-op and never overwrites
-- a new upload that simply had no date.

ALTER TABLE photo_uploads ADD COLUMN taken TEXT;
UPDATE photo_uploads SET taken = '2026' WHERE taken IS NULL AND at < '2026-12-21';
