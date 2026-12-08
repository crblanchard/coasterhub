-- 339: "Cobra" at Paultons Park is the old name of "Raven", the same Gerstlauer
-- bobsled (Carter, 2026-12-08: "paultons park cobra and raven are the same
-- cobra 2006-2025 and raven now"). Same steps as 320 (what /api/merge does), by
-- name + park, keeping Raven: Cobra becomes a former name (note 'rcdb', the
-- rename was in 2025, not reported as it happened), its 2 riders, 1 ranking and
-- coasterpedia/osm links move over (no rider had both rows), /updates gets a
-- coaster_merged row.
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT r.id, 'Cobra', 'rcdb', date('now') FROM coasters r WHERE r.name = 'Raven' AND r.park = 'Paultons Park' AND EXISTS (SELECT 1 FROM coasters m WHERE m.name = 'Cobra' AND m.park = 'Paultons Park');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', 'Raven', NULL, json_object('from', m.id, 'to', r.id, 'fromName', 'Cobra', 'park', 'Paultons Park') FROM coasters m, coasters r WHERE m.name = 'Cobra' AND m.park = 'Paultons Park' AND r.name = 'Raven' AND r.park = 'Paultons Park';
UPDATE coasters SET type = COALESCE(coasters.type, o.type), manu = COALESCE(coasters.manu, o.manu), model = COALESCE(coasters.model, o.model), h = COALESCE(coasters.h, o.h), s = COALESCE(coasters.s, o.s), l = COALESCE(coasters.l, o.l), inv = COALESCE(coasters.inv, o.inv), dur = COALESCE(coasters.dur, o.dur), yr = COALESCE(coasters.yr, o.yr), opened = COALESCE(coasters.opened, o.opened), openedPrec = COALESCE(coasters.openedPrec, o.openedPrec) FROM (SELECT type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec FROM coasters WHERE name = 'Cobra' AND park = 'Paultons Park') o WHERE coasters.name = 'Raven' AND coasters.park = 'Paultons Park';
UPDATE rides SET coaster_id = (SELECT id FROM coasters WHERE name = 'Raven' AND park = 'Paultons Park') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Cobra' AND park = 'Paultons Park');
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Raven' AND park = 'Paultons Park') AND d IS NULL AND id NOT IN (SELECT MIN(id) FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Raven' AND park = 'Paultons Park') AND d IS NULL GROUP BY user_slug);
UPDATE OR IGNORE rankings SET coaster_id = (SELECT id FROM coasters WHERE name = 'Raven' AND park = 'Paultons Park') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Cobra' AND park = 'Paultons Park');
DELETE FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Cobra' AND park = 'Paultons Park');
UPDATE OR IGNORE clone_members SET coaster = (SELECT id FROM coasters WHERE name = 'Raven' AND park = 'Paultons Park') WHERE coaster = (SELECT id FROM coasters WHERE name = 'Cobra' AND park = 'Paultons Park');
DELETE FROM clone_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Cobra' AND park = 'Paultons Park');
UPDATE OR IGNORE rider_category_members SET coaster = (SELECT id FROM coasters WHERE name = 'Raven' AND park = 'Paultons Park') WHERE coaster = (SELECT id FROM coasters WHERE name = 'Cobra' AND park = 'Paultons Park');
DELETE FROM rider_category_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Cobra' AND park = 'Paultons Park');
UPDATE OR IGNORE open_links SET coaster_id = (SELECT id FROM coasters WHERE name = 'Raven' AND park = 'Paultons Park') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Cobra' AND park = 'Paultons Park');
DELETE FROM open_links WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Cobra' AND park = 'Paultons Park');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Cobra' AND park = 'Paultons Park');
DELETE FROM coasters WHERE name = 'Cobra' AND park = 'Paultons Park' AND id NOT IN (SELECT coaster_id FROM rides);
