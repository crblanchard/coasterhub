-- 342: Magic City (Tashkent) down to its one coaster (Carter, 2026-12-08:
-- "magic city should just be spinning coaster"). The other 7 rows (Cozmojet,
-- Disco, Dropping Tower, Endeavour, Frisbee, Swing Tower, Thunderbolt) are flat
-- rides from a park table import, no riders; deleted with everything keyed by
-- their ids, and their review approvals flip to reject so an import does not
-- bring them back. No /updates rows: nobody's count changed.
DELETE FROM rankings WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Magic City' AND name <> 'Spinning Coaster');
DELETE FROM clone_members WHERE coaster IN (SELECT id FROM coasters WHERE park = 'Magic City' AND name <> 'Spinning Coaster');
DELETE FROM rider_category_members WHERE coaster IN (SELECT id FROM coasters WHERE park = 'Magic City' AND name <> 'Spinning Coaster');
DELETE FROM category_skipped WHERE coaster IN (SELECT id FROM coasters WHERE park = 'Magic City' AND name <> 'Spinning Coaster');
DELETE FROM model_skipped WHERE coaster IN (SELECT id FROM coasters WHERE park = 'Magic City' AND name <> 'Spinning Coaster');
DELETE FROM same_ride WHERE coaster IN (SELECT id FROM coasters WHERE park = 'Magic City' AND name <> 'Spinning Coaster');
DELETE FROM coaster_aliases WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Magic City' AND name <> 'Spinning Coaster');
DELETE FROM open_links WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Magic City' AND name <> 'Spinning Coaster');
DELETE FROM open_matches WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Magic City' AND name <> 'Spinning Coaster');
DELETE FROM coaster_sources WHERE coaster_id IN (SELECT id FROM coasters WHERE park = 'Magic City' AND name <> 'Spinning Coaster');
DELETE FROM coasters WHERE id IN (SELECT id FROM coasters WHERE park = 'Magic City' AND name <> 'Spinning Coaster') AND id NOT IN (SELECT coaster_id FROM rides);
UPDATE open_reviews SET decision = 'reject', note = note || ' — not a coaster, removed 2026-12-08', at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE kind = 'add' AND decision = 'approve' AND note LIKE '%@ Magic City' AND substr(note, 1, instr(note, ' @ ') - 1) <> 'Spinning Coaster';
