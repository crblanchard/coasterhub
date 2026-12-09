-- Riders' own coaster photos, waiting for review (Carter, 2026-12-09: "Upload
-- photo ... photos must be taken by you for licensing reasons and you give
-- coaster hub the right to use it. And set up a moderation page so I can
-- review and approve photos before they go live").
--
-- The Worker creates this table itself on the first upload (POST
-- /api/photo-upload), so nothing has to be run before the code ships; this
-- file records the shape. The image lives in the coasterhub-avatars R2 bucket
-- under photos/<key> and is served at /photos/<key>. status is pending until
-- an admin approves or rejects it on /photo-review; a rejected photo's file is
-- deleted and its row kept. Approved ones lead the coaster's photos
-- (coasterPhotos in worker.js).
CREATE TABLE IF NOT EXISTS photo_uploads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  coaster_id INTEGER NOT NULL,
  slug TEXT NOT NULL,
  key TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  status TEXT NOT NULL DEFAULT 'pending',
  at TEXT NOT NULL,
  reviewed_by TEXT,
  reviewed_at TEXT
);
