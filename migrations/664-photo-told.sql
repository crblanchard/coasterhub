-- 664: when a rider was told their photo was approved (Carter, 2026-12-26: one "10 photos approved" after a batch, not ten pushes).
-- NULL = approved but not told yet (tellApproved in the Worker). Everything approved before today counts as told, so nobody hears about old ones.
-- Run once: SQLite has no ADD COLUMN IF NOT EXISTS ("duplicate column name: told" means it is done).
ALTER TABLE photo_uploads ADD COLUMN told TEXT;
UPDATE photo_uploads SET told = reviewed_at WHERE status = 'approved' AND told IS NULL;
