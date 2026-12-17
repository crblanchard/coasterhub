-- 494: Suggest a fix (Carter, 2026-12-17: "Suggest a fix" / "Build with
-- notification").
--
-- A signed-in rider flags wrong data on a coaster or park page (POST /api/fix).
-- It shows on the Fixes tab of /sources/review (GET /api/fixes, admins only),
-- where Done or Dismiss closes it (POST /api/fixes/<id>); Done pushes "Your
-- fix went in" to the rider. Riders never change the data themselves.
--
-- coaster_id is NULL for a park-page suggestion; park is filled either way.
-- kind is one of the worker's FIX_KINDS. status: open | done | dismissed.
-- Safe to run twice.

CREATE TABLE IF NOT EXISTS fix_suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  reporter TEXT NOT NULL,
  coaster_id INTEGER,
  park TEXT,
  kind TEXT NOT NULL,
  note TEXT NOT NULL,
  source TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  decided_at TEXT,
  decided_by TEXT
);
CREATE INDEX IF NOT EXISTS fix_suggestions_open ON fix_suggestions (status, at);
CREATE INDEX IF NOT EXISTS fix_suggestions_reporter ON fix_suggestions (reporter, at);
