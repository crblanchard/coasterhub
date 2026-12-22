-- 513: the last 17 rides whose opening date disagreed with `yr` (Carter, 2026-12-22:
-- "keep all the originals not the new ones. just checked the first three and old are
-- correct"). Every one was added with date = yr; a later Sources approval replaced the
-- date and left yr alone. Date goes back to yr, and each differing source value is
-- marked skipped so the review does not offer it again.
UPDATE coasters SET opened = CAST(yr AS TEXT), openedPrec = 'year' WHERE id IN (6462,6463,6468,6599,6652,6653,6667,6684,6712,6722,6725,6811,6890,6935,6958,6970,6997) AND CAST(substr(opened,1,4) AS INTEGER) <> yr;
INSERT OR REPLACE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) SELECT 'value', f.source, 'opened|' || f.value, f.coaster_id, 'skip', 'kept the original year', 'sql', strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM open_facts f JOIN coasters c ON c.id = f.coaster_id WHERE f.field = 'opened' AND CAST(substr(f.value,1,4) AS INTEGER) <> c.yr AND c.id IN (6462,6463,6468,6599,6652,6653,6667,6684,6712,6722,6725,6811,6890,6935,6958,6970,6997);
UPDATE coaster_sources SET source = 'manual', ref = NULL WHERE field = 'opened' AND coaster_id IN (6462,6463,6468,6599,6652,6653,6667,6684,6712,6722,6725,6811,6890,6935,6958,6970,6997);
