-- 338: "Rockstar" at Fun Spot America - Kissimmee is the old name of "Galaxy
-- Spin", the same Zamperla spinning coaster (Carter, 2026-12-08, from a rider's
-- notes: "Galaxy Spin and Rockstar listed as 2 entries, while Rockstar is just
-- the old name of Galaxy Spin"). Same steps as 320 (what /api/merge does), by
-- name + park: Rockstar becomes a former name (note 'rcdb'), its 2 riders'
-- credits move over (1 had both; each keeps one credit), /updates gets a
-- coaster_merged row. Rockstar had no stats, rankings, links or categories.
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT r.id, 'Rockstar', 'rcdb', date('now') FROM coasters r WHERE r.name = 'Galaxy Spin' AND r.park = 'Fun Spot America - Kissimmee' AND EXISTS (SELECT 1 FROM coasters m WHERE m.name = 'Rockstar' AND m.park = 'Fun Spot America - Kissimmee');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', 'Galaxy Spin', NULL, json_object('from', m.id, 'to', r.id, 'fromName', 'Rockstar', 'park', 'Fun Spot America - Kissimmee') FROM coasters m, coasters r WHERE m.name = 'Rockstar' AND m.park = 'Fun Spot America - Kissimmee' AND r.name = 'Galaxy Spin' AND r.park = 'Fun Spot America - Kissimmee';
UPDATE coasters SET type = COALESCE(coasters.type, o.type), manu = COALESCE(coasters.manu, o.manu), model = COALESCE(coasters.model, o.model), h = COALESCE(coasters.h, o.h), s = COALESCE(coasters.s, o.s), l = COALESCE(coasters.l, o.l), inv = COALESCE(coasters.inv, o.inv), dur = COALESCE(coasters.dur, o.dur), yr = COALESCE(coasters.yr, o.yr), opened = COALESCE(coasters.opened, o.opened), openedPrec = COALESCE(coasters.openedPrec, o.openedPrec) FROM (SELECT type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec FROM coasters WHERE name = 'Rockstar' AND park = 'Fun Spot America - Kissimmee') o WHERE coasters.name = 'Galaxy Spin' AND coasters.park = 'Fun Spot America - Kissimmee';
UPDATE rides SET coaster_id = (SELECT id FROM coasters WHERE name = 'Galaxy Spin' AND park = 'Fun Spot America - Kissimmee') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Rockstar' AND park = 'Fun Spot America - Kissimmee');
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Galaxy Spin' AND park = 'Fun Spot America - Kissimmee') AND d IS NULL AND id NOT IN (SELECT MIN(id) FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Galaxy Spin' AND park = 'Fun Spot America - Kissimmee') AND d IS NULL GROUP BY user_slug);
UPDATE OR IGNORE rankings SET coaster_id = (SELECT id FROM coasters WHERE name = 'Galaxy Spin' AND park = 'Fun Spot America - Kissimmee') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Rockstar' AND park = 'Fun Spot America - Kissimmee');
DELETE FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Rockstar' AND park = 'Fun Spot America - Kissimmee');
UPDATE OR IGNORE clone_members SET coaster = (SELECT id FROM coasters WHERE name = 'Galaxy Spin' AND park = 'Fun Spot America - Kissimmee') WHERE coaster = (SELECT id FROM coasters WHERE name = 'Rockstar' AND park = 'Fun Spot America - Kissimmee');
DELETE FROM clone_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Rockstar' AND park = 'Fun Spot America - Kissimmee');
UPDATE OR IGNORE rider_category_members SET coaster = (SELECT id FROM coasters WHERE name = 'Galaxy Spin' AND park = 'Fun Spot America - Kissimmee') WHERE coaster = (SELECT id FROM coasters WHERE name = 'Rockstar' AND park = 'Fun Spot America - Kissimmee');
DELETE FROM rider_category_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Rockstar' AND park = 'Fun Spot America - Kissimmee');
UPDATE OR IGNORE open_links SET coaster_id = (SELECT id FROM coasters WHERE name = 'Galaxy Spin' AND park = 'Fun Spot America - Kissimmee') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Rockstar' AND park = 'Fun Spot America - Kissimmee');
DELETE FROM open_links WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Rockstar' AND park = 'Fun Spot America - Kissimmee');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Rockstar' AND park = 'Fun Spot America - Kissimmee');
DELETE FROM coasters WHERE name = 'Rockstar' AND park = 'Fun Spot America - Kissimmee' AND id NOT IN (SELECT coaster_id FROM rides);
