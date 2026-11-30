-- 287: "PowerLand" (Poland) is not a real park (Carter, 2026-11-30: "it's two
-- rides from powerpark copied over"). It came in from the review's New parks
-- with Junker and Pitts Special, both Powerpark's (Finland) Gerstlauer
-- Infinities, same dates. Nobody had logged them. The two copies go with
-- everything keyed to them, the park goes, and their coaster_added rows are
-- taken off /changes (they were never real additions). The review's decision
-- on the park stays, so the import does not offer it again. Safe to run twice.
CREATE TABLE IF NOT EXISTS _gone AS SELECT id FROM coasters WHERE park = 'PowerLand' AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM activity WHERE kind = 'coaster_added' AND json_extract(detail, '$.id') IN (SELECT id FROM _gone);
DELETE FROM open_links WHERE coaster_id IN (SELECT id FROM _gone);
DELETE FROM open_facts WHERE coaster_id IN (SELECT id FROM _gone);
DELETE FROM coaster_sources WHERE coaster_id IN (SELECT id FROM _gone);
DELETE FROM coaster_aliases WHERE coaster_id IN (SELECT id FROM _gone);
DELETE FROM clone_members WHERE coaster IN (SELECT id FROM _gone);
DELETE FROM same_ride WHERE coaster IN (SELECT id FROM _gone) OR ride IN (SELECT id FROM _gone);
DELETE FROM rankings WHERE coaster_id IN (SELECT id FROM _gone);
DELETE FROM coasters WHERE id IN (SELECT id FROM _gone);
DELETE FROM parks WHERE name = 'PowerLand' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'PowerLand');
DROP TABLE IF EXISTS _gone;
