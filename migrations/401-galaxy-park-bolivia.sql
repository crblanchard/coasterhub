-- 401: "Galaxy Park" and "Galaxy Park (Bolivia)" are one park, Galaxy Park in
-- Santa Cruz de la Sierra (both from Coasterpedia's "Galaxy Park (Bolivia)" page,
-- same pin; the 12-01 park-table import made the second copy). Carter, 2026-12-10:
-- keep the name "Galaxy Park (Bolivia)" (there are other Galaxy Parks) and don't
-- show "Galaxy Park" as a former name.
--   * Monster Mouse 5789 (@ Galaxy Park) duplicates 4056 (@ Bolivia): merge into 4056.
--   * Miner Mike and Magic Loop move to "Galaxy Park (Bolivia)".
--   * Drop the park_aliases row and the empty "Galaxy Park".
-- Also tidies the source rows migration 400's Hasenhorn merge left on 6564.

INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', b.name, NULL, json_object('from', a.id, 'to', b.id, 'fromName', a.name, 'park', b.park) FROM coasters a JOIN coasters b ON b.id = 4056 WHERE a.id = 5789 AND NOT EXISTS (SELECT 1 FROM activity x WHERE x.kind='coaster_merged' AND json_extract(x.detail,'$.from')=5789);
UPDATE OR IGNORE open_links SET coaster_id = 4056 WHERE coaster_id = 5789;
UPDATE OR IGNORE coaster_sources SET coaster_id = 4056 WHERE coaster_id = 5789;
UPDATE rides SET coaster_id = 4056 WHERE coaster_id = 5789;
DELETE FROM open_links WHERE coaster_id IN (5789, 6564);
DELETE FROM coaster_sources WHERE coaster_id IN (5789, 6564);
DELETE FROM open_matches WHERE coaster_id IN (5789, 6564);
DELETE FROM clone_members WHERE coaster IN (5789, 6564);
DELETE FROM rankings WHERE coaster_id IN (5789, 6564);
DELETE FROM coasters WHERE id = 5789 AND id NOT IN (SELECT coaster_id FROM rides);
UPDATE coasters SET park = 'Galaxy Park (Bolivia)' WHERE park = 'Galaxy Park';
UPDATE activity SET detail = json_set(detail, '$.park', 'Galaxy Park (Bolivia)') WHERE json_extract(detail, '$.park') = 'Galaxy Park';
DELETE FROM park_photo_pick WHERE park = 'Galaxy Park';
DELETE FROM park_aliases WHERE park = 'Galaxy Park (Bolivia)' AND former_name = 'Galaxy Park';
DELETE FROM parks WHERE name = 'Galaxy Park' AND NOT EXISTS (SELECT 1 FROM coasters WHERE park = 'Galaxy Park');
