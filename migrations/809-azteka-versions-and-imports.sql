-- 2027-01-02, Carter ("1 - yes sure in this offseason", RCDB screenshot): Azteka at Le Pal got
-- new track and trains over the winter of 2020-2021, so its two rows are versions of one ride
-- (pattern: 785). Riders with both keep both credits. The blank stats are the screenshot's.
UPDATE coasters SET ver = 859 WHERE id IN (859, 1309) AND park = 'Le Pal';
UPDATE coasters SET h = COALESCE(h, 55.8), s = COALESCE(s, 34.2), l = COALESCE(l, 1640.4) WHERE id = 859 AND name = 'Azteka';
UPDATE coasters SET name = 'Azteka (Old)' WHERE id = 1309 AND name = 'Azteka (2003-2020)';
INSERT INTO coaster_aliases (coaster_id, former_name, note, added) SELECT 1309, 'Azteka (2003-2020)', 'search', '2027-01-02' WHERE NOT EXISTS (SELECT 1 FROM coaster_aliases WHERE coaster_id = 1309 AND former_name = 'Azteka (2003-2020)');
INSERT INTO activity (at, kind, subject, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'coaster_renamed', name, json_object('id', id, 'from', 'Azteka (2003-2020)', 'park', park) FROM coasters WHERE id = 1309 AND NOT EXISTS (SELECT 1 FROM activity WHERE kind = 'coaster_renamed' AND json_extract(detail, '$.id') = 1309);
INSERT OR IGNORE INTO version_credits (user_slug, ver, two) SELECT DISTINCT a.user_slug, 859, 1 FROM rides a JOIN rides b ON a.user_slug = b.user_slug WHERE a.coaster_id = 859 AND b.coaster_id = 1309;

-- The same day, run on D1 only (riders' own lists stay out of this repo): Carter, "For
-- half-complete imports can you fill in the gaps and do that now". Four riders had pasted a list
-- and never pressed add, and one had three lines left over. Their matched lines went in as undated
-- rides, only where they had no ride on the coaster. To undo: those rides all carry
-- added = '2027-01-02T10:00:00.000Z'; the riders as they were are in rider_archive,
-- why = 'before 809 finished imports'.
