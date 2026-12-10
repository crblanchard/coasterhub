-- 409: when each ride row was logged (Carter, 2026-12-10: "do you store date/time
-- someone uploads a ride. can we start to ... not sure if we'll want any public
-- views that have that info yet but think it will be good to have for the future").
--
-- rides.d is the day the ride HAPPENED (or NULL, undated); nothing recorded when
-- the row was written. `added` is that, UTC ISO with milliseconds.
--
-- Filled by a trigger rather than by each INSERT in worker.js, so every path gets
-- it: logging a day, editing one, the /welcome list, imports, rider merges' inserts,
-- and raw SQL. SQLite's ADD COLUMN can't take a CURRENT_TIMESTAMP default, hence
-- the trigger. Rows that already exist stay NULL: their logging time is unknown.
-- UPDATEs (moving a day, merging coasters or riders) keep the original time.
--
-- Private: no API returns it. The public exports (worker.js rider JSON, the
-- static sync) name their columns, so they don't pick it up; only the nightly
-- backup, a full private copy, carries it.
--
-- The ALTER is not repeatable (a second run says "duplicate column"); the trigger is.

ALTER TABLE rides ADD COLUMN added TEXT;
CREATE TRIGGER IF NOT EXISTS rides_added AFTER INSERT ON rides WHEN NEW.added IS NULL BEGIN UPDATE rides SET added = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = NEW.id; END;
