-- 403: remove "Unknown" (Vekoma, no stats or dates) at Emerald Park, id 4263,
-- from Wikidata Q126688554 (Carter, 2026-12-10: "remove this unknown vekoma I
-- don't know what it is"). No rides or rankings. The add is recorded as
-- rejected in open_reviews so the weekly matcher does not offer it again; its
-- coaster_added row goes too (the ride never really existed).
INSERT OR REPLACE INTO open_reviews (kind, source, ref, coaster_id, decision, note, by, at) VALUES ('add', 'wikidata', 'Q126688554', 0, 'reject', 'Unknown @ Emerald Park (removed, Carter 2026-12-10)', 'crblanchard', strftime('%Y-%m-%dT%H:%M:%fZ','now'));
DELETE FROM coaster_sources WHERE coaster_id=4263;
DELETE FROM open_matches WHERE coaster_id=4263;
DELETE FROM clone_members WHERE coaster=4263;
DELETE FROM coasters WHERE id=4263 AND name='Unknown' AND park='Emerald Park' AND id NOT IN (SELECT coaster_id FROM rides);
DELETE FROM activity WHERE kind='coaster_added' AND json_extract(detail,'$.id')=4263 AND json_extract(detail,'$.park')='Emerald Park';
