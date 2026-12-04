-- 329: an index on open_gallery.file (Carter, 2026-12-04: duplicate photos and
-- "demon at California's great America and six flags great America are mixed
-- up"). coasterPhotos now looks each candidate file up in every coaster's
-- Commons folder to drop another ride's photo; this keeps that lookup quick.
-- build-gallery-sql.py empties the table with DELETE, so the index stays.
CREATE INDEX IF NOT EXISTS open_gallery_file ON open_gallery(file);
