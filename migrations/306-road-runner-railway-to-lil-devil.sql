-- 306: Road Runner Railway (1999-2019) was moved within Six Flags Great
-- Adventure and reopened as Lil' Devil Coaster (2021-). Carter, 2026-12-02:
-- "Merge and their credits go down by one" — one ride, not a relocation pair.
-- Does what /api/merge does, by name + park: Lil' Devil keeps its name and fills
-- its blanks (maker, model, stats, opened 1999) from Road Runner Railway, which
-- becomes a former name; rides, rankings, categories and links move over; a
-- rider with both undated keeps one credit (coasterboy2002,
-- thrillsrollercoaster2026); /updates gets a coaster_merged row. A second run
-- finds no Road Runner Railway.
INSERT OR IGNORE INTO coaster_aliases (coaster_id, former_name, note, added) SELECT r.id, 'Road Runner Railway', 'rcdb', date('now') FROM coasters r WHERE r.name = 'Lil'' Devil Coaster' AND r.park = 'Six Flags Great Adventure' AND EXISTS (SELECT 1 FROM coasters m WHERE m.name = 'Road Runner Railway' AND m.park = 'Six Flags Great Adventure');
INSERT INTO activity (at, actor, kind, subject, n, detail) SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now'), NULL, 'coaster_merged', 'Lil'' Devil Coaster', NULL, json_object('from', m.id, 'to', r.id, 'fromName', 'Road Runner Railway', 'park', 'Six Flags Great Adventure') FROM coasters m, coasters r WHERE m.name = 'Road Runner Railway' AND m.park = 'Six Flags Great Adventure' AND r.name = 'Lil'' Devil Coaster' AND r.park = 'Six Flags Great Adventure';
UPDATE coasters SET type = COALESCE(coasters.type, o.type), manu = COALESCE(coasters.manu, o.manu), model = COALESCE(coasters.model, o.model), h = COALESCE(coasters.h, o.h), s = COALESCE(coasters.s, o.s), l = COALESCE(coasters.l, o.l), inv = COALESCE(coasters.inv, o.inv), dur = COALESCE(coasters.dur, o.dur), yr = COALESCE(coasters.yr, o.yr), opened = COALESCE(coasters.opened, o.opened), openedPrec = COALESCE(coasters.openedPrec, o.openedPrec) FROM (SELECT type, manu, model, h, s, l, inv, dur, yr, opened, openedPrec FROM coasters WHERE name = 'Road Runner Railway' AND park = 'Six Flags Great Adventure') o WHERE coasters.name = 'Lil'' Devil Coaster' AND coasters.park = 'Six Flags Great Adventure';
UPDATE rides SET coaster_id = (SELECT id FROM coasters WHERE name = 'Lil'' Devil Coaster' AND park = 'Six Flags Great Adventure') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Road Runner Railway' AND park = 'Six Flags Great Adventure');
DELETE FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Lil'' Devil Coaster' AND park = 'Six Flags Great Adventure') AND d IS NULL AND id NOT IN (SELECT MIN(id) FROM rides WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Lil'' Devil Coaster' AND park = 'Six Flags Great Adventure') AND d IS NULL GROUP BY user_slug);
UPDATE OR IGNORE rankings SET coaster_id = (SELECT id FROM coasters WHERE name = 'Lil'' Devil Coaster' AND park = 'Six Flags Great Adventure') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Road Runner Railway' AND park = 'Six Flags Great Adventure');
DELETE FROM rankings WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Road Runner Railway' AND park = 'Six Flags Great Adventure');
UPDATE OR IGNORE clone_members SET coaster = (SELECT id FROM coasters WHERE name = 'Lil'' Devil Coaster' AND park = 'Six Flags Great Adventure') WHERE coaster = (SELECT id FROM coasters WHERE name = 'Road Runner Railway' AND park = 'Six Flags Great Adventure');
DELETE FROM clone_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Road Runner Railway' AND park = 'Six Flags Great Adventure');
UPDATE OR IGNORE rider_category_members SET coaster = (SELECT id FROM coasters WHERE name = 'Lil'' Devil Coaster' AND park = 'Six Flags Great Adventure') WHERE coaster = (SELECT id FROM coasters WHERE name = 'Road Runner Railway' AND park = 'Six Flags Great Adventure');
DELETE FROM rider_category_members WHERE coaster = (SELECT id FROM coasters WHERE name = 'Road Runner Railway' AND park = 'Six Flags Great Adventure');
UPDATE OR IGNORE open_links SET coaster_id = (SELECT id FROM coasters WHERE name = 'Lil'' Devil Coaster' AND park = 'Six Flags Great Adventure') WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Road Runner Railway' AND park = 'Six Flags Great Adventure');
DELETE FROM open_links WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Road Runner Railway' AND park = 'Six Flags Great Adventure');
DELETE FROM coaster_sources WHERE coaster_id = (SELECT id FROM coasters WHERE name = 'Road Runner Railway' AND park = 'Six Flags Great Adventure');
DELETE FROM coasters WHERE name = 'Road Runner Railway' AND park = 'Six Flags Great Adventure' AND id NOT IN (SELECT coaster_id FROM rides);
